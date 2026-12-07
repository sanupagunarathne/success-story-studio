// Thin launcher for native HyperFrames Whisper, using the existing pinned cache.
import { resolve, dirname, delimiter } from 'node:path';
import { loadConfig } from './config.mjs';
import { transcriptionReady } from './whisper.mjs';
import { runProcess } from './process.mjs';

try {
  const [audio, output] = process.argv.slice(2);
  if (!audio || !output) throw new Error('Usage: npm run transcribe -- EXISTING_AUDIO OUTPUT_DIRECTORY');
  const config = loadConfig();
  if (!await transcriptionReady(config)) throw new Error('Existing Whisper runtime/model is missing or damaged; no download attempted');
  const env = { ...config.env, HYPERFRAMES_CACHE_DIR: config.timingCache,
    HYPERFRAMES_WHISPER_PATH: config.whisper, HYPERFRAMES_NO_TELEMETRY: '1',
    PATH: `${dirname(config.ffmpeg)}${delimiter}${config.env.PATH || config.env.Path || ''}` };
  const result = await runProcess(process.execPath, [config.cli, 'transcribe', resolve(audio),
    '--engine', 'whisper', '--model', 'tiny.en', '--language', 'en', '--no-runtime-install',
    '--dir', resolve(output), '--timeout', String(config.transcribeTimeoutMs), '--json'],
    { timeoutMs: config.transcribeTimeoutMs + 30000, env });
  process.stdout.write(result.stdout);
} catch (error) {
  console.error(error.code || error.message);
  process.exitCode = 1;
}
