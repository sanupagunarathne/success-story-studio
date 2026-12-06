import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, mkdir, copyFile } from 'node:fs/promises';
import { resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha } from '../../visual/common.mjs';
export const root = resolve('examples/phase5-production-completion');
export const read = async file => JSON.parse(await readFile(file, 'utf8'));
export const save = (name, value) => writeFile(resolve(root, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
export async function tree(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    assert(!e.isSymbolicLink()); const file = resolve(dir, e.name);
    if (e.isDirectory()) out.push(...await tree(file)); else out.push(file);
  }
  return out;
}
export async function hashes(files) {
  const result = {};
  for (const file of [...new Set(files)].sort()) result[relative(resolve('.'), file).replaceAll('\\', '/')] = sha(await readFile(file));
  return result;
}
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] === 'prepare') {
  await mkdir(root, { recursive: true });
  const preserved = [...await tree(resolve('examples/phase5-production-proof')), ...await tree(resolve('examples/phase5-production-recovery')), ...await tree(resolve('examples/phase5-production-final')), ...await tree(resolve('production/jobs/video/1976a2de-c4cd-40f5-9fc9-86147c030749'))];
  await save('preserved-files.json', await hashes(preserved));
  await writeFile(resolve(root, 'production-verify.before.mjs'), await readFile('visual/production-verify.mjs'), { flag: 'wx' });
  const source = resolve('examples/phase5-production-final/project'), project = resolve(root, 'project'); await mkdir(project);
  for (const file of await tree(source)) {
    const name = relative(source, file);
    if (name.startsWith('review\\') || name.startsWith('.hyperframes\\')) continue;
    const target = resolve(project, name); await mkdir(dirname(target), { recursive: true }); await copyFile(file, target);
  }
  await mkdir(resolve(project, 'review'));
  await save('inputs-before.json', await hashes(await tree(project)));
}
