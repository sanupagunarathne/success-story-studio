$ErrorActionPreference = 'Stop'
# Explicit, opt-in installation only. Application requests never download models.
$project = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$runtime = Join-Path $project '.cache/whisper-runtime/b5907'
$models = Join-Path $project '.cache/timing/whisper/models'
New-Item -ItemType Directory -Force -Path $runtime,$models | Out-Null
$release = Invoke-RestMethod 'https://api.github.com/repos/ggml-org/whisper.cpp/releases/tags/b5907'
$asset = $release.assets | Where-Object name -eq 'whisper-bin-x64.zip'
$archive = Join-Path $runtime 'runtime.zip'
Invoke-WebRequest $asset.browser_download_url -OutFile $archive -UseBasicParsing
$expected = 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b'
if ((Get-FileHash $archive -Algorithm SHA256).Hash.ToLower() -ne $expected) { throw 'Runtime archive checksum mismatch' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($archive)
try {
    foreach ($entry in $zip.Entries) {
        if ($entry.Name -eq 'whisper-cli.exe' -or $entry.Name -eq 'whisper.dll' -or $entry.Name -like 'ggml*.dll') {
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $runtime $entry.Name), $true)
        }
    }
} finally { $zip.Dispose() }
Remove-Item -LiteralPath $archive
$model = Join-Path $models 'ggml-tiny.en.bin'
if (!(Test-Path -LiteralPath $model)) {
    Invoke-WebRequest 'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-tiny.en.bin' -OutFile $model -UseBasicParsing
}
if ((Get-FileHash $model -Algorithm SHA256).Hash.ToLower() -ne '921e4cf8686fdd993dcd081a5da5b6c365bfde1162e72b08d75ac75289920b1f') { throw 'tiny.en checksum mismatch' }
Invoke-WebRequest 'https://raw.githubusercontent.com/ggml-org/whisper.cpp/b5907/LICENSE' -OutFile (Join-Path $runtime 'LICENSE-whisper.txt') -UseBasicParsing
Invoke-WebRequest 'https://raw.githubusercontent.com/openai/whisper/main/LICENSE' -OutFile (Join-Path $runtime 'LICENSE-model.txt') -UseBasicParsing
$files = @(Get-ChildItem -LiteralPath $runtime -File | ForEach-Object { @{ name=$_.Name; bytes=$_.Length; sha256=(Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower() } })
$runtimeBytes = 0
foreach ($file in $files) { $runtimeBytes += $file.bytes }
$record = @{ runtimeRelease='b5907'; runtimeSource=$asset.browser_download_url; archiveSha256=$expected; runtimePath=$runtime; modelPath=$model; modelBytes=(Get-Item $model).Length; modelSha256=(Get-FileHash $model -Algorithm SHA256).Hash.ToLower(); runtimeFiles=$files; runtimeBytes=$runtimeBytes; licence='MIT (whisper.cpp and Whisper weights)'; execution='CPU; no CUDA package'; installedAt=[DateTime]::UtcNow.ToString('o') }
$record | ConvertTo-Json -Depth 6 | Set-Content (Join-Path $runtime 'installation.json') -Encoding UTF8
$record | ConvertTo-Json -Depth 6
& (Join-Path $runtime 'whisper-cli.exe') --version
