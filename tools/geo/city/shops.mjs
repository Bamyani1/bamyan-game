// Finds the wall of every business of a city and writes src/city/<city>/shops.json, which the game reads (src/world/town/street/commerce.ts).
//   node tools/geo/city/shops.mjs [kabul]     after a change of <city>_business.csv, <city>_trades.json, the houses or the roads; half a minute on 4 cores
// In: tools/geo/cities/<city>_business.csv (business.py), <city>_trades.json and, if there is one, <city>_majors.json (colours of the big companies' boards). The map gives a spot within some 20 m, so each business goes to the nearest front that faces a road: shops to the rows of shops, schools and hospitals to big houses, "upstairs" to houses with floors above. Only a big place takes its name along (column "show"); a small shop is a trade at a spot.
import fs from 'fs'; import path from 'path'; import os from 'os'; import { fork } from 'child_process'; import { open, ROOT } from './lay.mjs';
const id = process.argv[2] ?? 'kabul', OUT = path.join(ROOT, `src/city/${id}/shops.json`), JOBS = Math.min(4, os.availableParallelism()), SIZES = ['shop', 'wide', 'up', 'house', 'market', 'mall'];
if (process.env.PART) await part(+process.env.PART); else await main();

/** All walls on a road, tile by tile: x, z of the first corner, direction, length, what stands there. */
async function part(n) {
  const g = await open(id, (c) => (c.commerce = { ...(c.commerce ?? { kinds: [], mix: [[0, 1]], rings: [], roads: {} }), at: [], kinds: ['shop'], mix: [[0, 1]], rings: [], roads: {} })), { Town } = g, walls = [];
  for (const [i, k] of g.tiles.filter((_, q) => q % JOBS === n - 1)) {
    const { T, own, X, Z } = await g.tile(i, k), roads = T.m.j.roads;
    T.houses.forEach((H, h) => {
      if (!own.has(H) || ['ruined', 'mosque', 'construction'].includes(H.k) || H.shed) return;
      const p = H.p, c = p.length / 2;
      for (let e = 0; e < c; e++) {
        const q = (e + 1) % c, dx = p[q * 2] - p[e * 2], dz = p[q * 2 + 1] - p[e * 2 + 1], l = Math.hypot(dx, dz); if (l < 3) continue;
        const f = { x: p[e * 2], z: p[e * 2 + 1], ax: dx / l, az: dz / l }; let road = '', cls = '';
        const way = (a) => { for (let d = 0.6; d < 26; d += 0.7) { const [x, z] = Town.pt(f, l * a, d), o = T.houseAt(x, z); if (o >= 0 && (o !== h || d > 1)) return 0; const E = T.edge(x, z); if (E.d < 0.2) { road ||= roads[E.id]?.en ?? ''; cls ||= roads[E.id]?.cls ?? ''; return d; } } return 0; };
        const room = Math.min(way(0.2), way(0.5), way(0.8)); if (!room) continue;
        const bays = (H.shops ?? []).filter((s) => s.e === e).flatMap((s) => s.bays.map((u) => (u.x - f.x) * f.ax + (u.z - f.z) * f.az + u.w / 2));
        walls.push({ id: `${i},${k},${h}`, x: f.x + X, z: f.z + Z, ax: f.ax, az: f.az, l, bays, h: H.h, k: H.k, t: H.t, room, road, main: /primary|secondary|tertiary|trunk/.test(cls), area: T.area(H) });
      }
    });
  }
  process.send(walls, () => process.exit(0));
}
function csv(f) {
  const rows = []; for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l.trim()) rows.push([...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, '').replace(/""/g, '"')));
  const [head, ...rest] = rows; return rest.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
