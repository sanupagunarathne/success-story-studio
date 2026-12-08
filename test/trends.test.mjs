import {test} from 'node:test';import assert from 'node:assert/strict';import {parseFeed,rankCandidate,duplicate,discoverTrends,relatedEvidence,editorialValue} from '../bridge/trends.mjs';import {admittedSource} from '../bridge/research.mjs';
const now=Date.parse('2026-12-07T12:00:00Z'),feed={url:'https://blog.google/rss/',category:'technology',primary:true};
const rss=(title='Engineers achieve robot breakthrough',url='https://blog.google/test-story')=>`<rss><channel><item><title><![CDATA[${title}]]></title><link>${url}</link><pubDate>Sun, 06 Dec 2026 12:00:00 GMT</pubDate><description>An engineering team overcame a design challenge and built a machine.</description></item></channel></rss>`;
test('RSS and Atom require fresh valid dates and admitted HTTPS article hosts',()=>{assert.equal(parseFeed(rss(),feed,now).length,1);assert.equal(parseFeed(rss('Unsafe','https://127.0.0.1/private'),feed,now).length,0);assert.equal(parseFeed(rss().replace('2026','2020'),feed,now).length,0);assert.equal(parseFeed(rss().replace('06 Dec','09 Dec'),feed,now).length,0);assert.throws(()=>parseFeed('<!DOCTYPE x>'+rss(),feed,now));const atom='<feed><entry><title>Founder achieves milestone</title><link rel="alternate" href="https://blog.google/founder"/><updated>2026-12-06T12:00:00Z</updated></entry></feed>';assert.equal(parseFeed(atom,feed,now)[0].url,'https://blog.google/founder');});
test('ranking reports editorial proxies, not invented trend or audience measurements',()=>{const c=parseFeed(rss(),feed,now)[0],fresh=rankCandidate(c,now),old=rankCandidate({...c,publishedAt:'2026-11-25T00:00:00Z'},now);assert.ok(fresh.score>old.score);assert.equal(fresh.audienceMetrics,null);assert.match(fresh.trendingStatus,/not independently measured/);assert.equal(rankCandidate(c,now,[{verified:false,topic:'robot',metrics:{views:999999,averageViewDurationSeconds:60}}]).components.verifiedPerformance,undefined);assert.equal(rankCandidate(c,now,[{verified:true,provenance:'official-api',topic:'robot',metrics:{views:1000,averageViewDurationSeconds:60}}]).components.verifiedPerformance,5);});
test('duplicate prevention covers URL, repeated named subject and near-identical events',()=>{const c=parseFeed(rss('Omar Yaghi achieves a breakthrough'),feed,now)[0];assert.equal(duplicate(c,[{episodeId:'006-chemistry-yaghi'}]),true);assert.equal(duplicate(c,[{entities:['url:'+c.url]}]),true);assert.equal(duplicate(c,[]),false);for(const u of ['https://blog.google.evil.test/a','https://u:p@blog.google/a','http://blog.google/a','https://blog.google:444/a'])assert.throws(()=>admittedSource(u));});
test('daily discovery selects ranked evidenced story automatically without model calls',async()=>{const load=async()=>({raw:rss()+rss('Engineers build robot after breakthrough','https://blog.google/related')});const collect=async url=>({url,text:'Saved official primary evidence. '.repeat(70),sha256:url,retrievedAt:new Date(now).toISOString()});const r=await discoverTrends([],{now,feedList:[feed],load,collect});assert.equal(r.selection.sources.length,2);assert.match(r.selection.topicKey,/^story-/);assert.equal(r.selection.discovery.selected.audienceMetrics,null);});
test('unsupported feeds/evidence return a bounded fallback audit, never fabricated sources',async()=>{const r=await discoverTrends([],{now,feedList:[feed],load:async()=>{throw Error('unavailable');},collect:async()=>{throw Error('must not collect');}});assert.equal(r.selection,null);assert.equal(r.audit.feeds[0].status,'unavailable');});

test('related sources require named-subject anchors, not generic model/building words',()=>{assert.equal(relatedEvidence({title:"See what builders are making with Gemini models"},{title:"Robots are making better models",summary:"New skills for builders"}),false);assert.equal(relatedEvidence({title:"Gemini models achieve a breakthrough"},{title:"Gemini models technical report",summary:"Evidence and limitations"}),true);});

test('single named subjects/brands cannot evade duplicate checks with a different headline',()=>{assert.equal(duplicate({title:'Yaghi announces a new milestone',url:'https://news.mit.edu/new-story'},[{episodeId:'006-chemistry-yaghi'}]),true);assert.equal(duplicate({title:'Apple achieves another breakthrough',url:'https://www.apple.com/newsroom/new-story'},[{title:'Apple introduced an original product'}]),true);});

test('substantive achievement beats fresher political ceremony and routine promotion',()=>{
 const make=(title,summary,category='science')=>({title,summary,category,primary:true,publishedAt:new Date(now).toISOString()});
 const research=make('Engineers achieve a breakthrough in energy storage','A research team overcame a design challenge and developed a new material.');
 const ceremony=make('Trump given NBA championship ring by Knicks owner','A White House gift follows reports about the team visit.','sport');
 const promo=make('Introducing our latest subscription offer','Buy the new plan at a discount.','technology');
 const athlete=make('Runner overcomes injury to break a world record','The athlete explains how years of training developed her technique.','sport');
 assert.equal(editorialValue(research).eligible,true);assert.equal(editorialValue(athlete).eligible,true);
 assert.equal(editorialValue(ceremony).eligible,false);assert.equal(editorialValue(promo).eligible,false);
 assert.ok(rankCandidate({...research,publishedAt:new Date(now-5*86400000).toISOString()},now).score>rankCandidate(ceremony,now).score);
 assert.ok(rankCandidate(athlete,now).components.educationalValue>0);
});


test('character actions and obstacles outweigh recency without inventing audience interest',()=>{
 const base={category:'science',primary:true,publishedAt:new Date(now).toISOString(),url:'https://news.mit.edu/example'};
 const descriptive={...base,title:'Material achieves a record energy milestone',summary:'Technology research describes the material and its method.'};
 const character={...base,publishedAt:new Date(now-5*86400000).toISOString(),title:'Researchers overcome failures to achieve energy breakthrough',summary:'The team tested designs, collaborated and built a new method after setbacks.'};
 assert.equal(editorialValue(descriptive).eligible,false);
 assert.equal(editorialValue(character).eligible,true);
 assert.ok(rankCandidate(character,now).score>rankCandidate(descriptive,now).score);
 assert.ok(rankCandidate(character,now).components.characterStoryPotential>0);
});
