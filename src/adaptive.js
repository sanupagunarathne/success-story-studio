import { colors } from "./components.js";
import { motions } from "./motion.js";
import { componentTypes, propTypes } from "./registry.js";

export const structures = Object.freeze([
  "chronological", "reverse-timeline", "failure-to-success", "current-event-to-history",
  "mystery-revelation", "comparison", "turning-point", "hidden-facts", "milestones", "cause-and-effect", "problem-breakthrough",
]);
const transitions = ["dip", "flash", "dissolve", "match"];
const accents = Object.keys(colors);
const eases = ["none","sine.inOut","power2.inOut","power3.out"];
const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
function demand(ok, path, message) {
  if (!ok) throw Object.assign(new Error(`${path}: ${message}`), { code: "INVALID_STORY", field: path });
}
const isText = (value) => typeof value === "string" && !!value.trim() && value.length <= 20000;
const range = (value, low, high) => Number.isFinite(value) && value >= low && value <= high;

function list(value, max, path) {
  demand(Array.isArray(value) && value.length <= max, path, `expected an array of up to ${max} entries`);
  return value;
}
function mode(value, allowed, path) {
  demand(allowed.includes(value), path, `expected one of ${allowed.join(", ")}`);
}
function transition(value, path) {
  demand(isObject(value) && range(value.duration, .16, 1.5), path, "expected a duration from .16 to 1.5 seconds");
  mode(value.type ?? "dip", transitions, path + ".type");
  return value;
}

export function validateDirection(scene, path) {
  const d = scene.direction;
  for (const [key, rules] of Object.entries({
    placement: ["lower","upper","middle"], align: ["left","center","right"], textAnimation: ["rise","fade","slide"],
    cameraEase: eases,
  })) mode(d[key], rules, `${path}.direction.${key}`);
  demand(range(d.shadow,0,1), path + ".direction.shadow", "expected opacity from 0 to 1");
  if (d.transition) transition(d.transition, path + ".transition");
  demand(!d.actions.length || scene.actor,path+".actions","requires a primary actor");
  let previous = -1;
  for (const [i,cue] of d.actions.entries()) {
    const field = `${path}.actions[${i}]`;
    demand(isObject(cue) && range(cue.at,0,scene.duration-.1) && cue.at > previous, field, "expected an increasing scene-local time");
    mode(cue.motion, Object.keys(motions).filter((key) => key !== "climb"), field + ".motion");
    demand(cue.blend === undefined || range(cue.blend,0,.8), field + ".blend", "expected 0–0.8 seconds");
    demand(cue.facing === undefined || [-1,1].includes(cue.facing), field + ".facing", "expected 1 or -1");
    previous = cue.at;
  }
  demand(!d.actions.length || scene.actor?.motion !== "climb", path + ".actions", "use a dedicated staircase shot for climb");
  for (const [i,prop] of d.props.entries()) {
    const field = `${path}.props[${i}]`;
    demand(isObject(prop) && propTypes.includes(prop.type), field, "unknown prop type");
    demand(range(prop.x,-350,1430) && range(prop.y,200,1500) && range(prop.scale ?? 1,.1,5), field, "invalid prop geometry");
    mode(prop.accent ?? "black", accents, field + ".accent");
  }
}

function url(value) {
  try { return ["https:","http:"].includes(new URL(value).protocol); } catch { return false; }
}
function date(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}
function researchConfig(value, illustrative) {
  demand(isObject(value), "research", "expected a research record");
  for (const key of ["trendingTopic","subjectName","currentEvent","contentCategory"]) {
    demand(isText(value[key]), `research.${key}`, "expected supplied research text");
  }
  demand(date(value.eventDate) && date(value.researchedAt), "research", "expected valid event and research timestamps");
  demand(range(value.popularityScore,0,100), "research.popularityScore", "expected a score from 0 to 100");
  const sources = list(value.sourceUrls ?? [], 100, "research.sourceUrls");
  demand(sources.every(url) && (illustrative || sources.length > 0), "research.sourceUrls", "expected HTTP(S) source URLs");
  const facts = list(value.facts ?? [], 120, "research.facts");
  for (const [i,fact] of facts.entries()) {
    demand(isObject(fact) && /^[a-z][a-z0-9-]{0,70}$/.test(fact.id) && isText(fact.text), `research.facts[${i}]`, "expected a fact ID and text");
    demand((illustrative || fact.verified === true) && (illustrative || sources.includes(fact.sourceUrl)), `research.facts[${i}]`, "expected a verified fact and a URL from sourceUrls");
    demand(fact.date === undefined || date(fact.date), `research.facts[${i}].date`, "expected a date");
  }
  demand(new Set(facts.map(fact=>fact.id)).size === facts.length, "research.facts", "fact IDs must be unique");
  return { ...value, facts, sourceUrls: sources };
}
function audioConfig(audio, duration, narration) {
  const entries = list(audio ?? [], 120, "audio");
  return entries.map((entry,i) => {
    const path = `audio[${i}]`;
    demand(isObject(entry),path,"expected a media entry");
    mode(entry.kind,["narration","music","sfx"],path+".kind");
    demand(typeof entry.file === "string" && entry.file.length <= 256 && /^[a-zA-Z0-9_./ -]+\.(wav|mp3|m4a|ogg|flac)$/i.test(entry.file)
      && !entry.file.startsWith("/") && !entry.file.split("/").some(part=>["",".",".."].includes(part)),path+".file","expected a relative local audio path");
    demand(range(entry.start,0,duration) && range(entry.duration,.04,duration-entry.start+1e-8),path,"audio must fit within the story");
    demand(range(entry.offset??0,0,86400) && range(entry.volume??1,0,1),path,"invalid media offset or volume");
    if (entry.kind === "narration") {
      const cue = narration.find(cue=>cue.id === entry.cueId);
      demand(cue && Math.abs(cue.start-entry.start)<1e-7 && Math.abs(cue.duration-entry.duration)<1e-7,path,"expected cueId and matching narration timing");
    }
    return { ...entry, offset:entry.offset??0, volume:entry.volume??(entry.kind==="music"?.2:1) };
  });
}

