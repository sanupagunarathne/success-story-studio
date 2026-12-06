// Offline verification only. Never calls the model or rewrites experiment evidence.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root = 'examples/phase5-architecture-review-v2/';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const read = async name => JSON.parse(await readFile(root + name, 'utf8'));
const originals = await read('existing-file-hashes.json');
const changed = [], missing = [];
for (const [file, digest] of Object.entries(originals)) {
  try { if (hash(await readFile(file)) !== digest) changed.push(file); }
  catch { missing.push(file); }
}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const summary = await read('experiment-summary.json'), protocol = await read('protocol.json');
assert.equal(hash(await readFile(root + 'experiment.mjs')), protocol.harnessSha256);
for (const request of protocol.plannedRequests) assert.equal(hash(await readFile(root + request.file)), request.sha256);
assert.equal(summary.requests, 6); assert.equal(summary.repairs, 0); assert.equal(summary.harnessFailure, null);
assert.ok(summary.inferenceElapsedSeconds < 300);
assert.ok((await read('offline-assertions.json')).passed);
const aggregates = {};
for (const approach of ['current', 'concept']) {
  const rows = summary.results.filter(row => row.approach === approach);
  const totals = {};
  for (const key of ['modelSeconds', 'loadSeconds', 'promptEvalSeconds', 'outputEvalSeconds', 'promptTokens', 'outputTokens']) totals[key] = rows.reduce((sum, row) => sum + row.metrics[key], 0);
  totals.wallSeconds = rows.reduce((sum, row) => sum + row.wallSeconds, 0);
  totals.modelMinusLoadSeconds = totals.modelSeconds - totals.loadSeconds;
  aggregates[approach] = totals;
}
const result = { preExistingFiles: Object.keys(originals).length, changed, missing, branch: git('branch', '--show-current'), head: git('rev-parse', 'HEAD'), stagedFiles: git('diff', '--cached', '--name-only'), originalExperimentFiles: Object.keys(originals).filter(file => file.startsWith('examples/phase5-architecture-review/')).length, requestHashesMatch: true, harnessHashMatches: true, aggregates };
assert.deepEqual(changed, []); assert.deepEqual(missing, []);
assert.equal(result.branch, 'hyperframes-engine'); assert.equal(result.head, '2e57204771ed9a82aff8a22b62884bf5c6df66a1'); assert.equal(result.stagedFiles, '');
console.log(JSON.stringify(result, null, 2));
if (process.argv.includes('--save')) {
  await writeFile(root + 'existing-file-integrity.json', JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
  await writeFile(root + 'git-status-after.txt', git('status', '--short') + '\n', { flag: 'wx' });
}
