// How the start feels on a real computer, in numbers: the menu while the world builds behind it, the seconds until one can play, a second visit, the first minute of free play.
// node tools/qa/start-feel.mjs [--dist dist] [--short]   on a computer with a graphics chip and a built game (npm run build); about 6 minutes. In the cloud it only proves that the script runs.
// Each visit has a browser of its own that keeps its files on disk, as a player's does:
//   plain        as a player gets it. He presses Play at once, then stands in free play for 90 s: the first 45 s, when guns and rarer cars arrive, against the last 30 s, when nothing arrives.
//   bare (twice) ?ahead=0&keep=0: nothing is fetched ahead and nothing kept. What those two cost the menu.
//   plain        once more, without Play: the order plain, bare, bare, plain evens out the warming of the chip.
//   again        the second visit of the first browser.
//   line         20 Mbit/s, held by the server in here so that helper threads count too: plain against ?ahead=0.
// "long frames" are what a hand on the menu feels: the page could not answer for that long.
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { lasting } from './browser.mjs';
const av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  DIST = path.resolve(opt('--dist', 'dist')),
  SHORT = av.includes('--short'),
  LINE = 2.5e6 /* bytes a second */,
  TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', webp: 'image/webp', avif: 'image/avif', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', glb: 'model/gltf-binary', m4a: 'audio/mp4' };
if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error(`${DIST} holds no built game`);
let rate = 0,
  sent = 0,
  free = 0,
  last = Date.now(),
  turn = Promise.resolve();
/** One line for all connections: each piece waits for its share. */
const take = (n) =>
  (turn = turn.then(async () => {
    for (;;) {
      const now = Date.now();
      free = Math.min(rate / 4, free + ((now - last) / 1000) * rate);
      last = now;
      if (free >= n) return void (free -= n);
      await new Promise((f) => setTimeout(f, Math.ceil(((n - free) / rate) * 1000)));
    }
  }));
const server = http.createServer(async (rq, r) => {
  const file = path.join(DIST, decodeURIComponent(new URL(rq.url, 'http://x').pathname).replace(/\/$/, '/index.html')),
    s = file.startsWith(DIST) ? fs.statSync(file, { throwIfNoEntry: false }) : null;
  if (!s?.isFile()) return r.writeHead(404).end();
  const tag = `"${s.size}-${Math.round(s.mtimeMs)}"`,
    head = { 'Content-Type': TYPE[path.extname(file).slice(1)] ?? 'application/octet-stream', ETag: tag, 'Cache-Control': 'no-cache' };
  if (rq.headers['if-none-match'] === tag) return r.writeHead(304, head).end();
  sent += s.size;
  r.writeHead(200, { ...head, 'Content-Length': s.size });
  if (!rate) return fs.createReadStream(file).pipe(r);
  const b = fs.readFileSync(file);
  for (let i = 0; i < b.length && !r.destroyed; i += 32768) {
    const part = b.subarray(i, i + 32768);
    await take(part.length);
    if (!r.write(part)) await new Promise((f) => r.once('drain', f));
  }
  r.end();
});
await new Promise((f) => server.listen(0, 'localhost', f));
const url = `http://localhost:${server.address().port}/`,
  /** every frame of the page with its time, and the moment the menu can be pressed */ REC = `(() => { performance.setResourceTimingBufferSize(4000); const f = (window.__f = []); let was = performance.now(); const tick = () => { const t = performance.now(); f.push(t, t - was); was = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    const look = setInterval(() => { if (document.querySelector('[data-id=play]')) { window.__menu = performance.now(); clearInterval(look); } }, 10); })()`,
  dirs = [],
  fresh = () => (dirs.push(fs.mkdtempSync(path.join(os.tmpdir(), 'bamyan-start-'))), dirs.at(-1)),
  s1 = (ms) => (ms / 1000).toFixed(1) + ' s',
  /** What the frames between two moments were like. */ frames = (f, from, to) => {
    const d = [];
    let lost = 0;
    for (let i = 0; i < f.length; i += 2) if (f[i] > from && f[i] <= to) d.push([f[i + 1], f[i]]);
    for (const [x] of d) lost += Math.max(0, x - 34);
    const by = d.map((x) => x[0]).sort((a, b) => a - b),
      at = (q) => Math.round(by[Math.min(by.length - 1, Math.floor(by.length * q))] ?? 0);
    return { n: d.length, mid: at(0.5), p95: at(0.95), p99: at(0.99), worst: Math.round(by.at(-1) ?? 0), over50: by.filter((x) => x > 50).length, over100: by.filter((x) => x > 100).length, over250: by.filter((x) => x > 250).length, lost: Math.round(lost), top: d.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([x, t]) => `${Math.round(x)} ms at ${s1(t - from)}`) };
  },
  say = (k) => `${k.n} frames, middle ${k.mid} ms, 95th ${k.p95}, 99th ${k.p99}, longest ${k.worst} ms; over 50 ms: ${k.over50}, over 100: ${k.over100}, over 250: ${k.over250}; ${s1(k.lost)} lost to long frames`;
