import { objectArt } from '../src/visual-objects.js';
import { staircase, escapeHtml } from '../src/components.js';
import { characterMarkup } from '../src/character.js';
import { chartArt, timelineArt } from '../src/visual-data.js';
import { proceduralArt } from './procedural.mjs';

// Reusable object artwork, never complete scene layouts. Coordinates are local.
export function cinematicArt(entity) {
  const stroke = 'fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  switch (entity.kind) {
    case 'procedural': return proceduralArt(entity.geometry, entity.id);
    case 'actor': return `<g data-rig>${characterMarkup()}</g>`;
    case 'lamp': return `<g ${stroke}>
      <g data-part="0"><ellipse cx="0" cy="145" rx="126" ry="39" fill="#13161b"/><path d="M-126 145v14q126 64 252 0v-14M-89 145q89 31 178 0" opacity=".65"/><ellipse cx="0" cy="145" rx="90" ry="24" stroke-width="1" opacity=".5"/><path data-refinement d="m-28 138 21 18 42-42" stroke="#fff" stroke-width="6" opacity="0"/></g>
      <g data-part="1"><path d="M-27 135-50-8-34-17-11 126ZM-44-10 31-100 45-90-27 7Z" fill="#101318"/><path d="M-40 117-61 0 21-104M-22 119-42 0 37-90" stroke-width="1" opacity=".5"/><circle cx="-40" cy="0" r="14" fill="#0a0c10"/><circle cx="-40" cy="0" r="5"/><circle cx="32" cy="-98" r="11" fill="#0a0c10"/></g>
      <g data-part="2"><path d="M29-105 65-135 146-51 88-6Z" fill="#12171c"/><path d="m65-135 43 21 76 90-38-27M146-51l38 27L126 20 88-6M29-105l59 99"/><ellipse cx="136" cy="-18" rx="48" ry="16" transform="rotate(-35 136 -18)" fill="#090b0e"/><path d="m71-115 65 71M58-102l60 65" opacity=".35" stroke-width="1"/><ellipse data-bulb cx="136" cy="-18" rx="24" ry="8" transform="rotate(-35 136 -18)" fill="#fff2bc" opacity="0"/></g></g>
      <g data-object-light opacity="0"><path d="M132-8 54 226 322 165Z" fill="url(#warm-beam)"/><ellipse cx="193" cy="192" rx="147" ry="43" fill="url(#warm-pool)"/></g>`;
    case 'plank': return `<g ${stroke}><g data-part="0"><path d="M-215-25 165-25 215-55-165-55Z" fill="#202329"/><path d="M-215-25v38h380v-38M165 13l50-30v-38" fill="#0c1015"/><path d="M-190-14h330m-310 12h300M-155-41h300" stroke-width="1" opacity=".5"/><path d="M-175-25v38m310-38v38" opacity=".35"/><path data-refinement d="M-170-38h290m-18-9 18 9-18 9" stroke="#ffffff" stroke-width="5" opacity="0"/></g></g>`;
    case 'gap': return `<g ${stroke}><path d="M-200-10h128l-40 80h-130ZM72-10h128l42 80H112Z" fill="#171b20"/><path d="M-72-10v98M72-10v98M-240 72v38h130M240 72v38H110" stroke="#7c8794"/><path d="M-70 45 0 180 70 45" stroke="#ef6670" stroke-dasharray="5 12" opacity=".35"/></g>`;
    case 'stairs': return `<g transform="translate(-190 105) scale(.5)">${staircase({ x: 0, y: 0, run: 110, rise: 90, steps: 4 })}</g>`;
    case 'path': return `<g ${stroke}><path d="M-180 150Q-190-50 0-50T180-150" stroke-width="7"/><path d="M-180 150Q-190-50 0-50T180-150" stroke="#fff" stroke-width="1" stroke-dasharray="3 18"/></g>`;
    case 'node': return `<g ${stroke}><path d="M0-146 128-73v146L0 146-128 73V-73Z" fill="#0e1319"/><path d="M0-126 110-63v126L0 126-110 63V-63Z" opacity=".3" stroke-width="1"/><path d="M-60-12h120m-120 24h78m-78 24h96" opacity=".6"/><circle cy="-65" r="19" fill="currentColor" fill-opacity=".14"/><path d="m-7-65 5 5 12-13"/><g data-refinement opacity="0"><path d="m-46 72 31 22 63-59" stroke-width="8"/></g></g>`;
    case 'chart': return `<g transform="scale(.43)">${chartArt({ ...entity.binding, mode: entity.binding.mode ?? 'bar' }, entity.id)}</g>`;
    case 'timeline': return `<g transform="scale(.43)">${timelineArt({ marks: entity.binding.labels.map((label, i) => ({ date: String(entity.binding.values[i]), label })) })}</g>`;
    default: {
      const art = objectArt(entity.kind);
      if (!art) throw new Error(`Unsupported native art ${entity.kind}`);
      return `<g ${stroke}><g data-part="0" transform="scale(1.25)">${art}</g><g data-refinement opacity="0"><path d="m-36 140 22 20 47-51"/></g></g>`;
    }
  }
}

export function cinematicDefinitions() {
  return `<defs>
    <radialGradient id="stage-pool"><stop stop-color="#485264" stop-opacity=".29"/><stop offset="1" stop-color="#080a0d" stop-opacity="0"/></radialGradient>
    <radialGradient id="contact"><stop stop-color="#000" stop-opacity=".9"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="warm-pool"><stop stop-color="#f7d477" stop-opacity=".55"/><stop offset="1" stop-color="#f7d477" stop-opacity="0"/></radialGradient>
    <linearGradient id="warm-beam" x2="0" y2="1"><stop stop-color="#ffe2a0" stop-opacity=".25"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></linearGradient>
    <linearGradient id="spot-beam" x2="0" y2="1"><stop stop-color="#f6f6f6" stop-opacity="0"/><stop offset=".65" stop-color="#f6f6f6" stop-opacity=".075"/><stop offset="1" stop-color="#f6f6f6" stop-opacity="0"/></linearGradient>
    <linearGradient id="reflection-mask" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000"/></linearGradient>
    <mask id="reflection-fade" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#reflection-mask)"/></mask>
  </defs>`;
}

export const labelMarkup = entity => entity.label ? `<text data-entity-label text-anchor="middle" y="${entity.kind === 'actor' ? 255 : entity.kind === 'node' ? 196 : 235}" fill="#f4f4f4" font-size="${entity.kind === 'node' ? 49 : 39}" stroke="none">${escapeHtml(entity.label)}</text>` : '';
