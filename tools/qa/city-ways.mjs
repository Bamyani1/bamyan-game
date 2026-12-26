// Does anything solid stand in the middle of a street of a city of tiles? The game's own workers lay out every tile here in Node; no browser. Ends with 1 if a main street or a road with traffic is shut.
//   node tools/qa/city-ways.mjs <id> [i,k i,k ...]      only these tiles; Herat's 30 take half a minute; ALL=1 lists every place
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  [, , id, ...only] = process.argv;
if (!id) {
  console.error('usage: node tools/qa/city-ways.mjs <id> [i,k ...]');
  process.exit(2);
}
globalThis.ImageData = class {
  constructor(w, h) {
    this.width = w;
    this.height = h;
    this.data = new Uint8ClampedArray(w * h * 4);
  }
};
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
globalThis.OffscreenCanvas = class {
  constructor(w, h) {
    this.width = w;
    this.height = h;
  }
  getContext() {
    return { drawImage() {}, getImageData: () => new ImageData(this.width, this.height), clearRect() {} };
  }
};
globalThis.fetch = async (u) => {
  const f = path.join(ROOT, 'public', String(u).replace(/^[./]+/, ''));
  return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response(null, { status: 404 });
};
const vite = await createServer({
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  }),
  load = (f) => vite.ssrLoadModule('/src/' + f);
/** a worker of the game in this thread, as in same.mjs */
async function worker(file) {
  let got = [],
    wake = null;
  const self = {
      postMessage: (d) => {
        got.push(d);
        wake?.();
      },
    },
    be = () => {
      got = [];
      Object.defineProperty(globalThis, 'self', { value: self, configurable: true, writable: true });
    };
  be();
  await load(file);
  return {
    hear: (f) => {
      be();
      f();
      return got[0];
    },
    say: async (data, answers = 1) => {
      be();
      const done = self.onmessage({ data });
      if (got.length < answers) await (done ?? new Promise((ok) => (wake = () => got.length >= answers && ok())));
      wake = null;
      return got[0];
    },
  };
}
const { pick, toXZ } = await load('city/index.ts'),
  { World } = await load('world/world.ts'),
  city = await pick(new URLSearchParams({ city: id })),
  w = new World();
if (city.core) {
  console.error(`${id} is not a city of tiles`);
  process.exit(2);
}
await w.load(city);
const land = await worker('world/valley/ground.worker.ts'),
  village = await worker('world/valley/village.worker.ts'),
  port = {
    postMessage(d) {
      this.held = d;
    },
  };
await village.say({ t: 'init', j: w.valley, edge: { roads: [], rivers: [] }, port, city }, 0);
await land.say({ t: 'init', base: '/', j: w.valley, port, feet: null, city: city.tiles }, 0);
// the middle of every street, metre by metre
const CELL = 8,
  key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL),
  way = new Map(),
  cls = (r) => (/^(trunk|primary|secondary|tertiary)$/.test(r.cls) ? 'with traffic' : r.cls === 'track' || r.cls === 'path' || r.w < 3 ? 'paths' : 'lanes');
for (const r of w.valley.roads) {
  const p = r.p;
  for (let q = 0; q + 5 < p.length; q += 3) {
    const l = Math.hypot(p[q + 3] - p[q], p[q + 5] - p[q + 2]),
      n = Math.max(1, Math.round(l));
    for (let s = 0; s < n; s++) {
      const t = s / n,
        at = [0, 1, 2].map((e) => p[q + e] + (p[q + 3 + e] - p[q + e]) * t),
        k = key(at[0], at[2]);
      let c = way.get(k);
      if (!c) way.set(k, (c = []));
      c.push({ x: at[0], y: at[1], z: at[2], r });
    }
  }
}
const found = (m, what) => {
  const n = `${Math.round(m.x / 12)},${Math.round(m.z / 12)}`;
  if (!shut.has(n)) shut.set(n, { x: Math.round(m.x), z: Math.round(m.z), cls: cls(m.r), name: m.r.name, w: m.r.w, what });
};
const shut = new Map(),
  t0 = Date.now();
let tiles = 0;
for (const [i, k] of w.valley.tiles) {
  if (only.length && !only.includes(`${i},${k}`)) continue;
  const g = await land.say({ t: 'load', i, k });
  if (g.t === 'fail') throw new Error(`tile ${i},${k}: ${g.why}`);
  const { boxes: b, hulls } = village.hear(() => port.onmessage({ data: port.held }));
  tiles++;
  for (let q = 0; q < b.length; q += 7) {
    const [x, y, z, hx, hy, hz, yaw] = b.subarray(q, q + 7),
      R = Math.hypot(hx, hz),
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (let a = Math.floor((x - R) / CELL); a <= Math.floor((x + R) / CELL); a++)
      for (let e = Math.floor((z - R) / CELL); e <= Math.floor((z + R) / CELL); e++)
        for (const m of way.get(a * 65536 + e) ?? []) {
          const dx = m.x - x,
            dz = m.z - z;
          if (Math.abs(dx * c - dz * s) > hx + 0.3 || Math.abs(dx * s + dz * c) > hz + 0.3 || y + hy < m.y + 0.5 || y - hy > m.y + 1.6) continue;
          found(m, `half sizes ${[hx, hy, hz].map((v) => v.toFixed(1))}`);
        }
  }
  // houses and stairs: outlines in the plan, [low, high, x, z ...] or eight corners of a stair
  for (const h of hulls) {
    const stair = h.length === 25,
      p = stair ? [0, 1, 5, 4].flatMap((c) => [h[c * 3], h[c * 3 + 2]]) : h.slice(2),
      ys = stair ? [h[4], h[1]] : [h[0], h[1]],
      xs = p.filter((_, q) => !(q & 1)),
      zs = p.filter((_, q) => q & 1);
    for (let a = Math.floor(Math.min(...xs) / CELL); a <= Math.floor(Math.max(...xs) / CELL); a++)
      for (let e = Math.floor(Math.min(...zs) / CELL); e <= Math.floor(Math.max(...zs) / CELL); e++)
        for (const m of way.get(a * 65536 + e) ?? []) {
          let inside = false;
          for (let q = 0, o = p.length - 2; q < p.length; o = q, q += 2)
            if (p[q + 1] > m.z !== p[o + 1] > m.z && m.x < ((p[o] - p[q]) * (m.z - p[q + 1])) / (p[o + 1] - p[q + 1]) + p[q]) inside = !inside;
          if (inside && ys[1] > m.y + 0.5 && ys[0] < m.y + 1.6) found(m, stair ? 'stair' : 'house');
        }
  }
  await village.say({ t: 'drop', i, k }, 0);
}
const by = Object.groupBy(shut.values(), (v) => v.cls),
  n = (c) => by[c]?.length ?? 0;
for (const c of ['with traffic', 'lanes'])
  for (const v of (by[c] ?? []).slice(0, process.env.ALL ? 9999 : 12)) console.log(`${c}: shut at (${v.x}, ${v.z}) ${v.name} ${v.w} m wide, ${v.what}`);
console.log(
  `${id}: ${tiles} tiles, places where something solid stands in the middle of a way: roads with traffic ${n('with traffic')}, lanes ${n('lanes')}, paths ${n('paths')} (${Math.round((Date.now() - t0) / 1000)} s)`,
);
await vite.close();
process.exit(n('with traffic') ? 1 : 0);
