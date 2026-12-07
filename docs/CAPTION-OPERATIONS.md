# Caption-verified native production

Use the inactive `sssCaptionVerifiedV1` workflow. Keep its daily trigger disabled until owner acceptance; no publishing nodes exist. The local correction run uses `resumeOnly:true`; set it false only when authorizing a fresh discovered story. Reuse existing Docker/n8n, host OAuth and loopback bridge (`SSS_MICROVM_ENABLED=1`). No dependency/model installation is required.

Composition agents produce native artwork, scene clips, paused GSAP timeline and a dedicated thumbnail. The controller adds literal native caption clips and visibility sets from approved narration and existing Whisper word spans. No separate animation runtime is introduced.

Mandatory before every new render:

- Exact caption source/audio hashes, full word coverage, monotonic timing with measured outer boundaries and audited estimates only for merged ASR intervals, minimum1.5s phrase holds, two-line46px text and reading-speed limits.
- All local media/font/script references exist; local GSAP loads before the main timeline. Main and thumbnail timelines register and pause correctly.
- Offline native browser checks for both compositions; caption safe-area, contrast, overlap, occlusion and reading warnings block rendering. Caption proof frames are retained.
- Validation/source hashes must match the current source; render caches are keyed to approved source. An old same-duration MP4 cannot substitute for changed input.

Add `data-caption-band="top"` to an existing numeric timed native scene when its lower diagram/title needs space. Otherwise the proven lower caption band is used. Bands remain inside the native composition, not in episode-specific workflow code. The current pattern targets1080x1920. The deterministic aligner supports one-to-one, split/merged compounds and names, Unicode/case normalization, unambiguous contractions and bounded numerical equivalents. Unmatched content still stops; raw Whisper data is never changed. See CAPTION-ALIGNMENT.md for estimates and limits.

Use only the latest owner form. It carries a review ID and MP4 SHA-256; missing/stale values fail closed. Decisions are immutable per review version, preserving prior decisions. Execution56 cannot approve the corrected005 video. Executions47/52/56 remain untouched pending records; corrected005 owner review is57; completed006 owner review is59.

Reusable assets now come from `assets/fonts`, `assets/vendor` and the retained local `assets/audio/production-score.wav` (optional `SSS_PRODUCTION_MUSIC` override), not previous episode folders. Historical001-003 worker protection is intentional. The only episode-specific caption placement lives in its native HTML.

Checks: `npm test` and `python -X utf8 -m unittest discover -s test -p '*_test.py'` (53+12 passed). Review the corrected MP4/thumbnail and decide in the current signed form; keep that URL private. Scheduling and publishing stay disabled. The production improvements are tracked on the automation feature branch.
