# Phase 4B implementation and review report

Implemented locally on `hyperframes-engine` after plan approval. No commit,
push, merge, publication, new language model, paid API or large dependency was
introduced. Existing uncommitted Phase 4 work was preserved. The Phase 4 proof
MP4's SHA-256 still matches its original verification report. Legacy source and
artwork under `src/` and `assets/` were not changed.

## Delivered demonstrations

All exports are H.264, 1080×1920, 30fps, with stereo 48kHz AAC narration.

| Study | Direction | Duration | Frames | File size | Render wall time |
| --- | --- | ---: | ---: | ---: | ---: |
| [A: A shared path](../examples/phase4b/a-shared-path/a-shared-path.mp4) | Hand directed | 13.100s | 393 | 2,732,912 bytes | 90.608s |
| [B: Light takes shape](../examples/phase4b/b-light-takes-shape/b-light-takes-shape.mp4) | Hand directed | 14.500s | 435 | 5,205,611 bytes | 99.600s |
| [C: Feedback](../examples/phase4b/c-feedback/c-feedback.mp4) | Actual local Gemma direction | 13.933s | 418 | 6,067,165 bytes | 105.383s |

A uses articulated characters, carrying, coordinated crouched placement, hand
anchors, a recognisable plank, a gap and a continuing shared environment.
B uses part-addressable lamp artwork, perspective outlines, disassembly,
reassembly, target-based framing and illumination of a work object.
C combines a lamp, path, gear, bulb and information node with labelled
relationships, attached connections, transfer markers and persistent identity.
It is visibly less editorially coherent than the hand-directed studies.

Each project includes `creative-direction.json`, `resolved-plan.json`, editable
`index.html`, bundled editable adapter code, local assets, `DESIGN.md`, the
original narration, provenance and review evidence. See the
[review package](../examples/phase4b/README.md). MP4s and WAVs remain Git-ignored;
these are local deliverables, not uploaded links.

## Reference study

Inspected the four WhatsApp clips supplied in `C:/Users/Sanupa/Downloads/mp4`,
plus the three older Studio exports, Phase 4 proof frames, original Gemma plan,
adapter, catalogue, implementation reports and reusable artwork modules.
Four-second contact sheets and closer before/centre/after samples informed the
work. The analysis distinguishes measured formats/timestamps from visual
interpretation. It does not verify the references' claims or narration alignment.

The [reference analysis](phase-4b-reference-analysis.md) records the composition,
character, typography, lighting, object, camera and transition observations, and
the official registry review. Extracted frames remain separate review material
under `.cache/phase4b-reference-review/`. No reference asset is used by a new MP4.

## Architecture and capability changes

The new v2 semantic direction contract separates creative intent from detailed
execution. Gemma chooses understanding, metaphor, entities, meaningful actions,
attention, intensity and continuity. Deterministic helpers resolve placements,
bounds, choreography, timing, lighting and framing. Scene groups can contain
multiple narration-cued beats; no creative scene/beat quota is imposed.

The native adapter remains HTML/SVG/CSS/GSAP on HyperFrames **0.10.2**, using
the existing GSAP **3.15.0**, fonts and esbuild installation. GSAP owns all
interpolation and time. Its update callback applies rig/part state and dependent
attachment geometry; there is no new renderer, playback clock or animation loop.

Reusable capabilities include radial pools and spotlights, semantic light
intensity, depth ordering and background parallax, contact shadows, restrained
floor reflections, deterministic atmospheric marks, part-addressable wireframe
lamp/plank objects, gap/path/stairs/door artwork, the existing character rig,
multiple actors, explicit hand anchors, assembly/disassembly, supported faceted
transformations, attached curved connectors, transfer particles, bound charts
and timelines, short kinetic captions, attached screen-space labels, analytic
target framing and persistent common-world object continuity. These are
composable entities/operations, not a set of complete scene templates.

