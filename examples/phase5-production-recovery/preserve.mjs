import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root = 'examples/phase5-production-recovery/';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function tree(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error('Unexpected symlink in preservation scope');
    const file = directory + '/' + entry.name;
    if (entry.isDirectory()) result.push(...await tree(file)); else result.push(file);
  }
  return result;
}
if (process.argv[2] === 'before') {
  const files = [...new Set([...git('ls-files', '-z').split('\0'), ...git('ls-files', '--others', '--exclude-standard', '-z').split('\0'), ...await tree('examples/phase5-production-proof'), ...await tree('production/jobs/video/1976a2de-c4cd-40f5-9fc9-86147c030749')])].filter(file => file && !file.startsWith(root));
  const hashes = {};
  for (const file of files) hashes[file] = hash(await readFile(file));
  await writeFile(root + 'preserved-files.json', JSON.stringify(hashes, null, 2) + '\n', { flag: 'wx' });
  await writeFile(root + 'git-before.json', JSON.stringify({ branch: git('branch', '--show-current'), head: git('rev-parse', 'HEAD'), staged: git('diff', '--cached', '--name-only'), status: git('status', '--short') }, null, 2) + '\n', { flag: 'wx' });
  console.log('Preserved ' + files.length + ' file hashes, including complete proof and failed job trees.');
} else {
  const hashes = JSON.parse(await readFile(root + 'preserved-files.json', 'utf8')), changed = [], missing = [];
  for (const [file, digest] of Object.entries(hashes)) { try { if (hash(await readFile(file)) !== digest) changed.push(file); } catch { missing.push(file); } }
  assert.deepEqual(changed, []); assert.deepEqual(missing, []);
  console.log(JSON.stringify({ preservedFiles: Object.keys(hashes).length, changed, missing, branch: git('branch', '--show-current'), head: git('rev-parse', 'HEAD'), staged: git('diff', '--cached', '--name-only') }, null, 2));
}
