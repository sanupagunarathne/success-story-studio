# Phase 5.1B — creative planning quality stabilization

**Creative quality stabilization is not achieved.** Planning guards, timing
granularity and reproducible review evidence improved, but the new lamp plan
remains repetitive and the final-policy generalization run fails its global
subject-binding gate. Technical regression success is not creative acceptance.
Do not advance to Phase 5.2 on this evidence without review.

Work remains on `hyperframes-engine`. No commit, push, publication, production
render, dependency/model addition, procedural asset implementation, locomotion
change, or n8n change was performed. Existing architecture and demonstrations
remain in place. This is planning evidence, not cinematic or factual approval.

## Focused changes

The 2.1.0 semantic contracts remain unchanged. Final prompt revision `5.1b.7` adds:

- Word-anchored clause **options**, allowing Gemma to subdivide contrasts within
  a sentence. Only exact word anchors with acceptable lexical alignment are
  eligible; estimated, phrase-level, missing and unreliable anchors do not split.
  Commas introducing a location or a pause do not create an isolated development.
  The model still chooses contiguous partitions and can combine these units.
  There is no fixed scene count or duration and no forced environment change.
- Narration-specific action, metaphor, evidence, lighting, hierarchy and emotional
  direction instructions. Irrelevant or misleading literal actions receive
  explicit review diagnostics. A fiction provenance ID is not factual evidence.
  Future narration is omitted from individual beat requests; opening/closing
  prose is supplied only at its actual boundary. Repair neighbours contain
  continuity state, not neighbouring purposes for the model to copy.
- Meaningless entity labels fail validation. Caption choices use complete short
  narration units/leading clauses or named subjects, instead of arbitrary word
  windows. Existing unsafe excerpts receive explicit review diagnostics. A final
  caption-only Gemma follow-up reuses the validated lamp plan and changes exactly
  two affected captions; all non-caption direction is checked unchanged.
- Supported objects explicitly named in opening/closing compositions and the
  narration must have declared identities. This catches the second story's door
  omission. It is a lexical binding guard, not general semantic entailment.
- A lexical borrowed-purpose heuristic supplements the existing exact quote
  check. It is a review signal, not semantic entailment. Factual binding IDs are
  checked for existence and obvious span mismatch, not treated as proof.
- A coupled continuity grammar prevents contradictory match/continue fields.
  Shared-focus matches remain available; changing focal subject uses continue.
  Meaning is emitted first, followed immediately by the continuity discriminator
  before administrative transition prose. An earlier shared-prefix grammar
  encountered Ollama HTTP 500 token-repeat failures; the error body is preserved with a
  4 KB bound, and failed requests without token/timing samples remain counted.
- Compact operation history supplies achieved light/door state and the last
  parts operation without exposing earlier purposes. Model grammar excludes
  already achieved illumination/opening and repeated disassembly while parts
  remain separated. Refinement and assembly can repeat for narrated iteration;
  there is no diversity quota and no added execution capability.
- One advisory Gemma editorial review, followed by repairs to at most four
  affected beats. Existing schema/semantic generation, single-retry limits,
  stage cache, time budgets, compiler checks and response preservation are reused.
  Each repair receives only its passage, global identity and immediate neighbour
  continuity context. Unaffected beats are retained. Known binding, borrowed-purpose,
  relationship and caption diagnostics also enter the bounded repair queue.
  Failed repairs retain original direction; deferred beats, review failures and
  unresolved issues stay visible. Applied repairs are not automatically approved.
  Existing short-purpose and repeated-hold heuristics are deferred during initial generation so
  editorial review can see the whole arc. It remains a final validation error
  when unresolved; failed final drafts and their diagnostics are saved. Narrated
  attention/reflection can justify a hold without removing staging warnings.
- Full-length semantic retries include the rejected JSON and named errors in
  bounded repair context, still with only one retry. Legacy request behavior is
  unchanged. The actual retry messages are retained alongside responses.