async function main() {
  const walls = (await Promise.all(Array.from({ length: JOBS }, (_, n) => new Promise((ok, no) => { const c = fork(import.meta.filename, [id], { env: { ...process.env, PART: String(n + 1) } }); let got; c.on('message', (m) => (got = m)); c.on('exit', (e) => (got ? ok(got) : no(new Error('part ' + n + ' ended with ' + e)))); })))).flat();
  const list = csv(path.join(ROOT, `tools/geo/cities/${id}_business.csv`)), trades = JSON.parse(fs.readFileSync(path.join(ROOT, `tools/geo/cities/${id}_trades.json`), 'utf8')), { frame } = JSON.parse(fs.readFileSync(path.join(ROOT, `public/data/${id}/valley.json`), 'utf8'));
  const big = path.join(ROOT, `tools/geo/cities/${id}_majors.json`), majors = fs.existsSync(big) ? JSON.parse(fs.readFileSync(big, 'utf8')).majors : [], brands = majors.filter((m) => m.ground || m.line != null);
  const grid = new Map(), key = (x, z) => `${Math.floor(x / 64)},${Math.floor(z / 64)}`; for (const w of walls) { const k = key(w.x + (w.ax * w.l) / 2, w.z + (w.az * w.l) / 2); grid.get(k)?.push(w) ?? grid.set(k, [w]); w.used = w.bays.map(() => false); w.up = []; w.on = []; }
  const around = (x, z) => { const o = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) o.push(...(grid.get(key(x + a * 64, z + b * 64)) ?? [])); return o; }, near = (w, x, z) => { const a = Math.max(0, Math.min(w.l, (x - w.x) * w.ax + (z - w.z) * w.az)); return [Math.hypot(w.x + w.ax * a - x, w.z + w.az * a - z), a]; };
  const sizeOf = (r) => ({ shop: 0, stall: 0, wide: 1, upstairs: 2, market: 4 })[r.size] ?? (r.kind === 'mall' ? 5 : 3), kinds = [], kind = (k) => { let i = kinds.indexOf(k); if (i < 0) i = kinds.push(k) - 1; return i; }, words = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), at = [], moved = [], lost = [], how = {}, tail = (r) => { const d = r.show !== 'trade' ? r.dari : '', b = brands.findIndex((m) => m.id === r.major); return b >= 0 ? [d, b] : d ? [d] : []; };
  /* a fuel station with a roof and pumps of its own (src/city/<city>/fuel.ts) needs no wall */ const built = fs.existsSync(path.join(ROOT, `src/city/${id}/fuel.ts`)) ? [...fs.readFileSync(path.join(ROOT, `src/city/${id}/fuel.ts`), 'utf8').matchAll(/\[(-?[\d.]+), (-?[\d.]+), [\d.]+, [\d.]+, -?[\d.]+[,\]]/g)].map((m) => [+m[1], +m[2]]) : [];
  const order = list.map((r, i) => ({ r, i, x: +r.x, z: +r.z, s: sizeOf(r) })).filter((q) => q.r.kind !== 'fuel' || !built.some(([x, z]) => Math.hypot(x - q.x, z - q.z) < 30)).sort((a, b) => [2, 1, 3, 0, 0, 0][a.s] - [2, 1, 3, 0, 0, 0][b.s] || a.i - b.i);
  for (const { r, x, z, s } of order) {
    let best = null; const name = words(r.street);
    for (const w of around(x, z)) {
      const [d, a] = near(w, x, z); if (d > 75) continue; const like = name && words(w.road) === name ? -8 : 0, main = w.main ? 0 : 3; let c = d + like + main, spot = a, bay = -1, as = '';
      if (s === 2) { if (w.h < 5 || w.up.length > 3) continue; c += (w.bays.length ? 0 : 6) + w.up.length * 3; spot = Math.max(1.5, Math.min(w.l - 1.5, a)); as = 'upstairs'; }
      else if (s === 3) { if (w.on.length || w.area < 60 || w.l < 5) continue; c += (w.k === 'mud' ? 14 : 0) - Math.min(14, Math.sqrt(w.area) / 2); spot = w.l / 2; as = 'house'; }
      else { let m = 1e9; w.bays.forEach((b, i) => { if (!w.used[i] && Math.abs(b - a) < m) { m = Math.abs(b - a); bay = i; } }); if (bay >= 0) { spot = w.bays[bay]; const X = w.x + w.ax * spot, Z = w.z + w.az * spot; c = Math.hypot(X - x, Z - z) + like + main; as = 'row'; if (s && w.bays.length < 2) c += 10; } else { if (w.k === 'mud' || w.on.length || w.bays.length || w.room < 1.3 || w.l < 3.4) continue; c += 14; spot = Math.max(1.9, Math.min(w.l - 1.9, a)); as = 'house of its own'; } }
      if (!best || c < best.c) best = { c, w, spot, bay, as };
    }
    /* its block is full: a board higher up on the nearest house that has room for one */ if (!best) for (const w of around(x, z)) { const [d, a] = near(w, x, z), c = d + w.up.length * 6 + (s === 3 ? w.on.length * 10 - Math.sqrt(w.area) / 2 : 0); if (d < 128 && w.l > 4 && w.k !== 'mud' && (w.h > 5 || s === 3) && w.up.length < 16 && (!best || c < best.c)) best = { c, w, spot: s === 3 ? w.l / 2 : 1.5 + ((a + w.up.length * 3.1) % Math.max(0.1, w.l - 3)), bay: -1, as: s === 3 ? 'house' : 'upstairs', s: s === 3 ? 3 : 2 }; }
    if (!best) { lost.push(r); continue; }
    const { w, spot, bay, as } = best, X = w.x + w.ax * spot - w.az * 0.3, Z = w.z + w.az * spot + w.ax * 0.3; how[as] = (how[as] ?? 0) + 1;
    if (bay >= 0) { w.used[bay] = true; if (s === 1 || s > 3) { const j = !w.used[bay + 1] && bay + 1 < w.bays.length ? bay + 1 : bay - 1; if (j >= 0) w.used[j] = true; } } if (as === 'upstairs') w.up.push(spot); if (as === 'house' || as === 'house of its own') for (const v of walls) if (v.id === w.id) v.on.push(spot);
    moved.push(Math.hypot(X - x, Z - z)); at.push([+X.toFixed(2), +Z.toFixed(2), kind(r.kind), best.s ?? s, r.show === 'name' ? r.board : '', ...tail(r)]);
  }
  const mix = (m) => Object.entries(m).flatMap(([k, p]) => [kind(k), p]), xz = (lat, lon) => [(lon - frame.lon) * 111320 * Math.cos((frame.lat * Math.PI) / 180) - 2048 + 1024 * (frame.i ?? 0), (frame.lat - lat) * 110940 - 2048 + 1024 * (frame.k ?? 0)].map((v) => +v.toFixed(1)), out = { kinds, at, mix: [mix(trades.default)], rings: [], roads: {}, brands: brands.map((m) => [m.ground ?? '', m.ink ?? '', ...(m.line != null ? [m.line] : [])]) };
  const have = new Set(walls.map((w) => w.road)); for (const a of trades.areas) { const n = out.mix.push(mix(a.mix)) - 1; for (const [lat, lon, r] of a.circles ?? []) out.rings.push([...xz(lat, lon), r, n]); for (const q of a.roads ?? []) { const f = [...have].find((h) => words(h) === words(q)) ?? (/^maiwand/i.test(q) ? [...have].find((h) => /maiwand/i.test(h)) : null); if (f) out.roads[f] = n; else console.log('no front on the road', q); } }
  out.rings.sort((a, b) => a[2] - b[2]); const line = (v) => v.map((q) => '  ' + JSON.stringify(q)).join(',\n');
  fs.writeFileSync(OUT, `{\n"kinds": ${JSON.stringify(kinds)},\n"mix": [\n${line(out.mix)}\n],\n"rings": [\n${line(out.rings)}\n],\n"roads": ${JSON.stringify(out.roads)},\n"brands": [\n${line(out.brands)}\n],\n"at": [\n${line(at)}\n]\n}\n`);
  moved.sort((a, b) => a - b); console.log(`${at.length} of ${list.length} businesses have a front`, how, `moved: half under ${moved[moved.length >> 1].toFixed(0)} m, 9 in 10 under ${moved[Math.floor(moved.length * 0.9)].toFixed(0)} m, most ${moved.at(-1).toFixed(0)} m; ${walls.reduce((s, w) => s + w.bays.length, 0)} bays`); if (lost.length) console.log('no front near:', lost.map((r) => r.board || r.kind).join(' | '));
}
