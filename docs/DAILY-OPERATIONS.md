# Daily operation

Current workflow: `sssCaptionVerifiedV1` (`workflows/native-episode-production.json`). Daily trigger is disabled, workflow inactive, timezone Asia/Colombo; default cron is 09:00. Change the daily node's cron in n8n only after owner acceptance. There is no publishing integration.

Start Docker Desktop and the existing n8n container (`docker start n8n` if stopped). Keep the existing sbx daemon and host OAuth session available. In the project directory, start the retained bridge in PowerShell:

```powershell
$env:SSS_MICROVM_ENABLED='1'
$env:BRIDGE_HOST='127.0.0.1'
npm run bridge
```

Private `.env` supplies existing credentials/tool paths. Never copy it into the VM or an export. Check `http://127.0.0.1:3847/health`: ready true, busy false. Do not start another bridge or production while busy. Use n8n's Manual production trigger once, with Execution configuration `resumeOnly:false` for an authorized fresh story; `true` only resumes a checkpoint. Caption-alignment/readability failures at composition can resume explicitly after correction; this revalidates saved native source without another AI call. The lease admits one running stage; parallel triggers attach to the same unfinished durable job, not separate productions.

Check n8n execution status and `production/automation/latest-notification.json` / `notifications.jsonl`. These are the only requested notifications. Episode files, evidence, agent receipts, caption/native/verification reports and version-bound owner reviews live under `production/episodes/NNN-topic/`. Keep those directories and existing backups; storage retention is preservation, not automatic deletion.

Use the current signed owner form to approve, reject or request correction. Keep the URL private. The form binds review UUID and verified MP4 hash; outdated/unversioned forms are rejected. A correction decision records the request; it does not silently rewrite/render or publish. Execution57 remains owner-pending for corrected005. Never approve on the owner's behalf.

For shutdown, wait until bridge busy=false and no active production stage; then stop the foreground bridge with Ctrl+C and stop n8n if desired (`docker stop n8n`). Do not delete volumes. Leave the authoring VM stopped/offline when idle. Avoid shutting the laptop during production.

After a restart, start the same services and resume the unfinished job through the manual trigger. Persistent stage files/receipts are reused; no automatic Windows service startup is installed. Native n8n quota/transport waits persist, but an arbitrary laptop power loss is not a proven fully automatic recovery scenario. Live/orphan process leases fail closed; inspect them rather than deleting a lock. Interrupted AI calls consume their existing attempt allowance; do not reset receipts. Unsupported facts, authentication/security failures, corrupt/partial renders and exhausted retries stop for review. Quota waits are bounded to two and 60 minutes total, without credits or paid fallback.

Validation: `npm test`; `python -X utf8 -m unittest discover -s test -p '*_test.py'`; `git diff --check`. Technical passes do not constitute owner creative approval or universal rights clearance.