`original-direction.json`, every original response, repair response, prompt,
schema, rejected attempt and model timing/token sample are retained. The summary
independently reconstructs final direction from accepted model stages and applied
AI repairs. No AI purpose, action or caption is manually rewritten.

The fresh measurement namespace separates identical input/settings without
changing batch size or model parameters. The normal cache remains exact and
revalidated. Cached measurements are written separately from fresh-run artifacts.

## Camera investigation

The original seven warnings occur on beats **2, 3, 4, 5, 6, 7 and 9**. See
`examples/phase5-1b/camera-audit.json`, including exact before/after coordinates.

| Original beats | Intent | Origin and finding |
| --- | --- | --- |
| 2, 3, 4, 5, 7 | detail | AI repeats detail on unchanged lamp focus. The existing fitted bounds dominate; isolating focal framing does not create further movement. These five warnings remain. |
| 6 | follow | Both: AI asks to follow a stationary lamp, and the planning compiler implements target fitting rather than translational tracking. No tracking capability was added; intent now receives an explicit diagnostic. |
| 9 | establish | Compiler: establish previously used the same target fit as reveal/follow. Existing camera transforms now resolve wider context at zoom 0.82, so this intent produces a real framing change. |

The focused compiler option is enabled by the full-length adapter only. Legacy
Phase 4B and production defaults retain their existing behavior. Establish uses
visible context; detail/reveal use selected focus. It retains safe object-bound
fitting and warnings for genuine no-movement requests. It does not inject camera
motion merely to satisfy a validator. Lighting prose remains intent rather than
new rendering capability.

## Before/after acceptance evidence

All original Phase 5.1 acceptance files remain unchanged by SHA-256. The new
canonical lamp plan is `examples/phase5-1b/lamp-final-v7/semantic-plan.json`.
Its whole-plan fresh inference was measured under revision 6; revision 7 changes
caption grammar, then reuses that plan for two targeted AI caption patches.
This final artifact is **not** an uninterrupted fresh revision-7 planning run.

| Measurement | Original lamp, Phase 5.1 | New lamp, final v7 lineage | Second-story full draft, v3 |
| --- | --- | --- | --- |
| Audio / complete frame extent | 64.393333 s / 1932 | Same original audio / 1932 | 65.929333 s / 1978 |
| Narration timing coverage | Complete, 15 units | Complete, 23 clause/sentence units | Complete, 19 units |
| AI-selected visual beats | 9 | 16 | 15 |
| Compiler compatibility | Yes | Yes | No: three unresolved editorial errors plus an environment-identity gap |
| Missing literal claim IDs | 1 | 0 | 0 |
| Borrowed-purpose exact-quote diagnostic | 1 | 0 | 0 |
| Potentially symbolic literal edge diagnostic | 1 | 0 | 0 |
| Static camera warnings | 7 | 11 | Unmeasured: final compilation blocked |
| Prolonged-development warnings | 2 | 0 | 0 |
| Opening development | 13.667 s | 4.167 s | 1.700 s |
| Transform operations / adjacent repetitions | 4 / 2 | 3 / 2 | 0 / 0 |
| Assemble operations | 1 | 9 | 0 |
| Hold operations | 1 | 2 | 14, with refinement also added in one beat |
| Literal / metaphor beats | 9 / 0 | 10 / 6 | 15 / 0 |

These are coverage and diagnostic counts, not semantic-accuracy scores. The old
recorded validation passed; revalidating it under the new policy rejects its
entity label **The** and diagnoses caption/purpose defects without changing it.
The new lamp has four `LITERAL_ACTION_REVIEW` warnings (beats 9, 13, 14, 15).
Binding a fiction provenance ID does not verify the depiction.

Meaningful variety remains weak. The lamp uses intensity values 0.7, 0.75 and
0.8, compared with 0.6 and 0.7 originally. Lighting strings are **bright, warm,
gold, fell**; these are not four verified lighting treatments, and **fell** is
poor intent. One beat focuses on the team, but several supporting lists repeat
the focus itself. The unused **corner** identity receives three diagnostic
entries from different validation layers; this is one unused entity, not three.
The second story's warm/muted spelling variants also do not demonstrate useful
lighting variation.

