import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root = 'examples/phase5-production-proof/';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const hash = value => createHash('sha256').update(value).digest('hex');
await mkdir(root, { recursive: true });
if (process.argv[2] === 'before') {
  const files = [...new Set([...git('ls-files', '-z').split('\0'), ...git('ls-files', '--others', '--exclude-standard', '-z').split('\0')])].filter(file => file && !file.startsWith(root));
  const hashes = {};
  for (const file of files) hashes[file] = hash(await readFile(file));
  await writeFile(root + 'existing-file-hashes.json', JSON.stringify(hashes, null, 2) + '\n', { flag: 'wx' });
  await writeFile(root + 'git-status-before.txt', git('status', '--short') + '\n', { flag: 'wx' });
  await writeFile(root + 'checkpoint-before.json', JSON.stringify({ branch: git('branch', '--show-current'), head: git('rev-parse', 'HEAD'), staged: git('diff', '--cached', '--name-only'), files: files.length }, null, 2) + '\n', { flag: 'wx' });
  console.log('Preserved hashes of ' + files.length + ' pre-existing files');
} else {
  const hashes = JSON.parse(await readFile(root + 'existing-file-hashes.json', 'utf8')), changed = [], missing = [];
  for (const [file, digest] of Object.entries(hashes)) {
    try { if (hash(await readFile(file)) !== digest) changed.push(file); } catch { missing.push(file); }
  }
  console.log(JSON.stringify({ files: Object.keys(hashes).length, changed, missing, branch: git('branch', '--show-current'), head: git('rev-parse', 'HEAD'), staged: git('diff', '--cached', '--name-only') }, null, 2));
}
