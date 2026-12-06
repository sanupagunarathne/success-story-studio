import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, realpath, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname, basename } from 'node:path';
import { createFullLengthCinematicPlan } from '../visual/cinematic-planner.mjs';
import { inspectFullLength } from '../visual/full-length-validation.mjs';
import { globalDirectionSchema, fullLengthDirectionSchema } from '../visual/full-length-schema.mjs';
import { schemaErrors } from '../visual/schema.mjs';
import { editorialUnits, incompleteText } from '../visual/full-length-editorial.mjs';
import { continuitySchema, operationContext } from '../visual/full-length-capabilities.mjs';
import { beatBatchSchema } from '../visual/full-length-schema.mjs';
import { generateJson } from '../visual/ollama.mjs';
import { tokens, makeBeats } from '../visual/timing.mjs';
import { validateVisualInput } from '../visual/input.mjs';
import { loadConfig } from '../bridge/config.mjs';
import { createBridge } from '../bridge/server.mjs';
import { sha } from '../visual/common.mjs';
import { operationSchema, captionChoices, narrationPartitions } from '../visual/full-length-capabilities.mjs';

const narration = 'A lamp lights the work. The team takes the lamp apart. The team rebuilds the lamp.';
const raw = { topic: 'Fictional test', narration, voice: 'am_adam', speed: .85, audio: { jobId: '33333333-3333-4333-8333-333333333333', durationSeconds: 60 }, narrationMode: 'original-fictional-development', claims: [{ id: 'fiction', text: 'Fiction', sourceIds: ['author'] }], sources: [{ id: 'author', text: 'Development author' }], aiReviewPassed: true, manualFactReviewRequired: false, status: 'upstream-untrusted', warnings: ['Keep this warning'] };
const timing = { method: 'imported', entries: tokens(narration).map((t, i, all) => ({ text: t.text, start: i * 60 / all.length, end: (i + 1) * 60 / all.length })) };
const units = makeBeats(narration, timing.entries, 60).beats;
const global = {
  concept: 'Learning by rebuilding a lamp', approach: 'Use the actual lamp as a continuing focal object', emotionalProgression: 'Hope, observation, improvement', visualIdentity: 'Restrained dark stage',
  colourUsage: [{ colour: 'gold', meaning: 'Attention' }],
  entities: [{ id: 'task-light', kind: 'lamp', label: '', purpose: 'Persistent focal object', placement: 'center', prominence: 'hero', depth: 'midground', treatment: 'solid', accent: 'gold', representation: 'literal', claimIds: ['fiction'] }],
  environments: [{ id: 'shared-work', kind: 'workshop', purpose: 'One continuous setting' }], metaphors: [], continuityRequirements: ['Retain lamp identity'], opening: 'The assembled lamp', closing: 'A rebuilt lamp', unsupported: [],
};
const beats = units.map((unit, i) => ({ firstUnit: unit.id, lastUnit: unit.id, environmentId: 'shared-work', meaning: ['Establish the work and its lamp', 'Observe the separated lamp parts', 'Resolve through rebuilding'][i], focus: ['task-light'], supporting: [], operations: [{ verb: ['introduce', 'disassemble', 'assemble'][i], subjects: ['task-light'], target: '' }], caption: '', camera: ['establish', 'detail', 'reveal'][i], intensity: .4, continuity: 'continue', negativeSpaceReason: 'Leave room for the work', lighting: 'Restrained task lighting', representation: 'narration-literal', claimIds: ['fiction'], sourceIds: ['author'], transition: { kind: 'continue', anchor: '', purpose: 'Develop the same object' } }));
const direction = { schemaVersion: '2.1.0', global, beats };
const inspect = (candidate = direction, extra = {}) => inspectFullLength(candidate, { input: validateVisualInput(raw), units, timing, duration: 60, ...extra });

test('full-length contract lowers to the existing compiler with complete frame and character coverage', () => {
  assert.deepEqual(schemaErrors(global, globalDirectionSchema), []);
  assert.deepEqual(schemaErrors(direction, fullLengthDirectionSchema), []);
  const result = inspect();
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.capabilityGaps, []);
  assert.equal(result.coverage[0].startFrame, 0);
  assert.equal(result.coverage.at(-1).endFrame, 1800);
  assert.equal(result.coverage.map(b => b.narration).join(''), narration);
  assert.equal(result.resolved.frameCount, 1800);
  assert.equal(result.resolved.review.publicationReady, false);
});

