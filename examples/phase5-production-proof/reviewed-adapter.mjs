// Development-only adapter. Not imported by the bridge or its HTTP routes.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { productionInput } from '../../visual/production-planner.mjs';
import { productionDirectionSchema } from '../../visual/production-schema.mjs';
import { inspectDirection, compileDirection, inspectMotion } from '../../visual/cinematic.mjs';
import { auditPlan } from '../../visual/production-verify.mjs';
import { schemaErrors } from '../../visual/schema.mjs';
import { buildCinematicNative } from '../../visual/cinematic-native.mjs';
import { sha, atomicJson } from '../../visual/common.mjs';

export function validateReviewedBundle(raw, bundle, bound) {
  const { direction, assets, timing } = bundle;
  assert.equal(raw.developmentDirection?.kind, 'reviewed-hand-directed');
  assert.equal(sha(direction), raw.developmentDirection.directionSha256);
  assert.equal(sha(assets), raw.developmentDirection.assetsSha256);
  assert.equal(timing.method, 'native-whisper-tiny.en');
  assert.equal(timing.audioSha256, bound.source.audioSha256);
  assert.equal(timing.scriptSha256, bound.source.scriptSha256);
  assert.deepEqual(schemaErrors(direction, productionDirectionSchema), []);
  const inspection = inspectDirection(direction, raw.narration, { production: true, assets });
  assert.deepEqual(inspection.errors, []); assert.deepEqual(inspection.capabilityGaps, []);
  const resolved = compileDirection(direction, { script: raw.narration, timing, duration: bound.duration, aspectRatio: raw.aspectRatio, production: true, assets });
  assert.deepEqual(auditPlan(resolved), []); assert.deepEqual(inspectMotion(resolved).errors, []);
  return resolved;
}

export function reviewedServices(root) {
  return {
    async planProduction(raw, config, output) {
      const read = async name => JSON.parse(await readFile(resolve(root, name), 'utf8'));
      const bundle = { direction: await read('reviewed-semantic-plan.json'), assets: await read('procedural-assets.json'), timing: await read('whisper-timing.json') };
      const bound = await productionInput(raw, config), resolved = validateReviewedBundle(raw, bundle, bound);
      const result = { schemaVersion: '3.0.0', ...bundle, resolved, source: bound.source, global: { authoring: 'reviewed-hand-directed', ...await read('editorial-review.json') }, generation: { kind: 'reviewed-hand-directed', modelRequests: 0, author: 'Development execution plan explicitly authored and reviewed for this proof' }, publicationReady: false };
      await atomicJson(resolve(output, 'reviewed-direction.json'), result);
      return result;
    },
    async buildCinematicNative(plan, options) {
      const result = await buildCinematicNative(plan, { ...options, provenance: { ...options.provenance, directionKind: 'reviewed-hand-directed' } });
      const path = resolve(options.output, 'index.html'), original = await readFile(path, 'utf8');
      // Keep every runtime target and timing attribute. Only honour reviewed empty
      // captions, which the legacy builder otherwise replaces with narration cues.
      let html = original;
      for (const [index, beat] of plan.beats.entries()) if (!beat.caption) {
        html = html.replace(new RegExp(`(<h1 id="caption-${index}">)[^<]*(</h1>)`), '$1$2');
        html = html.replace('</style>', `#beat-${index} .accent-rule{background:transparent}</style>`);
      }
      html = html.replace('<span>HAND DIRECTED</span>', '<span>HAND DIRECTED · ORIGINAL FICTION</span>');
      await writeFile(resolve(options.output, 'review/native-builder-original.html'), original, { flag: 'wx' }).catch(async error => {
        if (error.code !== 'EEXIST' || await readFile(resolve(options.output, 'review/native-builder-original.html'), 'utf8') !== original) throw error;
      });
      await writeFile(path, html);
      const provenancePath = resolve(options.output, 'provenance.json'), provenance = JSON.parse(await readFile(provenancePath, 'utf8'));
      await atomicJson(provenancePath, { ...provenance, compositionSha256: sha(html), developmentPresentation: { emptyCaptionsHonoured: true, originalNativeCompositionSha256: sha(original), noRuntimeOrTrackChanges: true } });
      return result;
    },
  };
}
