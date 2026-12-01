import { mkdir, readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig } from '../bridge/config.mjs';
import { runProcess } from '../bridge/process.mjs';
import { atomicJson, json, sha } from '../visual/common.mjs';
const config = loadConfig(), root = resolve('examples/phase4/native-proof'), video = resolve(root, 'phase4-demo.mp4');
const args = { timeoutMs: 120000, env: config.env, captureFailureOutput: true };
const probe = JSON.parse((await runProcess(config.ffprobe, ['-v', 'error', '-show_entries',
  'stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,duration,sample_rate,channels:format=duration,size', '-of', 'json', video], args)).stdout);
const picture = probe.streams.find(stream => stream.codec_type === 'video'), audio = probe.streams.find(stream => stream.codec_type === 'audio');
if (picture?.width !== 1080 || picture.height !== 1920 || picture.r_frame_rate !== '30/1' || Number(picture.nb_frames) !== 495 || !audio || Math.abs(Number(probe.format.duration) - 16.5) > .04) throw new Error('Unexpected proof video format');
await runProcess(config.ffmpeg, ['-v', 'error', '-i', video, '-f', 'null', '-'], args);
// Audio output is small (~0.8 MB). execFile's explicit maxBuffer avoids the
// production subprocess runner's deliberately smaller text-output budget.
const { execFile } = await import('node:child_process');
const pcm = parameters => new Promise((resolve, reject) => execFile(config.ffmpeg, parameters, { encoding: 'buffer', windowsHide: true,
  timeout: 120000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => error ? reject(error) : resolve(stdout)));
const manifest = await json(resolve(root, 'adapter-manifest.json'));
const reference = await pcm(['-v', 'error', '-ss', String(manifest.startFrame / 30), '-i', resolve(root, 'assets/narration.wav'), '-t', '16.5', '-ar', '24000', '-ac', '1', '-f', 's16le', '-']);
const decoded = await pcm(['-v', 'error', '-i', video, '-vn', '-ar', '24000', '-ac', '1', '-f', 's16le', '-']);
const ref = new Int16Array(reference.buffer, reference.byteOffset, reference.length / 2);
const out = new Int16Array(decoded.buffer, decoded.byteOffset, decoded.length / 2);
let best = { correlation: -1, lagMilliseconds: 0 };
for (let lag = -2400; lag <= 2400; lag += 24) {
  let xy = 0, xx = 0, yy = 0;
  const from = Math.max(0, -lag), to = Math.min(ref.length, out.length - lag);
  for (let i = from; i < to; i += 8) { const x = ref[i], y = out[i + lag]; xy += x * y; xx += x * x; yy += y * y; }
  const correlation = xy / Math.sqrt(xx * yy);
  if (correlation > best.correlation) best = { correlation, lagMilliseconds: lag / 24 };
}
if (best.correlation < .9 || Math.abs(best.lagMilliseconds) > 34) throw new Error('Decoded narration does not align with the intended source excerpt');
await mkdir(resolve(root, 'review'), { recursive: true });
for (const time of [2.7, 6.08, 11.5]) await runProcess(config.ffmpeg, ['-v', 'error', '-y', '-ss', String(time), '-i', video,
  '-frames:v', '1', resolve(root, `review/rendered-${time}s.png`)], args);
const report = { technicalDevelopmentOnly: true, publicationReady: false, probe, fullDecodePassed: true,
  audioCorrelation: { ...best, searchWindowMilliseconds: [-100, 100], sampleStepMilliseconds: 1, method: 'Normalized PCM correlation after native resampling, compared to source at frame 997; not a listening or factual test.' },
  videoBytes: (await stat(video)).size, videoSha256: sha(await readFile(video)), render: await json('.cache/hf-render-result.json') };
await atomicJson('examples/phase4/render-verification.json', report);
console.log(JSON.stringify({ probe, fullDecodePassed: true, audioCorrelation: report.audioCorrelation, videoBytes: report.videoBytes,
  renderElapsedSeconds: report.render.elapsedSeconds }));
