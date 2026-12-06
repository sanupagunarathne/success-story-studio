import assert from 'node:assert/strict';
import { readFile, mkdir, copyFile, writeFile } from 'node:fs/promises';
import { resolve, relative, dirname } from 'node:path';
import { browserVerify } from '../../visual/production-verify.mjs';
import { runProcess } from '../../bridge/process.mjs';
import { root, read, save, tree, fingerprints } from './evidence.mjs';
const project = resolve(root, 'project');
if (process.argv[2] === 'prepare') {
  await mkdir(project);
  const source = resolve('examples/phase5-production-recovery/project');
  for (const file of await tree(source)) {
    const name = relative(source, file);
    if (name.startsWith('review\\') || name.startsWith('.hyperframes\\')) continue;
    const target = resolve(project, name); await mkdir(dirname(target), { recursive: true }); await copyFile(file, target);
  }
  await mkdir(resolve(project, 'review'));
  const old = await read(resolve('examples/phase5-production-recovery/resume-fingerprint.json'));
  const changed = [];
  for (const [file, hash] of Object.entries(old.files)) {
    const actual = (await fingerprints([resolve(file)]))[file];
    if (actual !== hash) changed.push({ file, before: hash, after: actual });
  }
  assert.deepEqual(changed.map(r => r.file), ['visual/production-verify.mjs']);
  await save('reviewed-implementation-change.json', { parent: old.sha256, changed, reason: 'Confirmed pending narration request prevents networkidle0; provide length/ranges and require explicit bounded composition/audio/font readiness. Sampling, bounds, seek and transitions remain.' });
  console.log('Final working copy ready; implementation change explicitly recorded.');
} else if (process.argv[2] === 'worker') {
  try {
    const report = await browserVerify(project, await read(resolve(project, 'resolved-plan.json')));
    await save('dedicated-browser-result.json', { passed: report.errors.length === 0 && report.sampleCoveragePassed && report.seekStable, errors: report.errors, samples: report.samples.length, expectedSamples: report.expectedSamples, transitions: report.transitions, seekStable: report.seekStable });
    console.log(JSON.stringify({ errors: report.errors, samples: report.samples.length, seekStable: report.seekStable }));
  } catch (ex) { await save('dedicated-browser-failure.json', { message: ex.message, stack: ex.stack }); process.exitCode = 1; }
} else {
  const first = await read(resolve(root, 'diagnostic-attempt-1.json'));
  assert(first.elapsedSeconds < 210);
  await save('diagnostic-attempt-2-start.json', { maximumAttempts: 3, totalBudgetMs: 300000, priorSeconds: first.elapsedSeconds, timeoutMs: 90000 });
  const env = { ...process.env }, old = await read(resolve('examples/phase5-production-recovery/native-check-command.json'));
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
  Object.assign(env, old.env, { HYPERFRAMES_CACHE_DIR: resolve(root, 'cache') });
  const started = performance.now();
  try {
    const result = await runProcess(process.execPath, [resolve(root, 'verify-browser.mjs'), 'worker'], { env, timeoutMs: 90000, captureFailureOutput: true });
    await save('diagnostic-attempt-2.json', { elapsedSeconds: (performance.now() - started) / 1000, ...result });
    console.log(result.stdout);
  } catch (ex) { await save('diagnostic-attempt-2.json', { elapsedSeconds: (performance.now() - started) / 1000, code: ex.code, stdout: ex.stdout, stderr: ex.stderr }); process.exitCode = 1; }
}
