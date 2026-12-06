# Phase 5 architecture review and controlled planning experiment

Reviewed on `hyperframes-engine`, based on checkpoint `2e57204` and its existing
uncommitted work. No production source, dependency, model, workflow or previous
artifact was changed. No production planning job, render or publication was run.

**Recommendation:** retain the existing deterministic execution backend and
investigate a smaller upstream creative contract. Do not implement a replacement
architecture yet. The proposed responsibility split is supported by code review,
but **this review did not obtain a valid model comparison**: I introduced a schema
aliasing error in the experiment harness. The experiment stopped after one
request, with all evidence preserved and no prompt repair or rerun.

## 1. Current implementation inventory

“Implemented” means a code path exists. “Tested” distinguishes deterministic/unit
tests from mocked orchestration. “Demonstrated” requires retained output evidence;
a function named verification or a mocked passing video is insufficient.

| Component | Existing implementation and evidence | Assessment |
| --- | --- | --- |
| Narration/audio provenance | `visual/input.mjs`, `visual/timing.mjs`, full-length and production input checks bind narration, voice, speed, PCM duration and hashes to completed TTS jobs. | Implemented and tested; actual Kokoro/Whisper evidence exists in Phase 5.1/5.1B. |
| Narration timing | Native tiny.en alignment, exact token anchors, explicit estimated/imported timing, sentence units; `editorialUnits()` offers reliable timed clauses. | Implemented. ASR timing remains approximate, not verified phonetic alignment. Production specifically requires native timing. |
| Full-length planning | `createFullLengthCinematicPlan()` in `visual/full-length-planner.mjs`: global direction, legal range partitions, one-beat requests, bounded review/repair, stage/result caching, request/deadline limits and raw responses. | Implemented, regression-tested and exercised on real 60–90 second narration. Creative quality did not stabilize. |
| Semantic contracts | `cinematic-schema.mjs` is v2; `full-length-schema.mjs` and published v2.1 schemas add unit references, representation/evidence, global identity and editorial intent. | Implemented and snapshot-tested. These are already execution-oriented contracts, not a lightweight upstream interpretation language. |
| Validation | `full-length-validation.mjs`, `full-length-editorial.mjs`, `schema.mjs`: coverage, references, labels/captions, literal/metaphor flags, lexical semantic signals, continuity, supported operations and compiler checks. | Strong mechanical checking; semantic heuristics and advisory model review do not prove meaning or factual truth. |
| Deterministic lowering | `lowerFullLength()` creates cue-anchored v2 scenes and introduces explicitly requested identities. | Implemented and tested; it preserves AI-selected kinds/operations rather than resolving arbitrary meaningful concepts. |
| Cinematic compiler | `compileDirection()`: slots, bounds, safe-area/collision adjustments, state tracks, contacts, connectors, camera fitting and operation-specific choreography. `inspectMotion()` checks no-ops, conflicts and extents. | Existing execution engine, not missing infrastructure. The action vocabulary is constrained and its meanings matter. |
| Native compilation/runtime | `buildCinematicNative()` and `cinematic-runtime.js`: local HTML/SVG/CSS/GSAP, fonts/audio, paused seekable timelines, state/attachment updates and source hashes. | Rendered Phase 4/4B demonstrations exist. No replacement renderer is justified. |
| Procedural assets | `production-schema.mjs` defines bounded parts, primitives and anchors; `inspectAsset()` validates them and `proceduralArt()` emits SVG. | Implemented and tested for geometry/safety. Meaningful object recognisability is not established by those tests. |
| Locomotion | `sampleLocomotion()` reuses `src/motion.js` walking/stair motion. Production compilation creates walk/climb schedules with distance/contact checks; runtime samples them deterministically. | Implemented and unit-tested for seekability, planted stance and stair movement. It is not general locomotion, physics or arbitrary object carrying. |
| Production contract | `productionDirectionSchema` v3 extends v2 with procedural assets, `assetId`, environment anchors, outdoors/studio and `operate`. | Existing separate execution mode; not a replacement for v2.1 narration/evidence semantics. |
| Production planner | `planProduction()` generates identities, groups, optional procedural geometry and scene batches, then compiles with `production: true`. | Implemented and tested with injected model/timing services. It still assigns substantial technical work, including geometry specifications, to Gemma. |
| Production plan/browser verification | `auditPlan()` checks coverage/format/introduced focus. `browserVerify()` measures runtime errors, focal/caption bounds, external requests, seek stability and environment-anchor continuity; it can save frames. | Implemented. Tests cover plan checks; no retained full Phase 5 production/browser acceptance package was found here. It does not judge metaphor or recognisability. |
| Video verification | `verifyVideo()` probes format/frame count/duration, fully decodes video, compares narration PCM placement and checks near-black intervals. | Implemented, but job tests replace this with a stub. No actual Phase 5 verified output was found to substantiate an end-to-end production claim. |
| Job orchestration | `createProductionJobs()`: persisted request/job state, implementation/input fingerprints, explicit resume, composed/verified checkpoints, artifact hashes and authenticated serving. | Implemented and exercised with mocked planning/rendering/verification in tests. It is local persisted orchestration, not a demonstrated production service or distributed queue. |
| Concurrency/resources | `production-lock.mjs` has OS-visible ownership/nonce/PID checks and child tracking; `production-resources.mjs` samples RAM/CPU/GPU/processes/disk. | Implemented; lease behavior tested. Resource measurements have explicit whole-device/process caveats. |
| Bridge | `/cinematic-plan/full-length` is planning-only. `/production-jobs` submission/status/resume/artifact routes use production planning and shared leases. | Authentication/slot/route tests exist. These are two different planning entry points, not one integrated v2.1-to-production flow. |
| Phase 5 n8n | `workflows/phase5-review-to-video.json`: submit through composed, poll, resume through verified, preserve original evidence and return a human-review package. | Generated inactive export, statically tested; no configured credentials or actual workflow execution evidence. |

