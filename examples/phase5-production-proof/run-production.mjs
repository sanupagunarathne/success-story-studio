import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, readdir, copyFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig } from '../../bridge/config.mjs';
import { createProductionJobs } from '../../bridge/production-jobs.mjs';
import { sha } from '../../visual/common.mjs';
import { reviewedServices } from './reviewed-adapter.mjs';
const root = resolve('examples/phase5-production-proof'), command = process.argv[2], config = loadConfig();
const read = async name => JSON.parse(await readFile(resolve(root, name), 'utf8'));
const save = (name, value) => writeFile(resolve(root, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
const jobs = createProductionJobs(config, reviewedServices(root));
if (command === 'compose' || command === 'render') {
  const begin = performance.now();
  if (command === 'compose') {
    assert.equal(await stat(resolve(root, 'production-job.json')).then(() => true).catch(() => false), false, 'A production job already exists; preserve it');
    const request = { apiVersion: '1', reviewPackage: await read('review-package.json'), aspectRatio: '9:16', runUntil: 'composed' };
    await save('production-request.json', request);
    const submitted = await jobs.submit(request);
    await save('production-job.json', { jobId: submitted.jobId, fingerprint: submitted.fingerprint });
  } else {
    assert.equal(await stat(resolve(root, 'render-start.json')).then(() => true).catch(() => false), false, 'Initial render already attempted; no automatic rerun');
    const selected = await read('production-job.json'), prior = await jobs.status(selected.jobId);
    assert.equal(prior.status, 'completed'); assert.equal(prior.stage, 'composed');
    const ps = await (await fetch(config.ollamaUrl + '/api/ps', { signal: AbortSignal.timeout(10000) })).json();
    for (const model of ps.models ?? []) await fetch(config.ollamaUrl + '/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: model.name, keep_alive: 0 }), signal: AbortSignal.timeout(15000) });
    const unloaded = await (await fetch(config.ollamaUrl + '/api/ps', { signal: AbortSignal.timeout(10000) })).json();
    await save('model-state-before-render.json', unloaded); assert.equal(unloaded.models?.length ?? 0, 0);
    await save('render-start.json', { startedUtc: new Date().toISOString(), initialFullLengthRender: 1, maximumFullLengthRenders: 2, automaticRerender: false });
    await jobs.resume(selected.jobId, { fingerprint: selected.fingerprint, runUntil: 'verified' });
  }
  const selected = await read('production-job.json'); let prior = '';
  const interval = setInterval(async () => { const state = await jobs.status(selected.jobId); const marker = state.stage + JSON.stringify(state.progress); if (marker !== prior) { console.log(JSON.stringify({ status: state.status, stage: state.stage, progress: state.progress })); prior = marker; } }, 5000);
  try { await jobs.wait(selected.jobId); } finally { clearInterval(interval); }
  const state = await jobs.status(selected.jobId);
  await save(command + '-result.json', { elapsedSeconds: (performance.now() - begin) / 1000, ...state });
  console.log(JSON.stringify({ status: state.status, stage: state.stage, error: state.error, elapsedSeconds: (performance.now() - begin) / 1000, jobId: selected.jobId }));
  if (state.status !== 'completed') process.exitCode = 1;
} else if (command === 'export') {
  const selected = await read('production-job.json'), state = await jobs.status(selected.jobId), source = resolve(jobs.root, selected.jobId);
  // Export failures as well as success; never overwrite previously exported evidence.
  const destination = resolve(root, 'production-job'); await mkdir(destination);
  async function transfer(from, to) {
    for (const entry of await readdir(from, { withFileTypes: true })) {
      if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
      const input = resolve(from, entry.name), output = resolve(to, entry.name);
      if (entry.isDirectory()) { await mkdir(output); await transfer(input, output); }
      else await copyFile(input, output, 1);
    }
  }
  await transfer(source, destination);
  await save('export-status.json', state);
  if (state.status === 'completed' && state.stage === 'verified') {
    const video = resolve(destination, 'project/acceptance.mp4');
    assert.equal(sha(await readFile(video)), state.verification.outputSha256);
    await copyFile(video, resolve(root, 'final.mp4'), 1);
  }
  console.log(JSON.stringify({ exported: destination, status: state.status, stage: state.stage }));
} else throw new Error('Usage: run-production.mjs compose|render|export');
