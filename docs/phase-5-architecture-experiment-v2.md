# Phase 5 corrected controlled architecture experiment

Completed 6 December 2026 on `hyperframes-engine`, HEAD
`2e57204771ed9a82aff8a22b62884bf5c6df66a1`.

**Recommendation: C — insufficient evidence to select either architecture.**
The smaller concept contract substantially reduced prompt tokens and improved
one aspect of the physical interaction description. It did not consistently
improve narration understanding: the door concept inferred emptiness and treated
negation and a spatial term as subjects. The existing approach produced legal
instructions but omitted or substituted important actions in two passages.
These results support investigating the upstream-contract hypothesis; they do
not establish a replacement planner or a working deterministic resolver.

Exactly **six inference requests** completed in **92.945 seconds**, within the
300-second limit. There were no retries, repairs, prompt revisions, invalid JSON
responses, output-limit failures or harness failures. All **110 existing
regression tests passed**. No production source or previous evidence changed.

## Protocol and correction

All new experiment evidence is in
[`examples/phase5-architecture-review-v2/`](../examples/phase5-architecture-review-v2/).
The original harness, protocol, response, failure diagnosis and architecture
report remain unchanged. The v1 failure was a schema aliasing error, not evidence
of model or architecture failure; it is excluded from the comparison below.

The corrected [harness](../examples/phase5-architecture-review-v2/experiment.mjs)
uses the existing full-length planner's field-replacement pattern. After cloning
the schema, it replaces identifier-bearing fields and arrays independently.
It never mutates the shared identifier schema through properties such as
`firstUnit.enum`. Unit references are `passage-1`, the environment is `workshop`,
and subject identifiers are separately constrained to each passage's entities.

Before contacting the model, the
[offline assertions](../examples/phase5-architecture-review-v2/offline-assertions.json)
passed **18 checks**, including:

- Exact quotations, original story hashes and source character ranges; subject
  grounding in the supplied passage or explicit antecedent context.
- Distinct subject, narration-unit and environment identifiers; independent
  schema fields and arrays, with deliberate mutation probes proving isolation.
- Subject-specific operation constraints, including rejection of actor
  transformation, carrying a lamp through the plank-only capability, reflexive
  connection and illuminating a door.
- Three synthetic valid fixtures and **39 negative probes** covering unit,
  environment, focus, support, operation subject/target, claim, source, transition,
  caption and operation errors. Empty beat coverage was also rejected.
- Complete execution-reference validation **before** lowering. Invalid fixtures
  never reached `lowerFullLength`. Original exported schemas remained unchanged.

Synthetic fixtures test the harness; they are not model direction or creative
results. The independent reference guard also checks coverage order, evidence
identifiers, caption quotations and opening continuity. Every actual execution
response passed this guard before lowering and static `inspectDirection`.
The concept arm has no execution references and was not lowered.

The six requests were saved offline and hashed before inference. The harness
rechecked its own hash, request hashes and offline assertions before execution
and between cases. It sent each saved request once, directly to Ollama, without
the production client's retry mechanism. Original settings, case order, contexts
and concept prompt were retained:

| Setting | Value |
| --- | --- |
| Model | `gemma3:4b`, Q4_K_M |
| Installed digest | `68ceab7e468a31c988b44d5a4984a0e21f58c4f7158c6ce29c1804babac38df7` |
| Temperature / seed | `0.25` / `42` |
| Context / maximum output | `6144` / `600` tokens |
| Request / overall inference timeout | 60 / 300 seconds |
| Order | physical current, physical concept, collaboration concept, collaboration current, door current, door concept |

The current arm reuses the existing planner's task/rules, operation constraints,
caption choices, continuity schema and downstream lowering. As in v1, it is a
**single-beat execution-oriented probe with supplied valid global bindings**;
it does not exercise global entity discovery or the entire full-length planner.
The concept arm requests meaning, quoted subjects, a visual concept, action,
literal/metaphorical representation and uncertainty in ordinary language.
Neither arm was manually rewritten. Human judgments below are separate from
the untouched model responses.

## Side-by-side semantic assessment

### 1. Physical object interaction

