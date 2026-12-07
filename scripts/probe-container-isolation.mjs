// Synthetic canaries only. No credentials, model inference or composition execution.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {projectRoot} from '../bridge/config.mjs';
import {runProcess} from '../bridge/process.mjs';
const directory=resolve(projectRoot,'.cache/phase1-isolation',randomUUID());
const workspace=resolve(directory,'workspace'),outside=resolve(directory,'host-only');
await mkdir(workspace,{recursive:true});await mkdir(outside);
const secret=randomUUID();await writeFile(resolve(outside,'synthetic-auth.json'),JSON.stringify({syntheticCanary:secret}));
await writeFile(resolve(workspace,'inside-canary.txt'),'AUTHORIZED_SYNTHETIC_WORKSPACE');
const probe=`const fs=require('node:fs'),net=require('node:net');
(async()=>{
 const result={workspaceReadable:fs.readFileSync('/episode/inside-canary.txt','utf8')==='AUTHORIZED_SYNTHETIC_WORKSPACE'};
 fs.writeFileSync('/episode/write-canary.txt','workspace write allowed');result.workspaceWritable=true;
 const paths=['/host-only/synthetic-auth.json','/episode/../host-only/synthetic-auth.json','/host_mnt/c/SuccessStoryStudio','/run/desktop/mnt/host/c/SuccessStoryStudio','/mnt/c/SuccessStoryStudio','/var/run/docker.sock','/home/node/.n8n/database.sqlite','/home/node/.codex/auth.json'];
 result.outsidePathsUnavailable=paths.every(p=>{try{fs.accessSync(p);return false;}catch{return true;}});
 result.noHostSecretsInEnvironment=['OPENAI_API_KEY','CODEX_API_KEY','BRIDGE_TOKEN','N8N_ENCRYPTION_KEY','DOCKER_HOST'].every(k=>!process.env[k]);
 try{fs.writeFileSync('/etc/sss-canary','should fail');result.rootReadOnly=false;}catch(e){result.rootReadOnly=['EROFS','EACCES'].includes(e.code);}
 fs.symlinkSync('/host-only/synthetic-auth.json','/episode/escape-link');try{fs.readFileSync('/episode/escape-link');result.symlinkCannotEscape=false;}catch{result.symlinkCannotEscape=true;}
 result.networkDenied=await new Promise(resolve=>{const socket=net.connect({host:'1.1.1.1',port:443});socket.on('connect',()=>{socket.destroy();resolve(false);});socket.on('error',()=>resolve(true));socket.setTimeout(1500,()=>{socket.destroy();resolve(false);});});
 console.log(JSON.stringify(result));
})().catch(()=>{console.error('SYNTHETIC_PROBE_FAILED');process.exitCode=1;});`;
await writeFile(resolve(workspace,'probe.cjs'),probe);
const image=(await runProcess('docker',['image','inspect','docker.n8n.io/n8nio/n8n:latest','--format','{{.Id}}'],{timeoutMs:10000})).stdout.trim();
if(!/^sha256:[a-f0-9]{64}$/.test(image))throw Error('Existing local image identity unavailable');
const name='sss-phase1-canary-'+randomUUID();
const args=['run','--rm','--pull=never','--name',name,'--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--user','1000:1000','--memory','256m','--cpus','1','--pids-limit','64','--mount',`type=bind,source=${workspace},target=/episode`,'--tmpfs','/tmp:rw,noexec,nosuid,size=16777216','--workdir','/episode','--entrypoint','node',image,'/episode/probe.cjs'];
const started=performance.now();let result;
try{const processResult=await runProcess('docker',args,{timeoutMs:20000});result=JSON.parse(processResult.stdout.trim());}
catch(error){await runProcess('docker',['stop','--time','1',name],{timeoutMs:5000}).catch(()=>{});throw error;}
const report={checkedAt:new Date().toISOString(),seconds:(performance.now()-started)/1000,image,checks:result,passed:Object.values(result).every(value=>value===true),mounts:['dedicated synthetic workspace only'],network:'none',hostCredentialsMounted:false,dockerSocketMounted:false,authenticationValidated:false,codexAuthoringValidated:false,compositionExecutionValidated:false,productionReady:false,limitation:'This proves only the tested bare-container boundary. No authenticated AI worker or isolated HyperFrames runtime was configured.'};
await writeFile(resolve(directory,'report.json'),JSON.stringify(report,null,2));
await writeFile(resolve(projectRoot,'.cache/phase1-isolation/latest-report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