`POST /cinematic-plan` is additive. It uses existing bearer authentication,
request limits and the shared production slot. `/tts` and `/visual-plan` retain
their contracts. Existing n8n workflows and live listener processes were not
modified or restarted. There is no automatic rendering or publishing endpoint.
See [architecture and reproduction commands](phase-4b-architecture.md).

## Actual Gemma generation and provenance

C used the existing `gemma3:4b` Q4_K_M model with digest
`68ceab7e468a31c988b44d5a4984a0e21f58c4f7158c6ce29c1804babac38df7`.
The successful attempt used one call, no repair, 1,458 prompt tokens and 814
output tokens. Ollama reported **88.823s** execution, including **6.194s** model
loading; application elapsed time was **88.959s**. Prompt version is `2.0.1`.

The first attempt and its single bounded repair were rejected for invented
labels, missing connector targets and unbound quantitative graphics. They used
**205.871s** of Ollama execution across two calls. Across development, the three
calls therefore total approximately **294.694s** of model execution. This is
accumulated stage time, not a single end-to-end benchmark. Rejected outputs are
retained under C's `generation/` folder.

The successful contract constrains labels to narration words and excludes
quantitative assets when trusted bindings are absent. It does not prescribe a
scene, metaphor, object sequence or fixed beat count. The source Gemma direction
was not manually rewritten. Browser verification confirms that its direction
hash matches the compiled plan. Prompts, the exact model schema, raw model result,
semantic direction, resolved plan and source/runtime hashes are retained.

Subsequent iterations changed shared compiler/artwork/label helpers and
recompiled the same model output. Geometry and label-placement adjustments are
recorded as resolved diagnostics. Rendering did not trigger more model calls.
Gemma stays resident only across the bounded repair and is explicitly unloaded
before browser rendering.

## Audio and local performance

All scripts are original, simple conceptual tests. They do not depend on
historical, financial or other disputed factual claims. Narration uses local
Kokoro at speed 0.95; A/C use `af_nova`, B uses `am_adam`.

| Stage | A | B | C |
| --- | ---: | ---: | ---: |
| Original WAV duration | 13.077s | 14.485s | 13.931s |
| TTS wall time | 21.882s | 27.786s | 25.924s |
| Native tiny.en transcription + normalisation | 2.500s | 2.556s | 2.576s |
| Latest native source/bundle compilation | 0.051s | 0.039s | 0.024s |
| Final full native check | 11.478s | 11.054s | 17.807s |
| Render wall time, one worker, looks quality | 90.608s | 99.600s | 105.383s |

Compilation measurements use existing asset/model caches and exclude narration,
transcription, model generation and rendering. Rendering was sequential, after
Gemma unloaded. The first shorter narration takes measured 10–11 seconds and were
replaced with expanded original scripts to meet the requested duration range;
those development takes remain in their production jobs.

Whisper achieved **0% lexical WER** against all three stored scripts. This is
lexical agreement, not forced alignment or timestamp ground truth. Normalisation
still reports short/interpolated word spans. The native audio remains intact,
with only the final video duration rounded up to the 30fps grid.

Decoded MP4 narration correlation against the unchanged WAV is **0.9999681**,
**0.9999736**, and **0.9999593**, respectively, each with **0ms measured lag**
within a ±100ms search. This verifies media placement; no listening test or
phonetic boundary annotation is claimed.

## Resource measurements

Hardware capture reported NVIDIA RTX 2050 through ANGLE/Direct3D11.

| Measurement | Observed value |
| --- | ---: |
| GPU total memory | 4,096 MiB |
| Gemma maximum reported resident model size | 3,494,096,402 bytes |
| Gemma maximum reported VRAM allocation, 44 samples | 1,608,211,496 bytes, approximately 1.50 GiB |
| Planner Node peak RSS reported | 75,943,936 bytes |
| Render whole-device VRAM peaks, A/B/C | 1,148 / 1,015 / 1,186 MiB |
| Render starting whole-device VRAM baseline | 586 MiB |
| Maximum sampled combined headless-Chrome working sets, A/B/C | 767.7 / 1,196.3 / 829.8 MiB |
| Maximum sampled combined FFmpeg working sets, A/B/C | 642.7 / 618.9 / 615.3 MiB |