Source: “The person moved the unfinished lamp closer to the work and turned its head.”
Context identifies the unfinished object as the previously named lamp.

| Criterion | Execution-oriented response | High-level concept response |
| --- | --- | --- |
| Understanding and subjects | Meaning repeats the source correctly; focus is `lamp`, `person`. Identities were supplied by the harness. | Identifies the person, unfinished lamp and its head using actual source quotations. The head is a part, not an independently established entity. |
| Visual action and relevance | Chooses `transform(lamp)`, detail framing. Generic transformation substitutes for the two narrated actions. | Describes a close-up hand adjusting the lamp angle, and a person rotating its head. More specific to the head action, but does not clearly stage moving the lamp closer to the work. |
| Representation and invention | Marks the beat narration-literal. Existing transform changes whole-object yaw and assembly, which is a misleading literal substitute for placement and head rotation. | Marks literal. A hand is a plausible depiction of the person's action, not a new actor, but “gently,” “carefully” and an inferred attempt to examine/refine the design are ungrounded embellishments. |
| Capability assessment | Legal and statically accepted. Compiler transform is yaw +28 and an assembly toggle, not lamp translation or head-specific rotation. | Conceptually closer in one respect, but precise lamp repositioning and isolated head adjustment are not supported by this existing full-length execution vocabulary. No resolver or physical interaction was demonstrated. |
| Negation / explicit limitations | No negation in this passage. No useful unsupported-action diagnosis. | No negation. `unsupportedOrUncertain` is empty despite engine compatibility gaps; the prompt did not supply an engine capability catalogue. |

Evidence: [current](../examples/phase5-architecture-review-v2/1-physical-current-model.json),
[concept](../examples/phase5-architecture-review-v2/2-physical-concept-model.json).

### 2. Collaborative information flow

Source: “Their neighbours began sharing suggestions, and the design kept changing.”
Context explicitly identifies the continuing design as the lamp and says an
actor icon would be a collective illustration of the neighbours.

| Criterion | Execution-oriented response | High-level concept response |
| --- | --- | --- |
| Understanding and subjects | Repeats the source; correctly selects supplied `lamp` and collective `neighbours`. | Names neighbours and design with source quotes. Does not carry the explicit lamp antecedent into its schematic concept. |
| Visual action and relevance | Only `introduce(lamp, neighbours)`: shows relevant subjects but neither suggestion sharing nor iterative change. | A layered, rapidly morphing design schematic communicates iteration, but the visible concept omits neighbours and information exchange. Partial conceptual relevance. |
| Representation and invention | Beat says narration-literal despite the supplied neighbour actor being illustrative. No new actor is invented, but the representation is ambiguous across levels. | Explicit illustrative metaphor appropriately distinguishes the schematic from a literal documented object. Layers/schematic are illustrative devices, not established physical artefacts. “Due to external input” strengthens causality beyond the source's explicit conjunction. |
| Capability assessment | Introduction is supported but semantically incomplete. Available `transfer` and lamp `refine`/`transform` were not selected. Their availability alone would not make them faithful. | Arbitrary layered schematic morphing is unsupported in the existing execution vocabulary. Generic transform is not an equivalent operation and must not silently replace it. |
| Negation / explicit limitations | No negation. No limitation exposed by the response. | No negation. Correctly notes unknown suggestions and neighbour count. Calling the initial design undefined overlooks the supplied lamp identity, although detailed geometry is indeed unspecified. Does not diagnose engine limitations. |

Evidence: [current](../examples/phase5-architecture-review-v2/4-collaboration-current-model.json),
[concept](../examples/phase5-architecture-review-v2/3-collaboration-concept-model.json).

### 3. Workshop door and negation

Source: “The workshop door opened, but nobody came inside.”
Context states this is the first sentence and establishes no person or entrant.

