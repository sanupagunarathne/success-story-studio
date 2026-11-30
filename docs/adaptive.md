# Adaptive generation

The engine accepts JSON on stdin, as a file argument, or over local HTTP. It writes one JSON result to stdout in CLI mode. A failed CLI job exits nonzero. A future FastAPI process can call `node src/generate.js -` with a JSON request on stdin or forward requests to the local service. Use a JSON parser for the result.

```sh
npm run --silent generate -- request.json
npm run --silent generate -- - < request.json
npm run serve
curl -s http://127.0.0.1:8787/catalog
curl -s -H 'Content-Type: application/json' --data-binary @request.json \
  http://127.0.0.1:8787/generate
```

The service listens on loopback, port 8787 by default. It holds the request open until a render completes and returns 429 if a job is already in progress. Set `STUDIO_PORT`, `STUDIO_OUTPUT_ROOT`, or `STUDIO_MEDIA_ROOT` when starting the server. The default output root is `renders/jobs` and the default media root is `media` inside the project. The CLI also accepts output and media roots as a second and third argument. In n8n, import `workflows/generate-success-story.json` and invoke it with an Execute Sub-workflow node. The HTTP node expects the same loopback network as the service. Run both on the same host network when using Linux containers, or reach the service through a trusted local proxy. The workflow returns the JSON reply to the caller, including generation errors.

## Request

Supply exactly one of `storyboard` or `brief`. Optional request fields include `workers` (1–4) and a local Flite `voice` (default `slt`). The engine requires FFmpeg and FFprobe. Narration synthesis uses an FFmpeg build with the `flite` filter, or matching prerecorded cues from the local media root. Storyboard demos include short synthesized narration. Sports also includes a locally generated ambient tone and chime.

### Storyboard

The request examples in `scenes/adaptive/` can be used directly. A version 2 storyboard adds these fields to the existing scene format.

| Field | Contract |
| --- | --- |
| `version`, `subject`, `category`, `seed`, `structure`, `hook` | Required. Use version 2 and an unsigned 32-bit seed. The first scene can inherit `hookLines` if its `title` is omitted. |
| `research`, `history`, `illustrative`, `publishingPlatform` | Research is required. History and platform are optional. Set `illustrative: true` for fictional material. |
| `scenes[]` | Ordered scenes using the original duration, actor, camera and title fields. Use either `environment` or `stage`. New fields include `ground`, `shadow` opacity, `factIds`, `camera.ease`, `text`, `transition`, `actions`, `components`, and `props`. |
| `scenes[].text` | `placement` is `upper`, `middle` or `lower`. `align` is `left`, `center` or `right`. `animation` is `rise`, `fade` or `slide`. |
| `scenes[].actions[]` | Supply scene-local seconds in `at`, a `motion`, optional `blend` in seconds and optional `facing`. Stair climbing uses a dedicated shot with the existing stair geometry. |
| `scenes[].components[]` | Select a `type` and pass the corresponding Phase 2 geometry as `value`. Each type can appear once per scene. Direct Phase 2 component fields also work. |
| `scenes[].props[]` | Select a registered `type` and supply `x`, `y`, optional `scale` and optional `accent`. Multiple props may share a scene. |
| `transition` | Global `type` and `duration` in seconds. A scene can override the transition into that scene. |
| `narration[]` | Each cue has `id`, `text`, `start`, `duration`, and `factIds`. Use absolute seconds from the start of the video. The resulting sound fits the cue window. |
| `audio[]` | Each clip has `kind` (`music`, `sfx`, or `narration`), relative local `file`, absolute `start`, `duration`, optional source `offset` and `volume`. Prerecorded narration needs `cueId` and cue-matching timing. |

The built-in registry has eight new environments plus the three original stages. The new environments share the original world coordinate system. Camera easing supports `none`, `sine.inOut`, `power2.inOut`, and `power3.out`. Seeded environment details and particle defaults are stable for the same input and scene order. Fixed output is 1080 × 1920 at 30 FPS. Call `GET /catalog` for the available options.

### Research and brief

In a brief, supply `research` and optionally `seed`, `structure`, `hook`, `history`, `illustrative`, and `publishingPlatform`. Research contains `trendingTopic`, `subjectName`, `currentEvent`, `eventDate`, `researchedAt`, `popularityScore` (0–100), `contentCategory`, `sourceUrls`, and `facts`. Each factual entry needs an `id`, `text`, `verified: true`, and a `sourceUrl` listed in the research. Optional `date`, `role`, `headline`, `environment`, and `motion` guide planning. Fictional examples omit sources and use the illustrative flag.

The planner orders supplied facts and uses their text verbatim in narration. It supports chronological, reverse timeline, failure to success, current event to history, mystery and revelation, comparison, turning point, hidden facts, and milestones. Date-based structures use dates. The other structures use editorial roles such as `current`, `origin`, `setback`, `practice`, `clue`, `pivot`, `reveal`, and `result`. When no structure is specified, the planner uses eligible roles, history, completion rates, and timely recent events to pick one. A seed breaks ties. A future scriptwriter can use the same research contract and submit a fully composed storyboard with fact references in each factual narration cue.

The service treats verification labels as upstream assertions. It checks provenance references and never fetches source URLs. It currently uses rule-based planning and exact text fingerprints. Novel editorial writing, semantic duplicate detection, external trends, publishing, SQLite persistence, and audience metric collection belong upstream or downstream of this renderer.

## Response and memory

Success returns `ok`, `jobId`, absolute `output`, `input`, and `composition` paths, dimensions, duration, frame count, audio mix entries, scene count, seed, and `memory`. A job's `result.json` contains the same record and `request.json` records the submitted payload. The media path refers to the renderer's filesystem. Errors return `ok: false` and `error.code`, `error.message`, and a field or job ID when available.

A future SQLite implementation can store the memory object by `jobId`, index the topic, script, and hook fingerprints, and store `sceneSequence` and engagement as JSON or child rows. Feed previously recorded memory objects back in `history`. The renderer lists exact matches and the planner uses structure frequency and completion rates when choosing an eligible structure. Fingerprints normalize case, Unicode, and whitespace. The script field preserves original narration text.

Raw job media and JSON results remain local. Use a distinct output root for each independent worker if operationally useful. Rendering time depends on clip duration and the local Chromium capture path. The bundled Barlow display font covers Latin text. Flite voices are English and synthetic.
