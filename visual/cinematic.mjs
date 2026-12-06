import { schemaErrors } from './schema.mjs';
import { cinematicSchema, cinematicCatalog } from './cinematic-schema.mjs';
import { align, tokens } from './timing.mjs';
import { sha, failure } from './common.mjs';
import { productionDirectionSchema } from './production-schema.mjs';
import { inspectAsset } from './procedural.mjs';
import { sampleLocomotion } from './locomotion.mjs';

const normal = text => tokens(text).map(t => t.text).join(' ');
export function inspectDirection(direction, script, { bindings = {}, production = false, assets = {} } = {}) {
  const errors = schemaErrors(direction, production ? productionDirectionSchema : cinematicSchema), warnings = [], capabilityGaps = [];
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
    if (!production && priorEnvironment && priorEnvironment !== scene.environment) capabilityGaps.push('A change of complete environment needs a separate native environment transition adapter; common-world continuity is supported');
    if (production && priorEnvironment && priorEnvironment !== scene.environment && !scene.anchor) errors.push('Environment change needs an identity anchor');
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
        if (['connect', 'transfer', 'approach', 'carry', 'help', ...(production ? ['operate','climb'] : [])].includes(op.verb) && !op.target) errors.push(`${op.verb} needs a target`);
        if (['connect', 'transfer'].includes(op.verb) && op.subjects.includes(op.target)) errors.push('A connector cannot attach to itself');
        if (['help', 'carry'].includes(op.verb) && (subjects.some(e => e.kind !== 'actor') || entities.get(op.target)?.kind !== 'plank')) capabilityGaps.push('help/carry requires actors and a plank with contact anchors');
        if (['assemble', 'disassemble'].includes(op.verb) && subjects.some(e => !['lamp', 'plank', 'chip', 'gear', ...(production ? ['procedural'] : [])].includes(e.kind))) capabilityGaps.push(`${op.verb} requires part-addressable artwork`);
        if (op.verb === 'illuminate' && subjects.some(e => !['lamp', 'bulb'].includes(e.kind))) capabilityGaps.push('illuminate requires a light-emitting object');
        if (op.verb === 'climb' && (subjects.some(e => e.kind !== 'actor') || entities.get(op.target)?.kind !== 'stairs')) capabilityGaps.push('climb requires actor and stairs');
        if (!production && ['climb', 'approach'].includes(op.verb)) capabilityGaps.push(`${op.verb}: planted-foot locomotion is not yet adapted to the native world; static stairs/path artwork is supported`);
        if (production && op.verb === 'approach' && subjects.some(e => e.kind !== 'actor')) capabilityGaps.push('approach requires an actor on level ground');
        if(production && op.verb==='operate') {
          const target=entities.get(op.target), geometry=assets[target?.assetId];
          if(subjects.some(e=>e.kind!=='actor') || target?.kind!=='procedural' || !geometry?.anchors.some(a=>a.id==='grip')) capabilityGaps.push('operate requires actors and a procedural object with an explicit grip anchor');
        }
        if (op.verb === 'refine' && subjects.some(e => !['node', 'plank', 'lamp', 'bulb', 'gear', 'chip', 'door', 'phone', ...(production ? ['procedural'] : [])].includes(e.kind))) capabilityGaps.push('refine requires explicit refinement artwork');
        if (op.verb === 'compare' && subjects.some(e => !['chart', 'timeline'].includes(e.kind))) capabilityGaps.push('compare currently requires a bound chart or timeline; arbitrary object comparisons require editorial staging');
        if (op.verb === 'open' && subjects.some(e => e.kind !== 'door')) capabilityGaps.push('open requires a door');
        if (op.verb === 'transform' && subjects.some(e => !['lamp', 'plank', 'chip', 'gear', 'node', 'bulb', ...(production ? ['procedural'] : [])].includes(e.kind))) capabilityGaps.push('transform requires articulated or faceted artwork; arbitrary morph is unsupported');
      }
    }
  }
  for (const entity of direction.entities) {
    if (production && entity.kind === 'procedural') {
      if (!assets[entity.assetId]) capabilityGaps.push(`Missing procedural asset ${entity.assetId}`);
      else errors.push(...inspectAsset(assets[entity.assetId]));
    }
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
export function fitCamera(items, width, height, detail = false, maxZoom = detail ? 1.32 : 1.08) {
  const left = Math.min(...items.map(e => e.x - e.bounds.width / 2)), right = Math.max(...items.map(e => e.x + e.bounds.width / 2));
  const top = Math.min(...items.map(e => e.y - e.bounds.height / 2)), bottom = Math.max(...items.map(e => e.y + e.bounds.height / 2));
  const zoom = Math.max(.54, Math.min(maxZoom, width * .72 / Math.max(200, right - left), height * .43 / Math.max(200, bottom - top)));
  return { x: width * .49 - (left + right) / 2 * zoom, y: height * .60 - (top + bottom) / 2 * zoom, zoom };
}

export function compileDirection(direction, { script, timing, duration, aspectRatio = '9:16', bindings = {}, production = false, assets = {}, cameraIntent = false }) {
  const inspection = inspectDirection(direction, script, { bindings, production, assets });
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
    return { ...beat, sceneId: scene.id, environment: scene.environment, anchor: scene.anchor || '', startFrame: Math.round(anchor.start * 30), timingQuality: timing.method === 'estimated' ? 'estimated' : 'matched' };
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
      binding: bindings[entity.id] ?? null, ...(production && entity.kind === 'procedural' ? { geometry: assets[entity.assetId] } : {}) };
  });
  if (production) for (const entity of entities) {
    if (entity.kind === 'actor') entity.y = height * .78 - 180.4 * entity.scale;
    if (entity.kind === 'stairs') entity.y = height * .78 - 105 * entity.scale;
  }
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
  const states = new Map(entities.map(e => [e.id, { x: e.x, y: e.y, scale: e.scale, rotation: 0, opacity: 0, assembly: 1, light: 0, pose: 0, crouch: 0, hinge: 1, refinement: 0, yaw: 0, ...(production ? {partTurn:0} : {}) }]));
  const tracks = [], connectors = [], cameras = [], shown = new Set(), locomotion = [], environments = [];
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
    if (production && (!index || beat.sceneId !== beats[index - 1].sceneId)) {
      const sceneBeats = beats.filter(b => b.sceneId === beat.sceneId);
      const relevant = new Set(sceneBeats.flatMap(b => [...b.focus, ...b.operations.flatMap(op => [...op.subjects, ...(op.target ? [op.target] : [])])]));
      environments.push({ at: beat.startFrame / 30, duration: index ? .8 : 1.2, kind: beat.environment, anchor: beat.anchor, intensity: beat.intensity });
      for (const id of [...shown]) if (!relevant.has(id)) {
        change(id, { opacity: 0 }, beat.startFrame / 30, .65, 'Environment transition retires completed narrative context', 'sine.inOut');
        shown.delete(id);
      }
    }
    for (const op of beat.operations) {
      for (const id of op.subjects) show(id, at);
      if (op.target) show(op.target, at + .12);
      for (const [j, id] of op.subjects.entries()) {
        const entity = entities.find(e => e.id === id), target = entities.find(e => e.id === op.target), state = states.get(id);
        if (op.verb === 'approach') {
          if (!production) change(id, { x: target.x - (j % 2 ? -1 : 1) * base * .18, y: target.y + base * .12, pose: 1 }, at, length, beat.meaning);
          else {
            const endX = target.kind === 'stairs' ? target.x - 190 * states.get(op.target).scale - 30 * state.scale : target.x - (state.x < target.x ? 1 : -1) * base * .20;
            if (Math.abs(endX - state.x) < 20) throw failure('LOCOMOTION_DISTANCE', 'Walking needs meaningful level-ground travel');
            locomotion.push({ entityId: id, kind: 'walk', at, duration: Math.min(span - .25, Math.max(1.4, Math.abs(endX - state.x) / 120)), from: { x: state.x, y: state.y }, to: { x: endX, y: state.y }, scale: state.scale });
            change(id, { x: endX }, at, locomotion.at(-1).duration, beat.meaning, 'none');
          }
        }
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
        if (op.verb === 'assemble') { if (state.assembly !== 0) change(id, { assembly: 0 }, Math.max(.01, at - .01), .001, 'Separated parts'); change(id, { assembly: 1 }, at, length, beat.meaning, 'power3.out'); }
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
        if (op.verb === 'climb') {
          if (!production) change(id, { x: target.x + base * .16, y: target.y - base * .2, pose: 3 }, at, length, beat.meaning);
          else {
            const stairs = { x: target.x - 190 * states.get(op.target).scale, y: target.y + 105 * states.get(op.target).scale, run: 55 * states.get(op.target).scale, rise: 45 * states.get(op.target).scale, steps: 4 };
            const footY = state.y + 180.4 * state.scale;
            if (Math.abs(footY - stairs.y) > 12 || Math.abs(state.x - stairs.x) > 150 * state.scale) throw failure('CLIMB_CONTACT', 'Actor must approach the stair base on the same ground before climbing');
            const seconds = Math.min(span - .25, 5.5);
            const move = { entityId: id, kind: 'climb', at, duration: seconds, stairs, from: { x: state.x, y: state.y }, scale: state.scale };
            const end = sampleLocomotion(move, at + seconds); move.to = { x: end.x, y: end.y }; locomotion.push(move);
            change(id, move.to, at, seconds, beat.meaning, 'none');
          }
        }
        if (op.verb === 'open') change(id, { hinge: .12 }, at, length, beat.meaning);
        if(production && op.verb==='operate') {
          const grip=assets[target.assetId].anchors.find(a=>a.id==='grip'), targetState=states.get(target.id);
          for(let degrees=targetState.partTurn;degrees<=targetState.partTurn+30;degrees+=5) {
            const angle=degrees*Math.PI/180, facing=entity.placement.includes('right') ? -1 : 1;
            const localX=(targetState.x+(grip.x*Math.cos(angle)-grip.y*Math.sin(angle))*targetState.scale-state.x)/(state.scale*1.6*facing);
            const localY=(targetState.y+(grip.x*Math.sin(angle)+grip.y*Math.cos(angle))*targetState.scale-state.y)/(state.scale*1.6)-118.75;
            if(Math.hypot(localX-13,localY+174)>82) throw failure('HAND_REACH','Actor must approach a reachable grip before operating');
          }
          entity.contacts ||= [];entity.contacts.push({target:target.id,kind:'procedural',anchor:grip,at,until:Math.min(at+length,beat.endFrame/30)});
          const resolvedTarget=entities.find(e=>e.id===target.id);resolvedTarget.operatedPart=grip.part;
          change(target.id,{partTurn:targetState.partTurn+30},at,length,beat.meaning,'sine.inOut');
        }
        if (op.verb === 'compare') change(id, { refinement: 1 }, at, length, beat.meaning);
        if (op.verb === 'hold' && !beat.negativeSpaceReason) inspection.warnings.push({ category: 'heuristic', code: 'UNJUSTIFIED_HOLD', cue: beat.cue });
      }
    }
    const context = cameraIntent && !production ? (beat.camera === 'establish' ? [...shown] : beat.focus) : production ? beat.focus : [...new Set([...beat.focus, ...[...shown].filter(id => entities.find(e => e.id === id)?.label)])];
    const focused = context.map(id => ({ ...entities.find(e => e.id === id), ...states.get(id) }));
    let next = beat.camera === 'hold' ? camera : fitCamera(focused, width, height, beat.camera === 'detail');
    if (cameraIntent && !production && beat.camera === 'establish') next = fitCamera(focused, width, height, false, .82);
    if (production && beat.camera !== 'hold') {
      const left = Math.min(...focused.map(e => e.x - e.bounds.width / 2)), right = Math.max(...focused.map(e => e.x + e.bounds.width / 2));
      const top = Math.min(...focused.map(e => e.y - e.bounds.height / 2)), bottom = Math.max(...focused.map(e => e.y + e.bounds.height / 2));
      const zoom = Math.min(beat.camera === 'detail' ? 2.1 : 1.45, width * .68 / Math.max(200, right - left), height * .39 / Math.max(200, bottom - top));
      next = { x: width * .5 - (left + right) / 2 * zoom, y: height * .61 - (top + bottom) / 2 * zoom, zoom };
      // A matched environment seam preserves the exact persistent object's framing.
      if (index && beat.sceneId !== beats[index - 1].sceneId && beat.anchor) next = { ...camera };
    }
    const following = production && beat.camera === 'follow' ? locomotion.find(m => beat.focus.includes(m.entityId) && m.at === at) : null;
    const alreadyFramed = production && beat.camera !== 'hold' && ['x','y','zoom'].every(k=>Math.abs(next[k]-camera[k])<.00001);
    if(alreadyFramed) inspection.warnings.push({category:'resolved',code:'CAMERA_ALREADY_FRAMED',cue:beat.cue,requested:beat.camera,resolved:'hold'});
    cameras.push({ from: { ...camera }, to: next, at, duration: following?.duration ?? Math.min(span * .8, beat.camera === 'follow' ? 2.4 : 1.5), mode: alreadyFramed ? 'hold' : beat.camera, reason: beat.meaning, ...(following ? {ease:'none'} : {}) });
    camera = next;
    if (span > 6 && beat.operations.every(op => ['introduce', 'hold'].includes(op.verb))) inspection.warnings.push({ category: 'heuristic', code: 'LONG_UNCHANGED_BEAT', cue: beat.cue, seconds: span });
    if (index && beat.continuity === 'match' && !beat.focus.some(id => beats[index - 1].focus.includes(id))) inspection.warnings.push({ category: 'editorial', code: 'MATCH_WITHOUT_SHARED_FOCUS', cue: beat.cue });
  }
  return { schemaVersion: production ? '3.0.0' : '2.0.0', catalogVersion: cinematicCatalog.version, width, height, fps: 30, frameCount, duration: frameCount / 30,
    scriptSha256: sha(script), directionSha256: sha(direction), entities, beats, tracks, connectors, cameras, inspection, ...(production ? { locomotion, environments } : {}),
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
