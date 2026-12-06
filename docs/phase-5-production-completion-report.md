# Phase 5P completion — verified full-length MP4

**The first complete production proof is available.** New production job
`cd883d7b-9500-4b57-bb7c-850c6f176426` persisted as **completed / verified**, with
one native render attempt. This is **hand-directed original fiction**, “The
Prototype That Learned to Listen.” Technical success is not cinematic approval.

**MP4:**

```text
C:\SuccessStoryStudio\success-story-studio\production\jobs\video\cd883d7b-9500-4b57-bb7c-850c6f176426\project\acceptance.mp4
```

## Confirmed defect and minimal correction

Before edits, the version 3 fingerprint matched and **118/118 tests passed**.
Inspected the entire callback, installed Puppeteer 25.19.0 implementation and
cinematic runtime before launching Chrome.

At timestamp **1 second**, the unchanged callback returned actual JavaScript
`undefined`. Browser diagnostics proved that `camera` has keys `x`, `y`, `zoom`,
`_gsap`, and `camera._gsap.target === camera`. Spreading the camera included that
circular GSAP cache. Puppeteer's installed `ExecutionContext.js` translates
“Object reference chain is too long” / “Object couldn't be returned by value”
into an undefined result. The return statement and asynchronous awaiting were
correct; by-value serialization was the failure.

The correction in `visual/production-verify.mjs` returns only:

```js
camera: { x: camera.x, y: camera.y, zoom: camera.zoom }
```

The callback is now exported as `measureComposition`. Every result is validated
for the expected timestamp/scene, focal measurements, caption measurements,
camera scalars, entity states and bone coordinates. Missing or malformed values
fail with `INVALID_BROWSER_SAMPLE`, timestamp and the failing measurement.
There are no fabricated arrays or substitute samples. Existing HTTP ranges,
explicit readiness, asset restrictions, runtime errors, bounds, sample schedule,
seeking and continuity checks remain active. No composition/runtime changes.

## Tests and browser verification

- **121/121 unit/regression tests passed**, zero skipped. New tests reproduce
  circular-camera serialization and exercise valid and malformed samples.
- **One real-browser integration test passed**, using the actual preserved
  composition, real Puppeteer, GSAP and DOM measurements, not mocked evaluate
  responses. It runs the complete dedicated verifier.
- **99/99 required samples** are valid; zero focal/caption bounds errors;
  backward seeking is stable. There is one environment, so no cross-environment
  continuity pairs apply. All required runtime/font/audio readiness gates passed.
- **Two diagnostic/verification browser launches** were used: single-sample
  reproduction and complete integration/verification, within the three-launch cap.

Actual traces, samples, tests and failures are under
[`examples/phase5-production-completion/`](../examples/phase5-production-completion/).
The actual successful recovery native check on identical inputs was carried
forward with its report hash; it was explicitly labeled reused evidence, not
reported as a new native check. Its existing 19 structural warnings remain.

## Production execution and decoded output

The new job used `createProductionJobs()` and the existing OS-visible production
lease, resource sampler, native process runner, renderer and decoded-video
verifier. A development-only adapter supplies the frozen reviewed plan and
copies the exact preserved composition. Its new checkpoint binds the actual
99-sample browser report, unchanged native-check inputs, current implementation
and extended execution fingerprint. It does not mock acceptance services or
restart planning. The original failed job was never resumed.

Ollama was already unloaded before rendering; both residency reads returned an
empty model list. No inference or eviction requests were needed. Host execution
used the verified existing FFmpeg/FFprobe/Chrome and supported workspace cache.

| Verification | Actual result |
| --- | --- |
| Native HyperFrames | 0.10.2; `looks`; one worker; one render |
| Native render time | **255.1868384 seconds** (4 min 15.19 s) |
| Video | H.264, **1080 × 1920**, **30/1 FPS**, **1820 frames** |
| Duration | **60.666667 seconds** |
| Audio | AAC, 48 kHz, stereo |
| File size | **12,925,336 bytes** |
| Full decoding | Passed |
| Narration placement | Seven correlation windows, all zero measured lag; correlations **0.999864–0.999988** |
| Unexpected black intervals | None detected |
| Persisted job | `completed`, `verified`, attempt 1; lease released |
| MP4 SHA-256 | `fd6fc8c96b9ad9c197fdaa66fd406590fd14413ef50e4ed873cc4f808444c0db` |

