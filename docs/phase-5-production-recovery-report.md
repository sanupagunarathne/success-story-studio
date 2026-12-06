# Phase 5P-R — rendering environment recovery

The isolated **HyperFrames 0.10.2 native check passed**, including actual Chrome
startup and audio readiness. The existing dedicated browser verifier then failed
with `Navigation timeout of 30000 ms exceeded`. Recovery therefore establishes
native environment readiness in the approved host context, **not a completed
production checkpoint or permission to render**. No full-length rendering occurred.

Work remains on `hyperframes-engine`, HEAD
`2e57204771ed9a82aff8a22b62884bf5c6df66a1`. The original failed job
`1976a2de-c4cd-40f5-9fc9-86147c030749` remains failed at `check`, attempt 1.
Its complete directory and `examples/phase5-production-proof/` are unchanged.
No original write-once guard was removed. No narration, timing, semantic
direction, procedural asset, runtime or animation track was regenerated.

## Evidence and provenance

All recovery evidence is under
[`examples/phase5-production-recovery/`](../examples/phase5-production-recovery/).
Initial diagnostic artifacts were already present when this continuation began;
they were inspected and preserved, rather than overwritten or represented as new
executions. The native check and snapshot commands described below were executed
in this continuation through normal host-execution approval.

Reviewed the full production proof report, retained job metadata and raw check
failure, process runner, environment construction, native implementation and
dedicated browser verifier. The retained failure contains actual stdout/stderr
and elapsed time (71.1805314 seconds), but does **not** contain an argv field.
The original command is reconstructed from the unchanged production runner and
configured CLI, rather than claimed to be an independently retained argv trace:

```powershell
& 'C:\Program Files\nodejs\node.exe' `
  'C:\SuccessStoryStudio\success-story-studio\node_modules\hyperframes\bin\hyperframes.mjs' `
  check 'C:\SuccessStoryStudio\success-story-studio\production\jobs\video\1976a2de-c4cd-40f5-9fc9-86147c030749\project' --json
```

Original outputs remain in
[`check-failure.json`](../examples/phase5-production-proof/production-job/project/review/check-failure.json).
The original process environment was not saved in full. Its construction is
known: `config.env` inherits the parent environment plus telemetry policy; the
native runner prepends the configured FFmpeg directory to PATH, mirrors it as
Windows `Path`, and sets `HYPERFRAMES_NO_TELEMETRY=1`. Diagnostics reconstruct this
environment using current configuration. Historical inherited values cannot be
proved retrospectively. Only allowlisted executable/path/cache/system settings
were emitted; no token, credentials or full `.env` contents were printed.

## Root causes and uncertainties

| Blocker | Evidence | Conclusion |
| --- | --- | --- |
| FFprobe not found | Sandbox absolute and bare Node `spawnSync` invocations fail with `ENOENT`; hashing the configured executable fails with `EPERM`; `where.exe` finds neither FF tool. On the host, the same configured executables, bare names and `where.exe` all succeed. | Executables are installed, but the sandbox cannot access their WinGet location. Adding PATH alone does not repair this access restriction. |
| Chrome GPU startup | Original GPU child status `-1073741515` is `0xC0000135` (DLL-not-found status); browser exit `2147483651` is `0x80000003`. Sandbox diagnostic launch times out. Host launch of the same binary succeeds and reports NVIDIA D3D11 WebGL. Actual recovery native check independently selects hardware and loads the composition. | Failure depends on execution context. A globally broken GPU/Chrome installation is not supported by the host results. The exact DLL or denied dependency behind the original status remains unidentified. |
| History cache EPERM | Global history ACL grants `CodexSandboxUsers` RX while the owner has full access. Retained host create/write/delete probe succeeds. Workspace cache write probe succeeds. Recovery CLI actually creates history logs, project records and blobs there. | The default global history path is outside sandbox write access. Workspace cache routing resolves persistence for this run without changing ACLs. |
| Dedicated verifier | After successful native check, existing `browserVerify()` fails at page navigation with a 30-second timeout. No sample report or beat snapshots are produced by it. | A separate unresolved verification failure. The existing verifier uses its own bundled-browser lookup and raw local HTTP server, and waits for `networkidle0`; native checks use the HyperFrames loading path. The specific stalled request or condition was not instrumented or established. |

