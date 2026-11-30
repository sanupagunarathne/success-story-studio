import { clamp, mix } from "./character.js";

export const colors = Object.freeze({
  black: "#080808", white: "#FFFFFF", grey: "#A3A3A3",
  red: "#EF4444", gold: "#FACC15", green: "#22C55E", blue: "#3B82F6",
});

export function escapeHtml(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, (character) => entities[character]);
}

export function spotlight(id, { x, y, width, height, beam = false }) {
  return `<g class="spotlight">
    <defs>
      <radialGradient id="${id}-pool">
        <stop offset="0.08" stop-color="#fff"/><stop offset="0.40" stop-color="#efefef"/>
        <stop offset="0.73" stop-color="#afafaf" stop-opacity=".76"/><stop offset="1" stop-color="#777" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${id}-beam" x2="0" y2="1" gradientUnits="objectBoundingBox">
        <stop stop-color="#fff" stop-opacity=".09"/><stop offset=".8" stop-color="#fff" stop-opacity=".22"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${beam ? `<path d="M ${x - 91} 90 H ${x + 81} L ${x + width * 0.48} ${y + 158}
      H ${x - width * 0.51} Z" fill="url(#${id}-beam)"/>` : ""}
    <ellipse cx="${x}" cy="${y}" rx="${width / 2}" ry="${height / 2}" fill="url(#${id}-pool)"/>
  </g>`;
}

export function shadowDefinitions(id) {
  return `<radialGradient id="${id}-shadow">
    <stop stop-color="#080808" stop-opacity=".58"/><stop offset=".62" stop-color="#080808" stop-opacity=".26"/>
    <stop offset="1" stop-color="#080808" stop-opacity="0"/>
  </radialGradient>`;
}

export function groundShadow(id, x, y, rx, ry, opacity = 1) {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id}-shadow)" opacity="${opacity}"/>`;
}

export function characterShadow(id) {
  return `<g data-actor-shadow><ellipse data-cast cx="37" cy="7" rx="108" ry="17" fill="url(#${id}-shadow)"/>
    <ellipse data-contact cx="0" cy="0" rx="45" ry="8" fill="url(#${id}-shadow)"/></g>`;
}

export function bindShadow(element) {
  const cast = element.querySelector("[data-cast]");
  const contact = element.querySelector("[data-contact]");
  return ({ position, airborne, pose }) => {
    const scale = position.scale;
    const x = position.x + pose.hipX * scale * position.facing;
    const y = position.y + airborne * scale;
    element.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
    cast.setAttribute("rx", 108 + airborne * 0.75);
    cast.setAttribute("opacity", 0.72 - clamp(airborne / 75) * 0.5);
    contact.setAttribute("opacity", 1 - clamp(airborne / 32));
  };
}

export function staircase({ x, y, run, rise, steps }) {
  const depthX = 122;
  const depthY = -63;
  const bottom = y + 143;
  const end = x + (steps + 4) * run;
  const points = Array.from({ length: steps }, (_, i) => [x + i * run, y - (i + 1) * rise]);
  const edge = points.map(([sx, sy], i) => `V${sy}H${i === steps - 1 ? end : sx + run}`).join("");
  return `<g class="staircase">
    <path d="M${x - 205} ${y}H${x}${edge}V${bottom}H${x - 205}Z" fill="#777"/>
    <path d="M${x - 205} ${y + 18}H${x - 6}L${end} ${y - rise * steps + 46}V${bottom}H${x - 205}Z" fill="#666" opacity=".66"/>
    <path d="M${x - 205} ${y}H${x}L${x + depthX} ${y + depthY}H${x - 205 + depthX}Z" fill="#c8c8c8"/>
    ${points.map(([sx, sy], i) => {
      const next = i === steps - 1 ? end : sx + run;
      return `<path d="M${sx} ${sy + rise}V${sy}l${depthX} ${depthY}v${rise}Z" fill="${i % 2 ? "#979797" : "#a2a2a2"}"/>
        <path d="M${sx} ${sy}H${next}l${depthX} ${depthY}H${sx + depthX}Z" fill="${i % 2 ? "#d5d5d5" : "#e7e7e7"}"/>
        <path d="M${sx} ${sy}H${next}" stroke="#f7f7f7" stroke-width="2" opacity=".86"/>
        <path d="M${sx + 1} ${sy + 10}H${next}" stroke="#a3a3a3" stroke-width="2" opacity=".48"/>`;
    }).join("")}
  </g>`;
}

export function desk({ x, y, scale = 1, accent = "blue" }) {
  return `<g class="desk" transform="translate(${x} ${y}) scale(${scale})">
    <path d="M-37 -50V0m39-50V0M-42-5h51m-51-84v39H8" stroke="#363636" stroke-width="6" fill="none"/>
    <path d="M37 -87V0m119-87V0M30-89h133" stroke="#272727" stroke-width="8" fill="none"/>
    <rect x="79" y="-149" width="71" height="46" rx="4" fill="#222" stroke="#777" stroke-width="2"/>
    <path d="M92-134h21m-21 7h34m-34 7h13" stroke="${colors[accent]}" stroke-width="2" opacity=".78"/>
    <path d="M113-103v11m-9 0h19m-44 0H48" stroke="#444" stroke-width="4"/>
  </g>`;
}

export function rejectionSymbols(positions) {
  return `<g class="rejections">${positions.map(({ x, y, size, angle = 0 }) => `<g transform="translate(${x} ${y}) rotate(${angle})">
    <g class="reject-symbol" stroke="var(--red)" fill="none" stroke-linecap="round">
      <circle r="${size}" stroke-width="1.5" opacity=".43"/>
      <path d="M${-size * .27} ${-size * .27}L${size * .27} ${size * .27}M${size * .27} ${-size * .27}L${-size * .27} ${size * .27}"
        stroke-width="${Math.max(3, size * .11)}"/>
    </g></g>`).join("")}</g>`;
}

export function achievement({ x, y, radius }) {
  return `<g transform="translate(${x} ${y})">
    <g class="achievement" fill="none" stroke="var(--gold)">
      <circle r="${radius}" stroke-opacity=".22" stroke-width="1"/>
      <circle r="${radius - 14}" stroke-opacity=".63" stroke-width="2" stroke-dasharray="195 48 108 43 230 99 143 999" transform="rotate(-144)"/>
      <circle r="${radius + 17}" stroke-opacity=".30" stroke-width="1" stroke-dasharray="25 93 140 289 147 999" transform="rotate(-98)"/>
      <path d="M0 ${-radius - 33}v22m-11-11h22" stroke-width="2.4"/>
      <circle cx="${radius * .9}" cy="${-radius * .55}" r="3.2" fill="var(--gold)" stroke="none"/>
    </g>
  </g>`;
}

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function particles({ seed, count, light = true }) {
  const random = seeded(seed);
  return `<g class="particles" fill="${light ? "#fff" : "#080808"}">${Array.from({ length: count }, () => {
    const x = Math.round(78 + random() * 924);
    const y = Math.round(260 + random() * 952);
    const radius = (0.8 + random() * 2.1).toFixed(2);
    return `<circle cx="${x}" cy="${y}" r="${radius}" opacity="${(.12 + random() * .31).toFixed(2)}"/>`;
  }).join("")}</g>`;
}

export function counterMarkup({ x, y, from = 0, prefix = "", suffix = "" }) {
  return `<text class="counter" x="${x}" y="${y}" text-anchor="middle" data-counter>${escapeHtml(prefix + from + suffix)}</text>`;
}

export function bindCounter(node, { from = 0, to, prefix = "", suffix = "", start = 0, duration = 1.5, decimals = 0 }) {
  const format = new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (t) => {
    const progress = 1 - (1 - clamp((t - start) / duration)) ** 3;
    node.textContent = prefix + format.format(mix(from, to, progress)) + suffix;
  };
}

export function growthChart({ x, y, width, height, values, accent = "green" }) {
  const max = Math.max(...values);
  const min = Math.min(0, ...values);
  const range = max - min || 1;
  const points = values.map((value, i) => [width * i / (values.length - 1), height * (max - value) / range]);
  return `<g class="chart" transform="translate(${x} ${y})">
    <path d="M0 0V${height}H${width}M0 ${height / 2}H${width}" fill="none" stroke="currentColor" opacity=".34"/>
    <polyline data-growth pathLength="1" points="${points.map((p) => p.join(",")).join(" ")}" fill="none"
      stroke="${colors[accent]}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="1 1.2" stroke-dashoffset="1.1"/>
  </g>`;
}

export function bindGrowth(node, { start = 0, duration = 1.5 }) {
  return (t) => node.setAttribute("stroke-dashoffset", 1.1 * (1 - clamp((t - start) / duration)) ** 2);
}

export function titleMarkup(lines) {
  return `<h2 class="headline" data-hold aria-label="${escapeHtml(lines.join(" "))}">${lines.map((line) =>
    `<span class="title-row" data-layout-allow-overflow><span class="title-ink">${escapeHtml(line)}</span></span>`).join("")}</h2>`;
}

export function titleEntrance(timeline, scene, start, animation = "rise") {
  timeline.from(scene.querySelectorAll(".title-ink"), {
    yPercent: animation === "rise" ? 34 : 0, x: animation === "slide" ? 26 : 0, opacity: 0, duration: 0.66, stagger: 0.086, ease: "power4.out",
  }, start);
  timeline.from(scene.querySelector(".title-rule"), {
    scaleX: 0, duration: 0.56, ease: "expo.out",
  }, start - 0.14);
}

export function animateCamera(timeline, group, { from, to }, start, duration, ease) {
  const matrix = ({ x, y, zoom }) => `matrix(${zoom} 0 0 ${zoom} ${540 - x * zoom} ${960 - y * zoom})`;
  group.setAttribute("transform", matrix(from));
  timeline.fromTo(group, { attr: { transform: matrix(from) } }, {
    attr: { transform: matrix(to) }, duration, ease, immediateRender: false,
  }, start);
}

export function dipTransition(timeline, veil, incoming, outgoing, at, duration) {
  const half = duration / 2;
  timeline.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: half, ease: "sine.in", immediateRender: false }, at - half);
  timeline.set(incoming, { opacity: 1 }, at);
  timeline.set(outgoing, { opacity: 0 }, at);
  timeline.to(veil, { opacity: 0, duration: half, ease: "sine.out" }, at);
}