### What is actually demonstrated

Phase 4A/4B are already committed together at `2e57204`. Their reports record
native rendered studies, including hand-directed physical staging and the
Gemma-directed Feedback study. This review confirmed the local proof MP4 and
all three Phase 4B MP4s exist at the recorded sizes; it did not rerender or
visually reapprove them. See `demonstration-inventory.json` in the review evidence.

Phase 5.1 and 5.1B demonstrate real full-length planning and compilation, including
failed attempts and timing/token measurements. They do **not** demonstrate
creative acceptance or a complete v3 production run.

`examples/phase5/acceptance/` contains narration, audio/evidence/review-package
records and a TTS failure record. It has no retained AI direction, composed
project, production-job result or video-verification package. No local
`production/jobs/video/*/job.json` records were found. This is an absence of
available acceptance evidence, not proof that the implementation cannot run or
that no other machine has run it.

## 2. Root-cause analysis

The following conclusions draw on the existing reports and current code. The
relative causal contribution of interface complexity versus Gemma's intrinsic
limitations has **not** been isolated by a valid new A/B experiment.

1. **The model is still producing much of the execution representation.** A
   full-length beat has seventeen top-level fields, plus nested operations,
   continuity and evidence references. Gemma chooses kinds/identities globally,
   then legal operation subjects/targets, camera codes, intensity, lighting and
   transitions locally. Software determines coordinates and interpolation, but
   the model still has to reason about compiler mechanics while understanding
   narration. `operationSchema()` and `operationContext()` already calculate
   legal alternatives/state in software, then ask the model to select them.

2. **Mechanical validity is not action relevance.** `transform` changes yaw and
   assembly state; `refine` increments refinement and yaw; `assemble` animates
   parts. None inherently means moving a lamp closer to work. A valid literal
   transform can therefore misrepresent the narrated event. Conversely, a
   correct concept may be unsupported by the current semantic vocabulary even
   though the renderer can interpolate coordinates.

3. **Early binding mistakes propagate.** The final second-story global attempts
   name a door in the opening but omit its identity, while also representing a
   workshop as a literal plank. A door asset and workshop environment already
   exist. This is not a need for a new renderer or a new door generator. The
   model is being asked to solve subject identification and catalogue binding
   together; the guard correctly rejects the missing binding.

4. **Coverage and retries target different kinds of correctness.** Timing and
   reference coverage can pass while a purpose covers only part of a narration
   span. Legal partition selection and shorter clauses improved the lamp opening
   from 13.667 to 4.167 seconds, but did not prevent later semantic omissions.
   Finer subdivision also increased repeated framing requests. Neither fixed
   scene counts nor diversity quotas would repair this distinction.

