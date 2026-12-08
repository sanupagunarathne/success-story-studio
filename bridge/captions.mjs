// Deterministic approved-word timing and native caption clips; no visual authoring runtime.
import {readFile,writeFile,realpath} from 'node:fs/promises';
import {resolve,basename} from 'node:path';
import {sha,failure} from './common.mjs';
import {captionGlyphWidths} from './caption-font-metrics.mjs';
const normal=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const round=n=>Number(n.toFixed(3));
import {alignCaptionWords} from './caption-alignment.mjs';
export {alignCaptionWords} from './caption-alignment.mjs';
async function ownerSpellings(directory,script,raw,audio){
 const path=resolve(directory,'captions/owner-asr-spellings.json');let canonical;
 try{canonical=await realpath(path);}catch(ex){if(ex.code==='ENOENT')return {options:{},authorization:null};throw ex;}
 if(canonical!==path)throw failure('CAPTION_AUTHORIZATION','Owner spelling authorization aliases refused',409);
 const bytes=await readFile(path);if(bytes.length>8192)throw failure('CAPTION_AUTHORIZATION','Excessive owner spelling authorization',409);
 const grant=JSON.parse(bytes.toString('utf8'));
 let identityMatches=grant.episodeId===basename(directory);
 if(!identityMatches){
  // A visual-only version may reuse an unchanged original spelling grant, never broaden it.
  const revisionPath=resolve(directory,'review/visual-revision.json');
  if(await realpath(revisionPath).catch(()=>null)!==revisionPath)throw failure('CAPTION_AUTHORIZATION','Canonical visual revision binding required',409);
  const revision=JSON.parse(await readFile(revisionPath,'utf8'));
  if(/^\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(grant.episodeId)&&revision.sourceEpisodeId===grant.episodeId&&revision.episodeId===basename(directory)&&revision.scope==='visual-only'&&revision.ownerAuthorized===true&&revision.originalSpellingGrantSha256===sha(bytes)){
   const original=resolve(directory,'..',grant.episodeId),originalGrant=resolve(original,'captions/owner-asr-spellings.json');
   if(await realpath(originalGrant)!==originalGrant||sha(await readFile(originalGrant))!==sha(bytes))throw failure('CAPTION_AUTHORIZATION','Original spelling grant changed',409);
   identityMatches=true;
   for(const [name,value]of [['script.txt',script],['captions/transcript.json',raw],['assets/narration.wav',audio],['research/sources.json',await readFile(resolve(directory,'research/sources.json'))]]){
    const originalPath=resolve(original,name);
    if(await realpath(originalPath)!==originalPath||sha(await readFile(originalPath))!==sha(value)||revision.preservedInputs?.[name]!==sha(value))identityMatches=false;
   }
  }
 }
 if(!identityMatches||grant.scope!=='caption-spelling-only'||grant.approvedBy!=='owner'||grant.videoApproval!==false||!Number.isFinite(Date.parse(grant.confirmedAt))||grant.scriptSha256!==sha(script)||grant.transcriptSha256!==sha(raw)||grant.audioSha256!==sha(audio)||grant.sourcesSha256!==sha(await readFile(resolve(directory,'research/sources.json')))||!Array.isArray(grant.spellings)||!grant.spellings.length)throw failure('CAPTION_AUTHORIZATION','Owner spelling authorization does not bind these exact inputs',409);
 const hash=sha(bytes);return {options:{spellings:grant.spellings,authorizationSha256:hash},authorization:{fileSha256:hash,episodeId:grant.episodeId,scope:grant.scope,approvedBy:grant.approvedBy,confirmedAt:grant.confirmedAt,videoApproval:false}};
}
async function ownerAudioReview(directory,script,raw,audio){
 const path=resolve(directory,'captions/owner-audio-review.json');let canonical;
 try{canonical=await realpath(path);}catch(ex){if(ex.code==='ENOENT')return {options:{},authorization:null};throw ex;}
 if(canonical!==path)throw failure('CAPTION_AUTHORIZATION','Owner audio review aliases refused',409);
 const bytes=await readFile(path);if(bytes.length>8192)throw failure('CAPTION_AUTHORIZATION','Excessive owner audio review',409);
 const grant=JSON.parse(bytes.toString('utf8'));
 if(grant.episodeId!==basename(directory)||grant.scope!=='caption-audio-review-only'||grant.approvedBy!=='owner'||grant.audioVerified!==true||grant.approvedWordAudible!==true||grant.videoApproval!==false||!Number.isFinite(Date.parse(grant.confirmedAt))||grant.scriptSha256!==sha(script)||grant.transcriptSha256!==sha(raw)||grant.audioSha256!==sha(audio)||grant.sourcesSha256!==sha(await readFile(resolve(directory,'research/sources.json')))||!Array.isArray(grant.words)||!grant.words.length||grant.words.length>2)throw failure('CAPTION_AUTHORIZATION','Owner audio review must confirm audible approved words and bind exact episode/source/script/audio/raw ASR inputs',409);
 const hash=sha(bytes);return {options:{reviewedWords:grant.words,audioReviewAuthorizationSha256:hash},authorization:{fileSha256:hash,episodeId:grant.episodeId,scope:grant.scope,approvedBy:'owner',confirmedAt:grant.confirmedAt,audioVerified:true,approvedWordAudible:true,videoApproval:false}};
}
export function captionLineWidth(text){
 let width=0;for(const char of text)width+=captionGlyphWidths[char.codePointAt(0)-32]??50.6;return width*1.08;
}
function linesFor(words,pixelAware){
 const fits=text=>text.length<=26&&(!pixelAware||captionLineWidth(text)<=568);
 const lines=[''];for(const w of words){if(!fits(w))return null;const next=lines.at(-1)+(lines.at(-1)?' ':'')+w;if(lines.at(-1)&&!fits(next))lines.push(w);else lines[lines.length-1]=next;}
 return lines.length<=2?lines:null;
}
export function makeCaptionCues(words,duration,{pixelAware=true}={}){
 const count=words.length,best=Array(count+1).fill(null);best[count]={cost:0,cues:[]};
 const weak=new Set(['a','an','the','and','or','of','in','on','to','by','with','that','as','could','would','be','its']);
 for(let i=count-1;i>=0;i--){
  for(let j=i+1;j<=Math.min(count,i+12);j++){
   const text=words.slice(i,j).map(w=>w.text),lines=linesFor(text,pixelAware);if(!lines||!best[j])continue;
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
function nativeClips(cues,track){return cues.map(c=>`<div id="${c.id}" class="clip sss-caption" data-sss-caption="true" data-start="${c.start}" data-duration="${round(c.end-c.start)}" data-track-index="${track}">${c.lines.map(line=>`<span class="sss-caption-line">${escape(line)}</span>`).join('')}</div>`).join('\n');}
function nativeMotion(cues,bands){return cues.map(c=>`window.__timelines.main.set("#${c.id}",{opacity:1,visibility:"visible"},${c.start});\n${positions(c,bands).map(p=>`window.__timelines.main.set("#${c.id}",{top:${p.top}},${p.time});`).join("\n")}\nwindow.__timelines.main.set("#${c.id}",{opacity:0,visibility:"hidden"},${c.end});`).join('\n');}
const STYLE=`.sss-caption{position:absolute!important;left:150px!important;top:1104px;width:600px!important;height:140px!important;padding:12px 16px!important;box-sizing:border-box!important;display:flex!important;flex-direction:column;justify-content:center;align-items:center;z-index:100;opacity:0;visibility:hidden;color:#f5f6f7;background:rgba(8,8,8,.94);border-radius:12px;font:700 46px/1.15 Arial,sans-serif;text-align:center;pointer-events:none}.sss-caption-line{white-space:nowrap;max-width:100%;margin:0}`;
export async function prepareVisualTiming(directory){
 const script=await readFile(resolve(directory,'script.txt'),'utf8'),raw=await readFile(resolve(directory,'captions/transcript.json'),'utf8'),audio=await readFile(resolve(directory,'assets/narration.wav'));
 const owner=await ownerSpellings(directory,script,raw,audio),audioReview=await ownerAudioReview(directory,script,raw,audio);
 const words=alignCaptionWords(script,JSON.parse(raw),{...owner.options,...audioReview.options});
 const report={scriptSha256:sha(script),transcriptSha256:sha(raw),audioSha256:sha(audio),boundaryNote:'Original measured spans; estimated splits are labeled. Raw ASR preserves full source intervals; the controller writes the full alignment audit to native-captions.json before render. No raw ASR is supplied to the composer',words:words.map(({text,start,end,estimated})=>({text,start,end,estimated}))};
 await writeFile(resolve(directory,'captions/visual-timing.json'),JSON.stringify(report,null,2));
 return report;
}
export async function installCaptions(directory){
 const f=n=>resolve(directory,n),script=await readFile(f('script.txt'),'utf8'),raw=await readFile(f('captions/transcript.json'),'utf8'),audio=await readFile(f('assets/narration.wav'));
 const owner=await ownerSpellings(directory,script,raw,audio),audioReview=await ownerAudioReview(directory,script,raw,audio);
 const timing=JSON.parse(raw),expected=JSON.parse(await readFile(f('review/expected-media.json'),'utf8')),words=alignCaptionWords(script,timing,{...owner.options,...audioReview.options}),cues=makeCaptionCues(words,expected.duration);
 let html=(await readFile(f('index.html'),'utf8')).replaceAll('\r\n','\n'),motion=(await readFile(f('motion.js'),'utf8')).replaceAll('\r\n','\n');
 html=html.replace(/<!-- SSS_CAPTIONS_START -->[\s\S]*?<!-- SSS_CAPTIONS_END -->\s*/g,'').replace(/\/\* SSS_CAPTION_STYLE_START \*\/[\s\S]*?\/\* SSS_CAPTION_STYLE_END \*\//g,'');
 motion=motion.replace(/\/\* SSS_CAPTION_MOTION_START \*\/[\s\S]*?\/\* SSS_CAPTION_MOTION_END \*\//g,'').trimEnd()+'\n';
 const classes=[...html.matchAll(/\bclass=["']([^"']*)["']/gi)];
 if(/data-sss-caption/i.test(html)||classes.some(match=>match[1].split(/\s+/).some(name=>name!=='caption-safe'&&/\bcaption\b/i.test(name))))throw failure('CAPTION_REVIEW_REQUIRED','Unmanaged captions already exist; refuse duplicate overlay',409);
 const bands=placementBands(html);
 const tracks=[...html.matchAll(/data-track-index=["'](\d+)["']/g)].map(m=>Number(m[1])),track=Math.max(0,...tracks)+1;
 const clips=nativeClips(cues,track);
 html=html.replace('</style>',`/* SSS_CAPTION_STYLE_START */\n${STYLE}\n/* SSS_CAPTION_STYLE_END */\n</style>`);
 const anchor=html.lastIndexOf('</div>\n<script');if(anchor<0)throw failure('INVALID_NATIVE_PATTERN','Root closing element/script loading pattern not found',409);
 html=html.slice(0,anchor)+`<!-- SSS_CAPTIONS_START -->\n${clips}\n<!-- SSS_CAPTIONS_END -->\n`+html.slice(anchor);
 motion+='\n/* SSS_CAPTION_MOTION_START */\n'+nativeMotion(cues,bands)+'\n/* SSS_CAPTION_MOTION_END */\n';
 const report={version:2,alignmentPolicy:"Exact/equivalent groups; bounded audited ASR differences; character-weighted estimated splits",lineWidthPolicy:'conservative-568px',scriptSha256:sha(script),transcriptSha256:sha(raw),audioSha256:sha(audio),ownerSpellingAuthorization:owner.authorization,...(audioReview.authorization?{ownerAudioReview:audioReview.authorization}:{}),fontPx:46,maxLines:2,maxCharactersPerSecond:26,minimumHoldSeconds:1.5,bands,words,cues};
 await writeFile(f('index.html'),html);await writeFile(f('motion.js'),motion);await writeFile(f('captions/native-captions.json'),JSON.stringify(report,null,2));
 return report;
}
export async function validateCaptions(directory){
 const f=n=>resolve(directory,n),report=JSON.parse(await readFile(f('captions/native-captions.json'),'utf8').catch(()=>{throw failure('CAPTIONS_MISSING','Native narration captions are mandatory before rendering',409);}));
 const script=await readFile(f('script.txt'),'utf8'),raw=await readFile(f('captions/transcript.json'),'utf8'),audio=await readFile(f('assets/narration.wav')),html=await readFile(f('index.html'),'utf8'),motion=await readFile(f('motion.js'),'utf8');
 if(report.scriptSha256!==sha(script)||report.transcriptSha256!==sha(raw)||report.audioSha256!==sha(audio))throw failure('CAPTION_INPUT_CHANGED','Caption source bindings changed',409);
 const owner=await ownerSpellings(directory,script,raw,audio),audioReview=await ownerAudioReview(directory,script,raw,audio);
 if(JSON.stringify(report.ownerSpellingAuthorization||null)!==JSON.stringify(owner.authorization))throw failure('CAPTION_AUTHORIZATION','Caption owner spelling audit changed',409);
 if(JSON.stringify(report.ownerAudioReview||null)!==JSON.stringify(audioReview.authorization))throw failure('CAPTION_AUTHORIZATION','Caption owner audio audit changed',409);
 if(report.lineWidthPolicy!==undefined&&report.lineWidthPolicy!=='conservative-568px')throw failure('CAPTION_READABILITY','Unknown caption width policy',409);
 const expected=JSON.parse(await readFile(f('review/expected-media.json'),'utf8')),words=alignCaptionWords(script,JSON.parse(raw),{...owner.options,...audioReview.options}),cues=makeCaptionCues(words,expected.duration,{pixelAware:report.lineWidthPolicy==='conservative-568px'});
 const bands=placementBands(html);
 if(JSON.stringify(words)!==JSON.stringify(report.words)||JSON.stringify(bands)!==JSON.stringify(report.bands)||JSON.stringify(cues)!==JSON.stringify(report.cues)||report.fontPx!==46||!html.includes(STYLE))throw failure('CAPTION_READABILITY','Caption content/timing/style differs from validated native pattern',409);
 const blocks=[...html.matchAll(/<!-- SSS_CAPTIONS_START -->([\s\S]*?)<!-- SSS_CAPTIONS_END -->/g)],styles=[...html.matchAll(/\/\* SSS_CAPTION_STYLE_START \*\/([\s\S]*?)\/\* SSS_CAPTION_STYLE_END \*\//g)],moves=[...motion.matchAll(/\/\* SSS_CAPTION_MOTION_START \*\/([\s\S]*?)\/\* SSS_CAPTION_MOTION_END \*\//g)];
 const track=Number(blocks[0]?.[1].match(/data-track-index="(\d+)"/)?.[1]);
 for(const c of cues){
  const tag=html.match(new RegExp(`<div id="${c.id}"[^>]*>`,'g'));if(tag?.length!==1||!tag[0].includes(`data-start="${c.start}"`)||!tag[0].includes(`data-duration="${round(c.end-c.start)}"`)||!motion.includes(`window.__timelines.main.set("#${c.id}",{opacity:1,visibility:"visible"},${c.start});`)||!motion.includes(`window.__timelines.main.set("#${c.id}",{opacity:0,visibility:"hidden"},${c.end});`))throw failure('CAPTION_VISIBILITY','Missing or mistimed native caption clip/visibility set',409);
  for(const p of positions(c,bands))if(!motion.includes(`window.__timelines.main.set("#${c.id}",{top:${p.top}},${p.time});`))throw failure('CAPTION_PLACEMENT','Caption position differs from native clip band annotation',409);
  for(const line of c.lines)if(!html.includes(`<span class="sss-caption-line">${escape(line)}</span>`))throw failure('CAPTION_TEXT_CHANGED','Caption text differs from approved narration',409);
 }
 if(blocks.length!==1||styles.length!==1||moves.length!==1||!Number.isInteger(track)||blocks[0][1].trim()!==nativeClips(cues,track)||styles[0][1].trim()!==STYLE||moves[0][1].trim()!==nativeMotion(cues,bands))throw failure('CAPTION_CONTENT_CHANGED','Controller-owned caption regions contain unverified content',409);
 return {ok:true,cues:cues.length,words:words.length,minimumHoldSeconds:Math.min(...cues.map(c=>c.end-c.start)),maximumCharactersPerSecond:Math.max(...cues.map(c=>c.text.length/(c.end-c.start))),fontPx:46};
}
