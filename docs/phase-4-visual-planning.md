# Phase 4: local AI visual creative director

Phase 4 produces a reviewable visual plan, not a publication approval. It uses the
existing completed audio job, native HyperFrames transcription, and the installed
local `gemma3:4b` model. It does not replace HyperFrames or the existing TTS bridge.

## Start and test (PowerShell)

Stay on `hyperframes-engine`. Do not rebuild the legacy demo to use this feature.

```powershell
npm.cmd test
npm.cmd run bridge
# In another terminal, opt-in development tests against the existing LEGO job:
npm.cmd run visual:timing
npm.cmd run visual:plan
npm.cmd run visual:proof
node --env-file-if-exists=.env scripts/visual-http-smoke.mjs
```

An already-running Phase 1 bridge process does not hot-reload these source
changes. After reviewing the implementation, stop that bridge in its own terminal
and restart `npm.cmd run bridge` to activate `/visual-plan`. Development HTTP
verification used a separate ephemeral server; the existing production listener
and working n8n workflow were left running unchanged.

`visual:plan` makes real local model requests unless an exact completed result is
cached. `visual:proof` consumes that saved example and writes a separate,
hand-directed acceptance fixture and native HyperFrames project. It never edits
the original Gemma plan. See the performance report for actual verification.

## HTTP request

`POST /visual-plan` uses the same bearer authentication and JSON content type as
`POST /tts`. Default body limit is 65,536 bytes. Authentication happens before
planning. Requests share the existing single production slot with TTS; concurrent
requests get 429 and `Retry-After: 5`. Run one bridge process.

The endpoint is synchronous and bounded. Set the n8n timeout above the configured
job timeout; the supplied integration uses 31 minutes for a 30-minute job budget.
An interrupted client can leave a bounded job running. Do not retry immediately;
identical completed inputs reuse their result on the next request.

| Field | Contract |
| --- | --- |
| `topic` | Required nonempty string, up to 200 characters. A label, not permission to invent missing narrative. |
| `narration` | Required exact existing synthesis script, up to 12,000 characters; outer whitespace trimmed. |
| `voice`, `speed` | Required; must match the completed job. Existing Adam/Nova and 0.85–1.15 constraints apply. |
| `audio.jobId` | Required UUID for a job under `production/jobs`. Caller paths are never followed. |
| `audio.durationSeconds` | Required positive number; must agree with actual PCM WAV duration within 2 ms. |
| `narrationMode` | Optional string, up to 100 characters; default `unknown`. |
| `aiReviewPassed` | Optional boolean, default false. Preserved as upstream data, not trusted approval. |
| `manualFactReviewRequired` | Optional boolean, default true. False cannot grant approval. |
| `claims`, `sources` | Optional arrays, at most 200 records each. Strings or objects accepted; absent IDs become `claim-N`/`source-N`. Explicit IDs must be unique ASCII letters/digits/underscore/hyphen, up to 80 characters. Original records are retained in `evidence.json`. |
| `status` | Optional string, up to 100 characters; default `unknown`. No approval semantics. |
| `warnings` | Optional array of up to 100 strings, 600 characters each. Propagated. |
| `aspectRatio` | Optional `9:16` (default) or `16:9`; 30 FPS. |
| `timingMode` | Optional `native` (default) or explicit `estimated`. Imports take precedence. |
| `timestamps` | Optional fingerprint-bound normalized entries; see below. |

Unknown top-level properties are rejected. Additional `audio` response metadata
may be present but is not used to locate media. A missing or changed script,
voice, speed, audio duration, or non-completed job is rejected.

For structured provenance, use:

```json
{
  "claims": [{ "id": "c1", "text": "Exact supplied claim", "sourceIds": ["s1"] }],
  "sources": [{ "id": "s1", "url": "https://example.org/source", "excerpt": "Supporting passage" }]
}
```

`sourceIds`, `sourceId`, and `sourceUrl`, when present on a claim, must resolve to
the supplied sources. Missing bindings are review blockers. All records remain
unreviewed even if they contain `verified: true`. The service does not fetch
source URLs or verify their factual content. Compact generation context includes
at most 12 claim records (400 characters each); the complete packet is preserved
and validated. This is an explicit context budget, not evidence verification.

The complete real development request is
[`lego-request.json`](../examples/phase4/lego-request.json). It deliberately has
empty claims/sources because the audio job did not retain its research packet.

## Imported and estimated timing

```json
{
  "timestamps": {
    "scriptSha256": "SHA-256 of the exact trimmed UTF-8 synthesis script",
    "audioSha256": "SHA-256 of the exact WAV bytes",
    "granularity": "word",
    "entries": [{ "text": "First", "start": 0.04, "end": 0.32 }]
  }
}
```

