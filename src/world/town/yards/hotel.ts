/** Dress of a tall building: stone ground floor, floor bands, balconies, entrance with a canopy. How it looks is a guess. */
import { hex, L, type MB, type RGB } from '../mb';
import type { Plan } from '../house';
import type { House, Town } from '../layout';
import { here } from '../../../city';
import { PALE } from './palette';
export const isTall = (H: House) => H.k !== 'mud' && H.k !== 'mosque' && H.h > 7.4;
/** Paint of tall houses in a city of tiles by their kind, measured from photographs (sangar/kabul/colours.csv). */
const TONES: Record<string, RGB[]> = Object.fromEntries(
  Object.entries({
    T02: [0xc6bbb4, 0xeadcc4, 0xd8c6b0],
    T03: [0xead6bd, 0xd4bea5, 0xb4afa6, 0xe3b9a8, 0xd9d6c8],
    T05: [0xe7e8e0, 0xd8cbb4, 0xc4b69c],
    T06: [0xb7aea2, 0xaea390, 0x9f9c96],
    T07: [0xdcd3b0, 0xf4f0ea, 0xd5d5d4, 0xe6d3c8],
    T08: [0xdbd1b6, 0xd2c1a3, 0xe0d2c6, 0xe5e5e5, 0xc8c6c8],
    T09: [0xb6b2ac, 0xa8a49e],
    T10: [0xddb5b0, 0xf4f2e0, 0xa9cbc9, 0xcdb994, 0xc9bfae, 0xc3d3bd, 0xe2cf9a, 0xa9a59f, 0xe6dccb],
    T11: [0xcaaba1, 0xc9bfb2, 0xe3cca6, 0xc4bca4, 0xaec2b7],
    T12: [0xb1ab96, 0xb79f86, 0xc2b9a6],
    T16: [0xe6dcc6, 0xd8cbb4, 0xc3d3bd, 0xe3c9b4],
  }).map(([t, l]) => [t, l.map(hex)]),
);
export const tone = (H: House): RGB => {
  if (H.pale) return PALE[Math.floor(((H.s * 61.7) % 1) * PALE.length)];
  const l = (H.t && TONES[H.t]) || [[232, 212, 176] as RGB];
  return l[Math.floor(((H.s * 61.7) % 1) * l.length)];
};
/** A city of tiles has tall houses by the hundred: from the middle distance on they get a leaner form. Bamyan keeps its own. */
export const sparse = () => here?.core === 0;
export const floorsOf = (H: House) => H.floors ?? Math.round(H.h / 3.2);
/** Does a road of a city run closer than this to the wall, anywhere from u0 to u1 along it? */
const road = (H: House, e: Plan['edges'][0], T: Town, u0: number, u1: number, out: number) => {
  if (!H.t) return false;
  for (let u = u0; ; u = Math.min(u1, u + 1.5)) {
    if (T.edge(e.x + e.ax * u - e.az * out, e.z + e.az * u + e.ax * out).d < 0.3) return true;
    if (u >= u1) return false;
  }
};
/** Depth of each stone step before a raised door: steeper where a lane passes close by. */
export const tread = (H: House, e: Plan['edges'][0], c: number, n: number, T: Town) => (n > 2 && road(H, e, T, c, c, 0.9 + n * 0.29) ? 0.2 : 0.29);
/** Landing in front of the door and a stair down along the wall: middle of the door, height of the landing, number of steps, half its length, its depth. */
export function flight(H: House, P: Plan, T: Town): { c: number; y: number; n: number; w: number; d: number } | null {
  const e = P.edges[P.fe],
    d = e?.ops.find((o) => o.t === 'd');
  if (!d) return null;
  const c = (d.x0 + d.x1) / 2,
    y = d.y0 - 0.03,
    g = (u: number) => T.height(e.x + e.ax * u - e.az, e.z + e.az * u + e.ax);
  if (y - g(c) < 1.6) return null;
  const steps = (w: number) => {
    let n = 1;
    while (n < 28 && y - n * 0.2 > g(c + w + n * 0.29) + 0.1) n++;
    return n;
  };
  const n = steps(2.6);
  if (!road(H, e, T, c - 2.6, c + 2.6 + n * 0.29, 2.5)) return { c, y, n, w: 2.6, d: 2.5 };
  /* no room for the broad one: a narrow stair close to the wall */ return { c, y, n: steps(1), w: 1, d: 1.1 };
}
/** Room for the canopy before the door: in a narrow lane of a city its posts would stand in the way. */
export const porch = (H: House, P: Plan, T: Town) => {
  const e = P.edges[P.fe],
    d = e?.ops.find((o) => o.t === 'd');
  if (!H.t || !d || H.t === 'T16') return !H.t;
  const c = (d.x0 + d.x1) / 2;
  return [-2.6, 0, 2.6].every((u) => T.edge(e.x + e.ax * (c + u) - e.az * 2.6, e.z + e.az * (c + u) + e.ax * 2.6).d > 0.3);
};
const STONE: RGB = [232, 218, 196],
  RAIL: RGB = [70, 78, 84];