The final audit independently confirmed codecs and output hash. Narration
correlation measures audio placement; it does not establish phonetic timestamp
accuracy. Original Whisper timing remains approximate.

## Integrity and resources

**790 prior evidence/job files remain unchanged.** All **15 composition input
files** match the preserved working copy, including narration, HTML and runtime.
Timing, semantic direction, procedural assets and resolved tracks remain bound
by the preserved manifests. No old fingerprint was changed.

Version 4 records the specific verifier correction. Version 5 additionally binds
the measured checkpoint and one-shot reuse adapter, with SHA-256
`4203777d525b29d0b3b0aed4420e155bbe80f0aeb551d4a167d799b93686f7c6`.
It explicitly records a helper entrypoint fix preventing imports from rerunning
preparation; exclusive-write guards remain. Version 5 verification passed after
rendering. No production architecture, dependency or creative asset changed.

The production sampler retained **54 samples over 262.87 seconds**. Parent Node
peak RSS was **106,000,384 bytes**, cumulative CPU **3.141 seconds**; minimum
host free RAM **6,425,145,344 bytes**. Whole-GPU sampled peaks were **1248 MiB**
and **39% utilization** on the 4096 MiB RTX 2050. Named child-process samples
were unavailable; parent CPU/RAM excludes child usage. Free disk was 20.77 GB
before and 16.94 GB afterward; that whole-volume change is not isolated render
consumption. Logical job artifacts were 29,853,608 bytes. Samples may miss peaks
and whole-host measurements include other applications.

## Frames and remaining visual limitations

Five frames were extracted from the **verified MP4** and inspected at 3, 18, 35,
56 and 60.417 seconds:

```text
C:\SuccessStoryStudio\success-story-studio\examples\phase5-production-completion\decoded-frames\at-3s.png
C:\SuccessStoryStudio\success-story-studio\examples\phase5-production-completion\decoded-frames\at-18s.png
C:\SuccessStoryStudio\success-story-studio\examples\phase5-production-completion\decoded-frames\at-35s.png
C:\SuccessStoryStudio\success-story-studio\examples\phase5-production-completion\decoded-frames\at-56s.png
C:\SuccessStoryStudio\success-story-studio\examples\phase5-production-completion\decoded-frames\at-60.417s.png
```

The raw dedicated verifier's 17 screenshots do not apply native timed clip
activation and can show stacked captions. Use these decoded MP4 frames for
visual evaluation; the native renderer correctly activates the timed captions
in the inspected output. The verifier's caption measurements concern the
scheduled caption, not a general text-overlap audit.

The device label still touches its base at 18 seconds, and figures overlap the
planter/plant silhouettes. These are visible readability/staging concerns that
were preserved, not repaired or excused by the technical pass. No subjective
approval, mechanical realism or cinematic quality is claimed. Awaiting the
user's visual evaluation; `publicationReady` remains false.

## Reproduction and stop

Historical commands from the repository root:

```powershell
node examples/phase5-production-final/attempt-three.mjs verify
node examples/phase5-production-completion/evidence.mjs prepare
npm.cmd test *> examples/phase5-production-completion/baseline-tests.txt
node --env-file=.env examples/phase5-production-completion/reproduce.mjs
# Apply the confirmed sampling correction and focused tests.
node --test test/production-sampling.test.mjs
node examples/phase5-production-completion/fingerprint.mjs create
npm.cmd test *> examples/phase5-production-completion/regression-tests.txt
node --env-file=.env examples/phase5-production-completion/browser-integration.mjs
node examples/phase5-production-completion/run-production.mjs prepare
node --env-file=.env examples/phase5-production-completion/run-production.mjs run
node --env-file=.env examples/phase5-production-completion/finalize.mjs
node examples/phase5-production-completion/run-production.mjs verify
git diff --check
```

Browser, render and FFmpeg commands used normal approved host execution. Exact
render arguments/stdout/stderr, decoded verification and resources remain in
the new production job; the evidence directory contains pointers and summaries.
Do not rerun write-once production or finalization commands over this package.
The one-render authorization is consumed. No AI requests, narration/timing
generation, creative changes, installs, models, n8n edits, staging, commits,
pushes or publishing occurred. Work stops here for visual evaluation.
