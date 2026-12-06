// One schema definition supplies the published JSON, model contract and validator.
const str = (maxLength = 600) => ({ type: 'string', maxLength });
const num = (minimum, maximum) => ({ type: 'number', minimum, maximum });
const integer = (minimum, maximum = 1000000) => ({ type: 'integer', minimum, maximum });
const list = (items, maxItems = 32, minItems = 0) => ({ type: 'array', items, minItems, maxItems });
const choice = values => ({ type: 'string', enum: values });
const obj = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const palette = ['black', 'white', 'grey', 'red', 'green', 'gold', 'blue'];
const point = obj({ x: num(0, 1), y: num(0, 1) });
export const objectSchema = obj({
  id: { type: 'string', pattern: '^[a-z][a-z0-9-]{0,39}$' }, assetId: str(80),
  purpose: str(), role: choice(['metaphor', 'information', 'character', 'decoration']),
  x: num(0, 1), y: num(0, 1), width: num(.01, 1), height: num(.01, 1),
  layer: integer(0, 30), color: choice(palette), text: str(120), claimIds: list(str(80), 16),
  linkFrom: str(40), linkTo: str(40),
});
const actionFields = { target: str(40), kind: choice(['reveal', 'move', 'scale', 'rotate', 'connect', 'assemble', 'pulse', 'pose', 'transform']),
  x: num(0, 1), y: num(0, 1), value: num(-360, 360), ease: choice(['none', 'power2.inOut', 'power3.out', 'sine.inOut']), purpose: str() };
const cameraFields = { from: point, to: point, fromZoom: num(.7, 2), toZoom: num(.7, 2), purpose: str() };
const transition = obj({ kind: choice(['match', 'iris', 'wipe', 'dip']), anchorOut: str(40), anchorIn: str(40), purpose: str(), frames: integer(1, 30) });
const sceneFields = { id: { type: 'string', pattern: '^[a-z][a-z0-9-]{0,39}$' }, beatIds: list(str(40), 20, 1), purpose: str(), emotion: str(80),
  intensity: num(0, 1), hierarchy: str(), spatialLogic: str(), continuity: str(),
  background: choice(['black', 'white']), techniques: list(str(60), 12, 1),
  objects: list(objectSchema, 12, 1), capabilityGaps: list(str(), 12), transition };
export const modelSceneSchema = obj({ ...sceneFields,
  actions: list(obj({ ...actionFields, begin: num(0, .99), end: num(.01, 1) }), 24),
  camera: obj({ ...cameraFields, begin: num(0, .99), end: num(.01, 1) }),
});
export const directionSchema = obj({ direction: str(1600), warnings: list(str(), 12),
  groups: list(obj({ firstBeat: str(40), purpose: str(), emotion: str(80), intensity: num(0, 1) }), 24, 1) });
