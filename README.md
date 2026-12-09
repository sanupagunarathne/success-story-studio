# BeyondOrdinary ? launch preparation

Public brand: **BeyondOrdinary**. **Extraordinary stories. Real people.**
Current operations: [private-upload form and reusable reliability changes](docs/PRODUCTION-RELIABILITY.md).
Original008 is creatively approved; execution72 awaits separate upload authority.
Owner requested form preparation only, so publishing/scheduling stay off.010
stopped before narration; no010 retry or011 is authorized.
The internal Success Story Studio repository and native architecture are retained.
Latest checkpoint: the single authorized [Episode009 recovery](docs/FINAL-PRODUCTION-LAUNCH.md) produced separate narration/timing but failed duration and strict in/and alignment. No more generation followed. Original verified Episode008 is prepared as a private YouTube test candidate, subject to owner creative acceptance and separate exact upload authorization. The consolidated report contains activation commands and platform actions; scheduling and publishing remain off.
Current permanent creative direction is [character-driven storytelling](docs/CHARACTER-STORYTELLING.md), from discovery and writing through native composition and independent review. The authorized [Episode008 visual revision](docs/EPISODE008-VISUAL-REVISION.md) stopped at creative review before rendering; its original delivery below remains preserved.
Episode008 is rendered and independently verified, with branded thumbnail,
metadata and a version-bound owner form in execution66. See
[delivery, timings and recovery limits](docs/EPISODE008.md). Episode007 is deferred
with all source and attempt receipts preserved. No video is approved or uploaded.
See [current startup, daily recovery, private reviews and channel verification](docs/BEYONDORDINARY-LAUNCH.md). The three workflows are renamed in place and remain inactive; scheduling and publishing stay disabled. Owner creative approval is always separate.

The checkpoints below describe earlier deliveries and retain their original context.

# Launch implementation checkpoint

Daily multi-domain RSS/Atom discovery, updated active creative guidance, independent visual-claim admission and separate destination-bound publishing controls are implemented. Native YouTube publishing/performance workflows are prepared but not live-tested; all four manual packages are ready. Accounts are unconnected; scheduling/publishing remain disabled. No existing episode was uploaded or approved. See [acceptance matrix](docs/LAUNCH-ACCEPTANCE.md), [account setup](docs/PLATFORM-SETUP.md), [daily operation](docs/DAILY-OPERATIONS.md) and [monetization requirements](docs/MONETIZATION.md).

# Current delivery

Episode006 is rendered and independently verified with complete synchronized captions and a dedicated thumbnail; owner approval is pending in execution59. Saved upstream inputs were reused with zero new AI calls. See [delivery and measured timings](docs/EPISODE006.md) and [daily operation](docs/DAILY-OPERATIONS.md). Scheduling/publishing remain disabled.

Episode005 now includes synchronized native narration captions. The corrected MP4 is technically verified and awaits owner review in execution57; execution56 cannot approve the replacement. Previous episodes, backups and pending executions are preserved. See [operating instructions](docs/CAPTION-OPERATIONS.md) and production/episodes/005-physics-clarke/DELIVERY.md. Scheduling/publishing remain disabled.

# Success Story Studio

Direct native HyperFrames video production with GSAP, local narration and
independent media verification. No custom animation engine or story compiler.

## Structure

- `index.html`, `compositions/`, `DESIGN.md`: the existing native technical
  proof, copied without rewriting its HTML. It is a historical technical study,
  not a new production or an editorially approved film.
- `assets/fonts/`, `assets/vendor/`: original fonts, license and local GSAP.
- `assets/reusable/`: static characters, props and environment SVGs extracted
  from the retired source. Animate them directly with GSAP when authorized.
- `examples/`, `renders/`, `output/`, `voice-tests/`, `scenes/`: preserved historical
  compositions, media and story records. They are not part of the active toolchain.
- `bridge/`: authenticated narration, safe subprocess handling, native Whisper
  launcher and independent verification of existing media.
- `workflows/research-to-narration.json`: sanitized, inactive export of the existing
  n8n V4.2 research/narration workflow, already using gemma3:4b. Reattach its
  Header Auth credential after import; no research/model calls were executed.
- `workflows/narration.json`: inactive n8n narration template. Select an n8n
  Header Auth credential containing Authorization: Bearer YOUR_TOKEN before use.
  No live n8n workflow was changed.
- `production/jobs/`: preserved narration and production records, including the
  verified full-length baseline. Frozen baseline bundles may contain legacy
  runtime assets; they are evidence, not the active production engine.
