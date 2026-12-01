param([int]$Samples = 180)
$ErrorActionPreference = 'Stop'
$project = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$lock = [IO.File]::Open((Join-Path $project '.cache/profile.lock'), [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
$stopPath = Join-Path $project '.cache/profile-stop'
if (Test-Path -LiteralPath $stopPath) { Remove-Item -LiteralPath $stopPath }
try {
$rows = @()
$previous = Join-Path $project '.cache/phase4-resource-samples.json'
if (Test-Path -LiteralPath $previous) { $rows = @(Get-Content -LiteralPath $previous -Raw | ConvertFrom-Json) }
for ($i = 0; $i -lt $Samples; $i++) {
    if (Test-Path -LiteralPath $stopPath) { break }
    $models = @()
    try { $models = @((Invoke-RestMethod 'http://127.0.0.1:11434/api/ps' -TimeoutSec 3).models) } catch {}
    $processes = @(Get-Process -Name 'ollama*','llama-server','node','whisper-cli','chrome*','ffmpeg' -ErrorAction SilentlyContinue | ForEach-Object {
        @{ name=$_.ProcessName; id=$_.Id; workingSetBytes=$_.WorkingSet64; peakWorkingSetBytes=$_.PeakWorkingSet64; cpuSeconds=$_.CPU }
    })
    $rows += @{ time=[DateTime]::UtcNow.ToString('o'); models=$models; processes=$processes }
    $rows | ConvertTo-Json -Depth 9 | Set-Content (Join-Path $project '.cache/phase4-resource-samples.json') -Encoding UTF8
    Start-Sleep -Seconds 5
}
Write-Output ('Recorded ' + $rows.Count + ' resource samples')
} finally { $lock.Dispose() }
