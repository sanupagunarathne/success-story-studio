# Phase 5P full-length production proof — stopped at native check

**The complete production proof was not achieved. No final MP4 exists.** The
first actual production job generated the editable native composition, then
failed the HyperFrames check because Chrome could not start and the CLI could
not locate `ffprobe`. Production stopped after that failure, as instructed.
There were **zero full-length renders or rerenders**, no planning model requests
and no attempt to bypass validation. This is a retained failure package, not
cinematic acceptance.

Work remains on `hyperframes-engine` at `2e57204`. All **1,147 pre-existing
tracked/untracked files** are unchanged. No production source, normal AI route,
workflow, dependency or model was modified. Nothing was staged, committed,
pushed, reset, discarded or published.

## Reuse and authored direction

Reviewed the Phase 4B, 5.1, 5.1B, architecture-review and corrected-experiment
reports, plus the production planner/schema/verifier, procedural asset validator,
locomotion, jobs, lease, resource sampler, development script and production tests.
The existing **110-test baseline passed** before new work.

The existing original fictional greenhouse narration was suitable for the
production vocabulary and already had a completed Kokoro job:

| Property | Bound source |
| --- | --- |
| Story | The prototype that learned to listen; original fictional development story |
| Audio job | `5f9f0842-8234-4199-9802-d93e65f72ac7` |
| Voice / speed | Existing Kokoro `am_adam` / `0.85` |
| Measured PCM duration | 60.638667 seconds |
| Intended output | 1080 × 1920, 30 FPS, 1,820 frames, 60.666667 seconds |
| Native timing | Reused `native-whisper-tiny.en` timing and original/normalised transcripts |
| Direction | Explicitly hand-authored and reviewed by the coding agent for this development proof; not approved by the user |

The original narration, completed job metadata, WAV identity, voice, speed,
duration and source hashes were checked through existing `productionInput`.
Existing timing was checked against the script and audio hashes. No new TTS,
Whisper inference or Gemma generation was necessary. Native ASR timing remains
approximate; its retained warnings include short word spans and interpolation,
and it is not forced alignment or phonetic timestamp ground truth.

The [proof directory](../examples/phase5-production-proof/) contains the
[reviewed semantic plan](../examples/phase5-production-proof/reviewed-semantic-plan.json),
[resolved plan](../examples/phase5-production-proof/resolved-plan.json),
[source direction](../examples/phase5-production-proof/reviewed-direction.mjs),
[asset specifications](../examples/phase5-production-proof/procedural-assets.json),
[editorial notes](../examples/phase5-production-proof/editorial-review.json),
narration, metadata, native timing and exact character/frame coverage.

The plan has **17 narration-anchored developments**, five persistent identities,
one continuing stylised greenhouse-like studio environment and short quoted
typography. Pump housing/outlet/crank and rooted seedlings use the existing
bounded procedural specification and validator. These are hand-authored asset
data, not a new procedural asset implementation or AI-generated geometry.
The original black/white stage, selective blue/green accents, local Barlow font,
depth, lighting, character rig, connectors, camera and GSAP runtime were reused.

An offline authoring draft requested two successive crank turns. Existing hand
reach validation rejected the second. That draft and its failure are preserved
as `authoring-v1.mjs` and `authoring-v1-failure.json`; no production job had started.
The final authored plan retains one bounded crank interaction and narrates the
later trial over the same device. The engine's reach restriction was preserved.

## Narrow development adapter

All additions are confined to the new proof directory and this report.
`reviewed-adapter.mjs` uses the job system's existing service-injection seam
only to supply the explicitly authored plan and call the actual native builder.
It is not imported by the bridge and creates no endpoint. The normal AI planning
path is unchanged.

The adapter binds authored direction and asset hashes in the review package,
rechecks exact native timing and source hashes, invokes the existing production
schema/reference/capability validators and compiler, and requires clean motion
and frame-coverage audits. It records zero model requests and labels provenance
`reviewed-hand-directed`. It does **not** replace the renderer, browser verifier,
video verifier, resource sampler or lease. No acceptance service was mocked.

One development presentation policy honours explicitly empty captions, which
the legacy builder otherwise replaces with cue text. It leaves the empty runtime
target nodes and timing intact, makes their accent rules transparent and labels
the visible footer `HAND DIRECTED · ORIGINAL FICTION`. The builder's original
HTML is retained alongside the final HTML and both hashes are recorded. No
runtime JavaScript or resolved tracks were changed by this policy.

## Actual production attempt and failure

