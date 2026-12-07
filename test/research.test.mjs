import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateNarration} from '../bridge/research.mjs';
test('script admission rejects short, truncated or annotated drafts without asserting factual truth',()=>{
 const text=Array.from({length:10},()=> 'The team studied the problem carefully and developed a practical solution using the equipment already available to them.').join(' ');
 assert.deepEqual(validateNarration(text,'stop'),{wordCount:180,semanticApproval:false});
 assert.throws(()=>validateNarration(text.slice(0,300),'stop'),/Previous response/);
 assert.throws(()=>validateNarration(text,'length'),/incomplete/);
 assert.throws(()=>validateNarration('Narration: '+text,'stop'),/Only spoken prose/);
 assert.throws(()=>validateNarration('[dramatic] '+text,'stop'),/Only spoken prose/);
});

test('evidence collection never invokes a final-script model or creates narration',async t=>{
 const {mkdtemp,mkdir,writeFile,readFile,stat,rm,realpath}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');const {join,relative,isAbsolute,basename}=await import('node:path');
 const {researchEpisode}=await import('../bridge/research.mjs');
 const directory=await mkdtemp(join(tmpdir(),'sss-evidence-test-'));t.after(async()=>{const root=await realpath(tmpdir()),target=await realpath(directory),rel=relative(root,target);assert.ok(rel&&!isAbsolute(rel)&&!rel.startsWith('..')&&basename(target).startsWith('sss-evidence-test-'));await rm(target,{recursive:true,force:true});});
 await mkdir(join(directory,'research'));
 await writeFile(join(directory,'brief.json'),JSON.stringify({topic:'A new engineering success story',sources:['https://www.nasa.gov/source-a/','https://www.nasa.gov/source-b/']}));
 const requests=[];t.mock.method(globalThis,'fetch',async url=>{
  const parsed=new URL(url);requests.push(parsed.hostname);
  assert.ok(['www.nasa.gov','news.google.com'].includes(parsed.hostname),'No local model or credential endpoint may be called');
  return new Response('<article>A documented engineering problem was solved by testing a new design. The source describes the outcome. This official record identifies the people, the test conditions, the practical changes and the measured result.</article>',{status:200});
 });
 const result=await researchEpisode(directory,{});assert.equal(result.status,'isolated_script_agent_required');assert.equal(result.narrationGenerated,false);assert.equal(result.sourceGroundingVerified,false);
 assert.equal(requests.filter(host=>host==='www.nasa.gov').length,2);
 assert.equal(JSON.parse(await readFile(join(directory,'research/evidence-packet.json'),'utf8')).publicationReady,false);
 assert.equal(await stat(join(directory,'script.txt')).catch(()=>null),null);assert.equal(await stat(join(directory,'research/candidate.json')).catch(()=>null),null);
});
