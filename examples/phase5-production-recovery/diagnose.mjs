// Read-only executable/process inspection, except uniquely named probe/profile files.
// Outputs only an explicit configuration allowlist; never dumps process.env or .env.
import { readFile, writeFile, readdir, mkdir, unlink, rmdir, statfs, stat } from 'node:fs/promises';
import { resolve, dirname, delimiter } from 'node:path';
import { homedir, totalmem, freemem, cpus } from 'node:os';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { loadConfig } from '../../bridge/config.mjs';
import { buildChromeLaunchEnv } from '../../node_modules/hyperframes/dist/chunk-ADJTWK3T.js';
import { sha } from '../../visual/common.mjs';
const label = process.argv[2];
if (!['sandbox', 'host'].includes(label)) throw new Error('Specify sandbox or host evidence label');
const root = resolve('examples/phase5-production-recovery'), config = loadConfig();
const fileHash = async file => { try { return sha(await readFile(file)); } catch (error) { return { unavailable: true, code: error.code, message: error.message }; } };
const cache = resolve(root, 'cache'), oldCache = resolve(homedir(), '.cache/hyperframes');
const nativeEnv = { ...config.env, PATH: `${dirname(config.ffmpeg)}${delimiter}${config.env.PATH || config.env.Path || ''}`, HYPERFRAMES_NO_TELEMETRY: '1' }; nativeEnv.Path = nativeEnv.PATH;
const pathKeys = Object.keys(nativeEnv).filter(key => key.toLowerCase() === 'path');
const run = (command, args, env = nativeEnv) => {
  const result = spawnSync(command, args, { env, encoding: 'utf8', windowsHide: true, timeout: 15000, maxBuffer: 1024 * 1024 });
  return { command, args, exitCode: result.status, error: result.error ? { code: result.error.code, message: result.error.message } : null, stdout: result.stdout?.slice(0, 5000), stderr: result.stderr?.slice(0, 2000) };
};
const chromeRoot = resolve(oldCache, 'chrome/chrome-headless-shell'), versions = (await readdir(chromeRoot)).sort();
const chrome = resolve(chromeRoot, versions.at(-1), 'chrome-headless-shell-win64/chrome-headless-shell.exe');
const corrected = { ...nativeEnv };
for (const key of Object.keys(corrected)) if (key.toLowerCase() === 'path') delete corrected[key];
corrected.Path = [...new Set([dirname(config.ffmpeg), dirname(config.ffprobe), ...(nativeEnv.PATH || '').split(delimiter)])].join(delimiter);
corrected.HYPERFRAMES_FFMPEG_PATH = config.ffmpeg; corrected.HYPERFRAMES_FFPROBE_PATH = config.ffprobe;
const ff = [];
for (const [name, file] of [['ffmpeg', config.ffmpeg], ['ffprobe', config.ffprobe]]) {
  ff.push({ name, configuredPath: file, exists: Boolean(await stat(file).catch(() => null)), absoluteInvocation: run(file, ['-version']), bareNativeInvocation: run(name, ['-version']), whereNative: run('C:/Windows/System32/where.exe', [name]), bareCanonicalPathInvocation: run(name, ['-version'], corrected), executableSha256: await fileHash(file) });
}
const cacheProbe = {};
await mkdir(cache, { recursive: true });
const probe = resolve(cache, `${label}-write-probe.txt`); await writeFile(probe, 'Recovery cache write probe\n', { flag: 'wx' }); cacheProbe.workspaceCacheWritable = (await readFile(probe, 'utf8')).includes('probe');
cacheProbe.globalHistoryAcl = run('C:/Windows/System32/icacls.exe', [resolve(oldCache, 'history')]);
if (label === 'host') {
  const probeDirectory = resolve(oldCache, 'history', 'recovery-probe-' + randomUUID());
  try { await mkdir(probeDirectory); const file = resolve(probeDirectory, 'probe.txt'); await writeFile(file, 'probe', { flag: 'wx' }); await unlink(file); await rmdir(probeDirectory); cacheProbe.hostGlobalHistoryWrite = { passed: true, uniqueProbeRemoved: true }; }
  catch (error) { cacheProbe.hostGlobalHistoryWrite = { passed: false, code: error.code, message: error.message }; }
}
const libraries = await readdir(dirname(chrome));
const browserResult = { executablePath: chrome, versionDirectory: versions.at(-1), executableSha256: await fileHash(chrome), directoryLibraries: libraries.filter(name => /\.dll$/i.test(name)), systemRuntimeFiles: {} };
for (const name of ['vcruntime140.dll', 'vcruntime140_1.dll', 'msvcp140.dll', 'ucrtbase.dll', 'd3d11.dll', 'dxgi.dll']) browserResult.systemRuntimeFiles[name] = Boolean(await stat(resolve('C:/Windows/System32', name)).catch(() => null));
let browser; const begin = performance.now();
try {
  const launchEnv = buildChromeLaunchEnv(corrected);
  browser = await puppeteer.launch({ executablePath: chrome, headless: true, timeout: 20000, env: launchEnv, userDataDir: resolve(root, label + '-chrome-profile'), args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu-rasterization'] });
  const page = await browser.newPage(); await page.goto('about:blank');
  browserResult.started = true; browserResult.version = await browser.version();
  browserResult.gl = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl'); if (!gl) return null; const info = gl.getExtension('WEBGL_debug_renderer_info'); return { renderer: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), vendor: gl.getParameter(info ? info.UNMASKED_VENDOR_WEBGL : gl.VENDOR) }; });
  browserResult.launchArguments = browser.process().spawnargs;
} catch (error) { browserResult.started = false; browserResult.error = error.message.slice(0, 8000); }
finally { await browser?.close(); browserResult.elapsedSeconds = (performance.now() - begin) / 1000; }
const disk = await statfs(root);
const report = { label, node: { executable: process.execPath, version: process.version, platform: process.platform, architecture: process.arch }, originalNativeEnvironment: { pathKeys, PATH: nativeEnv.PATH, Path: nativeEnv.Path, ffmpeg: config.ffmpeg, ffprobe: config.ffprobe, bridgeCacheRoot: config.cacheRoot, effectiveCliCacheOverride: config.env.HYPERFRAMES_CACHE_DIR ?? null, systemRoot: config.env.SystemRoot ?? config.env.SYSTEMROOT, PATHEXT: config.env.PATHEXT }, ff, cacheProbe, browser: browserResult, resources: { totalRamBytes: totalmem(), freeRamBytes: freemem(), logicalCpus: cpus().length, diskFreeBytes: disk.bavail * disk.bsize, gpu: run('C:/Windows/System32/nvidia-smi.exe', ['--query-gpu=name,memory.total,memory.used,utilization.gpu', '--format=csv,noheader,nounits']) } };
await writeFile(resolve(root, label + '-diagnostics.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ label, ff: ff.map(row => ({ name: row.name, path: row.configuredPath, absolute: row.absoluteInvocation.exitCode ?? row.absoluteInvocation.error, bare: row.bareNativeInvocation.exitCode ?? row.bareNativeInvocation.error, canonicalPath: row.bareCanonicalPathInvocation.exitCode ?? row.bareCanonicalPathInvocation.error })), chromeStarted: browserResult.started, chromeVersion: browserResult.version, chromeError: browserResult.error, cacheProbe: { workspace: cacheProbe.workspaceCacheWritable, hostGlobal: cacheProbe.hostGlobalHistoryWrite }, resources: report.resources }, null, 2));
