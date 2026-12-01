# Phase 4 implementation and performance report

Implemented locally on `hyperframes-engine`. No commit, push, branch merge,
automatic publication, live n8n modification, new language model, Python
environment or large rendering dependency was introduced. Existing assets,
legacy scene/compiler code, the original demo and TTS endpoint are preserved.

## Review artifacts

| Deliverable | Location |
| --- | --- |
| Versioned JSON Schema | `schemas/visual-plan.v1.schema.json` |
| Reusable asset catalogue and semantic palette | `visual/asset-catalog.v1.json` |
| Input, timing, Gemma, planning, validation | `visual/*.mjs` |
| Authenticated endpoint | `bridge/server.mjs`, `POST /visual-plan` |
| Complete real model proposal | `examples/phase4/lego-visual-plan.json` |
| Original request and absent-evidence record | `examples/phase4/lego-request.json`, `evidence.json` |
| Native ASR timing/accuracy report | `examples/phase4/lego-timing-report.json` |
| Hand-directed technical proof plan | `examples/phase4/lego-proof-plan.json` |
| Native editable project | `examples/phase4/native-proof/` |
| Rendered demonstration | `examples/phase4/native-proof/phase4-demo.mp4` |
| Decode/format/audio verification | `examples/phase4/render-verification.json` |
| Whisper install/version/licences/disk | `examples/phase4/whisper-installation.json` |
| Importable inactive n8n subworkflow | `workflows/phase4-review-to-visual-plan.json` |
| Request/response and operational contract | `docs/phase-4-visual-planning.md` |
| Tests | `test/visual-plan.test.mjs` plus existing regression tests |

Studio is served locally at `http://localhost:3002/#project/native-proof` using
HyperFrames' persistent background preview, verified by `preview --status` and
HTTP 200. It can also be opened in the HyperFrames desktop app using Studio's
Edit with Framey action. No external sharing or publishing was invoked.

The existing listener on port 3847 is still the previously running Phase 1
process (its unauthenticated `/visual-plan` probe returned 404). Restart it in its
own terminal after review to load the new route. The real HTTP smoke ran the new
bridge code on a temporary loopback port and verified authentication/cached output.

Generated MP4s, WAVs, model caches, production jobs, and `.hyperframes` history
remain ignored by Git. These deliverables are available locally for review;
source export to another machine needs the original job audio or a separately
approved media packaging step.

## Native transcription installation

Installed the official whisper.cpp CPU x64 `b5907` distribution, which reports
**whisper.cpp 1.9.6**, under `.cache/whisper-runtime/b5907/`. Only the CLI,
Whisper/ggml CPU libraries and licences were retained. The ZIP, unrelated
llama/Parakeet/SDL libraries, CUDA packages and Python environments are absent.

Runtime archive source:
`https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip`.
Verified SHA-256:
`ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b`.

The `tiny.en` model is stored at
`.cache/timing/whisper/models/ggml-tiny.en.bin`: **77,704,715 bytes**. Its pinned
revision and SHA-256 are the installed HyperFrames 0.10.2 pins:
`5359861c739e955e79d9a303bcbc70fb988958b1` and
`921e4cf8686fdd993dcd081a5da5b6c365bfde1162e72b08d75ac75289920b1f`.
The source is ggerganov's whisper.cpp distribution on Hugging Face. The exact
runtime file hashes, source locations and retained MIT licence texts are recorded
in the installation report/cache. No larger speech or language model was installed.

Actual installed footprint, including both licences and the installation manifest:
**89,395,112 logical bytes; 89,427,968 allocated NTFS bytes; 17 files**. Allocation
was measured with Windows `FILE_STANDARD_INFO.AllocationSize`. This excludes
small transcription outputs and temporary native conversion files. Existing
Kokoro weights were neither duplicated nor moved.

## Audio timing and recognition quality

Development source: job `9edd748a-8e66-4629-95a7-4f4832c78e9e`, 24 kHz mono
16-bit PCM, **61.769333333 seconds**, measured from WAV chunks. It remains an
extractive preview requiring manual factual review.

Native HyperFrames transcription plus native normalization completed in
**5.228 seconds**. Against the stored synthesis script, normalized lexical
alignment found **162 reference tokens / 163 recognized tokens**, **6.1728% word
error rate**, and **94.4444% exact token matches**. All seven sentence starts had
exact lexical anchors. Four word spans were shorter than 50 ms.

Errors include Mattel→“metal”, Ole Kirk Christiansen→“Old Kirk Kristianson”,
Kiddicraft→“kidacraft”, Billund→“Billand”, and Legoland segmentation. The numeral
“ten” versus “10” also counts as lexical disagreement. Original script spelling
is retained in all narration spans and displayed quotations.

This supports approximate scene boundaries for technical development. It does
not establish word-perfect captions or phonetic alignment. No timestamp ground
truth was manually annotated, no listening test was performed, and transcription
does not verify historical claims. Imported word/phrase timings and explicitly
labelled estimated timing remain implemented alternatives.

The full narration occupies **1,854 visual frames / 61.8 s**, leaving about
30.7 ms after the audio rather than truncating it.

## Actual Gemma test

Used local Ollama with `gemma3:4b`, Q4_K_M, digest
`68ceab7e468a31c988b44d5a4984a0e21f58c4f7158c6ce29c1804babac38df7`.
Context was **6,144**, batch size **1**, with sequential requests and
`keep_alive: 0`. No other language model was loaded by this implementation.

The successful lineage contains **7 local requests**, **2 recorded repairs**,
10,395 prompt tokens and 3,303 output tokens. Accumulated execution time for
those stages was **390.250 seconds**. Four already-generated scenes were reused
for the final transition-reference repair. This is accumulated stage time across
resumed development requests, **not a single uninterrupted cold benchmark**.

