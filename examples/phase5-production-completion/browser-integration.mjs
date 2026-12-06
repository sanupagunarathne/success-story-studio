// Explicitly invoked real-browser regression and complete verification, one launch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { browserVerify, validateBrowserSample } from '../../visual/production-verify.mjs';
import { runProcess } from '../../bridge/process.mjs';
import { root, read, save } from './evidence.mjs';
if (process.env.COMPLETION_BROWSER_WORKER === '1') {
  test('real preserved GSAP composition returns serializable finite measurements at every required time', async () => {
    const plan = await read(resolve(root, 'project/resolved-plan.json'));
    try {
      const report = await browserVerify(resolve(root, 'project'), plan);
      for (const row of report.samples) validateBrowserSample(row, row.time, plan);
      await save('browser-verification-result.json', { passed: report.errors.length === 0 && report.sampleCoveragePassed && report.seekStable, samples: report.samples.length, expectedSamples: report.expectedSamples, seekStable: report.seekStable, transitions: report.transitions, errors: report.errors });
      assert(report.sampleCoveragePassed); assert(report.samples.length > 0);
      assert.deepEqual(report.errors, []); assert(report.seekStable);
    } catch (ex) { await save('browser-verification-failure.json', { code: ex.code, message: ex.message, stack: ex.stack }); throw ex; }
  });
} else {
  await save('browser-launch-2-start.json', { purpose: 'Real browser regression plus complete dedicated verifier', maximumBrowserLaunches: 3, timeoutMs: 120000 });
  const prior = await read(resolve('examples/phase5-production-recovery/native-check-command.json'));
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
  Object.assign(env, prior.env, { HYPERFRAMES_CACHE_DIR: resolve(root, 'cache'), COMPLETION_BROWSER_WORKER: '1' });
  const started = performance.now();
  try {
    const result = await runProcess(process.execPath, ['--test', resolve(root, 'browser-integration.mjs')], { env, timeoutMs: 120000, captureFailureOutput: true });
    await save('browser-integration-output.json', { passed: true, elapsedSeconds: (performance.now() - started) / 1000, ...result }); console.log(result.stdout);
  } catch (ex) { await save('browser-integration-output.json', { passed: false, code: ex.code, elapsedSeconds: (performance.now() - started) / 1000, stdout: ex.stdout, stderr: ex.stderr }); process.exitCode = 1; }
}
