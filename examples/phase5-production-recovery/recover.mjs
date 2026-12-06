// Environment-only recovery. No planning, compilation, job resume or render entry point.
import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, mkdir, copyFile } from 'node:fs/promises';
import { resolve, dirname, delimiter, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { loadConfig } from '../../bridge/config.mjs';
import { runProcess } from '../../bridge/process.mjs';
import { browserVerify } from '../../visual/production-verify.mjs';
const root = resolve('examples/phase5-production-recovery');
const original = resolve('production/jobs/video/1976a2de-c4cd-40f5-9fc9-86147c030749');
const project = resolve(root, 'project');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = async file => JSON.parse(await readFile(file, 'utf8'));
const save = (file, value) => writeFile(resolve(root, file), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
async function files(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    assert(!entry.isSymbolicLink(), 'Unexpected symlink');
    const file = resolve(dir, entry.name);
    if (entry.isDirectory()) out.push(...await files(file)); else out.push(file);
  }
  return out;
}
async function verifyPin() {
  const pin = await json(resolve(root, 'resume-fingerprint.json'));
  for (const [file, digest] of Object.entries(pin.files)) assert.equal(hash(await readFile(resolve(file))), digest, 'Fingerprint mismatch: ' + file);
  assert.equal(hash(Buffer.from(JSON.stringify(pin.files))), pin.sha256);
  return pin;
}
const mode = process.argv[2];
if (mode === 'prepare') {
  // mkdir without recursive is a write-once guard for the recovery copy.
  await mkdir(project);
  const inputs = await files(resolve(original, 'project'));
  const copied = [];
  for (const source of inputs) {
    const name = relative(resolve(original, 'project'), source);
    // Retain old diagnostics in their original tree; do not transplant check caches.
    if (name.startsWith('review\\') || name.startsWith('.hyperframes\\')) continue;
    const target = resolve(project, name);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(source, target);
    assert.equal(hash(await readFile(source)), hash(await readFile(target)));
    copied.push({ name, sha256: hash(await readFile(source)) });
  }
  await mkdir(resolve(project, 'review'));
  const provenance = await json(resolve(original, 'project/provenance.json'));
  for (const [name, expected] of [['index.html', provenance.compositionSha256], ['assets/cinematic.js', provenance.runtimeBundleSha256], ['assets/narration.wav', provenance.audioSha256], ['narration.txt', provenance.scriptSha256]]) assert.equal(hash(await readFile(resolve(project, name))), expected);
  const bound = [...inputs, ...await files(project), ...await files(resolve('examples/phase5-production-proof')), ...await files(resolve('node_modules/hyperframes/dist')),
    ...Object.keys(provenance.implementation.files).map(file => resolve(file)), resolve('bridge/config.mjs'), resolve('bridge/process.mjs'), resolve('node_modules/hyperframes/bin/hyperframes.mjs'), resolve('package.json'), resolve('examples/phase5-production-recovery/recover.mjs')];
  const fingerprints = {};
  for (const file of [...new Set(bound)].sort()) fingerprints[relative(resolve('.'), file).replaceAll('\\', '/')] = hash(await readFile(file));
  await save('resume-fingerprint.json', { sha256: hash(Buffer.from(JSON.stringify(fingerprints))), files: fingerprints, note: 'Includes development adapter, direction, timing, procedural data, full source and copied inputs, implementation and installed CLI. Verify before every cross-revision continuation; do not silently re-pin.' });
  await save('composition-integrity-before.json', { passed: true, provenance, copied });
  console.log('Preserved composition copied and fingerprinted; no rebuild.');
} else if (mode === 'verify') {
  const pin = await verifyPin(); console.log(JSON.stringify({ passed: true, fingerprint: pin.sha256, files: Object.keys(pin.files).length }));
} else if (mode === 'check') {
  await verifyPin();
  // Refuse a second attempt, even if the first attempt failed or was interrupted.
  await save('native-check-start.json', { startedUtc: new Date().toISOString(), maximumAttempts: 1, fullLengthRendering: false });
  const config = loadConfig(), host = await json(resolve(root, 'host-diagnostics.json'));
  assert.equal(JSON.parse(await readFile('node_modules/hyperframes/package.json', 'utf8')).version, '0.10.2');
  const env = { ...config.env };
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
  env.Path = [...new Set([dirname(config.ffmpeg), dirname(config.ffprobe), ...(config.env.PATH || config.env.Path || '').split(delimiter)])].join(delimiter);
  env.HYPERFRAMES_FFMPEG_PATH = config.ffmpeg;
  env.HYPERFRAMES_FFPROBE_PATH = config.ffprobe;
  env.HYPERFRAMES_BROWSER_PATH = host.browser.executablePath;
  env.HYPERFRAMES_CACHE_DIR = resolve(root, 'cache');
  env.HYPERFRAMES_NO_TELEMETRY = '1';
  // Fail closed if the caller supplied a setting that turns off Chrome's sandbox.
  assert.notEqual(env.HYPERFRAMES_CHROME_SANDBOX, '0');
  const args = [config.cli, 'check', project, '--json'];
  await save('native-check-command.json', { command: process.execPath, args, cwd: resolve('.'), timeoutMs: 300000, env: { Path: env.Path, HYPERFRAMES_FFMPEG_PATH: env.HYPERFRAMES_FFMPEG_PATH, HYPERFRAMES_FFPROBE_PATH: env.HYPERFRAMES_FFPROBE_PATH, HYPERFRAMES_BROWSER_PATH: env.HYPERFRAMES_BROWSER_PATH, HYPERFRAMES_CACHE_DIR: env.HYPERFRAMES_CACHE_DIR, HYPERFRAMES_NO_TELEMETRY: env.HYPERFRAMES_NO_TELEMETRY } });
  const start = performance.now();
  let result;
  try {
    result = await runProcess(process.execPath, args, { env, cwd: resolve('.'), timeoutMs: 300000, captureFailureOutput: true });
    await save('native-check-output.json', { succeeded: true, elapsedSeconds: (performance.now() - start) / 1000, ...result });
  } catch (ex) {
    await save('native-check-output.json', { succeeded: false, code: ex.code, elapsedSeconds: (performance.now() - start) / 1000, stdout: ex.stdout, stderr: ex.stderr });
    console.log('Native check failed. Diagnostics retained; stopping without retry.'); process.exitCode = 1;
  }
  if (result) {
    const report = JSON.parse(result.stdout); await save('native-check-report.json', report);
    assert.equal(report.ok, true); assert.equal(report.browserSkipped, false);
    assert.equal(report.runtime.ok, true); assert.equal(report.audio.ok, true);
    assert(report.layout.samples.length > 0, 'Missing browser samples');
    await verifyPin();
    try {
      const browser = await browserVerify(project, await json(resolve(project, 'resolved-plan.json')));
      await save('browser-verification-summary.json', { passed: browser.errors.length === 0 && browser.samples.length > 0, errors: browser.errors, samples: browser.samples.length, seekStable: browser.seekStable });
      assert.equal(browser.errors.length, 0); assert(browser.samples.length > 0);
      console.log('Native check and dedicated browser verification passed. No render started.');
    } catch (ex) { await save('browser-verification-failure.json', { message: ex.message }); process.exitCode = 1; }
  }
  await verifyPin();
} else throw new Error('Use prepare, verify or check. Rendering is intentionally unavailable.');
