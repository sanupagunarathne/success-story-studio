import { visualMarkup } from "./visuals.js";
import { videoFormat } from "./format.js";
import { environments, environmentMarkup, propMarkup } from "./registry.js";
import { characterMarkup } from "./character.js";
import {
  achievement, characterShadow, counterMarkup, desk, escapeHtml, groundShadow,
  growthChart, particles, rejectionSymbols, shadowDefinitions, spotlight, staircase, titleMarkup,
} from "./components.js";

function theater(id) {
  return `<g class="architecture">
    <defs>
      <radialGradient id="${id}-room">
        <stop stop-color="#242424"/><stop offset=".69" stop-color="#161616"/><stop offset="1" stop-color="#0b0b0b"/>
      </radialGradient>
    </defs>
    <path d="M-700-600H1750V1480H-700Z" fill="url(#${id}-room)"/>
    <path d="M77 177H1003V1157H77ZM117 244H963V1109H117Z" fill="none" stroke="#353535" stroke-opacity=".54" stroke-width="1.3"/>
    <path d="M-680 1173H1750M-680 1210H1750" stroke="#555" stroke-width="1.5" opacity=".25"/>
    <path d="M-260 1353 393 1114M1346 1353 685 1114" stroke="#555" stroke-width="1.5" opacity=".22"/>
    <path d="M0 83h1080" stroke="#555" stroke-opacity=".18"/>
  </g>`;
}

function concrete(id) {
  return `<g class="architecture">
    <defs>
      <linearGradient id="${id}-wall" x1="0%" y1="83%" x2="74%" y2="12%">
        <stop stop-color="#adadad"/><stop offset=".50" stop-color="#d6d6d6"/><stop offset="1" stop-color="#fafafa"/>
      </linearGradient>
      <linearGradient id="${id}-wall-light" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop stop-color="#fff" stop-opacity=".4"/><stop offset=".8" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <path d="M-700-600H1750V1190H-700Z" fill="url(#${id}-wall)"/>
    <path d="M-700-600H-250L641 1190H-700Z" fill="#080808" opacity=".065"/>
    <path d="M-230-600H-129L741 1190H634Z" fill="#080808" opacity=".048"/>
    <path d="M715-600H1052V1190H715Z" fill="url(#${id}-wall-light)"/>
    <path d="M186 150v990m263-990v990m262-990v990m263-990v990M-700 398H1750M-700 834H1750" stroke="#777" stroke-width="1.25" opacity=".27"/>
    <path d="M-700 1188H1750V2360H-700Z" fill="#d4d4d4"/>
    <path d="M-700 1335H1750M-700 1342H1750" stroke="#b6b6b6" stroke-width="2" opacity=".63"/>
  </g>`;
}

function summit(id) {
  return `<g class="architecture">
    <defs>
      <linearGradient id="${id}-aperture" x1="0%" y1="0%" x2="19%" y2="100%">
        <stop stop-color="#666"/><stop offset=".40" stop-color="#bcbcbc"/>
        <stop offset=".72" stop-color="#efefef"/><stop offset="1" stop-color="#b8b8b8"/>
      </linearGradient>
      <linearGradient id="${id}-stone" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop stop-color="#727272"/><stop offset=".52" stop-color="#2e2e2e"/><stop offset="1" stop-color="#101010"/>
      </linearGradient>
    </defs>
    <path d="M-700-600H1750V1400H-700Z" fill="#111"/>
    <path d="M117 261V1152H960V261M154 298V1118H925V298" fill="none" stroke="#747474" stroke-opacity=".27" stroke-width="1.2"/>
    <path d="M258 397 334 455V1107L258 1146Z" fill="#333"/>
    <path d="M816 397 750 455V1107L816 1146Z" fill="#252525"/>
    <path d="M258 397H816L750 455H334Z" fill="#515151"/>
    <path d="M334 455H750V1107H334Z" fill="url(#${id}-aperture)"/>
    <path d="M334 1107V455H750" fill="none" stroke="#e3e3e3" stroke-opacity=".46" stroke-width="2"/>
    <path d="M-700 1220H1750M-700 1257H1750" stroke="#383838" stroke-width="1.25"/>
  </g>`;
}

const stages = { theater, concrete, summit };

