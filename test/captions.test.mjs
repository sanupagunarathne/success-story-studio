import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,mkdir,writeFile,readFile,rm,realpath} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,relative,isAbsolute,basename} from 'node:path';
import {installCaptions,validateCaptions,alignCaptionWords,makeCaptionCues,captionLineWidth,prepareVisualTiming} from '../bridge/captions.mjs';import {validateNativeSources,requirePreRender} from '../bridge/pre-render.mjs';import {requireReviewVersion} from '../bridge/automation.mjs';
import {sha} from '../bridge/common.mjs';
const csp="default-src 'none'; connect-src 'none'; font-src 'self' data:; img-src 'self' data:";
async function fixture(t){
 const dir=await realpath(await mkdtemp(join(tmpdir(),'sss-caption-test-')));t.after(async()=>{const root=await realpath(tmpdir()),target=await realpath(dir),rel=relative(root,target);assert.ok(rel&&!isAbsolute(rel)&&!rel.startsWith('..')&&basename(target).startsWith('sss-caption-test-'));await rm(target,{recursive:true,force:true});});
 for(const name of ['assets','captions','review','thumbnail/assets'])await mkdir(join(dir,name),{recursive:true});
 const script='A reliable caption uses each saved word at its original measured time.';const words=script.split(' ').map((text,i)=>({text,start:i*.5,end:(i+1)*.5}));
 const files={'script.txt':script,'brief.json':'{}','DESIGN.md':'Local design','assets/narration.wav':'fixed narration','assets/gsap.min.js':'vendor','captions/transcript.json':JSON.stringify(words),'review/expected-media.json':'{"duration":8}',
 'index.html':`<meta content="${csp}"><style></style><div id="main" data-duration="8"><img src="assets/subject.svg"></div>\n<script src="assets/gsap.min.js"></script><script src="motion.js"></script>`,'assets/subject.svg':'<svg/>','motion.js':'const timeline=gsap.timeline({ paused: true }); window.__timelines.main=timeline;',
 'thumbnail/index.html':`<meta content="${csp}"><div>Poster</div><script src="assets/gsap.min.js"></script><script>window.__timelines.main=gsap.timeline({paused:true});</script>`,'thumbnail/assets/gsap.min.js':'vendor'};
 for(const [name,data]of Object.entries(files))await writeFile(join(dir,name),data);return {dir,words,script};
}
test('native captions cover approved narration with original timing and idempotent clips',async t=>{
 const {dir,words}=await fixture(t);const before=await readFile(join(dir,'captions/transcript.json'),'utf8');const report=await installCaptions(dir);assert.deepEqual(report.words.map(({start,end})=>({start,end})),words.map(({start,end})=>({start,end})));assert.equal((await validateCaptions(dir)).words,words.length);
 await installCaptions(dir);assert.equal((await readFile(join(dir,'index.html'),'utf8')).match(/data-sss-caption=/g).length,report.cues.length);assert.equal(await readFile(join(dir,'captions/transcript.json'),'utf8'),before);assert.equal((await validateNativeSources(dir)).ok,true);
});
test('owner spelling grants bind episode, source, script, audio, raw ASR and the final source manifest',async t=>{
 const {dir}=await fixture(t),script='The scientist Veeramachaneni made a careful decision about the next samples.',raw=script.replace('Veeramachaneni','Viramatchaini').split(' ').map((text,i)=>({text,start:i*.5,end:(i+1)*.5}));
 await mkdir(join(dir,'research'));const sources='[{"text":"Kalyan Veeramachaneni"}]';await writeFile(join(dir,'research/sources.json'),sources);await writeFile(join(dir,'script.txt'),script);await writeFile(join(dir,'captions/transcript.json'),JSON.stringify(raw));
 const grant={episodeId:basename(dir),scope:'caption-spelling-only',approvedBy:'owner',videoApproval:false,confirmedAt:'2026-12-08T00:00:00Z',scriptSha256:sha(script),transcriptSha256:sha(JSON.stringify(raw)),audioSha256:sha(await readFile(join(dir,'assets/narration.wav'))),sourcesSha256:sha(sources),spellings:[{scriptIndex:2,sourceIndex:2,approvedText:'Veeramachaneni',observedText:'Viramatchaini',start:1,end:1.5}]};
 const file=join(dir,'captions/owner-asr-spellings.json');await writeFile(file,JSON.stringify(grant));
 const report=await installCaptions(dir);assert.equal(report.words[2].alignment,'owner-reviewed-name-asr');assert.equal(report.ownerSpellingAuthorization.videoApproval,false);assert.equal((await validateCaptions(dir)).words,raw.length);assert.ok((await validateNativeSources(dir)).files['captions/owner-asr-spellings.json']);assert.equal(await readFile(join(dir,'captions/transcript.json'),'utf8'),JSON.stringify(raw));
 for(const changed of [{episodeId:'another-episode'},{audioSha256:'0'.repeat(64)},{sourcesSha256:'0'.repeat(64)},{scriptSha256:'0'.repeat(64)},{transcriptSha256:'0'.repeat(64)},{videoApproval:true}]){await writeFile(file,JSON.stringify({...grant,...changed}));await assert.rejects(validateCaptions(dir),{code:'CAPTION_AUTHORIZATION'});}
 await writeFile(file,JSON.stringify({...grant,confirmedAt:'2026-12-08T00:00:01Z'}));await assert.rejects(validateCaptions(dir),{code:'CAPTION_AUTHORIZATION'});
});
test('missing or altered caption timing/text fails before a render',async t=>{
 const {dir}=await fixture(t);await assert.rejects(validateCaptions(dir),{code:'CAPTIONS_MISSING'});await installCaptions(dir);
 let html=await readFile(join(dir,'index.html'),'utf8');await writeFile(join(dir,'index.html'),html.replace('data-start="0"','data-start="0.4"'));await assert.rejects(validateCaptions(dir),{code:'CAPTION_VISIBILITY'});
});
test('caption-safe story annotations are not mistaken for an unmanaged narration overlay',async t=>{
 const {dir}=await fixture(t),path=join(dir,'index.html'),original=await readFile(path,'utf8');
 await writeFile(path,original.replace('</div>','<p class="caption-safe">An evidenced story annotation.</p></div>'));
 await installCaptions(dir);assert.ok((await validateCaptions(dir)).ok);
 for(const className of ['caption','caption-overlay','caption-safe caption','caption-safe-shadow']){await writeFile(path,original.replace('</div>',`<p class="${className}">Unmanaged overlay</p></div>`));await assert.rejects(installCaptions(dir),{code:'CAPTION_REVIEW_REQUIRED'});}
});
test('wide glyphs fit the fixed caption box while legacy line grouping remains explicit',()=>{
 const words='disagreed, the company had to call them back. Could the answers from one round help decide the next samples?'.split(' ').map((text,i)=>({text,start:i*.5,end:(i+1)*.5}));
 const cues=makeCaptionCues(words,12);assert.ok(cues.every(c=>c.lines.length<=2&&c.lines.every(line=>captionLineWidth(line)<=568)));assert.ok(cues.every(c=>c.end-c.start>=1.5&&c.text.length/(c.end-c.start)<=26));
 assert.ok(makeCaptionCues(words,12,{pixelAware:false}).some(c=>c.lines.some(line=>captionLineWidth(line)>568)));
});
test('extra text, CSS or motion cannot be hidden inside controller-owned caption markers',async t=>{
 const {dir}=await fixture(t);await installCaptions(dir);const h=join(dir,'index.html'),m=join(dir,'motion.js'),html=await readFile(h,'utf8'),motion=await readFile(m,'utf8');
 await writeFile(h,html.replace('<!-- SSS_CAPTIONS_END -->','<p>Unreviewed fact</p><!-- SSS_CAPTIONS_END -->'));await assert.rejects(validateCaptions(dir),{code:'CAPTION_CONTENT_CHANGED'});
 await writeFile(h,html.replace('/* SSS_CAPTION_STYLE_END */','.hidden-claim{color:red}/* SSS_CAPTION_STYLE_END */'));await assert.rejects(validateCaptions(dir),{code:'CAPTION_CONTENT_CHANGED'});
 await writeFile(h,html);await writeFile(m,motion.replace('/* SSS_CAPTION_MOTION_END */','main.set("#claim",{opacity:1});/* SSS_CAPTION_MOTION_END */'));await assert.rejects(validateCaptions(dir),{code:'CAPTION_CONTENT_CHANGED'});
});
test('missing assets, timeline loading and thumbnail are mandatory source checks',async t=>{
 const {dir}=await fixture(t);await installCaptions(dir);await rm(join(dir,'assets/subject.svg'));await assert.rejects(validateNativeSources(dir),{code:'NATIVE_ASSET_MISSING'});await writeFile(join(dir,'assets/subject.svg'),'<svg/>');
 const motion=await readFile(join(dir,'motion.js'),'utf8');await writeFile(join(dir,'motion.js'),motion.replace('window.__timelines.main=timeline;','/* registry missing */'));await assert.rejects(validateNativeSources(dir),{code:'TIMELINE_REGISTRY'});await writeFile(join(dir,'motion.js'),motion);
 await rm(join(dir,'thumbnail/index.html'));await assert.rejects(validateNativeSources(dir));
});
test('invalid alignment and unreadable/missing browser admission fail closed',async t=>{
 const {dir,words,script}=await fixture(t);assert.throws(()=>alignCaptionWords(script,words.slice(1)),{code:'CAPTION_ALIGNMENT'});await installCaptions(dir);await assert.rejects(requirePreRender(dir),{code:'PRE_RENDER_REQUIRED'});
});
test('legacy execution56 payload and stale hashes cannot approve a corrected video',()=>{
 const hash='a'.repeat(64),id='11111111-1111-1111-1111-111111111111',binding={reviewId:id,outputSha256:hash};
 assert.throws(()=>requireReviewVersion({episodeId:'005-physics-clarke',decision:'approve',notes:''}),{code:'REVIEW_VERSION_REQUIRED'});
 assert.throws(()=>requireReviewVersion({reviewId:id,outputSha256:'b'.repeat(64)},binding,hash),{code:'STALE_REVIEW'});
 assert.doesNotThrow(()=>requireReviewVersion({reviewId:id,outputSha256:hash},binding,hash));
 assert.throws(()=>requireReviewVersion({reviewId:id,outputSha256:hash},{...binding,revoked:true},hash),{code:'STALE_REVIEW'});
});

