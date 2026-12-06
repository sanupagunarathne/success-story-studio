import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, cp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig } from '../../bridge/config.mjs';
import { productionInput } from '../../visual/production-planner.mjs';
import { productionDirectionSchema } from '../../visual/production-schema.mjs';
import { schemaErrors } from '../../visual/schema.mjs';
import { inspectDirection, compileDirection, inspectMotion } from '../../visual/cinematic.mjs';
import { auditPlan } from '../../visual/production-verify.mjs';
import { makeBeats, tokens, align } from '../../visual/timing.mjs';
import { sha } from '../../visual/common.mjs';
import { direction, assets, editorialReview } from './reviewed-direction.mjs';
const root = resolve('examples/phase5-production-proof');
const save = (name, value) => writeFile(resolve(root, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
const original = JSON.parse(await readFile('examples/phase5/acceptance/review-package.json', 'utf8'));
const raw = { ...original, timingMode: 'native', aspectRatio: '9:16', developmentDirection: { kind: 'reviewed-hand-directed', directionSha256: sha(direction), assetsSha256: sha(assets), publicationReady: false } };
const config = loadConfig(), bound = await productionInput(raw, config);
const timing = JSON.parse(await readFile(resolve(bound.directory, 'visual/timing/timing.json'), 'utf8'));
assert.equal(timing.method, 'native-whisper-tiny.en'); assert.equal(timing.scriptSha256, bound.source.scriptSha256); assert.equal(timing.audioSha256, bound.source.audioSha256);
const lexical = align(raw.narration, timing.entries);
assert.ok(lexical.wordErrorRate <= .15); assert.deepEqual(schemaErrors(direction, productionDirectionSchema), []);
const inspected = inspectDirection(direction, raw.narration, { production: true, assets });
assert.deepEqual(inspected.errors, []); assert.deepEqual(inspected.capabilityGaps, []);
const plan = compileDirection(direction, { script: raw.narration, timing, duration: bound.duration, aspectRatio: '9:16', production: true, assets });
assert.deepEqual(inspectMotion(plan).errors, []); assert.deepEqual(auditPlan(plan), []);
const units = makeBeats(raw.narration, timing.entries, bound.duration).beats;
const coverage = plan.beats.map((beat, index) => ({ index: index + 1, cue: beat.cue, firstFrame: beat.startFrame, endFrame: beat.endFrame, narration: raw.narration.slice(tokens(raw.narration).find(token => token.start >= (units.find(unit => unit.startFrame === beat.startFrame)?.charStart ?? 0))?.start ?? 0) }));
// Coverage character spans are based on exact ordered cue tokens, independently of frame coverage.
let tokenCursor = 0;
const scriptTokens = tokens(raw.narration);
for (const row of coverage) {
  const cue = tokens(row.cue), index = scriptTokens.findIndex((token, i) => i >= tokenCursor && cue.every((word, j) => scriptTokens[i + j]?.text === word.text));
  assert.ok(index >= 0); row.charStart = index === 0 ? 0 : scriptTokens[index].start; tokenCursor = index + cue.length;
}
for (let index = 0; index < coverage.length; index++) { const row = coverage[index]; row.charEnd = coverage[index + 1]?.charStart ?? raw.narration.length; row.narration = raw.narration.slice(row.charStart, row.charEnd); }
await save('review-package.json', raw); await save('reviewed-semantic-plan.json', direction); await save('procedural-assets.json', assets); await save('editorial-review.json', editorialReview); await save('resolved-plan.json', plan); await save('whisper-timing.json', timing); await save('narration-coverage.json', coverage);
await save('preflight-validation.json', { passed: true, schemaErrors: [], referenceErrors: inspected.errors, capabilityGaps: inspected.capabilityGaps, motion: inspectMotion(plan), coverage: auditPlan(plan), source: bound.source, sourceDurationSeconds: bound.duration, wordErrorRate: lexical.wordErrorRate, exactMatchRatio: lexical.exactMatchRatio, timingWarnings: timing.qualityWarnings, authoredDirectionSha256: sha(direction), authoredAssetsSha256: sha(assets), modelRequests: 0 });
await writeFile(resolve(root, 'narration.txt'), raw.narration, { flag: 'wx' });
await writeFile(resolve(root, 'audio-job-metadata.json'), await readFile(resolve(bound.directory, 'metadata.json')), { flag: 'wx' });
await writeFile(resolve(root, 'audio-job.json'), await readFile('examples/phase5/acceptance/audio-job.json'), { flag: 'wx' });
await mkdir(resolve(root, 'whisper-source')); await cp(resolve(bound.directory, 'visual/timing/native'), resolve(root, 'whisper-source/native'), { recursive: true, force: false, errorOnExist: true }); await cp(resolve(bound.directory, 'visual/timing/normalized'), resolve(root, 'whisper-source/normalized'), { recursive: true, force: false, errorOnExist: true });
console.log(JSON.stringify({ passed: true, duration: plan.duration, beats: plan.beats.length, entities: plan.entities.map(entity => ({ id: entity.id, x: entity.x, y: entity.y, scale: entity.scale })), warnings: inspectMotion(plan).warnings, locomotion: plan.locomotion, timingWarnings: timing.qualityWarnings }, null, 2));
