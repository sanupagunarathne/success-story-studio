import { fullLengthDirectionSchema } from './full-length-schema.mjs';
import { schemaErrors } from './schema.mjs';
import { inspectDirection, compileDirection, inspectMotion } from './cinematic.mjs';
import { tokens } from './timing.mjs';
import { incompleteText, editorialDiagnostics } from './full-length-editorial.mjs';
import { captionChoices } from './full-length-capabilities.mjs';

const normal = value => tokens(value).map(t => t.text).join(' ');
export function lowerFullLength(direction, units, script) {
  const { global } = direction;
  const entities = global.entities.map(({ representation, claimIds, ...entity }) => entity);
  const scenes = [], visible = new Set();
  for (const [index, beat] of direction.beats.entries()) {
    const unit = units.find(u => u.id === beat.firstUnit);
    const words = tokens(unit.text);
    const cue = unit.text.slice(words[0].start, words[Math.min(6, words.length) - 1].end);
    const environment = global.environments.find(e => e.id === beat.environmentId).kind;
    if (!scenes.length || scenes.at(-1).environment !== environment || scenes.at(-1).beats.length === 24) scenes.push({ id: `passage-${scenes.length + 1}`, intent: beat.meaning, environment, beats: [] });
    const { firstUnit, lastUnit, environmentId, supporting, lighting, representation, claimIds, sourceIds, transition, ...semantic } = beat;
    // Focus and support are explicit visual requests. Introducing those exact
    // identities is deterministic execution, not additional creative direction.
    const requested = [...new Set([...beat.focus, ...beat.supporting])].filter(id => !visible.has(id));
    const operations = requested.length ? [{ verb: 'introduce', subjects: requested, target: '' }, ...semantic.operations] : semantic.operations;
    for (const op of operations) for (const id of [...op.subjects, ...(op.target ? [op.target] : [])]) visible.add(id);
    scenes.at(-1).beats.push({ ...semantic, operations, cue });
  }
  return { understanding: global.concept, metaphor: global.approach, emotionalArc: global.emotionalProgression, entities, scenes, unsupported: global.unsupported };
}

