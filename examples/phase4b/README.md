# Phase 4B review package

All three videos are original technical studies, 1080×1920 at 30fps, with local
Kokoro narration and native Whisper tiny.en timing. No reference footage,
branding, scripts or proprietary object artwork appears in them.

| Study | Direction | Video | Editable source | Plans |
| --- | --- | --- | --- | --- |
| A: A shared path | Hand directed | [13.1s MP4](a-shared-path/a-shared-path.mp4) | [Composition source](a-shared-path/index.html) | [Semantic](a-shared-path/creative-direction.json), [resolved](a-shared-path/resolved-plan.json) |
| B: Light takes shape | Hand directed | [14.5s MP4](b-light-takes-shape/b-light-takes-shape.mp4) | [Composition source](b-light-takes-shape/index.html) | [Semantic](b-light-takes-shape/creative-direction.json), [resolved](b-light-takes-shape/resolved-plan.json) |
| C: Feedback | Actual local Gemma plan, no manual scene rewrite | [13.93s MP4](c-feedback/c-feedback.mp4) | [Composition source](c-feedback/index.html) | [Semantic](c-feedback/creative-direction.json), [resolved](c-feedback/resolved-plan.json), [original model result](c-feedback/gemma-result.json) |

HTML links above are source, not playback surfaces. Use HyperFrames Studio to
edit/preview the native projects, or play the MP4s. Each directory contains its
local assets, design direction, narration script, audio job record, source hashes,
native checks, snapshots, decoded MP4 frames, browser probes and render metrics.
The WAV is a hard link to its original production job on this machine.

The [performance summary](performance-summary.json) includes measured execution,
resource and verification evidence. [JUnit results](test-results.xml) record the
56-test regression run. [Implementation report](../../docs/phase-4b-report.md),
[architecture](../../docs/phase-4b-architecture.md) and
[reference analysis](../../docs/phase-4b-reference-analysis.md) explain the work.

C intentionally retains weak model choices, including repeated labels and unused
proposals. Its diagnostic files distinguish executable output from editorial
approval. It should not be presented as autonomous publication-quality direction.
