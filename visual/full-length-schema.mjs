import { cinematicSchema } from './cinematic-schema.mjs';

const text = (maxLength = 240) => ({ type: 'string', maxLength });
const choice = values => ({ type: 'string', enum: values });
const list = (items, minItems = 0, maxItems = 24) => ({ type: 'array', items, minItems, maxItems });
const object = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const id = { type: 'string', pattern: '^[a-z][a-z0-9-]{0,39}$' };
export const fullLengthVersion = '2.1.0';
export const fullLengthPromptVersion = '5.1b.7';
const entity = structuredClone(cinematicSchema.properties.entities.items);
entity.properties.representation = choice(['literal', 'illustrative-metaphor']);
entity.properties.claimIds = list(text(80), 0, 16);
entity.required.push('representation', 'claimIds');
export const globalDirectionSchema = object({
  concept: text(400), approach: text(400), emotionalProgression: text(400),
  visualIdentity: text(300), colourUsage: list(object({ colour: choice(['white', 'grey', 'red', 'gold', 'green', 'blue']), meaning: text(120) }), 1, 6),
  entities: list(entity, 1, 10),
  environments: list(object({ id, kind: choice(['stage', 'workshop', 'conceptual']), purpose: text(160) }), 1, 6),
  metaphors: list(text(200), 0, 6), continuityRequirements: list(text(160), 1, 6),
  opening: text(240), closing: text(240), unsupported: list(text(240), 0, 12),
});
const beat = structuredClone(cinematicSchema.properties.scenes.items.properties.beats.items);
// Cues and absolute timing are resolved from immutable narration units, not AI timestamps.
delete beat.properties.cue;
beat.required = beat.required.filter(key => key !== 'cue');
Object.assign(beat.properties, {
  firstUnit: id, lastUnit: id, environmentId: id, supporting: list(id, 0, 6),
  lighting: text(160), representation: choice(['illustrative-metaphor', 'narration-literal']),
  claimIds: list(text(80), 0, 16), sourceIds: list(text(80), 0, 16),
  transition: object({ kind: choice(['continue', 'match', 'cut']), anchor: text(40), purpose: text(160) }),
});
beat.required = Object.keys(beat.properties);
export const beatBatchSchema = object({ beats: list(beat, 1, 24) });
export const fullLengthDirectionSchema = object({
  schemaVersion: { const: fullLengthVersion }, global: globalDirectionSchema,
  beats: list(beat, 1, 100),
});
