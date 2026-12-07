# Direct HyperFrames cleanup

Branch: feature/direct-hyperframes, based on 173a029.
The user subsequently authorized review, commit and push of this branch only.

Preservation: D:\SuccessStoryStudio-preservation\20261207T052215Z-before-direct-hyperframes

12,265 original files were copied and SHA-256 verified. The backup includes all
Git history, credentials, ignored files and uncommitted work. Source and backup
were revalidated before mutation. Original Git refs and .env remain unchanged.
An additional verified n8n data archive and dependency audit are beside the backup.

Removed from the active toolchain: legacy animation/runtime/rig modules, story
compilers, planning schemas, custom planning/production endpoints, obsolete engine
scripts and associated tests. The narration bridge retains authentication, input
validation, bounded subprocesses, exclusive locking and persisted failures.
Independent media verification was extracted without the custom plan/browser engine.
Whisper uses native HyperFrames with the existing pinned runtime/model.

26 reusable static SVGs preserve the original character, objects, environments
and props without JavaScript or an animation engine. Fonts, licenses and GSAP
remain. The default composition is an existing native proof copied without HTML
changes. Editable root copies are independent of frozen historical originals.

Examples, renders, output, voice-tests, scene records, historical reports and
production jobs are preserved in place. Original protected artifact hashes were
checked unchanged. Broader artifact-directory deletion was rejected by automatic
approval review; the safer cleanup removed an explicit engine-file whitelist and
regenerable compilation caches only. Historical scripts inside evidence bundles
are frozen references, not supported commands. Further artifact removal requires
an individual dependency/preservation review.

The redundant direct esbuild declaration was removed; HyperFrames requires its
installed transitive copy. No packages or models were installed/downloaded.

Validation:
- npm.cmd test: 17 passed, zero failed/skipped.
- npm.cmd ls --depth=0: GSAP 3.15.0 and HyperFrames 0.10.2.
- Native lint: zero errors, two existing timeline-density warnings.
- Native check: passed; runtime/layout/motion/audio/craft checks pass;
  nine layout samples; 15/15 contrast checks pass. No video rendered.
- Real authenticated Kokoro smoke test: both allowed voices completed.
- Existing voice sample: native Whisper tiny.en transcription passed (41 words).
- Existing baseline: 1080x1920, 30 FPS, 1820 frames, 60.666667 seconds;
  full decode passed, seven narration windows with zero measured lag,
  no unexpected black intervals, original SHA-256 unchanged.
- Docker engine 29.9.3 responded. n8n startup/readiness returned HTTP 200, then
  its original stopped state was restored. No workflows were executed.

n8n has 11 stored inactive workflows and no pending executions. V4, V4.1 and V4.2
already use Gemma3. A credential-free inactive V4.2 export is retained under
workflows/research-to-narration.json; reattach Header Auth credentials after import.
Five historical inactive workflows reference Qwen3. Final Ollama inventory lists
only Gemma3; this cleanup issued no model-removal command. Older Qwen workflows
cannot run without their absent model. No live n8n workflow was modified.
The full research workflow and Docker-to-bridge narration flow were not executed.

Baseline: production/jobs/video/cd883d7b-9500-4b57-bb7c-850c6f176426/project/acceptance.mp4
SHA-256: fd6fc8c96b9ad9c197fdaa66fd406590fd14413ef50e4ed873cc4f808444c0db

Storage figures and exact removed-file inventory: local-only cleanup-inventory.json
(excluded from Git).
Observed system free-space changes include external activity and must not be
reported as entirely caused by this cleanup. The earlier large npm/pip cache
estimate no longer applied when deletion ran. Verification-created narration and
transcript records are retained; regenerated compilation caches were cleared.

Finalization review:
- Reverified all 12,265 backup files and the n8n archive SHA-256; backup Git fsck passes.
- Supported workflow exports contain no Qwen3 reference or credential objects.
- workflows/README.md explicitly identifies the five obsolete inactive Qwen3 workflows.
- Generated historical images/audio are untracked from the Git index only; local files
  and historical commits remain intact. Local experiments, caches, credentials and
  backup manifests are ignored. Two pre-existing untracked phase reports remain separate.
- No additional cleanup, dependency installation, model inference or media generation
  is performed during finalization.
