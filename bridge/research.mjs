// Primary-source policy: public HTTPS on named official publishers only.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {sha,failure} from './common.mjs';
export const words=text=>text.trim().split(/\s+/u).filter(Boolean).length;
export function validateNarration(narration,doneReason){
 const count=words(narration);if(doneReason!=='stop')throw Error('Model response incomplete');
 if(count<170||count>195)throw Error(`Previous response was ${count} words. Write a COMPLETE NEW 180-word narration. No numeric counting or commentary.`);
 if(/[\[\]*<>]/.test(narration)||/^\s*(?:title|narration|paragraph|word count)\s*:/im.test(narration))throw Error('Only spoken prose is admitted');
 return {wordCount:count,semanticApproval:false};
}
export const sourceHosts=['www.nasa.gov','www.nobelprize.org','api.nobelprize.org','news.mit.edu','blogs.microsoft.com','blog.google','openai.com','www.apple.com','feeds.bbci.co.uk','www.bbc.co.uk','www.bbc.com','bbc.com'];
export function admittedSource(value){
 const u=new URL(value);if(u.protocol!=='https:'||!sourceHosts.includes(u.hostname)||u.username||u.password||u.port)throw failure('INVALID_SOURCE','Only admitted official primary-source HTTPS hosts are allowed',400);
 u.hash='';return u;
}
export const clean=html=>html.replace(/<(script|style|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&#8217;|&rsquo;/g,"'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g,'"').replace(/&#[0-9]+;/g,' ').replace(/\s+/g,' ').trim();
async function boundedText(response,maxBytes=2500000){const chunks=[];let size=0;for await(const chunk of response.body){size+=chunk.length;if(size>maxBytes)throw Error('Source too large');chunks.push(chunk);}return Buffer.concat(chunks).toString('utf8');}
export async function primaryResponse(value){
 let u=admittedSource(value);
 for(let redirects=0;redirects<4;redirects++){
  const r=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{'User-Agent':'SuccessStoryStudio/1.0 primary-source research'}});
  if([301,302,303,307,308].includes(r.status)){const next=new URL(r.headers.get('location'),u);u=admittedSource(next.href);continue;}
  if(!r.ok)throw failure([429,502,503,504].includes(r.status)?'SOURCE_TRANSIENT':'SOURCE_UNAVAILABLE',`Primary source HTTP ${r.status}`,502);
  return {url:u.href,raw:await boundedText(r)};
 }
 throw failure('SOURCE_REDIRECT_LIMIT','Primary-source redirects exceeded the limit',409);
}
export async function collectSource(value){
 const {url,raw}=await primaryResponse(value);
 const main=raw.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1]||raw.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||raw;
 const text=clean(main).slice(0,11000);if(text.length<180)throw failure('SOURCE_TOO_SHORT','Insufficient primary evidence',409);
 return {url,text,retrievedAt:new Date().toISOString(),sha256:sha(raw)};
}
export async function researchEpisode(directory){
 const f=name=>resolve(directory,name),brief=JSON.parse(await readFile(f('brief.json'),'utf8'));
 if(typeof brief.topic!=='string'||brief.topic.length>180||!Array.isArray(brief.sources)||brief.sources.length<2||brief.sources.length>4)throw failure('INVALID_BRIEF','Topic and 2-4 primary sources required',409);
 const sources=[];for(const [index,url]of brief.sources.entries())sources.push({id:index+1,...await collectSource(url)});
 await writeFile(f('research/sources.json'),JSON.stringify(sources,null,2));
 const packet={status:'isolated_script_agent_required',topic:brief.topic,sources:sources.map(s=>({id:s.id,url:s.url,sha256:s.sha256})),sourceGroundingVerified:false,narrationGenerated:false,publicationReady:false};
 await writeFile(f('research/evidence-packet.json'),JSON.stringify(packet,null,2));return packet;
}
// Deterministic discovery from a live catalogue, never a manually chosen episode.
export async function discoverStory(ledger,{year=new Date().getUTCFullYear()-1,trends=true}={}){
 let trendAudit;
 if(trends){const {discoverTrends}=await import('./trends.mjs');const result=await discoverTrends(ledger);if(result.selection)return result.selection;trendAudit=result.audit;}
 const result=await discoverEvergreen(ledger,{year});result.discovery.trends=trendAudit;result.discovery.fallback='No eligible sufficiently evidenced current feed candidate';return result;
}
export async function discoverEvergreen(ledger,{year=new Date().getUTCFullYear()-1}={}){
 const exclusions=new Set(ledger.flatMap(x=>[x.topicKey,...(x.entities||[])]));const rejected=[];
 for(const awardYear of [year,year-1]){
  const api=`https://api.nobelprize.org/2.1/laureates?nobelPrizeYear=${awardYear}&limit=25`;
  const {raw}=await primaryResponse(api);const data=JSON.parse(raw);
  for(const person of data.laureates||[]){
   const prize=person.nobelPrizes?.find(p=>p.awardYear===String(awardYear)&&['Chemistry','Physics','Physiology or Medicine'].includes(p.category?.en));
   if(!prize||/astronom|cosmo|space|black hole/i.test(prize.motivation?.en||''))continue;
   const facts=prize.links?.find(l=>l.class?.includes('laureate facts'))?.href;
   if(!facts)continue;const parts=new URL(facts).pathname.split('/').filter(Boolean),category=parts[1];
   const key=`nobel-${awardYear}-${category}`,entities=[key,`nobel-laureate-${person.id}`];
   if(entities.some(k=>exclusions.has(k))){rejected.push({id:person.id,reason:'duplicate award or subject'});continue;}
   try{
    const urls=[facts,`https://www.nobelprize.org/prizes/${category}/${awardYear}/press-release/`];
    const sources=[];for(const [i,u]of urls.entries())sources.push({id:i+1,...await collectSource(u)});
    if(sources[1].text.length<1800)throw Error('Insufficient narrative evidence');
    const {editorialValue}=await import('./trends.mjs');
    const characterEvidence=editorialValue({title:person.knownName?.en||person.fullName?.en||'',summary:sources.map(source=>source.text).join(' '),category:'science'});
    if(!characterEvidence.eligible)throw Error('Insufficient evidenced character-story potential');
    return {topic:`${person.knownName?.en||person.fullName?.en}: ${prize.motivation.en}`.trim().slice(0,180),topicKey:key,entities,slug:`${category}-${person.fileName}`.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,55),sources,discovery:{provider:'Official Nobel Prize API',api,retrievedAt:new Date().toISOString(),selectedLaureateId:person.id,selection:'First unused award with sufficient official evidence and character-action/obstacle potential',characterEvidence,rejected}};
   }catch(error){if(error.code==='INVALID_SOURCE')throw error;rejected.push({id:person.id,reason:String(error.message).slice(0,120)});if(rejected.filter(x=>x.reason!=='duplicate award or subject').length>=6)throw failure('DISCOVERY_UNAVAILABLE','No sufficiently documented eligible story in bounded candidates',503);}
  }
 }
 throw failure('DISCOVERY_EXHAUSTED','No unused story within configured discovery years',409);
}
