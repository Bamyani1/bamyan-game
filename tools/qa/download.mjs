// What a newcomer has to download before he can play, in each city of the menu, and what comes in the first minutes after: MB by kind, the largest files, and whether tools/pack/first.json (the list the page fetches ahead and the loading screen counts against) still says what the game does.
// node tools/qa/download.mjs [--url http://localhost:5329/] [--write] [--top 20] [--city bamyan,kabul] [--after 240]   Without --url it builds first. --write renews first.json (it loads every city for that), then build again.
// Counted is what the game asks for (`__got.asked`), in its order: what the page only fetched ahead is not the game's wish.
import fs from 'fs';
import path from 'path';
import { launch } from './browser.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  LIST = path.join(ROOT, 'tools/pack/first.json'),
  was = JSON.parse(fs.readFileSync(LIST, 'utf8')),
  write = av.includes('--write'),
  cities = write ? Object.keys(was) : opt('--city', 'bamyan,kabul').split(','),
  mb = (n) => (n / 1e6).toFixed(1);
let url = opt('--url'),
  server = null;
if (!url) {
  const { build, preview } = await import('vite'),
    dist = path.join(ROOT, 'work/download/dist');
  await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
  server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: dist }, preview: { port: 5329, host: 'localhost' } });
  url = server.resolvedUrls.local[0];
}
const b = await launch(),
  now = {},
  short = (u) => decodeURIComponent(new URL(u, url).pathname).replace(new URL(url).pathname, ''),
  stem = (n) => path.basename(n).replace(/-[\w-]{8}(\.\w+)$/, '$1'),
  /** every file once, in the order of the game */ once = (...lists) => [...new Set(lists.flat().map(short))],
  /** as the list keeps them: pictures in assets/shared belong to their models (tools/pack), the physics to the code */ tidy = (...lists) => once(...lists).filter((n) => !/shared\/|\.wasm$/.test(n)),
  sizes = new Map(),
  size = async (n) => {
    if (!sizes.has(n)) sizes.set(n, +((await fetch(new URL(n, url), { method: 'HEAD' })).headers.get('content-length') ?? 0));
    return sizes.get(n);
  },
  sum = async (a) => {
    let s = 0;
    for (const n of a) s += await size(n);
    return s;
  };
let bad = 0;
/** In the page: what it has asked for up to now. */
const seen = () => ({
  asked: [...window.__got.asked],
  far: [...window.__got.far],
  early: window.__got.early,
  files: [...window.__got.files],
  code: performance.getEntriesByType('resource').filter((e) => /\.js($|\?)/.test(e.name)).map((e) => [e.name, e.decodedBodySize]),
  told: document.getElementById('load-num')?.textContent,
  need: document.getElementById('load')?.dataset.bytes,
  secs: performance.now() / 1000,
});
try {
  for (const city of cities) {
    const c = await b.newContext({ viewport: { width: 640, height: 360 } }),
      p = await c.newPage();
    p.on('pageerror', (e) => (bad++, console.log('ERR', e.message)));
    p.on('console', (m) => {
      if (/missing/.test(m.text()) && !/^clip missing/.test(m.text())) (bad++, console.log(m.text().slice(0, 200)));
    });
    await p.addInitScript(`performance.setResourceTimingBufferSize(3000); Object.defineProperty(window, '__ready', { get: () => window.__at, set: () => { window.__at ??= (${seen})(); } });`);
    /* Bamyan is in the whole game only (src/core/edition.ts) */ await p.goto(new URL(city === 'bamyan' ? '?all&city=bamyan' : '?city=' + city, url).href);
    await p.waitForFunction('window.__ready', null, { timeout: 420000, polling: 500 });
    const r = await p.evaluate('window.__ready'),
      late = await p.waitForFunction('window.__drained', null, { timeout: +opt('--after', 240) * 1000, polling: 1000 }).then(() => true, () => false),
      e = await p.evaluate(seen);
    await c.close();
    const all = once(r.asked, r.far),
      stand = tidy(r.asked),
      far = tidy(r.far).filter((n) => !stand.includes(n)),
      play = tidy(e.asked, e.far).filter((n) => !stand.includes(n) && !far.includes(n)),
      code = [...new Set([...r.code.map(([n]) => n), ...all.filter((n) => n.endsWith('.wasm'))].map(stem))].sort(),
      bytes = (await sum(all)) + r.code.reduce((n, [, s]) => n + s, 0),
      need = +(JSON.parse(r.need ?? '{}')[city] ?? 0);
    now[city] = { stand, far, play, code };
    console.log(`${city}, before play: ${mb(bytes)} MB in ${all.length + r.code.length} files, ${Math.round((bytes * 8) / 20e6)} s at 20 Mbit/s, of that ${mb(await sum(far))} MB by helpers; ready after ${r.secs.toFixed(0)} s here; ${r.early} of the page's ${r.asked.length} asks were fetched ahead; the loading screen counts to ${mb(need)} MB and said last: ${r.told}`);
    const kinds = {},
      one = [];
    for (const n of all) {
      const s = await size(n),
        k = n.startsWith('data') ? 'data' : n.split('/').length > 2 ? n.split('/')[1] : 'code';
      kinds[k] = (kinds[k] ?? 0) + s;
      one.push([s, n]);
    }
    for (const [n, s] of r.code) {
      kinds.code = (kinds.code ?? 0) + s;
      one.push([s, short(n)]);
    }
    console.log(Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, s]) => `${k} ${mb(s)}`).join(', '));
    for (const [s, n] of one.sort((a, b) => b[0] - a[0]).slice(0, +opt('--top', 20))) console.log(`${(s / 1e6).toFixed(2).padStart(6)} ${n}`);
    console.log(`${city}, in the first minutes after: ${mb(await sum(play))} MB in ${play.length} files${late ? '' : ' (not all of it had come when the waiting ended)'}`);
    /* fetched ahead by the list, but the game did not ask for it before play: bytes a newcomer waits for in vain */ const vain = tidy(r.files).filter((n) => !stand.includes(n) && !far.includes(n));
    const done = r.files.map(short),
      twice = [...new Set(done.filter((n, i) => done.indexOf(n) !== i))];
    if (twice.length) console.log(`fetched more than once before play: ${mb(await sum(twice))} MB, ${twice.slice(0, 12).join(' ')}${twice.length > 12 ? ' ...' : ''}`);
    if (vain.length) console.log(`fetched ahead, not asked for before play: ${mb(await sum(vain))} MB, ${vain.slice(0, 12).join(' ')}${vain.length > 12 ? ' ...' : ''}`);
    const old = was[city] ?? { stand: [], far: [], play: [], code: [] };
    for (const [k, listed, is] of [['before play', [...old.stand, ...old.far], [...stand, ...far]], ['code', old.code, code]]) {
      const more = is.filter((n) => !listed.includes(n)),
        less = listed.filter((n) => !is.includes(n));
      if (more.length) console.log(`new ${k}: ${more.join(' ')}`);
      if (less.length) console.log(`no longer ${k}: ${less.join(' ')}`);
      if (!write) bad += more.length + less.length > 12;
    }
  }
  if (write) {
    fs.writeFileSync(LIST, JSON.stringify(now, null, 1).replace(/",\n\s+"/g, '", "') + '\n');
    console.log(`first.json: ${cities.map((c) => `${c} ${now[c].stand.length} before play, ${now[c].far.length} by helpers, ${now[c].play.length} after`).join('; ')}`);
  }
} finally {
  await b.close();
  await server?.close();
}
process.exit(bad ? 1 : 0);
