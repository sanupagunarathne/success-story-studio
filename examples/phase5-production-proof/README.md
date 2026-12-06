# Phase 5P — retained failed production attempt

**No final MP4 was produced.** The real production job stopped at the native
HyperFrames check: Chrome GPU startup failed, FFprobe was not found by the CLI,
and the global CLI history write was denied. No render or rerender was attempted.

Read [the report](../../docs/phase-5-production-proof-report.md) and
[stage status](acceptance-stage-status.json) before using any artifact.

The [native HTML](production-job/project/index.html) is editable source, not a
validated preview. [Semantic direction](reviewed-semantic-plan.json),
[resolved animation](resolved-plan.json), [procedural asset data](procedural-assets.json)
and [editorial notes](editorial-review.json) were explicitly hand-authored or
deterministically compiled. They are not autonomous AI planning output.

The full failed job, actual process diagnostics and resource samples are under
`production-job/`. Original/normalised native Whisper evidence is under
`whisper-source/`. `hyperframes-check.json` contains the parsed actual failure;
browser-dependent zero counts with no samples do not establish successful checks.

This is single-use evidence. Do not overwrite it, delete failure guards, resume
production or substitute a mocked MP4. No technical or cinematic acceptance is
granted. Further work requires review of the stopped attempt.
