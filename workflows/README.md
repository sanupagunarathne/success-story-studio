Current exports/status: [consolidated launch report](../docs/ACCELERATED-LAUNCH.md). Production is `sssCaptionVerifiedV1`; publishing/performance are `sssPublishingV1`/`sssPerformanceV1`. The owner-approved read-only audit is `youtube-readiness-audit.json`. All are inactive. Two Meta Reels exports are local/unimported/unconnected; see META-REELS.md. Episode009 execution67 is owner-blocked at caption alignment. Preserve all older waits.

The earlier readiness checkpoint below is historical.

Current readiness export/import ID is `sssProductionReadyV1`, inactive with daily trigger disabled. Automatic discovery and local failure notification were exercised by Episode004 execution53, which stopped at factual review. Native owner form controls are installed but untested end-to-end. See ../docs/PRODUCTION-READINESS.md. Earlier workflow descriptions below are historical.

Current Phase 1 workflow `sssNativeUnattendedV1` is imported locally but inactive. It uses verified mountless microVM authoring/native execution, automated source-grounded script/critic and a terminal owner wait. Episode003 execution52 reached owner approval after documented integration retries. No schedule/publishing. See ../docs/PHASE1-AUTOMATION.md for limits and operation; earlier supervised descriptions below are historical. Preserve execution47 in the separate older workflow.

# Workflow status

Current production export:

- `native-episode-production.json`: reusable native operations with strict episode identity, automated source-grounded script/critic, isolated native composition/validation and terminal owner approval. Inactive; no publishing nodes. See `../docs/AUTOMATION.md`.

Retained historical/reference exports:

- `first-native-episode.json`: historical fixed-adapter evidence; do not rerun against the new adapter. First completed episode, including a real Gemma candidate,
  supervised factual/script/composition checkpoints, prepared native audio/timing reuse,
  actual native render/verification, and an owner-approval Wait. Inactive; see
  `../docs/PRODUCTION.md`. It is not an unattended composition generator.

- `research-to-narration.json`: sanitized V4.2 research reference; uses `gemma3:4b`. Its historical extractive-preview fallback is not approved for production. The new workflow has no extractive fallback.
- `narration.json`: native HyperFrames narration only; no language model dependency.

Both exports are inactive by default. Reattach the n8n Header Auth credential after import.
Never put bearer tokens or credential exports in Git. No live workflow is changed by these files.

## Obsolete Qwen3 workflows

The following five stored workflows were verified inactive in the preserved n8n database.
They are obsolete historical workflows, excluded from the supported direct HyperFrames path.
Do not activate them or use them as current templates. Their Qwen3 dependency is absent from
the final Ollama inventory. The V4.2 export supersedes them; no model download is required.

| Stored workflow | n8n ID | Status | Dependency |
| --- | --- | --- | --- |
| Success Story Studio - Production | `1uXt84wG0ZDy2OVQ` | Obsolete / inactive | Qwen3 |
| Success Story Studio - Research to Narration (Fixed) | `5lajkxe1U8WiVfts` | Obsolete / inactive | Qwen3 |
| Success Story Studio - Complete Research and Narration | `SQvTCUo8knvvQQ9P` | Obsolete / inactive | Qwen3 |
| Success Story Studio - Research to Narration v2 | `MSnjHGjWpnVfATZp` | Obsolete / inactive | Qwen3 |
| Success Story Studio - Research to Narration V3 | `nSBwjqEC8rsbT2cz` | Obsolete / inactive | Qwen3 |

The original workflows remain preserved in n8n and its verified local archive. No historical
workflow, Docker volume or Git branch is deleted or rewritten. Other stored V4 variants
already use Gemma3. Workflow execution and external research were not part of finalization.
