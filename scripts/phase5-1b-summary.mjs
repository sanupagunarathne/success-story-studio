import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { json, sha, atomicJson } from '../visual/common.mjs';
import { editorialUnits } from '../visual/full-length-editorial.mjs';

const root = resolve('examples/phase5-1b');
const baseline = await json('examples/phase5-1/acceptance/result.json');
function actualResponse(stage) {
  const output = stage.metrics.outputs?.filter(value => value.response?.message?.content).at(-1);
  if (!output) throw new Error(`Missing actual model response for ${stage.name}`);
  return JSON.parse(output.response.message.content);
}
function verifyDirection(direction, stages, editorialReview) {
  const global = actualResponse(stages.find(s => s.name === 'global'));
  const beats = stages.filter(s => s.name.startsWith('beat-')).flatMap(s => actualResponse(s).beats);
  for (const repair of editorialReview?.repairs ?? []) if (repair.status === 'applied') {
    const stage = stages.find(s => s.name === `editorial-repair-${repair.beat}`);
    beats[repair.beat - 1] = actualResponse(stage).beats[0];
  }
  for (const repair of editorialReview?.captionRepairs ?? []) if (repair.status === 'applied') {
    const stage = stages.find(s => s.name === `caption-repair-${repair.beat}`);
    beats[repair.beat - 1] = { ...beats[repair.beat - 1], caption: actualResponse(stage).caption };
  }
  if (sha({ schemaVersion: direction.schemaVersion, global, beats }) !== sha(direction)) throw new Error('Direction differs from accepted model responses');
  return true;
}
function describe(result) {
  const beats = result.direction.beats, warnings = result.validation.warnings;
  const counts = {};
  for (const warning of warnings) counts[warning.code] = (counts[warning.code] ?? 0) + 1;
  const actions = {}, cameras = {};
  for (const beat of beats) {
    for (const operation of beat.operations) actions[operation.verb] = (actions[operation.verb] ?? 0) + 1;
    cameras[beat.camera] = (cameras[beat.camera] ?? 0) + 1;
  }
  return { durationSeconds: result.durationSeconds, beats: beats.length, units: result.units.length,
    coverage: result.validation.narrationCoverageComplete, compilerCompatible: result.validation.compilerCompatible,
    errors: result.validation.errors, capabilityGaps: result.validation.capabilityGaps, diagnostics: counts,
    cameraWarningCount: result.validation.motion ? counts.STATIC_CAMERA_MOVEMENT ?? 0 : null,
    motionInspected: Boolean(result.validation.motion),
    prolongedDevelopmentWarnings: counts.PROLONGED_DEVELOPMENT ?? 0,
    adjacentTransformRepeats: beats.filter((beat, i) => i && beat.operations.some(op => op.verb === 'transform') && beats[i - 1].operations.some(op => op.verb === 'transform')).length,
    actions, cameras, intensityValues: [...new Set(beats.map(b => b.intensity))], lightingIntents: [...new Set(beats.map(b => b.lighting))],
    focalCompositions: [...new Set(beats.map(b => JSON.stringify([b.focus, b.supporting])))].map(v => JSON.parse(v)),
    literalBeats: beats.filter(b => b.representation === 'narration-literal').length,
    literalBeatsWithoutClaim: beats.filter(b => b.representation === 'narration-literal' && !b.claimIds.length).length,
    openingSeconds: (result.validation.coverage[0].endFrame - result.validation.coverage[0].startFrame) / 30,
    model: result.generation.totals, sessionSeconds: result.generation.elapsedSeconds, reusedStages: result.generation.reusedStages,
    editorial: result.editorialReview ? { issues: result.editorialReview.issues, repairs: result.editorialReview.repairs.map(({ beat, status, message }) => {
      const metrics = result.generation.stages.find(s => s.name === `editorial-repair-${beat}`)?.metrics;
      return { beat, status, message, modelCalls: metrics?.calls, schemaRetryCalls: metrics?.repairCalls };
    }), captionRepairs: result.editorialReview.captionRepairs, deferred: result.editorialReview.deferredBeats, failure: result.editorialReview.failure } : null,
    note: 'Counts describe variation and diagnostics, not a measured creative-quality score or factual approval.' };
}
const runs = {}, attempts = new Map(), retainedResults = new Map();
async function findEvidence(directory, name) {
  const matches = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = resolve(directory, entry.name);
    if (entry.isDirectory()) matches.push(...await findEvidence(file, name));
    else if (entry.name === name || (name === 'failure-' && entry.name.startsWith(name))) matches.push(file);
  }
  return matches;
}
async function gather(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = resolve(directory, entry.name);
    if (entry.isDirectory()) await gather(file);
    else if (entry.name.includes('-attempt-') && entry.name.endsWith('.json')) {
      const metrics = await json(file); attempts.set(sha(metrics), { file, metrics });
    }
  }
}
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const directory = resolve(root, entry.name);
  const result = await json(resolve(directory, 'result.json')).catch(() => null);
  const failure = await json(resolve(directory, 'failure.json')).catch(() => null);
  const session = await json(resolve(directory, 'session.json')).catch(() => null);
  if (result) {
    retainedResults.set(entry.name, result);
    // Independently reconstruct final direction from actual accepted responses.
    const rawModelDirectionMatches = verifyDirection(result.direction, result.generation.stages, result.editorialReview);
    runs[entry.name] = { ...describe(result), session, rawModelDirectionMatches };
  } else if (failure) {
    runs[entry.name] = { failure };
    if (failure.failureArtifact) {
      const metrics = (await json(resolve(directory, failure.failureArtifact))).metrics;
      runs[entry.name].failedSession = { calls: metrics.calls, repairCalls: metrics.repairCalls, reusedStages: metrics.reusedStages,
        modelSeconds: metrics.samples.reduce((n, sample) => n + sample.totalDurationSeconds, 0),
        promptTokens: metrics.samples.reduce((n, sample) => n + sample.promptTokens, 0), outputTokens: metrics.samples.reduce((n, sample) => n + sample.outputTokens, 0) };
    }
    const finalFile = (await findEvidence(directory, 'final-direction.json'))[0];
    if (finalFile) {
      const base = dirname(finalFile), direction = await json(finalFile), validation = await json(resolve(base, 'final-validation.json'));
      const editorialReview = await json(resolve(base, 'editorial-review.json'));
      const input = await json(resolve(directory, 'request.json'));
      const context = await json(resolve(base, 'narration-context.json')).catch(() => null);
      const timing = context?.timing ?? (input.audio.jobId === baseline.jobId ? baseline.timing : await json(resolve(root, 'second-timing.json')));
      const failures = await Promise.all((await findEvidence(base, 'failure-')).map(file => json(file)));
      const metrics = failure.failureArtifact ? (await json(resolve(directory, failure.failureArtifact))).metrics : failures.filter(f => f.code === failure.code && f.message === failure.message).sort((a, b) => b.metrics.stages.length - a.metrics.stages.length)[0]?.metrics;
      if (!metrics) throw new Error('Full failed draft has no matching measured failure lineage');
      const samples = metrics.stages.flatMap(s => s.metrics.samples);
      const totals = { calls: metrics.stages.reduce((n, s) => n + s.metrics.calls, 0), repairCalls: metrics.stages.reduce((n, s) => n + s.metrics.repairCalls, 0),
        modelSeconds: samples.reduce((n, s) => n + s.totalDurationSeconds, 0), promptTokens: samples.reduce((n, s) => n + s.promptTokens, 0), outputTokens: samples.reduce((n, s) => n + s.outputTokens, 0) };
      const draft = { direction, validation, editorialReview, timing, input, durationSeconds: input.audio.durationSeconds,
        units: context?.units ?? editorialUnits(input.narration, timing, input.audio.durationSeconds),
        generation: { ...metrics, totals, elapsedSeconds: failure.elapsedSeconds } };
      runs[entry.name].draft = { ...describe(draft), rawModelDirectionMatches: verifyDirection(direction, metrics.stages, editorialReview) };
      retainedResults.set(entry.name, draft);
      await atomicJson(resolve(directory, 'semantic-plan.json'), direction);
      await atomicJson(resolve(directory, 'validation.json'), validation);
      await atomicJson(resolve(directory, 'editorial-review.json'), editorialReview);
      await atomicJson(resolve(directory, 'performance.json'), draft.generation);
    }
  }
  await gather(directory);
}
const development = { calls: 0, repairCalls: 0, modelSeconds: 0, promptTokens: 0, outputTokens: 0, measuredResponses: 0 };
for (const { metrics } of attempts.values()) {
  development.calls += metrics.calls; development.repairCalls += metrics.repairCalls;
  for (const sample of metrics.samples) {
    development.modelSeconds += sample.totalDurationSeconds; development.promptTokens += sample.promptTokens;
    development.outputTokens += sample.outputTokens; development.measuredResponses++;
  }
}
development.unmeasuredRequests = development.calls - development.measuredResponses;
const originalHashes = await json(resolve(root, 'original-artifact-hashes.json'));
const originalIntegrity = {};
for (const [file, hash] of Object.entries(originalHashes)) originalIntegrity[file] = sha(await readFile(file)) === hash;
if (Object.values(originalIntegrity).some(match => !match)) throw new Error('Original Phase 5.1 artifacts changed');
const summary = { baseline: describe(baseline), runs, development, originalIntegrity,
  attempts: [...attempts.values()].map(({ file, metrics }) => ({ file, calls: metrics.calls, repairCalls: metrics.repairCalls, samples: metrics.samples, lastErrors: metrics.lastErrors })) };
await atomicJson(resolve(root, 'comparison.json'), summary);
console.log(JSON.stringify({ baseline: summary.baseline, runs, development, originalArtifactsUnchanged: true }));

for (const [name, result] of retainedResults) {
  const lines = ['# Beat review', '', 'This is the retained AI direction alongside its narration; it is not human approval.', '', '| Beat | Seconds | Narration | AI purpose | Actions | Representation | Camera / intensity |', '| --- | --- | --- | --- | --- | --- | --- |'];
  const clean = text => text.replaceAll('|', '/').replaceAll('\n', ' ');
  for (const [i, beat] of result.direction.beats.entries()) {
    const coverage = result.validation.coverage[i];
    lines.push(`| ${i + 1} | ${(coverage.startFrame / 30).toFixed(2)}–${(coverage.endFrame / 30).toFixed(2)} | ${clean(coverage.narration)} | ${clean(beat.meaning)} | ${beat.operations.map(op => op.verb).join(', ')} | ${beat.representation} | ${beat.camera} / ${beat.intensity} |`);
  }
  await writeFile(resolve(root, name, 'beat-review.md'), lines.join('\n') + '\n');
}
