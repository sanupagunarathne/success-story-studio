// Bounded public RSS/Atom discovery. Scores are editorial proxies, not audience metrics.
import {readdir,readFile} from 'node:fs/promises';import {resolve} from 'node:path';import {projectRoot} from './config.mjs';
import {primaryResponse,collectSource,admittedSource,clean} from './research.mjs';import {sha} from './common.mjs';
export const feeds=[
 {url:'https://feeds.bbci.co.uk/news/business/rss.xml',category:'business',primary:false},
 {url:'https://feeds.bbci.co.uk/sport/rss.xml',category:'sport',primary:false},
 {url:'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml',category:'personal-journeys',primary:false},
 {url:'https://feeds.bbci.co.uk/news/world/rss.xml',category:'world',primary:false},
 {url:'https://news.mit.edu/rss/feed',category:'science',primary:true},
 {url:'https://blogs.microsoft.com/feed/',category:'technology',primary:true},
 {url:'https://blog.google/rss/',category:'technology',primary:true},
 {url:'https://openai.com/news/rss.xml',category:'ai',primary:true},
 {url:'https://www.apple.com/newsroom/rss-feed.rss',category:'business',primary:true},
 {url:'https://www.nasa.gov/feed/',category:'engineering',primary:true}
];
const stop=new Set('this that with from have into about their after before more first latest news update today says will would could company technology science success story nobel prize award chemistry physics medicine world years year'.split(' '));
const tokens=s=>[...new Set(clean(s).toLowerCase().match(/[a-z][a-z0-9]{3,}/g)||[])].filter(x=>!stop.has(x));
const decode=s=>clean(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'"));
export function articleURL(value){const u=admittedSource(value);for(const key of [...u.searchParams.keys()])if(/^(utm_|fbclid|gclid)/.test(key))u.searchParams.delete(key);return u.href;}
export function parseFeed(xml,feed,now=Date.now()){
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('External XML entities/DOCTYPE refused');
 const entries=[...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)].slice(0,30),result=[];
 for(const entry of entries){const body=entry[2],tag=name=>body.match(new RegExp('<'+name+'\\b[^>]*>([\\s\\S]*?)<\\/'+name+'>','i'))?.[1]||'';
  const title=decode(tag('title')).slice(0,180),link=tag('link').trim()||body.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?\s*>/i)?.[1];
  const published=Date.parse(decode(tag('pubDate')||tag('published')||tag('updated')));if(!title||!link||!Number.isFinite(published)||published>now+3600000||now-published>14*86400000)continue;
  try{result.push({title,url:articleURL(decode(link)),publishedAt:new Date(published).toISOString(),category:feed.category,primary:feed.primary,feed:feed.url,summary:decode(tag('description')||tag('summary')).slice(0,1600)});}catch{/* Refuse unadmitted article hosts, including redirects at collection. */}
 }
 return result;
}
export function duplicate(candidate,ledger){
 const key=articleURL(candidate.url),words=tokens(candidate.title),names=(candidate.title.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}\b/g)||[]).map(x=>x.toLowerCase());
 const namedTokens=(candidate.title.match(/\b[A-Z][A-Za-z0-9]{3,}\b/g)||[]).map(x=>x.toLowerCase()).filter(x=>!stop.has(x)&&!genericSubjects.has(x));
 return ledger.some(row=>{const prior=[row.title,row.topicKey,row.episodeId,...(row.entities||[])].join(' ').toLowerCase().replace(/[-_]/g,' '),priorWords=tokens(prior);return namedTokens.some(x=>priorWords.includes(x))||row.topicKey==='story-'+sha(key).slice(0,24)||(row.entities||[]).includes('url:'+key)||names.some(name=>prior.includes(name)||priorWords.includes(name.split(' ').at(-1)))||words.length>=3&&words.filter(x=>priorWords.includes(x)).length/words.length>=.65;});
}
const genericSubjects=new Set('See What How Why When Meet Inside Engineers Scientists Researchers New First Building Launch Introducing These This Their World Making Models Builders Systems Learning Breakthrough Record Championship January February March April June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.toLowerCase().split(' '));
export function relatedEvidence(candidate,other){
 const keys=tokens(candidate.title),otherKeys=tokens(other.title+' '+other.summary),anchors=(candidate.title.match(/\b[A-Z][A-Za-z0-9]{3,}\b/g)||[]).map(x=>x.toLowerCase()).filter(x=>!stop.has(x)&&!genericSubjects.has(x));
 return keys.filter(t=>otherKeys.includes(t)).length>=2&&(!anchors.length||anchors.some(t=>otherKeys.includes(t)));
}
export function rankCandidate(c,now=Date.now(),performance=[]){
 const age=Math.max(0,(now-Date.parse(c.publishedAt))/86400000),text=c.title+' '+c.summary;
 const editorial=editorialValue(c),story=(text.match(/challenge|setback|overcam|overcom|breakthrough|invent|discover|founder|entrepreneur|record|resilien|pioneer|innov|milestone|historic|solve|success/gi)||[]).length;
 const visuals=(text.match(/robot|machine|sport|race|factory|design|energy|medal|journey|build|discov|material|engineer/gi)||[]).length;
 const components={timeliness:Math.max(0,8-age),evidenceQuality:c.primary?12:8,achievementValue:Math.min(18,editorial.achievement*5),educationalValue:Math.min(12,editorial.education*3),humanAgency:editorial.human?6:0,characterStoryPotential:Math.min(20,editorial.action*4+editorial.struggle*4+editorial.interaction*3),storytellingPotential:Math.min(12,story*3),visualPotential:Math.min(6,visuals*2),channelRelevance:editorial.focus?6:0,politicalPenalty:editorial.political?-70:0,lowValuePenalty:editorial.lowValue?-35:0};
 const history=performance.filter(p=>p.verified===true&&p.provenance==='official-api'&&p.metrics?.views>=1000&&(p.metrics?.averageViewDurationSeconds>=30||p.metrics?.likes!==null&&p.metrics?.likes/p.metrics.views>=.02)&&tokens(p.topic||'').some(t=>tokens(text).includes(t)));if(history.length)components.verifiedPerformance=5;
 return {...c,editorial,components,performanceEvidence:history.map(p=>({platform:p.platform,platformId:p.platformId,observedAt:p.observedAt})),score:Math.max(0,Math.min(100,Object.values(components).reduce((s,n)=>s+n,0))),audienceMetrics:null,trendingStatus:'recent publisher coverage; popularity not independently measured'};
}
export function editorialValue(c){
 const text=c.title+' '+(c.summary||'');
 const count=pattern=>new Set((text.toLowerCase().match(pattern)||[])).size;
 const achievement=count(/achiev\w*|breakthrough\w*|invent\w*|discover\w*|overcam\w*|overcom\w*|pioneer\w*|innovat\w*|milestone\w*|record\w*|champion\w*|medal\w*|entrepreneur\w*|founder\w*|solv\w*/g);
 const education=count(/\bhow\b|\bwhy\b|design\w*|engineer\w*|research\w*|experiment\w*|scientist\w*|method\w*|develop\w*|learn\w*|solv\w*|technolog\w*|innovat\w*|material\w*|energy\w*|train\w*|resilien\w*|overcam\w*|overcom\w*/g);
 const human=/\b(founder|entrepreneur|scientist|researcher|engineer|inventor|athlete|runner|swimmer|team|player|coach|student|pioneer)s?\b/i.test(text);
 const action=count(/experiment\w*|test\w*|decid\w*|choos\w*|chose|built|build\w*|design\w*|develop\w*|train\w*|investigat\w*|discover\w*|invent\w*/g);
 const struggle=count(/challeng\w*|struggl\w*|fail\w*|setback\w*|obstacle\w*|overcam\w*|overcom\w*|recover\w*|breakthrough\w*|injur\w*|resilien\w*/g);
 const interaction=count(/collaborat\w*|partner\w*|team\w*|mentor\w*|coach\w*|work\w* together/g);
 const political=/\b(trump|biden|white house|politician|political|election|parliament|senator|prime minister|campaign rally|presidential)\b/i.test(text);
 const lowValue=/\b(gift|gifts|ceremonial|photo opportunity|rumou?r|gossip|merchandise|discount|sale|sponsorship)\b/i.test(text)||/\b(given|presented)\b/i.test(text)&&/\b(ring|jersey)\b/i.test(text);
 const focus=['business','entrepreneurship','technology','ai','science','engineering','sport','personal-journeys'].includes(c.category)||human&&achievement>0;
 return {achievement,education,human,action,struggle,interaction,political,lowValue,focus,eligible:focus&&achievement>0&&(education>0||human)&&action+struggle+interaction>=2&&!lowValue,assessment:'Character-story editorial proxies only; source review must establish actual actions and progression, never inferred emotions or events; no revenue or retention prediction'};
}
export function advertiserSuitable(c){
 // Editorial admission only; this is not platform monetization certification.
 return !/\b(killed|murder|rape|terroris[mt]|massacre|suicide|porn|gambling|betting|airstrike|bombing|warfare)\b/i.test(c.title+' '+c.summary);
}
export async function discoverTrends(ledger,{now=Date.now(),feedList=feeds,load=primaryResponse,collect=collectSource}={}){
 const audit={mode:'bounded daily RSS/Atom',retrievedAt:new Date(now).toISOString(),feeds:[],ranked:[],rejected:[],audienceMetricsAvailable:false},candidates=[];
 await Promise.all(feedList.map(async feed=>{try{const {raw}=await load(feed.url);const items=parseFeed(raw,feed,now);audit.feeds.push({url:feed.url,items:items.length,status:'ok'});candidates.push(...items);}catch{audit.feeds.push({url:feed.url,status:'unavailable'});}}));
 let performance=[];try{const dir=resolve(projectRoot,'production/publishing/performance');for(const name of (await readdir(dir)).filter(n=>/^[a-f0-9]{64}-[0-9]+\.json$/.test(n)).sort().slice(-100)){try{performance.push(JSON.parse(await readFile(resolve(dir,name),'utf8')));}catch{}}}catch{}
 const unique=[...new Map(candidates.map(c=>[c.url,c])).values()];
 const ranked=unique.filter(c=>advertiserSuitable(c)&&!duplicate(c,ledger)).map(c=>rankCandidate(c,now,performance)).filter(c=>c.editorial.eligible&&c.components.storytellingPotential>=4&&c.score>=45).sort((a,b)=>b.score-a.score||a.url.localeCompare(b.url));
 audit.editorialRejections=unique.filter(c=>!duplicate(c,ledger)&&(!advertiserSuitable(c)||!editorialValue(c).eligible||rankCandidate(c,now,performance).score<45)).slice(0,30).map(c=>({url:c.url,title:c.title,editorial:editorialValue(c)}));
 audit.duplicatesExcluded=unique.filter(c=>duplicate(c,ledger)).length;audit.nonStoryCandidatesExcluded=unique.length-audit.duplicatesExcluded-ranked.length;audit.ranked=ranked.slice(0,12);const deadline=Date.now()+60000;
 for(const c of ranked.slice(0,6)){
  if(Date.now()>deadline)break;
  try{
   const first=await collect(c.url),keys=tokens(c.title),related=unique.filter(x=>x.url!==c.url&&relatedEvidence(c,x)).slice(0,2).map(x=>x.url);
   if(!related.length){const {raw}=await load(c.url);for(const match of raw.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){if(!relatedEvidence(c,{title:decode(match[2]),summary:''}))continue;try{const u=articleURL(new URL(match[1],c.url).href);if(u!==c.url&&!related.includes(u))related.push(u);}catch{}if(related.length>=2)break;}}
   let second;for(const u of related){try{const s=await collect(u);if(s.text.length>=500&&s.sha256!==first.sha256){second=s;break;}}catch{}if(Date.now()>deadline)break;}
   if(first.text.length<900||!second||first.text.length+second.text.length<2200)throw Error('Two sufficiently substantial distinct evidence pages unavailable');
   const topicKey='story-'+sha(c.url).slice(0,24),entities=['url:'+c.url,'event:'+sha(tokens(c.title).sort().join(' ')).slice(0,20),...(c.title.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}\b/g)||[]).map(s=>'subject:'+s.toLowerCase())];
   return {selection:{topic:c.title,topicKey,entities,slug:'story-'+sha(c.url).slice(0,16),sources:[{id:1,...first},{id:2,...second}],discovery:{...audit,selected:c,selection:'Highest ranked unused recent candidate with sufficient retrieved evidence; independent factual critic remains mandatory'}},audit};
  }catch(error){audit.rejected.push({url:c.url,reason:String(error.code||error.message).slice(0,180)});}
 }
 return {selection:null,audit};
}
