import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { runProcess } from '../../bridge/process.mjs';
import { loadConfig } from '../../bridge/config.mjs';
const root = resolve('examples/phase5-production-recovery');
const read = async name => JSON.parse(await readFile(resolve(root, name), 'utf8'));
const save = (name, value) => writeFile(resolve(root, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
const config = loadConfig(), prior = await read('native-check-command.json'), report = await read('native-check-report.json');
assert(report.ok && !report.browserSkipped && report.audio.ok);
await runProcess(process.execPath, [resolve(root, 'recover.mjs'), 'verify'], { timeoutMs: 20000 });
await save('snapshot-start.json', { maximumAttempts: 1, times: [3, 18, 35, 56], note: 'Native snapshots only; dedicated browser verification remains failed.' });
const env = { ...config.env };
for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
Object.assign(env, prior.env);
const args = [config.cli, 'snapshot', resolve(root, 'project'), '--at', '3,18,35,56', '--output', resolve(root, 'snapshots'), '--json'];
await save('snapshot-command.json', { command: process.execPath, args, timeoutMs: 120000 });
try {
  const result = await runProcess(process.execPath, args, { env, timeoutMs: 120000, captureFailureOutput: true });
  await save('snapshot-output.json', { passed: true, ...result });
  console.log('Native snapshots captured; dedicated verifier remains failed.');
} catch (ex) {
  await save('snapshot-output.json', { passed: false, code: ex.code, stdout: ex.stdout, stderr: ex.stderr });
  console.log('Snapshot failure retained; no retry.'); process.exitCode = 1;
}
