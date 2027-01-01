/** Draws the kerbs, pavements, gutters, middle strips and islands of a city of tiles (valley/walk.ts). */
import { L, noise3, TILE, type MB, type RGB } from '../mb';
import { BACK, DRAIN, EARTH, FACE, GREEN, KERB, LUMP, SLAB, STONE, type Laid } from '../../valley/walk';
/** Tints of the flat layers come out a little yellow (material.ts), so grey concrete is given a little blue. */
const GREY: RGB = [164, 157, 182];
const LOOK: Record<number, [number, RGB, number]> = {
  [SLAB]: [L.WALK, [190, 183, 174], 0.76],
  [STONE]: [L.TOP, [216, 211, 202], 0.82],
  [EARTH]: [L.TOP, [166, 152, 134], 0.74],
  [GREEN]: [L.TOP, [122, 122, 88], 0.66],
  [KERB]: [L.TOP, GREY, 0.8],
  [DRAIN]: [L.GUTTER, GREY, 0.56],
};
const DIRT: RGB = [158, 134, 104],
  dirty = (c: RGB, t: number): RGB => [c[0] + (DIRT[0] - c[0]) * t, c[1] + (DIRT[1] - c[1]) * t, c[2] + (DIRT[2] - c[2]) * t],
  /** 0 to 1 from a place, another for each k */ rnd = (x: number, z: number, k: number) => {
    const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
    return s - Math.floor(s);
  },
  /** kerbstones are so long and so deep */ STONES = 0.95,
  DEEP = 0.26,
  /** The city's wear lays a skirt of dust on the foot of every wall. A kerb or a lump is all foot and would turn brown, so its foot is said to lie this far below it. */ FOOT = 0.45;
