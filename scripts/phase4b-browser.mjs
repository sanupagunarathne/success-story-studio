import { createServer } from 'node:http';
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import puppeteer from 'puppeteer-core';
import { atomicJson, json, sha } from '../visual/common.mjs';
import { studies } from './phase4b-fixtures.mjs';

// Read-only browser probes of the emitted native GSAP composition. This is not
// used for rendering, playback, production timing or authoring scene content.
const chromeRoot = resolve(process.env.USERPROFILE, '.cache/hyperframes/chrome/chrome-headless-shell');
const versions = await readdir(chromeRoot);
const executablePath = resolve(chromeRoot, versions.sort().at(-1), 'chrome-headless-shell-win64/chrome-headless-shell.exe');
for (const study of studies) {
  const root = resolve('examples/phase4b', study.id), plan = await json(resolve(root, 'resolved-plan.json'));
  const server = createServer(async (req, res) => {
    try {
      const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      if (path !== root && !path.startsWith(root + sep)) throw new Error('outside project');
      const file = path === root ? resolve(root, 'index.html') : path;
      const mime = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.wav': 'audio/wav' }[extname(file)];
      res.writeHead(200, { 'Content-Type': mime ?? 'application/octet-stream' }); res.end(await readFile(file));
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await puppeteer.launch({ executablePath, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'], timeout: 45000 });
    const page = await browser.newPage();
    await page.setViewport({ width: plan.width, height: plan.height, deviceScaleFactor: 1 });
    const runtimeErrors = []; page.on('pageerror', e => runtimeErrors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__timelines?.main));
    await page.evaluate(() => document.fonts.ready);
    const sample = async time => page.evaluate(t => {
      const tl = window.__timelines.main; tl.seek(t, false); window.__cinematic.draw();
      const { plan, state } = window.__cinematic;
      const box = element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
      const objectBox = element => {
        const essential = [...element.querySelectorAll('[data-part], [data-rig]')];
        if (!essential.length) return box(element);
        const parts = essential.map(box);
        const x = Math.min(...parts.map(b => b.x)), y = Math.min(...parts.map(b => b.y));
        return { x, y, width: Math.max(...parts.map(b => b.x + b.width)) - x, height: Math.max(...parts.map(b => b.y + b.height)) - y };
      };
      const values = object => Object.fromEntries(Object.entries(object).filter(([key]) => key !== '_gsap'));
      return {
        time: t, camera: values(window.__cinematic.camera),
        entities: plan.entities.filter(e => state.get(e.id).opacity > .95).map(e => ({ id: e.id, kind: e.kind, bounds: objectBox(document.getElementById(e.id)), state: values(state.get(e.id)) })),
        connectors: plan.connectors.map(e => { const group = document.getElementById(e.id); const dot = group.querySelector('circle'); return { id: e.id, from: group.dataset.attachmentStart, to: group.dataset.attachmentEnd, particle: [Number(dot.getAttribute('cx')), Number(dot.getAttribute('cy'))] }; }),
        rig: [...document.querySelectorAll('[data-bone]')].map(n => ['x1', 'y1', 'x2', 'y2'].map(a => n.getAttribute(a))),
      };
    }, time);
    const times = plan.beats.map(b => (b.startFrame + b.endFrame) / 60);
    const samples = [];
    for (const time of times) samples.push(await sample(time));
    const target = Math.min(plan.duration - 1, plan.duration * .6);
    const forward = await sample(target);
    await sample(plan.duration - .5); await sample(.1);
    const backward = await sample(target);
    const seekStable = JSON.stringify(forward) === JSON.stringify(backward);
    const final = await sample(plan.duration - .65);
    const attachmentProbe = await page.evaluate(() => {
      const { plan, state, draw } = window.__cinematic;
      if (!plan.connectors.length) return { applicable: false };
      const edge = plan.connectors[0], node = document.getElementById(edge.id);
      const before = node.dataset.attachmentStart;
      const object = state.get(edge.from), oldX = object.x;
      object.x += 100; draw();
      const after = node.dataset.attachmentStart;
      object.x = oldX; draw();
      return { applicable: true, before, after, changedWithSource: before !== after, restored: node.dataset.attachmentStart === before };
    });
    await mkdir(resolve(root, 'review'), { recursive: true });
    const diagnostics = [];
    for (const entry of samples) {
      const currentBeat = plan.beats.find(b => entry.time * 30 >= b.startFrame && entry.time * 30 < b.endFrame);
      for (const e of entry.entities.filter(e => currentBeat.focus.includes(e.id))) {
        const b = e.bounds;
        if (b.x < 30 || b.y < 40 || b.x + b.width > plan.width - 30 || b.y + b.height > plan.height - 40) diagnostics.push({ category: 'measured', code: 'FOCAL_OUTSIDE_FRAME', time: entry.time, entity: e.id, bounds: b });
      }
      const b = entry.entities.filter(e => currentBeat.focus.includes(e.id)).map(e => e.bounds);
      if (b.length) {
        const span = Math.max(...b.map(x => x.y + x.height)) - Math.min(...b.map(x => x.y));
        if (span < plan.height * .18) diagnostics.push({ category: 'heuristic', code: 'SMALL_FOCAL_SPAN', time: entry.time, fraction: span / plan.height });
      }
    }
    const automaticProvenance = study.id === 'c-feedback' ? sha((await json(resolve(root, 'gemma-result.json'))).direction) === plan.directionSha256 : null;
    const result = { runtimeErrors, seekStable, automaticProvenance, attachmentProbe, samples, diagnostics, final };
    await atomicJson(resolve(root, 'review/browser.json'), result);
    if (runtimeErrors.length || !seekStable || automaticProvenance === false || (attachmentProbe.applicable && (!attachmentProbe.changedWithSource || !attachmentProbe.restored))) throw new Error(`${study.id}: browser regression failed`);
    console.log(JSON.stringify({ id: study.id, runtimeErrors, seekStable, automaticProvenance, attachmentProbe, diagnostics }));
  } finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
}
