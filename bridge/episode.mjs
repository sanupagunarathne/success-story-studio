// Fixed, supervised first-episode operations. No generation engine or arbitrary commands.
import { readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, dirname, delimiter } from 'node:path';
import { projectRoot } from './config.mjs';
import { runProcess } from './process.mjs';
import { verifyVideo } from './media-verify.mjs';
import { sha, failure } from './common.mjs';

const directory = resolve(projectRoot, 'production/episodes/001-twelve-seconds');
const allowed = new Set(['narration','timing','render','verify','review']);
const file = name => resolve(directory, name);
const json = async name => JSON.parse(await readFile(file(name), 'utf8'));

function rendererEnvironment(config) {
  const env = {};
  for (const [key,value] of Object.entries(process.env)) {
    if (['SYSTEMROOT','WINDIR','COMSPEC','TEMP','TMP','USERPROFILE','LOCALAPPDATA','APPDATA','PROGRAMFILES','PROGRAMFILES(X86)','PATH','PATHEXT','NUMBER_OF_PROCESSORS','PROCESSOR_ARCHITECTURE'].includes(key.toUpperCase())) env[key]=value;
  }
  env.PATH = `${dirname(config.ffmpeg)}${delimiter}${env.PATH || env.Path || ''}`;
  env.HYPERFRAMES_FFMPEG_PATH = config.ffmpeg;
  env.HYPERFRAMES_FFPROBE_PATH = config.ffprobe;
  env.HYPERFRAMES_CACHE_DIR = config.cacheRoot;
  env.HYPERFRAMES_NO_TELEMETRY = '1';
  return env;
}

async function approvedInputs() {
  const approval = await json('review/approved-inputs.json').catch(() => { throw failure('SUPERVISION_REQUIRED','Prepare and review this episode before running native production',409); });
  for (const [name,hash] of Object.entries(approval.files)) {
    if (name.includes('..') || name.includes(':') || name.startsWith('/') || name.includes('\\') || name.startsWith('.')) throw failure('INVALID_APPROVAL','Invalid approved path',409);
    if (sha(await readFile(file(name))) !== hash) throw failure('INPUT_CHANGED','Reviewed episode input changed; supervised review required',409);
  }
  const html = await readFile(file('index.html'),'utf8'), motion = await readFile(file('motion.js'),'utf8');
  if (!html.includes("connect-src 'none'") || !html.includes("default-src 'none'")
      || /<(iframe|object|embed)\b/i.test(html) || /\b(fetch|XMLHttpRequest|WebSocket|EventSource|Worker|eval|Function)\s*\(/.test(motion)
      || /\bimport\s|\brequire\s*\(/.test(motion)) throw failure('UNSAFE_COMPOSITION','Composition exceeds the reviewed offline HTML/GSAP contract',409);
  for (const match of html.matchAll(/\bsrc=["']([^"']+)["']/g)) {
    if (!(match[1].startsWith('assets/') || match[1] === 'motion.js') || match[1].includes('..')) throw failure('UNSAFE_ASSET','Only local approved assets may load',409);
  }
  return approval;
}

export async function episodeStage(stage, body, config) {
  if (!allowed.has(stage)) throw failure('NOT_FOUND','Unknown episode stage',404);
  if (!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).length) throw failure('INVALID_REQUEST','Episode operations accept an empty object only; paths and commands cannot be supplied');
  const approval = await approvedInputs();
  if (stage==='narration') {
    const job = await json('review/narration-job.json');
    return { episode:'001-twelve-seconds',stage,status:'completed',cached:true,voice:job.voice,speed:job.speed,postprocess:job.postprocess,durationSeconds:job.durationSeconds,audioSha256:approval.files['assets/narration.wav'],note:'Prepared with native Kokoro during this episode; reviewed audio reused without duplicate synthesis' };
  }
  if (stage==='timing') {
    const transcript = await json('captions/reviewed-transcript.json');
    return { episode:'001-twelve-seconds',stage,status:'completed',cached:true,words:transcript.length,method:'native Whisper tiny.en, two documented date corrections',captions:file('captions/captions.srt') };
  }
  const env=rendererEnvironment(config);
  if(stage==='render') {
    // Explicit gate remains supervised; edited inputs never execute automatically.
    if(await stat(file('episode.mp4')).catch(()=>null)) throw failure('RENDER_EXISTS','Episode already rendered; inspect it before authorizing another render',409);
    const start=performance.now();
    const result=await runProcess(process.execPath,[config.cli,'render','--fps','30','--workers','1','--quality','looks','--output',file('episode.mp4'),'--json'],{cwd:directory,env,timeoutMs:1200000,captureFailureOutput:true});
    const receipt={stage,status:'completed',seconds:(performance.now()-start)/1000,video:file('episode.mp4'),bytes:(await stat(file('episode.mp4'))).size};
    await writeFile(file('review/render-native.log'),result.stdout+'\n'+result.stderr);
    await writeFile(file('review/render-receipt.json'),JSON.stringify(receipt,null,2));
    return receipt;
  }
  if(stage==='verify') {
    const expected=await json('review/expected-media.json');
    const result=await verifyVideo(file('episode.mp4'),file('assets/narration.wav'),expected,{...config,env},approval.files['assets/narration.wav']);
    await writeFile(file('review/media-verification.json'),JSON.stringify(result,null,2));
    return {stage,status:'completed',technicalPassed:result.technicalPassed,outputSha256:result.outputSha256,publicationReady:false,creativeApproval:'pending-owner-review'};
  }
  const verification=await json('review/media-verification.json');
  if(!verification.technicalPassed) throw failure('NOT_VERIFIED','Technical verification required',409);
  return {episode:'001-twelve-seconds',title:'Twelve Seconds That Changed Flight',video:file('episode.mp4'),composition:file('index.html'),captions:file('captions/captions.srt'),sources:file('research/SOURCES.md'),technicalPassed:true,publicationReady:false,approval:'WAIT FOR OWNER CREATIVE REVIEW',automation:'Supervised research/script/composition; automated native render and verification; prepared narration/timing reused'};
}
