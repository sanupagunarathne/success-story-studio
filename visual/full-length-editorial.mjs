import { align, makeBeats, tokens } from './timing.mjs';

const filler = new Set('a an the it they their and but this that to of in on with for is was were be had its then instead suddenly now at while when where which what there here someone else only'.split(' '));
const words = text => tokens(text).map(t => t.text).filter(t => !filler.has(t));
export function incompleteText(text) {
  const list = tokens(text);
  return Boolean(text.trim()) && (!words(text).length || /\b(a|an|the|and|but|while|because|to|of|with|their|its)\s*$/i.test(text));
}

// Offer clause boundaries only when actual word timing has exact anchors.
// The model may join them back into an intentional development or hold.
export function editorialUnits(script, timing, duration) {
  const base = makeBeats(script, timing.entries, duration, timing.method === 'estimated').beats;
  if (timing.granularity !== 'word' || timing.method === 'estimated') return base;
  const alignment = align(script, timing.entries);
  if (alignment.wordErrorRate > .15) return base;
  const result = [];
  for (const unit of base) {
    const starts = [unit.charStart];
    for (const match of unit.text.matchAll(/[,;:]\s+(?=\S)/g)) {
      const boundary = unit.charStart + match.index + match[0].length;
      // A comma alone is often a pause or introductory phrase, not a new
      // development. Offer coordinated/contrast clauses and explicit :/; joins.
      if (match[0][0] === ',' && !/^(but|and|while|yet)\b/i.test(script.slice(boundary))) continue;
      if (tokens(script.slice(starts.at(-1), boundary)).length < 4 || tokens(script.slice(boundary, unit.charEnd)).length < 4) continue;
      const index = alignment.expected.findIndex(t => t.start >= boundary);
      const anchors = [0, 1, 2].map(n => alignment.mapping.get(index + n));
      if (anchors.some(a => !a) || anchors.some(a => !timing.entries.some(e => tokens(e.text).length === 1 && Math.abs(e.start - a.start) < .001))) continue;
      const frame = Math.round(anchors[0].start * 30);
      if (frame <= unit.startFrame || frame >= unit.endFrame) continue;
      starts.push(boundary);
    }
    for (let i = 0; i < starts.length; i++) {
      const charStart = starts[i], charEnd = starts[i + 1] ?? unit.charEnd;
      const tokenIndex = alignment.expected.findIndex(t => t.start >= charStart);
      result.push({ ...unit, id: starts.length === 1 ? unit.id : `${unit.id}-clause-${i + 1}`, charStart, charEnd,
        text: script.slice(charStart, charEnd), startFrame: i ? Math.round(alignment.mapping.get(tokenIndex).start * 30) : unit.startFrame,
        parentUnit: unit.id });
    }
  }
  for (let i = 0; i < result.length; i++) result[i].endFrame = result[i + 1]?.startFrame ?? Math.ceil(duration * 30);
  return result;
}

export function editorialDiagnostics(direction, coverage, input) {
  const issues = [];
  for (const [index, beat] of direction.beats.entries()) {
    const span = coverage[index]?.narration ?? '';
    const purposeWords = new Set(words(beat.meaning));
    const score = text => words(text).filter(w => purposeWords.has(w)).length;
    const current = score(span);
    const other = coverage.findIndex((c, i) => i !== index && score(c.narration) >= Math.max(4, current + 3));
    if (other >= 0) issues.push({ code: 'POSSIBLE_BORROWED_PURPOSE', beat: index + 1, otherBeat: other + 1, message: 'Lexical evidence favours another span; semantic review required.' });
    if (beat.representation === 'narration-literal') {
      for (const op of beat.operations) {
        const cues = { assemble: /\b(parts?|assembl\w*|rebuil\w*|built|build\w*|put\w* together)\b/i,
          disassemble: /\b(parts?|apart|disassembl\w*)\b/i, illuminate: /\b(light|bright|lit|glow\w*|illumin\w*)\b/i };
        if (cues[op.verb] && !cues[op.verb].test(span)) issues.push({ code: 'LITERAL_ACTION_REVIEW', beat: index + 1, verb: op.verb, message: 'The action has no lexical support here; verify literal meaning or mark an explained metaphor.' });
      }
      for (const id of beat.claimIds) {
        const claim = input.claims.find(c => c.id === id);
        const text = typeof claim?.upstream === 'string' ? claim.upstream : claim?.upstream?.text ?? '';
        // A fiction provenance record is not factual evidence about any event.
        if (/fiction/i.test(text)) continue;
        if (words(text).length >= 4 && !words(text).some(w => words(span).includes(w))) issues.push({ code: 'FACTUAL_BINDING_SPAN_REVIEW', beat: index + 1, claimId: id });
      }
    }
    if (beat.camera === 'follow') issues.push({ code: 'FOLLOW_WITHOUT_TRANSLATION', beat: index + 1, message: 'Planning-only compiler can frame a target but cannot track subject translation. Use hold/detail/reveal/establish for static subjects.' });
    if (beat.caption && incompleteText(beat.caption)) issues.push({ code: 'INCOMPLETE_CAPTION', beat: index + 1, caption: beat.caption });
    if (index && beat.operations.some(op => op.verb === 'transform') && direction.beats[index - 1].operations.some(op => op.verb === 'transform')) issues.push({ code: 'REPEATED_TRANSFORMATION_REVIEW', beat: index + 1 });
  }
  if (direction.beats.length >= 4) {
    for (const field of ['intensity', 'lighting', 'camera']) if (new Set(direction.beats.map(b => b[field])).size === 1) issues.push({ code: 'UNIFORM_DIRECTION_REVIEW', field, message: 'Uniformity may be intentional; assess against the emotional progression, never apply a diversity quota.' });
  }
  return issues;
}

export const editorialReviewSchema = {
  type: 'object', properties: { issues: { type: 'array', maxItems: 8, items: {
    type: 'object', properties: { beat: { type: 'integer', minimum: 1, maximum: 100 },
      code: { type: 'string', enum: ['SEMANTIC_MISMATCH', 'FACTUAL_BINDING', 'MISLEADING_RELATIONSHIP', 'PACING', 'REPETITION', 'CAMERA', 'CAPTION'] },
      reason: { type: 'string', minLength: 10, maxLength: 240 } }, required: ['beat', 'code', 'reason'], additionalProperties: false,
  } } }, required: ['issues'], additionalProperties: false,
};
