// Human-authored execution direction for an existing original fictional story.
// This is data authoring, not AI output or a replacement planning architecture.
const shape = (id, part, kind, values, fill = 'none', stroke = 'ink', width = 4) => ({ id, part, kind, values, commands: [], fill, stroke, width });
export const assets = {
  pump: {
    id: 'pump', meaning: 'A small hand-operated prototype water device with separate housing, outlet and crank',
    parts: [{ id: 'housing', purpose: 'Openable reservoir housing' }, { id: 'outlet', purpose: 'Tube carrying water away from the housing' }, { id: 'handle', purpose: 'Crank turned by the first friend' }],
    shapes: [
      shape('tank', 'housing', 'rect', [-78, -110, 156, 205], 'surface'),
      shape('lid', 'housing', 'rect', [-92, -126, 184, 20], 'surface'),
      shape('base', 'housing', 'rect', [-100, 100, 200, 20], 'surface'),
      shape('shaft', 'housing', 'ellipse', [0, 0, 24, 24], 'surface'),
      shape('tube-a', 'outlet', 'line', [78, -60, 145, -60], 'none', 'accent', 7),
      shape('tube-b', 'outlet', 'line', [145, -60, 145, 60], 'none', 'accent', 7),
      shape('tube-c', 'outlet', 'line', [145, 60, 190, 60], 'none', 'accent', 7),
      shape('crank', 'handle', 'line', [0, 0, -110, 110], 'none', 'ink', 9),
      shape('grip-mark', 'handle', 'ellipse', [-110, 110, 15, 15], 'accent'),
    ], anchors: [{ id: 'grip', part: 'handle', x: -110, y: 110 }, { id: 'outlet-anchor', part: 'outlet', x: 190, y: 60 }],
  },
  seedlings: {
    id: 'seedlings', meaning: 'Two young plants rooted in a shared planter',
    parts: [{ id: 'planter', purpose: 'Soil and visible roots' }, { id: 'leaves', purpose: 'Young stems and leaves' }],
    shapes: [
      shape('pot', 'planter', 'polygon', [-145, 35, 145, 35, 120, 145, -120, 145], 'surface'),
      shape('soil', 'planter', 'line', [-140, 48, 140, 48], 'none', 'ink', 5),
      shape('root-a', 'planter', 'line', [-55, 42, -80, 105], 'none', 'accent'),
      shape('root-b', 'planter', 'line', [45, 42, 70, 112], 'none', 'accent'),
      shape('stem-a', 'leaves', 'line', [-55, 40, -55, -110], 'none', 'accent', 6),
      shape('stem-b', 'leaves', 'line', [45, 40, 45, -135], 'none', 'accent', 6),
      shape('leaf-a', 'leaves', 'ellipse', [-85, -70, 32, 16], 'accent', 'accent'),
      shape('leaf-b', 'leaves', 'ellipse', [-25, -95, 32, 16], 'accent', 'accent'),
      shape('leaf-c', 'leaves', 'ellipse', [12, -105, 32, 16], 'accent', 'accent'),
      shape('leaf-d', 'leaves', 'ellipse', [78, -65, 32, 16], 'accent', 'accent'),
    ], anchors: [],
  },
};
const entity = (id, kind, purpose, placement, prominence, label = '', accent = 'white') => ({ id, kind, purpose, placement, prominence, label, accent, depth: 'midground', treatment: 'solid', assetId: kind === 'procedural' ? id : '' });
const op = (verb, subjects, target = '') => ({ verb, subjects, target });
const beat = (cue, meaning, focus, operations, caption, camera, intensity, negativeSpaceReason = '') => ({ cue, meaning, focus, operations, caption, camera, intensity, negativeSpaceReason, continuity: 'continue' });
export const direction = {
  understanding: 'Two friends learn to diagnose a failed watering prototype and share their testing process with a neighbour.',
  metaphor: 'An explicitly illustrative exploded view and flow tracer expose the narrated mechanical relationship; the pump and plants remain the same physical subjects.',
  emotionalArc: 'Confidence, interruption, patient investigation, a restrained successful test, then shared understanding.',
  entities: [
    entity('pump', 'procedural', 'The persistent prototype water device', 'center', 'hero', 'device', 'blue'),
    entity('seedlings', 'procedural', 'The narrated young plants and roots waiting for water', 'lower-right', 'supporting', 'young plants', 'green'),
    entity('friend-one', 'actor', 'The first friend who turns the handle', 'left', 'supporting'),
    entity('friend-two', 'actor', 'The other friend who observes the water route', 'right', 'supporting'),
    entity('neighbour', 'actor', 'The neighbour who joins the existing team', 'right', 'small'),
  ],
  scenes: [{
    id: 'greenhouse', intent: 'One persistent stylised greenhouse presentation space, with attention shifting between device, plants and people', environment: 'studio', anchor: '',
    beats: [
      beat('The first prototype looked ready', 'Establish the complete prototype before the interruption', ['pump'], [op('introduce', ['pump'])], 'looked ready', 'detail', .62),
      beat('Then the water stopped', 'Let the motionless outlet register the failure; do not depict flowing water', ['pump'], [op('hold', ['pump'])], 'the water stopped', 'hold', .25, 'The story explicitly stops the water; stillness is the failure signal.'),
      beat('In a small community greenhouse', 'Reveal the two friends and the plants their device is intended to water', ['pump', 'seedlings', 'friend-one', 'friend-two'], [op('introduce', ['seedlings', 'friend-one', 'friend-two'])], 'two friends', 'establish', .5),
      beat('They had spent their evenings', 'Stay with the completed device while narration recalls their previous effort; do not reenact invented extra mechanisms', ['pump', 'friend-one', 'friend-two'], [op('hold', ['pump'])], '', 'hold', .47, 'Retrospective effort is narrated over the persistent existing prototype.'),
      beat('But the plants were still waiting', 'Focus on the unchanged young plants and absent supply', ['seedlings'], [op('hold', ['seedlings'])], 'still waiting', 'detail', .24, 'The plants are explicitly still waiting; no growth or rescue is invented.'),
      beat('Instead of hiding the failure', 'Use an illustrative exploded inspection view for opening and watching the mechanism', ['pump'], [op('disassemble', ['pump'])], 'watched what happened', 'reveal', .5),
      beat('One friend turned the handle slowly', 'Return the inspection parts to their common assembly and turn the existing crank with anchored hands', ['pump', 'friend-one'], [op('assemble', ['pump']), op('operate', ['friend-one'], 'pump')], '', 'establish', .55),
      beat('The other followed the water', 'Trace the narrated tube route with a clearly illustrative flow connector', ['pump', 'seedlings', 'friend-two'], [op('connect', ['pump'], 'seedlings')], 'along the tube', 'reveal', .5),
      beat('Together, they found a connection', 'Hold the discovered physical relationship without inventing the exact slipping geometry', ['pump', 'friend-one', 'friend-two'], [op('hold', ['pump'])], 'a connection that slipped', 'establish', .38, 'The supported diagram identifies the connection; no arbitrary joint failure is animated.'),
      beat('Their next version was simpler', 'Emphasise the same prototype while narration describes simplification; no unrelated transformation', ['pump'], [op('hold', ['pump'])], 'simpler', 'detail', .48, 'Exact part removal is not supported; retain the device without inventing a new design.'),
      beat('They removed the extra parts', 'Stay with the friend and the same device during the narrated next trial', ['pump', 'friend-one'], [op('hold', ['pump'])], 'tried again', 'establish', .6, 'A further crank rotation exceeds the supported reach; the next trial is narrated over the same device.'),
      beat('This time, water reached the roots', 'Send a second tracer along the established route to the existing rooted plants', ['pump', 'seedlings'], [op('transfer', ['pump'], 'seedlings')], 'water reached the roots', 'reveal', .78),
      beat('They kept testing, listening', 'Keep the device and both friends visible during their continued patient testing', ['pump', 'friend-one', 'friend-two'], [op('hold', ['pump'])], '', 'establish', .56, 'Continued observation is intentional; no additional successful outcome is asserted.'),
      beat('Soon, a neighbour joined them', 'Introduce the explicitly narrated neighbour and walk toward the already established device', ['pump', 'friend-one', 'friend-two', 'neighbour'], [op('introduce', ['neighbour']), op('approach', ['neighbour'], 'pump')], 'a neighbour joined them', 'follow', .65),
      beat('The little device was still imperfect', 'Return attention to the imperfect device within the group', ['pump', 'friend-one', 'friend-two', 'neighbour'], [op('hold', ['pump'])], 'still imperfect', 'hold', .45, 'The device remains imperfect; do not add a victory glow or imply a commercial product.'),
      beat('What began as a machine', 'Hold the shared arrangement while the narration reframes the goal as a process', ['pump', 'seedlings', 'friend-one', 'friend-two', 'neighbour'], [op('hold', ['pump'])], 'a process they could share', 'reveal', .56, 'The ending concerns understanding and sharing, not another machine modification.'),
      beat('The most useful thing they built', 'End with the original team, neighbour, device and plants still present', ['pump', 'seedlings', 'friend-one', 'friend-two', 'neighbour'], [op('hold', ['pump'])], 'a way to learn together', 'hold', .52, 'Final reflection deliberately preserves the shared scene.'),
    ],
  }], unsupported: [],
};
export const editorialReview = {
  authoring: 'Explicitly human-directed development proof. No Gemma generation or automatic creative repair.',
  factualBasis: 'Original fictional development narration; no real-person or verified real-world claims.',
  representation: 'Stylised physical subjects on a continuous greenhouse-like studio outline. Exploded parts and transfer markers are explanatory illustrations, not literal measured mechanics or fluid simulation.',
  capabilityLimits: ['No exact sliding connection or generic physical part removal is exposed; those developments are narrated over an inspection/hold, not replaced by unrelated motion.', 'An anchored 30-degree crank operation is a bounded interaction study, not validated pump physics.', 'Tube flow uses an illustrative connector and tracer, not fluid dynamics.', 'No stair movement is narrated, so it is deliberately omitted.', 'No AI planning quality or user cinematic approval is claimed.'],
  typography: 'Only the explicitly supplied short quotations appear; empty captions remain absent in the development adapter.',
};
