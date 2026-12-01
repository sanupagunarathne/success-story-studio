# Success Story Studio

Active development is on `hyperframes-engine`. Phase 1 of the HyperFrames-first
migration adds the local native Kokoro TTS bridge. Start with the
[bridge setup and n8n instructions](docs/bridge.md),
[migration inventory and plan](docs/hyperframes-migration.md), and
[Phase 1 verification report](docs/phase-1-report.md).
The existing source, demos, commands and workflow export below are preserved
legacy references. The old `serve`/`generate` pipeline is separate from the new
`bridge` command; do not import the old workflow to replace the existing
**Success Story Studio - Production** workflow.

Phase 4 adds local visual planning through `POST /visual-plan`: see
[the input contract, timing, review gates and n8n integration](docs/phase-4-visual-planning.md)
and [implementation/performance results](docs/phase-4-report.md).
The [versioned schema](schemas/visual-plan.v1.schema.json),
[asset catalogue](visual/asset-catalog.v1.json), and
[development examples](examples/phase4/) distinguish planning from native adapter support.
All LEGO narration and visual examples are technical previews requiring manual factual review.

A local HyperFrames engine for 9:16 motion graphics. The 15-second demonstration follows a black stickman through rejection, persistence, and achievement. It is fictional and silent.

## Run locally

Install Node.js 22.19 or newer, FFmpeg with FFprobe, and Chrome or Chromium. The initial `npm ci` installs pinned dependencies. The composition, GSAP runtime, and Barlow Condensed font are served locally during preview and rendering.

```sh
npm ci
npm run build
npm run check -- --strict
npm run dev
```

Render and inspect the demonstration from the project directory.

```sh
npm run render -- --quality high --strict-all
ffprobe -v error -select_streams v:0 \
  -show_entries stream=width,height,r_frame_rate,nb_frames,duration \
  -of json stickman-demo.mp4
```

If Chromium is installed but HyperFrames cannot find it, set `HYPERFRAMES_BROWSER_PATH` to its executable. Set `HYPERFRAMES_CACHE_DIR` to a private, writable directory if the default cache is unavailable.

The project uses HyperFrames 0.10.2 and GSAP 3.15.0. The composition registers one paused `main` timeline synchronously. GSAP animates its scene-local clocks, camera transforms, entrances, and transitions. The SVG rig samples the elapsed time directly on every seek.

## Generate another video

Copy `scenes/stickman-demo.json` to edit an example. The compiler validates the JSON and writes a self-contained HyperFrames project. An output directory lets separate render jobs use separate projects.

```sh
npm run build -- scenes/my-story.json /path/to/render-job
npx --no-install hyperframes render /path/to/render-job \
  --fps 30 --quality high --strict-all --output /path/to/my-story.mp4
```

Running `npm run build` without arguments regenerates the demonstration in this directory. Existing HyperFrames configuration in an output directory is preserved.

### Story JSON

A story has `version: 1`, an optional `transition.duration` in seconds, and an ordered `scenes` array. Scene starts come from the sum of preceding durations. Durations align to 30 FPS. The default transition is a 0.52-second dip centered on each scene boundary.

| Scene field | Configuration |
| --- | --- |
| `id`, `duration`, `stage` | Unique lowercase ID, duration in seconds, and `theater`, `concrete`, or `summit`. |
| `title`, `accent` | One to three display lines. Accent names are `black`, `white`, `grey`, `red`, `gold`, `green`, and `blue`. |
| `actor` | `motion`, `x`, `y`, `scale`, optional `facing` (1 or -1), and optional `delay` in seconds. |
| `camera` | `from` and `to` both contain world coordinates `x`, `y` and a `zoom` factor. |
| `stairs` | `x`, `y`, `run`, `rise`, `steps`. The `climb` motion uses the same geometry for foot placement. |
| `spotlight`, `rejections`, `achievement` | Spotlight center and size with optional `beam`. An array of rejection marks with position, size and optional angle. Achievement center and radius. |
| `particles`, `desk` | Particles accept `seed`, `count`, and optional `light`. The desk accepts `x`, `y`, optional `scale`, and optional `accent`. |
| `counter`, `chart` | Counter accepts `x`, `y`, `to`, and optional `from`, `prefix`, `suffix`, and `decimals`. Chart accepts `x`, `y`, `width`, `height`, `values`, and optional `accent`. Both accept optional `start` and `duration`. |

