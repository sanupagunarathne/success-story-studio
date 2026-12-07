import { createHash } from 'node:crypto';
import { readFile, writeFile, rename } from 'node:fs/promises';
export const sha = value => createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');
export const json = async path => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
export async function atomicJson(path, value) {
  await writeFile(path + '.tmp', JSON.stringify(value, null, 2) + '\n');
  await rename(path + '.tmp', path);
}
export function failure(code, message, status = 400) { return Object.assign(new Error(message), { code, status }); }
