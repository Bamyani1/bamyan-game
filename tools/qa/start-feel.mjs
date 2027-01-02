// How the start feels on a real computer, in numbers: the menu while the world builds behind it, the seconds until one can play, a second visit, the first minute of free play.
// node tools/qa/start-feel.mjs [--dist dist] [--short] [--menu] [--url http://localhost:5199/]   on a computer with a graphics chip and a built game (npm run build); about 6 minutes. In the cloud it only proves that the script runs.
//   --menu  only the four visits plain, bare, bare, plain: what makes the menu stutter, in a minute and a half
//   --city kabul  two plain visits of another city of the built game, nothing else; with --url one
//   --url   a running game instead of the built one, one plain visit. With `npm run dev` the busy parts are named by file and function.
//   --profile  with --url: what the game's own script did inside the long frames, from the browser's profiler: by part, by the step that began it, by innermost function
//   --own   with --profile: the 40 frames with most of the game's own script, not the longest. For the cloud, where the names are right and the times are not
// Each visit has a browser of its own that keeps its files on disk, as a player's does:
//   plain        as a player gets it. He presses Play at once, then stands in free play for 90 s: the first 45 s, when guns and rarer cars arrive, against the last 30 s, when nothing arrives.
//   bare (twice) ?ahead=0&keep=0: nothing is fetched ahead and nothing kept. What those two cost the menu.
//   plain        once more, without Play: the order plain, bare, bare, plain evens out the warming of the chip.
//   again        the second visit of the first browser.
//   line         20 Mbit/s, held by the server in here so that helper threads count too: plain against ?ahead=0.
// "long frames" are what a hand on the menu feels: the page could not answer for that long. "busy with" names the script that ran in them, as the browser tells it (long animation frames).
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { lasting } from './browser.mjs';
const av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  DIST = path.resolve(opt('--dist', 'dist')),
  SHORT = av.includes('--short'),
  MENU = av.includes('--menu'),
  URL_ = opt('--url', ''),
  PROFILE = av.includes('--profile'),
  CITY = opt('--city', ''),
  OWN = av.includes('--own'),
  LINE = 2.5e6 /* bytes a second */,
  TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', webp: 'image/webp', avif: 'image/avif', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', glb: 'model/gltf-binary', m4a: 'audio/mp4' };
