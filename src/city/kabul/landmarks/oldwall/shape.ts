/** The old city wall on Koh-e Sher Darwaza: field stone in mud that climbs in steps, broken from the top. Pure: runs in the worker. */
import { Mesh, type Built, type Lod } from '../../../brick/mesh';
import type { Stop } from '../hissar/plan';
import { boulder, wall } from '../hissar/shape';
import { MID, RUN, STOPS, THICK } from './plan';
export { MID };
export const BLOCKS = Array.from({ length: Math.ceil((STOPS.length - 1) / RUN) }, (_, i) => String(i));
const hash = (n: number) => {
  const s = Math.sin(n * 91.7 + 47.3) * 24634.6345;
  return s - Math.floor(s);
};
export function build(b: string, lod: Lod): Built {
  const m = new Mesh(lod, MID),
    k = +b * RUN,
    S = STOPS.slice(k, k + RUN + 1),
    /* its outer face looks away from the city, to the south and west */ L = S.map(([x, z, t, g], i): Stop => {
      const p = STOPS[Math.max(0, k + i - 1)],
        q = STOPS[Math.min(STOPS.length - 1, k + i + 1)],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [x - ((q[1] - p[1]) / l) * (THICK / 2), z + ((q[0] - p[0]) / l) * (THICK / 2), t, g];
    });
  m.seed = k;
  for (let i = 0; i < L.length - 1; ) {
    /* steep parts climb in short steps, flat ones run on */
    const steep = (j: number) => Math.abs(L[j + 1][3] - L[j][3]) / Math.hypot(L[j + 1][0] - L[j][0], L[j + 1][1] - L[j][1]) > 0.22;
    let j = i + 1;
    while (j < L.length - 1 && steep(j) === steep(i)) j++;
    const low = L[i][2] - L[i][3] < 3.2;
    wall(m, { p: L.slice(i, j + 1), worn: low ? 1 : 0.45 + 0.5 * hash(k + i), step: steep(i) ? 4.2 : undefined, teeth: low ? 0 : 0.25 * hash(k + i + 5) }, k + i, THICK);
    i = j;
  }
  if (lod < 3)
    S.forEach(([x, z, , g], i) => {
      for (let n = 0; n < 4; n++) {
        const h = (o: number) => hash((k + i) * 17 + n * 5 + o),
          e = (h(0) < 0.5 ? -1 : 1) * (THICK / 2 + 0.4 + 2 * h(1)),
          q = S[Math.min(S.length - 1, i + 1)],
          p = S[Math.max(0, i - 1)],
          l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        boulder(m, x - ((q[1] - p[1]) / l) * e, z + ((q[0] - p[0]) / l) * e, g + 0.1, 0.3 + 0.6 * h(2), (k + i) * 4 + n);
      }
    });
  return m.data();
}
