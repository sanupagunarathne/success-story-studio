# HyperFrames-first migration

## Phase 1 boundary

Inspected on 2026-12-01: `hyperframes-engine`, starting at `fc79d12`, clean
working tree. `main` and `legacy-engine` both point to `d7629fa`; leave those
branches alone. No legacy components are deleted, moved or rewritten.

The existing repository already uses HyperFrames to capture HTML, but retains
a custom story compiler, frame samplers, layout rules and animation runtime.
These are useful references, not the foundation of another engine.

New production path:

```text
Existing n8n workflow -> Ollama/Qwen3:4b -> Validate Story
  -> authenticated POST /tts on Windows Node bridge
  -> installed HyperFrames 0.10.2 native Kokoro CLI
  -> Windows production/jobs/<UUID>/narration.wav
  -> FFprobe duration -> structured HTTP response to n8n
```

Phase 1 stops at measured audio. The bridge imports no legacy renderer, planner,
release module or server. Node built-ins handle HTTP, validation, files and
subprocesses. HyperFrames owns synthesis; no custom TTS pipeline is introduced.

## Reusable inventory (preserved in place)

| Existing files | What to preserve for later selective adaptation |
| --- | --- |
| `src/character.js` | SVG head/bones, fixed limb lengths, joint solving, hand/foot targets, pose blending, markup and SVG binding. |
| `src/motion.js` | Idle, walk, run, sit, think, work, climb, disappointment, celebration, point; additional breathe, stand-up, type, jump, push, pull, carry, open-door and greet actions. Planted contact and deterministic seeking are useful references. |
| `src/components.js` | Spotlight, shadow, stairs, desk, rejection symbols, achievement badge, seeded particles, counter, growth chart, title entrance, camera movement and dip transition concepts. |
| `src/registry.js`, `src/scenes.js` | SVG office, workshop, street, stadium, classroom, laboratory, factory, outdoors, theater, concrete and summit environments; marker, trophy, blueprint, prototype, crate and server props. |
| `src/visual-objects.js` | Bulb, prototype, trophy, battery, gear, door, chip, ball, flag, coin and phone artwork. Assembly, illumination, charge/discharge, rotation, opening and pulse concepts. |
| `src/visual-data.js` | Directed information graphs, connection particles, bar/line/area charts, counters and milestone timelines. Correct zero baselines and label formatting. |
| `src/visuals.js`, `src/visual-schema.js` | Layering, camera keyframes, word/letter reveals, bounded component inputs and seekability examples. Preserve examples; reassess custom sampling before any native composition adaptation. |
| `src/timeline.js`, `src/composition.html` | Paused root registration, scene entrance choreography, camera framing, dip/flash/dissolve/match concepts. Custom clocks and scene coordination must not be copied wholesale. |
| `src/studio.css`, `assets/fonts/`, `assets/vendor/` | Black/white/grey identity with red/gold/green/blue accents, Barlow Condensed, local GSAP. Preserve font license and distribution notices. |
| `scenes/`, `media/demo/` | Original, adaptive and cinematic storyboard fixtures, network/prototype/relay/cache metaphors and demo sound. These are illustrative, not verified factual stories or approved production media. |
| `src/story.js`, `src/adaptive.js`, `src/format.js` | Existing validation and format examples. New requirements are 1080×1920, 30 FPS, 60–90 s; future landscape 1920×1080, 30 FPS, 8–12 min. Old 30–900 s bounds are not the new production specification. |
| `src/build.js`, `src/planner.js`, `src/generate.js` | Preserve compiler, structured story examples, output isolation and media checks for reference. Planner is heuristic; research fields and supplied `verified` flags do not verify facts. Legacy generation uses FFmpeg/Flite; new TTS uses native HyperFrames/Kokoro. |
| `src/release.js`, `docs/monetisation.md` | Existing review, rights, provenance and originality check concepts. No publication implemented or invoked here. |
| `test/visuals.test.js`, `test/adaptive.test.js`, `test/release.test.js` | Regression coverage for fixed limbs, cold seeks, chart baselines, schema validation, original story compatibility and review gates. |
| `docs/adaptive.md`, `docs/visual-storytelling.md`, `docs/windows-setup.md` | Retained historical contracts and demonstrations. Old setup paths and main-branch commands are historical; use the current bridge guide. |
| `index.html`, `assets/studio.js`, `meta.json`, `hyperframes.json` | Existing generated demo and HyperFrames scaffold retained unchanged. No build is needed for Phase 1. |
| `workflows/generate-success-story.json` | Legacy loopback port 8787 render-workflow export. It is not the existing four-node production workflow and must not replace it. |
| `voice-tests/` | Existing Adam/Nova/Michael/Emma/George WAV samples and script remain untouched and ignored. Only Adam and Nova are accepted by the new endpoint. |

## Environment inspection

- Node v26.13.1; package requires >=22.19.0. Existing dependencies:
  HyperFrames 0.10.2, GSAP 3.15.0, esbuild 0.28.2. No dependency installation.
- Installed CLI: `node_modules/hyperframes/bin/hyperframes.mjs`. Actual local
  `--help` and `tts --help` were inspected. TTS supports `--text-file`, `--voice`,
  `--speed`, `--output`, `--json`, `--lang`, `--list`.
- Other supported commands include check, lint, validate, inspect, snapshot,
  preview, render, catch-up, audio, timeline, transcribe, models and skills.
  Their presence is not a claim that rendering or transcription was tested.
- Python 3.11.9 at
  `C:/Users/Sanupa/AppData/Local/Programs/Python/Python311/python.exe` already has
  `kokoro_onnx` and `soundfile`. The saved user-level `HYPERFRAMES_PYTHON` points
  there; the original tool shell had not inherited it. Bare `python` resolved
  to Python 3.13, so configure the exact existing 3.11 executable.
- Cache: `C:/Users/Sanupa/.cache/hyperframes/tts/` contains `synth-v4.py`,
  `models/kokoro-v1.0.onnx` (325,532,387 bytes) and
  `voices/voices-v1.0.bin` (28,214,398 bytes). Bridge verifies the native CLI's
  SHA-256 pins before synthesis to avoid downloading absent/damaged models.
- FFmpeg/FFprobe 9.1 full build were found under the existing WinGet
  `Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin`
  directory. This tool shell's PATH omitted them; explicit paths work.
- Available installed plugin skills include HyperFrames, HyperFrames CLI,
  registry and GSAP; HyperFrames and CLI skills plus TTS reference were read.
  The installed CLI also bundles newer skills under `dist/skills/`. No skill
  updates or installations were performed. No composition authoring was done.
- Docker CLI exists, but Docker Desktop's Linux engine pipe was absent even
  outside the sandbox. The live workflow, container image, volume and Ollama
  connection could not be independently inspected. The user's named workflow,
  model and Docker volume were not changed.

## Later phases (plan only)

1. Add factual research and source verification before treating generated stories
   as production material. Keep Ollama's current voice/speed choice contract.
2. Define a creative direction schema supporting varied information flows,
   objects, visual metaphors, typography, charts, timelines and optional actors.
3. Adapt selected SVG artwork and choreography into native seekable HyperFrames
   compositions and supported GSAP animation. Use native audio/caption/render
   capabilities. Do not rebuild the legacy compiler or sampler as a new engine.
4. Add synchronization, captions, music, rendering and visual review incrementally
   with measured quality and resource usage on this laptop.
5. Add rights checks, manual approval, publishing and analytics only when those
   phases are explicitly requested. No auto-publication.

No future phase above is implemented by this change.
