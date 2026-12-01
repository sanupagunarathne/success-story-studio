# Local TTS bridge

## Start with the existing environment

Run these in PowerShell. No install, Docker recreation or model download is
needed. The `.env.example` contains paths verified on this host. If tools have
moved, edit only their paths. Keep the existing model cache.

```powershell
Set-Location 'C:\SuccessStoryStudio\success-story-studio'
git branch --show-current
# Must print hyperframes-engine.

if (!(Test-Path -LiteralPath '.env')) {
    $bridgeToken = (& node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))").Trim()
    $bridgeConfig = (Get-Content -LiteralPath '.env.example' -Raw).Replace('REPLACE_WITH_A_RANDOM_TOKEN_AT_LEAST_32_CHARACTERS', $bridgeToken)
    Set-Content -LiteralPath '.env' -Value $bridgeConfig -Encoding UTF8
    Remove-Variable bridgeToken,bridgeConfig
}

npm.cmd run test:bridge
npm.cmd run bridge
```

Keep that terminal running. Default binding is `127.0.0.1:3847`; no public
listener, tunnelling, router forwarding or paid API is needed. Stop with Ctrl+C.
Shutdown stops accepting connections and lets an active bounded job finish.
The process refuses missing, short or example-placeholder tokens.

Environment variables already set in the PowerShell process take precedence
over `.env`. Restart the bridge after configuration changes. The `.env` file is
loaded by Node's native env-file support, not a third-party dependency.

| Variable | Default / meaning |
| --- | --- |
| `BRIDGE_TOKEN` | Required, 32–256 characters without whitespace. Use random bytes, store privately. |
| `BRIDGE_HOST` | `127.0.0.1`; accepts `0.0.0.0` or an RFC1918 private IPv4 address when needed for Docker. |
| `BRIDGE_PORT` | `3847` |
| `BRIDGE_BODY_LIMIT_BYTES` | `65536`; allowed 1024–1048576 bytes. |
| `BRIDGE_TTS_TIMEOUT_MS` | `360000`; allowed 1000–900000. HyperFrames 0.10.2 also has its own 300 s Python synthesis limit. |
| `HYPERFRAMES_PYTHON` | Exact existing Kokoro Python executable; otherwise `python` from PATH. |
| `FFPROBE_PATH` | Existing executable; otherwise `ffprobe` from PATH. |
| `FFMPEG_PATH` | Existing executable; otherwise `ffmpeg` from PATH. Reported in health, not needed for native TTS. |
| `HYPERFRAMES_CACHE_DIR` | Existing HyperFrames cache root; defaults to `~/.cache/hyperframes`. |

Job storage is fixed at this repository's `production/jobs`, not request-controlled.
Run one bridge process. The one-job guard is process-local, not a cross-process
lock. There is no persistent queue or automatic retry.

## Test from a second PowerShell terminal

```powershell
Set-Location 'C:\SuccessStoryStudio\success-story-studio'
Invoke-RestMethod 'http://127.0.0.1:3847/health' | ConvertTo-Json -Depth 5

# Read only this key; never print the token or add it to source/workflow exports.
$bridgeTokenLine = Get-Content -LiteralPath '.env' | Where-Object { $_ -match '^BRIDGE_TOKEN=' } | Select-Object -First 1
$bridgeToken = ($bridgeTokenLine -split '=', 2)[1].Trim()
$bridgeBody = @{
    topic = 'Persistence'
    narration = 'Every success starts with a small step. Keep learning, and keep moving forward.'
    voice = 'am_adam'
    speed = 0.95
} | ConvertTo-Json

$bridgeResult = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:3847/tts' -Headers @{ Authorization = "Bearer $bridgeToken" } -ContentType 'application/json' -Body $bridgeBody -TimeoutSec 480
$bridgeResult | ConvertTo-Json
Remove-Variable bridgeToken,bridgeTokenLine

# Independent measurement with the existing FFprobe installation:
$probeExe = 'C:\Users\Sanupa\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffprobe.exe'
& $probeExe -v error -show_entries 'stream=codec_name,sample_rate,channels:format=duration' -of json $bridgeResult.audioPath
```

The voice and speed here are test values. The production node forwards the
AI-selected values without replacing them.

For automated checks, run:

```powershell
npm.cmd test
npm.cmd run test:tts
```

`test:tts` loads `.env`, temporarily starts a loopback server on a free port,
uses an in-memory random token, generates two short real WAVs with different
approved voices/speeds, verifies durations and stops. It keeps job artifacts
for inspection. It does not run during `npm test`.

## HTTP contract

`GET /health` needs no token. HTTP 200 means the bridge is available. Check
`ready` to determine whether synthesis dependencies are usable; `busy` reports
the single request slot. Dependency booleans cover the pinned HyperFrames
package, Python imports, cached model hashes, FFprobe and FFmpeg. FFmpeg is
supplementary and does not gate TTS readiness. Health returns no secret, file
path or subprocess output. A health check imports Python packages and hashes
the model cache; avoid high-frequency polling.

`POST /tts` requires `Authorization: Bearer <token>` and `Content-Type:
application/json`. Send exactly these fields:

```json
{
  "topic": "Persistence",
  "narration": "Every success starts with a small step.",
  "voice": "af_nova",
  "speed": 1.1
}
```

Topic: nonblank string, maximum 200 characters. Narration: nonblank string,
maximum 12,000 characters. Leading/trailing whitespace is trimmed. Normal
newlines/tabs are allowed; other ASCII control characters are refused. Voice
must be exactly `am_adam` or `af_nova`. Speed must be a finite JSON number in
the inclusive range 0.85–1.15; strings are rejected. Extra fields are rejected.
This is a transport limit, not a guarantee of 60–90 seconds of audio.

On success, HTTP 200:

```json
{
  "jobId": "607b8737-64e2-4cf8-ad80-2564fd347e6d",
  "status": "completed",
  "topic": "Phase 1 local synthesis verification",
  "voice": "am_adam",
  "speed": 0.95,
  "audioPath": "C:\\SuccessStoryStudio\\success-story-studio\\production\\jobs\\607b8737-64e2-4cf8-ad80-2564fd347e6d\\narration.wav",
  "durationSeconds": 6.293333
}
```

**`audioPath` is a Windows host path. It is not directly accessible inside the
n8n container.** Keep the response as production metadata; this phase does not
mount directories, stream files or add a download endpoint.

Each accepted, dependency-ready job gets a server-generated UUID directory:

```text
production/jobs/<jobId>/
  script.txt      # narration, UTF-8
  metadata.json   # input, timestamps, running/completed/failed status, result
  narration.wav  # only present if synthesis produced output
```

The CLI runs as `node <installed-hyperframes-cli> tts --text-file <script.txt>
--voice <voice> --speed <speed> --output <narration.wav> --json`. All arguments
are separate subprocess arguments with `shell: false`; narration and topic
never enter shell commands. FFprobe measures the actual output and requires
an audio stream and positive finite duration. Metadata is replaced atomically.

| HTTP | Meaning |
| --- | --- |
| 400 | Invalid JSON, fields, text, voice or speed. |
| 401 | Missing or incorrect bearer token. |
| 404 | Unsupported method/path. |
| 413 | Body exceeds configured limit. |
| 415 | Wrong content type. |
| 429 | A request is already occupying the single TTS slot; `Retry-After: 5`. |
| 503 | Required dependencies or pinned cache unavailable. No automatic install/download. |
| 500 | Synthesis/probe/storage failure; failed job ID included once a job exists. |
| 504 | Bridge subprocess execution timeout. |

Errors return `status: "failed"` and `error: {code,message}` (404 returns just
`error`). Failed synthesis metadata is retained; partial audio is never
reported as completed. Raw subprocess output and credentials are not returned.
Windows timeouts terminate the CLI/Python process tree before releasing the
slot. Request uploads are limited to 30 s; headers to 10 s. If a client times
out or disconnects during synthesis, the bounded job may still complete; do not
blindly retry and create duplicate audio. Hard termination or reboot can leave
`running` metadata for manual inspection. There is no job-status HTTP endpoint
or automatic retention policy in this phase. Review disk use before many jobs.

## Docker reachability

Docker Desktop was not running during verification. Start the existing Docker
Desktop installation and existing n8n container using your usual method; do not
recreate the workflow, image or `n8n_n8n_data` volume.

With the bridge running, inspect the existing container name and test from it:

```powershell
docker ps -a --filter 'volume=n8n_n8n_data' --format '{{.Names}} {{.Status}}'
# Substitute the existing running name, without creating a container:
$n8nContainer = 'YOUR_EXISTING_N8N_CONTAINER_NAME'
docker exec $n8nContainer node -e "fetch('http://host.docker.internal:3847/health').then(async r => { console.log(r.status, await r.text()); }).catch(e => { console.error(e.message); process.exitCode = 1; })"
```

Try the default loopback binding first; host forwarding behavior depends on
Docker Desktop. If the container cannot connect, configure `BRIDGE_HOST` for a
Docker-reachable private host interface, or `0.0.0.0` only with Windows Firewall
restricting TCP 3847 to local Docker/private traffic. Restart the bridge and
repeat the container health test. Do not create a broad inbound firewall allow
rule, accept public-network access, use a public tunnel, or forward this port
on the router. Binding `0.0.0.0` alone is not a security boundary. Authentication
is required even on private connections. No firewall changes were made here.

## Existing n8n workflow: add Generate Audio only

In **Success Story Studio - Production**, connect **Validate Story** to one new
**HTTP Request** node named **Generate Audio**. Keep all four existing nodes.

| Setting | Value |
| --- | --- |
| Method / URL | `POST` / `http://host.docker.internal:3847/tts` |
| Authentication | Generic Credential Type → Header Auth |
| Header Auth credential | Name `Authorization`, value `Bearer <the same BRIDGE_TOKEN from .env>`; store in n8n Credentials, never in the node JSON. |
| Send Body / Body Content Type | On / JSON |
| Specify Body | Using JSON; switch the entire field to Expression. |
| Options → Timeout | `480000` ms with the default bridge timeout. Increase if you raise the bridge limit. |
| Options → Response Format | JSON |
| Never Error / Retry On Fail | Off / Off initially. |

Paste this whole-field expression (not interpolated text inside a JSON string):

```javascript
{{ JSON.stringify({
  topic: $json.topic,
  narration: $json.narration,
  voice: $json.voice,
  speed: $json.speed
}) }}
```

In exported node JSON, the same expression is stored with a leading `=`:

```json
"jsonBody": "={{ JSON.stringify({ topic: $json.topic, narration: $json.narration, voice: $json.voice, speed: $json.speed }) }}"
```

`JSON.stringify` safely encodes quotes, backslashes and multiline narration.
Do not send all of `$json` because Validate Story also contains fields the
strict endpoint does not accept. Do not coerce speed or substitute a default
voice; fix validation upstream if its output is not the required numeric type.

Execute with one validated item. Expect `status: completed`, a UUID, the selected
voice/speed and measured duration. The HTTP node returns the response body;
upstream tone, model and other fields remain available through the existing
Validate Story node. Serialize future batches; handle 429 deliberately. Do not
enable unconditional retries for all failures.

The HTTP node's authentication, JSON body, response and timeout settings follow
the [official n8n HTTP Request documentation](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/).
Actual UI labels can vary with your installed n8n version; live workflow
execution remains to be verified after Docker starts.