test('prefix compilation and a 1932-frame ending retain exact frame extent without floating-point padding', () => {
  const duration = 64.393333;
  const measured = { ...timing, entries: timing.entries.map(e => ({ ...e, start: e.start * duration / 60, end: e.end * duration / 60 })) };
  const measuredUnits = makeBeats(narration, measured.entries, duration).beats;
  const context = { input: validateVisualInput({ ...raw, audio: { ...raw.audio, durationSeconds: duration } }), units: measuredUnits, timing: measured, duration, partial: true };
  const complete = inspectFullLength(direction, context);
  assert.deepEqual(complete.errors, []); assert.equal(complete.resolved.frameCount, 1932);
  const prefix = inspectFullLength({ ...direction, beats: beats.slice(0, 2) }, context);
  assert.deepEqual(prefix.errors, []); assert.equal(prefix.resolved.frameCount, measuredUnits[1].endFrame);
});

test('published full-length schemas match the authoritative contracts', async () => {
  assert.deepEqual(JSON.parse(await readFile('schemas/global-direction.v2.1.schema.json')), globalDirectionSchema);
  assert.deepEqual(JSON.parse(await readFile('schemas/full-length-direction.v2.1.schema.json')), fullLengthDirectionSchema);
});

test('invented numbers and global direction without an opening or closing fail explicitly', () => {
  const d = structuredClone(direction); d.beats[1].meaning = 'Sales increased by 47 percent';
  assert.match(inspect(d).errors.join(';'), /Unsupported quantitative text/);
  d.global.closing = '';
  assert.match(inspect(d).errors.join(';'), /Empty global direction closing/);
});

test('bounded model grammar allows only supported subjects, targets and narration-quoted captions', () => {
  const schema = operationSchema([...global.entities, { id: 'person', kind: 'actor' }]);
  for (const instruction of [
    { verb: 'assemble', subjects: ['person'], target: '' },
    { verb: 'introduce', subjects: ['person'], target: 'task-light' },
    { verb: 'connect', subjects: ['person'], target: 'person' },
    { verb: 'approach', subjects: ['person'], target: 'task-light' },
  ]) assert.ok(schemaErrors(instruction, schema).length);
  assert.deepEqual(schemaErrors({ verb: 'assemble', subjects: ['task-light'], target: '' }, schema), []);
  assert.deepEqual(schemaErrors({ verb: 'connect', subjects: ['person'], target: 'task-light' }, schema), []);
  assert.ok(captionChoices(units).includes('lamp'));
  for (const quote of captionChoices(units)) assert.ok(narration.includes(quote));
  assert.equal(narrationPartitions(units).length, 4);
  for (const partition of narrationPartitions(units)) {
    const covered = [];
    for (const range of partition.split('|')) {
      const [first, last] = range.split('..');
      covered.push(...units.slice(units.findIndex(u => u.id === first), units.findIndex(u => u.id === last) + 1).map(u => u.id));
    }
    assert.deepEqual(covered, units.map(u => u.id));
  }
});

test('missing, duplicate, reversed, conflicting and invalid timing spans fail', () => {
  for (const mutate of [d => d.beats.pop(), d => d.beats.push(d.beats[0]), d => d.beats.reverse(), d => { d.beats[1].firstUnit = 'missing'; }, d => { d.beats[1].lastUnit = 'beat-1'; }]) {
    const d = structuredClone(direction); mutate(d); assert.ok(inspect(d).errors.length);
  }
  const broken = structuredClone(units); broken[1].startFrame++;
  assert.match(inspect(direction, { units: broken }).errors.join(';'), /boundaries/);
});

test('persistent identities, evidence references, labels and focal visibility are validated', () => {
  for (const [mutate, expected] of [
    [d => d.global.entities.push(d.global.entities[0]), /Duplicate/],
    [d => { d.beats[1].focus = ['missing']; }, /Invalid asset/],
    [d => { d.beats[0].claimIds = ['invented']; }, /Invalid evidence/],
    [d => { d.global.entities[0].claimIds = ['invented']; }, /Invalid evidence/],
    [d => { d.beats[0].sourceIds = ['invented']; }, /Invalid evidence/],
    [d => { d.global.entities[0].label = 'Guaranteed riches'; }, /quote narration/],
    [d => { d.beats[1].caption = 'A lamp lights'; }, /relevant narration span/],
    [d => { d.global.entities[0].accent = 'blue'; }, /colour usage/],
  ]) { const d = structuredClone(direction); mutate(d); assert.match(inspect(d).errors.join(';'), expected); }
  const d = structuredClone(direction);
  d.global.entities.push({ ...d.global.entities[0], id: 'other', label: '' }); d.beats[0].supporting = ['other'];
  assert.deepEqual(inspect(d).errors, []);
  assert.ok(inspect(d).warnings.some(w => w.code === 'REQUESTED_ENTITY_INTRODUCTION'));
  assert.ok(inspect(d).legacyDirection.scenes[0].beats[0].operations[0].subjects.includes('other'));
});

