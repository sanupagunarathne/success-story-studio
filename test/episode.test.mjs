import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBridge } from '../bridge/server.mjs';
import { loadConfig } from '../bridge/config.mjs';
import { episodeStage } from '../bridge/episode.mjs';

test('fixed episode operation rejects arbitrary paths, commands and unknown stages before loading files', async () => {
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
