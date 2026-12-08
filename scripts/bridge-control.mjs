// Host-only operational client; credentials stay in this process, never a worker.
import {loadConfig} from '../bridge/config.mjs';
import {writeFile,mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const config=loadConfig(),base=`http://127.0.0.1:${config.port}`;
export async function request(action,body={},timeout=30000){
 const response=await fetch(base+'/automation/'+action,{method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});
 const data=await response.json();if(!response.ok)throw Error(data.error?.code||'CONTROL_FAILED');return data;
}
const mode=process.argv[2];
if(mode==='status'||mode==='quiesce')console.log(JSON.stringify(await request(mode)));
else if(mode==='configuration'){
 const actual=await request('status');
 if(actual.quiescing||actual.dailyEnabled!==config.dailyEnabled||actual.publishingEnabled!==config.publishingEnabled)throw Error('STARTUP_CONFIGURATION_MISMATCH');
 console.log(JSON.stringify({status:'configuration_matches',dailyEnabled:actual.dailyEnabled,publishingEnabled:actual.publishingEnabled}));
}
else if(mode==='preflight'){
 const h=await (await fetch(base+'/health',{signal:AbortSignal.timeout(30000)})).json();
 if(!h.ready||h.busy||!Object.values(h.dependencies).every(Boolean))throw Error('BRIDGE_NOT_READY');
 const r=await fetch(base+'/episode/preflight',{method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},body:JSON.stringify({episodeId:'999-readiness'}),signal:AbortSignal.timeout(110000)});
 const result=await r.json();if(!r.ok||result.status!=='ready')throw Error(result.error?.code||result.status||'PREFLIGHT_FAILED');
 console.log(JSON.stringify({status:'ready',isolated:result.isolated,paidFallback:false}));
}else if(mode==='recover59'){
 const row=JSON.parse(await readFile('.cache/beyondordinary-execution59.json','utf8')),flat=JSON.parse(row.data);
 const memo=new Map();const hydrate=i=>{if(memo.has(i))return memo.get(i);const v=flat[i];if(!v||typeof v!=='object')return v;const out=Array.isArray(v)?[]:{};memo.set(i,out);for(const [k,x]of Object.entries(v))out[k]=typeof x==='string'?hydrate(Number(x)):x;return out;};
 const data=hydrate(0),runs=data.resultData.runData;
 const wait=runs['Owner creative decision - NO PUBLISHING']?.at(-1);
 const approvalURL=wait?.metadata?.resumeFormUrl;
 if(row.status!=='waiting'||!approvalURL)throw Error('NO_SAVED_RUNTIME_URL');
 const response=await fetch(approvalURL,{redirect:'manual',signal:AbortSignal.timeout(15000)}),html=await response.text();
 if(response.status!==200||/Invalid Form Link|Form Not Found|Problem loading form/i.test(html))throw Error('SAVED_FORM_UNAVAILABLE');
 const review=runs['Run one checkpointed stage'].at(-1).data.main[0][0].json;
 const record={executionId:59,approvalURL,title:review.review?.title||review.episodeId,...review.review,status:'awaiting_owner_review',getVerifiedAt:new Date().toISOString()};
 await mkdir('production/automation',{recursive:true});await writeFile(resolve('production/automation/execution59-owner-link.json'),JSON.stringify(record,null,2));
 console.log(JSON.stringify({executionId:59,status:'waiting',formGET:response.status,privateLinkFile:'production/automation/execution59-owner-link.json'}));
}else throw Error('Unsupported control action');