/** entry: only the way in, the rest is drawn by street/facade.ts */
export function dress(m: MB, H: House, P: Plan, T: Town, lod: number, entry = false) {
  const n = floorsOf(H),
    fh = H.h / n,
    spare = lod > 0 && sparse();
  /* bands, balconies and the canopy are thinner than a point of the picture from there on */ if (spare && lod > 1) return;
  m.weather();
  for (const e of P.edges) {
    if (e.l < 1) continue;
    m.frame(e.x, 0, e.z, e.ax, e.az);
    m.cast = 0;
    // stone ground floor, in pieces between the openings
    if (!H.t) {
      m.mat(L.STONE, STONE);
      const y1 = H.y + fh - 0.12,
        cut = e.ops.filter((o) => o.y0 < y1).sort((a, b) => a.x0 - b.x0);
      let x = -0.06;
      const put = (a: number, b: number, lo: number, hi: number) => {
        if (b - a > 0.05 && hi - lo > 0.05) m.tq(a, lo, 0.06, b, lo, 0.06, b, hi, 0.06, a, hi, 0.06);
      };
      for (const o of cut) {
        put(x, o.x0, H.lo, y1);
        put(o.x0, o.x1, H.lo, o.y0);
        put(o.x0, o.x1, o.y1, y1);
        x = o.x1;
      }
      put(x, e.l + 0.06, H.lo, y1);
    }
    m.mat(L.CONCRETE, [240, 232, 216]);
    m.cast = lod ? 0 : 2;
    for (let f = 1; f < n && !(entry && e.s); f++) {
      const y = H.y + fh * f - 0.12;
      m.box(-0.1, y, 0, e.l + 0.1, y + 0.16, 0.12, spare ? 4 | 16 : 1 | 2 | 4 | 8 | 16);
    }
    if (e !== P.edges[P.fe]) continue;
    // balconies in front of every second window from the first floor up
    for (let f = 1; f < n && !entry; f++) {
      const W = e.ops.filter((o) => o.t === 'w' && o.y0 > H.y + fh * f && o.y0 < H.y + fh * (f + 1)).sort((a, b) => a.x0 - b.x0);
      W.forEach((o, i) => {
        if (i % 2 !== 0 || (H.t && (H.s * 43.1) % 1 > 0.35)) return;
        const a = o.x0 - 0.45,
          b = o.x1 + 0.45,
          y = H.y + fh * f - 0.02;
        m.mat(L.CONCRETE, [226, 218, 202]).box(a, y - 0.1, 0, b, y + 0.06, 1.15, 63);
        m.mat(L.METAL, RAIL);
        if (lod > 1) {
          m.box(a, y + 0.85, 1.08, b, y + 0.95, 1.13, 31);
          return;
        }
        if (spare) {
          m.box(a, y + 0.98, 1.06, b, y + 1.04, 1.12, 4 | 16);
          m.box(a - 0.025, y + 0.98, 0, a + 0.025, y + 1.04, 1.12, 2);
          m.box(b - 0.025, y + 0.98, 0, b + 0.025, y + 1.04, 1.12, 1);
          for (let j = 0; j < 5; j++) m.bar(a + ((b - a) * j) / 4, y, y + 1, 1.09, 0.02, 3);
          return;
        }
        m.box(a, y + 0.98, 1.06, b, y + 1.04, 1.12);
        for (const q of [a, b]) m.box(q - 0.025, y + 0.98, 0, q + 0.025, y + 1.04, 1.12);
        const k = lod ? 4 : Math.round((b - a) / 0.13);
        for (let j = 0; j <= k; j++) {
          const u = a + ((b - a) * j) / k;
          m.box(u - 0.01, y, 1.08, u + 0.01, y + 1, 1.1, 1 | 2 | 16 | 32);
        }
      });
    }
    const F = lod < 2 ? flight(H, P, T) : null;
    if (F) {
      m.cast = 2;
      m.mat(L.CONCRETE, [226, 218, 202]);
      const s = F.w > 2 ? 2 : 1;
      m.box(F.c - F.w, H.lo, 0, F.c + F.w, F.y, F.d, 63);
      for (let i = 0; i < F.n; i++) m.box(F.c + F.w + i * 0.29, H.lo, 0.1, F.c + F.w + (i + 1) * 0.29, F.y - (i + 1) * 0.2, s, 63);
      m.mat(L.METAL, RAIL);
      const x1 = F.c + F.w + F.n * 0.29,
        dn = F.n * 0.2,
        z = F.d - 0.05;
      m.box(F.c - F.w + 0.05, F.y + 0.95, z - 0.05, F.c + F.w, F.y + 1, z, 63);
      m.rod(F.c + F.w, F.y + 0.97, s - 0.05, x1, F.y - dn + 0.97, s - 0.05, 0.025, 5);
      if (!lod) {
        for (let u = F.c - F.w + 0.1; u < F.c + F.w; u += 0.64) m.rod(u, F.y, z - 0.03, u, F.y + 0.97, z - 0.03, 0.016, 4);
        for (let i = 0; i <= F.n; i += 2) m.rod(F.c + F.w + i * 0.29, F.y - i * 0.2 - 0.2, s - 0.05, F.c + F.w + i * 0.29, F.y - i * 0.2 + 0.97, s - 0.05, 0.016, 4);
      }
    }
    const d = e.ops.find((o) => o.t === 'd');
    if (!d || H.shops || !porch(H, P, T)) continue;
    const c = (d.x0 + d.x1) / 2,
      y = d.y1 + 0.35;
    m.cast = 2;
    m.mat(L.CONCRETE, [236, 228, 212]).box(c - 2.6, y, 0, c + 2.6, y + 0.22, 2.6, 63);
    m.mat(L.STONE, STONE);
    for (const s of [-1, 1]) m.box(c + s * 2.3 - 0.17, H.lo, 2.1, c + s * 2.3 + 0.17, y, 2.44, 51);
    m.mat(L.WINALU, [150, 156, 160]);
    m.cast = 0;
    for (const s of [-1, 1]) {
      const a = s < 0 ? c - 2.1 : d.x1 + 0.12,
        b = s < 0 ? d.x0 - 0.12 : c + 2.1;
      m.glow = 160;
      m.face(a, d.y0 + 0.1, b, d.y1, 0.08);
      m.glow = 0;
    }
  }
  m.cast = 2;
  m.world();
}
