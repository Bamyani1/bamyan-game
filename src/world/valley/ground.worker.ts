/** Loads one tile of the valleys, unpacks it and works out everything the main thread only has to hand to the graphics card. */
import { Strip, hidden, joinRivers, layRoads, pack, pave, riverStrip, roadStrips, sink as sinkUnder, type StripGeo, type Way } from '../strips';
import { sheaves, type Harvest } from '../sheaves';
import { World, type Road } from '../world';
import { folder, ROW } from '../amir/data';
import { crust } from '../amir/flats';
import { survey } from '../../ui/survey';
import { carve } from './banks';
import { clearTile, fallow, inside, within } from './byhand';
import { Decks, sink } from '../decks';
import { kindsOf } from './green';
import { clearWalk, GREEN, layWalk, readWalk, SLAB, TAR, topAt, topsOf } from './walk';
import { gone, layOut, pavingOf } from './yard';
import { bare, edgeOf, HALF, inflate, middleOf, N, PAD, STEP, TILE, unpack, type TileData, type ValleyJson } from './format';
import { get } from '../../core/get';
/** normal: normals and hollows; mac: colour from above; draw: heights as they are drawn, a little lower under the roads; wood: how thick the trees stand, every 4 m; low: half floats every 4 m for the light code; map: the tile as on the survey map; harvest: its sheaves and straw stacks. */
export interface TileMsg extends Omit<TileData, 'macro' | 'own' | 'near'> {
  t: 'tile';
  normal: Uint8Array<ArrayBuffer>;
  mac: Uint8Array<ArrayBuffer>;
  draw: Float32Array;
  wood: Uint8Array<ArrayBuffer>;
  low: Uint16Array<ArrayBuffer>;
  map: ImageBitmap;
  harvest: Harvest;
  strips: StripGeo[];
  ms: number;
}
export type GroundOut = TileMsg | { t: 'fail'; i: number; k: number; why: string };
export type GroundIn =
  | {
      t: 'init';
      base: string;
      j: ValleyJson;
      port: MessagePort | null;
      /** foot of the dams at the lakes */ feet: Float32Array | null;
      /** a city of tiles alone: the folder of its tiles */ city: string | null;
    }
  | { t: 'load' | 'drop'; i: number; k: number };
export const WOOD = 288;
/** cut wheat, as KIND in terrain.ts */ const STUBBLE = 8;
const S = N * N;
let city: string | null = null,
  feet: Float32Array | null = null,
  base = '',
  J: ValleyJson,
  port: MessagePort | null = null,
  joined: ReturnType<typeof joinRivers> = [],
  decks: Decks | null = null,
  /** hand-built places that clear the pavements */ ours: ValleyJson['byhand'];
const queue: [number, number][] = [];
let busy = false;
/** Metres from the start of each road to each of its points, and its box. */ let roads: {
  r: Road;
  len: Float64Array;
  box: [number, number, number, number];
  joined: number;
}[] = [],
  tracks: typeof roads = [];
const post = (d: GroundOut, t: Transferable[] = []) => (self as unknown as Worker).postMessage(d, t);

