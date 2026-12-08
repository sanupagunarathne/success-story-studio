[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:SSS_MICROVM_ENABLED='1'
# Atomic admission under the bridge's production lease. An unfinished checkpoint refuses shutdown.
& node --env-file-if-exists=.env scripts/bridge-control.mjs quiesce
if($LASTEXITCODE -ne 0){throw 'Shutdown refused: bridge busy, unavailable or unfinished production. Check status; never force-stop.'}
& docker cp scripts/n8n-readonly.cjs n8n:/tmp/beyondordinary-readonly.cjs
if($LASTEXITCODE -ne 0){throw 'Cannot inspect n8n execution state; shutdown refused.'}
$executions=& docker exec n8n node /tmp/beyondordinary-readonly.cjs active
if($LASTEXITCODE -ne 0){throw 'Cannot inspect n8n execution state; shutdown refused.'}
$active=$executions | ConvertFrom-Json
if($active.Count -gt 0){throw 'n8n has active executions; shutdown refused. Bridge is draining; finish/inspect those executions first.'}
# Only terminate a bridge launched by our startup script, after checking process identity and birth time.
$record=Join-Path $PSScriptRoot '.cache/beyondordinary/bridge-process.json'
if(!(Test-Path -LiteralPath $record)){throw 'Bridge ownership receipt missing. It is draining; stop its original console safely.'}
$saved=Get-Content -LiteralPath $record -Raw | ConvertFrom-Json
$process=Get-Process -Id $saved.pid -ErrorAction Stop
$details=Get-CimInstance Win32_Process -Filter "ProcessId=$($saved.pid)"
if($process.ProcessName -ne 'node' -or $process.StartTime.ToUniversalTime().ToString('o') -ne $saved.startedAt -or $details.CommandLine -notmatch 'bridge[\\/]server\.mjs'){throw 'Bridge process identity changed; shutdown refused.'}
# n8n is stopped before the idle bridge; draining rejects triggers that arrive meanwhile.
& docker stop --timeout 30 n8n | Out-Null
if($LASTEXITCODE -ne 0){throw 'n8n did not stop; bridge retained.'}
& (Join-Path $env:LOCALAPPDATA 'DockerSandboxes/bin/sbx.exe') --no-input stop sss-authoring-validation | Out-Null
if($LASTEXITCODE -ne 0){throw 'Sandbox stop failed; bridge retained.'}
Stop-Process -Id $saved.pid -ErrorAction Stop
Write-Output 'BeyondOrdinary stopped safely. Docker Desktop, volumes, checkpoints and owner waits preserved.'
