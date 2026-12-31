/** Draws the kerbs, pavements, middle strips and islands of a city of tiles (valley/walk.ts). */
import { L, noise3, TILE, type MB, type RGB } from '../mb';
import { EARTH, FACE, GREEN, SLAB, STONE, type Laid } from '../../valley/walk';
const LOOK: Record<number, [number, RGB, number]> = {
  [SLAB]: [L.PAVE, [196, 188, 178], 0.86],
  [STONE]: [L.TOP, [222, 218, 210], 0.92],
  [EARTH]: [L.TOP, [178, 156, 126], 0.86],
  [GREEN]: [L.TOP, [126, 136, 74], 0.8],
};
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
    m.mat(L.CONCRETE, [232, 224, 210], 0.82);
    for (let q = 0; q < f.length; q += 2) {
      const a = f[q] * 3,
        b = f[q + 1] * 3;
      m.tq(v[b], v[b + 1] - 0.4, v[b + 2], v[a], v[a + 1] - 0.4, v[a + 2], v[a], v[a + 1], v[a + 2], v[b], v[b + 1], v[b + 2]);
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
    m.mat(layer, c, k * (0.84 + 0.22 * noise3((x + ox) * 0.09, 0, (z + oz) * 0.09) + 0.14 * noise3((x + ox) * 0.5, 5, (z + oz) * 0.5)));
    m.v(x, v[q + 1], z, 0, 1, 0, x * C + z * S, z * C - x * S);
  }
  for (let q = 0; q < f.length; q += 3) m.t(o + f[q], o + f[q + 1], o + f[q + 2]);
}
