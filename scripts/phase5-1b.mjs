import { mkdir, readFile, writeFile, readdir, copyFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig } from '../bridge/config.mjs';
import { createTtsJob } from '../bridge/jobs.mjs';
import { checkDependencies, ttsReady } from '../bridge/dependencies.mjs';
import { json, atomicJson, sha } from '../visual/common.mjs';
import { createFullLengthCinematicPlan } from '../visual/full-length-planner.mjs';
import { generateJson } from '../visual/ollama.mjs';
import { fullLengthPromptVersion } from '../visual/full-length-schema.mjs';
import { inspectFullLength, lowerFullLength } from '../visual/full-length-validation.mjs';
import { compileDirection, inspectMotion } from '../visual/cinematic.mjs';
import { validateVisualInput } from '../visual/input.mjs';
import { story } from './phase5-1b-story.mjs';

const config = loadConfig(), mode = process.argv[2], name = process.argv[3] ?? 'fresh-1';
if (process.argv.includes('--fresh')) config.fullLengthRunId = name;
const resumeIndex = process.argv.indexOf('--run-id');
if (resumeIndex >= 0) {
  const runId = process.argv[resumeIndex + 1];
  if (!/^[a-z0-9-]+$/.test(runId ?? '')) throw new Error('Invalid run ID');
  config.fullLengthRunId = runId;
}
if (!/^[a-z0-9-]+$/.test(name)) throw new Error('Use a simple run name');
const root = resolve('examples/phase5-1b'), output = resolve(root, name);
await mkdir(output, { recursive: true });
if (mode === 'audio') {
  const file = resolve(root, 'second-audio-job.json');
  const prior = await json(file).catch(() => null);
  if (prior) console.log(JSON.stringify(prior));
  else {
    if (!ttsReady(await checkDependencies(config))) throw new Error('Existing local Kokoro prerequisites unavailable; no installation or download attempted');
    const began = performance.now();
    const job = await createTtsJob({ topic: story.topic, narration: story.narration, voice: story.voice, speed: story.speed }, config);
    await atomicJson(file, { ...job, elapsedSeconds: (performance.now() - began) / 1000 });
    await writeFile(resolve(root, 'second-narration.txt'), story.narration + '\n');
    console.log(JSON.stringify(job));
  }
} else if (mode === 'cached') {
  const original = await json(resolve(output, 'result.json'));
  if (original.generation.promptVersion !== fullLengthPromptVersion || original.generation.kind !== 'local-gemma') throw new Error('This retained run is not an exact cache entry for the current full planner revision');
  config.fullLengthRunId = original.generation.runId ?? '';
  const result = await createFullLengthCinematicPlan(original.input, config, { generateJson: async () => { throw new Error('Cache miss: cached mode never starts model inference'); } });
  if (!result.cached) throw new Error('Expected an exact cached result');
  await atomicJson(resolve(output, 'cache-session.json'), result.currentRun);
  console.log(JSON.stringify(result.currentRun));
} else if (mode === 'lamp' || mode === 'second') {
  if (await json(resolve(output, 'result.json')).catch(() => null) || await json(resolve(output, 'failure.json')).catch(() => null)) throw new Error('Run already retained; use cached mode, or a new output name with --run-id to resume');
  const request = mode === 'lamp' ? await json('examples/phase5-1/acceptance/request.json') : { ...story,
    audio: await (async () => { const job = await json(resolve(root, 'second-audio-job.json')); return { jobId: job.jobId, durationSeconds: job.durationSeconds }; })() };
  await atomicJson(resolve(output, 'request.json'), request);
  const sourceFiles = ['visual/full-length-planner.mjs', 'visual/full-length-schema.mjs', 'visual/full-length-capabilities.mjs', 'visual/full-length-editorial.mjs', 'visual/full-length-validation.mjs', 'visual/cinematic.mjs', 'visual/ollama.mjs'];
  const sourceHashes = {};
  for (const file of sourceFiles) sourceHashes[file] = sha(await readFile(file));
  await atomicJson(resolve(output, 'run-environment.json'), { node: process.version, promptVersion: fullLengthPromptVersion, runId: config.fullLengthRunId ?? '',
    model: config.model, contextLength: config.contextLength, maxOutputTokens: config.maxOutputTokens, batchSize: config.fullLengthBatchSize, sourceHashes });
  const began = performance.now(), beganWall = Date.now();
  const before = new Set(await readdir(resolve(config.jobsRoot, request.audio.jobId, 'cinematic-full-length')).catch(() => []));
  try {
    const result = await createFullLengthCinematicPlan(request, config, { generateJson: async (...args) => {
      console.log(JSON.stringify({ event: 'model-request', task: JSON.parse(args[2]).task.slice(0, 95) }));
      return generateJson(...args);
    } });
    for (const [file, value] of Object.entries({ result, 'semantic-plan': result.direction, validation: result.validation, timing: result.timing, performance: result.generation, 'editorial-review': result.editorialReview })) await atomicJson(resolve(output, `${file}.json`), value);
    const artifacts = resolve(output, 'generation'); await mkdir(artifacts, { recursive: true });
    for (const file of await readdir(result.generation.artifactsDirectory)) if (file !== 'result.json') await copyFile(resolve(result.generation.artifactsDirectory, file), resolve(artifacts, file));
    await atomicJson(resolve(output, 'session.json'), { cached: result.cached, reusedStages: result.generation.reusedStages, calls: result.cached ? 0 : result.generation.calls, elapsedSeconds: (performance.now() - began) / 1000 });
    console.log(JSON.stringify({ status: result.status, cached: result.cached, beats: result.direction.beats.length, totals: result.generation.totals, reused: result.generation.reusedStages, warnings: result.validation.warnings }));
  } catch (ex) {
    const directory = resolve(config.jobsRoot, request.audio.jobId, 'cinematic-full-length');
    let failureArtifact, latestFailure = 0;
    for (const fingerprint of await readdir(directory).catch(() => [])) if (!before.has(fingerprint) || (await stat(resolve(directory, fingerprint))).mtimeMs >= beganWall) {
      const dest = resolve(output, 'generation', fingerprint); await mkdir(dest, { recursive: true });
      for (const file of await readdir(resolve(directory, fingerprint))) {
        const source = resolve(directory, fingerprint, file);
        await copyFile(source, resolve(dest, file));
        const modified = (await stat(source)).mtimeMs;
        if (file.startsWith('failure-') && modified >= beganWall && modified > latestFailure) { latestFailure = modified; failureArtifact = `generation/${fingerprint}/${file}`; }
      }
    }
    await atomicJson(resolve(output, 'failure.json'), { code: ex.code, message: ex.message, elapsedSeconds: (performance.now() - began) / 1000, failureArtifact });
    throw ex;
  } finally {
    await fetch(`${config.ollamaUrl}/api/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: config.model, keep_alive: 0 }), signal: AbortSignal.timeout(15000) }).catch(() => {});
  }
} else if (mode === 'baseline') {
  const original = await json('examples/phase5-1/acceptance/result.json');
  const validation = inspectFullLength(original.direction, { input: validateVisualInput(original.input), units: original.units, timing: original.timing, duration: original.durationSeconds });
  await atomicJson(resolve(root, 'baseline-revalidation.json'), validation);
  const warnings = original.validation.warnings.filter(w => w.code === 'STATIC_CAMERA_MOVEMENT');
  // Compile the exact old direction independently of new editorial rejection.
  // This isolates framing resolution from new AI choices without rewriting any.
  const reframed = compileDirection(lowerFullLength(original.direction, original.units, original.input.narration), {
    script: original.input.narration, timing: original.timing, duration: original.durationSeconds, cameraIntent: true });
  await atomicJson(resolve(root, 'baseline-framing-only.json'), { cameras: reframed.cameras, motion: inspectMotion(reframed) });
  const audit = warnings.map(warning => {
    const index = original.resolved.cameras.findIndex(c => c.at === warning.at);
    const beat = original.direction.beats[index];
    return { beat: index + 1, narration: original.validation.coverage[index].narration, requested: beat.camera,
      originalCamera: original.resolved.cameras[index], focus: beat.focus,
      newFramingCamera: reframed.cameras[index],
      stillStaticAfterFramingFix: ['x', 'y', 'zoom'].every(k => Math.abs(reframed.cameras[index].to[k] - reframed.cameras[index].from[k]) < .00001),
      origin: beat.camera === 'follow' ? 'Both: AI stationary follow intent; compiler supports target framing, not translation tracking' : beat.camera === 'establish' ? 'Compiler: establish previously collapsed to the same fit as reveal/follow; wider context framing now resolves movement' : 'AI: repeated detail on unchanged focus; framing-only correction still produces the same fitted bounds',
      note: 'Changing framing resolution cannot manufacture meaningful movement from repeated identical static intent.' };
  });
  await atomicJson(resolve(root, 'camera-audit.json'), audit);
  console.log(JSON.stringify({ errors: validation.errors, warnings: validation.warnings, cameras: audit.length }));
} else throw new Error('Usage: node --env-file=.env scripts/phase5-1b.mjs audio|lamp|second|baseline|cached [run-name] [--fresh]');
