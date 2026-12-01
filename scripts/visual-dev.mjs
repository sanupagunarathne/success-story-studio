import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadConfig } from '../bridge/config.mjs';
import { createVisualPlan } from '../visual/planner.mjs';
import { obtainTiming, wavInfo, makeBeats } from '../visual/timing.mjs';
import { json, sha, atomicJson } from '../visual/common.mjs';
import { planSchema } from '../visual/schema.mjs';
import { catalog } from '../visual/catalog.mjs';

const config = loadConfig();
const jobId = '9edd748a-8e66-4629-95a7-4f4832c78e9e';
const directory = resolve(config.jobsRoot, jobId);
const metadata = await json(resolve(directory, 'metadata.json'));
const input = { topic: metadata.topic, narration: metadata.narration, voice: metadata.voice, speed: metadata.speed,
  narrationMode: 'extractive-preview', aiReviewPassed: false, manualFactReviewRequired: true,
  claims: [], sources: [], audio: { jobId, durationSeconds: metadata.durationSeconds }, status: 'technical-development',
  warnings: ['Extractive preview; manual factual review required. No supporting evidence packet was stored with this audio job.'] };
const command = process.argv[2] || 'plan';
await mkdir('examples/phase4', { recursive: true });
if (command === 'schema') {
  await mkdir('schemas', { recursive: true });
  await writeFile('schemas/visual-plan.v1.schema.json', JSON.stringify(planSchema, null, 2) + '\n');
  await writeFile('visual/asset-catalog.v1.json', JSON.stringify(catalog, null, 2) + '\n');
} else if (command === 'timing') {
  const audioPath = resolve(directory, 'narration.wav'), audio = await readFile(audioPath);
  const timingDirectory = resolve(directory, 'visual/timing');
  await mkdir(timingDirectory, { recursive: true });
  const timing = await obtainTiming({ input, script: input.narration, audioPath, audioSha256: sha(audio), directory: timingDirectory,
    duration: wavInfo(audio).durationSeconds, config });
  const { beats, alignment } = makeBeats(input.narration, timing.entries, metadata.durationSeconds);
  const report = { ...timing, entries: timing.entries, beats, lexicalReference: 'Stored synthesis script; normalized Unicode word tokens. WER is lexical agreement, not factual accuracy or phonetic timing accuracy.',
    expectedWords: alignment.expectedWords, heardWords: alignment.heardWords };
  await atomicJson('examples/phase4/lego-timing-report.json', report);
  console.log(JSON.stringify({ method: timing.method, seconds: timing.elapsedSeconds, WER: timing.wordErrorRate, exactMatchRatio: timing.exactMatchRatio, beats }));
} else if (command === 'plan') {
  const result = await createVisualPlan(input, config);
  await atomicJson('examples/phase4/lego-visual-plan.json', result.plan);
  await atomicJson('examples/phase4/evidence.json', { claims: [], sources: [], note: 'Absent upstream evidence; no factual approval implied.' });
  await atomicJson('examples/phase4/lego-request.json', input);
  console.log(JSON.stringify({ status: result.status, cached: result.cached, planId: result.planId, generation: result.plan.generation, validation: result.plan.validation }));
} else throw new Error('Usage: visual-dev.mjs schema|timing|plan');
