import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { structures } from "../src/adaptive.js";
import { planStory } from "../src/planner.js";
import { environmentMarkup, environments } from "../src/registry.js";
import { validateStory } from "../src/story.js";

const fixture = async (name) => JSON.parse(await readFile(new URL("../scenes/"+name+".json",import.meta.url),"utf8"));

test("original storyboard retains its stage, motions, and timing", async () => {
  const story = validateStory(await fixture("stickman-demo"));
  assert.deepEqual(story.scenes.map(scene=>[scene.stage,scene.actor.motion,scene.duration]),[
    ["theater","disappointment",5],["concrete","climb",5],["summit","celebration",5],
  ]);
});

test("all available planners retain supplied fact text and attach provenance in narration", async () => {
  const {brief} = await fixture("adaptive/technology");
  for (const structure of structures) {
    const story=validateStory(planStory({...brief,structure}));
    assert.equal(story.structure,structure);
    assert.equal(story.scenes.length,brief.research.facts.length);
    for (const cue of story.narration) {
      assert.equal(cue.text,brief.research.facts.find(fact=>fact.id===cue.factIds[0]).text);
    }
  }
  delete brief.structure;
  assert.equal(planStory(brief).structure,"current-event-to-history");
  assert.notEqual(planStory({...brief,history:[{structure:"current-event-to-history"}]}).structure,"current-event-to-history");
  assert.deepEqual(planStory(brief),planStory(brief));
});

test("v2 checks sources, local audio, cue order, and registered props", async () => {
  const {storyboard} = await fixture("adaptive/sports");
  assert.equal(validateStory(storyboard).scenes[1].direction.transition.type,"dissolve");
  const bad=structuredClone(storyboard);
  bad.audio[0].file="../private.wav";
  assert.throws(()=>validateStory(bad),{field:"audio[0].file"});
  const unverified={...storyboard,illustrative:false};
  assert.throws(()=>validateStory(unverified),{field:"research.sourceUrls"});
  const unknown=structuredClone(storyboard);
  unknown.scenes[0].props[0].type="unknown";
  assert.throws(()=>validateStory(unknown),{field:"scenes[0].props[0]"});
  const overlapping=structuredClone(storyboard);
  overlapping.narration[1].start=.5;
  assert.throws(()=>validateStory(overlapping),{field:"narration"});
});

test("all eight environments have distinct reproducible seed variation", () => {
  assert.equal(environments.length,8);
  const render=env=>environmentMarkup("example",env,17,1100);
  assert.equal(new Set(environments.map(render)).size,8);
  assert.equal(render("stadium"),render("stadium"));
  assert.notEqual(render("stadium"),environmentMarkup("example","stadium",18,1100));
});
