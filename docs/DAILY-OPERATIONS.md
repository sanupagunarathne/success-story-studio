# Current BeyondOrdinary operation

Use [BeyondOrdinary launch operations](BEYONDORDINARY-LAUNCH.md) for the current startup/shutdown scripts, disabled Task Scheduler preparation, date-bound daily recovery and private signed approval notifications. The official YouTube channel read succeeded using the owner-connected credential; all production/publishing/analytics workflows remain inactive. Scheduling and publishing are disabled.

The following retained checkpoint describes operation before these launch additions. Its statements that accounts are unconnected and startup scripts do not exist are historical. Existing pending owner decisions remain protected.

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

## Launch additions (disabled)

The active default research code now ranks fresh RSS/Atom candidates across10 configured feeds; it uses credible two-page evidence or falls back to unused evergreen Nobel stories. Ranking values are editorial proxies; no trend popularity or audience numbers are invented. Existing verified performance is considered only when a real official record exists. See production/trends/launch-audit.json.

Keep `$env:SSS_PUBLISHING_ENABLED='0'` for normal startup until separate controlled launch authorization. New workflows `sssPublishingV1` and `sssPerformanceV1` are imported inactive; Google credentials remain unconnected. Daily production09:00 Asia/Colombo remains disabled. Original waits47/52/56/57/59 are untouched. No new episode or launch execution was generated.

Publication is a separate manual flow after creative approval, not an automatic outgoing production branch. Review the exact local package, actual destination, visibility, optional schedule, rights/audience/disclosure and explicit authorization form. `UNCONNECTED` cannot be authorized. YouTube uploads privately first; uncertain outcomes stop for reconciliation. Never replay an upload node. Notifications/receipts additionally live under production/publishing; performance fields without official data remain null. Meta/TikTok packages are manual paths, not claimed live API adapters.

Account setup, eligibility, manual steps and recovery limits: PLATFORM-SETUP.md. Final per-requirement state: LAUNCH-ACCEPTANCE.md. Startup still needs the laptop awake, Docker Desktop/n8n and existing sbx runtime available, local models/tools cached, loopback bridge healthy and host OAuth valid. No new startup service or arbitrary-power-loss recovery guarantee is introduced.

### Exact normal-start commands

After opening Docker Desktop and ensuring the retained sandbox daemon/host OAuth are available:

```powershell
Set-Location C:\SuccessStoryStudio\success-story-studio
docker start n8n
$env:SSS_MICROVM_ENABLED='1'
$env:BRIDGE_HOST='127.0.0.1'
$env:SSS_PUBLISHING_ENABLED='0'
npm run bridge
```

Do not start a second bridge if the retained process already owns3847. Check health in another terminal. At shutdown, wait for idle/no active workflow, stop the foreground bridge with Ctrl+C, then:

```powershell
& "$env:LOCALAPPDATA\DockerSandboxes\bin\sbx.exe" --no-input stop sss-authoring-validation
docker stop n8n
```

Never remove n8n volumes or kill a live production worker. Account credentials, explicit publication enablement and first controlled launch require owner action described in PLATFORM-SETUP.md.