5. **Review is not an independent source of truth.** Phase 5.1B's same-model
   reviewer requested optional captions and questioned narrated quiet. Four
   targeted repairs did not stabilize direction. Its measured review/repair cost
   was 117.459 model seconds in the fresh lamp run. More model stages increase
   cost without guaranteeing better interpretation.

6. **Some intent cannot survive the existing downstream policy unchanged.**
   Detailed lighting is largely prose; execution uses existing intensity/light
   controls. Repeated camera enums can fit identical bounds. Also,
   `cinematic-native.mjs` uses `beat.caption || beat.cue`: an empty semantic
   caption currently still produces a displayed cue. A concept contract saying
   “no caption” would need a narrowly defined adapter policy/extension, not an
   assumption that empty text already implements that intent.

7. **The production path expands capability, not necessarily understanding.**
   It separately generates identities/groups/scenes and may ask Gemma to author
   procedural geometry. Geometry validation checks bounded, safe shapes, not
   whether a pump looks like a pump or whether it belongs in the story. Simply
   switching the full-length planner to production mode would retain the
   interpretation problem and add model work.

Historical performance is evidence of cost and instability, not a clean
architecture ablation: Phase 5.1B records 188 requests and 3,709.525 seconds of
sampled execution across development variants, with two unmeasured HTTP errors.
Its final lamp lineage has three transforms but nine assemblies and eleven
static-camera warnings. Renaming repeated actions did not create meaningful
visual variety. Those historical figures are not new measurements from this review.

## 3. Existing production capability assessment

| Narrated need | What can already be reused | Boundary that must remain explicit |
| --- | --- | --- |
| A workshop door opens; no one comes in | Native door artwork, hinge/open operation, persistent setting and intentional hold/framing. | No entering customer should be invented. “Nobody came inside” does not prove the entire workshop was empty or identify who opened the door. |
| Person moves a lamp closer and turns its head | Existing actor/lamp artwork, state-track interpolation, bounds and camera machinery. | No faithful general lamp-translation/head-aim operation is exposed in the v2.1 path. `transform` is not a truthful automatic substitute. Production actor walking or plank carrying does not solve this lamp interaction. |
| Neighbours share suggestions while a design changes | Existing labelled information nodes, attached connectors/transfer markers and object refinement can support an approved illustration. | An information-flow edge must be identified as illustrative, not a literal wire or proof of causation. Keep neighbours, suggestions and the lamp design distinct; do not replace them with unrelated gears or invented metrics. |
| Person approaches an object / climbs stairs | Production-only walk/climb choreography and deterministic pose sampling. | Level-ground and stair-contact constraints apply; no general pathfinding, balance or physical simulation. These are deliberately unavailable in the current non-production full-length adapter. |
| Person operates a new mechanical part | Procedural named parts/anchors and production `operate`, with required grip and bounded reach. | Not general manipulation, arbitrary carrying or unconstrained part physics. Asset semantic/visual approval is still needed. |
| New object missing from the catalogue | Existing constrained asset schema, geometry validator and SVG emitter. | A deterministic resolver cannot conjure trustworthy arbitrary geometry from a noun. Report unresolved support; do not silently choose a nearby icon or auto-approve model-generated geometry. |

Production infrastructure should be reused if and when a concept resolves to a
supported operation. It should not be rewritten to compensate for poor prose.
Its evidence level also needs to remain honest:

- `test/production.test.mjs` covers primitive safety, input binding, grouping,
  both formats, walking/stairs, leases, routes, stage caching and resume. The
  production-job integration test injects a fake renderer and verifier and
  writes fake media. The planner test injects model/timing responses.
- Browser and decoded-video verification are substantial existing code, but
  their passing stub results do not establish a real full-length production run.
- The n8n export is inactive and requires Header Auth credentials. It submits
  `runUntil: composed`, then resumes with the fingerprint and `runUntil: verified`.
  Polling is bounded at 300 polls with ten-second waits; its counter is reset
  when rendering is submitted. It is not a demonstrated live integration.
- Production implementation fingerprints use an explicit file allowlist, not
  every transitive dependency. Production stage-cache keys rely on promptVersion
  rather than hashing each actual prompt/schema as the full-length planner does.
  Cache/resume equivalence should be reviewed before claiming production readiness.

## 4. Proposed responsibility split

This is a design proposal, not implemented code or a validated performance gain.
The five responsibilities do not require five model calls: interpretation and
high-level direction can be separate fields in one small upstream response.

