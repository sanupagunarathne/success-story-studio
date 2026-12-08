import {test} from 'node:test';import assert from 'node:assert/strict';
import {admittedSource,discoverStory,primaryResponse} from '../bridge/research.mjs';
import {retryPlan,scriptRecovery} from '../bridge/automation.mjs';
test('public source policy rejects credentials, internal addresses and unsafe redirects',async t=>{
 for(const u of ['http://www.nobelprize.org/a','https://127.0.0.1/a','https://www.nobelprize.org.evil.test/a','https://user:pass@www.nobelprize.org/a','https://news.mit.edu:8443/a'])assert.throws(()=>admittedSource(u));
 let requests=0;t.mock.method(globalThis,'fetch',async()=>{requests++;return new Response(null,{status:302,headers:{location:'https://127.0.0.1/private'}});});
 await assert.rejects(primaryResponse('https://www.nobelprize.org/a'),{code:'INVALID_SOURCE'});assert.equal(requests,1);
});
test('automatic discovery skips duplicate subjects and collects official evidence without a model',async t=>{
 const make=(id,category,slug)=>({id:String(id),knownName:{en:'Test researcher '+id},fileName:slug,nobelPrizes:[{awardYear:'2025',category:{en:category},motivation:{en:'for a documented practical discovery'},links:[{class:['laureate facts'],href:`https://www.nobelprize.org/prizes/${category.toLowerCase()}/2025/${slug}/facts/`}]}]});
 const requests=[];t.mock.method(globalThis,'fetch',async u=>{requests.push(String(u));return new Response(String(u).includes('api.nobelprize.org')?JSON.stringify({laureates:[make(1,'Physics','one'),make(2,'Chemistry','two')]}):'<article>'+('A primary source documents this discovery and its evidence. '.repeat(45))+'</article>');});
 const result=await discoverStory([{topicKey:'nobel-2025-physics',entities:['nobel-laureate-1']}],{year:2025,trends:false});assert.equal(result.topicKey,'nobel-2025-chemistry');assert.equal(result.discovery.selectedLaureateId,'2');assert.equal(result.sources.length,2);assert.ok(requests.every(u=>/https:\/\/(api|www)\.nobelprize\.org\//.test(u)));
});
test('quota recovery is bounded and auth, factual and security failures never retry',()=>{
 const now=Date.parse('2026-12-07T00:00:00Z'),job={index:2,quotaWaits:0,waitedSeconds:0,attempts:{}};
 const quota={code:'QUOTA_WAIT',retryAt:new Date(now+60000).toISOString()};assert.equal(retryPlan(quota,job,{quotaWaitSeconds:120},now).quotaWaits,1);
 assert.equal(retryPlan(quota,{...job,quotaWaits:2},{quotaWaitSeconds:120},now),null);assert.equal(retryPlan(quota,{...job,waitedSeconds:100},{quotaWaitSeconds:120},now),null);
 for(const code of ['UNAUTHORIZED','UNSAFE_COMPOSITION','EVIDENCE_MISMATCH','AUTHENTICATION_FAILED'])assert.equal(retryPlan({code,message:'fetch failed'},job,{},now),null);
 assert.equal(retryPlan({code:'ECONNRESET'},job,{},now).attempts.script,1);assert.equal(retryPlan({code:'ECONNRESET'},{...job,attempts:{script:2}},{},now),null);
});
import {createBridge} from '../bridge/server.mjs';
import {loadConfig} from '../bridge/config.mjs';
import {automationStage} from '../bridge/automation.mjs';
import {once} from 'node:events';
test('automation endpoints require existing bearer authentication before any work',async t=>{
 const config=loadConfig({BRIDGE_TOKEN:'test-only-token-with-sufficient-length',BRIDGE_PORT:'3847'});let calls=0;
 const server=createBridge(config,{lease:async()=>async()=>{},automation:async()=>{calls++;return {status:'progress'};}});t.after(()=>new Promise(r=>server.close(r)));server.listen(0,'127.0.0.1');await once(server,'listening');const url=`http://127.0.0.1:${server.address().port}/automation/start`;
 assert.equal((await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"requestKey":"test"}'})).status,401);assert.equal(calls,0);
 assert.equal((await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.token},body:'{"requestKey":"test"}'})).status,200);assert.equal(calls,1);
});
test('automation refuses caller paths/commands and retained-episode decisions before filesystem work',async()=>{
 await assert.rejects(automationStage('start',{requestKey:'test',command:'run'},{automationEnabled:true}),{code:'INVALID_REQUEST'});
 await assert.rejects(automationStage('decision',{episodeId:'003-hubble-sharp',decision:'approve',notes:''},{automationEnabled:true}),{code:'PRESERVED_REVIEW'});
 await assert.rejects(automationStage('decision',{episodeId:'../../private',decision:'approve',notes:''},{automationEnabled:true}),{code:'INVALID_REQUEST'});
 assert.equal(retryPlan({code:'MICROVM_STAGE_FAILED',message:'fetch failed'},{index:2,attempts:{},quotaWaits:0,waitedSeconds:0},{},Date.now()),null);
});

test('script correction recovery permits one alternative and never reclassifies security failures',()=>{
 assert.equal(scriptRecovery({}, {code:'SCRIPT_CORRECTION_PENDING'}),'correct');
 assert.equal(scriptRecovery({}, {code:'SCRIPT_CORRECTIONS_EXHAUSTED'}),'alternative');
 assert.equal(scriptRecovery({alternativeUsed:true}, {code:'SCRIPT_CORRECTIONS_EXHAUSTED'}),null);
 for(const code of ['UNAUTHORIZED','UNSAFE_COMPOSITION','MICROVM_STAGE_FAILED'])assert.equal(scriptRecovery({}, {code}),null);
});
test('a fresh single-episode run stops at script exhaustion without choosing another episode',()=>{
 assert.equal(loadConfig({BRIDGE_TOKEN:'test-only-token-with-sufficient-length'}).allowAlternativeTopic,false);
 assert.equal(scriptRecovery({}, {code:'SCRIPT_CORRECTIONS_EXHAUSTED'},false),null);
 assert.equal(scriptRecovery({}, {code:'SCRIPT_CORRECTION_PENDING'},false),'correct');
});
