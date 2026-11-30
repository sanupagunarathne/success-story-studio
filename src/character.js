// All poses use the same limb lengths. The rig accepts hand and foot targets
// independently, so a planted foot can stay fixed while the pelvis moves.
export const limb = Object.freeze({ upperArm: 43, forearm: 43, thigh: 53, shin: 55 });
export const mix = (a, b, amount) => a + (b - a) * amount;
export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const smooth = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

function chain(start, target, first, second, bend) {
  const dx = target.x - start.x;
  const dy = target.y - start.y;
  const length = Math.hypot(dx, dy);
  const reach = clamp(length, Math.abs(first - second) + 0.01, first + second - 0.01);
  const ux = length ? dx / length : 0;
  const uy = length ? dy / length : 1;
  const along = (first * first - second * second + reach * reach) / (2 * reach);
  const offset = Math.sqrt(Math.max(0, first * first - along * along)) * bend;
  return [
    start,
    { x: start.x + along * ux - offset * uy, y: start.y + along * uy + offset * ux },
    { x: start.x + ux * reach, y: start.y + uy * reach },
  ];
}

export function createPose(overrides = {}) {
  return {
    hipX: 0, hipY: -109, lean: 0, tilt: 0, spread: 10, breath: 0, front: 1,
    hands: [{ x: -25, y: -77 }, { x: 24, y: -77 }],
    feet: [{ x: -18, y: -6, angle: 0 }, { x: 20, y: -6, angle: 0 }],
    ...overrides,
  };
}

export function blendPose(a, b, t) {
  const points = (left, right) => left.map((point, i) => ({
    x: mix(point.x, right[i].x, t),
    y: mix(point.y, right[i].y, t),
    angle: mix(point.angle ?? 0, right[i].angle ?? 0, t),
  }));
  return {
    hipX: mix(a.hipX, b.hipX, t),
    hipY: mix(a.hipY, b.hipY, t),
    lean: mix(a.lean, b.lean, t),
    tilt: mix(a.tilt, b.tilt, t),
    spread: mix(a.spread, b.spread, t),
    breath: mix(a.breath, b.breath, t),
    front: mix(a.front, b.front, t),
    hands: points(a.hands, b.hands),
    feet: points(a.feet, b.feet),
  };
}

export function solvePose(pose) {
  const { hipX, lean, tilt, spread, breath, front, hands, feet } = pose;
  // Keep enough leg reach for the lower foot when the weight shifts uphill.
  const hipY = Math.max(pose.hipY, ...feet.map((foot, i) => {
    const dx = foot.x - hipX - (i ? 1 : -1) * spread * 0.55;
    return foot.y - Math.sqrt(Math.max(0, 106 ** 2 - dx ** 2));
  }));
  const spine = 65 + breath;
  const shoulder = { x: hipX + lean, y: hipY - Math.sqrt(spine ** 2 - lean ** 2) };
  const neck = { x: shoulder.x + lean * 0.11, y: shoulder.y - 10 };
  const head = { x: neck.x + Math.sin(tilt) * 33, y: neck.y - Math.cos(tilt) * 33 };
  const arms = [];
  const legs = [];
  const shoes = [];

  for (const sign of [-1, 1]) {
    const i = sign === -1 ? 0 : 1;
    const shoulderJoint = { x: shoulder.x + sign * spread, y: shoulder.y + sign * 1.8 };
    const hipJoint = { x: hipX + sign * spread * 0.55, y: hipY };
    arms.push(chain(shoulderJoint, hands[i], limb.upperArm, limb.forearm, front > 0.5 ? sign : -sign));
    const leg = chain(hipJoint, feet[i], limb.thigh, limb.shin, i === 0 && front > 0.5 ? 1 : -1);
    legs.push(leg);

    const ankle = leg[2];
    const angle = feet[i].angle ?? 0;
    const toe = i === 0 && front > 0.5 ? -1 : 1;
    shoes.push([
      { x: ankle.x - 4 * toe, y: ankle.y + 1 },
      ankle,
      { x: ankle.x + toe * Math.cos(angle) * (13 + (1 - spread / 11) * 6), y: ankle.y + Math.sin(angle) * 15 + 1 },
    ]);
  }
  return { head, torso: [neck, shoulder, { x: hipX, y: hipY }], arms, legs, shoes };
}

export function characterMarkup() {
  // Each bone and the head has its own SVG node.
  const chainMarkup = (name, widths) => widths.map((width, i) =>
    `<line data-bone="${name}-${i}" stroke-width="${width}"/>`).join("");
  return `<g class="actor-enter"><g data-actor class="actor" fill="none" stroke="var(--black)" stroke-linecap="round">
    <g class="far-limbs">
      ${chainMarkup("arm-0", [12, 10])}${chainMarkup("leg-0", [15, 12])}${chainMarkup("shoe-0", [10, 10])}
    </g>
    ${chainMarkup("torso", [13, 20])}
    <circle data-head r="30" fill="var(--black)" stroke="none"/>
    ${chainMarkup("leg-1", [16, 13])}${chainMarkup("shoe-1", [11, 11])}${chainMarkup("arm-1", [13, 11])}
  </g></g>`;
}

export function bindCharacter(element) {
  const head = element.querySelector("[data-head]");
  const nodes = Object.fromEntries([...element.querySelectorAll("[data-bone]")]
    .map((node) => [node.dataset.bone, node]));

  function drawChain(name, points) {
    for (let i = 0; i < points.length - 1; i += 1) {
      const node = nodes[`${name}-${i}`];
      node.setAttribute("x1", points[i].x);
      node.setAttribute("y1", points[i].y);
      node.setAttribute("x2", points[i + 1].x);
      node.setAttribute("y2", points[i + 1].y);
    }
  }

  return (position, pose) => {
    const skeleton = solvePose(pose);
    element.setAttribute("transform",
      `translate(${position.x} ${position.y}) scale(${position.scale * position.facing} ${position.scale})`);
    head.setAttribute("cx", skeleton.head.x);
    head.setAttribute("cy", skeleton.head.y);
    drawChain("torso", skeleton.torso);
    skeleton.legs.forEach((leg, i) => {
      drawChain(`leg-${i}`, leg);
      drawChain(`shoe-${i}`, skeleton.shoes[i]);
      drawChain(`arm-${i}`, skeleton.arms[i]);
    });
  };
}
