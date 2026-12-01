import { schemaErrors } from './schema.mjs';
import { cinematicSchema, cinematicCatalog } from './cinematic-schema.mjs';
import { align, tokens } from './timing.mjs';
import { sha, failure } from './common.mjs';

const normal = text => tokens(text).map(t => t.text).join(' ');
export function inspectDirection(direction, script, { bindings = {} } = {}) {
  const errors = schemaErrors(direction, cinematicSchema), warnings = [], capabilityGaps = [];
  if (errors.length) return { errors, warnings, capabilityGaps };
  const entities = new Map(direction.entities.map(e => [e.id, e]));
  if (entities.size !== direction.entities.length) errors.push('Duplicate entity IDs');
  const domIds = new Set(['root', 'world', 'main', 'camera', 'narration', 'atmosphere', 'far-depth', 'floor-grid', 'finish-veil']);
  for (const entity of direction.entities) for (const id of [entity.id, `${entity.id}-art`, `${entity.id}-label`, `${entity.id}-label-group`, `${entity.id}-shadow`, `${entity.id}-reflection`]) {
    if (domIds.has(id) || /^caption-\d+$|^beat-\d+$|^rule-\d+$/.test(id)) errors.push(`Reserved or conflicting native ID: ${id}`);
    domIds.add(id);
  }
  const sceneIds = new Set();
  let priorCue = -1, priorEnvironment;
  for (const scene of direction.scenes) {
    if (priorEnvironment && priorEnvironment !== scene.environment) capabilityGaps.push('A change of complete environment needs a separate native environment transition adapter; common-world continuity is supported');
    priorEnvironment = scene.environment;
    if (sceneIds.has(scene.id)) errors.push('Duplicate scene ID');
    sceneIds.add(scene.id);
    for (const beat of scene.beats) {
      const index = normal(script).indexOf(normal(beat.cue), priorCue + 1);
      if (!normal(beat.cue) || index < 0) errors.push(`Cue must occur in narration order: ${beat.cue}`);
      else priorCue = index;
      if (beat.caption && !normal(script).includes(normal(beat.caption))) errors.push(`Caption must quote narration: ${beat.caption}`);
      if (beat.caption.split(/\s+/).length > 9) warnings.push({ category: 'heuristic', code: 'TEXT_DENSITY', cue: beat.cue });
      for (const ref of [...beat.focus, ...beat.operations.flatMap(op => [...op.subjects, ...(op.target ? [op.target] : [])])]) {
        if (!entities.has(ref)) errors.push(`Unknown entity ${ref}`);
      }
      for (const op of beat.operations) {
        const subjects = op.subjects.map(id => entities.get(id)).filter(Boolean);
        if (['connect', 'transfer', 'approach', 'carry', 'help'].includes(op.verb) && !op.target) errors.push(`${op.verb} needs a target`);
        if (['connect', 'transfer'].includes(op.verb) && op.subjects.includes(op.target)) errors.push('A connector cannot attach to itself');
        if (['help', 'carry'].includes(op.verb) && (subjects.some(e => e.kind !== 'actor') || entities.get(op.target)?.kind !== 'plank')) capabilityGaps.push('help/carry requires actors and a plank with contact anchors');
        if (['assemble', 'disassemble'].includes(op.verb) && subjects.some(e => !['lamp', 'plank', 'chip', 'gear'].includes(e.kind))) capabilityGaps.push(`${op.verb} requires part-addressable artwork`);
        if (op.verb === 'illuminate' && subjects.some(e => !['lamp', 'bulb'].includes(e.kind))) capabilityGaps.push('illuminate requires a light-emitting object');
        if (op.verb === 'climb' && (subjects.some(e => e.kind !== 'actor') || entities.get(op.target)?.kind !== 'stairs')) capabilityGaps.push('climb requires actor and stairs');
        if (['climb', 'approach'].includes(op.verb)) capabilityGaps.push(`${op.verb}: planted-foot locomotion is not yet adapted to the native world; static stairs/path artwork is supported`);
        if (op.verb === 'refine' && subjects.some(e => !['node', 'plank', 'lamp', 'bulb', 'gear', 'chip', 'door', 'phone'].includes(e.kind))) capabilityGaps.push('refine requires explicit refinement artwork');
        if (op.verb === 'compare' && subjects.some(e => !['chart', 'timeline'].includes(e.kind))) capabilityGaps.push('compare currently requires a bound chart or timeline; arbitrary object comparisons require editorial staging');
        if (op.verb === 'open' && subjects.some(e => e.kind !== 'door')) capabilityGaps.push('open requires a door');
        if (op.verb === 'transform' && subjects.some(e => !['lamp', 'plank', 'chip', 'gear', 'node', 'bulb'].includes(e.kind))) capabilityGaps.push('transform requires articulated or faceted artwork; arbitrary morph is unsupported');
      }
    }
  }
  for (const entity of direction.entities) {
    if (entity.label && !normal(script).includes(normal(entity.label))) errors.push(`Label must quote narration: ${entity.label}`);
    if (entity.kind === 'node' && !entity.label) errors.push(`${entity.id}: information nodes need a label`);
    if (['chart', 'timeline'].includes(entity.kind) && !bindings[entity.id]) capabilityGaps.push(`${entity.id}: numeric/date graphics require trusted bindings`);
    const binding = bindings[entity.id];
    if (binding && (binding.provenance !== 'original-fictional-test' || !Array.isArray(binding.values) || binding.values.length < 2 || binding.values.length > 16 || binding.values.some(v => !Number.isFinite(v)) || !Array.isArray(binding.labels) || binding.labels.length !== binding.values.length || binding.labels.some(label => typeof label !== 'string' || label.length > 40) || (binding.unit !== undefined && (typeof binding.unit !== 'string' || binding.unit.length > 20)))) errors.push(`${entity.id}: invalid fixture binding`);
    if (!direction.scenes.some(s => s.beats.some(b => b.operations.some(op => op.subjects.includes(entity.id) || op.target === entity.id)))) warnings.push({ category: 'heuristic', code: 'UNUSED_ENTITY', entity: entity.id });
    if (entity.label && direction.entities.some(other => other.id !== entity.id && other.label === entity.label && other.purpose !== entity.purpose)) warnings.push({ category: 'editorial', code: 'AMBIGUOUS_REPEATED_LABEL', entity: entity.id, label: entity.label });
  }
  capabilityGaps.push(...direction.unsupported);
  return { errors: [...new Set(errors)], warnings, capabilityGaps: [...new Set(capabilityGaps)] };
}

