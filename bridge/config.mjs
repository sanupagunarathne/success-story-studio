import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localOllamaUrl } from '../visual/ollama.mjs';

export const projectRoot = fileURLToPath(new URL('../', import.meta.url));

function integer(value, fallback, min, max, name) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(number) || number < min || number > max) throw new Error(`Invalid ${name}`);
  return number;
}

export function loadConfig(env = process.env) {
  const token = env.BRIDGE_TOKEN;
  if (!token || token.startsWith('REPLACE_') || token.length < 32 || token.length > 256 || /\s/.test(token)) {
    throw new Error('BRIDGE_TOKEN must contain 32–256 characters without whitespace');
  }
  const host = env.BRIDGE_HOST || '127.0.0.1';
  if (!['127.0.0.1', '0.0.0.0'].includes(host) && !/^10\.(\d{1,3}\.){2}\d{1,3}$/.test(host)
      && !/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) && !/^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host)) {
    throw new Error('BRIDGE_HOST must be loopback, 0.0.0.0, or a private IPv4 address');
  }
  if (host.split('.').some(part => Number(part) > 255)) throw new Error('Invalid BRIDGE_HOST');
  return {
    token, host,
    port: integer(env.BRIDGE_PORT, 3847, 1, 65535, 'BRIDGE_PORT'),
    bodyLimit: integer(env.BRIDGE_BODY_LIMIT_BYTES, 65536, 1024, 1048576, 'BRIDGE_BODY_LIMIT_BYTES'),
    timeoutMs: integer(env.BRIDGE_TTS_TIMEOUT_MS, 360000, 1000, 900000, 'BRIDGE_TTS_TIMEOUT_MS'),
    jobsRoot: resolve(projectRoot, 'production/jobs'),
    cli: resolve(projectRoot, 'node_modules/hyperframes/bin/hyperframes.mjs'),
    python: env.HYPERFRAMES_PYTHON || 'python',
    ffprobe: env.FFPROBE_PATH || 'ffprobe',
    ffmpeg: env.FFMPEG_PATH || 'ffmpeg',
    cacheRoot: env.HYPERFRAMES_CACHE_DIR || resolve(homedir(), '.cache/hyperframes'),
    ollamaUrl: localOllamaUrl(env.VISUAL_OLLAMA_URL),
    model: 'gemma3:4b',
    contextLength: integer(env.VISUAL_CONTEXT_LENGTH, 6144, 2048, 32768, 'VISUAL_CONTEXT_LENGTH'),
    maxOutputTokens: integer(env.VISUAL_MAX_OUTPUT_TOKENS, 3000, 512, 6000, 'VISUAL_MAX_OUTPUT_TOKENS'),
    batchSize: integer(env.VISUAL_BATCH_SIZE, 1, 1, 3, 'VISUAL_BATCH_SIZE'),
    fullLengthBatchSize: integer(env.VISUAL_FULL_LENGTH_BATCH_SIZE, 3, 1, 4, 'VISUAL_FULL_LENGTH_BATCH_SIZE'),
    planTimeoutMs: integer(env.VISUAL_MODEL_TIMEOUT_MS, 240000, 1000, 900000, 'VISUAL_MODEL_TIMEOUT_MS'),
    planJobTimeoutMs: integer(env.VISUAL_JOB_TIMEOUT_MS, 1800000, 1000, 3600000, 'VISUAL_JOB_TIMEOUT_MS'),
    transcribeTimeoutMs: integer(env.VISUAL_TRANSCRIBE_TIMEOUT_MS, 300000, 5000, 900000, 'VISUAL_TRANSCRIBE_TIMEOUT_MS'),
    productionCheckTimeoutMs: integer(env.PRODUCTION_CHECK_TIMEOUT_MS, 300000, 10000, 600000, 'PRODUCTION_CHECK_TIMEOUT_MS'),
    productionRenderTimeoutMs: integer(env.PRODUCTION_RENDER_TIMEOUT_MS, 1200000, 10000, 1800000, 'PRODUCTION_RENDER_TIMEOUT_MS'),
    timingCache: resolve(projectRoot, '.cache/timing'),
    whisper: env.HYPERFRAMES_WHISPER_PATH || resolve(projectRoot, '.cache/whisper-runtime/b5907/whisper-cli.exe'),
    env: { ...env, ORT_DISABLE_TELEMETRY: '1' },
  };
}
