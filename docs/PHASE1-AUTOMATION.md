# Current checkpoint - 7 December 2026

Episode 003, **How Hubble Got Its Sharp Vision**, rendered and independently verified. n8n execution **52** is waiting at the terminal owner creative approval. The workflow is inactive, with no publishing or scheduling nodes. Execution 47 remains waiting and untouched. Creative quality has not been scored or approved by the owner. Phase 1 acceptance remains pending; this was a resumed integration run, not proof of an uninterrupted fresh run.

## Security and runtime

Supported Docker Sandboxes 0.55.0 microVM validated after owner host authentication. No host/runtime mounts, Windows profile, n8n data, backups, host Docker socket or MCP servers are exposed. Real OpenAI credentials stay in the host OAuth proxy; the guest receives its proxy sentinel, not a copied authentication store. Synthetic workspace, host-canary, symlink, environment and denied-network checks passed. Guest `unshare -Ur true` succeeds.

Native Node26.13.1 / HyperFrames0.10.2 / Chromium158 / FFmpeg7.1.6 run inside the microVM. Chromium sandboxing remains mandatory. AI authoring is hard-stopped before native code runs; native execution removes provider/proxy environment and denies all networking. Generated HTML/JS never executes in the Windows renderer. Windows Kokoro, native Whisper and independent FFmpeg verification are reused. The completed guest is stopped, with deny-all policy retained. The earlier ordinary-Docker Chromium failure was not bypassed.

AI egress permits only required Codex responses/models and the subscription usage endpoint. Preflight requires OAuth, ordinary allowance and zero paid-credit balance; at 96% usage it defers only a near reset, otherwise stops. No paid API fallback, credit purchase, new service or model download. Bounds: writer 1x180s; separate critic 1x120s; composer 300s plus at most one180s correction; native render 900s. Bridge lease excludes concurrent tool jobs. These controls are not a precise token or dollar cap. Quota exhaustion during a stage stops safely; preflight-only quota backoff does not resume every mid-stage failure.

## Episode 003 evidence and timing

- Two saved NASA primary sources; 178-word original Codex script, accepted by a separate evidence critic. No manual prose rewrite. Automated factual review is not owner editorial approval.
- Fresh Kokoro narration62.964s; fresh Whisper177 word intervals. Original spelling corrections documented in the agent's DESIGN.md; timing inputs preserved.
- Two composition calls timed out after300.4s and180.4s, but saved complete native files. Offline native validation passed; no manual HTML/SVG/animation coding. Timeout recovery now validates saved work automatically, permits only one correction and still stops on quota/auth/security failures (three focused tests).
- Native check: no errors; lint66 warnings, runtime1 warning, craft21 warnings (small labels/short caption holds); layout, contrast and audio have no errors or warnings. The optional motion audit was disabled by the native default; temporal creative quality still requires playback review. These warnings remain visible for creative review. No creative rerender was performed.
- Video1080x1920,30FPS,1,925frames,64.167s. Independent Windows FFprobe/full decode, narration hash/correlation/alignment and blank-interval checks passed. Dedicated static thumbnail and publication metadata created. Publication approval remains false.

| Measured operation | Time |
| --- | ---: |
| Script writer | 46.3s |
| Independent evidence critic | 39.2s |
| Kokoro | 106.2s |
| Whisper | 6.7s |
| Two composition attempts | 480.8s |
| Final workflow native check/promotion | 65.7s |
| One final render | 553.5s |
| Independent media verification | 4.0s |
| Thumbnail/metadata packaging | 10.7s |
| Final resumed n8n execution | 10.73min |
| First n8n start to owner-review package, including quota pause, failures and operator recovery | 77.03min |

Timings are measured receipts, not an additive clean-run benchmark. Initial start12:04:59UTC /17:34:59Colombo; package13:22:01UTC /18:52:01Colombo. The20-minute end-to-end goal was missed. Executions48-51 failed; execution52 reached owner wait. Operator intervention included topic/source selection, integration fixes and restarts, not creative rewriting/coding. A clean fresh unattended run has not yet been demonstrated; no extra video was generated to manufacture that claim.

