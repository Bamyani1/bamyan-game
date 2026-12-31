/** Draws the kerbs, pavements, middle strips and islands of a city of tiles (valley/walk.ts). */
import { L, noise3, TILE, type MB, type RGB } from '../mb';
import { EARTH, FACE, GREEN, SLAB, STONE, type Laid } from '../../valley/walk';
const LOOK: Record<number, [number, RGB, number]> = {
  [SLAB]: [L.CONCRETE, [222, 211, 194], 0.8],
  [STONE]: [L.CONCRETE, [244, 238, 226], 0.9],
  [EARTH]: [L.MUD, [214, 196, 168], 0.78],
  [GREEN]: [L.MUD, [138, 146, 84], 0.72],
};
/** ox, oz: the middle of the tile, so that stains go on across its border. */
export function walk(m: MB, w: Laid, ox: number, oz: number) {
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
    s = 1 / TILE[layer],
    o = m.vn;
  for (let q = 0; q < v.length; q += 3) {
    const x = v[q] + ox,
      z = v[q + 2] + oz;
    m.mat(layer, c, k * (0.82 + 0.3 * noise3(x * 0.11, 0, z * 0.11) + 0.1 * noise3(x * 0.7, 5, z * 0.7)));
    m.v(v[q], v[q + 1], v[q + 2], 0, 1, 0, v[q] * s, v[q + 2] * s);
  }
  for (let q = 0; q < f.length; q += 3) m.t(o + f[q], o + f[q + 1], o + f[q + 2]);
}
