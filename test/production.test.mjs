import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname, basename } from 'node:path';
import { createBridge } from '../bridge/server.mjs';
import { acquireProduction } from '../bridge/production-lock.mjs';
import { createProductionJobs } from '../bridge/production-jobs.mjs';
import { loadConfig } from '../bridge/config.mjs';
import { inspectAsset, proceduralArt } from '../visual/procedural.mjs';
import { productionInput, resolveProductionGroups, planProduction } from '../visual/production-planner.mjs';
import { compileDirection, inspectDirection, inspectMotion } from '../visual/cinematic.mjs';
import { sampleLocomotion } from '../visual/locomotion.mjs';
import { auditPlan } from '../visual/production-verify.mjs';
import { json, sha, atomicJson } from '../visual/common.mjs';

const script = 'The lamp was dark. We opened the machine. The light returned. We shared what we learned.';
const entity = { id:'lamp',kind:'lamp',assetId:'',label:'',purpose:'persistent light',placement:'center',prominence:'hero',depth:'midground',treatment:'wireframe',accent:'gold' };
const beat = (cue, verb='introduce') => ({cue,meaning:'A meaningful development',focus:['lamp'],operations:[{verb,subjects:['lamp'],target:''}],caption:cue,camera:'detail',intensity:.7,continuity:'continue',negativeSpaceReason:'A quiet focal composition'});
const direction = {understanding:'Learning together',metaphor:'A light',emotionalArc:'Failure to discovery',entities:[entity],scenes:[{id:'one',intent:'Discovery',environment:'workshop',anchor:'',beats:[beat('The lamp was dark'),beat('We opened the machine','disassemble'),beat('The light returned','assemble'),beat('We shared what we learned','illuminate')]}],unsupported:[]};
const timing = {method:'native-whisper-tiny.en',entries:[{text:script,start:0,end:64}]};
const asset = {id:'pump',meaning:'A mechanical pump',parts:[{id:'body',purpose:'reservoir'}],shapes:[{id:'shell',part:'body',kind:'rect',values:[-100,-120,200,240],commands:[],fill:'surface',stroke:'ink',width:3}],anchors:[{id:'outlet',part:'body',x:100,y:0}]};
async function temporary(t) {
  const root=await mkdtemp(resolve(tmpdir(),'studio-production-'));
  t.after(async()=> {const path=await realpath(root); assert.equal(dirname(path),await realpath(tmpdir())); assert.ok(basename(path).startsWith('studio-production-')); await rm(path,{recursive:true,force:true});});
  return root;
}
async function source(t) {
  const root=await temporary(t),id='33333333-3333-4333-8333-333333333333',dir=resolve(root,id); await mkdir(dir);
  const wav=Buffer.alloc(44+1280);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(10,24);wav.writeUInt32LE(20,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(1280,40);
  await writeFile(resolve(dir,'narration.wav'),wav);await writeFile(resolve(dir,'script.txt'),script);await atomicJson(resolve(dir,'metadata.json'),{status:'completed',voice:'am_adam',speed:1,durationSeconds:64});
  return {root,dir,config:{...loadConfig({BRIDGE_TOKEN:'x'.repeat(40)}),jobsRoot:root},raw:{topic:'Original fiction',narration:script,voice:'am_adam',speed:1,audio:{jobId:id,durationSeconds:64},claims:[],sources:[],warnings:['Keep this warning'],status:'unreviewed',customEvidence:{doNotLose:'original'}}};
}
test('procedural specification emits bounded named SVG parts without executable content',()=>{
  assert.deepEqual(inspectAsset(asset),[]);const art=proceduralArt(asset,'hero');assert.match(art,/hero-shape-shell/);assert.match(art,/data-part-id="body"/);assert.ok(!art.includes('script'));
});
test('procedural specification rejects code, external references, invalid geometry and unknown parts',()=>{
  for(const change of [a=>a.script='alert(1)',a=>a.shapes[0].href='https://example.com',a=>a.shapes[0].values[2]=-1,a=>a.shapes[0].values[0]=Infinity,a=>a.shapes[0].part='missing',a=>a.shapes.push({...a.shapes[0]}),a=>a.anchors[0].part='missing']) {const a=structuredClone(asset);change(a);assert.ok(inspectAsset(a).length);assert.throws(()=>proceduralArt(a,'hero'));}
});
test('procedural paths validate command arity and complexity before emission',()=>{
  const a=structuredClone(asset);a.shapes[0]={...a.shapes[0],kind:'path',values:[],commands:[{op:'M',values:[0]}]};assert.ok(inspectAsset(a).length);
  a.shapes[0].commands=[{op:'M',values:[0,0]},{op:'C',values:[0,1,2,3,4,5]}];assert.deepEqual(inspectAsset(a),[]);
});
test('production input binds exact completed audio and preserves unknown upstream evidence',async t=>{
  const {raw,config}=await source(t);const bound=await productionInput(raw,config);assert.equal(bound.source.reviewPackageSha256,sha(raw));assert.equal(bound.duration,64);
  await assert.rejects(productionInput({...raw,narration:'Changed'},config),{code:'JOB_MISMATCH'});
  await assert.rejects(productionInput({...raw,timingMode:'estimated'},config),{code:'NATIVE_TIMING_REQUIRED'});
  await assert.rejects(productionInput({...raw,audio:{jobId:'../escape',durationSeconds:64}},config),{code:'INVALID_JOB'});
});
test('production rejects modified WAV even when caller repeats old metadata',async t=>{
  const {raw,config,dir}=await source(t);const audio=await readFile(resolve(dir,'narration.wav'));audio.writeUInt32LE(640,40);await writeFile(resolve(dir,'narration.wav'),audio.subarray(0,684));await assert.rejects(productionInput(raw,config),{code:'JOB_MISMATCH'});
});
test('full-length grouping covers narration in order and requires known cross-environment anchors',()=>{
  const beats=[{id:'beat-1'},{id:'beat-2'},{id:'beat-3'}],g={entities:[entity],groups:[{firstBeat:'beat-1',environment:'workshop',anchor:''},{firstBeat:'beat-3',environment:'outdoors',anchor:'lamp'}]};
  assert.equal(resolveProductionGroups(g,beats)[0].beats.length,2);const bad=structuredClone(g);bad.groups[1].anchor='';assert.throws(()=>resolveProductionGroups(bad,beats));bad.groups[0].firstBeat='beat-2';assert.throws(()=>resolveProductionGroups(bad,beats));
});
test('production compiler reuses native tracks in both formats with complete coverage',()=>{
  for(const aspectRatio of ['9:16','16:9']) {const plan=compileDirection(direction,{script,timing,duration:64,production:true,aspectRatio});assert.equal(plan.schemaVersion,'3.0.0');assert.deepEqual(auditPlan(plan),[]);assert.deepEqual(inspectMotion(plan).errors,[]);assert.equal(plan.directionSha256,sha(direction));}
  assert.ok(inspectDirection(direction,script).errors.length,'v2 must not silently accept a v3 contract');
});
test('procedural assets cannot silently fall back to catalogue objects',()=>{
  const d=structuredClone(direction);d.entities[0]={...entity,kind:'procedural',assetId:'pump'};d.scenes[0].beats.at(-1).operations[0].verb='refine';assert.throws(()=>compileDirection(d,{script,timing,duration:64,production:true}),{code:'CAPABILITY_GAP'});
  const p=compileDirection(d,{script,timing,duration:64,production:true,assets:{pump:asset}});assert.equal(p.entities[0].geometry.id,'pump');
});
test('level walking is deterministic and a planted world foot stays fixed in stance',()=>{
  const move={kind:'walk',at:2,duration:4,scale:1,from:{x:100,y:100},to:{x:400,y:100}};
  const a=sampleLocomotion(move,2.1),b=sampleLocomotion(move,2.2);assert.deepEqual(a,sampleLocomotion(move,2.1));assert.ok(Math.abs(a.x+a.pose.feet[0].x*1.6-b.x-b.pose.feet[0].x*1.6)<.01);assert.equal(sampleLocomotion(move,6).x,400);
});
test('stair choreography is seekable and maintains reachable planted contacts',()=>{
  const move={kind:'climb',at:1,duration:5,scale:1,from:{x:0,y:0},stairs:{x:20,y:180.4,run:60,rise:40,steps:4}};
  const end=sampleLocomotion(move,6);assert.ok(end.y<0);assert.deepEqual(sampleLocomotion(move,3),sampleLocomotion(move,3));assert.ok(end.pose.feet.every(f=>Number.isFinite(f.x)&&Number.isFinite(f.y)));
});
test('shared production lease excludes concurrent workers and releases safely',async t=>{
  const root=await temporary(t),c={jobsRoot:root},release=await acquireProduction(c,'one');await assert.rejects(acquireProduction(c,'two'),{code:'BUSY'});release.trackChild(process.pid);await release();await(await acquireProduction(c,'three'))();
});
test('malformed leases fail closed instead of starting duplicate renders',async t=>{
  const root=await temporary(t);await writeFile(resolve(root,'.production-lock.json'),'broken');await assert.rejects(acquireProduction({jobsRoot:root}),{code:'BUSY'});
});
test('production HTTP routes authenticate status and do not accept arbitrary paths or commands',async t=>{
  const config=loadConfig({BRIDGE_TOKEN:'x'.repeat(40)});const server=createBridge(config,{productionJobs:{busy:()=>false,status:async id=>({jobId:id,publicationReady:false}),submit:async()=>({status:'queued'})}});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});const base=`http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(base+'/production-jobs/abc')).status,401);const headers={Authorization:`Bearer ${config.token}`,'Content-Type':'application/json'};
  assert.equal((await fetch(base+'/production-jobs/abc',{headers})).status,200);assert.equal((await fetch(base+'/production-jobs/abc/command',{headers})).status,404);
});
test('production jobs persist stages, preserve input evidence, cache completed output and bound retries',async t=>{
  const {raw,config}=await source(t),calls=[];let fail=true;
  const services={modelInfo:async()=>({digest:'fixture'}),resourceSampler:async()=>async()=>({samples:[]}),planProduction:async()=>({global:{},direction,resolved:compileDirection(direction,{script,timing,duration:64,production:true}),generation:{kind:'local-gemma'}}),browserVerify:async()=>({errors:[]}),verifyVideo:async file=>({technicalPassed:true,outputSha256:sha(await readFile(file)),publicationReady:false}),runProcess:async(_cmd,args)=>{calls.push(args);if(args.includes('render')) {if(fail){fail=false;throw Object.assign(new Error('fixture failure'),{code:'PROCESS_TIMEOUT'});}await writeFile(args[args.indexOf('--output')+1],'fake verified media');}return {stdout:'{}',stderr:''};}};
  services.browserVerify=async project=>{await atomicJson(resolve(project,'review/browser.json'),{errors:[]});return {errors:[]};};
  const jobs=createProductionJobs(config,services),body={apiVersion:'1',reviewPackage:raw,runUntil:'verified'};
  const first=await jobs.submit(body);await jobs.wait(first.jobId);const failed=await jobs.status(first.jobId);assert.equal(failed.status,'failed');assert.equal(failed.error.code,'PROCESS_TIMEOUT');
  await assert.rejects(jobs.resume(first.jobId,{fingerprint:'wrong',runUntil:'verified'}),{code:'FINGERPRINT_MISMATCH'});
  await jobs.resume(first.jobId,{fingerprint:first.fingerprint,runUntil:'verified'});await jobs.wait(first.jobId);const done=await jobs.status(first.jobId);assert.equal(done.stage,'verified');assert.equal(done.publicationReady,false);assert.equal(done.attempts,2);assert.ok(done.artifacts.some(a=>a.name==='project/acceptance.mp4'));
  const stored=await json(resolve(jobs.root,first.jobId,'request.json'));assert.deepEqual(stored.reviewPackage.customEvidence,raw.customEvidence);assert.equal((await jobs.submit(body)).cached,true);
  const media=done.artifacts.find(a=>a.name==='project/acceptance.mp4');await writeFile(resolve(jobs.root,first.jobId,media.name),'tampered');await assert.rejects(jobs.artifact(first.jobId,media.id),{code:'ARTIFACT_CHANGED'});
});
test('n8n export is inactive, has no credentials, preserves original package and polls with bounds',async()=>{
  const workflow=await json('workflows/phase5-review-to-video.json');assert.equal(workflow.active,false);assert.ok(workflow.nodes.every(n=>!n.credentials));const text=JSON.stringify(workflow);assert.ok(!text.includes('Bearer '));assert.match(text,/pollCount/);assert.match(text,/publicationReady:false/);assert.ok(workflow.nodes.filter(n=>n.type.endsWith('httpRequest')).every(n=>n.parameters.authentication==='genericCredentialType'));
});
test('bounded full-length planning retains actual stage output and resumes without another model call',async t=>{
  const {raw,config,root}=await source(t);let calls=0;
  const global={understanding:direction.understanding,metaphor:direction.metaphor,emotionalArc:direction.emotionalArc,openingHook:'A dark lamp',resolution:'Shared light',visualLanguage:'Accepted dark stage',entities:[Object.fromEntries(Object.entries(entity).filter(([k])=>k!=='assetId'))],unsupported:[]};
  const scene={...structuredClone(direction.scenes[0]),id:'scene-1'};
  const services={modelInfo:async()=>({digest:'fixture'}),obtainTiming:async()=>timing,generateJson:async(_c,schema,_prompt,metrics,_fetch,check)=>{
    calls++;metrics.calls++;const value=schema.properties.openingHook ? global : schema.properties.groups ? {groups:[{firstBeat:'beat-1',intent:'Discovery',environment:'workshop',anchor:''}]} : scene;
    assert.deepEqual(check(value),[]);return structuredClone(value);
  }};
  const out=resolve(root,'result');await mkdir(out);const first=await planProduction(raw,config,out,services);assert.equal(calls,3);assert.deepEqual(first.direction.scenes[0],scene);assert.deepEqual(first.global.entities,global.entities);
  const second=await planProduction(raw,config,out,services);assert.equal(calls,3);assert.equal(second.generation.cachedStages,3);assert.equal(first.resolved.directionSha256,second.resolved.directionSha256);
});
test('procedural hand operations require an explicit grip and bounded rig reach',()=>{
  const d=structuredClone(direction);d.entities.push({...entity,id:'person',kind:'actor',accent:'white'});d.entities[0]={...entity,kind:'procedural',assetId:'pump'};
  d.scenes[0].beats=[{...beat('The lamp was dark'),focus:['lamp','person'],operations:[{verb:'introduce',subjects:['lamp','person'],target:''}]},{...beat('We opened the machine'),operations:[{verb:'operate',subjects:['person'],target:'lamp'}],focus:['lamp','person']}];
  assert.throws(()=>compileDirection(d,{script,timing,duration:64,production:true,assets:{pump:asset}}),{code:'CAPABILITY_GAP'});
  const a=structuredClone(asset);a.anchors=[{id:'grip',part:'body',x:0,y:0}];const p=compileDirection(d,{script,timing,duration:64,production:true,assets:{pump:a}});assert.equal(p.entities[0].operatedPart,'body');assert.ok(p.tracks.some(t=>'partTurn' in t.to));
});
