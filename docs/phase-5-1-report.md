# Phase 5.1 — full-length AI creative planning

Implemented on `hyperframes-engine`, without committing or pushing. This is a
planning-only increment. The working tree already contained broader, uncommitted
Phase 5 production work at the start; that work was preserved. This increment
does not invoke its procedural assets, locomotion, production compilation,
rendering, job endpoints or n8n workflow. No model, dependency or paid API was
added. `main`, `legacy-engine`, prior demonstrations and legacy source assets
were not changed.

## Contract and implementation

- `visual/full-length-schema.mjs` defines semantic version **2.1.0**. Published
  contracts are `schemas/global-direction.v2.1.schema.json` and
  `schemas/full-length-direction.v2.1.schema.json`. Phase 4B v2.0 stays available.
- `visual/full-length-planner.mjs`, exported through the existing cinematic
  planner, binds the exact completed Kokoro job, WAV duration, voice and speed.
  The supported full-length duration is 60–90 seconds, inclusive.
- The first request reads the **whole narration** and establishes concept,
  storytelling approach, emotional progression, visual identity, colour roles,
  persistent entities and environments, metaphors, continuity requirements,
  opening and closing. Characters, charts, wireframes and other techniques are
  optional. The model chooses their narrative jobs; the compiler owns geometry.
- Existing `obtainTiming` / `makeBeats` supply Whisper-aligned narration units.
  Batches contain up to three sentences by default, configurable from one to
  four. Gemma selects a legal contiguous partition, then directs one selected
  range per small request. This is an inference budget, not a scene quota.
  Related sentences can share an intentional hold. No narration unit may be
  omitted, duplicated or reordered. Legal partitions are computed from references,
  not from prewritten scenes or a mandatory narrative sequence.
- Each direction request receives global direction, compact previous focus,
  environment and camera context,
  already used entity IDs and the next narration sentence. It does not receive
  the whole project, full asset catalogue, all earlier direction or complete
  narration again. Earlier complete beat JSON is deliberately excluded: actual
  testing showed the small model copied it into new passages instead of directing
  them. Identical identities remain immutable across batches.
- Beats retain purpose, focal and supporting subjects, operations, intensity,
  camera and lighting intent, typography, transition and evidence references.
  The deterministic adapter lowers these into existing Phase 4B semantic scenes
  and calls `compileDirection` / `inspectMotion` with `production: false`.
- One compiler correction omits the redundant separation reset when assembling
  an already separated object. It preserves the requested disassemble/assemble
  actions while avoiding a measured no-op.

The additive authenticated endpoint is `POST /cinematic-plan/full-length`, with
the same body as `/cinematic-plan`. It shares authentication, body limits and
the production lease. Existing `/cinematic-plan`, `/visual-plan` and `/tts`
contracts are unchanged. It returns a semantic plan, diagnostics and a resolved
plan when supported; it does not generate HTML, render or publish.

The adapter makes explicitly requested focal/supporting identities visible using
their existing IDs, adding only the necessary introduction at the execution
boundary. It never invents a new identity or changes the retained AI operations.
Such introductions are diagnosed. This avoids asking the model to redundantly
declare that an already requested supporting subject should appear.

## Validation and safety boundaries

The validator checks complete narration coverage and frame continuity; invalid,
missing or conflicting references; persistent identity and focus visibility;
asset/operation vocabulary; environment identity; quoted captions and labels;
repeated labels; known evidence IDs; global palette roles; matches and transition
anchors; quantitative text absent from narration/evidence; unused identities;
repeated staging; weak hierarchy; clutter; long developments and intentional
holds. A one-word object/action is rejected as a visual purpose. Repeated identical
holds without a narrated stillness/reflection cue are rejected; longer justified
holds remain review warnings. These are heuristics, not semantic truth checks.
Executable fields and arbitrary HTML/JavaScript are rejected by schema.

The existing compiler checks supported object/action combinations, lexical cue
anchors, camera behaviour, no-ops, track timing and property conflicts. Cut or
environment-transition requests remain explicit capability gaps. Unsupported
concepts are retained as diagnostics rather than silently mapped to generic
assets. Quantitative graphics cannot acquire invented bindings at this boundary.

