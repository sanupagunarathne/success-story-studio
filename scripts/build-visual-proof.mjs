import { resolve } from 'node:path';
import { loadConfig, projectRoot } from '../bridge/config.mjs';
import { json, sha, atomicJson } from '../visual/common.mjs';
import { schedule } from '../visual/planner.mjs';
import { validatePlan } from '../visual/validate.mjs';
import { buildNative } from '../visual/native.mjs';
import { readFile } from 'node:fs/promises';
import { makeBeats } from '../visual/timing.mjs';

// A reviewable, hand-directed adapter acceptance fixture, not a scene template.
// The untouched Gemma result remains in lego-visual-plan.json.
const config = loadConfig();
const original = await json('examples/phase4/lego-visual-plan.json').catch(fixtureSource);
const proof = structuredClone(original);
proof.generation = { kind: 'hand-directed-fixture', model: 'none', modelDigest: '', promptVersion: '1.0.0', contextLength: config.contextLength,
  elapsedSeconds: 0, calls: 0, repairCalls: 0, resumedScenes: 0, nodePeakRssBytes: process.resourceUsage().maxRSS * 1024, ollama: 'Not model generated; explicit adapter acceptance fixture' };
const obj = (id, assetId, x, y, width, height, color = 'white', text = '', extra = {}) => ({ id, assetId, x, y, width, height,
  color, text, layer: 2, role: 'metaphor', purpose: 'Illustrative composition; not historical reconstruction or quantitative evidence', claimIds: [], linkFrom: '', linkTo: '', ...extra });
const action = (target, kind, begin, end, x = .5, y = .5, value = 1) => ({ target, kind, begin, end, x, y, value, ease: 'power2.inOut', purpose: 'Guide attention along the narration' });
const base = (beat, objects, actions, background = 'black') => ({ id: beat.id, beatIds: [beat.id], purpose: 'Technical validation of native primitives on actual narration timing',
  emotion: 'curiosity', intensity: .5, hierarchy: 'Hero object, then connections, then a short narration quote', spatialLogic: 'Use depth and vertical relationships with a readable central focus',
  continuity: 'A symbolic assembled object becomes the hub of a community diagram', background,
  techniques: ['symbolic object assembly', 'information flow', 'kinetic typography', 'camera framing'], objects, actions, capabilityGaps: [],
  transition: { kind: 'iris', anchorOut: 'core', anchorIn: 'core', purpose: 'The assembled object becomes the next scene focal point', frames: 14 },
  camera: { from: { x: .5, y: .5 }, to: { x: .5, y: .48 }, fromZoom: 1, toZoom: 1.06, begin: .2, end: .85, purpose: 'Move from the assembled object toward its relationships' } });
