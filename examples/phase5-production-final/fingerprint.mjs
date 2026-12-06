import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sha } from '../../visual/common.mjs';
import { root, read, save, tree, fingerprints } from './evidence.mjs';
if (process.argv[2] === 'create') {
  const parent = await read(resolve('examples/phase5-production-recovery/resume-fingerprint.json'));
  const files = await fingerprints([...Object.keys(parent.files).map(file => resolve(file)), ...await tree(resolve(root, 'project')), ...await tree(root).then(files => files.filter(file => file.endsWith('.mjs'))), resolve('test/production-readiness.test.mjs')]);
  await save('fingerprint-v2.json', { version: 2, parentSha256: parent.sha256, reviewedChange: 'reviewed-implementation-change.json', sha256: sha(files), files });
} else {
  const pin = await read(resolve(root, 'fingerprint-v2.json'));
  assert.equal(sha(pin.files), pin.sha256);
  for (const [file, hash] of Object.entries(pin.files)) assert.equal(sha(await readFile(file)), hash, file);
  const preserved = await read(resolve(root, 'preserved-files.json'));
  for (const [file, hash] of Object.entries(preserved)) assert.equal(sha(await readFile(file)), hash, file);
  console.log(JSON.stringify({ passed: true, version: pin.version, fingerprint: pin.sha256, boundFiles: Object.keys(pin.files).length, preservedFiles: Object.keys(preserved).length }));
}
