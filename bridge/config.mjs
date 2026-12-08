import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localOllamaUrl } from './ollama.mjs';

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
    automationEnabled: env.SSS_MICROVM_ENABLED === '1',
    publishingEnabled: env.SSS_PUBLISHING_ENABLED === '1',
    dailyEnabled: env.SSS_DAILY_ENABLED === '1',
    allowAlternativeTopic: env.SSS_ALLOW_ALTERNATIVE_TOPIC === '1',
    ownerFormOrigin: env.SSS_OWNER_FORM_ORIGIN || 'http://localhost:5678',
    discoveryYear: integer(env.SSS_DISCOVERY_YEAR, new Date().getUTCFullYear()-1, 1901, 2100, 'SSS_DISCOVERY_YEAR'),
    quotaWaitSeconds: integer(env.SSS_QUOTA_WAIT_SECONDS, 3600, 0, 3600, 'SSS_QUOTA_WAIT_SECONDS'),
    skillsRoot: env.HYPERFRAMES_SKILLS_ROOT || resolve(homedir(),'.codex/plugins/cache/openai-curated-remote/hyperframes/0.1.2/skills'),
    productionMusic: env.SSS_PRODUCTION_MUSIC || resolve(projectRoot,'assets/audio/production-score.wav'),
    productionVoice: env.SSS_PRODUCTION_VOICE || 'am_adam',
    productionSpeed: Number(env.SSS_PRODUCTION_SPEED || '.95'),
    port: integer(env.BRIDGE_PORT, 3847, 1, 65535, 'BRIDGE_PORT'),
    bodyLimit: integer(env.BRIDGE_BODY_LIMIT_BYTES, 65536, 1024, 1048576, 'BRIDGE_BODY_LIMIT_BYTES'),
    timeoutMs: integer(env.BRIDGE_TTS_TIMEOUT_MS, 360000, 1000, 900000, 'BRIDGE_TTS_TIMEOUT_MS'),
    jobsRoot: resolve(projectRoot, 'production/jobs'),
    cli: resolve(projectRoot, 'node_modules/hyperframes/bin/hyperframes.mjs'),
    python: env.HYPERFRAMES_PYTHON || 'python',
    ffprobe: env.FFPROBE_PATH || 'ffprobe',
    ffmpeg: env.FFMPEG_PATH || 'ffmpeg',
    cacheRoot: env.HYPERFRAMES_CACHE_DIR || resolve(homedir(), '.cache/hyperframes'),
    ollamaUrl: localOllamaUrl(env.OLLAMA_URL || env.VISUAL_OLLAMA_URL),
    model: 'gemma3:4b',
    timingCache: resolve(projectRoot, '.cache/timing'),
    whisper: env.HYPERFRAMES_WHISPER_PATH || resolve(projectRoot, '.cache/whisper-runtime/b5907/whisper-cli.exe'),
    transcribeTimeoutMs: integer(env.WHISPER_TIMEOUT_MS || env.VISUAL_TRANSCRIBE_TIMEOUT_MS, 300000, 5000, 900000, 'WHISPER_TIMEOUT_MS'),
    env: { ...env, ORT_DISABLE_TELEMETRY: '1' },
  };
}
