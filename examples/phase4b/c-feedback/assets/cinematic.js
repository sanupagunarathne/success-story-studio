var Cinematic = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // visual/cinematic-runtime.js
  var cinematic_runtime_exports = {};
  __export(cinematic_runtime_exports, {
    mountCinematic: () => mountCinematic
  });

  // src/character.js
  var limb = Object.freeze({ upperArm: 43, forearm: 43, thigh: 53, shin: 55 });
  var mix = (a, b, amount) => a + (b - a) * amount;
  var clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  var smooth = (value) => {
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
      { x: start.x + ux * reach, y: start.y + uy * reach }
    ];
  }
  function createPose(overrides = {}) {
    return {
      hipX: 0,
      hipY: -109,
      lean: 0,
      tilt: 0,
      spread: 10,
      breath: 0,
      front: 1,
      hands: [{ x: -25, y: -77 }, { x: 24, y: -77 }],
      feet: [{ x: -18, y: -6, angle: 0 }, { x: 20, y: -6, angle: 0 }],
      ...overrides
    };
  }
  function blendPose(a, b, t) {
    const points = (left, right) => left.map((point2, i) => ({
      x: mix(point2.x, right[i].x, t),
      y: mix(point2.y, right[i].y, t),
      angle: mix(point2.angle ?? 0, right[i].angle ?? 0, t)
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
      feet: points(a.feet, b.feet)
    };
  }
  function solvePose(pose) {
    const { hipX, lean, tilt, spread, breath, front, hands, feet } = pose;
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
        { x: ankle.x + toe * Math.cos(angle) * (13 + (1 - spread / 11) * 6), y: ankle.y + Math.sin(angle) * 15 + 1 }
      ]);
    }
    return { head, torso: [neck, shoulder, { x: hipX, y: hipY }], arms, legs, shoes };
  }
  function bindCharacter(element) {
    const head = element.querySelector("[data-head]");
    const nodes = Object.fromEntries([...element.querySelectorAll("[data-bone]")].map((node) => [node.dataset.bone, node]));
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
      element.setAttribute(
        "transform",
        `translate(${position.x} ${position.y}) scale(${position.scale * position.facing} ${position.scale})`
      );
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

  // src/motion.js
  var tau = Math.PI * 2;
  var point = (x, y, angle = 0) => ({ x, y, angle });
  var idle = (t) => {
    const breath = Math.sin(t * tau / 3.3);
    return createPose({
      hipX: 2 * Math.sin(t * 1.13),
      hipY: -109 - breath * 1.6,
      lean: 1.6 * breath,
      tilt: 0.08 * breath,
      breath: 1.2 * breath,
      hands: [point(-28 - breath * 2, -79), point(29 + breath * 2, -74)]
    });
  };
  function gait(actor, t, running) {
    const period = actor.period ?? (running ? 0.63 : 1.02);
    const stride = actor.stride ?? (running ? 126 : 88);
    const velocity = stride / period;
    const cycle = t / period;
    const foot = (offset) => {
      const contact = Math.floor(cycle + offset) - offset;
      const phase = cycle - contact;
      const stance = running ? 0.38 : 0.61;
      const swing = clamp((phase - stance) / (1 - stance));
      const lift2 = Math.sin(Math.PI * swing);
      return point(
        (contact + stance / 2 + smooth(swing) - cycle) * stride,
        -6 - lift2 * (running ? 37 : 21),
        lift2 * (running ? -0.32 : -0.21)
      );
    };
    const sway = Math.sin(cycle * tau);
    const lift = running ? Math.max(0, -Math.cos(cycle * tau * 2)) * 10 : 2 * Math.cos(cycle * tau * 2);
    const hipY = (running ? -89 : -94) - lift;
    return {
      x: actor.x + t * velocity * actor.scale * actor.facing,
      y: actor.y,
      pose: createPose({
        hipY,
        front: 0,
        lean: running ? 21 : 7,
        tilt: running ? 0.15 : 0.08,
        spread: 5,
        feet: [foot(0), foot(0.5)],
        hands: [
          point(-sway * (running ? 43 : 24) + 4, hipY - (running ? 36 : 4)),
          point(sway * (running ? 43 : 24) + 7, hipY - (running ? 31 : 1))
        ]
      })
    };
  }
  var seated = (t, working) => {
    const typing = working ? Math.sin(t * 19) * 2 : 0;
    return createPose({
      hipY: -51,
      hipX: -21,
      front: 0,
      tilt: working ? 0.2 : 0.07,
      lean: working ? 17 : 2,
      spread: 6,
      feet: [point(29, -6), point(47, -6)],
      hands: working ? [point(55, -89 + typing), point(68, -90 - typing)] : [point(15, -55), point(30, -57)],
      breath: Math.sin(t * 1.8) * 1.2
    });
  };
  function climb(actor, stairs, t) {
    const { x, y, run, rise, steps } = stairs;
    const contacts = [
      point(actor.x - 34, y),
      point(actor.x + 27, y),
      point(x - run * 0.23, y),
      ...Array.from({ length: steps }, (_, i) => point(x + run * (i + 0.45), y - rise * (i + 1))),
      point(x + run * (steps + 0.38), y - rise * steps)
    ];
    const travel = actor.travel ?? 4.4;
    const phase = mix(0, contacts.length - 2, clamp((t - (actor.delay ?? 0.15)) / travel));
    const index = Math.min(contacts.length - 3, Math.floor(phase));
    const p = phase - index;
    const [back, planted, ahead] = contacts.slice(index, index + 3);
    const lift = Math.sin(Math.PI * p);
    const swing = point(
      mix(back.x, ahead.x, smooth(p)),
      mix(back.y, ahead.y, smooth(p * 1.37)) - (28 + (back.y === ahead.y ? 0 : 14)) * lift,
      -0.28 * lift
    );
    const position = point(
      mix((back.x + planted.x) / 2, (planted.x + ahead.x) / 2, p),
      mix((back.y + planted.y) / 2, (planted.y + ahead.y) / 2, smooth(p))
    );
    const toLocal = (foot) => point((foot.x - position.x) / actor.scale, (foot.y - position.y) / actor.scale - 6, foot.angle);
    const feet = index % 2 ? [planted, swing] : [swing, planted];
    const load = Math.cos(Math.PI * p * 2);
    const arms = Math.cos(Math.PI * phase);
    const settling = smooth((phase - (contacts.length - 2 - 0.8)) / 0.8);
    return {
      ...position,
      pose: createPose({
        hipY: -97 - 2.5 * load,
        front: 0,
        lean: mix(back.y === ahead.y ? 8 : 13, 2, settling),
        tilt: mix(0.06 - (back.y - ahead.y) / 220, 0, settling),
        spread: 5,
        feet: feet.map(toLocal),
        hands: [
          point(-5 + arms * 34 * (1 - settling), -87 - 8 * arms),
          point(13 - arms * 37 * (1 - settling), -90 + 8 * arms)
        ]
      })
    };
  }
  function celebrate(t) {
    const loading = smooth((t - 0.12) / 0.42) * (1 - smooth((t - 0.56) / 0.23));
    const opening = smooth((t - 0.54) / 0.29);
    const flight = clamp((t - 0.79) / 0.48);
    const jump2 = 28 * 4 * flight * (1 - flight);
    const landing = smooth((t - 1.24) / 0.14) * (1 - smooth((t - 1.38) / 0.36));
    const settle = smooth((t - 2.15) / 1.3);
    const sway = Math.sin(t * 3.2) * opening * 2;
    return {
      yOffset: -jump2,
      pose: createPose({
        hipY: -107 + 24 * loading + 16 * landing,
        hipX: sway,
        lean: 9 * loading - 4 * opening,
        tilt: 0.35 * loading - 0.2 * opening,
        spread: 11,
        feet: [point(-36, -6, 0.08), point(35, -6, -0.05)],
        hands: [
          point(mix(-39 - 7 * loading, -66 + 5 * settle, opening), mix(-97, -221 + 11 * settle + sway, opening)),
          point(mix(35, 72 - 2 * settle, opening), mix(-99, -216 + 9 * settle - sway, opening))
        ],
        breath: Math.sin(t * 2.4) * 1.1
      })
    };
  }
  function gesture(t, end, duration = 0.7) {
    return { pose: blendPose(idle(t), createPose({ ...end, breath: Math.sin(t * 2) * 1 }), smooth(t / duration)) };
  }
  function jump(t) {
    const flight = clamp((t - 0.34) / 0.72);
    const height = 4 * flight * (1 - flight) * 53;
    const flex = smooth(t / 0.2) * (1 - smooth((t - 0.22) / 0.12)) + 0.63 * (smooth((t - 1) / 0.15) * (1 - smooth((t - 1.19) / 0.22)));
    return { yOffset: -height, pose: createPose({
      hipY: -103 + flex * 22,
      lean: 9 * flex,
      hands: [point(-29, -86 - 86 * height / 53), point(33, -87 - 79 * height / 53)]
    }) };
  }
  var motions = {
    breathe: (_actor, t) => ({ pose: idle(t) }),
    "stand-up": (_actor, t) => ({ pose: blendPose(seated(0, false), idle(t), smooth(t / 0.85)) }),
    type: (_actor, t) => ({ pose: seated(t, true) }),
    jump: (_actor, t) => jump(t),
    push: (_actor, t) => gesture(t, { hipX: 9, lean: 22, hands: [point(79, -118), point(91, -133)] }),
    pull: (_actor, t) => gesture(t, { hipX: -12, lean: -12, hands: [point(37, -111), point(44, -120)] }),
    carry: (actor, t) => {
      const sample = gait(actor, t, false);
      return { ...sample, pose: { ...sample.pose, hands: [point(36, -105), point(45, -115)] } };
    },
    "open-door": (_actor, t) => gesture(t, { lean: 13, hands: [point(8, -84), point(73 - 38 * smooth((t - 0.45) / 0.6), -117)] }, 0.45),
    greet: (_actor, t) => gesture(t, { lean: 6, hands: [point(0, -85), point(69, -148 + 6 * Math.sin(t * 8))] }),
    idle: (_actor, t) => ({ pose: idle(t) }),
    walk: (actor, t) => gait(actor, t, false),
    run: (actor, t) => gait(actor, t, true),
    sit: (_actor, t) => ({ pose: seated(t, false) }),
    think: (_actor, t) => ({
      pose: blendPose(idle(t), createPose({
        hipX: -4,
        lean: 7,
        tilt: 0.21 + Math.sin(t * 1.5) * 0.05,
        hands: [point(11, -111), point(22, -168)]
      }), smooth(t / 0.55))
    }),
    work: (_actor, t) => ({ pose: seated(t, true) }),
    climb,
    disappointment: (_actor, t) => ({
      pose: blendPose(idle(t), createPose({
        hipX: 3,
        hipY: -104,
        lean: 12,
        tilt: 0.64,
        hands: [point(-26, -75), point(37, -73)],
        breath: Math.sin(t * 2) * 0.8
      }), smooth(t / 0.76) * (1 - 0.48 * smooth((t - 1.52) / 0.95)))
    }),
    celebration: (_actor, t) => celebrate(t),
    point: (_actor, t) => ({
      pose: blendPose(idle(t), createPose({
        lean: 8,
        tilt: 0.15,
        hands: [point(-30, -94), point(98, -159 + Math.sin(t * 2) * 2)]
      }), smooth(t / 0.45))
    })
  };

  // src/components.js
  var colors = Object.freeze({
    black: "#080808",
    white: "#FFFFFF",
    grey: "#A3A3A3",
    red: "#EF4444",
    gold: "#FACC15",
    green: "#22C55E",
    blue: "#3B82F6"
  });

  // src/visual-objects.js
  var line = 'fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';
  var panel = '<rect x="-102" y="-65" width="204" height="130" rx="14" fill="#141414" stroke="#a3a3a3" stroke-width="3"/>';
  var icons = {
    bulb: `<circle r="114" fill="var(--ink)" opacity=".09" data-glow/><path ${line} d="M-34 42c0-35-48-42-48-90a82 82 0 0 1 164 0c0 48-48 55-48 90zM-28 57h56m-46 14h36m-18-29v-48m-22-16 22 22 22-22"/><path ${line} d="M0-156v-18m-102 58-14-14m218 14 14-14M-120-43h-20m260 0h20" opacity=".6"/>`,
    prototype: `<g data-piece="-1"><path d="M-129 20 1-43 130 20 0 86Z" fill="#303030" stroke="#a3a3a3" stroke-width="4"/>
    <path d="M-129 20v26L0 112l130-66V20L0 86Z" fill="#171717" stroke="#a3a3a3" stroke-width="4"/><path d="M-101 38 0 90l103-51" fill="none" stroke="#777" stroke-width="3"/></g>
    <g data-piece="1"><path d="M-97-24 0-72 97-24 0 24Z" fill="#363636" stroke="currentColor" stroke-width="5"/>
    <path ${line} d="M-70-25 0 8 73-26M-60-38 0-9l60-29"/></g>
    <g data-piece="2"><path d="M-48-45 0-70l48 25-48 25Z" fill="#080808" stroke="currentColor" stroke-width="4"/>
    <circle cx="0" cy="-45" r="7" fill="var(--ink)" data-glow/></g>`,
    trophy: `<path ${line} d="M-52-81h104v48a52 52 0 0 1-104 0zm0 14h-42v12q0 46 49 47m97-59h42v12q0 46-49 47M0 20v51m-38 3h76m-56 14h112"/><path d="m0-62 7 17 19 2-14 12 4 18L0-22l-16 9 4-18-14-12 19-2z" fill="var(--ink)"/>`,
    battery: `<rect x="-99" y="-49" width="190" height="98" rx="13" ${line}/><path d="M93-16h16v32H93" ${line}/><rect data-fill x="-87" y="-36" width="165" height="72" rx="5" fill="var(--ink)"/>`,
    door: `<path ${line} d="M-72 95v-190H70V95"/><g data-door><path d="M-64-86H63V95H-64Z" fill="#242424" stroke="currentColor" stroke-width="4"/><circle cx="46" cy="5" r="7" fill="var(--ink)"/></g>`,
    gear: `<g data-spin>${Array.from({ length: 12 }, (_, i) => `<rect x="-11" y="-86" width="22" height="34" rx="4" fill="currentColor" transform="rotate(${i * 30})"/>`).join("")}<circle r="65" fill="#202020" stroke="currentColor" stroke-width="6"/><circle r="25" ${line}/></g>`,
    chip: `${panel}<rect x="-55" y="-44" width="110" height="88" rx="10" ${line}/><path ${line} d="M-25-65v21m50-21v21m-50 88v21m50-21v21M-102-22h47m-47 44h47m110-44h47m-47 44h47"/><circle r="15" fill="var(--ink)"/>`,
    ball: `<circle r="75" ${line}/><path ${line} d="M-73 0h146M0-73v146M-53-52Q15 0-53 52m106-104Q-15 0 53 52"/>`,
    flag: `<path ${line} d="M-62 91V-93m0 8q58-31 120 0v81q-62-31-120 0"/><path d="M-62-85q58-31 120 0v81q-62-31-120 0z" fill="var(--ink)" opacity=".3"/>`,
    coin: `<ellipse rx="75" ry="90" ${line}/><ellipse rx="61" ry="76" ${line} opacity=".45"/><path ${line} d="M-23 22h37q25 0 25-22t-25-22h-28q-25 0-25-22t25-22h37M0-80V37"/>`,
    phone: `<rect x="-57" y="-105" width="114" height="210" rx="22" fill="#151515" stroke="currentColor" stroke-width="6"/><path ${line} d="M-19-80h38m-20 157h2"/><rect x="-37" y="-23" width="74" height="40" rx="9" fill="var(--ink)" opacity=".6" data-glow/>`
  };

  // src/visual-data.js
  var axisFormat = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 10 });
  function bindData(element, v) {
    const stroke = element.querySelector("[data-draw]");
    const area = element.querySelector("[data-chart-area]");
    const marks = [...element.querySelectorAll("[data-chart-point]")];
    const bars = [...element.querySelectorAll("[data-bar]")];
    return (p) => {
      stroke?.setAttribute("stroke-dashoffset", 1.1 * (1 - p));
      if (area) area.setAttribute("width", 770 * p);
      marks.forEach((mark, i) => mark.style.opacity = String(clamp((p - i / Math.max(1, marks.length) * 0.8) * 5)));
      for (const bar of bars) {
        const base = Number(bar.dataset.base), top = mix(base, Number(bar.dataset.bar), p);
        bar.setAttribute("y", Math.min(base, top));
        bar.setAttribute("height", Math.abs(top - base));
      }
    };
  }

  // visual/cinematic-runtime.js
  function mountCinematic(plan) {
    const gsap = window.gsap, nodes = /* @__PURE__ */ new Map(), state = /* @__PURE__ */ new Map();
    const camera = { x: 0, y: 0, zoom: 1 };
    const edges = /* @__PURE__ */ new Map();
    for (const entity of plan.entities) {
      const element = document.getElementById(entity.id);
      const rig = element.querySelector("[data-actor]");
      nodes.set(entity.id, {
        element,
        art: element.querySelector("[data-object-art]"),
        reflection: document.getElementById(`${entity.id}-reflection`),
        label: document.getElementById(`${entity.id}-label`),
        labelGroup: document.getElementById(`${entity.id}-label-group`),
        shadow: document.getElementById(`${entity.id}-shadow`),
        parts: [...element.querySelectorAll("[data-part]")],
        drawActor: rig ? bindCharacter(rig) : null,
        drawData: ["chart", "timeline"].includes(entity.kind) ? bindData(element, entity.binding) : null
      });
      state.set(entity.id, {
        x: entity.x,
        y: entity.y,
        scale: entity.scale,
        rotation: 0,
        opacity: 0,
        assembly: 1,
        light: 0,
        pose: 0,
        crouch: 0,
        hinge: 1,
        refinement: 0,
        yaw: 0
      });
    }
    for (const edge of plan.connectors) edges.set(edge.id, { reveal: 0, progress: 0, particle: 0 });
    let tl;
    function positionFor(id) {
      const entity = plan.entities.find((e) => e.id === id), s = state.get(id);
      const factor = entity.depth === "background" ? 0.7 : entity.depth === "foreground" ? 1.04 : 1;
      return { ...s, x: s.x + camera.x * (factor - 1) / camera.zoom, y: s.y + camera.y * (factor - 1) / camera.zoom };
    }
    function draw() {
      const time = tl ? tl.time() : 0;
      document.getElementById("camera").setAttribute("transform", `translate(${camera.x} ${camera.y}) scale(${camera.zoom})`);
      document.getElementById("far-depth").setAttribute("transform", `translate(${camera.x * 0.12} ${camera.y * 0.12})`);
      const labelBoxes = [];
      for (const entity of plan.entities) {
        const s = state.get(entity.id), n = nodes.get(entity.id);
        const depthFactor = entity.depth === "background" ? 0.7 : entity.depth === "foreground" ? 1.04 : 1;
        const depthX = camera.x * (depthFactor - 1) / camera.zoom, depthY = camera.y * (depthFactor - 1) / camera.zoom;
        const transform = `translate(${s.x + depthX} ${s.y + depthY}) rotate(${s.rotation}) scale(${s.scale})`;
        n.element.setAttribute("transform", transform);
        n.element.style.opacity = String(s.opacity);
        if (n.label) {
          const labelWidth = Math.max(100, entity.label.length * 20);
          const anchorX = camera.x + (s.x + depthX) * camera.zoom;
          const anchorY = camera.y + (s.y + depthY + (entity.kind === "node" ? 170 : 220) * s.scale) * camera.zoom;
          const x = Math.max(plan.width * 0.15 + labelWidth / 2, Math.min(plan.width * 0.7 - labelWidth / 2, anchorX));
          const above = camera.y + (s.y + depthY - 210 * s.scale) * camera.zoom;
          const preferredY = anchorY > plan.height * 0.635 && above > plan.height * 0.41 ? above : anchorY;
          let y = Math.max(plan.height * 0.41, Math.min(plan.height * 0.635, preferredY));
          if (s.opacity > 0.05) {
            const shapes = { lamp: [-130, -140, 190, 190], node: [-128, -146, 128, 146], gear: [-90, -90, 90, 90], bulb: [-115, -175, 115, 85], path: [-200, -160, 200, 160] };
            const occupied = plan.entities.filter((e) => state.get(e.id).opacity > 0.3).map((e) => {
              const p = positionFor(e.id), bounds = shapes[e.kind] || [-150, -180, 150, 180];
              return {
                left: camera.x + (p.x + bounds[0] * p.scale) * camera.zoom,
                top: camera.y + (p.y + bounds[1] * p.scale) * camera.zoom,
                right: camera.x + (p.x + bounds[2] * p.scale) * camera.zoom,
                bottom: camera.y + (p.y + bounds[3] * p.scale) * camera.zoom
              };
            });
            let score = Infinity, bestY = y;
            for (let offset = -450; offset <= 450; offset += 50) {
              const candidate = Math.max(plan.height * 0.41, Math.min(plan.height * 0.635, y + offset));
              let cost = Math.abs(candidate - y) * 1e-3;
              for (const b of occupied) {
                const horizontal = Math.max(0, Math.min(x + labelWidth / 2, b.right + 8) - Math.max(x - labelWidth / 2, b.left - 8));
                const vertical = Math.max(0, Math.min(candidate + 8, b.bottom + 8) - Math.max(candidate - 40, b.top - 8));
                cost += horizontal * vertical / (labelWidth * 48) * 10;
              }
              if (labelBoxes.some((b) => Math.abs(b.x - x) < (b.width + labelWidth) / 2 && Math.abs(b.y - candidate) < 48)) cost += 100;
              if (cost < score) {
                score = cost;
                bestY = candidate;
              }
            }
            y = bestY;
            labelBoxes.push({ x, y, width: labelWidth });
          }
          n.label.setAttribute("x", x);
          n.label.setAttribute("y", y);
          n.labelGroup.setAttribute("opacity", s.opacity);
          n.labelGroup.querySelector("path").setAttribute("d", Math.hypot(anchorX - x, anchorY - y) > 45 ? `M${anchorX} ${anchorY - 20}L${x} ${y - 28}` : "");
        }
        n.art.setAttribute("transform", `skewY(${s.yaw * 0.16}) scale(${Math.cos(s.yaw * Math.PI / 180)} 1)`);
        n.shadow.setAttribute("cx", s.x + depthX);
        n.shadow.setAttribute("cy", s.y + depthY + entity.bounds.height / 2);
        n.shadow.style.opacity = String(s.opacity * 0.75);
        n.reflection.setAttribute("transform", `translate(${s.x + depthX} ${s.y + depthY + entity.bounds.height * 0.9}) scale(${s.scale} ${-s.scale * 0.64}) rotate(${s.rotation})`);
        n.reflection.style.opacity = String(s.opacity * 0.42);
        for (const [index, part] of n.parts.entries()) part.setAttribute("transform", `translate(${(1 - s.assembly) * (index % 2 ? -70 : 50)} ${(1 - s.assembly) * (1 - index) * 150})`);
        n.element.querySelector("[data-object-light]")?.setAttribute("opacity", s.light);
        n.element.querySelector("[data-bulb]")?.setAttribute("opacity", s.light);
        n.element.querySelector("[data-glow]")?.setAttribute("opacity", String(0.06 + s.light * 0.16));
        n.element.querySelector("[data-door]")?.setAttribute("transform", `translate(-64 0) scale(${s.hinge} 1) translate(64 0)`);
        n.element.querySelector("[data-refinement]")?.setAttribute("opacity", String(Math.min(1, s.refinement)));
        n.drawData?.(Math.min(1, s.refinement));
        if (n.drawActor) {
          const actor = { x: 0, y: 0, scale: 1, facing: entity.placement.includes("right") ? -1 : 1 };
          const idle2 = motions.idle(actor, time).pose;
          const crouch = createPose({ hipY: -30, lean: 13, hands: [{ x: 25, y: -20 }, { x: 33, y: -24 }], feet: [{ x: -35, y: -6 }, { x: 35, y: -6 }] });
          const carry = createPose({ hands: [{ x: 30, y: -150 }, { x: 38, y: -158 }] });
          let pose = blendPose(blendPose(idle2, carry, Math.min(1, s.pose)), crouch, s.crouch);
          const contact = (entity.contacts || []).find((c) => time >= c.at && time <= c.until);
          if (contact && time >= contact.at && time <= contact.until) {
            const target = state.get(contact.target), localX = (target.x + contact.side * 105 * target.scale - s.x) / (s.scale * 1.6 * actor.facing);
            const localY = (target.y - 25 * target.scale - s.y) / (s.scale * 1.6) - 118.75;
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
        const cx = (ax + bx) / 2 - dy * 0.14, cy = (ay + by) / 2 + dx * 0.14;
        const group = document.getElementById(edge.id), wire = group.querySelector("path");
        group.style.opacity = String(e.reveal);
        wire.setAttribute("d", `M${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`);
        wire.setAttribute("stroke-dashoffset", 1 - e.reveal);
        const p = e.progress, dot = group.querySelector("circle");
        dot.setAttribute("cx", (1 - p) ** 2 * ax + 2 * (1 - p) * p * cx + p ** 2 * bx);
        dot.setAttribute("cy", (1 - p) ** 2 * ay + 2 * (1 - p) * p * cy + p ** 2 * by);
        dot.style.opacity = String(e.particle);
        group.dataset.attachmentStart = `${ax},${ay}`;
        group.dataset.attachmentEnd = `${bx},${by}`;
      }
    }
    tl = gsap.timeline({ paused: true, onUpdate: draw });
    for (const track of plan.tracks) tl.fromTo(state.get(track.entityId), track.from, { ...track.to, duration: track.duration, ease: track.ease, immediateRender: false }, track.at);
    for (const move of plan.cameras) if (move.mode !== "hold") tl.fromTo(camera, move.from, { ...move.to, duration: move.duration, ease: "sine.inOut", immediateRender: false }, move.at);
    for (const edge of plan.connectors) {
      const e = edges.get(edge.id);
      tl.fromTo(e, { reveal: 0 }, { reveal: 1, duration: edge.duration, ease: "power3.out", immediateRender: false }, edge.start);
      for (const transfer of edge.transfers) {
        tl.fromTo(e, { progress: 0 }, { progress: 1, duration: transfer.duration, ease: "sine.inOut", immediateRender: false }, transfer.at);
        tl.fromTo(e, { particle: 0 }, { particle: 1, duration: 0.12, immediateRender: false }, transfer.at);
        tl.to(e, { particle: 0, duration: 0.12 }, transfer.at + transfer.duration - 0.12);
      }
    }
    for (const [i, beat] of plan.beats.entries()) {
      tl.from(`#caption-${i}`, { opacity: 0, y: 24, duration: 0.5, ease: i % 2 ? "expo.out" : "power3.out" }, beat.startFrame / 30 + 0.15);
      tl.from(`#rule-${i}`, { scaleX: 0, transformOrigin: "0 50%", duration: 0.9, ease: "power2.out" }, beat.startFrame / 30 + 0.2);
      if (!i || beat.intensity !== plan.beats[i - 1].intensity) tl.to("#intensity-light", { opacity: 0.35 + 0.65 * beat.intensity, duration: Math.min(1.4, (beat.endFrame - beat.startFrame) / 60), ease: "sine.inOut" }, beat.startFrame / 30 + 0.14);
    }
    tl.from("#atmosphere", { opacity: 0, duration: 1.2, ease: "sine.out" }, 0.1);
    tl.from("#floor-grid", { opacity: 0, duration: 0.9, ease: "power2.out" }, 0.2);
    tl.to("#finish-veil", { opacity: 1, duration: 0.45, ease: "power2.in" }, plan.duration - 0.45);
    window.__timelines = window.__timelines || {};
    window.__timelines.main = tl;
    window.__cinematic = { state, camera, draw, plan };
    draw();
  }
  return __toCommonJS(cinematic_runtime_exports);
})();
