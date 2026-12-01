# Phase 4B reference study

Source: `C:/Users/Sanupa/Downloads/mp4`. The four WhatsApp files are references;
the three descriptively named MP4s are previous Studio demonstrations. Reference
artwork, scripts, branding, watermarks and exact sequences are not incorporated
into the new demonstrations. This is a visual study, not verification of claims
made in the references.

## Method and review artifacts

FFprobe measured format and duration. FFmpeg extracted frames at 0, 4, 8… seconds
and used scene-score detection at 0.12 to find abrupt changes. The landscape
references mostly evolve through overlapping objects rather than abrupt cuts:
their detected changes were principally the platform outro. Manual selection
therefore supplemented the detector. Twelve additional frames per reference
sample four developments at centre minus 0.3s, centre, and centre plus 0.3s.

Contact sheets, full detail samples and timestamp inventories are in
`.cache/phase4b-reference-review/`. `inventory.json` records filenames, formats,
durations and detected change times; `detail-samples.json` records exact closer
samples. Regular sheets use five columns, ordered left to right, top to bottom.
Empty grey cells are unused contact-sheet cells, not source video frames.

The study is based on decoded frames, including neighbouring transition samples.
It does not claim a listening test, a full continuous playback evaluation, an
exact camera reconstruction or phonetic narration-alignment measurements.

## 21.46.27 — expressive character staging

`WhatsApp Video 2026-11-30 at 21.46.27.mp4`: 49.434s, 1024×576, 30fps.
White primary and grey secondary figures sit against a dark atmospheric stage.
Facing, separation, extended arms, seated poses and raised arms communicate
relationships. A table, phone and calendar make changing contexts recognisable.
Short red emphasis interrupts otherwise restrained white typography. Fine
ground lines establish a shared space without enclosing everything in cards.

Closer samples: 5.7/6/6.3s show the two-character interaction and speech region;
19.7/20/20.3s show typography accumulating; 25.7/26/26.3s show changes on a seated
character's table; 32.7/33/33.3s show a phone and calendar developing the beat.

Transferable: deliberate silhouettes, action verbs, shared ground, secondary
character contrast, and short typographic punctuation. Avoid copying the script
or social situations. Small tracking-heavy labels need enlargement in portrait.

## 21.47.05 — conceptual environments and transformations

`WhatsApp Video 2026-11-30 at 21.47.05.mp4`: 71.067s, 1024×576, 30fps.
A recurring spotlit character observes report cards, a scoreboard, maze, product
cards, puzzle, machinery and information cards. Objects have different visual
signatures. The light and character provide continuity while information changes.
Around 20s, the scoreboard and maze overlap, then the maze becomes the focal
space. This transition explains a connection through visual replacement.

Closer samples: 7.7/8/8.3s report-card staging; 19.7/20/20.3s scoreboard-to-maze
handoff; 33.7/34/34.3s product comparison and character attention; 47.7/48/48.3s
information card. The technique is progressive disclosure, not constant motion.

Transferable: reusable conceptual objects, persistence across beats, observing
characters, and shared visual anchors. Do not reproduce the reference sequence.

## 21.47.36 — portrait wireframe object explanation

`WhatsApp Video 2026-11-30 at 21.47.36.mp4`: 66.633s, 576×1024, 30fps.
A recognisable vehicle carries the explanation through changing perspective and
framing. Yellow outlines, dark surfaces and floor reflections establish depth.
Progress markers and a receipt organise information; white lower captions and
red exceptions create distinct reading roles. The object occupies substantial
portrait area and often extends beyond the edge deliberately.

Closer samples centre on 9.033, 18.633, 24.533 and 49.333s. They show a change
from a large angled vehicle to a wider side view, a perspective repositioning
into a numbered stage, movement into the next explanation, and a receipt/object
reframing. These are sampled visual changes, not a recovered 3D camera path.

Transferable: persistent recognisable objects, purpose-driven perspective,
controlled reflections, and information attached to the object. The specific
vehicle, financial claims, receipt copy and brand treatment are excluded.

## 00.03.06 — connected information around an anchor

`WhatsApp Video 2026-12-01 at 00.03.06.mp4`: 72.367s, 1024×576, 30fps.
The character stays an attention anchor as timelines, a brain/battery, phone,
connected symbols and branching paths develop. Curved connectors and luminous
markers direct attention. A subdued ground axis supports movement through time.

Closer samples: 13.7/14/14.3s timeline progression; 19.7/20/20.3s movement along a
connection; 37.7/38/38.3s character and nearby task; 57.7/58/58.3s alternatives
emerging around the existing character. The last example uses reserved space
for a future development, explaining why empty space is not inherently a defect.

Transferable: labelled relationships, restrained information particles, branching
possibilities, and persistent spatial anchors. Avoid implied measured flows or
causal claims unless the narration/evidence supports them.

## Comparison with existing Studio work

The Phase 4 native proof has a large electronic-looking assembly labelled as a
carpentry workshop and unlabelled outer community circles. Its mechanics work,
but the artwork does not communicate the stated setting. Much of the first
portrait scene is unused. Its iris retains an object but changes its scale.

The three older Studio exports already contain reusable character work,
environments, graphs, charts and object assembly. Their regular contact sheets
show a common framed-panel treatment and relatively small graphic subjects.
Reuse the rig, vector geometry and data artwork; do not route native output
through the old scene compiler or revive its playback system.

## Registry review

The official registry inventory and source of `outline-draw`, `grain-overlay`
and `push-in` were inspected before developing equivalent techniques:

- https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry/registry.json
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry/components/outline-draw/outline-draw.html
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry/components/grain-overlay/grain-overlay.html
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry/components/push-in/push-in.html

`outline-draw` draws a conic masked callout border, rather than a recognisable
object outline. `grain-overlay` uses an infinite CSS animation; the studies use
a static deterministic vector texture instead. `push-in` is a centred headline
effect with its own timeline; semantic target framing requires existing world
bounds and shared camera state. None was installed or copied. Existing native
GSAP/SVG capabilities and local artwork supply these functions without a new
dependency. Registry presence does not establish 0.10.2 compatibility.
