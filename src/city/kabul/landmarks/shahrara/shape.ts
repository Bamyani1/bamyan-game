/** Shahrara tower and the wall of the Women's Garden: plan.ts. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { Mesh, every, plane, type Built, type Hole, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { letters, wide } from '../kit';
import { GROUND, MID as AT, PALE, R, RED, WALL } from './plan';
export { GROUND };
export const MID = AT;
export const BLOCKS = ['tower', 'garden'] as const;
const G = GROUND,
  BR: Skin = 'madder',
  T = Math.PI / 4;
/** Corner i of eight, its flat sides a metres off the middle. */
const corner = (i: number, a: number): P => {
  const r = a / Math.cos(T / 2),
    g = (i - 0.5) * T + 0.1;
  return [AT[0] + Math.sin(g) * r, AT[1] + Math.cos(g) * r];
};
/** One round of eight faces, a at its foot and b at its top, with its upper edge standing out over what comes next. */
function band(m: Mesh, a: number, b: number, y0: number, y1: number, s: Skin, next = b) {
  for (let i = 0; i < 8; i++) {
    const at = (k: number, r: number, y: number): V => [corner(k, r)[0], y, corner(k, r)[1]],
      w = a * 0.828;
    m.quad([at(i, a, y0), at(i + 1, a, y0), at(i + 1, b, y1), at(i, b, y1)], [0, y0, w, y0, w, y1, 0, y1], s, 0.95);
    if (next < b - 0.01) m.quad([at(i, b, y1), at(i + 1, b, y1), at(i + 1, next, y1), at(i, next, y1)], [0, 0, w, 0, w, b - next, 0, b - next], s);
    if (next > b + 0.01) m.quad([at(i, next, y1), at(i + 1, next, y1), at(i + 1, b, y1), at(i, b, y1)].reverse() as [V, V, V, V], [0, 0, w, 0, w, 0.3, 0, 0.3], s, 0.5);
  }
}
const noise = (i: number) => Math.abs(Math.sin(i * 91.7) * 43758.5) % 1;
function tower(m: Mesh) {
  const top = (i: number, a: number) => {
    const t = i * 5.2 + a,
      k = Math.floor(t / 0.75);
    return G + 16.3 + (noise(k) * (1 - ((t / 0.75) % 1)) + noise(k + 1) * ((t / 0.75) % 1)) * 1.1 - (i === 2 || i === 3 ? 0.5 : 0);
  };
  band(m, R + 0.55, R + 0.1, G - 2, G + 0.9, BR, R - 0.02);
  const STOREYS = [
    { a: R, y0: G + 0.9, y1: G + 4.7, h: 1.95, rise: 0.66, w: 0.66 },
    { a: R - 0.16, y0: G + 5.05, y1: G + 9.1, h: 2.2, rise: 0.68, w: 0.68 },
    { a: R - 0.32, y0: G + 9.45, y1: G + 14, h: 2.75, rise: 0.7, w: 0.66 },
  ];
  STOREYS.forEach((s, n) => {
    for (let i = 0; i < 8; i++) {
      const F = plane(corner(i, s.a), corner(i + 1, s.a)),
        L = F.len;
      m.seed += 11;
      m.sheet(F, 0, L, s.y0, s.y1, {
        skin: BR,
        foot: G,
        holes: m.lod > 2 ? [] : every(L, L / 3.12, (a): Hole => ({ a, y: s.y0 + 0.5, w: s.w, h: s.h, rise: s.rise, deep: 0.26, back: BR, shade: 0.72 }), L / 6.24),
      });
      if (m.lod > 2) continue;
      for (const k of [0, 1, 2]) {
        const a = L / 2 + (k - 1) * (L / 3.12);
        /* a dark slit in some of the arches */ if ((k === 1 && (i + n) % 2 === 0) || (n === 1 && k === 0 && i % 3 === 1)) {
          const y = s.y0 + 1.1;
          m.quad([F(a - 0.3, y, -0.24), F(a + 0.3, y, -0.24), F(a + 0.3, y + 1.15, -0.24), F(a - 0.3, y + 1.15, -0.24)], [0, 0, 1, 0, 1, 1, 0, 1], 'dark', 0.4);
        }
      }
      if (m.lod > 1) continue;
      if (n === 2) for (const a of [0.02, L / 2 - L / 6.24 - 0.09, L / 2 + L / 6.24 - 0.09, L - 0.2]) slab(m, F, a, a + 0.18, s.y0, s.y1, 0, 0.1, BR);
      if (n === 0) slab(m, F, 0, L, s.y0 + 0.32, s.y0 + 0.44, 0, 0.06, BR, false);
    }
    /* the course of bricks between two storeys: out in two steps, back in one */
    if (n < 2) {
      const b = STOREYS[n + 1].a;
      band(m, s.a, s.a, s.y1 - 0.02, s.y1, BR, s.a + 0.1);
      band(m, s.a + 0.1, s.a + 0.1, s.y1, s.y1 + 0.13, BR, s.a + 0.2);
      band(m, s.a + 0.2, s.a + 0.2, s.y1 + 0.13, s.y1 + 0.35, BR, b - 0.02);
    }
  });
  const a = STOREYS[2].a;
  band(m, a, a, G + 13.9, G + 14, BR, a + 0.1);
  band(m, a + 0.1, a + 0.1, G + 14, G + 14.14, BR, a);
  band(m, a, a, G + 15.08, G + 15.1, BR, a + 0.14);
  band(m, a + 0.14, a + 0.14, G + 15.1, G + 15.28, BR, a + 0.3);
  band(m, a + 0.3, a + 0.3, G + 15.28, G + 15.48, BR, a + 0.46);
  band(m, a + 0.46, a + 0.46, G + 15.48, G + 15.75, BR, a - 0.02);
  for (let i = 0; i < 8; i++) {
    const F = plane(corner(i, a), corner(i + 1, a)),
      B = plane(corner(i + 1, a - 1.2), corner(i, a - 1.2)),
      L = F.len,
      l = B.len,
      o = (L - l) / 2,
      n = m.lod > 1 ? 2 : 9;
    /* the lattice band: small upright openings a hand deep, two rows */
    m.sheet(F, 0, L, G + 14.12, G + 15.1, { skin: BR, foot: G, holes: m.lod > 1 ? [] : [14.24, 14.7].flatMap((y, k) => every(L, 0.37, (q): Hole => ({ a: q + (k ? 0.06 : -0.06), y: G + y, w: 0.11, h: 0.3, deep: 0.1, back: BR, shade: 0.35 }))) });
    m.sheet(F, 0, L, G + 15.7, G + 17, { skin: BR, foot: G, crest: (q) => top(i, q), step: L / n });
    m.sheet(B, 0, l, G + 9, G + 17, { skin: BR, foot: G, crest: (q) => top(i, o + l - q) - 0.25, step: l / n, ao: 0.75 });
    for (let j = 0; j < n; j++) {
      const [p, q] = [(j / n) * L, ((j + 1) / n) * L],
        [p1, q1] = [l - (j / n) * l, l - ((j + 1) / n) * l];
      m.quad([F(p, top(i, p), 0), F(q, top(i, q), 0), B(q1, top(i, o + l - q1) - 0.25, 0), B(p1, top(i, o + l - p1) - 0.25, 0)], [p, 0, q, 0, q, 1.2, p, 1.2], BR, 0.9);
    }
  }
  m.flat(Array.from({ length: 8 }, (_, i) => corner(i, a - 1.15)), G + 9.1, BR, 0.5);
  run(m, RED, 3, 'red', 'cement', 3.6);
  run(m, PALE, 2.6, 'cream', 'cement', 3.6);
}
/** A wall along points on the ground, with piers and a coping. */
function run(m: Mesh, l: V[], h: number, s: Skin, cap: Skin, gap: number) {
  for (let i = 0; i + 1 < l.length; i++) {
    const [A, B] = [l[i], l[i + 1]],
      f = plane([A[0], A[2]], [B[0], B[2]]),
      L = f.len,
      g = (a: number) => A[1] + ((B[1] - A[1]) * a) / L,
      F = (a: number, y: number, d: number): V => f(a, y + g(a), d),
      K = (a: number, y: number, d: number): V => F(L - a, y, -d);
    m.seed += 13;
    for (const q of [F, K]) m.sheet((a, y, d) => q(a, y, d + 0.14), -0.1, L + 0.1, -1.3, h, { skin: s, foot: 0 });
    slab(m, F, -0.2, L + 0.2, h, h + 0.12, -0.24, 0.24, cap);
    if (m.lod > 1) continue;
    const n = Math.max(1, Math.round(L / gap));
    for (let j = 0; j <= n; j++) slab(m, F, (j * L) / n - 0.2, (j * L) / n + 0.2, -1, h + 0.22, -0.23, 0.23, s);
  }
}
function garden(m: Mesh) {
  run(m, WALL, 3.3, 'cream', 'white', 5);
  /* the gate: two piers, a beam with the name, two sheet doors, shut */
  const e = WALL[WALL.length - 1],
    b = WALL[0],
    F = plane([b[0], b[2]], [e[0], e[2]]),
    L = F.len,
    y = b[1];
  for (const a of [-0.5, L - 0.5]) {
    slab(m, F, a, a + 1, y - 1, y + 4.5, -0.5, 0.5, 'white');
    m.quad([F(a + 1, y - 1, -0.5), F(a, y - 1, -0.5), F(a, y + 4.5, -0.5), F(a + 1, y + 4.5, -0.5)], [0, 0, 1, 0, 1, 5, 0, 5], 'white');
    lathe(m, [F(a + 0.5, 0, 0)[0], F(a + 0.5, 0, 0)[2]], y + 4.5, [[0.55, 0], [0.55, 0.1], [0.12, 0.5], [0, 0.55]], 'mint', m.lod > 1 ? 4 : 10);
  }
  slab(m, F, 0.5, L - 0.5, y + 3.5, y + 4.35, -0.3, 0.3, 'white');
  const t = "WOMEN'S GARDEN",
    size = 0.5;
  letters(m, F, t, (L - wide(t, size)) / 2, y + 3.68, size, { d: 0.36, hue: 'green' });
  for (const [p, q] of [[0.5, L / 2 - 0.03], [L / 2 + 0.03, L - 0.5]]) {
    slab(m, F, p, q, y + 0.06, y + 3.4, -0.05, 0.05, 'mint');
    m.quad([F(q, y, -0.05), F(p, y, -0.05), F(p, y + 3.4, -0.05), F(q, y + 3.4, -0.05)], [0, 0, 3, 0, 3, 3, 0, 3], 'mint');
    if (m.lod < 2) for (const h of [0.3, 1.7, 3.1]) slab(m, F, p + 0.1, q - 0.1, y + h, y + h + 0.1, 0.05, 0.1, 'white');
  }
}
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.cap = BR;
  (b === 'tower' ? tower : garden)(m);
  return m.data();
}
