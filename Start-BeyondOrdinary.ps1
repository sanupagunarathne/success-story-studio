[CmdletBinding()]
param([ValidateRange(30,600)][int]$ReadinessSeconds=180,[switch]$CheckOnly,[switch]$EnableDailyProduction,[switch]$EnablePublishing)
$ErrorActionPreference='Stop'
function Test-DockerReady {
 $savedPreference=$ErrorActionPreference
 try {
  $ErrorActionPreference='Continue'
  & docker info --format '{{.ServerVersion}}' 2>$null | Out-Null
  return $LASTEXITCODE -eq 0
 }finally{$ErrorActionPreference=$savedPreference}
}
$project=$PSScriptRoot
$state=Join-Path $project '.cache/beyondordinary'
New-Item -ItemType Directory -Path $state -Force | Out-Null
$guard=[IO.File]::Open((Join-Path $state 'startup.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
try {
 Set-Location -LiteralPath $project
 $env:SSS_MICROVM_ENABLED='1'
 $env:BRIDGE_HOST='127.0.0.1'
 # Explicit operator switches are required; a private .env cannot activate work accidentally.
 $env:SSS_DAILY_ENABLED=if($EnableDailyProduction){'1'}else{'0'}
 $env:SSS_PUBLISHING_ENABLED=if($EnablePublishing){'1'}else{'0'}
 $env:SSS_ALLOW_ALTERNATIVE_TOPIC='0'
 $launched=$false
 $deadline=[DateTime]::UtcNow.AddSeconds($ReadinessSeconds)
 if(!(Test-DockerReady)){
  if($CheckOnly){throw 'Docker is unavailable.'}
  $desktop=Join-Path $env:LOCALAPPDATA 'Programs/DockerDesktop/Docker Desktop.exe'
  if(!(Test-Path -LiteralPath $desktop)){$desktop=Join-Path $env:ProgramFiles 'Docker/Docker/Docker Desktop.exe'}
  if(!(Test-Path -LiteralPath $desktop)){throw 'Existing Docker Desktop installation not found.'}
  Start-Process -FilePath $desktop -WindowStyle Hidden
 }
 do {
  if(Test-DockerReady){break}
  if([DateTime]::UtcNow -ge $deadline){throw 'Docker readiness deadline exceeded.'}
  Start-Sleep -Seconds 5
 }while($true)
 $running=& docker inspect n8n --format '{{.State.Running}}'
 if($LASTEXITCODE -ne 0){throw 'Retained n8n container missing; refusing recreation.'}
 if($running -ne 'true'){
  if($CheckOnly){throw 'n8n is stopped.'}
  & docker start n8n | Out-Null
  if($LASTEXITCODE -ne 0){throw 'n8n startup failed.'}
 }
 $sbx=Join-Path $env:LOCALAPPDATA 'DockerSandboxes/bin/sbx.exe'
 $daemonReady=$false
 try {& $sbx --no-input daemon status 2>$null | Out-Null;$daemonReady=$LASTEXITCODE -eq 0}catch{}
 if(!$daemonReady){
  if($CheckOnly){throw 'Sandbox daemon unavailable.'}
  Start-Process -FilePath $sbx -ArgumentList '--no-input','daemon','start','--policy','deny-all' -WindowStyle Hidden -RedirectStandardOutput (Join-Path $state 'sandbox.log') -RedirectStandardError (Join-Path $state 'sandbox-error.log')
 }
 do {
  $bridge=$null;$n8n=$null
  try {$bridge=Invoke-RestMethod 'http://127.0.0.1:3847/health' -TimeoutSec 20}catch{}
  if(!$bridge){
   $listener=Get-NetTCPConnection -LocalPort 3847 -State Listen -ErrorAction SilentlyContinue
   if($listener){throw 'Port 3847 is occupied by an unverified process.'}
   if(!$CheckOnly -and !$launched){
    # The OS file lock serializes launches and releases automatically on a crash.
    $launched=$true
    $node=(Get-Command node -ErrorAction Stop).Source
    $process=Start-Process -FilePath $node -ArgumentList '--env-file-if-exists=.env','bridge/server.mjs' -WorkingDirectory $project -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $state 'bridge.log') -RedirectStandardError (Join-Path $state 'bridge-error.log')
    @{pid=$process.Id;startedAt=$process.StartTime.ToUniversalTime().ToString('o')} | ConvertTo-Json | Set-Content (Join-Path $state 'bridge-process.json')
   }
  }elseif($bridge.service -ne 'success-story-studio-bridge'){throw 'Unexpected bridge identity.'}
  try {$n8n=Invoke-RestMethod 'http://127.0.0.1:5678/healthz/readiness' -TimeoutSec 5}catch{}
  if($bridge.ready -and !$bridge.busy -and $n8n){break}
  if([DateTime]::UtcNow -ge $deadline){throw 'Service readiness deadline exceeded. Check retained logs; no production started.'}
  Start-Sleep -Seconds 5
 }while($true)
 & node --env-file-if-exists=.env scripts/bridge-control.mjs configuration
 if($LASTEXITCODE -ne 0){throw 'Existing bridge flags differ from this startup request. Drain/stop it safely before changing activation; no flags were changed.'}
 & node --env-file-if-exists=.env scripts/bridge-control.mjs preflight
 if($LASTEXITCODE -ne 0){throw 'Secure runtime preflight failed; production refused.'}
 # Verify Docker-to-host connectivity, not just host health.
 & docker cp scripts/n8n-health.cjs n8n:/tmp/beyondordinary-health.cjs
 if($LASTEXITCODE -ne 0){throw 'Connectivity probe could not be staged.'}
 & docker exec n8n node /tmp/beyondordinary-health.cjs | Out-Null
 if($LASTEXITCODE -ne 0){throw 'n8n cannot reach the loopback bridge.'}
 Write-Output "BeyondOrdinary ready. Daily enabled: $($EnableDailyProduction.IsPresent). Publishing enabled: $($EnablePublishing.IsPresent). n8n scheduling and version-bound upload authorization remain separate gates."
}finally{
 $guard.Dispose()
}