if (!URL_ && !fs.existsSync(path.join(DIST, 'index.html'))) throw new Error(`${DIST} holds no built game`);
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
const url = URL_ || `http://localhost:${server.address().port}/`,
  /** every frame of the page with its time, and the moment the menu can be pressed */ REC = `(() => { performance.setResourceTimingBufferSize(4000); const f = (window.__f = []); let was = performance.now(); const tick = () => { const t = performance.now(); f.push(t, t - was); was = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    const look = setInterval(() => { if (document.querySelector('[data-id=play]')) { window.__menu = performance.now(); clearInterval(look); } }, 10);
    const long = (window.__long = []); try { new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push([e.startTime, e.duration, (e.scripts ?? []).map((s) => [s.sourceURL, s.sourceFunctionName, s.invokerType, s.duration])]); }).observe({ type: 'long-animation-frame', buffered: true }); } catch {} })()`,
  /** Which scripts ran in the long frames between two moments: the ten that took most. */ busy = (long, from, to) => {
    const by = new Map();
    let all = 0;
    for (const [t, d, scripts] of long) {
      if (t < from || t > to) continue;
      all += d;
      for (const [u, fn, how, ms] of scripts) {
        const file = (u || '').replace(/[?#].*$/, '').replace(/^.*\/(src|assets|node_modules)\//, '$1/').replace(/-[\w-]{8}(\.\w+)$/, '$1') || '(the browser)',
          k = `${file} ${fn || how}`,
          o = by.get(k) ?? by.set(k, { ms: 0, n: 0, worst: 0 }).get(k);
        o.ms += ms;
        o.n++;
        o.worst = Math.max(o.worst, ms);
      }
    }
    const top = [...by].sort((a, b) => b[1].ms - a[1].ms).slice(0, 10);
    return `${long.length ? '' : '(this browser does not tell) '}${s1(all)} in long frames; ` + top.map(([k, o]) => `${k}: ${Math.round(o.ms)} ms in ${o.n}, longest ${Math.round(o.worst)}`).join('; ');
  },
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
/** Where the time of the long frames went, from a profile of the browser. `nav`: when the page began, on the profiler's clock, in ms. */
function hot(profile, nav, f, from, to) {
  const node = new Map(profile.nodes.map((n) => [n.id, n])),
    up = new Map(),
    long = [],
    tables = { part: new Map(), began: new Map(), inner: new Map() },
    each = [],
    short = (u) => u.replace(/^https?:\/\/[^/]+\//, '').replace(/[?#].*$/, '').replace(/^node_modules\/\.vite\/deps\//, ''),
    name = (c) => `${c.functionName || '(no name)'} ${short(c.url) || '(browser)'}${c.url ? ':' + (c.lineNumber + 1) : ''}`,
    add = (m, k, d) => m.set(k, (m.get(k) ?? 0) + d);
  for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id);
  for (let i = 0; i < f.length; i += 2) if (f[i + 1] > 50 && f[i] > from && f[i] <= to) long.push([f[i] - f[i + 1], f[i]]);
  let t = profile.startTime / 1000 - nav,
    k = 0,
    all = 0;
  profile.samples.forEach((id, i) => {
    const d = profile.timeDeltas[i] / 1000;
    t += d;
    while (k < long.length && long[k][1] < t) k++;
    if (k >= long.length || t < long[k][0]) return;
    const leaf = node.get(id).callFrame;
    if (leaf.functionName === '(idle)') return;
    all += d;
    add(tables.inner, name(leaf), d);
    const one = (each[k] ??= { began: new Map(), inner: new Map() });
    let deep = null,
      high = null;
    for (let n = id; n !== undefined; n = up.get(n)) {
      const c = node.get(n).callFrame;
      if (!/\/src\//.test(c.url) || /\/src\/(core\/|main\.ts)/.test(c.url)) continue;
      deep ??= c;
      high = c;
    }
    add(tables.part, deep ? short(deep.url) : leaf.url ? '(shared code: ' + short(leaf.url) + ')' : '(the browser itself)', d);
    add(tables.began, high ? name(high) : '(no part of the game)', d);
    add(one.began, high ? name(high) : '(no part of the game)', d);
    add(one.inner, name(leaf), d);
  });
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, d]) => `${k} ${Math.round(d)}`).join('; ');
  /* the game's own script in a frame, without what the graphics chip does: in the cloud, where the chip is a program, that fills the longest ones */ const own = (i) =>
    each[i] ? [...each[i].began].reduce((t, [k, d]) => t + (k.startsWith('(no part') ? 0 : d), 0) - [...each[i].inner].reduce((t, [k, d]) => t + (/readRenderTargetPixels|texSubImage|proof |WebGL/.test(k) ? d : 0), 0) : 0;
  const worst = long
    .map(([a, b], i) => ({ a, d: b - a, i, o: own(i) }))
    .sort((x, y) => (OWN ? y.o - x.o : y.d - x.d))
    .slice(0, OWN ? 40 : 14)
    .map((x) => `    ${OWN ? `own ${Math.round(x.o)} of ` : ''}${Math.round(x.d)} ms at ${s1(x.a + x.d)}: began by ${each[x.i] ? top(each[x.i].began, 4) : '(nothing seen)'} | innermost ${each[x.i] ? top(each[x.i].inner, OWN ? 6 : 4) : ''}`);
  return [`  inside the long frames the profiler saw ${s1(all)} of work, in ms:`, `    by part: ${top(tables.part, 16)}`, `    by the step that began it: ${top(tables.began, 22)}`, `    by innermost function: ${top(tables.inner, 22)}`, '  the longest frames, each with what filled it:', ...worst].join('\n');
}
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
    const cdp = PROFILE ? await c.newCDPSession(p) : null;
    if (cdp) {
      /* the profiler stays with the page only inside one site, and a page that is not there is Chrome's own, not the site's */ await p.goto(url + '@vite/client', { waitUntil: 'commit' }).catch(() => {});
      for (const m of ['Performance.enable', 'Profiler.enable']) await cdp.send(m);
      await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
      await cdp.send('Profiler.start');
    }
    await p.goto(url + query, { waitUntil: 'commit' });
    await p.waitForFunction('window.__menu', null, { timeout: 120000, polling: 20 });
    if (play) await p.evaluate(() => document.querySelector('[data-id=play]').click());
    await p.waitForFunction('window.__ready', null, { timeout: 600000, polling: 20 });
    const a = await p.evaluate(() => ({ menu: window.__menu, ready: performance.now(), f: window.__f.slice(), kept: window.__got?.kept ?? 0, long: window.__long.slice() })),
      over = sent;
    console.log(`${name}: menu after ${s1(a.menu)}, the world stands after ${s1(a.ready)}; ${(over / 1e6).toFixed(1)} MB over the line, ${(a.kept / 1e6).toFixed(1)} MB from what the game kept`);
    console.log(`  menu until the world stands: ${say(frames(a.f, a.menu, a.ready))}`);
    console.log(`    longest: ${frames(a.f, a.menu, a.ready).top.join(', ')}`);
    console.log(`    busy with: ${busy(a.long, a.menu, a.ready)}`);
    if (cdp) {
      const { profile } = await cdp.send('Profiler.stop'),
        nav = (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'NavigationStart').value * 1000;
      console.log(hot(profile, nav, a.f, a.menu, a.ready));
    }
    if (play) {
      for (let i = 0; i < 600 && !(await p.evaluate(() => window.__game?.started === true)); i++) await p.waitForTimeout(100);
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
async function all() {
  if (CITY) {
    /* a city by name is in the whole game (src/core/edition.ts); without --city the visits are those of the version that is shown */ const q = '?all&city=' + CITY,
      r = [(await visit('plain, ' + CITY, q)).ready];
    if (URL_) return;
    r.push((await visit('plain, ' + CITY, q)).ready);
    return console.log(`the world stands in ${CITY}: ${r.map(s1).join(' and ')}`);
  }
  const PLAY = SHORT ? 12 : 90,
    first = await visit(MENU || URL_ ? 'plain' : 'plain, with Play', '', { play: MENU || URL_ ? 0 : PLAY });
  if (URL_) return;
  const bare = [(await visit('bare', '?ahead=0&keep=0')).ready, (await visit('bare', '?ahead=0&keep=0')).ready],
    plain = [first.ready, (await visit('plain', '')).ready];
  console.log(`the world stands: plain ${plain.map(s1).join(' and ')}, bare ${bare.map(s1).join(' and ')}`);
  if (MENU) return;
  await visit('again, second visit', '', { dir: first.dir });
  if (SHORT) return;
  const a = await visit('line of 20 Mbit/s, plain', '', { bps: LINE }),
    b = await visit('line of 20 Mbit/s, nothing fetched ahead', '?ahead=0', { bps: LINE });
  console.log(`at 20 Mbit/s the world stands after ${s1(a.ready)} with fetching ahead, ${s1(b.ready)} without`);
}
try {
  await all();
} finally {
  server.close();
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true });
}