Original request, narration, claims, source records, warnings and upstream review
flags are retained, including their hashes. Literal representations and
illustrative metaphors are distinguished in both identity and beat contracts.
References and automated validation **do not verify factual semantics**. The
result always has `publicationReady: false`, `factualApproval: false`, and
requires human factual and editorial review, even if upstream AI approval is true.

## Bounded generation, cache and measurement

Only installed local **gemma3:4b**, Q4_K_M, is used. Digest:
`68ceab7e468a31c988b44d5a4984a0e21f58c4f7158c6ce29c1804babac38df7`.

Every request has structured output, a request timeout, a total-job deadline and
at most one repair. No unbounded retry loop exists. A failed later batch may
resume previously validated stages for the exact input. Stage cache keys include
schema and prompt; full input fingerprints bind narration, audio, evidence,
review package, timestamps, catalogue, model digest, contract, prompt version,
context/output settings and batch size. Cached output is revalidated, including
the compiler. Changed timing/model/review metadata invalidates the cache.

Every actual response, rejected attempt, Ollama timing/token sample, repair count,
prompt and schema is retained. Accepted-lineage totals include reused stages;
current-session calls and reuse counts are separate. Failed development runs
are preserved separately and must not be excluded when assessing development
cost. No whole-system memory or isolated cold-start benchmark is claimed.

Configuration uses existing `VISUAL_MODEL_TIMEOUT_MS` (240000),
`VISUAL_JOB_TIMEOUT_MS` (1800000), `VISUAL_CONTEXT_LENGTH` (6144),
`VISUAL_MAX_OUTPUT_TOKENS` (3000), and new
`VISUAL_FULL_LENGTH_BATCH_SIZE` (3, range 1–4). The model output has bounded
entity/beat arrays for safety; these are limits, not creative quotas.

## Acceptance source and single-request evaluation

`scripts/phase5-1-story.mjs` contains the original fictional development story,
**A light worth sharing**. Its people, events and outcome are not historical
claims. Existing Kokoro `am_adam` at 0.85 produced **64.393333 seconds** of audio,
job `06390592-4aad-4fec-9bff-06a176f29168`. The initial 0.95-speed take measured
59.572 seconds and was outside the requirement; its job record is retained.
The narration text was not changed to fit a generated visual plan.

Native installed Whisper tiny.en transcription took **8.014 seconds**, measured
**1.031% lexical word error**, and supplied exact sentence-start anchors for all
**15 narration units**. The frame domain is **1932 frames** at 30fps, preserving
the complete audio with the usual final frame padding. These are approximate
ASR word timings, not verified phonetic alignment.

The unmodified Phase 4B single-request planner was actually evaluated on this
same input. It completed in **168.106 seconds** wall time, with **159.906 seconds**
Ollama execution, **2251 prompt tokens**, **962 output tokens**, one call and no
repair. It produced four scenes and eight developments, but its final cue is
`and asked someone else to try` (around 41 seconds). The existing compiler extends
that last visual through the rest of the narration; the final narrative
developments receive no new direction. It also reports three unused identities,
one match without shared focus and four static camera movements. Thus valid v2
JSON alone did not reliably plan the full arc. See `single-probe.json`.

The first new global-stage attempt was rejected: malformed JSON, followed by a
repair containing an invented label and missing palette role. Both responses,
including **109.157 seconds** of model execution, **2873 prompt tokens** and
**1223 output tokens**, are preserved in `development-attempts/global-v5.1.0/`.
The generic prompt was tightened with narration label and evidence-ID enums,
an entity output budget, and explicit quantitative limitations. Later attempts
also exposed overlapping ranges, invented or out-of-span captions, invalid
operation subjects/targets, unresolved matches and copying previous holds.
Bounded range selection, scoped caption choices, legal operation variants,
compact continuity context and purpose/repetition checks address these failures.
Every rejected response is retained in the generation artifacts. No AI direction
was manually rewritten or pruned.

## Actual full-length acceptance result

The retained AI plan has **nine visual beats**, covering all **15 narration
units**, all narration characters and **frames 0–1932** without gaps or overlaps.
Persistent identities are `lamp` (literal lamp, hero) and `team` (literal actor,
supporting). All executed beats use the persistent `workshop` environment;
the proposed conceptual `stage` is not used. No identity or environment is
silently replaced. No charts, new procedural geometry or locomotion are used.

