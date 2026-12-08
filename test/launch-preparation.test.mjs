import {test} from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';import {readFile} from 'node:fs/promises';
import {createBridge} from '../bridge/server.mjs';import {loadConfig} from '../bridge/config.mjs';import {advertiserSuitable} from '../bridge/trends.mjs';import {metadataFor} from '../bridge/platform-metadata.mjs';
import {thumbnailRecovery} from '../bridge/automation.mjs';
import {runProcess} from '../bridge/process.mjs';
import {visualReviewInputs,matchesReviewedVisuals} from '../bridge/episode.mjs';
test('caption-only recovery reuses a passed visual review only for unchanged underlying artwork',()=>{
 const reviewed=visualReviewInputs('<style>.hero{color:white}</style><div>Ten samples</div>','<div>Original cover</div>','main.to("#hero",{x:1});','Original design');
 const current={...reviewed,mainMarkup:reviewed.mainMarkup.replace('</style>','/* SSS_CAPTION_STYLE_START */trusted caption CSS/* SSS_CAPTION_STYLE_END */\n</style>')+'<!-- SSS_CAPTIONS_START -->trusted clips<!-- SSS_CAPTIONS_END -->',motionSource:reviewed.motionSource+'\n/* SSS_CAPTION_MOTION_START */trusted caption motion/* SSS_CAPTION_MOTION_END */'};
 assert.equal(matchesReviewedVisuals(current,reviewed),true);
 for(const changed of [{mainMarkup:current.mainMarkup.replace('Ten samples','Twenty samples')},{motionSource:current.motionSource.replace('x:1','x:2')},{thumbnailMarkup:'New cover'},{design:'New design'}])assert.equal(matchesReviewedVisuals({...current,...changed},reviewed),false);
});
test('future visual critic packets retain original artwork/layout instead of discarding review context',()=>{
 const main='<style>.court{left:120px}</style><svg><path id="shot-path" d="M1 2L3 4"/><text>Conceptual court</text></svg>',thumbnail='<svg><text>Conceptual gift</text><path d="M5 6"/></svg>';
 const p=visualReviewInputs(main,thumbnail,'main.to("#shot-path", {opacity:1});','Original black stickmen');
 assert.equal(p.mainMarkup,main);assert.equal(p.thumbnailMarkup,thumbnail);assert.match(p.mainText,/Conceptual court/);assert.doesNotMatch(p.mainText,/left:120px/);assert.equal(p.design,'Original black stickmen');
 assert.throws(()=>visualReviewInputs('x'.repeat(262145),thumbnail,'',''),{code:'VISUAL_PACKET_TOO_LARGE'});
});
test('production launchers register children with the lease and tracking failure stops the child',async t=>{
 const config=loadConfig({BRIDGE_TOKEN:'test-only-token-with-sufficient-length'}),tracked=[];
 const release=async()=>{};release.trackChild=pid=>tracked.push(pid);
 const server=createBridge(config,{lease:async()=>release,episode:async(stage,body,cfg)=>{cfg.onSpawn(12345);return {status:'completed'};}});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(r=>server.close(r)));
 const response=await fetch(`http://127.0.0.1:${server.address().port}/episode/composition`,{method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},body:'{}'});
 assert.equal(response.status,200);assert.deepEqual(tracked,[12345]);assert.equal(config.onSpawn,undefined);
 await assert.rejects(runProcess(process.execPath,['-e','setTimeout(()=>{},10000)'],{timeoutMs:2000,onSpawn:()=>{throw Error('Lease storage unavailable');}}),{code:'LEASE_TRACKING_FAILED'});
});
test('thumbnail recovery requires explicit resume, validated main and an unused normal correction',()=>{
 const job={status:'failed',index:5,error:{code:'ENOENT',message:'missing thumbnail\\index.html'}};
 assert.equal(thumbnailRecovery(job,true,[{}],{ok:true}),true);
 assert.equal(thumbnailRecovery(job,false,[{}],{ok:true}),false);
 assert.equal(thumbnailRecovery(job,true,[{},{}],{ok:true}),false);
 assert.equal(thumbnailRecovery(job,true,[{}],{ok:false}),false);
 for(const code of ['MICROVM_STAGE_FAILED','UNAUTHORIZED','CAPTION_ALIGNMENT'])assert.equal(thumbnailRecovery({...job,error:{...job.error,code}},true,[{}],{ok:true}),false);
});
test('quiescing bridge refuses new media work but preserves status access',async t=>{
 const config=loadConfig({BRIDGE_TOKEN:'test-only-token-with-sufficient-length'});let mediaCalls=0;
 const server=createBridge(config,{lease:async()=>async()=>{},automation:async(action)=>{if(action==='quiesce')config.quiescing=true;return {quiescing:!!config.quiescing};},episode:async()=>{mediaCalls++;return {};}});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(r=>server.close(r)));
 const call=p=>fetch(`http://127.0.0.1:${server.address().port}`+p,{method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},body:'{}'});
 assert.equal((await call('/automation/quiesce')).status,200);
 for(const p of ['/episode/render','/tts','/publication/claim','/automation/start','/automation/daily'])assert.equal((await call(p)).status,503);
 assert.equal(mediaCalls,0);assert.equal((await call('/automation/status')).status,200);
});
test('shutdown admission cannot quiesce an active request',async t=>{
 const config=loadConfig({BRIDGE_TOKEN:'test-only-token-with-sufficient-length'});let finish,entered,shutdownCalls=0;
 const active=new Promise(r=>{entered=r;}),gate=new Promise(r=>{finish=r;});
 const server=createBridge(config,{lease:async()=>async()=>{},episode:async()=>{entered();await gate;return {status:'completed'};},automation:async()=>{shutdownCalls++;config.quiescing=true;return {};}});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(r=>server.close(r)));
 const call=p=>fetch(`http://127.0.0.1:${server.address().port}`+p,{method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},body:'{}'});
 const work=call('/episode/composition');await active;
 try{assert.equal((await call('/automation/quiesce')).status,429);assert.equal(shutdownCalls,0);assert.equal(config.quiescing,undefined);}finally{finish();await work;}
});
test('brand and editorial admission preserve factual metadata and avoid sensitive trend headlines',()=>{
 assert.equal(advertiserSuitable({title:'Engineers build an energy breakthrough',summary:''}),true);
 assert.equal(advertiserSuitable({title:'A record gambling win',summary:''}),false);
 const p=metadataFor('youtube',{title:'A verified achievement',description:'One complete approved sentence.',sources:[]});
 assert.ok(p.description.startsWith('One complete approved sentence.'));assert.ok(p.hashtags.includes('#BeyondOrdinary'));
});
test('production completion carries runtime signed form link; every automatic trigger stays disabled',async()=>{
 const w=JSON.parse(await readFile('workflows/native-episode-production.json','utf8')),by=Object.fromEntries(w.nodes.map(n=>[n.name,n]));
 assert.match(by['Persist private owner review link'].parameters.jsonBody,/\$execution\.resumeFormUrl/);
 assert.equal(w.connections['Ready for owner?'].main[0][0].node,'Persist private owner review link');
 assert.equal(w.connections['Persist private owner review link'].main[0][0].node,'Owner creative decision - NO PUBLISHING');
 for(const n of w.nodes.filter(n=>/scheduleTrigger|n8nTrigger/.test(n.type)))assert.equal(n.disabled,true);
 assert.equal(w.active,false);assert.match(by['Start or resume durable production'].parameters.url,/daily/);
});
