import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { sha } from '../../visual/common.mjs';
export const root = resolve('examples/phase5-production-final');
export const read = async file => JSON.parse(await readFile(file, 'utf8'));
export const save = (name, value) => writeFile(resolve(root, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
export async function tree(dir) {
  const files = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink()) throw new Error('Unexpected symlink: ' + e.name);
    const path = resolve(dir, e.name);
    if (e.isDirectory()) files.push(...await tree(path)); else files.push(path);
  }
  return files;
}
export async function fingerprints(files) {
  const out = {};
  for (const file of [...new Set(files)].sort()) out[relative(resolve('.'), file).replaceAll('\\', '/')] = sha(await readFile(file));
  return out;
}
if (process.argv[2] === 'preserve') {
  await mkdir(root, { recursive: true });
  const files = [...await tree(resolve('examples/phase5-production-proof')), ...await tree(resolve('examples/phase5-production-recovery')), ...await tree(resolve('production/jobs/video/1976a2de-c4cd-40f5-9fc9-86147c030749'))];
  await save('preserved-files.json', await fingerprints(files));
  await writeFile(resolve(root, 'production-verify.before.mjs'), await readFile('visual/production-verify.mjs'), { flag: 'wx' });
  console.log('Prior proof, recovery and failed job fingerprinted.');
}