| Criterion | Execution-oriented response | High-level concept response |
| --- | --- | --- |
| Understanding and subjects | Correct meaning and sole focus `door`; no person introduced. | Includes workshop and door, but also lists `nobody` and `inside` as subjects. Actual quoted words do not make these positive entities. |
| Visual action and negation | `open(door)` with no entrant preserves the explicit event and avoids negation reversal. Detail framing and an empty negative-space explanation do not actively communicate the absence of entry. | Action explicitly says door opening without anyone entering. However, meaning asserts “emptiness of a space,” which does not follow from nobody entering: people could already be inside. |
| Representation and invention | Narration-literal is appropriate to the selected event; no opener or cause invented. | Calls the concept literal but adds a completely dark interior and “unsettling” emptiness. Darkness can be an artistic choice; it is not a narrated fact and cannot prove occupancy. No physical entrant or opener is invented. |
| Capability assessment | Door opening is directly supported by the hinge operation. No new camera or rendering capability is required for the supplied detail framing. | Door opening and broad framing are broadly compatible. Exact doorway/interior darkness would need checked staging; no resolver or rendered spatial composition was tested. Unsupported occupancy inference is a semantic error, not an animation limitation. |
| Explicit limitations | No unsupported-action diagnosis needed for door opening. | Correctly notes dimensions, lighting and opening cause are unknown, but still prescribes literal darkness and infers emptiness. The uncertainty list does not cure those assertions. |

Evidence: [current](../examples/phase5-architecture-review-v2/5-door-current-model.json),
[concept](../examples/phase5-architecture-review-v2/6-door-concept-model.json).

All six responses passed their JSON schemas. All nine concept subject quotations
were substrings of the supplied source/context. Neither result proves semantic
correctness: `nobody` and `inside` illustrate why quote membership is insufficient.
The three current responses had zero static inspection errors, warnings or
capability gaps; those checks establish legal vocabulary, not faithful animation.
No timing, motion, camera-resolution or rendered visual acceptance was claimed.

Across these three unrelated probes the current arm used transform, introduction
and opening, with detail/establish/detail framing, white lighting throughout and
intensities 0.7/0.7/0.8. The concept arm proposed a close-up adjustment, schematic
iteration and wide doorway. This is some surface variety, not evidence of
sustained editorial variety, pacing or successful information-flow storytelling.
Unsupported concepts remain unsupported; no unrelated asset substitutions were
made to obtain a passing result.

## Actual performance

Numbers come from Ollama response envelopes and harness monotonic wall timers.
Tokens are reported API counts, not estimates from string lengths. All responses
ended with `stop`; none used the 600-token limit.

| Request | Prompt tokens | Output tokens | Model seconds | Load seconds | Request wall seconds |
| --- | ---: | ---: | ---: | ---: | ---: |
| Physical current | 1908 | 224 | 31.579 | 12.784 | 31.623 |
| Physical concept | 390 | 137 | 9.327 | 0.019 | 9.448 |
| Collaboration concept | 406 | 134 | 9.661 | 0.056 | 9.712 |
| Collaboration current | 1926 | 228 | 18.938 | 0.013 | 18.958 |
| Door current | 1484 | 116 | 10.584 | 0.015 | 10.607 |
| Door concept | 387 | 160 | 12.085 | 0.010 | 12.157 |
| **All six** | **6501** | **999** | **92.175** | **12.896** | **92.504** |

| Aggregate | Current | Concept |
| --- | ---: | ---: |
| Prompt tokens | 5318 | 1183 |
| Output tokens | 568 | 431 |
| Model seconds including loading | 61.102 | 31.073 |
| Model seconds minus reported loading | 48.290 | 30.989 |
| Prompt evaluation seconds | 5.711 | 1.878 |
| Output evaluation seconds | 42.347 | 28.896 |

Concept prompts used **77.8% fewer prompt tokens** in this controlled fixture.
Reported model time was 49.1% lower including loading, or 35.8% lower after
subtracting reported loading. These are descriptive single-run measurements,
not expected production speedups. The first current request paid a 12.784-second
load cost; subsequent requests used the resident model. Fixed original order was
preserved, not randomized. Door concept was slower and longer than door current.