function normals(h: Float32Array) {
  const o4 = new Uint8Array(S * 4);
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      const o = k * N + i,
        l = h[i ? o - 1 : o],
        r = h[i < N - 1 ? o + 1 : o],
        u = h[k ? o - N : o],
        d = h[k < N - 1 ? o + N : o];
      let x = (l - r) / 4,
        z = (u - d) / 4;
      const q = 1 / Math.sqrt(x * x + 1 + z * z);
      x *= q;
      z *= q;
      o4[o * 4] = x * 127.5 + 127.5;
      o4[o * 4 + 1] = q * 255;
      o4[o * 4 + 2] = z * 127.5 + 127.5;
      o4[o * 4 + 3] = Math.max(0, Math.min(255, 128 + (h[o] * 4 - l - r - u - d) * 24));
    }
  return o4;
}
/** The pieces of the roads that touch the tile, with room for their neighbours, counted from its middle. */
function roadsIn(cx: number, cz: number, from = roads) {
  const R = HALF - 4,
    out: Way[] = [];
  for (const { r, len, box, joined } of from) {
    if (box[0] > cx + R || box[1] < cx - R || box[2] > cz + R || box[3] < cz - R) continue;
    const n = r.p.length / 3,
      inside = (i: number) =>
        Math.abs(r.p[i * 3] - cx) < R && Math.abs(r.p[i * 3 + 2] - cz) < R && !gone(J.yards, r.p[i * 3], r.p[i * 3 + 2]);
    for (let i = 0; i < n; i++) {
      if (!inside(i)) continue;
      const a = i,
        p: number[] = [];
      for (; i < n && inside(i); i++) p.push(r.p[i * 3] - cx, r.p[i * 3 + 1], r.p[i * 3 + 2] - cz);
      if (p.length > 3) out.push({ ...r, p, from: len[a], joined: (a ? 0 : joined & 1) + (i < n ? 0 : joined & 2) });
    }
  }
  return out;
}
async function picture(webp: Uint8Array<ArrayBuffer>) {
  const b = await createImageBitmap(new Blob([webp], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
    c = new OffscreenCanvas(N, N),
    x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(b, 0, 0, N, N);
  b.close();
  return new Uint8Array(x.getImageData(0, 0, N, N).data.buffer);
}
/** Where a ski run goes the fourth byte of the colours is low: the shader of the ground lets the snow lie longer there. */
function packed(mac: Uint8Array, i: number, k: number) {
  const x0 = edgeOf(i) - PAD,
    z0 = edgeOf(k) - PAD,
    at = (v: number) => Math.max(0, Math.min(N - 1, Math.round(v / STEP)));
  for (const { w, p } of J.runs ?? [])
    for (let q = 0; q < p.length; q += 3) {
      const x = p[q] - x0,
        z = p[q + 2] - z0,
        r = w / 2 + 5;
      if (x < -r || z < -r || x > 2 * HALF + r || z > 2 * HALF + r) continue;
      for (let b = at(z - r); b <= at(z + r); b++)
        for (let a = at(x - r); a <= at(x + r); a++) {
          const o = (b * N + a) * 4 + 3;
          mac[o] = Math.min(mac[o], 255 * Math.max(0, Math.min(1, (Math.hypot(a * STEP - x, b * STEP - z) - r + 6) / 6)));
        }
    }
}
/** Metres as a half float, for the picture of the ground heights. */
function half(v: number) {
  const s = v < 0 ? 0x8000 : 0,
    a = Math.abs(v);
  if (a < 6.2e-5) return s;
  const e = Math.floor(Math.log2(a));
  return s | ((e + 15) << 10) | Math.min(1023, Math.round((a / 2 ** e - 1) * 1024));
}

/** The tile in the colours of the survey map, 2 m for each dot. */
function mapOf(d: TileData) {
  const n = TILE / STEP,
    im = new ImageData(n, n),
    o = PAD / STEP,
    h = d.h;
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const q = (k + o) * N + i + o;
      survey(
        im.data,
        (k * n + i) * 4,
        h[q + 1] - h[q - 1],
        h[q + N] - h[q - N],
        STEP,
        d.A[q * 4] > 127 ? Math.round(d.E[q * 4] / 40) : -1,
        (d.E[q * 4 + 1] / 255) * 6,
        0,
      );
    }
  return im;
}
/** The harvest of the tile's own fields, kept off roads, houses and wet ground. */
function straw(d: TileData, w: World): Harvest {
  const x0 = edgeOf(d.i),
    z0 = edgeOf(d.k),
    cx = middleOf(d.i),
    cz = middleOf(d.k),
    at = (x: number, z: number) =>
      Math.min(N - 1, Math.max(0, Math.round((z - z0 + PAD) / STEP))) * N + Math.min(N - 1, Math.max(0, Math.round((x - x0 + PAD) / STEP))),
    cut = (o: number) => d.P[o * 4] >> 4 === STUBBLE;
  const walls = [...d.own, ...d.near].map((b) => {
    let a = 1e9,
      c = -1e9,
      e = 1e9,
      f = -1e9;
    for (let q = 0; q < b.p.length; q += 2) {
      a = Math.min(a, b.p[q]);
      c = Math.max(c, b.p[q]);
      e = Math.min(e, b.p[q + 1]);
      f = Math.max(f, b.p[q + 1]);
    }
    return [a, c, e, f];
  });
  return sheaves({
    n: N,
    x0: x0 - PAD,
    z0: z0 - PAD,
    cut,
    dir: (o) => d.P[o * 4 + 1],
    cutAt: (x, z) => x >= x0 && x < x0 + TILE && z >= z0 && z < z0 + TILE && cut(at(x, z)),
    edge: (x, z) => (d.E[at(x, z) * 4 + 1] / 255) * 6,
    height: (x, z) => w.heightAt(x - cx, z - cz),
    free: (x, z, side) => {
      const r = w.nearestRoad(x - cx, z - cz, 9, 4);
      return (
        d.A[at(x, z) * 4 + 2] < 60 &&
        !(r && r.dist < r.road.w / 2 + side) &&
        !walls.some(([a, c, e, f]) => x > a - side && x < c + side && z > e - side && z < f + side)
      );
    },
  });
}
/** Tar beside the strips, in the corners of the junctions: goes with the asphalt of its square of 256 m. */
function corners(L: ReturnType<typeof readWalk>, w: World, strips: Map<string, Strip>) {
  for (const { cell, v, f } of layWalk(L, (x, z) => w.heightAt(x, z), 0.012)) {
    const key = `${((cell & 15) >> 2) - 2},${(cell >> 6) - 2},1`,
      s = strips.get(key) ?? new Strip(),
      o = s.p.length / 3;
    strips.set(key, s);
    for (let q = 0; q < v.length; q += 3) {
      s.p.push(v[q], v[q + 1], v[q + 2]);
      /* far from any middle line and any edge */ s.uv.push(v[q] + 700, v[q + 2]);
      s.a.push(1, 0.05);
    }
    for (const q of f) s.ix.push(o + q);
  }
}
/** Nothing is sown and nothing grows under main streets and their pavements, however wide they were measured. */
function weed(d: TileData, L: ReturnType<typeof readWalk>, roads: Way[]) {
  const { A } = d,
    clear = (q: number) => ((A[q * 4] = 0), (A[q * 4 + 1] = 255)),
    T = topsOf(layWalk(L.filter((g) => g.kind !== GREEN).map((g) => (g.kind === TAR ? { ...g, kind: SLAB } : g)), () => 0, 0)),
    at = (v: number) => Math.max(0, Math.min(N - 1, Math.round((v + HALF) / STEP)));
  for (let q = 0; q < S; q++) if (topAt(T, (q % N) * STEP - HALF, ((q / N) | 0) * STEP - HALF) !== null) clear(q);
  /* nor between a pavement and the front of a house, which may stand back a little */ const x0 = edgeOf(d.i) - PAD,
    z0 = edgeOf(d.k) - PAD,
    paved = Uint8Array.from({ length: S }, (_, q) => +(topAt(T, (q % N) * STEP - HALF, ((q / N) | 0) * STEP - HALF) !== null)),
    step = (v: number) => Math.max(2, Math.min(N - 3, v));
  for (const { p } of [...d.own, ...d.near]) {
    const X = p.filter((_, q) => !(q & 1)),
      Z = p.filter((_, q) => q & 1);
    for (let b = step(Math.floor((Math.min(...Z) - z0) / STEP) - 1); b <= step(Math.ceil((Math.max(...Z) - z0) / STEP) + 1); b++)
      for (let a = step(Math.floor((Math.min(...X) - x0) / STEP) - 1); a <= step(Math.ceil((Math.max(...X) - x0) / STEP) + 1); a++) {
        const q = b * N + a;
        if (d.A[q * 4] && [1, 2].some((e) => paved[q - e] || paved[q + e] || paved[q - e * N] || paved[q + e * N])) clear(q);
      }
  }
  for (const { p, w, lanes } of roads)
    if (lanes)
      for (let e = 0; e + 5 < p.length; e += 3) {
        const [x, , z, X, , Z] = p.slice(e, e + 6),
          h = w / 2 + 0.7,
          l = (X - x) ** 2 + (Z - z) ** 2 || 1;
        for (let b = at(Math.min(z, Z) - h); b <= at(Math.max(z, Z) + h); b++)
          for (let a = at(Math.min(x, X) - h); a <= at(Math.max(x, X) + h); a++) {
            const u = a * STEP - HALF - x,
              v = b * STEP - HALF - z,
              t = Math.max(0, Math.min(1, (u * (X - x) + v * (Z - z)) / l));
            if (Math.hypot(u - (X - x) * t, v - (Z - z) * t) < h) clear(b * N + a);
          }
      }
}
async function load(i: number, k: number) {
  const walks = J.form ? get(`${base}data/${city}/walk_${i}_${k}.bin`) : null,
    r = await get(`${base}data/${city ?? folder(k)}/${i}_${k}.bin`);
  if (!r.ok || !r.body) throw new Error(String(r.status));
  const raw = await inflate(r),
    way = await walks,
    pieces = way?.ok ? readWalk(await inflate(way)) : [],
    t0 = performance.now(),
    d = unpack(raw),
    cx = middleOf(i),
    cz = middleOf(k),
    lime = feet && k >= ROW ? crust(d, feet) : null;
  if (J.farmless) fallow(d, J.green);
  if (J.green) kindsOf(d.trees, J.green);
  clearTile(d, J.byhand, J.wild, J.digs, J.dry);
  carve(d, J.banks);
  if (decks) sink(decks, d.h, N, STEP, edgeOf(i) - PAD, edgeOf(k) - PAD);
  layOut(d, J.yards);
  const walk = clearWalk(pieces, (x, z) => within(ours, x + cx, z + cz) || !!J.yards?.some((y) => (y.lay || y.lawn) && inside(y.p, x + cx, z + cz)));
  const all = roadsIn(cx, cz),
    main = all.filter((r) => r.dk === undefined);
  if (J.form) weed(d, walk, main);
  if (port) {
    const h = d.h.slice(),
      field = new Uint8Array(S);
    for (let q = 0; q < S; q++) field[q] = d.A[q * 4];
    const T = d.trees,
      trees = new Float32Array((T.length / 6) * 2).fill(1e9);
    for (let q = 0; q < T.length; q += 6) if (T[q + 3] !== 3 && T[q + 1] > -400) trees.set([T[q], T[q + 2]], q / 3);
    port.postMessage({ t: 'tile', i, k, h, field, own: d.own, near: d.near, walk: walk.filter((g) => g.kind !== TAR), trees }, [h.buffer, field.buffer, trees.buffer]);
  }
  const w = new World();
  w.res = N;
  w.half = HALF;
  w.cell = STEP;
  w.h = d.h;
  const mine = [...main, ...roadsIn(cx, cz, tracks)];
  w.setRoads(mine);
  pave(d.A, N, STEP, -HALF, -HALF, mine);
  const own = (x: number, z: number) => x >= -TILE / 2 && x < TILE / 2 && z >= -TILE / 2 && z < TILE / 2;
  const bridges = J.bridges.filter((b) => Math.abs(b.x - cx) < HALF + 40 && Math.abs(b.z - cz) < HALF + 40).map((b) => ({ ...b, x: b.x - cx, z: b.z - cz })),
    strips: StripGeo[] = [];
  const laid = layRoads(w, mine, bridges, true);
  /* four square metres to a texel: which of them lie under a road, for the shader of the ground */
  const hide = (X: number, Z: number) => {
    if (X >= 0 && Z >= 0 && X < 2 * N && Z < 2 * N) d.E[((Z >> 1) * N + (X >> 1)) * 4 + 3] &= ~(1 << ((X & 1) + 2 * (Z & 1)));
  };
  hidden(laid, (x, z) => hide(x + HALF, z + HALF));
  const wide = walk.length ? topsOf(layWalk(walk.filter((g) => g.kind === TAR).map((g) => ({ ...g, kind: SLAB })), () => 0, 0)) : null,
    onRoad = (x: number, z: number, not: Way) => {
      for (const r of main)
        if (r.lanes && r !== not)
          for (let e = 0; e + 5 < r.p.length; e += 3) {
            const dx = r.p[e + 3] - r.p[e],
              dz = r.p[e + 5] - r.p[e + 2],
              u = x - r.p[e],
              v = z - r.p[e + 2],
              t = Math.max(0, Math.min(1, (u * dx + v * dz) / (dx * dx + dz * dz || 1)));
            if (Math.hypot(u - dx * t, v - dz * t) < r.w / 2) return true;
          }
      return false;
    };
  const flat = roadStrips(laid, own, wide ? (x, z, not) => topAt(wide, x, z) !== null || onRoad(x, z, not) : undefined);
  corners(walk.filter((g) => g.kind === TAR), w, flat);
  /* roads on a deck take its height, and the ground knows nothing of them */ const high = decks ? all.filter((r) => r.dk !== undefined && decks!.list[r.dk].k === 'fly' && !decks!.list[r.dk].look /* that one's tar is new, without cracks and patches */) : [];
  const top = { heightAt: (x: number, z: number) => decks!.at(x + cx, z + cz, 1)?.y ?? w.heightAt(x, z) };
  for (const s of roadStrips(layRoads(top, high, []), own).values()) if (s.ix.length) strips.push({ ...pack(s, 'asphalt'), deck: true });
  for (const [key, s] of flat) if (s.ix.length) strips.push(pack(s, key.endsWith('1') ? 'asphalt' : 'dirt'));
  /* a city has fifty drains in a tile: all its water of one kind is one piece to draw */ const water = { river: new Strip(), calm: new Strip() };
  for (const q of joined) {
    if (q.dry) continue;
    let near = false;
    for (let a = 0; a < q.p.length && !near; a += 2) near = Math.abs(q.p[a] - cx) < HALF && Math.abs(q.p[a + 1] - cz) < HALF;
    if (!near) continue;
    const s = riverStrip(w, { ...q, p: q.p.map((v, a) => v - (a & 1 ? cz : cx)) }, own);
    const to = water[q.jui ? 'calm' : 'river'],
      from = to.p.length / 3;
    for (const k of ['p', 'uv', 'a'] as const) for (const v of s[k]) to[k].push(v);
    for (const v of s.ix) to.ix.push(v + from);
  }
  for (const k of ['river', 'calm'] as const) if (water[k].ix.length) strips.push(pack(water[k], k));
  // the road surface lies at the true height, the ground under it a little lower
  const draw = d.h.slice(),
    floor = pavingOf(d, J.yards, hide, (q) => (draw[q] = d.h[q] - 0.06));
  if (floor.ix.length) strips.push(pack(floor, 'asphalt'));
  for (let q = 0; q < S; q++)
    if (d.A[q * 4 + 1] > 76) {
      const n = w.nearestRoad((q % N) * STEP - HALF, ((q / N) | 0) * STEP - HALF, 8, 3);
      if (n && n.dist < n.road.w / 2 - 0.2) draw[q] -= 0.06;
    }
  if (walk.length) {
    const T = topsOf(layWalk(walk.map((g) => (g.kind === TAR ? { ...g, kind: SLAB } : g)), () => 0, 0));
    for (let q = 0; q < S; q++) if (topAt(T, (q % N) * STEP - HALF, ((q / N) | 0) * STEP - HALF) !== null) draw[q] = Math.min(draw[q], d.h[q] - 0.08);
  }
  if (J.form) sinkUnder(strips, N, STEP, HALF, d.h, draw, d.E);
  const wood = new Uint8Array(WOOD * WOOD),
    T = d.trees,
    x0 = edgeOf(i) - PAD,
    z0 = edgeOf(k) - PAD;
  for (let q = 0; q < T.length; q += 6) {
    if (T[q + 3] === 3 || T[q + 1] < -400) continue;
    const a = Math.floor((T[q] - x0) / 4),
      b = Math.floor((T[q + 2] - z0) / 4);
    for (let e = -1; e <= 1; e++)
      for (let f = -1; f <= 1; f++) {
        const o = (b + f) * WOOD + a + e;
        wood[o] = Math.min(255, wood[o] + (e || f ? 38 : 95));
      }
  }
  const low = new Uint16Array(256 * 256);
  for (let b = 0; b < 256; b++) for (let a = 0; a < 256; a++) low[b * 256 + a] = half(d.h[(b * 2 + 33) * N + a * 2 + 33]);
  const normal = normals(d.h),
    mac = await picture(d.macro);
  lime?.(mac);
  packed(mac, i, k);
  const map = await createImageBitmap(mapOf(d)),
    { macro: _m, own: _o, near: _n, ...rest } = d,
    out: TileMsg = { t: 'tile', ...rest, normal, mac, draw, wood, low, map, harvest: straw(d, w), strips, ms: Math.round(performance.now() - t0) };
  post(out, [
    map,
    ...[d.h, d.A, d.E, d.P, d.trees, normal, mac, draw, wood, low, ...strips.flatMap((s) => [s.p, s.n, s.uv, s.a, s.ix])].map((a) => a.buffer as ArrayBuffer),
  ]);
}
async function run() {
  if (busy) return;
  busy = true;
  for (let q = queue.shift(); q; q = queue.shift()) {
    const [i, k] = q;
    try {
      await load(i, k);
    } catch (e) {
      post({ t: 'fail', i, k, why: String(e) });
    }
  }
  busy = false;
}
self.onmessage = (e: MessageEvent<GroundIn>) => {
  const d = e.data;
  if (d.t === 'init') {
    base = d.base;
    J = d.j;
    port = d.port;
    feet = d.feet;
    city = d.city;
    if (city) bare();
    joined = joinRivers(J.rivers);
    decks = J.decks ? new Decks(J.decks) : null;
    ours = J.byhand?.filter((o) => !o.over);
    const n = new Map<number, number>(),
      meet = (r: Road) => (r.lanes ? (n.get(r.a)! > 1 ? 1 : 0) + (n.get(r.b)! > 1 ? 2 : 0) : 0);
    for (const r of J.roads) if (r.lanes) for (const e of [r.a, r.b]) n.set(e, (n.get(e) ?? 0) + 1);
    const ruts = (J.byhand ?? []).flatMap((o) => (o.ruts ?? []).map(([w, ...p]): Road => ({ cls: 'track', w, paved: false, oneway: false, name: '', a: -1, b: -1, p: p.flatMap((v, q) => (q & 1 ? [0, v] : [v])) })));
    [roads, tracks] = [J.roads, [...(J.tracks ?? []), ...ruts]].map((l) => l.map((r) => {
      const n = r.p.length / 3,
        len = new Float64Array(n),
        box: [number, number, number, number] = [1e9, -1e9, 1e9, -1e9];
      for (let a = 0; a < n; a++) {
        const x = r.p[a * 3],
          z = r.p[a * 3 + 2];
        if (a) len[a] = len[a - 1] + Math.hypot(x - r.p[a * 3 - 3], z - r.p[a * 3 - 1]);
        box[0] = Math.min(box[0], x);
        box[1] = Math.max(box[1], x);
        box[2] = Math.min(box[2], z);
        box[3] = Math.max(box[3], z);
      }
      return { r, len, box, joined: meet(r) };
    }));
  } else if (d.t === 'load') {
    queue.push([d.i, d.k]);
    void run();
  } else {
    const q = queue.findIndex(([i, k]) => i === d.i && k === d.k);
    if (q >= 0) queue.splice(q, 1);
  }
};
