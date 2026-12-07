import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sha } from './common.mjs';

// Existing approved tiny.en model. Readiness never installs or downloads.
export async function transcriptionReady(config) {
  try {
    const model = resolve(config.timingCache, 'whisper/models/ggml-tiny.en.bin');
    return (await stat(config.whisper)).isFile()
      && (await stat(model)).size === 77704715
      && sha(await readFile(model)) === '921e4cf8686fdd993dcd081a5da5b6c365bfde1162e72b08d75ac75289920b1f';
  } catch { return false; }
}