/** The way most of the kerbs of a cell run, so that the slabs lie along the street. */
export function along(all: Laid[]) {
  let c = 0,
    s = 0;
  for (const { kind, v, f } of all) {
    if (kind !== FACE) continue;
    for (let q = 0; q < f.length; q += 2) {
      const x = v[f[q + 1] * 3] - v[f[q] * 3],
        z = v[f[q + 1] * 3 + 2] - v[f[q] * 3 + 2],
        a = Math.atan2(z, x) * 4,
        l = Math.hypot(x, z);
      c += Math.cos(a) * l;
      s += Math.sin(a) * l;
    }
  }
  return Math.atan2(s, c) / 4;
}
/** One side of a kerb from a to b, the raised ground at (dz, -dx). Close by it is single stones: no two as high, some pushed out of line, here and there one gone. */
function kerb(m: MB, v: Float32Array, a: number, b: number, ox: number, oz: number, stones: boolean) {
  const dx = v[b] - v[a],
    dz = v[b + 2] - v[a + 2],
    l = Math.hypot(dx, dz),
    tone = (x: number, z: number, k: number) => m.mat(L.TOP, dirty(GREY, 0.1 + 0.3 * Math.min(1, 1.5 * noise3((x + ox) * 0.21, 3, (z + oz) * 0.21))), k);
  m.weather(Math.min(v[a + 1], v[b + 1]) - FOOT);
  tone(v[a], v[a + 2], stones ? 0.5 : 0.58);
  m.tq(v[a], v[a + 1] - 0.4, v[a + 2], v[b], v[b + 1] - 0.4, v[b + 2], v[b], v[b + 1], v[b + 2], v[a], v[a + 1], v[a + 2]);
  if (!stones || l < 0.3) return;
  const ux = dx / l,
    uz = dz / l,
    n = Math.max(1, Math.round(l / STONES));
  for (let i = 0; i < n; i++) {
    const x = v[a] + ux * ((i + 0.5) / n) * l,
      z = v[a + 2] + uz * ((i + 0.5) / n) * l,
      r = (k: number) => rnd(Math.round((x + ox) * 8), Math.round((z + oz) * 8), k);
    if (r(0) < 0.06) continue;
    const loose = r(1) < 0.15,
      /* joints gape, and a broken stone has lost an end */ s0 = (i / n) * l + 0.006 + 0.03 * r(10) * r(10),
      s1 = ((i + 1) / n) * l - 0.006 - 0.03 * r(11) * r(11) - (r(12) < 0.1 ? (0.2 + 0.35 * r(13)) * (l / n) : 0),
      /* out of the line at either end */ o0 = 0.006 + (loose ? 0.11 : 0.026) * r(2),
      o1 = 0.006 + (loose ? 0.11 : 0.026) * r(3),
      /* over the band it lies on: front and back of either end; a loose one has tipped */ h = [4, 5, 6, 7].map((k) => 0.004 + (loose ? (k < 6 ? 0.008 : 0.06) : 0.034) * r(k) * r(k)),
      at = (s: number, o: number, up: number): [number, number, number] => [v[a] + ux * s - uz * o, v[a + 1] + (v[b + 1] - v[a + 1]) * (s / l) + up, v[a + 2] + uz * s + ux * o],
      f0 = at(s0, o0, h[0]),
      f1 = at(s1, o1, h[1]),
      b0 = at(s0, o0 - DEEP, h[2]),
      b1 = at(s1, o1 - DEEP, h[3]),
      low = (p: [number, number, number], d: number): [number, number, number] => [p[0], p[1] - d, p[2]];
    tone(x, z, 0.6 + 0.36 * r(8) - (r(9) < 0.15 ? 0.18 : 0));
    m.tq(...f0, ...f1, ...b1, ...b0);
    m.tq(...low(f0, 0.4), ...low(f1, 0.4), ...f1, ...f0);
    m.tq(...low(b1, 0.05), ...low(b0, 0.05), ...b0, ...b1);
    m.tq(...low(b0, 0.05), ...low(f0, 0.2), ...f0, ...b0);
    m.tq(...low(f1, 0.2), ...low(b1, 0.05), ...b1, ...f1);
  }
}
/** Broken lumps of concrete in a row from a to b: knee high at most, close together, now and then two side by side. */
function lumps(m: MB, v: Float32Array, a: number, b: number, ox: number, oz: number) {
  const dx = v[b] - v[a],
    dz = v[b + 2] - v[a + 2],
    l = Math.hypot(dx, dz),
    ux = dx / l,
    uz = dz / l,
    seed = [Math.round((v[a] + ox) * 4), Math.round((v[a + 2] + oz) * 4)];
  m.cast = 1;
  for (let s = 0, i = 0; s < l - 0.1; i++) {
    const r = (k: number) => rnd(seed[0] + i * 3.7, seed[1] - i * 1.3, k),
      w = 0.26 + 0.34 * r(0) * r(0) + (r(1) < 0.14 ? 0.22 : 0),
      twin = r(2) < 0.08;
    for (let e = 0; e < (twin ? 2 : 1); e++) {
      const side = (r(3) - 0.5) * 0.14 + (twin ? (e ? 0.2 : -0.16) : 0),
        x = v[a] + ux * (s + w / 2) - uz * side,
        z = v[a + 2] + uz * (s + w / 2) + ux * side,
        y = v[a + 1] + (v[b + 1] - v[a + 1]) * (s / l) - 0.02,
        high = Math.min(0.56, w * (0.6 + 0.5 * r(4 + e))),
        d = w * (0.6 + 0.5 * r(6 + e)),
        yaw = r(8 + e) * 6.283,
        C = Math.cos(yaw),
        S = Math.sin(yaw),
        /* a block knocked out of true: the top smaller and askew */ P = [0, 1, 2, 3, 4, 5, 6, 7].map((q): [number, number, number] => {
          const top = q > 3,
            k = top ? 0.5 + 0.35 * r(10 + q + e * 8) : 1,
            px = (q & 1 ? 1 : -1) * (w / 2) * k * (0.8 + 0.3 * r(20 + q + e * 8)) + (top ? (r(30 + e) - 0.5) * 0.3 * w : 0),
            pz = (q & 2 ? 1 : -1) * (d / 2) * k * (0.8 + 0.3 * r(40 + q + e * 8));
          return [x + px * C - pz * S, y + (top ? high * (0.72 + 0.28 * r(50 + q + e * 8)) : 0), z + px * S + pz * C];
        });
      m.mat(L.TOP, dirty(GREY, 0.14 * r(60 + e)), 0.6 + 0.3 * r(61 + e));
      m.weather(y - FOOT);
      m.tq(...P[0], ...P[4], ...P[5], ...P[1]);
      m.tq(...P[1], ...P[5], ...P[7], ...P[3]);
      m.tq(...P[3], ...P[7], ...P[6], ...P[2]);
      m.tq(...P[2], ...P[6], ...P[4], ...P[0]);
      m.tq(...P[4], ...P[6], ...P[7], ...P[5]);
    }
    s += w + (r(70) < 0.1 ? 0.25 * r(71) : 0.02);
  }
  m.cast = 0;
  m.weather();
}
/** ox, oz: the middle of the tile, so that stains go on across its border. */
export function walk(m: MB, w: Laid, ox: number, oz: number, turn: number, lod = 0) {
  m.world().weather();
  m.cast = 0;
  const { v, f } = w;
  if (w.kind === FACE || w.kind === BACK || w.kind === LUMP) {
    for (let q = 0; q < f.length; q += 2) (w.kind === LUMP ? lumps : kerb)(m, v, f[q] * 3, f[q + 1] * 3, ox, oz, w.kind === FACE && !lod);
    m.weather();
    return;
  }
  const [layer, c, k] = LOOK[w.kind],
    C = Math.cos(turn) / TILE[layer],
    S = Math.sin(turn) / TILE[layer],
    o = m.vn;
  for (let q = 0; q < v.length; q += 3) {
    const x = v[q],
      z = v[q + 2];
    /* sand and dirt lie in wide patches */ const d = noise3((x + ox) * 0.05 + 9, 2, (z + oz) * 0.05),
      e = noise3((x + ox) * 0.31, 8, (z + oz) * 0.31);
    m.mat(layer, w.kind === GREEN ? c : dirty(c, Math.min(0.75, Math.max(0, 1.7 * d - 0.45 + 0.5 * (e - 0.5))) * (w.kind === KERB ? 0.5 : 1)), k * (0.72 + 0.26 * noise3((x + ox) * 0.09, 0, (z + oz) * 0.09) + 0.22 * noise3((x + ox) * 0.45, 5, (z + oz) * 0.45)));
    m.v(x, v[q + 1], z, 0, 1, 0, x * C + z * S, z * C - x * S);
  }
  for (let q = 0; q < f.length; q += 3) m.t(o + f[q], o + f[q + 1], o + f[q + 2]);
}