Times are seconds. Entries must be nonempty, ordered, nonoverlapping, positive
duration, and inside the audio. Granularity is `word` or `phrase`. Phrase imports
never become measured word alignment. Use native `hyperframes transcribe` to
normalize external SRT/VTT/Whisper JSON, then submit the normalized array with
fingerprints. Lexical disagreement is reported; the stored script stays authoritative.

Without an import, `native` requires the pinned cached `tiny.en` weights and
configured executable before invoking HyperFrames. No request installs anything,
selects a larger model, or falls back to a paid engine. If unavailable, return
503; a caller may explicitly resubmit with `timingMode: "estimated"`.
Estimated timing distributes tokens over the audio duration and remains labelled
`estimated`. It is useful for drafting, not proof of synchronization.

Native normalization can interpolate token fragments and zero-duration words.
An exact lexical match does not prove an accurate phonetic boundary. Sentence
anchors use a Levenshtein alignment with the original script; unmatched anchors
are interpolated and labelled. Normalized word error rate above 15%, phrase
timing, and word spans under 50 ms produce review warnings. There is no automatic
retry with another model.

## HTTP response and errors

Success is HTTP 200:

```json
{
  "status": "completed",
  "jobId": "9edd748a-8e66-4629-95a7-4f4832c78e9e",
  "planId": "input fingerprint",
  "cached": false,
  "publicationReady": false,
  "review": { "narrationStatus": "requires-manual-review", "visualStatus": "requires-manual-review" },
  "warnings": [],
  "capabilityGaps": [],
  "plan": { "schemaVersion": "1.0.0" }
}
```

The actual `review` and `plan` objects are complete, not the abbreviated objects
shown above. The plan follows `schemas/visual-plan.v1.schema.json`. A structurally
valid plan may contain capability gaps and still return 200: it is a proposal,
not an executable rendering claim. `validation.nativeAdapterReady` distinguishes
those states. Structural errors return a failed request and retained diagnostics.

Errors use `{status:"failed",error:{code,message}}`. Codes include:

| HTTP | Meaning |
| --- | --- |
| 400 | Invalid request/evidence/timing, stale imported hashes, job mismatch, invalid job ID. |
| 401 / 404 / 413 / 415 | Same authentication/path/body-size/content-type protections as TTS. |
| 429 | Another production request holds the shared slot. |
| 503 | Configured model or native transcription prerequisites unavailable. |
| 502 | Invalid model output or visual plan; one bounded model repair only. |
| 504 | Model/job time budget exceeded. |
| 500 | Unexpected storage/process failure; internal details are not returned. |

`GET /health` retains its existing TTS readiness semantics. It does not assert
that Gemma or transcription are available; planning dependencies are checked by
the planning request. Planning does not require TTS synthesis dependencies to be ready.

## Architecture and storage

`visual/input.mjs` validates the V4.2 boundary. `timing.mjs` uses the pinned CLI
for ASR and normalization. `ollama.mjs` calls loopback Ollama only, with
schema-constrained output, independently validated responses, bounded response
bytes and one repair. `planner.mjs` asks for semantic scene starts, then plans
sequential bounded scene batches. Integer frame scheduling is deterministic.

`schema.mjs` is authoritative for the published JSON Schema and model contracts.
Its validator implements only the JSON Schema keywords used by this schema; it
does not accept caller-supplied schemas. A test prevents generated-schema drift.
`validate.mjs` adds narration coverage, references, timing, action conflict,
layout-bound and capability checks. It cannot infer every misleading metaphor.

```text
production/jobs/<audio-job>/
  script.txt, metadata.json, narration.wav   (unchanged)
  visual/
    timing/                                (audio/script-bound ASR cache)
    <input-fingerprint>/
      request.json, evidence.json, status.json
      creative-direction.json, generation-progress.json
      transition-repair.json                (when cross-scene repair was needed)
      candidate.json                        (also retains rejected plans)
      visual-plan.json                      (successful validation only)
```

The cache key includes input, audio, model digest, schema/catalog versions and
generation settings. An explicit repeated request may reuse already validated
direction/scenes for the exact same fingerprint after interruption. Final
cross-scene validation still runs. `generation.resumedScenes` records this and
`elapsedSeconds` includes accumulated execution time from reused stages, not time
spent between requests. There is one bounded schema/semantic repair per model
call and a separate bounded repair for invalid cross-scene transition records.
Only conventional empty-field sentinels (`none`, `null`, `n/a`) in non-text fields
are canonicalized, with a recorded normalization count; substantive proposals
remain subject to validation and capability reporting.

Plans and failures never change TTS metadata. There is no
durable queue, cross-process lock, automatic cleanup, publishing, or approval
endpoint. Read local artifacts after failure; keep one bridge process and review
disk use. Source text, evidence, prompts/results, and failures remain local.