test('matches must resolve shared focus and environment identity cannot silently change', () => {
  const d = structuredClone(direction); d.beats[1].transition = { kind: 'match', anchor: 'task-light', purpose: 'Keep the lamp' }; d.beats[1].continuity = 'match';
  assert.deepEqual(inspect(d).errors, []);
  d.beats[1].transition.anchor = '';
  assert.match(inspect(d).errors.join(';'), /Unresolved match/);
  d.beats[1].transition.kind = 'continue'; d.beats[1].continuity = 'continue';
  d.global.environments.push({ id: 'different-room', kind: 'workshop', purpose: 'A different room' }); d.beats[1].environmentId = 'different-room';
  assert.match(inspect(d).errors.join(';'), /environment/);
});

test('unsupported assets and cuts remain diagnostics and are never substituted', () => {
  const d = structuredClone(direction); d.global.unsupported = ['A real greenhouse cannot be represented by the lamp']; d.beats[1].transition.kind = 'cut';
  const result = inspect(d);
  assert.ok(result.capabilityGaps.some(g => /greenhouse/.test(g)));
  assert.ok(result.capabilityGaps.some(g => /cut/.test(g)));
  assert.equal(result.resolved, undefined);
  d.global.entities[0].kind = 'greenhouse';
  assert.ok(inspect(d).errors.length);
});

test('unused entities, repeated staging and missing factual bindings remain visible review warnings', () => {
  const d = structuredClone(direction); d.global.entities.push({ ...d.global.entities[0], id: 'unused' });
  d.beats[1] = { ...d.beats[0], firstUnit: 'beat-2', lastUnit: 'beat-2', claimIds: [] };
  const result = inspect(d);
  for (const code of ['UNUSED_ENTITY', 'REPETITIVE_STAGING', 'MISSING_FACTUAL_BINDING']) assert.ok(result.warnings.some(w => w.code === code));
});

test('a bare object/action is not a visual purpose and copied static holds cannot replace new developments', () => {
  const d = structuredClone(direction); d.beats[1].meaning = 'hold';
  assert.match(inspect(d).errors.join(';'), /visual purpose/);
  d.beats[1].meaning = 'Observe the lamp being taken apart';
  for (const b of d.beats.slice(1)) { b.operations = [{ verb: 'hold', subjects: ['task-light'], target: '' }]; b.camera = 'hold'; }
  assert.match(inspect(d).errors.join(';'), /repeated static hold/);
});

test('borrowed narration purpose and potentially symbolic literal relationships require explicit review', () => {
  const d = structuredClone(direction);
  d.beats[1].meaning = 'A lamp lights the work.';
  d.global.entities.push({ ...d.global.entities[0], id: 'other' });
  d.beats[2].operations = [{ verb: 'connect', subjects: ['task-light'], target: 'other' }];
  const warnings = inspect(d).warnings;
  assert.ok(warnings.some(w => w.code === 'PURPOSE_FROM_OTHER_NARRATION_SPAN'));
  assert.ok(warnings.some(w => w.code === 'LITERAL_RELATIONSHIP_REVIEW'));
});

test('repeated labels, unsupported operations and executable fields are rejected', () => {
  const d = structuredClone(direction); d.global.entities[0].label = 'lamp'; d.global.entities.push({ ...d.global.entities[0], id: 'second' });
  assert.match(inspect(d).errors.join(';'), /Repeated entity label/);
  d.beats[0].operations[0].verb = 'eval'; d.beats[0].javascript = 'alert(1)';
  assert.match(inspect(d).errors.join(';'), /allowed value|unknown property/);
});

