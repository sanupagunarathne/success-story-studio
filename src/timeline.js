import { bindVisuals, sampleKeys } from "./visuals.js";
import { bindCharacter, blendPose, mix, smooth } from "./character.js";
import { animateCamera, bindCounter, bindGrowth, bindShadow, dipTransition, titleEntrance } from "./components.js";
import { sampleActor } from "./motion.js";

function actorSampler(scene) {
  const entries = [{ start:0, actor:scene.actor }];
  for (const cue of scene.direction?.actions ?? []) {
    const previous = entries.at(-1);
    const frame = sampleActor(previous.actor, scene.stairs, cue.at-previous.start);
    entries.push({ start:cue.at, blend:cue.blend ?? .18, prior:frame, actor:{
      ...previous.actor, x:frame.position.x, motion:cue.motion, delay:0,
      facing:cue.facing ?? previous.actor.facing,
    } });
  }
  return (time) => {
    const entry = entries.findLast(entry=>entry.start<=time) ?? entries[0];
    const elapsed = Math.max(0,time-entry.start);
    const frame = sampleActor(entry.actor,scene.stairs,elapsed);
    if (!entry.prior || elapsed>=entry.blend || entry.actor.facing!==entry.prior.position.facing) return frame;
    const amount = smooth(elapsed/entry.blend);
    return { ...frame, pose:blendPose(entry.prior.pose,frame.pose,amount),
      position:{ ...frame.position, x:mix(entry.prior.position.x,frame.position.x,amount),
        y:mix(entry.prior.position.y,frame.position.y,amount) },
      airborne:mix(entry.prior.airborne,frame.airborne,amount) };
  };
}

function updateScene(element, scene) {
  const actors=[...(scene.actor?[scene.actor]:[]),...(scene.actors??[])];
  const drawPerformers=[...element.querySelectorAll("[data-performer]")].map((node,i)=>{
    const sample=actorSampler({...scene,actor:actors[i],direction:i===0&&scene.actor?scene.direction:undefined});
    const drawActor=bindCharacter(node.querySelector("[data-actor]"));
    const drawShadow=bindShadow(node.querySelector("[data-actor-shadow]"));
    return time=>{
      const frame=sample(time);
      drawActor(frame.position,frame.pose);
      drawShadow(frame);
    };
  });
  const drawVisuals=bindVisuals(element,scene);
  const camera=element.querySelector("[data-camera]");
  const keys=scene.camera.keyframes?.length ? [...scene.camera.keyframes] : null;
  if(keys && keys.at(-1).at<scene.duration) keys.push({at:scene.duration,...scene.camera.to});
  const drawCounter = scene.counter && bindCounter(element.querySelector("[data-counter]"), scene.counter);
  const drawChart = scene.chart && bindGrowth(element.querySelector("[data-growth]"), scene.chart);
  const dust = element.querySelector(".particles");
  return (time) => {
    drawPerformers.forEach(draw=>draw(time));
    drawVisuals(time);
    if(keys){
      const {x,y,zoom}=sampleKeys(scene.camera.from,keys,time);
      camera.setAttribute("transform",`matrix(${zoom} 0 0 ${zoom} ${540-x*zoom} ${960-y*zoom})`);
    }
    drawCounter?.(time);
    drawChart?.(time);

    if (dust) {
      dust.setAttribute("transform", `translate(${Math.sin(time * .49) * 13} ${-time * 5})`);
    }
  };
}

function addEntrances(timeline, element, scene, start) {
  if(scene.title.length) titleEntrance(timeline, element, start + Math.min(0.64, scene.duration * 0.22), scene.direction?.textAnimation);
  const performers=element.querySelectorAll(".actor-enter");
  if(performers.length) timeline.from(performers, {
    opacity: 0, duration: 0.37, ease: "sine.out",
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
      opacity: 0, scale: 0.66, duration: 0.38, ease: "back.out(1.3)", stagger: { amount: 0.72 },
    }, start + 0.51);
  }
  const badge = element.querySelector(".achievement");
  if (badge) {
    timeline.from(badge, {
      opacity: 0, scale: 0.94, duration: 0.92, ease: "power2.out",
    }, start + Math.min(1.19, scene.duration * 0.44));
  }
}

export function populateTimeline(timeline, root, story) {
  const veil = root.querySelector(".transition-veil");
  const elements = new Map([...root.querySelectorAll("[data-scene]")].map((element) => [element.dataset.scene, element]));
  let at = 0;
  let previous = null;
  for (const scene of story.scenes) {
    const element = elements.get(scene.id);
    const draw = updateScene(element, scene);
    let time = 0;
    const elapsed = {
      get time() { return time; },
      set time(value) {
        time = value;
        draw(value);
      },
    };
    draw(0);

    if (previous) {
      const transition = scene.direction?.transition ?? story.transition;
      if (["dissolve","match"].includes(transition.type)) {
        timeline.fromTo(element, { opacity:0 }, { opacity:1, duration:transition.duration,
          ease:"sine.inOut", immediateRender:false }, at - transition.duration / 2);
        timeline.set(previous, {opacity:0}, at + transition.duration / 2);
      } else {
        timeline.set(veil, {backgroundColor:transition.type === "flash" ? "#fff" : "#080808"}, at-transition.duration/2);
        dipTransition(timeline, veil, element, previous, at, transition.duration);
      }
    }
    // Tween a local clock. Everything driven by it is a pure function of
    // elapsed time and can be drawn from a cold or out-of-order seek.
    timeline.fromTo(elapsed, { time: 0 }, {
      time: scene.duration, duration: scene.duration, ease: "none", immediateRender: false,
    }, at);
    if(!scene.camera.keyframes?.length) animateCamera(timeline, element.querySelector("[data-camera]"), scene.camera, at, scene.duration,
      scene.direction?.cameraEase ?? (scene.actor?.motion === "climb" ? "none" : "sine.inOut"));
    addEntrances(timeline, element, scene, at);
    at += scene.duration;
    previous = element;
  }
}
