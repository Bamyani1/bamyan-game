/** Draws the kerbs, pavements, middle strips and islands of a city of tiles (valley/walk.ts). */
import { L, noise3, TILE, type MB, type RGB } from '../mb';
import { EARTH, FACE, GREEN, SLAB, STONE, type Laid } from '../../valley/walk';
const LOOK: Record<number, [number, RGB, number]> = {
  [SLAB]: [L.PAVE, [190, 183, 174], 0.76],
  [STONE]: [L.TOP, [216, 211, 202], 0.82],
  [EARTH]: [L.TOP, [166, 152, 134], 0.74],
  [GREEN]: [L.TOP, [122, 122, 88], 0.66],
};
const DIRT: RGB = [158, 134, 104],
  dirty = (c: RGB, t: number): RGB => [c[0] + (DIRT[0] - c[0]) * t, c[1] + (DIRT[1] - c[1]) * t, c[2] + (DIRT[2] - c[2]) * t];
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
/** ox, oz: the middle of the tile, so that stains go on across its border. */
export function walk(m: MB, w: Laid, ox: number, oz: number, turn: number) {
  m.world().weather();
  m.cast = 0;
  const { v, f } = w;
  if (w.kind === FACE) {
    for (let q = 0; q < f.length; q += 2) {
      const a = f[q] * 3,
        b = f[q + 1] * 3,
        d = Math.min(1, 1.5 * noise3((v[a] + ox) * 0.21, 3, (v[a + 2] + oz) * 0.21));
      m.mat(L.CONCRETE, dirty([222, 214, 200], 0.25 + 0.6 * d), 0.8);
      m.tq(v[a], v[a + 1] - 0.4, v[a + 2], v[b], v[b + 1] - 0.4, v[b + 2], v[b], v[b + 1], v[b + 2], v[a], v[a + 1], v[a + 2]);
    }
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
    m.mat(layer, w.kind === GREEN ? c : dirty(c, Math.min(0.75, Math.max(0, 1.7 * d - 0.45 + 0.5 * (e - 0.5)))), k * (0.72 + 0.26 * noise3((x + ox) * 0.09, 0, (z + oz) * 0.09) + 0.22 * noise3((x + ox) * 0.45, 5, (z + oz) * 0.45)));
    m.v(x, v[q + 1], z, 0, 1, 0, x * C + z * S, z * C - x * S);
  }
  for (let q = 0; q < f.length; q += 3) m.t(o + f[q], o + f[q + 1], o + f[q + 2]);
}
