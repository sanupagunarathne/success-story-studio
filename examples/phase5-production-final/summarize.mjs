import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sha } from '../../visual/common.mjs';
import { root, read, save, tree, fingerprints } from './evidence.mjs';
const preserved = await read(resolve(root, 'preserved-files.json'));
for (const [file, hash] of Object.entries(preserved)) assert.equal(sha(await readFile(file)), hash, file);
const copy = resolve(root, 'project'), original = resolve('examples/phase5-production-recovery/project');
const inputs = await tree(copy).then(files => files.filter(file => !file.includes('\\review\\') && !file.includes('\\.hyperframes\\')));
const integrity = [];
for (const file of inputs) {
  const name = file.slice(copy.length + 1), digest = sha(await readFile(file));
  assert.equal(digest, sha(await readFile(resolve(original, name))));
  integrity.push({ name: name.replaceAll('\\', '/'), sha256: digest });
}
const attempts = [];
for (let i = 1; i <= 3; i++) attempts.push({ attempt: i, elapsedSeconds: (await read(resolve(root, `diagnostic-attempt-${i}.json`))).elapsedSeconds });
const elapsedSeconds = attempts.reduce((sum, row) => sum + row.elapsedSeconds, 0);
assert(elapsedSeconds < 300);
await writeFile(resolve(root, 'production-verify.after.mjs'), await readFile('visual/production-verify.mjs'), { flag: 'wx' });
await save('final-status.json', { result: 'blocked-before-render', diagnosticAttempts: attempts, totalDiagnosticSeconds: elapsedSeconds, maximumDiagnosticAttempts: 3, maximumDiagnosticSeconds: 300, narrationAndCompositionInputsUnchanged: true, integrity, preservedFiles: Object.keys(preserved).length, preservedChanged: [], newProductionJobs: 0, fullLengthRenderAttempts: 0, finalMp4: null, browserVerificationPassed: false, remainingBlocker: "Undefined sample returned by the existing browser evaluation path; Cannot read properties of undefined (reading 'captions')", finalFingerprint: (await read(resolve(root, 'fingerprint-v3.json'))).sha256, newAiRequests: 0 });
console.log(JSON.stringify({ preservedFiles: Object.keys(preserved).length, unchangedInputs: integrity.length, totalDiagnosticSeconds: elapsedSeconds, renderAttempts: 0 }));