function summitPlatform(id) {
  return `<g class="summit-platform">
    ${groundShadow(id, 568, 1199, 430, 51)}
    <path d="M256 1107 355 1045H812L744 1107Z" fill="#cfcfcf"/>
    <path d="M256 1107H744V1202H256Z" fill="url(#${id}-stone)"/>
    <path d="M744 1107 812 1045V1142L744 1202Z" fill="#424242"/>
    <path d="M256 1107H744L812 1045" fill="none" stroke="#f5f5f5" stroke-opacity=".75" stroke-width="2"/>
    <path d="M256 1133H744V1150H256Z" fill="#080808" opacity=".12"/>
  </g>`;
}

function stageMarkup(scene, landscape) {
  const id = scene.id;
  const performers=[...(scene.actor?[scene.actor]:[]),...(scene.actors??[])];
  const contrast=scene.stage==="abstract" && performers.length && !scene.spotlight
    ? spotlight(id,{x:scene.camera.from.x,y:(performers[0].y??1090)-170,width:1040,height:820}) : "";
  return `<svg class="stage" viewBox="${landscape ? "0 225 1080 1080" : "0 0 1080 1920"}" aria-hidden="true" data-layout-ignore>
    <defs>${shadowDefinitions(id)}</defs>
    <g data-camera>
      ${environments.includes(scene.stage) ? environmentMarkup(id, scene.stage, scene.direction?.seed ?? 0, scene.ground ?? scene.actor?.y ?? 1090) : (stages[scene.stage]?.(id) ?? "")}
      ${scene.spotlight ? spotlight(id, scene.spotlight) : contrast}
      ${scene.achievement ? achievement(scene.achievement) : ""}
      ${scene.particles ? particles(scene.particles) : ""}
      ${scene.rejections ? rejectionSymbols(scene.rejections) : ""}
      ${scene.stairs ? staircase(scene.stairs) : ""}
      ${scene.stage === "summit" ? summitPlatform(id) : ""}

      ${scene.direction?.props.map(propMarkup).join("") ?? ""}
      ${scene.desk ? desk(scene.desk) : ""}
      ${performers.map(actor=>`<g data-performer opacity="${actor.opacity??1}">
        <g opacity="${scene.direction?.shadow??1}">${characterShadow(id)}</g>${characterMarkup()}</g>`).join("")}
      ${scene.chart ? growthChart(scene.chart) : ""}
      ${scene.counter ? counterMarkup(scene.counter) : ""}
    </g>
  </svg>`;
}

export function sceneMarkup(scene, landscape) {
  const longestLine = Math.max(1,...scene.title.map((line) => [...line].length));
  const fontSize = Math.min(scene.title.length > 2 ? 82 : 119, Math.floor(1515 / longestLine));
  return `<section class="scene ${scene.actor||scene.actors?.length ? "has-performers " : ""}${scene.visuals?.length ? "has-visuals " : ""}${scene.stage}${environments.includes(scene.stage) ? " concrete" : ""}" id="shot-${scene.id}" data-scene="${scene.id}" style="--accent:var(--${scene.accent});--headline-size:${fontSize}px">
    ${stageMarkup(scene, landscape)}
    <div class="tone" aria-hidden="true" data-layout-ignore></div>
    ${scene.visuals?.length ? visualMarkup(scene) : ""}
    <div class="scene-content${scene.direction ? ` title-${scene.direction.placement} align-${scene.direction.align}` : ""}">
      ${scene.title.length ? `<div class="title-rule" aria-hidden="true"></div>${titleMarkup(scene.title)}` : ""}
    </div>
  </section>`;
}

export function documentMarkup(template, story, css) {
  const duration = story.scenes.reduce((sum, scene) => sum + scene.duration, 0);
  const data = JSON.stringify({transition:story.transition, scenes:story.scenes}).replace(/</g, "\\u003c");
  const format = story.format ?? videoFormat();
  const values = {
    ...format,
    duration: escapeHtml(duration),
    scenes: story.scenes.map((scene) => sceneMarkup(scene, format.resolution === "landscape").replace(/\n[ \t]*/g, " ")).join("\n"),
    audio: (story.audio ?? []).map((entry, i) => `<audio id="audio-${i}" class="clip" data-start="${entry.start}" data-duration="${entry.duration}" data-track-index="${i+1}" data-media-start="${entry.offset}" data-volume="${entry.volume}" src="${escapeHtml(entry.src)}"></audio>`).join("\n"),
    css: css.replace("VIDEO_WIDTH", format.width).replace("VIDEO_HEIGHT", format.height),
    story: data,
  };
  return template.replace(/{{(duration|scenes|css|story|audio|width|height|resolution)}}/g, (_match, token) => values[token]);
}