Job **`1976a2de-c4cd-40f5-9fc9-86147c030749`** was submitted through the real
`createProductionJobs()` API with `runUntil: composed`, using the existing
OS-visible production lease and resource limits. It bound the request and
implementation fingerprints, validated/compiled the authored direction, copied
the existing visual identity, built local HTML/SVG/CSS/GSAP and audio assets,
and invoked the pinned HyperFrames **0.10.2** full check.

The check is the existing production equivalent of the project's full
`npm run check`, targeted at this generated project. It returned a nonzero exit
status. The persisted job has `status: failed`, `stage: check`, `attempts: 1`,
and `PROCESS_FAILED`. The lease was released.

| Finding | Actual evidence and interpretation |
| --- | --- |
| Lint | Passed with zero errors and **19 warnings**: timeline density and nested composition structure. Warnings are retained, not suppressed. |
| Browser launch | `browserSkipped: true`; runtime finding `check_runtime_failure`. Chrome exited with code `2147483651` after repeated GPU-process crashes (`-1073741515`) and reported the GPU was unusable. This occurred during browser startup; it does not establish a composition JavaScript defect or a passing runtime. |
| Audio readiness | `audio_source_unreadable`: the CLI reported `ffprobe not found`. The source WAV exists and its hash matches. This is a CLI environment/readiness failure, not evidence that the narration file is corrupt. |
| History persistence | CLI stderr reports `EPERM` creating its global history-cache directory. The existing job system still preserved the full check stdout/stderr locally. |
| Browser-dependent checks | Layout/contrast sections contain no samples; apparent zero issue counts are **not passes** when the browser did not start. Motion/craft browser sampling was disabled in this invocation. |

See [the parsed check](../examples/phase5-production-proof/hyperframes-check.json),
[raw failure output](../examples/phase5-production-proof/production-job/project/review/check-failure.json)
and [persisted job](../examples/phase5-production-proof/production-job/job.json).
The execution environment contributed concrete launch/path/cache errors. This
run does not establish their sole cause, and no driver installation, dependency
installation, environment repair, elevated rerun or composition rewrite was
attempted after the production failure.

## Verification and capability status

| Requirement | Result |
| --- | --- |
| Original source/audio binding | Passed existing exact completed-job validation; exported audio hash matches source. |
| Complete narration coverage | Passed ordered character spans, contiguous frames 0–1820 and existing production plan audit. |
| Schema, execution references and supported vocabulary | Passed before compilation. |
| Native motion tracks | Passed static no-op/conflict/extent validation. Two `CAMERA_ALREADY_FRAMED` diagnostics remain: simplification detail and neighbour follow resolve to holds. |
| Composition/source artifact integrity | Exported **21 job artifacts** match the job's hashes and sizes; composition, runtime bundle and audio hashes match provenance. |
| Actual runtime/browser errors | Native check failed during browser startup. Dedicated `browserVerify` was not reached. |
| Safe bounds, stable seeking and transition continuity | Unverified; no browser samples. |
| Audio placement/synchronisation in video | Unverified; no render or decoded output. |
| Output resolution/FPS/duration | Resolved plan specifies the required format; no MP4 probe confirms it. |
| Full decode and unexpected black intervals | Not run; no MP4 exists. |
| Representative frame snapshots | Not produced because Chrome could not start. No synthetic or mocked image is offered as a rendered frame. |
| Persisted status/resources | Actual failure, request, source fingerprints, resource samples and generated composition preserved. |

The intended capability studies include articulated actors, a **64.8-world-pixel**
neighbour approach, anchored hand/crank contact, part-addressable inspection and
reassembly, an illustrative water-route connector and transfer tracer, attached
labels, analytic reframing, intensity/depth and persistent identities. These
were **authored and statically resolved, not visually demonstrated** by this
failed attempt. Walking is short and remains a creative weakness. No stair
movement was forced into the story.

Exact slipping-joint mechanics and generic extra-part removal are unsupported;
those events stay in the narration over an inspection or hold. The exploded
view and flow tracer are explicit illustrations, not claims of measured pump
physics or fluid simulation. The many holds and recurring device framing may
feel static. The studio outline is a stylised setting, not a generated complete
greenhouse interior. No recognisability, cinematic approval or autonomous AI
quality claim can be made without actual viewing.

## Measured duration and resources

These measurements describe the failed composition/check attempt, **not rendering
performance**. See [performance-summary.json](../examples/phase5-production-proof/performance-summary.json)
and the original resource samples in `production-job/resources-attempt-1.json`.