export function normalizeAdaptive(story) {
  demand(isText(story.subject) && isText(story.category) && isText(story.hook),"story","subject, category and hook are required");
  mode(story.structure, structures, "structure");
  demand(Number.isInteger(story.seed) && range(story.seed,0,4294967295),"seed","expected an unsigned 32-bit integer");
  demand(story.illustrative === undefined || typeof story.illustrative==="boolean","illustrative","expected a boolean");
  const research = researchConfig(story.research, story.illustrative === true);
  demand(research.subjectName===story.subject && research.contentCategory===story.category,"research","subject and category must match the storyboard");
  const history = list(story.history ?? [],1000,"history");
  demand(history.every(isObject),"history","expected previous generation records");
  const ids = new Set(research.facts.map(fact=>fact.id));
  const scenes = list(story.scenes,60,"scenes").map((scene,i)=>{
    const path = `scenes[${i}]`;
    demand(isObject(scene),path,"expected a scene");
    const slots = {};
    for (const [j,component] of list(scene.components ?? [],componentTypes.length,path+".components").entries()) {
      demand(isObject(component) && componentTypes.includes(component.type) && component.value !== undefined,path+`.components[${j}]`,"unknown component or missing value");
      demand(!Object.hasOwn(slots,component.type) && scene[component.type]===undefined,path+".components","duplicate component");
      slots[component.type] = component.value;
    }
    const references = list(scene.factIds ?? [],30,path+".factIds");
    demand(references.every(id=>ids.has(id)),path+".factIds","expected IDs from supplied research");
    const particle = slots.particles ?? scene.particles;
    if (particle) slots.particles = { seed:(story.seed + Math.imul(i+1,2654435761))>>>0, ...particle };
    return {
      ...scene, ...slots, factIds:references, stage:scene.environment ?? scene.stage ?? "abstract",
      title:scene.title ?? (i===0 ? story.hookLines : undefined) ?? [],
      camera:scene.camera ?? {from:{x:540,y:960,zoom:1},to:{x:540,y:960,zoom:1}},
      direction: {
        seed:(story.seed + Math.imul(i+1,2654435761))>>>0,
        placement:scene.text?.placement ?? "lower", align:scene.text?.align ?? "left",
        textAnimation:scene.text?.animation ?? "rise", shadow:scene.shadow ?? 1,
        cameraEase:scene.camera?.ease ?? "sine.inOut", transition:scene.transition,
        props:list(scene.props ?? [],30,path+".props"), actions:list(scene.actions ?? [],30,path+".actions"),
      },
    };
  });
  demand(scenes.length && scenes.every(scene=>range(scene.duration,2,180)),"scenes","expected scenes with valid durations");
  const duration = scenes.reduce((sum,scene)=>sum+scene.duration,0);
  const narration = list(story.narration ?? [],120,"narration").map((cue,i)=>{
    const path = `narration[${i}]`;
    demand(isObject(cue) && /^[a-z][a-z0-9-]{0,45}$/.test(cue.id) && isText(cue.text),path,"expected ID and script text");
    demand(range(cue.start,0,duration) && range(cue.duration,.1,duration-cue.start+1e-8),path,"cue must fit within the story");
    const refs = list(cue.factIds ?? [],30,path+".factIds");
    demand(refs.every(id=>ids.has(id)) && (story.illustrative || refs.length),path+".factIds","link narration to supplied facts");
    let wordEnd=cue.start;
    for(const [i,word] of list(cue.words??[],1500,path+".words").entries()){
      demand(isObject(word)&&isText(word.text)&&range(word.start,wordEnd,cue.start+cue.duration)&&
        range(word.end,word.start,cue.start+cue.duration),path+`.words[${i}]`,"expected ordered absolute word times within the cue");
      wordEnd=word.end;
    }
    return { ...cue, factIds:refs };
  }).sort((a,b)=>a.start-b.start);
  demand(new Set(narration.map(cue=>cue.id)).size === narration.length && narration.every((cue,i)=>!i || cue.start>=narration[i-1].start+narration[i-1].duration-1e-7),"narration","cue IDs must be unique and times cannot overlap");
  if (story.publishingPlatform !== undefined) demand(isText(story.publishingPlatform),"publishingPlatform","expected a platform name");
  const defaultTransition = transition(story.transition ?? {type:"dip",duration:.52},"transition");
  return { ...story, transition:defaultTransition, research, history, scenes, narration, audio:audioConfig(story.audio,duration,narration) };
}
