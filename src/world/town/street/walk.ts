/** Draws the kerbs, pavements, gutters, middle strips and islands of a city of tiles (valley/walk.ts). */
import { L, noise3, TILE, type MB, type RGB } from '../mb';
import { BACK, DRAIN, EARTH, FACE, GREEN, KERB, LUMP, SLAB, STONE, type Laid } from '../../valley/walk';
/** Tints of the flat layers come out a little yellow (material.ts), so grey concrete is given a little blue. */
const GREY: RGB = [164, 157, 182];
/** Broken concrete, not a flat layer: plain grey. */
const ROUGH: RGB = [150, 149, 146];
/** Kerbstones: cast concrete, greyer than the walls. */
const CAST: RGB = [184, 188, 192];
/** The same concrete swept (street.clean): no dust lies on it, and the blue would show. */
const SWEPT: RGB = [172, 169, 170];
const LOOK: Record<number, [number, RGB, number]> = {
  [SLAB]: [L.WALK, [194, 180, 176], 0.76],
  [STONE]: [L.TOP, [216, 211, 202], 0.82],
  /* trodden earth, and grass on it */ [EARTH]: [L.ROOF, [176, 160, 140], 0.8],
  [GREEN]: [L.ROOF, [126, 138, 82], 0.78],
  [KERB]: [L.CONCRETE, CAST, 0.86],
  [DRAIN]: [L.GUTTER, GREY, 0.42],
};
/** clean: the player chose the clean look of the city (tidy() in core/wear.ts). Kerbs are then whole and in line, the broken row in the middle is a low wall, the gutter is swept, and nothing is tinted with dirt. Only looks: what is solid stays as it is. The worker sets it. */
export const street = { clean: false };
const DIRT: RGB = [158, 134, 104],
  dirty = (c: RGB, t: number): RGB => (street.clean ? c : [c[0] + (DIRT[0] - c[0]) * t, c[1] + (DIRT[1] - c[1]) * t, c[2] + (DIRT[2] - c[2]) * t]),
  /** 0 to 1 from a place, another for each k */ rnd = (x: number, z: number, k: number) => {
    const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
    return s - Math.floor(s);
  },
  /** kerbstones are so long and so deep */ STONES = 0.95,
  DEEP = 0.26,
  /** The city's wear lays a skirt of dust on the foot of every wall. A kerb or a lump is all foot and would turn brown, so its foot is said to lie this far below it. */ FOOT = 1.7;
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
/** One side of a kerb from a to b, the raised ground at (dz, -dx). Close by it is single stones, set in line; now and then one has sunk, lost an end or is gone. */
function kerb(m: MB, v: Float32Array, a: number, b: number, ox: number, oz: number, stones: boolean) {
  const dx = v[b] - v[a],
    dz = v[b + 2] - v[a + 2],
    l = Math.hypot(dx, dz),
    tone = (x: number, z: number, k: number) => m.mat(L.CONCRETE, dirty(CAST, 0.12 * Math.min(1, 1.5 * noise3((x + ox) * 0.21, 3, (z + oz) * 0.21))), k);
  m.weather(Math.min(v[a + 1], v[b + 1]) - FOOT);
  tone(v[a], v[a + 2], stones && !street.clean ? 0.75 : 0.9);
  m.tq(v[a], v[a + 1] - 0.4, v[a + 2], v[b], v[b + 1] - 0.4, v[b + 2], v[b], v[b + 1], v[b + 2], v[a], v[a + 1], v[a + 2]);
  if (!stones || l < 0.3 || street.clean) return;
  const ux = dx / l,
    uz = dz / l,
    n = Math.max(1, Math.round(l / STONES));
  for (let i = 0; i < n; i++) {
    const x = v[a] + ux * ((i + 0.5) / n) * l,
      z = v[a + 2] + uz * ((i + 0.5) / n) * l,
      r = (k: number) => rnd(Math.round((x + ox) * 8), Math.round((z + oz) * 8), k);
    if (r(0) < 0.012) continue;
    const loose = r(1) < 0.05,
      /* joints gape, and a broken stone has lost an end */ s0 = (i / n) * l + 0.005 + 0.015 * r(10) * r(10),
      s1 = ((i + 1) / n) * l - 0.005 - 0.015 * r(11) * r(11) - (r(12) < 0.05 ? (0.2 + 0.35 * r(13)) * (l / n) : 0),
      /* out of the line at either end */ o0 = 0.006 + (loose ? 0.05 : 0.01) * r(2),
      o1 = 0.006 + (loose ? 0.05 : 0.01) * r(3),
      /* over the band it lies on: front and back of either end; a loose one has tipped */ h = [4, 5, 6, 7].map((k) => 0.004 + (loose ? (k < 6 ? 0.008 : 0.035) : 0.012) * r(k) * r(k)),
      at = (s: number, o: number, up: number): [number, number, number] => [v[a] + ux * s - uz * o, v[a + 1] + (v[b + 1] - v[a + 1]) * (s / l) + up, v[a + 2] + uz * s + ux * o],
      f0 = at(s0, o0, h[0]),
      f1 = at(s1, o1, h[1]),
      b0 = at(s0, o0 - DEEP, h[2]),
      b1 = at(s1, o1 - DEEP, h[3]),
      low = (p: [number, number, number], d: number): [number, number, number] => [p[0], p[1] - d, p[2]];
    tone(x, z, 0.88 + 0.12 * r(8) - (r(9) < 0.08 ? 0.08 : 0));
    m.tq(...f0, ...f1, ...b1, ...b0);
    m.tq(...low(f0, 0.4), ...low(f1, 0.4), ...f1, ...f0);
    m.tq(...low(b1, 0.05), ...low(b0, 0.05), ...b0, ...b1);
    m.tq(...low(b0, 0.05), ...low(f0, 0.2), ...f0, ...b0);
    m.tq(...low(f1, 0.2), ...low(b1, 0.05), ...b1, ...f1);
  }
}
/** Broken lumps of concrete in a row from a to b: knee high at most, lying against each other, now and then two side by side. Each is a ring of five or six corners, a shoulder and a slanting broken top; further off a plain stump. */
function lumps(m: MB, v: Float32Array, a: number, b: number, ox: number, oz: number, lod: number) {
  const dx = v[b] - v[a],
    dz = v[b + 2] - v[a + 2],
    l = Math.hypot(dx, dz),
    ux = dx / l,
    uz = dz / l,
    seed = [Math.round((v[a] + ox) * 4), Math.round((v[a + 2] + oz) * 4)];
  type P = [number, number, number];
  m.cast = 1;
  if (street.clean) {
    /* the same row whole: a low wall of poured concrete, wide at the foot */ const at = (s: number, o: number, up: number): P => [v[a] + ux * s - uz * o, v[a + 1] + (v[b + 1] - v[a + 1]) * (s / l) + up - 0.03, v[a + 2] + uz * s + ux * o],
      cut = (s: number): P[] => [at(s, -0.2, 0), at(s, -0.2, 0.12), at(s, -0.1, 0.55), at(s, 0.1, 0.55), at(s, 0.2, 0.12), at(s, 0.2, 0)],
      A = cut(-0.02),
      B = cut(l + 0.02);
    m.mat(L.CONCRETE, [176, 175, 171], 0.9);
    m.weather(v[a + 1] - 1.7);
    for (let q = 0; q < 5; q++) m.tq(...A[q], ...A[q + 1], ...B[q + 1], ...B[q]);
    m.tq(...A[5], ...A[4], ...A[1], ...A[0]);
    m.tq(...A[4], ...A[3], ...A[2], ...A[1]);
    m.tq(...B[0], ...B[1], ...B[4], ...B[5]);
    m.tq(...B[1], ...B[2], ...B[3], ...B[4]);
    m.cast = 0;
    m.weather();
    return;
  }
  for (let s = 0, i = 0; s < l - 0.1; i++) {
    const r = (k: number) => rnd(seed[0] + i * 3.7, seed[1] - i * 1.3, k),
      w = 0.3 + 0.32 * r(0) * r(0) + (r(1) < 0.14 ? 0.2 : 0),
      twin = r(2) < 0.1;
    for (let e = 0; e < (twin ? 2 : 1); e++) {
      const R = (k: number) => r(k + e * 100),
        side = (R(3) - 0.5) * 0.16 + (twin ? (e ? 0.22 : -0.18) : 0),
        x = v[a] + ux * (s + w / 2) - uz * side,
        z = v[a + 2] + uz * (s + w / 2) + ux * side,
        y = v[a + 1] + (v[b + 1] - v[a + 1]) * (s / l) - 0.03,
        high = Math.min(0.52, w * (0.55 + 0.55 * R(4))),
        d = w * (0.7 + 0.5 * R(6)),
        yaw = R(8) * 6.283,
        C = Math.cos(yaw),
        S = Math.sin(yaw),
        n = lod ? 4 : R(9) < 0.5 ? 5 : 6,
        /* the top has broken off to one side */ lx = (R(10) - 0.5) * 0.3 * w,
        lz = (R(11) - 0.5) * 0.3 * d,
        ring = (wide: number, up: number, k: number, lean: number): P[] =>
          Array.from({ length: n }, (_, q) => {
            const t = ((q + 0.6 * (R(20 + q) - 0.5)) / n) * 6.283,
              g = wide * (0.8 + 0.4 * R(k + q)),
              px = (Math.cos(t) * g * w) / 2 + lx * lean,
              pz = (Math.sin(t) * g * d) / 2 + lz * lean;
            return [x + px * C - pz * S, y + up * (0.66 + 0.34 * R(k + 10 + q)), z + px * S + pz * C];
          }),
        rings = lod ? [ring(1, 0, 30, 0), ring(0.6, high, 70, 1)] : [ring(1, 0, 30, 0), ring(0.92, high * 0.62, 50, 0.4), ring(0.5, high, 70, 1)],
        top = rings[rings.length - 1],
        mid = top.reduce((c, p) => [c[0] + p[0] / n, c[1] + p[1] / n, c[2] + p[2] / n], [0, 0.015, 0] as P);
      m.mat(L.CONCRETE, ROUGH, 0.74 + 0.26 * R(61));
      /* all of a lump would lie in the dust skirt of the city's wear; only its top takes dust */ m.weather(y - 1.7);
      for (let g = 1; g < rings.length; g++) for (let q = 0; q < n; q++) m.tq(...rings[g - 1][(q + 1) % n], ...rings[g - 1][q], ...rings[g][q], ...rings[g][(q + 1) % n]);
      if (n === 4) m.tq(...top[0], ...top[3], ...top[2], ...top[1]);
      else {
        for (let q = 0; q + 2 <= n; q += 2) m.tq(...mid, ...top[(q + 2) % n], ...top[q + 1], ...top[q]);
        if (n & 1) m.tq(...mid, ...top[0], ...top[n - 1], ...top[n - 1]);
      }
    }
    s += w * (r(70) < 0.08 ? 1.3 : 0.86);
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
    for (let q = 0; q < f.length; q += 2) w.kind === LUMP ? lumps(m, v, f[q] * 3, f[q + 1] * 3, ox, oz, lod) : kerb(m, v, f[q] * 3, f[q + 1] * 3, ox, oz, w.kind === FACE && !lod);
    m.weather();
    return;
  }
  const [layer, c0, k0] = LOOK[w.kind],
    c = street.clean && c0 === GREY ? SWEPT : c0,
    /* a swept gutter is pale concrete */ k = street.clean && w.kind === DRAIN ? 0.7 : k0,
    C = Math.cos(turn) / TILE[layer],
    S = Math.sin(turn) / TILE[layer],
    o = m.vn;
  for (let q = 0; q < v.length; q += 3) {
    const x = v[q],
      z = v[q + 2];
    /* sand and dirt lie in wide patches */ const d = noise3((x + ox) * 0.05 + 9, 2, (z + oz) * 0.05),
      e = noise3((x + ox) * 0.31, 8, (z + oz) * 0.31);
    m.mat(layer, w.kind === GREEN ? c : dirty(c, Math.min(0.75, Math.max(0, 1.7 * d - 0.45 + 0.5 * (e - 0.5))) * (w.kind === KERB ? 0.5 : 1)), k * (street.clean ? 0.9 + 0.1 * noise3((x + ox) * 0.09, 0, (z + oz) * 0.09) : 0.72 + 0.26 * noise3((x + ox) * 0.09, 0, (z + oz) * 0.09) + 0.22 * noise3((x + ox) * 0.45, 5, (z + oz) * 0.45)));
    m.v(x, v[q + 1], z, 0, 1, 0, x * C + z * S, z * C - x * S);
  }
  for (let q = 0; q < f.length; q += 3) m.t(o + f[q], o + f[q + 1], o + f[q + 2]);
}
