// Pictures of shop fronts in a city of tiles, without the game: node tools/qa/fronts.mjs <outdir> [--city=kabul] [--night] [--lod=1] [--atlas] [what ...]
//   what: a business by its board ("Kabul Serena Hotel"), a kind and how many (cafe:4), a gate (gate:market:2), a spot (at:120,-340), or a view (cam:x,y,z,x,y,z[,angle] in the city's metres). --row looks along the row instead of straight on; --far=20 metres away.
import fs from 'fs'; import path from 'path'; import { createServer } from 'vite'; import { launch } from './browser.mjs'; import { open, ROOT } from '../geo/city/lay.mjs';
const args = process.argv.slice(2), opt = (n, d) => { const a = args.find((q) => q.startsWith(`--${n}`)); return a ? (a.split('=')[1] ?? true) : d; }, [out = 'work/fronts/out', ...want] = args.filter((a) => !a.startsWith('--')), id = opt('city', 'kabul'), LOD = +opt('lod', 0), row = opt('row', false), far = +opt('far', row ? 9 : 7), night = !!opt('night', false), work = path.join(ROOT, 'work/fronts'); fs.mkdirSync(work, { recursive: true }); fs.mkdirSync(out, { recursive: true });
const g = await open(id), { MB } = await g.load('world/town/mb.ts'), { build } = await g.load('world/town/build.ts'), { NC } = await g.load('world/town/layout.ts'), m = new MB(), shots = [];
/* one tile after the other until every wish is met */ const wish = want.flatMap((w) => { const k = w.match(/^((?:gate:)?[a-z]+):(\d+)$/); return k ? [{ kind: k[1], n: +k[2] }] : w.startsWith('cam:') ? [{ cam: w.slice(4).split(',').map(Number), n: 1 }] : w.startsWith('at:') ? [{ at: w.slice(3).split(',').map(Number), n: 1 }] : [{ name: w, n: 1 }]; });
for (const [i, k] of g.tiles) {
  if (!wish.some((w) => w.n)) break; if (wish.every((w) => !w.n || (w.cam ? Math.abs(w.cam[0] - i * 1024 + 1536) > 512 || Math.abs(w.cam[2] - k * 1024 + 1536) > 512 : w.at ? Math.abs(w.at[0] - i * 1024 + 1536) > 512 || Math.abs(w.at[1] - k * 1024 + 1536) > 512 : false))) continue; /* a spot needs its own tile only */ const { T, own, X, Z } = await g.tile(i, k), all = [...own].flatMap((H) => (H.shops ?? []).flatMap((s) => s.bays)).filter((u) => u.biz);
  for (const w of wish) for (let per = 0; w.n && per < 2; per++) {
    if (w.cam) { if (Math.abs(w.cam[0] - X) > 512 || Math.abs(w.cam[2] - Z) > 512) break; w.n--; shoot(T, X, Z, w.cam[0] - X, w.cam[2] - Z, w.cam.map((v, q) => (q % 3 === 0 && q < 6 ? v - X : q % 3 === 2 ? v - Z : v)), 'view'); break; }
    const near = w.at && Math.abs(w.at[0] - X) < 512 && Math.abs(w.at[1] - Z) < 512, ok = near ? [...all].sort((a, b) => Math.hypot(a.x + X - w.at[0], a.z + Z - w.at[1]) - Math.hypot(b.x + X - w.at[0], b.z + Z - w.at[1])).slice(0, 1) : w.at ? [] : all.filter((u) => (w.name ? u.biz.name === w.name : w.kind.startsWith('gate:') ? u.biz.gate === w.kind.slice(5) : u.biz.kind === w.kind)), u = ok[Math.floor(((per * 0.618 + i * 0.37 + k * 0.71 + 9) % 1) * ok.length)]; if (!u) break; w.n--;
    const cx = u.x + (u.ax * u.w) / 2, cz = u.z + (u.az * u.w) / 2, nx = -u.az, nz = u.ax, y = u.fy + 1.6, cam = row ? [cx + nx * far * 0.55 - u.ax * far, y, cz + nz * far * 0.55 - u.az * far, cx + u.ax * 2, y + 0.4, cz + u.az * 2, 62] : [cx + nx * far, y, cz + nz * far, cx, y + 0.55, cz, 60];
    shoot(T, X, Z, cx, cz, cam, `${u.biz.name} | ${u.biz.kind} ${u.biz.gate ?? ''} | ${u.trade} ${u.open ? 'open' : 'closed'} w ${u.w.toFixed(1)} step ${u.biz.step.toFixed(1)} awn ${u.awn} | ${Math.round(cx + X)},${Math.round(cz + Z)}`);
  }
}
function shoot(T, X, Z, cx, cz, cam, say) {
    const name = `s${shots.length}`, file = `${process.pid}_${name}`, parts = [], bin = []; let o = 0; const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; bin.push(b, Buffer.alloc(pad)); const r = [o, a.length]; o += b.length + pad; return r; };
    const cells = [...T.out.cells.keys()].map((q) => [q % NC, (q / NC) | 0]).filter(([a, b]) => { const n = NC / 2; return Math.max(0, Math.abs((a - n + 0.5) * 64 - cx) - 64 / 2, Math.abs((b - n + 0.5) * 64 - cz) - 64 / 2) < 34; });
    let tri = 0; for (const [a, b] of cells) { const { g: q } = build(m, T, LOD, a, b, 1); if (!q) continue; tri += q.i.length / 3; parts.push({ lod: LOD, box: q.box, at: Object.fromEntries(['p', 'n', 'uv', 'c', 'd', 'e', 'i'].map((f) => [f, put(q[f])])) }); }
    const n = 65, s = 2, x0 = cx - n, z0 = cz - n, h = new Float32Array(n * n); for (let q = 0; q < n * n; q++) h[q] = T.height(x0 + (q % n) * s, z0 + ((q / n) | 0) * s);
    fs.writeFileSync(`${work}/${file}.json`, JSON.stringify({ parts, land: { n, s, x: x0, z: z0, at: put(h) } })); fs.writeFileSync(`${work}/${file}.bin`, Buffer.concat(bin));
    shots.push({ name, file, cam, say: `${say} | ${tri} triangles | cam ${[cam[0] + X, 1.8, cam[2] + Z, cam[3] + X, 2.3, cam[5] + Z].map((v) => +v.toFixed(1))}` });
}
await g.close(); for (const w of wish) if (w.n) console.log('NOT FOUND', w);
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5400 + Math.floor(Math.random() * 90), hmr: false } }); await srv.listen(); const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 960, height: 600 } }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (q) => { if (['error', 'warning'].includes(q.type()) && !/ReadPixels|404|GPU stall/.test(q.text())) console.log(q.text().slice(0, 900)); });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/fronts.html?qa&city=${id}`); await p.waitForFunction('document.title === "ready"', null, { timeout: 180000 }); const save = (f, d) => fs.writeFileSync(path.join(out, f), Buffer.from(d.split(',')[1], 'base64'));
  if (opt('atlas', false)) save('atlas.jpg', await p.evaluate(() => __atlas()));
  for (const s of shots) { await p.evaluate((n) => __load(n), s.file); save(`${s.name}${night ? 'n' : ''}.jpg`, await p.evaluate(([c, n]) => __pic(c, 960, 600, n), [s.cam, night])); console.log(s.name, s.say); }
} finally { for (const s of shots) for (const e of ["json", "bin"]) fs.rmSync(`${work}/${s.file}.${e}`, { force: true }); await b.close(); await srv.close(); process.exit(0); }
