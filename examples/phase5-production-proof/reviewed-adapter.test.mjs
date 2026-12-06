import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateReviewedBundle } from './reviewed-adapter.mjs';
import { sha } from '../../visual/common.mjs';
const read = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));
async function fixture() {
  const raw = await read('review-package.json'), check = await read('preflight-validation.json');
  return { raw, bound: { source: check.source, duration: check.sourceDurationSeconds }, bundle: { direction: await read('reviewed-semantic-plan.json'), assets: await read('procedural-assets.json'), timing: await read('whisper-timing.json') } };
}
test('reviewed development adapter binds the authored plan, exact native timing and original audio', async () => {
  const { raw, bundle, bound } = await fixture(), plan = validateReviewedBundle(raw, bundle, bound);
  assert.equal(plan.directionSha256, raw.developmentDirection.directionSha256);
  assert.equal(plan.width, 1080); assert.equal(plan.height, 1920); assert.equal(plan.fps, 30);
  assert.equal(plan.beats[0].startFrame, 0); assert.equal(plan.beats.at(-1).endFrame, plan.frameCount);
  for (const change of [value => { value.raw.developmentDirection.kind = 'automatic'; }, value => { value.bundle.direction.scenes[0].beats[0].meaning = 'Unreviewed replacement'; }, value => { value.bundle.assets.pump.shapes[0].values[0]++; }, value => { value.bundle.timing.audioSha256 = 'wrong'; }, value => { value.bundle.timing.scriptSha256 = 'wrong'; }, value => { value.bundle.timing.method = 'estimated'; }]) {
    const changed = structuredClone({ raw, bundle, bound }); change(changed);
    assert.throws(() => validateReviewedBundle(changed.raw, changed.bundle, changed.bound));
  }
});
test('reviewed adapter retains production reference and capability rejection even for newly pinned data', async () => {
  for (const change of [value => { value.direction.scenes[0].beats[0].focus = ['missing']; }, value => { value.direction.scenes[0].beats[0].operations = [{ verb: 'illuminate', subjects: ['pump'], target: '' }]; }, value => { value.assets.pump.shapes[0].href = 'https://invalid.test/'; }]) {
    const { raw, bundle, bound } = await fixture(); change(bundle);
    raw.developmentDirection.directionSha256 = sha(bundle.direction); raw.developmentDirection.assetsSha256 = sha(bundle.assets);
    assert.throws(() => validateReviewedBundle(raw, bundle, bound));
  }
});
