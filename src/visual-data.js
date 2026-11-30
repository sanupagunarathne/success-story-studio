import { escapeHtml as esc } from "./components.js";
import { objectArt } from "./visual-objects.js";
import { clamp, mix } from "./character.js";

const txt = (copy,x,y,size,attrs="") => `<text x="${x}" y="${y}" font-size="${size}" ${attrs}>${esc(copy)}</text>`;
const numberFormat = decimals => new Intl.NumberFormat("en-US",{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
const axisFormat=new Intl.NumberFormat("en-US",{maximumSignificantDigits:10});
const number=value=>axisFormat.format(value);

export function chartArt(v,uid="plot") {
  const lo=v.min??Math.min(0,...v.values);
  const hi=v.max??Math.max(lo+1,...v.values);
  const y=value=>mix(228,-228,(value-lo)/(hi-lo));
  const xy=v.values.map((value,i)=>[-385+i*770/(v.values.length-1),y(value)]);
  const points=xy.map(p=>p.join(",")).join(" ");
  const bars=v.mode==="bar";
  const area=v.mode==="area";
  const baseline=bars ? y(0) : 228;
  const ticks=Array.from({length:5},(_,i)=>mix(lo,hi,i/4));
  const width=Math.min(70,440/v.values.length);
  const labelStep=Math.max(1,Math.ceil(v.labels.length/5));
  return `<g fill="#d4d4d4" stroke-width="0">
    ${ticks.map(t=>`<path d="M-385 ${y(t)}H385" stroke="#4d4d4d" stroke-width="1"/>${txt(number(t)+ (v.unit??""),-404,y(t)+6,23,'text-anchor="end"')}`).join("")}
    <path d="M-385-228V228H385" fill="none" stroke="#7f7f7f" stroke-width="2"/>
    ${area ? `<defs><clipPath id="${uid}-area"><rect data-chart-area x="-385" y="-228" width="0" height="456"/></clipPath></defs>
      <polygon points="-385,228 ${points} 385,228" fill="var(--ink)" opacity=".16" clip-path="url(#${uid}-area)"/>` : ""}
    ${bars ? xy.map(([x,top])=>`<rect data-bar="${top}" data-base="${baseline}" x="${x-width/2}" y="${baseline}" width="${width}" height="0" rx="4" fill="var(--ink)" opacity=".76"/>`).join("") :
    `<polyline data-draw points="${points}" pathLength="1" fill="none" stroke="var(--ink)" stroke-width="6" stroke-linejoin="round" stroke-dasharray="1 1.2" stroke-dashoffset="1.1"/>`}
    ${xy.map(([x,top],i)=>`<g data-chart-point="${i}">${bars?"":`<circle cx="${x}" cy="${top}" r="8" fill="var(--ink)" stroke="#080808" stroke-width="3"/>`}
      ${(xy.length<=7||i===xy.length-1)?txt(number(v.values[i])+(v.unit??""),x,top+(bars&&top>baseline?31:-19),25,'text-anchor="middle"'):""}</g>
      ${i%labelStep===0||i===xy.length-1?txt(v.labels[i],x,268,25,'text-anchor="middle"'):""}`).join("")}</g>`;
}

export function timelineArt(v) {
  return `<path data-draw d="M-365 0H365" pathLength="1" fill="none" stroke="var(--ink)" stroke-width="4" stroke-dasharray="1 1.2" stroke-dashoffset="1.1"/>
    ${v.marks.map((m,i)=>{
      const x=mix(-365,365,i/(v.marks.length-1));
      const top=i%2===0;
      const tick=top?-80:80;
      return `<g data-chart-point="${i}"><path d="M${x} 0v${tick}" stroke="#929292" stroke-width="2"/>
        <circle cx="${x}" r="11" fill="var(--ink)" stroke="#080808" stroke-width="4"/>
        <g fill="#eee">${txt(m.date,x,tick+(top?-43:34),36,'text-anchor="middle"')}
        ${txt(m.label,x,tick+(top?-12:68),27,'text-anchor="middle"')}</g></g>`;
    }).join("")}`;
}

export function graphArt(v, uid) {
  const nodes=new Map(v.nodes.map(n=>[n.id,n]));
  const marker=(name,fill,reverse)=>`<marker id="${uid}-${name}" viewBox="0 0 10 10" refX="${reverse?1:9}" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="${reverse?"M9 1 1 5 9 9":"M1 1 9 5 1 9"}" fill="none" stroke="${fill}" stroke-width="1.4"/></marker>`;
  const links=v.edges.map((e,i)=>{
    const a=nodes.get(e.from),b=nodes.get(e.to);
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy));
    const marginA=(a.size??42)+4,marginB=(b.size??42)+4;
    const start=[a.x+dx/d*marginA,a.y+dy/d*marginA],end=[b.x-dx/d*marginB,b.y-dy/d*marginB];
    const bend=e.bend??0;
    const middle=[(a.x+b.x)/2-dy/d*bend,(a.y+b.y)/2+dx/d*bend];
    const hue=`var(--${e.color??"blue"})`, direction=e.direction??"forward";
    return `<g data-edge="${i}"><defs>${marker(i+"-end",hue,false)}${marker(i+"-start",hue,true)}</defs>
      <path data-wire d="M${start.join(" ")}Q${middle.join(" ")} ${end.join(" ")}" pathLength="1" stroke="${hue}" stroke-width="${e.width??3}" fill="none" stroke-dasharray="1 1.2" stroke-dashoffset="1.1"
      ${["forward","both"].includes(direction)?`marker-end="url(#${uid}-${i}-end)"`:""} ${["reverse","both"].includes(direction)?`marker-start="url(#${uid}-${i}-start)"`:""}/>
      ${Array.from({length:e.particles??2},()=>`<circle data-flow r="6" fill="${hue}"/>`).join("")}</g>`;
  }).join("");
  return links+v.nodes.map((n,i)=>{
    const size=n.size??42, hue=`var(--${n.color??"white"})`;
    const shape=n.shape==="square"?`<rect x="${-size}" y="${-size}" width="${2*size}" height="${2*size}" rx="13"/>`:n.shape==="diamond"?
      `<path d="M0 ${-size} ${size} 0 0 ${size} ${-size} 0Z"/>`:`<circle r="${size}"/>`;
    return `<g transform="translate(${n.x} ${n.y})"><g data-node="${i}" style="--ink:${hue};color:${hue}">
      <g stroke="${hue}" fill="#171717" stroke-width="3">${shape}</g>
      ${n.icon?`<g transform="scale(${size/150})">${objectArt(n.icon)}</g>`:`<circle r="6" fill="${hue}"/>`}
      ${txt(n.label??"",0,size+38,31,'text-anchor="middle" fill="#eee"')}</g></g>`;
  }).join("");
}

