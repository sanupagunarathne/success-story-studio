// One authorized real production job; reuse measured inputs, never rebuild them.
import assert from 'node:assert/strict';
import { readFile, mkdir, copyFile, statfs, stat } from 'node:fs/promises';
import { resolve, dirname, relative } from 'node:path';
import { freemem, totalmem } from 'node:os';
import { loadConfig } from '../../bridge/config.mjs';
import { createProductionJobs } from '../../bridge/production-jobs.mjs';
import { productionInput } from '../../visual/production-planner.mjs';
import { validateBrowserSample } from '../../visual/production-verify.mjs';
import { runProcess } from '../../bridge/process.mjs';
import { sha, atomicJson } from '../../visual/common.mjs';
import { root, read, save, hashes, tree } from './evidence.mjs';
const project = resolve(root, 'project');
async function verify() {
  const pin = await read(resolve(root, 'fingerprint-v5.json'));
  assert.equal(sha(pin.files), pin.sha256);
  for (const [file, hash] of Object.entries(pin.files)) assert.equal(sha(await readFile(file)), hash, file);
  for (const [file, hash] of Object.entries(await read(resolve(root, 'preserved-files.json')))) assert.equal(sha(await readFile(file)), hash, file);
  return pin;
}
if (process.argv[2] === 'prepare') {
  const parent = await read(resolve(root, 'fingerprint-v4.json'));
  const reviewedChanges = [];
  for (const [file, hash] of Object.entries(parent.files)) {
    const actual = sha(await readFile(file));
    if (actual !== hash) reviewedChanges.push({ file, before: hash, after: actual });
  }
  assert.deepEqual(reviewedChanges.map(change => change.file), ['examples/phase5-production-completion/evidence.mjs']);
  const files = await hashes([...Object.keys(parent.files).map(file => resolve(file)), ...await tree(project), resolve(root, 'run-production.mjs')]);
  await save('fingerprint-v5.json', { version: 5, parentSha256: parent.sha256, reviewedChanges, reason: 'Extend unchanged v4 verifier and inputs with the actual 99-sample browser checkpoint, 17 captured frames, loading trace and one-shot production reuse adapter. Correct evidence helper entrypoint guard so importing it cannot rerun preparation; no guard removed.', sha256: sha(files), files });
  console.log('Version 5 binds the measured checkpoint and one-shot production adapter.');
} else if (process.argv[2] === 'verify') {
  const pin = await verify(); console.log(JSON.stringify({ passed: true, version: 5, fingerprint: pin.sha256, files: Object.keys(pin.files).length }));
} else if (process.argv[2] === 'run') {
  const pin = await verify();
  const native = await read(resolve('examples/phase5-production-recovery/native-check-report.json'));
  assert(native.ok && !native.browserSkipped && native.audio.ok && native.runtime.ok && native.layout.samples.length > 0);
  const browser = await read(resolve(project, 'review/browser.json')), plan = await read(resolve(project, 'resolved-plan.json'));
  assert.deepEqual(browser.errors, []); assert(browser.seekStable && browser.sampleCoveragePassed && browser.samples.length === browser.expectedSamples && browser.samples.length > 0);
  for (const row of browser.samples) validateBrowserSample(row, row.time, plan);
  const prior = await read(resolve('examples/phase5-production-recovery/native-check-command.json'));
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
  Object.assign(env, prior.env, { HYPERFRAMES_CACHE_DIR: resolve(root, 'cache') });
  const config = loadConfig(env);
  assert.equal(JSON.parse(await readFile('node_modules/hyperframes/package.json', 'utf8')).version, '0.10.2');
  await save('production-start.json', { startedUtc: new Date().toISOString(), maximumFullLengthRenders: 1, originalFailedJobMustRemainImmutable: true, fingerprint: pin.sha256 });
  const disk = await statfs(root);
  const gpu = await runProcess('C:/Windows/System32/nvidia-smi.exe', ['--query-gpu=name,memory.total,memory.used,utilization.gpu', '--format=csv,noheader,nounits'], { env: config.env, timeoutMs: 5000 });
  const tools = [];
  for (const file of [config.ffmpeg, config.ffprobe]) tools.push({ executable: file, version: (await runProcess(file, ['-version'], { env: config.env, timeoutMs: 10000 })).stdout.split('\n')[0] });
  await save('resources-before-render.json', { freeRamBytes: freemem(), totalRamBytes: totalmem(), freeDiskBytes: disk.bavail * disk.bsize, gpu: gpu.stdout.trim(), tools });
  assert(freemem() > 2 * 1024 ** 3, 'Insufficient free RAM'); assert(disk.bavail * disk.bsize > 2 * 1024 ** 3, 'Insufficient free disk');
  const modelsBefore = await (await fetch(config.ollamaUrl + '/api/ps', { signal: AbortSignal.timeout(10000) })).json();
  for (const model of modelsBefore.models) {
    // Model eviction only: no prompt, no generation or creative inference.
    const response = await fetch(config.ollamaUrl + '/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: model.name, keep_alive: 0 }), signal: AbortSignal.timeout(15000) });
    assert(response.ok, 'Model eviction failed');
  }
  const modelsAfter = await (await fetch(config.ollamaUrl + '/api/ps', { signal: AbortSignal.timeout(10000) })).json();
  await save('model-residency.json', { before: modelsBefore, after: modelsAfter, inferenceRequests: 0 }); assert.equal(modelsAfter.models.length, 0);
  const request = await read(resolve('examples/phase5-production-proof/production-request.json'));
  request.runUntil = 'verified';
  const direction = await read(resolve('examples/phase5-production-proof/production-job/reviewed-direction.json'));
  assert.equal(sha(direction.resolved), sha(plan));
  const inputs = await read(resolve(root, 'inputs-before.json'));
  const sourceProject = resolve('examples/phase5-production-recovery/project');
  for (const [file, hash] of Object.entries(inputs)) {
    assert.equal(sha(await readFile(file)), hash);
    assert.equal(sha(await readFile(resolve(sourceProject, relative(project, resolve(file))))), hash);
  }
  const jobs = createProductionJobs(config, {
    async planProduction(raw, cfg, output) {
      const bound = await productionInput(raw, cfg); assert.equal(sha(bound.source), sha(direction.source));
      await atomicJson(resolve(output, 'reviewed-direction.json'), direction);
      return direction;
    },
    async buildCinematicNative(boundPlan, options) {
      assert.equal(sha(boundPlan), sha(plan)); await verify();
      // The native check passed on these exact bytes; the corrected dedicated
      // verifier just measured them. Carry evidence forward, do not fake a run.
      for (const file of await tree(project)) {
        const name = relative(project, file), target = resolve(options.output, name);
        await mkdir(dirname(target), { recursive: true }); await copyFile(file, target);
      }
      for (const [file, hash] of Object.entries(inputs)) assert.equal(sha(await readFile(resolve(options.output, relative(project, resolve(file))))), hash);
      const compositionFingerprint = sha({ plan: boundPlan, implementation: options.provenance.implementation.sha256, audio: options.provenance.audioSha256 });
      await atomicJson(resolve(options.output, 'review/reused-native-check.json'), { report: native, reportSha256: sha(await readFile(resolve('examples/phase5-production-recovery/native-check-report.json'))), compositionSha256: sha(await readFile(resolve(options.output, 'index.html'))), note: 'Actual successful recovery native check on identical HTML/runtime/audio/assets. This is reused evidence, not a new browser launch.' });
      await atomicJson(resolve(options.output, 'review/reuse-lineage.json'), { jobId: options.provenance.id, executionFingerprint: pin.sha256, implementation: options.provenance.implementation, sourceJobId: '1976a2de-c4cd-40f5-9fc9-86147c030749', directionKind: 'reviewed-hand-directed', originalProvenancePreserved: true });
      await atomicJson(resolve(options.output, 'review/checkpoint.json'), { compositionFingerprint, passed: true, measuredBrowserReportSha256: sha(browser), extendedExecutionFingerprint: pin.sha256, nativeEvidenceReused: true });
    },
  });
  const began = performance.now();
  const submitted = await jobs.submit(request);
  assert.notEqual(submitted.jobId, '1976a2de-c4cd-40f5-9fc9-86147c030749'); assert(!submitted.cached);
  await save('production-job.json', { jobId: submitted.jobId, fingerprint: submitted.fingerprint });
  console.log('New production job ' + submitted.jobId);
  await jobs.wait(submitted.jobId);
  const result = await jobs.status(submitted.jobId);
  await save('production-result.json', { elapsedSeconds: (performance.now() - began) / 1000, ...result });
  const dir = resolve(config.jobsRoot, 'video', submitted.jobId);
  const rendering = await read(resolve(dir, 'project/review/render.json')).catch(() => null);
  const diskAfter = await statfs(root);
  await save('completion-result.json', { status: result.status, stage: result.stage, error: result.error, jobId: submitted.jobId, finalMp4: result.status === 'completed' && result.stage === 'verified' ? resolve(dir, 'project/acceptance.mp4') : null, nativeRenderSeconds: rendering ? rendering.elapsedSeconds : null, resourcesFile: resolve(dir, 'resources-attempt-1.json'), remainingDiskBytes: diskAfter.bavail * diskAfter.bsize });
  console.log(JSON.stringify({ status: result.status, stage: result.stage, jobId: submitted.jobId, nativeRenderSeconds: rendering ? rendering.elapsedSeconds : null }));
  if (result.status !== 'completed' || result.stage !== 'verified') process.exitCode = 1;
} else throw new Error('Use prepare, verify or run; run is write-once.');