async function fixture(run) {
  const root = await mkdtemp(resolve(tmpdir(), 'studio-full-length-'));
  try {
    const dir = resolve(root, raw.audio.jobId); await mkdir(dir);
    const wav = Buffer.alloc(120044); wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(1000, 24); wav.writeUInt32LE(2000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(120000, 40);
    await writeFile(resolve(dir, 'narration.wav'), wav); await writeFile(resolve(dir, 'script.txt'), narration);
    await writeFile(resolve(dir, 'metadata.json'), JSON.stringify({ status: 'completed', voice: raw.voice, speed: raw.speed, durationSeconds: 60 }));
    const config = { ...loadConfig({ BRIDGE_TOKEN: 'x'.repeat(40) }), jobsRoot: root, fullLengthBatchSize: 1 };
    let calls = 0;
    const services = { modelInfo: async () => ({ digest: 'fixture-gemma' }), obtainTiming: async () => timing,
      generateJson: async (_config, schema, prompt, metrics, _fetch, check) => {
        calls++; metrics.calls++; metrics.samples.push({ totalDurationSeconds: .5, promptTokens: 100, outputTokens: 50 });
        assert.ok(_config.generationDeadline > performance.now());
        const p = JSON.parse(prompt);
        const value = schema.properties.issues ? { issues: [] } : schema.properties.concept ? structuredClone(global) : { beats: [structuredClone(beats[Number(p.passage[0].id.split('-')[1]) - 1])] };
        if (p.passage) { assert.equal(p.narration, undefined); assert.equal(p.passage.length, 1); }
        assert.deepEqual(check(value), []); return value;
      } };
    await run({ root, dir, config, services, calls: () => calls });
  } finally {
    const actual = await realpath(root); assert.equal(dirname(actual), await realpath(tmpdir())); assert.ok(basename(actual).startsWith('studio-full-length-')); await rm(actual, { recursive: true, force: true });
  }
}

test('bounded planner preserves AI direction, upstream review data, raw metrics and exact cache', async () => fixture(async ({ config, services, calls }) => {
  const result = await createFullLengthCinematicPlan(raw, config, services);
  assert.equal(calls(), 5); assert.equal(sha(result.direction), sha(direction));
  assert.deepEqual(result.input, raw); assert.deepEqual(result.evidence.claims, raw.claims);
  assert.equal(result.review.upstreamAiReviewPassed, true); assert.equal(result.review.upstreamManualFactReviewRequired, false);
  assert.equal(result.review.factualApproval, false); assert.equal(result.publicationReady, false);
  assert.equal(result.generation.totals.modelSeconds, 2.5); assert.equal(result.generation.totals.promptTokens, 500);
  const cached = await createFullLengthCinematicPlan(raw, config, services);
  assert.equal(cached.cached, true); assert.equal(cached.currentRun.calls, 0); assert.equal(calls(), 5);
  await createFullLengthCinematicPlan({ ...raw, warnings: ['Changed upstream review'] }, config, services);
  assert.equal(calls(), 10);
}));

test('validated stages resume after failure without manual rewriting or duplicate earlier calls', async () => fixture(async ({ config, services }) => {
  const real = services.generateJson; let calls = 0, fail = true;
  services.generateJson = async (...args) => { calls++; if (fail && JSON.parse(args[2]).passage?.[0].id === 'beat-2') throw new Error('Interrupted'); return real(...args); };
  await assert.rejects(createFullLengthCinematicPlan(raw, config, services), /Interrupted/);
  assert.equal(calls, 3); fail = false;
  const result = await createFullLengthCinematicPlan(raw, config, services);
  assert.equal(calls, 6); assert.equal(result.generation.reusedStages, 2); assert.equal(result.generation.totals.calls, 5);
}));

test('AI selects a legal variable-count partition before each small direction request', async () => fixture(async ({ config, services }) => {
  const actual = services.generateJson; let partitionCalls = 0;
  services.generateJson = async (...args) => {
    const schema = args[1];
    if (!schema.properties.partition) return actual(...args);
    partitionCalls++; args[3].calls++;
    args[3].samples.push({ totalDurationSeconds: .1, promptTokens: 10, outputTokens: 5 });
    return { partition: 'beat-1..beat-1|beat-2..beat-2|beat-3..beat-3' };
  };
  const result = await createFullLengthCinematicPlan(raw, { ...config, fullLengthBatchSize: 3 }, services);
  assert.equal(partitionCalls, 1); assert.equal(result.direction.beats.length, 3); assert.equal(result.generation.totals.calls, 6);
  assert.deepEqual(result.validation.errors, []);
}));

test('audio, timing, model digest and duration boundaries invalidate stale planning', async () => fixture(async ({ dir, config, services }) => {
  await assert.rejects(createFullLengthCinematicPlan({ ...raw, narration: 'Changed.' }, config, services), /exact completed audio/);
  const metadata = JSON.parse(await readFile(resolve(dir, 'metadata.json'))); metadata.durationSeconds = 59;
  await writeFile(resolve(dir, 'metadata.json'), JSON.stringify(metadata));
  await assert.rejects(createFullLengthCinematicPlan(raw, config, services), /exact completed audio/);
}));

test('model digest, timestamp changes and batching settings have independent fingerprints', async () => fixture(async ({ config, services }) => {
  const first = await createFullLengthCinematicPlan(raw, config, services);
  services.modelInfo = async () => ({ digest: 'changed-model' });
  const second = await createFullLengthCinematicPlan(raw, config, services);
  assert.notEqual(first.planId, second.planId);
  services.obtainTiming = async () => ({ ...timing, entries: timing.entries.map(e => ({ ...e, start: e.start + .001 })) });
  const third = await createFullLengthCinematicPlan(raw, config, services);
  assert.notEqual(second.planId, third.planId);
  await assert.rejects(createFullLengthCinematicPlan(raw, { ...config, fullLengthBatchSize: 0 }, services), /batch size/);
}));

test('measured narration accepts both duration limits and rejects audio outside 60–90 seconds', async () => fixture(async ({ dir, config, services }) => {
  const header = (await readFile(resolve(dir, 'narration.wav'))).subarray(0, 44);
  for (const duration of [59, 60, 90, 91]) {
    const wav = Buffer.alloc(44 + duration * 2000); header.copy(wav); wav.writeUInt32LE(wav.length - 8, 4); wav.writeUInt32LE(duration * 2000, 40);
    await writeFile(resolve(dir, 'narration.wav'), wav);
    await writeFile(resolve(dir, 'metadata.json'), JSON.stringify({ status: 'completed', voice: raw.voice, speed: raw.speed, durationSeconds: duration }));
    const request = { ...raw, audio: { ...raw.audio, durationSeconds: duration } };
    services.obtainTiming = async () => ({ ...timing, entries: timing.entries.map(e => ({ ...e, start: e.start * duration / 60, end: e.end * duration / 60 })) });
    if (duration < 60 || duration > 90) await assert.rejects(createFullLengthCinematicPlan(request, config, services), /60–90/);
    else assert.equal((await createFullLengthCinematicPlan(request, config, services)).durationSeconds, duration);
  }
}));

test('cached results are revalidated and recovered from unchanged validated model stages', async () => fixture(async ({ config, services, calls }) => {
  const result = await createFullLengthCinematicPlan(raw, config, services);
  const file = resolve(result.generation.artifactsDirectory, 'result.json');
  const corrupt = JSON.parse(await readFile(file)); corrupt.direction.beats.pop(); await writeFile(file, JSON.stringify(corrupt));
  const recovered = await createFullLengthCinematicPlan(raw, config, services);
  assert.equal(recovered.cached, false); assert.deepEqual(recovered.validation.errors, []);
  assert.equal(recovered.generation.reusedStages, 5); assert.equal(calls(), 5);
}));

test('full-length endpoint authenticates, uses the shared slot and returns planning only', async () => {
  let release;
  const server = createBridge({ token: 'x'.repeat(40), bodyLimit: 65536 }, { lease: async () => async () => {}, fullLengthPlan: async () => { await new Promise(r => { release = r; }); return { schemaVersion: '2.1.0', publicationReady: false }; } });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`, options = { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + 'x'.repeat(40) }, body: '{}' };
  try {
    assert.equal((await fetch(url + '/cinematic-plan/full-length', { method: 'POST' })).status, 401);
    const pending = fetch(url + '/cinematic-plan/full-length', options);
    while (!release) await new Promise(r => setTimeout(r, 5));
    assert.equal((await fetch(url + '/cinematic-plan', options)).status, 429);
    release(); assert.deepEqual(await (await pending).json(), { schemaVersion: '2.1.0', publicationReady: false });
  } finally { release?.(); await new Promise(r => server.close(r)); }
});

test('clause options preserve text and exact frames, and require reliable word anchors', () => {
  const script = 'The lamp was very bright, but the work was hard to see.';
  const entries = tokens(script).map((t, i) => ({ text: t.text, start: i, end: i + .8 }));
  const measured = { method: 'imported', granularity: 'word', entries };
  const split = editorialUnits(script, measured, 60);
  assert.equal(split.length, 2); assert.equal(split.map(u => u.text).join(''), script);
  assert.equal(split[0].startFrame, 0); assert.equal(split[0].endFrame, split[1].startFrame);
  assert.equal(split[1].startFrame, 150); assert.equal(split[1].endFrame, 1800);
  assert.equal(editorialUnits(script, { ...measured, method: 'estimated' }, 60).length, 1);
  assert.equal(editorialUnits(script, { ...measured, granularity: 'phrase' }, 60).length, 1);
  assert.equal(editorialUnits(script, { ...measured, entries: [{ text: script, start: 0, end: 60 }] }, 60).length, 1);
  const missing = entries.filter((_, i) => i !== 5);
  assert.equal(editorialUnits(script, { ...measured, entries: missing }, 60).length, 1);
  const introductory = 'In a shared workshop, a small team built a lamp.';
  const introTiming = { ...measured, entries: tokens(introductory).map((t, i) => ({ text: t.text, start: i, end: i + .8 })) };
  assert.equal(editorialUnits(introductory, introTiming, 60).length, 1);
});

test('meaningless labels fail and incomplete captions remain explicit diagnostics', () => {
  assert.equal(incompleteText('The person moved the'), true);
  assert.equal(incompleteText('Then'), true); assert.equal(incompleteText('Instead'), true);
  assert.equal(incompleteText('lamp'), false);
  const d = structuredClone(direction); d.global.entities[0].label = 'The';
  assert.match(inspect(d).errors.join(';'), /Uninformative entity label/);
  d.global.entities[0].label = ''; d.beats[1].caption = 'The team takes the';
  assert.ok(inspect(d).warnings.some(w => w.code === 'INCOMPLETE_CAPTION'));
});

test('literal action and evidence mismatch diagnostics do not masquerade as semantic truth checks', () => {
  const d = structuredClone(direction); d.beats[0].operations = [{ verb: 'assemble', subjects: ['task-light'], target: '' }];
  let report = inspect(d);
  assert.ok(report.warnings.some(w => w.code === 'LITERAL_ACTION_REVIEW' && w.beat === 1));
  const input = validateVisualInput({ ...raw, claims: [{ id: 'fiction', text: 'Demand for fresh bread increased locally', sourceIds: ['author'] }] });
  report = inspect(d, { input });
  assert.ok(report.warnings.some(w => w.code === 'FACTUAL_BINDING_SPAN_REVIEW'));
  d.beats[0].representation = 'illustrative-metaphor';
  assert.ok(!inspect(d).warnings.some(w => w.code === 'LITERAL_ACTION_REVIEW' && w.beat === 1));
});

test('planning framing resolves establish/detail separately and retains genuine static warnings', () => {
  const d = structuredClone(direction);
  for (const b of d.beats) b.operations = [{ verb: 'hold', subjects: ['task-light'], target: '' }];
  d.beats[2].operations = [{ verb: 'refine', subjects: ['task-light'], target: '' }];
  d.beats[0].camera = 'establish'; d.beats[1].camera = 'detail'; d.beats[2].camera = 'detail';
  const report = inspect(d);
  assert.deepEqual(report.errors, []);
  assert.ok(report.resolved.cameras[0].to.zoom < report.resolved.cameras[1].to.zoom);
  assert.ok(report.warnings.some(w => w.code === 'STATIC_CAMERA_MOVEMENT' && w.at === report.resolved.cameras[2].at));
  d.beats[2].camera = 'follow';
  assert.ok(inspect(d).warnings.some(w => w.code === 'FOLLOW_WITHOUT_TRANSLATION'));
});

test('continuity grammar rejects contradictory match and continue combinations', () => {
  const schema = continuitySchema(beatBatchSchema.properties.beats.items, beats[0]);
  const matched = structuredClone(beats[1]); matched.continuity = 'match'; matched.transition.kind = 'match'; matched.transition.anchor = 'task-light';
  assert.deepEqual(schemaErrors(matched, schema), []);
  matched.transition.anchor = '';
  assert.ok(schemaErrors(matched, schema).length);
  assert.ok(schemaErrors({ ...matched, continuity: 'continue' }, schema).length);
  assert.deepEqual(schemaErrors(beats[1], schema), []);
});

test('editorial repair changes only affected direction and preserves original model choices', async () => fixture(async ({ config, services }) => {
  const actual = services.generateJson;
  services.generateJson = async (...args) => {
    const p = JSON.parse(args[2]);
    if (args[1].properties.issues) {
      args[3].calls++; args[3].samples.push({ totalDurationSeconds: .2, promptTokens: 20, outputTokens: 10 });
      return { issues: [{ beat: 2, code: 'SEMANTIC_MISMATCH', reason: 'Clarify the separated parts in this narration.' }] };
    }
    if (p.original) {
      assert.deepEqual(p.previous.focus, beats[0].focus); assert.deepEqual(p.next.focus, beats[2].focus);
      assert.equal(p.previous.meaning, undefined); assert.equal(p.next.meaning, undefined);
      const replacement = { ...p.original, meaning: 'Show the separated parts before rebuilding' };
      args[3].calls++; args[3].samples.push({ totalDurationSeconds: .3, promptTokens: 30, outputTokens: 15 });
      assert.deepEqual(args[5]({ beats: [replacement] }), []);
      return { beats: [replacement] };
    }
    return actual(...args);
  };
  const result = await createFullLengthCinematicPlan(raw, config, services);
  assert.deepEqual(result.direction.beats[0], beats[0]); assert.deepEqual(result.direction.beats[2], beats[2]);
  assert.notEqual(result.direction.beats[1].meaning, beats[1].meaning);
  const original = JSON.parse(await readFile(resolve(result.generation.artifactsDirectory, 'original-direction.json')));
  assert.deepEqual(original, direction);
  assert.equal(result.editorialReview.repairs[0].status, 'applied');
  assert.equal(result.editorialReview.status, 'requires-human-review');
  const cached = await createFullLengthCinematicPlan(raw, config, services);
  assert.equal(cached.cached, true); assert.deepEqual(cached.direction, result.direction);
}));

test('failed targeted editorial repair retains the original and records unresolved review', async () => fixture(async ({ config, services }) => {
  const actual = services.generateJson;
  services.generateJson = async (...args) => {
    const p = JSON.parse(args[2]);
    if (args[1].properties.issues) return { issues: [{ beat: 2, code: 'REPETITION', reason: 'Review this repeated action against the narration.' }] };
    if (p.original) throw new Error('Bounded repair exhausted');
    return actual(...args);
  };
  const result = await createFullLengthCinematicPlan(raw, config, services);
  assert.deepEqual(result.direction, direction);
  assert.equal(result.editorialReview.repairs[0].status, 'failed-original-retained');
  assert.equal(result.editorialReview.issues.length, 1);
}));

test('failed advisory review is retained as a diagnostic including on exact-cache reads', async () => fixture(async ({ config, services }) => {
  const actual = services.generateJson;
  services.generateJson = async (...args) => {
    if (args[1].properties.issues) throw new Error('Review exhausted its bounded retries');
    return actual(...args);
  };
  const result = await createFullLengthCinematicPlan(raw, config, services);
  assert.deepEqual(result.direction, direction);
  assert.ok(result.validation.warnings.some(w => w.code === 'EDITORIAL_REVIEW_FAILED'));
  const cached = await createFullLengthCinematicPlan(raw, config, services);
  assert.equal(cached.cached, true);
  assert.ok(cached.validation.warnings.some(w => w.code === 'EDITORIAL_REVIEW_FAILED'));
}));

test('fresh measurement namespace separates identical inputs without changing creative settings', async () => fixture(async ({ config, services, calls }) => {
  const first = await createFullLengthCinematicPlan(raw, config, services);
  const fresh = await createFullLengthCinematicPlan(raw, { ...config, fullLengthRunId: 'measurement' }, services);
  assert.notEqual(first.planId, fresh.planId); assert.equal(fresh.generation.reusedStages, 0);
  assert.deepEqual(first.direction, fresh.direction); assert.equal(calls(), 10);
}));

test('narrated attention can justify a repeated hold while staging diagnostics remain visible', () => {
  const script = 'A lamp lights the work. The team waited beside the lamp. The team listened with quiet attention.';
  const measured = { method: 'imported', entries: tokens(script).map((t, i, all) => ({ text: t.text, start: i * 60 / all.length, end: (i + 1) * 60 / all.length })) };
  const d = structuredClone(direction);
  for (const b of d.beats.slice(1)) { b.operations = [{ verb: 'hold', subjects: ['task-light'], target: '' }]; b.camera = 'hold'; }
  const report = inspectFullLength(d, { input: validateVisualInput({ ...raw, narration: script }), units: makeBeats(script, measured.entries, 60).beats, timing: measured, duration: 60 });
  assert.deepEqual(report.errors, []);
  assert.ok(report.warnings.some(w => w.code === 'REPETITIVE_STAGING'));
});

test('HTTP model failures retain bounded error responses and unmeasured request counts', async () => {
  const metrics = { calls: 0, repairCalls: 0, samples: [] };
  await assert.rejects(generateJson({ ollamaUrl: 'http://127.0.0.1:11434', model: 'gemma3:4b', planTimeoutMs: 1000 }, {}, 'test', metrics,
    async () => new Response('failure detail '.repeat(1000), { status: 500 })), /Ollama HTTP 500/);
  assert.equal(metrics.calls, 1); assert.equal(metrics.repairCalls, 0); assert.equal(metrics.samples.length, 0);
  assert.equal(metrics.outputs[0].httpStatus, 500); assert.equal(metrics.outputs[0].errorBody.length, 4096);
});

test('full-length semantic retries show the rejected JSON and keep the single-retry bound', async () => {
  const metrics = { calls: 0, repairCalls: 0, samples: [] };
  const schema = { type: 'object', properties: { purpose: { type: 'string' } }, required: ['purpose'], additionalProperties: false };
  let count = 0;
  const result = await generateJson({ ollamaUrl: 'http://127.0.0.1:11434', model: 'gemma3:4b', planTimeoutMs: 1000, semanticRepairContext: true }, schema, 'Narration request', metrics,
    async (_url, options) => {
      const request = JSON.parse(options.body); count++;
      if (count === 2) {
        assert.equal(request.messages[2].role, 'assistant');
        assert.deepEqual(JSON.parse(request.messages[2].content), { purpose: 'Wrong span' });
        assert.match(request.messages[3].content, /purpose belongs to another span/);
      }
      return new Response(JSON.stringify({ message: { content: JSON.stringify({ purpose: count === 1 ? 'Wrong span' : 'Current span' }) }, done_reason: 'stop' }));
    }, value => value.purpose === 'Wrong span' ? ['The purpose belongs to another span'] : []);
  assert.deepEqual(result, { purpose: 'Current span' }); assert.equal(count, 2);
  assert.equal(metrics.repairCalls, 1); assert.equal(metrics.outputs.length, 2); assert.equal(metrics.requests.length, 2);
});

test('deferred editorial hold errors reach review and still fail final validation if repairs fail', async () => fixture(async ({ dir, config, services }) => {
  const actual = services.generateJson; let reviewed = false;
  services.generateJson = async (...args) => {
    const p = JSON.parse(args[2]);
    if (p.original) throw new Error('Repair exhausted');
    if (args[1].properties.issues) { reviewed = true; return { issues: [] }; }
    if (p.passage && p.passage[0].id !== 'beat-1') {
      const b = structuredClone(beats[Number(p.passage[0].id.split('-')[1]) - 1]);
      b.operations = [{ verb: 'hold', subjects: ['task-light'], target: '' }]; b.camera = 'hold';
      args[3].calls++; args[3].samples.push({ totalDurationSeconds: .1, promptTokens: 10, outputTokens: 10 });
      assert.deepEqual(args[5]({ beats: [b] }), []); return { beats: [b] };
    }
    return actual(...args);
  };
  await assert.rejects(createFullLengthCinematicPlan(raw, config, services), /repeated static hold/);
  assert.equal(reviewed, true);
  const cacheRoot = resolve(dir, 'cinematic-full-length'), fingerprint = (await readdir(cacheRoot))[0];
  const final = JSON.parse(await readFile(resolve(cacheRoot, fingerprint, 'final-direction.json')));
  const validation = JSON.parse(await readFile(resolve(cacheRoot, fingerprint, 'final-validation.json')));
  assert.equal(final.beats.length, 3); assert.match(validation.errors.join(';'), /repeated static hold/);
}));

test('global opening cannot name a supported narrated object without declaring its identity', async () => fixture(async ({ config, services }) => {
  const actual = services.generateJson;
  services.generateJson = async (...args) => {
    if (args[1].properties.concept) {
      const bad = structuredClone(global); bad.entities[0].kind = 'bulb';
      return bad;
    }
    return actual(...args);
  };
  await assert.rejects(createFullLengthCinematicPlan(raw, config, services), /opening names supported lamp without a declared entity/);
}));

test('operation history blocks already achieved illumination but permits narrated repeated refinement', () => {
  const prior = [{ operations: [{ verb: 'illuminate', subjects: ['task-light'], target: '' }, { verb: 'refine', subjects: ['task-light'], target: '' }] }];
  const history = operationContext(prior, global.entities);
  const schema = operationSchema(global.entities, history);
  assert.equal(history[0].illuminated, true);
  assert.ok(schemaErrors({ verb: 'illuminate', subjects: ['task-light'], target: '' }, schema).length);
  assert.deepEqual(schemaErrors({ verb: 'refine', subjects: ['task-light'], target: '' }, schema), []);
  assert.deepEqual(schemaErrors({ verb: 'hold', subjects: ['task-light'], target: '' }, schema), []);
  const apart = [{ operations: [{ verb: 'disassemble', subjects: ['task-light'], target: '' }] }];
  assert.ok(schemaErrors(apart[0].operations[0], operationSchema(global.entities, operationContext(apart, global.entities))).length);
  apart.push({ operations: [{ verb: 'assemble', subjects: ['task-light'], target: '' }] });
  assert.deepEqual(schemaErrors(apart[0].operations[0], operationSchema(global.entities, operationContext(apart, global.entities))), []);
  const doors = [{ id: 'door', kind: 'door' }], opened = [{ operations: [{ verb: 'open', subjects: ['door'], target: '' }] }];
  assert.deepEqual(schemaErrors(opened[0].operations[0], operationSchema(doors)), []);
  assert.ok(schemaErrors(opened[0].operations[0], operationSchema(doors, operationContext(opened, doors))).length);
});

test('caption grammar offers complete short units, clauses and named subjects instead of arbitrary word windows', () => {
  const passage = [{ text: 'Suddenly, the problem looked different: ' }, { text: 'They kept adding parts, hoping that a more impressive design would solve the problem. ' }, { text: 'In a shared workshop, Mara examined the lamp.' }];
  const choices = captionChoices(passage, [{ label: 'Mara' }]);
  assert.ok(choices.includes('They kept adding parts'));
  assert.ok(choices.includes('Suddenly, the problem looked different:'));
  assert.ok(choices.includes('Mara')); assert.ok(choices.includes('lamp'));
  for (const fragment of ['Suddenly, the problem looked', 'shared', 'problem', 'In a shared workshop']) assert.ok(!choices.includes(fragment));
  for (const choice of choices) assert.ok(passage.some(unit => unit.text.includes(choice)));
});
