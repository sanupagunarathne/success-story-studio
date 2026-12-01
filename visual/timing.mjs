import { readFile, stat, mkdir } from 'node:fs/promises';
import { resolve, dirname, delimiter } from 'node:path';
import { runProcess } from '../bridge/process.mjs';
import { sha, json, atomicJson, failure } from './common.mjs';

export const tinyPin = { bytes: 77704715, sha256: '921e4cf8686fdd993dcd081a5da5b6c365bfde1162e72b08d75ac75289920b1f' };
export function wavInfo(buffer) {
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') throw failure('INVALID_AUDIO', 'Expected a PCM WAV');
  let format, dataBytes;
  for (let offset = 12; offset + 8 <= buffer.length;) {
    const name = buffer.toString('ascii', offset, offset + 4), size = buffer.readUInt32LE(offset + 4);
    if (offset + 8 + size > buffer.length) throw failure('INVALID_AUDIO', 'Truncated WAV');
    if (name === 'fmt ' && size >= 16) format = { codec: buffer.readUInt16LE(offset + 8), channels: buffer.readUInt16LE(offset + 10),
      sampleRate: buffer.readUInt32LE(offset + 12), byteRate: buffer.readUInt32LE(offset + 16), bits: buffer.readUInt16LE(offset + 22) };
    if (name === 'data') dataBytes = size;
    offset += 8 + size + size % 2;
  }
  if (format?.codec !== 1 || !format.byteRate || !dataBytes) throw failure('INVALID_AUDIO', 'Expected nonempty PCM audio');
  return { ...format, durationSeconds: dataBytes / format.byteRate };
}
export function validateEntries(entries, duration) {
  if (!Array.isArray(entries) || !entries.length || entries.length > 10000) throw failure('INVALID_TIMING', 'Expected 1–10000 timestamp entries');
  let previous = 0;
  return entries.map((entry, i) => {
    if (!entry || typeof entry.text !== 'string' || !entry.text.trim() || entry.text.length > 2000
        || !Number.isFinite(entry.start) || !Number.isFinite(entry.end) || entry.start < previous - .001
        || entry.start < 0 || entry.end <= entry.start || entry.end > duration + .001) {
      throw failure('INVALID_TIMING', `Invalid or overlapping timestamp entry ${i}`);
    }
    previous = entry.end;
    return { text: entry.text.trim(), start: entry.start, end: Math.min(entry.end, duration) };
  });
}
export function tokens(text) {
  return [...text.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu)].map(m => ({ text: m[0].toLowerCase().replaceAll('’', "'"), start: m.index, end: m.index + m[0].length }));
}

// Levenshtein alignment measures lexical error and anchors only exact token matches.
export function align(script, entries) {
  const expected = tokens(script), heard = [];
  for (const entry of entries) {
    const pieces = tokens(entry.text);
    pieces.forEach((piece, i) => heard.push({ text: piece.text, start: entry.start + (entry.end - entry.start) * i / pieces.length,
      end: entry.start + (entry.end - entry.start) * (i + 1) / pieces.length }));
  }
  if (!expected.length || !heard.length || expected.length * heard.length > 6000000) throw failure('INVALID_TIMING', 'Transcript alignment exceeds supported text budget');
  const rows = Array.from({ length: expected.length + 1 }, () => new Uint16Array(heard.length + 1));
  for (let i = 0; i <= expected.length; i++) rows[i][0] = i;
  for (let j = 0; j <= heard.length; j++) rows[0][j] = j;
  for (let i = 1; i <= expected.length; i++) for (let j = 1; j <= heard.length; j++) {
    rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + (expected[i - 1].text === heard[j - 1].text ? 0 : 1));
  }
  const mapping = new Map();
  let i = expected.length, j = heard.length;
  while (i || j) {
    const equal = i && j && expected[i - 1].text === heard[j - 1].text;
    if (i && j && rows[i][j] === rows[i - 1][j - 1] + (equal ? 0 : 1)) {
      if (equal) mapping.set(i - 1, heard[j - 1]);
      i--; j--;
    } else if (i && rows[i][j] === rows[i - 1][j] + 1) i--;
    else j--;
  }
  return { expected, mapping, wordErrorRate: rows[expected.length][heard.length] / expected.length,
    exactMatchRatio: mapping.size / expected.length, expectedWords: expected.length, heardWords: heard.length };
}

