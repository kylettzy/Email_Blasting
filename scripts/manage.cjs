const { spawn, spawnSync } = require('node:child_process');
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const windows = process.platform === 'win32';
const npm = windows ? 'npm.cmd' : 'npm';
const isCI = Boolean(process.env.CI || process.env.VERCEL);
if (!isCI && Number(process.versions.node.split('.')[0]) !== 24) {
  console.error('Use Node.js 24 LTS for this project.'); process.exit(1);
}
const options = folder => ({ cwd: path.join(root, folder), stdio: 'inherit', shell: windows, windowsHide: true, detached: !windows });
if (process.argv[2] === 'setup') {
  const env = path.join(root, 'backend/.env');
  const port = process.env.PORT || (existsSync(env) && readFileSync(env, 'utf8').match(/^PORT=(\d+)/m)?.[1]) || '3000';
  if (!isCI) {
    const probe = spawnSync(process.execPath, ['-e', `
      const net = require('node:net');
      Promise.all(process.argv.slice(1).map(port => new Promise(resolve => {
        const socket = net.connect({ host: '127.0.0.1', port: Number(port) });
        socket.setTimeout(1000);
        socket.once('connect', () => { socket.destroy(); resolve(true); });
        socket.once('error', () => resolve(false));
        socket.once('timeout', () => { socket.destroy(); resolve(false); });
      }))).then(results => process.exit(results.some(Boolean) ? 1 : 0));
    `, String(port), '5173'], { windowsHide: true });
    if (probe.status !== 0) {
      console.error('Stop the running app (Ctrl+C) before setup. A server is using the configured API port or port 5173; reinstalling while it runs can lock native files and leave dependencies incomplete.');
      process.exit(1);
    }
  }
  if (!existsSync(env)) {
    const examplePath = path.join(root, 'backend/.env.example');
    if (existsSync(examplePath)) {
      const template = readFileSync(examplePath, 'utf8');
      writeFileSync(env, template.replace('your-super-secret-jwt-key-change-this-in-production', randomBytes(48).toString('hex')), { flag: 'wx' });
      console.log('Created backend/.env with a generated JWT secret. Add integration keys there.');
    }
  } else console.log('Preserving existing backend/.env.');
  for (const folder of ['backend', 'frontend']) {
    const installCmd = existsSync(path.join(root, folder, 'package-lock.json')) ? 'ci' : 'install';
    const result = spawnSync(npm, [installCmd], options(folder));
    if (result.error || result.status !== 0) process.exit(result.status || 1);
  }
} else if (process.argv[2] === 'dev') {
  // The same API port is used by Nest and the Vite proxy, including custom .env ports.
  const dotenv = require(path.join(root, 'backend/node_modules/dotenv'));
  const env = dotenv.parse(readFileSync(path.join(root, 'backend/.env')));
  const apiPort = process.env.PORT || env.PORT || 3000;
  const children = [spawn(npm, ['run', 'dev'], { ...options('backend'), env: { ...process.env, ...env } }),
    spawn(npm, ['run', 'dev'], { ...options('frontend'), env: { ...process.env, API_TARGET: process.env.API_TARGET || `http://127.0.0.1:${apiPort}` } })];
  let stopping = false;
  function stop(code = 0) {
    if (stopping) return; stopping = true;
    for (const child of children) {
      if (!child.pid) continue;
      if (windows) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
      else { try { process.kill(-child.pid, 'SIGTERM'); } catch {} }
    }
    process.exitCode = code;
  }
  process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
  children.forEach(child => { child.on('error', error => { console.error(error.message); stop(1); }); child.on('exit', code => stop(code || 0)); });
} else { console.error('Usage: node scripts/manage.cjs setup|dev'); process.exitCode = 1; }
