# Deterministic caption alignment

`bridge/caption-alignment.mjs` aligns the exact approved whitespace-delimited display words against measured Whisper intervals, without a model or dependency. A monotonic minimum-cost alignment consumes every approved word and every ASR interval; insertions/deletions are not allowed. Groups contain at most six words on either side, with one side a single word, within a bounded16-token drift. No padding, truncation, speech regeneration or timing rescaling occurs.

Matching covers Unicode normalization/capitalization/punctuation, hyphens and compound terms, split/merged proper names, explicit unambiguous English contractions, cardinal numbers, common spoken years, decimals, percentages and basic dollar/pound/euro expressions. Unknown or ambiguous forms stop instead of guessing. The approved script file and displayed tokens retain their original spelling/punctuation.

Terminal clause commas now normalize before numerical parsing, so approved
`twenty twenty-four,` can match measured `2024,` using the existing spoken-year
rule. Interior malformed separators and different numbers still fail. A merged
year interval keeps its exact outer bounds and labels estimated word splits.
Geoffrey/Jeffrey is not a global spelling exception: Episode011 uses an explicit
owner-confirmed audio/spelling grant bound to the original6.00–6.31s interval and
exact script, evidence, audio and raw-transcript hashes.

Limited ASR orthography/name differences are explicitly recorded, not hidden. Hyphenated compounds require matching phonetic codes, at most two edits and25% distance; arbitrary fuzzy ordinary-word substitutions are refused; proper names additionally require matching phonetic codes (at most two edits/40%). Only the short an/and and it/at confusions are admitted, with neighboring equivalent groups. Consecutive differences stop. Total non-equivalent approved words may not exceed5% (at most8; one allowed for short inputs). These bounded heuristics are not a semantic/factual verifier; source-grounded script approval remains required. Unrelated speech, significant differences and incorrect numbers stop.

Every aligned word records source indices, original text and unmodified source intervals, match classification and whether its boundaries are estimated. One-to-one retains exact times. A compound spanning ASR words retains the first measured start and final measured end, with every original interval kept in the audit. For multiple approved words merged into one ASR interval, deterministic character-length weights subdivide only that interval (six-decimal seconds); the measured outer boundaries remain exact. `estimated` and `estimateMethod` explicitly identify these cases. Such estimates are not measured per-word timestamps.

`captions/native-captions.json` binds approved script, audio and raw transcript hashes, all alignment metadata and native cues. Validation recomputes both alignment and readability, detecting altered audit/timing/text. Existing complete coverage, >=1.5s phrase holds, <=26 characters/s, two-line46px captions and mandatory offline native readability checks remain enforced. Unsafe grouping stops before rendering.

A failed caption-alignment/readability checkpoint at composition can resume only with explicit `resumeOnly:true`. Completed native main source is reused and all caption/main/thumbnail checks rerun; there is no AI call or retry-limit reset. Authentication, factual, security and unknown worker failures cannot use this recovery path.

## Owner-confirmed spelling mappings

The default two-edit/40% proper-name rule is unchanged. Episode008's owner
explicitly confirmed two audio excerpts and authorized only the approved surname
Veeramachaneni against raw Whisper Viramatchaini at those two measured intervals.
This is a caption spelling authorization, not video approval or new generation.

An optional controller-side `captions/owner-asr-spellings.json` binds the episode,
exact script/source/audio/raw-ASR hashes, owner confirmation and at most two exact
script-index/source-index/name/start/end mappings. Other episodes and changed
inputs cannot use it. Every authorized mapping must be consumed at its exact
position and is labeled owner-reviewed-name-asr with the authorization file hash.
One-to-one measured timing is unchanged. Total mismatch bounds, adjacent-anchor
requirements, full coverage and readability remain mandatory. The grant and
caption audit are also bound to native validation and the final owner review.
The model cannot author this file through the composition promotion allowlist.

Unambiguous "a hundred"/100 (also a thousand/million with numeric forms) and
judgment/judgement spellings now normalize deterministically. Display words and
raw ASR remain unchanged; split word boundaries are explicitly estimated within
the original measured interval. Unknown substitutions and incorrect numbers
still fail. Do not create owner spelling mappings without explicit confirmation.

New caption reports use conservative Arial-bold46px glyph advances plus8% margin
to fit each line within568px of usable width, alongside the original26-character,
two-line, hold-time and reading-speed limits. Metrics are numerical data from the
existing system font; no Arial font asset is redistributed. Native browser checks
remain mandatory for the installed font/fallback. Reports without the new width
policy retain their historical grouping validation; old media is not rewritten.

Caption-only recovery reuses a passed visual critic only after full caption audit
validation and comparison of the unchanged original main/thumbnail artwork,
motion and DESIGN against the preserved critic packet. Only exact verified
controller-owned caption regions and blank lines are excluded from that comparison.
Extra text, CSS or animation inside those regions fails validation. Actual visual
changes cannot reuse the cache. Caption browser readability failures can resume
explicitly after a controller repair; security/factual failures remain excluded.