GPU readings include existing desktop applications. Process samples combine
matching names and can include other HyperFrames processes. Sampling is not a
continuous or isolated whole-system memory audit. Model size, process working
sets, GPU memory and peaks at different times overlap and must not be added.
Exact samples and caveats are retained in `review/render.json` and
[`performance-summary.json`](../examples/phase4b/performance-summary.json).

## Validation and inspected evidence

**56 automated tests pass**: the original 43 plus 13 cinematic tests. The new
tests cover semantic compilation, cue anchoring, invalid/unsupported directions,
missing labels, invented copy, trusted binding requirements, no-ops, static
camera movement, conflicting tracks, legacy plan diagnostics, framing, hand
reach, model-output preservation/cache reuse, stale jobs, endpoint authentication
and shared concurrency. JUnit output is included in the review package.

All three full `npm run check` invocations pass. Each has zero runtime, layout,
motion, contrast, craft and audio errors/warnings. There are **7/7/8 reviewed lint
warnings**, respectively: nested composition structure and timeline density.
The continuous world and timed caption clips intentionally share one native
composition so their anchors remain editable together. These are authoring
warnings, not evidence that subjective quality is solved.

Native snapshots were inspected at beat entrances and midpoints. Frames decoded
from the actual MP4s were also inspected. FFprobe confirms dimensions, rate,
frame counts and audio; FFmpeg fully decodes every export without error.
Read-only browser probes confirm no JavaScript errors, identical resolved states
after backward seeking, and connector endpoints changing/restoring when their
source moves. Essential focal geometry stays in frame at sampled beat midpoints.
Atmospheric and reflection overflow is intentional and audited separately from
focal bounds. Metadata and labels were moved into portrait safe regions.

Validation reports distinguish measured defects, resolved geometry adjustments,
heuristic warnings and editorial judgments. They do not use a numeric aesthetic
score to imply quality or factual approval.

## Remaining limitations and honest editorial assessment

- C remains weaker than A/B. It proposes three unused entities, repeats the
  label “An idea” on distinct symbols, gives two weak match-focus proposals,
  requests an already-framed final camera move, and makes a gear a small focal
  subject during an intentional hold. These are retained diagnostics, not
  silently repaired creative choices. Its label leaders can still feel crowded.
- Automatic recognisability and metaphor judgment remain heuristic/editorial.
  Native checks passing does not establish clear storytelling or cinematic
  quality. No new user rating is claimed.
- Common-world identity and continuous reframing are supported. Arbitrary
  cross-environment matched seams, unrestricted SVG/mesh morphs and general room
  synthesis are not. A complete environment change fails explicitly.
- Characters support the adapted standing/carry/placement choreography and
  explicit hand anchors. Planted-foot approach/climbing is still an explicit
  native capability gap. Independent stairs/path/door artwork is available.
- Perspective, reflections, light pools and yaw are lightweight SVG/2.5D
  approximations, not physically correct 3D rendering, ray tracing or physics.
- Quantitative graphics require explicit original fictional test bindings at
  the local compiler boundary. Trusted factual-review ingestion is still absent;
  the HTTP planner cannot invent numeric chart data.
- Portrait output was visually validated. Landscape output needs a separate
  editorial pass. Long-form planning has not been benchmarked with the compact
  single-call v2 contract.
- There is no final subtitle system, soundtrack/sound-design pipeline, automatic
  publication approval, live n8n deployment or publishing. These studies remain
  development output requiring editorial review.

The meaningful gain is a reusable semantic-to-native composition layer with
recognisable artwork, interaction anchors, connected motion and visible quality
diagnostics. Fully autonomous creative direction remains unfinished rather than
being inferred from JSON validity.
