import { resolve, dirname, delimiter } from 'node:path';
import { mkdir, readFile } from 'node:fs/promises';
import { loadConfig } from '../bridge/config.mjs';
import { runProcess } from '../bridge/process.mjs';
import { atomicJson, json } from '../visual/common.mjs';
import { studies } from './phase4b-fixtures.mjs';
import { execFile } from 'node:child_process';

const c = loadConfig(), command = process.argv[2] ?? 'check', selected = process.argv[3];
const env = { ...c.env, PATH: `${dirname(c.ffmpeg)}${delimiter}${c.env.PATH || c.env.Path || ''}`, HYPERFRAMES_NO_TELEMETRY: '1' };
if (process.platform === 'win32') env.Path = env.PATH;
for (const study of studies.filter(s => !selected || s.id.startsWith(selected))) {
  const dir = resolve('examples/phase4b', study.id), plan = await json(resolve(dir, 'resolved-plan.json'));
  await mkdir(resolve(dir, 'review'), { recursive: true });
  let bin = process.execPath, args;
  if (command === 'check') {
    args = [resolve(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'), 'run', 'check', '--', dir, '--json'];
  } else if (command === 'snapshot') {
    const times = [...new Set(plan.beats.flatMap(b => [Math.min((b.startFrame + 15) / 30, (b.endFrame - 1) / 30), (b.startFrame + b.endFrame) / 60]).map(t => Number(t.toFixed(3))))];
    args = [c.cli, 'snapshot', dir, '--at', times.join(','), '--no-end', '--output', resolve(dir, 'review/snapshots'), '--json'];
  } else if (command === 'render') {
    const models = await (await fetch(`${c.ollamaUrl}/api/ps`)).json();
    if (models.models?.some(m => m.name === c.model)) throw new Error('Gemma must unload before browser rendering');
    args = [c.cli, 'render', dir, '--fps', '30', '--quality', 'looks', '--workers', '1', '--output', resolve(dir, `${study.id}.mp4`), '--json'];
  } else if (command === 'verify') {
    const video = resolve(dir, `${study.id}.mp4`);
    const probe = JSON.parse((await runProcess(c.ffprobe, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels:format=duration,size', '-of', 'json', video], { env })).stdout);
    const picture = probe.streams.find(s => s.codec_type === 'video');
    if (Number(picture.nb_frames) !== plan.frameCount || picture.width !== plan.width || picture.height !== plan.height || !probe.streams.some(s => s.codec_type === 'audio') || Number(probe.format.duration) < 12 || Number(probe.format.duration) > 20) throw new Error('Rendered format/duration mismatch');
    await runProcess(c.ffmpeg, ['-v', 'error', '-xerror', '-i', video, '-f', 'null', '-'], { env, timeoutMs: 120000 });
    const pcm = file => new Promise((resolve, reject) => execFile(c.ffmpeg, ['-v', 'error', '-i', file, '-vn', '-ar', '24000', '-ac', '1', '-f', 's16le', '-'], { env, encoding: 'buffer', windowsHide: true, timeout: 30000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => error ? reject(error) : resolve(stdout)));
    const source = await pcm(resolve(dir, 'assets/narration.wav')), decoded = await pcm(video);
    let best = { correlation: -1, lagMilliseconds: 0 };
    for (let lag = -2400; lag <= 2400; lag += 24) {
      let xy = 0, xx = 0, yy = 0;
      for (let i = Math.max(0, -lag); i < Math.min(source.length / 2, decoded.length / 2 - lag); i += 8) {
        const x = source.readInt16LE(i * 2), y = decoded.readInt16LE((i + lag) * 2);
        xy += x * y; xx += x * x; yy += y * y;
      }
      const correlation = xy / Math.sqrt(xx * yy);
      if (correlation > best.correlation) best = { correlation, lagMilliseconds: lag / 24 };
    }
    if (best.correlation < .95 || Math.abs(best.lagMilliseconds) > 34) throw new Error('Decoded narration placement differs from source');
    for (const [i, b] of plan.beats.entries()) await runProcess(c.ffmpeg, ['-v', 'error', '-ss', String((b.startFrame + b.endFrame) / 60), '-i', video, '-frames:v', '1', '-y', resolve(dir, `review/decoded-beat-${i + 1}.png`)], { env });
    await atomicJson(resolve(dir, 'review/verification.json'), { probe, fullDecodePassed: true, audioPresent: true, audioCorrelation: { ...best, searchWindowMilliseconds: [-100, 100], note: 'PCM correlation checks media placement, not phonetic word alignment' }, decodedFrames: plan.beats.length });
    console.log(JSON.stringify({ id: study.id, probe, fullDecodePassed: true, audioCorrelation: best }));
    continue;
  } else throw new Error('Usage: phase4b-review.mjs check|snapshot|render|verify [a|b|c]');
  const start = performance.now();
  const gpuSamples = [];
  const processSamples = [];
  async function sampleGpu() {
    try {
      const result = await runProcess('C:/Windows/System32/nvidia-smi.exe', ['--query-gpu=name,memory.total,memory.used,utilization.gpu', '--format=csv,noheader,nounits'], { env, timeoutMs: 3000 });
      const [name, total, used, utilisation] = result.stdout.trim().split(',').map(s => s.trim());
      gpuSamples.push({ seconds: (performance.now() - start) / 1000, name, totalMiB: Number(total), usedMiB: Number(used), utilisationPercent: Number(utilisation) });
    } catch {}
    try {
      const result = await runProcess('C:/Windows/System32/WindowsPowerShell/v1.0/powershell.exe', ['-NoProfile', '-Command', "Get-Process -Name 'chrome-headless-shell','ffmpeg' -ErrorAction SilentlyContinue | Select-Object ProcessName,Id,WorkingSet64,PeakWorkingSet64 | ConvertTo-Json -Compress"], { env, timeoutMs: 3000 });
      const rows = result.stdout.trim() ? JSON.parse(result.stdout) : [];
      processSamples.push({ seconds: (performance.now() - start) / 1000, processes: Array.isArray(rows) ? rows : [rows] });
    } catch {}
  }
  if (command === 'render') await sampleGpu();
  const sampler = command === 'render' ? setInterval(sampleGpu, 3000) : null;
  let result;
  try { result = await runProcess(bin, args, { env, timeoutMs: 900000, captureFailureOutput: true }); }
  catch (error) { result = { stdout: error.stdout ?? '', stderr: error.stderr ?? error.message, failed: true }; }
  finally { if (sampler) clearInterval(sampler); }
  const record = { command, elapsedSeconds: (performance.now() - start) / 1000, ...result,
    ...(command === 'render' ? { resources: { gpuSamples, processSamples, peakWholeDeviceUsedMiB: Math.max(0, ...gpuSamples.map(s => s.usedMiB)), note: 'Sampled whole-device VRAM and matching headless-Chrome/FFmpeg working sets; may include existing desktop applications or other HyperFrames processes, not isolated renderer allocation', nodePeakRssBytes: process.resourceUsage().maxRSS * 1024 } } : {}) };
  await atomicJson(resolve(dir, `review/${command}.json`), record);
  console.log(JSON.stringify({ id: study.id, command, elapsedSeconds: record.elapsedSeconds, failed: Boolean(record.failed), report: resolve(dir, `review/${command}.json`), ...(record.failed ? { stderr: record.stderr.slice(-1500) } : {}) }));
  if (result.failed) process.exitCode = 1;
}
