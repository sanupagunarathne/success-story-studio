# Cinematic visual storytelling

The previous project pinned HyperFrames 0.10.2 and GSAP 3.15.0, used a seekable SVG inverse-kinematics rig, and supported JSON storyboard versions 1 and 2. Its adaptive scenes required one actor and offered flat environments, limited props, a counter, and a small line chart. The upgrade extends the compiler and the existing paused timeline. The original root demo and render jobs continue to work.

## Running the examples

Use Node.js 22.19 or newer, FFmpeg/FFprobe, Chromium, and the versions pinned in the lockfile. These narrated examples use local FFmpeg Flite. A Flite-capable FFmpeg build or prerecorded narration is required. On Windows, set Chromium's executable through `HYPERFRAMES_BROWSER_PATH` if necessary.

```sh
npm ci
npm run build
npm test
node src/generate.js scenes/visual/visual-storytelling-demo.json renders/jobs media output/visual-storytelling-demo.mp4
```

Examples are complete requests with fictional narration and figures. Use `relay-rewind.json` for sports and `cache-breakthrough.json` for a technical problem and breakthrough. For the latter's landscape variant, add `"format": {"aspectRatio":"16:9"}` next to `storyboard` in the request. The graphic panel takes the wider composition's left side, with the headline laid out separately. Reframe the selected actors and visual camera for landscape when necessary.

Use `quality: "draft"` for a quicker iteration, `"standard"` for review, or `"high"` for production. `workers` defaults to one. To make a low-resolution review copy after rendering, run `ffmpeg -i video.mp4 -vf scale=iw/2:ih/2 preview.mp4`. This reduces playback size. HyperFrames still captures at composition resolution.

## JSON scene layer

Use version 2 for the options below. The author controls scene intent and chooses visual components that explain the supplied story. Source, research, and history fields continue to use the [adaptive request format](adaptive.md). Cause and effect and problem and breakthrough are available alongside the previous structures.

| Field | Meaning |
| --- | --- |
| `intent` | The explanatory goal of the scene, for a future visual director. |
| `actor`, `actors` | Optional primary actor and up to five additional actors. Supply existing motion, position, scale and facing. Optional actor IDs are unique in a scene. Primary actor action cues still use `actions`. |
| `stage` / `environment` | Existing physical stages or `abstract`. Concept scenes default to an abstract stage. |
| `title`, `text` | Existing HTML headline and safe-area layout. Use an empty title array for a visual-only scene. Keep critical portrait labels clear of right and bottom player controls. |
| `camera` | World camera with legacy endpoints and optional ordered scene-local keyframes with `at`, `x`, `y`, `zoom`, and `ease`. |
| `visualCamera` | Separate camera keyframes on the 1000 × 900 graphic canvas, centred at (500,450) initially. |
| `visuals` | Up to 32 registered components. All components share the graphic canvas and are sorted by `layer`. IDs are local to each scene and may repeat in adjacent scenes. |
| `transition` | Existing dip, flash and dissolve. `match` cross-dissolves adjacent artwork around a stated `anchor` ID present on both sides. Align endpoints in JSON for continuity. |

Visuals use `id`, `type`, `x`, `y`, `scale`, `rotation`, `opacity`, `layer`, and a semantic palette `color`. Set scene-local `at` and reveal `duration`, plus optional `until` for visibility. Keyframes interpolate position, scale, rotation and opacity. Keyframes and reveal easing support `linear`, `smooth`, and `out`. Values can be sampled on any frame without relying on playback order.

- **Graph** uses labelled circular, square or diamond nodes, optional object icons, and directed quadratic connections. Each wire controls thickness, reveal threshold, curvature, particle count and speed. Links can branch, converge, return or flow in both directions. Node and edge reveal thresholds are fractions of the component reveal window.
- **Chart** supports line, area and bar modes with supplied values, labels, units and optional axis bounds. Bars originate at zero, including negative-valued bars. The primary demo uses four exact fictional observations.
- **Timeline** supports two to five labelled milestones. **Counter** uses bounded decimal precision, prefixes and suffixes, including currency marks. **Type** reveals words, letters or an entire line using the local Barlow font.
- **Object** includes bulb, exploded prototype, trophy, battery, gear, door, chip, ball, flag, coin and phone. Supported effects include illumination, assembly, charging and discharge, rotation, hinge-like opening, and pulse. Every icon can also follow keyed transforms. The prototype uses layered isometric SVG.
- **Actor** retains idle, walk, run, sit, think, work, climb, disappointment, celebration and point. Added actions are breathe, stand-up, type, jump, push, pull, carry, open-door and greet. Multiple actors are independently positioned and timed. Interactions are choreographed with poses, timing and props. There is no collision or automatic contact solver between actors and other components.

