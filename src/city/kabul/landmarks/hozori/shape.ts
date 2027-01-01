/** The goals on Chaman-e Hozori: frames of welded pipe without nets, or two heaps of stones. Pure: runs in the worker. */
import { Mesh, type Built, type Lod, type P, type V } from '../../../brick/mesh';
import { boulder, hash } from '../hissar/shape';
import ground from './ground.json';
import { MID, PITCHES, WIDE } from './plan';
export { MID };
export const BLOCKS = ['goals'] as const;
/** A pipe from A to B, r thick. */
function pipe(m: Mesh, A: V, B: V, r: number) {
  const n = [8, 6, 4, 3][m.lod],
    d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
    l = Math.hypot(...d),
    u = Math.abs(d[1]) > 0.7 * l ? [1, 0, 0] : [0, 1, 0],
    cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    e = cross(d, u).map((v, _, a) => v / Math.hypot(...a)),
    f = cross(d, e).map((v) => v / l),
    at = (o: V, i: number): V => {
      const a = (i / n) * Math.PI * 2;
      return [0, 1, 2].map((k) => o[k] + r * (Math.cos(a) * e[k] + Math.sin(a) * f[k])) as V;
    };
  for (let i = 0; i < n; i++) m.quad([at(A, i), at(A, i + 1), at(B, i + 1), at(B, i)], [i * 0.05, 0, i * 0.05 + 0.05, 0, i * 0.05 + 0.05, l, i * 0.05, l], 'white', 0.8, [0.3, 9, 0.3, 9, 9, 9, 9, 9]);
}
function goal(m: Mesh, [x, z, y]: number[], out: P, half: number, high: number) {
  const at = (u: number, h: number, back = 0): V => [x + WIDE[0] * u + out[0] * back, y + h, z + WIDE[1] * u + out[1] * back];
  for (const s of [-1, 1]) {
    pipe(m, at(s * half, -0.5), at(s * half, high), 0.05);
    if (m.lod < 3) {
      /* a slanting stay behind each post */ pipe(m, at(s * half, high - 0.1), at(s * half, -0.3, 1.5), 0.03);
      pipe(m, at(s * half, 0.05), at(s * half, 0.05, 1.3), 0.03);
    }
  }
  pipe(m, at(-half - 0.05, high), at(half + 0.05, high), 0.05);
}
export function build(_: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  PITCHES.forEach((p, i) =>
    (ground.goals[i] as number[][]).forEach((q, k) => {
      const l = Math.hypot(q[0] - p.at[0], q[1] - p.at[1]),
        out: P = [(q[0] - p.at[0]) / l, (q[1] - p.at[1]) / l];
      m.seed = i * 9 + k * 4;
      if (!p.stones) return goal(m, q, out, i ? 2.5 : 3, i ? 2 : 2.2);
      if (lod < 3)
        for (const s of [-1, 1])
          for (let n = 0; n < 5; n++) {
            const h = (o: number) => hash(i * 31 + k * 17 + s * 5 + n + o * 7);
            boulder(m, q[0] + WIDE[0] * s * 2 + (h(1) - 0.5) * 0.5, q[1] + WIDE[1] * s * 2 + (h(2) - 0.5) * 0.5, q[2] + (n > 3 ? 0.22 : 0.06), 0.16 + 0.1 * h(3), i * 50 + k * 20 + s * 9 + n);
          }
    }),
  );
  return m.data();
}
