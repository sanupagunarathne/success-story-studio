# Production and release workflow

The business goal is sustainable, platform-native publishing built around original reporting, clear storytelling, and the studio's black stickman. Release readiness is an editorial decision. Platform eligibility and revenue are controlled by each platform.

## Render formats

Add this optional field to a generation request. Set individual scene durations to the desired running time.

```json
{"format":{"aspectRatio":"16:9","durationSeconds":30}}
```

Use `9:16` for 1080 × 1920 or `16:9` for 1920 × 1080. Both render at 30 FPS. The production range is 30–900 seconds. When `durationSeconds` is supplied it must equal the sum of the scene durations. Landscape places the stage beside the headline and uses the same black character, scene geometry, and palette. Reframe camera endpoints for each version. The original short demo and draft workflow still work.

## Review and approve

```sh
npm run --silent release -- review /path/to/job packet.json
npm run --silent release -- approve /path/to/job
```

For a new render job, the review command drafts a thumbnail from the chosen frame, runs HyperFrames strict checks, and writes `release-review.json`. Use a distinct representative frame for each release. The thumbnail is hashed and exact reuse is flagged against supplied history. The review also looks for repeated hooks, exact script or video reuse, and substantial shared script phrases. A fresh hash alone does not establish originality. An editor must assess whether the story contributes a worthwhile explanation, argument, or synthesis.

A review packet contains the following. Consult the rendered job's `result.json` for the audio IDs and hashes.

| Field | Expected value |
| --- | --- |
| `thumbnailTime` | Timestamp in seconds within the completed video. |
| `metadata` | Object keyed by `youtube`, `facebook`, `instagram`, or `tiktok`. Include a title and description for each destination. Optional fields may include a custom caption, tags, disclosure, or language. |
| `checkedFacts`, `factReviewNotes` | Reviewed fact IDs and notes. Review sources yourself, including context and dates, and check claims in visuals and metadata. The gate checks the recorded review and provenance links. |
| `originalContribution`, `editorialNotes` | Explain what the audience learns and record review of pacing, claims, and repetition. |
| `rights` | One record per rendered audio entry ID (`src` in the result) plus `studio-visuals`, `display-font`, and `animation-runtime`. Record `id`, `source`, `license`, `evidence`, `commercialUse: true`, and allowed `platforms`. Audio entries need the source fingerprint when present or the staged fingerprint otherwise. Keep evidence for music synchronisation and master-use rights, territory, expiry, attribution, and synthetic voices where applicable. |
| `history` | Recent records with `jobId`, `scriptText`, `scriptFingerprint`, `hookFingerprint`, `videoFingerprint`, and `thumbnailFingerprint`. Supply history from all destination channels when available. |

A successful review is `awaiting-approval`. Approval runs only in an interactive local terminal and records reviewer, timestamp, exact review digest, and media fingerprints. Any future publishing adapter must recompute all three hashes against the current review, thumbnail, and video and require the matching approval and destination. Approval remains a local record.

## Analytics contract

Join measurements to the job ID, approved review digest, platform and platform post ID. Record observation timestamp and measurement window. Retain views, impressions, thumbnail click-through rate, average watch seconds, completion rate, and timestamped retention points. Record actual earned revenue with currency, monetised views and revenue per thousand views when available. Use null for unavailable values. Compare similar durations, channels and publication ages before drawing conclusions.

Join outcomes to topic and script fingerprints, hook, narrative structure, scene timing, motion and component usage. Feed completion-rate summaries into the existing planner history. Use versioned editorial experiments for hooks, titles, topics, or animation treatments and assess one meaningful change at a time. Collect genuine platform-reported activity and revenue only.

The current renderer uses supplied research and rule-based story assembly. Independent source verification, originality judgments and rights clearance are human review steps. The system has no external publishing adapters, analytics ingestion, or payment tracking.
