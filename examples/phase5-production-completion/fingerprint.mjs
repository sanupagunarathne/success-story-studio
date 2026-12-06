import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sha } from '../../visual/common.mjs';
import { root, read, save, tree, hashes } from './evidence.mjs';
if (process.argv[2] === 'create') {
  const old = await read(resolve('examples/phase5-production-final/fingerprint-v3.json'));
  const files = await hashes([...Object.keys(old.files).map(file => resolve(file)), ...await tree(root).then(files => files.filter(file => file.endsWith('.mjs'))), ...await tree(resolve(root, 'project')), resolve('test/production-sampling.test.mjs')]);
  const changes = Object.keys(old.files).filter(file => files[file] !== old.files[file]).map(file => ({ file, before: old.files[file], after: files[file] }));
  assert.deepEqual(changes.map(c => c.file), ['visual/production-verify.mjs']);
  await save('fingerprint-v4.json', { version: 4, parentSha256: old.sha256, reviewedChanges: changes, reason: 'Confirmed circular camera._gsap.target makes Puppeteer return undefined. Return only camera x/y/zoom; validate every sample with a timestamped failure. No creative input changes.', sha256: sha(files), files });
} else {
  const pin = await read(resolve(root, 'fingerprint-v4.json'));
  assert.equal(sha(pin.files), pin.sha256);
  for (const [file, hash] of Object.entries(pin.files)) assert.equal(sha(await readFile(file)), hash, file);
  for (const [file, hash] of Object.entries(await read(resolve(root, 'preserved-files.json')))) assert.equal(sha(await readFile(file)), hash, file);
  console.log(JSON.stringify({ passed: true, version: 4, sha256: pin.sha256, boundFiles: Object.keys(pin.files).length }));
}
