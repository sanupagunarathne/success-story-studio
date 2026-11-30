import assert from "node:assert/strict";
import { test } from "node:test";
import { releaseIssues } from "../src/release.js";
import { videoFormat } from "../src/format.js";

test("production format supports both ratios and both duration bounds",()=>{
  assert.equal(videoFormat().width,1080);
  assert.equal(videoFormat({aspectRatio:"16:9",durationSeconds:900}).width,1920);
  assert.equal(videoFormat({aspectRatio:"9:16",durationSeconds:30}).height,1920);
  assert.throws(()=>videoFormat({durationSeconds:29}),{code:"INVALID_FORMAT"});
  assert.throws(()=>videoFormat({durationSeconds:901}),{code:"INVALID_FORMAT"});
});

test("release blocks missing rights, unreviewed facts, and repeated media",()=>{
  const rights=["studio-visuals","display-font","animation-runtime","assets/audio/voice-0.wav"].map(id=>({
    id,source:"asset record",license:"recorded terms",evidence:"reviewed licence file",commercialUse:true,platforms:["youtube"],
    fingerprint:"audio",
  }));
  const data={story:{narration:[{factIds:["start"]}],scenes:[{factIds:["start"]}]},
    result:{duration:30,jobId:"new",videoFingerprint:"video",audio:[{src:"assets/audio/voice-0.wav",fingerprint:"audio"}],
      memory:{scriptText:"Example script",scriptFingerprint:"script"}},
    packet:{checkedFacts:["start"],factReviewNotes:"Source reviewed",originalContribution:"An explanation of a design decision",
      editorialNotes:"Reviewed the finished story",metadata:{youtube:{title:"Story",description:"The design decision"}},
      rights},
    qualityPassed:true,thumbnailFingerprint:"still"};
  assert.deepEqual(releaseIssues(data),[]);
  data.packet.checkedFacts=[];
  rights[3].fingerprint="other";
  data.packet.history=[{jobId:"previous",thumbnailFingerprint:"still"}];
  assert.deepEqual(releaseIssues(data).map(issue=>issue.code),["FACT_REVIEW","ASSET_RIGHTS","DUPLICATE"]);
});