A matched anchor can change its illustration type across two scenes. The opening demo uses this for the illuminated idea entering a feedback network and a chip moving into an exploded assembly. It has actors for only 5 of its 30 seconds.

## Automation and maintainability

`src/visual-schema.js` validates component parameters and publishes the registry through the existing `GET /catalog`. `src/visuals.js` handles seekable timing, layers and the graphic camera. `src/visual-objects.js` contains object artwork and animation hooks. `src/visual-data.js` renders and updates network and data components. The original rig and SVG stages stay in their existing modules.

The existing `POST /generate` accepts the same JSON request as the CLI. Configure `jobId` for correlation, `format.aspectRatio`, optional exact `format.durationSeconds`, `fps` (24, 25, 30 or 60, with 30 recommended), `quality`, and `workers`. Durations still follow the existing 30 FPS scene-time grid. The total must also align with the selected output frame rate. CLI arguments are input JSON path, job root, media root, and optional export path. Results include the job ID, output, duration, dimensions, FPS, render time, status and warnings or structured error. Strict rendering stops on HyperFrames warnings. The job retains the request, source audio hashes and memory metadata.

Narration cues may carry validated absolute word timings in `words: [{text,start,end}]`. Schedule visual `at` values relative to their scene and audio events as absolute clips on the existing audio track. A future n8n or FastAPI service can fill these requests with sourced facts, locally generated Kokoro or Chatterbox audio, and Faster Whisper timings. The engine accepts prerecorded local media now. Word-level rendering, automatic adjustment to narration length, live research, and external publishing sit outside this upgrade. The existing release review and interactive approval continue to gate future publishing.

## Remaining work

Broader conceptual object coverage, automatic camera framing of semantic targets, automatic graph layouts, arbitrary SVG morphs, full 3D scenes, object-to-hand contact constraints, and platform-specific overlays beyond the existing layouts are future work. The current library is intentionally SVG-based and lightweight. Add next the verified local TTS/alignment adapter, then scene-safe layout measurement and storyboard-driven caption rendering. Test longer exports and capture memory directly on the target Windows laptop before tuning worker defaults there.

## Change inventory

- Added `src/visual-schema.js`, `src/visuals.js`, `src/visual-data.js`, and `src/visual-objects.js`. They contain validation, composition and sampling, diagrams and data graphics, and procedural objects.
- Added all three complete JSON requests under `scenes/visual/`, this guide, and `test/visuals.test.js`.
- Updated `src/story.js`, `src/adaptive.js`, and `src/planner.js` for optional actors, optional word timing, scene intent and structure handling.
- Updated `src/scenes.js`, `src/studio.css`, `src/timeline.js`, and `src/motion.js` for panel layout, display, timing, camera keyframes and character actions.
- Updated `src/generate.js`, `src/server.js`, and `README.md` for unattended rendering and registry discovery. Regenerated the original default `index.html` and `assets/studio.js`. Updated the planner test name to reflect the expanded structure list.

## Verified renders

All three exports contain H.264 video and AAC narration at 30 FPS. The production assets are under `output/`. Times below are wall-clock generation times on the Cloud development machine and include local audio generation, compilation, encoding, and output verification. Concurrent validation affected those timings. No RTX 2050 performance measurement was taken.

| Export | Duration | Size | Frames | Render time |
| --- | ---: | --- | ---: | ---: |
| `visual-storytelling-demo.mp4` | 30 s | 1080 × 1920 | 900 | 138.9 s |
| `relay-rewind.mp4` | 11 s | 1080 × 1920 | 330 | 77.2 s |
| `cache-breakthrough-landscape.mp4` | 15 s | 1920 × 1080 | 450 | 96.2 s |

Ten Node tests passed. HyperFrames checks passed for the original project and the three new render compositions. Browser tests found no script or asset errors, sampled title and graphic bounds, confirmed advancing information particles, and matched visual state after a backward seek. FFprobe verified the output formats and FFmpeg decoded the streams without errors. Decoded frames were reviewed at scene boundaries and during key actions. The original demo MP4 and the earlier adaptive exports were preserved.
