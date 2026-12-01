import { readFile, copyFile, mkdir, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { studies } from './phase4b-fixtures.mjs';
import { atomicJson, json, sha } from '../visual/common.mjs';

const rows = [];
for (const study of studies) {
  const root = resolve('examples/phase4b', study.id);
  const provenance = await json(resolve(root, 'provenance.json'));
  await atomicJson(resolve(root, 'provenance.json'), { ...provenance, runtimeBundleSha256: sha(await readFile(resolve(root, 'assets/cinematic.js'))) });
  const audio = await json(resolve(root, 'audio-job.json'));
  const timing = await json(study.direction ? resolve(root, 'timing.json') : resolve('production/jobs', audio.jobId, 'visual/timing/timing.json'));
  const plan = await json(resolve(root, 'resolved-plan.json'));
  const checkRecord = await json(resolve(root, 'review/check.json'));
  const check = JSON.parse(checkRecord.stdout.slice(checkRecord.stdout.indexOf('{')));
  const render = await json(resolve(root, 'review/render.json'));
  const verification = await json(resolve(root, 'review/verification.json'));
  const browser = await json(resolve(root, 'review/browser.json'));
  if (!check.ok || render.failed || !verification.fullDecodePassed || !browser.seekStable) throw new Error(`${study.id}: missing or failed acceptance evidence`);
  const processSamples = render.resources.processSamples || [];
  const maximumWorkingSet = name => Math.max(0, ...processSamples.map(s => s.processes.filter(p => p.ProcessName === name).reduce((sum, p) => sum + p.WorkingSet64, 0)));
  rows.push({ id: study.id, direction: study.direction ? 'hand-directed' : 'local-gemma; no manual scene rewrite',
    narrationSeconds: audio.durationSeconds, renderSeconds: Number(verification.probe.format.duration), frames: plan.frameCount,
    ttsWallSeconds: audio.ttsWallSeconds, transcriptionSeconds: timing.elapsedSeconds, transcriptionMethod: timing.method,
    lexicalWer: timing.wordErrorRate, exactTokenRatio: timing.exactMatchRatio,
    compilation: await json(resolve(root, 'build-performance.json')),
    checkWallSeconds: checkRecord.elapsedSeconds, renderWallSeconds: render.elapsedSeconds,
    videoBytes: Number(verification.probe.format.size), videoSha256: sha(await readFile(resolve(root, `${study.id}.mp4`))),
    gpu: { samples: render.resources.gpuSamples.length, device: render.resources.gpuSamples[0]?.name,
      baselineWholeDeviceMiB: render.resources.gpuSamples[0]?.usedMiB, peakWholeDeviceMiB: render.resources.peakWholeDeviceUsedMiB },
    sampledCombinedChromeWorkingSetBytes: maximumWorkingSet('chrome-headless-shell'), sampledCombinedFfmpegWorkingSetBytes: maximumWorkingSet('ffmpeg'),
    native: Object.fromEntries(['lint', 'runtime', 'layout', 'motion', 'contrast', 'craft', 'audio'].map(k => [k, { errors: check[k]?.errorCount, warnings: check[k]?.warningCount }])),
    backwardSeekStable: browser.seekStable, automaticProvenance: browser.automaticProvenance,
    attachmentProbe: browser.attachmentProbe, browserDiagnostics: browser.diagnostics,
    quality: await json(resolve(root, 'quality-plan.json')), audioCorrelation: verification.audioCorrelation });
}
const automaticRoot = resolve('examples/phase4b/c-feedback');
const gemma = await json(resolve(automaticRoot, 'gemma-result.json'));
if (sha(gemma.generation.lastOutput) !== sha(gemma.direction)) throw new Error('Original model output differs from delivered direction');
const generationRoot = resolve(automaticRoot, 'generation'); await mkdir(generationRoot, { recursive: true });
const sourceRoot = resolve('production/jobs', gemma.jobId, 'cinematic', gemma.planId);
for (const file of ['prompt.json', 'model-schema.json', 'direction.json']) await copyFile(resolve(sourceRoot, file), resolve(generationRoot, file));
const failed = [];
for (const name of await readdir(resolve('production/jobs', gemma.jobId, 'cinematic'))) {
  const failure = await json(resolve('production/jobs', gemma.jobId, 'cinematic', name, 'failure.json')).catch(() => null);
  if (failure) {
    await atomicJson(resolve(generationRoot, `rejected-${name.slice(0, 12)}.json`), failure);
    failed.push({ id: name, calls: failure.metrics.calls, repairCalls: failure.metrics.repairCalls,
      ollamaSeconds: failure.metrics.samples.reduce((sum, s) => sum + s.totalDurationSeconds, 0), reasons: failure.metrics.lastErrors });
  }
}
const oldVerification = await json('examples/phase4/render-verification.json');
const phase4Preserved = sha(await readFile('examples/phase4/native-proof/phase4-demo.mp4')) === oldVerification.videoSha256;
const report = { studies: rows, gemma: gemma.generation, rejectedDevelopmentAttempts: failed, phase4ProofVideoHashPreserved: phase4Preserved,
  originalModelDirectionSha256: sha(gemma.generation.lastOutput), deliveredDirectionSha256: sha(gemma.direction), originalModelDirectionPreserved: true,
  resourceCaveat: 'GPU samples measure the whole device; process samples combine matching names and can include other HyperFrames jobs. They are not isolated or continuous whole-system peak measurements.',
  publicationReady: false };
await atomicJson('examples/phase4b/performance-summary.json', report);
console.log(JSON.stringify(report, null, 2));
