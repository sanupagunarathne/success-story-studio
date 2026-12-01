import { spawn, execFile } from 'node:child_process';

// Kill the whole CLI/Python tree before releasing the TTS slot.
export function runProcess(command, args, { timeoutMs = 10000, env = process.env, captureFailureOutput = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { shell: false, windowsHide: true, env,
      detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', failure;
    let stopping = false;
    function stop(code) {
      if (stopping) return;
      stopping = true;
      failure = Object.assign(new Error(code), { code });
      if (!child.pid) return;
      if (process.platform === 'win32') {
        execFile('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 10000 },
          error => { if (error) child.kill(); });
      } else {
        try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
      }
    }
    const timer = setTimeout(() => stop('PROCESS_TIMEOUT'), timeoutMs);
    child.stdout.on('data', chunk => {
      if (stopping) return;
      stdout += chunk;
      if (stdout.length > 262144) stop('PROCESS_OUTPUT_LIMIT');
    });
    child.stderr.on('data', chunk => {
      if (stopping) return;
      stderr += chunk;
      if (stderr.length > 262144) stop('PROCESS_OUTPUT_LIMIT');
    });
    child.on('error', error => { failure = error; });
    child.on('close', code => {
      clearTimeout(timer);
      if (failure) return reject(failure);
      if (code !== 0) return reject(Object.assign(new Error('Subprocess failed'), { code: 'PROCESS_FAILED',
        ...(captureFailureOutput ? { stdout, stderr } : {}) }));
      resolve({ stdout, stderr });
    });
  });
}
