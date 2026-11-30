import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { root, writeGenerated } from "./build.js";
import { errorResult, fileHash } from "./generate.js";
import { hash, planStory } from "./planner.js";
import { validateStory } from "./story.js";

export const platforms = ["youtube","facebook","instagram","tiktok"];
const run = promisify(execFile);
const json = async path => JSON.parse(await readFile(path,"utf8"));
const supplied = value => typeof value === "string" && Boolean(value.trim());

function phrases(script) {
  const words = (script ?? "").normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.slice(2).map((word,i)=>words[i]+" "+words[i+1]+" "+word));
}
export function releaseIssues({story,result,packet,thumbnailFingerprint,qualityPassed}) {
  const issues=[];
  const flag=(code,detail)=>issues.push({code,detail});
  if (!qualityPassed) flag("QUALITY","HyperFrames strict validation must pass.");
  if (result.duration<30 || result.duration>900) flag("DURATION","Production releases must run 30–900 seconds.");
  if (story.illustrative || !story.narration?.length) flag("FACTUAL_SCRIPT","A factual narrated storyboard is required for this release workflow.");
  const checked = new Set(Array.isArray(packet.checkedFacts) ? packet.checkedFacts : []);
  const used=new Set([...(story.narration ?? []),...story.scenes].flatMap(beat=>beat.factIds??[]));
  if (!used.size || [...used].some(id=>!checked.has(id)) || !supplied(packet.factReviewNotes)) {
    flag("FACT_REVIEW","Review cited facts against their source URLs and record the IDs and notes.");
  }
  if (!supplied(packet.originalContribution) || !supplied(packet.editorialNotes)) {
    flag("EDITORIAL_REVIEW","Describe the original contribution and document review of claims, pacing, and repetitive material.");
  }
  const chosen=Object.keys(packet.metadata ?? {});
  if (!chosen.length || chosen.some(platform=>!platforms.includes(platform) ||
    !supplied(packet.metadata[platform]?.title) || !supplied(packet.metadata[platform]?.description))) {
    flag("PLATFORM_METADATA","Provide a title and description for each selected platform.");
  }
  const assets=[{id:"studio-visuals"},{id:"display-font"},{id:"animation-runtime"},
    ...(result.audio ?? []).map(clip=>({id:clip.src, fingerprint:clip.sourceFingerprint??clip.fingerprint}))];
  const rights = Array.isArray(packet.rights) ? packet.rights : [];
  for (const asset of assets) {
    const records=rights.filter(row=>row?.id===asset.id);
    const row=records[0];
    if (records.length!==1 || (asset.fingerprint && row.fingerprint!==asset.fingerprint) ||
      ![row.source,row.license,row.evidence].every(supplied) || row.commercialUse!==true ||
      !Array.isArray(row.platforms) || !chosen.every(platform=>row.platforms.includes(platform))) {
      flag("ASSET_RIGHTS",asset.id);
    }
  }
  const current=phrases(result.memory?.scriptText);
  for (const row of [...(story.history ?? []), ...(Array.isArray(packet.history) ? packet.history : [])]) {
    if (!row || row.jobId===result.jobId) continue;
    for (const [field,value] of Object.entries({ scriptFingerprint:result.memory?.scriptFingerprint,
      hookFingerprint:result.memory?.hookFingerprint, videoFingerprint:result.videoFingerprint, thumbnailFingerprint })) {
      if (value && row[field]===value) flag("DUPLICATE",field);
    }
    const prior=phrases(row.scriptText);
    const overlap=[...current].filter(piece=>prior.has(piece)).length;
    if (current.size>=15 && overlap/(current.size+prior.size-overlap)>=.7) flag("SCRIPT_SIMILARITY","Substantial phrase overlap with a previous script.");
  }
  return issues;
}

