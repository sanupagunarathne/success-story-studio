import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile, rename, copyFile } from 'node:fs/promises';
import { resolve, dirname, delimiter } from 'node:path';
import { projectRoot } from './config.mjs';
import { acquireProduction } from './production-lock.mjs';
import { resourceSampler } from './production-resources.mjs';
import { runProcess } from './process.mjs';
import { productionInput, planProduction } from '../visual/production-planner.mjs';
import { buildCinematicNative } from '../visual/cinematic-native.mjs';
import { browserVerify, verifyVideo, auditPlan } from '../visual/production-verify.mjs';
import { inspectMotion } from '../visual/cinematic.mjs';
import { modelInfo } from '../visual/ollama.mjs';
import { atomicJson, json, sha, failure, jobDirectory, safeFile } from '../visual/common.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const implementationFiles = ['visual/cinematic.mjs','visual/cinematic-schema.mjs','visual/cinematic-art.mjs','visual/cinematic-native.mjs','visual/cinematic-runtime.js','visual/production-schema.mjs','visual/production-planner.mjs','visual/procedural.mjs','visual/locomotion.mjs','visual/timing.mjs','visual/ollama.mjs','visual/production-verify.mjs','bridge/production-jobs.mjs','src/character.js','src/motion.js','src/components.js','src/visual-data.js','src/visual-objects.js','assets/vendor/gsap.min.js','assets/fonts/barlow-condensed-900.woff2','package-lock.json'];
export async function implementationFingerprint() {
  const files = {};
  for (const name of implementationFiles) files[name] = sha(await readFile(resolve(projectRoot, name)));
  return { sha256: sha(files), files, hyperframes: '0.10.2', gsap: '3.15.0' };
}
function request(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !['apiVersion','reviewPackage','aspectRatio','runUntil'].includes(k)) || value.apiVersion !== '1' || !value.reviewPackage || typeof value.reviewPackage !== 'object' || Array.isArray(value.reviewPackage)) throw failure('INVALID_REQUEST', 'Expected apiVersion 1 and reviewPackage');
  if (!['composed','verified'].includes(value.runUntil ?? 'verified') || !['9:16','16:9'].includes(value.aspectRatio ?? '9:16')) throw failure('INVALID_REQUEST', 'Unsupported stage or format');
  return { ...value, runUntil: value.runUntil ?? 'verified', aspectRatio: value.aspectRatio ?? '9:16' };
}
export function createProductionJobs(config, services = {}) {
  const root = resolve(config.jobsRoot, 'video'), active = new Map(), running = new Map();
  const nativeEnv = { ...config.env, PATH: `${dirname(config.ffmpeg)}${delimiter}${config.env.PATH || config.env.Path || ''}`, HYPERFRAMES_NO_TELEMETRY: '1' };
  if (process.platform === 'win32') nativeEnv.Path = nativeEnv.PATH;
  async function directory(id) {
    if (!uuid.test(id)) throw failure('INVALID_JOB', 'Invalid production UUID');
    return jobDirectory(root, id);
  }
  function publicState(m) {
    return { apiVersion: '1', jobId: m.jobId, fingerprint: m.fingerprint, status: m.status, stage: m.stage, runUntil: m.runUntil,
      progress: m.progress, createdAt: m.createdAt, updatedAt: m.updatedAt, attempts: m.attempts, error: m.error ?? null,
      artifacts: m.artifacts ?? [], source: m.source, warnings: m.warnings, verification: m.verification ?? null, review: m.review, publicationReady: false };
  }
  async function status(id) {
    const dir = await directory(id), m = await json(await safeFile(dir, 'job.json'));
    if (['queued','running'].includes(m.status) && !active.has(id)) {
      // A second process must not call a live owner's job interrupted.
      let alive = true; try { process.kill(m.ownerPid, 0); } catch (e) { if (e.code === 'ESRCH') alive = false; }
      if (!alive) { m.status = 'interrupted'; m.error = { code: 'WORKER_INTERRUPTED', message: 'Worker stopped; verify checkpoints and resume' }; await atomicJson(resolve(dir, 'job.json'), m); }
    }
    return publicState(running.get(id) ?? m);
  }
  async function catalogue(dir) {
    const records = [];
    async function walk(base, prefix = '') {
      for (const entry of await readdir(base, { withFileTypes: true })) {
        if (entry.isSymbolicLink() || entry.name.startsWith('.') || entry.name === 'job.json') continue;
        const name = prefix + entry.name, path = await safeFile(dir, name);
        if (entry.isDirectory()) await walk(path, name + '/');
        else if (/\.(json|html|js|css|woff2|txt|md|mp4|wav|png|jpg)$/.test(name)) records.push({ id: sha(name).slice(0,24), name, bytes: (await stat(path)).size, sha256: sha(await readFile(path)) });
      }
    }
    await walk(dir); return records;
  }
  async function execute(dir, m, release) {
    let stopResources;
    async function update(stage, extra = {}) {
      Object.assign(m, { status: 'running', stage, updatedAt: new Date().toISOString() }, extra);
      await atomicJson(resolve(dir, 'job.json'), m);
    }
    async function native(stage, args, timeoutMs) {
      await update(stage);
      const start = performance.now();
      try {
        const result = await (services.runProcess || runProcess)(process.execPath, [config.cli, ...args], { timeoutMs, env: nativeEnv, captureFailureOutput: true,
          onSpawn: pid => { m.childPid = pid; release.trackChild?.(pid); }, onOutput: (_stream, chunk) => { const match = chunk.match(/(\d+)\s*\/\s*(\d+)\s*frames/i); if (match) m.progress = { renderedFrames: Number(match[1]), totalFrames: Number(match[2]) }; } });
        await atomicJson(resolve(dir, `project/review/${stage}.json`), { args, elapsedSeconds: (performance.now()-start)/1000, ...result }); return result;
      } catch (error) {
        await atomicJson(resolve(dir, `project/review/${stage}-failure.json`), { code: error.code, elapsedSeconds: (performance.now()-start)/1000, stdout: error.stdout, stderr: error.stderr }); throw error;
      }
    }
    try {
      stopResources = await (services.resourceSampler || resourceSampler)(dir, config);
      const saved = await json(await safeFile(dir, 'request.json'));
      const raw = { ...saved.reviewPackage, aspectRatio: saved.aspectRatio };
      const bound = await productionInput(raw, config);
      if (sha(bound.source) !== sha(m.source)) throw failure('STALE_INPUT', 'Original audio, script or evidence changed');
      if ((await implementationFingerprint()).sha256 !== m.implementation.sha256) throw failure('IMPLEMENTATION_CHANGED', 'Submit a new job for changed compiler code');
      await update('planning');
      const result = await (services.planProduction || planProduction)(raw, config, dir);
      const plan = result.resolved, checks = [...auditPlan(plan), ...inspectMotion(plan).errors];
      if (checks.length) throw failure('INVALID_COMPOSITION', JSON.stringify(checks));
      const project = resolve(dir, 'project'); await mkdir(resolve(project, 'review'), { recursive: true });
      await copyFile(resolve(projectRoot, 'examples/phase4b/DESIGN.md'), resolve(project, 'DESIGN.md'));
      await writeFile(resolve(project, 'narration.txt'), raw.narration);
      await atomicJson(resolve(project, 'evidence.json'), { originalReviewPackage: saved.reviewPackage, source: m.source, factualReviewRequired: true });
      await atomicJson(resolve(project, 'creative-direction.json'), result.direction);
      await update('composition');
      await (services.buildCinematicNative || buildCinematicNative)(plan, { output: project, sourceAudio: bound.audioPath, projectRoot,
        provenance: { id: m.jobId, title: raw.topic, directionKind: 'local-gemma', audioSha256: m.source.audioSha256, scriptSha256: m.source.scriptSha256, globalDirectionSha256: sha(result.global), implementation: m.implementation, generation: result.generation, editorialStatus: 'requires-manual-review' } });
      const compositionFingerprint = sha({ plan, implementation: m.implementation.sha256, audio: m.source.audioSha256 });
      const priorCheck = await json(resolve(project, 'review/checkpoint.json')).catch(() => null);
      let browserReport;
      if (priorCheck?.compositionFingerprint === compositionFingerprint && priorCheck.passed) browserReport = await json(resolve(project, 'review/browser.json'));
      else {
        await native('check', ['check', project, '--json'], config.productionCheckTimeoutMs ?? 300000);
        await update('browser-verification');
        browserReport = await (services.browserVerify || browserVerify)(project, plan);
        if (browserReport.errors.length) throw failure('BROWSER_VERIFICATION', browserReport.errors.slice(0,8).join('; '));
        await atomicJson(resolve(project, 'review/checkpoint.json'), { compositionFingerprint, passed: true });
      }
      if (m.runUntil === 'composed') {
        m.status = 'completed'; m.stage = 'composed';
      } else {
        // Refuse capture while any model is resident: no hidden CPU/GPU overlap.
        if (!services.runProcess) {
          const ps = await (await fetch(`${config.ollamaUrl}/api/ps`, { signal: AbortSignal.timeout(10000) })).json();
          if (ps.models?.length) throw failure('MODEL_RESIDENT', 'Unload local models before native rendering');
        }
        const video = resolve(project, 'acceptance.mp4'), partial = resolve(project, 'render-partial.mp4');
        const verified = await json(resolve(project, 'review/verification.json')).catch(() => null);
        if (verified?.compositionFingerprint === compositionFingerprint && verified.technicalPassed && verified.outputSha256 === sha(await readFile(video).catch(() => Buffer.alloc(0)))) {
          m.verification = verified; m.status = 'completed'; m.stage = 'verified';
        } else {
          await native('render', ['render', project, '--fps','30','--quality','looks','--workers','1','--output',partial,'--json'], config.productionRenderTimeoutMs ?? 1200000);
          await update('verification');
          const report = await (services.verifyVideo || verifyVideo)(partial, bound.audioPath, plan, config, m.source.audioSha256);
          if (!report.technicalPassed) throw failure('VERIFICATION_FAILED', 'Video verification failed');
          await rename(partial, video);
          m.verification = { ...report, compositionFingerprint }; await atomicJson(resolve(project, 'review/verification.json'), m.verification);
          m.status = 'completed'; m.stage = 'verified';
        }
      }
      m.error = null;
      m.warnings = [...(saved.reviewPackage.warnings ?? []), ...inspectMotion(plan).warnings];
    } catch (error) {
      m.status = 'failed'; m.error = { code: error.code || 'PRODUCTION_FAILED', message: error.status ? error.message.slice(0,1500) : 'Production stage failed; inspect local diagnostics' };
      await atomicJson(resolve(dir, 'failure.json'), { stage: m.stage, code: error.code, message: error.message, stack: error.stack });
    } finally {
      if (stopResources) await atomicJson(resolve(dir, `resources-attempt-${m.attempts}.json`), await stopResources()).catch(() => {});
      m.artifacts = await catalogue(dir).catch(() => m.artifacts ?? []); m.updatedAt = new Date().toISOString();
      try { await atomicJson(resolve(dir, 'job.json'), m); }
      finally { await release(); active.delete(m.jobId); running.delete(m.jobId); }
    }
  }
  function start(dir, m, release) {
    const promise = new Promise(resolve => setImmediate(resolve)).then(() => execute(dir, m, release));
    active.set(m.jobId, promise); promise.catch(() => {});
    running.set(m.jobId, m);
  }
  async function submit(body) {
    const input = request(body), release = await acquireProduction(config, 'production-submit');
    let handed = false;
    try {
      const bound = await productionInput({ ...input.reviewPackage, aspectRatio: input.aspectRatio }, config);
      const implementation = await implementationFingerprint();
      const model = await (services.modelInfo || modelInfo)(config);
      const fingerprint = sha({ reviewPackage: input.reviewPackage, source: bound.source, aspectRatio: input.aspectRatio, implementation: implementation.sha256, modelDigest: model.digest, settings: { model: config.model, context: config.contextLength, output: config.maxOutputTokens } });
      await mkdir(root, { recursive: true });
      const indexPath = resolve(root, `${fingerprint}.json`), existing = await json(indexPath).catch(() => null);
      if (existing) {
        const state = await status(existing.jobId);
        if (state.status === 'completed' && (state.stage === 'verified' || input.runUntil === 'composed')) {
          const dir = await directory(state.jobId);
          for (const artifact of state.artifacts) {
            const file = await safeFile(dir,artifact.name);
            if (sha(await readFile(file)) !== artifact.sha256) throw failure('ARTIFACT_CHANGED','Cached artifact changed; inspect and explicitly resume',409);
          }
          return { ...state, cached: true };
        }
        throw failure('RESUME_REQUIRED', `Existing job ${state.jobId} requires explicit resume with its fingerprint`, 409);
      }
      const id = randomUUID(), dir = resolve(root,id); await mkdir(dir);
      const m = { apiVersion: '1', jobId: id, fingerprint, source: bound.source, implementation, status: 'queued', stage: 'queued', runUntil: input.runUntil, ownerPid: process.pid, attempts: 1, progress: {}, createdAt: new Date().toISOString(), review: { publicationReady: false, factualReviewRequired: true, editorialReviewRequired: true } };
      await atomicJson(resolve(dir,'request.json'), input); await atomicJson(resolve(dir,'job.json'),m); await atomicJson(indexPath,{jobId:id});
      start(dir,m,release); handed = true; return publicState(m);
    } finally { if (!handed) await release(); }
  }
  async function resume(id, body) {
    if (!body || Object.keys(body).some(k => !['fingerprint','runUntil'].includes(k)) || !['composed','verified'].includes(body.runUntil)) throw failure('INVALID_REQUEST','Expected fingerprint and runUntil');
    const release = await acquireProduction(config, `resume-${id}`); let handed = false;
    try {
      const dir = await directory(id), m = await json(await safeFile(dir,'job.json'));
      if (body.fingerprint !== m.fingerprint) throw failure('FINGERPRINT_MISMATCH','Resume fingerprint differs',409);
      if (active.has(id)) throw failure('BUSY','Job is running',429);
      m.attempts++; m.status = 'queued'; m.ownerPid = process.pid; m.runUntil = body.runUntil; m.error = null;
      await atomicJson(resolve(dir,'job.json'),m); start(dir,m,release); handed = true; return publicState(m);
    } finally { if (!handed) await release(); }
  }
  async function artifact(id, artifactId) {
    const dir = await directory(id), m = await json(await safeFile(dir,'job.json'));
    if (m.status !== 'completed') throw failure('ARTIFACT_UNAVAILABLE','Artifacts require a completed checkpoint',409);
    const entry = m.artifacts.find(a => a.id === artifactId); if (!entry) throw failure('NOT_FOUND','Unknown artifact',404);
    const path = await safeFile(dir, entry.name);
    if (sha(await readFile(path)) !== entry.sha256) throw failure('ARTIFACT_CHANGED','Artifact no longer matches manifest',409);
    return { path, entry };
  }
  return { submit, status, resume, artifact, busy: () => active.size > 0, wait: id => active.get(id) ?? Promise.resolve(), root };
}
