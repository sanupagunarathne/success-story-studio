import { failure } from './common.mjs';
export function localOllamaUrl(value) {
  const url = new URL(value || 'http://127.0.0.1:11434');
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw failure('INVALID_CONFIG', 'Ollama must use a local loopback HTTP origin');
  return url.origin;
}
export async function modelInfo(config, fetcher = fetch) {
  let model;
  try {
    const response = await fetcher(`${config.ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Ollama unavailable');
    model = (await response.json()).models?.find(model => model.name === config.model);
  } catch { throw failure('MODEL_UNAVAILABLE', 'Local Ollama unavailable', 503); }
  if (!model) throw failure('MODEL_UNAVAILABLE', 'Configured local Gemma model is not installed; no automatic download', 503);
  return model;
}
