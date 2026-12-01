import { schemaErrors, planSchema } from './schema.mjs';
import { catalog } from './catalog.mjs';
import { sha } from './common.mjs';
const normalize = text => text.toLowerCase().replace(/\s+/g, ' ').trim();
export function validatePlan(plan, script) {
  const errors = schemaErrors(plan, planSchema), warnings = [], capabilityGaps = [];
  if (errors.length) return { errors, warnings, capabilityGaps, nativeAdapterReady: false };
  if (sha(script) !== plan.source.scriptSha256) errors.push('Script fingerprint differs from plan');
  const assets = new Map(catalog.assets.map(asset => [asset.id, asset]));
  const beatMap = new Map(), sceneIds = new Set(), usedBeats = [];
  let nextChar = 0, nextFrame = 0;
  for (const beat of plan.beats) {
    if (beatMap.has(beat.id)) errors.push(`Duplicate beat ${beat.id}`);
    beatMap.set(beat.id, beat);
    if (beat.charStart !== nextChar || beat.charEnd <= beat.charStart || script.slice(beat.charStart, beat.charEnd) !== beat.text) errors.push(`Invalid narration span ${beat.id}`);
    if (beat.startFrame !== nextFrame || beat.endFrame <= beat.startFrame) errors.push(`Invalid beat timing ${beat.id}`);
    nextChar = beat.charEnd; nextFrame = beat.endFrame;
  }
  if (nextChar !== script.length || nextFrame !== plan.format.totalFrames) errors.push('Beats must cover the exact script and frame range');
  if (plan.format.totalFrames !== Math.ceil(plan.source.audioDurationSeconds * 30)) errors.push('Incorrect frame count');
  if (plan.format.width !== (plan.format.aspectRatio === '9:16' ? 1080 : 1920) || plan.format.height !== (plan.format.aspectRatio === '9:16' ? 1920 : 1080)) errors.push('Invalid output dimensions');
  nextFrame = 0;
  for (const [index, scene] of plan.scenes.entries()) {
    if (sceneIds.has(scene.id)) errors.push(`Duplicate scene ${scene.id}`);
    sceneIds.add(scene.id);
    if (scene.startFrame !== nextFrame || scene.endFrame <= scene.startFrame || scene.endFrame > plan.format.totalFrames) errors.push(`Invalid scene timing ${scene.id}`);
    const beats = scene.beatIds.map(id => beatMap.get(id));
    if (beats.some(b => !b) || beats[0]?.startFrame !== scene.startFrame || beats.at(-1)?.endFrame !== scene.endFrame) errors.push(`Scene beat boundaries differ ${scene.id}`);
    usedBeats.push(...scene.beatIds); nextFrame = scene.endFrame;
    const objects = new Map(scene.objects.map(object => [object.id, object]));
    if (objects.size !== scene.objects.length) errors.push(`Duplicate object IDs ${scene.id}`);
    for (const object of scene.objects) {
      const asset = assets.get(object.assetId);
      if (!asset) capabilityGaps.push(`${scene.id}/${object.id}: unknown asset ${object.assetId}`);
      else if (!asset.nativeAdapter) capabilityGaps.push(`${scene.id}/${object.id}: ${object.assetId} needs a native adapter`);
      if (object.claimIds.some(id => !plan.evidence.claimIds.includes(id))) errors.push(`${scene.id}/${object.id}: unknown claim reference`);
      if (object.text && !normalize(script).includes(normalize(object.text))) errors.push(`${scene.id}/${object.id}: displayed text must quote the narration; new factual copy is prohibited`);
      if (object.text && object.assetId !== 'primitive:text') capabilityGaps.push(`${scene.id}/${object.id}: inline labels on ${object.assetId} need a separate typography primitive`);
      if (object.assetId.startsWith('data:') && object.assetId !== 'data:graph') {
        capabilityGaps.push(`${scene.id}/${object.id}: quantitative/date graphics need reviewed bindings; unreviewed upstream claims are insufficient`);
      }
      if (object.assetId === 'primitive:line' && (!objects.has(object.linkFrom) || !objects.has(object.linkTo) || object.linkFrom === object.linkTo)) errors.push(`${scene.id}/${object.id}: connector targets must exist and differ`);
      if (object.role !== 'decoration' && (object.x - object.width / 2 < .05 || object.x + object.width / 2 > .95
          || object.y - object.height / 2 < .05 || object.y + object.height / 2 > .95)) warnings.push(`${scene.id}/${object.id}: content crosses action-safe bounds`);
      if (object.color === scene.background || (scene.background === 'white' && ['gold', 'green', 'grey'].includes(object.color))) warnings.push(`${scene.id}/${object.id}: low foreground/background contrast; inspect and adjust within the semantic palette`);
      if (object.assetId === 'primitive:text' && (object.y < .1 || object.y > .8)) warnings.push(`${scene.id}/${object.id}: text outside recommended vertical title region`);
    }
    for (const action of scene.actions) {
      if (!objects.has(action.target)) errors.push(`${scene.id}: action target missing ${action.target}`);
      if (action.startFrame < scene.startFrame || action.endFrame > scene.endFrame || action.endFrame <= action.startFrame) errors.push(`${scene.id}: action outside scene`);
      if (!catalog.adapterActions.includes(action.kind)) capabilityGaps.push(`${scene.id}: ${action.kind} requires adaptation`);
      const target = objects.get(action.target);
      if (action.kind === 'scale' && (action.value < .1 || action.value > 3)) errors.push(`${scene.id}: scale must be between .1 and 3`);
      if (action.kind === 'connect' && target?.assetId !== 'primitive:line') capabilityGaps.push(`${scene.id}: connect requires a primitive:line`);
      if (action.kind === 'assemble' && target?.assetId !== 'object:prototype') capabilityGaps.push(`${scene.id}: assembly supported only for object:prototype`);
      if (['move', 'scale', 'rotate'].includes(action.kind) && scene.actions.some(other => other !== action && other.target === action.target && other.kind === action.kind && other.startFrame < action.endFrame && other.endFrame > action.startFrame)) errors.push(`${scene.id}: conflicting simultaneous ${action.kind} actions`);
    }
    // Evaluate effective states in chronological order, rather than assuming
    // every scale-to-one is a no-op after a previous scale operation.
    const motionStates = new Map(scene.objects.map(object => [object.id, { x: object.x, y: object.y, scale: 1, rotation: 0 }]));
    for (const action of scene.actions.slice().sort((a, b) => a.startFrame - b.startFrame)) {
      const state = motionStates.get(action.target);
      if (!state) continue;
      const next = action.kind === 'move' ? { x: action.x, y: action.y } : action.kind === 'scale' ? { scale: action.value } : action.kind === 'rotate' ? { rotation: action.value } : null;
      if (next && Object.keys(next).every(key => Math.abs(next[key] - state[key]) < .00001)) warnings.push(`${scene.id}/${action.target}: measured no-op ${action.kind} animation at frame ${action.startFrame}`);
      if (next) Object.assign(state, next);
      if (action.kind === 'move' && (action.x < .05 || action.x > .95 || action.y < .05 || action.y > .95)) warnings.push(`${scene.id}/${action.target}: movement destination crosses action-safe bounds; camera-aware inspection required`);
    }
    if (scene.camera.from.x === scene.camera.to.x && scene.camera.from.y === scene.camera.to.y && scene.camera.fromZoom === scene.camera.toZoom) warnings.push(`${scene.id}: measured static camera; an intentional hold must not be presented as movement`);
    for (const object of scene.objects) {
      if (object.role === 'information' && ['primitive:circle', 'primitive:rect'].includes(object.assetId) && !scene.objects.some(label => label.assetId === 'primitive:text' && Math.hypot(label.x - object.x, label.y - object.y) < .18)) warnings.push(`${scene.id}/${object.id}: heuristic unlabelled information node; editorial review required`);
      if ((object.assetId === 'object:bulb' && /revenue|sales|market share/i.test(object.purpose)) || (object.assetId === 'object:prototype' && /carpentry|woodwork/i.test(scene.purpose + object.purpose))) warnings.push(`${scene.id}/${object.id}: editorial asset-purpose mismatch; recognisability requires review`);
    }
    if (scene.camera.startFrame < scene.startFrame || scene.camera.endFrame > scene.endFrame || scene.camera.endFrame <= scene.camera.startFrame) errors.push(`${scene.id}: invalid camera timing`);
    if (scene.transition.frames >= scene.endFrame - scene.startFrame) errors.push(`${scene.id}: transition exceeds scene`);
    if (scene.transition.kind === 'match') capabilityGaps.push(`${scene.id}: matched-anchor native alignment is not yet implemented`);
    if (scene.transition.kind === 'iris' && scene.transition.anchorOut && !objects.has(scene.transition.anchorOut)) capabilityGaps.push(`${scene.id}: iris anchorOut is not an object ID; resolve its focal point before native adaptation`);
    if (index < plan.scenes.length - 1 && scene.transition.kind === 'match') {
      const incoming = plan.scenes[index + 1];
      if (!objects.has(scene.transition.anchorOut) || !incoming.objects.some(o => o.id === scene.transition.anchorIn)) errors.push(`${scene.id}: matched transition requires anchors in both scenes`);
    }
    for (const connector of scene.objects.filter(object => object.assetId === 'primitive:line')) {
      if (scene.actions.some(action => action.kind === 'move' && [connector.linkFrom, connector.linkTo].includes(action.target))) capabilityGaps.push(`${scene.id}: moving connector endpoints require a native attachment adapter`);
    }
    capabilityGaps.push(...scene.capabilityGaps.map(gap => `${scene.id}: ${gap}`));
    if (index && JSON.stringify(scene.techniques) === JSON.stringify(plan.scenes[index - 1].techniques) && scene.background === plan.scenes[index - 1].background) warnings.push(`${scene.id}: adjacent scenes share techniques/background; review for repetition`);
  }
  if (nextFrame !== plan.format.totalFrames || JSON.stringify(usedBeats) !== JSON.stringify(plan.beats.map(b => b.id))) errors.push('Scenes must cover every beat once, in narration order');
  warnings.push('All supplied claims, narration and visual implications require human review. Structural validity is not factual verification.');
  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)], capabilityGaps: [...new Set(capabilityGaps)], nativeAdapterReady: !errors.length && !capabilityGaps.length };
}
