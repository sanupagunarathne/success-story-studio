// Deterministic admission of native source; no authoring model or replacement runtime.
import {readFile,writeFile,readdir,realpath,lstat} from 'node:fs/promises';import {resolve,relative,sep} from 'node:path';
import {sha,failure} from './common.mjs';import {installCaptions,validateCaptions} from './captions.mjs';import {microvmStage} from './microvm.mjs';
export async function sourceFiles(directory){
 const files={};
 async function add(path){const stat=await lstat(path);if(stat.isSymbolicLink()||await realpath(path)!==path)throw failure('INVALID_PATH','Native source aliases are refused',409);if(stat.isDirectory()){for(const e of (await readdir(path)).sort())if(!e.startsWith('.'))await add(resolve(path,e));}else if(stat.isFile())files[relative(directory,path).split(sep).join('/')]=sha(await readFile(path));}
 for(const name of ['index.html','motion.js','DESIGN.md','script.txt','brief.json','assets','captions/transcript.json','captions/native-captions.json','review/expected-media.json','thumbnail'])await add(resolve(directory,name));
 for(const name of ['captions/owner-asr-spellings.json','captions/owner-audio-review.json']){const grant=resolve(directory,name);if(await lstat(grant).catch(ex=>{if(ex.code==='ENOENT')return null;throw ex;}))await add(grant);}
 return files;
}
export async function validateNativeSources(directory){
 const captions=await validateCaptions(directory);const files=await sourceFiles(directory);
 for(const entry of ['index.html','thumbnail/index.html']){
  const base=entry.startsWith('thumbnail/')?'thumbnail/':'',html=await readFile(resolve(directory,entry),'utf8');
  for(const required of ["default-src 'none'","connect-src 'none'","font-src 'self' data:","img-src 'self' data:"]){if(!html.includes(required))throw failure('NATIVE_CSP','Native bundled assets require the approved offline CSP',409);}
  const scripts=[...html.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]);
  if(scripts[0]!=='assets/gsap.min.js'||(entry==='index.html'&&!scripts.includes('motion.js'))||scripts.some(s=>!['assets/gsap.min.js','motion.js'].includes(s)))throw failure('TIMELINE_LOADING','Native GSAP and motion scripts must load in order',409);
  const motion=(scripts.includes('motion.js')?await readFile(resolve(directory,base+'motion.js'),'utf8'):'')+[...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).join('\n');if(!/window\.__timelines(?:\s*\.\s*main|\s*\[\s*["']main["']\s*\])\s*=/.test(motion)||!/paused\s*:\s*true/.test(motion))throw failure('TIMELINE_REGISTRY','Paused native main timeline is mandatory',409);
  for(const src of [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g),...html.matchAll(/url\(["']?([^\s"')]+)["']?\)/g)]){
   if(src[1].startsWith('#')||src[1].startsWith('data:'))continue;
   if(!/^(assets\/[^?#]+|motion\.js)$/.test(src[1])||src[1].includes('..')||!files[base+src[1]])throw failure('NATIVE_ASSET_MISSING',`Unadmitted or missing local asset: ${base+src[1]}`,409);
  }
 }
 return {ok:true,captions,files,sourceHash:sha(JSON.stringify(files))};
}
export async function admitNative(directory,id,config){
 await installCaptions(directory);const checked=await validateNativeSources(directory);
 await writeFile(resolve(directory,'review/pre-render-inputs.json'),JSON.stringify(checked,null,2));
 const result=await microvmStage('validate',id,config);if(!result.nativeCheckPassed)throw failure('NATIVE_VALIDATION_FAILED','Native browser validation did not pass',409);
 await writeFile(resolve(directory,'review/approved-inputs.json'),JSON.stringify({method:'Native caption timing/readability and main/thumbnail offline validation',ownerApproval:false,files:checked.files},null,2));
 return {...result,captions:checked.captions};
}
export async function requirePreRender(directory){
 const checked=await validateNativeSources(directory),proof=JSON.parse(await readFile(resolve(directory,'review/pre-render-validation.json'),'utf8').catch(()=>{throw failure('PRE_RENDER_REQUIRED','Current native browser validation is required',409);}));
 if(!proof.ok||proof.sourceHash!==checked.sourceHash)throw failure('PRE_RENDER_STALE','Sources changed after pre-render validation',409);return checked;
}
