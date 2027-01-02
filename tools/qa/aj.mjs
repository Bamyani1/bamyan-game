// A replay or a test with Ajian's movements (src/ajian): node tools/qa/aj.mjs s15_flyover, children+fists; npm run replay -- aj:s15_flyover; npm run cloud -- <branch> aj:s15_flyover aj:children+fists
// The page itself turns them on, so it also works where browser.mjs comes from another branch.
import { spawn } from 'child_process'; import path from 'path'; import { createServer } from 'vite';
const ROOT = path.resolve(import.meta.dirname, '../..'), [own, ...part] = process.argv[2].split('+'), out = process.argv.includes('--out') ? process.argv.slice(process.argv.indexOf('--out')) : ['--out', `work/replay/aj-${process.argv[2]}`];
let got = 0; /* files of theirs that were fetched: none, and the test played ours */
const head = { name: 'theirs', configureServer: (s) => void s.middlewares.use((q, _, next) => { if (/characters\/ajian\/\w+\.bin/.test(q.url)) got++; next(); }), transformIndexHtml: () => [{ tag: 'script', injectTo: 'head-prepend', children: `{ const u = new URL(location.href); if (!u.searchParams.has('moves')) { u.searchParams.set('moves', 'ajian'); history.replaceState(null, '', u); } }` }] };
const srv = await createServer({ root: ROOT, logLevel: 'error', plugins: [head], server: { port: 5350 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen();
const c = spawn('node', part.length ? [`tools/qa/${own}.mjs`, part.join(':')] : ['tools/qa/missions.mjs', own, '--size', '1200x750', ...out], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, URL_BASE: srv.resolvedUrls.local[0].replace(/\/$/, '') } });
c.on('exit', async (code) => { await srv.close(); console.log(got ? `theirs were on: ${got} files` : 'FAIL theirs were never on'); if (!got) code = 1; process.exit(code ?? 1); });
