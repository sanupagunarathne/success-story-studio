import { blendPose, clamp, createPose, mix, smooth } from "./character.js";

const tau = Math.PI * 2;
const point = (x, y, angle = 0) => ({ x, y, angle });
const idle = (t) => {
  const breath = Math.sin(t * tau / 3.3);
  return createPose({
    hipX: 2 * Math.sin(t * 1.13), hipY: -109 - breath * 1.6,
    lean: 1.6 * breath, tilt: 0.08 * breath, breath: 1.2 * breath,
    hands: [point(-28 - breath * 2, -79), point(29 + breath * 2, -74)],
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
    const lift = Math.sin(Math.PI * swing);
    return point(
      (contact + stance / 2 + smooth(swing) - cycle) * stride,
      -6 - lift * (running ? 37 : 21),
      lift * (running ? -0.32 : -0.21),
    );
  };
  const sway = Math.sin(cycle * tau);
  const lift = running ? Math.max(0, -Math.cos(cycle * tau * 2)) * 10 : 2 * Math.cos(cycle * tau * 2);
  const hipY = (running ? -89 : -94) - lift;
  return {
    x: actor.x + t * velocity * actor.scale * actor.facing,
    y: actor.y,
    pose: createPose({
      hipY, front: 0, lean: running ? 21 : 7, tilt: running ? 0.15 : 0.08, spread: 5,
      feet: [foot(0), foot(0.5)],
      hands: [
        point(-sway * (running ? 43 : 24) + 4, hipY - (running ? 36 : 4)),
        point(sway * (running ? 43 : 24) + 7, hipY - (running ? 31 : 1)),
      ],
    }),
  };
}

const seated = (t, working) => {
  const typing = working ? Math.sin(t * 19) * 2 : 0;
  return createPose({
    hipY: -51, hipX: -21, front: 0, tilt: working ? 0.20 : 0.07, lean: working ? 17 : 2, spread: 6,
    feet: [point(29, -6), point(47, -6)],
    hands: working
      ? [point(55, -89 + typing), point(68, -90 - typing)]
      : [point(15, -55), point(30, -57)],
    breath: Math.sin(t * 1.8) * 1.2,
  });
};

function climb(actor, stairs, t) {
  const { x, y, run, rise, steps } = stairs;
  const contacts = [
    point(actor.x - 34, y), point(actor.x + 27, y), point(x - run * 0.23, y),
    ...Array.from({ length: steps }, (_, i) => point(x + run * (i + 0.45), y - rise * (i + 1))),
    point(x + run * (steps + 0.38), y - rise * steps),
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
    -0.28 * lift,
  );
  const position = point(mix((back.x + planted.x) / 2, (planted.x + ahead.x) / 2, p),
    mix((back.y + planted.y) / 2, (planted.y + ahead.y) / 2, smooth(p)));
  const toLocal = (foot) => point((foot.x - position.x) / actor.scale, (foot.y - position.y) / actor.scale - 6, foot.angle);
  const feet = index % 2 ? [planted, swing] : [swing, planted];
  const load = Math.cos(Math.PI * p * 2);
  const arms = Math.cos(Math.PI * phase);
  const settling = smooth((phase - (contacts.length - 2 - 0.8)) / 0.8);
  return {
    ...position,
    pose: createPose({
      hipY: -97 - 2.5 * load, front: 0, lean: mix(back.y === ahead.y ? 8 : 13, 2, settling),
      tilt: mix(0.06 - (back.y - ahead.y) / 220, 0, settling), spread: 5,
      feet: feet.map(toLocal),
      hands: [
        point(-5 + arms * 34 * (1 - settling), -87 - 8 * arms),
        point(13 - arms * 37 * (1 - settling), -90 + 8 * arms),
      ],
    }),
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
      hipY: -107 + 24 * loading + 16 * landing, hipX: sway, lean: 9 * loading - 4 * opening,
      tilt: 0.35 * loading - 0.20 * opening, spread: 11,
      feet: [point(-36, -6, 0.08), point(35, -6, -0.05)],
      hands: [
        point(mix(-39 - 7 * loading, -66 + 5 * settle, opening), mix(-97, -221 + 11 * settle + sway, opening)),
        point(mix(35, 72 - 2 * settle, opening), mix(-99, -216 + 9 * settle - sway, opening)),
      ],
      breath: Math.sin(t * 2.4) * 1.1,
    }),
  };
}