test('caption placement follows native clip annotations without episode IDs',async t=>{
 const {dir}=await fixture(t);let html=await readFile(join(dir,'index.html'),'utf8');html=html.replace('id="main"','id="main" data-caption-band="top" data-start="0"');await writeFile(join(dir,'index.html'),html);const report=await installCaptions(dir);assert.deepEqual(report.bands,[{start:0,end:8}]);assert.match(await readFile(join(dir,'motion.js'),'utf8'),/top:300/);assert.equal((await validateCaptions(dir)).ok,true);
});


test('altered alignment provenance or estimated timing audit fails validation',async t=>{
 const {dir}=await fixture(t);await installCaptions(dir);const path=join(dir,'captions/native-captions.json'),report=JSON.parse(await readFile(path,'utf8'));report.words[0].estimated=true;await writeFile(path,JSON.stringify(report));await assert.rejects(validateCaptions(dir),{code:'CAPTION_READABILITY'});
});


test('visual versions reuse spelling grants only with unchanged original inputs and explicit binding',async t=>{
 const {dir}=await fixture(t),original=join(dir,'008-original'),version=join(dir,'008-original-visual-r1');
 for(const base of [original,version])for(const name of ['assets','captions','research','review'])await mkdir(join(base,name),{recursive:true});
 const script='The scientist Veeramachaneni made a careful decision about the next samples.',raw=JSON.stringify(script.replace('Veeramachaneni','Viramatchaini').split(' ').map((text,i)=>({text,start:i*.5,end:(i+1)*.5})));
 const inputs={'script.txt':script,'captions/transcript.json':raw,'assets/narration.wav':'fixed audio','research/sources.json':'[{"text":"Kalyan Veeramachaneni"}]'};
 for(const base of [original,version])for(const [name,text]of Object.entries(inputs))await writeFile(join(base,name),text);
 const grant={episodeId:'008-original',scope:'caption-spelling-only',approvedBy:'owner',videoApproval:false,confirmedAt:'2026-12-08T00:00:00Z',scriptSha256:sha(script),transcriptSha256:sha(raw),audioSha256:sha(inputs['assets/narration.wav']),sourcesSha256:sha(inputs['research/sources.json']),spellings:[{scriptIndex:2,sourceIndex:2,approvedText:'Veeramachaneni',observedText:'Viramatchaini',start:1,end:1.5}]};
 const bytes=JSON.stringify(grant);for(const base of [original,version])await writeFile(join(base,'captions/owner-asr-spellings.json'),bytes);
 await assert.rejects(prepareVisualTiming(version),{code:'CAPTION_AUTHORIZATION'});
 const binding={sourceEpisodeId:'008-original',episodeId:'008-original-visual-r1',scope:'visual-only',ownerAuthorized:true,originalSpellingGrantSha256:sha(bytes),preservedInputs:Object.fromEntries(Object.entries(inputs).map(([name,text])=>[name,sha(text)]))};
 const file=join(version,'review/visual-revision.json');await writeFile(file,JSON.stringify(binding));
 const report=await prepareVisualTiming(version);assert.equal(report.words[2].text,'Veeramachaneni');assert.equal(report.words[2].start,1);assert.equal(await readFile(join(version,'captions/transcript.json'),'utf8'),raw);
 for(const change of [{ownerAuthorized:false},{scope:'script-rewrite'},{originalSpellingGrantSha256:'0'.repeat(64)},{preservedInputs:{}}]){await writeFile(file,JSON.stringify({...binding,...change}));await assert.rejects(prepareVisualTiming(version),{code:'CAPTION_AUTHORIZATION'});}
 await writeFile(file,JSON.stringify(binding));await writeFile(join(original,'assets/narration.wav'),'changed original');await assert.rejects(prepareVisualTiming(version),{code:'CAPTION_AUTHORIZATION'});
});


