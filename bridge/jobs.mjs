import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, rename, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runProcess } from './process.mjs';

export async function createTtsJob(input, config, run = runProcess) {
  const jobId = randomUUID();
  const directory = resolve(config.jobsRoot, jobId);
  const script = resolve(directory, 'script.txt');
  const audioPath = resolve(directory, 'narration.wav');
  const metadataPath = resolve(directory, 'metadata.json');
  const metadata = { jobId, status: 'running', ...input, createdAt: new Date().toISOString() };
  async function save() {
    await writeFile(metadataPath + '.tmp', JSON.stringify(metadata, null, 2) + '\n', { mode: 0o600 });
    await rename(metadataPath + '.tmp', metadataPath);
  }
  await mkdir(config.jobsRoot, { recursive: true });
  await mkdir(directory);
  try {
    await writeFile(script, input.narration, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    await save();
    await run(process.execPath, [config.cli, 'tts', '--text-file', script, '--voice', input.voice,
      '--speed', String(input.speed), '--output', audioPath, '--json'], { onSpawn: config.onSpawn, timeoutMs: config.timeoutMs, env: config.env });
    if (!(await stat(audioPath)).isFile() || (await stat(audioPath)).size < 44) throw new Error('Missing audio');
    const { stdout } = await run(config.ffprobe, ['-v', 'error', '-select_streams', 'a:0',
      '-show_entries', 'stream=codec_type:format=duration', '-of', 'json', audioPath], { onSpawn: config.onSpawn, timeoutMs: 15000, env: config.env });
    const info = JSON.parse(stdout);
    const durationSeconds = Number(info.format?.duration);
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || info.streams?.[0]?.codec_type !== 'audio') {
      throw new Error('Invalid audio duration');
    }
    const result = { jobId, status: 'completed', topic: input.topic, voice: input.voice, speed: input.speed, audioPath, durationSeconds };
    Object.assign(metadata, result, { completedAt: new Date().toISOString() });
    await save();
    return result;
  } catch (error) {
    const code = error.code === 'PROCESS_TIMEOUT' ? 'TTS_TIMEOUT' : 'TTS_FAILED';
    Object.assign(metadata, { status: 'failed', error: { code }, completedAt: new Date().toISOString() });
    // Preserve the original failure even if the disk is full or unavailable.
    await save().catch(() => {});
    throw Object.assign(new Error(code === 'TTS_TIMEOUT' ? 'Audio generation timed out' : 'Audio generation or probing failed'), { code, jobId });
  }
}