export const batchSchema = obj({ scenes: list(modelSceneSchema, 3, 1) });
export const planSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'urn:success-story-studio:visual-plan:1.0.0', title: 'Success Story Studio visual plan',
  ...obj({
    schemaVersion: { const: '1.0.0' }, catalogVersion: { const: '1.0.0' },
    source: obj({ jobId: str(36), topic: str(200), scriptSha256: str(64), audioSha256: str(64), evidenceSha256: str(64),
      inputSha256: str(64), audioDurationSeconds: num(.001, 7200), language: { const: 'en' } }),
    format: obj({ width: integer(1, 4096), height: integer(1, 4096), fps: { const: 30 }, aspectRatio: choice(['9:16', '16:9']),
      totalFrames: integer(1), coordinates: { const: 'normalized-canvas' }, actionSafeInset: num(0, .2), titleSafeInset: num(0, .3) }),
    review: obj({ narrationStatus: { const: 'requires-manual-review' }, visualStatus: { const: 'requires-manual-review' },
      publicationReady: { const: false }, developmentOnly: { const: true }, upstreamNarrationMode: str(100), upstreamAiReviewPassed: { type: 'boolean' },
      upstreamManualFactReviewRequired: { type: 'boolean' }, upstreamStatus: str(100), blockers: list(str(), 100) }),
    timing: obj({ method: choice(['native-whisper-tiny.en', 'imported', 'estimated']), granularity: choice(['word', 'phrase', 'estimated']),
      transcriptSha256: str(64), wordErrorRate: num(0, 10), exactMatchRatio: num(0, 1), qualityWarnings: list(str(), 100),
      entries: list(obj({ text: str(2000), start: num(0, 7200), end: num(0, 7200) }), 10000, 1) }),
    evidence: obj({ claimIds: list(str(80), 200), sourceIds: list(str(80), 200), packetPath: str(100),
      status: { const: 'unreviewed-upstream-data' } }),
    direction: str(1600), beats: list(obj({ id: str(40), text: str(12000), charStart: integer(0, 12000), charEnd: integer(1, 12000),
      startFrame: integer(0), endFrame: integer(1), timingQuality: choice(['matched', 'interpolated', 'estimated']) }), 100, 1),
    scenes: list(obj({ ...sceneFields, startFrame: integer(0), endFrame: integer(1),
      actions: list(obj({ ...actionFields, startFrame: integer(0), endFrame: integer(1) }), 24),
      camera: obj({ ...cameraFields, startFrame: integer(0), endFrame: integer(1) }) }), 100, 1),
    generation: obj({ kind: choice(['local-gemma', 'hand-directed-fixture']), model: str(80), modelDigest: str(100), promptVersion: { const: '1.0.0' }, contextLength: integer(1024, 32768),
      elapsedSeconds: num(0, 86400), calls: integer(0, 100), repairCalls: integer(0, 100), resumedScenes: integer(0, 100), nodePeakRssBytes: integer(0, 1e12),
      ollama: str(20000) }),
    validation: obj({ errors: list(str(), 200), warnings: list(str(), 200), capabilityGaps: list(str(), 200), nativeAdapterReady: { type: 'boolean' } }),
  }),
};

// Deliberately supports only the keywords used by our schema, not arbitrary schemas.
export function schemaErrors(value, schema, path = '$') {
  const errors = [];
  const error = message => errors.push(`${path}: ${message}`);
  if (schema.oneOf && schema.oneOf.filter(option => schemaErrors(value, option, path).length === 0).length !== 1) error('expected exactly one supported variant');
  if ('const' in schema && value !== schema.const) error('incorrect constant');
  if (schema.enum && !schema.enum.includes(value)) error('not an allowed value');
  if (schema.type) {
    const correct = schema.type === 'object' ? value !== null && typeof value === 'object' && !Array.isArray(value)
      : schema.type === 'array' ? Array.isArray(value) : schema.type === 'integer' ? Number.isSafeInteger(value)
        : schema.type === 'number' ? typeof value === 'number' && Number.isFinite(value) : typeof value === schema.type;
    if (!correct) { error(`expected ${schema.type}`); return errors; }
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) error('below minimum');
    if (schema.maximum !== undefined && value > schema.maximum) error('above maximum');
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) error('text too short');
    if (schema.maxLength !== undefined && value.length > schema.maxLength) error('text too long');
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) error('invalid identifier');
  }
  if (Array.isArray(value)) {
    if (value.length < schema.minItems || value.length > schema.maxItems) error('invalid array length');
    if (schema.items) value.forEach((item, i) => errors.push(...schemaErrors(item, schema.items, `${path}[${i}]`)));
  } else if (value && typeof value === 'object') {
    for (const key of schema.required || []) if (!Object.hasOwn(value, key)) error(`missing ${key}`);
    for (const key of Object.keys(value)) {
      if (schema.properties && Object.hasOwn(schema.properties, key)) errors.push(...schemaErrors(value[key], schema.properties[key], `${path}.${key}`));
      else if (schema.additionalProperties === false) error(`unknown property ${key}`);
    }
  }
  return errors;
}