| Stage | Owner and proposed output | Existing foundation |
| --- | --- | --- |
| 1. Story interpretation | Gemma identifies narrated subjects, states/events, negation, relationships and turning points, with supplied span references and evidence quotes. Ambiguity remains explicit. | Existing narration/evidence package and aligned units; keep original source hashes and review blockers. |
| 2. High-level visual direction | Gemma describes a meaningful visible concept/change and literal-versus-illustrative intent in ordinary language. No asset IDs, geometry, operation enums or timestamp arithmetic. | Existing global creative intent can supply context, without requiring a technical asset registry from Gemma. |
| 3. Entity/capability resolution | Software allocates persistent IDs, resolves known subject mentions to exact assets/settings, checks preconditions and reports unsupported/ambiguous mappings. It retains the original concept and resolution reasons. | Catalogue, schemas, operation eligibility/history, asset validator and existing diagnostics. The concept-to-capability resolver itself is missing. |
| 4. Cinematic choreography | Software chooses supported presentation/interaction recipes, focal hierarchy, safe framing, state transitions and timing from real anchors. It preserves narrated holds and distinguishes presentation effects from narrated events. | Existing compiler tracks, bounds, cameras, connectors, contacts and production locomotion. Meaning-preserving recipe selection is the missing bridge. |
| 5. Native HyperFrames compilation | Software emits existing native composition/runtime/assets and applies existing technical checks. | `buildCinematicNative()`, runtime, plan/browser/video verification and job management. No renderer replacement. |

A candidate upstream contract would contain supplied `spanRef`, `meaning`,
`subjectMentions` with evidence quotes, `changeOrState`, `visualConcept`,
`representation` and `uncertainties`. These are proposed fields, **not model
responses from this experiment**. Prompts and output size should remain bounded.

The resolver must not become a hidden creative author. Exact matches can bind
door to door or phone to phone. An unresolved lamp interaction should produce an
explicit capability diagnostic, not an assembly action. An illustrative message
glyph is a declared visual device, not a replacement factual neighbour. Pronoun
resolution, collective subjects and causal interpretation may remain uncertain
even when a catalogue lookup is deterministic.

### Can the existing semantic contract remain downstream?

**Yes, for its supported execution subset.** Keep v2.1 as an adapter target for
the current full-length common-world path and retain its existing v2 lowering.
Use the already separate v3 contract only when explicitly selecting reviewed
production extensions. Do not present v2.1 and v3 as interchangeable schemas.

Preserve the upstream response and a binding/resolution sidecar alongside the
execution plan: v2 lowering drops representation/evidence/lighting/supporting
metadata, and the v3 production contract does not reproduce all v2.1 narration
metadata. The execution representation alone cannot carry the complete semantic
audit. Version any future resolver rules in existing cache fingerprints.

This approach does not make missing expressiveness disappear. Generic lamp
repositioning/head aiming and explicit caption suppression need diagnostics or
narrow, separately reviewed extensions. The current contract can remain the
backend without forcing every valid concept into an existing but misleading verb.

## 5. Controlled experiment: stopped, comparison inconclusive

The protocol was saved before inference in
`examples/phase5-architecture-review/protocol.json`. It selected exact passages:

| Case | Existing source | Passage |
| --- | --- | --- |
| Physical interaction | `scripts/phase5-1-story.mjs` | The person moved the unfinished lamp closer to the work and turned its head. |
| Collaborative information flow | Same lamp story | Their neighbours began sharing suggestions, and the design kept changing. |
| Workshop door | `scripts/phase5-1b-story.mjs` | The workshop door opened, but nobody came inside. |

The planned six-request order alternated approaches: physical current/concept,
collaboration concept/current, door current/concept. Each would receive one
response, no repairs. Both used Gemma `gemma3:4b`, temperature 0.25, seed 42,
6144-token context and 600 output tokens, with a sixty-second request limit and
a five-minute overall deadline. No full-length planning call was made.

The current-style arm was a one-beat contract probe with analyst-prepared valid
subject bindings, not a full global/partition planning run. This was intended as
a favourable control that removed global-identity discovery from the comparison.
Both arms received the same narration and factual antecedent context. The simpler
arm requested meaning, quoted subjects, one visual concept/action, representation
and uncertainty, without execution fields. No new resolver was implemented.

### Failure and attribution

