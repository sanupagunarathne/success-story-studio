// Bounded source-grounded drafting. Evidence checks are not semantic approval.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sha, failure } from './common.mjs';
export const words = text => text.trim().split(/\s+/u).filter(Boolean).length;
export function validateNarration(narration,doneReason) {
 const count=words(narration);
 if(doneReason!=='stop')throw Error('Model response incomplete');
 if(count<170||count>195)throw Error(`Previous response was ${count} words. Write a COMPLETE NEW 180-word narration. No numeric counting or commentary.`);
 if(/[\[\]*<>]/.test(narration)||/^\s*(?:title|narration|paragraph|word count)\s*:/im.test(narration))throw Error('Only spoken prose is admitted');
 return {wordCount:count,semanticApproval:false};
}
const clean = html => html.replace(/<(script|style|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&#8217;|&rsquo;/g,"'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g,'"').replace(/\s+/g,' ').trim();
async function boundedText(response,maxBytes=2500000){
 const chunks=[];let size=0;
 for await(const chunk of response.body){size+=chunk.length;if(size>maxBytes)throw Error('Source too large');chunks.push(chunk);}
 return Buffer.concat(chunks).toString('utf8');
}
async function source(url) {
  const parsed=new URL(url);
  if(parsed.protocol!=='https:'||parsed.hostname!=='www.nasa.gov'||parsed.username||parsed.password||parsed.port) throw Error('Only approved NASA HTTPS primary sources are currently admitted');
  const response=await fetch(parsed,{redirect:'error',signal:AbortSignal.timeout(30000),headers:{'User-Agent':'SuccessStoryStudio/1.0 source research'}});
  if(!response.ok)throw Error(`Primary source HTTP ${response.status}`);
  const raw=await boundedText(response);
  const main=raw.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1]||raw.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||raw;
  return {url,text:clean(main).slice(0,22000),retrievedAt:new Date().toISOString(),sha256:sha(raw)};
}
export async function researchEpisode(directory,config) {
  const file=name=>resolve(directory,name), brief=JSON.parse(await readFile(file('brief.json'),'utf8'));
  if(typeof brief.topic!=='string'||brief.topic.length>180||!Array.isArray(brief.sources)||brief.sources.length<2||brief.sources.length>4)throw failure('INVALID_BRIEF','A topic and 2-4 approved primary source URLs are required',409);
  // Discovery remains a candidate feed, never evidence for the script.
  let discovery;
  try {const response=await fetch('https://news.google.com/rss/search?q='+encodeURIComponent(brief.topic)+'&hl=en-US&gl=US&ceid=US:en',{redirect:'error',signal:AbortSignal.timeout(20000)});discovery={status:response.status,candidates:clean((await boundedText(response,1000000)).slice(0,100000)).slice(0,6000)};}catch{discovery={status:'unavailable',fallback:'Operator-selected historical topic; primary sources still required'};}
  await writeFile(file('research/discovery.json'),JSON.stringify(discovery,null,2));
  const sources=[];
  for(const [index,url] of brief.sources.entries())sources.push({id:index+1,...await source(url)});
  await writeFile(file('research/sources.json'),JSON.stringify(sources,null,2));
  const packet={status:'isolated_script_agent_required',topic:brief.topic,sources:sources.map(s=>({id:s.id,url:s.url,sha256:s.sha256})),sourceGroundingVerified:false,narrationGenerated:false,publicationReady:false};
  await writeFile(file('research/evidence-packet.json'),JSON.stringify(packet,null,2));
  return packet;
}
