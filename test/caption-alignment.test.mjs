import {test} from 'node:test';import assert from 'node:assert/strict';
import {alignCaptionWords} from '../bridge/caption-alignment.mjs';import {makeCaptionCues} from '../bridge/captions.mjs';import {captionRecovery} from '../bridge/automation.mjs';
const spans=text=>text.split(/\s+/u).map((text,i)=>({text,start:Number((i*.6).toFixed(3)),end:Number(((i+1)*.6).toFixed(3))}));
function equivalent(script,asr){const raw=spans(asr),copy=JSON.stringify(raw),words=alignCaptionWords(script,raw);assert.equal(words.map(w=>w.text).join(' '),script);assert.equal(JSON.stringify(raw),copy);assert.equal(words[0].start,raw[0].start);assert.equal(words.at(-1).end,raw.at(-1).end);for(let i=0;i<words.length;i++){assert.ok(words[i].end>words[i].start);if(i)assert.ok(words[i].start>=words[i-1].end);}assert.deepEqual(alignCaptionWords(script,raw),words);return words;}
test('exact one-to-one preserves every measured word boundary',()=>{const raw=spans('A faithful transcript stays synchronized.');const aligned=alignCaptionWords('A faithful transcript stays synchronized.',raw);assert.deepEqual(aligned.map(({start,end})=>({start,end})),raw.map(({start,end})=>({start,end})));assert.ok(aligned.every(w=>!w.estimated));});
test('Unicode punctuation, composed accents and case normalize without changing display',()=>{equivalent('\u00c9milie\u2019s METAL\u2013organic breakthrough\u2026',"E\u0301milie\u2019s metal-organic breakthrough.");});
test('one approved compound consumes multiple ASR intervals and preserves their provenance',()=>{const w=equivalent('The metal\u2013organic framework works.', 'The metal organic framework works.');assert.equal(w[1].sourceIntervals.length,2);assert.equal(w[1].start,.6);assert.equal(w[1].end,1.8);assert.equal(w[1].estimated,false);});
test('merged proper name subdivides deterministically inside measured outer bounds',()=>{const w=equivalent('Susumu Kitagawa discovered structures.', 'SusumuKitagawa discovered structures.');assert.equal(w[0].end,w[1].start);assert.equal(w[1].end,.6);assert.equal(w[0].estimated,true);assert.match(w[0].estimateMethod,/character-weighted/);});
test('compound split and merged name coexist without positional drift',()=>{equivalent('Susumu Kitagawa built metal-organic structures.', 'SusumuKitagawa built metal organic structures.');});
test('unambiguous contractions support both directions',()=>{equivalent("We don\u2019t know why they won't stop.",'We do not know why they will not stop.');equivalent('We do not stop.',"We don't stop.");equivalent('I am ready.',"I'm ready.");});
test('numbers, years, decimals, percentages and currency match spoken equivalents',()=>{for(const [a,b]of [['21 objects','twenty one objects'],['2025 discoveries','two thousand twenty five discoveries'],['2025 discoveries','twenty twenty five discoveries'],['2.5 units','two point five units'],['100 items','one hundred items'],['121 items','one hundred and twenty one items'],['25% capacity','twenty five percent capacity'],['$20 remains','twenty dollars remains'],['\u00a320 remains','twenty pounds remains'],['\u20ac20 remains','twenty euros remains'],['-5 degrees','minus five degrees'],['0.5 units','point five units']])equivalent(a,b);});
test('proper-name ASR spelling is bounded and explicitly audited',()=>{const w=equivalent('Omar Yaghi makes a measured contribution to this story.', 'Omar Yagai makes a measured contribution to this story.');assert.equal(w[1].alignment,'proper-name-asr');assert.equal(w[1].originalText,'Yagai');});

test('terminal clause commas preserve spoken-year equivalence without changing the number or measured outer spans',()=>{
 const w=equivalent('In twenty twenty-four, the result was recognized.','In 2024, the result was recognized.');
 assert.equal(w[1].estimated,true);assert.equal(w[1].start,.6);assert.equal(w[2].end,1.2);assert.equal(w[1].originalText,'2024,');
 equivalent('There were 1,234, with more recorded later.','There were one thousand two hundred thirty four, with more recorded later.');
 for(const [a,b]of [['In twenty twenty-four, it worked.','In 2025, it worked.'],['There were 1,5, samples.','There were 15, samples.']])assert.throws(()=>alignCaptionWords(a,spans(b)),{code:'CAPTION_ALIGNMENT'});
});