Known writer+critic usage:309,058 input tokens,250,752 cached input tokens,2,639 output tokens (190 reasoning tokens reported within output). Composition turns timed out without final usage events; full token total is unknown. No additional paid service or purchased credits were used. Supervising-session usage is not exposed. Exact receipts are in local review/production-report.json.

## Operating instructions

1. Keep existing Docker Desktop/n8n and the local sbx daemon available; reuse host OAuth. Do not repeat sign-in or copy credentials into a workspace.
2. Start the existing bridge with process environment `SSS_MICROVM_ENABLED=1` (and the existing Docker-accessible private binding). Without it preflight fails closed. Keep .env private.
3. Use the inactive `sssNativeUnattendedV1` workflow / workflows/native-episode-production.json. Local import already has the retained Header Auth credential; Git export intentionally has none. Do not overwrite the older workflow containing execution47.
4. For a future authorized episode, edit only Choose local episode: fresh strict ID, topic, stable topicKey,2-4 NASA HTTPS sources, retained voice/speed. Init creates inputs; duplicate topic ledger and preserved001/002 IDs prevent accidental reuse. No arbitrary caller paths or commands.
5. Execute manually. Completed stages reuse bound cached inputs. Unsupported facts, quota/auth/security failures or exhausted correction bounds stop. Review the MP4/thumbnail at terminal owner wait; never run untrusted source on Windows or resume owner approval automatically.

Validation: npm test26/26; python -X utf8 -m unittest discover -s test -p '*_test.py'3/3; git diff --check passed. Original001/002 video hashes still match. Earlier full backup re-verification covered12,265 original and93 accepted-episode files with no mismatches; backups were not changed. No commits, pushes, merges, cleanup or publishing occurred. Branch remains feature/end-to-end-automation.

Local delivery: production/episodes/003-hubble-sharp/episode.mp4, thumbnail.jpg, publication.json, script.txt, DESIGN.md and review/ (media-verification.json, native-check.json, contact-sheet.jpg, production-report.json). These generated/private files stay excluded from Git. Remaining decisions: owner creative/factual approval, and future clean-run reliability confirmation. No further production is authorized by this report.

---

The following earlier investigation checkpoints are historical and superseded by the current checkpoint above.

# Latest worker setup checkpoint

Docker Sandboxes **0.55.0 is now installed** from the hash-verified official installer. Its local daemon runs in hidden background mode with a deny-all network policy. This supersedes the earlier missing-installation finding below. Windows virtualization has not yet been tested with an actual microVM.

Host-side Docker sign-in remains required (`sbx --no-input ls` reports not signed in). OpenAI OAuth has not been configured. The owner availability question remains pending; no credentials were copied or read by a worker. In a host PowerShell session, the required supported sign-ins are:

```powershell
& "$env:LOCALAPPDATA\DockerSandboxes\bin\sbx.exe" login
& "$env:LOCALAPPDATA\DockerSandboxes\bin\sbx.exe" secret set openai --oauth
```

Use the existing intended subscription account; do not choose API-key billing or cloud compute. Never paste credentials into chat. After sign-in, the authenticated microVM and usage limits still require verification before Episode 003.

A separate credential-free Linux runtime image was built: `sss-native-runtime:hyperframes-0.10.2` (reported 1.9GB), using Node26.13.1, the unchanged project npm lockfile, native HyperFrames0.10.2, Chromium, its security helper and FFmpeg. Build inputs exclude all project media/credentials; `.dockerignore` admits only the package files and Dockerfile. Rebuild with `docker build -f runtime/native/Dockerfile -t sss-native-runtime:hyperframes-0.10.2 .`.

One initial check found an unwritable anonymous Chrome profile; an empty temporary profile corrected it. The next check identified the missing security helper, which was installed using cached build layers. The final check still failed: no-new-privileges / namespace restrictions prevent Chrome's mandatory sandbox startup. **No --no-sandbox, privileged mode, capability addition or unconfined seccomp workaround was used.** Runtime remains unvalidated. Checks used only a copy of the preserved Episode002 source; no video was rendered and no original media/source was edited.

