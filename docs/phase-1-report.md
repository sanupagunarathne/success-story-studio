# Phase 1 implementation report

Implemented on `hyperframes-engine`, starting commit `fc79d12`. Changes are local
and uncommitted. `main` and `legacy-engine` remain at `d7629fa`. No branch merge,
deletion, dependency installation, model download, Docker volume change,
workflow replacement, paid API call or publication was performed.

The [migration inventory](hyperframes-migration.md) documents repository findings,
reusable art and motion, installed dependencies, skill inspection and the later
migration plan. The [bridge guide](bridge.md) contains exact PowerShell start/test
commands, configuration, HTTP contract and n8n integration instructions.

## Files

Created:

- `bridge/config.mjs`: bounded configuration and fail-closed token requirement.
- `bridge/process.mjs`: shell-free subprocesses, bounded output, timeouts and
  process-tree termination.
- `bridge/dependencies.mjs`: installed CLI version, Python package imports,
  native model hash pins and FFmpeg/FFprobe health checks.
- `bridge/jobs.mjs`: UUID jobs, script and metadata persistence, native
  HyperFrames synthesis and independent duration measurement.
- `bridge/server.mjs`: native Node HTTP service, bearer auth, body/field limits,
  one simultaneous TTS request, structured success/failure responses.
- `bridge/smoke.mjs`: opt-in real HTTP/native TTS integration test.
- `test/bridge.test.mjs`: automated bridge and subprocess coverage.
- `.env.example`: placeholder token and existing executable paths.
- `docs/bridge.md`, `docs/hyperframes-migration.md`, this report.

Modified:

- `package.json`: added `bridge`, `test:bridge`, `test:tts`; existing scripts and
  dependency pins unchanged.
- `.gitignore`: ignores production jobs, WAV files and local Python caches;
  existing secret/model cache/node_modules/voice-tests exclusions retained.
- `README.md`: current migration entry point; legacy instructions retained.

Existing source, generated composition, asset files, workflow export and voice
samples are preserved. No HTML compositions were edited, so composition checks,
snapshots and video rendering were not needed or performed for this bridge change.

## Architectural decisions

- Node built-ins only; HTTP port 3847, loopback by default with configurable
  private/Docker binding. Mandatory bearer token for `/tts`; public health
  contains only readiness/state booleans.
- The existing local HyperFrames 0.10.2 CLI is invoked directly with Node.
  This avoids npm downloads, global-version drift and Windows `.cmd` shell
  interpolation. Input text travels through a UTF-8 file, not shell text.
- Pinned cache verification prevents an ordinary missing/damaged model from
  triggering native CLI downloads. Changing HyperFrames/model versions requires
  reviewing the dependency check pins. The existing Python 3.11 is reused.
- Voice and speed are required per request; only `am_adam`/`af_nova`, 0.85–1.15.
  There is no hard-coded production narrator or pacing default.
- One slot is held from authenticated request intake through dependency checks,
  subprocess completion/probing and metadata persistence. Others get 429.
- Metadata and scripts remain on the Windows host, with UUID-controlled paths;
  n8n receives measured audio metadata, not a container-readable file path.

## Verification on 2026-12-01

| Check | Result |
| --- | --- |
| `npm.cmd run test:bridge` | 12 tests passed. |
| `npm.cmd test` | All 22 tests passed, including 10 existing regression tests. |
| Health, authentication, invalid JSON/fields/content type/length | Passed automated endpoint tests. |
| Invalid voices and speed types/bounds, approved boundary values | Passed. |
| Job creation, unique IDs, script/metadata persistence, safe CLI arguments | Passed. |
| Subprocess failure/timeout, sanitized errors, invalid FFprobe output | Passed. |
| Concurrent request handling, responsive health, slot recovery | Passed. |
| Real subprocess failure/missing executable/timeout/literal arguments | Passed. |
| Actual `npm.cmd run test:tts` | Passed outside the tool sandbox, using existing installed executables/cache. |
| Independent FFprobe on Adam output | PCM s16le, 24000 Hz, mono, 6.293333 s. |
| Git ignore check | Production WAV, voice sample and `.env` are ignored. |
| Docker/n8n end-to-end | Not verified: Docker Desktop Linux engine pipe unavailable, including outside sandbox. |

The initial sandboxed real integration attempt correctly reported missing
executable access and failed before any job. An authorized rerun outside the
sandbox reported all five dependencies available and completed both jobs.

Both real jobs used the same 18-word test narration:

> Every success starts with a small step. Keep learning, keep improving, and turn the next challenge into progress.

| Voice | Speed | Job ID | FFprobe duration |
| --- | ---: | --- | ---: |
| `am_adam` | 0.95 | `607b8737-64e2-4cf8-ad80-2564fd347e6d` | 6.293333 s |
| `af_nova` | 1.10 | `ec6fd30a-db5b-424c-a39e-b3c07aa04f08` | 6.122667 s |

Each job remains under `production/jobs/<jobId>/` with `script.txt`,
`metadata.json` and `narration.wav`. These artifacts are ignored and not committed.
The smoke test's loopback server was stopped afterward. No persistent bridge
or `.env` secret was created by the implementation.

## Remaining limits and next actions

1. Follow [bridge setup](bridge.md) to create a private `.env` and start
   `npm.cmd run bridge`. No installation is needed.
2. Start the existing Docker Desktop/n8n service. Verify
   `http://host.docker.internal:3847/health` from that existing container before
   running a production job. Private interface binding/firewall configuration
   may be needed; no public inbound rule is appropriate.
3. Add only Generate Audio to the existing production workflow using the exact
   settings and safe whole-field JSON expression in the guide. Store the token
   in an n8n Header Auth credential. The live workflow was not edited here.
4. Test one real validated story. The short smoke scripts verify synthesis and
   duration measurement, not a full 60–90 s story, perceptual audio quality,
   factual accuracy or rendering performance.

The slot is process-local and there is no persistent queue, idempotency key,
job-status/download API, crash recovery or automatic disk cleanup. Failed job
files are retained for inspection. A disconnected client can leave a job that
continues until its bounded subprocess finishes. HTTP is intended only for
local/private traffic. Later research, scenes, captions, rendering, music,
publishing and analytics remain unimplemented in this migration path.
