# BeyondOrdinary launch preparation

Current checkpoint: [Episode009 is owner-blocked](EPISODE009.md), and [independent launch preparation](ACCELERATED-LAUNCH.md) is complete within documented limits. The three owner-approved inactive updates are imported; new Meta exports remain local/unconnected. The read-only audit now checks Analytics access, which Google reports disabled/not previously used. Use [current operations](OPERATING-GUIDE.md); checkpoints below retain their original scope and test counts.

Public identity: **BeyondOrdinary** — **Extraordinary stories. Real people.**
Internal repository, bridge identity, workflow IDs and architecture are preserved.

Latest owner-directed continuation: [Episode008](EPISODE008.md) is rendered,
verified and waiting at version-bound owner review66. Episode007 is deferred with
all artifacts/receipts preserved. Its [earlier blocker](EPISODE007.md) remains
historical evidence. Execution59 belongs to the previous Episode006 delivery.

The three production workflows are renamed in place:

| ID | Name |
| --- | --- |
| sssCaptionVerifiedV1 | BeyondOrdinary — 01 Content Production |
| sssPublishingV1 | BeyondOrdinary — 02 Publishing |
| sssPerformanceV1 | BeyondOrdinary — 03 Performance Analytics |

All remain inactive. Existing credential references and execution history are
retained. The separate inactive read-only channel audit performs only GET
`channels.list?part=id,snippet,status&mine=true`; it has no publishing nodes.

## Owner reviews

Execution59's exact signed runtime URL was recovered from saved Wait-node
metadata and GET-checked successfully. Private local record:
`production/automation/execution59-owner-link.json`. No decision was submitted.
Do not reconstruct or strip the signature, or share it publicly.

Future completions persist title, video/thumbnail paths, status, execution ID,
review UUID, output hash and **$execution.resumeFormUrl** through the authenticated
bridge before entering the native owner Wait form. Records live in
`production/automation/owner-review-REVIEW_UUID.json` and the existing local
notification log. The URL is execution-bound. The form retains approve, reject
and request_correction; decisions still verify media and complete artifact hashes.
Corrections are recorded requests, never automatic new generation or publication.

## Startup and shutdown

