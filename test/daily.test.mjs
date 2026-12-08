import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {dailyClock,dailyPlan,dailyStart,dailyClaimable} from '../bridge/daily.mjs';
import {automationStage} from '../bridge/automation.mjs';

test('Colombo target uses the local date and admits only at or after 09:00',()=>{
 assert.deepEqual(dailyClock(new Date('2026-12-07T18:31:00Z')),{date:'2026-12-08',due:false});
 assert.equal(dailyClock(new Date('2026-12-08T03:29:59Z')).due,false);
 assert.equal(dailyClock(new Date('2026-12-08T03:30:00Z')).due,true);
 assert.equal(dailyPlan({due:false},null,null),'before_target');
 for(const status of ['progress','waiting'])assert.equal(dailyPlan({due:true},null,{status}),'resume');
 for(const status of ['awaiting_owner_review','failed'])assert.equal(dailyPlan({due:true},null,{status}),'create');
});
test('late startup and restarts reuse one durable job; unavailable days are never backfilled',async t=>{
 const root=await mkdtemp(resolve(tmpdir(),'beyondordinary-daily-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const calls=[],start=async(key,resume)=>{calls.push({key,resume});return {jobKey:'existing-job',status:'progress'};};
 const before=await dailyStart(root,null,start,new Date('2026-12-08T03:00:00Z'));assert.equal(before.status,'not_due');assert.equal(calls.length,0);
 const first=await dailyStart(root,null,start,new Date('2026-12-08T07:00:00Z'));
 const duplicate=await dailyStart(root,null,start,new Date('2026-12-08T08:00:00Z'));
 assert.equal(first.jobKey,duplicate.jobKey);assert.equal(calls.length,1);
 assert.equal(JSON.parse(await readFile(resolve(root,'daily/2026-12-08.json'),'utf8')).jobKey,'existing-job');
 await dailyStart(root,{status:'awaiting_owner_review'},start,new Date('2026-12-12T07:00:00Z'));
 assert.deepEqual(calls,[{key:'daily-2026-12-08',resume:false},{key:'daily-2026-12-12',resume:false}]);
});
test('interrupted work reattaches its checkpoint and daily polling cannot steal a live runner',async t=>{
 const root=await mkdtemp(resolve(tmpdir(),'beyondordinary-resume-'));t.after(()=>rm(root,{recursive:true,force:true}));
 let resumed=false;await dailyStart(root,{status:'progress'},async(key,resume)=>{resumed=resume;return {jobKey:'prior-checkpoint'};},new Date('2026-12-08T08:00:00Z'));assert.equal(resumed,true);
 const now=Date.parse('2026-12-08T08:00:00Z'),job={dailyOwner:'60',updatedAt:new Date(now-60000).toISOString()};
 assert.equal(dailyClaimable(job,'61',true,'2026-12-08',now),false);
 assert.equal(dailyClaimable(job,'60',true,'2026-12-08',now),true);
 assert.equal(dailyClaimable(job,'61',true,'2026-12-08',now+21*60000),true);
 assert.equal(dailyClaimable({...job,retryAt:new Date(now+3600000).toISOString()},'61',true,'2026-12-08',now+21*60000),false);
});
test('daily production remains disabled even for authenticated callers',async()=>{
 await assert.rejects(automationStage('daily',{requestKey:'test'},{automationEnabled:true,dailyEnabled:false}),{code:'DAILY_DISABLED'});
});
test('a manual delivery completed today counts toward the daily target without another episode',async t=>{
 const root=await mkdtemp(resolve(tmpdir(),'beyondordinary-manual-day-'));t.after(()=>rm(root,{recursive:true,force:true}));
 let starts=0;const current={jobKey:'manual-launch',status:'awaiting_owner_review',startedAt:'2026-12-08T03:00:00Z',completedAt:'2026-12-08T05:00:00Z'};
 const result=await dailyStart(root,current,async()=>{starts++;throw Error('Duplicate production');},new Date('2026-12-08T08:00:00Z'));
 assert.equal(result.jobKey,current.jobKey);assert.equal(starts,0);
 assert.equal(dailyPlan({date:'2026-12-09',due:true},null,current),'create');
});