Specific semantic limitations remain visible in the retained lamp beat table:

- Beat 4 covers arguing **and then watching use**, but its purpose describes
  only arguing and it uses assembly as a metaphor.
- Beat 12 combines the quiet room with neighbours sharing suggestions, while its
  purpose and hold describe only quiet. Character coverage is not meaning coverage.
- Beat 5 marks a transform as literal lamp repositioning, although the existing
  transform changes yaw/assembly rather than implementing that physical movement.
- Later literal assembly requests do not faithfully depict usefulness, continuing
  work or another unfinished idea. Replacing repeated transformation with repeated
  assembly does not solve action selection.

The shortened opening and finer test/adjust/try timing are genuine planning
changes. The existing ten-second prolonged-development threshold remains a
review heuristic, not a cut rule or fixed scene duration. Longer intentional
holds are retained; the model review's request to remove narrated quiet was not
treated as permission to remove narration or timing coverage.

The independent story's earlier uninterrupted v3 draft is preserved in
`second-v3-fresh/`, including a readable `beat-review.md`, all original model
responses and four targeted repairs. It still fails three repeated-hold checks
and proposes distinct identities for the same workshop/counter setting.
The **final v7 fresh run** is retained in `second-final-v7/`: Gemma twice proposes
an opening door without declaring a door entity. The one permitted retry does
not fix it, so planning stops before beats. Its last proposal also treats a
workshop as a literal plank and duplicates workshop environments. No final v7
generalization plan or camera measurement is claimed. The missing door is an AI
intent/binding failure: a door already exists in the supported catalogue.

## Actual performance and bounded review assessment

| Run | Calls / schema retries | Model seconds | Prompt / output tokens | Session wall seconds | Reuse / outcome |
| --- | --- | ---: | ---: | ---: | --- |
| Original Phase 5.1 accepted lineage | 17 / 2 | 329.976 | 26,308 / 3,190 | 52.968 final session | 14 reused stages; accumulated lineage, not a fresh benchmark |
| Lamp v6 fresh whole plan | 30 / 0 | 569.081 | 78,908 / 5,183 | 571.374 | 0 reused stages; compiler-compatible |
| Lamp v7 caption-only follow-up | 2 / 0 | 7.930 | 508 / 18 | 8.023 | 30 original stages reused; only captions 2 and 6 changed |
| Final lamp accepted lineage | 32 / 0 | 577.011 | 79,416 / 5,201 | Two sessions above | Four advisory beat repairs plus two caption patches |
| Lamp v6 exact cache probe, before v7 change | 0 / 0 | 0 | 0 / 0 | 0.210 | Separate cached measurement; not a current-v7 cache benchmark |
| Second story v3 fresh full draft | 29 / 2 | 620.179 | 62,675 / 6,246 | 621.471 | 0 reused stages; failed final editorial validation |
| Second story v7 fresh global rejection | 2 / 1 | 77.781 | 3,884 / 851 | 78.001 | 0 reused stages; failed subject binding after bounded retry |

The lamp v6 request breakdown is global **48.642 s**, eight partition requests
**26.792 s**, sixteen beat requests **376.188 s**, one editorial review
**52.307 s**, and four editorial repairs **65.152 s**. Review plus repairs cost
**117.459 s**, about 20.6% of measured whole-run model execution. Four other
reviewed beats remain deferred. This is bounded overhead, not evidence that the
review is an effective autonomous quality gate.

Gemma's review produces false or questionable recommendations: it requests an
optional missing caption despite instructions, confuses a transform with physical
lamp relocation, and suggests removing narrated quiet. Applied repairs receive
structural/compiler validation, not a second independent semantic endorsement.
The caption follow-up uses small `{caption}` patches and verifies that **every
non-caption direction field is unchanged**. It changes **shared → team** and
**problem → Suddenly, the problem looked different:** using actual Gemma output.
The old source plan and all intermediate responses remain intact.

