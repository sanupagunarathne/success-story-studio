import { cinematicSchema } from './cinematic-schema.mjs';

export const text = (maxLength = 300) => ({ type: 'string', maxLength });
export const choice = values => ({ type: 'string', enum: values });
export const list = (items, minItems = 0, maxItems = 24) => ({ type: 'array', items, minItems, maxItems });
export const object = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const identifier = { type: 'string', pattern: '^[a-z][a-z0-9-]{0,39}$' };

// Version 2 stays frozen. Version 3 extends the semantic vocabulary, never accepts code.
export const productionDirectionSchema = structuredClone(cinematicSchema);
const entities = productionDirectionSchema.properties.entities;
entities.maxItems = 20;
entities.items.properties.kind.enum.push('procedural');
entities.items.properties.assetId = text(40);
entities.items.required.push('assetId');
const scenes = productionDirectionSchema.properties.scenes;
scenes.maxItems = 24;
scenes.items.properties.environment.enum.push('outdoors', 'studio');
scenes.items.properties.anchor = text(40);
scenes.items.required.push('anchor');
scenes.items.properties.beats.items.properties.operations.items.properties.verb.enum.push('operate');

export const globalSchema = object({
  understanding: text(400), metaphor: text(400), emotionalArc: text(300),
  openingHook: text(250), resolution: text(250), visualLanguage: text(300),
  entities: entities,
  groups: list(object({ firstBeat: identifier, intent: text(220),
    environment: scenes.items.properties.environment, anchor: text(40) }), 1, 24),
  unsupported: list(text(), 0, 12),
});
globalSchema.properties.entities = structuredClone(entities);
delete globalSchema.properties.entities.items.properties.assetId;
globalSchema.properties.entities.items.required = globalSchema.properties.entities.items.required.filter(k => k !== 'assetId');
// Open semantic object names are lowered to an existing exact catalogue kind or
// a constrained procedural asset. A small model need not misuse a nearby icon.
globalSchema.properties.entities.items.properties.kind = { type:'string',pattern:'^[a-z][a-z0-9-]{0,39}$',maxLength:40 };
export const sceneSchema = scenes.items;

export const primitiveSchema = object({
  id: identifier, part: identifier,
  kind: choice(['rect', 'ellipse', 'line', 'polygon', 'path']),
  // All coordinates are local, in a bounded 400-unit view box. No raw SVG strings.
  values: list({ type: 'number', minimum: -200, maximum: 400 }, 0, 24),
  commands: list(object({ op: choice(['M', 'L', 'Q', 'C', 'Z']), values: list({ type: 'number', minimum: -200, maximum: 200 }, 0, 6) }), 0, 48),
  fill: choice(['none', 'ink', 'surface', 'accent']), stroke: choice(['none', 'ink', 'accent']),
  width: { type: 'number', minimum: 1, maximum: 12 },
});
export const assetSchema = object({
  id: identifier, meaning: text(200),
  parts: list(object({ id: identifier, purpose: text(120) }), 1, 12),
  shapes: list(primitiveSchema, 1, 64),
  anchors: list(object({ id: identifier, part: identifier,
    x: { type: 'number', minimum: -200, maximum: 200 }, y: { type: 'number', minimum: -200, maximum: 200 } }), 0, 16),
});

export const productionVersion = '3.0.0';
export const promptVersion = '3.0.0';
