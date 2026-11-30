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
    const jump = 28 * 4 * flight * (1 - flight);
    const landing = smooth((t - 1.24) / 0.14) * (1 - smooth((t - 1.38) / 0.36));
    const settle = smooth((t - 2.15) / 1.3);
    const sway = Math.sin(t * 3.2) * opening * 2;
    return {
      yOffset: -jump,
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
  var motions = {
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
    const sample = actorSampler(scene);
    const drawActor = bindCharacter(element.querySelector("[data-actor]"));
    const drawShadow = bindShadow(element.querySelector("[data-actor-shadow]"));
    const drawCounter = scene.counter && bindCounter(element.querySelector("[data-counter]"), scene.counter);
    const drawChart = scene.chart && bindGrowth(element.querySelector("[data-growth]"), scene.chart);
    const dust = element.querySelector(".particles");
    return (time) => {
      const frame = sample(time);
      drawActor(frame.position, frame.pose);
      drawShadow(frame);
      drawCounter?.(time);
      drawChart?.(time);
      if (dust) {
        dust.setAttribute("transform", `translate(${Math.sin(time * 0.49) * 13} ${-time * 5})`);
      }
    };
  }
  function addEntrances(timeline, element, scene, start) {
    titleEntrance(timeline, element, start + Math.min(0.64, scene.duration * 0.22), scene.direction?.textAnimation);
    timeline.from(element.querySelector(".actor-enter"), {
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
        if (transition.type === "dissolve") {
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
      animateCamera(
        timeline,
        element.querySelector("[data-camera]"),
        scene.camera,
        at,
        scene.duration,
        scene.direction?.cameraEase ?? (scene.actor.motion === "climb" ? "none" : "sine.inOut")
      );
      addEntrances(timeline, element, scene, at);
      at += scene.duration;
      previous = element;
    }
  }
  return __toCommonJS(timeline_exports);
})();
