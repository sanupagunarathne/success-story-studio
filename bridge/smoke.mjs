// Explicit opt-in integration test: uses the real local CLI and keeps its jobs.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { loadConfig } from './config.mjs';
import { createBridge } from './server.mjs';

const config = loadConfig({ ...process.env, BRIDGE_TOKEN: randomBytes(32).toString('hex'), BRIDGE_HOST: '127.0.0.1' });
const server = createBridge(config);
server.listen(0, config.host);
await once(server, 'listening');
const url = `http://${config.host}:${server.address().port}`;
try {
  const health = await (await fetch(url + '/health')).json();
  console.log(JSON.stringify(health));
  assert.equal(health.ready, true, 'Dependencies must be ready; no installation or download is attempted');
  for (const [voice, speed] of [['am_adam', 0.95], ['af_nova', 1.1]]) {
    const response = await fetch(url + '/tts', { method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` },
      body: JSON.stringify({ topic: 'Phase 1 local synthesis verification',
        narration: 'Every success starts with a small step. Keep learning, keep improving, and turn the next challenge into progress.', voice, speed }),
      signal: AbortSignal.timeout(config.timeoutMs + 60000),
    });
    const result = await response.json();
    console.log(JSON.stringify(result));
    assert.equal(response.status, 200);
    assert.equal(result.status, 'completed');
    assert.ok(result.durationSeconds > 0);
  }
} finally { await new Promise(resolve => server.close(resolve)); }
