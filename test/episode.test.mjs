import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBridge } from '../bridge/server.mjs';
import { loadConfig } from '../bridge/config.mjs';
import { episodeStage, episodeId, requireContainedPath } from '../bridge/episode.mjs';

test('reusable episode operation rejects arbitrary paths, commands and unknown stages before loading files', async () => {
  await assert.rejects(episodeStage('render',{path:'C:/Users',command:'whoami'},{}),{code:'INVALID_REQUEST'});
  await assert.rejects(episodeStage('shell',{},{}),{code:'NOT_FOUND'});
});
test('episode bridge requires existing bearer authentication and cannot expose arbitrary operations',async t=>{
  const config=loadConfig({BRIDGE_TOKEN:'episode-security-test-'.repeat(3)});
  let calls=0;
  const server=createBridge(config,{episode:async(stage,body)=>{calls++;return {stage,body};},lease:async()=>async()=>{}});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const url='http://127.0.0.1:'+server.address().port;
  const post=(route,authorization)=>fetch(url+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:authorization},body:'{}'});
  assert.equal((await post('/episode/render','Bearer wrong')).status,401);assert.equal(calls,0);
  assert.equal((await post('/episode/shell','Bearer '+config.token)).status,404);assert.equal(calls,0);
  assert.equal((await post('/episode/review','Bearer '+config.token)).status,200);assert.equal(calls,1);
});

test('episode identity refuses traversal, paths, commands, extra fields and malformed IDs',()=>{
 for(const body of [{},{episodeId:'../../outside'},{episodeId:'C:/private'},{episodeId:'002-story',command:'run'},{episodeId:'002_story'},{episodeId:'002-story/'},null,[]])assert.throws(()=>episodeId(body),{code:'INVALID_REQUEST'});
 assert.equal(episodeId({episodeId:'002-apollo-13'}),'002-apollo-13');
});

test('canonical episode containment rejects sibling-prefix and cross-drive aliases',()=>{
 assert.equal(requireContainedPath('C:/episodes/002-story','C:\\episodes\\002-story\\assets\\image.svg'),'C:\\episodes\\002-story\\assets\\image.svg');
 assert.throws(()=>requireContainedPath('C:/episodes/002-story','C:\\episodes\\002-story-extra\\private.txt'),{code:'INVALID_PATH'});
 assert.throws(()=>requireContainedPath('C:/episodes/002-story','D:\\private\\outside.txt'),{code:'INVALID_PATH'});
});

test('unattended admission fails closed before filesystem access or AI execution',async()=>{
 await assert.rejects(episodeStage('preflight',{episodeId:'999-nonexistent-topic'},{}),{code:'UNATTENDED_WORKER_NOT_CONFIGURED',status:503});
 await assert.rejects(episodeStage('preflight',{episodeId:'../../outside'},{}),{code:'INVALID_REQUEST'});
});
