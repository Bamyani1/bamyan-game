import { build, preview } from 'vite'; import { spawnSync, spawn } from 'child_process';
await build({ logLevel: 'error' }); const s = await preview({ preview: { port: 5300, host: 'localhost' } });
const all = process.argv.slice(2).join(' ').split(' ++ '); let bad = 0;
for (const a of all) { console.log('==', a); const c = spawn('node', a.split(' ').map((x, i) => (i ? x : 'tools/qa/' + x)), { stdio: 'inherit', env: { ...process.env, URL_BASE: 'http://localhost:5300' } }); await new Promise((f) => c.on('exit', (k) => { bad ||= k; f(); })); }
await s.close(); process.exit(bad);