- `docs/`: current cleanup record plus historical phase reports. Historical
  commands target the retired architecture; do not execute them as current setup.

## Existing tools

Node 26.13.1; HyperFrames 0.10.2; GSAP 3.15.0; Python 3.11 with kokoro-onnx and
soundfile; existing Kokoro/Whisper models; FFmpeg/FFprobe 9.1; Ollama with
gemma3:4b. Docker Desktop and n8n data are protected.

Keep the existing `.env`. `.env.example` lists configuration names and inspected
tool paths without secrets. Never paste tokens into commands, documentation or
workflow exports. No dependency installation is needed for this cleanup.

## Commands

Run from this directory in PowerShell; use npm.cmd if npm.ps1 is blocked:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run check
npm.cmd run dev
npm.cmd run bridge
```

The bridge keeps public GET /health (dependency readiness, no secrets) and
Bearer-authenticated POST /tts. Reusable /episode/{research,narration,timing,composition,render,verify,review} operations accept only `{ "episodeId": "002-apollo-13" }`. They select a contained local episode and require explicit editorial/source approvals before executable work. See [current automation instructions](docs/AUTOMATION.md). The /tts body is topic, narration, voice (am_adam or
 af_nova), speed (0.85-1.15). Output persists a unique job directory containing
script, audio and measured duration. Failures retain metadata. Clients must
inspect health readiness; HTTP 200 alone does not establish tool availability.

Future authorized native work uses `npm.cmd run render -- --output PATH`.
This cleanup did not render a video. No generated planning JSON is required.

Explicit integration/utility commands (these write only the requested
narration/transcription outputs, never video):

```powershell
npm.cmd run test:tts
npm.cmd run transcribe -- EXISTING_AUDIO OUTPUT_DIRECTORY
npm.cmd run verify:media -- EXISTING_VIDEO SOURCE_NARRATION 1080 1920 1820 60.666667
```

The independent verifier checks SHA-256 source integrity, explicit output
dimensions/frame count/duration at 30 FPS, full decoding, narration correlation
and unexpected internal near-black intervals. It does not inspect custom plans,
assess artistic quality or verify factual claims. Its existing PCM buffer limit
is intended for short-form media; longer films need a separately reviewed
verification change. Native HyperFrames check/inspect cover composition checks.

## Research and n8n

Use the already installed `gemma3:4b` for retained project research. No custom
visual-planning model calls remain. No Ollama model-removal command was issued. The final Ollama inventory lists only
Gemma3. Five older inactive n8n workflows still reference Qwen3; they cannot run
without that model. All three latest V4 variants use Gemma3. No active workflows
required migration and none were executed. Docker volumes and credentials were not modified.

See [workflow status](workflows/README.md) for the five obsolete inactive Qwen3 workflows.
See [cleanup record](docs/CLEANUP.md) for backup location, tests and blockers.

Generated media, local experiments, caches and preservation manifests are excluded
from Git. They remain on disk and in the verified backup. The native proof needs
the existing local `assets/narration.wav`; that generated audio is deliberately
not distributed in Git. Two pre-existing untracked phase-report documents are
separate from this cleanup and are not included in its commit.

## First real episode

[Twelve Seconds That Changed Flight - local review package](production/episodes/001-twelve-seconds/DELIVERY.md)
is a completed 62.73-second native HyperFrames film. Its local output directory
contains the MP4, editable HTML/SVG/GSAP, narration, measured captions, thumbnail,
research/licensing notes and an importable inactive workflow.

[Production operation and automation limits](docs/PRODUCTION.md) records what
actually ran. Research, final script and composition were supervised. n8n execution
43 rendered/verified the reviewed package. The owner accepted it at 4.20/5; its terminal approval was resumed without publication.
It reused the episode's prepared native narration and Whisper timing. This is not
fully unattended AI composition. No publishing occurs automatically.

## Repeatable native episode workflow

Use [native-episode-production.json](workflows/native-episode-production.json), with the existing private n8n bridge credential attached after import. It remains inactive with editorial, supervised composition and owner creative gates. Source-grounded research, strict original-script length admission, fresh native Kokoro/Whisper, native rendering, independent verification and thumbnail/metadata are connected. Composition remains supervised because tested Codex filesystem isolation is unavailable on the installed Windows backend. No animation engine or paid service is added. Episode002 delivery is local under production/episodes/002-apollo-13/.