Configured binaries are outside the repository:

```text
C:/Users/Sanupa/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin/ffmpeg.exe
C:/Users/Sanupa/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin/ffprobe.exe
```

Both report FFmpeg version `9.1-full_build-www.gyan.dev` on the host. Diagnostic
PATH/Path values are equal; duplicate casing is a cleanup concern, not a proven
cause. A single canonical Windows `Path` also succeeds on the host and fails in
the sandbox. Node is `C:\Program Files\nodejs\node.exe`, version `v26.13.1`, x64.

Chrome is the existing headless shell:

```text
C:\Users\Sanupa\.cache\hyperframes\chrome\chrome-headless-shell\win64-158.0.8127.88\chrome-headless-shell-win64\chrome-headless-shell.exe
```

Host browser version is `HeadlessChrome/158.0.8127.88`. Both diagnostic contexts
can see the bundled EGL/GLES/SwiftShader/Vulkan libraries and the checked system
files `vcruntime140.dll`, `vcruntime140_1.dll`, `msvcp140.dll`, `ucrtbase.dll`,
`d3d11.dll`, and `dxgi.dll`. Existence does not prove the complete transitive DLL
dependency graph can load in the sandbox. No runtime installation or driver
change was attempted.

Retained host resource sample: RAM total **25,459,081,216 bytes**, free
**8,140,812,288 bytes**; **12 logical CPUs**; disk free **20,920,700,928 bytes**;
RTX 2050 **4096 MiB** VRAM, **696 MiB** used, **2%** utilization. These are
whole-host point samples, not process peaks or guarantees of future capacity.
They do not indicate exhaustion as the startup cause. See
[`host-diagnostics.json`](../examples/phase5-production-recovery/host-diagnostics.json)
and [`sandbox-diagnostics.json`](../examples/phase5-production-recovery/sandbox-diagnostics.json).

## Supported corrections

The installed implementation, rather than current online documentation, was
used as the source of truth:

| Proposed and applied correction | Installed 0.10.2 support |
| --- | --- |
| Explicit `HYPERFRAMES_FFMPEG_PATH` and `HYPERFRAMES_FFPROBE_PATH`, pointing to existing binaries | `dist/chunk-HAAHSSKH.js`, `findFfBinary()` and its environment-name map |
| One Windows `Path`, containing the FFmpeg and FFprobe directories | Node subprocess environment; preserves existing search entries |
| Explicit `HYPERFRAMES_BROWSER_PATH` pointing to the existing shell | `dist/chunk-ADJTWK3T.js`, `browserPathFromEnv()`; consumed by browser discovery |
| `HYPERFRAMES_CACHE_DIR` pointing to recovery `cache/` | `dist/chunk-QCTNUMPV.js`, `hyperframesCacheDir()` |
| Normal approved host execution for the bounded commands | Required because configured executables and browser startup are blocked in the sandbox; no sandbox ACL or policy was changed |

These are per-process settings in recovery helpers. `.env`, Windows registry,
system/user PATH, production code and dependencies were not edited. The bridge's
`FFMPEG_PATH`/`FFPROBE_PATH` names are not the CLI's explicit override names; the
CLI's original stderr notes that these project `.env` names are ignored. The
production runner already passes their directory through PATH, but that cannot
overcome denied filesystem access.

Supported software fallback exists: the installed check parser accepts
`--no-browser-gpu` via `resolveLocalBrowserGpuMode()`; snapshot has the same
supported option. It was **not applied**, because host auto-detection selected
working NVIDIA hardware. No invented Chrome flags, no security-disabling flags,
no validation suppression, no upgrades and no dependency/model installs were used.

