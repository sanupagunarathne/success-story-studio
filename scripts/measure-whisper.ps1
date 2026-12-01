$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential)]
public struct Phase4StandardInfo {
  public long AllocationSize;
  public long EndOfFile;
  public uint NumberOfLinks;
  [MarshalAs(UnmanagedType.U1)] public bool DeletePending;
  [MarshalAs(UnmanagedType.U1)] public bool Directory;
}
public static class Phase4Disk {
  [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
  public static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr security, uint creation, uint flags, IntPtr template);
  [DllImport("kernel32.dll", SetLastError=true)]
  public static extern bool GetFileInformationByHandleEx(Microsoft.Win32.SafeHandles.SafeFileHandle handle, int infoClass, out Phase4StandardInfo info, uint size);
}
'@
$project = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$runtime = Join-Path $project '.cache/whisper-runtime/b5907'
$model = Join-Path $project '.cache/timing/whisper/models/ggml-tiny.en.bin'
$record = Get-Content (Join-Path $runtime 'installation.json') -Raw | ConvertFrom-Json
$files = @(Get-ChildItem -LiteralPath $runtime -File) + @(Get-Item -LiteralPath $model)
$logical = [long]0
$allocated = [long]0
foreach ($file in $files) {
    $logical += $file.Length
    $handle = [Phase4Disk]::CreateFileW($file.FullName, 128, 7, [IntPtr]::Zero, 3, 0, [IntPtr]::Zero)
    try {
        $info = New-Object Phase4StandardInfo
        if ($handle.IsInvalid -or ![Phase4Disk]::GetFileInformationByHandleEx($handle, 1, [ref]$info, 24)) { throw 'Could not measure allocated disk bytes' }
        $allocated += $info.AllocationSize
    } finally { $handle.Dispose() }
}
$version = (& (Join-Path $runtime 'whisper-cli.exe') --version 2>&1 | Out-String).Trim()
$report = @{ runtimeVersion=$version; installation=$record; logicalBytesIncludingManifest=$logical; allocatedDiskBytes=$allocated;
    fileCount=$files.Count; archiveRetained=$false; method='Windows FILE_STANDARD_INFO AllocationSize per installed file; model and runtime only, excludes transient HyperFrames timing caches';
    duplicateTtsModelsInstalled=$false; execution='Official CPU x64 distribution; no CUDA runtime or Python environment installed' }
$report | ConvertTo-Json -Depth 9 | Set-Content (Join-Path $project 'examples/phase4/whisper-installation.json') -Encoding UTF8
[PSCustomObject]$report | Select-Object runtimeVersion,logicalBytesIncludingManifest,allocatedDiskBytes,fileCount | ConvertTo-Json
