import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { failure } from '../visual/common.mjs';

// OS-visible lease shared by legacy requests and production workers. A live owner
// is never evicted on elapsed time alone: rendering can outlast an HTTP connection.
export async function acquireProduction(config, owner = 'request') {
  await mkdir(config.jobsRoot, { recursive: true });
  const file = resolve(config.jobsRoot, '.production-lock.json'), nonce = randomUUID();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const handle = await open(file, 'wx');
      try { await handle.writeFile(JSON.stringify({ pid: process.pid, owner, nonce, createdAt: new Date().toISOString() })); } finally { await handle.close(); }
      const release = async () => {
        const lock = JSON.parse(await readFile(file, 'utf8'));
        if (lock.nonce !== nonce) throw failure('LOCK_LOST', 'Production lease changed unexpectedly', 500);
        await unlink(file);
      };
      release.trackChild = pid => {
        const lock = JSON.parse(readFileSync(file, 'utf8'));
        if (lock.nonce !== nonce) throw failure('LOCK_LOST', 'Production lease changed', 500);
        lock.children = [...new Set([...(lock.children ?? []), pid])];
        writeFileSync(file, JSON.stringify(lock));
      };
      return release;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let lock;
      try { lock = JSON.parse(await readFile(file, 'utf8')); } catch { throw failure('BUSY', 'Production lease needs inspection', 429); }
      if (!Number.isInteger(lock.pid) || lock.pid <= 0) throw failure('BUSY', 'Invalid production lease requires inspection', 429);
      try { process.kill(lock.pid, 0); throw failure('BUSY', 'A production task is already running', 429); }
      catch (probe) {
        if (probe.code !== 'ESRCH') throw probe.code === 'BUSY' ? probe : failure('BUSY', 'Production owner cannot be safely inspected', 429);
        for (const pid of lock.children ?? []) {
          try { process.kill(pid, 0); throw failure('ORPHAN_PROCESS', 'A prior production child still exists; inspect before resuming', 409); }
          catch (child) { if (child.code !== 'ESRCH') throw child; }
        }
        // Re-read before removing a dead owner's lease.
        if (JSON.stringify(lock) !== await readFile(file, 'utf8')) throw failure('BUSY', 'Production lease changed', 429);
        await unlink(file);
      }
    }
  }
  throw failure('BUSY', 'Production slot unavailable', 429);
}
