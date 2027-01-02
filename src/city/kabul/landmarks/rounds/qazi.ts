/** The slender tower in the middle of Bagh-e Qazi. Pure: runs in the worker. */
import { slab } from '../../../brick/bits';
import { type Face, type Hole, type Mesh, type Skin, type V } from '../../../brick/mesh';
import { Frame } from '../kit';
import { QAZI } from './plan';
const { at, y: Y, h: H } = QAZI;
/** One of four leaning faces: half its width by the height; a is counted from its middle. */
const lean = (f: Frame, half: (h: number) => number): Face => (a, h, d) => {
  const w = half(h);
  return f.q(a * (w / half(0)), w + d, Y + h);
};
export function qazi(m: Mesh) {
  const L = m.lod,
    /** foot, waist, shaft */ HALF = [
      [0.55, 2.9],
      [5.6, 1.35],
      [H - 2, 0.62],
    ],
    half = (h: number) => {
      if (h < HALF[0][0]) return HALF[0][1];
      const i = h > HALF[1][0] ? 1 : 0,
        t = Math.min(1, (h - HALF[i][0]) / (HALF[i + 1][0] - HALF[i][0]));
      return HALF[i][1] + (HALF[i + 1][1] - HALF[i][1]) * (i ? t : 1 - (1 - t) ** 1.6);
    };
  for (let i = 0; i < 4; i++) {
    const f = new Frame(at, (i * Math.PI) / 2 + 0.06),
      F = lean(f, half),
      up: Face = (a, h, d) => f.q(a, d, Y + h),
      step = (r: number, lo: number, hi: number, s: Skin) => {
        m.sheet((a, h, d) => up(a, h, r + d), -r, r, lo, hi, { skin: s, foot: 0 });
        m.quad([up(-r, hi, r), up(r, hi, r), up(0, hi, 0), up(0, hi, 0)] as [V, V, V, V], [0, 0, r * 2, 0, r, r, r, r], s);
      };
    m.seed = i * 19;
    step(3.7, -0.5, 0.25, 'cement');
    step(3.3, 0.25, 0.55, 'cement');
    const W = half(0),
      gate: Hole[] = L < 3 ? [{ a: 0, y: 0.55, w: W * 0.58, h: 1.5, rise: 1.45, deep: 0.5, back: null, door: true }] : [],
      rows = L > 1 ? 2 : 6;
    for (let k = 0; k < rows; k++) {
      const [lo, hi] = L > 1 ? [[0.55, 5.6], [5.6, H - 2]][k] : k ? [3.6 + (k - 1) * 0.5, k === 5 ? 5.6 : 3.6 + k * 0.5] : [0.55, 3.6];
      m.sheet(F, -W, W, lo, hi, { skin: 'white', holes: k ? [] : gate, foot: 0.5, step: 1.2 });
    }
    if (L < 2) m.sheet(F, -W, W, 5.6, H - 2, { skin: 'white' });
    for (const [h, t, o] of [[5.6, 0.3, 0.16], [9.4, 0.22, 0.1], [H - 2, 0.3, 0.2]]) slab(m, (a, v, d) => f.q(a, half(h) + d, Y + v), -half(h) - o, half(h) + o, h - t / 2, h + t / 2, -0.1, o, 'block');
    /* the top runs out in a point */ const r = 0.62;
    m.quad([f.q(-r, r, Y + H - 1.85), f.q(r, r, Y + H - 1.85), f.q(0, 0, Y + H), f.q(0, 0, Y + H)], [0, 0, 1.2, 0, 0.6, 2, 0.6, 2], 'block');
  }
}
