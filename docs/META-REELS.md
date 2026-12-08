# Prepared Meta Reels paths

The owner reports all four accounts created, with Instagram/Facebook linked in
Business Suite. This does not establish Meta app permissions, Page roles, OAuth
or API publishing eligibility. These two exports are prepared and tested in
isolation, **not imported, connected or live-upload-tested**:

- `workflows/facebook-reels-publishing.json` — `sssFacebookReelsV1`.
- `workflows/instagram-reels-publishing.json` — `sssInstagramReelsV1`.

They use native n8n HTTP/Wait/Code nodes and the existing version-bound
publication ledger/media endpoint. No additional dependency, public media host,
custom service or browser automation is introduced. TikTok keeps the manual path.

## Owner account setup

Use the Facebook Login for Business path for these prepared exports. Supply the
actual Facebook Page ID, connected Instagram professional account ID and app
version/permission configuration. Configure the supported app login/callback,
business roles, any required app review/advanced access/business verification and
Page Publishing Authorization in Meta's own interfaces. Keep credentials in n8n.

The Facebook Page flow requires a Page token, `CREATE_CONTENT` capability and
`pages_show_list`, `pages_read_engagement`, `pages_manage_posts`. Its API publication
is public; it cannot be treated as a private YouTube upload test.
[Official Facebook Reels requirements](https://developers.facebook.com/documentation/video-api/guides/reels-publishing).

The Instagram Facebook-login flow needs a linked professional account,
`instagram_basic`, `instagram_content_publish`, `pages_read_engagement`; additional
Business Manager-role permissions may apply. Local resumable upload avoids a
public video URL. API eligibility must be checked for the actual app/account.
[Official Instagram publishing requirements](https://developers.facebook.com/documentation/instagram-platform/content-publishing).

Assign existing/new owner-authorized n8n **Header Auth** credentials by role:

| Nodes | Credential stored only in n8n |
| --- | --- |
| Local `http://host.docker.internal:3847/publication/...` | Existing bridge bearer Header Auth |
| `https://graph.facebook.com/...` | Page access token in `Authorization: Bearer ...` |
| `https://rupload.facebook.com/...` | Same authorized Page token in `Authorization: OAuth ...` |

Never attach platform tokens to bridge nodes, commit token values, put them in
URLs or copy them into AI workspaces. Exports deliberately contain no credentials.
Only after account/app setup, configure the real destination/Page IDs and
`metaSetupConfirmed:true`. That flag is an operator setup acknowledgement, not
a live API verification result. Do not change it to bypass missing permissions.

## Prepared flow and limits

1. Prepare the exact verified package and wait for separate owner authorization.
2. Read the authenticated Page/linked Instagram identity and match the bound destination.
3. Claim the upload once. The bridge admits native Meta only for numeric
   destinations, explicit public-now visibility, no schedule and no API cover upload.
4. Create one upload session, validate its numeric ID, fetch the verified binary
   and transfer it to the fixed official upload host. Do not trust a returned arbitrary URL.
5. Poll processing using durable native waits, at most five checks a minute apart.
   Error, expiry, unknown status or exhaustion stops for reconciliation.
6. Publish the exact authorized Reel, read the official media identity/permalink
   and record the result. Processing is not reported as published. Confirmation
   requires matching destination, platform-specific media ID and official host.

Facebook sends the documented AI disclosure field. Both captions include the
reviewed conceptual-animation/synthesized-narration disclosure. Check any required
Instagram native disclosure UI during account validation; no unsupported API
field is invented. No altered-media compliance or rights clearance is certified.

Every side-effect node has automatic retries off. Failed/ambiguous outcomes retain
the claim and native execution's session/media IDs. Reconcile the saved session
through official reads; never recreate it blindly. Cross-restart byte-offset
recovery is not implemented. A successful mocked test does not prove API eligibility.

Branded `cover.jpg`, SRT, caption/hashtags, source/rights records and metadata remain
available in a verified episode's manual package. Native Meta cover selection and
scheduling use that manual path; the native claim refuses those options rather
than silently ignoring them. Episode009 has no finished package because it stopped
before composition. Existing earlier manual packages remain intact and unauthorized.

Do not import, connect, enable or execute these exports until the owner authorizes
the actual account setup and exact version/destination. They do not delay the
separate YouTube controlled-launch path.
