/** The fan-shaped hall before the Municipality and Cinema Pamir. What is real and what is a guess: plan.ts. */
import { slab } from '../../../brick/bits';
import { plane, type Hole, type Mesh, type P, type Skin } from '../../../brick/mesh';
import { glass, letters, rows, sides, wide } from '../kit';
import { CINEMA as C, FAN } from './plan';
/** Glass between white uprights under a thin roof. */
export function fan(m: Mesh) {
  m.seed = 91;
  const top = FAN.y + FAN.h,
    S = sides(FAN.p);
  for (const F of S) {
    m.sheet(F, 0, F.len, FAN.y - 1, FAN.y + 0.5, { skin: 'slab' });
    glass(m, F, 0, F.len, FAN.y + 0.5, top - 0.9, 'pane', 1.6, 2.2);
    m.sheet(F, 0, F.len, top - 0.9, top, { skin: 'white' });
    slab(m, F, -0.3, F.len + 0.3, top - 0.3, top, 0, 0.6, 'white');
    if (m.lod < 2) for (let a = 0.2; a < F.len; a += F.len / Math.max(1, Math.round(F.len / 2.6))) slab(m, F, a - 0.12, a + 0.12, FAN.y, top - 0.3, 0, 0.35, 'white');
  }
  m.flat(FAN.p, top, 'cream');
  const F = S.reduce((a, b) => (b.n[0] < a.n[0] ? b : a)),
    t = 'KABUL MUNICIPALITY',
    w = wide(t, 0.95),
    a = (F.len - w) / 2;
  slab(m, F, a - 0.4, a + w + 0.4, top - 0.1, top + 1.3, 0.1, 0.4, 'white');
  letters(m, F, t, a, top + 0.12, 0.95, { d: 0.46, skin: 'blue' });
}
/** Grey concrete: a block on the street over glass doors with poster cases, the hall behind it. */
export function cinema(m: Mesh) {
  m.seed = 23;
  const [A, B, c, D] = C.p,
    mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
    k = C.block / Math.hypot(A[0] - B[0], A[1] - B[1]),
    [W, E] = [mix(B, A, k), mix(c, D, k)],
    L = m.lod,
    Y = C.y,
    wall: Skin = 'yard',
    F = plane(B, c),
    n = F.len,
    holes: Hole[] = [{ a: n / 2, y: Y, w: n / 2 - 1.2, h: 3.4, deep: 1.6, back: null, door: true }];
  m.sheet(F, 0, n, Y - 1, Y + C.front, { skin: wall, holes, foot: Y });
  glass(m, F, 1.2, n - 1.2, Y, Y + 3.4, 'pane', 1.5, 3.4, -1.6);
  /* the long band of glass over the doors */ slab(m, F, 1, n - 1, Y + 5, Y + 5.3, 0, 0.5, wall);
  glass(m, F, 1, n - 1, Y + 5.3, Y + 7.4, 'pane', 1.3, 2.1, 0.06);
  slab(m, F, 1, n - 1, Y + 7.4, Y + 7.7, 0, 0.5, wall);
  slab(m, F, -0.1, n + 0.1, Y + 3.5, Y + 4, 0, 2.6, wall);
  if (L < 2) {
    for (let i = 0; i < 6; i++) slab(m, F, 2 + (i * (n - 4)) / 5 - 0.6, 2 + (i * (n - 4)) / 5 + 0.6, Y + 0.9, Y + 2.5, -1.55, -1.42, i % 2 ? 'faded' : 'powder');
    for (let a = 0.4; a < n; a += 2.4) slab(m, F, a - 0.16, a + 0.16, Y + 7.7, Y + C.front - 0.5, 0, 0.3, wall);
  }
  slab(m, F, -0.2, n + 0.2, Y + C.front - 0.5, Y + C.front + 0.3, -0.3, 0.45, wall);
  const t = 'CINEMA PAMIR',
    s = 1.3,
    w = wide(t, s);
  slab(m, F, (n - w) / 2 - 0.5, (n + w) / 2 + 0.5, Y + 9.4, Y + 11.8, 0.28, 0.45, 'white');
  letters(m, F, t, (n - w) / 2, Y + 9.95, s, { d: 0.52, skin: 'red', stroke: 0.2 });
  for (const [p, q] of [[W, B], [c, E]] as [P, P][]) {
    const G = plane(p, q);
    m.sheet(G, 0, G.len, Y - 1, Y + C.front, { skin: wall, foot: Y, holes: rows(m, G.len, { y: Y + 4, storey: 3.4, n: 3, gap: 2.6, w: 0.7, h: 1.5, back: 'office' }) });
  }
  m.sheet(plane(E, W), 0, n, Y + C.hall - 0.1, Y + C.front, { skin: wall });
  m.flat([B, c, E, W], Y + C.front, 'yard');
  for (const [p, q] of [[A, W], [E, D], [D, A]] as [P, P][]) {
    const G = plane(p, q);
    m.sheet(G, 0, G.len, Y - 1, Y + C.hall, { skin: 'render', foot: Y });
    if (L < 3) for (let a = 0.3; a < G.len; a += 4.6) slab(m, G, a - 0.2, a + 0.2, Y - 0.5, Y + C.hall, 0, 0.3, wall);
  }
  m.flat([A, W, E, D], Y + C.hall, 'tin');
}
