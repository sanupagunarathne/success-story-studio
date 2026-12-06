import { schemaErrors } from './schema.mjs';
import { assetSchema } from './production-schema.mjs';
import { failure } from './common.mjs';

export function inspectAsset(asset) {
  const errors = schemaErrors(asset, assetSchema);
  if (errors.length) return errors;
  const parts = new Set(asset.parts.map(p => p.id)), ids = new Set();
  if (parts.size !== asset.parts.length) errors.push('Duplicate part IDs');
  for (const shape of asset.shapes) {
    if (ids.has(shape.id)) errors.push('Duplicate shape IDs');
    ids.add(shape.id);
    if (!parts.has(shape.part)) errors.push('Unknown shape part');
    if (shape.fill === 'none' && shape.stroke === 'none') errors.push('Invisible geometry');
    const v = shape.values;
    if (['line','polygon'].includes(shape.kind) && v.some(n => n > 200)) errors.push('Coordinate exceeds view box');
    if (shape.kind === 'rect' && (v.length !== 4 || v[2] <= 0 || v[3] <= 0 || v[0] + v[2] > 200 || v[1] + v[3] > 200)) errors.push('Invalid rectangle dimensions');
    if (shape.kind === 'ellipse' && (v.length !== 4 || v[2] <= 0 || v[3] <= 0 || Math.abs(v[0]) + v[2] > 200 || Math.abs(v[1]) + v[3] > 200)) errors.push('Invalid ellipse dimensions');
    if (shape.kind === 'line' && (v.length !== 4 || (v[0] === v[2] && v[1] === v[3]))) errors.push('Invalid line');
    if (shape.kind === 'polygon' && (v.length < 6 || v.length % 2)) errors.push('Invalid polygon');
    if (shape.kind === 'path') {
      if (!shape.commands.length || shape.commands[0].op !== 'M') errors.push('Path must begin with M');
      for (const c of shape.commands) if (c.values.length !== { M: 2, L: 2, Q: 4, C: 6, Z: 0 }[c.op]) errors.push('Invalid path command arity');
      if (v.length) errors.push('Path uses commands only');
    } else if (shape.commands.length) errors.push('Only paths accept commands');
  }
  for (const anchor of asset.anchors) {
    if (!parts.has(anchor.part) || ids.has(anchor.id)) errors.push('Invalid or duplicate anchor reference');
    ids.add(anchor.id);
  }
  if (asset.shapes.reduce((sum,s) => sum + s.commands.length + s.values.length / 2, 0) > 1024) errors.push('Asset geometry complexity exceeds budget');
  for (const part of parts) if (!asset.shapes.some(s => s.part === part)) errors.push('Unused empty part');
  return [...new Set(errors)];
}

export function proceduralArt(asset, entityId) {
  const errors = inspectAsset(asset);
  if (errors.length) throw failure('INVALID_ASSET', errors.join('; '));
  const paint = { none: 'none', ink: '#f4f4f4', surface: '#12171c', accent: 'currentColor' };
  return asset.parts.map((part, index) => `<g data-part="${index}" data-part-id="${part.id}">${asset.shapes.filter(s => s.part === part.id).map(s => {
    const v = s.values;
    const attributes = `id="${entityId}-shape-${s.id}" fill="${paint[s.fill]}" stroke="${paint[s.stroke]}" stroke-width="${s.width}" stroke-linejoin="round"`;
    if (s.kind === 'rect') return `<rect ${attributes} x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}" rx="4"/>`;
    if (s.kind === 'ellipse') return `<ellipse ${attributes} cx="${v[0]}" cy="${v[1]}" rx="${v[2]}" ry="${v[3]}"/>`;
    if (s.kind === 'line') return `<line ${attributes} x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}"/>`;
    if (s.kind === 'polygon') return `<polygon ${attributes} points="${v.join(' ')}"/>`;
    return `<path ${attributes} d="${s.commands.map(c => c.op + c.values.join(' ')).join(' ')}"/>`;
  }).join('')}</g>`).join('');
}