## Bounded native check and browser results

[`recover.mjs`](../examples/phase5-production-recovery/recover.mjs) copies existing
inputs to a new ordinary-file working copy, verifies provenance hashes and
fingerprints sources before checking. It never calls the builder, AI, production
submit/resume or render. Its check mode records a write-once start marker before
the single attempt and uses the actual production `runProcess()` with a
**300,000 ms** limit. The script and command cannot be rerun over this evidence.

The actual command and allowlisted environment are retained in
[`native-check-command.json`](../examples/phase5-production-recovery/native-check-command.json).
Actual stdout/stderr and timing are in
[`native-check-output.json`](../examples/phase5-production-recovery/native-check-output.json).

| Check | Result |
| --- | --- |
| Process / duration | Exit success; 47.647612 seconds |
| CLI report | `ok: true`, `browserSkipped: false` |
| Browser | Actual page load and readiness; hardware probe reports NVIDIA ANGLE D3D11 |
| Runtime | Passed, zero errors/warnings |
| Audio readiness | Passed, zero errors/warnings; no unreadable narration or missing FFprobe finding |
| Layout | Passed, 9 samples, duration 60.666666666666664 seconds, zero errors/warnings |
| Contrast | Enabled, 5 samples, 16 checks, all 16 passed |
| Craft | Enabled, 486 samples, zero errors/warnings |
| Motion specification audit | Disabled in this invocation, 0 samples; not claimed as a runtime motion pass |
| Lint | Zero errors, original 19 warnings: timeline density/nested composition structure; retained and reviewed without architectural changes |
| Cache | Actual history records written under recovery `cache/history/`; no history EPERM in successful check stderr |
| Existing dedicated `browserVerify()` | Failed: navigation timeout; no measured bounds, stable-seek result or transition result from this verifier |

The native report is
[`native-check-report.json`](../examples/phase5-production-recovery/native-check-report.json).
The dedicated failure is
[`browser-verification-failure.json`](../examples/phase5-production-recovery/browser-verification-failure.json).
Zero/missing verifier samples are not accepted as success. No recovery production
checkpoint was fabricated and the failed job was not resumed.

## Representative native snapshots

After the native check passed, the installed `snapshot` command was run once,
with a **120,000 ms** subprocess limit, at **3, 18, 35 and 56 seconds**. The CLI
also automatically included **60.417 seconds**. These are actual browser PNGs,
not generated substitutes. The command returned `ok: true`. The exact command and
stdout/stderr are retained as `snapshot-command.json` and `snapshot-output.json`.

Inspected the complete
[contact sheet](../examples/phase5-production-recovery/snapshots/contact-sheet.jpg):
the frames show the dark stage, pump/device, blue outlet, white figures, green
plants and short typography. No sampled frame is blank. At 18 seconds the device
dominates the upper stage and its label touches the base; later figures overlap
the planter. These visible composition characteristics were recorded without
creative edits. Still frames do not prove continuous motion, safe bounds at all
times, audio synchronization or cinematic acceptance.

## Integrity, fingerprints and regressions

The original source HTML, runtime bundle, narration and script match their
original provenance and the recovery copies:

| Input | SHA-256 |
| --- | --- |
| `index.html` | `4329390c5b3c6a353e19a5e9029f36299de021d074ccd669f145ce08bc7015ee` |
| `assets/cinematic.js` | `a3bba7791f9a49f7645ff6aab4664b3b9755f01e02372e8a819a97dcf5c8498b` |
| `assets/narration.wav` | `0c390a7f13ea84268195485c5e9d32f07d92cfa155f7b458637c87356acef7d7` |
| `narration.txt` | `3f71364eaf7a7b487995e96a4959c5faccf35695246ca35bdb0b0ef2dccc0c92` |

