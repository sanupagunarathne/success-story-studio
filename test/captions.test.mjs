import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,mkdir,writeFile,readFile,rm,realpath} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,relative,isAbsolute,basename} from 'node:path';
import {installCaptions,validateCaptions,alignCaptionWords} from '../bridge/captions.mjs';import {validateNativeSources,requirePreRender} from '../bridge/pre-render.mjs';import {requireReviewVersion} from '../bridge/automation.mjs';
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
test('missing or altered caption timing/text fails before a render',async t=>{
 const {dir}=await fixture(t);await assert.rejects(validateCaptions(dir),{code:'CAPTIONS_MISSING'});await installCaptions(dir);
 let html=await readFile(join(dir,'index.html'),'utf8');await writeFile(join(dir,'index.html'),html.replace('data-start="0"','data-start="0.4"'));await assert.rejects(validateCaptions(dir),{code:'CAPTION_VISIBILITY'});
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