test('Geoffrey/Jeffrey remains an explicit audio-reviewed name mapping, not a global phonetic substitution',()=>{
 const script='The scientist Geoffrey Hinton studied this problem.',raw=spans('The scientist Jeffrey Hinton studied this problem.');
 assert.throws(()=>alignCaptionWords(script,raw),{code:'CAPTION_ALIGNMENT'});
 const options={authorizationSha256:'b'.repeat(64),spellings:[{scriptIndex:2,sourceIndex:2,approvedText:'Geoffrey',observedText:'Jeffrey',start:1.2,end:1.8}]};
 const w=alignCaptionWords(script,raw,options);assert.equal(w[2].text,'Geoffrey');assert.equal(w[2].alignment,'owner-reviewed-name-asr');assert.equal(w[2].start,1.2);assert.equal(w[2].end,1.8);
});
test('unambiguous article-cardinal numbers and British spelling preserve approved display words',()=>{
 const w=equivalent('A hundred judgments were recorded.','100 judgements were recorded.');assert.equal(w[0].estimated,true);assert.equal(w[1].sourceFirst,0);assert.equal(w[2].alignment,'equivalent');
 equivalent('a thousand samples','1000 samples');assert.throws(()=>alignCaptionWords('a hundred samples',spans('one thousand samples')),{code:'CAPTION_ALIGNMENT'});
});
test('a long surname remains blocked unless its exact interval has explicit owner authorization',()=>{
 const script='The scientist Veeramachaneni made a careful decision about the next samples.',raw=spans('The scientist Viramatchaini made a careful decision about the next samples.');
 assert.throws(()=>alignCaptionWords(script,raw),{code:'CAPTION_ALIGNMENT'});
 const entry={scriptIndex:2,sourceIndex:2,approvedText:'Veeramachaneni',observedText:'Viramatchaini',start:raw[2].start,end:raw[2].end},options={spellings:[entry],authorizationSha256:'a'.repeat(64)};
 const words=alignCaptionWords(script,raw,options);assert.equal(words[2].alignment,'owner-reviewed-name-asr');assert.equal(words[2].ownerAuthorizationSha256,options.authorizationSha256);assert.equal(words[2].start,raw[2].start);assert.equal(words[2].end,raw[2].end);
 for(const changed of [{start:entry.start+.1},{sourceIndex:3},{approvedText:'Anotherperson'},{observedText:'Different'}])assert.throws(()=>alignCaptionWords(script,raw,{...options,spellings:[{...entry,...changed}]}),{code:'CAPTION_AUTHORIZATION'});
 assert.throws(()=>alignCaptionWords(script,raw,{spellings:[entry]}),{code:'CAPTION_AUTHORIZATION'});
 assert.throws(()=>alignCaptionWords('The scientist Veeramachaneni made a careful mistake about the next samples.',raw,options),{code:'CAPTION_ALIGNMENT'});
});
test('unrelated words, omissions, added speech and incorrect numbers stop',()=>{for(const [a,b]of [['The material captures water.','The material destroys water.'],['Every approved word remains here.','Every word remains here.'],['The work continues.','The secret work continues.'],['21 objects','twenty two objects'],['1 object','two objects'],['1,000 objects','one hundred objects'],['Smith achieved this.','Jones achieved this.'],['The infections were recorded.','The injections were recorded.'],['9007199254740992 units','9007199254740993 units'],['1,5 units','15 units']])assert.throws(()=>alignCaptionWords(a,spans(b)),{code:'CAPTION_ALIGNMENT'});});
test('significant or consecutive spelling mismatch stops rather than force alignment',()=>{assert.throws(()=>alignCaptionWords('Materials structures demonstrate discoveries.',spans('Materialz structurez demonstratz discoveriez.')),{code:'CAPTION_ALIGNMENT'});assert.throws(()=>alignCaptionWords('it works',spans('at works')),{code:'CAPTION_ALIGNMENT'});});
test('invalid measured spans fail closed',()=>{for(const raw of [[{text:'word',start:1,end:1}],[{text:'one',start:0,end:1},{text:'two',start:.5,end:2}]])assert.throws(()=>alignCaptionWords(raw.map(w=>w.text).join(' '),raw),{code:'CAPTION_TIMING'});});
test('readability remains mandatory after equivalent alignment',()=>{const w=equivalent('A complete caption preserves each approved word through its measured interval.', 'A complete caption preserves each approved word through its measured interval.');assert.ok(makeCaptionCues(w,9).length);assert.throws(()=>makeCaptionCues(w.map(w=>({...w,start:w.start/50,end:w.end/50})),.2),{code:'CAPTION_READABILITY'});});
test('caption resumption is explicit, narrowly classified and cannot restart security/factual failures',()=>{const job={status:'failed',index:5,error:{code:'CAPTION_ALIGNMENT'}};assert.equal(captionRecovery(job,true),true);assert.equal(captionRecovery(job,false),false);for(const code of ['FACT_REVIEW_REQUIRED','UNAUTHORIZED','SECURITY_FAILED','MICROVM_STAGE_FAILED'])assert.equal(captionRecovery({...job,error:{code}},true),false);assert.equal(captionRecovery({...job,index:2},true),false);});


test('a disputed in/and substitution stays blocked rather than becoming an automatic caption correction',()=>{
 const raw=spans('Some proteins form part of the tissues and living things.'),before=JSON.stringify(raw);
 assert.throws(()=>alignCaptionWords('Some proteins form part of the tissues in living things.',raw),{code:'CAPTION_ALIGNMENT'});
 assert.equal(JSON.stringify(raw),before);
});


test('explicit word reviews refuse missing authorization, wrong intervals, phrases and numeric overrides',()=>{
 const script='The samples belong in the original measured sequence.',raw=spans('The samples belong and the original measured sequence.');
 const entry={scriptIndex:3,sourceIndex:3,approvedText:'in',observedText:'and',start:1.8,end:2.4};
 assert.throws(()=>alignCaptionWords(script,raw,{reviewedWords:[entry]}),{code:'CAPTION_AUTHORIZATION'});
 const options={reviewedWords:[entry],audioReviewAuthorizationSha256:'a'.repeat(64)};
 assert.equal(alignCaptionWords(script,raw,options)[3].alignment,'owner-reviewed-word-asr');
 for(const change of [{start:1.81},{sourceIndex:4},{approvedText:'in the'}])assert.throws(()=>alignCaptionWords(script,raw,{...options,reviewedWords:[{...entry,...change}]}),{code:'CAPTION_AUTHORIZATION'});
 assert.throws(()=>alignCaptionWords('There are seven samples.',spans('There are eight samples.'),{audioReviewAuthorizationSha256:'a'.repeat(64),reviewedWords:[{scriptIndex:2,sourceIndex:2,approvedText:'seven',observedText:'eight',start:1.2,end:1.8}]}),{code:'CAPTION_AUTHORIZATION'});
});