[`resume-fingerprint.json`](../examples/phase5-production-recovery/resume-fingerprint.json)
binds **885 files**, including the development adapter and harness, the entire
proof package, original and copied composition inputs, original implementation
files, process/config code, package lock and installed HyperFrames dist files.
Its aggregate SHA-256 is
`a285ad82481b77c7314c45b26ae3749753dc8bceb8490a07e4267cab4b1c4cc0`.
`recover.mjs verify` fails on any bound-file change; it does not re-pin silently.
This extends the original job fingerprint, which omitted the development adapter.

The preservation audit verifies **1,234 pre-existing files** unchanged, none
missing, including the complete proof and original failed-job trees. The Git
index remains empty. Baseline and final regressions both pass **112/112**, with
zero skipped tests (2704.1481 ms and 2728.4486 ms respectively). `git diff --check`
passes, with only existing LF/CRLF advisory messages. No existing source/test
files were changed during recovery; additions are recovery evidence/helpers and
this report.

## Exact commands and subsequent render procedure

Executed from `C:\SuccessStoryStudio\success-story-studio`:

```powershell
npm.cmd test *> examples/phase5-production-recovery/baseline-confirmed-tests.txt
node examples/phase5-production-recovery/preserve.mjs after
node examples/phase5-production-recovery/recover.mjs prepare
# Normal approved host execution, once:
node --env-file=.env examples/phase5-production-recovery/recover.mjs check
# Native check passed; dedicated verifier timed out. No retry:
node --env-file=.env examples/phase5-production-recovery/snapshots.mjs
# Read-only integrity and regression checks:
node examples/phase5-production-recovery/recover.mjs verify
node examples/phase5-production-recovery/preserve.mjs after
npm.cmd test *> examples/phase5-production-recovery/regression-tests.txt
git diff --check
git diff --cached --name-only
```

The snapshot helper invokes the installed CLI as:

```powershell
node node_modules/hyperframes/bin/hyperframes.mjs snapshot `
  examples/phase5-production-recovery/project --at 3,18,35,56 `
  --output examples/phase5-production-recovery/snapshots --json
```

It uses the same recorded per-process environment as the successful check.
`prepare`, `check` and snapshots are historical reproduction commands, **not
permission to overwrite this package**. They have write-once guards. Only
`verify` and preservation/regression checks are repeatable here.

Before a later render:

1. Obtain explicit authorization for the render stage. Run fingerprint verification
   **before any cross-revision continuation**; stop on mismatches and review the
   changed implementation/adapter/inputs instead of weakening or rewriting guards.
2. Investigate the dedicated verifier's navigation timeout with retained request,
   response, console and browser-process diagnostics in a fresh evidence location.
   Require its real samples, bounds/seek/transition checks and inspected frames
   to pass. The native check and these snapshots do not waive that gate.
3. Use a separately authorized safe checkpoint/job that reuses the exact preserved
   inputs. Keep the original failure immutable. Carry forward the extended
   fingerprint and the verified environment explicitly; do not use the old
   proof harness's guarded `render` command on the failed job.
4. Recheck available RAM/disk, existing FF tools and Chrome on the intended host;
   retain the supported executable/cache settings. Use normal execution approval
   if required. Do not change sandbox permissions or disable Chrome protections.
5. Once all gates pass, the previously intended settings remain 30 FPS, `looks`
   quality and one worker. The existing production model-residency guard, lease,
   output-format/audio-placement/full-decode and black-frame verification must
   remain active. Those operations were not performed in this recovery stage.

Remaining blockers are the dedicated verifier timeout and subsequent production
acceptance gates. Sandbox-local execution remains unsuitable for these installed
binaries; readiness is established only in the approved host context. No AI
requests, narration/timing regeneration, creative changes, dependency/model
installs, n8n edits, full-length renders, staging, commits, pushes or publishing
were performed. Work stops with this report.