I incorrectly constrained the cloned schema by mutating shared identifier
objects. `structuredClone()` preserves internal shared references. Assigning the
supporting-subject enum consequently also changed `firstUnit`, `lastUnit` and
`environmentId` to `[lamp, person]`, instead of the intended passage/workshop IDs.
The current production full-length planner already avoids this pitfall by
replacing constrained field objects; this error was introduced in the review
harness, not discovered in that production path.

Gemma returned valid JSON under the incorrect transmitted schema, including
`firstUnit: person`, `lastUnit: lamp` and `environmentId: lamp`. Its raw response
is unchanged. The harness then called `lowerFullLength()` without first checking
those cross-references, and failed on an undefined narration unit. Schema shape
validation against the bad schema had passed; reference validation had not run.

The experiment stopped immediately. No prompts were repaired, no corrected
response was substituted, and the remaining five requests were not sent.
`experiment-assessment.json` records expected versus transmitted constraints.
The harness remains as executed, including its error, and refuses an automatic
rerun because its protocol/evidence already exist.

| Requested evaluation | What this experiment establishes |
| --- | --- |
| Narration understanding / subject identification | The raw physical response repeats the passage and mentions lamp/person, but the invalid fixture prevents a valid comparative assessment. |
| Visual concept / action relevance | No concept-arm response exists; no ranking or claimed improvement. The raw choice of literal `transform` cannot validate physical fidelity. |
| Creative variety | Not evaluated: zero completed pairs. Even six planned single samples would only be exploratory evidence. |
| Capability compatibility | No valid static inspection/compilation result from the experiment; source-based capability assessment is separate above. |
| Prompt/output tokens and execution | One actual inference measured below. No missing cases were filled from historical responses or manually authored direction. |

### Actual new model measurements

| Measurement | Result |
| --- | ---: |
| Inference requests / repairs | 1 / 0 |
| Completed valid comparison pairs | 0 |
| Model execution, including load | 30.759460 s |
| Reported model load | 8.847417 s |
| Request wall time | 30.787685 s |
| Recorded experiment elapsed | 30.947264 s |
| Prompt / output tokens | 1,910 / 224 |
| Output limit reached | No; `done_reason: stop` |
| HTTP / transmitted-schema errors | 200 / zero |
| Failure | Harness reference error; not model/transport timeout |

This remains below both eight requests and five minutes. Metadata lookup and
model unload are not inference requests. There was no cache/resume, repeat
sample, TTS, transcription or rendering. Model digest is
`68ceab7e468a31c988b44d5a4984a0e21f58c4f7158c6ce29c1804babac38df7`.
These numbers are the cost of an invalid experiment setup, **not a benchmark of
the current planner against the proposed approach**.

## 6. Recommended next stage, subject to review

First review the responsibility split and the stopped experiment. Do not begin
another full-length benchmark, renderer rebuild, model change or procedural asset
expansion on the basis of this report.

If further work is approved, the next small stage should be:

1. Correct only the experiment fixture construction, using the existing planner's
   field-replacement pattern. Add offline assertions for exact passage/environment
   constraints, source quotes and disjoint identifier bindings before any inference.
2. Repeat the predefined three paired passages in a new immutable evidence
   directory, under a newly approved bounded request/deadline budget. Preserve
   unsuccessful responses; no prompt-search loop. Evaluate meaning independently
   of schema legality and record capability gaps without substituting assets.
3. Only if that evidence supports the upstream contract, prototype an opt-in,
   deterministic adapter for the smallest supported subset, starting with the
   narrated door action and explicit illustrative information flow. Reuse existing
   schemas/compiler and emit diagnostics for unsupported lamp movement.

An adapter trial should require no invented subjects/causes, preserved negation,
stable source-bound identities, explicit literal/metaphor mappings, unchanged
narration coverage, legal state transitions and existing regression compatibility.
Evaluate speed/tokens only after there is a valid comparison. Keep factual and
editorial approval separate from technical verification. This is a proposal,
not authorization or implementation of Phase 5.2.

## 7. Repository audit and safe checkpoint strategy

HEAD remains `2e57204771ed9a82aff8a22b62884bf5c6df66a1`, the existing Phase 4A/4B
checkpoint. At entry thirteen tracked paths were modified and Phase 5.1, 5.1B,
production modules, tests, workflow and evidence were untracked. The index was
empty. See the before/after status files in the review evidence. Nothing was
staged, committed, pushed, reset, stashed or discarded.

