# Historical first native production episode

This records Episode001's original fixed adapter. Current reusable operations and run instructions are in [AUTOMATION.md](AUTOMATION.md); do not rerun this historical workflow against the new adapter.

Cleanup checkpoint db878ec remains committed/pushed on feature/direct-hyperframes.
Episode 001 implementation is delivered on feature/first-native-episode.
No main or historical branch was merged, pulled or rewritten.

Episode output (local, ignored by Git):
production/episodes/001-twelve-seconds/DELIVERY.md

The finished film is 62.733333 seconds, 1080x1920, 30 FPS, H.264/AAC. It was
rendered once by installed HyperFrames 0.10.2 with one worker. The editable
composition uses direct HTML, SVG, CSS and GSAP; no animation schema, compiler,
rendering engine, abstraction layer or replacement asset planner was introduced.

## Actual workflow

workflow ID: sss001NativeReviewed
execution ID: 43
status: owner creative approval resolved; no downstream publishing
active/scheduled: false
owner creative approval: true (4.20/5); publication: false

Manual trigger -> reviewed topic/source packet -> real Gemma candidate ->
supervised factual/script checkpoint -> prepared Kokoro narration -> prepared
Whisper timing -> unload Gemma VRAM -> native HyperFrames render -> independent
verification -> finished review package -> owner approval Wait.

The source packet and final 153-word script were supervised in this session.
The actual 104-word Gemma draft was retained unapproved: it was too short and
implied an unsupported causal jump. The final script is not an extractive preview
fallback. Narration and timing were generated with real native tools during this
episode, then reused by hash inside n8n to avoid duplicate synthesis/transcription.
The workflow does not automatically research/approve arbitrary new historical
claims or produce arbitrary executable compositions.

## Minimum bridge adapter

The existing Node bridge retains its /tts API and bearer authentication, limits,
exclusive lease and bounded subprocess handling. Five fixed POST operations were
added for this one reviewed episode:

| Operation | Behavior |
| --- | --- |
| /episode/narration | Verify inputs and return prepared native narration receipt |
| /episode/timing | Verify inputs and return reviewed native Whisper timing receipt |
| /episode/render | Verify reviewed source/media hashes, render natively once; refuse overwrite |
| /episode/verify | Decode/probe/correlate the actual MP4 with the existing independent verifier |
| /episode/review | Return the unapproved owner review package |

Each accepts an empty JSON object only. No URL, shell command, executable code,
caller-chosen directory or file path is accepted. A different or edited composition
fails with INPUT_CHANGED until its source and frames receive supervised review.
The renderer environment excludes bridge/API credentials, serves only this episode
and uses a restrictive CSP with connect-src none. This is a trusted supervised
path, not an OS jail for arbitrary hostile code. Unattended Codex generation stays
disabled until credential isolation and usage admission controls are established.

The running bridge uses a Docker-reachable binding with the existing private
.env unchanged. Header Auth remains in existing n8n credentials. The importable
workflow JSON contains no credential objects; attach the existing Header Auth
credential after a fresh import. The source copy is workflows/first-native-episode.json.

## Verified results / review limits

- 19 regression/security tests pass, including bearer enforcement, refusal of
  arbitrary episode paths/commands, retained TTS behavior and retired-route rejection.
- Official native lint/check, preview, frame snapshots and rendering were used.
- Full MP4 decode passes; seven narration windows have zero measured lag;
  correlation exceeds 0.9992; no unexpected near-black intervals.
- Audio is -15.1 LUFS integrated, -1.0 dBFS true peak, 2.2 LU loudness range.
- Nine decoded MP4 frames and the thumbnail were visually inspected. Continuous
  playback/listening remain human review tasks; the owner accepted the uploaded video at 4.20/5.
- n8n scheduling stays inactive. Execution 43 was resumed at its terminal Wait after owner approval. No publishing or monetization submission was performed.

Live local tools: Studio http://127.0.0.1:3003/#project/001-twelve-seconds and
n8n http://localhost:5678/workflow/sss001NativeReviewed . The bridge and Docker
n8n instance remain available for review. Do not rerun the first-episode render
without explicit authorization. See CREATIVE-BASELINE.md for acceptance and preservation.

Production timings, primary sources, licenses and the exact automation table
are in the episode DELIVERY.md and review/*.json. No dependency/model downloads,
new paid service, separate demonstration video or custom engine development was
needed. Optional Python-task-runner warnings inside n8n do not affect this JS-node
workflow; existing Windows Python powers local narration/transcription.
