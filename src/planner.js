import { createHash } from "node:crypto";
import { structures } from "./adaptive.js";
import { environments } from "./registry.js";

// Roles describe editorial purpose. Facts are provided by research upstream.
const roleOrders = {
  "failure-to-success":["setback","practice","pivot","result"],
  "current-event-to-history":["current","origin","practice","result"],
  "mystery-revelation":["question","clue","setback","reveal","result"],
  comparison:["question","before","after","result"],
  "turning-point":["origin","setback","pivot","result"],
  "hidden-facts":["current","clue","reveal","result"],
  "cause-and-effect":["origin","practice","pivot","result"],
  "problem-breakthrough":["question","setback","clue","reveal","result"],
  milestones:["origin","milestone","pivot","result"],
};
export const hash = (text) => createHash("sha256").update(text).digest("hex");
function headline(text) {
  const lines = [];
  for (const word of text.toUpperCase().trim().split(/\s+/).flatMap(word=>word.match(/.{1,24}/gu) ?? [])) {
    const last = lines.at(-1);
    if (last && last.length + word.length < 23) lines[lines.length-1] += " " + word;
    else lines.push(word);
    if (lines.length === 3) break;
  }
  return lines;
}
function invalid(message) {
  throw Object.assign(new Error(message), {code:"INVALID_STORY",field:"research.facts"});
}
export function planStory(input) {
  const { research, history = [], seed = 0 } = input;
  if (!Array.isArray(history) || !Array.isArray(research?.facts) || research.facts.length < 2 || research.facts.length > 60 ||
    research.facts.some(fact=>typeof fact?.text!=="string" || !fact.text.trim() || typeof fact.id!=="string")) {
    invalid("A researched brief needs 2–60 facts with IDs and text.");
  }
  if (history.some(record=>!record || typeof record!=="object")) invalid("History must contain generation records.");
  const facts = [...research.facts];
  const candidates = structures.filter(name=>{
    const roles = roleOrders[name];
    return !roles || facts.filter(fact=>roles.includes(fact.role)).length >= 2;
  });
  const historical = (name) => history.filter(row=>row.structure===name);
  const rank = (name) => {
    const records = historical(name);
    const rates = records.map(row=>row.engagement?.completionRate).filter(rate=>Number.isFinite(rate) && rate>=0 && rate<=1);
    return records.length - (rates.length ? rates.reduce((a,b)=>a+b,0)/rates.length * .5 : 0);
  };
  const rotation = structures.map((_,i)=>structures[(i + ((seed>>>0)%structures.length))%structures.length]);
  const sinceEvent = Date.parse(research.researchedAt) - Date.parse(research.eventDate);
  const isTimely = research.popularityScore >= 70 && sinceEvent >= 0 && sinceEvent <= 14 * 86400000;
  const editorialRank = (name) => rank(name) - (isTimely && name === "current-event-to-history" ? .4 : 0);
  const structure = input.structure ?? candidates.sort((a,b)=>editorialRank(a)-editorialRank(b)||rotation.indexOf(a)-rotation.indexOf(b))[0];
  if (!structures.includes(structure)) invalid("Unknown storytelling structure.");
  const roles = roleOrders[structure];
  const date = (fact) => Date.parse(fact.date ?? "") || 0;
  if (roles) {
    const order = (fact) => roles.includes(fact.role) ? roles.indexOf(fact.role) : roles.length;
    facts.sort((a,b)=>order(a)-order(b) || date(a)-date(b));
  } else {
    facts.sort((a,b)=>(date(a)-date(b))*(structure==="reverse-timeline"?-1:1));
  }
  const category = research.contentCategory;
  const setting = /sport|athlet/i.test(category) ? ["stadium","street","outdoors"]
    : /invent|scien/i.test(category) ? ["workshop","laboratory","factory"] : ["office","street","laboratory"];
  const hook = input.hook ?? (structure==="current-event-to-history" ? research.currentEvent : typeof facts[0].headline==="string" && facts[0].headline.trim() ? facts[0].headline : facts[0].text);
  if (typeof hook !== "string" || !hook.trim()) invalid("Expected a nonempty opening hook.");
  const narration = [];
  let elapsed = 0;
  const scenes = facts.map((fact,i)=>{
    const last = i===facts.length-1;
    const duration = Math.max(3,Math.ceil(fact.text.trim().split(/\s+/).length/2.25 + 1));
    const move = ["think","point","idle","work","celebration","walk","run","sit","disappointment"].includes(fact.motion)
      ? fact.motion : last ? "celebration" : i%2 ? "point" : "think";
    const stage = environments.includes(fact.environment) ? fact.environment : setting[(i + (seed>>>0))%setting.length];
    const lines = headline((i===0 ? hook : typeof fact.headline==="string" && fact.headline.trim() ? fact.headline : fact.text));
    narration.push({id:"voice-"+i, text:fact.text, factIds:[fact.id], start:elapsed+.2, duration:duration-.45});
    elapsed += duration;
    return {id:"beat-"+i,duration,environment:stage,title:lines,accent:last?"gold":i%2?"blue":"grey",
      actor:{motion:move,x: move==="run"||move==="walk" ? 180 : 545,y:1090,scale:1.6,
        ...(move==="run"||move==="walk" ? {period:2,stride:36} : {})},
      camera:{from:{x:525,y:1170,zoom:1},to:{x:i%2?600:530,y:1165,zoom:i%2?1.04:1.14}},
      text:{animation:i%2?"fade":"rise"},factIds:[fact.id],
      ...(move==="work"||move==="sit" ? {components:[{type:"desk",value:{x:545,y:1090,scale:1.6,accent:"blue"}}]} : {})};
  });
  return {version:2,subject:research.subjectName,category,structure,seed,hook,research,history,
    illustrative:input.illustrative, publishingPlatform:input.publishingPlatform, narration, scenes};
}
