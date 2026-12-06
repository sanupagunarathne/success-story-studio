// One bounded reproduction of the existing verifier loading path, with diagnostics.
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import puppeteer from 'puppeteer-core';
import { safeFile } from '../../visual/common.mjs';
import { root, read, save } from './evidence.mjs';
const prior = await read(resolve('examples/phase5-production-recovery/native-check-command.json'));
const project = resolve('examples/phase5-production-recovery/project');
const started = performance.now(), events = [], pending = new Map();
const mark = (type, value) => events.push({ seconds: (performance.now() - started) / 1000, type, ...value });
await save('diagnostic-attempt-1-start.json', { maximumDiagnosticAttempts: 3, totalBudgetMs: 300000, timeoutMs: 60000 });
const server = createServer(async (req, res) => {
  mark('server-request', { path: req.url, range: req.headers.range });
  res.on('finish', () => mark('server-finish', { path: req.url, status: res.statusCode }));
  req.on('error', ex => mark('server-request-error', { message: ex.message }));
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const name = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!/^(index\.html|assets\/[a-zA-Z0-9._/-]+)$/.test(name) || name.split('/').includes('..')) throw new Error('Invalid resource');
    const path = await safeFile(project, name), mime = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.wav': 'audio/wav' };
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'application/octet-stream' }); res.end(await readFile(path));
  } catch (ex) { mark('server-error', { message: ex.message }); res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
mark('listening', { address: server.address(), navigationUrl: origin });
let browser, observation, navigation;
const watchdog = setTimeout(() => { browser?.process()?.kill(); server.closeAllConnections(); }, 55000);
try {
  browser = await puppeteer.launch({ executablePath: prior.env.HYPERFRAMES_BROWSER_PATH, headless: true, args: ['--disable-dev-shm-usage'], timeout: 15000 });
  mark('browser', { version: await browser.version(), executable: prior.env.HYPERFRAMES_BROWSER_PATH, args: browser.process().spawnargs });
  browser.process().on('error', ex => mark('process-error', { message: ex.message }));
  browser.process().on('exit', (code, signal) => mark('process-exit', { code, signal }));
  browser.process().stderr?.on('data', data => mark('process-stderr', { text: String(data).slice(0, 3000) }));
  const page = await browser.newPage(); await page.setViewport({ width: 1080, height: 1920 });
  page.on('console', msg => mark('console', { level: msg.type(), text: msg.text() }));
  page.on('pageerror', ex => mark('page-error', { message: ex.message }));
  page.on('domcontentloaded', () => mark('domcontentloaded', {}));
  page.on('load', () => mark('load', {}));
  await page.setRequestInterception(true);
  page.on('request', request => {
    pending.set(request, { url: request.url(), type: request.resourceType() });
    mark('request', pending.get(request));
    if (request.url().startsWith(origin + '/') || request.url().startsWith('data:')) request.continue(); else request.abort();
  });
  page.on('response', response => mark('response', { url: response.url(), status: response.status(), headers: { contentType: response.headers()['content-type'], contentLength: response.headers()['content-length'] } }));
  page.on('requestfinished', request => { mark('request-finished', { url: request.url() }); pending.delete(request); });
  page.on('requestfailed', request => { mark('request-failed', { url: request.url(), failure: request.failure() }); pending.delete(request); });
  try { await page.goto(origin, { waitUntil: 'networkidle0', timeout: 30000 }); navigation = { passed: true }; }
  catch (ex) { navigation = { passed: false, message: ex.message }; }
  observation = await page.evaluate(() => ({ readyState: document.readyState, fontsStatus: document.fonts.status, fonts: [...document.fonts].map(f => ({ family: f.family, status: f.status })), runtime: Boolean(window.__cinematic), timeline: Boolean(window.__timelines?.main), timelineDuration: window.__timelines?.main?.duration(), root: Boolean(document.querySelector('[data-composition-id="main"]')), audio: [...document.querySelectorAll('audio')].map(a => ({ src: a.getAttribute('src'), readyState: a.readyState, networkState: a.networkState, duration: a.duration, error: a.error?.message, buffered: [...Array(a.buffered.length)].map((_, i) => [a.buffered.start(i), a.buffered.end(i)]) })) }));
} catch (ex) { mark('diagnostic-error', { message: ex.message }); }
finally {
  const pendingRequests = [...pending.values()];
  await browser?.close(); server.closeAllConnections(); await new Promise(r => server.close(r)); clearTimeout(watchdog);
  await save('diagnostic-attempt-1.json', { elapsedSeconds: (performance.now() - started) / 1000, navigation, observation, pendingRequests, events });
  console.log(JSON.stringify({ navigation, observation, pendingRequests, elapsedSeconds: (performance.now() - started) / 1000 }));
}
