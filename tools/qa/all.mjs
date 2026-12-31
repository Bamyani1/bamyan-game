// Plays everything again with bots: npm run replay            all missions, the failure cases, a fight, the controller, old faults
//                                 npm run replay -- chapter1  the first six missions with their failure cases; chapter2: the new ones, played, left in the middle and lost
//                                 npm run replay -- sangar    all of Sangar; 05_cellars: one mission folder with all its jobs (tools/qa/folders.mjs)
//                                 npm run replay -- core     13 that between them use every part of the game: for a change of the engine, before it goes into next
//                                 npm run replay -- dust pad:car far:line   only these (far: work in the valleys and at the lakes)
//                                 npm run replay -- title    the start: the menu before the game, the city and whom, a file that does not come (title.mjs)
//                                 npm run replay -- built:s01_night built:pad:menu   on the built game, where the files are packed as players get them
// Starts its own dev server and runs two games at a time, or one on a computer with less than 20 GB (more makes the bots miss their time limits). Needs a graphics chip.
// Pictures and logs: work/replay
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path'; import { totalmem } from 'os'; import { createServer } from 'vite'; import { FOLDERS } from './folders.mjs'; import { built } from './built.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = path.join(ROOT, 'work/replay');
const ONE = ['light', 'gholghola', 'kachalu', 'niche', 'dust', 'chai', 'fail-kachalu-sacks', 'fail-dust', 'fail-light', 'fight', 'children:fists', 'children:harms', 'children:cars', 'holy:khishti', 'holy:shamshira', 'holy:idgah', 'holy:sakhi', 'holy:rahman', 'holy:timur', 'holy:babur', 'holy:zarnegar', 'pad:menu', 'pad:foot', 'pad:car', 'pad:ride', 'pad:photo', 'bugs:play', 'bugs:leave', 'bugs:more', 'bugs:lakes', 'bugs:saves', 'bugs:title', 'bugs:first'], TWO = ['flame', 'road', 'guest', 'hot', 'lamb', 'ledge', 'photo', 'race'], LOST = TWO.filter((n) => n !== 'flame' && n !== 'photo').map((n) => 'fail-' + n);
const EACH = Object.fromEntries(Object.entries(FOLDERS).map(([f, j]) => [f, Object.keys(j)])), LATIF = ['play', 'fight', 'empty', 'loud', 'title', 'saves', 'free'].map((n) => 'sangar:' + n) /* Latif's Roof has a player of its own, sangar.mjs */, TITLE = ['new', 'free', 'kabul', 'fail'].map((n) => 'title:' + n);
const CORE = ['s01_night', 'lost-s01_night', 'sangar:fight', 'back-s06_families', 's04_road', 's09_cliff', 'race', 'dust', 'bugs:saves', 'pad:foot', 'life-rooms', 'life-minivan', 'built:free'];
const GROUP = { core: CORE, chapter1: ONE, ...Object.fromEntries(['bugs', 'pad'].map((k) => [k, ONE.filter((n) => n.startsWith(k + ':'))])), chapter2: [...TWO, ...TWO.map((n) => 'back-' + n), ...LOST], ...EACH, '02_latif': LATIF, sangar: [...LATIF, ...Object.values(EACH).flat()], title: TITLE }, ALL = [...GROUP.sangar, ...GROUP.chapter2, ...ONE, ...TITLE];
const list = process.argv.includes('--list'), pick = process.argv.slice(2).filter((n) => n !== '--list'), jobs = pick.length ? pick.flatMap((n) => GROUP[n] ?? n) : [...ALL], bad = [];
const FIRST = ['lamp-s01_night', 'bullets-s01_night', 's04_road', 'sangar:loud', 'dust-s04_road', 'again-clumsy-lamp-s01_night', 's14_screams', 'photo', 'sky-s01_night', 's13_zuhak', 'sky-all-s01_night', 'sky-gate-s01_night', 'sangar:play', 'guest', 'fists-s01_night'], SHORT = /^(fail-|pad:|bugs:(?!more))/, rank = (n) => (FIRST.indexOf(n) + 1 || (SHORT.test(n) ? 100 : 99)); /* the longest first, the short ones last: a full run ends when the last one does */
if (list) { console.log(JSON.stringify([...new Set(jobs)].sort((a, b) => rank(a) - rank(b)))); process.exit(0); } // only the names, for GitHub
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5290, hmr: false } }); await server.listen(); const url = server.resolvedUrls.local[0].replace(/\/$/, ''); const whole = jobs.some((n) => n.startsWith('built:')) ? await built() : null;
const run = (job) => new Promise((done) => {
  const packed = job.startsWith('built:'), [own, part] = job.replace(/^built:/, '').split(':'), far = own === 'far', name = job.replaceAll(':', '-'), log = path.join(OUT, name + '.txt'), t0 = Date.now();
  const args = far ? ['tools/qa/far.mjs', part, '--out', path.join(OUT, name)] : part ? [`tools/qa/${own}.mjs`, part, ...(own === 'sangar' || own === 'title' ? ['--out', path.join(OUT, name)] : [])] : ['tools/qa/missions.mjs', own, '--size', '1200x750', '--out', path.join(OUT, name)];
  const c = spawn('node', args, { cwd: ROOT, env: { ...process.env, URL_BASE: packed ? whole.url : url }, stdio: ['ignore', fs.openSync(log, 'w'), fs.openSync(log, 'a')] });
  c.on('exit', () => { const s = fs.readFileSync(log, 'utf8'), ok = /ALL PASS/.test(s); if (!ok) bad.push(job); console.log(ok ? 'PASS  ' : 'FAILED', job, Math.round((Date.now() - t0) / 1000) + ' s'); if (!ok) console.log(s.split('\n').filter((l) => /FAIL|Error|STOPPED/.test(l)).slice(0, 4).map((l) => '         ' + l.slice(0, 200)).join('\n')); done(); });
});
const lane = async () => { while (jobs.length) await run(jobs.shift()); }; await Promise.all(totalmem() < 20e9 ? [lane()] : [lane(), lane()]); await server.close(); await whole?.close();
console.log(bad.length ? 'FAILED: ' + bad.join(', ') : 'ALL PASS'); process.exit(bad.length ? 1 : 0);
