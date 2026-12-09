# BeyondOrdinary operator guide

Latest owner-authorized recovery and exact launch/activation instructions:
[final production and launch report](FINAL-PRODUCTION-LAUNCH.md). The separate009
narration-r1 failed duration and alignment; its one new attempt is exhausted.
Original008 is a prepared fallback candidate, still requiring creative acceptance
and separate private-upload authorization. Historical009 instructions below apply
to the preserved original, not permission for another recovery.

Current state: [Episode009 blocked by an unclear audio/ASR word](EPISODE009.md).
Scheduling, publishing and all workflows are off. The owner explicitly kept009
blocked. No new production, replacement, approval or upload follows from startup.

## Normal startup and shutdown

Run `Start-BeyondOrdinary.ps1` from the project, or its future owner-enabled Windows
readiness task. It checks/starts retained Docker Desktop, n8n, bridge and the
supported secure runtime. Defaults force daily/publishing off; private .env values
cannot activate them accidentally. `-CheckOnly` checks availability without launching
services. A running bridge with different activation flags is refused; drain/stop
it before changing modes. Logs: `.cache/beyondordinary/`.

From the project directory, exact default commands are:

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Start-BeyondOrdinary.ps1
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Stop-BeyondOrdinary.ps1
```

Run `Stop-BeyondOrdinary.ps1` for shutdown. Busy work or an unfinished checkpoint
refuses shutdown. The script drains admission, checks native executions, validates
the saved bridge process identity and stops only the retained services. It preserves
volumes, episodes, failed jobs and owner forms. Do not force-stop an active worker.

## Review, failures and corrections

Use native n8n execution status and `production/automation/latest-notification.json`.
Completion records contain the actual signed private owner form URL; keep its
signature and use the link belonging to the exact delivery version. Approve,
reject and request_correction do not publish. Corrections record a request and do
not silently authorize another render or AI allowance.

On failure, inspect the saved job and episode's `review/` records. Resume only the
documented recoverable checkpoint after explicit authorization. Completed stages
and attempt receipts remain in place. Never change a fresh-run configuration or
start another topic to evade a critic, caption, security or quota rejection.

For009, listen to `production/episodes/009-chemistry-baker/assets/narration.wav`
around26–28s. The owner said the disputed word was unclear. **Leave it blocked.**
No owner-audio authorization file has been issued. If later resolved, only the
audible approved word can receive an exact hash/interval-bound review; incorrect
spoken narration requires a separately authorized recovery. Do not edit the raw ASR.

## First controlled YouTube upload — not authorized yet

After a finished version has owner creative approval and exact upload authorization:

1. Safely stop the idle bridge, then start with `Start-BeyondOrdinary.ps1 -EnablePublishing`.
   Daily production stays off. This switch alone never grants an upload.
2. In the inactive `BeyondOrdinary — 02 Publishing` workflow configure the exact
   approved episode ID, destination `UC9qLDryTv9ue1bNQ5Fkxn1A`, visibility `private`,
   `publishAt:null` and reviewed cover choice. Keep the workflow inactive and run
   manually. Its native form shows the prepared package and version/destination.
3. Owner explicitly authorizes rights, audience and synthetic-media disclosure.
   The workflow checks the connected channel, claims once, uploads privately,
   optionally sets the cover and reads official confirmation. No automatic upload retry.
4. Processing/private is not public publication. Unexpected visibility or an
   ambiguous failure needs reconciliation with the existing native execution,
   grant and actual account. Never rerun the upload node or reset its claim.
5. Return to default startup after the controlled test. Public visibility or
   scheduling needs its own exact authorization; the private test grants neither.

Configure the confirmed grant/video in `BeyondOrdinary — 03 Performance Analytics`
and run manually to read official counts/status. Missing data stays null. Extended
Analytics currently needs the Google API enabled and access rechecked. The separate
read-only audit can diagnose it without publishing or inventing statistics.

Meta workflows are prepared/unimported and require the setup in META-REELS.md plus
separate account/version authorization. Facebook Page Reels are public, so do not
reuse a YouTube private-test authorization. TikTok uses the manual package path.

## Future daily activation — execute only after explicit owner acceptance

The following is a prepared procedure, not an action performed in this task:

1. Resolve blockers and obtain owner authorization for daily production. Confirm
   laptop/host OAuth readiness, local clock/timezone and retained account setup.
2. Drain/stop the idle services, then start with `Start-BeyondOrdinary.ps1 -EnableDailyProduction`.
   Publishing stays off. In n8n enable the production workflow's disabled09:00
   daily, recovery-poll and service-startup triggers, then activate only production.
3. Export the future task with `Export-BeyondOrdinaryTasks.ps1 -EnableDailyProduction`.
   It still writes disabled XML only. Owner imports it in Windows Task Scheduler,
   reviews the current-user/least-privilege settings and explicitly enables it.
   Do not overwrite an unrelated task or enable publishing/analytics schedules.
4. The task starts services at logon and08:55 Asia/Colombo, requests wake/missed-start
   handling, suppresses duplicate instances and retries readiness twice. Actual
   wake requires supported hardware and the logged-in owner session; no arbitrary
   power-loss recovery is guaranteed.

Before09:00 no daily production starts. After09:00 the workflow catches up only
today's missing production, reuses an interrupted checkpoint and skips today's
completed job. Multiple triggers attach to the same durable job. Pending owner
reviews do not block the next day's new job; multiple missed days are not backfilled.
Live scheduling has not been activated/tested here. Publication stays a separate,
version/destination-bound owner decision.