function gesture(t, end, duration=.7) {
  return {pose:blendPose(idle(t),createPose({...end,breath:Math.sin(t*2)*1}),smooth(t/duration))};
}
function jump(t) {
  const flight=clamp((t-.34)/.72);
  const height=4*flight*(1-flight)*53;
  const flex=smooth(t/.20)*(1-smooth((t-.22)/.12))+.63*(smooth((t-1.00)/.15)*(1-smooth((t-1.19)/.22)));
  return {yOffset:-height,pose:createPose({hipY:-103+flex*22,lean:9*flex,
    hands:[point(-29,-86-86*height/53),point(33,-87-79*height/53)]})};
}
export const motions = {
  breathe: (_actor,t) => ({pose:idle(t)}),
  "stand-up": (_actor,t) => ({pose:blendPose(seated(0,false),idle(t),smooth(t/.85))}),
  type: (_actor,t) => ({pose:seated(t,true)}),
  jump: (_actor,t) => jump(t),
  push: (_actor,t) => gesture(t,{hipX:9,lean:22,hands:[point(79,-118),point(91,-133)]}),
  pull: (_actor,t) => gesture(t,{hipX:-12,lean:-12,hands:[point(37,-111),point(44,-120)]}),
  carry: (actor,t) => {
    const sample=gait(actor,t,false);
    return {...sample,pose:{...sample.pose,hands:[point(36,-105),point(45,-115)]}};
  },
  "open-door": (_actor,t) => gesture(t,{lean:13,hands:[point(8,-84),point(73-38*smooth((t-.45)/.6),-117)]},.45),
  greet: (_actor,t) => gesture(t,{lean:6,hands:[point(0,-85),point(69,-148+6*Math.sin(t*8))]}),
  idle: (_actor, t) => ({ pose: idle(t) }),
  walk: (actor, t) => gait(actor, t, false),
  run: (actor, t) => gait(actor, t, true),
  sit: (_actor, t) => ({ pose: seated(t, false) }),
  think: (_actor, t) => ({
    pose: blendPose(idle(t), createPose({
      hipX: -4, lean: 7, tilt: 0.21 + Math.sin(t * 1.5) * 0.05,
      hands: [point(11, -111), point(22, -168)],
    }), smooth(t / 0.55)),
  }),
  work: (_actor, t) => ({ pose: seated(t, true) }),
  climb: climb,
  disappointment: (_actor, t) => ({
    pose: blendPose(idle(t), createPose({
      hipX: 3, hipY: -104, lean: 12, tilt: 0.64,
      hands: [point(-26, -75), point(37, -73)],
      breath: Math.sin(t * 2) * 0.8,
    }), smooth(t / 0.76) * (1 - 0.48 * smooth((t - 1.52) / 0.95))),
  }),
  celebration: (_actor, t) => celebrate(t),
  point: (_actor, t) => ({
    pose: blendPose(idle(t), createPose({
      lean: 8, tilt: 0.15, hands: [point(-30, -94), point(98, -159 + Math.sin(t * 2) * 2)],
    }), smooth(t / 0.45)),
  }),
};

export function sampleActor(actor, stairs, t) {
  const at = Math.max(0, t - (actor.delay ?? 0));
  const result = actor.motion === "climb" ? motions.climb(actor, stairs, t) : motions[actor.motion](actor, at);
  return {
    position: { ...actor, x: result.x ?? actor.x, y: (result.y ?? actor.y) + (result.yOffset ?? 0) * actor.scale },
    pose: result.pose,
    airborne: -(result.yOffset ?? 0),
  };
}
