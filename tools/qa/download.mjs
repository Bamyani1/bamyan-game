// What a newcomer has to download before he can play, in each city of the menu: MB by kind, the largest files, and whether tools/pack/first.json (what the loading screen counts against) still says the same.
// node tools/qa/download.mjs [--url http://localhost:5329/] [--write] [--top 20] [--city bamyan,kabul]   Without --url it builds first. --write renews first.json (it loads every city for that), then build again.
import fs from 'fs'; import path from 'path'; import { launch } from './browser.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'), av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf(k); return i < 0 ? d : av[i + 1]; }, LIST = path.join(ROOT, 'tools/pack/first.json'), was = JSON.parse(fs.readFileSync(LIST, 'utf8'));
const write = av.includes('--write'), cities = write ? Object.keys(was).filter((c) => c !== 'shared') : opt('--city', 'bamyan,kabul').split(',');
let url = opt('--url'), server = null; if (!url) { const { build, preview } = await import('vite'), dist = path.join(ROOT, 'work/download/dist'); await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } }); server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: dist }, preview: { port: 5329, host: 'localhost' } }); url = server.resolvedUrls.local[0]; }
const b = await launch(), now = {}; let bad = 0;
const short = (u) => decodeURIComponent(new URL(u, url).pathname).replace(new URL(url).pathname, ''), stem = (n) => path.basename(n).replace(/-[\w-]{8}(\.\w+)$/, '$1');
try {
  for (const city of cities) {
    const c = await b.newContext({ viewport: { width: 640, height: 360 } }), p = await c.newPage(); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); }); p.on('console', (m) => { if (/missing/.test(m.text()) && !/^clip missing/.test(m.text())) { bad++; console.log(m.text().slice(0, 200)); } });
    await p.addInitScript(() => { performance.setResourceTimingBufferSize(3000); Object.defineProperty(window, '__ready', { get: () => window.__at, set: () => { window.__at ??= { files: [...__got.files], bytes: __got.bytes, code: performance.getEntriesByType('resource').filter((e) => /\.js($|\?)/.test(e.name)).map((e) => [e.name, e.decodedBodySize]), told: document.getElementById('load-num')?.textContent, need: document.getElementById('load').dataset.bytes, secs: performance.now() / 1000 }; } }); });
    await p.goto(new URL(city === 'bamyan' ? '' : '?city=' + city, url).href); await p.waitForFunction('window.__ready', null, { timeout: 420000, polling: 500 }); const r = await p.evaluate('window.__ready'); await c.close();
    const names = [...new Set(r.files.map(short))].sort(), all = r.bytes + r.code.reduce((n, [, s]) => n + s, 0), need = +(JSON.parse(r.need ?? '{}')[city] ?? 0);
    now[city] = { files: names.filter((n) => !/shared\/|\.wasm$/.test(n)), code: [...new Set([...r.code.map(([n]) => n), ...names.filter((n) => n.endsWith('.wasm'))].map(stem))].sort() };
    console.log(`${city}, before play: ${(all / 1e6).toFixed(1)} MB in ${names.length + r.code.length} files, ${Math.round((all * 8) / 20e6)} s at 20 Mbit/s; the loading screen counts to ${(need / 1e6).toFixed(1)} MB and said last: ${r.told}`);
    const kinds = {}, one = []; for (const n of names) { const h = await fetch(new URL(n, url), { method: 'HEAD' }), s = +(h.headers.get('content-length') ?? 0), k = n.startsWith('data') ? 'data' : (n.split('/').length > 2 ? n.split('/')[1] : 'code'); kinds[k] = (kinds[k] ?? 0) + s; one.push([s, n]); } for (const [n, s] of r.code) { kinds.code = (kinds.code ?? 0) + s; one.push([s, short(n)]); }
    console.log(Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, s]) => `${k} ${(s / 1e6).toFixed(1)}`).join(', ')); for (const [s, n] of one.sort((a, b) => b[0] - a[0]).slice(0, +opt('--top', 20))) console.log(`${(s / 1e6).toFixed(2).padStart(6)} ${n}`);
    for (const k of ['files', 'code']) { const listed = [...was.shared[k], ...(was[city]?.[k] ?? [])], more = now[city][k].filter((n) => !listed.includes(n)), less = listed.filter((n) => !now[city][k].includes(n)); if (more.length) console.log(`new before play: ${more.join(' ')}`); if (less.length) console.log(`no longer before play: ${less.join(' ')}`); if (!write) bad += more.length + less.length > 12; }
  }
  if (write) { /* what every city fetched is shared; the rest is its own */
    const out = { shared: {} }; for (const k of ['files', 'code']) { out.shared[k] = now[cities[0]][k].filter((n) => cities.every((c) => now[c][k].includes(n))); for (const c of cities) (out[c] ??= {})[k] = now[c][k].filter((n) => !out.shared[k].includes(n)); }
    fs.writeFileSync(LIST, JSON.stringify(out, null, 1).replace(/",\n\s+"/g, '", "') + '\n'); console.log(`first.json: ${out.shared.files.length} files for all, ${cities.map((c) => `${out[c].files.length} for ${c}`).join(', ')}`);
  }
} finally { await b.close(); await server?.close(); }
process.exit(bad ? 1 : 0);
