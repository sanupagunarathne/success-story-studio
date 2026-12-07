import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { verifyVideo } from '../bridge/media-verify.mjs';
import { localOllamaUrl, modelInfo } from '../bridge/ollama.mjs';

test('media verifier rejects stale narration before invoking tools', async t => {
  const root = await mkdtemp(resolve(tmpdir(), 'studio-media-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const audio = resolve(root, 'source.wav');
  await writeFile(audio, 'changed-source');
  await assert.rejects(verifyVideo('unused.mp4', audio, {}, { ffmpeg: 'missing', ffprobe: 'missing' }, 'old-hash'),
    { code: 'STALE_AUDIO' });
});

test('research configuration refuses remote Ollama and never falls back to Qwen', async () => {
  for (const url of ['https://127.0.0.1:11434', 'http://example.com', 'http://user:pass@localhost', 'http://localhost/path']) {
    assert.throws(() => localOllamaUrl(url));
  }
  assert.equal(localOllamaUrl(), 'http://127.0.0.1:11434');
  const config = { ollamaUrl: localOllamaUrl(), model: 'gemma3:4b' };
  const gemma = { name: 'gemma3:4b' };
  assert.deepEqual(await modelInfo(config, async () => ({ ok: true, json: async () => ({ models: [gemma] }) })), gemma);
  await assert.rejects(modelInfo(config, async () => ({ ok: true, json: async () => ({ models: [{ name: 'qwen3:4b' }] }) })),
    { code: 'MODEL_UNAVAILABLE' });
});

import { acquireProduction } from '../bridge/production-lock.mjs';
import { readFile } from 'node:fs/promises';
import { loadConfig } from '../bridge/config.mjs';
import { createBridge } from '../bridge/server.mjs';
import { once } from 'node:events';

test('narration lease excludes another worker and releases safely', async t => {
  const jobsRoot = await mkdtemp(resolve(tmpdir(), 'studio-lease-test-'));
  t.after(() => rm(jobsRoot, { recursive: true, force: true }));
  const release = await acquireProduction({ jobsRoot });
  try { await assert.rejects(acquireProduction({ jobsRoot }), { code: 'BUSY' }); }
  finally { await release(); }
  const next = await acquireProduction({ jobsRoot });
  await next();
});

test('malformed lease fails closed and preserves its contents', async t => {
  const jobsRoot = await mkdtemp(resolve(tmpdir(), 'studio-lease-test-'));
  t.after(() => rm(jobsRoot, { recursive: true, force: true }));
  const path = resolve(jobsRoot, '.production-lock.json');
  await writeFile(path, 'not-json');
  await assert.rejects(acquireProduction({ jobsRoot }), { code: 'BUSY' });
  assert.equal(await readFile(path, 'utf8'), 'not-json');
});

test('retired planning/render routes cannot start work', async t => {
  const config = loadConfig({ BRIDGE_TOKEN: 'test-token-'.repeat(5) });
  const server = createBridge(config, {
    dependencies: async () => { throw new Error('Unexpected tool request'); },
    generate: async () => { throw new Error('Unexpected synthesis'); },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const url = `http://127.0.0.1:${server.address().port}`;
  for (const route of ['/visual-plan','/cinematic-plan','/cinematic-plan/full-length','/production-jobs','/production-jobs/123/resume']) {
    const response = await fetch(url+route, { method: 'POST', headers: { Authorization: `Bearer ${config.token}` } });
    assert.equal(response.status,404);
  }
});
