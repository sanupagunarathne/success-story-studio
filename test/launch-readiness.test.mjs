import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {runProcess} from '../bridge/process.mjs';

test('startup checks actual bridge activation flags and refuses to silently reconfigure a running service',async t=>{
 let actual={quiescing:false,dailyEnabled:false,publishingEnabled:false};const paths=[];
 const server=createServer((req,res)=>{paths.push(req.url);res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(actual));});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(resolve=>server.close(resolve)));
 const env={...process.env,BRIDGE_TOKEN:'isolated-startup-test-token-1234567890',BRIDGE_PORT:String(server.address().port),SSS_DAILY_ENABLED:'0',SSS_PUBLISHING_ENABLED:'0'};
 const check=()=>runProcess(process.execPath,['scripts/bridge-control.mjs','configuration'],{env,timeoutMs:5000,captureFailureOutput:true});
 assert.match((await check()).stdout,/configuration_matches/);
 for(const state of [{dailyEnabled:true},{publishingEnabled:true},{quiescing:true}]){
  actual={quiescing:false,dailyEnabled:false,publishingEnabled:false,...state};
  await assert.rejects(check(),error=>/STARTUP_CONFIGURATION_MISMATCH/.test(error.stderr));
 }
 assert.deepEqual(paths,Array(4).fill('/automation/status'));
});

test('official statistics mapping preserves missing/null counts and rejects invalid values',async()=>{
 const workflow=JSON.parse(await readFile('workflows/publication-performance.json','utf8'));
 const code=workflow.nodes.find(n=>n.name==='Map only returned official counts').parameters.jsCode;
 const map=new Function('$json','$',code),lookup=()=>({first:()=>({json:{videoId:'abcdefghijk',grantId:'fixture'}})});
 const result=map({items:[{id:'abcdefghijk',statistics:{viewCount:'0',likeCount:null}}]},lookup)[0].json;
 assert.deepEqual(result.metrics,{views:0,likes:null,comments:null});assert.equal(result.provenance,'official-api');
 for(const viewCount of ['not-a-count','-1'])assert.throws(()=>map({items:[{id:'abcdefghijk',statistics:{viewCount}}]},lookup),/Invalid official count/);
 assert.throws(()=>map({items:[{id:'wrong-video'}]},lookup),/identity/);
});


test('prepared Analytics audit remains GET-only and never invents metrics from unavailable or empty reports',async()=>{
 const w=JSON.parse(await readFile('workflows/youtube-readiness-audit.json','utf8'));assert.equal(w.active,false);
 for(const n of w.nodes){assert.equal(n.credentials,undefined);if(n.type.endsWith('.httpRequest'))assert.equal(n.parameters.method||'GET','GET');}
 const code=w.nodes.find(n=>n.name==='Summarize read-only access').parameters.jsCode;
 const summarize=new Function('$json','$',code),lookup=()=>({first:()=>({json:{items:[{id:'UC9qLDryTv9ue1bNQ5Fkxn1A',snippet:{title:'Beyond Ordinary'}}]}})});
 for(const body of [{error:{httpCode:'403',message:'Forbidden',description:'YouTube Analytics API has not been used in this project before or it is disabled.'}},{unexpected:true},{columnHeaders:[],rows:[]}]){
  const result=summarize(body,lookup)[0].json;assert.equal(result.metrics,null);assert.equal(result.uploaded,false);
  assert.equal(result.analyticsAccess,body.columnHeaders?'available':'unavailable');if(body.error)assert.equal(result.analyticsReason,'YOUTUBE_ANALYTICS_API_NOT_ENABLED');
 }
});


test('prepared Meta exports require setup and owner authorization before a single upload, with bounded native waits',async()=>{
 for(const platform of ['facebook','instagram']){
  const w=JSON.parse(await readFile('workflows/'+platform+'-reels-publishing.json','utf8')),by=Object.fromEntries(w.nodes.map(n=>[n.name,n]));
  assert.equal(w.active,false);assert.ok(w.nodes.every(n=>!n.credentials));
  assert.match(by['Explicit destination configuration'].parameters.jsCode,/metaSetupConfirmed:false/);
  assert.match(by['Claim upload once'].parameters.url,/publication\/claim$/);
  assert.equal(w.connections['Read connected Meta identity'].main[0][0].node,'Claim upload once');
  assert.equal(w.connections['Claim upload once'].main[0][0].node,'Create upload session');
  assert.match(by['Evaluate bounded processing'].parameters.jsCode,/\$runIndex>=4/);
  const evaluate=new Function('$json','$runIndex',by['Evaluate bounded processing'].parameters.jsCode);
  const pending=platform==='facebook'?{status:{video_status:'processing'}}:{status_code:'IN_PROGRESS'};
  assert.equal(evaluate(pending,0)[0].json.ready,false);assert.throws(()=>evaluate(pending,4),/timed out/);
  const ready=platform==='facebook'?{status:{video_status:'ready'}}:{status_code:'FINISHED'};assert.equal(evaluate(ready,0)[0].json.ready,true);
  assert.equal(by['Bounded processing wait'].parameters.amount,60);
  for(const name of ['Create upload session','Transfer video to Meta','Publish exact authorized Reel']){
   assert.equal(by[name].retryOnFail,false);assert.equal(w.connections[name].main[1][0].node,'Record ambiguous upload outcome');
  }
  assert.match(by['Transfer video to Meta'].parameters.url,/https:\/\/rupload.facebook.com/);
  assert.doesNotMatch(by['Transfer video to Meta'].parameters.url,/upload_url/);
 }
});