Across **all Phase 5.1B development variants**, including rejected and resumed
runs, the deduplicated evidence records **188 requests**, **19 schema retries**,
**186 measured responses**, **3,709.525 seconds** of sampled model execution,
**433,021 prompt tokens** and **36,587 output tokens**. Two HTTP 500 requests have
no server timing/token sample, so these execution/token totals are lower bounds.
The first HTTP error predates bounded error-body capture; its status and session
wall time are preserved but its body is unavailable. The later captured error
reports `prediction aborted, token repeat limit reached`.

These development totals exclude prior Phase 5.1 work, TTS and transcription.
They include the final accepted lineage once, not once per copied artifact or
resumed result. `comparison.json` deduplicates immutable attempt records by hash.
`rawModelDirectionMatches: true` verifies the fresh lamp, its AI-only caption
patches and the earlier complete generalization draft against their actual model
responses. This cost and the remaining semantic defects do not support a claim
that creative quality is stabilized.

## Repository checkpoint audit

At entry the branch was `hyperframes-engine`, HEAD
`2e57204` (`feat: implement Phase 4A and 4B cinematic visual capabilities`).
Phase 4A/4B were already committed together in that checkpoint; they are not
missing commits. The working tree nevertheless already contained broader Phase 5
production work and Phase 5.1 planning work. No staged changes were present.

Entry status and the complete tracked diff are retained in
`examples/phase5-1b/git-status-before.txt` and
`examples/phase5-1b/pre-existing-working-tree.patch`. Untracked paths are also
listed in `untracked-before.txt`, written after the audit directory was created.
Final status is retained in `git-status-after.txt`: the same 13 tracked paths
remain modified, new planning/report/evidence paths are untracked, HEAD remains
`2e57204`, and the index is empty. Git does not establish the authorship
or exact edit chronology of uncommitted hunks; the following classification is
based on code boundaries, the Phase 5.1 report and the entry snapshot.

| Group | Files / boundaries |
| --- | --- |
| Committed Phase 4A/4B | HEAD includes timing, v1/v2 semantic contracts, cinematic compiler/art/runtime/native adapter, scripts, reports, tests, schemas, workflow and prior demonstrations. |
| Existing Phase 5.1 | `visual/full-length-{planner,schema,validation,capabilities}.mjs`; two v2.1 schemas; `test/full-length.test.mjs`; `scripts/phase5-1*.mjs`; `docs/phase-5-1-report.md`; `examples/phase5-1/`; cinematic planner export, full-length config/route, raw Ollama response/deadline support, schema oneOf handling and assembly-state correction. |
| Pre-existing broader Phase 5 | `bridge/production-{jobs,lock,resources}.mjs`; `visual/production-{planner,schema,verify}.mjs`; `visual/procedural.mjs`, `visual/locomotion.mjs`; `test/production.test.mjs`; `scripts/phase5.mjs`, `phase5-story.mjs`, `build-phase5-workflow.mjs`; `examples/phase5/`; `workflows/phase5-review-to-video.json`; production hunks in bridge config/process/server and cinematic art/native/runtime/compiler. These were preserved, not implemented by 5.1B. |
| This 5.1B increment | Changes to the existing full-length planner/capabilities/validation/prompt revision and tests; new `visual/full-length-editorial.mjs`; opt-in framing changes in `visual/cinematic.mjs`; `scripts/phase5-1b*.mjs`; this report and `examples/phase5-1b/`. |

`tracked-entry-diff-integrity.json` verifies that all entry tracked-file diffs
outside `visual/cinematic.mjs` and `visual/ollama.mjs` remain byte-equivalent after
line-ending normalization. The former has opt-in framing edits; the latter adds
bounded HTTP failure preservation. The untracked-file inventory is evidence of
presence, not an initial content snapshot for every untracked file.

