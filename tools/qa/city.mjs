// Checks the folder of a city against the format the game reads (plan/city-format.md), without a browser.
// node tools/qa/city.mjs <id> [folder, default public/data/<id>]. Lists every broken rule; ends with 1 if there is one.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
const id = process.argv[2],
  dir = process.argv[3] ?? `public/data/${id}`;
if (!id) {
  console.log('usage: node tools/qa/city.mjs <id> [folder]');
  process.exit(2);
}
const bad = [],
  later = [],
  say = (t) => {
    if (bad.length < 60) bad.push(t);
  },
  T0 = -2048,
  TILE = 1024,
  PAD = 64,
  N = 577,
  S = N * N,
  edge = (i) => T0 + TILE * i,
  key = (i, k) => `${i}_${k}`;
const file = (n) => path.join(dir, n),
  has = (n) => fs.existsSync(file(n));
if (!has('valley.json')) {
  console.log(`BROKEN: ${file('valley.json')} is missing`);
  process.exit(1);
}
const J = JSON.parse(fs.readFileSync(file('valley.json'), 'utf8'));
// 1. keys, city and frame
for (const k of ['tiles', 'nodes', 'roads', 'rivers', 'bridges', 'points', 'walls', 'places', 'city', 'frame'])
  if (J[k] === undefined) say(`valley.json: key "${k}" is missing`);
if (J.city !== id) say(`valley.json: city is ${JSON.stringify(J.city)}, not "${id}"`);
const F = J.frame ?? {};
for (const k of ['lat', 'lon', 'base']) if (typeof F[k] !== 'number') say(`valley.json: frame.${k} is not a number`);
{
  const cfg = `tools/geo/cities/${id}.json`;
  if (fs.existsSync(cfg)) {
    const c = JSON.parse(fs.readFileSync(cfg, 'utf8'));
    if (c.corner && (Math.abs(c.corner[0] - F.lat) > 1e-6 || Math.abs(c.corner[1] - F.lon) > 1e-6 || c.base !== F.base))
      say(`frame ${JSON.stringify(F)} differs from ${cfg}: corner ${c.corner}, base ${c.base}`);
  }
  const rec = `src/city/${id}/index.ts`;
  if (fs.existsSync(rec)) {
    const t = fs.readFileSync(rec, 'utf8'),
      m = t.match(/lat:\s*([\d.]+),\s*lon:\s*([\d.]+)/),
      b = t.match(/base:\s*(\d+)/);
    if (m && b && (Math.abs(+m[1] - F.lat) > 1e-6 || Math.abs(+m[2] - F.lon) > 1e-6 || +b[1] !== F.base))
      say(`frame ${JSON.stringify(F)} differs from the record ${rec}: ${m[1]}, ${m[2]}, base ${b[1]} (the game refuses the folder)`);
  } else later.push(`no record ${rec} yet: the game cannot load it`);
}
// 2. tiles: the list, each file whole, heights inside what the list says
const tiles = new Map(),
  H = new Map();
for (const t of J.tiles ?? []) tiles.set(key(t[0], t[1]), t);
if (!tiles.size) say('valley.json: no tiles');
else {
  const is = [...tiles.values()].map((t) => t[0]),
    ks = [...tiles.values()].map((t) => t[1]);
  if (Math.min(...is) !== 0 || Math.min(...ks) !== 0) say(`the first tile is (${Math.min(...is)}, ${Math.min(...ks)}), not (0, 0): built with --bamyan?`);
  if (Math.max(...is) > 13 || Math.max(...ks) > 12) say(`tiles reach i ${Math.max(...is)}, k ${Math.max(...ks)}: the engine takes i up to 13, k up to 12`);
}
for (const f of fs.readdirSync(dir)) if (/^-?\d+_-?\d+\.bin$/.test(f) && !tiles.has(f.slice(0, -4))) say(`${f} is not in the list of tiles`);
let houses = 0,
  trees = 0,
  bytes = 0;
