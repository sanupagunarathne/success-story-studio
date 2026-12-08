// Colombo calendar admission, called only inside the existing production lease.
import {mkdir,readFile,writeFile,rename,realpath} from 'node:fs/promises';
import {resolve} from 'node:path';
import {failure} from './common.mjs';

export function dailyClock(now=new Date()) {
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Colombo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
 return {date:`${parts.year}-${parts.month}-${parts.day}`,due:Number(parts.hour)>=9};
}
export function dailyPlan(clock,record,current) {
 if(!clock.due)return 'before_target';
 if(record)return 'existing';
 if(current&&!['failed','awaiting_owner_review'].includes(current.status))return 'resume';
 const completed=current&&(current.completedAt||current.failedAt||current.startedAt);
 if(completed&&dailyClock(new Date(completed)).date===clock.date)return 'adopt';
 return 'create';
}
export function dailyClaimable(job,key,existing,date,now=Date.now()){
 const recent=Math.max(Date.parse(job.updatedAt||job.startedAt),Date.parse(job.retryAt)||0);
 if(!Number.isFinite(recent))throw failure('INVALID_CHECKPOINT','Daily owner timestamp needs inspection',409);
 return !((existing||job.initialRequestKey!=='daily-'+date)&&job.dailyOwner!==key&&now-recent<20*60*1000);
}
export async function dailyStart(root,current,start,now=new Date()) {
 const clock=dailyClock(now),dir=resolve(root,'daily');await mkdir(dir,{recursive:true});
 if(await realpath(dir)!==dir)throw failure('INVALID_PATH','Daily ledger alias refused',409);
 const path=resolve(dir,clock.date+'.json');let record;
 try {record=JSON.parse(await readFile(path,'utf8'));}catch(ex){if(ex.code!=='ENOENT')throw ex;}
 const plan=dailyPlan(clock,record,current);
 if(plan==='before_target')return {status:'not_due',productionDate:clock.date};
 if(record)return {jobKey:record.jobKey,productionDate:clock.date,dailyExisting:true};
 // The deterministic request key recovers a crash between job creation and ledger save.
 const result=plan==='adopt'?{jobKey:current.jobKey,status:current.status}:await start('daily-'+clock.date,plan==='resume');
 record={productionDate:clock.date,jobKey:result.jobKey,createdAt:now.toISOString(),resumed:plan==='resume'};
 await writeFile(path+'.pending',JSON.stringify(record,null,2));await rename(path+'.pending',path);
 return {...result,productionDate:clock.date};
}