| Measurement | Observed value |
| --- | ---: |
| Production attempt wall time | 72.466 seconds |
| HyperFrames check wall time | 71.181 seconds |
| Sampled interval / samples | 72.319 seconds / 16 |
| Render attempts / rendering duration | 0 / unavailable |
| New model requests | 0 |
| CPU | Intel Core i5-12450H, 12 logical CPUs |
| Parent Node sampled peak RSS | 79,806,464 bytes, 76.11 MiB |
| Parent Node cumulative CPU | 0.656 seconds |
| Host RAM / minimum sampled free RAM | 25,459,081,216 / 10,070,319,104 bytes |
| GPU | NVIDIA GeForce RTX 2050, 4096 MiB |
| Whole-device sampled GPU memory / utilisation peak | 562 MiB / 33% |
| Initial disk free space | 20,964,405,248 bytes |
| Logical job artifacts at sampler stop | 3,295,687 bytes |

Named-process queries returned null for every sample, so child Chrome/FFmpeg
CPU and RAM are unavailable. Parent CPU excludes subprocesses. Host free RAM and
GPU readings include unrelated applications; GPU allocation is not this job's
exclusive use. Peaks between samples may be missed. Disk figures precede export;
copies and hard links are logical bytes, not isolated physical disk consumption.
No new TTS/timing execution time is claimed for the reused audio/timing caches.

## Tests, preservation and checkpoint proposal

Before work, **110/110** existing tests passed in 1900.114 ms. With two focused
development-adapter tests, **112/112** passed in 2317.478 ms. The added tests check
source/direction/asset/timing binding and retain production rejection for unknown
references, unsupported illumination and executable/external asset fields.
No existing test changed. Test success does not override the failed native check.

The before/after audit confirms all **1,147 pre-existing tracked/untracked files**
remain byte-for-byte unchanged, with no missing files and an empty Git index.
The manifest excludes ignored runtime/cache files. Selected source audio and
generated composition/runtime hashes were checked separately. Previous reports,
demonstrations, both architecture experiments and all failed AI responses remain
intact. The exported directory is retained as a single-use failure checkpoint;
write-once guards prevent rerunning its prepare/compose/export commands over it.

The [dependency-aware WIP checkpoint proposal](../examples/phase5-production-proof/checkpoint-proposal.md)
lists candidate files, shared compiler/runtime/schema dependencies, overlapping
server/config/client hunks and exclusions. It proposes testing each partial
candidate in isolation after approval; if coupled imports prevent that, one
explicitly unreviewed Phase 5 WIP source checkpoint is safer than fabricated
historical splits. No checkpoint was created. WAV/MP4, credentials, production
jobs, caches and dependencies must remain ignored.

## Exact commands and stopped stages

Executed from the repository root with existing `.env` and installed tools:

```powershell
node examples/phase5-production-proof/checkpoint-audit.mjs before
npm.cmd test *> examples/phase5-production-proof/baseline-tests.txt
node --env-file=.env examples/phase5-production-proof/prepare.mjs
# First offline draft failed HAND_REACH; retained before the authored correction.
node --env-file=.env examples/phase5-production-proof/prepare.mjs
node --check examples/phase5-production-proof/reviewed-adapter.mjs
node --check examples/phase5-production-proof/run-production.mjs
node --env-file=.env examples/phase5-production-proof/run-production.mjs compose
npm.cmd test *> examples/phase5-production-proof/regression-tests.txt
# The compose job failed. No render or resume command was executed.
node --env-file=.env examples/phase5-production-proof/run-production.mjs export
node examples/phase5-production-proof/checkpoint-audit.mjs after
node examples/phase5-production-proof/summarize.mjs
```

The job system's actual native command was `node <configured-cli> check
<job-project> --json`, using its existing native process runner and environment.
Exact arguments/paths, output and duration are retained. `render` is present in
the single-use harness as a guarded resume of a completed composed checkpoint;
this failed job does not meet that condition and the command was **not executed**.
Its intended existing render settings are 30 FPS, `looks` quality and one worker.

Do not rerun preparation/export against this evidence directory or erase the
failure guards. Safe repeatable checks are:

```powershell
node examples/phase5-production-proof/checkpoint-audit.mjs after
node --test examples/phase5-production-proof/reviewed-adapter.test.mjs
npm.cmd test
git status --short
git diff --check
```

Remaining blockers are native Chrome/GPU startup, the CLI's FFprobe visibility,
and writable CLI history/cache readiness in the intended execution context.
After a separately reviewed environment correction, production would still need
real browser bounds/seek review, inspected snapshots, a render and complete
decoded-video verification. The development adapter is outside the default
production implementation fingerprint; its source must also be pinned before
trusting any future cross-revision resume. No further production attempt is
started here. The requested video and visual evaluation remain pending.