Earlier development attempts failed on percentage-like intensity values,
overlapping scene boundaries, duplicate scene arrays, empty-string sentinels,
invalid dimensions and transition references. Failed outputs were rejected.
The smaller scene contract, explicit scene-start grouping, independently checked
schemas, bounded repairs and validated-stage reuse resolved the structural test.
Those failed attempts consumed additional development time beyond 390 seconds.

The resulting proposal covers every narration beat once in **four scenes** and
has zero structural errors. It is not an automatic final film: it has contrast
warnings, invalid iris focal references and moving connector attachments recorded
as capability gaps. The late scene groups several different topics together;
objects and staging are repetitive. These are real limitations of this small
model/prompt combination and require editorial review. Structural validity must
not be mistaken for cinematic quality or factual accuracy.

The existing audio job did not retain an evidence packet. Its example request
therefore supplies empty claims/sources and keeps an explicit missing-evidence
blocker. No LEGO crisis, recovery story, invented statistic or historical
correction was added to fill the topic/narration mismatch.

## Observed resources

Five-second process/Ollama samples observed:

| Measurement | Observed maximum |
| --- | ---: |
| Ollama reported resident model size | 3,494,096,402 bytes |
| Ollama reported VRAM allocation | 1,608,211,496 bytes (about 1.50 GiB) |
| `llama-server` process peak working set observed | 2,708,725,760 bytes (about 2.52 GiB) |
| Planner Node process reported peak RSS | 65,536,000 bytes (62.5 MiB) |
| FFmpeg process peak working set observed | 664,309,760 bytes (about 633.5 MiB) |

These are sampled process/backend measurements, not an isolated whole-system
memory audit. Resident model size, process memory and VRAM overlap and must not
be added together. The sampler initially missed the separately named
`llama-server` process and was corrected; Chromium process peak RAM and Whisper
peak RAM were not reliably measured. No exact overall peak is claimed.
Ollama `/api/ps` returned no loaded models after generation. HyperFrames detected
the NVIDIA RTX 2050 through ANGLE/Direct3D11 for browser capture.

## Native proof and render

The separately hand-directed fixture uses the workshop/fan-community passage:
source frames **997–1491**, 33.233333–49.733333 s. Its **16.5 s**, **1080×1920**,
**30 FPS** MP4 has **495 H.264 frames**, stereo 48 kHz AAC, and is **3,764,222
bytes**. Local rendering with one worker and `looks` quality took **85.300 s**
including CLI setup; HyperFrames' pipeline trace reports about 80.6 s.

Implemented proof mechanics: native sub-compositions, actual audio-offset timing,
reused isometric SVG assembly, object movement, information connectors/markers,
kinetic quoted typography, camera transforms and a focal iris handoff. The
existing full WAV is hard-linked into the proof project, with no duplicate audio
allocation or resynthesis. Native HyperFrames handles its mix and capture.

`npm.cmd run check -- examples/phase4/native-proof --json` passed: zero errors,
zero runtime/layout/motion/contrast warnings, and two reviewed lint density
warnings for 5/11 timed objects. Native snapshots were inspected, followed by
decoded MP4 frames. FFprobe confirmed the format/frame count and FFmpeg decoded
the complete file without errors. Normalized PCM correlation with the intended
source excerpt was **0.9999789 at 0 ms lag** in a ±100 ms search.

The proof tests composition mechanics, not automatic editorial success. Review
limitations are recorded in `native-proof/REVIEW.md`: the prototype looks like
electronics rather than carpentry, the iris is conceptually connected but not
seamlessly matched in scale, and the outer diagram nodes are unlabeled. Audio
was measured rather than heard. Within-scene choreography uses authored timing
fractions anchored to actual sentence boundaries, not verified per-word cues.

## Verification and integration

- **43 automated tests pass**, including the original 22 regressions and 21 new
  checks for schema/catalog drift, unsafe fields/paths, lexical alignment,
  timestamp bounds/staleness, estimates, missing native prerequisites, approval
  propagation, stage reuse, explicit transition repair, invented copy, evidence
  references, capability gaps, native portrait/landscape output, bounded model
  repair, authentication and shared concurrency.
- Actual authenticated HTTP smoke: 401 without credentials, then 200 with the
  cached exact request in about **0.125 s**, with publication readiness false.
- Existing real TTS smoke passed for Adam 0.95 (6.293333 s; job
  `65f35e2d-de20-4694-b2b9-d09be4fc49c5`) and Nova 1.10 (6.122667 s; job
  `4f9ef018-c1cd-47ab-bde8-64420b67c1a0`).
- n8n integration is an inactive importable subworkflow with the V4.2 fields and
  generic Header Auth configuration. No credential is exported. Live n8n import
  and end-to-end execution were not performed; the working production workflow
  was not modified.

## Implemented versus future work

Implemented: versioned planning contracts/catalogue, native tiny transcription,
timestamp imports/estimates, Gemma direction and scene batches, deterministic
timing/reference checks, review blockers, authenticated bridge integration,
generic native geometry/object adapter, technical proof and local render.

Not implemented: trusted manual approval ingestion, automated fact checking,
reviewed quantitative chart bindings, native character/contact adapters, seamless
matched-object alignment, moving graph attachments, true 3D, final captions/music,
full production rendering service, live n8n deployment or publishing. Unsupported
proposals remain visible capability gaps. All narration and visual artifacts
remain **technical development only; not publication-ready**.

The new model catalogue registers selected primitives, object SVGs, character
actions and data concepts. Preserved legacy environment/prop artwork remains in
the repository inventory and is not yet advertised as an adapted native scene
library. The proof uses isometric SVG depth; true 3D remains conceptual.
