import { objectKinds } from '../src/visual-schema.js';
import { motions } from '../src/motion.js';
export const catalog = {
  version: '1.0.0',
  identity: { foundation: ['black', 'white', 'grey'], backgrounds: ['black', 'white'],
    colors: { black: '#080808', white: '#FFFFFF', grey: '#A3A3A3', red: '#EF4444', green: '#22C55E', gold: '#FACC15', blue: '#3B82F6' },
    semantics: { red: 'danger, failure, conflict, loss, urgency', green: 'progress, recovery, growth, positive outcome',
      gold: 'achievement, recognition, value, major milestone', blue: 'technology, information, intelligence, discovery' },
    font: 'assets/fonts/barlow-condensed-900.woff2', note: 'Accents optional; no technique or character quotas.' },
  assets: [
    ...['circle', 'rect', 'line', 'text'].map(kind => ({ id: `primitive:${kind}`, source: 'visual/native.mjs',
      purpose: 'Composable symbolic geometry; never documentary evidence', nativeAdapter: true })),
    ...objectKinds.map(kind => ({ id: `object:${kind}`, source: 'src/visual-objects.js#objectArt', purpose: 'Reusable SVG symbolic object', nativeAdapter: true })),
    ...Object.keys(motions).map(kind => ({ id: `character:${kind}`, source: 'src/motion.js#motions;src/character.js', purpose: 'Optional character action', nativeAdapter: false })),
    ...['graph', 'chart', 'counter', 'timeline'].map(kind => ({ id: `data:${kind}`, source: 'src/visual-data.js',
      purpose: kind === 'graph' ? 'Directed diagram' : 'Requires reviewed value/date bindings', nativeAdapter: false })),
  ],
  actions: ['reveal', 'move', 'scale', 'rotate', 'connect', 'assemble', 'pulse', 'pose', 'transform'],
  adapterActions: ['reveal', 'move', 'scale', 'rotate', 'connect', 'assemble', 'pulse'],
  transitions: ['match', 'iris', 'wipe', 'dip'],
  conceptual: ['arbitrary SVG morph', 'automatic object-hand contact', 'full 3D simulation'],
};
export function compactCatalog() {
  return { assets: catalog.assets.map(a => a.id), actions: catalog.actions, transitions: catalog.transitions,
    colors: catalog.identity.semantics, primitives: 'Arrange freely. Lines use linkFrom/linkTo object IDs. Text must quote narration exactly. No numeric charts without reviewed bindings.' };
}