const slots = { left: [.24, .63], right: [.76, .63], center: [.5, .58], 'upper-left': [.25, .43], 'upper-right': [.75, .43], 'lower-left': [.26, .77], 'lower-right': [.74, .77], above: [.5, .39], below: [.5, .78] };
export function fitCamera(items, width, height, detail = false) {
  const left = Math.min(...items.map(e => e.x - e.bounds.width / 2)), right = Math.max(...items.map(e => e.x + e.bounds.width / 2));
  const top = Math.min(...items.map(e => e.y - e.bounds.height / 2)), bottom = Math.max(...items.map(e => e.y + e.bounds.height / 2));
  const zoom = Math.max(.54, Math.min(detail ? 1.32 : 1.08, width * .72 / Math.max(200, right - left), height * .43 / Math.max(200, bottom - top)));
  return { x: width * .49 - (left + right) / 2 * zoom, y: height * .60 - (top + bottom) / 2 * zoom, zoom };
}

export function compileDirection(direction, { script, timing, duration, aspectRatio = '9:16', bindings = {} }) {
  const inspection = inspectDirection(direction, script, { bindings });
  if (inspection.errors.length) throw failure('INVALID_CREATIVE_DIRECTION', inspection.errors.join('; '), 502);
  if (inspection.capabilityGaps.length) throw failure('CAPABILITY_GAP', inspection.capabilityGaps.join('; '), 502);
  const width = aspectRatio === '9:16' ? 1080 : 1920, height = aspectRatio === '9:16' ? 1920 : 1080;
  const base = Math.min(width, height), frameCount = Math.ceil(duration * 30);
  const alignment = align(script, timing.entries), scriptTokens = tokens(script);
  let tokenCursor = 0;
  const beats = direction.scenes.flatMap(scene => scene.beats.map(beat => {
    const cue = tokens(beat.cue).map(t => t.text);
    let index = scriptTokens.findIndex((t, i) => i >= tokenCursor && cue.every((word, j) => scriptTokens[i + j]?.text === word));
    if (index < 0) throw failure('INVALID_CUE', `Cannot align ${beat.cue}`);
    tokenCursor = index + cue.length;
    const anchor = alignment.mapping.get(index);
    if (!anchor) throw failure('UNALIGNED_CUE', `Whisper has no exact start anchor for ${beat.cue}; choose another narration phrase`);
    return { ...beat, sceneId: scene.id, environment: scene.environment, startFrame: Math.round(anchor.start * 30), timingQuality: timing.method === 'estimated' ? 'estimated' : 'matched' };
  }));
  beats[0].startFrame = 0;
  for (let i = 0; i < beats.length; i++) {
    beats[i].endFrame = beats[i + 1]?.startFrame ?? frameCount;
    if (beats[i].endFrame <= beats[i].startFrame) throw failure('INVALID_PACING', 'Beat anchors overlap');
  }
  const entities = direction.entities.map(entity => {
    const [x, y] = slots[entity.placement], size = { hero: .62, supporting: .32, small: .21 }[entity.prominence] * base;
    const tall = entity.kind === 'actor', wide = ['plank', 'gap', 'path'].includes(entity.kind);
    return { ...entity, x: x * width, y: y * height, scale: size / 400, rotation: 0,
      bounds: { width: wide ? size * 1.35 : tall ? size * .54 : size, height: wide ? size * .22 : tall ? size : size * (entity.label ? 1.2 : .82) },
      binding: bindings[entity.id] ?? null };
  });
  // Semantic placements are preferences. Resolve accidental collisions of
  // information objects using their bounds, without changing selected objects,
  // actions, labels or narrative order. Physical contact is staged separately.
  const active = new Set(beats.flatMap(b => b.operations.flatMap(op => [...op.subjects, ...(op.target ? [op.target] : [])])));
  const placed = [];
  for (const entity of entities.filter(e => active.has(e.id))) {
    if (['actor', 'plank', 'gap', 'stairs'].includes(entity.kind)) continue;
    let best = { x: entity.x, y: entity.y, score: Infinity };
    for (const [slot, point] of Object.entries(slots)) {
      const x = point[0] * width, y = point[1] * height;
      let score = slot === entity.placement ? 0 : .08;
      for (const other of placed) {
        const overlapX = Math.max(0, (entity.bounds.width + other.bounds.width) / 2 + 35 - Math.abs(x - other.x));
        const overlapY = Math.max(0, (entity.bounds.height + other.bounds.height) / 2 + 35 - Math.abs(y - other.y));
        score += overlapX * overlapY / (entity.bounds.width * entity.bounds.height);
      }
      score += Math.max(0, .05 * width - (x - entity.bounds.width / 2)) / width;
      score += Math.max(0, x + entity.bounds.width / 2 - .95 * width) / width;
      score += Math.max(0, .32 * height - (y - entity.bounds.height / 2)) / height;
      if (score < best.score) best = { x, y, score };
    }
    if (best.x !== entity.x || best.y !== entity.y) inspection.warnings.push({ category: 'resolved', code: 'PLACEMENT_ADJUSTED', entity: entity.id, reason: 'Bounds-aware collision and safe-area resolution', from: [entity.x, entity.y], to: [best.x, best.y] });
    entity.x = best.x; entity.y = best.y; placed.push(entity);
  }
  const states = new Map(entities.map(e => [e.id, { x: e.x, y: e.y, scale: e.scale, rotation: 0, opacity: 0, assembly: 1, light: 0, pose: 0, crouch: 0, hinge: 1, refinement: 0, yaw: 0 }]));
  const tracks = [], connectors = [], cameras = [], shown = new Set();
  let camera = { x: 0, y: 0, zoom: 1 };
  function change(entityId, values, at, length, reason, ease = 'power2.inOut') {
    const state = states.get(entityId), from = {};
    for (const key of Object.keys(values)) { from[key] = state[key]; state[key] = values[key]; }
    tracks.push({ entityId, from, to: values, at, duration: length, ease, reason });
  }
  function show(id, at) {
    if (shown.has(id)) return;
    shown.add(id);
    change(id, { opacity: 1 }, at, .65, 'Introduce a meaningful entity', 'sine.out');
  }
  for (const [index, beat] of beats.entries()) {
    const at = beat.startFrame / 30 + .14, span = (beat.endFrame - beat.startFrame) / 30, length = Math.min(1.7, span * .64);
    for (const op of beat.operations) {
      for (const id of op.subjects) show(id, at);
      if (op.target) show(op.target, at + .12);
      for (const [j, id] of op.subjects.entries()) {
        const entity = entities.find(e => e.id === id), target = entities.find(e => e.id === op.target), state = states.get(id);
        if (op.verb === 'approach') change(id, { x: target.x - (j % 2 ? -1 : 1) * base * .18, y: target.y + base * .12, pose: 1 }, at, length, beat.meaning);
        if (op.verb === 'carry') {
          const sign = entity.placement.includes('right') ? 1 : -1;
          change(id, { x: target.x + sign * base * .235, pose: 1 }, at, length, beat.meaning);
          entity.contacts = entity.contacts || [];
          entity.contacts.push({ target: op.target, side: sign, at: at + length, until: frameCount / 30 });
        }
        if (op.verb === 'help') {
          const targetState = states.get(op.target), sign = j % 2 ? 1 : -1;
          const surface = height * .78;
          change(id, { x: targetState.x + sign * base * .235, y: surface - 190 * state.scale, pose: 2, crouch: 1 }, at, length, beat.meaning);
          entity.contact = { target: op.target, side: sign, at: at + length, until: frameCount / 30 };
          entity.contacts = entity.contacts || [];
          if (entity.contacts.length) entity.contacts.at(-1).until = at;
          entity.contacts.push(entity.contact);
          if (j === 0) change(op.target, { y: surface }, at, length, 'Place a shared crossing');
        }
        if (op.verb === 'assemble') { change(id, { assembly: 0 }, Math.max(.01, at - .01), .001, 'Separated parts'); change(id, { assembly: 1 }, at, length, beat.meaning, 'power3.out'); }
        if (op.verb === 'disassemble') change(id, { assembly: 0 }, at, length, beat.meaning);
        if (op.verb === 'illuminate') change(id, { light: 1 }, at, length, beat.meaning, 'sine.inOut');
        if (['connect', 'transfer'].includes(op.verb)) {
          const edgeId = `${id}--${op.target}`;
          let edge = connectors.find(e => e.id === edgeId);
          if (!edge) { edge = { id: edgeId, from: id, to: op.target, accent: entity.accent, start: at, duration: length, transfers: [] }; connectors.push(edge); }
          if (op.verb === 'connect' && !edge.transfers.length) edge.transfers.push({ at: at + length * .35, duration: Math.max(.35, Math.min(span * .5, 1.1)) });
          if (op.verb === 'transfer') edge.transfers.push({ at: at + .2, duration: Math.max(.4, Math.min(span - .3, 1.6)) });
        }
        if (op.verb === 'refine') change(id, { refinement: state.refinement + 1, yaw: state.yaw + 12 }, at, length, beat.meaning);
        if (op.verb === 'transform') change(id, { yaw: state.yaw + 28, assembly: state.assembly === 1 ? .55 : 1 }, at, length, beat.meaning);
        if (op.verb === 'climb') change(id, { x: target.x + base * .16, y: target.y - base * .2, pose: 3 }, at, length, beat.meaning);
        if (op.verb === 'open') change(id, { hinge: .12 }, at, length, beat.meaning);
        if (op.verb === 'compare') change(id, { refinement: 1 }, at, length, beat.meaning);
        if (op.verb === 'hold' && !beat.negativeSpaceReason) inspection.warnings.push({ category: 'heuristic', code: 'UNJUSTIFIED_HOLD', cue: beat.cue });
      }
    }
    const context = [...new Set([...beat.focus, ...[...shown].filter(id => entities.find(e => e.id === id)?.label)])];
    const focused = context.map(id => ({ ...entities.find(e => e.id === id), ...states.get(id) }));
    const next = beat.camera === 'hold' ? camera : fitCamera(focused, width, height, beat.camera === 'detail');
    cameras.push({ from: { ...camera }, to: next, at, duration: Math.min(span * .8, beat.camera === 'follow' ? 2.4 : 1.5), mode: beat.camera, reason: beat.meaning });
    camera = next;
    if (span > 6 && beat.operations.every(op => ['introduce', 'hold'].includes(op.verb))) inspection.warnings.push({ category: 'heuristic', code: 'LONG_UNCHANGED_BEAT', cue: beat.cue, seconds: span });
    if (index && beat.continuity === 'match' && !beat.focus.some(id => beats[index - 1].focus.includes(id))) inspection.warnings.push({ category: 'editorial', code: 'MATCH_WITHOUT_SHARED_FOCUS', cue: beat.cue });
  }
  return { schemaVersion: '2.0.0', catalogVersion: cinematicCatalog.version, width, height, fps: 30, frameCount, duration: frameCount / 30,
    scriptSha256: sha(script), directionSha256: sha(direction), entities, beats, tracks, connectors, cameras, inspection,
    review: { publicationReady: false, editorialReviewRequired: true, claimsVerified: false } };
}