At the approximately15-minute reassessment, retries stopped. The next path is to validate the supported microVM runtime after host sign-in, rather than weaken Docker's restrictions. The bridge preflight and inactive workflow candidate remain blocked. No new creative inference, paid service, model download, live workflow import or owner approval occurred. The previous26 regression tests were not repeated because application code did not change; git diff --check was rerun for these setup changes. Both existing episodes, backups and execution47 remain protected. Changes remain uncommitted on feature/end-to-end-automation.

The JSON evidence includes this continuation and the exact final runtime error. Earlier findings below are historical.

---

# Phase 1: blocked at authenticated isolated authoring

**Phase 1 is not accepted. Episode 003 was not started.** The investigation was bounded to 15 minutes for the critical isolation/authentication decision. No creative inference was attempted because authenticated isolation did not pass. This is a blocking checkpoint, not a full-automation delivery.

## Findings

Installed Codex CLI is 0.173.0. Docker Desktop CLI reports 4.99.0. The installed `docker sandbox` command says it is deprecated and removed, directing users to the separate Docker Sandboxes product. `sbx` is absent from PATH and both documented Windows install locations. Only the existing n8n image is installed. That image was reused as a fresh credential-free probe container; the running n8n container, its environment, data and volumes were not shared with it.

The existing Windows Codex restricted-token backend previously refused split filesystem read restrictions. Plain workspace-write/read-only execution therefore cannot be treated as credential-read isolation. Running Codex in a plain container with a copied Windows user profile or auth.json would expose credentials to generated tools; it is not an acceptable workaround.

The official Codex Responses API proxy documents API-key/OpenAI API or GitHub Actions OIDC authentication, not an already-configured broker for this laptop's existing ChatGPT subscription. No API key, new billing path or custom credential proxy was introduced. The installed experimental remote exec-server also requires a provisioned execution environment and a verified boundary for all tools; its presence alone is not an isolation guarantee. A zero-tool host agent was not assumed from feature flags.

## Smallest supported alternative

Docker now documents a separate local **Docker Sandboxes (`sbx`)** component. Its host OAuth flow and credential proxy are designed to keep the real provider credential outside the sandbox. Local CLI/compute are documented as free; model-provider usage remains separate. This is a possible supported path, not a tested deployment here.

Prerequisites still needed:

1. An administrator must verify Windows Hypervisor Platform availability. The read-only query in this session required administrator elevation, so its state is unknown. No Windows feature, driver, registry setting or security control was changed.
2. Install the current official per-user Docker Sandboxes release if authorized for setup: `winget install -h Docker.sbx`. This is a separate component, not an upgrade required for n8n. No software was installed during this investigation.
3. The owner completes the host-side account flows: `sbx login`, then `sbx secret set openai --oauth`. Do not copy a personal authentication store or request secrets in chat. Do not enable cloud billing or substitute API keys. Confirm the account/plan actually admits the intended Codex model usage.
4. Provision only a dedicated episode workspace and curated skills/assets. No Windows profile, n8n volume, Git credentials, .env, unrelated repository, backup directory, Docker socket or host service credentials may be mounted. Apply a restricted authoring network policy and verify the broker with synthetic credential canaries.
5. Execute generated native code in a separate credential-free runtime with networking disabled. An isolated Linux HyperFrames/browser/FFmpeg runtime has not been provisioned or validated. Do not promote generated JavaScript to the host renderer as a substitute for this boundary.
6. Verify one-job admission, bounded wall times/attempts, ordinary-allowance admission, quota-error stops and recorded usage before enabling the workflow. Exact remaining subscription quota may not be available; do not assume unlimited use or a hard per-job monetary cap. Never purchase credits or switch billing automatically.

This setup requires an owner authentication step and an administrator prerequisite check that cannot be safely replaced by copying existing credentials. Stop at this limitation until those prerequisites and the execution boundary can actually be verified.

Official references:

