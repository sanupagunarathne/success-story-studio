import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { loadConfig } from '../bridge/config.mjs';
import { createBridge } from '../bridge/server.mjs';
import { json, atomicJson } from '../visual/common.mjs';
const config = loadConfig({ ...process.env, BRIDGE_TOKEN: randomBytes(32).toString('hex') });
const server = createBridge(config);
server.listen(0, '127.0.0.1'); await once(server, 'listening');
try {
  const url = `http://127.0.0.1:${server.address().port}/visual-plan`;
  const input = await json('examples/phase4/lego-request.json');
  const started = performance.now();
  const rejected = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
  if (rejected.status !== 401) throw new Error('Unauthenticated request was not rejected');
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` }, body: JSON.stringify(input) });
  const result = await response.json();
  if (!response.ok || result.publicationReady !== false || !result.cached || result.plan.validation.errors.length) throw new Error('Visual-plan HTTP smoke failed');
  const report = { httpStatus: response.status, unauthenticatedStatus: rejected.status, cached: result.cached, publicationReady: result.publicationReady,
    planId: result.planId, elapsedSeconds: (performance.now() - started) / 1000 };
  await atomicJson('examples/phase4/http-smoke-report.json', report); console.log(report);
} finally { server.closeAllConnections(); server.close(); }
