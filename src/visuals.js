import { clamp, mix, smooth } from "./character.js";
import { escapeHtml } from "./components.js";
import { objectArt, bindObject } from "./visual-objects.js";
import { chartArt, timelineArt, graphArt, counterArt, bindGraph, bindData, bindVisualCounter } from "./visual-data.js";

const curves={linear:t=>t,smooth,out:t=>1-(1-t)**3};
export function sampleKeys(initial,keys,time) {
  let previous={at:0,...initial};
  for(const key of keys){
    const next={...previous,...key};
    if(key.at>time){
      const fraction=curves[key.ease??"smooth"](clamp((time-previous.at)/(key.at-previous.at)));
      return Object.fromEntries(Object.keys(initial).map(field=>[field,mix(previous[field],next[field],fraction)]));
    }
    previous=next;
  }
  return previous;
}

const renderers={
  graph:graphArt,chart:chartArt,timeline:timelineArt,counter:counterArt,
  object:v=>objectArt(v.kind),
  type:v=>{
    const segments=v.reveal==="letters"?[...v.text]:v.reveal==="line"?[v.text]:v.text.split(/( +)/);
    const size=Math.min(v.size??56,760/(v.text.length*.63));
    return `<text xml:space="preserve" font-size="${size}" text-anchor="middle" fill="var(--ink)">${segments.map((s,i)=>`<tspan data-letter="${i}">${escapeHtml(s)}</tspan>`).join("")}</text>`;
  },
};
const binders={graph:bindGraph,chart:bindData,timeline:bindData,counter:bindVisualCounter,object:bindObject,
  type:el=>{
    const letters=[...el.querySelectorAll("[data-letter]")];
    return p=>letters.forEach((letter,i)=>letter.style.opacity=String(clamp((p-i/letters.length*.83)*6)));
  },
};

export function visualMarkup(scene) {
  const visuals=[...scene.visuals].sort((a,b)=>(a.layer??0)-(b.layer??0));
  const field=visuals.some(v=>v.type==="graph")?"network":visuals.some(v=>v.type==="chart")?"data":
    visuals.some(v=>v.type==="timeline")?"assembly":"focus";
  const decoration={
    network:'<circle cx="500" cy="450" r="314"/><circle cx="500" cy="450" r="395"/><path d="M500 44V856M94 450H906" stroke-dasharray="3 14"/>',
    data:'<path d="M86 166V82H170M830 82H914V166M914 734V818H830M170 818H86V734"/>',
    assembly:'<path d="M96 635 500 407 905 635 500 870ZM96 615 500 387 905 615" opacity=".8"/>',
    focus:'<path d="M82 46H918V852H82Z"/><circle cx="500" cy="450" r="323"/>',
  };
  const plane=scene.stage==="abstract" ? `<defs><radialGradient id="${scene.id}-field"><stop stop-color="#222"/><stop offset="1" stop-color="#080808"/></radialGradient></defs>
    ${scene.actor||scene.actors?.length ? "" : `<path d="M0 0H1000V900H0Z" fill="url(#${scene.id}-field)"/>`}
    <g fill="none" stroke="#333" stroke-width="2">${decoration[field]}</g>` : "";
  return `<svg class="visual-stage" viewBox="0 0 1000 900" aria-hidden="true" data-layout-ignore>
    ${plane}<g data-visual-camera>${visuals.map(v=>`<g data-visual="${v.id}" style="--ink:var(--${v.color??"white"});color:#e9e9e9">${renderers[v.type](v,`${scene.id}-${v.id}`)}</g>`).join("")}</g></svg>`;
}

export function bindVisuals(element,scene) {
  const nodes=new Map([...element.querySelectorAll("[data-visual]")].map(el=>[el.dataset.visual,el]));
  const draw=(scene.visuals??[]).map(v=>{
    const el=nodes.get(v.id);
    const animate=binders[v.type](el,v);
    const initial={x:v.x??500,y:v.y??450,scale:v.scale??1,rotation:v.rotation??0,opacity:v.opacity??1};
    const at=v.at??0,duration=v.duration??Math.min(1.15,scene.duration-at);
    return time=>{
      if(time<at || time> (v.until??scene.duration)) {
        el.style.opacity="0";
        return;
      }
      const p=curves[v.ease??"smooth"](clamp((time-at)/duration));
      const matched=scene.direction?.transition?.type==="match" && scene.direction.transition.anchor===v.id && at===0;
      const fade=matched?1:clamp((time-at)/.18);
      const sample=sampleKeys(initial,v.keyframes??[],time);
      el.setAttribute("transform",`translate(${sample.x} ${sample.y}) rotate(${sample.rotation}) scale(${sample.scale})`);
      el.style.opacity=String(sample.opacity*fade);
      animate(p,time-at);
    };
  });
  const camera=element.querySelector("[data-visual-camera]");
  return t=>{
    draw.forEach(fn=>fn(t));
    if(camera && scene.visualCamera?.length){
      const {x,y,zoom}=sampleKeys({x:500,y:450,zoom:1},scene.visualCamera,t);
      camera.setAttribute("transform",`matrix(${zoom} 0 0 ${zoom} ${500-x*zoom} ${450-y*zoom})`);
    }
  };
}
