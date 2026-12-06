import assert from 'node:assert/strict';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sha } from '../../visual/common.mjs';
const root = resolve('examples/phase5-production-proof'), files = [];
async function walk(directory, prefix = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink() || entry.name.startsWith('.') || entry.name === 'evidence-manifest.json') continue;
    const path = resolve(directory, entry.name), name = prefix + entry.name;
    if (entry.isDirectory()) await walk(path, name + '/');
    else { const bytes = await readFile(path); files.push({ name, bytes: bytes.length, sha256: sha(bytes) }); }
  }
}
const stage = JSON.parse(await readFile(resolve(root, 'acceptance-stage-status.json'), 'utf8'));
assert.equal(stage.status, 'failed'); assert.equal(stage.render.fullLengthRenderAttempts, 0);
await walk(root);
const report = await readFile('docs/phase-5-production-proof-report.md');
await writeFile(resolve(root, 'evidence-manifest.json'), JSON.stringify({ singleUseEvidence: true, accepted: false, finalVideoProduced: false, files, report: { name: 'docs/phase-5-production-proof-report.md', bytes: report.length, sha256: sha(report) } }, null, 2) + '\n', { flag: 'wx' });
console.log('Sealed ' + files.length + ' proof files plus the report; no existing evidence overwritten.');