Important existing dependencies prevent a safe filename-only split:

- `cinematic.mjs` imports the production schema, procedural validator and
  locomotion even when compiling the non-production path.
- `cinematic-art.mjs` imports the procedural emitter; the runtime imports
  locomotion; the native adapter includes production environment handling.
- `server.mjs` eagerly imports both full-length planning and production jobs;
  production jobs pull in planning, native building, verification and resources.
  Its full-length route/lease edits and production-route edits share the file.
- `config.mjs`, `process.mjs`, `ollama.mjs` and `schema.mjs` contain shared changes.
  Whole-file staging can accidentally pull in unrelated WIP or omit an imported
  untracked prerequisite.
- `test/production.test.mjs` combines primitive, planner, server and job tests;
  passing the complete dirty tree does not prove a proposed partial commit works.
- Exact historical pre-5.1B contents were not snapshotted for every untracked
  source file. Do not invent earlier source states merely to create phase-named
  commits. Original reports and acceptance artifacts remain useful history.

After review, a dependency-aware separation could be verified in an isolated
checkout: (1) shared deterministic/compiler/runtime/schema foundations and their
prerequisites; (2) combined 5.1/5.1B planning/contracts with only their bridge/config
hunks; (3) production orchestration/verification and inactive workflow wiring;
(4) selected evidence and this architecture review. Route wiring or shared imports
may need to move between those groups to make each independently runnable.
This is a proposed content grouping, not a ready-made set of stageable paths.

If independent groups cannot be verified without further refactoring, the safer
fallback is one explicitly labelled **unreviewed Phase 5 WIP source checkpoint**
of the coupled work after approval, with reports/evidence separated as practical.
Do not call it production-ready or fabricate separate historical 5.1 and 5.1B
implementations. Keep the already committed Phase 4 checkpoint intact.

Before any future checkpoint, verify each candidate's imports and tests from
that candidate alone, inspect staged hunks, and retain original provenance.
Current ignore rules should continue excluding `.env`, credentials, `production/`,
model/timing caches, `node_modules/`, `.hyperframes/`, temporary files and WAV/MP4
outputs. Select JSON/text acceptance evidence intentionally; do not loosen ignore
rules to sweep local production state into a commit. No such checkpoint action
was performed during this review.

## 8. Verification, evidence and limitations

`npm.cmd test` passed **all 110 tests**, zero failures, in this review. No
production code or existing test was changed. No composition HTML was modified;
no production render or new browser verification was invoked.

Before the review, 1,085 existing tracked/untracked files were hashed, including
previous source, reports and acceptance artifacts. `existing-file-integrity.json`
confirms all **1,085 remain byte-for-byte unchanged**, with no missing files and
an empty Git index. The model is no longer loaded. This does not claim a new semantic or visual review
of those old artifacts, nor is a local file inventory proof about other machines.

New evidence is confined to this report and
`examples/phase5-architecture-review/`:

- `experiment.mjs`, `protocol.json`: unchanged executed harness and predefined
  cases/settings; the harness intentionally refuses another run.
- `1-physical-current-request.json`, `-response.txt`, `-response.json`,
  `-model.json`, `-evaluation.json`: exact request, raw response and failed result.
- `experiment-summary.json`, `experiment-assessment.json`: measurements and the
  explicit setup-error diagnosis, separate from raw model content.
- `git-status-before.txt`, `git-status-after.txt`, `existing-file-hashes.json`,
  `existing-file-integrity.json`, `regression-tests.txt`: preservation/check evidence.
- `model-info.json`, `model-state-after.json`, `demonstration-inventory.json`:
  installed model, post-experiment residency and local demonstration inventory.

The actual experiment command was:

```powershell
node --env-file=.env examples/phase5-architecture-review/experiment.mjs
```

Do not rerun or delete its evidence to obtain a more favourable result. Offline
inspection and regression reproduction require no new model request:

```powershell
node --check examples/phase5-architecture-review/experiment.mjs
npm.cmd test
git status --short
git diff --check
```

Remaining limitations are material: the architecture hypothesis is unvalidated
by this failed comparison; a smaller schema does not guarantee better semantics;
deterministic lookup cannot resolve every pronoun or verify facts; unrecognised
concepts must stay unsupported; renderer expressiveness is finite; and existing
production infrastructure lacks a retained end-to-end acceptance demonstration.
Stop here for review before fixing the harness or starting implementation.
