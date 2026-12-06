import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir, readFile, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname, basename } from 'node:path';
import { once } from 'node:events';
import { loadConfig } from '../bridge/config.mjs';
import { createBridge } from '../bridge/server.mjs';
import { createVisualPlan, resolveGroups, schedule, canonicalizeScene } from '../visual/planner.mjs';
import { validateVisualInput } from '../visual/input.mjs';
import { align, makeBeats, validateEntries, wavInfo, obtainTiming } from '../visual/timing.mjs';
import { validatePlan } from '../visual/validate.mjs';
import { generateJson, localOllamaUrl, modelInfo } from '../visual/ollama.mjs';
import { schemaErrors, planSchema, directionSchema, modelSceneSchema } from '../visual/schema.mjs';
import { catalog } from '../visual/catalog.mjs';
import { sha, jobDirectory } from '../visual/common.mjs';
import { buildNative } from '../visual/native.mjs';

const id = '11111111-1111-4111-8111-111111111111';
const temporaryRoots = [];
after(async () => {
  const base = await realpath(tmpdir());
  for (const root of temporaryRoots) {
    const actual = await realpath(root);
    if (dirname(actual) !== base || !basename(actual).startsWith('studio-visual-')) throw new Error('Refusing unexpected test cleanup path');
    await rm(actual, { recursive: true, force: true });
  }
});
const script = 'Ideas connect. People build.';
const input = { topic: 'Ideas', narration: script, voice: 'af_nova', speed: .9, narrationMode: 'extractive-preview',
  aiReviewPassed: true, manualFactReviewRequired: false, claims: [{ id: 'claim-1', text: 'Ideas connect.', sourceIds: ['source-1'] }],
  sources: [{ id: 'source-1', url: 'https://example.org/source' }], audio: { jobId: id, durationSeconds: 5 }, status: 'approved', warnings: [] };
const object = () => ({ id: 'idea', assetId: 'object:bulb', purpose: 'An idea', role: 'metaphor', x: .5, y: .5,
  width: .25, height: .2, layer: 1, color: 'blue', text: '', claimIds: [], linkFrom: '', linkTo: '' });
const scene = (beatId = 'beat-1') => ({ id: 'scene', beatIds: [beatId], purpose: 'Explain connection', emotion: 'curiosity', intensity: .3,
  hierarchy: 'Idea first', spatialLogic: 'Central focus', continuity: 'The same idea continues', background: 'black', techniques: ['object metaphor'],
  objects: [object()], capabilityGaps: [], transition: { kind: 'iris', anchorOut: '', anchorIn: '', purpose: 'Follow the idea', frames: 12 },
  actions: [{ target: 'idea', kind: 'reveal', x: .5, y: .5, value: 1, ease: 'power3.out', purpose: 'Introduce idea', begin: 0, end: .2 }],
  camera: { from: { x: .5, y: .5 }, to: { x: .5, y: .5 }, fromZoom: 1, toZoom: 1.1, purpose: 'Focus attention', begin: 0, end: .8 } });