Gemma's central concept is **problem-solving through observation and iterative
design**. Its emotional progression moves from frustration and confusion to
curiosity and collaborative discovery. The visual identity is a restrained grey
and white workshop with declared accent roles. The opening is the bright lamp
failing to illuminate the work; the closing concept is light falling on another
unfinished idea. These are retained model choices, not manually authored scenes.

| Beat | Seconds | Narration units | AI action |
| --- | --- | --- | --- |
| 1 | 0–13.667 | 1–3 | Illuminate the lamp |
| 2 | 13.667–24.933 | 4–6 | Transform the lamp |
| 3 | 24.933–34.267 | 7–8 | Assemble the lamp |
| 4 | 34.267–38.900 | 9 | Disassemble the lamp |
| 5 | 38.900–47.467 | 10–11 | Transform the lamp |
| 6 | 47.467–52.000 | 12 | Transform the lamp |
| 7 | 52.000–55.767 | 13 | Transform the lamp |
| 8 | 55.767–60.133 | 14 | Intentional hold |
| 9 | 60.133–64.400 | 15 | Connect lamp to team |

The semantic direction matches the parsed actual model responses exactly:
`rawModelDirectionMatches: true`. The reproduction summary independently
reassembles the global response and successful beat responses and checks their
hash against the retained semantic plan. Deterministic execution lowering is
separate. No generated scene, caption, label, action or purpose was hand edited.

Validation reports **zero errors**, **zero capability gaps**, complete narration
coverage and compiler compatibility. Existing Phase 4B compilation produces the
full 1932-frame resolved plan, with no track conflicts or measured no-op errors.
This establishes planning/execution compatibility, not cinematic acceptance.

**17 diagnostics remain**, including two resolved execution adjustments:

- `UNINFORMATIVE_LABEL`: the team is labelled **“The”**. This is a quoted but
  unhelpful model choice, retained for review.
- Two `PROLONGED_DEVELOPMENT` warnings: the opening ranges last 13.667 and
  11.267 seconds. Further narrative-driven subdivision may improve them.
- Seven `STATIC_CAMERA_MOVEMENT` warnings: repeated close/detail/follow requests
  do not change the resolved framing. The planner now detects this but Gemma
  has not reliably solved it.
- Beat 8 has `MISSING_FACTUAL_BINDING` and `PURPOSE_FROM_OTHER_NARRATION_SPAN`:
  it omits its claim ID and borrows the following sentence's purpose. Reference
  coverage does not prove semantic coverage; this remains an editorial defect.
- Beat 9 has `LITERAL_RELATIONSHIP_REVIEW`: the lamp-to-team connection may be
  symbolic, although Gemma marked it literal. Do not treat that visual edge as
  a supported factual or causal relationship without review.
- Requested team introduction and collision-aware lamp placement are diagnosed
  deterministic execution resolutions. Detailed lighting intent and factual/
  editorial approval remain separate review requirements.

There are no unused entity, invalid asset, repeated label or unresolved match
errors in the retained plan. Repeated transformation choices and weak semantic
action selection still need editorial judgment: for example, assembly is not
an exact depiction of moving/turning a lamp. No visual listening/playback review,
render or subjective quality rating is claimed for this planning increment.

## Measured performance and verification

| Measurement | Actual result |
| --- | ---: |
| Kokoro final audio generation/probe wall time | 39.918 s |
| Whisper native timing wall time | 8.014 s |
| Accepted planning lineage: model requests | 17 |
| Accepted planning lineage: repairs | 2 |
| Accepted planning lineage: Ollama total execution | 329.976 s |
| Accepted planning lineage: prompt / output tokens | 26,308 / 3,190 |
| Final resumed session: requests / repairs | 2 / 1 |
| Final resumed session: validated stages reused | 14 |
| Final resumed session wall time | 52.968 s |
| All new full-length development requests, including rejected attempts | 38 |
| All new full-length development repairs | 8 |
| All new full-length development model execution | 1,054.738 s |
| All new full-length development prompt / output tokens | 67,055 / 10,741 |
| Additional existing v2 comparison request execution | 159.906 s |
| Authenticated HTTP exact-cache response wall time | 0.104 s |

The accepted lineage contains a global request, five small partition decisions
and nine beat requests, with two repairs. These are accumulated actual stage
metrics across resumed development, **not one uninterrupted cold run**. The
52.968-second final session reused earlier validated model stages; it is not the
time to generate a fresh full plan. All 38 development requests have measured
responses; the comparison is counted separately, avoiding double counting.

