import { createHash } from 'node:crypto';
import { readFile, writeFile, rename, realpath } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
export const sha = value => createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');
export const json = async path => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
export async function atomicJson(path, value) {
  await writeFile(path + '.tmp', JSON.stringify(value, null, 2) + '\n');
  await rename(path + '.tmp', path);
}
export function failure(code, message, status = 400) { return Object.assign(new Error(message), { code, status }); }
export async function jobDirectory(root, id) {
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw failure('INVALID_JOB', 'audio.jobId must be a UUID');
  const base = await realpath(root);
  const directory = await realpath(resolve(root, id)).catch(() => { throw failure('JOB_NOT_FOUND', 'Audio job not found', 404); });
  const rel = relative(base, directory);
  if (rel.startsWith('..') || isAbsolute(rel)) throw failure('INVALID_JOB', 'Job path escapes job storage');
  return directory;
}
export async function safeFile(directory, name) {
  const base = await realpath(directory);
  const file = await realpath(resolve(directory, name));
  const rel = relative(base, file);
  if (rel.startsWith('..') || isAbsolute(rel)) throw failure('INVALID_JOB', 'Job file escapes storage');
  return file;
}
