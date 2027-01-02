// A replay or a test with our own movements in place of Ajian's (src/ajian): node tools/qa/ours.mjs s15_flyover, children+fists; npm run replay -- ours:s15_flyover; npm run cloud -- <branch> ours:s15_flyover ours:children+fists
// The page itself turns theirs off, so it also works where browser.mjs comes from another branch.
import { spawn } from 'child_process'; import path from 'path'; import { createServer } from 'vite';
const ROOT = path.resolve(import.meta.dirname, '../..'), [own, ...part] = process.argv[2].split('+'), out = process.argv.includes('--out') ? process.argv.slice(process.argv.indexOf('--out')) : ['--out', `work/replay/ours-${process.argv[2]}`];
let got = 0; /* files of theirs that were fetched: one, and the test did not play ours */
const head = { name: 'ours', configureServer: (s) => void s.middlewares.use((q, _, next) => { if (/characters\/ajian\/\w+\.bin/.test(q.url)) got++; next(); }), transformIndexHtml: () => [{ tag: 'script', injectTo: 'head-prepend', children: `{ const u = new URL(location.href); if (!u.searchParams.has('moves')) { u.searchParams.set('moves', 'ours'); history.replaceState(null, '', u); } }` }] };
const srv = await createServer({ root: ROOT, logLevel: 'error', plugins: [head], server: { port: 5350 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen();
const c = spawn('node', part.length ? [`tools/qa/${own}.mjs`, part.join(':')] : ['tools/qa/missions.mjs', own, '--size', '1200x750', ...out], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, URL_BASE: srv.resolvedUrls.local[0].replace(/\/$/, '') } });
c.on('exit', async (code) => { await srv.close(); console.log(got ? `FAIL theirs were on: ${got} files` : 'ours were on'); if (got) code = 1; process.exit(code ?? 1); });
