import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sha } from '../../visual/common.mjs';
const root = resolve('examples/phase5-production-proof');
const read = async name => JSON.parse(await readFile(resolve(root, name), 'utf8'));
const save = (name, value) => writeFile(resolve(root, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
const job = await read('production-job/job.json'), result = await read('compose-result.json');
const resources = await read('production-job/resources-attempt-1.json'), failure = await read('production-job/project/review/check-failure.json');
const check = JSON.parse(failure.stdout), plan = await read('resolved-plan.json'), preflight = await read('preflight-validation.json');
const actualArtifacts = [], mismatches = [];
for (const artifact of job.artifacts) {
  const bytes = await readFile(resolve(root, 'production-job', artifact.name));
  actualArtifacts.push({ name: artifact.name, bytes: bytes.length, sha256: sha(bytes) });
  if (sha(bytes) !== artifact.sha256 || bytes.length !== artifact.bytes) mismatches.push(artifact.name);
}
assert.deepEqual(mismatches, []);
const provenance = await read('production-job/project/provenance.json');
assert.equal(provenance.directionKind, 'reviewed-hand-directed');
assert.equal(provenance.compositionSha256, sha(await readFile(resolve(root, 'production-job/project/index.html'))));
assert.equal(provenance.audioSha256, sha(await readFile(resolve(root, 'production-job/project/assets/narration.wav'))));
assert.equal(provenance.runtimeBundleSha256, sha(await readFile(resolve(root, 'production-job/project/assets/cinematic.js'))));
const samples = resources.samples, gpu = samples.filter(sample => sample.gpu).map(sample => sample.gpu.split(',').map(value => value.trim()));
const performance = {
  sourceAudioDurationSeconds: preflight.sourceDurationSeconds, intendedVideoDurationSeconds: plan.duration, intendedFrames: plan.frameCount,
  productionAttemptSeconds: result.elapsedSeconds, hyperframesCheckSeconds: failure.elapsedSeconds, sampledIntervalSeconds: resources.elapsedSeconds,
  renderAttempts: 0, renderingSeconds: null, modelRequests: 0,
  cpuModel: resources.cpuModel, logicalCpus: resources.logicalCpus, hostTotalRamBytes: resources.hostTotalRamBytes,
  parentNodePeakRssBytes: Math.max(...samples.map(sample => sample.nodeRssBytes)),
  parentNodeCpuSeconds: (samples.at(-1).nodeCpu.user + samples.at(-1).nodeCpu.system) / 1e6,
  minimumSampledHostFreeRamBytes: Math.min(...samples.map(sample => sample.hostFreeRamBytes)),
  gpuName: gpu[0]?.[0], gpuTotalMiB: Number(gpu[0]?.[1]), peakWholeDeviceGpuMiB: Math.max(...gpu.map(row => Number(row[2]))), peakWholeDeviceGpuPercent: Math.max(...gpu.map(row => Number(row[3]))),
  namedProcessSamplesAvailable: samples.some(sample => sample.processes !== null), sampleCount: samples.length,
  initialDiskFreeBytes: resources.initialDiskFreeBytes, logicalJobArtifactBytesAtSamplerStop: resources.logicalArtifactBytes,
  caveats: ['No render occurred; these are failed composition/check-stage measurements.', resources.caveat, 'All named-process queries returned null, so Chrome/FFmpeg CPU and RAM are unavailable. Parent Node CPU is not child-process or whole-host CPU.'],
};
await save('performance-summary.json', performance);
await save('hyperframes-check.json', check);
await save('artifact-integrity.json', { passed: true, checkedJobArtifacts: actualArtifacts.length, mismatches, compositionHashMatches: true, runtimeHashMatches: true, audioHashMatches: true, directionKind: provenance.directionKind, artifacts: actualArtifacts });
await save('acceptance-stage-status.json', {
  accepted: false, finalVideoProduced: false, reason: 'Stopped after first production failure, as requested', productionJobId: job.jobId, status: job.status, stage: job.stage,
  planning: 'Human-authored; validated and compiled with the existing production compiler', composition: 'Generated, unverified in browser',
  lint: { passed: check.lint.ok, errors: check.lint.errorCount, warnings: check.lint.warningCount },
  runtime: { passed: false, findings: check.runtime.findings }, audioReadiness: { passed: false, findings: check.audio.findings },
  browserVerification: { status: 'not-run', reason: 'Native check failed before dedicated browserVerify stage' },
  frameSnapshots: { status: 'not-produced', reason: 'Chrome could not start; no substitute images presented as rendered frames' },
  render: { status: 'not-run', fullLengthRenderAttempts: 0 }, decodedVideoVerification: { status: 'not-run', reason: 'No rendered video exists' },
  safeVisualBounds: 'unverified', seekStability: 'unverified', decodedAudioPlacement: 'unverified', unexpectedBlackIntervals: 'unverified', cinematicApproval: false,
});
console.log(JSON.stringify({ performance, artifactIntegrity: true, lintWarnings: check.lint.warningCount, runtimeErrors: check.runtime.errorCount, audioErrors: check.audio.errorCount }, null, 2));
