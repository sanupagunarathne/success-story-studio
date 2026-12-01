import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { catalog, compactCatalog } from './catalog.mjs';
import { directionSchema, batchSchema, modelSceneSchema, schemaErrors } from './schema.mjs';
import { generateJson, modelInfo } from './ollama.mjs';
import { validateVisualInput } from './input.mjs';
import { obtainTiming, makeBeats, wavInfo } from './timing.mjs';
import { validatePlan } from './validate.mjs';
import { json, sha, atomicJson, failure, jobDirectory, safeFile } from './common.mjs';

export async function createVisualPlan(rawInput, config, services = {}) {
  const input = validateVisualInput(rawInput), began = performance.now();
  const directory = await jobDirectory(config.jobsRoot, input.audio.jobId);
  const metadata = await json(await safeFile(directory, 'metadata.json'));
  const script = (await readFile(await safeFile(directory, 'script.txt'), 'utf8')).trim();
  if (metadata.status !== 'completed' || script !== input.narration || input.voice !== metadata.voice || input.speed !== metadata.speed) throw failure('JOB_MISMATCH', 'Narration, voice and speed must match the completed audio job');
  const audioPath = await safeFile(directory, 'narration.wav');
  const audio = await readFile(audioPath), info = wavInfo(audio);
  if (Math.abs(input.audio.durationSeconds - info.durationSeconds) > .002 || Math.abs(metadata.durationSeconds - info.durationSeconds) > .002) throw failure('JOB_MISMATCH', 'Audio duration differs from the measured WAV');
  const evidence = { claims: input.claims, sources: input.sources };
  const audioSha256 = sha(audio), evidenceSha256 = sha(evidence);
  const model = await (services.modelInfo || modelInfo)(config);
  const inputSha256 = sha({ input, audioSha256, modelDigest: model.digest, schema: '1.0.0', catalog: catalog.version,
    settings: [config.contextLength, config.batchSize, config.maxOutputTokens] });
  const visualRoot = resolve(directory, 'visual');
  await mkdir(visualRoot, { recursive: true });
  const output = resolve(visualRoot, inputSha256);
  await mkdir(output, { recursive: true });
  const planPath = resolve(output, 'visual-plan.json');
  const existing = await json(planPath).catch(() => null);
  if (existing?.source?.inputSha256 === inputSha256) {
    const checked = validatePlan(existing, script);
    if (!checked.errors.length) {
      existing.validation = { ...checked, warnings: [...new Set([...checked.warnings, ...existing.validation.warnings])] };
      await atomicJson(planPath, existing);
      return response(existing, true);
    }
  }
  const statusPath = resolve(output, 'status.json');
  await atomicJson(statusPath, { status: 'running', inputSha256, startedAt: new Date().toISOString() });
  let metrics = { calls: 0, repairCalls: 0, samples: [] };
  let resumedScenes = 0, priorSeconds = 0;
  async function ask(schema, prompt, check = () => []) {
    const remaining = config.planJobTimeoutMs - (performance.now() - began);
    if (remaining < 1000) throw failure('PLAN_TIMEOUT', 'Visual planning job time limit reached', 504);
    return (services.generateJson || generateJson)({ ...config, planTimeoutMs: Math.min(config.planTimeoutMs, remaining) }, schema, prompt, metrics, undefined, check);
  }
  try {
    await atomicJson(resolve(output, 'request.json'), input);
    await atomicJson(resolve(output, 'evidence.json'), evidence);
    const timingDirectory = resolve(visualRoot, 'timing');
    await mkdir(timingDirectory, { recursive: true });
    const timing = await (services.obtainTiming || obtainTiming)({ input, script, audioPath, audioSha256, directory: timingDirectory,
      duration: info.durationSeconds, config });
    const { beats } = makeBeats(script, timing.entries, info.durationSeconds, timing.method === 'estimated');
    const saved = await json(resolve(output, 'generation-progress.json')).catch(() => null);
    const reusable = saved && !schemaErrors(saved.direction, directionSchema).length && Array.isArray(saved.scenes) && saved.scenes.length
      && saved.metrics?.samples?.length;
    const direction = reusable ? saved.direction : await ask(directionSchema, JSON.stringify({ task: 'Group contiguous narration beats into meaningful visual scenes. Cover every beat exactly once, in order. A change of subject, period, place or central idea deserves a new group; group beats only when they develop the same visual idea. Do not invent a crisis, recovery, chronology or causal connection. Topic may mismatch narration: warn, never fill missing history. Choose emotional purpose, intensity (fraction 0 to 1) and continuity. No fixed templates.',
      topic: input.topic, beats: beats.map(b => ({ id: b.id, text: b.text, seconds: (b.endFrame - b.startFrame) / 30 })),
      upstreamWarnings: input.warnings, contract: 'Each group declares ONLY its firstBeat (literal ID, e.g. beat-1). Its end is automatically the beat before the next group starts. First group MUST start beat-1. Start IDs must be unique and in narration order. Do not declare end boundaries.' }), value => {
        try { resolveGroups(value.groups, beats); return []; } catch (error) { return [error.message + '; valid IDs: ' + beats.map(b => b.id).join(', ')]; }
      });
    await atomicJson(resolve(output, 'creative-direction.json'), direction);
    const groups = resolveGroups(direction.groups, beats);
    const scenes = [];
    if (reusable && saved.scenes.length <= groups.length) {
      const proposals = saved.scenes.map(scene => unschedule(scene));
      const expected = groups.slice(0, proposals.length);
      if (!proposals.some(scene => schemaErrors(scene, modelSceneSchema).length) && !batchErrors(proposals, expected, script, input.claims.map(c => c.id)).length) {
        scenes.push(...saved.scenes); metrics = saved.metrics; resumedScenes = scenes.length;
        priorSeconds = saved.elapsedSeconds ?? metrics.samples.reduce((sum, sample) => sum + sample.totalDurationSeconds, 0);
      }
    }
    for (let offset = scenes.length; offset < groups.length; offset += config.batchSize) {
      const batch = groups.slice(offset, offset + config.batchSize);
      const single = batch.length === 1;
      const generatedValue = await ask(single ? modelSceneSchema : batchSchema, JSON.stringify({ task: 'Design exactly one scene per supplied group, in order. Combine primitives dynamically into original metaphors. Consider meaning, emotion, hierarchy, focal point, spatial relationships, visual intensity, pacing and full canvas. Use characters only when useful; multiple characters allowed. Prefer images and object interactions over explanatory text. Record unsupported concepts as capabilityGaps; do not silently substitute. No complete scene templates. No invented factual data.',
        direction: direction.direction, catalog: compactCatalog(),
        groups: batch.map(g => ({ id: g.id, beatIds: g.beats.map(b => b.id), narration: g.beats.map(b => b.text).join(''),
          duration: (g.endFrame - g.startFrame) / 30, purpose: g.purpose, emotion: g.emotion, intensity: g.intensity })),
        previousContinuity: scenes.at(-1)?.continuity || 'Opening scene',
        rules: 'Object x/y are centers; width/height are normalized canvas fractions. Use only meaningful objects. assetId includes its exact namespace, e.g. object:bulb or primitive:circle, never bulb alone. Text is empty except primitive:text, which quotes narration exactly. Lines connect existing object IDs via linkFrom/linkTo. All other link fields empty. claimIds only supplied IDs. Action and camera begin/end are fractions of the scene, end>begin. x/y are destination centers, value is scale factor or degrees, otherwise 1. assemble only object:prototype. Keep essential content in x .1-.9 and y .12-.8. Dark or light backgrounds; selective semantic accents. Transition belongs to outgoing scene. Use iris/wipe/dip unless anchors in both scenes can be guaranteed. No numeric encodings of unreviewed claims.',
        claims: input.claims.slice(0, 12).map(claim => ({ id: claim.id, unreviewed: true, supplied: JSON.stringify(claim.upstream).slice(0, 400) })),
        claimIds: input.claims.map(c => c.id), schema: single ? 'Return ONE scene object matching the schema. No scenes array. beatIds must match the one group. Empty fields use the empty string, not the word none.' : 'Return {scenes:[...]}; all schema fields required. Keep prose brief.' }), value => {
          for (const scene of single ? [value] : value.scenes) metrics.normalizedEmptySentinels = (metrics.normalizedEmptySentinels || 0) + canonicalizeScene(scene);
          return batchErrors(single ? [value] : value.scenes, batch, script, input.claims.map(c => c.id));
        });
      const generated = single ? { scenes: [generatedValue] } : generatedValue;
      if (generated.scenes.length !== batch.length) throw failure('INVALID_MODEL_OUTPUT', 'Model returned an incorrect scene count', 502);
      for (const [index, scene] of generated.scenes.entries()) {
        const group = batch[index];
        if (JSON.stringify(scene.beatIds) !== JSON.stringify(group.beats.map(b => b.id))) throw failure('INVALID_MODEL_OUTPUT', 'Model changed narration beat coverage', 502);
        scenes.push(schedule(scene, group));
      }
      await atomicJson(resolve(output, 'generation-progress.json'), { direction, scenes, metrics, elapsedSeconds: priorSeconds + (performance.now() - began) / 1000 });
    }
    // Cross-scene references are knowable only once both sides exist. Repair
    // only invalid transition records, never silently replace creative choices.
    const brokenTransitions = scenes.filter((scene, index) => scene.transition.kind === 'match' && index < scenes.length - 1
      && (!scene.objects.some(o => o.id === scene.transition.anchorOut) || !scenes[index + 1].objects.some(o => o.id === scene.transition.anchorIn)));
    if (brokenTransitions.length) {
      const repairSchema = { type: 'object', additionalProperties: false, required: ['repairs'], properties: { repairs: { type: 'array', minItems: brokenTransitions.length, maxItems: brokenTransitions.length,
        items: { type: 'object', additionalProperties: false, required: ['sceneId', 'transition'], properties: { sceneId: { type: 'string', enum: brokenTransitions.map(s => s.id) }, transition: modelSceneSchema.properties.transition } } } } };
      const before = brokenTransitions.map(scene => ({ sceneId: scene.id, transition: scene.transition, outgoingObjects: scene.objects.map(o => o.id),
        incomingObjects: scenes[scenes.indexOf(scene) + 1].objects.map(o => o.id) }));
      metrics.repairCalls++;
      const repair = await ask(repairSchema, JSON.stringify({ task: 'Repair only these invalid transition references. A match needs anchorOut in outgoingObjects and anchorIn in incomingObjects. Otherwise propose a meaningful iris, wipe or dip explicitly. Never use scene IDs as object anchors. Preserve all other scene content.', invalid: before }), value => {
        const ids = new Set(value.repairs.map(r => r.sceneId));
        const errors = ids.size !== brokenTransitions.length || value.repairs.length !== brokenTransitions.length ? ['Return one repair per invalid scene'] : [];
        for (const row of value.repairs) {
          const source = before.find(item => item.sceneId === row.sceneId);
          if (!source || (row.transition.kind === 'match' && (!source.outgoingObjects.includes(row.transition.anchorOut) || !source.incomingObjects.includes(row.transition.anchorIn)))) errors.push('Match anchors must refer to supplied object IDs');
        }
        return errors;
      });
      for (const row of repair.repairs) scenes.find(s => s.id === row.sceneId).transition = row.transition;
      await atomicJson(resolve(output, 'transition-repair.json'), { before, after: repair.repairs });
      await atomicJson(resolve(output, 'generation-progress.json'), { direction, scenes, metrics, elapsedSeconds: priorSeconds + (performance.now() - began) / 1000 });
    }
    const { method, granularity, transcriptSha256, wordErrorRate, exactMatchRatio, qualityWarnings, entries } = timing;
    const plan = {
      schemaVersion: '1.0.0', catalogVersion: '1.0.0',
      source: { jobId: metadata.jobId, topic: input.topic, scriptSha256: sha(script), audioSha256, evidenceSha256,
        inputSha256, audioDurationSeconds: info.durationSeconds, language: 'en' },
      format: { width: input.aspectRatio === '9:16' ? 1080 : 1920, height: input.aspectRatio === '9:16' ? 1920 : 1080,
        fps: 30, aspectRatio: input.aspectRatio, totalFrames: Math.ceil(info.durationSeconds * 30), coordinates: 'normalized-canvas', actionSafeInset: .05, titleSafeInset: .1 },
      review: { narrationStatus: 'requires-manual-review', visualStatus: 'requires-manual-review', publicationReady: false,
        developmentOnly: true, upstreamNarrationMode: input.narrationMode, upstreamAiReviewPassed: input.aiReviewPassed,
        upstreamManualFactReviewRequired: input.manualFactReviewRequired, upstreamStatus: input.status,
        blockers: ['Narration requires independent manual factual review.', 'Visual claims and implications require manual review.',
          ...(!input.claims.length || !input.sources.length ? ['Supporting claim/source packet is missing or incomplete.'] : []),
          ...(input.claims.some(claim => typeof claim.upstream !== 'object' || (!claim.upstream.sourceIds?.length && !claim.upstream.sourceId && !claim.upstream.sourceUrl)) ? ['Some claims lack explicit source bindings.'] : []),
          ...(method === 'estimated' ? ['Timing is estimated, not audio aligned.'] : [])] },
      timing: { method, granularity, transcriptSha256, wordErrorRate, exactMatchRatio, qualityWarnings, entries },
      evidence: { claimIds: input.claims.map(c => c.id), sourceIds: input.sources.map(s => s.id), packetPath: 'evidence.json', status: 'unreviewed-upstream-data' },
      direction: direction.direction, beats, scenes,
      generation: { kind: 'local-gemma', model: config.model, modelDigest: model.digest, promptVersion: '1.0.0', contextLength: config.contextLength,
        elapsedSeconds: priorSeconds + (performance.now() - began) / 1000, calls: metrics.calls, repairCalls: metrics.repairCalls, resumedScenes,
        nodePeakRssBytes: process.resourceUsage().maxRSS * 1024, ollama: JSON.stringify(metrics.samples) },
      validation: { errors: [], warnings: [], capabilityGaps: [], nativeAdapterReady: false },
    };
    plan.validation = validatePlan(plan, script);
    plan.validation.warnings.push(...direction.warnings, ...input.warnings);
    if (metrics.normalizedEmptySentinels) plan.validation.warnings.push(`Normalized ${metrics.normalizedEmptySentinels} empty-field sentinels (none/null/n/a) to empty strings; substantive proposals were not substituted.`);
    await atomicJson(resolve(output, 'candidate.json'), plan);
    if (plan.validation.errors.length) throw failure('INVALID_VISUAL_PLAN', 'Generated plan failed deterministic validation; diagnostics retained', 502);
    await atomicJson(planPath, plan);
    await atomicJson(statusPath, { status: 'completed', publicationReady: false, completedAt: new Date().toISOString(), elapsedSeconds: plan.generation.elapsedSeconds });
    return response(plan, false);
  } catch (error) {
    await atomicJson(statusPath, { status: 'failed', error: error.code || 'PLAN_FAILED', metrics, elapsedSeconds: (performance.now() - began) / 1000 }).catch(() => {});
    throw error;
  }
}
export function canonicalizeScene(scene) {
  let count = 0;
  for (const object of scene.objects) {
    for (const key of ['text', 'linkFrom', 'linkTo']) {
      if (key === 'text' && object.assetId === 'primitive:text') continue;
      if (/^(none|null|n\/a)$/i.test(object[key])) { object[key] = ''; count++; }
    }
  }
  for (const key of ['anchorOut', 'anchorIn']) if (/^(none|null|n\/a)$/i.test(scene.transition[key])) { scene.transition[key] = ''; count++; }
  return count;
}
function unschedule(scene) {
  const { startFrame, endFrame, ...rest } = scene;
  const relative = item => { const { startFrame: from, endFrame: to, ...fields } = item;
    return { ...fields, begin: (from - startFrame) / (endFrame - startFrame), end: (to - startFrame) / (endFrame - startFrame) }; };
  return { ...rest, actions: scene.actions.map(relative), camera: relative(scene.camera) };
}
export function batchErrors(scenes, groups, script, claimIds) {
  const errors = [];
  if (scenes.length !== groups.length) return ['Return exactly one scene for each supplied group'];
  for (const [i, scene] of scenes.entries()) {
    if (JSON.stringify(scene.beatIds) !== JSON.stringify(groups[i].beats.map(b => b.id))) errors.push('beatIds must exactly match the supplied group');
    const ids = new Set(scene.objects.map(o => o.id));
    if (ids.size !== scene.objects.length) errors.push('Object IDs must be unique');
    for (const object of scene.objects) {
      if (object.text && !script.toLowerCase().replace(/\s+/g, ' ').includes(object.text.toLowerCase().replace(/\s+/g, ' ').trim())) errors.push('Displayed text must quote narration exactly; leave other text empty');
      if (object.claimIds.some(id => !claimIds.includes(id))) errors.push('Unknown claim ID; use only supplied claimIds or []');
      if (object.assetId === 'primitive:line' && (!ids.has(object.linkFrom) || !ids.has(object.linkTo) || object.linkFrom === object.linkTo)) errors.push('Lines must connect two distinct object IDs in this scene');
    }
    for (const action of scene.actions) {
      if (!ids.has(action.target)) errors.push('Actions must target an existing object ID');
      if (action.end <= action.begin) errors.push('Action end must be greater than begin');
      if (action.kind === 'scale' && (action.value < .1 || action.value > 3)) errors.push('Scale value must be .1 to 3');
    }
    if (scene.camera.end <= scene.camera.begin) errors.push('Camera end must be greater than begin');
  }
  return [...new Set(errors)];
}
function response(plan, cached) {
  return { status: 'completed', jobId: plan.source.jobId, planId: plan.source.inputSha256, cached,
    publicationReady: false, review: plan.review, warnings: plan.validation.warnings, capabilityGaps: plan.validation.capabilityGaps, plan };
}
export function resolveGroups(groups, beats) {
  let previous = -1;
  const result = groups.map((group, index) => {
    const first = beats.findIndex(b => b.id === group.firstBeat);
    const last = index + 1 < groups.length ? beats.findIndex(b => b.id === groups[index + 1].firstBeat) - 1 : beats.length - 1;
    if (first < 0 || first <= previous || (index === 0 && first !== 0) || last < first) throw failure('INVALID_MODEL_OUTPUT', 'Scene start IDs must be unique, ordered, and begin at beat-1', 502);
    previous = first;
    return { ...group, id: `scene-${index + 1}`, beats: beats.slice(first, last + 1), startFrame: beats[first].startFrame, endFrame: beats[last].endFrame };
  });
  if (!result.length) throw failure('INVALID_MODEL_OUTPUT', 'Scene groups omit narration beats', 502);
  return result;
}
export function schedule(scene, group) {
  const frames = group.endFrame - group.startFrame;
  const range = item => {
    if (item.end <= item.begin) throw failure('INVALID_MODEL_OUTPUT', 'Animation end must follow begin', 502);
    const { begin, end, ...rest } = item;
    return { ...rest, startFrame: group.startFrame + Math.min(frames - 1, Math.round(begin * frames)),
      endFrame: group.startFrame + Math.min(frames, Math.max(Math.round(begin * frames) + 1, Math.round(end * frames))) };
  };
  return { ...scene, id: group.id, startFrame: group.startFrame, endFrame: group.endFrame,
    actions: scene.actions.map(range), camera: range(scene.camera) };
}