## Creative and factual boundaries

There is no collection of complete scene templates. Scenes contain positioned
assets, operations, camera instructions, continuity and semantic purpose. The
model chooses arrangement and techniques; reusable geometry and artwork supply
the vocabulary. Scene boundaries are chosen by meaning and mapped onto actual
audio where possible. Techniques have no quotas. Characters are optional;
multiple characters can be proposed, but their native adapter remains a gap.

Black/white/grey form the foundation. Dark and light compositions are supported.
Optional accent defaults: red for danger/conflict/loss; green for progress or
recovery; gold for achievement/value/milestones; blue for information/discovery.
Accent contrast still needs visual inspection, especially on light backgrounds.

Displayed text must quote the supplied narration, with case/whitespace
normalization allowed. Chart/counter/timeline execution requires reviewed value,
unit, date and source bindings; Phase 4 has no trusted human-review record
ingestion, so those quantitative primitives remain blocked capability gaps.
Free numeric chart values are not part of the model contract. Symbolic geometry
can still imply a comparison or causal claim: human review remains mandatory.

All plans are development-only and require manual narration and visual review.
Upstream review/status fields are retained separately. No field lets the model
or n8n grant publication approval. Future approval support must bind a human
review record to exact script, audio, evidence, plan and media fingerprints.

## Native proof adapter

`visual/native.mjs` emits editable native scene HTML, SVG and paused GSAP timelines.
It reuses object artwork and the existing local font/runtime. It does not call
the legacy compiler, introduce a custom renderer, or run a playback loop.
Normalized positions scale to either supported aspect ratio, but landscape still
requires an editorial layout pass, not a squeezed portrait composition.

Implemented: circles, rectangles, static-endpoint connectors, quoted typography,
existing object SVGs, reveal/move/scale/rotate/pulse, prototype assembly, camera
transforms, iris/wipe/dip masks, and narration trimming through native media
timing. Audio is hard-linked to the original WAV; failure to hard-link is explicit.

Not implemented: automatic matched-anchor alignment, moving connector attachments,
arbitrary morphs, character/contact adaptation, full 3D, quantitative data binding,
sound design, final caption system, or automatic render/publish endpoints.
Unsupported selected scenes fail rather than receive silent substitutes.

The 16.5-second proof is a separately authored adapter acceptance fixture using
the actual workshop/community passage. It does not claim automatic cinematic
quality from Gemma or historical reconstruction of LEGO objects.

The model example contains unresolved iris focal references and moving connector
attachments. They are recorded in `validation.capabilityGaps`; it cannot be
automatically adapted as a complete film. The proof supplies its own explicit
supported geometry and focal anchors. Its iris preserves conceptual continuity,
but does not claim seamless scale/position matching across the seam.

After HTML changes, run the full HyperFrames check and inspect snapshots before
rendering. Use the installed 0.10.2 contracts and existing dependency pins. The
proof's local project has its own directory; the original demo stays untouched.

## n8n integration

Import `workflows/phase4-review-to-visual-plan.json` as an **inactive subworkflow**.
Select the existing Header Auth credential (`Authorization: Bearer …`) on its HTTP
node; no token is included in the export. From the existing Review Package output,
call it with Execute Sub-workflow and pass the complete current item. Alternatively
copy its HTTP node into the existing workflow after Review Package.

Do not replace the existing research-to-audio workflow or its Generate Audio node.
Use `host.docker.internal` from Docker Desktop, or `127.0.0.1` for host-native n8n.
Keep existing private binding/firewall practices. Disable automatic retries on this
long-running node. The returned item is a visual planning result; preserve any
upstream fields needed by later nodes using a Merge node keyed to the job ID.

The fragment was structurally checked locally. Import/execution in the live V4.2
n8n installation requires user review; this implementation does not mutate n8n.

## Resource configuration and approved Whisper setup

`VISUAL_CONTEXT_LENGTH` defaults to 6144, batch size to 1, model request timeout
to 240 s, total planning budget to 1800 s, and output limit to 3000 tokens.
See `.env.example` for bounds/configuration. Model calls are sequential and request
`keep_alive: 0` to unload after each call. No other language model is selected.

The opt-in `scripts/install-whisper.ps1` installs the official CPU x64 `b5907`
distribution and the pinned HyperFrames `tiny.en` weights, checks SHA-256 values,
retains MIT licences and records file sizes/hashes in `installation.json`.
It does not install Python, CUDA, Parakeet, or larger weights. Run it only when
explicitly authorised, not from an HTTP request. The timing cache is separate
from the existing TTS cache so Kokoro weights are not duplicated or displaced.
