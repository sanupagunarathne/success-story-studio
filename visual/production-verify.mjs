import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { runProcess } from '../bridge/process.mjs';
import { atomicJson, sha, failure, safeFile } from './common.mjs';

export function auditPlan(plan) {
  const errors = [];
  if (!plan.beats.length || plan.beats[0].startFrame !== 0 || plan.beats.at(-1).endFrame !== plan.frameCount) errors.push('Incomplete visual coverage');
  for (const [i, b] of plan.beats.entries()) {
    if (b.endFrame <= b.startFrame || (i && b.startFrame !== plan.beats[i - 1].endFrame)) errors.push('Blank or overlapping beat interval');
    if (b.focus.some(id => !plan.entities.some(e => e.id === id))) errors.push('Missing focus asset');
    for (const id of b.focus) if (!plan.tracks.some(t => t.entityId === id && t.to.opacity === 1 && t.at < b.endFrame / 30)) errors.push(`Unintroduced focus ${id}`);
  }
  if (plan.fps !== 30 || !['1080x1920', '1920x1080'].includes(`${plan.width}x${plan.height}`)) errors.push('Unsupported output format');
  return errors;
}

// Chrome may keep a media request open after the composition is ready. Network
// idleness is not a readiness signal for a page with narration.
export function compositionReady(expected) {
  const root = document.querySelector('[data-composition-id="main"]');
  const runtime = window.__cinematic, timeline = window.__timelines?.main;
  if (window.__hfStartupError || document.readyState !== 'complete' || !root || !runtime || !timeline) return false;
  if (Number(root.dataset.width) !== expected.width || Number(root.dataset.height) !== expected.height || Math.abs(Number(root.dataset.duration) - expected.duration) > 1 / 30) return false;
  if (runtime.plan.frameCount !== expected.frameCount || runtime.state.size !== expected.entities || Math.abs(timeline.duration() - expected.duration) > 1 / 30) return false;
  if (document.fonts.status !== 'loaded' || !document.fonts.check('16px StudioBarlow') || [...document.images].some(image => !image.complete || !image.naturalWidth)) return false;
  const audio = [...document.querySelectorAll('audio')];
  return audio.length > 0 && audio.every(a => !a.error && a.readyState >= 2 && Number.isFinite(a.duration) && Math.abs(a.duration - expected.duration) <= .1);
}

export function localAssetResponse(bytes, range) {
  const headers = { 'Content-Length': bytes.length, 'Accept-Ranges': 'bytes' };
  if (!range) return { status: 200, headers, body: bytes };
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  const start = match ? Number(match[1]) : NaN, end = match?.[2] ? Number(match[2]) : bytes.length - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= bytes.length || end < start) return { status: 416, headers: { 'Content-Range': `bytes */${bytes.length}`, 'Content-Length': 0 }, body: Buffer.alloc(0) };
  const last = Math.min(end, bytes.length - 1), body = bytes.subarray(start, last + 1);
  return { status: 206, headers: { ...headers, 'Content-Length': body.length, 'Content-Range': `bytes ${start}-${last}/${bytes.length}` }, body };
}

export function failedRequiredRequest(request) {
  // Chrome stops a media preload once it has enough data. Only this specific
  // cancellation is deferred to the mandatory finite-duration/audio-ready gate.
  return request.type !== 'media' || request.failure?.errorText !== 'net::ERR_ABORTED';
}

