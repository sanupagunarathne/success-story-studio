import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { measureComposition, validateBrowserSample } from '../visual/production-verify.mjs';

const plan = { entities: [{ id: 'pump', kind: 'procedural' }], beats: [{ startFrame: 0, endFrame: 60, sceneId: 'one', focus: ['pump'] }] };
function sample() {
  return { time: 1, sceneId: 'one', focal: [{ id: 'pump', opacity: 1, bounds: { left: 10, top: 20, right: 40, bottom: 80 } }], captions: [], camera: { x: 0, y: 0, zoom: 1 }, states: [['pump', { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 }]], rig: [] };
}

test('sampling returns scalar camera measurements without the circular GSAP cache', () => {
  const camera = { x: 1, y: 2, zoom: 1 }; camera._gsap = { target: camera };
  assert.throws(() => JSON.stringify({ ...camera }), /circular/);
  const context = { window: { __cinematic: { plan: { beats: [{ startFrame: 0, endFrame: 60, sceneId: 'one', focus: [] }] }, state: new Map(), camera }, __timelines: { main: { seek() {} } } }, document: { querySelectorAll: () => [] } };
  const row = runInNewContext('(' + measureComposition.toString() + ')(1)', context);
  assert.deepEqual(JSON.parse(JSON.stringify(row.camera)), { x: 1, y: 2, zoom: 1 });
});

test('complete finite browser measurements retain their exact values', () => {
  const row = sample(); assert.equal(validateBrowserSample(row, 1, plan), row);
});

test('undefined and malformed measurements fail explicitly at their timestamp', () => {
  const malformed = [undefined, null, {}, { ...sample(), camera: { x: NaN, y: 0, zoom: 1 } }, { ...sample(), captions: undefined }, { ...sample(), focal: [] }, { ...sample(), time: 2 }, { ...sample(), rig: [[null, '0', '1', '2']] }, { ...sample(), states: [['pump', { x: 0, y: 0, scale: 1, rotation: Infinity, opacity: 1 }]] }];
  for (const row of malformed) assert.throws(() => validateBrowserSample(row, 1, plan), ex => ex.code === 'INVALID_BROWSER_SAMPLE' && ex.message.includes('at 1s'));
});
