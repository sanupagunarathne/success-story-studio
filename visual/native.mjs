import { mkdir, writeFile, copyFile, link, stat, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { objectArt } from '../src/visual-objects.js';
import { escapeHtml } from '../src/components.js';
import { catalog } from './catalog.mjs';
import { atomicJson, failure, sha } from './common.mjs';
import { validatePlan } from './validate.mjs';

const esc = escapeHtml;
const color = name => catalog.identity.colors[name];
const seconds = frames => Number((frames / 30).toFixed(6));
const safeJson = value => JSON.stringify(value).replaceAll('<', '\\u003c');

// An adapter, not a renderer: authored SVG + native HTML timing + GSAP only.
// No scene layouts, custom clocks, playback loops, samplers or network resources.
export async function buildNative(plan, { output, sourceAudio, projectRoot, startFrame = 0, endFrame = plan.format.totalFrames }) {
  const inspection = validatePlan(plan, plan.beats.map(beat => beat.text).join(''));
  if (inspection.errors.length) throw failure('INVALID_VISUAL_PLAN', 'Cannot adapt an invalid plan');
  if (startFrame < 0 || endFrame > plan.format.totalFrames || endFrame <= startFrame) throw failure('INVALID_RANGE', 'Invalid native excerpt frame range');
  const scenes = plan.scenes.filter(scene => scene.endFrame > startFrame && scene.startFrame < endFrame);
  if (inspection.capabilityGaps.some(gap => scenes.some(scene => gap.startsWith(scene.id + ':') || gap.startsWith(scene.id + '/')))) throw failure('CAPABILITY_GAP', 'Selected scenes have unresolved adapter capability gaps');
  if (sha(await readFile(sourceAudio)) !== plan.source.audioSha256) throw failure('STALE_AUDIO', 'Narration audio differs from plan');
  const supported = new Set(catalog.assets.filter(asset => asset.nativeAdapter).map(asset => asset.id));
  for (const scene of scenes) {
    if (scene.capabilityGaps.length || scene.objects.some(object => !supported.has(object.assetId)) || scene.actions.some(action => !catalog.adapterActions.includes(action.kind))) throw failure('CAPABILITY_GAP', 'Selected scenes require unsupported capabilities; no automatic substitution');
    if (scene.actions.some(action => action.kind === 'assemble' && scene.objects.find(object => object.id === action.target)?.assetId !== 'object:prototype')) throw failure('CAPABILITY_GAP', 'Assembly requires the reusable prototype artwork');
  }
  await mkdir(resolve(output, 'compositions'), { recursive: true });
  await mkdir(resolve(output, 'assets/fonts'), { recursive: true });
  await copyFile(resolve(projectRoot, 'assets/vendor/gsap.min.js'), resolve(output, 'assets/gsap.min.js'));
  await copyFile(resolve(projectRoot, 'assets/fonts/barlow-condensed-900.woff2'), resolve(output, 'assets/fonts/barlow-condensed-900.woff2'));
  await copyFile(resolve(projectRoot, 'assets/fonts/OFL-Barlow.txt'), resolve(output, 'assets/fonts/OFL-Barlow.txt'));
  const narration = resolve(output, 'assets/narration.wav');
  if (!(await stat(narration).catch(() => null))) await link(sourceAudio, narration);
  else if (sha(await readFile(narration)) !== plan.source.audioSha256) throw failure('OUTPUT_CONFLICT', 'Output directory contains a different narration');
  const duration = seconds(endFrame - startFrame), hosts = [];
  for (const [sceneIndex, scene] of scenes.entries()) {
    const from = Math.max(scene.startFrame, startFrame), to = Math.min(scene.endFrame, endFrame);
    // Full scene time is preserved; data-media-start is not used for graphic scenes.
    // Excerpts start at scene boundaries to keep animation states unambiguous.
    if (from !== scene.startFrame) throw failure('INVALID_RANGE', 'Native excerpt must start at a scene boundary');
    const length = seconds(to - from), localStart = seconds(from - startFrame);
    hosts.push(`<div id="${esc(scene.id)}" class="clip" data-composition-id="${esc(scene.id)}" data-composition-src="compositions/${esc(scene.id)}.html" data-start="${localStart}" data-duration="${length}" data-track-index="0" data-track-kind="graphics" data-width="${plan.format.width}" data-height="${plan.format.height}"></div>`);
    await writeFile(resolve(output, `compositions/${scene.id}.html`), sceneHtml(scene, plan.format, length, scenes[sceneIndex - 1]));
  }
  await writeFile(resolve(output, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><title>Phase 4 — technical validation</title><style>html,body{margin:0;width:${plan.format.width}px;height:${plan.format.height}px;overflow:hidden;background:#080808}#root{position:relative;width:100%;height:100%}.clip{position:absolute;inset:0}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="${duration}" data-width="${plan.format.width}" data-height="${plan.format.height}" data-fps="30">${hosts.join('\n')}<audio id="narration" class="clip" src="assets/narration.wav" data-start="0" data-duration="${duration}" data-media-start="${seconds(startFrame)}" data-volume="1" data-track-index="1"></audio></div><script src="assets/gsap.min.js"></script><script>window.__timelines=window.__timelines||{};window.__timelines.main=gsap.timeline({paused:true});</script></body></html>`);
  await atomicJson(resolve(output, 'meta.json'), { id: 'phase4-native-proof', name: 'Phase 4 native proof — technical development only' });
  await atomicJson(resolve(output, 'hyperframes.json'), { authoringSkill: 'hyperframes' });
  await atomicJson(resolve(output, 'adapter-manifest.json'), { schemaVersion: '1.0.0', planId: plan.source.inputSha256, startFrame, endFrame,
    durationSeconds: duration, sourceAudioSha256: plan.source.audioSha256, audioStorage: 'hard-link to existing narration; no duplicate audio allocation',
    publicationReady: false, technicalDevelopmentOnly: true, capability: 'native HTML/SVG/GSAP; no custom rendering engine' });
  return { output, durationSeconds: duration, scenes: scenes.length, startFrame, endFrame };
}

function sceneHtml(scene, format, duration, previous) {
  const { width: w, height: h } = format, background = color(scene.background), ink = scene.background === 'black' ? '#FFFFFF' : '#080808';
  const objects = new Map(scene.objects.map(object => [object.id, object]));
  const nodes = scene.objects.slice().sort((a, b) => a.layer - b.layer).map(object => {
    const id = `${scene.id}-${object.id}`, motion = `${id}-motion`, x = object.x * w, y = object.y * h;
    let art;
    if (object.assetId === 'primitive:circle') art = `<ellipse rx="${object.width * w / 2}" ry="${object.height * h / 2}" fill="none" stroke="currentColor" stroke-width="7"/>`;
    else if (object.assetId === 'primitive:rect') art = `<rect x="${-object.width * w / 2}" y="${-object.height * h / 2}" width="${object.width * w}" height="${object.height * h}" rx="14" fill="currentColor"/>`;
    else if (object.assetId === 'primitive:line') {
      const a = objects.get(object.linkFrom), b = objects.get(object.linkTo);
      if (!a || !b) throw failure('INVALID_VISUAL_PLAN', 'Connector target missing');
      art = `<path id="${id}-path" d="M${a.x * w - x},${a.y * h - y} L${b.x * w - x},${b.y * h - y}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" pathLength="1"/>`;
    } else if (object.assetId === 'primitive:text') {
      const words = object.text.trim().split(/\s+/), size = Math.min(120, Math.max(44, object.height * h * .65));
      const rows = []; let row = '';
      const maxChars = Math.max(8, Math.floor(object.width * w / (size * .48)));
      for (const word of words) { if (row && row.length + word.length + 1 > maxChars) { rows.push(row); row = ''; } row += (row ? ' ' : '') + word; }
      if (row) rows.push(row);
      art = rows.map((text, index) => `<text class="kinetic-word" x="0" y="${(index - (rows.length - 1) / 2) * size * 1.06}" text-anchor="middle" dominant-baseline="middle" font-size="${size}" fill="currentColor">${esc(text)}</text>`).join('');
    } else art = `<g transform="scale(${object.width * w / 340} ${object.height * h / 340})">${objectArt(object.assetId.slice(7))}</g>`;
    return `<g id="${id}" class="clip" data-start="0" data-duration="${duration}" style="color:${color(object.color)};--ink:${color(object.color)}"><g transform="translate(${x} ${y})"><g id="${motion}">${art}</g></g></g>`;
  }).join('\n');
  const code = [];
  const irisFocus = (anchor, cameraPoint, zoom) => {
    const object = objects.get(anchor);
    const x = object ? .5 + (object.x - cameraPoint.x) * zoom : .5;
    const y = object ? .5 + (object.y - cameraPoint.y) * zoom : .5;
    return `${Math.round(x * 100)}% ${Math.round(y * 100)}%`;
  };
  if (previous?.transition.kind === 'iris') {
    const focus = irisFocus(previous.transition.anchorIn, scene.camera.from, scene.camera.fromZoom);
    code.push(`tl.fromTo('#${scene.id}-stage',{clipPath:'circle(14% at ${focus})'},{clipPath:'circle(150% at ${focus})',duration:${seconds(previous.transition.frames)},ease:'power2.out'},0);`);
  }
  // Native camera transform of a wrapper inside the timed scene.
  const camera = scene.camera, cameraId = `${scene.id}-camera`;
  const cameraState = (point, zoom) => ({ x: w / 2 - point.x * w * zoom, y: h / 2 - point.y * h * zoom, scale: zoom, svgOrigin: '0 0' });
  code.push(`tl.fromTo('#${cameraId}',${safeJson(cameraState(camera.from, camera.fromZoom))},${safeJson({ ...cameraState(camera.to, camera.toZoom), duration: Math.max(.033, Math.min(duration, seconds(camera.endFrame - camera.startFrame))), ease: 'sine.inOut' })},${Math.max(0, seconds(camera.startFrame - scene.startFrame))});`);
  // A fully visible initial hero makes frame zero usable. Explicit actions govern later entrances.
  const states = new Map();
  for (const action of scene.actions.slice().sort((a, b) => a.startFrame - b.startFrame)) {
    const object = objects.get(action.target), target = `#${scene.id}-${action.target}-motion`;
    const at = seconds(action.startFrame - scene.startFrame), length = seconds(action.endFrame - action.startFrame);
    let from, to;
    if (action.kind === 'reveal') { from = { opacity: 0, y: 36 }; to = { opacity: 1, y: 0 }; }
    const state = states.get(action.target) || { x: 0, y: 0, scale: 1, rotation: 0 };
    if (action.kind === 'move') { from = { x: state.x, y: state.y }; to = { x: (action.x - object.x) * w, y: (action.y - object.y) * h }; state.x = to.x; state.y = to.y; }
    if (action.kind === 'scale') { from = { scale: state.scale }; to = { scale: action.value }; state.scale = to.scale; }
    if (action.kind === 'rotate') { from = { rotation: state.rotation }; to = { rotation: action.value }; state.rotation = to.rotation; }
    states.set(action.target, state);
    if (action.kind === 'pulse') { from = { scale: 1 }; to = { scale: 1.1, repeat: 1, yoyo: true }; }
    if (action.kind === 'connect') {
      if (object.assetId !== 'primitive:line') throw failure('CAPABILITY_GAP', 'connect targets a primitive:line');
      code.push(`tl.fromTo('#${scene.id}-${action.target}-path',{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,duration:${length},ease:'none'},${at});`);
      continue;
    }
    if (action.kind === 'assemble') {
      for (const [piece, sign] of [[-1, -1], [1, 1], [2, 1]]) code.push(`tl.fromTo('${target} [data-piece="${piece}"]',{y:${sign * 80},opacity:0},{y:0,opacity:1,duration:${length},ease:'power3.out'},${at});`);
      continue;
    }
    if (!from) throw failure('CAPABILITY_GAP', `Unsupported action ${action.kind}`);
    code.push(`tl.fromTo('${target}',${safeJson(from)},${safeJson({ ...to, duration: action.kind === 'pulse' ? length / 2 : length, ease: action.ease, immediateRender: action.kind === 'reveal', transformOrigin: '50% 50%' })},${at});`);
    if (action.kind === 'reveal' && object.assetId === 'primitive:text') code.push(`tl.fromTo('${target} .kinetic-word',{opacity:0,y:22},{opacity:1,y:0,duration:0.24,stagger:0.08,ease:'power3.out'},${at});`);
  }
  // A shared object/edge provides the cause; the native mask carries the handoff.
  const transitionAt = Math.max(0, duration - seconds(scene.transition.frames));
  if (scene.transition.kind === 'dip') code.push(`tl.fromTo('#${scene.id}-veil',{opacity:0},{opacity:1,duration:${seconds(scene.transition.frames)},ease:'power2.inOut'},${transitionAt});`);
  else if (scene.transition.kind === 'wipe') code.push(`tl.fromTo('#${scene.id}-veil',{scaleX:0,transformOrigin:'0% 50%'},{scaleX:1,duration:${seconds(scene.transition.frames)},ease:'power2.inOut'},${transitionAt});`);
  else if (scene.transition.kind === 'iris') {
    const focus = irisFocus(scene.transition.anchorOut, scene.camera.to, scene.camera.toZoom);
    code.push(`tl.fromTo('#${scene.id}-stage',{clipPath:'circle(150% at ${focus})'},{clipPath:'circle(14% at ${focus})',duration:${seconds(scene.transition.frames)},ease:'power2.inOut',immediateRender:false},${transitionAt});`);
  }
  else if (scene.transition.kind === 'match') {
    // Matched anchors need a common-world camera alignment, not a generic dissolve.
    throw failure('CAPABILITY_GAP', 'Native matched-anchor alignment is not implemented; use a declared supported transition');
  }
  return `<template><style>@font-face{font-family:StudioBarlow;src:url('assets/fonts/barlow-condensed-900.woff2')}#root{position:absolute;inset:0;overflow:hidden;color:${ink};font-family:StudioBarlow;font-weight:900}.world{position:absolute;inset:0;width:100%;height:100%}.background{position:absolute;inset:0;background:${background}}.notice{position:absolute;left:120px;top:${h > w ? 300 : 100}px;font-size:30px;letter-spacing:2px;color:${ink};margin:0}.veil{position:absolute;inset:0;background:${background};pointer-events:none}</style><div id="root" data-composition-id="${scene.id}" data-width="${w}" data-height="${h}" data-duration="${duration}"><div class="background"></div><div id="${scene.id}-stage" class="world"><svg class="world" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"><g id="${cameraId}">${nodes}</g></svg></div><p class="notice">TECHNICAL PREVIEW · UNREVIEWED</p><div id="${scene.id}-veil" class="veil" style="opacity:${scene.transition.kind === 'wipe' ? 1 : 0}"></div></div><script src="assets/gsap.min.js"></script><script>const tl=gsap.timeline({paused:true});${code.join('\n')}window.__timelines=window.__timelines||{};window.__timelines['${scene.id}']=tl;</script></template>`;
}
