// Runs one heavy command (Blender, big Python, ffmpeg batch) in the shared queue at low priority: node tools/qa/heavy.mjs <command> [args]
import { spawn } from 'child_process';
import { slot } from './browser.mjs';
const free = await slot('heavy', 540000);
const c = spawn('nice', ['-n', '10', ...process.argv.slice(2)], { stdio: 'inherit' });
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => c.kill(s));
c.on('exit', (n) => {
  free();
  process.exit(n ?? 1);
});
c.on('error', (e) => {
  console.error(e.message);
  free();
  process.exit(1);
});
