// Independent verification of an existing video; never renders or edits media.
import { readFile } from 'node:fs/promises';
import { loadConfig } from './config.mjs';
import { sha } from './common.mjs';
import { verifyVideo } from './media-verify.mjs';

const [video, audio, width, height, frameCount, duration] = process.argv.slice(2);
const expected = { width: Number(width), height: Number(height), frameCount: Number(frameCount), duration: Number(duration) };
try {
  if (!video || !audio || Object.values(expected).some(value => !Number.isFinite(value) || value <= 0)
      || !Number.isInteger(expected.width) || !Number.isInteger(expected.height) || !Number.isInteger(expected.frameCount)) {
    throw new Error('Usage: npm run verify:media -- VIDEO NARRATION WIDTH HEIGHT FRAME_COUNT DURATION_SECONDS (30 FPS)');
  }
  const result = await verifyVideo(video, audio, expected, loadConfig(), sha(await readFile(audio)));
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error.code || error.message);
  process.exitCode = 1;
}