for (const [n, [i, k, base, lo, hi]] of tiles) {
  if (!has(n + '.bin')) {
    say(`${n}.bin is missing`);
    continue;
  }
  let b;
  try {
    b = zlib.inflateSync(fs.readFileSync(file(n + '.bin')));
  } catch (e) {
    say(`${n}.bin cannot be unpacked: ${e.message}`);
    continue;
  }
  bytes += fs.statSync(file(n + '.bin')).size;
  if (b.readUInt32LE(0) !== 0x31545642) {
    say(`${n}.bin is not a BVT1 tile`);
    continue;
  }
  const size = b.readUInt32LE(4),
    j = JSON.parse(b.subarray(8, 8 + size).toString('utf8'));
  if (j.i !== i || j.k !== k || j.base !== base) say(`${n}.bin says i ${j.i}, k ${j.k}, base ${j.base}; the list says ${i}, ${k}, ${base}`);
  const want = 8 + size + 11 * S + 7 * j.trees + j.webp;
  if (b.length !== want) {
    say(`${n}.bin has ${b.length} bytes, its head asks for ${want}`);
    continue;
  }
  const h = new Float32Array(S),
    row = new Uint16Array(N),
    o = 8 + size;
  let a = 1e9,
    z = -1e9;
  for (let r = 0, q = 0; r < N; r++) {
    let left = 0,
      corner = 0;
    for (let c = 0; c < N; c++, q++) {
      const up = row[c],
        v = (b[o + q] + (b[o + S + q] << 8) + left + up - corner) & 0xffff;
      corner = up;
      left = row[c] = v;
      h[q] = base + v / 100;
      if (r >= 32 && r <= 544 && c >= 32 && c <= 544) {
        a = Math.min(a, h[q]);
        z = Math.max(z, h[q]);
      }
    }
  }
  if (a < lo - 1.5 || z > hi + 1.5) say(`${n}.bin: heights ${a.toFixed(1)} to ${z.toFixed(1)} m, the list says ${lo} to ${hi}`);
  H.set(n, h);
  houses += j.own.length;
  trees += j.trees;
  for (const B of j.own)
    if (!(B.h > 0) || !Array.isArray(B.p) || B.p.length < 6) {
      say(`${n}.bin: a house without height or outline`);
      break;
    }
}
// 3. neighbours agree along their common side
for (const [n, [i, k]] of tiles)
  for (const [di, dk] of [
    [1, 0],
    [0, 1],
  ]) {
    const a = H.get(n),
      b = H.get(key(i + di, k + dk));
    if (!a || !b) continue;
    let worst = 0;
    for (let s = 0; s <= 512; s++) {
      const p = di ? (32 + s) * N + 544 : 544 * N + 32 + s,
        q = di ? (32 + s) * N + 32 : 32 * N + 32 + s;
      worst = Math.max(worst, Math.abs(a[p] - b[q]));
    }
    if (worst > 0.05) say(`step of ${worst.toFixed(2)} m between tile ${n} and ${key(i + di, k + dk)}`);
  }
// 4. the far ground, and tile sides that touch no tile lie on its lines
const far = J.far ?? { res: 2049, half: 40960, min: -1100, max: 2600 };
let fh = null;
if (!has('far_height.bin')) say('far_height.bin is missing');
else {
  const b = fs.readFileSync(file('far_height.bin'));
  bytes += b.length;
  if (b.length !== far.res * far.res * 2) say(`far_height.bin has ${b.length} bytes, not ${far.res} x ${far.res} x 2`);
  else {
    const u = new Uint16Array(b.buffer, b.byteOffset, far.res * far.res),
      n = far.res,
      c = (2 * far.half) / (n - 1),
      y = (o) => far.min + (u[o] * (far.max - far.min)) / 65535;
    fh = (x, z) => {
      const a = Math.min(n - 1.001, Math.max(0, (x + far.half) / c)),
        d = Math.min(n - 1.001, Math.max(0, (z + far.half) / c)),
        i = a | 0,
        k = d | 0,
        s = a - i,
        t = d - k,
        o = k * n + i;
      return (y(o) * (1 - s) + y(o + 1) * s) * (1 - t) + (y(o + n) * (1 - s) + y(o + n + 1) * s) * t;
    };
    let top = 0;
    for (let q = 0; q < u.length; q += 7) top = Math.max(top, u[q]);
    if (top >= 65534) later.push('far_height.bin is cut off at its highest value: write "far" with a wider range if that mountain is seen');
  }
}
const lines = [];
for (const [a, b, n] of [
  [0, 2048, 16],
  [2048, 7168, 55],
  [7168, 16384, 54],
  [16384, far.half, 154],
])
  for (let i = 0; i < n; i++) lines.push(a + ((b - a) * i) / n);
lines.push(far.half);
const all = [
  ...lines
    .slice(1)
    .reverse()
    .map((v) => -v),
  ...lines,
];
const onLine = (x, z, alongX) => {
  const v = alongX ? x : z;
  let i = 0;
  while (i < all.length - 2 && all[i + 1] <= v) i++;
  const t = (v - all[i]) / (all[i + 1] - all[i]);
  return alongX ? fh(all[i], z) * (1 - t) + fh(all[i + 1], z) * t : fh(x, all[i]) * (1 - t) + fh(x, all[i + 1]) * t;
};
if (fh)
  for (const [n, [i, k]] of tiles) {
    const h = H.get(n);
    if (!h) continue;
    for (const [di, dk, name] of [
      [-1, 0, 'west'],
      [1, 0, 'east'],
      [0, -1, 'north'],
      [0, 1, 'south'],
    ]) {
      if (tiles.has(key(i + di, k + dk))) continue;
      let worst = 0;
      for (let s = 0; s <= 512; s++) {
        const c = di ? (di < 0 ? 32 : 544) : 32 + s,
          r = dk ? (dk < 0 ? 32 : 544) : 32 + s,
          x = edge(i) - PAD + 2 * c,
          z = edge(k) - PAD + 2 * r;
        worst = Math.max(worst, Math.abs(h[r * N + c] - onLine(x, z, !!dk)));
      }
      if (worst > 0.6) say(`tile ${n}: its ${name} side is up to ${worst.toFixed(1)} m off the far ground (a crack shows)`);
    }
    if (Math.max(Math.abs(edge(i)), Math.abs(edge(i + 1)), Math.abs(edge(k)), Math.abs(edge(k + 1))) > 16384)
      say(`tile ${n} reaches beyond 16384 m from the origin`);
  }
