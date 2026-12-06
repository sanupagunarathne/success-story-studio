import { createServer } from 'node:http';
import { timingSafeEqual, createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { loadConfig } from './config.mjs';
import { checkDependencies, ttsReady } from './dependencies.mjs';
import { createTtsJob } from './jobs.mjs';
import { createVisualPlan } from '../visual/planner.mjs';
import { createCinematicPlan, createFullLengthCinematicPlan } from '../visual/cinematic-planner.mjs';
import { createProductionJobs } from './production-jobs.mjs';
import { acquireProduction } from './production-lock.mjs';
import { createReadStream } from 'node:fs';

function fail(status, code, message) { return Object.assign(new Error(message), { status, code }); }

export function validateInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).some(key => !['topic', 'narration', 'voice', 'speed'].includes(key))) {
    throw fail(400, 'INVALID_REQUEST', 'Expected an object with topic, narration, voice and speed only');
  }
  for (const [key, max] of [['topic', 200], ['narration', 12000]]) {
    if (typeof body[key] !== 'string' || !body[key].trim() || body[key].length > max
        || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body[key])) {
      throw fail(400, 'INVALID_REQUEST', `${key} must be nonempty text up to ${max} characters without control characters`);
    }
  }
  if (!['am_adam', 'af_nova'].includes(body.voice)) throw fail(400, 'INVALID_VOICE', 'voice must be am_adam or af_nova');
  if (!Number.isFinite(body.speed) || body.speed < 0.85 || body.speed > 1.15) {
    throw fail(400, 'INVALID_SPEED', 'speed must be a number between 0.85 and 1.15');
  }
  return { topic: body.topic.trim(), narration: body.narration.trim(), voice: body.voice, speed: body.speed };
}

async function readJson(request, limit) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) {
    throw fail(415, 'CONTENT_TYPE', 'Expected application/json');
  }
  const chunks = [];
  let bytes = 0;
  // Event listeners allow returning a 413 without destroying the response socket.
  return new Promise((resolve, reject) => {
    request.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > limit) { reject(fail(413, 'BODY_TOO_LARGE', 'Request body exceeds limit')); return; }
      chunks.push(chunk);
    });
    request.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(fail(400, 'INVALID_JSON', 'Malformed JSON')); }
    });
    request.on('error', () => reject(fail(400, 'INVALID_REQUEST', 'Request body could not be read')));
    request.on('aborted', () => reject(fail(400, 'INVALID_REQUEST', 'Request was aborted')));
  });
}

export function createBridge(config, { dependencies = checkDependencies, generate = createTtsJob, plan = createVisualPlan, cinematicPlan = createCinematicPlan, fullLengthPlan = createFullLengthCinematicPlan, productionJobs, lease = acquireProduction } = {}) {
  let busy = false;
  let production = productionJobs;
  const hash = value => createHash('sha256').update(value).digest();
  const expectedAuth = hash(`Bearer ${config.token}`);
  const server = createServer(async (request, response) => {
    function send(status, body) {
      response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', Connection: 'close' });
      response.end(JSON.stringify(body));
    }
    try {
      if (request.method === 'GET' && request.url === '/health') {
        const status = await dependencies(config);
        return send(200, { service: 'success-story-studio-bridge', status: 'available', ready: ttsReady(status), busy: busy || Boolean(production?.busy()), dependencies: status });
      }
      const productionRoute = request.url.match(/^\/production-jobs(?:\/([0-9a-f-]+)(?:\/(resume|artifacts\/([a-f0-9]{24})))?)?$/i);
      if (!productionRoute && (request.method !== 'POST' || !['/tts', '/visual-plan', '/cinematic-plan', '/cinematic-plan/full-length'].includes(request.url))) return send(404, { error: { code: 'NOT_FOUND', message: 'Endpoint not found' } });
      if (!timingSafeEqual(hash(request.headers.authorization || ''), expectedAuth)) {
        throw fail(401, 'UNAUTHORIZED', 'Valid bearer authentication required');
      }
      if (productionRoute) {
        production ||= createProductionJobs(config);
        const [, id, action, artifactId] = productionRoute;
        if (request.method === 'GET' && id && !action) return send(200, await production.status(id));
        if (request.method === 'GET' && artifactId) {
          const result = await production.artifact(id, artifactId);
          const mime = result.entry.name.endsWith('.mp4') ? 'video/mp4' : result.entry.name.endsWith('.wav') ? 'audio/wav' : 'application/octet-stream';
          response.writeHead(200, { 'Content-Type': mime, 'Content-Length': result.entry.bytes, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': `attachment; filename="${result.entry.name.split('/').at(-1)}"` });
          createReadStream(result.path).on('error', () => response.destroy()).pipe(response); return;
        }
        if (request.method === 'POST' && (!id || action === 'resume')) {
          if (busy) throw fail(429, 'BUSY', 'A production request is already running');
          const body = await readJson(request, config.bodyLimit);
          return send(202, id ? await production.resume(id, body) : await production.submit(body));
        }
        return send(404, { error: { code: 'NOT_FOUND', message: 'Endpoint not found' } });
      }
      if (busy) { response.setHeader('Retry-After', '5'); throw fail(429, 'BUSY', 'A production request is already running; retry later'); }
      // Reserve before any await, including body reading and dependency checks.
      busy = true;
      let release;
      try {
        release = await lease(config, request.url);
        const body = await readJson(request, config.bodyLimit);
        if (request.url === '/visual-plan') return send(200, await plan(body, config));
        if (request.url === '/cinematic-plan') return send(200, await cinematicPlan(body, config));
        if (request.url === '/cinematic-plan/full-length') return send(200, await fullLengthPlan(body, config));
        const input = validateInput(body);
        if (!ttsReady(await dependencies(config))) throw fail(503, 'DEPENDENCY_UNAVAILABLE', 'Check /health and the local installation');
        return send(200, await generate(input, config));
      } finally { try { if (release) await release(); } finally { busy = false; } }
    } catch (error) {
      const status = error.status || (error.code === 'TTS_TIMEOUT' ? 504 : 500);
      send(status, { status: 'failed', ...(error.jobId ? { jobId: error.jobId } : {}),
        error: { code: error.status || error.jobId ? error.code : 'INTERNAL_ERROR',
          message: error.status || error.jobId ? error.message : 'Bridge request failed' } });
    }
  });
  server.requestTimeout = 30000;
  server.headersTimeout = 10000;
  server.timeout = 0; // TTS subprocesses have their own bounded execution time.
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const config = loadConfig();
    const server = createBridge(config);
    server.on('error', error => { console.error(`Bridge listener failed (${error.code || 'UNKNOWN'})`); process.exitCode = 1; });
    server.listen(config.port, config.host, () => console.log(`Bridge listening on ${config.host}:${config.port}`));
    // Stop accepting requests; let an active bounded job finish and save metadata.
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close());
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
