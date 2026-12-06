import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validateVisualInput } from './input.mjs';
import { modelInfo, generateJson } from './ollama.mjs';
import { cinematicSchema, cinematicCatalog } from './cinematic-schema.mjs';
import { compileDirection, inspectDirection, inspectMotion } from './cinematic.mjs';
import { obtainTiming, wavInfo, tokens } from './timing.mjs';
import { jobDirectory, safeFile, json, sha, atomicJson, failure } from './common.mjs';

// Opt-in full-length planning keeps the Phase 4B request/response unchanged.
export { createFullLengthCinematicPlan } from './full-length-planner.mjs';

export async function createCinematicPlan(rawInput, config, services = {}) {
  const began = performance.now(), input = validateVisualInput(rawInput);
  const directory = await jobDirectory(config.jobsRoot, input.audio.jobId);
  const metadata = await json(await safeFile(directory, 'metadata.json'));
  const script = (await readFile(await safeFile(directory, 'script.txt'), 'utf8')).trim();
  const audioPath = await safeFile(directory, 'narration.wav'), bytes = await readFile(audioPath), duration = wavInfo(bytes).durationSeconds;
  if (metadata.status !== 'completed' || script !== input.narration || metadata.voice !== input.voice || metadata.speed !== input.speed || Math.abs(duration - input.audio.durationSeconds) > .002 || Math.abs(duration - metadata.durationSeconds) > .002) throw failure('JOB_MISMATCH', 'Cinematic planning requires the exact completed audio job');
  const model = await (services.modelInfo || modelInfo)(config), audioSha256 = sha(bytes);
  const fingerprint = sha({ input, audioSha256, model: model.digest, catalog: cinematicCatalog, promptVersion: '2.0.1', settings: [config.contextLength, config.maxOutputTokens] });
  const output = resolve(directory, 'cinematic', fingerprint);
  await mkdir(output, { recursive: true });
  const cached = await json(resolve(output, 'result.json')).catch(() => null);
  if (cached) {
    const semantic = inspectDirection(cached.direction, script);
    if (!semantic.errors.length && !semantic.capabilityGaps.length) {
      const resolved = compileDirection(cached.direction, { script, timing: cached.timing, duration, aspectRatio: input.aspectRatio });
      if (!inspectMotion(resolved).errors.length) return { ...cached, resolved, cached: true };
    }
  }
  await atomicJson(resolve(output, 'request.json'), input);
  const timingDir = resolve(directory, 'visual/timing');
  await mkdir(timingDir, { recursive: true });
  const timing = await (services.obtainTiming || obtainTiming)({ input, script, audioPath, audioSha256, directory: timingDir, duration, config });
  const metrics = { calls: 0, repairCalls: 0, samples: [] };
  // Restrict only legal text and executable capabilities, never the metaphor,
  // objects, relationships or sequence. This prevents small-model invention
  // before it becomes an expensive semantic repair.
  const modelSchema = structuredClone(cinematicSchema);
  const words = tokens(script);
  const labelChoices = [''];
  for (let i = 0; i < words.length; i++) for (let length = 1; length <= 2 && i + length <= words.length; length++) {
    const label = script.slice(words[i].start, words[i + length - 1].end);
    if (label.length <= 40 && !labelChoices.includes(label)) labelChoices.push(label);
  }
  const entityProperties = modelSchema.properties.entities.items.properties;
  entityProperties.label.enum = labelChoices;
  entityProperties.kind.enum = entityProperties.kind.enum.filter(kind => !['chart', 'timeline'].includes(kind));
  modelSchema.properties.entities.maxItems = 8;
  const prompt = {
    task: 'Create cinematic semantic direction for this narration. Choose a clear metaphor, necessary objects, purposeful actions, and several narration-anchored visual developments. Environments may persist across many beats. No fixed scene or beat count. No facts, numbers or causal claims beyond the narration. Never output coordinates or keyframes.',
    narration: script, durationSeconds: duration,
    vocabulary: { entities: cinematicCatalog.kinds.filter(k => !['chart', 'timeline', 'actor', 'stairs', 'gap', 'plank'].includes(k)),
      operations: ['introduce', 'connect', 'transfer', 'refine', 'transform', 'illuminate', 'hold'],
      semantics: 'connect and transfer: subjects send to target. refine: subject visibly improves. transform: articulated/faceted change, not arbitrary morph. illuminate: lamp/bulb only. Every information node needs a short narration-quoted label. Use a small set of meaningful objects, reuse their IDs for continuity.' },
    identity: 'Black, white and grey with selective blue, gold, green or red. Depth and restrained lighting. Hero object and supporting relationships; spread information through upper/lower and left/right placements. Large readable short captions.',
    rules: 'Each cue is a unique exact narration phrase, in narration order; choose sentence starts where possible. Each caption quotes narration exactly and is a SHORT phrase. Entity labels select narration words from the enum or remain empty. connect/transfer MUST have a nonempty target naming ANOTHER entity ID; subjects name the sending entities. Other operations use empty target. Focus IDs control camera framing. Use hold for intentional stillness. Match continuity keeps a shared focused entity. Choose only objects needed for this story, not the whole catalogue. Keep output compact; no redundant prose. Empty unsupported array unless truly needed. Do not invent data.'
  };
  await atomicJson(resolve(output, 'prompt.json'), prompt);
  await atomicJson(resolve(output, 'model-schema.json'), modelSchema);
  let direction;
  const resources = { samples: 0, maximumModelBytes: 0, maximumVramBytes: 0 };
  const sampleResources = async () => {
    try {
      const response = await fetch(`${config.ollamaUrl}/api/ps`, { signal: AbortSignal.timeout(2000) });
      const loaded = (await response.json()).models?.find(m => m.name === config.model);
      resources.samples++;
      if (loaded) { resources.maximumModelBytes = Math.max(resources.maximumModelBytes, loaded.size ?? 0); resources.maximumVramBytes = Math.max(resources.maximumVramBytes, loaded.size_vram ?? 0); }
    } catch {}
  };
  const sampler = services.generateJson ? null : setInterval(sampleResources, 2000);
  try {
    direction = await (services.generateJson || generateJson)({ ...config, modelKeepAlive: '2m', planTimeoutMs: Math.min(config.planTimeoutMs, config.planJobTimeoutMs - (performance.now() - began)) }, modelSchema, JSON.stringify(prompt), metrics, undefined, candidate => {
      const check = inspectDirection(candidate, script);
      if (check.errors.length || check.capabilityGaps.length) return [...check.errors, ...check.capabilityGaps];
      try { return inspectMotion(compileDirection(candidate, { script, timing, duration, aspectRatio: input.aspectRatio })).errors.map(e => JSON.stringify(e)); }
      catch (error) { return [error.message]; }
    });
  } catch (error) {
    await atomicJson(resolve(output, 'failure.json'), { code: error.code, message: error.message, metrics });
    throw error;
  } finally {
    if (sampler) clearInterval(sampler);
    // Keep the single model resident only across a bounded repair, then free VRAM
    // before browser capture. Never unload another model or alter Ollama defaults.
    if (!services.generateJson) await fetch(`${config.ollamaUrl}/api/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: config.model, keep_alive: 0 }), signal: AbortSignal.timeout(15000) }).catch(() => {});
  }
  const resolved = compileDirection(direction, { script, timing, duration, aspectRatio: input.aspectRatio });
  const result = { status: 'completed', cached: false, planId: fingerprint, jobId: input.audio.jobId,
    schemaVersion: '2.0.0', direction, timing, resolved,
    generation: { kind: 'local-gemma', model: config.model, modelDigest: model.digest, promptVersion: '2.0.1', elapsedSeconds: (performance.now() - began) / 1000, resources, nodePeakRssBytes: process.resourceUsage().maxRSS * 1024, ...metrics },
    source: { audioSha256, scriptSha256: sha(script), evidenceSha256: sha({ claims: input.claims, sources: input.sources }) },
    review: { publicationReady: false, narrationStatus: 'requires-manual-review', visualStatus: 'requires-manual-review', upstreamAiReviewPassed: input.aiReviewPassed, upstreamManualFactReviewRequired: input.manualFactReviewRequired },
    publicationReady: false, quality: inspectMotion(resolved) };
  await atomicJson(resolve(output, 'direction.json'), direction);
  await atomicJson(resolve(output, 'result.json'), result);
  return result;
}