Existing ignore rules correctly exclude `production/`, `.cache/`, `.hyperframes/`,
`node_modules/`, renders, WAV/MP4 files, temporary files, credentials and `.env`.
New local audio and model/timing caches remain ignored. Selected JSON/text model
evidence under `examples/phase5-1b/` is intentionally reviewable. No ignore rule
was loosened. No existing work was reset, discarded, staged, committed or pushed.

A safe **proposed** separation, to implement only after review:

1. Keep existing Phase 4A/4B commit intact.
2. Review/extract prerequisite shared production lease plumbing separately if
   planning is checkpointed before production. The current server imports
   production modules, so adding its entire file would accidentally include WIP.
3. Checkpoint original Phase 5.1 planning modules/contracts/tests/artifacts and
   only its specific shared-file hunks, preserving the assembly correction and
   deadline/raw-response support. The entry patch is the reference for separation.
4. Checkpoint reviewed Phase 5.1B quality changes and their evidence separately.
   Full-length files and tests need their original 5.1 state separated from the
   5.1B edits; they are currently untracked and cannot be separated safely by a
   broad `git add`.
5. Leave broader production, procedural/locomotion, rendering and workflow WIP
   for its own review and checkpoint. Do not bundle it into creative planning.

This is a proposed content separation, not a claim that the current dirty tree
already forms independent commits. Use hunk review or an isolated reconstruction
after approval; do not reset this workspace to manufacture that separation.
If no verified snapshot of the original untracked Phase 5.1 source is available,
the safe fallback is one reviewed **Phase 5.1 + 5.1B planning checkpoint**, with
their evidence distinguished in the reports, rather than reconstructing an
unverified historical source state. Keep broader production work separate.

## Verification and reproduction

The entry regression baseline passed all **94** tests. The expanded suite passes
**110** tests, zero failures. New cases cover reliable clause timing and fallback,
introductory phrases, labels/captions, literal action and binding diagnostics,
framing/static warnings, coupled continuity, affected-beat preservation,
failed repairs, failed editorial review including cache reads, and fresh
measurement isolation, narrated-attention holds without suppressing staging
warnings, and bounded preservation/counting of failed HTTP model requests.
They also verify rejected JSON reaches the single retry and deferred editorial
errors still fail final validation after an unsuccessful repair.
They cover achieved-operation history and conservative caption choices as well.
See `examples/phase5-1b/regression-tests.txt`.
One intervening run had two existing bridge tests fail with Node fetch's
`bad port` error. The unchanged complete suite passed on rerun; the failed log
is retained as `regression-failed-port.txt`. No assertion was removed or weakened.

## Generalization input and measurement boundaries

The independent original fictional story is **The workshop door** in
`scripts/phase5-1b-story.mjs`. It follows a phone repairer's change from waiting
for customers to explaining repairs and making questions welcome. It was written
before planning, rather than adapted to a generated plan. Installed Kokoro
`am_adam` at 0.85 produced **65.929333 seconds**, job
`73038471-6052-40ee-9fcb-57d0c220bb9b`, in **52.803 seconds** including probing.
Native tiny.en timing took **16.488 seconds**, with **3.243%** lexical word error.
The initial sandbox audio attempt failed; its metadata is preserved as
`second-audio-failed-attempt.json`, independently of model-planning costs.

The lamp reuses the exact Phase 5.1 narration and 64.393333-second audio job.
The original acceptance artifacts are verified by SHA-256 and never overwritten.
`comparison.json` records that integrity check, original metrics, each fresh or
resumed run, and deduplicated model attempts across copied evidence directories.

Fresh means no reused planning stage or result. Audio and transcription may
already be cached. It does not mean an isolated hardware benchmark, cleared OS
caches or a guaranteed model cold start. Model execution and token counts come
from actual Ollama responses. HTTP failures without those samples have unknown
model execution/token cost; their request counts and session wall time remain
visible. Development costs include rejected attempts and are separate from the
accepted lineage and the current session. Schema-retry calls and additional
editorial-repair stages are reported separately.

