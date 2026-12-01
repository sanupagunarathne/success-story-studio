# Phase 4B creative direction and native composition

## Boundaries

`visual/cinematic-schema.mjs` publishes the v2 semantic contract and catalogue.
`cinematic-planner.mjs` validates the existing audio job, preserves native Whisper
timing, asks local Gemma for direction and compiles it through `cinematic.mjs`.
`cinematic-native.mjs` emits native HTML, SVG, a bundled GSAP adapter, local font
and a hard link to the unchanged narration. HyperFrames 0.10.2 owns capture,
media playback, timing and encoding. There is no additional rendering engine,
playback clock, requestAnimationFrame loop or scene-template selector.

Phase 4 v1 files, cache keys, fixtures and endpoint remain available. New v2
artifacts use their own paths. The shared Ollama caller defaults to the original
unload-after-call behaviour; v2 keeps Gemma resident only across its bounded
repair and explicitly unloads it before capture.

## Semantic contract

Gemma chooses understanding, metaphor, emotional arc, necessary entities and
relationships. Each entity has a semantic placement hint, prominence, depth,
treatment and accent. Scenes contain narration-cued visual beats; beats declare
meaning, focal entity IDs, semantic operations, caption, attention/framing mode,
intensity, continuity and the reason for reserved negative space. No coordinates,
animation curves, keyframes or invented quantitative values are model fields.

The vocabulary is composable: entities can be combined freely, operations target
IDs, and the same entity persists across beats/scenes. Demonstration directions
are examples, not templates used by generation. Character interactions are
optional. Scene and beat counts have schema safety bounds, not creative quotas.

The compiler aligns cue starts to exact lexical Whisper anchors, quantises them
to the 30fps frame grid, resolves placement and size, schedules choreography,
computes focal bounds and emits resolved GSAP tracks. Unmatched anchors fail
explicitly instead of silently acquiring claimed word precision. Later beats
can develop the same environment without replacing the scene. Persistent nodes
and a common world camera preserve matched identity across those developments.

## Capabilities and reuse

The native adapter reuses the articulated SVG rig/pose solver, existing poses,
stairs, object icons, chart and timeline artwork. New part-addressable lamp and
plank geometry, gap/path objects, labelled nodes, light pools, spotlights,
contact shadows, reflections and atmosphere can be combined independently.
Carry and placement operations use the same reusable hand anchors. Semantic
intensity adjusts a restrained light layer independently of object entrances.

GSAP interpolates resolved object state. A synchronous timeline update applies
that state to SVG limbs/parts and recomputes dependent connector geometry. It
does not advance its own time. All attachment endpoints and transfer particles
come from the same transformed entity state. Camera transforms live on one world
wrapper; a separate background layer supplies restrained parallax. Typography
stays in screen space, with native timed clips for each beat's short caption.
Object labels also use screen-space SVG text, attached to world anchors through
small leaders when repositioning is needed. Their font size does not shrink
with the camera. Label collision and portrait social-safe-area handling are
separate from world/object placement.

## Validation and factual boundaries

Structural errors and missing references block execution. Unsupported action/
asset combinations produce explicit capability gaps. Semantic validation checks
ordered narration cues, quoted captions/labels, labelled information nodes,
supported contacts and data-binding prerequisites. Motion validation measures
effective no-ops, conflicts and timing ranges. Static-camera movement instructions
are reported. Existing v1 validation now also flags state-aware no-ops, static
cameras and several editorial risks without changing v1 schema compatibility.

Text density, long unchanged beats, repetition, unused entities and unanchored
match proposals are heuristics. Object recognisability, metaphor quality,
intentional space, emotional pacing and implied claims require editorial review.
Automatic scores do not grant factual approval or publication readiness.

Quantitative artwork requires a caller-supplied, explicitly original fictional
test binding at the local compiler boundary. The HTTP planner cannot supply
these bindings and therefore cannot invent chart values. General factual chart
approval ingestion remains unsupported. Upstream evidence remains untrusted.

## Authenticated integration

`POST /cinematic-plan` accepts the same audio-bound request as `/visual-plan`.
It uses the same bearer authentication, body limits and shared production slot.
The response includes semantic direction, resolved plan, timing, model metrics,
quality diagnostics, hashes and review status, with `publicationReady: false`.
It does not render, publish, install dependencies or alter n8n. Existing TTS and
v1 responses retain their contracts. Long narration may exceed the compact v2
single-call budget; bounded failure is explicit and no alternative model is used.

The native world currently supports standing, carrying and coordinated crouched
placement, with explicit hand contact. Planted-foot approach/climbing remains a
capability gap; it is rejected rather than represented by sliding a static rig.
Stairs and paths can still be rendered as independent environment objects.
Arbitrary object comparison staging remains editorial; executable comparisons
use explicitly bound charts or timelines. Complete room synthesis, arbitrary
morphs and general physics are unsupported.

## Reproduction

With the existing `.env` and installed dependencies:

```powershell
node --env-file=.env scripts/phase4b.mjs schema
node --env-file=.env scripts/phase4b.mjs audio
node --env-file=.env scripts/phase4b.mjs build
node --env-file=.env scripts/phase4b-review.mjs check
node --env-file=.env scripts/phase4b-review.mjs snapshot
node --env-file=.env scripts/phase4b-review.mjs render
node --env-file=.env scripts/phase4b-review.mjs verify
node --env-file=.env scripts/phase4b-browser.mjs
node scripts/phase4b-summary.mjs
npm.cmd test
```

Inspect the snapshots before rendering. CLI commands use the installed version,
not npx resolution or an upgrade. Windows executables outside the workspace may
require the host's normal approval. Outputs and provenance live under
`examples/phase4b/<study>/`; MP4/audio/model caches remain Git-ignored.
