/** What the towers, malls and hotels share beyond the kit: round fronts, ribbons of glass, flats with balconies, things on roofs. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { plane, prism, type Face, type Hole, type Mesh, type P, type Skin, type V } from '../../../brick/mesh';
import { glass, letters } from '../kit';
export type Wall = Face & { len: number };
export const wall = (a: P, b: P): Wall => plane(a, b);
/** A round front: g is the angle from the way it looks, in radians, to the right as seen from outside. */
export const roundFront =
  (c: P, n: P, r: number): Face =>
  (g, y, d) => {
    const a = Math.atan2(n[0], n[1]) + g;
    return [c[0] + Math.sin(a) * (r + d), y, c[1] + Math.cos(a) * (r + d)];
  };
const quadStrip = (m: Mesh, g0: number, g1: number, r: number, f: (a: number, b: number, u: number, v: number) => void) => {
  const n = Math.max(1, Math.ceil(Math.abs(g1 - g0) / [0.1, 0.16, 0.27, 0.45][m.lod] - 0.01));
  for (let i = 0; i < n; i++) {
    const [a, b] = [g0 + ((g1 - g0) * i) / n, g0 + ((g1 - g0) * (i + 1)) / n];
    f(a, b, a * r, b * r);
  }
};
/** A band round the front, from d0 out to d1, with its top and underside. */
export function belt(m: Mesh, F: Face, r: number, g0: number, g1: number, y0: number, y1: number, d0: number, d1: number, s: Skin) {
  quadStrip(m, g0, g1, r, (a, b, u, v) => {
    m.quad([F(a, y0, d1), F(b, y0, d1), F(b, y1, d1), F(a, y1, d1)], [u, y0, v, y0, v, y1, u, y1], s);
    if (m.lod > 2 || d1 - d0 < 0.1) return;
    m.quad([F(a, y1, d1), F(b, y1, d1), F(b, y1, d0), F(a, y1, d0)], [u, 0, v, 0, v, d1 - d0, u, d1 - d0], s);
    m.quad([F(a, y0, d0), F(b, y0, d0), F(b, y0, d1), F(a, y0, d1)], [u, 0, v, 0, v, d1 - d0, u, d1 - d0], s, 0.6);
  });
}
/** The inner side of a round parapet. */
export function lining(m: Mesh, F: Face, r: number, g0: number, g1: number, y0: number, y1: number, d: number, s: Skin) {
  quadStrip(m, g0, g1, r, (a, b, u, v) => m.quad([F(b, y0, d), F(a, y0, d), F(a, y1, d), F(b, y1, d)], [v, y0, u, y0, u, y1, v, y1], s, 0.85));
}
/** Curtain wall round the front: panels w wide and h high. */
export function roundGlass(m: Mesh, F: Face, r: number, g0: number, g1: number, y0: number, y1: number, s: Skin, w: number, h: number, d = 0) {
  const o = m.seed % 60;
  quadStrip(m, g0, g1, r, (a, b, u, v) => {
    const [p, q, k] = [200 + o + u / w, 200 + o + v / w, Math.round((y1 - y0) / h)];
    m.quad([F(a, y0, d), F(b, y0, d), F(b, y1, d), F(a, y1, d)], [p, o, q, o, q, o + k, p, o + k], s);
  });
}
/** A wall with openings of curtain wall, each of several panes. */
export function glazed(m: Mesh, F: Wall, y0: number, y1: number, foot: number, skin: Skin, holes: Hole[], back: Skin, pane = 1.4, storey = 1.3, deep = 0.22) {
  m.sheet(F, 0, F.len, y0, y1, { skin, foot, holes: holes.map((h) => (m.lod > 1 ? { ...h, door: false, back, deep: 0 } : { ...h, door: true, back: null, deep })) });
  if (m.lod > 1) return;
  for (const h of holes) glass(m, F, h.a - h.w, h.a + h.w, h.y, h.y + h.h, back, pane, storey, -deep);
}
/** An opening from a0 to a1. */
export const span = (a0: number, a1: number, y: number, h: number): Hole => ({ a: (a0 + a1) / 2, w: (a1 - a0) / 2, y, h });
/** One band of windows a storey, as a row of them looks from afar. */
export function far(m: Mesh, F: Face, a0: number, a1: number, y: number, h: number, n: number, s: Skin, d = 0.05) {
  const o = m.seed % 50;
  m.quad([F(a0, y, d), F(a1, y, d), F(a1, y + h, d), F(a0, y + h, d)], [o + 0.01, 0, o + n - 0.01, 0, o + n - 0.01, 1, o + 0.01, 1], s, 0.85);
}
/** A railing: bars, or a pane of glass. */
export function railing(m: Mesh, F: Face, a0: number, a1: number, y: number, d: number, h = 1, s: Skin = 'slate', bars = 0) {
  if (m.lod > 1) return;
  slab(m, F, a0, a1, y + h - 0.06, y + h, d - 0.05, d, s, false);
  if (bars && !m.lod) for (let a = a0 + bars / 2; a < a1; a += bars) m.quad([F(a - 0.015, y, d - 0.02), F(a + 0.015, y, d - 0.02), F(a + 0.015, y + h, d - 0.02), F(a - 0.015, y + h, d - 0.02)], [0, 0, 0, 0, 0, 0, 0, 0], s);
  else m.quad([F(a0, y, d - 0.02), F(a1, y, d - 0.02), F(a1, y + h, d - 0.02), F(a0, y + h, d - 0.02)], [3.1, 3.1, 3.9, 3.1, 3.9, 3.9, 3.1, 3.9], bars ? s : 'mint');
}
/** A balcony: slab, front of masonry or a railing, its sides. */
export function balcony(m: Mesh, F: Face, a0: number, a1: number, y: number, out: number, s: Skin, solid: Skin | null) {
  slab(m, F, a0, a1, y - 0.15, y + 0.03, 0, out, s);
  if (m.lod > 2) return;
  if (solid) {
    slab(m, F, a0, a1, y + 0.03, y + 0.85, out - 0.1, out, solid);
    if (m.lod < 2) for (const a of [a0, a1 - 0.1]) slab(m, F, a, a + 0.1, y + 0.03, y + 0.85, 0, out - 0.1, solid);
  } else railing(m, F, a0, a1, y, out, 1, 'slate', 0.14);
}
/** A box on a roof, turned like a wall. */
export function hut(m: Mesh, F: Face, a0: number, a1: number, d0: number, d1: number, y: number, h: number, s: Skin, roof: Skin = 'cement') {
  const q = (a: number, d: number): P => {
    const v = F(a, 0, d);
    return [v[0], v[2]];
  };
  prism(m, [q(a0, d0), q(a0, d1), q(a1, d1), q(a1, d0)], { y0: y - 0.1, roof: y + h, skin: s, roofSkin: roof });
}
/** Water tanks: azure drums. */
export function tanks(m: Mesh, y: number, l: P[], s: Skin = 'azure') {
  if (m.lod < 3) for (const c of l) lathe(m, c, y, [[0.75, 0], [0.75, 1.5], [0.25, 1.75], [0, 1.75]], s, [12, 9, 6, 4][m.lod]);
}
/** Shop fronts at a foot: glass between piers under a fascia. */
export function shops(m: Mesh, F: Wall, foot: number, h: number, pier: Skin, fascia: Skin, back: Skin = 'tealpane', gap = 5) {
  glass(m, F, 0.3, F.len - 0.3, foot, foot + h - 0.8, back, 2.2, h - 0.8, 0.03);
  slab(m, F, 0.1, F.len - 0.1, foot + h - 0.8, foot + h, 0, 0.3, fascia, false);
  if (m.lod > 2) return;
  const n = Math.max(1, Math.round((F.len - 0.8) / gap));
  for (let i = 0; i <= n; i++) {
    const a = 0.4 + (i * (F.len - 0.8)) / n;
    slab(m, F, a - 0.3, a + 0.3, foot - 1, foot + h - 0.8, 0, 0.22, pier);
  }
}
/** A light steel railing that leans out over the edge of a roof. */
export function eaves(m: Mesh, F: Wall, y: number, s: Skin = 'tin') {
  if (m.lod > 1) return;
  for (const [h, d] of [[0.5, 0.5], [0.95, 0.95], [1.4, 1.35]]) slab(m, F, 0, F.len, y + h, y + h + 0.07, d - 0.06, d, s, false);
  const n = Math.round(F.len / 2.4);
  for (let i = 0; i <= n; i++) {
    const a = (i * F.len) / n;
    for (const k of [0.04, -0.04]) m.quad([F(a - k, y, 0), F(a + k, y, 0), F(a + k, y + 1.45, 1.35), F(a - k, y + 1.45, 1.35)] as [V, V, V, V], [0, 0, 0, 0, 0, 0, 0, 0], s);
  }
}
export type Board = [name: string, ground: Skin, ink: Skin];
/** Boards of companies in a row over the shops, from a0 to a1: the name in plain letters, the company's colours as near as the skins go. */
export function boards(m: Mesh, F: Wall, a0: number, a1: number, y: number, l: Board[], h = 1.1, d = 0.5) {
  const w = (a1 - a0) / l.length;
  l.forEach(([t, ground, ink], i) => {
    const size = Math.min(h * 0.55, (w - 1) / (t.length * 0.86)),
      a = a0 + (i + 0.5) * w;
    slab(m, F, a0 + i * w + 0.2, a0 + (i + 1) * w - 0.2, y, y + h, 0, d, ground);
    letters(m, F, t, a - (t.length * size * 0.86) / 2, y + (h - size) / 2, size, { d: d + 0.05, skin: ink, stroke: 0.2 });
  });
}
