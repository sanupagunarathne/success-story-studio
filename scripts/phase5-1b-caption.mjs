// Acceptance harness: reuse a validated AI plan and repair only unsafe captions.
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig } from '../bridge/config.mjs';
import { modelInfo, generateJson } from '../visual/ollama.mjs';
import { inspectFullLength } from '../visual/full-length-validation.mjs';
import { captionChoices } from '../visual/full-length-capabilities.mjs';
import { fullLengthPromptVersion } from '../visual/full-length-schema.mjs';
import { validateVisualInput } from '../visual/input.mjs';
import { json, sha, atomicJson } from '../visual/common.mjs';

const [sourceName, name] = process.argv.slice(2);
if (![sourceName, name].every(value => /^[a-z0-9-]+$/.test(value ?? '')) || sourceName === name) throw new Error('Usage: phase5-1b-caption.mjs source-run new-run');
const config = loadConfig(), root = resolve('examples/phase5-1b'), output = resolve(root, name);
if (await stat(output).catch(() => null)) throw new Error('Output already exists; choose a new run name');
const sourceFile = resolve(root, sourceName, 'result.json'), source = await json(sourceFile);
const context = { input: validateVisualInput(source.input), units: source.units, timing: source.timing, duration: source.durationSeconds };
const initial = inspectFullLength(source.direction, context);
if (initial.errors.length || !initial.compilerCompatible) throw new Error('Caption repair requires an otherwise validated compiler-compatible source plan');
const model = await modelInfo(config);
if (model.digest !== source.generation.modelDigest) throw new Error('Model digest changed; cannot reuse this planning lineage');
await mkdir(resolve(output, 'generation'), { recursive: true });
await atomicJson(resolve(output, 'request.json'), source.input);
await atomicJson(resolve(output, 'source-plan.json'), { sourceName, sourceFile, sourceSha256: sha(await readFile(sourceFile)), sourcePlanId: source.planId, sourcePromptVersion: source.generation.promptVersion });
const direction = structuredClone(source.direction), repairs = [], stages = source.generation.stages.map(stage => ({ ...stage, cached: true }));
const began = performance.now(), affected = [...new Set(initial.warnings.filter(warning => warning.code === 'INCOMPLETE_CAPTION').map(warning => warning.beat))];
let calls = 0, repairCalls = 0;
try {
  for (const number of affected.slice(0, 4)) {
    const index = number - 1, beat = direction.beats[index], first = source.units.findIndex(unit => unit.id === beat.firstUnit), last = source.units.findIndex(unit => unit.id === beat.lastUnit);
    const schema = { type: 'object', properties: { caption: { type: 'string', enum: captionChoices(source.units.slice(first, last + 1), direction.global.entities) } }, required: ['caption'], additionalProperties: false };
    const prompt = { task: 'Repair ONLY this caption. Empty is valid. Choose a complete supplied short narration quote or a named subject. Never invent or truncate meaning. All direction, operations, timing and continuity remain as validated; return only the caption patch.',
      narration: initial.coverage[index].narration, currentCaption: beat.caption, meaning: beat.meaning,
      focus: beat.focus, subjects: direction.global.entities.map(entity => ({ id: entity.id, kind: entity.kind, label: entity.label })) };
    const metrics = { calls: 0, repairCalls: 0, samples: [] }, key = sha({ schema, prompt });
    await atomicJson(resolve(output, 'generation', `caption-repair-${number}-prompt.json`), { schema, prompt });
    try {
      const patch = await generateJson({ ...config, semanticRepairContext: true, modelKeepAlive: '2m', generationDeadline: began + config.planJobTimeoutMs }, schema, JSON.stringify(prompt), metrics);
      beat.caption = patch.caption;
      repairs.push({ beat: number, status: 'applied', originalCaption: source.direction.beats[index].caption, replacementCaption: patch.caption });
    } catch (ex) { repairs.push({ beat: number, status: 'failed-original-retained', message: ex.message }); }
    finally {
      calls += metrics.calls; repairCalls += metrics.repairCalls;
      stages.push({ name: `caption-repair-${number}`, key, cached: false, metrics });
      await atomicJson(resolve(output, 'generation', `caption-repair-${number}-attempt-${sha(metrics)}.json`), metrics);
    }
  }
  const withoutCaptions = value => ({ ...value, beats: value.beats.map(({ caption, ...beat }) => beat) });
  if (sha(withoutCaptions(direction)) !== sha(withoutCaptions(source.direction))) throw new Error('Caption repair changed unrelated direction');
  const validation = inspectFullLength(direction, context);
  if (validation.errors.length || !validation.compilerCompatible) throw new Error('Caption patch invalidated the source plan');
  const samples = stages.flatMap(stage => stage.metrics.samples);
  const totals = { calls: stages.reduce((n, stage) => n + stage.metrics.calls, 0), repairCalls: stages.reduce((n, stage) => n + stage.metrics.repairCalls, 0), modelSeconds: samples.reduce((n, sample) => n + sample.totalDurationSeconds, 0), promptTokens: samples.reduce((n, sample) => n + sample.promptTokens, 0), outputTokens: samples.reduce((n, sample) => n + sample.outputTokens, 0) };
  const result = { ...source, cached: false, planId: sha({ source: sha(source.direction), direction, promptVersion: fullLengthPromptVersion }), direction, validation, resolved: validation.resolved,
    editorialReview: { ...source.editorialReview, captionRepairs: repairs, deferredCaptionBeats: affected.slice(4) },
    generation: { ...source.generation, kind: 'local-gemma-caption-repair', promptVersion: fullLengthPromptVersion, calls, repairCalls, samples: stages.slice(source.generation.stages.length).flatMap(stage => stage.metrics.samples), stages, reusedStages: source.generation.stages.length, totals, elapsedSeconds: (performance.now() - began) / 1000, artifactsDirectory: resolve(output, 'generation') } };
  for (const [file, value] of Object.entries({ result, 'semantic-plan': direction, validation, performance: result.generation, 'editorial-review': result.editorialReview, timing: source.timing,
    session: { cached: false, captionRepairOnly: true, calls, repairCalls, reusedStages: source.generation.stages.length, elapsedSeconds: (performance.now() - began) / 1000 } })) await atomicJson(resolve(output, `${file}.json`), value);
  console.log(JSON.stringify({ calls, repairs, totals, errors: validation.errors, captionWarnings: validation.warnings.filter(warning => warning.code === 'INCOMPLETE_CAPTION') }));
} finally {
  await fetch(`${config.ollamaUrl}/api/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: config.model, keep_alive: 0 }), signal: AbortSignal.timeout(15000) }).catch(() => {});
}