// Runs inside Chrome. Return measurement values, never GSAP's circular caches.
export function measureComposition(time) {
  const { plan, state, camera } = window.__cinematic;
  window.__timelines.main.seek(time, false);
  const beat = plan.beats.find(b => time * 30 >= b.startFrame && time * 30 < b.endFrame);
  if (!beat) throw new Error(`No narration beat at ${time}s`);
  const bounds = node => {
    const box = node.getBBox(), matrix = node.getScreenCTM();
    const p = [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(matrix));
    return { left: Math.min(...p.map(p => p.x)), top: Math.min(...p.map(p => p.y)), right: Math.max(...p.map(p => p.x)), bottom: Math.max(...p.map(p => p.y)) };
  };
  const focal = beat.focus.map(id => ({ id, opacity: state.get(id).opacity, bounds: bounds(document.getElementById(id).querySelector('[data-object-art]')) }));
  const captions = [...document.querySelectorAll('h1')].filter(n => Number(getComputedStyle(n.closest('.caption-clip')).opacity) > .5 && !n.closest('.caption-clip').hidden && time * 30 >= plan.beats[Number(n.id.split('-')[1])].startFrame && time * 30 < plan.beats[Number(n.id.split('-')[1])].endFrame).map(n => { const b = n.getBoundingClientRect(); return { text: n.textContent, left: b.left, top: b.top, right: b.right, bottom: b.bottom, fontSize: parseFloat(getComputedStyle(n).fontSize) }; });
  return { time, sceneId: beat.sceneId, focal, captions, camera: { x: camera.x, y: camera.y, zoom: camera.zoom }, states: [...state].map(([id, s]) => [id, Object.fromEntries(Object.entries(s).filter(([,v]) => typeof v === 'number'))]), rig: [...document.querySelectorAll('[data-bone]')].map(n => ['x1', 'y1', 'x2', 'y2'].map(a => n.getAttribute(a))) };
}

export function validateBrowserSample(row, time, plan) {
  function invalid(reason) {
    const received = row === undefined ? 'undefined' : row === null ? 'null' : typeof row;
    throw failure('INVALID_BROWSER_SAMPLE', `Invalid browser sample at ${time}s: ${reason}; received ${received}`);
  }
  function boxValid(box) {
    return box && ['left', 'top', 'right', 'bottom'].every(key => Number.isFinite(box[key])) && box.right >= box.left && box.bottom >= box.top;
  }
  const beat = plan.beats.find(b => time * 30 >= b.startFrame && time * 30 < b.endFrame);
  if (!row || typeof row !== 'object' || Array.isArray(row)) invalid('expected a measurement object');
  if (!beat || !Number.isFinite(row.time) || row.time !== time || row.sceneId !== beat.sceneId) invalid('timestamp or scene mismatch');
  if (!Array.isArray(row.focal) || row.focal.length !== beat.focus.length) invalid('missing focal measurements');
  for (const [i, f] of row.focal.entries()) if (!f || f.id !== beat.focus[i] || !Number.isFinite(f.opacity) || !boxValid(f.bounds)) invalid(`malformed focal ${i}`);
  if (!Array.isArray(row.captions)) invalid('missing caption measurements');
  for (const c of row.captions) if (!c || typeof c.text !== 'string' || !boxValid(c) || !Number.isFinite(c.fontSize) || c.fontSize <= 0) invalid('malformed caption');
  if (!row.camera || !['x', 'y', 'zoom'].every(key => Number.isFinite(row.camera[key])) || row.camera.zoom <= 0 || Object.keys(row.camera).length !== 3) invalid('malformed camera');
  if (!Array.isArray(row.states) || row.states.length !== plan.entities.length) invalid('missing entity states');
  for (const [i, entry] of row.states.entries()) {
    if (!Array.isArray(entry) || entry.length !== 2 || entry[0] !== plan.entities[i].id || !entry[1] || typeof entry[1] !== 'object') invalid(`malformed entity state ${i}`);
    for (const key of ['x', 'y', 'scale', 'rotation', 'opacity']) if (!Number.isFinite(entry[1][key])) invalid(`invalid ${entry[0]}.${key}`);
    if (!Object.values(entry[1]).every(value => Number.isFinite(value))) invalid(`non-finite entity state ${i}`);
  }
  if (!Array.isArray(row.rig)) invalid('missing rig measurements');
  if (plan.entities.some(entity => entity.kind === 'actor') && row.rig.length === 0) invalid('missing actor bones');
  for (const bone of row.rig) if (!Array.isArray(bone) || bone.length !== 4 || !bone.every(value => typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)))) invalid('malformed bone coordinates');
  return row;
}

