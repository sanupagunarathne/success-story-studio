// Episode job operations only; compositions remain native HTML/SVG/GSAP.
import { readFile, writeFile, stat, realpath, copyFile, mkdir, readdir } from 'node:fs/promises';
import { resolve, dirname, delimiter, relative, sep, isAbsolute } from 'node:path';
import { projectRoot } from './config.mjs';
import { runProcess } from './process.mjs';
import { verifyVideo } from './media-verify.mjs';
import { sha, failure } from './common.mjs';
import { createTtsJob } from './jobs.mjs';
import { checkDependencies,ttsReady } from './dependencies.mjs';
import { transcriptionReady } from './whisper.mjs';
import { researchEpisode,validateNarration,admittedSource } from './research.mjs';
import {reviewArtifacts} from './review-files.mjs';
import {platforms,metadataFor} from './platform-metadata.mjs';
import {randomUUID} from 'node:crypto';
import {admitNative,requirePreRender} from './pre-render.mjs';
import {validateCaptions,prepareVisualTiming} from './captions.mjs';
import { microvmStage } from './microvm.mjs';
import {narrationSpeedPlan} from './narration-speed.mjs';
const allowed=new Set(['preflight','init','research','script','narration','timing','composition','render','verify','review']);
export function visualReviewInputs(mainMarkup,thumbnailMarkup,motionSource,design){
 if([mainMarkup,thumbnailMarkup,motionSource,design].some(value=>typeof value!=='string'||Buffer.byteLength(value)>262144))throw failure('VISUAL_PACKET_TOO_LARGE','Full visual context exceeds the bounded critic packet',409);
 const text=html=>html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ');
 return {creativePolicy:'character-driven-v1',mainText:text(mainMarkup),thumbnailText:text(thumbnailMarkup),mainMarkup,thumbnailMarkup,motionSource,design};
}
export function matchesReviewedVisuals(current,reviewed){
 const clean=text=>text.replaceAll('\r\n','\n').split('\n').filter(line=>line.trim()).join('\n');
 const main=current.mainMarkup.replace(/<!-- SSS_CAPTIONS_START -->[\s\S]*?<!-- SSS_CAPTIONS_END -->\s*/g,'').replace(/\/\* SSS_CAPTION_STYLE_START \*\/[\s\S]*?\/\* SSS_CAPTION_STYLE_END \*\/\n?/g,'');
 const motion=current.motionSource.replace(/\/\* SSS_CAPTION_MOTION_START \*\/[\s\S]*?\/\* SSS_CAPTION_MOTION_END \*\//g,'');
 return clean(main)===clean(reviewed.mainMarkup)&&clean(motion)===clean(reviewed.motionSource)&&current.thumbnailMarkup===reviewed.thumbnailMarkup&&current.design===reviewed.design;
}
export function episodeId(body) {
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||typeof body.episodeId!=='string'||!/^\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.episodeId)||body.episodeId.length>80)throw failure('INVALID_REQUEST','Supply only a local episodeId in NNN-topic form');
 return body.episodeId;
}
export function rendererEnvironment(config) {
 const env={};
 for(const [key,value] of Object.entries(process.env))if(['SYSTEMROOT','WINDIR','COMSPEC','TEMP','TMP','USERPROFILE','LOCALAPPDATA','APPDATA','PROGRAMFILES','PROGRAMFILES(X86)','PATH','PATHEXT','NUMBER_OF_PROCESSORS','PROCESSOR_ARCHITECTURE'].includes(key.toUpperCase()))env[key]=value;
 env.PATH=`${dirname(config.ffmpeg)}${delimiter}${env.PATH||env.Path||''}`;
 Object.assign(env,{HYPERFRAMES_FFMPEG_PATH:config.ffmpeg,HYPERFRAMES_FFPROBE_PATH:config.ffprobe,HYPERFRAMES_CACHE_DIR:config.cacheRoot,HYPERFRAMES_NO_TELEMETRY:'1',HYPERFRAMES_PYTHON:config.python,ORT_DISABLE_TELEMETRY:'1'});
 return env;
}
export function requireContainedPath(root,canonical) {
 const rel=relative(root,canonical);
 if(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep)||resolve(root,rel)!==canonical)throw failure('INVALID_PATH','Episode files must remain inside their canonical episode directory',409);
 return canonical;
}
async function within(root,path){return requireContainedPath(root,await realpath(path));}
export async function episodeStage(stage,body,config) {
 if(!allowed.has(stage))throw failure('NOT_FOUND','Unknown episode stage',404);
 if(stage==='init'){
  const keys=['episodeId','topic','topicKey','sources','voice','speed'];
  if(!body||Object.keys(body).some(k=>!keys.includes(k)))throw failure('INVALID_REQUEST','Invalid episode setup fields');
  const id=episodeId({episodeId:body.episodeId});
  if(typeof body.topic!=='string'||body.topic.length<10||body.topic.length>180||typeof body.topicKey!=='string'||!/^[a-z0-9-]+$/.test(body.topicKey)||!Array.isArray(body.sources)||body.sources.length<2||body.sources.length>4||!['am_adam','af_nova'].includes(body.voice)||!Number.isFinite(body.speed)||body.speed<.85||body.speed>1.15)throw failure('INVALID_REQUEST','A topic, stable key, 2-4 primary sources and retained voice settings are required');
  for(const source of body.sources)admittedSource(source);
  await microvmStage('preflight',id,config);
  const root=await realpath(resolve(projectRoot,'production/episodes')),directory=resolve(root,id);
  if(await stat(directory).catch(()=>null)){const current=JSON.parse(await readFile(resolve(directory,'brief.json'),'utf8'));if(keys.every(k=>JSON.stringify(current[k])===JSON.stringify(body[k])))return {episodeId:id,status:'initialized',cached:true};throw failure('EPISODE_EXISTS','Existing episode topic/input cannot be overwritten',409);}
  const ledger=JSON.parse(await readFile(resolve(root,'topics.json'),'utf8'));if(ledger.some(e=>e.topicKey===body.topicKey))throw failure('DUPLICATE_TOPIC','Topic already reserved',409);
  await mkdir(directory);for(const name of ['research','review','captions','assets','skills'])await mkdir(resolve(directory,name));
  await writeFile(resolve(directory,'brief.json'),JSON.stringify(body,null,2));
  for(const name of ['barlow.woff2','OFL-Barlow.txt','gsap.min.js'])await copyFile(resolve(projectRoot,name==='barlow.woff2'?'assets/fonts/barlow-condensed-900.woff2':name==='OFL-Barlow.txt'?'assets/fonts/OFL-Barlow.txt':'assets/vendor/gsap.min.js'),resolve(directory,'assets',name));
  const skills=config.skillsRoot;
  for(const [source,name]of [['hyperframes/SKILL.md','hyperframes.md'],['hyperframes/house-style.md','house-style.md'],['gsap/SKILL.md','gsap.md']])await copyFile(resolve(skills,source),resolve(directory,'skills',name));
  // A small source-derived reference avoids repeatedly reading broad API examples.
  const nativeSkill=await readFile(resolve(skills,'hyperframes/SKILL.md'),'utf8');
  const sections=['## Timeline Contract','## Rules (Non-Negotiable)'];
  let reference='Source: installed HyperFrames skill. Full references remain local. Follow composition-instructions.md for the episode contract.\n';
  for(const heading of sections){const start=nativeSkill.indexOf(heading);if(start<0)throw failure('SKILL_INTEGRITY','Required installed native guidance is missing',409);const end=nativeSkill.indexOf('\n## ',start+heading.length);reference+='\n'+nativeSkill.slice(start,end<0?undefined:end);}
  await writeFile(resolve(directory,'skills/composition-reference.md'),reference);
  return {episodeId:id,status:'initialized',manualCreativeWork:false};
 }
 const id=episodeId(body);
 if(stage==='preflight')return microvmStage('preflight',id,config);
 const episodes=await realpath(resolve(projectRoot,'production/episodes'));
 const directory=await within(episodes,resolve(episodes,id));
 if(directory!==resolve(episodes,id))throw failure('INVALID_PATH','Episode symlinks are not admitted',409);
 const file=name=>resolve(directory,name),json=async name=>JSON.parse(await readFile(await within(directory,file(name)),'utf8'));
 const save=async(name,value)=>writeFile(file(name),JSON.stringify(value,null,2));
 const startedAt=new Date().toISOString(),start=performance.now();
 // Detect pre-existing linked outputs before tools write through them.
 for(const name of ['assets','captions','research','review']){await mkdir(file(name),{recursive:true});if(await realpath(file(name))!==file(name))throw failure('INVALID_PATH','Episode subdirectory aliases are not admitted',409);}
 for(const name of ['assets/narration.wav','episode.mp4','thumbnail.jpg'])if(await stat(file(name)).catch(()=>null))await within(directory,file(name));
 const env=rendererEnvironment(config);
 async function approvedInputs(){
  const approval=await json('review/approved-inputs.json').catch(()=>{throw failure('SUPERVISION_REQUIRED','Native composition requires supervised source and frame review',409);});
  for(const required of ['index.html','motion.js','assets/gsap.min.js','assets/narration.wav','script.txt','captions/transcript.json'])if(!approval.files?.[required])throw failure('INVALID_APPROVAL','Approval must bind source, script, timing and narration',409);
  for(const [name,hash] of Object.entries(approval.files)){
   if(name.includes('..')||name.includes(':')||name.includes('\\')||name.startsWith('/')||name.startsWith('.'))throw failure('INVALID_APPROVAL','Invalid approved path',409);
   if(sha(await readFile(await within(directory,file(name))))!==hash)throw failure('INPUT_CHANGED','Approved inputs changed; review again',409);
  }
  const html=await readFile(file('index.html'),'utf8'),motion=await readFile(file('motion.js'),'utf8');
  if(!html.includes("connect-src 'none'")||!html.includes("default-src 'none'")||/<(iframe|object|embed)\b/i.test(html)||/\b(fetch|XMLHttpRequest|WebSocket|EventSource|Worker|eval|Function)\s*\(/.test(motion)||/\bimport\s|\brequire\s*\(/.test(motion))throw failure('UNSAFE_COMPOSITION','Composition exceeds offline reviewed contract',409);
  for(const match of html.matchAll(/\bsrc=["']([^"']+)["']/g))if(!(match[1].startsWith('assets/')||match[1]==='motion.js')||!approval.files[match[1]])throw failure('UNSAFE_ASSET','Executable and media inputs must be approved local files',409);
  return approval;
 }
 try{
  let result;
  if(stage==='research'){
   const brief=await json('brief.json');if(typeof brief.topicKey!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(brief.topicKey))throw failure('INVALID_BRIEF','Stable topicKey required for duplicate prevention',409);const ledger=await readFile(resolve(episodes,'topics.json'),'utf8').then(JSON.parse);
   if(ledger.some(e=>e.topicKey===brief.topicKey&&e.episodeId!==id))throw failure('DUPLICATE_TOPIC','This story already exists in the topic ledger',409);
   if(await stat(file('research/evidence-packet.json')).catch(()=>null)){result={...(await json('research/evidence-packet.json')),cached:true};}else if(await stat(file('research/candidate.json')).catch(()=>null)){const candidate=await json('research/candidate.json');result={status:candidate.narration?'needs_editorial_review':'needs_editorial_rewrite',cached:true,audioGenerated:false,publicationReady:false,candidateSha256:sha(await readFile(file('research/candidate.json')))};}else result=await researchEpisode(directory,config);
   if(!ledger.some(e=>e.episodeId===id)){ledger.push({episodeId:id,topicKey:brief.topicKey,status:'research-reserved'});await writeFile(resolve(episodes,'topics.json'),JSON.stringify(ledger,null,2));}
  }else if(stage==='script'){
   if(await stat(file('script.txt')).catch(()=>null)){const approval=await json('research/editorial-approval.json');if(approval.approved&&sha(await readFile(file('script.txt')))===approval.scriptSha256&&sha(await readFile(file('research/candidate.json')))===approval.candidateSha256)return {episodeId:id,stage,status:'completed',cached:true};throw failure('SCRIPT_EXISTS','Existing script does not match its admission record',409);}
   const worker=await microvmStage('script',id,config);
   if(worker.status==='script_correction_pending'||worker.status==='script_corrections_exhausted')throw Object.assign(failure(worker.status==='script_correction_pending'?'SCRIPT_CORRECTION_PENDING':'SCRIPT_CORRECTIONS_EXHAUSTED','Independent factual review requires correction; unsupported content remains blocked',409),{correctionAttemptsUsed:worker.correctionAttemptsUsed});
   const draft=await json('research/script-agent.json'),review=await json('research/script-review.json'),sources=await json('research/sources.json');
   const checked=validateNarration(draft.narration,'stop');
   if(!Array.isArray(draft.uncertainClaims)||draft.uncertainClaims.some(note=>!review.uncertaintyAssessment?.some(a=>a.note===note&&a.assertedInNarration===false&&typeof a.resolution==='string'&&a.resolution.length>10))||review.supported!==true||!Array.isArray(review.issues)||review.issues.length)throw failure('FACT_REVIEW_REQUIRED','Isolated evidence critic did not accept the script',409);
   if(!Array.isArray(draft.claims)||draft.claims.length<8)throw failure('EVIDENCE_REQUIRED','Sentence-level primary-source evidence is required',409);
   for(const claim of draft.claims){const source=sources.find(s=>s.id===claim.sourceId);if(!source||typeof claim.quote!=='string'||claim.quote.length<25||claim.quote.length>650||!source.text.includes(claim.quote)||![draft.narration,draft.title,draft.description].some(text=>typeof text==='string'&&text.includes(claim.sentence)))throw failure('EVIDENCE_MISMATCH','Claim evidence is not an exact retrieved passage',409);}
   for(const sentence of draft.narration.split(/(?<=[.!?])\s+/))if(!draft.claims.some(c=>c.sentence===sentence.trim()))throw failure('EVIDENCE_COVERAGE','Every spoken sentence must have evidence',409);
   await writeFile(file('script.txt'),draft.narration);
   await save('research/candidate.json',{...draft,...checked,semanticApproval:'Separate isolated Codex critic accepted; final owner approval pending',publicationReady:false});
   await save('research/editorial-approval.json',{approved:true,method:'Automated source-grounded writing and separate evidence critic',candidateSha256:sha(await readFile(file('research/candidate.json'))),scriptSha256:sha(draft.narration),ownerApproval:false});
   const brief=await json('brief.json');await save('brief.json',{...brief,title:draft.title,description:draft.description});
   result={status:'completed',wordCount:checked.wordCount,manualRewrite:false,writer:'isolated Codex',evidenceCriticPassed:true,correctionAttemptsUsed:worker.correctionAttemptsUsed||0};
  }else if(stage==='narration'){
   const review=await json('research/editorial-approval.json').catch(()=>{throw failure('EDITORIAL_REVIEW_REQUIRED','Review script and every factual clause against the retrieved sources first',409);});
   if(!review.approved||sha(await readFile(file('research/candidate.json')))!==review.candidateSha256||sha(await readFile(file('script.txt')))!==review.scriptSha256)throw failure('EDITORIAL_REVIEW_REQUIRED','Editorial approval does not match current script/candidate',409);
   const brief=await json('brief.json');if(!['am_adam','af_nova'].includes(brief.voice)||!Number.isFinite(brief.speed)||brief.speed<.85||brief.speed>1.15)throw failure('INVALID_BRIEF','Use a retained voice and speed within 0.85-1.15',409);
   if(await stat(file('assets/narration.wav')).catch(()=>null)){const receipt=await json('review/narration-receipt.json');if(receipt.audioSha256!==sha(await readFile(file('assets/narration.wav'))))throw failure('INPUT_CHANGED','Narration changed',409);return {...receipt,cached:true};}
   if(!ttsReady(await checkDependencies(config)))throw failure('DEPENDENCY_UNAVAILABLE','Existing native TTS dependencies are required; no download attempted',503);
   const narration=await readFile(file('script.txt'),'utf8');
   const speedPlan=await narrationSpeedPlan(episodes,narration.trim().split(/\s+/u).length,brief.voice,brief.speed);
   await save('review/narration-speed-plan.json',speedPlan);
   result=await createTtsJob({topic:brief.topic,narration,voice:brief.voice,speed:speedPlan.speed},{...config,env});
   await copyFile(result.audioPath,file('assets/narration.wav'));
   await save('review/narration-job.json',result);result.audioSha256=sha(await readFile(file('assets/narration.wav')));
   if(result.durationSeconds<59||result.durationSeconds>88)throw failure('DURATION_REVIEW_REQUIRED','Actual narration falls outside the production duration band; manual script/speed review required',409);
  }else if(stage==='timing'){
   if(!await transcriptionReady(config))throw failure('DEPENDENCY_UNAVAILABLE','Existing pinned Whisper runtime/model required',503);
   if(await stat(file('captions/transcript.json')).catch(()=>null)){const receipt=await json('review/timing-receipt.json');if(receipt.audioSha256!==sha(await readFile(file('assets/narration.wav')))||receipt.transcriptSha256!==sha(await readFile(file('captions/transcript.json'))))throw failure('INPUT_CHANGED','Timing inputs changed',409);return {...receipt,cached:true};}
   const timingEnv={...env,HYPERFRAMES_CACHE_DIR:config.timingCache,HYPERFRAMES_WHISPER_PATH:config.whisper};
   const native=await runProcess(process.execPath,[config.cli,'transcribe',file('assets/narration.wav'),'--engine','whisper','--model','tiny.en','--language','en','--no-runtime-install','--dir',file('captions'),'--timeout',String(config.transcribeTimeoutMs),'--json'],{onSpawn:config.onSpawn,env:timingEnv,cwd:directory,timeoutMs:config.transcribeTimeoutMs+30000,captureFailureOutput:true});
   await writeFile(file('review/transcribe-native.log'),native.stdout+'\n'+native.stderr);
   const transcript=await json('captions/transcript.json');if(!Array.isArray(transcript)||transcript.length<80||transcript.some(w=>!Number.isFinite(w.start)||w.end<w.start))throw failure('INVALID_TIMING','Native word timestamps require inspection',409);
   result={status:'completed',words:transcript.length,method:'native Whisper tiny.en',audioSha256:sha(await readFile(file('assets/narration.wav'))),transcriptSha256:sha(await readFile(file('captions/transcript.json'))),captionReview:'Controller aligns exact approved display words against raw measured spans before render'};
  }else if(stage==='composition'){
   if(await stat(file('review/approved-inputs.json')).catch(()=>null)){await approvedInputs();await requirePreRender(directory);return {episodeId:id,stage,status:'completed',cached:true};}
   const job=await json('review/narration-job.json'),duration=Math.ceil((job.durationSeconds+1.2)*30)/30;
   await save('review/expected-media.json',{width:1080,height:1920,fps:30,frameCount:Math.round(duration*30),duration});
   if(!await stat(file('assets/music.wav')).catch(()=>null))await runProcess(config.ffmpeg,['-y','-i',config.productionMusic,'-t',String(duration),'-af',`afade=t=out:st=${duration-3}:d=3`,file('assets/music.wav')],{onSpawn:config.onSpawn,env,timeoutMs:30000});
   await writeFile(file('composition-instructions.md'),await readFile(resolve(projectRoot,'docs/NATIVE-AGENT.md'),'utf8'));
   const saved=await json('review/native-check.json').catch(()=>null);
   const reusable=saved?.ok&&await stat(file('index.html')).catch(()=>null)&&await stat(file('motion.js')).catch(()=>null)&&await stat(file('thumbnail/index.html')).catch(()=>null);
   if(!reusable){
    const draft=await json('research/script-agent.json');
    await writeFile(file('visual-direction.md'),'Separate visual guidance; approved script.txt remains the only narration. All actions are conceptual unless explicitly source-grounded.\n'+JSON.stringify(draft.visualDirection||[],null,2));
    await prepareVisualTiming(directory);await microvmStage('composition',id,config);
   }
   const visualHTML=await readFile(file('index.html'),'utf8'),thumbnailHTML=await readFile(file('thumbnail/index.html'),'utf8'),motionSource=await readFile(file('motion.js'),'utf8');
   const visualInputs=visualReviewInputs(visualHTML,thumbnailHTML,motionSource,await readFile(file('DESIGN.md'),'utf8'));
   if(await stat(file('captions/native-captions.json')).catch(()=>null)){
    await validateCaptions(directory);
    const packet=await json('review/visual-claims.json'),{inputHash,...reviewed}=packet;
    if(sha(JSON.stringify(reviewed))!==inputHash||!matchesReviewedVisuals(visualInputs,reviewed))throw failure('VISUAL_REVIEW_STALE','Underlying artwork changed after visual review; no cached approval can be reused',409);
   }else await save('review/visual-claims.json',{...visualInputs,inputHash:sha(JSON.stringify(visualInputs))});
   await microvmStage('visual-review',id,config);
   result=await admitNative(directory,id,config);
  }else if(stage==='render'){
   await approvedInputs();await requirePreRender(directory);
   const inputApprovalSha256=sha(await readFile(file('review/approved-inputs.json')));
   if(await stat(file('episode.mp4')).catch(()=>null)){const hash=sha(await readFile(file('episode.mp4'))),receipt=await json('review/render-receipt.json').catch(()=>null);if(receipt&&receipt.inputApprovalSha256!==inputApprovalSha256)throw failure('RENDER_VERSION_CHANGED','Preserve the old render before replacing changed source',409);if(receipt&&receipt.outputSha256!==hash)throw failure('INPUT_CHANGED','Rendered output changed',409);if(receipt)return {...receipt,cached:true};result={status:'completed',outputSha256:hash,recovered:true,independentVerificationPending:true};}else
   result=await microvmStage('render',id,config);result.outputSha256=sha(await readFile(file('episode.mp4')));result.inputApprovalSha256=inputApprovalSha256;
  }else if(stage==='verify'){
   const approval=await approvedInputs(), resultMedia=await verifyVideo(file('episode.mp4'),file('assets/narration.wav'),await json('review/expected-media.json'),{...config,env},approval.files['assets/narration.wav']);
   await save('review/media-verification.json',resultMedia);result={status:'completed',technicalPassed:resultMedia.technicalPassed,outputSha256:resultMedia.outputSha256,publicationReady:false};
  }else{
   const approved=await approvedInputs(),verified=await json('review/media-verification.json');
   if(!verified.technicalPassed||sha(await readFile(file('episode.mp4')))!==verified.outputSha256)throw failure('NOT_VERIFIED','Current rendered video requires technical verification',409);
   await microvmStage('thumbnail',id,config);
   await runProcess(config.ffmpeg,['-y','-i',file('thumbnail.png'),'-frames:v','1','-q:v','2',file('thumbnail.jpg')],{onSpawn:config.onSpawn,env,timeoutMs:30000});
   const brief=await json('brief.json');
   const publication={brand:'BeyondOrdinary',tagline:'Extraordinary stories. Real people.',title:brief.title||brief.topic,description:brief.description||brief.topic,sources:(await json('research/sources.json')).map(s=>s.url),publicationApproved:false};
   publication.platforms=Object.fromEntries(platforms.map(platform=>[platform,metadataFor(platform,publication)]));await save('publication.json',publication);
   await copyFile(resolve(projectRoot,'docs/MEDIA-PROVENANCE.md'),file('research/ASSET-LICENSES.md'));
   await save('research/asset-provenance.json',{brand:'BeyondOrdinary',artwork:'Agent-authored original conceptual SVG/CSS; owner originality review pending',sourceImageryReused:false,licensePolicySha256:sha(await readFile(file('research/ASSET-LICENSES.md'))),inputs:approved.files,rightsCleared:false});
   const artifacts=await reviewArtifacts(directory);
   let binding=await json('review/review-binding.json').catch(()=>null);
   if(!binding||binding.outputSha256!==verified.outputSha256||binding.artifactHash!==artifacts.hash||binding.revoked)binding={reviewId:randomUUID(),outputSha256:verified.outputSha256,artifactHash:artifacts.hash,files:artifacts.files,createdAt:new Date().toISOString()};
   await save('review/review-binding.json',binding);
   result={status:'awaiting_owner_review',episodeId:id,title:brief.title||brief.topic,video:file('episode.mp4'),thumbnail:file('thumbnail.jpg'),composition:file('index.html'),script:file('script.txt'),sources:file('research/sources.json'),rights:resolve(projectRoot,'docs/MEDIA-PROVENANCE.md'),metadata:file('publication.json'),artifactHash:binding.artifactHash,reviewId:binding.reviewId,outputSha256:binding.outputSha256,publicationReady:false};
  }
  const receipt={episodeId:id,stage,...result,startedAt,completedAt:new Date().toISOString(),seconds:(performance.now()-start)/1000};await save('review/'+stage+'-receipt.json',receipt);return receipt;
 }catch(error){await save('review/'+stage+'-failure.json',{stage,status:'failed',code:error.code||'STAGE_FAILED',message:String(error.message).slice(0,1000),startedAt,completedAt:new Date().toISOString()}).catch(()=>{});throw error;}
}
