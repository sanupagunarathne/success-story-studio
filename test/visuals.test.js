import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateStory } from "../src/story.js";
import { chartArt } from "../src/visual-data.js";
import { sampleKeys } from "../src/visuals.js";
import { motions, sampleActor } from "../src/motion.js";
import { solvePose, limb } from "../src/character.js";

const demo=async name=>JSON.parse(await readFile(new URL("../scenes/visual/"+name+".json",import.meta.url),"utf8")).storyboard;
test("all visual storyboards validate and the 30-second demo spends most time off-character",async()=>{
  for(const name of ["visual-storytelling-demo","relay-rewind","cache-breakthrough"]){
    const story=validateStory(await demo(name));
    assert.ok(story.scenes.some(s=>!s.actor));
  }
  const {scenes}=validateStory(await demo("visual-storytelling-demo"));
  assert.equal(scenes.reduce((sum,s)=>sum+s.duration,0),30);
  assert.ok(scenes.reduce((sum,s)=>sum+(!s.actor&&!s.actors?.length?s.duration:0),0)>15);
  assert.equal(scenes[1].actors.length,1);
});
test("mismatched anchors and invalid data or registry parameters fail early",async()=>{
  const raw=await demo("visual-storytelling-demo");
  raw.scenes[2].transition.anchor="missing";
  assert.throws(()=>validateStory(raw),{field:"scenes[2].transition.anchor"});
  raw.scenes[2].transition.anchor="idea-anchor";
  raw.scenes[4].visuals[0].max=50;
  assert.throws(()=>validateStory(raw),/axis must cover/);
  raw.scenes[4].visuals[0].max=120;
  raw.scenes[4].visuals[0].execute="arbitrary";
  assert.throws(()=>validateStory(raw),/unsupported component parameter/);
});
test("out-of-order sampling is stable and bar lengths use the real zero baseline",()=>{
  const keys=[{at:1,x:20,ease:"linear"},{at:3,x:60,ease:"linear"}];
  const sample=t=>sampleKeys({x:0,y:300},keys,t);
  const first=sample(.5);
  sample(3);
  assert.deepEqual(sample(.5),first);
  assert.deepEqual(first,{x:10,y:300});
  const chart=chartArt({mode:"bar",values:[-5,10],labels:["A","B"],min:-10,max:10});
  assert.match(chart,/data-bar="114" data-base="0"/);
  assert.match(chart,/data-bar="-228" data-base="0"/);
});
test("every pose keeps fixed limb lengths and supports cold seeks",()=>{
  const actor={x:100,y:1100,facing:1,scale:1,travel:4};
  const stairs={x:250,y:1100,run:44,rise:24,steps:5};
  for(const motion of Object.keys(motions)){
    const frame=t=>sampleActor({...actor,motion},stairs,t);
    const start=frame(.43);
    const geometry=solvePose(frame(1.1).pose);
    frame(3);
    assert.deepEqual(frame(.43),start);
    for(const [chains,lengths] of [[geometry.arms,[limb.upperArm,limb.forearm]],[geometry.legs,[limb.thigh,limb.shin]]]){
      for(const chain of chains) lengths.forEach((length,i)=>{
        assert.ok(Math.abs(Math.hypot(chain[i+1].x-chain[i].x,chain[i+1].y-chain[i].y)-length)<1e-6,motion);
      });
    }
  }
});
