import { totalmem, freemem, cpus } from 'node:os';
import { statfs, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runProcess } from './process.mjs';

export async function diskBytes(root) {
  let bytes = 0;
  for (const e of await readdir(root, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const path = resolve(root, e.name);
    if (e.isDirectory()) bytes += await diskBytes(path);
    else if (e.isFile()) bytes += (await stat(path)).size;
  }
  return bytes;
}

export async function resourceSampler(root, config) {
  const started = performance.now(), samples = [], baselineCpu = process.cpuUsage();
  let sampling = false;
  const disk = await statfs(root).catch(() => null);
  async function sample() {
    if (sampling) return; sampling = true;
    const row = { seconds: (performance.now() - started) / 1000, hostFreeRamBytes: freemem(), nodeRssBytes: process.memoryUsage().rss, nodeCpu: process.cpuUsage(baselineCpu) };
    try { row.gpu = (await runProcess('C:/Windows/System32/nvidia-smi.exe', ['--query-gpu=name,memory.total,memory.used,utilization.gpu', '--format=csv,noheader,nounits'], { timeoutMs: 3000, env: config.env })).stdout.trim(); } catch { row.gpu = null; }
    if (process.platform === 'win32') try {
      const ps = await runProcess('powershell.exe', ['-NoProfile', '-Command', "Get-Process -Name 'chrome-headless-shell','ffmpeg','llama-server','python','whisper-cli' -ErrorAction SilentlyContinue | Select-Object ProcessName,Id,WorkingSet64,PeakWorkingSet64,CPU | ConvertTo-Json -Compress"], { timeoutMs: 4000, env: config.env });
      row.processes = ps.stdout.trim() ? JSON.parse(ps.stdout) : [];
    } catch { row.processes = null; }
    samples.push(row); sampling = false;
  }
  await sample();
  const interval = setInterval(sample, 5000);
  return async () => {
    clearInterval(interval);
    while (sampling) await new Promise(r => setTimeout(r, 20));
    await sample();
    return { elapsedSeconds: (performance.now() - started) / 1000, hostTotalRamBytes: totalmem(), logicalCpus: cpus().length, cpuModel: cpus()[0]?.model,
      initialDiskFreeBytes: disk ? disk.bavail * disk.bsize : null, logicalArtifactBytes: await diskBytes(root), samples,
      caveat: 'GPU values are whole-device samples; named process CPU/RAM may include unrelated work. CPU is cumulative process seconds, not isolated whole-system utilization. Logical disk bytes count hard links separately. Peaks between samples may be missed.' };
  };
}
