// Durable production bookkeeping only. n8n owns waits, scheduling and owner controls.
import {readFile,writeFile,rename,mkdir,readdir,appendFile,realpath} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {projectRoot} from './config.mjs';
import {episodeId,episodeStage} from './episode.mjs';
import {reviewArtifacts} from './review-files.mjs';
import {discoverStory} from './research.mjs';
import {failure,sha} from './common.mjs';
import {dailyStart,dailyClaimable} from './daily.mjs';
const stages=['discover','research','script','narration','timing','composition','render','verify','review'];
const finished=new Set(['awaiting_owner_review','failed']);
const root=resolve(projectRoot,'production/automation');
async function setup(){await mkdir(root,{recursive:true});if(await realpath(root)!==root)throw failure('INVALID_PATH','Automation directory alias refused',409);}
async function read(path,fallback){try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}}
async function save(path,value){const temp=path+'.pending';await writeFile(temp,JSON.stringify(value,null,2));await rename(temp,path);}
function publicState(job,requestKey){return {jobKey:job.jobKey,requestKey,episodeId:job.episodeId,status:job.status,stage:stages[job.index],retryAt:job.retryAt,error:job.error,startedAt:job.startedAt,elapsedSeconds:(Date.now()-Date.parse(job.startedAt))/1000,review:job.review,reviewId:job.review?.reviewId,outputSha256:job.review?.outputSha256};}
function fields(body,names){if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!names.includes(k)))throw failure('INVALID_REQUEST','Unexpected automation input');}
function requestKey(value){if(typeof value!=='string'||!/^[A-Za-z0-9-]{1,80}$/.test(value))throw failure('INVALID_REQUEST','Valid execution request key required');return value;}
function jobFile(key){if(typeof key!=='string'||! /^[a-f0-9-]{36}$/.test(key))throw failure('INVALID_REQUEST','Invalid local job identity');return resolve(root,key+'.json');}
export async function event(type,data){await setup();const entry={at:new Date().toISOString(),brand:'BeyondOrdinary',type,...data};await appendFile(resolve(root,'notifications.jsonl'),JSON.stringify(entry)+'\n');await save(resolve(root,'latest-notification.json'),entry);return entry;}
export function recoverable(error){if(error.code==='MICROVM_STAGE_FAILED')return false;if(/AUTH|SECURITY|UNSAFE|INVALID|FACT|EVIDENCE|INPUT_CHANGED|QUOTA/.test(error.code||''))return false;return ['BUSY','SOURCE_TRANSIENT','DISCOVERY_UNAVAILABLE','ETIMEDOUT','ECONNRESET','EAI_AGAIN','UND_ERR_CONNECT_TIMEOUT'].includes(error.code)||['fetch failed','other side closed'].some(x=>String(error.message).includes(x));}
export function retryPlan(error,job,config,now=Date.now()){
 const limit=config.quotaWaitSeconds??3600,reset=Date.parse(error.retryAt||''),wait=(reset-now)/1000;
 if(error.code==='QUOTA_WAIT'&&Number.isFinite(wait)&&wait>0&&wait<=limit&&job.quotaWaits<2&&job.waitedSeconds+wait<=limit)return {status:'waiting',retryAt:error.retryAt,quotaWaits:job.quotaWaits+1,waitedSeconds:job.waitedSeconds+wait};
 const stage=stages[job.index];if(recoverable(error)&&(job.attempts[stage]||0)<2)return {status:'waiting',retryAt:new Date(now+15000*((job.attempts[stage]||0)+1)).toISOString(),attempts:{...job.attempts,[stage]:(job.attempts[stage]||0)+1}};
 return null;
}
export function scriptRecovery(job,error,allowAlternative=true){
 if(error.code==='SCRIPT_CORRECTION_PENDING')return 'correct';
 if(error.code==='SCRIPT_CORRECTIONS_EXHAUSTED'&&!job.alternativeUsed&&allowAlternative)return 'alternative';
 return null;
}
export function captionRecovery(job,resumeOnly){return resumeOnly===true&&job?.status==='failed'&&job.index===5&&(['CAPTION_ALIGNMENT','CAPTION_READABILITY','CAPTION_REVIEW_REQUIRED'].includes(job.error?.code)||job.error?.code==='MICROVM_STAGE_FAILED'&&/CAPTION_BROWSER_READABILITY/.test(job.error?.message||''));}
export function thumbnailRecovery(job,resumeOnly,attempts,nativeCheck){
 return resumeOnly===true&&job?.status==='failed'&&job.index===5&&job.error?.code==='ENOENT'&&/thumbnail[\\/]index\.html/.test(job.error?.message||'')&&attempts?.length===1&&nativeCheck?.ok===true;
}
async function checkpoint(job){job.updatedAt=new Date().toISOString();await save(jobFile(job.jobKey),job);}
async function begin(body){
 fields(body,['requestKey','resumeOnly']);if(body.resumeOnly!==undefined&&typeof body.resumeOnly!=='boolean')throw failure('INVALID_REQUEST','resumeOnly must be boolean');const key=requestKey(body.requestKey);await setup();
 const pointer=await read(resolve(root,'current.json'),null);const current=pointer&&await read(jobFile(pointer.jobKey),null);
 if(current?.episodeId&&body.resumeOnly===true){
  const dir=resolve(projectRoot,'production/episodes',episodeId({episodeId:current.episodeId}));
  const attempts=await read(resolve(dir,'review/agent-composition-attempts.json'),null),nativeCheck=await read(resolve(dir,'review/native-check.json'),null);
  if(thumbnailRecovery(current,true,attempts,nativeCheck)){
   const editorial=await read(resolve(dir,'research/editorial-approval.json'),null),audio=await read(resolve(dir,'review/narration-receipt.json'),null),timing=await read(resolve(dir,'review/timing-receipt.json'),null);
   for(const [name,hash]of [['script.txt',editorial?.scriptSha256],['assets/narration.wav',audio?.audioSha256],['captions/transcript.json',timing?.transcriptSha256]])if(!hash||sha(await readFile(resolve(dir,name)))!==hash)throw failure('INPUT_CHANGED','Saved composition recovery inputs changed',409);
   const archive=resolve(root,current.jobKey+'.before-thumbnail-admission.json');if(!await read(archive,null))await save(archive,current);
   current.status='progress';current.resumedAt=new Date().toISOString();delete current.failedAt;delete current.error;await checkpoint(current);
   await event('resumed_for_remaining_standard_composition_correction',{jobKey:current.jobKey,episodeId:current.episodeId,attemptsUsed:attempts.length,maxAttempts:2});return publicState(current,key);
  }
 }
 if(captionRecovery(current,body.resumeOnly)){
  const archive=resolve(root,current.jobKey+'.before-caption-alignment.json');if(!await read(archive,null))await save(archive,current);
  current.status='progress';current.resumedAt=new Date().toISOString();delete current.failedAt;delete current.error;await checkpoint(current);await event('resumed_for_deterministic_caption_alignment',{jobKey:current.jobKey,episodeId:current.episodeId});return publicState(current,key);
 }
 if(current?.status==='failed'&&current.error?.code==='FACT_REVIEW_REQUIRED'&&current.index===2&&!current.scriptCorrectionRecoveryEnabled){
  const archive=resolve(root,current.jobKey+'.before-script-corrections.json');if(!await read(archive,null))await save(archive,current);
  current.status='progress';current.scriptCorrectionRecoveryEnabled=true;current.resumedAt=new Date().toISOString();current.correctionCounts={};delete current.failedAt;delete current.error;
  await checkpoint(current);await event('resumed_for_bounded_script_correction',{jobKey:current.jobKey,episodeId:current.episodeId});return publicState(current,key);
 }
 if(current?.status==='awaiting_owner_review'){
  const request=await read(resolve(projectRoot,'production/episodes',current.episodeId,'review/correction-request.json'),null);
  if(request?.pending){
   const prior=await read(resolve(projectRoot,'production/episodes',current.episodeId,'review/media-verification.json'),null);
   if(request.kind!=='caption-only'||request.fromOutputSha256!==prior?.outputSha256)throw failure('INVALID_REVISION','Correction request does not bind the previous verified video',409);
   const archive=resolve(root,current.jobKey+'.before-caption-revision.json');if(!await read(archive,null))await save(archive,current);
   current.previousDeliveries=[...(current.previousDeliveries||[]),{...current.review,outputSha256:prior.outputSha256}];current.status='progress';current.index=6;current.captionRevisionStartedAt=new Date().toISOString();delete current.completedAt;delete current.review;
   request.pending=false;request.consumedAt=new Date().toISOString();await save(resolve(projectRoot,'production/episodes',current.episodeId,'review/correction-request.json'),request);await checkpoint(current);return publicState(current,key);
  }
 }
 if(current&&(!finished.has(current.status)||current.initialRequestKey===key))return publicState(current,key);
 if(body.resumeOnly)throw failure('NO_RESUMABLE_JOB','No authorized unfinished or correction checkpoint exists',409);
 const job={jobKey:randomUUID(),initialRequestKey:key,status:'progress',index:0,startedAt:new Date().toISOString(),attempts:{},quotaWaits:0,waitedSeconds:0,history:[]};
 await checkpoint(job);await save(resolve(root,'current.json'),{jobKey:job.jobKey});await event('started',{jobKey:job.jobKey});return publicState(job,key);
}
async function startDaily(body){
 fields(body,['requestKey']);const key=requestKey(body.requestKey);await setup();
 const pointer=await read(resolve(root,'current.json'),null),current=pointer&&await read(jobFile(pointer.jobKey),null);
 const result=await dailyStart(root,current,(requestKey,resumeOnly)=>begin({requestKey,resumeOnly}));
 if(!result.jobKey)return result;
 const job=await read(jobFile(result.jobKey),null);if(!job)throw failure('JOB_NOT_FOUND','Daily checkpoint is missing; inspect ledger',409);
 // An execution owns the polling loop. A restart may take over only after a
 // bounded stage/wait grace, while holding the cross-process production lease.
 if(!finished.has(job.status)){
  if(!dailyClaimable(job,key,result.dailyExisting,result.productionDate))return {status:'attached',jobKey:job.jobKey,productionDate:result.productionDate};
  job.dailyOwner=key;await checkpoint(job);
 }
 return {...publicState(job,key),productionDate:result.productionDate,dailyExisting:!!result.dailyExisting};
}
async function discover(job,config){
 const base=resolve(projectRoot,'production/episodes');const entries=await readdir(base);const next=Math.max(0,...entries.map(x=>Number(x.match(/^(\d{3})-/)?.[1]||0)))+1;
 if(next>999)throw failure('EPISODE_LIMIT','Episode numbering needs owner review',409);
 const admission=await episodeStage('preflight',{episodeId:`${String(next).padStart(3,'0')}-automatic`},config);
 if(admission.status==='quota_wait')throw Object.assign(failure('QUOTA_WAIT','Ordinary subscription allowance reset required',503),{retryAt:admission.retryAt});
 const ledger=await read(resolve(base,'topics.json'),[]);const selection=await discoverStory(ledger,{year:config.discoveryYear});
 const id=`${String(next).padStart(3,'0')}-${selection.slug}`;const brief={episodeId:id,topic:selection.topic,topicKey:selection.topicKey,sources:selection.sources.map(s=>s.url),voice:config.productionVoice||'am_adam',speed:config.productionSpeed||.95};
 // Persist selection before init, so a transient init failure never chooses a new story.
 job.selection={brief,sources:selection.sources,discovery:selection.discovery,entities:selection.entities};await checkpoint(job);
 await initializeSelection(job,config);
}
async function initializeSelection(job,config){
 const {brief,sources,discovery,entities}=job.selection;await episodeStage('init',brief,config);job.episodeId=brief.episodeId;
 const dir=resolve(projectRoot,'production/episodes',brief.episodeId,'research');
 await save(resolve(dir,'sources.json'),sources);await save(resolve(dir,'discovery.json'),discovery);
 await save(resolve(dir,'evidence-packet.json'),{status:'isolated_script_agent_required',topic:brief.topic,sources:sources.map(s=>({id:s.id,url:s.url,sha256:s.sha256})),sourceGroundingVerified:false,narrationGenerated:false,publicationReady:false});
 const ledgerPath=resolve(projectRoot,'production/episodes/topics.json'),ledger=await read(ledgerPath,[]);
 if(!ledger.some(x=>x.episodeId===brief.episodeId)){if(ledger.some(x=>x.topicKey===brief.topicKey||entities.some(e=>x.entities?.includes(e))))throw failure('DUPLICATE_TOPIC','Discovered subject already reserved',409);ledger.push({episodeId:brief.episodeId,topicKey:brief.topicKey,entities,title:brief.topic,status:'research-reserved'});await save(ledgerPath,ledger);}
}
async function step(body,config){
 fields(body,['jobKey','requestKey']);const key=requestKey(body.requestKey);await setup();const job=await read(jobFile(body.jobKey),null);if(!job)throw failure('JOB_NOT_FOUND','Production checkpoint not found',404);
 if(finished.has(job.status))return publicState(job,key);
 if(job.dailyOwner&&job.dailyOwner!==key)return {status:'attached',jobKey:job.jobKey,episodeId:job.episodeId};
 if(job.retryAt&&Date.parse(job.retryAt)>Date.now())return publicState(job,key);
 job.status='progress';delete job.retryAt;const stage=stages[job.index];const began=Date.now();
 job.inFlight={stage,at:new Date().toISOString()};await checkpoint(job);
 try{
  let result;
  if(stage==='discover'){if(job.selection)await initializeSelection(job,config);else await discover(job,config);result={automaticTopic:true,automaticSources:true};}
  else {
   if(stage==='script'){
    if(!job.scriptPreflightChecked){
     const admission=await episodeStage('preflight',{episodeId:job.episodeId},config);
     if(admission.status==='quota_wait')throw Object.assign(failure('QUOTA_WAIT','Ordinary subscription allowance reset required',503),{retryAt:admission.retryAt});
     job.scriptPreflightChecked=true;await checkpoint(job);
    }
    const usedOthers=Object.entries(job.correctionCounts||{}).filter(([id])=>id!==job.episodeId).reduce((total,[,used])=>total+used,0);
    await save(resolve(projectRoot,'production/episodes',job.episodeId,'research/script-policy.json'),{maxCorrections:Math.max(0,2-usedOthers)});
   }
   result=await episodeStage(stage,{episodeId:job.episodeId},config);
   if(stage==='script')job.correctionCounts={...job.correctionCounts,[job.episodeId]:result.correctionAttemptsUsed||0};
  }
  job.history.push({stage,startedAt:new Date(began).toISOString(),completedAt:new Date().toISOString(),seconds:(Date.now()-began)/1000,cached:!!result?.cached});delete job.inFlight;delete job.error;job.index++;
  if(stage==='review'){
   job.status='awaiting_owner_review';job.review=result;job.completedAt=new Date().toISOString();
   const directory=resolve(projectRoot,'production/episodes',job.episodeId);
   await save(resolve(directory,'review/automation-run.json'),{...job,selection:{...job.selection,sources:job.selection.sources.map(({text,...source})=>source)},elapsedSeconds:(Date.now()-Date.parse(job.startedAt))/1000,manualTopicSelection:false,manualSourceSelection:false,manualCreativeCoding:false,publicationApproved:false});
   await event('completed',{jobKey:job.jobKey,episodeId:job.episodeId,title:result.title,video:result.video,thumbnail:result.thumbnail,status:job.status,reviewId:result.reviewId,outputSha256:result.outputSha256,approvalURL:null,elapsedSeconds:(Date.now()-Date.parse(job.startedAt))/1000});
  }
 }catch(error){
  delete job.inFlight;job.error={code:error.code||'STAGE_FAILED',message:String(error.message).slice(0,700),stage};
  const scriptAction=stage==='script'?scriptRecovery(job,error,config.allowAlternativeTopic===true):null;
  if(scriptAction){
   job.correctionCounts={...job.correctionCounts,[job.episodeId]:error.correctionAttemptsUsed||0};
   job.history.push({stage:'script_factual_correction',at:new Date().toISOString(),seconds:(Date.now()-began)/1000,status:error.code,correctionsUsed:error.correctionAttemptsUsed||0});
   job.status='progress';
   if(scriptAction==='alternative'){
    const ledgerPath=resolve(projectRoot,'production/episodes/topics.json'),ledger=await read(ledgerPath,[]);
    const entry=ledger.find(x=>x.episodeId===job.episodeId);if(entry){entry.status='deferred';entry.reason='Two bounded factual corrections exhausted';await save(ledgerPath,ledger);}
    job.deferredEpisodes=[...(job.deferredEpisodes||[]),{episodeId:job.episodeId,at:new Date().toISOString(),reason:error.code}];
    await event('topic_deferred',{jobKey:job.jobKey,episodeId:job.episodeId});job.alternativeUsed=true;job.index=0;delete job.selection;delete job.episodeId;delete job.scriptPreflightChecked;
   }
  }else {
   const retry=retryPlan(error,job,config);
   if(retry)Object.assign(job,retry);
   else {job.status='failed';job.failedAt=new Date().toISOString();await event('failed',{jobKey:job.jobKey,episodeId:job.episodeId,error:job.error});}
  }
 }
 await checkpoint(job);return publicState(job,key);
}
export function requireReviewVersion(body,binding,actualHash){
 if(typeof body.outputSha256!=='string'||! /^[a-f0-9]{64}$/.test(body.outputSha256)||typeof body.reviewId!=='string'||! /^[a-f0-9-]{36}$/.test(body.reviewId))throw failure('REVIEW_VERSION_REQUIRED','This review is obsolete; open the current version-bound owner review',409);
 if(binding&&(body.outputSha256!==binding.outputSha256||body.reviewId!==binding.reviewId||body.outputSha256!==actualHash||binding.revoked))throw failure('STALE_REVIEW','This owner review does not match the current video',409);
}
async function decision(body){
 fields(body,['episodeId','decision','notes','outputSha256','reviewId']);const id=episodeId({episodeId:body.episodeId});if(!['approve','reject','request_correction'].includes(body.decision)||typeof body.notes!=='string'||body.notes.length>3000)throw failure('INVALID_REQUEST','Valid owner decision and bounded notes required');
 if(id.startsWith('001-')||id.startsWith('002-')||id.startsWith('003-'))throw failure('PRESERVED_REVIEW','Historical approvals are not controlled by this workflow',409);
 requireReviewVersion(body);const dir=resolve(projectRoot,'production/episodes',id);if(await realpath(dir)!==dir)throw failure('INVALID_PATH','Episode alias refused',409);
 const verified=await read(resolve(dir,'review/media-verification.json'),null);if(!verified?.technicalPassed||sha(await readFile(resolve(dir,'episode.mp4')))!==verified.outputSha256)throw failure('NOT_VERIFIED','Current delivery is not verified',409);
 const binding=await read(resolve(dir,'review/review-binding.json'),null);if(!binding)throw failure('STALE_REVIEW','No current version-bound review exists',409);requireReviewVersion(body,binding,verified.outputSha256);if(binding.artifactHash&&(await reviewArtifacts(dir)).hash!==binding.artifactHash)throw failure('STALE_REVIEW','Review thumbnail, script, metadata, rights or source binding changed',409);
 const decisions=resolve(dir,'review/owner-decisions');await mkdir(decisions,{recursive:true});if(await realpath(decisions)!==decisions)throw failure('INVALID_PATH','Owner decision directory alias refused',409);
 const path=resolve(decisions,body.reviewId+'.json');if(await read(path,null))throw failure('DECISION_EXISTS','Existing owner decision is immutable; preserve it',409);
 const result={episodeId:id,decision:body.decision,notes:body.notes,reviewId:body.reviewId,outputSha256:verified.outputSha256,at:new Date().toISOString(),publicationApproved:false,correctionRequested:body.decision==='request_correction'};await save(path,result);await event('owner_decision',result);return result;
}
export async function automationStage(action,body,config){
 if(!config.automationEnabled)throw failure('UNATTENDED_WORKER_NOT_CONFIGURED','Verified microVM integration required',503);
 if(action==='status'||action==='quiesce'){
  fields(body,[]);await setup();const pointer=await read(resolve(root,'current.json'),null),job=pointer&&await read(jobFile(pointer.jobKey),null);
  if(action==='quiesce'){
   if(job&&!finished.has(job.status))throw failure('PRODUCTION_ACTIVE','Production has an unfinished checkpoint; shutdown refused',409);
   config.quiescing=true;
  }
  return {status:job?.status||'idle',jobKey:job?.jobKey,quiescing:!!config.quiescing,productionActive:!!job&&!finished.has(job.status),dailyEnabled:!!config.dailyEnabled,publishingEnabled:!!config.publishingEnabled};
 }
 if(config.quiescing)throw failure('SHUTTING_DOWN','Bridge is draining; restart services before production',503);
 if(action==='start')return begin(body);
 if(action==='daily'){
  if(!config.dailyEnabled)throw failure('DAILY_DISABLED','Daily scheduling requires owner acceptance',409);
  return startDaily(body);
 }
 if(action==='review-link'){
  fields(body,['jobKey','requestKey','approvalURL']);requestKey(body.requestKey);
  const job=await read(jobFile(body.jobKey),null);if(job?.status!=='awaiting_owner_review')throw failure('NOT_REVIEWABLE','Completed version-bound review required',409);
  if(typeof body.approvalURL!=='string'||body.approvalURL.length>2048)throw failure('INVALID_REVIEW_LINK','Bounded runtime owner form URL required');
  const url=new URL(body.approvalURL),expected=new URL(config.ownerFormOrigin||'http://localhost:5678');
  if(url.origin!==expected.origin||!/^\/form-waiting\/[0-9]+(?:\/[a-z0-9-]+)?$/i.test(url.pathname)||!url.searchParams.get('signature')||url.username||url.password||url.hash)throw failure('INVALID_REVIEW_LINK','Exact local runtime-generated owner form required',409);
  if(url.pathname.split('/')[2]!==body.requestKey)throw failure('INVALID_REVIEW_LINK','Owner URL must bind this execution',409);
  const binding=await read(resolve(projectRoot,'production/episodes',job.episodeId,'review/review-binding.json'),null);
  if(!binding)throw failure('STALE_REVIEW','Current version-bound review is missing',409);
  requireReviewVersion(job.review,binding,job.review.outputSha256);
  const entry={jobKey:job.jobKey,episodeId:job.episodeId,title:job.review.title||job.episodeId,video:job.review.video,thumbnail:job.review.thumbnail,status:job.status,reviewId:job.review.reviewId,outputSha256:job.review.outputSha256,approvalURL:url.href,executionId:body.requestKey};
  await save(resolve(root,'owner-review-'+job.review.reviewId+'.json'),entry);await event('owner_review_ready',entry);return {...publicState(job,body.requestKey),approvalURL:url.href};
 }
 if(action==='step')return step(body,config);
 if(action==='decision')return decision(body);
 if(action==='notify'){fields(body,['requestKey','message']);requestKey(body.requestKey);return event('workflow_failure',{requestKey:body.requestKey,message:String(body.message||'Workflow interrupted; inspect native n8n execution').slice(0,500)});}
 throw failure('NOT_FOUND','Unknown automation operation',404);
}
