import {readFile,readdir,realpath} from 'node:fs/promises';
import {resolve} from 'node:path';

export function planNarrationSpeed(wordCount,voice,requestedSpeed,samples){
 const rates=[];
 const seen=new Set();
 for(const sample of samples){
  if(sample.voice!==voice||!sample.jobId||seen.has(sample.jobId)||!Number.isFinite(sample.durationSeconds)||sample.durationSeconds<=0||!Number.isFinite(sample.speed)||sample.speed<.85||sample.speed>1.15||!Number.isInteger(sample.wordCount)||sample.wordCount<80)continue;
  seen.add(sample.jobId);rates.push(sample.durationSeconds*sample.speed/sample.wordCount);
 }
 if(!rates.length)return {voice,speed:requestedSpeed,samples:0,estimatedSeconds:null,method:'Retain approved default; no same-voice measurements'};
 rates.sort((a,b)=>a-b);
 const rate=rates[Math.floor(rates.length/2)];
 const speed=Math.round(Math.max(.85,Math.min(1.15,wordCount*rate/70))*100)/100;
 return {voice,speed,samples:rates.length,estimatedSeconds:wordCount*rate/speed,targetSeconds:70,method:'Median same-voice measured duration per word, normalized by speed; prediction only'};
}

export async function narrationSpeedPlan(episodes,wordCount,voice,requestedSpeed){
 const samples=[];
 for(const name of await readdir(episodes)){
  if(!/^\d{3}-/.test(name))continue;
  const dir=resolve(episodes,name);
  try{
   const jobPath=resolve(dir,'review/narration-job.json'),scriptPath=resolve(dir,'script.txt');
   if(await realpath(dir)!==dir||await realpath(jobPath)!==jobPath||await realpath(scriptPath)!==scriptPath)throw Error('Calibration input aliases refused');
   const job=JSON.parse(await readFile(jobPath,'utf8'));
   const script=await readFile(scriptPath,'utf8');
   samples.push({...job,wordCount:script.trim().split(/\s+/u).length});
  }catch(ex){if(!['ENOENT','ENOTDIR'].includes(ex.code))throw ex;}
 }
 return planNarrationSpeed(wordCount,voice,requestedSpeed,samples);
}
