export const visualCatalog = Object.freeze({
  counter:["from","to","label","prefix","suffix","decimals"],
  graph:["nodes","edges"],
  chart:["mode","values","labels","min","max","unit"],
  timeline:["marks"],
  object:["kind","effect"],
  type:["text","size","reveal"],
});
export const objectKinds = ["bulb","prototype","trophy","battery","gear","door","chip","ball","flag","coin","phone"];
export const objectEffects = ["reveal","assemble","charge","discharge","spin","open","pulse"];
export const objectEffectsByKind = Object.freeze({bulb:["pulse"],prototype:["assemble"],gear:["spin"],
  battery:["charge","discharge"],door:["open"],phone:["pulse"]});
export const visualEases = ["linear","smooth","out"];
const common = ["id","type","x","y","scale","rotation","opacity","layer","color","at","duration","until","ease","keyframes"];
const palette = ["white","black","grey","red","gold","green","blue"];
const finite = (value,min,max) => Number.isFinite(value) && value>=min && value<=max;
const identifier = value => typeof value==="string" && /^[a-z][a-z0-9-]{0,45}$/.test(value);
const label = (value,max=34) => typeof value==="string" && value.length<=max && !/[\r\n\t]/.test(value);
const record = value => value && typeof value==="object" && !Array.isArray(value);

function requireRule(ok,path,detail) {
  if (!ok) throw Object.assign(new Error(path+": "+detail),{code:"INVALID_STORY",field:path});
}
function numericKeys(value,ranges,path) {
  for (const [key,[min,max]] of Object.entries(ranges)) {
    if (value[key]!==undefined) requireRule(finite(value[key],min,max),path+"."+key,`expected ${min}–${max}`);
  }
}

export function validateKeyframes(keys,duration,path,isCamera=false) {
  requireRule(Array.isArray(keys) && keys.length<=24,path,"expected up to 24 keyframes");
  let previous=-1;
  const fields=isCamera ? {x:[-350,1430],y:[250,1500],zoom:[.65,2.2]} :
    {x:[-500,1500],y:[-500,1500],scale:[.05,8],rotation:[-1440,1440],opacity:[0,1]};
  for (const [i,key] of keys.entries()) {
    const at=path+"["+i+"]";
    requireRule(record(key) && finite(key.at,0,duration) && key.at>previous &&
      visualEases.includes(key.ease??"smooth") && Object.keys(key).every(name=>name==="at"||name==="ease"||name in fields),
    at,"invalid keyframe fields or ordering");
    numericKeys(key,fields,at);
    previous=key.at;
  }
}

export function validateVisuals(visuals,length,path) {
  requireRule(Array.isArray(visuals) && visuals.length<=32,path,"expected up to 32 components");
  const ids=new Set();
  for (const [i,v] of visuals.entries()) {
    const key=path+"["+i+"]";
    requireRule(record(v) && identifier(v.id) && !ids.has(v.id) && Object.hasOwn(visualCatalog,v.type),key,"expected a unique ID and a registered visual type");
    ids.add(v.id);
    requireRule(Object.keys(v).every(name=>common.includes(name)||visualCatalog[v.type].includes(name)),key,"unsupported component parameter");
    numericKeys(v,{x:[-500,1500],y:[-500,1500],scale:[.05,8],rotation:[-1440,1440],opacity:[0,1],layer:[-100,100],
      at:[0,length-.05],duration:[.05,length-(v.at??0)],until:[(v.at??0)+.05,length]},key);
    requireRule(palette.includes(v.color??"white") && visualEases.includes(v.ease??"smooth"),key,"invalid palette color or easing");
    if(v.keyframes!==undefined) validateKeyframes(v.keyframes,length,key+".keyframes");
    if(v.type==="counter") {
      requireRule(finite(v.from??0,-1e12,1e12)&&finite(v.to,-1e12,1e12)&&label(v.label??"")&&label(v.prefix??"",8)&&label(v.suffix??"",10)
        && Number.isInteger(v.decimals??0)&&finite(v.decimals??0,0,4),key,"invalid counter value or formatting");
    }
    if(v.type==="type") requireRule(label(v.text,62)&&v.text.length>0&&finite(v.size??56,18,160)&&["words","letters","line"].includes(v.reveal??"words"),key,"invalid typography");
    if(v.type==="object") {
      requireRule(objectKinds.includes(v.kind) && ["reveal",...(objectEffectsByKind[v.kind]??[])].includes(v.effect??"reveal"),key,"unknown object or unsupported effect for this object");
    }
    if(v.type==="chart") {
      requireRule(["line","bar","area"].includes(v.mode??"line") && Array.isArray(v.values) && v.values.length>=2 && v.values.length<=16 &&
        v.values.every(n=>finite(n,-1e12,1e12)) && Array.isArray(v.labels)&&v.labels.length===v.values.length&&v.labels.every(s=>label(s,14)) && label(v.unit??"",10),key,"invalid chart values or labels");
      const lo=v.min??Math.min(0,...v.values),hi=v.max??Math.max(lo+1,...v.values);
      requireRule(finite(lo,-1e12,1e12)&&finite(hi,-1e12,1e12)&&hi>lo&&v.values.every(x=>x>=lo&&x<=hi)
        && ((v.mode??"line")!=="bar"||(lo<=0&&hi>=0)),key,"axis must cover every value and the bar zero baseline");
    }
    if(v.type==="timeline") requireRule(Array.isArray(v.marks)&&v.marks.length>=2&&v.marks.length<=5&&v.marks.every(m=>record(m)&&label(m.date,12)&&label(m.label,18)),key,"expected 2–5 dated milestones");
    if(v.type==="graph") {
      requireRule(Array.isArray(v.nodes)&&v.nodes.length>=2&&v.nodes.length<=20&&Array.isArray(v.edges)&&v.edges.length<=32,key,"graph exceeds node or edge budget");
      const nodes=new Set();
      for(const n of v.nodes) {
        requireRule(record(n)&&identifier(n.id)&&!nodes.has(n.id)&&finite(n.x,-420,420)&&finite(n.y,-420,420)
          &&finite(n.size??42,18,95)&&label(n.label??"",18)&&["circle","square","diamond"].includes(n.shape??"circle")
          && palette.includes(n.color??"white")&&finite(n.reveal??0,0,.9)
          && (n.icon===undefined||objectKinds.includes(n.icon)),key+".nodes","invalid node");
        nodes.add(n.id);
      }
      for(const e of v.edges) {
        requireRule(record(e)&&nodes.has(e.from)&&nodes.has(e.to)&&e.from!==e.to&&finite(e.bend??0,-400,400)
          &&finite(e.reveal??0,0,.9)&&finite(e.width??3,1,12)&&finite(e.speed??.6,0,4)&&
          Number.isInteger(e.particles??2)&&finite(e.particles??2,0,4)&&palette.includes(e.color??"blue")
          && ["forward","reverse","both","none"].includes(e.direction??"forward"),key+".edges","invalid connection");
      }
    }
  }
}
