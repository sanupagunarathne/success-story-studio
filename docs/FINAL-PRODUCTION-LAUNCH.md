# BeyondOrdinary — final production and launch readiness

Continuation from `7071136`, on `feature/end-to-end-automation`, 9 December 2026.
Publishing and persistent scheduling remain disabled. No upload, public release,
owner approval or new episode was performed. No dependency or service was added.

## Finished episode and creative status

Episode009's one authorized new narration attempt is exhausted. Its separate
version is `production/episodes/009-chemistry-baker-narration-r1/`. The original
episode, approved script/research, original audio/raw ASR, inconclusive owner
decision, execution67 and all original receipts remain preserved.

The retained approved Kokoro voice `af_nova`, speed0.95, generated58.036s audio.
That fails the unchanged59–88s admission band. One fresh native Whisper pass
produced176 intervals for176 approved words, but again returned **and** for
approved **in**, index74,24.42–24.48s. `twenty`/`20` is a supported numerical
equivalence; `in`/`and` is not. Strict alignment failed without an override. Cue
readability cannot be admitted without valid word alignment. No speed adjustment,
audio stretching, second generation, ASR edit or owner-word grant was used.

Composition0/2, independent visual critic0/1, renders0. Unused calls are not
authorization to cross the failed narration gates. No009 finished film, thumbnail,
creative assessment, delivery form or publication package exists.

Recovery evidence is in that version's `review/recovery-authorization.json`,
`narration-attempt.json`, `narration-job.json`, `narration-failure.json`,
`timing-receipt.json`, `recovery-timing-result.json` and
`recovery-word-diagnostic.json`. The authorization inventory binds every original
file; the new timing receipt binds the new audio and raw transcript. No receipt
was reset. The host shell's first restricted Docker preflight failed before any
narration call; reviewed host access passed isolated preflight before generation.

**Proposed launch alternative: original Episode008**, subject to the owner's
separate creative acceptance. Its rejected visual-r1 is excluded. Existing
execution66 remains the version-bound owner wait. There is no owner creative
score for the original. Its independent script/visual reviews and native/media
checks passed; the owner must assess the finished playback and rights.

| Candidate artifact | Existing verified value |
| --- | --- |
| Episode | `008-story-09471ae4077500be` |
| Video |68.200s,1080×1920,H.264/AAC,30FPS,2046 frames |
| Video SHA-256 | `9941393f57d86991780a099febe972cd94c05ca348ccf87c4b85b96e88d03ecb` |
| Thumbnail SHA-256 | `8fbecca8aa4a2f5352f5ff3c8b52388eb7f828cafd04f1154963f32687e5b01f` |
| Review ID | `2b13b44c-2ec5-421d-a5b3-8483b0f8448c` |
| Private-test manifest | `64889aa0f11ff12f9b337f269d22d92b9f6e97a224bc7debd2163fd2044a9162` |

Local video/cover: `production/episodes/008-story-09471ae4077500be/episode.mp4`
and `thumbnail.jpg`. Exact title:
**The Yogurt Test That Became a Machine Learning Problem | BeyondOrdinary**.
Description preserves the existing reviewed question and complete narration
sentence, followed by brand hashtags and conceptual-animation/synthetic-narration
disclosure. Full metadata, evidence URLs and copies are in
`production/publishing/packages/<private-test manifest>/`; preparation rechecked
the video/current review bundle and copied exact artifacts. Its manifest says
`publicationAuthorized:false`. No source or existing owner binding was edited.
See [Episode008 delivery and timings](EPISODE008.md).

## Immediate private YouTube test — owner actions

1. Review the original008 film, thumbnail, script, sources and metadata. Open the
   private existing66 form from
   `production/automation/owner-review-2b13b44c-2ec5-421d-a5b3-8483b0f8448c.json`.
   Submit creative acceptance only if acceptable. Nothing here approves it.
2. Separately authorize **this exact manifest/video/cover**, YouTube channel
   `UC9qLDryTv9ue1bNQ5Fkxn1A` (`@beyondordinaryframe`), **private** visibility,
   `publishAt:null`, `uploadCover:true`, rights, audience choice and synthetic-media
   disclosure. A different artifact/destination/cover choice needs a new package
   and authorization. Do not use a creative decision as an upload grant.
3. After that authorization, stop idle services and restart for publishing only:

   ```powershell
   powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Stop-BeyondOrdinary.ps1
   powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Start-BeyondOrdinary.ps1 -EnablePublishing
   ```

4. In n8n, keep **BeyondOrdinary — 02 Publishing** (`sssPublishingV1`) inactive.
   Set **Explicit destination configuration** to:

   ```javascript
   return [{json:{episodeId:'008-story-09471ae4077500be',platform:'youtube',destination:'UC9qLDryTv9ue1bNQ5Fkxn1A',visibility:'private',publishAt:null,uploadCover:true}}];
   ```

   Run its manual preparation trigger. Inspect the prepared package and exact
   version/destination in the native authorization form. The owner chooses
   authorize-upload, rights, made-for-kids and disclosure answers. The controller
   also requires current creative acceptance. Credentials stay in n8n.
