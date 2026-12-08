import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { runProcess } from './process.mjs';
import { sha, failure } from './common.mjs';

export async function verifyVideo(video, audio, expected, config, expectedAudioHash) {
  if (sha(await readFile(audio)) !== expectedAudioHash) throw failure('STALE_AUDIO', 'Source narration changed');
  const run = (args, timeoutMs = 300000) => runProcess(config.ffmpeg, args, { onSpawn: config.onSpawn, timeoutMs, env: config.env, captureFailureOutput: true });
  const probe = JSON.parse((await runProcess(config.ffprobe, ['-v','error','-show_entries','stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,sample_rate,channels:format=duration,size','-of','json',video], { onSpawn: config.onSpawn, timeoutMs: 20000, env: config.env })).stdout);
  const v = probe.streams.find(s => s.codec_type === 'video'), a = probe.streams.find(s => s.codec_type === 'audio');
  if (!v || !a || v.width !== expected.width || v.height !== expected.height || v.r_frame_rate !== '30/1' || Number(v.nb_frames) !== expected.frameCount || Math.abs(Number(probe.format.duration) - expected.duration) > 1/30) throw failure('OUTPUT_FORMAT', 'Rendered format or duration mismatch');
  await run(['-v','error','-xerror','-i',video,'-f','null','-']);
  const pcm = file => new Promise((resolve, reject) => execFile(config.ffmpeg, ['-v','error','-i',file,'-vn','-ar','24000','-ac','1','-f','s16le','-'], { encoding: 'buffer', windowsHide: true, timeout: 60000, maxBuffer: 6 * 1024 * 1024, env: config.env }, (error, out) => error ? reject(error) : resolve(out)));
  const source = await pcm(audio), decoded = await pcm(video), windows = [];
  for (let begin = 0; begin < source.length / 2; begin += 24000 * 10) {
    let best = { correlation: -1, lagMilliseconds: 0 };
    for (let lag = -2400; lag <= 2400; lag += 24) {
      let xy = 0, xx = 0, yy = 0;
      for (let i = Math.max(begin, -lag); i < Math.min(begin + 240000, source.length / 2, decoded.length / 2 - lag); i += 8) {
        const x = source.readInt16LE(i*2), y = decoded.readInt16LE((i+lag)*2); xy += x*y; xx += x*x; yy += y*y;
      }
      const correlation = xy / Math.sqrt(xx*yy);
      if (correlation > best.correlation) best = { correlation, lagMilliseconds: lag / 24 };
    }
    windows.push({ startSeconds: begin/24000, ...best });
  }
  if (windows.some(w => w.correlation < .95 || Math.abs(w.lagMilliseconds) > 34)) throw failure('AUDIO_PLACEMENT', 'Narration differs or is displaced in decoded video');
  const black = await run(['-hide_banner','-i',video,'-vf','blackdetect=d=0.6:pix_th=0.03:pic_th=0.995','-an','-f','null','-']);
  const blankIntervals = [...black.stderr.matchAll(/black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)/g)].map(m => ({ start: Number(m[1]), end: Number(m[2]), duration: Number(m[3]) }));
  const unintended = blankIntervals.filter(b => b.start > .4 && b.end < expected.duration - .5);
  if (unintended.length) throw failure('BLANK_INTERVAL', 'Decoded video contains an unexpected near-black interval');
  return { probe, fullDecodePassed: true, sourceAudioSha256: expectedAudioHash, outputSha256: sha(await readFile(video)), narrationWindows: windows, audioPlacementPassed: true, blankIntervals,
    technicalPassed: true, publicationReady: false, factualReviewRequired: true, editorialReviewRequired: true, note: 'Audio correlation measures media placement, not phonetic timestamp accuracy. Black detection is a technical heuristic independent of composition layout checks.' };
}
