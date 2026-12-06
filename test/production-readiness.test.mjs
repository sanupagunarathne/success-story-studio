import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { compositionReady, localAssetResponse, failedRequiredRequest } from '../visual/production-verify.mjs';

test('local assets carry an exact content length and support Chrome media ranges', () => {
  const bytes = Buffer.from('0123456789');
  const full = localAssetResponse(bytes);
  assert.equal(full.status, 200); assert.equal(full.headers['Content-Length'], 10);
  const part = localAssetResponse(bytes, 'bytes=3-6');
  assert.equal(part.status, 206); assert.equal(part.body.toString(), '3456');
  assert.equal(part.headers['Content-Range'], 'bytes 3-6/10');
  assert.equal(localAssetResponse(bytes, 'bytes=8-').body.toString(), '89');
  assert.equal(localAssetResponse(bytes, 'bytes=8-200').headers['Content-Length'], 2);
});

test('invalid or unsatisfiable media ranges fail without returning unrelated bytes', () => {
  for (const range of ['bytes=10-', 'bytes=5-2', 'bytes=-2', 'bytes=0-2,5-7', 'other', 'bytes=99999999999999999999-']) {
    const result = localAssetResponse(Buffer.from('0123456789'), range);
    assert.equal(result.status, 416); assert.equal(result.body.length, 0);
  }
});

function fixture() {
  const expected = { width: 1080, height: 1920, duration: 60.666667, frameCount: 1820, entities: 5 };
  const root = { dataset: { width: '1080', height: '1920', duration: '60.666667' } };
  const audio = { error: null, readyState: 4, duration: 60.638667 };
  const document = { readyState: 'complete', fonts: { status: 'loaded', check: () => true }, images: [], querySelector: () => root, querySelectorAll: () => [audio] };
  const window = { __cinematic: { plan: { frameCount: 1820 }, state: new Map(Array.from({ length: 5 }, (_, i) => [i, {}])) }, __timelines: { main: { duration: () => 60.666667 } } };
  return { expected, document, window, root, audio };
}
const ready = f => runInNewContext('(' + compositionReady.toString() + ')(expected)', f);

test('explicit readiness accepts initialized local composition without network idle', () => {
  assert.equal(ready(fixture()), true);
});

test('readiness refuses missing runtime, wrong composition and incomplete fonts or images', () => {
  for (const change of [f => delete f.window.__cinematic, f => delete f.window.__timelines.main, f => f.root.dataset.width = '1920', f => f.window.__cinematic.plan.frameCount = 1, f => f.document.fonts.status = 'loading', f => f.document.fonts.check = () => false, f => f.document.images.push({ complete: false }), f => f.window.__hfStartupError = 'failed']) {
    const f = fixture(); change(f); assert.equal(ready(f), false);
  }
});

test('readiness refuses unbounded, missing, mismatched or errored narration', () => {
  for (const change of [f => f.audio.duration = Infinity, f => f.audio.duration = NaN, f => f.audio.duration = 2, f => f.audio.readyState = 1, f => f.audio.error = { message: 'decode' }, f => f.document.querySelectorAll = () => []]) {
    const f = fixture(); change(f); assert.equal(ready(f), false);
  }
});

test('only Chrome media preload cancellation is deferred to the audio readiness gate', () => {
  assert.equal(failedRequiredRequest({ type: 'media', failure: { errorText: 'net::ERR_ABORTED' } }), false);
  assert.equal(failedRequiredRequest({ type: 'script', failure: { errorText: 'net::ERR_ABORTED' } }), true);
  assert.equal(failedRequiredRequest({ type: 'media', failure: { errorText: 'net::ERR_FAILED' } }), true);
});