export function makeBeats(script, entries, duration, estimated = false) {
  const alignment = align(script, entries), totalFrames = Math.ceil(duration * 30);
  const segments = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(script)];
  const beats = segments.filter(s => s.segment.trim()).map((segment, index) => {
    const charStart = segment.index, charEnd = segment.index + segment.segment.length;
    const tokenIndex = alignment.expected.findIndex(token => token.start >= charStart);
    const matched = alignment.mapping.get(tokenIndex);
    let seconds = matched?.start;
    if (seconds === undefined) {
      let before = tokenIndex - 1, after = tokenIndex + 1;
      while (before >= 0 && !alignment.mapping.has(before)) before--;
      while (after < alignment.expected.length && !alignment.mapping.has(after)) after++;
      const from = alignment.mapping.get(before)?.end ?? 0;
      const to = alignment.mapping.get(after)?.start ?? duration;
      seconds = from + (to - from) * (tokenIndex - before) / (after - before);
    }
    return { id: `beat-${index + 1}`, text: segment.segment, charStart, charEnd,
      startFrame: index === 0 ? 0 : Math.max(1, Math.round(seconds * 30)), endFrame: totalFrames,
      timingQuality: estimated ? 'estimated' : matched ? 'matched' : 'interpolated' };
  });
  for (let i = 0; i < beats.length; i++) {
    if (i) beats[i].startFrame = Math.max(beats[i - 1].startFrame + 1, beats[i].startFrame);
  }
  for (let i = 0; i < beats.length; i++) beats[i].endFrame = beats[i + 1]?.startFrame ?? totalFrames;
  return { beats, alignment };
}

export async function transcriptionReady(config) {
  try {
    const model = resolve(config.timingCache, 'whisper/models/ggml-tiny.en.bin');
    return (await stat(config.whisper)).isFile() && (await stat(model)).size === tinyPin.bytes && sha(await readFile(model)) === tinyPin.sha256;
  } catch { return false; }
}
export async function obtainTiming({ input, script, audioPath, audioSha256, directory, duration, config, run = runProcess }) {
  const scriptSha256 = sha(script), start = performance.now();
  let method, granularity, entries, warnings = [];
  const cachePath = resolve(directory, 'timing.json');
  if (input.timestamps) {
    if (input.timestamps.scriptSha256 !== scriptSha256 || input.timestamps.audioSha256 !== audioSha256) throw failure('STALE_TIMING', 'Imported timings must match script and audio SHA-256');
    entries = validateEntries(input.timestamps.entries, duration);
    granularity = input.timestamps.granularity;
    if (!['word', 'phrase'].includes(granularity)) throw failure('INVALID_TIMING', 'granularity must be word or phrase');
    method = 'imported';
  } else if (input.timingMode === 'estimated') {
    const pieces = tokens(script);
    entries = pieces.map((piece, index) => ({ text: script.slice(piece.start, piece.end), start: duration * index / pieces.length, end: duration * (index + 1) / pieces.length }));
    if (!entries.length) throw failure('INVALID_TIMING', 'Narration has no words to estimate');
    method = 'estimated'; granularity = 'estimated';
    warnings.push('Estimated timestamps distribute text over duration; not measured speech alignment.');
  } else {
    const cached = await json(cachePath).catch(() => null);
    if (cached?.scriptSha256 === scriptSha256 && cached?.audioSha256 === audioSha256 && cached?.method === 'native-whisper-tiny.en') return cached;
    if (!(await transcriptionReady(config))) throw failure('TRANSCRIPTION_UNAVAILABLE', 'Install the approved tiny.en runtime, supply timestamps, or explicitly select timingMode=estimated', 503);
    const native = resolve(directory, 'native');
    const normalized = resolve(directory, 'normalized');
    await mkdir(native, { recursive: true }); await mkdir(normalized, { recursive: true });
    const env = { ...config.env, HYPERFRAMES_CACHE_DIR: config.timingCache, HYPERFRAMES_WHISPER_PATH: config.whisper,
      HYPERFRAMES_NO_TELEMETRY: '1', PATH: `${dirname(config.ffmpeg)}${delimiter}${config.env.PATH || ''}` };
    await run(process.execPath, [config.cli, 'transcribe', audioPath, '--engine', 'whisper', '--model', 'tiny.en',
      '--language', 'en', '--no-runtime-install', '--dir', native, '--timeout', String(config.transcribeTimeoutMs), '--json'], { timeoutMs: config.transcribeTimeoutMs + 30000, env });
    // Let HyperFrames normalize its own token format. Do not depend on private JS exports.
    await run(process.execPath, [config.cli, 'transcribe', resolve(native, 'transcript.json'), '--dir', normalized, '--json'], { timeoutMs: 30000, env });
    entries = validateEntries(await json(resolve(normalized, 'transcript.json')), duration);
    method = 'native-whisper-tiny.en'; granularity = 'word';
    warnings.push('ASR word timing is approximate; token-fragment/zero-duration normalization may interpolate boundaries. Not forced alignment.');
  }
  const alignment = align(script, entries);
  if (alignment.wordErrorRate > .15) warnings.push('Transcript lexical error exceeds 15%; manual timing review required.');
  if (granularity === 'phrase') warnings.push('Phrase timings cannot support measured per-word synchronization.');
  if (entries.some(e => e.end - e.start < .05)) warnings.push('Some word spans are shorter than 50 ms; inspect before kinetic word synchronization.');
  const result = { method, granularity, entries, transcriptSha256: sha(entries), scriptSha256, audioSha256,
    wordErrorRate: alignment.wordErrorRate, exactMatchRatio: alignment.exactMatchRatio, qualityWarnings: warnings,
    elapsedSeconds: (performance.now() - start) / 1000 };
  await atomicJson(cachePath, result);
  return result;
}
