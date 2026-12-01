const entity = (id, kind, label, placement, prominence = 'supporting', accent = 'white', treatment = 'outline') => ({ id, kind, label, placement, prominence, accent, treatment, depth: 'midground', purpose: `Communicate ${label || kind} through recognisable artwork and action` });
const op = (verb, subjects, target = '') => ({ verb, subjects, target });
const beat = (cue, caption, focus, operations, camera = 'establish', intensity = .5, continuity = 'continue') => ({ cue, caption, focus, operations, camera, intensity, continuity, meaning: `Make the narration's ${cue.toLowerCase()} development visible`, negativeSpaceReason: 'Reserve the upper reading region and the next interaction destination' });
export const studies = [
  { id: 'a-shared-path', title: 'A — A shared path', voice: 'af_nova', speed: .95,
    narration: 'The gap looks too wide for one person. A second person brings a plank. Together, they place it across the gap. Each person supports one end, keeping the crossing steady. The obstacle stays the same, but working together creates a way forward.',
    direction: { understanding: 'Cooperation changes what people can do with the same obstacle.', metaphor: 'A shared plank becomes a crossing.', emotionalArc: 'Hesitation, recognition, coordinated effort, possibility.', unsupported: [],
      entities: [entity('first', 'actor', '', 'left', 'hero'), entity('second', 'actor', '', 'right', 'hero'), entity('crossing', 'plank', '', 'center', 'hero', 'gold', 'wireframe'), entity('obstacle', 'gap', '', 'below', 'hero', 'grey')],
      scenes: [{ id: 'crossing-space', environment: 'conceptual', intent: 'Keep the obstacle and actors in one continuous space.', beats: [
        beat('The gap', 'The gap', ['first', 'obstacle'], [op('introduce', ['first', 'obstacle'])]),
        beat('A second person', 'A second person', ['first', 'second', 'crossing'], [op('introduce', ['second', 'crossing']), op('carry', ['second'], 'crossing')], 'reveal', .5),
        beat('Together', 'Together', ['first', 'second', 'crossing', 'obstacle'], [op('help', ['first', 'second'], 'crossing')], 'follow', .8, 'match'),
        beat('Each person', 'keeping the crossing steady', ['first', 'second', 'crossing'], [op('hold', ['first', 'second', 'crossing'])], 'hold', .6, 'match'),
        beat('The obstacle stays', 'a way forward', ['crossing', 'first', 'second'], [op('refine', ['crossing'])], 'hold', .6, 'match'),
      ] }] } },
  { id: 'b-light-takes-shape', title: 'B — Light takes shape', voice: 'am_adam', speed: .95,
    narration: 'Separate parts do not yet make a useful light. First, the base gives support. Then the arm and shade come together. The outline shows how each piece supports the next. With every part connected, the lamp turns on, revealing the workspace beneath it.',
    direction: { understanding: 'Assembly turns separate components into a useful object.', metaphor: 'A desk lamp becomes functional through connected parts.', emotionalArc: 'Curiosity, construction, anticipation, illumination.', unsupported: [],
      entities: [entity('lamp', 'lamp', '', 'center', 'hero', 'white', 'wireframe'), entity('work', 'chip', '', 'lower-right', 'supporting', 'blue')],
      scenes: [{ id: 'light-space', environment: 'workshop', intent: 'Retain the same lamp while its parts and purpose are revealed.', beats: [
        beat('Separate parts', 'Separate parts', ['lamp'], [op('disassemble', ['lamp'])], 'establish', .3),
        beat('First', 'the base gives support', ['lamp'], [op('transform', ['lamp'])], 'detail', .45, 'match'),
        beat('Then', 'come together', ['lamp'], [op('assemble', ['lamp'])], 'follow', .65, 'match'),
        beat('The outline', 'each piece supports the next', ['lamp'], [op('transform', ['lamp'])], 'detail', .55, 'match'),
        beat('With every part', 'the lamp turns on', ['lamp', 'work'], [op('assemble', ['lamp']), op('illuminate', ['lamp']), op('introduce', ['work'])], 'reveal', .9, 'match'),
      ] }] } },
  { id: 'c-feedback', title: 'C — An idea through feedback', voice: 'af_nova', speed: .95,
    narration: 'An idea begins with a question. We share the idea and listen to feedback. The feedback points toward a simple test. We keep the question in view as the connections grow. The test returns a clearer answer, and that answer helps us refine the idea.' },
];
