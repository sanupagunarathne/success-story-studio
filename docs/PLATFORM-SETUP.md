# Current connection checkpoint

For the current ordered owner actions and private-first YouTube launch procedure,
use [final production and launch readiness](FINAL-PRODUCTION-LAUNCH.md). It includes
the read-only Analytics scopes, prepared Meta connection actions and manual TikTok
path. Other platform setup does not block the YouTube test.

Latest status: [consolidated launch report](ACCELERATED-LAUNCH.md). The owner reports all four accounts created and Facebook/Instagram linked in Business Suite. YouTube channel access is live-verified; its Analytics API is not enabled/used in the project. Prepared [Meta native Reels exports](META-REELS.md) are unimported and need app permissions/credentials and controlled tests. No upload occurred. Use OPERATING-GUIDE.md for explicit startup switches; setup checkpoints below retain their historical context.

The owner connected **BeyondOrdinary YouTube** to publishing/performance nodes and confirmed OAuth Audience is **In production**. A read-only official API request verified channel **UC9qLDryTv9ue1bNQ5Fkxn1A**, **@beyondordinaryframe**, on2026-12-08. See [current verification and scope limits](BEYONDORDINARY-LAUNCH.md#youtube-verification-and-oauth). No upload occurred; all workflows and publishing remain disabled. Instagram/Facebook/TikTok retain manual packages only.

The setup instructions below are retained; their introductory unconnected-YouTube status predates this checkpoint.

# Account connection and controlled publishing

No platform accounts are connected. Nothing has been uploaded. The owner requested preparation for all four platforms; this is not authorization to upload an existing episode. Existing creative waits47/52/56/57/59 remain separate and preserved.

## YouTube (implemented workflow, awaiting live authorization)

1. Owner creates/selects the channel and Google Cloud project, enables YouTube Data API v3 and configures the OAuth consent screen. Do not enable billing or buy quota/credits.
2. In n8n at http://localhost:5678 create a **YouTube OAuth2 API** credential. Use a Web OAuth client and copy the EXACT callback URL displayed by n8n into Google's authorized redirect URIs. Store client secret only in the credential UI; authorize the correct channel/Brand Account. The installed node uses `youTubeOAuth2Api`; use its required scopes, including upload and authorized video management. API application/OAuth review, test-user limits and token expiry must be resolved through Google's supported process.
3. Attach this same credential to every Google/YouTube node in `sssPublishingV1` and `sssPerformanceV1`; attach the retained Header Auth credential only to local bridge nodes. Never export secret values. Existing imported workflows remain inactive.
4. Before any controlled upload, owner approves the exact creative version, chooses episodeId, actual `UC...` channel ID, visibility and optional future publishAt in the publishing configuration. Default placeholder `UNCONNECTED` cannot be authorized. The workflow checks the authenticated channel identity before claiming the upload.
5. Only after explicit launch authorization, start the bridge with `SSS_PUBLISHING_ENABLED=1`; keep production scheduling disabled. Manually run the publishing workflow, inspect its complete package, and explicitly authorize that one destination/version in its signed form. Answer rights, audience and synthetic-media choices. Cancel stops before authorization. One destination does not authorize another.
6. The official native n8n YouTube node uploads privately, using its resumable/chunked implementation. Optional `uploadCover:true` attempts the supplied verified cover only when the channel/API permits it. Disclosure and audience status are then set with the authorized visibility. Scheduled publishing requires explicit public intent and is submitted private with publishAt. Confirm official status/URL; pending/private is not reported as published. No upload node automatically retries.
7. For an interrupted/ambiguous upload, inspect the existing account/video first. The immutable upload claim prevents another create request. Reconcile via the official read/confirmation path with the original grant; never reset claims, rerun the upload node or blindly make a new grant. Cross-restart byte-offset recovery is not implemented; no duplicate-safe recovery is claimed beyond this fail-closed behavior.
8. `sssPerformanceV1` reads official views/likes/comments and refreshes publication status for a confirmed grant/video. Configure those IDs explicitly. Watch time, duration, completion, retention, growth and revenue remain null unless separately supplied from authorized official reports. Owner-entered values are labeled unverified; no revenue is invented.

Official references checked2026-12-07: [upload](https://developers.google.com/youtube/data/guides/uploading_a_video), [resumable protocol](https://developers.google.com/youtube/data/guides/using_resumable_upload_protocol), [video status/disclosure/scheduling](https://developers.google.com/youtube/data/reference/rest/v3/videos), [current quota/compliance](https://developers.google.com/youtube/data/guides/quota_and_compliance_audits). Current docs do not support the older blanket claim that every unaudited YouTube upload is forced private. Verify your actual project's restrictions and remaining quota. Custom Shorts covers vary by channel/current rollout; [official thumbnail help](https://support.google.com/youtube/answer/72431) describes Studio support, while [Shorts help](https://support.google.com/youtube/answer/10343433) also documents frame selection. Cover API compatibility has not been live-tested here.

## Instagram Reels and Facebook Reels (manual launch path)

Owner connects a real Instagram professional account and/or Facebook Page, chooses the Meta app/login product and completes required permissions, roles/business verification and app review. Keep tokens in n8n credentials. For Instagram Login the current publishing scopes include instagram_business_basic and instagram_business_content_publish; Facebook Login uses the corresponding Instagram/Page permissions documented for that product. Check actual account eligibility before promising automated publishing.

Official Instagram flow: create a Reels container, upload via the supported local resumable path or authorized media URL, check readiness, then media_publish. Official Facebook Page flow: initialize video_reels upload, transfer media, then finish with authorized video state and disclosure. No public media server or new infrastructure has been added. These platform-specific network adapters are NOT wired or live-verified in this cycle; the reusable authorization ledger/manual packages are ready. Do not imply a successful API integration from a package or mocked test.

References: [Instagram content publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing), [Facebook Reels publishing](https://developers.facebook.com/documentation/video-api/guides/reels-publishing).

## TikTok (manual launch path; Direct Post use-case restriction)

The official [content-sharing guidelines](https://developers.tiktok.com/docs/en/content-sharing-guidelines) exclude a utility solely for accounts managed by the developer/team. This project cannot assume Direct Post audit eligibility. Do not bypass that rule. A future eligible public app would require registered-app approval, creator-info/visibility consent UX, video.publish and the audit; unaudited restrictions remain. [Direct Post reference](https://developers.tiktok.com/docs/en/content-posting-api-reference-direct-post). No TikTok uploader is enabled or represented as live-working.

## Manual packages for all four

`production/publishing/manual-packages.json` indexes four Episode006 packages. Each includes video.mp4, cover.jpg, exact script, source/factual evidence, rights notes, captions.srt/audit, platform-metadata.json, title.txt, caption.txt, disclosure notes and a null-valued performance template. They are **NOT AUTHORIZED**, use destination UNCONNECTED and do not constitute approval59. Files/media remain local and ignored by Git.

After creative approval and a SEPARATE explicit account/visibility authorization, owner uploads through the platform's supported native UI, reviews disclosures/rights/audience/cover and confirms the actual URL. If recording through the bridge, prepare a new package for the actual destination, authorize it and use publication/manual-confirm with the resulting grantId/accountId/platformId/URL. This records an owner-reported publication, never fabricated official API success. Keep unavailable analytics null. Do not edit the packaged video/metadata after approval; changed artifacts need a new review.
