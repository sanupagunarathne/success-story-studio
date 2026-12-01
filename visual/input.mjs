import { failure } from './common.mjs';
const fields = ['topic', 'narration', 'voice', 'speed', 'narrationMode', 'aiReviewPassed', 'manualFactReviewRequired',
  'claims', 'sources', 'audio', 'status', 'warnings', 'timestamps', 'timingMode', 'aspectRatio'];
export function validateVisualInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => !fields.includes(key))) throw failure('INVALID_REQUEST', 'Unsupported visual-plan request fields');
  for (const [key, max] of [['topic', 200], ['narration', 12000]]) {
    if (typeof body[key] !== 'string' || !body[key].trim() || body[key].length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body[key])) throw failure('INVALID_REQUEST', `Invalid ${key}`);
  }
  if (!['am_adam', 'af_nova'].includes(body.voice) || !Number.isFinite(body.speed) || body.speed < .85 || body.speed > 1.15) throw failure('INVALID_REQUEST', 'Invalid voice or speed');
  if (!body.audio || typeof body.audio !== 'object' || Array.isArray(body.audio) || typeof body.audio.jobId !== 'string'
      || !Number.isFinite(body.audio.durationSeconds) || body.audio.durationSeconds <= 0 || body.audio.durationSeconds > 7200) throw failure('INVALID_REQUEST', 'audio.jobId and audio.durationSeconds are required');
  for (const key of ['aiReviewPassed', 'manualFactReviewRequired']) if (body[key] !== undefined && typeof body[key] !== 'boolean') throw failure('INVALID_REQUEST', `${key} must be boolean`);
  for (const key of ['narrationMode', 'status']) if (body[key] !== undefined && (typeof body[key] !== 'string' || body[key].length > 100)) throw failure('INVALID_REQUEST', `Invalid ${key}`);
  for (const key of ['claims', 'sources']) if (body[key] !== undefined && (!Array.isArray(body[key]) || body[key].length > 200 || body[key].some(value => !value || (typeof value !== 'string' && (typeof value !== 'object' || Array.isArray(value)))))) throw failure('INVALID_REQUEST', `Invalid ${key}`);
  if (body.warnings !== undefined && (!Array.isArray(body.warnings) || body.warnings.length > 100 || body.warnings.some(w => typeof w !== 'string' || w.length > 600))) throw failure('INVALID_REQUEST', 'Invalid warnings');
  if (body.timingMode !== undefined && !['native', 'estimated'].includes(body.timingMode)) throw failure('INVALID_REQUEST', 'timingMode must be native or estimated');
  if (body.aspectRatio !== undefined && !['9:16', '16:9'].includes(body.aspectRatio)) throw failure('INVALID_REQUEST', 'aspectRatio must be 9:16 or 16:9');
  const claims = normalizeRecords(body.claims || [], 'claim'), sources = normalizeRecords(body.sources || [], 'source');
  const sourceIds = new Set(sources.map(source => source.id));
  const sourceUrls = new Set(sources.map(source => typeof source.upstream === 'string' ? source.upstream : source.upstream.url ?? source.upstream.sourceUrl).filter(Boolean));
  for (const claim of claims) {
    const raw = claim.upstream;
    if (typeof raw !== 'object') continue;
    if (raw.sourceIds !== undefined && (!Array.isArray(raw.sourceIds) || raw.sourceIds.some(id => !sourceIds.has(id)))) throw failure('INVALID_EVIDENCE', `Unknown sourceIds in ${claim.id}`);
    if (raw.sourceId !== undefined && !sourceIds.has(raw.sourceId)) throw failure('INVALID_EVIDENCE', `Unknown sourceId in ${claim.id}`);
    if (raw.sourceUrl !== undefined && !sourceUrls.has(raw.sourceUrl)) throw failure('INVALID_EVIDENCE', `Unknown sourceUrl in ${claim.id}`);
  }
  return { ...body, narration: body.narration.trim(), topic: body.topic.trim(), claims, sources,
    narrationMode: body.narrationMode ?? 'unknown', aiReviewPassed: body.aiReviewPassed ?? false,
    manualFactReviewRequired: body.manualFactReviewRequired ?? true, status: body.status ?? 'unknown', warnings: body.warnings ?? [],
    timingMode: body.timingMode ?? 'native', aspectRatio: body.aspectRatio ?? '9:16' };
}
function normalizeRecords(rows, prefix) {
  const ids = new Set();
  return rows.map((row, index) => {
    const id = typeof row === 'object' ? row.id ?? `${prefix}-${index + 1}` : `${prefix}-${index + 1}`;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(id) || ids.has(id)) throw failure('INVALID_REQUEST', `Invalid or duplicate ${prefix} ID`);
    ids.add(id);
    return { id, upstream: row };
  });
}
