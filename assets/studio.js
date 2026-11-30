var StoryStudio = (() => {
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

  // src/timeline.js
  var timeline_exports = {};
  __export(timeline_exports, {
    populateTimeline: () => populateTimeline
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
  function bindShadow(element) {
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
  function bindCounter(node, { from = 0, to, prefix = "", suffix = "", start = 0, duration = 1.5, decimals = 0 }) {
    const format = new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    return (t) => {
      const progress = 1 - (1 - clamp((t - start) / duration)) ** 3;
      node.textContent = prefix + format.format(mix(from, to, progress)) + suffix;
    };
  }
  function bindGrowth(node, { start = 0, duration = 1.5 }) {
    return (t) => node.setAttribute("stroke-dashoffset", 1.1 * (1 - clamp((t - start) / duration)) ** 2);
  }
  function titleEntrance(timeline, scene, start, animation = "rise") {
    timeline.from(scene.querySelectorAll(".title-ink"), {
      yPercent: animation === "rise" ? 34 : 0,
      x: animation === "slide" ? 26 : 0,
      opacity: 0,
      duration: 0.66,
      stagger: 0.086,
      ease: "power4.out"
    }, start);
    timeline.from(scene.querySelector(".title-rule"), {
      scaleX: 0,
      duration: 0.56,
      ease: "expo.out"
    }, start - 0.14);
  }
  function animateCamera(timeline, group, { from, to }, start, duration, ease) {
    const matrix = ({ x, y, zoom }) => `matrix(${zoom} 0 0 ${zoom} ${540 - x * zoom} ${960 - y * zoom})`;
    group.setAttribute("transform", matrix(from));
    timeline.fromTo(group, { attr: { transform: matrix(from) } }, {
      attr: { transform: matrix(to) },
      duration,
      ease,
      immediateRender: false
    }, start);
  }
  function dipTransition(timeline, veil, incoming, outgoing, at, duration) {
    const half = duration / 2;
    timeline.fromTo(veil, { opacity: 0 }, { opacity: 1, duration: half, ease: "sine.in", immediateRender: false }, at - half);
    timeline.set(incoming, { opacity: 1 }, at);
    timeline.set(outgoing, { opacity: 0 }, at);
    timeline.to(veil, { opacity: 0, duration: half, ease: "sine.out" }, at);
  }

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
  function bindObject(element, props) {
    const pieces = [...element.querySelectorAll("[data-piece]")];
    const glow = element.querySelector("[data-glow]");
    const rotor = element.querySelector("[data-spin]");
    const fill = element.querySelector("[data-fill]");
    const door = element.querySelector("[data-door]");
    return (progress, time) => {
      if (glow) glow.style.opacity = String(props.effect === "pulse" ? (0.4 + 0.32 * Math.sin(time * 4)) * progress : 0.64 * progress);
      if (props.effect === "assemble") for (const piece of pieces) piece.setAttribute("transform", `translate(0 ${-95 * Number(piece.dataset.piece) * (1 - progress)})`);
      if (rotor && props.effect === "spin") rotor.setAttribute("transform", `rotate(${time * 78})`);
      if (fill && ["charge", "discharge"].includes(props.effect)) fill.setAttribute("width", 165 * (props.effect === "charge" ? progress : 1 - progress));
      if (door && props.effect === "open") door.setAttribute("transform", `translate(-64 0) scale(${1 - 0.82 * progress} 1) translate(64 0)`);
    };
  }

  // src/visual-data.js
  var numberFormat = (decimals) => new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  var axisFormat = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 10 });
  function bindGraph(element, v) {
    const links = [...element.querySelectorAll("[data-edge]")].map((el, i) => {
      const wire = el.querySelector("[data-wire]");
      const dots = [...el.querySelectorAll("[data-flow]")];
      return { wire, dots, length: wire.getTotalLength(), props: v.edges[i], group: el };
    });
    const nodes = [...element.querySelectorAll("[data-node]")];
    return (progress, time) => {
      for (const { wire, dots, length, props, group } of links) {
        const show = clamp((progress - (props.reveal ?? 0)) * 5);
        group.style.opacity = String(show);
        wire.setAttribute("stroke-dashoffset", 1.1 * (1 - show));
        dots.forEach((dot, i) => {
          const forward = (props.direction ?? "forward") !== "reverse" && !(props.direction === "both" && i % 2);
          const fraction = ((time * (props.speed ?? 0.6) + i / dots.length) % 1 + 1) % 1;
          const position = wire.getPointAtLength(length * (forward ? fraction : 1 - fraction));
          dot.setAttribute("cx", position.x);
          dot.setAttribute("cy", position.y);
          dot.style.opacity = show >= 0.99 && props.direction !== "none" ? ".94" : "0";
        });
      }
      nodes.forEach((node, i) => node.style.opacity = String(clamp((progress - (v.nodes[i].reveal ?? 0)) * 6)));
    };
  }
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
  function bindVisualCounter(el, v) {
    const field = el.querySelector("[data-number]");
    const formatter = numberFormat(v.decimals ?? 0);
    return (p) => {
      const text = (v.prefix ?? "") + formatter.format(mix(v.from ?? 0, v.to, p)) + (v.suffix ?? "");
      if (field.textContent !== text) field.textContent = text;
    };
  }

  // src/visuals.js
  var curves = { linear: (t) => t, smooth, out: (t) => 1 - (1 - t) ** 3 };
  function sampleKeys(initial, keys, time) {
    let previous = { at: 0, ...initial };
    for (const key of keys) {
      const next = { ...previous, ...key };
      if (key.at > time) {
        const fraction = curves[key.ease ?? "smooth"](clamp((time - previous.at) / (key.at - previous.at)));
        return Object.fromEntries(Object.keys(initial).map((field) => [field, mix(previous[field], next[field], fraction)]));
      }
      previous = next;
    }
    return previous;
  }
  var binders = {
    graph: bindGraph,
    chart: bindData,
    timeline: bindData,
    counter: bindVisualCounter,
    object: bindObject,
    type: (el) => {
      const letters = [...el.querySelectorAll("[data-letter]")];
      return (p) => letters.forEach((letter, i) => letter.style.opacity = String(clamp((p - i / letters.length * 0.83) * 6)));
    }
  };
  function bindVisuals(element, scene) {
    const nodes = new Map([...element.querySelectorAll("[data-visual]")].map((el) => [el.dataset.visual, el]));
    const draw = (scene.visuals ?? []).map((v) => {
      const el = nodes.get(v.id);
      const animate = binders[v.type](el, v);
      const initial = { x: v.x ?? 500, y: v.y ?? 450, scale: v.scale ?? 1, rotation: v.rotation ?? 0, opacity: v.opacity ?? 1 };
      const at = v.at ?? 0, duration = v.duration ?? Math.min(1.15, scene.duration - at);
      return (time) => {
        if (time < at || time > (v.until ?? scene.duration)) {
          el.style.opacity = "0";
          return;
        }
        const p = curves[v.ease ?? "smooth"](clamp((time - at) / duration));
        const matched = scene.direction?.transition?.type === "match" && scene.direction.transition.anchor === v.id && at === 0;
        const fade = matched ? 1 : clamp((time - at) / 0.18);
        const sample = sampleKeys(initial, v.keyframes ?? [], time);
        el.setAttribute("transform", `translate(${sample.x} ${sample.y}) rotate(${sample.rotation}) scale(${sample.scale})`);
        el.style.opacity = String(sample.opacity * fade);
        animate(p, time - at);
      };
    });
    const camera = element.querySelector("[data-visual-camera]");
    return (t) => {
      draw.forEach((fn) => fn(t));
      if (camera && scene.visualCamera?.length) {
        const { x, y, zoom } = sampleKeys({ x: 500, y: 450, zoom: 1 }, scene.visualCamera, t);
        camera.setAttribute("transform", `matrix(${zoom} 0 0 ${zoom} ${500 - x * zoom} ${450 - y * zoom})`);
      }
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
  function sampleActor(actor, stairs, t) {
    const at = Math.max(0, t - (actor.delay ?? 0));
    const result = actor.motion === "climb" ? motions.climb(actor, stairs, t) : motions[actor.motion](actor, at);
    return {
      position: { ...actor, x: result.x ?? actor.x, y: (result.y ?? actor.y) + (result.yOffset ?? 0) * actor.scale },
      pose: result.pose,
      airborne: -(result.yOffset ?? 0)
    };
  }

  // src/timeline.js
  function actorSampler(scene) {
    const entries = [{ start: 0, actor: scene.actor }];
    for (const cue of scene.direction?.actions ?? []) {
      const previous = entries.at(-1);
      const frame = sampleActor(previous.actor, scene.stairs, cue.at - previous.start);
      entries.push({ start: cue.at, blend: cue.blend ?? 0.18, prior: frame, actor: {
        ...previous.actor,
        x: frame.position.x,
        motion: cue.motion,
        delay: 0,
        facing: cue.facing ?? previous.actor.facing
      } });
    }
    return (time) => {
      const entry = entries.findLast((entry2) => entry2.start <= time) ?? entries[0];
      const elapsed = Math.max(0, time - entry.start);
      const frame = sampleActor(entry.actor, scene.stairs, elapsed);
      if (!entry.prior || elapsed >= entry.blend || entry.actor.facing !== entry.prior.position.facing) return frame;
      const amount = smooth(elapsed / entry.blend);
      return {
        ...frame,
        pose: blendPose(entry.prior.pose, frame.pose, amount),
        position: {
          ...frame.position,
          x: mix(entry.prior.position.x, frame.position.x, amount),
          y: mix(entry.prior.position.y, frame.position.y, amount)
        },
        airborne: mix(entry.prior.airborne, frame.airborne, amount)
      };
    };
  }
  function updateScene(element, scene) {
    const actors = [...scene.actor ? [scene.actor] : [], ...scene.actors ?? []];
    const drawPerformers = [...element.querySelectorAll("[data-performer]")].map((node, i) => {
      const sample = actorSampler({ ...scene, actor: actors[i], direction: i === 0 && scene.actor ? scene.direction : void 0 });
      const drawActor = bindCharacter(node.querySelector("[data-actor]"));
      const drawShadow = bindShadow(node.querySelector("[data-actor-shadow]"));
      return (time) => {
        const frame = sample(time);
        drawActor(frame.position, frame.pose);
        drawShadow(frame);
      };
    });
    const drawVisuals = bindVisuals(element, scene);
    const camera = element.querySelector("[data-camera]");
    const keys = scene.camera.keyframes?.length ? [...scene.camera.keyframes] : null;
    if (keys && keys.at(-1).at < scene.duration) keys.push({ at: scene.duration, ...scene.camera.to });
    const drawCounter = scene.counter && bindCounter(element.querySelector("[data-counter]"), scene.counter);
    const drawChart = scene.chart && bindGrowth(element.querySelector("[data-growth]"), scene.chart);
    const dust = element.querySelector(".particles");
    return (time) => {
      drawPerformers.forEach((draw) => draw(time));
      drawVisuals(time);
      if (keys) {
        const { x, y, zoom } = sampleKeys(scene.camera.from, keys, time);
        camera.setAttribute("transform", `matrix(${zoom} 0 0 ${zoom} ${540 - x * zoom} ${960 - y * zoom})`);
      }
      drawCounter?.(time);
      drawChart?.(time);
      if (dust) {
        dust.setAttribute("transform", `translate(${Math.sin(time * 0.49) * 13} ${-time * 5})`);
      }
    };
  }
  function addEntrances(timeline, element, scene, start) {
    if (scene.title.length) titleEntrance(timeline, element, start + Math.min(0.64, scene.duration * 0.22), scene.direction?.textAnimation);
    const performers = element.querySelectorAll(".actor-enter");
    if (performers.length) timeline.from(performers, {
      opacity: 0,
      duration: 0.37,
      ease: "sine.out"
    }, start + 0.1);
    const spot = element.querySelector(".spotlight");
    if (spot) {
      timeline.from(spot, { opacity: 0.55, duration: 0.76, ease: "power2.out" }, start + 0.12);
    }
    const dust = element.querySelector(".particles");
    if (dust) {
      timeline.from(dust, { opacity: 0, duration: 1.24, ease: "sine.in" }, start + 0.18);
    }
    const symbols = element.querySelectorAll(".reject-symbol");
    if (symbols.length) {
      timeline.from(symbols, {
        opacity: 0,
        scale: 0.66,
        duration: 0.38,
        ease: "back.out(1.3)",
        stagger: { amount: 0.72 }
      }, start + 0.51);
    }
    const badge = element.querySelector(".achievement");
    if (badge) {
      timeline.from(badge, {
        opacity: 0,
        scale: 0.94,
        duration: 0.92,
        ease: "power2.out"
      }, start + Math.min(1.19, scene.duration * 0.44));
    }
  }
  function populateTimeline(timeline, root, story) {
    const veil = root.querySelector(".transition-veil");
    const elements = new Map([...root.querySelectorAll("[data-scene]")].map((element) => [element.dataset.scene, element]));
    let at = 0;
    let previous = null;
    for (const scene of story.scenes) {
      const element = elements.get(scene.id);
      const draw = updateScene(element, scene);
      let time = 0;
      const elapsed = {
        get time() {
          return time;
        },
        set time(value) {
          time = value;
          draw(value);
        }
      };
      draw(0);
      if (previous) {
        const transition = scene.direction?.transition ?? story.transition;
        if (["dissolve", "match"].includes(transition.type)) {
          timeline.fromTo(element, { opacity: 0 }, {
            opacity: 1,
            duration: transition.duration,
            ease: "sine.inOut",
            immediateRender: false
          }, at - transition.duration / 2);
          timeline.set(previous, { opacity: 0 }, at + transition.duration / 2);
        } else {
          timeline.set(veil, { backgroundColor: transition.type === "flash" ? "#fff" : "#080808" }, at - transition.duration / 2);
          dipTransition(timeline, veil, element, previous, at, transition.duration);
        }
      }
      timeline.fromTo(elapsed, { time: 0 }, {
        time: scene.duration,
        duration: scene.duration,
        ease: "none",
        immediateRender: false
      }, at);
      if (!scene.camera.keyframes?.length) animateCamera(
        timeline,
        element.querySelector("[data-camera]"),
        scene.camera,
        at,
        scene.duration,
        scene.direction?.cameraEase ?? (scene.actor?.motion === "climb" ? "none" : "sine.inOut")
      );
      addEntrances(timeline, element, scene, at);
      at += scene.duration;
      previous = element;
    }
  }
  return __toCommonJS(timeline_exports);
})();
