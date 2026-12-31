/** The tower on Jada-e Maiwand, the white pillar and the rocks of Pashtunistan Square. Pure: runs in the worker. */
import { lathe } from '../../../brick/bits';
import { dome, every, Mesh, prism, type Built, type Lod, type P } from '../../../brick/mesh';
import { LOW, MID, PILLAR, ROCKS, TOWER, Y } from './plan';
export const BLOCKS = ['tower', 'pillar', 'rocks', 'low'] as const;
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID),
    n = [40, 24, 14, 8][lod],
    few = [24, 16, 10, 6][lod];
  if (b === 'tower') {
    const { at, r, h } = TOWER,
      y = Y.tower;
    /* two low steps, a drum, the shaft with white rings, the balcony, a small dome */
    lathe(m, at, y, [[r, -0.4], [r, 0.3], [r - 1.2, 0.3], [r - 1.2, 0.6], [r - 2.4, 0.6], [r - 2.4, 0.9], [0, 0.9]], 'marble', n);
    lathe(m, at, y, [[2.6, 0.9], [2.6, 2.6], [2.35, 2.75], [1.9, 2.75]], 'marble', few);
    const top = h - 2.6,
      at0 = (v: number) => 1.55 - (0.45 * (v - 2.75)) / (top - 2.75),
      cuts = [2.75, 5.6, 8.5, top];
    for (let i = 0; i < 3; i++) {
      const u = cuts[i],
        v = cuts[i + 1];
      lathe(m, at, y, [[at0(u) + 0.12, u], [at0(u) + 0.12, u + 0.35], [at0(u), u + 0.4]], 'white', few);
      lathe(m, at, y, [[at0(u), u + 0.4], [at0(v), v]], 'blue', few);
    }
    lathe(m, at, y, [[at0(top), top], [1.75, top + 0.5], [1.75, top + 1.25], [1.6, top + 1.25], [1.6, top + 0.6], [0.8, top + 0.6]], 'white', few);
    lathe(m, at, y, [[0.8, top + 0.6], [0.8, top + 1.7], [0.95, top + 1.75], [0.95, top + 1.85], [0, top + 1.86]], 'blue', few);
    dome(m, at[0], at[1], y + top + 1.85, 0.85, 0.75, false);
  } else if (b === 'pillar') {
    const { at, r, h } = PILLAR,
      y = Y.pillar;
    lathe(m, at, y, [[r, -0.4], [r, 0.45], [r - 0.5, 0.5], [r - 0.5, 0.9], [2.4, 1]], 'white', n);
    lathe(m, at, y, [[2.2, 0.95], [2, 1.6], [1.75, 4.5], [1.8, h - 1.6], [1.6, h - 0.8], [1, h - 0.2], [0, h]], 'white', few);
  } else if (b === 'low')
    for (const { at, a, b: d, h, y } of LOW) {
      const p = [[-a, -d], [-a, d], [a, d], [a, -d]].map(([u, v]): P => [at[0] + u * 0.853 + v * 0.522, at[1] - u * 0.522 + v * 0.853]);
      prism(m, p, { y0: y - 0.5, roof: y + h, skin: 'white', roofSkin: 'cement', holes: (_, l) => (lod > 1 ? [] : every(l, 2.8, (x) => ({ a: x, y: y + 0.9, w: 0.7, h: 1.3, deep: 0.14, back: 'glass' }))) });
    }
  else
    ROCKS.forEach(([x, z, r, h], i) => {
      m.seed = i * 40;
      lathe(m, [x, z], Y.rocks, [[r, -0.3], [r * 0.94, h * 0.2], [r * 0.72, h * 0.46], [r * 0.4, h * 0.63], [0, h * 0.7]], 'rock', [17, 13, 9, 6][lod]);
    });
  return m.data();
}