One rejected ending exposed an implementation defect rather than bad model
direction: converting 1932 frames to seconds and back produced
`1932.0000000000002`, rounding the synthetic prefix up by one frame. Prefix
validation now preserves the exact frame extent and uses measured duration for
the complete ending. A dedicated regression covers this case. Its rejected
requests remain included in development costs.

`npm.cmd test`: **94 passed, zero failures** — the initial working-tree baseline
was 73 (including pre-existing uncommitted production tests), plus **21 new
Phase 5.1 tests**. Tests cover contract snapshots, compilation/frame extents,
missing/duplicate/reordered coverage, identities, evidence, quoted and repeated
labels, unsupported instructions, unsafe fields, explicit transitions, weak
purposes/static repetition, variable-count grouping, cache invalidation/recovery,
resumption, duration bounds, review preservation and authenticated shared slots.

Actual isolated loopback HTTP smoke: **401** without authentication, then **200**
with the exact cached request, zero current-run model calls, and publication
readiness false. The temporary server was closed; no existing live listener was
restarted. Ollama reported no loaded models after completion.

## Review artifacts

All paths below are under `examples/phase5-1/acceptance/`:

| File | Content |
| --- | --- |
| `narration.txt`, `audio-job.json` | Original development narration and actual local audio provenance |
| `request.json` | Original claims, sources and review metadata bound to the audio job |
| `global-direction.json` | Unmodified AI global creative direction |
| `semantic-plan.json` | Complete unmodified AI semantic visual plan |
| `timing.json` | Original Whisper words, quality and timing measurements |
| `result.json` | Full response, source hashes, coverage and resolved compiler plan |
| `validation.json` | Complete validation, warnings and compiler evidence |
| `performance.json`, `performance-summary.json` | Accepted lineage and all development measurements |
| `generation/` | Prompts, schemas, successful responses and rejected attempts for the current lineage |
| `development-attempts/global-v5.1.0/` | Earlier rejected global-stage experiment |
| `single-probe.json` | Actual existing single-request comparison |
| `http-smoke.json` | Actual authentication/cache verification |

The unchanged audio is local at
`production/jobs/06390592-4aad-4fec-9bff-06a176f29168/narration.wav`.

## Reproduction

Run from `C:\SuccessStoryStudio\success-story-studio` with the existing `.env`,
installed Kokoro/Whisper caches, FFmpeg tools and local Ollama. Do not install or
download anything when a prerequisite is missing. On this managed Windows
workspace, the installed WinGet FFmpeg executables require normal host approval;
the sandbox alone cannot execute them.

```powershell
node --env-file=.env scripts/phase5-1.mjs schema
node --env-file=.env scripts/phase5-1.mjs audio
node --env-file=.env scripts/phase5-1.mjs single-probe
node --env-file=.env scripts/phase5-1.mjs plan
node --env-file=.env scripts/phase5-1.mjs http-smoke
node --env-file=.env scripts/phase5-1.mjs summary
npm.cmd test
```

The audio command reuses the matching job; the planning command reuses exact
validated stages/results. To measure a fresh model run without deleting retained
evidence, use a distinct validated inference setting, for example a different
`VISUAL_FULL_LENGTH_BATCH_SIZE` for that invocation. A different batch size may
produce different creative output; seeded local inference is not a guarantee of
cross-machine byte-identical model output. A fresh audio job can also change
Whisper timings. Audio/model caches remain ignored by Git and available locally.

## Limitations

Sentence boundaries are the minimum planning granularity in this increment;
multi-concept long sentences can still need finer developments. ASR errors can
prevent compilation; an absent exact cue anchor fails explicitly. Identity and
coverage validation do not establish the quality of emotional progression,
metaphors, object recognisability or the meaning of a closing image. Narrative
concepts are not mandatory story sections.

Lighting prose is retained as intent; detailed execution still uses the existing
compiler's intensity and light operations. Camera diagnostics may require human
direction. New physical objects, general room synthesis, arbitrary morphs,
locomotion, new transitions and factual chart bindings remain unavailable here.
There are no subtitles, music, sound effects, composition production, render
jobs or publication in this increment. No HTML was edited, so composition
snapshot/render checks are not applicable to these source changes.
