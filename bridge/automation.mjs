// Durable production bookkeeping only. n8n owns waits, scheduling and owner controls.
import {readFile,writeFile,rename,mkdir,readdir,appendFile,realpath} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {projectRoot} from './config.mjs';
import {episodeId,episodeStage} from './episode.mjs';
import {discoverStory} from './research.mjs';
import {failure,sha} from './common.mjs';
const stages=['discover','research','script','narration','timing','composition','render','verify','review'];
const finished=new Set(['awaiting_owner_review','failed']);
const root=resolve(projectRoot,'production/automation');
async function setup(){await mkdir(root,{recursive:true});if(await realpath(root)!==root)throw failure('INVALID_PATH','Automation directory alias refused',409);}
async function read(path,fallback){try{return JSON.parse(await readFile(path,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}}
async function save(path,value){const temp=path+'.pending';await writeFile(temp,JSON.stringify(value,null,2));await rename(temp,path);}
function publicState(job,requestKey){return {jobKey:job.jobKey,requestKey,episodeId:job.episodeId,status:job.status,stage:stages[job.index],retryAt:job.retryAt,error:job.error,startedAt:job.startedAt,elapsedSeconds:(Date.now()-Date.parse(job.startedAt))/1000,review:job.review};}
function fields(body,names){if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!names.includes(k)))throw failure('INVALID_REQUEST','Unexpected automation input');}
function requestKey(value){if(typeof value!=='string'||!/^[A-Za-z0-9-]{1,80}$/.test(value))throw failure('INVALID_REQUEST','Valid execution request key required');return value;}
function jobFile(key){if(typeof key!=='string'||! /^[a-f0-9-]{36}$/.test(key))throw failure('INVALID_REQUEST','Invalid local job identity');return resolve(root,key+'.json');}
export async function event(type,data){await setup();const entry={at:new Date().toISOString(),type,...data};await appendFile(resolve(root,'notifications.jsonl'),JSON.stringify(entry)+'\n');await save(resolve(root,'latest-notification.json'),entry);return entry;}
export function recoverable(error){if(error.code==='MICROVM_STAGE_FAILED')return false;if(/AUTH|SECURITY|UNSAFE|INVALID|FACT|EVIDENCE|INPUT_CHANGED|QUOTA/.test(error.code||''))return false;return ['BUSY','SOURCE_TRANSIENT','DISCOVERY_UNAVAILABLE','ETIMEDOUT','ECONNRESET','EAI_AGAIN','UND_ERR_CONNECT_TIMEOUT'].includes(error.code)||['fetch failed','other side closed'].some(x=>String(error.message).includes(x));}
export function retryPlan(error,job,config,now=Date.now()){
 const limit=config.quotaWaitSeconds??3600,reset=Date.parse(error.retryAt||''),wait=(reset-now)/1000;
 if(error.code==='QUOTA_WAIT'&&Number.isFinite(wait)&&wait>0&&wait<=limit&&job.quotaWaits<2&&job.waitedSeconds+wait<=limit)return {status:'waiting',retryAt:error.retryAt,quotaWaits:job.quotaWaits+1,waitedSeconds:job.waitedSeconds+wait};
 const stage=stages[job.index];if(recoverable(error)&&(job.attempts[stage]||0)<2)return {status:'waiting',retryAt:new Date(now+15000*((job.attempts[stage]||0)+1)).toISOString(),attempts:{...job.attempts,[stage]:(job.attempts[stage]||0)+1}};
 return null;
}
async function checkpoint(job){job.updatedAt=new Date().toISOString();await save(jobFile(job.jobKey),job);}
async function begin(body){
 fields(body,['requestKey']);const key=requestKey(body.requestKey);await setup();
 const pointer=await read(resolve(root,'current.json'),null);const current=pointer&&await read(jobFile(pointer.jobKey),null);
 if(current&&(!finished.has(current.status)||current.initialRequestKey===key))return publicState(current,key);
 const job={jobKey:randomUUID(),initialRequestKey:key,status:'progress',index:0,startedAt:new Date().toISOString(),attempts:{},quotaWaits:0,waitedSeconds:0,history:[]};
 await checkpoint(job);await save(resolve(root,'current.json'),{jobKey:job.jobKey});await event('started',{jobKey:job.jobKey});return publicState(job,key);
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
 if(!ledger.some(x=>x.episodeId===brief.episodeId)){if(ledger.some(x=>x.topicKey===brief.topicKey||entities.some(e=>x.entities?.includes(e))))throw failure('DUPLICATE_TOPIC','Discovered subject already reserved',409);ledger.push({episodeId:brief.episodeId,topicKey:brief.topicKey,entities,status:'research-reserved'});await save(ledgerPath,ledger);}
}
async function step(body,config){
 fields(body,['jobKey','requestKey']);const key=requestKey(body.requestKey);await setup();const job=await read(jobFile(body.jobKey),null);if(!job)throw failure('JOB_NOT_FOUND','Production checkpoint not found',404);
 if(finished.has(job.status))return publicState(job,key);
 if(job.retryAt&&Date.parse(job.retryAt)>Date.now())return publicState(job,key);
 job.status='progress';delete job.retryAt;const stage=stages[job.index];const began=Date.now();
 job.inFlight={stage,at:new Date().toISOString()};await checkpoint(job);
 try{
  let result;
  if(stage==='discover'){if(job.selection)await initializeSelection(job,config);else await discover(job,config);result={automaticTopic:true,automaticSources:true};}
  else result=await episodeStage(stage,{episodeId:job.episodeId},config);
  job.history.push({stage,startedAt:new Date(began).toISOString(),completedAt:new Date().toISOString(),seconds:(Date.now()-began)/1000,cached:!!result?.cached});delete job.inFlight;delete job.error;job.index++;
  if(stage==='review'){
   job.status='awaiting_owner_review';job.review=result;job.completedAt=new Date().toISOString();
   const directory=resolve(projectRoot,'production/episodes',job.episodeId);
   await save(resolve(directory,'review/automation-run.json'),{...job,selection:{...job.selection,sources:job.selection.sources.map(({text,...source})=>source)},elapsedSeconds:(Date.now()-Date.parse(job.startedAt))/1000,manualTopicSelection:false,manualSourceSelection:false,manualCreativeCoding:false,publicationApproved:false});
   await event('completed',{jobKey:job.jobKey,episodeId:job.episodeId,status:job.status,elapsedSeconds:(Date.now()-Date.parse(job.startedAt))/1000});
  }
 }catch(error){
  delete job.inFlight;job.error={code:error.code||'STAGE_FAILED',message:String(error.message).slice(0,700),stage};
  const retry=retryPlan(error,job,config);
  if(retry)Object.assign(job,retry);
  else {job.status='failed';job.failedAt=new Date().toISOString();await event('failed',{jobKey:job.jobKey,episodeId:job.episodeId,error:job.error});}
 }
 await checkpoint(job);return publicState(job,key);
}
async function decision(body){
 fields(body,['episodeId','decision','notes']);const id=episodeId({episodeId:body.episodeId});if(!['approve','reject','request_correction'].includes(body.decision)||typeof body.notes!=='string'||body.notes.length>3000)throw failure('INVALID_REQUEST','Valid owner decision and bounded notes required');
 if(id.startsWith('001-')||id.startsWith('002-')||id.startsWith('003-'))throw failure('PRESERVED_REVIEW','Historical approvals are not controlled by this workflow',409);
 const dir=resolve(projectRoot,'production/episodes',id);if(await realpath(dir)!==dir)throw failure('INVALID_PATH','Episode alias refused',409);
 const verified=await read(resolve(dir,'review/media-verification.json'),null);if(!verified?.technicalPassed||sha(await readFile(resolve(dir,'episode.mp4')))!==verified.outputSha256)throw failure('NOT_VERIFIED','Current delivery is not verified',409);
 const path=resolve(dir,'review/owner-decision.json');if(await read(path,null))throw failure('DECISION_EXISTS','Existing owner decision is immutable; preserve it',409);
 const result={episodeId:id,decision:body.decision,notes:body.notes,outputSha256:verified.outputSha256,at:new Date().toISOString(),publicationApproved:false,correctionRequested:body.decision==='request_correction'};await save(path,result);await event('owner_decision',result);return result;
}
export async function automationStage(action,body,config){
 if(!config.automationEnabled)throw failure('UNATTENDED_WORKER_NOT_CONFIGURED','Verified microVM integration required',503);
 if(action==='start')return begin(body);
 if(action==='step')return step(body,config);
 if(action==='decision')return decision(body);
 if(action==='notify'){fields(body,['requestKey','message']);requestKey(body.requestKey);return event('workflow_failure',{requestKey:body.requestKey,message:String(body.message||'Workflow interrupted; inspect native n8n execution').slice(0,500)});}
 throw failure('NOT_FOUND','Unknown automation operation',404);
}