Actor motions are `idle`, `walk`, `run`, `sit`, `think`, `work`, `climb`, `disappointment`, `celebration`, and `point`. Walk and run accept optional `period` in seconds and `stride` in unscaled rig units. Climb accepts `travel` in seconds and includes the approach and landing. For a seated work shot, set the desk and actor to the same origin and scale, with the actor facing right.

Check each new story with `hyperframes check /path/to/render-job --strict`. Camera framing and line breaks depend on the supplied story. The bundled Barlow face covers Latin text.

## Project files

| File | Responsibility |
| --- | --- |
| `scenes/stickman-demo.json` | The three timed shots, camera endpoints, and component settings. |
| `src/character.js` | SVG bones, limb lengths, joint solving, pose interpolation, and drawing. |
| `src/motion.js` | Time-sampled actions, planted contacts, and locomotion. |
| `src/components.js` | Scenic objects, lighting, shadows, particles, kinetic titles, data graphics, cameras, and transitions. |
| `src/scenes.js`, `src/studio.css`, `src/composition.html` | Stage layouts, styling, and the HyperFrames root template. |
| `src/story.js`, `src/build.js` | Story validation and local HTML and asset generation. |
| `src/timeline.js` | Scene timing and coordination with the paused HyperFrames timeline. |
| `index.html`, `assets/` | The generated composition, local runtime scripts, and font. |
| `hyperframes.json`, `meta.json`, `package-lock.json` | Scaffold configuration, project metadata, and dependency pins. |

The font's SIL Open Font License is in `assets/fonts/OFL-Barlow.txt`. The bundled GSAP distribution carries its standard license notice.

## Adaptive generation

Version 2 accepts a complete storyboard or a researched brief. The same renderer builds both formats and still accepts the original version 1 storyboard. For the automation contract, see [Adaptive generation](docs/adaptive.md).

```sh
npm run --silent generate -- scenes/adaptive/sports.json
npm run --silent generate -- scenes/adaptive/technology.json
npm run --silent generate -- scenes/adaptive/inventor.json
npm run serve
```

Import `workflows/generate-success-story.json` into a local n8n instance that can reach the service on loopback. Call the workflow with either a storyboard or a brief item. The technology example exercises brief-to-video planning. All three subjects and events are illustrative.

For landscape and vertical production formats, rights and originality checks, and manual approval, see [Production and release workflow](docs/monetisation.md).

## Cinematic visual storyboards

Version 2 scenes can omit the character, stage up to six actors, or combine
physical scenery with a separate graphic layer. The new registry covers
narration-timed object animation, directed information flows, quantitative
charts, counters, milestones, and kinetic text.

```sh
node src/generate.js scenes/visual/visual-storytelling-demo.json renders/jobs media output/visual-storytelling-demo.mp4
node src/generate.js scenes/visual/relay-rewind.json renders/jobs media output/relay-rewind.mp4
node src/generate.js scenes/visual/cache-breakthrough.json renders/jobs media output/cache-breakthrough.mp4
```

Use a fresh output filename for each export. The CLI emits machine-readable
JSON. See [Cinematic storyboards](docs/visual-storytelling.md) for the visual
registry, timing, layout, landscape examples, and the production contract.

For PowerShell transfer, setup, and render commands, see [Windows setup and transfer](docs/windows-setup.md).

## Phase 4B cinematic studies

Native HyperFrames 0.10.2 studies and their source live under `examples/phase4b/`.
A (shared path) and B (lamp assembly) are hand-directed; C (feedback) uses a real
local Gemma semantic direction without manual scene rewriting. Original narration
uses the existing Kokoro/Whisper installation. See the [architecture and commands](docs/phase-4b-architecture.md),
[reference analysis](docs/phase-4b-reference-analysis.md), and [implementation report](docs/phase-4b-report.md).
The authenticated `POST /cinematic-plan` route shares the existing production
slot. `/tts` and `/visual-plan` retain their contracts. These are technical
studies with editorial review required, not an automatic publishing workflow.
