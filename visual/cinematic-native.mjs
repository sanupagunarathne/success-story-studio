import { mkdir, readFile, writeFile, copyFile, link, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { cinematicArt, cinematicDefinitions } from './cinematic-art.mjs';
import { catalog } from './catalog.mjs';
import { escapeHtml as esc } from '../src/components.js';
import { sha, atomicJson, failure } from './common.mjs';
import { inspectMotion } from './cinematic.mjs';

export async function buildCinematicNative(plan, { output, sourceAudio, projectRoot, provenance }) {
  const checks = inspectMotion(plan);
  if (checks.errors.length) throw failure('INVALID_CHOREOGRAPHY', JSON.stringify(checks.errors));
  if (!provenance?.audioSha256 || sha(await readFile(sourceAudio)) !== provenance.audioSha256) throw failure('STALE_AUDIO', 'Audio fingerprint differs');
  await mkdir(resolve(output, 'assets/fonts'), { recursive: true });
  for (const file of ['barlow-condensed-900.woff2', 'OFL-Barlow.txt']) await copyFile(resolve(projectRoot, 'assets/fonts', file), resolve(output, 'assets/fonts', file));
  await copyFile(resolve(projectRoot, 'assets/vendor/gsap.min.js'), resolve(output, 'assets/gsap.min.js'));
  const audio = resolve(output, 'assets/narration.wav');
  if (!(await stat(audio).catch(() => null))) await link(sourceAudio, audio);
  else if (sha(await readFile(audio)) !== provenance.audioSha256) throw failure('OUTPUT_CONFLICT', 'Different existing narration');
  await build({ entryPoints: [resolve(projectRoot, 'visual/cinematic-runtime.js')], bundle: true, format: 'iife', globalName: 'Cinematic', outfile: resolve(output, 'assets/cinematic.js'), logLevel: 'silent' });
  const { width: w, height: h, duration } = plan;
  const colors = catalog.identity.colors;
  const entities = plan.entities.slice().sort((a, b) => ['background', 'midground', 'foreground'].indexOf(a.depth) - ['background', 'midground', 'foreground'].indexOf(b.depth));
  const artwork = entities.map(e => `<g id="${e.id}" data-treatment="${e.treatment}" data-focal="${esc(e.purpose)}" style="color:${colors[e.accent]};--ink:${colors[e.accent]};--black:#f6f6f6;opacity:0"><g data-object-art><g id="${e.id}-art">${cinematicArt(e)}</g></g></g>`).join('');
  const labels = entities.filter(e => e.label).map(e => `<g id="${e.id}-label-group" opacity="0"><path data-label-leader fill="none" stroke="#bdc8d5" stroke-width="1" opacity=".35"/><text id="${e.id}-label" text-anchor="middle" fill="#f4f4f4" font-size="38">${esc(e.label)}</text></g>`).join('');
  const reflections = entities.filter(e => e.depth !== 'background').map(e => `<g id="${e.id}-reflection" mask="url(#reflection-fade)" data-layout-ignore><use href="#${e.id}-art" style="color:${colors[e.accent]};--ink:${colors[e.accent]};--black:#eee"/></g>`).join('');
  // Every object has an attachment-independent shadow/reflection node, even if
  // reflection is hidden for the background depth layer.
  const hiddenReflections = entities.filter(e => e.depth === 'background').map(e => `<g id="${e.id}-reflection" opacity="0"></g>`).join('');
  const shadows = entities.map(e => `<ellipse id="${e.id}-shadow" rx="${e.bounds.width * .6}" ry="${Math.min(38, e.bounds.width * .08)}" fill="url(#contact)"/>`).join('');
  const wires = plan.connectors.map(edge => `<g id="${edge.id}" opacity="0" data-attachment-from="${edge.from}" data-attachment-to="${edge.to}"><path pathLength="1" fill="none" stroke="${colors[edge.accent === 'white' ? 'blue' : edge.accent]}" stroke-width="4" stroke-dasharray="1 1"/><circle r="9" fill="#fff" opacity="0"/></g>`).join('');
  let marks = '';
  for (let i = 0; i < 42; i++) { const x = (i * 367 + 83) % w, y = (i * 211 + 149) % h; marks += `<circle cx="${x}" cy="${y}" r="${i % 3 ? .8 : 1.4}" fill="#b8c6d8" opacity=".12"/>`; }
  const floor = Array.from({ length: 9 }, (_, i) => `<path d="M${w / 2} ${h * .64}L${(i - 4) * w * .35 + w / 2} ${h}"/>`).join('') + [.74, .81, .90].map(y => `<path d="M0 ${h * y}H${w}"/>`).join('');
  const captions = plan.beats.map((beat, i) => {
    const title = beat.caption || beat.cue;
    return `<div id="beat-${i}" class="clip caption-clip" data-start="${beat.startFrame / 30}" data-duration="${(beat.endFrame - beat.startFrame) / 30}" data-track-index="2"><div class="caption-layout"><p class="eyebrow">${String(i + 1).padStart(2, '0')} / ${String(plan.beats.length).padStart(2, '0')}</p><h1 id="caption-${i}">${esc(title)}</h1><div id="rule-${i}" class="accent-rule"></div></div></div>`;
  }).join('');
  const title = esc(provenance.title);
  const environments = (plan.environments || []).map((e, i) => {
    // Trusted parameterised geometry. Only the declared environment kind selects it.
    let lines = '';
    if (e.kind === 'workshop') for (let n = 0; n < 5; n++) lines += `<path d="M${w * (.1 + n * .2)} ${h * .43}V${h * .83}M${w * .06} ${h * (.50 + n * .06)}H${w * .94}"/>`;
    if (e.kind === 'outdoors') for (let n = 0; n < 7; n++) lines += `<path d="M${w * (n / 6)} ${h * .81}Q${w * (n / 6 - .10)} ${h * .63} ${w * (n / 6)} ${h * .49}Q${w * (n / 6 + .10)} ${h * .63} ${w * (n / 6)} ${h * .81}"/>`;
    if (e.kind === 'studio') lines = `<path d="M${w * .08} ${h * .82}V${h * .42}L${w * .5} ${h * .34}L${w * .92} ${h * .42}V${h * .82}M${w * .5} ${h * .34}V${h * .80}"/>`;
    if (e.kind === 'conceptual') for (let n = 0; n < 4; n++) lines += `<ellipse cx="${w * .5}" cy="${h * .63}" rx="${w * (.18 + n * .12)}" ry="${h * (.06 + n * .05)}"/>`;
    return `<g id="environment-${i}" opacity="0" data-layout-ignore fill="none" stroke="${e.kind === 'outdoors' ? '#80ad97' : '#a9bbcf'}" stroke-width="2"><g opacity=".12">${lines}</g></g>`;
  }).join('');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>
@font-face{font-family:StudioBarlow;src:url('assets/fonts/barlow-condensed-900.woff2')}*{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:#080a0d;color:#f5f5f5;font-family:StudioBarlow}#root{position:relative;width:100%;height:100%;overflow:hidden}.clip{position:absolute;inset:0}.stage{width:100%;height:100%;position:absolute;inset:0}.caption-clip{pointer-events:none}.caption-layout{display:flex;flex-direction:column;width:100%;height:100%;padding:${h * .12}px ${w * .10}px;gap:20px;align-items:flex-start}.eyebrow{font-family:monospace;font-size:25px;letter-spacing:5px;color:#bdc8d5;margin:0}h1{font-size:${h > w ? 116 : 92}px;line-height:1.02;letter-spacing:-1px;font-weight:900;margin:0;max-width:${w * .79}px;text-wrap:balance}.accent-rule{height:4px;width:120px;background:#e7c96e;margin-top:8px}.footer{position:absolute;bottom:${h * .055}px;left:${w * .1}px;right:${w * .1}px;display:flex;justify-content:space-between;font-family:monospace;font-size:22px;letter-spacing:2px;color:#bdc8d5}.veil{position:absolute;inset:0;background:#080a0d;opacity:0;pointer-events:none}svg text{font-family:StudioBarlow;font-weight:900;letter-spacing:1px}
.caption-layout{padding-top:${h * .22}px;padding-left:${w * .14}px;padding-right:${w * .14}px}.eyebrow{display:none}h1{font-size:${h > w ? 104 : 86}px;max-width:${w * .72}px}.footer{bottom:auto;top:${h * .17}px;left:${w * .14}px;right:${w * .14}px;font-size:28px;letter-spacing:1px}[data-treatment="wireframe"] [data-part] path,[data-treatment="wireframe"] [data-part] rect,[data-treatment="wireframe"] [data-part] ellipse:not([data-bulb]){fill:none;stroke:currentColor;stroke-width:2.5px}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${duration}" data-width="${w}" data-height="${h}" data-fps="30">
<div id="world" class="clip" data-start="0" data-duration="${duration}" data-track-index="0"><svg class="stage" viewBox="0 0 ${w} ${h}">${cinematicDefinitions()}<g id="far-depth" data-layout-ignore><ellipse cx="${w * .5}" cy="${h * .57}" rx="${w * .72}" ry="${h * .5}" fill="url(#stage-pool)"/>${marks}</g><g id="atmosphere" data-layout-ignore><path d="M${w * .38} 0H${w * .48}L${w * .83} ${h * .87}H${w * .14}Z" fill="url(#spot-beam)"/><ellipse cx="${w * .5}" cy="${h * .79}" rx="${w * .6}" ry="${h * .13}" fill="url(#stage-pool)"/></g><g id="floor-grid" stroke="#b7c3d5" stroke-width="1" opacity=".065" data-layout-ignore>${floor}</g><g id="camera">${shadows}${reflections}${hiddenReflections}${wires}${artwork}</g></svg></div>
${captions}<div class="footer"><span>${esc(provenance.directionKind === 'local-gemma' ? 'GEMMA · AUTOMATIC' : 'HAND DIRECTED')}</span><span>PHASE 4B · STUDY</span></div><audio id="narration" class="clip" src="assets/narration.wav" data-start="0" data-duration="${duration}" data-track-index="1" data-volume="1"></audio><div id="finish-veil" class="veil"></div></div><script src="assets/gsap.min.js"></script><script src="assets/cinematic.js"></script><script>Cinematic.mountCinematic(${JSON.stringify(plan).replaceAll('<', '\\u003c')});</script></body></html>`;
  let nativeHtml = html.replace('<g id="camera">', '<g id="camera" data-layout-allow-overflow>').replace('</svg></div>', `${labels}</svg></div>`).replace('<span>PHASE 4B · STUDY</span>', '').replace('<g id="atmosphere"', '<g id="intensity-light" data-layout-ignore><g id="atmosphere"').replace('</g><g id="floor-grid"', '</g></g><g id="floor-grid"');
  if (plan.schemaVersion === '3.0.0') nativeHtml = nativeHtml.replace('<g id="camera"', `${environments}<g id="camera"`).replace('<span>GEMMA · AUTOMATIC</span>', '<span>AN ORIGINAL FICTION</span>');
  await writeFile(resolve(output, 'index.html'), nativeHtml);
  await atomicJson(resolve(output, 'meta.json'), { id: provenance.id, name: provenance.title });
  await atomicJson(resolve(output, 'hyperframes.json'), { authoringSkill: 'hyperframes' });
  await atomicJson(resolve(output, 'resolved-plan.json'), plan);
  await atomicJson(resolve(output, 'provenance.json'), { ...provenance, compiler: 'semantic-v2-native', hyperframes: '0.10.2', directionSha256: plan.directionSha256, audioStorage: 'hard-link', compositionSha256: sha(nativeHtml), runtimeBundleSha256: sha(await readFile(resolve(output, 'assets/cinematic.js'))), publicationReady: false });
  await atomicJson(resolve(output, 'quality-plan.json'), checks);
  return { output, duration, inspection: checks };
}
