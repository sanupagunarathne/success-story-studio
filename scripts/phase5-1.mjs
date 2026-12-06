import { mkdir, readFile, writeFile, readdir, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig } from '../bridge/config.mjs';
import { checkDependencies, ttsReady } from '../bridge/dependencies.mjs';
import { createTtsJob } from '../bridge/jobs.mjs';
import { json, atomicJson, sha } from '../visual/common.mjs';
import { story } from './phase5-1-story.mjs';

const config = loadConfig(), mode = process.argv[2] ?? 'plan', output = resolve('examples/phase5-1/acceptance');
await mkdir(output, { recursive: true });
if (mode === 'schema') {
  const { globalDirectionSchema, fullLengthDirectionSchema } = await import('../visual/full-length-schema.mjs');
  await atomicJson('schemas/global-direction.v2.1.schema.json', globalDirectionSchema);
  await atomicJson('schemas/full-length-direction.v2.1.schema.json', fullLengthDirectionSchema);
} else if (mode === 'audio') {
  const prior = await json(resolve(output, 'audio-job.json')).catch(() => null);
  if (prior?.scriptSha256 === sha(story.narration) && prior.voice === story.voice && prior.speed === story.speed) {
    console.log(JSON.stringify({ reused: true, ...prior }));
  } else {
    if (prior) await atomicJson(resolve(output, `prior-audio-${prior.jobId}.json`), prior);
    if (!ttsReady(await checkDependencies(config))) throw new Error('Existing Kokoro prerequisites unavailable; no downloads or installation attempted');
    const began = performance.now();
    const job = await createTtsJob({ topic: story.topic, narration: story.narration, voice: story.voice, speed: story.speed }, config);
    await atomicJson(resolve(output, 'audio-job.json'), { ...job, scriptSha256: sha(story.narration), elapsedSeconds: (performance.now() - began) / 1000 });
    await writeFile(resolve(output, 'narration.txt'), story.narration + '\n');
    console.log(JSON.stringify(job));
  }
} else if (mode === 'plan' || mode === 'single-probe') {
  const job = await json(resolve(output, 'audio-job.json'));
  const request = { ...story, audio: { jobId: job.jobId, durationSeconds: job.durationSeconds } };
  await atomicJson(resolve(output, 'request.json'), request);
  if (mode === 'single-probe') {
    const { createCinematicPlan } = await import('../visual/cinematic-planner.mjs');
    const began = performance.now();
    try {
      const result = await createCinematicPlan(request, config);
      await atomicJson(resolve(output, 'single-probe.json'), { elapsedSeconds: (performance.now() - began) / 1000, result, note: 'Existing single-call v2 planner; does not supply the new global contract.' });
    } catch (ex) {
      await atomicJson(resolve(output, 'single-probe.json'), { elapsedSeconds: (performance.now() - began) / 1000, error: { code: ex.code, message: ex.message }, note: 'Raw model attempts are retained in this audio job cinematic cache.' });
    }
    const probe = await json(resolve(output, 'single-probe.json'));
    console.log(JSON.stringify({ elapsedSeconds: probe.elapsedSeconds, error: probe.error, calls: probe.result?.generation.calls, repairs: probe.result?.generation.repairCalls, samples: probe.result?.generation.samples }));
  } else {
    const { createFullLengthCinematicPlan } = await import('../visual/full-length-planner.mjs');
    const result = await createFullLengthCinematicPlan(request, config);
    await atomicJson(resolve(output, 'result.json'), result);
    await atomicJson(resolve(output, 'global-direction.json'), result.direction.global);
    await atomicJson(resolve(output, 'semantic-plan.json'), result.direction);
    await atomicJson(resolve(output, 'timing.json'), result.timing);
    await atomicJson(resolve(output, 'validation.json'), result.validation);
    await atomicJson(resolve(output, 'performance.json'), result.generation);
    const artifacts = resolve(output, 'generation'); await mkdir(artifacts, { recursive: true });
    for (const name of await readdir(result.generation.artifactsDirectory)) if (name !== 'result.json' && name.endsWith('.json')) await copyFile(resolve(result.generation.artifactsDirectory, name), resolve(artifacts, name));
    console.log(JSON.stringify({ cached: result.cached, beats: result.direction.beats.length, duration: result.durationSeconds, calls: result.generation.calls, repairCalls: result.generation.repairCalls, metrics: result.generation.totals, errors: result.validation.errors, warnings: result.validation.warnings, capabilityGaps: result.validation.capabilityGaps }));
  }
} else if (mode === 'summary') {
  const result = await json(resolve(output, 'result.json'));
  const globalStage = result.generation.stages.find(stage => stage.name === 'global');
  const rawGlobal = JSON.parse(globalStage.metrics.outputs.at(-1).response.message.content);
  const rawBeats = result.generation.stages.filter(stage => stage.name.startsWith('beat-')).flatMap(stage => JSON.parse(stage.metrics.outputs.at(-1).response.message.content).beats);
  const rawModelDirectionMatches = sha({ schemaVersion: result.schemaVersion, global: rawGlobal, beats: rawBeats }) === sha(result.direction);
  if (!rawModelDirectionMatches) throw new Error('Retained semantic direction differs from actual model responses');
  const root = resolve(config.jobsRoot, result.jobId, 'cinematic-full-length');
  const development = { calls: 0, repairCalls: 0, modelSeconds: 0, promptTokens: 0, outputTokens: 0, measuredResponses: 0 };
  const attempts = [];
  for (const fingerprint of await readdir(root, { withFileTypes: true })) {
    if (!fingerprint.isDirectory()) continue;
    for (const name of await readdir(resolve(root, fingerprint.name))) {
      if (!name.includes('-attempt-')) continue;
      const metrics = await json(resolve(root, fingerprint.name, name));
      development.calls += metrics.calls; development.repairCalls += metrics.repairCalls;
      for (const sample of metrics.samples) {
        development.modelSeconds += sample.totalDurationSeconds;
        development.promptTokens += sample.promptTokens; development.outputTokens += sample.outputTokens; development.measuredResponses++;
      }
      attempts.push({ fingerprint: fingerprint.name, file: name, calls: metrics.calls, repairCalls: metrics.repairCalls, samples: metrics.samples, errors: metrics.lastErrors ?? [] });
    }
  }
  development.unmeasuredRequests = development.calls - development.measuredResponses;
  const probe = await json(resolve(output, 'single-probe.json'));
  const report = { durationSeconds: result.durationSeconds, beatCount: result.direction.beats.length, rawModelDirectionMatches,
    persistentEntities: result.direction.global.entities.map(e => ({ id: e.id, kind: e.kind, representation: e.representation })),
    narrationCoverageComplete: result.validation.narrationCoverageComplete, compilerCompatible: result.validation.compilerCompatible,
    errors: result.validation.errors, warnings: result.validation.warnings, capabilityGaps: result.validation.capabilityGaps,
    acceptedLineage: result.generation.totals, sessionElapsedSeconds: result.generation.elapsedSeconds,
    allFullLengthDevelopmentRequests: development, attempts,
    comparison: { elapsedSeconds: probe.elapsedSeconds, calls: probe.result?.generation.calls, samples: probe.result?.generation.samples, error: probe.error }, publicationReady: false };
  await atomicJson(resolve(output, 'performance-summary.json'), report);
  console.log(JSON.stringify(report));
} else if (mode === 'http-smoke') {
  const { createBridge } = await import('../bridge/server.mjs');
  const request = await json(resolve(output, 'request.json'));
  const server = createBridge(config);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/cinematic-plan/full-length`;
  try {
    const unauthorized = await fetch(url, { method: 'POST' });
    const began = performance.now();
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` }, body: JSON.stringify(request) });
    const result = await response.json();
    if (unauthorized.status !== 401 || response.status !== 200 || !result.cached || result.publicationReady !== false) throw new Error('Authenticated cache smoke failed');
    const report = { unauthorizedStatus: unauthorized.status, authenticatedStatus: response.status, cached: result.cached, currentRun: result.currentRun, publicationReady: result.publicationReady, elapsedSeconds: (performance.now() - began) / 1000, planId: result.planId };
    await atomicJson(resolve(output, 'http-smoke.json'), report); console.log(JSON.stringify(report));
  } finally { await new Promise(r => server.close(r)); }
} else throw new Error('Usage: phase5-1.mjs schema|audio|single-probe|plan|http-smoke|summary');