export function bindGraph(element,v) {
  const links=[...element.querySelectorAll("[data-edge]")].map((el,i)=>{
    const wire=el.querySelector("[data-wire]");
    const dots=[...el.querySelectorAll("[data-flow]")];
    return { wire,dots,length:wire.getTotalLength(),props:v.edges[i],group:el };
  });
  const nodes=[...element.querySelectorAll("[data-node]")];
  return (progress,time)=>{
    for(const {wire,dots,length,props,group} of links){
      const show=clamp((progress-(props.reveal??0))*5);
      group.style.opacity=String(show);
      wire.setAttribute("stroke-dashoffset",1.1*(1-show));
      dots.forEach((dot,i)=>{
        const forward=(props.direction??"forward")!=="reverse"&&!(props.direction==="both"&&i%2);
        const fraction=((time*(props.speed??.6)+i/dots.length)%1+1)%1;
        const position=wire.getPointAtLength(length*(forward?fraction:1-fraction));
        dot.setAttribute("cx",position.x);
        dot.setAttribute("cy",position.y);
        dot.style.opacity=show>=.99&&props.direction!=="none"?".94":"0";
      });
    }
    nodes.forEach((node,i)=>node.style.opacity=String(clamp((progress-(v.nodes[i].reveal??0))*6)));
  };
}

export function bindData(element,v) {
  const stroke=element.querySelector("[data-draw]");
  const area=element.querySelector("[data-chart-area]");
  const marks=[...element.querySelectorAll("[data-chart-point]")];
  const bars=[...element.querySelectorAll("[data-bar]")];
  return p=>{
    stroke?.setAttribute("stroke-dashoffset",1.1*(1-p));
    if(area) area.setAttribute("width",770*p);
    marks.forEach((mark,i)=>mark.style.opacity=String(clamp((p-i/Math.max(1,marks.length)*.8)*5)));
    for(const bar of bars) {
      const base=Number(bar.dataset.base),top=mix(base,Number(bar.dataset.bar),p);
      bar.setAttribute("y",Math.min(base,top));
      bar.setAttribute("height",Math.abs(top-base));
    }
  };
}

export function counterArt(v) {
  return txt("",0,0,210,'data-number text-anchor="middle" fill="var(--ink)"')+
    txt(v.label??"",0,65,38,'text-anchor="middle" fill="#eee"');
}
export function bindVisualCounter(el,v) {
  const field=el.querySelector("[data-number]");
  const formatter=numberFormat(v.decimals??0);
  return p=>{
    const text=(v.prefix??"")+formatter.format(mix(v.from??0,v.to,p))+(v.suffix??"");
    if(field.textContent!==text) field.textContent=text;
  };
}
