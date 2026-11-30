import { constants } from "node:fs";
import { videoFormat } from "./format.js";
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { compileStory, root, writeGenerated } from "./build.js";
import { componentTypes } from "./registry.js";
import { hash, planStory } from "./planner.js";
import { validateStory } from "./story.js";

const run = promisify(execFile);
const audioFormats = { ".wav":"wav", ".mp3":"mp3", ".m4a":"mov", ".ogg":"ogg", ".flac":"flac" };
const cli = resolve(root,"node_modules/hyperframes/bin/hyperframes.mjs");
function fail(code,message,field) {
  throw Object.assign(new Error(message),{code,field});
}
export function errorResult(error) {
  return {ok:false,status:"failed",error:{code:typeof error.code==="string" ? error.code : "GENERATION_FAILED",
    message:error.message, ...(error.field ? {field:error.field} : {}), ...(error.jobId ? {jobId:error.jobId} : {})}};
}
async function command(bin,args,code,options={}) {
  try {
    return await run(bin,args,{maxBuffer:8*1024*1024, timeout:20*60*1000,...options});
  } catch (error) {
    const detail = String(error.stderr || error.stdout || error.message).trim().split("\n").slice(-10).join("\n").slice(-2400);
    fail(code,detail);
  }
}
async function probe(file) {
  const {stdout} = await command("ffprobe",["-v","error","-show_entries",
    "format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate,nb_frames,duration","-of","json",file],"PROBE_FAILED");
  return JSON.parse(stdout);
}
export async function fileHash(path) {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(path)) digest.update(chunk);
  return digest.digest("hex");
}
async function stageAudio(story, dir, mediaRoot, voice) {
  if (!story.narration?.length && !story.audio?.length) return [];
  const media = resolve(dir,"assets/audio");
  await mkdir(media,{recursive:true});
  const entries = [];
  for (const [i,entry] of (story.audio ?? []).entries()) {
    const field = `audio[${i}].file`;
    const base = await realpath(mediaRoot).catch(()=>fail("AUDIO_NOT_FOUND","Local media root is unavailable",field));
    const source = await realpath(resolve(base,entry.file)).catch(()=>fail("AUDIO_NOT_FOUND","Local audio file is unavailable",field));
    const path = relative(base,source);
    if (!path || path===".." || path.startsWith("../") || isAbsolute(path) || !(await stat(source)).isFile()) {
      fail("INVALID_AUDIO","Audio must be a regular file inside the media root",field);
    }
    const name = `media-${i}.wav`;
    const converted = resolve(media,name);
    // Normalize inputs and drop any attached artwork or streams other than audio.
    await command("ffmpeg",["-nostdin","-v","error","-protocol_whitelist","file,pipe,crypto,data",
      "-f",audioFormats[extname(entry.file).toLowerCase()],"-ss",String(entry.offset),"-i",source,
      "-t",String(entry.duration),"-map","0:a:0","-vn","-ar","48000","-c:a","pcm_s16le","-y",converted],"INVALID_AUDIO");
    const info = await probe(converted);
    if (+info.format.duration + .025 < entry.duration) fail("AUDIO_TOO_SHORT","Source audio does not cover the requested interval",field);
    entries.push({...entry,sourceFile:entry.file,sourceFingerprint:await fileHash(source),offset:0,src:"assets/audio/"+name,fingerprint:await fileHash(converted)});
  }
  for (const [i,cue] of (story.narration ?? []).entries()) {
    const matches=entries.filter(entry=>entry.kind==="narration" && entry.cueId===cue.id);
    if (matches.length>1) fail("INVALID_AUDIO","Only one audio file can be assigned to a narration cue",cue.id);
    if (matches.length) continue;
    const name = `voice-${i}`;
    const output = name+".wav";
    await writeFile(resolve(media,name+".txt"),cue.text);
    await command("ffmpeg",["-nostdin","-v","error","-f","lavfi","-i",`flite=textfile=${name}.txt:voice=${voice}`,
      "-c:a","pcm_s16le","-y",name+"-raw.wav"],"NARRATION_FAILED",{cwd:media});
    const raw = await probe(resolve(media,name+"-raw.wav"));
    const speed = Math.max(1,+raw.format.duration / Math.max(.07,cue.duration-.045));
    if (speed>1.8) fail("NARRATION_TOO_LONG","Allow more time or shorten the script",cue.id);
    await command("ffmpeg",["-nostdin","-v","error","-i",name+"-raw.wav","-af",`atempo=${speed},apad`,
      "-t",String(cue.duration),"-ar","48000","-y",output],"NARRATION_FAILED",{cwd:media});
    await Promise.all([name+".txt",name+"-raw.wav"].map(file=>rm(resolve(media,file))));
    entries.push({kind:"narration",cueId:cue.id,start:cue.start,duration:cue.duration,volume:1,offset:0,
      src:"assets/audio/"+output,fingerprint:await fileHash(resolve(media,output))});
  }
  return entries;
}
const fingerprint = (text) => hash(text.normalize("NFKC").toLowerCase().trim().replace(/\s+/g," "));
function memory(story) {
  const narration = story.narration ?? [];
  const scriptText = narration.map(cue=>cue.text).join("\n");
  const hook = story.hook ?? story.scenes[0].title.join(" ");
  const topic = story.research?.trendingTopic ?? story.subject ?? hook;
  const row = {subject:story.subject??null,topic,category:story.category??null,
    scriptText,scriptFingerprint:fingerprint(scriptText),hook,hookFingerprint:fingerprint(hook),
    topicFingerprint:fingerprint(topic),structure:story.structure??null,publishingPlatform:story.publishingPlatform??null,
    generatedAt:new Date().toISOString(),engagement:{views:null,likes:null,shares:null,completionRate:null},
    sceneSequence:story.scenes.map(scene=>({id:scene.id,environment:scene.stage,duration:scene.duration,motion:scene.actor?.motion??null,
      actions:(scene.direction?.actions??[]).map(cue=>cue.motion),factIds:scene.factIds??[],
      components:[...componentTypes.filter(type=>scene[type]!==undefined),...(scene.direction?.props??[]).map(prop=>prop.type),...(scene.visuals??[]).map(visual=>visual.type)]})),
    sourceUrls:story.research?.sourceUrls??[],researchedAt:story.research?.researchedAt??null};
  const fields=["topicFingerprint","hookFingerprint",...(scriptText ? ["scriptFingerprint"] : [])];
  row.matches=(story.history??[]).flatMap((previous,index)=>{
    const matched=fields.filter(field=>row[field]===previous[field]);
    return matched.length ? [{index,jobId:previous.jobId??null,fields:matched}] : [];
  });
  return row;
}
export async function generate(request,{outputRoot=resolve(root,"renders/jobs"),mediaRoot=resolve(root,"media")}={}) {
  if (!request || typeof request!=="object" || Array.isArray(request) ||
      (request.storyboard!==undefined) === (request.brief!==undefined)) {
    fail("INVALID_REQUEST","Supply exactly one of storyboard or brief");
  }
  if (request.workers!==undefined && ![1,2,3,4].includes(request.workers)) fail("INVALID_REQUEST","Workers must be an integer from 1 to 4","workers");
  const voice=request.voice??"slt";
  if (!["slt","kal","awb","rms","kal16"].includes(voice)) fail("INVALID_REQUEST","Unknown local Flite voice","voice");
  let story;
  try {
    story=validateStory(request.storyboard ?? planStory(request.brief));
  } catch (error) {
    fail("INVALID_STORY",error.message,error.field);
  }
  const duration=story.scenes.reduce((sum,scene)=>sum+Math.round(scene.duration*30),0)/30;
  const format=videoFormat(request.format);
  if (duration>900 || (request.format?.durationSeconds!==undefined &&
      Math.abs(request.format.durationSeconds-duration)>1e-7)) {
    fail("INVALID_FORMAT","Scene durations must total the requested duration and cannot exceed 900 seconds","format.durationSeconds");
  }
  const quality=request.quality??"high";
  if(!["draft","standard","high"].includes(quality)) fail("INVALID_REQUEST","Unknown render quality","quality");
  const started=performance.now();
  const id=request.jobId??randomUUID();
  if(typeof id!=="string"||! /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(id)) fail("INVALID_REQUEST","Invalid job identifier","jobId");
  const fps=request.fps??30;
  if(![24,25,30,60].includes(fps)||Math.abs(duration*fps-Math.round(duration*fps))>1e-7) {
    fail("INVALID_REQUEST","Use 24, 25, 30 or 60 FPS and a frame-aligned duration","fps");
  }
  const dir=resolve(outputRoot,id);
  await mkdir(resolve(outputRoot),{recursive:true});
  try { await mkdir(dir,{mode:0o700}); }
  catch(error) { if(error.code==="EEXIST") fail("INVALID_REQUEST","Job identifier already exists","jobId"); throw error; }
  try {
    const input=resolve(dir,"request.json");
    await writeGenerated(input,JSON.stringify(request,null,2)+"\n");
    const audio=await stageAudio(story,dir,mediaRoot,voice);
    const index=await compileStory({...story,audio,format},dir);
    const encoding=resolve(dir,"encoding.mp4");
    await command(process.execPath,[cli,"render",dir,"--fps",String(fps),"--quality",quality,"--strict-all","--no-best-effort",
      "--workers",String(request.workers??1),"--output",encoding],"RENDER_FAILED",
      { env:{...process.env,HYPERFRAMES_NO_TELEMETRY:"1"} });
    const info=await probe(encoding);
    const video=info.streams.find(stream=>stream.codec_type==="video");
    const hasAudio=info.streams.some(stream=>stream.codec_type==="audio");
    if (!video || video.width!==format.width || video.height!==format.height || video.avg_frame_rate!==`${fps}/1` ||
        +video.nb_frames!==Math.round(duration*fps) || Math.abs(+info.format.duration-duration)>.06 ||
        (audio.length>0&&!hasAudio)) fail("OUTPUT_INVALID","Rendered media did not match the requested specification");
    await command("ffmpeg",["-v","error","-xerror","-i",encoding,"-f","null","-"],"OUTPUT_INVALID");
    const output=resolve(dir,"video.mp4");
    await rename(encoding,output);
    const result={ok:true,jobId:id,output,input,composition:index,aspectRatio:format.aspectRatio,videoFingerprint:await fileHash(output),width:video.width,height:video.height,fps,
      frames:+video.nb_frames,duration,status:"complete",renderSeconds:Math.round((performance.now()-started)/100)/10,warnings:[],hasAudio,sceneCount:story.scenes.length,seed:story.seed??null,
      audio:audio.map(({kind,start,duration,src,fingerprint,sourceFile,sourceFingerprint})=>({kind,start,duration,src,fingerprint,sourceFile,sourceFingerprint})),
      memory:{jobId:id,...memory(story)}};
    await writeGenerated(resolve(dir,"result.json"),JSON.stringify(result,null,2)+"\n");
    return result;
  } catch(error) {
    error.jobId=id;
    await writeGenerated(resolve(dir,"result.json"),JSON.stringify(errorResult(error),null,2)+"\n");
    throw error;
  }
}
async function stdin() {
  const chunks=[];
  let bytes=0;
  for await (const chunk of process.stdin) {
    bytes+=chunk.length;
    if(bytes>1024*1024) fail("INVALID_REQUEST","JSON exceeds 1 MiB");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const [input="-",outputRoot,mediaRoot,exportPath]=process.argv.slice(2);
    let inputData;
    try { inputData=JSON.parse(input==="-"?await stdin():await readFile(input)); }
    catch(error) { fail("INVALID_JSON",error.message); }
    const path=exportPath ? resolve(exportPath) : null;
    if(path) {
      try { await stat(path); fail("OUTPUT_EXISTS","The export path already exists","output"); }
      catch(error) { if(error.code!=="ENOENT") throw error; }
    }
    const result=await generate(inputData,{outputRoot,mediaRoot});
    if(path) {
      await mkdir(dirname(path),{recursive:true});
      await copyFile(result.output,path,constants.COPYFILE_EXCL);
      result.jobOutput=result.output;
      result.output=path;
    }
    console.log(JSON.stringify(result));
  } catch(error) {
    console.log(JSON.stringify(errorResult(error)));
    process.exitCode=1;
  }
}
