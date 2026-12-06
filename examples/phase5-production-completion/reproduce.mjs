import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import puppeteer from 'puppeteer-core';
import { compositionReady, localAssetResponse } from '../../visual/production-verify.mjs';
import { safeFile } from '../../visual/common.mjs';
import { root, read, save } from './evidence.mjs';
await save('browser-launch-1-start.json', { purpose: 'Single timestamp reproduction before edits', timestamp: 1, maximumBrowserLaunches: 3 });
const project = resolve(root, 'project'), plan = await read(resolve(project, 'resolved-plan.json'));
const prior = await read(resolve('examples/phase5-production-recovery/native-check-command.json'));
const source = await readFile('visual/production-verify.mjs', 'utf8');
const start = source.indexOf('return page.evaluate(time => {') + 'return page.evaluate('.length;
const end = source.indexOf('}, t);', start) + 1;
const callbackSource = source.slice(start, end);
assert(callbackSource.startsWith('time => {') && callbackSource.endsWith('}'));
await save('original-sample-callback.json', { source: callbackSource });
const callback = (0, eval)('(' + callbackSource + ')');
const events = [], server = createServer(async (req, res) => {
  try {
    const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
    if (!/^(index\.html|assets\/[a-zA-Z0-9._/-]+)$/.test(name) || name.split('/').includes('..')) throw new Error('Invalid resource');
    const path = await safeFile(project, name), result = localAssetResponse(await readFile(path), req.headers.range);
    res.writeHead(result.status, { ...result.headers, 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.wav': 'audio/wav', '.woff2': 'font/woff2' }[extname(path)] }); res.end(result.body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser; const began = performance.now();
const timer = setTimeout(() => { browser?.process()?.kill(); server.closeAllConnections(); }, 55000);
try {
  browser = await puppeteer.launch({ executablePath: prior.env.HYPERFRAMES_BROWSER_PATH, headless: true, args: ['--disable-dev-shm-usage'], timeout: 15000 });
  const page = await browser.newPage(); await page.setViewport({ width: plan.width, height: plan.height });
  page.on('pageerror', ex => events.push({ error: ex.message }));
  await page.setRequestInterception(true);
  page.on('request', request => request.url().startsWith(origin + '/') || request.url().startsWith('data:') ? request.continue() : request.abort());
  await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForFunction(compositionReady, { timeout: 15000 }, { ...plan, entities: plan.entities.length });
  const value = await page.evaluate(callback, 1);
  const diagnostics = await page.evaluate(() => {
    const camera = window.__cinematic.camera;
    let serialization;
    try { serialization = { json: JSON.stringify(camera) }; } catch (ex) { serialization = { error: ex.message }; }
    return { cameraKeys: Object.keys(camera), cameraCachePointsToCamera: camera._gsap.target === camera, cameraNumericFields: Object.fromEntries(Object.entries(camera).filter(([, value]) => typeof value === 'number')), serialization, timelineTime: window.__timelines.main.time(), stateCount: window.__cinematic.state.size };
  });
  await save('sampling-reproduction.json', { timestamp: 1, returnedType: typeof value, actualReturnedValue: value === undefined ? 'undefined' : value, diagnostics, events, browser: await browser.version(), launchArguments: browser.process().spawnargs, elapsedSeconds: (performance.now() - began) / 1000 });
  console.log(JSON.stringify({ returnedType: typeof value, diagnostics }));
} finally { clearTimeout(timer); await browser?.close(); server.closeAllConnections(); await new Promise(r => server.close(r)); }