export async function browserVerify(project, plan, { snapshots = true } = {}) {
  const errors = [], warnings = [], network = [], samples = [];
  const loading = { events: [], pending: [], ready: false }, pending = new Map(), began = performance.now();
  const event = (type, data) => loading.events.push({ seconds: (performance.now() - began) / 1000, type, ...data });
  const chromeRoot = resolve(process.env.USERPROFILE || process.env.HOME, '.cache/hyperframes/chrome/chrome-headless-shell');
  const version = (await readdir(chromeRoot)).sort().at(-1);
  const executablePath = process.env.HYPERFRAMES_BROWSER_PATH || resolve(chromeRoot, version, process.platform === 'win32' ? 'chrome-headless-shell-win64/chrome-headless-shell.exe' : 'chrome-headless-shell-linux64/chrome-headless-shell');
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const name = pathname === '/' ? 'index.html' : pathname.slice(1);
      if (!/^(index\.html|assets\/[a-zA-Z0-9._/-]+)$/.test(name) || name.split('/').includes('..')) throw new Error('Invalid resource');
      const path = await safeFile(project, name), mime = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.wav': 'audio/wav' };
      const response = localAssetResponse(await readFile(path), req.headers.range);
      event('server-response', { path: name, status: response.status, range: req.headers.range, length: response.body.length });
      res.writeHead(response.status, { 'Content-Type': mime[extname(path)] || 'application/octet-stream', ...response.headers }); res.end(response.body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  loading.server = server.address(); loading.navigationUrl = origin; loading.executablePath = executablePath;
  let browser;
  try {
    browser = await puppeteer.launch({ executablePath, headless: true, args: ['--disable-dev-shm-usage'] });
    loading.browserVersion = await browser.version(); loading.launchArguments = browser.process().spawnargs;
    browser.process().on('error', ex => event('process-error', { message: ex.message }));
    browser.process().on('exit', (code, signal) => event('process-exit', { code, signal }));
    browser.process().stderr?.on('data', chunk => event('process-stderr', { message: String(chunk).slice(0, 3000) }));
    const page = await browser.newPage(); await page.setViewport({ width: plan.width, height: plan.height });
    page.on('pageerror', e => { errors.push(`Runtime: ${e.message}`); event('page-error', { message: e.message }); });
    page.on('console', msg => event('console', { level: msg.type(), message: msg.text() }));
    page.on('domcontentloaded', () => event('domcontentloaded', {}));
    page.on('load', () => event('load', {}));
    await page.setRequestInterception(true);
    page.on('request', request => { pending.set(request, { url: request.url(), type: request.resourceType() }); event('request', pending.get(request)); if (request.url().startsWith(origin + '/') || request.url().startsWith('data:')) request.continue(); else { network.push(request.url()); request.abort(); } });
    page.on('response', response => { event('response', { url: response.url(), status: response.status() }); if (response.status() >= 400) errors.push(`Missing resource: ${new URL(response.url()).pathname}`); });
    page.on('requestfinished', request => { pending.delete(request); event('request-finished', { url: request.url() }); });
    page.on('requestfailed', request => { pending.delete(request); const failed = { url: request.url(), type: request.resourceType(), failure: request.failure() }; if (failedRequiredRequest(failed)) errors.push(`Failed resource: ${new URL(request.url()).pathname}`); event('request-failed', failed); });
    const deadline = performance.now() + 30000;
    await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(compositionReady, { timeout: Math.max(1, deadline - performance.now()) }, { width: plan.width, height: plan.height, duration: plan.duration, frameCount: plan.frameCount, entities: plan.entities.length });
    loading.ready = true;
    loading.state = await page.evaluate(() => ({ dom: document.readyState, fonts: document.fonts.status, runtime: Boolean(window.__cinematic), timeline: Boolean(window.__timelines.main), audio: [...document.querySelectorAll('audio')].map(a => ({ source: a.getAttribute('src'), duration: a.duration, readyState: a.readyState, networkState: a.networkState })) }));
    if (errors.length || network.length) throw failure('BROWSER_READINESS', 'Runtime or asset errors during loading');
    async function sample(t) {
      try { return validateBrowserSample(await page.evaluate(measureComposition, t), t, plan); }
      catch (ex) {
        if (ex.code === 'INVALID_BROWSER_SAMPLE') throw ex;
        throw failure('INVALID_BROWSER_SAMPLE', `Browser measurement failed at ${t}s: ${ex.message}`);
      }
    }
    const times = new Set();
    for (const b of plan.beats) {
      const start = b.startFrame / 30, end = b.endFrame / 30;
      times.add(Number(Math.min(end - .05, start + 1.9).toFixed(3))); times.add(Number(((start + end) / 2).toFixed(3)));
    }
    for (let t = 1; t < plan.duration - .5; t++) times.add(t);
    for (const m of plan.locomotion || []) for (let t = m.at; t < m.at + m.duration; t += .25) times.add(Number(t.toFixed(3)));
    for (const t of [...times].sort((a,b) => a-b)) {
      const row = await sample(t); samples.push(row);
      const beat = plan.beats.find(b => t * 30 >= b.startFrame && t * 30 < b.endFrame);
      const settled = t > beat.startFrame / 30 + 1.8;
      if (settled && row.focal.every(f => f.opacity < .05)) errors.push(`Blank focal interval at ${t}`);
      if (settled) for (const f of row.focal.filter(f => f.opacity > .9)) {
        const b = f.bounds;
        if (b.left < 24 || b.right > plan.width - 24 || b.top < plan.height * .38 || b.bottom > plan.height * .90) errors.push(`Focal outside safe area: ${f.id} at ${t}`);
      }
      for (const c of row.captions) if (c.left < plan.width * .08 || c.right > plan.width * .92 || c.top < plan.height * .1 || c.bottom > plan.height * .43 || c.fontSize < 48) errors.push(`Typography outside safe area at ${t}`);
    }
    const target = Number((plan.duration * .6).toFixed(3)), forward = await sample(target);
    await sample(plan.duration - .1); await sample(.1); const backward = await sample(target);
    if (JSON.stringify(forward) !== JSON.stringify(backward)) errors.push('Backward seek state differs');
    const transitions = [];
    for (const e of (plan.environments || []).slice(1)) {
      const before = await sample(Math.max(0, e.at - .01)), after = await sample(e.at + .01);
      const a = before.focal.find(f => f.id === e.anchor), b = after.focal.find(f => f.id === e.anchor);
      const continuity = a && b && Math.max(...Object.keys(a.bounds).map(k => Math.abs(a.bounds[k] - b.bounds[k]))) < 4;
      transitions.push({ at: e.at, anchor: e.anchor, continuity: Boolean(continuity) });
      if (e.anchor && !continuity) errors.push(`Transition anchor discontinuity at ${e.at}`);
    }
    if (snapshots) {
      await mkdir(resolve(project, 'review/frames'), { recursive: true });
      for (const [i,b] of plan.beats.entries()) {
        await sample((b.startFrame + b.endFrame) / 60);
        await page.screenshot({ path: resolve(project, `review/frames/beat-${String(i+1).padStart(2,'0')}.png`) });
      }
    }
    if (network.length) errors.push('Unexpected external resource requests');
    const report = { errors: [...new Set(errors)], warnings, blockedNetworkRequests: network, readiness: loading.state, expectedSamples: times.size, sampleCoveragePassed: samples.length === times.size && samples.length > 0, seekStable: JSON.stringify(forward) === JSON.stringify(backward), transitions, samples, note: 'Measured bounds and state probes do not assess recognisability, pacing, metaphor quality or factual truth.' };
    await atomicJson(resolve(project, 'review/browser.json'), report);
    return report;
  } catch (ex) { loading.failure = { message: ex.message, code: ex.code }; throw ex;
  } finally { loading.pending = [...pending.values()]; await browser?.close(); server.closeAllConnections(); await new Promise(r => server.close(r)); loading.elapsedSeconds = (performance.now() - began) / 1000; await mkdir(resolve(project, 'review'), { recursive: true }); await atomicJson(resolve(project, 'review/browser-loading.json'), loading); }
}

export async function verifyVideo(video, audio, plan, config, expectedAudioHash) {
  if (sha(await readFile(audio)) !== expectedAudioHash) throw failure('STALE_AUDIO', 'Source narration changed');
  const run = (args, timeoutMs = 300000) => runProcess(config.ffmpeg, args, { timeoutMs, env: config.env, captureFailureOutput: true });
  const probe = JSON.parse((await runProcess(config.ffprobe, ['-v','error','-show_entries','stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels:format=duration,size','-of','json',video], { timeoutMs: 20000, env: config.env })).stdout);
  const v = probe.streams.find(s => s.codec_type === 'video'), a = probe.streams.find(s => s.codec_type === 'audio');
  if (!v || !a || v.width !== plan.width || v.height !== plan.height || v.r_frame_rate !== '30/1' || Number(v.nb_frames) !== plan.frameCount || Math.abs(Number(probe.format.duration) - plan.duration) > 1/30) throw failure('OUTPUT_FORMAT', 'Rendered format or duration mismatch');
  await run(['-v','error','-xerror','-i',video,'-f','null','-']);
  const pcm = file => new Promise((resolve, reject) => execFile(config.ffmpeg, ['-v','error','-i',file,'-vn','-ar','24000','-ac','1','-f','s16le','-'], { encoding: 'buffer', windowsHide: true, timeout: 60000, maxBuffer: 6 * 1024 * 1024, env: config.env }, (error, out) => error ? reject(error) : resolve(out)));
  const source = await pcm(audio), decoded = await pcm(video), windows = [];
  for (let begin = 0; begin < source.length / 2; begin += 24000 * 10) {
    let best = { correlation: -1, lagMilliseconds: 0 };
    for (let lag = -2400; lag <= 2400; lag += 24) {
      let xy = 0, xx = 0, yy = 0;
      for (let i = Math.max(begin, -lag); i < Math.min(begin + 240000, source.length / 2, decoded.length / 2 - lag); i += 8) {
        const x = source.readInt16LE(i*2), y = decoded.readInt16LE((i+lag)*2); xy += x*y; xx += x*x; yy += y*y;
      }
      const correlation = xy / Math.sqrt(xx*yy);
      if (correlation > best.correlation) best = { correlation, lagMilliseconds: lag / 24 };
    }
    windows.push({ startSeconds: begin/24000, ...best });
  }
  if (windows.some(w => w.correlation < .95 || Math.abs(w.lagMilliseconds) > 34)) throw failure('AUDIO_PLACEMENT', 'Narration differs or is displaced in decoded video');
  const black = await run(['-hide_banner','-i',video,'-vf','blackdetect=d=0.6:pix_th=0.03:pic_th=0.995','-an','-f','null','-']);
  const blankIntervals = [...black.stderr.matchAll(/black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)/g)].map(m => ({ start: Number(m[1]), end: Number(m[2]), duration: Number(m[3]) }));
  const unintended = blankIntervals.filter(b => b.start > .4 && b.end < plan.duration - .5);
  if (unintended.length) throw failure('BLANK_INTERVAL', 'Decoded video contains an unexpected near-black interval');
  return { probe, fullDecodePassed: true, sourceAudioSha256: expectedAudioHash, outputSha256: sha(await readFile(video)), narrationWindows: windows, audioPlacementPassed: true, blankIntervals,
    technicalPassed: true, publicationReady: false, factualReviewRequired: true, editorialReviewRequired: true, note: 'Audio correlation measures media placement, not phonetic timestamp accuracy. Black detection is a technical heuristic supplemented by native focal-coverage checks.' };
}
