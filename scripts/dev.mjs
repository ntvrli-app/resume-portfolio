/** Run both layers locally. Never connects to hosted storage. */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
const children = new Set();
function run(args) {
  const child = spawn(process.execPath, args, {
    stdio: 'inherit',
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  });
  children.add(child);
  child.on('exit', () => children.delete(child));
  return child;
}
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  process.exitCode = code;
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
if (!existsSync('dist/index.html')) {
  const build = run(['node_modules/vite/bin/vite.js', 'build']);
  const status = await new Promise((resolve) => build.on('exit', resolve));
  if (status !== 0) process.exit(status || 1);
}
const api = run([
  'node_modules/wrangler/bin/wrangler.js',
  'dev',
  '--local',
  '--ip',
  '127.0.0.1',
  '--port',
  '8787',
]);
api.on('exit', (code) => stop(code || 0));
let ready = false;
for (let attempt = 0; attempt < 200 && !stopping; attempt += 1) {
  try {
    await fetch('http://127.0.0.1:8787/api/review/sessions', { signal: AbortSignal.timeout(1000) });
    ready = true;
    break;
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
}
if (!ready) {
  stop(1);
  throw new Error('Local review API did not start.');
}
const ui = run([
  'node_modules/vite/bin/vite.js',
  '--host',
  '127.0.0.1',
  '--port',
  '5173',
  '--strictPort',
]);
ui.on('exit', (code) => stop(code || 0));