- [Docker Codex authentication](https://docs.docker.com/ai/sandboxes/agents/codex/)
- [Docker credential proxy](https://docs.docker.com/ai/sandboxes/configuration/credentials/)
- [Windows prerequisites and installation](https://docs.docker.com/ai/sandboxes/install/)
- [Local pricing versus model-provider charges](https://docs.docker.com/ai/sandboxes/faq/)
- [Codex Responses API proxy supported authentication](https://github.com/openai/codex/blob/main/codex-rs/responses-api-proxy/README.md)
- [Codex remote execution-server](https://github.com/openai/codex/blob/main/codex-rs/exec-server/README.md)

## Actual canary evidence

Run `node scripts/probe-container-isolation.mjs` without loading .env. It uses the existing image ID (`--pull=never`), a disposable container, one dedicated synthetic workspace, a read-only root, no network, UID1000, all capabilities dropped, no-new-privileges, 256MiB memory, one CPU, 64-PID limit and a 20-second outer timeout. It does not start an n8n server, mount a volume or pass host credentials. Only the container it creates can be stopped on timeout.

Seven observed checks passed: workspace read/write; unmounted host/n8n/auth/socket paths unavailable; no tested host secret environment variables; read-only root; a synthetic symlink cannot escape to the unmounted canary; network connection denied. Only synthetic file contents were read. No actual credential was read by the probe.

**This is not evidence of authenticated Codex isolation or isolated composition execution.** The probe report explicitly sets authenticationValidated, codexAuthoringValidated, compositionExecutionValidated and productionReady to false. Reproducible results and live bridge/episode checks are in [phase1-isolation-evidence.json](phase1-isolation-evidence.json). An approximately 0.81-second disposable-container check is not a production benchmark.

## Integration state and operating instructions

`workflows/native-episode-production.json` is an inactive **blocked candidate**. It no longer selects Episode 002. Configure a fresh episode ID/brief only after worker setup; its new first HTTP operation is authenticated `/episode/preflight`. The endpoint currently returns HTTP503 / UNATTENDED_WORKER_NOT_CONFIGURED before source retrieval, model calls or episode directory creation. It cannot be enabled by sending a flag in the request. Unauthorized callers receive HTTP401. Do not bypass this guard or import it over the live workflow while execution47 awaits owner review.

`bridge/research.mjs` now collects source evidence only. Gemma final-prose generation has been removed; there is no extractive fallback. Gemma may later assist classification, extraction or organization, while a verified isolated Codex writer handles final original narration and creative direction. The Codex script writer is **not connected**. Exact-quote checks, source collection and word counts do not establish factual entailment.

Existing native narration, transcription, rendering, media verification, authentication and exclusive job lease remain intact. Three existing review gates are retained as historical/supervised safeguards, not falsely described as unattended creative stages. Dedicated thumbnail authoring and the rest of the fresh-episode acceptance chain remain unaccepted. Future creative requirements are in [CREATIVE-DIRECTION.md](CREATIVE-DIRECTION.md).

## Validation, preservation and accounting

26 regression/security tests pass, including real operation admission before filesystem access and a behavioral evidence-only collector test. git diff --check passes. Live unauthenticated/authenticated preflight returned401/503, with no episode directory created. Approved source/media hashes for Episodes001/002 match, including original MP4 hashes. Their editable sources and review bundles were not modified. Existing preservation backups were not written; the earlier full verification evidence remains intact. No Git history, commit, branch or remote was rewritten or pushed.

Live execution47 remains waiting and the workflow remains inactive. The candidate JSON was not imported into n8n. No publishing, scheduling, new episode, render, model download, dependency installation, Docker image pull, real-credential worker access or programmatic creative inference occurred. New Gemma and Codex-generation calls: zero. Automated-model usage cost: no new paid service invoked; this supervising session's tokens/cost are not exposed. No total production-time or creative-score claim is made because Episode003 did not run.

The next acceptance run remains Episode003, only after the authenticated authoring and isolated native-execution gates pass. It must produce an acceptable script and composition without manual rewriting/coding, render/verify, create a dedicated thumbnail and stop at final owner approval. Do not approve execution47 on the owner's behalf.

Measured Phase 1 investigation, guard implementation and reporting time through the final checkpoint: 11.00 minutes. Episode production time is not applicable; no acceptance video was admitted.
