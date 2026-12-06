import { motions } from '../src/motion.js';

// A pose sample is a pure function of native timeline time. No integration loop.
export function sampleLocomotion(move, time) {
  const t = Math.max(0, Math.min(move.duration, time - move.at));
  const scale = move.scale * 1.6;
  if (move.kind === 'climb') {
    const actor = { x: move.from.x, y: move.from.y + 180.4 * move.scale, scale, facing: 1, delay: 0, travel: move.duration };
    const result = motions.climb(actor, move.stairs, t);
    return { x: result.x, y: result.y - 180.4 * move.scale, pose: result.pose, facing: 1 };
  }
  const distance = move.to.x - move.from.x, facing = Math.sign(distance) || 1;
  const steps = Math.max(1, Math.round(Math.abs(distance) / (88 * scale)));
  const period = move.duration / steps, stride = Math.abs(distance) / (steps * scale);
  const result = motions.walk({ x: move.from.x, y: move.from.y, scale, facing, period, stride }, t);
  return { x: result.x, y: result.y, pose: result.pose, facing };
}