export function inspectFullLength(direction, { input, units, timing, duration, partial = false }) {
  const errors = schemaErrors(direction, fullLengthDirectionSchema), warnings = [], capabilityGaps = [];
  if (errors.length) return { errors, warnings, capabilityGaps };
  const { global, beats } = direction;
  const ids = new Set(global.entities.map(e => e.id)), environments = new Map(global.environments.map(e => [e.id, e]));
  const claimIds = new Set(input.claims.map(c => c.id)), sourceIds = new Set(input.sources.map(s => s.id));
  if (ids.size !== global.entities.length) errors.push('Duplicate persistent entity IDs');
  if (environments.size !== global.environments.length) errors.push('Conflicting environment IDs');
  const labels = new Set(), visible = new Set(), used = new Set();
  for (const key of ['concept', 'approach', 'emotionalProgression', 'visualIdentity', 'opening', 'closing']) if (!global[key].trim()) errors.push(`Empty global direction ${key}`);
  for (const entity of global.entities) {
    for (const claim of entity.claimIds) if (!claimIds.has(claim)) errors.push(`Invalid evidence reference ${claim}`);
    if (entity.representation === 'literal' && !normal(input.narration).includes(normal(entity.kind)) && !entity.claimIds.length) warnings.push({ code: 'LITERAL_BINDING_REVIEW', entity: entity.id });
    if (!global.colourUsage.some(c => c.colour === entity.accent)) errors.push(`Global colour usage missing ${entity.accent}`);
    if (entity.label) {
      const label = normal(entity.label);
      if (labels.has(label)) errors.push(`Repeated entity label ${entity.label}`);
      labels.add(label);
      if (incompleteText(entity.label)) { warnings.push({ code: 'UNINFORMATIVE_LABEL', entity: entity.id, label: entity.label }); errors.push(`Uninformative entity label ${entity.label}`); }
    }
  }
  const captions = new Set();
  const factualText = input.narration + JSON.stringify({ claims: input.claims, sources: input.sources });
  const prose = [global.concept, global.approach, global.emotionalProgression, global.opening, global.closing, ...global.metaphors,
    ...global.entities.map(e => e.purpose), ...beats.flatMap(b => [b.meaning, b.lighting, b.transition.purpose])];
  for (const description of prose) for (const number of description.match(/\b\d+(?:[.,]\d+)*%?\b/g) ?? []) if (!factualText.includes(number)) errors.push(`Unsupported quantitative text: ${number}`);
  let cursor = 0, previous, previousSignature;
  const coverage = [];
  for (const [index, beat] of beats.entries()) {
    const start = units.findIndex(u => u.id === beat.firstUnit), end = units.findIndex(u => u.id === beat.lastUnit);
    if (start < 0 || end < start || start !== cursor) errors.push(`Missing, conflicting or out-of-order beat references at ${index + 1}`);
    cursor = end + 1;
    if (!environments.has(beat.environmentId)) errors.push(`Invalid environment reference ${beat.environmentId}`);
    const refs = [...beat.focus, ...beat.supporting, ...beat.operations.flatMap(op => [...op.subjects, ...(op.target ? [op.target] : [])])];
    for (const ref of refs) if (!ids.has(ref)) errors.push(`Invalid asset/entity reference ${ref}`);
    for (const op of beat.operations) {
      for (const ref of [...op.subjects, ...(op.target ? [op.target] : [])]) { visible.add(ref); used.add(ref); }
      if (!['connect', 'transfer', 'approach', 'carry', 'help', 'climb'].includes(op.verb) && op.target) errors.push(`Unexpected target for ${op.verb}`);
    }
    if (new Set(beat.focus).size !== beat.focus.length || beat.focus.length > 2) warnings.push({ code: 'WEAK_FOCAL_HIERARCHY', beat: index + 1 });
    for (const ref of [...beat.focus, ...beat.supporting]) {
      if (!visible.has(ref) && ids.has(ref)) warnings.push({ category: 'resolved', code: 'REQUESTED_ENTITY_INTRODUCTION', beat: index + 1, entity: ref });
      visible.add(ref); used.add(ref);
    }
    for (const claim of beat.claimIds) if (!claimIds.has(claim)) errors.push(`Invalid evidence reference ${claim}`);
    for (const source of beat.sourceIds) if (!sourceIds.has(source)) errors.push(`Invalid evidence reference ${source}`);
    if (beat.representation === 'narration-literal' && !beat.claimIds.length) warnings.push({ code: 'MISSING_FACTUAL_BINDING', beat: index + 1 });
    const span = start >= 0 && end >= start ? input.narration.slice(units[start].charStart, units[end].charEnd) : '';
    if (normal(input.narration).includes(normal(beat.meaning)) && !normal(span).includes(normal(beat.meaning))) warnings.push({ code: 'PURPOSE_FROM_OTHER_NARRATION_SPAN', beat: index + 1 });
    if (beat.representation === 'narration-literal' && beat.operations.some(op => ['connect', 'transfer'].includes(op.verb))) warnings.push({ code: 'LITERAL_RELATIONSHIP_REVIEW', beat: index + 1, message: 'Verify this is a supported literal connection; symbolic relationships must be identified as illustrative metaphors.' });
    if (beat.caption && !normal(span).includes(normal(beat.caption))) errors.push(`Caption must quote its relevant narration span at beat ${index + 1}`);
    if (beat.caption && start >= 0 && end >= start && !captionChoices(units.slice(start, end + 1), global.entities).includes(beat.caption)) warnings.push({ code: 'INCOMPLETE_CAPTION', beat: index + 1, caption: beat.caption, message: 'Use a complete short narration unit, a named subject, or no caption; arbitrary word windows can truncate meaning.' });
    if (beat.caption && captions.has(normal(beat.caption))) warnings.push({ code: 'REPEATED_CAPTION', beat: index + 1 });
    if (beat.caption) captions.add(normal(beat.caption));
    const emptyIntent = ['meaning', 'lighting'].filter(key => !beat[key].trim());
    if (!beat.transition.purpose.trim()) emptyIntent.push('transition.purpose');
    if (emptyIntent.length) errors.push(`Empty visual intent at beat ${index + 1}: supply ${emptyIntent.join(', ')}`);
    if (tokens(beat.meaning).length < 3) errors.push(`Beat ${index + 1}: visual purpose must explain the narration development in a sentence, not name an object or operation`);
    if (previous) {
      const shared = beat.focus.filter(ref => previous.focus.includes(ref));
      if ((beat.continuity === 'match' || beat.transition.kind === 'match') && (!shared.length || !shared.includes(beat.transition.anchor))) errors.push(`Unresolved match transition at beat ${index + 1}: previous focus is ${previous.focus.join(',')}, current focus is ${beat.focus.join(',')}; both focus lists and transition.anchor must share an ID. Otherwise set BOTH continuity and transition.kind to continue, anchor empty.`);
      if (beat.transition.kind === 'continue' && previous.environmentId !== beat.environmentId) errors.push(`Continue transition conflicts with environment at beat ${index + 1}`);
      if (beat.transition.kind === 'continue' && !shared.length) warnings.push({ code: 'WEAK_CONTINUITY', beat: index + 1 });
      if (previous.environmentId !== beat.environmentId && environments.get(previous.environmentId)?.kind === environments.get(beat.environmentId)?.kind) capabilityGaps.push('Distinct environment identities need an environment transition adapter');
    } else if (beat.transition.kind === 'match' || beat.continuity === 'match') errors.push('Opening cannot match a nonexistent previous beat');
    if (beat.transition.anchor && !ids.has(beat.transition.anchor)) errors.push(`Unknown transition anchor ${beat.transition.anchor}`);
    if (beat.transition.kind === 'cut') capabilityGaps.push(`Beat ${index + 1}: explicit cut is not implemented by the common-world compiler`);
    if (start >= 0 && end >= start) {
      const from = units[start].startFrame, to = units[end].endFrame;
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to <= from || to > Math.ceil(duration * 30)) errors.push(`Invalid timing boundaries at beat ${index + 1}`);
      coverage.push({ id: `visual-${index + 1}`, firstUnit: beat.firstUnit, lastUnit: beat.lastUnit, charStart: units[start].charStart, charEnd: units[end].charEnd, startFrame: from, endFrame: to, narration: span, timingQuality: units[start].timingQuality });
      if (to - from > 300 && !beat.operations.every(op => op.verb === 'hold')) warnings.push({ code: 'PROLONGED_DEVELOPMENT', beat: index + 1 });
      if (end > start && beat.operations.every(op => op.verb === 'hold')) warnings.push({ code: 'INTENTIONAL_HOLD_REVIEW', beat: index + 1 });
    }
    const signature = JSON.stringify([beat.focus, beat.camera, beat.operations.map(op => [op.verb, op.subjects, op.target])]);
    if (signature === previousSignature) warnings.push({ code: 'REPETITIVE_STAGING', beat: index + 1 });
    if (signature === previousSignature && beat.operations.every(op => op.verb === 'hold') && !/\b(wait|waiting|pause|paused|quiet|silence|still|reflection|reflect|watched|watching|attention|listen\w*|observ\w*|consider\w*)\b/i.test(span)) errors.push(`Beat ${index + 1}: repeated static hold does not develop this new narration. Choose a meaningful supported action or a different focal composition; justify holds only for narrated stillness, attention or reflection`);
    if (new Set(refs).size > 5) warnings.push({ code: 'VISUAL_CLUTTER', beat: index + 1 });
    previous = beat; previousSignature = signature;
  }
  if (!partial && cursor !== units.length) errors.push('Incomplete narration coverage');
  if (!units.length || units[0].startFrame !== 0 || units.at(-1).endFrame !== Math.ceil(duration * 30)) errors.push('Invalid narration timing extent');
  for (let i = 0; i < units.length; i++) if (units[i].endFrame <= units[i].startFrame || (i && units[i].startFrame !== units[i - 1].endFrame)) errors.push('Invalid narration unit boundaries');
  if (!partial) for (const id of ids) if (!used.has(id)) warnings.push({ code: 'UNUSED_ENTITY', entity: id });
  warnings.push(...editorialDiagnostics(direction, coverage, input));
  let legacyDirection, resolved, motion;
  if (!errors.length) {
    legacyDirection = lowerFullLength(direction, units, input.narration);
    const semantic = inspectDirection(legacyDirection, input.narration);
    errors.push(...semantic.errors); warnings.push(...semantic.warnings); capabilityGaps.push(...semantic.capabilityGaps);
    if (!errors.length && !capabilityGaps.length) {
      try {
        // A synthetic prefix duration must ceil back to its exact frame count.
        // Some frame/30 * 30 values round upward (1932 -> 1932.0000000000002).
        const prefixEnd = coverage.at(-1).endFrame;
        const compileDuration = partial && prefixEnd < Math.ceil(duration * 30) ? (prefixEnd - .000001) / 30 : duration;
        resolved = compileDirection(legacyDirection, { script: input.narration, timing, duration: compileDuration, aspectRatio: input.aspectRatio, cameraIntent: true });
        motion = inspectMotion(resolved);
        errors.push(...motion.errors.map(e => `Compiler: ${JSON.stringify(e)}`)); warnings.push(...motion.warnings);
        for (let i = 0; i < coverage.length; i++) if (resolved.beats[i].startFrame !== coverage[i].startFrame || resolved.beats[i].endFrame !== coverage[i].endFrame) errors.push(`Compiler timing differs from narration span at beat ${i + 1}`);
      } catch (ex) { errors.push(ex.message); }
    }
  }
  warnings.push({ code: 'EDITORIAL_FACTUAL_REVIEW_REQUIRED', message: 'Structured references do not verify semantic truth, motivations or causation; illustrative metaphors are not factual evidence.' });
  warnings.push({ code: 'LIGHTING_INTENT_ONLY', message: 'Detailed lighting intent is retained for review; current compiler resolves lighting through existing intensity and illuminate operations.' });
  return { errors: [...new Set(errors)], warnings, capabilityGaps: [...new Set(capabilityGaps)], coverage,
    narrationCoverageComplete: !partial && cursor === units.length && !errors.some(e => /coverage|references|timing|boundaries/.test(e)),
    compilerCompatible: Boolean(resolved) && !errors.length && !capabilityGaps.length,
    legacyDirection, resolved, motion };
}