test('owner audio reviews bind an audible approved word without changing raw ASR or its measured interval',async t=>{
 const {dir}=await fixture(t),script='A reliable caption places each saved word in its original measured time.',raw=JSON.stringify(script.replace(' in ',' and ').split(' ').map((text,i)=>({text,start:i*.5,end:(i+1)*.5})));
 await mkdir(join(dir,'research'));await writeFile(join(dir,'research/sources.json'),'[]');await writeFile(join(dir,'script.txt'),script);await writeFile(join(dir,'captions/transcript.json'),raw);
 await assert.rejects(prepareVisualTiming(dir),{code:'CAPTION_ALIGNMENT'});
 const grant={episodeId:basename(dir),scope:'caption-audio-review-only',approvedBy:'owner',audioVerified:true,approvedWordAudible:true,videoApproval:false,confirmedAt:'2026-12-09T00:00:00Z',scriptSha256:sha(script),transcriptSha256:sha(raw),audioSha256:sha(await readFile(join(dir,'assets/narration.wav'))),sourcesSha256:sha('[]'),words:[{scriptIndex:7,sourceIndex:7,approvedText:'in',observedText:'and',start:3.5,end:4}]};
 const path=join(dir,'captions/owner-audio-review.json');await writeFile(path,JSON.stringify(grant));
 const report=await installCaptions(dir);assert.equal(report.words[7].alignment,'owner-reviewed-word-asr');assert.equal(report.words[7].originalText,'and');assert.equal(report.words[7].start,3.5);assert.equal(report.words[7].end,4);assert.equal(report.words[7].estimated,false);assert.equal(report.ownerAudioReview.videoApproval,false);
 assert.ok((await validateCaptions(dir)).ok);assert.ok((await validateNativeSources(dir)).files['captions/owner-audio-review.json']);assert.equal(await readFile(join(dir,'captions/transcript.json'),'utf8'),raw);
 for(const change of [{audioVerified:false},{approvedWordAudible:false},{videoApproval:true},{audioSha256:'0'.repeat(64)},{sourcesSha256:'0'.repeat(64)},{episodeId:'another-episode'}]){await writeFile(path,JSON.stringify({...grant,...change}));await assert.rejects(validateCaptions(dir),{code:'CAPTION_AUTHORIZATION'});}
 await writeFile(path,JSON.stringify({...grant,confirmedAt:'2026-12-09T00:00:01Z'}));await assert.rejects(validateCaptions(dir),{code:'CAPTION_AUTHORIZATION'});
});
