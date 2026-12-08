import {resolve} from 'node:path';
import {projectRoot} from './config.mjs';
import {runProcess} from './process.mjs';
import {failure} from './common.mjs';
export async function microvmStage(stage,id,config){
 if(!config.automationEnabled)throw failure('UNATTENDED_WORKER_NOT_CONFIGURED','The verified microVM integration is not enabled',503);
 const seconds=stage==='render'?960:stage==='composition'?1000:stage==='script'?420:stage==='visual-review'?180:stage==='validate'?360:100;
 try{const output=await runProcess(config.python,[resolve(projectRoot,'bridge/microvm.py'),stage,id],{onSpawn:config.onSpawn,timeoutMs:seconds*1000,env:Object.fromEntries(Object.entries(config.env).filter(([key])=>!/(TOKEN|SECRET|PASSWORD|API_KEY)/i.test(key))),captureFailureOutput:true});const result=JSON.parse(output.stdout);if(result.status==='quota_wait'&&stage!=='preflight')throw Object.assign(failure('QUOTA_WAIT','Included allowance reset required',503),{retryAt:result.retryAt});return result;}
 catch(error){if(error.code==='QUOTA_WAIT')throw error;throw failure('MICROVM_STAGE_FAILED',(error.stdout||error.message||'Isolated worker failed').slice(-2400),502);}
}
