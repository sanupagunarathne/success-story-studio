import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { once } from 'node:events';
import { loadConfig } from '../bridge/config.mjs';
import { createBridge, validateInput } from '../bridge/server.mjs';
import { createTtsJob } from '../bridge/jobs.mjs';
import { runProcess } from '../bridge/process.mjs';

const token = 'bridge-test-token-'.repeat(3);
const config = loadConfig({ BRIDGE_TOKEN: token });
const ready = { hyperframes: true, pythonKokoro: true, cachedModels: true, ffprobe: true, ffmpeg: true };
const input = { topic: 'A small beginning', narration: 'She kept trying.\nThen she found a better way.', voice: 'af_nova', speed: 1.05 };

async function endpoint(t, overrides = {}, options = {}) {
  const server = createBridge({ ...config, ...options }, { lease: async () => async () => {}, dependencies: async () => ready, ...overrides });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  return `http://127.0.0.1:${server.address().port}`;
}
function post(url, body = input, headers = {}) {
  return fetch(url + '/tts', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...headers }, body: JSON.stringify(body) });
}
async function temporary(t) {
  const directory = await mkdtemp(resolve(tmpdir(), 'studio-bridge-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return { ...config, jobsRoot: directory };
}

test('health exposes readiness and busy state without paths or secrets', async t => {
  const url = await endpoint(t);
  const response = await fetch(url + '/health');
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.ready, true);
  assert.equal(result.busy, false);
  assert.deepEqual(result.dependencies, ready);
  assert.ok(!JSON.stringify(result).includes(token));
  assert.ok(!JSON.stringify(result).includes(config.cli));
});

test('health stays available when TTS dependencies are unavailable; TTS returns 503', async t => {
  const url = await endpoint(t, { dependencies: async () => ({ ...ready, cachedModels: false }) });
  assert.equal((await (await fetch(url + '/health')).json()).ready, false);
  assert.equal((await post(url)).status, 503);
});

test('missing, wrong, or differently cased bearer tokens are rejected before generation', async t => {
  let calls = 0;
  const url = await endpoint(t, { generate: async () => { calls++; } });
  for (const Authorization of ['', 'Bearer wrong', `bearer ${token}`, `Bearer ${token}extra`]) {
    assert.equal((await post(url, input, { Authorization })).status, 401);
  }
  assert.equal(calls, 0);
});

test('strict input rejects malformed shapes, extra fields, missing or excessive text and controls', async t => {
  const url = await endpoint(t);
  for (const body of [null, [], 'text', {}, { ...input, topic: ' ' }, { ...input, narration: '' },
    { ...input, topic: 'x'.repeat(201) }, { ...input, narration: 'x'.repeat(12001) },
    { ...input, narration: 'hello\u0000world' }, { ...input, audioPath: '../elsewhere.wav' }]) {
    assert.equal((await post(url, body)).status, 400);
  }
});

test('only approved voices and finite numeric speeds in range are accepted', async t => {
  const url = await endpoint(t, { generate: async body => body });
  for (const voice of ['af_heart', 'am_michael', '', null, ['af_nova'], '--help']) {
    assert.equal((await post(url, { ...input, voice })).status, 400);
  }
  for (const speed of [0.849, 1.151, '1.0', null, true, {}, NaN, Infinity]) {
    assert.equal((await post(url, { ...input, speed })).status, 400);
  }
  for (const voice of ['am_adam', 'af_nova']) {
    for (const speed of [0.85, 1, 1.15]) assert.equal((await post(url, { ...input, voice, speed })).status, 200);
  }
  assert.throws(() => validateInput({ ...input, speed: Infinity }));
});

test('malformed JSON, content type, unknown routes and body overflow have distinct errors', async t => {
  const url = await endpoint(t, {}, { bodyLimit: 1024 });
  const bad = await fetch(url + '/tts', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{oops' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, 'INVALID_JSON');
  assert.equal((await post(url, input, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post(url, { ...input, narration: 'x'.repeat(2000) })).status, 413);
  assert.equal((await fetch(url + '/missing')).status, 404);
});

test('accepted jobs create isolated directories, text and completed metadata; args contain no narration', async t => {
  const options = await temporary(t);
  const calls = [];
  const run = async (command, args) => {
    calls.push({ command, args });
    if (command === process.execPath) {
      await writeFile(args[args.indexOf('--output') + 1], Buffer.alloc(100));
      return { stdout: '{}' };
    }
    return { stdout: JSON.stringify({ streams: [{ codec_type: 'audio' }], format: { duration: '7.25' } }) };
  };
  const url = await endpoint(t, { generate: body => createTtsJob(body, options, run) });
  const response = await post(url);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.match(result.jobId, /^[a-f0-9-]{36}$/);
  assert.equal(result.durationSeconds, 7.25);
  assert.equal(result.status, 'completed');
  const directory = resolve(options.jobsRoot, result.jobId);
  assert.equal(result.audioPath, resolve(directory, 'narration.wav'));
  assert.equal(await readFile(resolve(directory, 'script.txt'), 'utf8'), input.narration);
  assert.equal(JSON.parse(await readFile(resolve(directory, 'metadata.json'))).status, 'completed');
  assert.equal(calls[0].args.includes(input.narration), false);
  assert.deepEqual(calls[0].args.slice(1, 4), ['tts', '--text-file', resolve(directory, 'script.txt')]);
  assert.equal(calls[0].args[calls[0].args.indexOf('--voice') + 1], input.voice);
  assert.equal(calls[0].args[calls[0].args.indexOf('--speed') + 1], String(input.speed));
  const second = await (await post(url)).json();
  assert.notEqual(second.jobId, result.jobId);
});

test('subprocess failures and timeouts persist failed jobs, sanitize errors and release slot', async t => {
  const options = await temporary(t);
  let timeout = false;
  const url = await endpoint(t, { generate: body => createTtsJob(body, options, async () => {
    throw Object.assign(new Error(`private details ${token}`), { code: timeout ? 'PROCESS_TIMEOUT' : 'PROCESS_FAILED' });
  }) });
  let response = await post(url);
  assert.equal(response.status, 500);
  const result = await response.json();
  assert.equal(result.error.code, 'TTS_FAILED');
  assert.ok(!JSON.stringify(result).includes(token));
  assert.equal(JSON.parse(await readFile(resolve(options.jobsRoot, result.jobId, 'metadata.json'))).status, 'failed');
  timeout = true;
  response = await post(url);
  assert.equal(response.status, 504);
  assert.equal((await response.json()).error.code, 'TTS_TIMEOUT');
  assert.equal((await readdir(options.jobsRoot)).length, 2);
});

test('invalid FFprobe output fails rather than reporting a successful job', async t => {
  const options = await temporary(t);
  for (const stdout of ['not json', '{}', '{"streams":[{"codec_type":"audio"}],"format":{"duration":"NaN"}}',
    '{"streams":[],"format":{"duration":"3.2"}}', '{"streams":[{"codec_type":"audio"}],"format":{"duration":"0"}}']) {
    await assert.rejects(createTtsJob(input, options, async (command, args) => {
      if (command === process.execPath) await writeFile(args[args.indexOf('--output') + 1], Buffer.alloc(100));
      return { stdout };
    }), { code: 'TTS_FAILED' });
  }
});

test('only one request runs at once; health remains responsive and slot recovers', async t => {
  let release, started;
  const pending = new Promise(resolve => { release = resolve; });
  const entered = new Promise(resolve => { started = resolve; });
  let count = 0;
  const url = await endpoint(t, { generate: async () => { count++; started(); await pending; return { status: 'completed' }; } });
  const first = post(url);
  await entered;
  const second = await post(url);
  assert.equal(second.status, 429);
  assert.equal(second.headers.get('retry-after'), '5');
  assert.equal((await (await fetch(url + '/health')).json()).busy, true);
  assert.equal(count, 1);
  release();
  assert.equal((await first).status, 200);
  assert.equal((await post(url)).status, 200);
});

test('native process runner handles failure, missing executable, timeout and literal arguments', async () => {
  const literal = 'hello; $(not-a-command) & "quotes"';
  const result = await runProcess(process.execPath, ['-e', 'process.stdout.write(process.argv[1])', literal]);
  assert.equal(result.stdout, literal);
  await assert.rejects(runProcess(process.execPath, ['-e', 'process.exit(2)']), { code: 'PROCESS_FAILED' });
  await assert.rejects(runProcess('studio-no-such-executable-123', []));
  await assert.rejects(runProcess(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], { timeoutMs: 100 }), { code: 'PROCESS_TIMEOUT' });
});

test('configuration refuses missing/placeholder secrets, public binding and invalid bounds', () => {
  for (const env of [{}, { BRIDGE_TOKEN: 'short' }, { BRIDGE_TOKEN: 'REPLACE_WITH_A_RANDOM_TOKEN_AT_LEAST_32_CHARACTERS' },
    { BRIDGE_TOKEN: token, BRIDGE_HOST: '8.8.8.8' }, { BRIDGE_TOKEN: token, BRIDGE_HOST: '192.168.1.999' },
    { BRIDGE_TOKEN: token, BRIDGE_PORT: 'NaN' }, { BRIDGE_TOKEN: token, BRIDGE_TTS_TIMEOUT_MS: '-1' }]) {
    assert.throws(() => loadConfig(env));
  }
  assert.equal(loadConfig({ BRIDGE_TOKEN: token }).host, '127.0.0.1');
  assert.equal(loadConfig({ BRIDGE_TOKEN: token, BRIDGE_HOST: '0.0.0.0' }).port, 3847);
});