// 5. light.bin: the same tiles, its heights those of the tiles
if (!has('light.bin')) say('light.bin is missing');
else
  try {
    const b = zlib.inflateSync(fs.readFileSync(file('light.bin')));
    bytes += fs.statSync(file('light.bin')).size;
    const size = b.readUInt32LE(0),
      head = JSON.parse(b.subarray(4, 4 + size).toString('utf8'));
    let o = 4 + size;
    const seen = new Set();
    for (const t of head.tiles) {
      const n = key(t.i, t.k),
        L = tiles.get(n),
        h = H.get(n);
      seen.add(n);
      if (!L) say(`light.bin has tile ${n}, the list has not`);
      let worst = 0;
      if (L && h)
        for (let q = 0; q < 1089; q++)
          worst = Math.max(worst, Math.abs(L[2] + b.readUInt16LE(o + 2 * q) / 100 - h[(32 + 16 * ((q / 33) | 0)) * N + 32 + 16 * (q % 33)]));
      if (worst > 0.5) say(`light.bin: tile ${n} is up to ${worst.toFixed(1)} m off its own file`);
      o += 2178 + 14 * t.houses + 9 * t.trees;
    }
    if (o !== b.length) say(`light.bin has ${b.length} bytes, its head asks for ${o}`);
    for (const n of tiles.keys()) if (!seen.has(n)) say(`light.bin lacks tile ${n}`);
  } catch (e) {
    say(`light.bin cannot be read: ${e.message}`);
  }
// 6. roads and their crossings, numbered from 0
const KNOWN = ['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'track', 'path', 'footway', 'steps'],
  nodes = J.nodes ?? [];
let off = 0,
  wrong = 0,
  named = 0,
  half = 0;
for (const r of J.roads ?? []) {
  if (!KNOWN.includes(r.cls)) say(`a road of class "${r.cls}", which the game does not know`);
  if (!(r.w > 0) || !Array.isArray(r.p) || r.p.length < 6 || r.p.length % 3) say('a road without width or with a broken line');
  for (const [e, at] of [
    [r.a, 0],
    [r.b, r.p.length - 3],
  ]) {
    if (!Number.isInteger(e) || e < 0 || e >= nodes.length) {
      wrong++;
      continue;
    }
    const q = nodes[e];
    if (Math.hypot(q[0] - r.p[at], q[2] - r.p[at + 2]) > 3) off++;
  }
  if (r.name) {
    named++;
    if (!r.en) half++;
    if (!/[\u0600-\u06ff]/.test(r.name)) say(`road name "${r.name}" is not Dari (name is the Dari one, en the English one)`);
  }
}
if (wrong) say(`${wrong} road ends name a crossing that does not exist: crossings are numbered from 0`);
if (off) say(`${off} road ends lie more than 3 m from their crossing: wrong numbering?`);
if (half) later.push(`${half} of ${named} named roads have no English name ("en"): they are not shown`);
for (const p of J.places ?? [])
  if (!p.n || (p.d && !/[\u0600-\u06ff]/.test(p.d)) || typeof p.x !== 'number' || typeof p.z !== 'number' || !p.src) {
    say(`place ${JSON.stringify(p).slice(0, 90)}: needs n, x, z, src; d, if it is there, is its Dari name`);
    break;
  }
// 7. what comes later
if (!has('far_color.jpg')) later.push('far_color.jpg is missing: the mountains are one earth colour');
if (J.map && !has('map.webp')) say('valley.json has "map", but map.webp is missing');
if (!has('map.webp')) later.push('map.webp is missing: the map shows lines and houses only');
console.log(
  `${id}: ${tiles.size} tiles, ${houses} houses, ${trees} trees, ${(J.roads ?? []).length} roads, ${nodes.length} crossings, ${(J.places ?? []).length} places, ${(bytes / 1048576).toFixed(1)} MB`,
);
for (const t of later) console.log('later: ' + t);
for (const t of bad) console.log('BROKEN: ' + t);
console.log(bad.length ? `${bad.length}${bad.length === 60 ? ' or more' : ''} rules broken` : 'OK: the game can read this folder');
process.exit(bad.length ? 1 : 0);