function wav() {
  const b = Buffer.alloc(10044); b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(1000, 24);
  b.writeUInt32LE(2000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(10000, 40); return b;
}
async function fixture() {
  const root = await mkdtemp(resolve(tmpdir(), 'studio-visual-'));
  temporaryRoots.push(root);
  const directory = resolve(root, id); await mkdir(directory);
  await writeFile(resolve(directory, 'script.txt'), script);
  await writeFile(resolve(directory, 'narration.wav'), wav());
  await writeFile(resolve(directory, 'metadata.json'), JSON.stringify({ jobId: id, status: 'completed', voice: 'af_nova', speed: .9, durationSeconds: 5 }));
  const config = { ...loadConfig({ BRIDGE_TOKEN: 'visual-test-token-'.repeat(3) }), jobsRoot: root };
  let calls = 0;
  const services = {
    modelInfo: async () => ({ digest: 'a'.repeat(64) }),
    obtainTiming: async () => ({ method: 'imported', granularity: 'phrase', entries: [{ text: 'Ideas connect.', start: 0, end: 2.5 }, { text: 'People build.', start: 2.5, end: 5 }],
      transcriptSha256: 'b'.repeat(64), wordErrorRate: 0, exactMatchRatio: 1, qualityWarnings: [] }),
    generateJson: async (_config, schema, _prompt, metrics) => {
      metrics.calls++; calls++;
      metrics.samples.push({ totalDurationSeconds: 0 });
      if (schema === directionSchema) return { direction: 'Follow ideas into collaboration.', warnings: [], groups: [
        { firstBeat: 'beat-1', purpose: 'An idea', emotion: 'curiosity', intensity: .3 },
        { firstBeat: 'beat-2', purpose: 'Collaboration', emotion: 'connection', intensity: .5 }] };
      const value = scene(calls === 2 ? 'beat-1' : 'beat-2');
      return schema === modelSceneSchema ? value : { scenes: [value] };
    },
  };
  return { config, services, root, directory, calls: () => calls };
}

test('published schema and catalog exactly match their authoritative module definitions', async () => {
  assert.deepEqual(JSON.parse(await readFile('schemas/visual-plan.v1.schema.json', 'utf8')), planSchema);
  assert.deepEqual(JSON.parse(await readFile('visual/asset-catalog.v1.json', 'utf8')), catalog);
});
test('schema rejects prototype-shaped extra fields and path-like scene IDs', () => {
  assert.ok(schemaErrors(JSON.parse('{"__proto__":{}}'), directionSchema).some(error => error.includes('unknown property')));
  const value = scene(); value.id = '../escape';
  assert.ok(schemaErrors(value, modelSceneSchema).some(error => error.includes('invalid identifier')));
});
test('V4.2 fields are accepted as untrusted data and malformed fields are refused', () => {
  assert.equal(validateVisualInput(input).aiReviewPassed, true);
  for (const value of [{ ...input, execute: 'code' }, { ...input, aiReviewPassed: 'true' }, { ...input, speed: '0.9' },
    { ...input, sources: {} }, { ...input, aspectRatio: 'square' }, { ...input, claims: [{ id: '../bad' }] }]) assert.throws(() => validateVisualInput(value));
  for (const origin of ['https://api.example.com', 'http://192.168.1.10', 'http://localhost/path', 'http://user:pass@localhost']) assert.throws(() => localOllamaUrl(origin));
});
test('word alignment measures insertions, substitutions and script anchors', () => {
  const entries = [{ text: 'Ideas connect. Humans build.', start: 0, end: 5 }];
  const result = align(script, entries);
  assert.equal(result.wordErrorRate, .25); assert.equal(result.exactMatchRatio, .75);
  assert.equal(result.mapping.has(2), false);
  const { beats } = makeBeats(script, entries, 5);
  assert.equal(beats[1].timingQuality, 'interpolated');
  assert.equal(beats[0].endFrame, beats[1].startFrame);
  assert.equal(beats.at(-1).endFrame, 150);
});
test('WAV duration is read from PCM bytes; malformed or truncated audio fails', () => {
  assert.equal(wavInfo(wav()).durationSeconds, 5);
  assert.throws(() => wavInfo(Buffer.from('wrong')));
  assert.throws(() => wavInfo(wav().subarray(0, 50)));
});
test('timings reject overlap, reversed ranges, nonfinite and out-of-audio times', () => {
  for (const entries of [[], [{ text: 'a', start: 1, end: 0 }], [{ text: 'a', start: 0, end: 6 }],
    [{ text: 'a', start: 0, end: 2 }, { text: 'b', start: 1, end: 3 }], [{ text: 'a', start: NaN, end: 1 }]]) assert.throws(() => validateEntries(entries, 5));
});
test('timestamp imports require exact script/audio fingerprints; estimates are explicit', async () => {
  const f = await fixture(), audioSha256 = sha(wav());
  const args = { input: { timestamps: { scriptSha256: 'stale', audioSha256, granularity: 'word', entries: [] } }, script, audioPath: 'unused',
    audioSha256, directory: f.directory, duration: 5, config: f.config };
  await assert.rejects(obtainTiming(args), { code: 'STALE_TIMING' });
  const estimated = await obtainTiming({ ...args, input: { timingMode: 'estimated' } });
  assert.equal(estimated.method, 'estimated'); assert.match(estimated.qualityWarnings[0], /not measured/);
  const imported = await obtainTiming({ ...args, input: { timestamps: { scriptSha256: sha(script), audioSha256, granularity: 'phrase', entries: [{ text: script, start: 0, end: 5 }] } } });
  assert.equal(imported.method, 'imported'); assert.equal(imported.granularity, 'phrase');
});
test('native timing fails closed without cached runtime/model and never invokes download', async () => {
  const f = await fixture(); let invoked = false;
  await assert.rejects(obtainTiming({ input: {}, script, audioPath: 'unused', audioSha256: sha(wav()), directory: f.directory, duration: 5,
    config: { ...f.config, whisper: resolve(f.root, 'missing'), timingCache: f.root }, run: async () => { invoked = true; } }), { code: 'TRANSCRIPTION_UNAVAILABLE' });
  assert.equal(invoked, false);
});
test('planning covers narration, preserves approval blockers and caches exact inputs', async () => {
  const f = await fixture();
  const result = await createVisualPlan(input, f.config, f.services);
  assert.equal(result.publicationReady, false); assert.equal(result.review.narrationStatus, 'requires-manual-review');
  assert.equal(result.review.upstreamAiReviewPassed, true); assert.equal(result.review.upstreamStatus, 'approved');
  assert.equal(result.review.upstreamManualFactReviewRequired, false);
  assert.deepEqual(schemaErrors(result.plan, planSchema), []); assert.deepEqual(result.plan.validation.errors, []);
  assert.equal(result.plan.scenes[1].startFrame, result.plan.scenes[0].endFrame);
  const again = await createVisualPlan(input, f.config, f.services);
  assert.equal(again.cached, true); assert.equal(f.calls(), 3);
  assert.equal(JSON.parse(await readFile(resolve(f.directory, 'metadata.json'), 'utf8')).status, 'completed');
});
test('a failed later scene can reuse validated stages for the exact same input', async () => {
  const f = await fixture(), original = f.services.generateJson; let failed = false;
  f.services.generateJson = async (...args) => {
    const value = await original(...args);
    if (!failed && args[1] === modelSceneSchema && value.beatIds[0] === 'beat-2') { failed = true; throw new Error('Development interruption'); }
    return value;
  };
  await assert.rejects(createVisualPlan(input, f.config, f.services));
  const result = await createVisualPlan(input, f.config, f.services);
  assert.equal(result.plan.generation.resumedScenes, 1); assert.equal(result.plan.scenes.length, 2);
  assert.equal(f.calls(), 4);
});
test('invalid cross-scene match references receive an explicit bounded transition repair', async () => {
  const f = await fixture(), original = f.services.generateJson;
  f.services.generateJson = async (...args) => {
    if (args[1].properties?.repairs) {
      args[3].calls++;
      return { repairs: [{ sceneId: 'scene-1', transition: scene().transition }] };
    }
    const value = await original(...args);
    if (args[1] === modelSceneSchema && value.beatIds[0] === 'beat-1') value.transition = { ...value.transition, kind: 'match', anchorOut: 'missing', anchorIn: 'missing' };
    return value;
  };
  const result = await createVisualPlan(input, f.config, f.services);
  assert.equal(result.plan.scenes[0].transition.kind, 'iris'); assert.equal(result.plan.generation.repairCalls, 1);
});
test('only empty-field sentinels are normalized; substantive proposals remain for validation', () => {
  const value = scene(); value.objects[0].text = 'none'; value.objects[0].linkFrom = 'N/A';
  assert.equal(canonicalizeScene(value), 2); assert.equal(value.objects[0].text, '');
  value.objects[0].text = 'Invented revenue'; assert.equal(canonicalizeScene(value), 0); assert.equal(value.objects[0].text, 'Invented revenue');
});
test('job mismatches and path traversal fail before model generation', async () => {
  const f = await fixture();
  for (const change of [{ narration: 'New script.' }, { voice: 'am_adam' }, { audio: { jobId: id, durationSeconds: 9 } }]) await assert.rejects(createVisualPlan({ ...input, ...change }, f.config, f.services), { code: 'JOB_MISMATCH' });
  await assert.rejects(jobDirectory(f.root, '../elsewhere'), { code: 'INVALID_JOB' }); assert.equal(f.calls(), 0);
});
test('validator rejects invented labels, bad evidence references and timing conflicts', async () => {
  const f = await fixture(), { plan } = await createVisualPlan(input, f.config, f.services);
  const p = structuredClone(plan); p.scenes[0].objects[0].text = 'Revenue grew 90 percent'; p.scenes[0].objects[0].claimIds = ['fake'];
  p.scenes[1].startFrame--;
  const errors = validatePlan(p, script).errors.join(' ');
  assert.match(errors, /quote the narration/); assert.match(errors, /unknown claim/); assert.match(errors, /scene timing/);
});
test('novel concepts and unsupported character/3D actions remain explicit capability gaps', async () => {
  const f = await fixture(), { plan } = await createVisualPlan(input, f.config, f.services);
  plan.scenes[0].objects[0].assetId = 'novel:folding-city'; plan.scenes[0].capabilityGaps.push('Needs 3D fold simulation');
  const validation = validatePlan(plan, script);
  assert.equal(validation.errors.length, 0); assert.equal(validation.nativeAdapterReady, false); assert.match(validation.capabilityGaps.join(' '), /fold/);
  await assert.rejects(buildNative({ ...plan, validation }, { output: resolve(f.root, 'native'), sourceAudio: 'unused', projectRoot: '.' }), { code: 'CAPABILITY_GAP' });
});
test('native adapter emits timed portrait/landscape compositions and keeps the audio source', async () => {
  const f = await fixture(), { plan } = await createVisualPlan(input, f.config, f.services);
  plan.format.aspectRatio = '16:9'; plan.format.width = 1920; plan.format.height = 1080;
  plan.validation = validatePlan(plan, script);
  const output = resolve(f.root, 'native');
  await buildNative(plan, { output, sourceAudio: resolve(f.directory, 'narration.wav'), projectRoot: resolve('.') });
  const html = await readFile(resolve(output, 'index.html'), 'utf8');
  assert.match(html, /data-width="1920" data-height="1080"/); assert.match(html, /data-duration="5"/);
  assert.match(html, /data-media-start="0"/); assert.match(html, /data-composition-src="compositions\/scene-1.html"/);
  const sceneHtml = await readFile(resolve(output, 'compositions/scene-1.html'), 'utf8');
  assert.match(sceneHtml, /gsap.timeline\(\{paused:true\}\)/); assert.doesNotMatch(sceneHtml, /requestAnimationFrame|Math.random|fetch\(/);
  assert.equal(sha(await readFile(resolve(output, 'assets/narration.wav'))), sha(wav()));
});
test('grouping cannot reorder/omit/duplicate narration and actions cannot reverse time', () => {
  const { beats } = makeBeats(script, [{ text: script, start: 0, end: 5 }], 5);
  assert.throws(() => resolveGroups([{ firstBeat: 'beat-2', lastBeat: 'beat-2' }], beats));
  const s = scene(); s.actions[0].begin = .8; s.actions[0].end = .2;
  assert.throws(() => schedule(s, { id: 'scene-1', startFrame: 0, endFrame: 150 }));
});
test('model invalid JSON/schema uses at most one repair and bounded settings', async () => {
  const config = loadConfig({ BRIDGE_TOKEN: 'test-token-'.repeat(5) }), metrics = { calls: 0, repairCalls: 0, samples: [] };
  const fetcher = async (_url, request) => {
    const body = JSON.parse(request.body); assert.equal(body.keep_alive, 0); assert.equal(body.model, 'gemma3:4b');
    return new Response(JSON.stringify({ message: { content: '{}' }, done_reason: 'stop' }));
  };
  await assert.rejects(generateJson(config, directionSchema, 'test', metrics, fetcher), { code: 'INVALID_MODEL_OUTPUT' });
  assert.equal(metrics.calls, 2); assert.equal(metrics.repairCalls, 1);
});
test('missing local Ollama is a dependency error, not an installation or remote fallback', async () => {
  const config = loadConfig({ BRIDGE_TOKEN: 'test-token-'.repeat(5) });
  await assert.rejects(modelInfo(config, async () => { throw new TypeError('Connection refused'); }), { code: 'MODEL_UNAVAILABLE', status: 503 });
  await assert.rejects(modelInfo(config, async () => new Response(JSON.stringify({ models: [] }))), { code: 'MODEL_UNAVAILABLE', status: 503 });
});
test('oversized model responses stop after one request with a distinct output-limit error', async () => {
  const config = loadConfig({ BRIDGE_TOKEN: 'test-token-'.repeat(5) }), metrics = { calls: 0, repairCalls: 0, samples: [] };
  await assert.rejects(generateJson(config, directionSchema, 'test', metrics, async () => new Response('x'.repeat(600000))), { code: 'MODEL_OUTPUT_LIMIT', status: 502 });
  assert.equal(metrics.calls, 1);
});
test('visual-plan endpoint requires authentication, shares the production slot, and does not require TTS readiness', async t => {
  const config = loadConfig({ BRIDGE_TOKEN: 'visual-test-token-'.repeat(3) }); let release;
  const held = new Promise(resolve => { release = resolve; }); let entered;
  const started = new Promise(resolve => { entered = resolve; });
  const server = createBridge(config, { lease: async () => async () => {}, dependencies: async () => ({}), plan: async () => { entered(); await held; return { publicationReady: false }; } });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => { release(); server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (path, auth = '') => fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth }, body: JSON.stringify(input) });
  assert.equal((await post('/visual-plan')).status, 401);
  const running = post('/visual-plan', `Bearer ${config.token}`); await started;
  assert.equal((await post('/tts', `Bearer ${config.token}`)).status, 429);
  assert.equal((await (await fetch(url + '/health')).json()).busy, true);
  release(); assert.equal((await running).status, 200);
});
