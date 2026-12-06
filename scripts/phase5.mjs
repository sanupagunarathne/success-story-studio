import { resolve } from 'node:path';
import { mkdir, readFile, writeFile, readdir, link, copyFile, stat } from 'node:fs/promises';
import { loadConfig } from '../bridge/config.mjs';
import { createTtsJob } from '../bridge/jobs.mjs';
import { atomicJson, json, sha } from '../visual/common.mjs';
import { story } from './phase5-story.mjs';
import { runProcess } from '../bridge/process.mjs';
import { acquireProduction } from '../bridge/production-lock.mjs';

const config = loadConfig(), command = process.argv[2], root = resolve('examples/phase5/acceptance');
await mkdir(root, { recursive: true });
if (command === 'audio') {
  const release=await acquireProduction(config,'phase5-audio');
  try {
  let job = await json(resolve(root, 'audio-job.json')).catch(() => null);
  if (!job || job.scriptSha256 !== sha(story.narration)) {
    const start = performance.now();
    job = { ...await createTtsJob({ topic: story.topic, narration: story.narration, voice: story.voice, speed: story.speed }, config, async (command, args, options) => {
      try { return await runProcess(command, args, { ...options, captureFailureOutput: true }); }
      catch (error) { await atomicJson(resolve(root, 'tts-failure.json'), { code: error.code, stdout: error.stdout, stderr: error.stderr }); throw error; }
    }), scriptSha256: sha(story.narration), elapsedSeconds: (performance.now() - start) / 1000 };
    await atomicJson(resolve(root, 'audio-job.json'), job);
  }
  await writeFile(resolve(root, 'narration.txt'), story.narration);
  await atomicJson(resolve(root, 'evidence.json'), { claims: story.claims, sources: story.sources, warnings: story.warnings, factualReviewRequired: true });
  await atomicJson(resolve(root, 'review-package.json'), { ...story, audio: { jobId: job.jobId, durationSeconds: job.durationSeconds } });
  console.log(JSON.stringify(job));
  } finally {await release();}
} else if (command === 'plan') {
  const release=await acquireProduction(config,'phase5-plan');
  try {
  const { planProduction } = await import('../visual/production-planner.mjs');
  const result = await planProduction(await json(resolve(root, 'review-package.json')), config, root);
  console.log(JSON.stringify({ duration: result.resolved.duration, generation: { calls: result.generation.calls, elapsedSeconds: result.generation.elapsedSeconds }, scenes: result.direction.scenes.length, entities: result.direction.entities.length, inspection: result.resolved.inspection }));
  } finally {await release();}
} else if (['produce','status','resume','export'].includes(command)) {
  const { createProductionJobs } = await import('../bridge/production-jobs.mjs');
  const { createBridge } = await import('../bridge/server.mjs');
  const jobs = createProductionJobs(config);
  let selected = await json(resolve(root,'production-job.json')).catch(()=>null);
  if (command === 'export') {
    if(!selected) throw new Error('No selected production job');
    const state = await jobs.status(selected.jobId); if(state.stage !== 'verified' || state.status !== 'completed') throw new Error('Selected video is not verified');
    const dir = resolve(jobs.root,selected.jobId), project = resolve(dir,'project');
    async function transfer(from,to) {
      await mkdir(to,{recursive:true});
      for(const entry of await readdir(from,{withFileTypes:true})) {
        if(entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
        const src=resolve(from,entry.name),dst=resolve(to,entry.name);
        if(entry.isDirectory()) await transfer(src,dst);
        else if(/\.(mp4|wav)$/.test(entry.name)) {
          const existing=await stat(dst).catch(()=>null);if(!existing) await link(src,dst);
          else if(sha(await readFile(src))!==sha(await readFile(dst))) throw new Error('Refusing to replace different existing media');
        } else await copyFile(src,dst);
      }
    }
    await transfer(project,root);
    for(const name of ['ai-direction.json','request.json','job.json']) await copyFile(resolve(dir,name),resolve(root,name));
    await transfer(resolve(dir,'generation'),resolve(root,'generation'));
    for(const name of await readdir(dir)) if(name.startsWith('resources-attempt-')) await copyFile(resolve(dir,name),resolve(root,name));
    console.log(JSON.stringify({exported:root,jobId:selected.jobId,mediaStorage:'same-volume hard links',publicationReady:false}));
  } else if(command==='status') {
    console.log(JSON.stringify(await jobs.status(process.argv[3] || selected?.jobId),null,2));
  } else {
    const server=createBridge({...config,host:'127.0.0.1'},{productionJobs:jobs});
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const base=`http://127.0.0.1:${server.address().port}`;
    const headers={'Content-Type':'application/json',Authorization:`Bearer ${config.token}`};
    try {
      const body=command==='resume' ? {fingerprint:selected.fingerprint,runUntil:'verified'} : {apiVersion:'1',reviewPackage:await json(resolve(root,'review-package.json')),aspectRatio:'9:16',runUntil:'verified'};
      const path=command==='resume' ? `/production-jobs/${selected.jobId}/resume` : '/production-jobs';
      if((await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).status!==401) throw new Error('Authentication regression');
      const response=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(body)}), submitted=await response.json();
      if(!response.ok) throw new Error(JSON.stringify(submitted));
      selected={jobId:submitted.jobId,fingerprint:submitted.fingerprint};await atomicJson(resolve(root,'production-job.json'),selected);
      console.log(JSON.stringify({httpStatus:response.status,...selected}));
      let prior='';
      for(;;) {
        const response=await fetch(`${base}/production-jobs/${selected.jobId}`,{headers});const state=await response.json();
        if(state.stage!==prior){console.log(JSON.stringify({status:state.status,stage:state.stage}));prior=state.stage;}
        if(['completed','failed','interrupted'].includes(state.status)) {
          await atomicJson(resolve(root,'http-production-result.json'),state);
          console.log(JSON.stringify({status:state.status,stage:state.stage,error:state.error,artifacts:state.artifacts.length,publicationReady:false}));
          if(state.status!=='completed') process.exitCode=1;
          break;
        }
        await new Promise(r=>setTimeout(r,5000));
      }
    } finally {await new Promise(r=>server.close(r));}
  }
} else {
  throw new Error('Usage: phase5.mjs audio|plan|produce|status [jobId]|resume|export');
}
