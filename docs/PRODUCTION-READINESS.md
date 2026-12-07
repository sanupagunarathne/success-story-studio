# Production readiness checkpoint

**Acceptance is blocked.** Episode 004 execution 53 stopped at factual review; no narration, composition, MP4 or thumbnail was produced. Initial working checkpoint `32ac781` is pushed on feature/end-to-end-automation.

Implemented in workflows/native-episode-production.json / local ID sssProductionReadyV1:

- Manual trigger and configurable 09:00 daily cron, Asia/Colombo. Workflow inactive; daily node disabled.
- Automatic official Nobel catalogue selection, primary evidence collection and award/person duplicate keys. Public HTTPS sources restricted to NASA, Nobel and MIT; unsafe hosts/redirects refused. Discovery supports documented scientific success stories beyond space, not unrestricted web research.
- Durable per-job/stage checkpoints under production/automation. Existing receipts/hashes reused; bridge lease serializes production. Recoverable interruptions retry twice; quota waits capped at two and 60 minutes cumulative. Factual/auth/security/unknown worker failures stop. No credit purchases or paid fallback.
- Owner-confirmed notifications: native n8n status and local notifications.jsonl/latest-notification.json. Failure notification verified.
- Native signed-form approve/reject/request_correction controls, immutable decisions bound to verified MP4 hashes. Corrections are recorded requests, not automatic rerenders. Historical001?003 decisions protected. Controls were not reached in Episode 004. No publishing.
- Smaller separate writer/critic/native workspaces and future creative guidance: recognizable early subjects, readable labels/captions, varied framing, meaningful space, strong endings and Success Story Studio branding. Credential isolation and offline sandboxed Chromium retained; loopback bridge is Docker-reachable.

## Actual acceptance attempt

Automatically selected Fred Ramsdell / 2025 immune tolerance, with official facts and press-release sources. Discovery 9.95 s; writer 46.19 s; critic 31.66 s. **Total 102.15 s to failure**, including overhead, zero execution restarts and no manual topic/source/prose/composition work. This is not a successful under 20-minute benchmark.

Critic rejected a description that generalized Foxp3 findings into an explanation of how regulatory T cells protect the body; evidence established disease/development links, not that mechanism. The 175-word draft, source evidence and rejection remain unchanged. Future writing instructions constrain descriptions to complete sentences from the original narration; no further generation validated that change.

AI: 178,950 input tokens (110,592 cached); 3,197 output tokens, including 964 reported reasoning tokens. Two completed subscription calls; no additional paid service/credits, install or model download. Exact evidence: production/episodes/004-medicine-ramsdell/review/production-report.json.

Validation: 31 Node tests + 3 Python tests passed; git diff --check clean. Original three video hashes match; backups untouched. Executions 47/52 remain waiting; 53 failed. Episode 003 provisional independent score 4.1/5 remains owner-pending.

## Operation

1. Keep existing Docker Desktop/n8n and sbx daemon available. Start the retained bridge with SSS_MICROVM_ENABLED=1 and BRIDGE_HOST=127.0.0.1; reuse private .env and host OAuth.
2. The local import already uses the existing Header Auth credential. Fresh Git imports need that credential attached. Preserve the older workflows containing waits 47/52.
3. A future authorized Manual production run discovers its own topic/sources and resumes an unfinished recoverable checkpoint. A terminal factual failure remains failed; a new run is a new episode.
4. Inspect n8n and local notifications. Keep signed owner-form links private. Leave daily scheduling disabled until owner acceptance.

Remaining blocker: Episode 004 failed source-grounded metadata review, so the complete fresh-run chain, video/thumbnail and owner controls remain unaccepted. Do not restart Episode 004, weaken review or generate replacement evidence of success. No scheduling activation or publishing integration occurred.