async function visit(name, query, { dir = fresh(), play = 0, bps = 0 } = {}) {
  rate = bps;
  sent = 0;
  const c = await lasting(dir),
    p = c.pages()[0] ?? (await c.newPage()),
    errs = [];
  try {
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
    await p.setViewportSize({ width: 1600, height: 900 });
    await p.addInitScript(REC);
    await p.goto(url + query, { waitUntil: 'commit' });
    await p.waitForFunction('window.__menu', null, { timeout: 120000, polling: 20 });
    if (play) await p.evaluate(() => document.querySelector('[data-id=play]').click());
    await p.waitForFunction('window.__ready', null, { timeout: 600000, polling: 20 });
    const a = await p.evaluate(() => ({ menu: window.__menu, ready: performance.now(), f: window.__f.slice(), kept: window.__got?.kept ?? 0 })),
      over = sent;
    console.log(`${name}: menu after ${s1(a.menu)}, the world stands after ${s1(a.ready)}; ${(over / 1e6).toFixed(1)} MB over the line, ${(a.kept / 1e6).toFixed(1)} MB from what the game kept`);
    console.log(`  menu until the world stands: ${say(frames(a.f, a.menu, a.ready))}`);
    console.log(`    longest: ${frames(a.f, a.menu, a.ready).top.join(', ')}`);
    if (play) {
      for (let i = 0; i < 600 && !(await p.evaluate(() => window.__game?.started === true)); i++) {
        await p.evaluate(() => document.querySelector('#hold [data-id=start]')?.click());
        await p.waitForTimeout(100);
      }
      await p.waitForFunction(() => window.__game.started && !document.querySelector('.b-fade.on'), null, { timeout: 120000, polling: 50 });
      const t1 = await p.evaluate(() => performance.now());
      let drained = 0;
      void p.waitForFunction('window.__drained', null, { timeout: 0, polling: 100 }).then(async () => (drained = await p.evaluate(() => performance.now())), () => {});
      await p.waitForTimeout(play * 1000);
      const b = await p.evaluate(() => ({ f: window.__f.slice(), came: performance.getEntriesByType('resource').filter((e) => /guns\/guns|arms\/|vehicles\/(wagon|jeep|jingle|hatch|canter)\.glb/.test(e.name)).map((e) => [e.name.split('/').slice(-2).join('/'), e.responseEnd]) })),
        half = (play * 1000) / 2;
      console.log(`  he can see and move ${s1(t1)} after the page opened (${s1(t1 - a.ready)} after the world stood); everything that comes after the title was there ${drained ? s1(drained - t1) + ' after that' : 'not within the time'}`);
      console.log(`  free play, first ${Math.round(half / 1000)} s: ${say(frames(b.f, t1, t1 + half))}`);
      console.log(`    longest: ${frames(b.f, t1, t1 + half).top.join(', ')}`);
      console.log(`  free play, last ${Math.round(play / 3)} s:  ${say(frames(b.f, t1 + (play * 2000) / 3, t1 + play * 1000))}`);
      console.log(`    files after the title, seconds after he could move: ${b.came.map(([n, t]) => `${n} ${((t - t1) / 1000).toFixed(1)}`).join(', ')}`);
    } else await p.waitForTimeout(1500);
    if (errs.length) console.log('  ERRORS in the page: ' + [...new Set(errs)].join(' | '));
    return { dir, ready: a.ready };
  } finally {
    await c.close();
  }
}
try {
  const PLAY = SHORT ? 12 : 90,
    first = await visit('plain, with Play', '', { play: PLAY });
  const bare = [(await visit('bare', '?ahead=0&keep=0')).ready, (await visit('bare', '?ahead=0&keep=0')).ready],
    plain = [first.ready, (await visit('plain', '')).ready];
  console.log(`the world stands: plain ${plain.map(s1).join(' and ')}, bare ${bare.map(s1).join(' and ')}`);
  await visit('again, second visit', '', { dir: first.dir });
  if (!SHORT) {
    const a = await visit('line of 20 Mbit/s, plain', '', { bps: LINE }),
      b = await visit('line of 20 Mbit/s, nothing fetched ahead', '?ahead=0', { bps: LINE });
    console.log(`at 20 Mbit/s the world stands after ${s1(a.ready)} with fetching ahead, ${s1(b.ready)} without`);
  }
} finally {
  server.close();
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
}
