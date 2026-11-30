# Windows setup and transfer

Use PowerShell. The intended project directory is `C:\SuccessStoryStudio\video-engine`.

## Get the source

If you already have a clone of this repository, check your working tree and update it when the desired commit is on GitHub.

```powershell
Set-Location 'C:\SuccessStoryStudio\video-engine'
git status --short --branch
git remote -v
git pull --ff-only origin main
git log -1 --oneline
```

If the target directory is empty or absent, clone the repository once the desired commit is available there.

```powershell
New-Item -ItemType Directory -Force 'C:\SuccessStoryStudio' | Out-Null
git clone -b main https://github.com/sanupagunarathne/success-story-studio.git 'C:\SuccessStoryStudio\video-engine'
Set-Location 'C:\SuccessStoryStudio\video-engine'
```

Check the commit printed by `git log -1 --oneline` against the handoff. If the GitHub branch still points to an earlier commit, use the source ZIP.

The source ZIP contains a `video-engine\` directory. If that directory does not already exist in `C:\SuccessStoryStudio`, extract there with PowerShell, substituting your ZIP path.

```powershell
New-Item -ItemType Directory -Force 'C:\SuccessStoryStudio' | Out-Null
Expand-Archive -LiteralPath 'C:\path\to\success-story-studio-source.zip' -DestinationPath 'C:\SuccessStoryStudio'
Set-Location 'C:\SuccessStoryStudio\video-engine'
```

If the destination contains existing files, extract into a separate staging directory first and compare or back up your local changes. An archive contains the committed files, including the local fonts, runtime JavaScript and demo audio, without Git history.

## Install and check

Install Git for Windows if using Git, Node.js 22.19 or newer, FFmpeg with FFprobe on `PATH`, and Chrome or Chromium. Choose an FFmpeg build with the `flite` audio filter to render the narrated example requests as supplied. Git and Node installers are available at [Git for Windows](https://git-scm.com/download/win) and [Node.js](https://nodejs.org/en/download). Windows FFmpeg builds are listed at [FFmpeg downloads](https://ffmpeg.org/download.html#build-windows).

```powershell
Set-Location 'C:\SuccessStoryStudio\video-engine'
node --version
ffmpeg -version
ffprobe -version
ffmpeg -hide_banner -filters | Select-String '\bflite\b'

npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run check -- --strict
```

If HyperFrames cannot locate Chromium, set the browser executable and retry the check. Replace the Chrome path below if your installation uses a different location.

```powershell
$env:HYPERFRAMES_BROWSER_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm.cmd run check -- --strict
```

## Render

Render the silent original to confirm the basic pipeline, then generate the upgraded portrait demo. Use a fresh output name when regenerating any ZIP or JSON example.

```powershell
npm.cmd run render -- --quality high --strict-all

node .\src\generate.js .\scenes\visual\visual-storytelling-demo.json .\renders\jobs .\media .\output\visual-storytelling-demo.mp4

ffprobe -v error -show_entries 'stream=codec_name,width,height,avg_frame_rate:format=duration' -of json .\output\visual-storytelling-demo.mp4
```

The first command writes `stickman-demo.mp4` at the project root. The second writes the 30-second, 1080 × 1920 composition with narration under `output\`. If your FFmpeg build lacks Flite, the silent original still renders. For the narrated demo, use a Flite-enabled build or add prerecorded audio entries that match each narration cue. See the [visual storyboard guide](visual-storytelling.md) and [adaptive format guide](adaptive.md).