async function review(job,packetPath) {
  const packet=await json(packetPath);
  const input=await json(resolve(job,"request.json"));
  const story=validateStory(input.storyboard ?? planStory(input.brief));
  const result=await json(resolve(job,"result.json"));
  const video=resolve(job,"video.mp4");
  const videoFingerprint=await fileHash(video);
  if (!result.ok || result.videoFingerprint!==videoFingerprint) throw new Error("Render manifest does not match the current video.");
  if (!Number.isFinite(packet.thumbnailTime) || packet.thumbnailTime<0 || packet.thumbnailTime>=result.duration) {
    throw new Error("thumbnailTime must select a frame inside the video.");
  }
  const still=resolve(job,"thumbnail.png");
  const frame = Math.min(result.frames-1,Math.floor(packet.thumbnailTime*result.fps));
  const { stdout: picture } = await run("ffmpeg",["-v","error","-ss",String(frame/result.fps),"-i",video,
    "-frames:v","1","-c:v","png","-f","image2pipe","-"],{encoding:"buffer",maxBuffer:12*1024*1024});
  if (!picture.length) throw new Error("No frame was available at thumbnailTime.");
  await writeGenerated(still,picture);
  const thumbnailFingerprint=await fileHash(still);
  let qualityPassed=true;
  try {
    await run(process.execPath,[resolve(root,"node_modules/hyperframes/bin/hyperframes.mjs"),
      "check",job,"--strict","--samples","15"],{timeout:180000,maxBuffer:4*1024*1024,
      env:{...process.env,HYPERFRAMES_NO_TELEMETRY:"1"}});
  } catch { qualityPassed=false; }
  const issues=releaseIssues({story,result,packet,thumbnailFingerprint,qualityPassed});
  const dossier={schemaVersion:1,jobId:result.jobId,status:issues.length?"blocked":"awaiting-approval",
    issues,videoFingerprint,thumbnailFingerprint,qualityPassed,packet,memory:result.memory,
    research:story.research,analytics:{platformPostId:null,publishedAt:null,observations:[]}};
  await writeGenerated(resolve(job,"release-review.json"),JSON.stringify(dossier,null,2)+"\n");
  return {ok:!issues.length,status:dossier.status,issues};
}

async function approve(job) {
  if (!process.stdin.isTTY || !process.stderr.isTTY) throw new Error("Manual approval requires an interactive terminal.");
  const reviewPath=resolve(job,"release-review.json");
  const raw=await readFile(reviewPath,"utf8");
  const dossier=JSON.parse(raw);
  if(dossier.status!=="awaiting-approval" || dossier.issues.length) throw new Error("Review has unresolved issues.");
  for (const [file,value] of [["video.mp4",dossier.videoFingerprint],["thumbnail.png",dossier.thumbnailFingerprint]]) {
    if(await fileHash(resolve(job,file))!==value) throw new Error("Media changed after review.");
  }
  const terminal=createInterface({input:process.stdin,output:process.stderr});
  try {
    const reviewer=(await terminal.question("Reviewer name: ")).trim();
    const consent=await terminal.question(`Type ${dossier.jobId} to approve the reviewed media: `);
    if(!reviewer || consent!==dossier.jobId) throw new Error("Approval was not confirmed.");
    const approval={status:"approved",jobId:dossier.jobId,reviewer,approvedAt:new Date().toISOString(),
      reviewFingerprint:hash(raw),videoFingerprint:dossier.videoFingerprint,thumbnailFingerprint:dossier.thumbnailFingerprint};
    await writeGenerated(resolve(job,"release-approval.json"),JSON.stringify(approval,null,2)+"\n");
    return {ok:true,...approval};
  } finally { terminal.close(); }
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const [verb,job,packet]=process.argv.slice(2);
    if(!job || !((verb==="review" && packet) || (verb==="approve" && !packet))) {
      throw new Error("Usage: release review JOB_DIRECTORY PACKET_JSON | release approve JOB_DIRECTORY");
    }
    const result=verb==="review"?await review(resolve(job),packet):await approve(resolve(job));
    console.log(JSON.stringify(result));
    if(!result.ok) process.exitCode=1;
  } catch(error) { console.log(JSON.stringify(errorResult(error))); process.exitCode=1; }
}
