import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, mkdir, writeFile, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname, basename } from 'node:path';
import { studies } from '../scripts/phase4b-fixtures.mjs';
import { compileDirection, inspectDirection, inspectMotion, fitCamera } from '../visual/cinematic.mjs';
import { cinematicSchema, cinematicCatalog } from '../visual/cinematic-schema.mjs';
import { schemaErrors } from '../visual/schema.mjs';
import { tokens } from '../visual/timing.mjs';
import { createBridge } from '../bridge/server.mjs';
import { createCinematicPlan } from '../visual/cinematic-planner.mjs';
import { loadConfig } from '../bridge/config.mjs';
import { sha } from '../visual/common.mjs';
import { solvePose, createPose } from '../src/character.js';
import { validatePlan } from '../visual/validate.mjs';

const study = studies[0];
function timing(script) { return { method: 'imported', entries: tokens(script).map((t, i, all) => ({ text: t.text, start: i * 16 / all.length, end: (i + 1) * 16 / all.length })) }; }
const compile = (direction = study.direction) => compileDirection(direction, { script: study.narration, timing: timing(study.narration), duration: 16 });

test('cinematic contract and catalogue snapshots match authoritative modules', async () => {
  assert.deepEqual(JSON.parse(await readFile('schemas/creative-direction.v2.schema.json')), cinematicSchema);
  assert.deepEqual(JSON.parse(await readFile('visual/asset-catalog.v2.json')), cinematicCatalog);
});
test('semantic direction compiles meaning and actual cue anchors without model coordinates', () => {
  assert.deepEqual(schemaErrors(study.direction, cinematicSchema), []);
  const plan = compile();
  assert.equal(plan.frameCount, 480);
  assert.equal(plan.beats[0].startFrame, 0);
  assert.equal(plan.beats.at(-1).endFrame, 480);
  assert.ok(plan.beats[2].startFrame > plan.beats[1].startFrame);
  assert.deepEqual(inspectMotion(plan).errors, []);
  assert.equal(plan.entities.find(e => e.id === 'first').contact.target, 'crossing');
  assert.equal(plan.review.publicationReady, false);
});
test('both hand-directed studies compile without conflicting motion', () => {
  for (const s of studies.filter(s => s.direction)) {
    const plan = compileDirection(s.direction, { script: s.narration, timing: timing(s.narration), duration: 16 });
    assert.deepEqual(inspectMotion(plan).errors, []);
  }
});
test('semantic validation rejects invented copy, reversed cues and unlabelled nodes', () => {
  const d = structuredClone(study.direction);
  d.entities[0].kind = 'node';
  d.scenes[0].beats[0].caption = 'Guaranteed success';
  d.scenes[0].beats.reverse();
  const errors = inspectDirection(d, study.narration).errors.join(';');
  assert.match(errors, /quote narration/);
  assert.match(errors, /narration order/);
  assert.match(errors, /need a label/);
});
test('unsupported assembly, contact, self-links and unbound quantities fail explicitly', () => {
  const d = structuredClone(study.direction);
  d.entities[0].kind = 'chart';
  d.scenes[0].beats[0].operations = [{ verb: 'assemble', subjects: ['first'], target: '' }, { verb: 'connect', subjects: ['first'], target: 'first' }];
  const check = inspectDirection(d, study.narration);
  assert.match(check.errors.join(';'), /itself/);
  assert.match(check.capabilityGaps.join(';'), /part-addressable|trusted bindings/);
  assert.throws(() => compile(d), /itself/);
  d.scenes[0].beats[0].operations.pop();
  assert.throws(() => compile(d), /requires|bindings/);
  const environments = structuredClone(study.direction);
  const later = environments.scenes[0].beats.splice(2);
  environments.scenes.push({ id: 'another-room', intent: 'A different complete environment', environment: 'workshop', beats: later });
  assert.ok(inspectDirection(environments, study.narration).capabilityGaps.some(gap => /complete environment/.test(gap)));
});
test('measured motion quality catches no-ops, static camera claims and conflicts', () => {
  const p = compile();
  p.tracks.push({ entityId: 'first', from: { scale: 1 }, to: { scale: 1 }, at: 4, duration: 2 });
  p.tracks.push({ entityId: 'first', from: { scale: 1 }, to: { scale: 2 }, at: 5, duration: 2 });
  p.cameras.push({ mode: 'follow', from: { x: 0, y: 0, zoom: 1 }, to: { x: 0, y: 0, zoom: 1 } });
  const checks = inspectMotion(p);
  assert.ok(checks.errors.some(e => e.code === 'NO_OP'));
  assert.ok(checks.errors.some(e => e.code === 'PROPERTY_CONFLICT'));
  assert.ok(checks.warnings.some(e => e.code === 'STATIC_CAMERA_MOVEMENT'));
});
test('legacy Gemma proposal now reports its measured no-ops and static camera', async () => {
  const p = JSON.parse(await readFile('examples/phase4/lego-visual-plan.json'));
  const result = validatePlan(p, p.beats.map(b => b.text).join(''));
  assert.ok(result.warnings.some(w => /measured no-op scale/.test(w)));
  assert.ok(result.warnings.some(w => /measured static camera/.test(w)));
  assert.equal(result.nativeAdapterReady, false);
});
test('quantitative primitives accept only complete fictional fixture bindings', () => {
  const direction = structuredClone(study.direction);
  direction.entities.push({ ...direction.entities[2], id: 'example-chart', kind: 'chart', label: '' });
  const binding = { provenance: 'original-fictional-test', values: [2, 5], labels: ['First', 'Second'], unit: ' trials' };
  assert.deepEqual(inspectDirection(direction, study.narration, { bindings: { 'example-chart': binding } }).errors, []);
  assert.ok(inspectDirection(direction, study.narration, { bindings: { 'example-chart': { ...binding, labels: [] } } }).errors.length);
  assert.ok(inspectDirection(direction, study.narration, { bindings: { 'example-chart': { ...binding, provenance: 'model-invented' } } }).errors.length);
});
test('camera framing responds to target bounds and intentional holds remain valid', () => {
  const a = fitCamera([{ x: 200, y: 900, bounds: { width: 200, height: 300 } }], 1080, 1920, true);
  const b = fitCamera([{ x: 700, y: 1100, bounds: { width: 800, height: 600 } }], 1080, 1920);
  assert.notDeepEqual(a, b);
  assert.ok(a.zoom <= 1.32);
  const p = compile();
  p.cameras[0].mode = 'hold'; p.cameras[0].to = { ...p.cameras[0].from };
  assert.ok(!inspectMotion(p).warnings.some(e => e.code === 'STATIC_CAMERA_MOVEMENT' && e.at === p.cameras[0].at));
});
test('unaligned cue fails instead of inventing Whisper precision', () => {
  assert.throws(() => compileDirection(study.direction, { script: study.narration, timing: { entries: [{ text: 'different words', start: 0, end: 16 }] }, duration: 16 }), /no exact start anchor/);
});
test('placed crossing contact anchors stay within the existing character rig reach', () => {
  const plan = compile(), actor = plan.entities.find(e => e.id === 'first'), plank = plan.entities.find(e => e.id === 'crossing');
  const actorFinal = plan.tracks.find(t => t.entityId === actor.id && 'pose' in t.to).to;
  const plankFinal = plan.tracks.find(t => t.entityId === plank.id && 'y' in t.to).to;
  const x = (plank.x - 105 * plank.scale - actorFinal.x) / (actor.scale * 1.6);
  const y = (plankFinal.y - 25 * plank.scale - actorFinal.y) / (actor.scale * 1.6) - 118.75;
  const pose = createPose({ hipY: -30, lean: 13, hands: [{ x, y }, { x: x + 8, y: y - 8 }], feet: [{ x: -35, y: -6 }, { x: 35, y: -6 }] });
  const solved = solvePose(pose);
  assert.ok(Math.hypot(solved.arms[0][2].x - x, solved.arms[0][2].y - y) < .01);
});
test('cinematic planner preserves model direction, rejects stale audio jobs and reuses exact cache', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'studio-cinematic-'));
  try {
    const jobId = '22222222-2222-4222-8222-222222222222', directory = resolve(root, jobId);
    await mkdir(directory);
    const wav = Buffer.alloc(32044); wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(1000, 24); wav.writeUInt32LE(2000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(32000, 40);
    await writeFile(resolve(directory, 'narration.wav'), wav);
    await writeFile(resolve(directory, 'script.txt'), study.narration);
    await writeFile(resolve(directory, 'metadata.json'), JSON.stringify({ status: 'completed', voice: 'af_nova', speed: .95, durationSeconds: 16 }));
    const config = { ...loadConfig({ BRIDGE_TOKEN: 'x'.repeat(40) }), jobsRoot: root };
    const input = { topic: 'test', narration: study.narration, voice: 'af_nova', speed: .95, audio: { jobId, durationSeconds: 16 } };
    let calls = 0;
    const services = { modelInfo: async () => ({ digest: 'fixture' }), obtainTiming: async () => timing(study.narration), generateJson: async (_c, schema, _p, metrics) => {
      calls++; metrics.calls++;
      assert.ok(!schema.properties.entities.items.properties.kind.enum.includes('chart'));
      assert.ok(schema.properties.entities.items.properties.label.enum.includes('gap'));
      return structuredClone(study.direction);
    } };
    const result = await createCinematicPlan(input, config, services);
    assert.equal(sha(result.direction), sha(study.direction));
    assert.equal(result.source.audioSha256, sha(wav));
    assert.equal(result.review.publicationReady, false);
    assert.equal((await createCinematicPlan(input, config, services)).cached, true);
    assert.equal(calls, 1);
    await assert.rejects(createCinematicPlan({ ...input, narration: 'Changed narration.' }, config, services), /exact completed audio job/);
  } finally {
    const actual = await realpath(root);
    assert.equal(dirname(actual), await realpath(tmpdir()));
    assert.ok(basename(actual).startsWith('studio-cinematic-'));
    await rm(actual, { recursive: true, force: true });
  }
});
test('cinematic endpoint preserves authentication and shares the TTS production slot', async () => {
  let release;
  const server = createBridge({ token: 'x'.repeat(40), bodyLimit: 65536 }, { lease: async () => async () => {}, cinematicPlan: async () => { await new Promise(resolve => { release = resolve; }); return { publicationReady: false }; } });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(url + '/cinematic-plan', { method: 'POST' })).status, 401);
    const options = { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + 'x'.repeat(40) }, body: '{}' };
    const pending = fetch(url + '/cinematic-plan', options);
    while (!release) await new Promise(resolve => setTimeout(resolve, 5));
    assert.equal((await fetch(url + '/tts', options)).status, 429);
    release();
    assert.equal((await (await pending).json()).publicationReady, false);
  } finally { release?.(); await new Promise(resolve => server.close(resolve)); }
});
