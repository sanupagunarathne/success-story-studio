import { validateVisuals, validateKeyframes } from "./visual-schema.js";
import { colors } from "./components.js";
import { environments } from "./registry.js";
import { normalizeAdaptive, validateDirection } from "./adaptive.js";
import { motions } from "./motion.js";

function requireThat(condition, path, expectation) {
  if (!condition) throw Object.assign(new Error(`${path} must be ${expectation}`), { code: "INVALID_STORY", field: path });
}

function object(value, path) {
  requireThat(value !== null && typeof value === "object" && !Array.isArray(value), path, "an object");
}

function number(value, path, min, max, integer = false) {
  requireThat(Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value)),
    path, `${integer ? "an integer" : "a number"} between ${min} and ${max}`);
}

function oneOf(value, allowed, path) {
  requireThat(allowed.includes(value), path, `one of ${allowed.join(", ")}`);
}

function text(value, path, max) {
  requireThat(typeof value === "string" && value.length > 0 && value.length <= max && value === value.trim()
    && !/[\r\n\t]/.test(value), path, `a single line of 1–${max} characters`);
}

function geometry(value, path, ranges) {
  object(value, path);
  for (const [key, [min, max, integer]] of Object.entries(ranges)) {
    number(value[key], `${path}.${key}`, min, max, integer);
  }
}

function optionalNumber(value, key, path, min, max, integer) {
  if (value[key] !== undefined) number(value[key], `${path}.${key}`, min, max, integer);
}

function optionalBoolean(value, key, path) {
  if (value[key] !== undefined) requireThat(typeof value[key] === "boolean", `${path}.${key}`, "true or false");
}

function accent(value, path) {
  oneOf(value, Object.keys(colors), path);
}

function timed(value, path, duration) {
  optionalNumber(value, "start", path, 0, duration);
  optionalNumber(value, "duration", path, 0.1, duration - (value.start ?? 0));
  requireThat((value.start ?? 0) + (value.duration ?? 1.5) <= duration, path, "timed within the scene");
}