No project composition HTML was edited or generated. HTML checks, snapshots and renders
are therefore outside this planning-only increment. Existing renderer tests run
with the rest of the regression suite.

The caption policy is conservative lexical scaffolding, not a grammar or truth
proof. Lighting prose, figurative relationships, redundant supporting subjects,
recognisability and emotional progression still require human review. Targeted
beat repairs retain their selected ranges and cannot repartition a prolonged
group. No visual playback or subjective cinematic acceptance is claimed.

Review artifacts under `examples/phase5-1b/`:

| Path | Evidence |
| --- | --- |
| `lamp-final-v7/` | Final semantic plan, validation, performance, review and readable beat table |
| `lamp-final-v6/` | Original uninterrupted fresh plan, source hashes and earlier exact-cache timing |
| `second-v3-fresh/` | Earlier complete generalization draft and failed editorial validation |
| `second-final-v7/` | Final-policy global rejection, both raw model attempts and exact session metrics |
| `comparison.json` | Before/after counts, all runs, original artifact integrity and deduplicated costs |
| `camera-audit.json`, `baseline-framing-only.json` | Every original static-camera warning and isolated framing result |
| `caption-repair-scope.json`, `final-source-hashes.json` | Non-caption invariance, frame extent and final source hashes |
| `model-info.json`, `model-state-after.json` | Installed Gemma digest; no model left loaded after completion |
| `git-status-before.txt`, `git-status-after.txt`, `pre-existing-working-tree.patch` | Checkpoint audit evidence |

Use the existing `.env`, installed local `gemma3:4b`, Kokoro, tiny.en, FFmpeg and
FFprobe. No installation/download fallback is authorized. On this managed Windows
host, local audio/transcription executables required host execution approval.
Do not start another model job concurrently when measuring an uninterrupted run.

The actual recorded fresh lamp command was
`node --env-file=.env scripts/phase5-1b.mjs lamp lamp-final-v6 --fresh` under
revision 6. The final recorded commands were:

```powershell
node --env-file=.env scripts/phase5-1b-caption.mjs lamp-final-v6 lamp-final-v7
node --env-file=.env scripts/phase5-1b.mjs second second-final-v7 --fresh
node scripts/phase5-1b-summary.mjs
```

Those run names are immutable evidence. To repeat the **current revision-7**
pipeline, use new output names; these exact commands use unused names:

```powershell
npm.cmd test
node --env-file=.env scripts/phase5-1b.mjs baseline
node --env-file=.env scripts/phase5-1b.mjs audio
node --env-file=.env scripts/phase5-1b.mjs lamp lamp-repro-v7 --fresh
node --env-file=.env scripts/phase5-1b.mjs second second-repro-v7 --fresh
# Only if the lamp run completed: exact cache, never starts model inference.
node --env-file=.env scripts/phase5-1b.mjs cached lamp-repro-v7
# Reproduce only the two affected captions from the retained validated source:
node --env-file=.env scripts/phase5-1b-caption.mjs lamp-final-v6 lamp-caption-repro-v7
node scripts/phase5-1b-summary.mjs
git status --short
git diff --check
```

Fresh names change only cache namespace, not inference settings. Fixed seeds do
not guarantee byte-identical output across machines. Caption grammar changed
after the archived v6 fresh measurement, so a full v7 rerun is a new measurement,
not a reproduction of its exact output/timing. Each measured run retains its
prompts, schemas, responses and, for final fresh runs, core source hashes.

For a failed current-version run, preserve its session and resume under a new
output name with the same namespace, for example:

```powershell
node --env-file=.env scripts/phase5-1b.mjs second second-repro-v7-resumed --run-id second-repro-v7
```

Do not use that as an unbounded retry loop. Cached mode refuses earlier prompt
versions and targeted-repair artifacts. It cannot silently turn a cache probe
into new inference. New names are required on repeated reproduction attempts.
Reusing audio requires the exact completed local job. A copied checkout must
restore the ignored original audio jobs or generate new audio-bound requests
and timings; the JSON record alone does not restore its WAV/model caches.
