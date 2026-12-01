import { mkdir, readFile, copyFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig, projectRoot } from '../bridge/config.mjs';
import { createTtsJob } from '../bridge/jobs.mjs';
import { checkDependencies, ttsReady } from '../bridge/dependencies.mjs';
import { obtainTiming, wavInfo } from '../visual/timing.mjs';
import { compileDirection, inspectMotion } from '../visual/cinematic.mjs';
import { buildCinematicNative } from '../visual/cinematic-native.mjs';
import { createCinematicPlan } from '../visual/cinematic-planner.mjs';
import { cinematicSchema, cinematicCatalog } from '../visual/cinematic-schema.mjs';
import { atomicJson, json, sha } from '../visual/common.mjs';
import { studies } from './phase4b-fixtures.mjs';

const config = loadConfig(), mode = process.argv[2] ?? 'build';
const root = resolve('examples/phase4b');
await mkdir(root, { recursive: true });
if (mode === 'audio') {
  if (!ttsReady(await checkDependencies(config))) throw new Error('Existing TTS dependencies are not ready; no installation attempted');
  for (const study of studies) {
    const dir = resolve(root, study.id); await mkdir(dir, { recursive: true });
    const prior = await json(resolve(dir, 'audio-job.json')).catch(() => null);
    if (prior && prior.scriptSha256 === sha(study.narration)) { console.log(`${study.id}: reuse completed narration ${prior.jobId}`); continue; }
    const start = performance.now();
    const result = await createTtsJob({ topic: study.title, narration: study.narration, voice: study.voice, speed: study.speed }, config);
    await atomicJson(resolve(dir, 'audio-job.json'), { ...result, scriptSha256: sha(study.narration), ttsWallSeconds: (performance.now() - start) / 1000 });
    await writeFile(resolve(dir, 'narration.txt'), study.narration + '\n');
    console.log(JSON.stringify({ id: study.id, ...result, ttsWallSeconds: (performance.now() - start) / 1000 }));
  }
} else if (mode === 'schema') {
  await atomicJson('schemas/creative-direction.v2.schema.json', cinematicSchema);
  await atomicJson('visual/asset-catalog.v2.json', cinematicCatalog);
} else if (mode === 'build' || mode === 'plan') {
  for (const study of studies) {
    if (mode === 'plan' && study.direction) continue;
    const dir = resolve(root, study.id), job = await json(resolve(dir, 'audio-job.json'));
    const sourceAudio = resolve(config.jobsRoot, job.jobId, 'narration.wav');
    const audioSha256 = sha(await readFile(sourceAudio)), duration = wavInfo(await readFile(sourceAudio)).durationSeconds;
    if (duration < 12 || duration > 20) throw new Error(`${study.id}: narration duration ${duration} must be 12–20s`);
    let direction = study.direction, resolved, generation, modelCalledDuringThisBuild = false;
    if (direction) {
      const timingDirectory = resolve(config.jobsRoot, job.jobId, 'visual/timing'); await mkdir(timingDirectory, { recursive: true });
      const timing = await obtainTiming({ input: { timingMode: 'native' }, script: study.narration, audioPath: sourceAudio, audioSha256, directory: timingDirectory, duration, config });
      await atomicJson(resolve(dir, 'timing.json'), timing);
      resolved = compileDirection(direction, { script: study.narration, timing, duration });
      generation = { kind: 'hand-directed', model: null };
    } else {
      const retained = mode === 'build' ? await json(resolve(dir, 'gemma-result.json')).catch(() => null) : null;
      const reuseRetained = retained?.source.audioSha256 === audioSha256 && retained?.source.scriptSha256 === sha(study.narration);
      const result = reuseRetained ? { ...retained, resolved: compileDirection(retained.direction, { script: study.narration, timing: retained.timing, duration }) } : await createCinematicPlan({ topic: study.title, narration: study.narration, voice: study.voice, speed: study.speed,
        audio: { jobId: job.jobId, durationSeconds: duration }, narrationMode: 'original-test', status: 'technical-development',
        aiReviewPassed: false, manualFactReviewRequired: true, claims: [], sources: [], warnings: [] }, config);
      await atomicJson(resolve(dir, 'gemma-result.json'), result);
      direction = result.direction; resolved = result.resolved; generation = result.generation;
      modelCalledDuringThisBuild = !reuseRetained && !result.cached;
      console.log(JSON.stringify({ id: study.id, retainedModelPlan: Boolean(reuseRetained), model: generation.model, calls: generation.calls, generationSeconds: generation.elapsedSeconds }));
    }
    await atomicJson(resolve(dir, 'creative-direction.json'), direction);
    await atomicJson(resolve(dir, 'quality-plan.json'), inspectMotion(resolved));
    if (mode === 'plan') continue;
    const start = performance.now();
    await copyFile(resolve(root, 'DESIGN.md'), resolve(dir, 'DESIGN.md'));
    const result = await buildCinematicNative(resolved, { output: dir, sourceAudio, projectRoot,
      provenance: { id: study.id, title: study.title, directionKind: generation.kind, generation, audioSha256, scriptSha256: sha(study.narration), editorialStatus: 'technical study; review required', factualContext: 'Original conceptual test, no historical claims' } });
    const compileWallSeconds = (performance.now() - start) / 1000;
    await atomicJson(resolve(dir, 'build-performance.json'), { compileWallSeconds, directionSha256: resolved.directionSha256, modelCalledDuringThisBuild, note: 'HTML/SVG emission, local asset links/copies and existing esbuild bundle; excludes rendering and model generation' });
    console.log(JSON.stringify({ id: study.id, duration: result.duration, compileWallSeconds, qualityErrors: result.inspection.errors, qualityWarningCount: result.inspection.warnings.length }));
  }
} else throw new Error('Usage: phase4b.mjs audio|schema|plan|build');
