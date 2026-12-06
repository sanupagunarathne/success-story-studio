import { writeFile } from 'node:fs/promises';

const nodes = [];
const code = (name, jsCode, x, y=0) => nodes.push({ id: name.toLowerCase().replaceAll(' ','-'), name, type: 'n8n-nodes-base.code', typeVersion: 2, position: [x,y], parameters: { jsCode } });
const http = (name, method, url, body, x, y=0) => nodes.push({ id: name.toLowerCase().replaceAll(' ','-'), name, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: [x,y], parameters: { method, url, authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth', ...(body ? { sendBody: true, specifyBody: 'json', jsonBody: body } : {}), options: { timeout: 30000, response: { response: { responseFormat: 'json' } } } } });
nodes.push({ id:'review-package',name:'Review Package',type:'n8n-nodes-base.executeWorkflowTrigger',typeVersion:1.1,position:[0,0],parameters:{inputSource:'passthrough'} });
code('Production input', "if (items.length !== 1) throw new Error('Run this subworkflow once per Review Package; serialize production.'); return [{json:{original:items[0].json}}];",220);
http('Cinematic Planning and Composition', 'POST','http://host.docker.internal:3847/production-jobs', '={{ JSON.stringify({apiVersion:"1", reviewPackage:$json.original, aspectRatio:"9:16", runUntil:"composed"}) }}',440);
code('Attach original evidence', 'return [{json:{original:$("Production input").first().json.original, production:items[0].json, pollCount:0}}];',660);
code('Poll budget', 'return items.map(item => { const n=(item.json.pollCount||0)+1; if(n>300) throw new Error("Production polling exceeded 50 minutes; retain job ID and inspect/resume explicitly."); return {json:{...item.json,pollCount:n}}; });',880);
http('Render Status Polling','GET','=http://host.docker.internal:3847/production-jobs/{{$json.production.jobId}}',null,1100);
code('Video Verification route', 'const previous=$("Poll budget").item.json; const p=items[0].json; const route=p.status==="completed" ? (p.stage==="composed" ? "render" : "done") : ["failed","interrupted"].includes(p.status) ? "failed" : "wait"; return [{json:{...previous,production:p,route}}];',1320);
nodes.push({id:'route',name:'Production route',type:'n8n-nodes-base.switch',typeVersion:3.2,position:[1540,0],parameters:{rules:{values:['render','done','failed','wait'].map(value=>({conditions:{options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:2},conditions:[{leftValue:'={{ $json.route }}',rightValue:value,operator:{type:'string',operation:'equals'}}],combinator:'and'},renameOutput:true,outputKey:value}))},options:{}}});
http('Render Submission','POST','=http://host.docker.internal:3847/production-jobs/{{$json.production.jobId}}/resume','={{ JSON.stringify({fingerprint:$json.production.fingerprint,runUntil:"verified"}) }}',1760,-220);
code('Carry evidence into rendering', 'return [{json:{original:$("Production input").first().json.original,production:items[0].json,pollCount:0}}];',1980,-220);
nodes.push({id:'wait',name:'Wait before polling',type:'n8n-nodes-base.wait',typeVersion:1.1,position:[1760,220],webhookId:'phase5-local-production-poll',parameters:{resume:'timeInterval',amount:10,unit:'seconds'}});
code('Final Review Package','return items.map(item=>({json:{...item.json.original,production:item.json.production,technicalVerification:item.json.production.verification,publicationReady:false,finalReviewStatus:"requires-human-editorial-and-factual-review"}}));',1760,0);
code('Failed Review Package','return items.map(item=>({json:{...item.json.original,production:item.json.production,publicationReady:false,finalReviewStatus:"production-failed-review-required"}}));',1760,110);
const connections = {};
function wire(from,to,index=0) { connections[from] ||= {main:[]}; connections[from].main[index] ||= []; connections[from].main[index].push({node:to,type:'main',index:0}); }
const chain=['Review Package','Production input','Cinematic Planning and Composition','Attach original evidence','Poll budget','Render Status Polling','Video Verification route','Production route'];
for(let i=0;i<chain.length-1;i++) wire(chain[i],chain[i+1]);
wire('Production route','Render Submission',0);wire('Render Submission','Carry evidence into rendering');wire('Carry evidence into rendering','Poll budget');
wire('Production route','Final Review Package',1);wire('Production route','Failed Review Package',2);wire('Production route','Wait before polling',3);wire('Wait before polling','Poll budget');
await writeFile('workflows/phase5-review-to-video.json',JSON.stringify({name:'Success Story Studio — Phase 5 native cinematic production',active:false,nodes,connections,settings:{executionOrder:'v1'},meta:{description:'Attach Header Auth credentials to all HTTP nodes. One Review Package per execution. No publishing or factual approval. Existing V4.2 research/narration workflow stays unchanged.'}},null,2)+'\n');