proof.scenes = proof.beats.map((beat, index) => {
  const group = { id: `proof-${index + 1}`, startFrame: beat.startFrame, endFrame: beat.endFrame };
  if (beat.id === 'beat-4') return schedule(base(beat, [
    obj('core', 'object:prototype', .5, .44, .64, .36, 'white'),
    obj('title', 'primitive:text', .5, .26, .68, .07, 'white', 'carpentry workshop'),
    obj('location', 'primitive:text', .5, .60, .6, .055, 'blue', 'Billund, Denmark.'),
    obj('part-a', 'primitive:rect', .24, .60, .07, .025, 'blue'),
    obj('part-b', 'primitive:rect', .76, .60, .07, .025, 'blue'),
  ], [action('core', 'assemble', .01, .34), action('title', 'reveal', .03, .15),
    action('part-a', 'move', .18, .44, .44, .54), action('part-b', 'move', .20, .46, .56, .54),
    action('location', 'reveal', .57, .70), action('core', 'scale', .55, .85, .5, .5, 1.08)]), group);
  if (beat.id === 'beat-5') return schedule(base(beat, [
    obj('core', 'object:prototype', .5, .42, .42, .24, 'white'),
    obj('title', 'primitive:text', .5, .21, .68, .07, 'white', 'fan community'),
    obj('left', 'primitive:circle', .23, .61, .18, .10),
    obj('middle', 'primitive:circle', .50, .70, .18, .10),
    obj('right', 'primitive:circle', .77, .61, .18, .10),
    obj('edge-a', 'primitive:line', .5, .5, .1, .1, 'blue', '', { layer: 1, linkFrom: 'core', linkTo: 'left' }),
    obj('edge-b', 'primitive:line', .5, .5, .1, .1, 'blue', '', { layer: 1, linkFrom: 'core', linkTo: 'middle' }),
    obj('edge-c', 'primitive:line', .5, .5, .1, .1, 'blue', '', { layer: 1, linkFrom: 'core', linkTo: 'right' }),
    obj('packet-a', 'primitive:circle', .5, .42, .018, .010, 'blue'),
    obj('packet-b', 'primitive:circle', .5, .42, .018, .010, 'blue'),
    obj('quote', 'primitive:text', .5, .29, .65, .055, 'white', 'custom creations'),
  ], [action('title', 'reveal', .02, .10), action('left', 'reveal', .09, .17), action('middle', 'reveal', .17, .25), action('right', 'reveal', .25, .33),
    action('edge-a', 'connect', .13, .29), action('edge-b', 'connect', .23, .39), action('edge-c', 'connect', .33, .49),
    action('packet-a', 'move', .35, .55, .23, .61), action('packet-b', 'move', .52, .73, .77, .61),
    action('quote', 'reveal', .38, .48), action('left', 'pulse', .63, .78), action('right', 'pulse', .78, .94)]), group);
  // Unrendered beats retain the model's visual choices, partitioned only to make
  // this acceptance fixture's excerpt boundaries explicit.
  const source = original.scenes.find(scene => scene.beatIds.includes(beat.id));
  if (!source) return schedule(base(beat, [obj('core', 'object:prototype', .5, .5, .3, .2)], []), group);
  const scene = structuredClone(source);
  scene.id = group.id; scene.beatIds = [beat.id]; scene.startFrame = beat.startFrame; scene.endFrame = beat.endFrame;
  scene.actions = [];
  scene.camera.startFrame = beat.startFrame; scene.camera.endFrame = beat.endFrame;
  scene.transition = { kind: 'dip', anchorOut: '', anchorIn: '', purpose: 'Unrendered fixture boundary', frames: 10 };
  return scene;
});
proof.source.inputSha256 = sha({ original: original.source.inputSha256, fixture: 'native-proof-v1' });
proof.direction = 'Hand-directed native adapter acceptance fixture. Render only the workshop and community excerpt. Symbolic objects do not reconstruct LEGO products or establish historical facts.';
proof.review.blockers.push('Hand-directed technical fixture; all narration and visual implications remain unreviewed.');
proof.validation = validatePlan(proof, proof.beats.map(b => b.text).join(''));
await atomicJson('examples/phase4/lego-proof-plan.json', proof);
if (proof.validation.errors.length) throw new Error(proof.validation.errors.join('\n'));
const first = proof.beats.find(beat => beat.id === 'beat-4'), last = proof.beats.find(beat => beat.id === 'beat-5');
console.log(await buildNative(proof, { output: resolve('examples/phase4/native-proof'), projectRoot,
  sourceAudio: resolve(config.jobsRoot, original.source.jobId, 'narration.wav'), startFrame: first.startFrame, endFrame: last.endFrame }));

async function fixtureSource() {
  const jobId = '9edd748a-8e66-4629-95a7-4f4832c78e9e', directory = resolve(config.jobsRoot, jobId);
  const metadata = await json(resolve(directory, 'metadata.json')), timing = await json('examples/phase4/lego-timing-report.json');
  const script = (await readFile(resolve(directory, 'script.txt'), 'utf8')).trim();
  const { beats } = makeBeats(script, timing.entries, metadata.durationSeconds);
  const { method, granularity, transcriptSha256, wordErrorRate, exactMatchRatio, qualityWarnings, entries } = timing;
  return { schemaVersion: '1.0.0', catalogVersion: '1.0.0', source: { jobId, topic: metadata.topic, scriptSha256: sha(script),
    audioSha256: sha(await readFile(resolve(directory, 'narration.wav'))), evidenceSha256: sha({ claims: [], sources: [] }), inputSha256: sha('native-proof-v1'),
    audioDurationSeconds: metadata.durationSeconds, language: 'en' }, format: { width: 1080, height: 1920, fps: 30, aspectRatio: '9:16',
    totalFrames: Math.ceil(metadata.durationSeconds * 30), coordinates: 'normalized-canvas', actionSafeInset: .05, titleSafeInset: .1 },
    review: { narrationStatus: 'requires-manual-review', visualStatus: 'requires-manual-review', publicationReady: false, developmentOnly: true,
      upstreamNarrationMode: 'extractive-preview', upstreamAiReviewPassed: false, upstreamManualFactReviewRequired: true, upstreamStatus: 'technical-development',
      blockers: ['No factual review or evidence packet is available.'] },
    timing: { method, granularity, transcriptSha256, wordErrorRate, exactMatchRatio, qualityWarnings, entries },
    evidence: { claimIds: [], sourceIds: [], packetPath: 'evidence.json', status: 'unreviewed-upstream-data' }, beats, scenes: [],
    validation: { errors: [], warnings: [], capabilityGaps: [], nativeAdapterReady: false } };
}
