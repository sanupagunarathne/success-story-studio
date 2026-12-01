// Semantic instructions contain no pixel coordinates, easing curves or keyframes.
const text = (maxLength = 400) => ({ type: 'string', maxLength });
const choice = values => ({ type: 'string', enum: values });
const list = (items, minItems = 0, maxItems = 24) => ({ type: 'array', items, minItems, maxItems });
const object = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const id = { type: 'string', pattern: '^[a-z][a-z0-9-]{0,39}$' };
export const kinds = ['actor', 'lamp', 'plank', 'gap', 'stairs', 'door', 'path', 'bulb', 'gear', 'phone', 'chip', 'node', 'chart', 'timeline'];
export const verbs = ['introduce', 'approach', 'carry', 'help', 'assemble', 'disassemble', 'illuminate', 'connect', 'transfer', 'refine', 'transform', 'climb', 'open', 'compare', 'hold'];
export const cinematicSchema = object({
  understanding: text(700), metaphor: text(700), emotionalArc: text(400),
  entities: list(object({ id, kind: choice(kinds), label: text(40), purpose: text(),
    placement: choice(['left', 'right', 'center', 'upper-left', 'upper-right', 'lower-left', 'lower-right', 'above', 'below']),
    prominence: choice(['hero', 'supporting', 'small']), depth: choice(['foreground', 'midground', 'background']),
    treatment: choice(['solid', 'outline', 'wireframe']), accent: choice(['white', 'grey', 'red', 'gold', 'green', 'blue']) }), 1, 12),
  scenes: list(object({ id, intent: text(), environment: choice(['stage', 'workshop', 'conceptual']),
    beats: list(object({ cue: text(120), meaning: text(), focus: list(id, 1, 6),
      operations: list(object({ verb: choice(verbs), subjects: list(id, 1, 6), target: text(40) }), 1, 5),
      caption: text(70), camera: choice(['hold', 'establish', 'detail', 'follow', 'reveal']),
      intensity: { type: 'number', minimum: 0, maximum: 1 },
      continuity: choice(['continue', 'match']), negativeSpaceReason: text(160) }), 1, 24) }), 1, 12),
  unsupported: list(text(), 0, 12),
});

export const cinematicCatalog = {
  version: '2.0.0', contract: 'semantic direction -> deterministic choreography -> native HyperFrames 0.10.2',
  kinds, verbs,
  reuse: ['src/character.js rig and pose solver', 'src/motion.js poses', 'src/components.js stairs and lights', 'src/visual-objects.js icons', 'src/visual-data.js chart and timeline artwork'],
  capabilities: ['radial light', 'spotlight', 'contact shadow', 'floor reflection', 'seeded atmospheric texture',
    'depth layers', 'perspective SVG', 'wireframe lamp', 'independent actors', 'anchored hand contact',
    'assembly', 'disassembly', 'attached connectors', 'information transfer', 'labelled graphs',
    'bound charts and timelines', 'kinetic typography', 'target framing', 'tracking', 'parallax', 'persistent matched identity'],
  limitations: ['No general physics or collision solver', 'No arbitrary mesh or SVG morph', 'No unrestricted 3D orbit',
    'Contact choreography is bounded by rig reach', 'Quantitative graphics require explicit trusted fixture bindings; upstream factual values stay blocked'],
};
