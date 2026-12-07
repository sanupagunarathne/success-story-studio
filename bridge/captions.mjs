// Caption-only utility: emits native timed HTML clips and literal GSAP visibility sets.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {sha,failure} from './common.mjs';
const normal=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const round=n=>Number(n.toFixed(3));
export function alignCaptionWords(script,transcript){
 const spoken=script.trim().split(/\s+/u);
 if(spoken.length!==transcript.length||!spoken.length)throw failure('CAPTION_ALIGNMENT','Script/timestamp word counts differ; review existing timing without retranscribing',409);
 let different=0,run=0;
 const words=transcript.map((w,i)=>{
  if(!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.end<=w.start||(i&&w.start<transcript[i-1].end-.001))throw failure('CAPTION_TIMING','Invalid or overlapping source word timing',409);
  if(normal(spoken[i])!==normal(w.text)){different++;run++;}else run=0;
  if(run>4)throw failure('CAPTION_ALIGNMENT','Long unmatched word sequence requires review',409);
  return {...w,text:spoken[i],originalText:w.text};
 });
 if(different/spoken.length>.12)throw failure('CAPTION_ALIGNMENT','Too many word mismatches require review',409);
 return words;
}
function linesFor(words){
 const lines=[''];for(const w of words){if(w.length>26)return null;if(lines.at(-1)&&lines.at(-1).length+1+w.length>26)lines.push(w);else lines[lines.length-1]+=(lines.at(-1)?' ':'')+w;}
 return lines.length<=2?lines:null;
}
export function makeCaptionCues(words,duration){
 const count=words.length,best=Array(count+1).fill(null);best[count]={cost:0,cues:[]};
 const weak=new Set(['a','an','the','and','or','of','in','on','to','by','with','that','as','could','would','be','its']);
 for(let i=count-1;i>=0;i--){
  for(let j=i+1;j<=Math.min(count,i+12);j++){
   const text=words.slice(i,j).map(w=>w.text),lines=linesFor(text);if(!lines||!best[j])continue;
   const start=words[i].start,end=j<count?words[j].start:Math.min(duration-.2,words.at(-1).end+.65),hold=end-start,cps=text.join(' ').length/hold;
   if(hold<Math.max(1.5,.75*(.5+.3*Math.max(...lines.map(line=>line.split(' ').length))))||hold>4.8||cps>26||end<words[j-1].end)continue;
   const last=text.at(-1),internal=text.slice(0,-1).filter(w=>/[.!?]$/.test(w)).length;
   const cost=best[j].cost+Math.abs(hold-2.5)+Math.max(0,cps-20)*.3+(weak.has(normal(last))?2:0)+internal*6+(/[.!?,]$/.test(last)?-.7:.4);
   if(!best[i]||cost<best[i].cost)best[i]={cost,cues:[{id:`sss-caption-${i}`,start:round(start),end:round(end),firstWord:i,lastWord:j-1,lines,text:text.join(' '),wordCount:j-i},...best[j].cues]};
  }
 }
 if(!best[0])throw failure('CAPTION_READABILITY','Cannot group existing timing into readable two-line phrases; review required',409);
 return best[0].cues;
}
function placementBands(html){
 const bands=[];
 for(const match of html.matchAll(/<(?:section|div)\b[^>]*data-caption-band=["']top["'][^>]*>/g)){
  const attr=name=>Number(match[0].match(new RegExp(name+'=["\']([^"\']+)["\']'))?.[1]);
  const start=attr('data-start'),duration=attr('data-duration');if(!Number.isFinite(start)||!Number.isFinite(duration)||duration<=0)throw failure('CAPTION_PLACEMENT','Caption bands must use numeric native clip timing',409);
  bands.push({start,end:round(start+duration)});
 }
 return bands.sort((a,b)=>a.start-b.start);
}
function positions(cue,bands){
 const topAt=t=>bands.some(b=>t>=b.start&&t<b.end)?300:1104;
 const times=[cue.start,...bands.flatMap(b=>[b.start,b.end]).filter(t=>t>cue.start&&t<cue.end)].sort((a,b)=>a-b);
 return [...new Set(times)].map(time=>({time,top:topAt(time)}));
}
const STYLE=`.sss-caption{position:absolute!important;left:150px!important;top:1104px;width:600px!important;height:140px!important;padding:12px 16px!important;box-sizing:border-box!important;display:flex!important;flex-direction:column;justify-content:center;align-items:center;z-index:100;opacity:0;visibility:hidden;color:#f5f6f7;background:rgba(8,8,8,.94);border-radius:12px;font:700 46px/1.15 Arial,sans-serif;text-align:center;pointer-events:none}.sss-caption-line{white-space:nowrap;max-width:100%;margin:0}`;
export async function installCaptions(directory){
 const f=n=>resolve(directory,n),script=await readFile(f('script.txt'),'utf8'),raw=await readFile(f('captions/transcript.json'),'utf8'),audio=await readFile(f('assets/narration.wav'));
 const timing=JSON.parse(raw),expected=JSON.parse(await readFile(f('review/expected-media.json'),'utf8')),words=alignCaptionWords(script,timing),cues=makeCaptionCues(words,expected.duration);
 let html=(await readFile(f('index.html'),'utf8')).replaceAll('\r\n','\n'),motion=(await readFile(f('motion.js'),'utf8')).replaceAll('\r\n','\n');
 html=html.replace(/<!-- SSS_CAPTIONS_START -->[\s\S]*?<!-- SSS_CAPTIONS_END -->\s*/g,'').replace(/\/\* SSS_CAPTION_STYLE_START \*\/[\s\S]*?\/\* SSS_CAPTION_STYLE_END \*\//g,'');
 motion=motion.replace(/\/\* SSS_CAPTION_MOTION_START \*\/[\s\S]*?\/\* SSS_CAPTION_MOTION_END \*\//g,'').trimEnd()+'\n';
 if(/data-sss-caption|class=["'][^"']*\bcaption\b/i.test(html))throw failure('CAPTION_REVIEW_REQUIRED','Unmanaged captions already exist; refuse duplicate overlay',409);
 const bands=placementBands(html);
 const tracks=[...html.matchAll(/data-track-index=["'](\d+)["']/g)].map(m=>Number(m[1])),track=Math.max(0,...tracks)+1;
 const clips=cues.map(c=>`<div id="${c.id}" class="clip sss-caption" data-sss-caption="true" data-start="${c.start}" data-duration="${round(c.end-c.start)}" data-track-index="${track}">${c.lines.map(line=>`<span class="sss-caption-line">${escape(line)}</span>`).join('')}</div>`).join('\n');
 html=html.replace('</style>',`/* SSS_CAPTION_STYLE_START */\n${STYLE}\n/* SSS_CAPTION_STYLE_END */\n</style>`);
 const anchor=html.lastIndexOf('</div>\n<script');if(anchor<0)throw failure('INVALID_NATIVE_PATTERN','Root closing element/script loading pattern not found',409);
 html=html.slice(0,anchor)+`<!-- SSS_CAPTIONS_START -->\n${clips}\n<!-- SSS_CAPTIONS_END -->\n`+html.slice(anchor);
 motion+='\n/* SSS_CAPTION_MOTION_START */\n'+cues.map(c=>`window.__timelines.main.set("#${c.id}",{opacity:1,visibility:"visible"},${c.start});\n${positions(c,bands).map(p=>`window.__timelines.main.set("#${c.id}",{top:${p.top}},${p.time});`).join("\n")}\nwindow.__timelines.main.set("#${c.id}",{opacity:0,visibility:"hidden"},${c.end});`).join('\n')+'\n/* SSS_CAPTION_MOTION_END */\n';
 const report={version:1,scriptSha256:sha(script),transcriptSha256:sha(raw),audioSha256:sha(audio),fontPx:46,maxLines:2,maxCharactersPerSecond:26,minimumHoldSeconds:1.5,bands,words,cues};
 await writeFile(f('index.html'),html);await writeFile(f('motion.js'),motion);await writeFile(f('captions/native-captions.json'),JSON.stringify(report,null,2));
 return report;
}
export async function validateCaptions(directory){
 const f=n=>resolve(directory,n),report=JSON.parse(await readFile(f('captions/native-captions.json'),'utf8').catch(()=>{throw failure('CAPTIONS_MISSING','Native narration captions are mandatory before rendering',409);}));
 const script=await readFile(f('script.txt'),'utf8'),raw=await readFile(f('captions/transcript.json'),'utf8'),audio=await readFile(f('assets/narration.wav')),html=await readFile(f('index.html'),'utf8'),motion=await readFile(f('motion.js'),'utf8');
 if(report.scriptSha256!==sha(script)||report.transcriptSha256!==sha(raw)||report.audioSha256!==sha(audio))throw failure('CAPTION_INPUT_CHANGED','Caption source bindings changed',409);
 const expected=JSON.parse(await readFile(f('review/expected-media.json'),'utf8')),words=alignCaptionWords(script,JSON.parse(raw)),cues=makeCaptionCues(words,expected.duration);
 const bands=placementBands(html);
 if(JSON.stringify(bands)!==JSON.stringify(report.bands)||JSON.stringify(cues)!==JSON.stringify(report.cues)||report.fontPx!==46||!html.includes(STYLE))throw failure('CAPTION_READABILITY','Caption content/timing/style differs from validated native pattern',409);
 for(const c of cues){
  const tag=html.match(new RegExp(`<div id="${c.id}"[^>]*>`,'g'));if(tag?.length!==1||!tag[0].includes(`data-start="${c.start}"`)||!tag[0].includes(`data-duration="${round(c.end-c.start)}"`)||!motion.includes(`window.__timelines.main.set("#${c.id}",{opacity:1,visibility:"visible"},${c.start});`)||!motion.includes(`window.__timelines.main.set("#${c.id}",{opacity:0,visibility:"hidden"},${c.end});`))throw failure('CAPTION_VISIBILITY','Missing or mistimed native caption clip/visibility set',409);
  for(const p of positions(c,bands))if(!motion.includes(`window.__timelines.main.set("#${c.id}",{top:${p.top}},${p.time});`))throw failure('CAPTION_PLACEMENT','Caption position differs from native clip band annotation',409);
  for(const line of c.lines)if(!html.includes(`<span class="sss-caption-line">${escape(line)}</span>`))throw failure('CAPTION_TEXT_CHANGED','Caption text differs from approved narration',409);
 }
 return {ok:true,cues:cues.length,words:words.length,minimumHoldSeconds:Math.min(...cues.map(c=>c.end-c.start)),maximumCharactersPerSecond:Math.max(...cues.map(c=>c.text.length/(c.end-c.start))),fontPx:46};
}
