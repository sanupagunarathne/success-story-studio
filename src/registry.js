// Environment geometry is drawn in the same world as the original stickman.
const architecture = {
  office: '<path d="M140 140H935V720H140Z" fill="#eaeaea" stroke="#888" stroke-width="8"/><path d="M405 140V720M670 140V720M140 465H935" stroke="#aaa" stroke-width="8"/><path d="M145 699V572H255V527H321V699M707 699V562H804V606H917V699" fill="#aaa"/>',
  workshop: '<path d="M142 265H910V665H142Z" fill="#aaa"/><path d="M172 300H879V630H172Z" fill="#bcbcbc"/><path d="M211 600H864M247 440h44v96h-44zm160 21 43-62 23 17-43 62zm227-33h121v24H634z" fill="#777" stroke="#777" stroke-width="7"/><path d="M150 783H920M201 777V1040M867 777V1040" stroke="#777" stroke-width="25"/>',
  street: '<path d="M-80 830V345H200V630H365V490H556V830M688 830V405H984V600H1200V830" fill="#aaa"/><path d="M57 470H164M57 570H164M756 538H924M756 630H924M756 722H924" stroke="#ddd" stroke-width="15"/><path d="M-600 955H1740M-600 1020H1740" stroke="#888" stroke-width="3"/>',
  stadium: '<path d="M-500 537Q540 811 1530 537V721Q540 989-500 721Z" fill="#999"/><path d="M-500 593Q540 864 1530 593M-500 648Q540 914 1530 648" fill="none" stroke="#dedede" stroke-width="11"/><path d="M-650 964H1730M-650 1000H1730M-650 1080H1730" stroke="#fafafa" stroke-width="5"/><path d="M805 120h159v62H805zM881 182v380" fill="#777" stroke="#777" stroke-width="8"/>',
  classroom: '<rect x="182" y="242" width="711" height="420" rx="8" fill="#575757" stroke="#9a9a9a" stroke-width="13"/><path d="M255 522h235m-203-60 61-111 77 110h-138m277-72h230m-230 61h190" stroke="#ddd" stroke-width="5" fill="none"/><path d="M80 840h330m-280 0v176m222-176v176" stroke="#888" stroke-width="17"/>',
  laboratory: '<path d="M100 268H993V685H100Z" fill="#e7e7e7" stroke="#aaa" stroke-width="8"/><path d="M169 622H929M211 370V622M359 370V622M815 370V622" stroke="#bbb" stroke-width="6"/><path d="M680 485v-87h51v87l49 95q17 30-15 30H650q-30 0-16-30z" fill="#bbb" stroke="#888" stroke-width="5"/><path d="M99 758H991M157 758v255m773-255v255" stroke="#999" stroke-width="17"/>',
  factory: '<path d="M-120 680V434L148 273V434L440 273V434L750 273V434H1190V680Z" fill="#888"/><path d="M-120 682H1190V840H-120Z" fill="#a4a4a4"/><path d="M-100 541H1140M-100 621H1140M133 521v158m310-158v158m310-158v158" stroke="#ccc" stroke-width="11"/><path d="M154 872H918M220 872v162m614-162v162" stroke="#777" stroke-width="19"/>',
  outdoors: '<path d="M-650 850 110 429 284 603 510 344 752 638 910 504 1700 850Z" fill="#a9a9a9"/><path d="M-650 910 80 647 288 756 540 545 814 738 1060 646 1720 926Z" fill="#c2c2c2"/><path d="M-600 1010Q360 850 1700 1030" fill="none" stroke="#aaa" stroke-width="3"/>',
};
export const environments = Object.freeze(Object.keys(architecture));
const artwork = {
  marker: '<path d="M-25 0 0-52 25 0Z" fill="var(--prop-ink)"/><path d="M-23-5h46" stroke="#eee" stroke-width="4"/>',
  trophy: '<path d="M-32-91H32V-64Q32-38 0-31-32-38-32-64ZM0-31V-10M-22-9H22" fill="none" stroke="var(--prop-ink)" stroke-width="7" stroke-linecap="round"/><path d="M-32-81H-48Q-46-52-29-51M32-81H48Q46-52 29-51" fill="none" stroke="var(--prop-ink)" stroke-width="5"/>',
  blueprint: '<rect x="-60" y="-91" width="120" height="83" rx="4" fill="#ececec" stroke="var(--prop-ink)" stroke-width="5"/><path d="M-46-32H45M-35-41l27-32 32 32zm70-29h12m-13 13h12" fill="none" stroke="var(--prop-ink)" stroke-width="4"/>',
  prototype: '<path d="M-66-13H67L49-38H-45Z" fill="#555"/><circle cy="-59" r="35" fill="#eee" stroke="var(--prop-ink)" stroke-width="6"/><path d="M-24-59h48M0-82v46" stroke="var(--prop-ink)" stroke-width="5"/>',
  crate: '<path d="M-49-73H47V-4H-49Z" fill="#aaa" stroke="var(--prop-ink)" stroke-width="5"/><path d="M-43-67 41-10M41-67-43-10" stroke="var(--prop-ink)" stroke-width="4"/>',
  server: '<rect x="-36" y="-109" width="72" height="105" rx="5" fill="#666"/><path d="M-25-89h50m-50 22h50m-50 22h50m-50 22h50" stroke="#ddd" stroke-width="3"/><path d="M19-87v5m0 17v5m0 17v5m0 17v5" stroke="var(--prop-ink)" stroke-width="5"/>',
};
export const propTypes = Object.freeze(Object.keys(artwork));
export const componentTypes = Object.freeze(["spotlight","achievement","particles","rejections","stairs","desk","chart","counter"]);
export function environmentMarkup(id, type, seed, ground) {
  let state = seed >>> 0;
  const marks = Array.from({length: 24}, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const x = state % 1080;
    const y = 175 + (state >>> 14) % 695;
    return `<path d="M${x} ${y}h${3 + (state % 18)}" opacity=".20"/>`;
  }).join("");
  return `<defs><linearGradient id="${id}-wash" x2="28%" y2="100%"><stop stop-color="#f1f1f1"/><stop offset="1" stop-color="#b5b5b5"/></linearGradient></defs>
    <path d="M-800-650H1880V2360H-800Z" fill="url(#${id}-wash)"/>
    ${architecture[type]}
    <path d="M-800 ${ground}H1880V2360H-800Z" fill="#cbcbcb" opacity=".49"/>
    <path d="M-800 ${ground}H1880" stroke="#888" stroke-width="2"/>
    <g stroke="#777" stroke-width="1">${marks}</g>`;
}
export function propMarkup(prop) {
  return `<g class="studio-prop" transform="translate(${prop.x} ${prop.y}) scale(${prop.scale ?? 1})" style="--prop-ink:var(--${prop.accent ?? "black"})">${artwork[prop.type]}</g>`;
}
