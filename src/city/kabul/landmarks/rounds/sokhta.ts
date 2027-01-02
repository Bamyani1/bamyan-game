/** The two gates of Pul-e Nejat, the old Pul-e Sokhta, one before each end of the bridge. Pure: runs in the worker. */
import { slab } from '../../../brick/bits';
import { plane, type Face, type Hole, type Mesh, type P, type V } from '../../../brick/mesh';
import { Frame } from '../kit';
import { SOKHTA } from './plan';
const DEEP = 1.15;
/** One pier: half width along the gate. A tower with a dome, or the broad one with a round head. */
function pier(m: Mesh, f: Frame, y: number, u: number, w: number, broad: boolean) {
  const L = m.lod,
    top = broad ? 7.1 : 7.35,
    on = (q: Face): Face => (a, h, d) => q(a, y + h, d),
    o = f.box(u - w, u + w, -DEEP, DEEP),
    holes: Hole[] = broad
      ? [
          { a: w, y: 0.05, w: 1.25, h: 1.6, rise: 1.15 },
          { a: w, y: 3.55, w: 1.05, h: 0.55, rise: 1.15 },
        ]
      : [
          { a: w, y: 0.05, w: 0.72, h: 1.5, rise: 0.75 },
          { a: w, y: 2.95, w: 0.62, h: 0.1, rise: 0.62, tip: 0 },
          { a: w, y: 4.65, w: 0.62, h: 0.1, rise: 0.62, tip: 0 },
        ];
  for (let i = 0; i < 4; i++) {
    const [A, B] = [o[i], o[(i + 1) % 4]],
      F = on(plane(A, B)),
      l = Math.hypot(B[0] - A[0], B[1] - A[1]),
      front = i % 2 === 1;
    m.seed = i * 23 + Math.round(u * 7);
    m.sheet(F, 0, l, -0.6, top, { skin: 'white', foot: 0, holes: front && L < 3 ? holes.map((h) => ({ ...h, deep: DEEP, back: null, door: true })) : [] });
    for (const h of broad ? [3.15, 6] : [2.55, 4.3, 6.3]) slab(m, F, 0, l, h, h + 0.12, 0, 0.07, 'maroon', L < 1);
    slab(m, F, 0, l, top - 0.14, top, 0, 0.12, 'maroon', L < 2);
    if (L < 2 && !front && broad) slab(m, F, 0.3, l - 0.3, 3.7, 5.3, 0, 0.03, 'block', false);
  }
  if (!broad) {
    m.flat(o, y + top, 'white');
    const c = f.p(u, 0),
      n = [18, 12, 8, 6][L],
      k = [5, 3, 2, 1][L],
      r = 1.02;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < k; j++) {
        const q = (a: number, b: number): V => [c[0] + Math.sin((a / n) * 2 * Math.PI) * Math.cos(((b / k) * Math.PI) / 2) * r, y + top + 0.2 + Math.sin(((b / k) * Math.PI) / 2) * r, c[1] + Math.cos((a / n) * 2 * Math.PI) * Math.cos(((b / k) * Math.PI) / 2) * r],
          p = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)] as [V, V, V, V],
          id = p.map((v) => m.v(v, [(v[0] - c[0]) / r, (v[1] - y - top - 0.2) / r, (v[2] - c[1]) / r], i * 0.3, j * 0.3, 'white'));
        m.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
        if (!j) m.quad([[p[0][0], y + top, p[0][2]], [p[1][0], y + top, p[1][2]], p[1], p[0]], [0, 0, 0.3, 0, 0.3, 0.2, 0, 0.2], 'white');
      }
    return;
  }
  /* a round head between four horns */
  const n = [12, 8, 4, 3][L],
    W = w - 0.3,
    e = (t: number): P => [u - Math.cos(t * Math.PI) * W, top + Math.sin(t * Math.PI) * 1.25],
    q = (p: P, v: number): V => f.q(p[0], v, y + p[1]);
  for (let i = 0; i < n; i++) {
    const [a, b] = [e(i / n), e((i + 1) / n)];
    m.quad([q(a, DEEP - 0.1), q(b, DEEP - 0.1), q(b, 0.1 - DEEP), q(a, 0.1 - DEEP)], [0, 0, 0.5, 0, 0.5, 2, 0, 2], 'white');
    for (const s of [1, -1]) {
      const [A, B] = s > 0 ? [a, b] : [b, a],
        v = s * (DEEP - 0.1);
      m.quad([f.q(A[0], v, y + top), f.q(B[0], v, y + top), q(B, v), q(A, v)], [0, 0, 0.5, 0, 0.5, 1, 0, 1], 'white');
    }
  }
  if (L < 2)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const c = f.box(u + s * (w - 0.18) - 0.18, u + s * (w - 0.18) + 0.18, t * (DEEP - 0.18) - 0.18, t * (DEEP - 0.18) + 0.18);
        for (let i = 0; i < 4; i++) m.sheet(on(plane(c[i], c[(i + 1) % 4])), 0, 0.36, top, top + 1, { skin: 'white' });
        m.flat(c, y + top + 1, 'white');
      }
}
/** The bow from pier to pier, white and red by turns; round underneath and on top. */
function bow(m: Mesh, f: Frame, y: number, u0: number, u1: number) {
  const parts = 7,
    fine = [4, 2, 1, 1][m.lod],
    n = parts * fine,
    at = (t: number, up: number, v: number): V => f.q(u0 + (u1 - u0) * t, v, y + 4.5 + 1.95 * (1 - (2 * t - 1) ** 2) + up),
    H = 0.85,
    D = 0.55;
  for (let i = 0; i < n; i++) {
    const [s, t] = [i / n, (i + 1) / n],
      k = Math.floor(i / fine) % 2 ? 'red' : 'white';
    m.seed = i * 11;
    m.quad([at(s, 0, D), at(t, 0, D), at(t, H, D), at(s, H, D)], [s * 18, 0, t * 18, 0, t * 18, H, s * 18, H], k);
    m.quad([at(t, 0, -D), at(s, 0, -D), at(s, H, -D), at(t, H, -D)], [t * 18, 0, s * 18, 0, s * 18, H, t * 18, H], k);
    m.quad([at(s, H, D), at(t, H, D), at(t, H, -D), at(s, H, -D)], [s * 18, 0, t * 18, 0, t * 18, 1, s * 18, 1], k);
    m.quad([at(t, 0, D), at(s, 0, D), at(s, 0, -D), at(t, 0, -D)], [t * 18, 0, s * 18, 0, s * 18, 1, t * 18, 1], k, 0.6);
    if (m.lod > 1) continue;
    for (const d of [1, -1]) {
      const [a, b] = d > 0 ? [s, t] : [t, s];
      for (const h of [-0.04, H - 0.04]) m.quad([at(a, h, d * (D + 0.05)), at(b, h, d * (D + 0.05)), at(b, h + 0.1, d * (D + 0.05)), at(a, h + 0.1, d * (D + 0.05))], [0, 0, 1, 0, 1, 1, 0, 1], 'dark');
    }
  }
}
export function sokhta(m: Mesh) {
  for (const { a, b, mid, y } of SOKHTA) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      f = new Frame(a, Math.atan2(b[1] - a[1], b[0] - a[0]));
    pier(m, f, y, 0, 1.5, false);
    pier(m, f, y, mid, 2.45, true);
    pier(m, f, y, len, 1.5, false);
    bow(m, f, y, 1.4, mid - 2.35);
    bow(m, f, y, mid + 2.35, len - 1.4);
  }
}