Overall inference elapsed time, including metadata, checks and local processing,
was **92.945 seconds**; including the final unload request it was **92.995 seconds**.
There were exactly six generation requests, zero repair requests and zero
unmeasured generation responses. Metadata lookup and the empty unload command
are not additional planning inference. See
[summary](../examples/phase5-architecture-review-v2/experiment-summary.json),
[model identity](../examples/phase5-architecture-review-v2/model-info.json) and
individual `*-evaluation.json` files. No model calls occurred during offline
validation or regression testing.

## Recommendation and next step after review

Choose **C** for architecture selection. A is not justified by structural
success when two current plans fail to develop the narrated actions. B is a
plausible direction with a clear prompt-cost advantage here, but this concept
contract loses identity, permits unsupported causal/occupancy inferences and
does not reliably identify entities. A correct but unsupported head-adjustment
concept is distinct from the incorrect emptiness inference; neither can be
scored merely by JSON validity or legal operation count.

The next proposed implementation stage, only after review, is a narrowly bounded
upstream-contract and grounding prototype, retaining the existing semantic
execution contract/compiler. Specify subject versus part versus place versus
negated event, explicit antecedent identity, literal facts versus staging choices,
and uncertainty separately. Start with offline fixtures for these observed
failures. If authorized subsequently, a conservative deterministic adapter must
either resolve a concept to an existing faithful capability or return an explicit
unsupported diagnostic. It must not invent subjects or reinterpret arbitrary
morphing as lamp transformation. Such an adapter was **not** implemented here.
Keep the current planner available while evaluating that hypothesis.

Three passages, one sample per approach and one seed cannot establish reliability,
generalization, creative superiority or full-length continuity. The supplied
global identities favour the current arm; the concept arm is not given the
engine capability catalogue and its uncertainty field is not a capability
validator. Context and schema sizes inherently differ. No resolver cost,
end-to-end success rate, audio timing, pacing, cross-beat identity, repair rate
under production conditions or rendered quality was measured. These limits
prevent a production architecture decision from this experiment alone.

## Preservation and verification

The pre-run manifest hashes **1,103 pre-existing tracked/untracked files**,
including all **17 original experiment files**, previous reports, acceptance
evidence, production sources and tests. The
[integrity audit](../examples/phase5-architecture-review-v2/existing-file-integrity.json)
found zero changed or missing files. The manifest does not inventory ignored
runtime/cache files. No production implementation, dependency, model, workflow,
composition or existing test was edited. Branch and HEAD stayed fixed; the Git
index is empty. Existing dirty work was preserved. Nothing was staged, committed,
pushed, reset or discarded.

`npm.cmd test` passed **110/110**, zero failures, skips or cancellations, in
2135.195 ms. See the retained
[test log](../examples/phase5-architecture-review-v2/regression-tests.txt).
`git diff --check` passed; Git also reported its existing LF/CRLF conversion
notices. No rendering, full-length benchmark or new production job was run.

### Exact commands and retained evidence

Executed from the repository root, in this order (inference only after successful
offline assertions):

```powershell
node --check examples/phase5-architecture-review-v2/experiment.mjs
node examples/phase5-architecture-review-v2/experiment.mjs offline
node --env-file=.env examples/phase5-architecture-review-v2/experiment.mjs infer
npm.cmd test *> examples/phase5-architecture-review-v2/regression-tests.txt
node examples/phase5-architecture-review-v2/verify-evidence.mjs --save
git diff --check
```

The retained directory is deliberately single-use. `offline`, `infer` and
`verify-evidence --save` refuse to overwrite evidence. Do not delete guards or
rerun inference here. Exact transmitted bodies are the six `*-request.json`
files listed and hashed in [protocol.json](../examples/phase5-architecture-review-v2/protocol.json).
For each request, `*-response.txt` preserves the raw HTTP response body,
`*-response.json` the parsed envelope, `*-model.json` the unedited model content
and `*-evaluation.json` the automated structural checks and measurements.
Human interpretation is confined to this report.

Repeatable offline inspection, with no inference or evidence overwrite:

```powershell
node --check examples/phase5-architecture-review-v2/experiment.mjs
node examples/phase5-architecture-review-v2/verify-evidence.mjs
npm.cmd test
git status --short
git diff --check
```

Any separately authorized replication must use a fresh evidence directory and
preserve this run. Work stops here for review.
