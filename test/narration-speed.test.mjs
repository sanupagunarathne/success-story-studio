import {test} from 'node:test';import assert from 'node:assert/strict';
import {planNarrationSpeed} from '../bridge/narration-speed.mjs';
test('same-voice measured speed calibration avoids reusing the short Nova duration and deduplicates revisions',()=>{
 const sample={jobId:'saved-nova',voice:'af_nova',durationSeconds:58.036,speed:.95,wordCount:176};
 const plan=planNarrationSpeed(176,'af_nova',.95,[sample,sample,{...sample,jobId:'other',voice:'am_adam',durationSeconds:80}]);
 assert.equal(plan.samples,1);assert.equal(plan.speed,.85);assert.ok(plan.estimatedSeconds>=59&&plan.estimatedSeconds<=88);
 assert.equal(planNarrationSpeed(180,'am_adam',.95,[]).speed,.95);
});
test('calibration ignores invalid data and remains inside approved speed bounds',()=>{
 const sample={jobId:'measured',voice:'am_adam',durationSeconds:80,speed:.95,wordCount:180};
 assert.equal(planNarrationSpeed(195,'am_adam',.95,[sample]).speed,1.15);
 assert.equal(planNarrationSpeed(180,'am_adam',.95,[{...sample,durationSeconds:NaN}]).samples,0);
});
