import { incompleteText } from './full-length-editorial.mjs';
import { kinds } from './cinematic-schema.mjs';
// Narrow the model's grammar to the existing Phase 4B executable vocabulary.
// This selects legal instructions, never the story, staging or focal subjects.
export function operationContext(beats, entities) {
  return entities.map(entity => {
    let illuminated = false, opened = false, lastPartsOperation = '';
    for (const beat of beats) for (const operation of beat.operations) if (operation.subjects.includes(entity.id)) {
      if (operation.verb === 'illuminate') illuminated = true;
      if (operation.verb === 'open') opened = true;
      if (['assemble', 'disassemble', 'transform'].includes(operation.verb)) lastPartsOperation = operation.verb;
    }
    return { id: entity.id, illuminated, opened, lastPartsOperation };
  });
}

export function operationSchema(entities, history = []) {
  const variants = [], ids = entities.map(e => e.id);
  function add(verbs, subjects, target = '') {
    if (!subjects.length) return;
    variants.push({ type: 'object', properties: {
      verb: { type: 'string', enum: verbs },
      subjects: { type: 'array', items: { type: 'string', enum: subjects }, minItems: 1, maxItems: Math.min(3, subjects.length) },
      target: { type: 'string', enum: [target] },
    }, required: ['verb', 'subjects', 'target'], additionalProperties: false });
  }
  const ofKind = kinds => entities.filter(e => kinds.includes(e.kind)).map(e => e.id);
  add(['introduce', 'hold'], ids);
  add(['assemble'], ofKind(['lamp', 'plank', 'chip', 'gear']));
  add(['disassemble'], ofKind(['lamp', 'plank', 'chip', 'gear']).filter(id => !history.some(state => state.id === id && state.lastPartsOperation === 'disassemble')));
  add(['transform'], ofKind(['lamp', 'plank', 'chip', 'gear', 'node', 'bulb']));
  add(['illuminate'], ofKind(['lamp', 'bulb']).filter(id => !history.some(state => state.id === id && state.illuminated)));
  add(['refine'], ofKind(['node', 'plank', 'lamp', 'bulb', 'gear', 'chip', 'door', 'phone']));
  add(['open'], ofKind(['door']).filter(id => !history.some(state => state.id === id && state.opened)));
  for (const target of ids) add(['connect', 'transfer'], ids.filter(id => id !== target), target);
  for (const target of ofKind(['plank'])) add(['carry', 'help'], ofKind(['actor']), target);
  return { oneOf: variants };
}

export function captionChoices(units, entities = []) {
  const choices = new Set(['']);
  const names = new Set([...kinds, ...entities.map(entity => entity.label).filter(Boolean)].map(name => name.toLowerCase()));
  for (const unit of units) {
    const complete = unit.text.trim();
    if (complete.length <= 70 && !incompleteText(complete)) choices.add(complete);
    const clause = unit.text.split(/[,;:]/)[0].trim();
    if (clause.length <= 70 && clause.split(/\s+/).length >= 3 && !/^(in|at|by|for|after|before|during|with|on)\b/i.test(clause) && !incompleteText(clause)) choices.add(clause);
    const words = [...unit.text.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu)];
    for (let i = 0; i < words.length; i++) {
      if (names.has(words[i][0].toLowerCase()) && !incompleteText(words[i][0])) choices.add(words[i][0]);
    }
  }
  return [...choices];
}

// Enumerate legal contiguous partitions, not prewritten scene templates. Gemma
// chooses where the narration needs a development; references cannot overlap.
export function narrationPartitions(units) {
  const partitions = [];
  for (let mask = 0; mask < 2 ** (units.length - 1); mask++) {
    const spans = []; let start = 0;
    for (let i = 0; i < units.length; i++) if (i === units.length - 1 || (mask & (1 << i))) {
      spans.push(`${units[start].id}..${units[i].id}`); start = i + 1;
    }
    partitions.push(spans.join('|'));
  }
  return partitions.reverse();
}

// Couple continuity fields in the model grammar. A match preserves shared
// attention; a changed focal subject remains available through continue.
export function continuitySchema(beatSchema, previous) {
  function ordered(schema) {
    const { meaning, continuity, transition, focus, ...rest } = schema.properties;
    // Meaning comes before administrative transition prose, which can prime
    // generic purposes. Discriminate variants immediately after that one field;
    // a long ambiguous shared prefix can trap the constrained decoder in repeats.
    schema.properties = { meaning, continuity, transition, focus, ...rest };
    return schema;
  }
  const continuous = structuredClone(beatSchema);
  continuous.properties.continuity.enum = ['continue'];
  continuous.properties.transition.properties.kind.enum = ['continue'];
  continuous.properties.transition.properties.anchor.enum = [''];
  if (!previous) return ordered(continuous);
  const matched = structuredClone(beatSchema);
  matched.properties.continuity.enum = ['match'];
  matched.properties.transition.properties.kind.enum = ['match'];
  matched.properties.transition.properties.anchor.enum = previous.focus;
  matched.properties.focus.items.enum = previous.focus;
  return { oneOf: [ordered(continuous), ordered(matched)] };
}
