import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('native workflow stays inactive, credential-free, gated and without publication',async()=>{
 const w=JSON.parse(await readFile(new URL('../workflows/native-episode-production.json',import.meta.url),'utf8'));
 assert.equal(w.active,false);assert.equal(w.nodes.filter(n=>n.type.endsWith('.wait')).length,2);
 for(const n of w.nodes){assert.equal(n.credentials,undefined);assert.doesNotMatch(n.type,/schedule|cron|youtube|facebook|instagram|tiktok/i);}
 const owner=w.nodes.find(n=>n.name==='WAIT - owner creative approval NO PUBLISHING');assert.ok(owner);assert.equal(w.connections[owner.name],undefined);
 const composition=w.nodes.find(n=>n.name==='Codex native composition and isolated validation');assert.equal(w.connections[composition.name].main[0][0].node,'Render reviewed native composition');
 for(const n of w.nodes.filter(n=>n.type.endsWith('.httpRequest')))assert.match(n.parameters.jsonBody,n.parameters.url.endsWith('/init')?/Choose local episode/:/episodeId/);
});

test('Phase 1 candidate admits no research or production before authenticated isolation',async()=>{
 const w=JSON.parse(await readFile(new URL('../workflows/native-episode-production.json',import.meta.url),'utf8'));
 const gate=w.nodes.find(n=>n.name==='Verified microVM and ordinary allowance admission');assert.ok(gate);
 assert.equal(w.connections['Choose local episode'].main[0][0].node,gate.name);assert.equal(w.connections[gate.name].main[0][0].node,'Allowance ready?');
 assert.equal(gate.parameters.url,'http://host.docker.internal:3847/episode/preflight');
 assert.equal(gate.continueOnFail,undefined);assert.equal(gate.onError,undefined);
 const config=w.nodes.find(n=>n.name==='Choose local episode');assert.doesNotMatch(config.parameters.jsCode,/001-twelve-seconds|002-apollo-13/);
 assert.match(config.parameters.jsCode,/topicKey/);
});