From the repository, run these local scripts with PowerShell. If Windows blocks
unsigned local scripts, use process-local `-ExecutionPolicy RemoteSigned` as below;
no machine policy change is required:

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Start-BeyondOrdinary.ps1
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Start-BeyondOrdinary.ps1 -CheckOnly
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Stop-BeyondOrdinary.ps1
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Export-BeyondOrdinaryTasks.ps1
```

Startup serializes launches, detects/starts existing Docker Desktop and n8n,
detects/starts the retained sandbox daemon, checks dependency readiness and secure
preflight, and verifies n8n-to-host connectivity. Deadlines are bounded. It starts
no episode itself and forces publishing off. Logs/process receipt are under
`.cache/beyondordinary/`. Secure preflight can wake the existing VM and probe the
ordinary subscription allowance; it makes no creative/model call.

Shutdown atomically drains the authenticated bridge and refuses a busy lease or
unfinished production checkpoint, including a quota wait. It stops n8n and the
existing VM, then terminates only an idle bridge matching its recorded PID,
creation time and command. It never deletes volumes or checkpoints. A bridge
started in another console needs that console's normal graceful stop. Pending
owner forms remain stored and become accessible again when n8n starts.

Task export writes **disabled XML only**; it registers/enables nothing. It prepares
interactive-user logon and daily08:55 Colombo readiness, wake/start-when-available,
duplicate suppression and two five-minute readiness retries. Laptop sleep,
firmware wake support, an unlocked/logged-in desktop and working host OAuth remain
environment constraints; no arbitrary power-loss guarantee is made. Obtain owner
authorization before importing/enabling the task or enabling any daily trigger.

## Disabled daily recovery

`SSS_DAILY_ENABLED=0` by default. Even an authenticated daily request is refused
until explicitly enabled after acceptance. The workflow's09:00 Colombo schedule,
ten-minute recovery poll and n8n-startup trigger are all disabled. On future
authorized activation they share `/automation/daily`; manual production remains
separate and requires run authorization.

The bridge computes the calendar date in Asia/Colombo itself. Before09:00 it
returns not_due. After09:00 it creates or resumes one date-bound durable job under
`production/automation/daily/YYYY-MM-DD.json`. Restarts reuse that mapping; a
failed job remains failed for that date. Completed production waiting for owner
approval counts as produced and does not block the following day. No old missed
dates are backfilled. If an older job is unfinished, today's record attaches to
that checkpoint instead of starting a competing production.
An explicitly authorized manual episode completed today also counts toward
today's target; enabling recovery later that day does not create a duplicate.

Each daily loop has an execution owner. Duplicate polls attach without advancing
stages. A new execution may recover an abandoned checkpoint only after a20-minute
grace beyond its last checkpoint/retry time, while holding the existing
cross-process lease; a live child/orphan lease still refuses takeover. The old
execution cannot advance a job after ownership transfers. Retry budgets and AI
attempt receipts never reset. Interrupted AI work may exhaust its budget and stop;
checkpoint recovery does not imply a fresh inference allowance.

Child launchers now register host Python/native subprocess PIDs in the existing
production lease. Tracking failure terminates the child instead of continuing
untracked. Dead-owner recovery still refuses a live recorded child; damaged
leases and ambiguous VM state require inspection. This improves restart safety
without claiming recovery from every possible host/VM crash.

Episode007 exposed a main-only completeness check: a timed-out first composition
passed native main validation but omitted its thumbnail. The controller now
checks both native projects before admitting composition success. An explicit
resumeOnly recovery of that specific saved ENOENT checkpoint requires one normal
composition call used, a passing saved main check and unchanged script/audio/ASR
receipt hashes. It archives the failed job and uses only the remaining standard
correction. It cannot recover authentication/security errors or exhausted calls;
no default limit or attempt receipt is reset.

## YouTube verification and OAuth

Read-only official API verification on2026-12-08 succeeded for:

- Channel ID: `UC9qLDryTv9ue1bNQ5Fkxn1A`.
- Display title: **Beyond Ordinary**; handle: **@beyondordinaryframe**.
- Connected n8n credential: **BeyondOrdinary YouTube**, used by publishing and
  performance nodes. No token or client secret was exported to the workspace.
- API reported public channel, long uploads eligible, monetization disabled.
  These are channel properties, not an authorization to upload or YPP acceptance.

The owner confirmed Google OAuth Audience is **In production**. Google's seven-day
refresh-token expiry applies to external Testing apps requesting YouTube scopes,
so it is not the expected limit for this production app. Tokens can still be
revoked/expire for other reasons. Keep supported reauthorization in n8n and
monitor authentication failures; never fall back to copied tokens or paid APIs.
See [Google OAuth token expiration](https://developers.google.com/identity/protocols/oauth2#expiration).

The installed n8n YouTube credential defaults include youtube, youtube.upload,
youtube.force-ssl and partner/audit scopes. The authenticated channels.list proves
channel-read access; exact granted scopes/customizations and remaining write
permissions were not exposed or tested by an upload. For a future owner-reviewed
reauthorization, request only the scopes needed for this workflow (channel read,
upload and video/thumbnail/status management); partner/channel-audit access is not
used. Follow [official scopes](https://developers.google.com/youtube/v3/guides/auth/server-side-web-apps#identify-access-scopes)
and [channels.list](https://developers.google.com/youtube/v3/docs/channels/list).
No OAuth console setting, scope or credential was silently changed.

Instagram/Facebook/TikTok remain manual packages. No API connection is claimed.
Publication remains separately version/destination-bound, explicitly authorized
and disabled. Revenue/creative quality cannot be guaranteed by these checks.

## Validation and acceptance limits

All86 prior regression cases are retained. Final suite:85 Node and15 Python
tests pass (100 total); staged whitespace checks pass. Added cases exercise local
date admission, late start, restart/date deduplication, checkpoint ownership,
manual delivery counting toward today's target, disabled scheduling, shutdown
admission, child tracking failure, main/thumbnail completeness and full critic
context. These isolated tests do not establish live creative acceptance.

Live checks passed for secure startup/readiness, duplicate startup detection,
idle shutdown/restart, Docker-to-bridge connectivity, official YouTube channel
identity and execution59 form GET. A live mid-production shutdown test was
rejected by automatic approval review as potentially disruptive; an isolated
busy-request test confirms no quiescing mutation occurs in that case. Windows
logon/wake execution and enabled daily catch-up have not been live-tested because
all task/workflow scheduling remains disabled.

All511 prior episode files other than the intentionally extended topics ledger
retain their hashes; removing only the new007 reservation reproduces the prior
ledger hash. Existing backups/media/manual packages and pending owner waits are
preserved. The two pre-existing Phase5Q documents remain untracked and untouched.
No service, dependency or model was installed; no publication grant/upload was
issued. Further Episode007 AI or rendering requires new owner direction.
