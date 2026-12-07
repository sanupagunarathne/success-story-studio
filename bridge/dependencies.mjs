import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runProcess } from './process.mjs';
import { transcriptionReady } from './whisper.mjs';

// Pins from the installed HyperFrames 0.10.2 TTS manager. Refuse missing or
// damaged caches before invoking its CLI, which otherwise downloads models.
const cachedFiles = [
  ['models/kokoro-v1.0.onnx', 325532387, '7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5'],
  ['voices/voices-v1.0.bin', 28214398, 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d'],
];

async function cacheValid(root) {
  for (const [name, bytes, hash] of cachedFiles) {
    const file = resolve(root, 'tts', name);
    if ((await stat(file)).size !== bytes) return false;
    const digest = createHash('sha256');
    for await (const chunk of createReadStream(file)) digest.update(chunk);
    if (digest.digest('hex') !== hash) return false;
  }
  return true;
}

export async function checkDependencies(config) {
  async function available(check) { try { return Boolean(await check()); } catch { return false; } }
  async function command(bin, args) {
    await runProcess(bin, args, { timeoutMs: 15000, env: config.env });
    return true;
  }
  const [hyperframes, pythonKokoro, cachedModels, ffprobe, ffmpeg] = await Promise.all([
    available(async () => (await stat(config.cli)).isFile()
      && JSON.parse(await readFile(resolve(config.cli, '../../package.json'), 'utf8')).version === '0.10.2'),
    available(() => command(config.python, ['-B', '-c', 'import kokoro_onnx, soundfile'])),
    available(() => cacheValid(config.cacheRoot)),
    available(() => command(config.ffprobe, ['-version'])),
    available(() => command(config.ffmpeg, ['-version'])),
  ]);
  return { hyperframes, pythonKokoro, cachedModels, ffprobe, ffmpeg, whisper: await transcriptionReady(config) };
}

export function ttsReady(dependencies) {
  return dependencies.hyperframes && dependencies.pythonKokoro && dependencies.cachedModels && dependencies.ffprobe;
}