5. The existing flow checks authenticated channel identity, claims once, uploads
   privately, sets the cover/disclosure/audience, and reads official confirmation.
   Require the correct channel/video ID, actual private status and successful
   processing; retain execution ID, grant ID and official response. Inspect the
   actual video and displayed cover in Studio. A pending processing result is not
   a completed test. Thumbnail eligibility/display remains live-unverified until
   this test. Do not retry upload on timeout, failed cover or ambiguous response;
   reconcile the existing claim/video through official reads.
6. Configure the resulting grant/video in **BeyondOrdinary — 03 Performance
   Analytics** (`sssPerformanceV1`) and run its manual refresh. Confirm official
   video/channel identity, status and views/likes/comments. Zero is valid; missing
   fields stay null. A new private video may have no usable Analytics rows.
7. Return to default services after the test using stop, then start without
   activation switches. Daily production stays off throughout.

**Public release is a separate owner action.** Authorize the existing official
video ID, exact channel/artifact, public visibility, metadata, audience/disclosure
and release time. In YouTube Studio select that existing private video, review
checks and details, then Visibility → Public → Publish (or the explicitly approved
schedule). Never rerun this upload workflow to change visibility: its immutable
claim is intended to prevent duplicate creation. Capture Studio confirmation and
an official `videos.list` read of the same ID/channel/status. Archive the separate
release authorization/response beside the private receipt; the private grant must
not be rewritten as public authorization. The prepared automation does not provide
a separately authorized in-place visibility-transition operation. Studio is the
launch procedure, with no new adapter needed. [Official metadata/status update
semantics](https://developers.google.com/youtube/data/reference/rest/v3/videos/update).

## Owner activation commands — prepared, not executed with activation switches

Run from `C:\SuccessStoryStudio\success-story-studio`. Default service readiness
starts retained Docker Desktop, n8n, bridge and secure runtime with both flags off:

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Start-BeyondOrdinary.ps1
node --env-file=.env scripts/bridge-control.mjs status
```

After separate authorization for daily production, stop idle services and use:

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Stop-BeyondOrdinary.ps1
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Start-BeyondOrdinary.ps1 -EnableDailyProduction
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Export-BeyondOrdinaryTasks.ps1 -EnableDailyProduction
```

The export is **disabled XML only**. In n8n open **BeyondOrdinary — 01 Content
Production** (`sssCaptionVerifiedV1`), verify timezone `Asia/Colombo`, enable its
three existing disabled triggers (daily09:00, ten-minute recovery poll, service
startup), save and activate only this production workflow. Keep publishing,
performance and platform workflows inactive. This activation authorizes future
production only when the owner explicitly requests it; it is not included here.

For owner-authorized Windows logon/08:55 readiness, import/enable the exported
task only if no task of this name exists (no overwrite):

```powershell
$taskName = 'BeyondOrdinary-Readiness'
if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) { throw 'Existing task: inspect before changing it.' }
$taskXml = Get-Content -LiteralPath '.\.cache\beyondordinary\tasks\BeyondOrdinary-Readiness.xml' -Raw
Register-ScheduledTask -TaskName $taskName -Xml $taskXml | Out-Null
Enable-ScheduledTask -TaskName $taskName | Out-Null
```

Use the owner's interactive account, least privilege, retained Docker login/OAuth
and Sri Lanka clock. The task runs at logon and08:55, requests wake/missed-start
handling and two readiness retries, and ignores duplicate instances. Owner login
and supported wake hardware are required; this is not guaranteed boot-before-login
or power-loss recovery. No task has been registered/enabled by this continuation.

Before09:00 production waits. After09:00 the recovery poll catches up today's
missing job only; it attaches to interrupted checkpoints and skips completed jobs.
It never backfills multiple missed days. Durable date keys, production lease and
upload claims prevent duplicate admission. A factual/caption/security failure
requires its documented owner recovery; startup does not clear it. Pending owner
forms do not automatically approve or block tomorrow's independent job.

Owner notifications remain local/n8n only: check n8n executions,
`production/automation/latest-notification.json` and `notifications.jsonl`. Open
the signed link for the exact delivered version; no email/phone delivery is
configured. Failure notifications and correction requests preserve evidence and
do not grant retries, rendering or publishing.

Safe shutdown:

```powershell
powershell -NoProfile -ExecutionPolicy RemoteSigned -File .\Stop-BeyondOrdinary.ps1
```

Busy/unfinished work refuses shutdown. Finish or inspect its saved checkpoint;
never force-kill a worker, delete a lease, reset an upload claim or remove volumes.
Restart with the intended explicit switches; mismatched running flags are refused.
To withdraw persistent production, disable its Windows task and deactivate n8n
production, then drain/stop and restart with no switches. Existing owner waits and
volumes remain. See [operator guide](OPERATING-GUIDE.md).

## Platform setup — YouTube first

**YouTube Analytics:** In Google Cloud Console select the project owning the n8n
OAuth client (not a new project). APIs & Services → Library → YouTube Analytics
API → Enable. Keep YouTube Data API v3 enabled. In n8n inspect/reconnect the
read-only audit credential for the correct channel with
`https://www.googleapis.com/auth/youtube.readonly` and
`https://www.googleapis.com/auth/yt-analytics.readonly`. If its credential type
cannot request Analytics scopes, use n8n's supported generic Google OAuth2
credential for the audit/report GET nodes, copying its exact callback into that
same Google OAuth client; keep secrets in the credential UI. Do not replace the
working upload credential or request monetary/write access for Analytics.

Manually run inactive **BeyondOrdinary channel and Analytics READ ONLY**. Require
the expected channel and a successful authorized reports response; no rows means
no available data, not API failure or zero performance. A403 insufficient-scope
needs reconsent; service-disabled needs the correct project/API activation. No
new live audit/Google setting change was performed here. This does not block the
private upload's Data API confirmation/basic statistics. [Official report scopes
and availability](https://developers.google.com/youtube/analytics/reference/reports/query).

**Facebook:** Create/configure the actual Meta app's Facebook Login for Business,
callback and owner/Page roles. Obtain Page ID, Page access token and CREATE_CONTENT
task with `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`; complete
required app review/advanced access/business verification/Page Publishing
Authorization for the actual account. After explicit setup authorization, import
`workflows/facebook-reels-publishing.json` inactive. Assign local bridge Header
Auth only to bridge nodes; Page Bearer token to graph nodes and Page OAuth token
header to rupload nodes. Set the actual Page destination/configured supported
Graph version and `metaSetupConfirmed:true` only after account checks. Then require
separate exact-version **public** publication authorization. No private Page-Reel
test exists. [Official requirements](https://developers.facebook.com/documentation/video-api/guides/reels-publishing).

**Instagram:** Confirm professional account linked to the correct Page. For this
prepared Facebook-login path obtain `instagram_basic`, `instagram_content_publish`
and `pages_read_engagement`, plus any required Business Manager permissions for
the actual role. Resolve app access/PPA. Import
`workflows/instagram-reels-publishing.json` inactive after setup authorization;
assign bridge and Meta credentials by host as above. Enter the actual linked
Instagram ID and Page ID, verify identity/permissions, then acknowledge setup.
The prepared local resumable route does not require a new public media host.
Controlled public publishing still needs exact owner authorization. Neither Meta
export was imported/connected/run in this continuation. [Official login/permission
matrix](https://developers.facebook.com/documentation/instagram-platform/content-publishing),
[local workflow details](META-REELS.md).

**TikTok:** After creative acceptance and a separate TikTok-account/version/public
authorization, prepare its manual package with the existing bridge/package path.
In the native app/Studio select the correct account, upload that exact MP4, paste
reviewed caption/hashtags, choose the cover, audience and AI disclosure, preview
and publish only with that authorization. Save the actual URL/media ID and native
confirmation. Manual confirmation is owner-reported, never official API proof;
missing analytics stays null. No internal-team Direct Post workaround is offered.
[Official intended-use rules](https://developers.tiktok.com/docs/en/content-sharing-guidelines).

## Timing, verification and genuine blockers

New009 narration stage89.073s; audio58.036s; Whisper timing7.707s. These exclude
preflight/setup and supervising work and are not finished-production timing.
Original009 failed production421.594s is preserved historical evidence. There is
no new composition/render timing or creative score to report.

Regression:105 Node +17 Python =122 passed. `npm.cmd test` is the Windows npm
entrypoint because the shell blocks npm.ps1. No execution policy was changed.
The683-file historical preservation audit passed with only the previously
recorded009 ledger reservation differing; the old ledger reconstructs exactly.
All46 original009 files also match the recovery's pre-run SHA-256 inventory.
Read-only n8n inspection found all19 workflows inactive and all six owner waits
47/52/56/57/59/66 still waiting. Existing66 form GET returned200 with the correct
review ID/output hash; no decision was submitted.

Default startup initially hit its readiness deadline while retained n8n was
stopped (exit143, no OOM). After restarting that existing container, a check-only
startup passed configuration flags, authenticated isolated preflight and
Docker-to-loopback-bridge connectivity. No container/volume was recreated and no
workflow changed. Services are available, daily/publishing flags false. This
recovery does not prove unattended Windows logon/wake or an activated schedule.
Original episode evidence, waits47/52/56/57/59/66, prior media and rejected008
revision remain preserved. The two pre-existing untracked visual-study documents
are outside this task and excluded from the commit.

Remaining launch blockers are owner creative acceptance of a finished candidate,
exact private-upload authorization, and the first real upload/cover/official
confirmation test. Public release and daily activation need separate authorization.
009 additionally needs a future separately authorized narration resolution; its
single new attempt is spent. Analytics API/scopes and Meta account eligibility
remain setup items, not reasons to delay the independent YouTube test. Mechanical
checks do not certify factual truth, rights, audience response or monetization.
