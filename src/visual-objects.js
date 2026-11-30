const line='fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';
const panel='<rect x="-102" y="-65" width="204" height="130" rx="14" fill="#141414" stroke="#a3a3a3" stroke-width="3"/>';
const icons={
  bulb:`<circle r="114" fill="var(--ink)" opacity=".09" data-glow/><path ${line} d="M-34 42c0-35-48-42-48-90a82 82 0 0 1 164 0c0 48-48 55-48 90zM-28 57h56m-46 14h36m-18-29v-48m-22-16 22 22 22-22"/><path ${line} d="M0-156v-18m-102 58-14-14m218 14 14-14M-120-43h-20m260 0h20" opacity=".6"/>`,
  prototype:`<g data-piece="-1"><path d="M-129 20 1-43 130 20 0 86Z" fill="#303030" stroke="#a3a3a3" stroke-width="4"/>
    <path d="M-129 20v26L0 112l130-66V20L0 86Z" fill="#171717" stroke="#a3a3a3" stroke-width="4"/><path d="M-101 38 0 90l103-51" fill="none" stroke="#777" stroke-width="3"/></g>
    <g data-piece="1"><path d="M-97-24 0-72 97-24 0 24Z" fill="#363636" stroke="currentColor" stroke-width="5"/>
    <path ${line} d="M-70-25 0 8 73-26M-60-38 0-9l60-29"/></g>
    <g data-piece="2"><path d="M-48-45 0-70l48 25-48 25Z" fill="#080808" stroke="currentColor" stroke-width="4"/>
    <circle cx="0" cy="-45" r="7" fill="var(--ink)" data-glow/></g>`,
  trophy:`<path ${line} d="M-52-81h104v48a52 52 0 0 1-104 0zm0 14h-42v12q0 46 49 47m97-59h42v12q0 46-49 47M0 20v51m-38 3h76m-56 14h112"/><path d="m0-62 7 17 19 2-14 12 4 18L0-22l-16 9 4-18-14-12 19-2z" fill="var(--ink)"/>`,
  battery:`<rect x="-99" y="-49" width="190" height="98" rx="13" ${line}/><path d="M93-16h16v32H93" ${line}/><rect data-fill x="-87" y="-36" width="165" height="72" rx="5" fill="var(--ink)"/>`,
  door:`<path ${line} d="M-72 95v-190H70V95"/><g data-door><path d="M-64-86H63V95H-64Z" fill="#242424" stroke="currentColor" stroke-width="4"/><circle cx="46" cy="5" r="7" fill="var(--ink)"/></g>`,
  gear:`<g data-spin>${Array.from({length:12},(_,i)=>`<rect x="-11" y="-86" width="22" height="34" rx="4" fill="currentColor" transform="rotate(${i*30})"/>`).join("")}<circle r="65" fill="#202020" stroke="currentColor" stroke-width="6"/><circle r="25" ${line}/></g>`,
  chip:`${panel}<rect x="-55" y="-44" width="110" height="88" rx="10" ${line}/><path ${line} d="M-25-65v21m50-21v21m-50 88v21m50-21v21M-102-22h47m-47 44h47m110-44h47m-47 44h47"/><circle r="15" fill="var(--ink)"/>`,
  ball:`<circle r="75" ${line}/><path ${line} d="M-73 0h146M0-73v146M-53-52Q15 0-53 52m106-104Q-15 0 53 52"/>`,
  flag:`<path ${line} d="M-62 91V-93m0 8q58-31 120 0v81q-62-31-120 0"/><path d="M-62-85q58-31 120 0v81q-62-31-120 0z" fill="var(--ink)" opacity=".3"/>`,
  coin:`<ellipse rx="75" ry="90" ${line}/><ellipse rx="61" ry="76" ${line} opacity=".45"/><path ${line} d="M-23 22h37q25 0 25-22t-25-22h-28q-25 0-25-22t25-22h37M0-80V37"/>`,
  phone:`<rect x="-57" y="-105" width="114" height="210" rx="22" fill="#151515" stroke="currentColor" stroke-width="6"/><path ${line} d="M-19-80h38m-20 157h2"/><rect x="-37" y="-23" width="74" height="40" rx="9" fill="var(--ink)" opacity=".6" data-glow/>`,
};
export const objectArt = kind => icons[kind];

export function bindObject(element, props) {
  const pieces=[...element.querySelectorAll("[data-piece]")];
  const glow=element.querySelector("[data-glow]");
  const rotor=element.querySelector("[data-spin]");
  const fill=element.querySelector("[data-fill]");
  const door=element.querySelector("[data-door]");
  return (progress,time)=>{
    if(glow) glow.style.opacity=String(props.effect==="pulse" ? (.4+.32*Math.sin(time*4))*progress : .64*progress);
    if(props.effect==="assemble") for(const piece of pieces) piece.setAttribute("transform",`translate(0 ${-95*Number(piece.dataset.piece)*(1-progress)})`);
    if(rotor && props.effect==="spin") rotor.setAttribute("transform",`rotate(${time*78})`);
    if(fill && ["charge","discharge"].includes(props.effect)) fill.setAttribute("width",165*(props.effect==="charge"?progress:1-progress));
    if(door && props.effect==="open") door.setAttribute("transform",`translate(-64 0) scale(${1-.82*progress} 1) translate(64 0)`);
  };
}