function sceneConfig(scene, path, adaptive) {
  object(scene, path);
  requireThat(typeof scene.id === "string" && /^[a-z][a-z0-9-]{0,45}$/.test(scene.id), `${path}.id`, "a lowercase identifier");
  number(scene.duration, `${path}.duration`, 2, 180);
  requireThat(Math.abs(scene.duration * 30 - Math.round(scene.duration * 30)) < 1e-7, `${path}.duration`, "aligned to a 30 FPS frame");
  oneOf(scene.stage, ["theater", "concrete", "summit", "abstract", ...environments], `${path}.stage`);
  requireThat(Array.isArray(scene.title) && scene.title.length >= (adaptive ? 0 : 1) && scene.title.length <= 3, `${path}.title`, "an array of one to three lines");
  scene.title.forEach((line, i) => text(line, `${path}.title[${i}]`, 28));
  accent(scene.accent, `${path}.accent`);

  const extras=scene.actors??[];
  requireThat(Array.isArray(extras)&&extras.length<=5,path+".actors","an array of up to five additional actors");
  requireThat(adaptive||scene.actor,path+".actor","present in legacy scenes");
  requireThat(scene.actor||extras.length||scene.title.length||scene.visuals?.length,path,"visually populated");
  const actors=[...(scene.actor ? [[scene.actor,path+".actor"]] : []),...extras.map((actor,i)=>[actor,`${path}.actors[${i}]`])];
  for(const [actor,actorPath] of actors) {
    geometry(actor, `${actorPath}`, { x: [-350, 1430], y: [250, 1600], scale: [0.4, 3] });
    oneOf(actor.motion, Object.keys(motions), `${actorPath}.motion`);
    if (actor.facing !== undefined) oneOf(actor.facing, [-1, 1], `${actorPath}.facing`);
    optionalNumber(actor, "delay", `${actorPath}`, 0, scene.duration - 0.1);
    optionalNumber(actor, "period", `${actorPath}`, 0.35, 3);
    optionalNumber(actor, "stride", `${actorPath}`, 30, 142);
    optionalNumber(actor, "travel", `${actorPath}`, 0.5, scene.duration - (actor.delay ?? 0));
    optionalNumber(actor,"opacity",actorPath,0,1);
    if(actor.id!==undefined) requireThat(typeof actor.id==="string" && /^[a-z][a-z0-9-]{0,45}$/.test(actor.id),actorPath+".id","a lowercase identifier");
  }
  const actorIds=actors.map(([actor],i)=>actor.id??"actor-"+i);
  requireThat(new Set(actorIds).size===actorIds.length,path+".actors","uniquely identified");
  if(scene.visuals!==undefined) validateVisuals(scene.visuals,scene.duration,path+".visuals");
  if(scene.camera?.keyframes!==undefined) validateKeyframes(scene.camera.keyframes,scene.duration,path+".camera.keyframes",true);
  if(scene.visualCamera!==undefined) validateKeyframes(scene.visualCamera,scene.duration,path+".visualCamera",true);
  if(scene.intent!==undefined) text(scene.intent,path+".intent",350);

  object(scene.camera, `${path}.camera`);
  for (const key of ["from", "to"]) {
    geometry(scene.camera[key], `${path}.camera.${key}`, { x: [-350, 1430], y: [250, 1500], zoom: [0.65, 2.2] });
  }

  if (scene.stairs !== undefined) {
    geometry(scene.stairs, `${path}.stairs`, { x: [80, 960], y: [460, 1500], run: [30, 105], rise: [18, 85], steps: [2, 12, true] });
  }
  for(const [actor,actorPath] of actors.filter(([actor])=>actor.motion==="climb")) {
    requireThat(scene.stairs !== undefined, `${path}.stairs`, "present for climb motion");
    requireThat(actor.facing !== -1, `${actorPath}.facing`, "1 for ascending right");
    requireThat((actor.travel ?? 4.4) + (actor.delay ?? 0.15) <= scene.duration,
      `${actorPath}.travel`, "short enough to complete the climb in the scene");
    requireThat(actor.x + 27 < scene.stairs.x - scene.stairs.run * 0.23,
      `${actorPath}.x`, "far enough before the first step to walk in");
  }

  if (scene.spotlight !== undefined) {
    geometry(scene.spotlight, `${path}.spotlight`, { x: [0, 1080], y: [100, 1600], width: [80, 1600], height: [80, 1600] });
    optionalBoolean(scene.spotlight, "beam", `${path}.spotlight`);
  }
  if (scene.achievement !== undefined) {
    geometry(scene.achievement, `${path}.achievement`, { x: [0, 1080], y: [100, 1600], radius: [30, 460] });
  }
  if (scene.particles !== undefined) {
    geometry(scene.particles, `${path}.particles`, { seed: [0, 4294967295, true], count: [1, 120, true] });
    optionalBoolean(scene.particles, "light", `${path}.particles`);
  }
  if (scene.rejections !== undefined) {
    requireThat(Array.isArray(scene.rejections) && scene.rejections.length <= 20, `${path}.rejections`, "an array of up to 20 marks");
    scene.rejections.forEach((symbol, i) => {
      const symbolPath = `${path}.rejections[${i}]`;
      geometry(symbol, symbolPath, { x: [0, 1080], y: [100, 1600], size: [6, 100] });
      optionalNumber(symbol, "angle", symbolPath, -360, 360);
    });
  }
  if (scene.desk !== undefined) {
    geometry(scene.desk, `${path}.desk`, { x: [-350, 1430], y: [250, 1600] });
    optionalNumber(scene.desk, "scale", `${path}.desk`, 0.4, 3);
    if (scene.desk.accent !== undefined) accent(scene.desk.accent, `${path}.desk.accent`);
  }
  if (scene.counter !== undefined) {
    const entry = scene.counter;
    const key = `${path}.counter`;
    geometry(entry, key, { x: [80, 970], y: [220, 1550], to: [-1e12, 1e12] });
    optionalNumber(entry, "from", key, -1e12, 1e12);
    optionalNumber(entry, "decimals", key, 0, 4, true);
    for (const label of ["prefix", "suffix"]) {
      if (entry[label] !== undefined && entry[label] !== "") {
        requireThat(typeof entry[label] === "string" && entry[label].length <= 12 && !/[\r\n\t]/.test(entry[label]),
          `${key}.${label}`, "a single line up to 12 characters");
      }
    }
    timed(entry, key, scene.duration);
  }
  if (scene.chart !== undefined) {
    const entry = scene.chart;
    const key = `${path}.chart`;
    geometry(entry, key, { x: [40, 990], y: [150, 1500], width: [50, 920], height: [40, 600] });
    requireThat(Array.isArray(entry.values) && entry.values.length >= 2 && entry.values.length <= 80
      && entry.values.every((value) => Number.isFinite(value) && Math.abs(value) <= 1e12), `${key}.values`, "an array of 2–80 finite values");
    if (entry.accent !== undefined) accent(entry.accent, `${key}.accent`);
    timed(entry, key, scene.duration);
  }

  optionalNumber(scene, "ground", path, 500, 1500);
  const { direction, ...fields } = scene;
  if (adaptive) validateDirection(scene, path);
  return { ...fields, ...(adaptive ? { direction } : {}), actor: scene.actor ? { facing:1, ...scene.actor } : null, ...(extras.length ? {actors:extras.map(actor=>({facing:1,...actor}))} : {}) };
}

export function validateStory(story) {
  object(story, "story");
  oneOf(story.version, [1, 2], "version");
  if (story.version === 2) story = normalizeAdaptive(story);
  const transition = story.transition ?? { duration: 0.52 };
  geometry(transition, "transition", { duration: [0.16, 1.5] });
  requireThat(Array.isArray(story.scenes) && story.scenes.length >= 1 && story.scenes.length <= 60,
    "scenes", "an array of 1–60 scenes");
  const scenes = story.scenes.map((scene, i) => sceneConfig(scene, `scenes[${i}]`, story.version === 2));
  requireThat(new Set(scenes.map((scene) => scene.id)).size === scenes.length, "scene IDs", "unique");
  for(const [i,scene] of scenes.entries()) {
    const t=scene.direction?.transition ?? transition;
    if(i && t.type==="match") {
      requireThat(scene.visuals?.some(v=>v.id===t.anchor) && scenes[i-1].visuals?.some(v=>v.id===t.anchor),
        `scenes[${i}].transition.anchor`,"a visual ID present in both scenes");
    }
  }
  return story.version === 1 ? { version: 1, transition, scenes } : { ...story, transition, scenes };
}