export function inspectMotion(plan) {
  const errors = [], warnings = [];
  for (const track of plan.tracks) {
    if (Object.keys(track.to).every(key => Math.abs(track.to[key] - track.from[key]) < .00001)) errors.push({ category: 'measured', code: 'NO_OP', entity: track.entityId, at: track.at });
    if (track.at < 0 || track.duration <= 0 || track.at + track.duration > plan.duration + .001) errors.push({ category: 'measured', code: 'TRACK_OUTSIDE_AUDIO', entity: track.entityId });
    for (const other of plan.tracks) if (other !== track && other.entityId === track.entityId && other.at < track.at + track.duration - .001 && other.at + other.duration > track.at + .001 && Object.keys(track.to).some(key => key in other.to)) errors.push({ category: 'measured', code: 'PROPERTY_CONFLICT', entity: track.entityId, at: track.at });
  }
  for (const camera of plan.cameras) if (camera.mode !== 'hold' && ['x', 'y', 'zoom'].every(key => Math.abs(camera.to[key] - camera.from[key]) < .00001)) warnings.push({ category: 'measured', code: 'STATIC_CAMERA_MOVEMENT', at: camera.at });
  return { errors, warnings: [...plan.inspection.warnings, ...warnings], editorial: ['Object recognisability', 'Metaphor clarity', 'Repetition justified by narration', 'Visual implications and causal relationships', 'Cinematic quality'] };
}
