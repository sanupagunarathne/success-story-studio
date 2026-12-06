import { bindCharacter, createPose, blendPose } from '../src/character.js';
import { motions } from '../src/motion.js';
import { bindData } from '../src/visual-data.js';
import { sampleLocomotion } from './locomotion.mjs';

// GSAP owns all time and interpolation. This callback only applies its resolved
// state to SVG joints, object parts and dependent attachment geometry.
export function mountCinematic(plan) {
  const gsap = window.gsap, nodes = new Map(), state = new Map();
  const camera = { x: 0, y: 0, zoom: 1 };
  const edges = new Map();
  for (const entity of plan.entities) {
    const element = document.getElementById(entity.id);
    const rig = element.querySelector('[data-actor]');
    nodes.set(entity.id, { element, art: element.querySelector('[data-object-art]'), reflection: document.getElementById(`${entity.id}-reflection`),
      label: document.getElementById(`${entity.id}-label`), labelGroup: document.getElementById(`${entity.id}-label-group`),
      shadow: document.getElementById(`${entity.id}-shadow`), parts: [...element.querySelectorAll('[data-part]')],
      drawActor: rig ? bindCharacter(rig) : null, drawData: ['chart', 'timeline'].includes(entity.kind) ? bindData(element, entity.binding) : null });
    state.set(entity.id, { x: entity.x, y: entity.y, scale: entity.scale, rotation: 0, opacity: 0,
      assembly: 1, light: 0, pose: 0, crouch: 0, hinge: 1, refinement: 0, yaw: 0, ...(plan.schemaVersion==='3.0.0' ? {partTurn:0} : {}) });
  }
  for (const edge of plan.connectors) edges.set(edge.id, { reveal: 0, progress: 0, particle: 0 });
  let tl;
  function positionFor(id) {
    const entity = plan.entities.find(e => e.id === id), s = state.get(id);
    const move = (plan.locomotion || []).filter(m => m.entityId === id && m.at <= (tl?.time() ?? 0)).at(-1);
    const sample = move ? sampleLocomotion(move, tl?.time() ?? 0) : null;
    const factor = entity.depth === 'background' ? .7 : entity.depth === 'foreground' ? 1.04 : 1;
    return { ...s, x: (sample?.x ?? s.x) + camera.x * (factor - 1) / camera.zoom, y: (sample?.y ?? s.y) + camera.y * (factor - 1) / camera.zoom };
  }
  function draw() {
    const time = tl ? tl.time() : 0;
    document.getElementById('camera').setAttribute('transform', `translate(${camera.x} ${camera.y}) scale(${camera.zoom})`);
    document.getElementById('far-depth').setAttribute('transform', `translate(${camera.x * .12} ${camera.y * .12})`);
    const labelBoxes = [];
    for (const entity of plan.entities) {
      const s = state.get(entity.id), n = nodes.get(entity.id);
      const depthFactor = entity.depth === 'background' ? .7 : entity.depth === 'foreground' ? 1.04 : 1;
      const depthX = camera.x * (depthFactor - 1) / camera.zoom, depthY = camera.y * (depthFactor - 1) / camera.zoom;
      const point = positionFor(entity.id);
      const transform = `translate(${point.x} ${point.y}) rotate(${s.rotation}) scale(${s.scale})`;
      n.element.setAttribute('transform', transform);
      n.element.style.opacity = String(s.opacity);
      if (n.label) {
        const labelWidth = Math.max(100, entity.label.length * 20);
        const anchorX = camera.x + (s.x + depthX) * camera.zoom;
        const anchorY = camera.y + (s.y + depthY + (entity.kind === 'node' ? 170 : 220) * s.scale) * camera.zoom;
        const x = Math.max(plan.width * .15 + labelWidth / 2, Math.min(plan.width * .70 - labelWidth / 2, anchorX));
        const above = camera.y + (s.y + depthY - 210 * s.scale) * camera.zoom;
        const preferredY = anchorY > plan.height * .635 && above > plan.height * .41 ? above : anchorY;
        let y = Math.max(plan.height * .41, Math.min(plan.height * .635, preferredY));
        if (s.opacity > .05) {
          const shapes = { lamp: [-130, -140, 190, 190], node: [-128, -146, 128, 146], gear: [-90, -90, 90, 90], bulb: [-115, -175, 115, 85], path: [-200, -160, 200, 160] };
          const occupied = plan.entities.filter(e => state.get(e.id).opacity > .3).map(e => {
            const p = positionFor(e.id), bounds = shapes[e.kind] || [-150, -180, 150, 180];
            return { left: camera.x + (p.x + bounds[0] * p.scale) * camera.zoom, top: camera.y + (p.y + bounds[1] * p.scale) * camera.zoom,
              right: camera.x + (p.x + bounds[2] * p.scale) * camera.zoom, bottom: camera.y + (p.y + bounds[3] * p.scale) * camera.zoom };
          });
          let score = Infinity, bestY = y;
          for (let offset = -450; offset <= 450; offset += 50) {
            const candidate = Math.max(plan.height * .41, Math.min(plan.height * .635, y + offset));
            let cost = Math.abs(candidate - y) * .001;
            for (const b of occupied) {
              const horizontal = Math.max(0, Math.min(x + labelWidth / 2, b.right + 8) - Math.max(x - labelWidth / 2, b.left - 8));
              const vertical = Math.max(0, Math.min(candidate + 8, b.bottom + 8) - Math.max(candidate - 40, b.top - 8));
              cost += horizontal * vertical / (labelWidth * 48) * 10;
            }
            if (labelBoxes.some(b => Math.abs(b.x - x) < (b.width + labelWidth) / 2 && Math.abs(b.y - candidate) < 48)) cost += 100;
            if (cost < score) { score = cost; bestY = candidate; }
          }
          y = bestY;
          labelBoxes.push({ x, y, width: labelWidth });
        }
        n.label.setAttribute('x', x); n.label.setAttribute('y', y);
        const activeBeat = plan.beats.find(b => time * 30 >= b.startFrame && time * 30 < b.endFrame);
        n.labelGroup.setAttribute('opacity', plan.schemaVersion === '3.0.0' && !activeBeat?.focus.includes(entity.id) ? 0 : s.opacity);
        n.labelGroup.querySelector('path').setAttribute('d', Math.hypot(anchorX - x, anchorY - y) > 45 ? `M${anchorX} ${anchorY - 20}L${x} ${y - 28}` : '');
      }
      n.art.setAttribute('transform', `skewY(${s.yaw * .16}) scale(${Math.cos(s.yaw * Math.PI / 180)} 1)`);
      n.shadow.setAttribute('cx', s.x + depthX); n.shadow.setAttribute('cy', s.y + depthY + entity.bounds.height / 2);
      n.shadow.style.opacity = String(s.opacity * .75);
      n.reflection.setAttribute('transform', `translate(${s.x + depthX} ${s.y + depthY + entity.bounds.height * .9}) scale(${s.scale} ${-s.scale * .64}) rotate(${s.rotation})`);
      n.reflection.style.opacity = String(s.opacity * .42);
      for (const [index, part] of n.parts.entries()) part.setAttribute('transform', `translate(${(1 - s.assembly) * (index % 2 ? -70 : 50)} ${(1 - s.assembly) * (1 - index) * 150 / Math.max(1, n.parts.length / 3)})${part.dataset.partId===entity.operatedPart ? ` rotate(${s.partTurn || 0})` : ''}`);
      n.element.querySelector('[data-object-light]')?.setAttribute('opacity', s.light);
      n.element.querySelector('[data-bulb]')?.setAttribute('opacity', s.light);
      n.element.querySelector('[data-glow]')?.setAttribute('opacity', String(.06 + s.light * .16));
      n.element.querySelector('[data-door]')?.setAttribute('transform', `translate(-64 0) scale(${s.hinge} 1) translate(64 0)`);
      n.element.querySelector('[data-refinement]')?.setAttribute('opacity', String(Math.min(1, s.refinement)));
      n.drawData?.(Math.min(1, s.refinement));
      if (n.drawActor) {
        const actor = { x: 0, y: 0, scale: 1, facing: entity.placement.includes('right') ? -1 : 1 };
        const idle = motions.idle(actor, time).pose;
        const crouch = createPose({ hipY: -30, lean: 13, hands: [{ x: 25, y: -20 }, { x: 33, y: -24 }], feet: [{ x: -35, y: -6 }, { x: 35, y: -6 }] });
        const carry = createPose({ hands: [{ x: 30, y: -150 }, { x: 38, y: -158 }] });
        let pose = blendPose(blendPose(idle, carry, Math.min(1, s.pose)), crouch, s.crouch);
        const move = (plan.locomotion || []).filter(m => m.entityId === entity.id && m.at <= time).at(-1);
        if (move) {
          const sample = sampleLocomotion(move, time);
          pose = sample.pose; actor.facing = sample.facing;
        }
        const contact = (entity.contacts || []).find(c => time >= c.at && time <= c.until);
        if (contact && time >= contact.at && time <= contact.until) {
          const target = state.get(contact.target), angle=(target.partTurn || 0)*Math.PI/180;
          const ax=contact.kind==='procedural' ? contact.anchor.x*Math.cos(angle)-contact.anchor.y*Math.sin(angle) : contact.side*105;
          const ay=contact.kind==='procedural' ? contact.anchor.x*Math.sin(angle)+contact.anchor.y*Math.cos(angle) : -25;
          const localX = (target.x + ax * target.scale - s.x) / (s.scale * 1.6 * actor.facing);
          const localY = (target.y + ay * target.scale - s.y) / (s.scale * 1.6) - 118.75;
          pose = createPose({ ...pose, lean: 13, hands: [{ x: localX, y: localY }, { x: localX + 8, y: localY - 8 }] });
        }
        n.drawActor({ x: 0, y: 190, scale: 1.6, facing: actor.facing }, pose);
      }
    }
    for (const edge of plan.connectors) {
      const a = positionFor(edge.from), b = positionFor(edge.to), e = edges.get(edge.id);
      const dx = b.x - a.x, dy = b.y - a.y, distance = Math.max(1, Math.hypot(dx, dy));
      const ar = 155 * a.scale, br = 155 * b.scale;
      const ax = a.x + dx / distance * ar, ay = a.y + dy / distance * ar;
      const bx = b.x - dx / distance * br, by = b.y - dy / distance * br;
      const cx = (ax + bx) / 2 - dy * .14, cy = (ay + by) / 2 + dx * .14;
      const group = document.getElementById(edge.id), wire = group.querySelector('path');
      group.style.opacity = String(e.reveal * Math.min(a.opacity, b.opacity));
      wire.setAttribute('d', `M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`);
      wire.setAttribute('stroke-dashoffset', 1 - e.reveal);
      const p = e.progress, dot = group.querySelector('circle');
      dot.setAttribute('cx', (1 - p) ** 2 * ax + 2 * (1 - p) * p * cx + p ** 2 * bx);
      dot.setAttribute('cy', (1 - p) ** 2 * ay + 2 * (1 - p) * p * cy + p ** 2 * by);
      dot.style.opacity = String(e.particle);
      group.dataset.attachmentStart = `${ax},${ay}`; group.dataset.attachmentEnd = `${bx},${by}`;
    }
  }
  tl = gsap.timeline({ paused: true, onUpdate: draw });
  for (const track of plan.tracks) tl.fromTo(state.get(track.entityId), track.from, { ...track.to, duration: track.duration, ease: track.ease, immediateRender: false }, track.at);
  for (const move of plan.cameras) if (move.mode !== 'hold') tl.fromTo(camera, move.from, { ...move.to, duration: move.duration, ease: move.ease || 'sine.inOut', immediateRender: false }, move.at);
  for (const edge of plan.connectors) {
    const e = edges.get(edge.id);
    tl.fromTo(e, { reveal: 0 }, { reveal: 1, duration: edge.duration, ease: 'power3.out', immediateRender: false }, edge.start);
    for (const transfer of edge.transfers) {
      tl.fromTo(e, { progress: 0 }, { progress: 1, duration: transfer.duration, ease: 'sine.inOut', immediateRender: false }, transfer.at);
      tl.fromTo(e, { particle: 0 }, { particle: 1, duration: .12, immediateRender: false }, transfer.at);
      tl.to(e, { particle: 0, duration: .12 }, transfer.at + transfer.duration - .12);
    }
  }
  for (const [i, beat] of plan.beats.entries()) {
    tl.from(`#caption-${i}`, { opacity: 0, y: 24, duration: .5, ease: i % 2 ? 'expo.out' : 'power3.out' }, beat.startFrame / 30 + .15);
    tl.from(`#rule-${i}`, { scaleX: 0, transformOrigin: '0 50%', duration: .9, ease: 'power2.out' }, beat.startFrame / 30 + .2);
    if (!i || beat.intensity !== plan.beats[i - 1].intensity) tl.to('#intensity-light', { opacity: .35 + .65 * beat.intensity, duration: Math.min(1.4, (beat.endFrame - beat.startFrame) / 60), ease: 'sine.inOut' }, beat.startFrame / 30 + .14);
  }
  for (const [i, environment] of (plan.environments || []).entries()) {
    tl.fromTo(`#environment-${i}`, { opacity: 0 }, { opacity: 1, duration: environment.duration, ease: 'sine.inOut', immediateRender: false }, environment.at);
    if (i) tl.to(`#environment-${i - 1}`, { opacity: 0, duration: environment.duration, ease: 'sine.inOut' }, environment.at);
  }
  tl.from('#atmosphere', { opacity: 0, duration: 1.2, ease: 'sine.out' }, .1);
  tl.from('#floor-grid', { opacity: 0, duration: .9, ease: 'power2.out' }, .2);
  tl.to('#finish-veil', { opacity: 1, duration: .45, ease: 'power2.in' }, plan.duration - .45);
  window.__timelines = window.__timelines || {};
  window.__timelines.main = tl;
  // Review-only access to native GSAP state, no additional player or clock.
  window.__cinematic = { state, camera, draw, plan };
  draw();
}
