import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('production workflow has disabled daily schedule, manual entry and private credentials',async()=>{
 const w=JSON.parse(await readFile(new URL('../workflows/native-episode-production.json',import.meta.url),'utf8'));
 assert.equal(w.active,false);assert.ok(w.nodes.some(n=>n.type.endsWith('.manualTrigger')));
 const daily=w.nodes.find(n=>n.type.endsWith('.scheduleTrigger'));assert.equal(daily.disabled,true);assert.equal(w.settings.timezone,'Asia/Colombo');
 for(const n of w.nodes){assert.equal(n.credentials,undefined);assert.doesNotMatch(n.type,/youtube|facebook|instagram|tiktok|publish/i);}
 const owner=w.nodes.find(n=>n.name==='Owner creative decision - NO PUBLISHING');assert.equal(owner.parameters.resume,'form');
 assert.deepEqual(owner.parameters.formFields.values.find(f=>f.fieldLabel==='decision').fieldOptions.values.map(x=>x.option),['approve','reject','request_correction']);
 assert.equal(w.connections[owner.name].main[0][0].node,'Record immutable owner decision');assert.equal(w.connections['Record immutable owner decision'].main[0].length,0);
});
test('workflow discovers topics automatically and uses durable bounded wait loops',async()=>{
 const w=JSON.parse(await readFile(new URL('../workflows/native-episode-production.json',import.meta.url),'utf8'));
 const config=w.nodes.find(n=>n.name==='Execution configuration');assert.doesNotMatch(config.parameters.jsCode,/topic|sources|001-|002-|003-|004-/);
 const step=w.nodes.find(n=>n.name==='Run one checkpointed stage');assert.match(step.parameters.jsonBody,/jobKey/);
 assert.equal(w.connections['Bounded persistent wait'].main[0][0].node,step.name);
 assert.equal(w.nodes.find(n=>n.name==='Bounded persistent wait').parameters.resume,'specificTime');
 assert.ok(w.nodes.some(n=>n.type.endsWith('.stopAndError')));
});

test('owner controls carry immutable review ID and video hash',async()=>{
 const w=JSON.parse(await readFile(new URL('../workflows/native-episode-production.json',import.meta.url),'utf8'));const form=w.nodes.find(n=>n.name==='Owner creative decision - NO PUBLISHING');for(const key of ['reviewId','outputSha256'])assert.ok(form.parameters.formFields.values.some(f=>f.fieldName===key&&f.fieldType==='hiddenField'));const decision=w.nodes.find(n=>n.name==='Record immutable owner decision');assert.match(decision.parameters.jsonBody,/reviewId/);assert.match(decision.parameters.jsonBody,/outputSha256/);
});
