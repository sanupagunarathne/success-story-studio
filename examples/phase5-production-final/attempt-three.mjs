import assert from 'node:assert/strict';
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { browserVerify } from '../../visual/production-verify.mjs';
import { runProcess } from '../../bridge/process.mjs';
import { sha } from '../../visual/common.mjs';
import { root, read, save, tree, fingerprints } from './evidence.mjs';
if (process.argv[2] === 'prepare') {
  await copyFile(resolve(root, 'project/review/browser-loading.json'), resolve(root, 'diagnostic-attempt-2-loading.json'));
  const old = await read(resolve(root, 'fingerprint-v2.json'));
  const files = await fingerprints([...Object.keys(old.files).map(file => resolve(file)), ...await tree(root).then(files => files.filter(file => file.endsWith('.mjs')))]);
  const changes = Object.keys(old.files).filter(file => files[file] !== old.files[file]).map(file => ({ file, before: old.files[file], after: files[file] }));
  assert.deepEqual(changes.map(c => c.file).sort(), ['test/production-readiness.test.mjs', 'visual/production-verify.mjs']);
  await save('fingerprint-v3.json', { version: 3, parentSha256: old.sha256, reviewedChanges: changes, reason: 'Attempt 2 reached finite-duration audio readiness in under a second; Chrome intentionally cancelled its media preload (ERR_ABORTED). Defer only this cancellation to the existing mandatory audio gate. All other request failures remain errors; add regression test.', sha256: sha(files), files });
} else if (process.argv[2] === 'verify') {
  const pin = await read(resolve(root, 'fingerprint-v3.json'));
  assert.equal(sha(pin.files), pin.sha256);
  for (const [file, hash] of Object.entries(pin.files)) assert.equal(sha(await readFile(file)), hash, file);
  for (const [file, hash] of Object.entries(await read(resolve(root, 'preserved-files.json')))) assert.equal(sha(await readFile(file)), hash, file);
  console.log(JSON.stringify({ passed: true, version: 3, sha256: pin.sha256, files: Object.keys(pin.files).length }));
} else if (process.argv[2] === 'worker') {
  try {
    const report = await browserVerify(resolve(root, 'project'), await read(resolve(root, 'project/resolved-plan.json')));
    await save('dedicated-browser-attempt-3-result.json', { passed: report.errors.length === 0 && report.sampleCoveragePassed && report.seekStable, errors: report.errors, samples: report.samples.length, expectedSamples: report.expectedSamples, seekStable: report.seekStable, transitions: report.transitions });
    console.log(JSON.stringify({ errors: report.errors, samples: report.samples.length, seekStable: report.seekStable }));
  } catch (ex) { await save('dedicated-browser-attempt-3-failure.json', { message: ex.message, stack: ex.stack }); process.exitCode = 1; }
} else {
  const first = await read(resolve(root, 'diagnostic-attempt-1.json')), second = await read(resolve(root, 'diagnostic-attempt-2.json'));
  assert(first.elapsedSeconds + second.elapsedSeconds + 90000 / 1000 < 300);
  const pin = await read(resolve(root, 'fingerprint-v3.json'));
  for (const [file, hash] of Object.entries(pin.files)) assert.equal(sha(await readFile(file)), hash, file);
  await save('diagnostic-attempt-3-start.json', { maximumAttempts: 3, timeoutMs: 90000, previousSeconds: first.elapsedSeconds + second.elapsedSeconds });
  const env = { ...process.env }, prior = await read(resolve('examples/phase5-production-recovery/native-check-command.json'));
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
  Object.assign(env, prior.env, { HYPERFRAMES_CACHE_DIR: resolve(root, 'cache') });
  const start = performance.now();
  try { const result = await runProcess(process.execPath, [resolve(root, 'attempt-three.mjs'), 'worker'], { env, timeoutMs: 90000, captureFailureOutput: true }); await save('diagnostic-attempt-3.json', { elapsedSeconds: (performance.now() - start) / 1000, ...result }); console.log(result.stdout); }
  catch (ex) { await save('diagnostic-attempt-3.json', { elapsedSeconds: (performance.now() - start) / 1000, code: ex.code, stdout: ex.stdout, stderr: ex.stderr }); process.exitCode = 1; }
}
