// The user explicitly requested the installed HyperFrames 0.10.2 contract.
// Never resolves or downloads a different CLI or installs skills.
import { dirname, delimiter } from 'node:path';
import { loadConfig } from '../bridge/config.mjs';
import { runProcess } from '../bridge/process.mjs';
import { atomicJson } from '../bridge/common.mjs';
const config = loadConfig(), args = process.argv.slice(2), started = performance.now();
let result;
try {
  result = await runProcess(process.execPath, [config.cli, ...args], { timeoutMs: 900000, captureFailureOutput: true,
    env: { ...config.env, PATH: `${dirname(config.ffmpeg)}${delimiter}${config.env.PATH || ''}`, HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_FFMPEG_PATH: config.ffmpeg, HYPERFRAMES_FFPROBE_PATH: config.ffprobe } });
} catch (error) {
  result = { stdout: error.stdout || '', stderr: error.stderr || error.message, failed: true };
  process.exitCode = 1;
}
console.log(result.stdout); if (result.stderr) console.error(result.stderr);
await atomicJson(`.cache/hf-${args[0]}-result.json`, { args, elapsedSeconds: (performance.now() - started) / 1000, ...result });
