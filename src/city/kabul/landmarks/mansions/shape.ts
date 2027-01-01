/** National Archive and National Gallery: plan.ts. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { every, Mesh, plane, prism, type Built, type Face, type Hole, type Lod, type P, type V } from '../../../brick/mesh';
import { fence, gable, hip, letters, slope, wide } from '../kit';
import { ARCHIVE as A, FENCE, GALLERY as B, MID as AT, SUMMER, Y } from './plan';
export const MID = AT;
export const GROUND = Y.archive;
export const BLOCKS = ['archive', 'fence', 'gallery', 'summer'] as const;
type F = Face & { len: number };
/** A wall of grey-blue plaster with cream pilasters, belt and cornice. */
function blue(m: Mesh, f: F, top: number, holes: Hole[], piers: number[], foot = Y.archive) {
  m.seed += 7;
  m.sheet(f, 0, f.len, foot - 0.8, top, { skin: 'powder', foot, holes });
  if (m.lod > 2) return;
  for (const a of piers) {
    slab(m, f, a - 0.45, a + 0.45, foot + 1.5, top - 0.5, 0, 0.16, 'cream');
    slab(m, f, a - 0.52, a + 0.52, foot - 0.3, foot + 1.5, 0, 0.2, 'powder');
    if (m.lod < 2) slab(m, f, a - 0.55, a + 0.55, top - 1.1, top - 0.9, 0.1, 0.27, 'cream');
  }
  slab(m, f, 0, f.len, top - 0.5, top - 0.12, 0, 0.2, 'cream', false);
  slab(m, f, -0.2, f.len + 0.2, top - 0.12, top + 0.06, 0, 0.42, 'cream');
}
/** A window with its stepped cream frame and the little red hood on brackets. */
function hooded(m: Mesh, f: F, a: number, y: number, w: number, h: number) {
  if (m.lod > 1) return;
  for (const [x0, x1, y0, y1] of [[a - w - 0.3, a - w, y - 0.2, y + h + 0.3], [a + w, a + w + 0.3, y - 0.2, y + h + 0.3], [a - w - 0.3, a + w + 0.3, y + h, y + h + 0.3], [a - w - 0.45, a + w + 0.45, y - 0.35, y - 0.18]]) slab(m, f, x0, x1, y0, y1, 0, 0.1, 'cream');
  const t = y + h + 0.55,
    at = (x: number, q: number, d: number): V => f(x, q, d);
  for (const s of [-1, 1]) slope(m, at(a + s * (w + 0.45), t, 0), at(a + s * (w + 0.45), t, 0.85), at(a, t + 0.75, 0.85), at(a, t + 0.75, 0), 'red', 'red');
  for (const s of [-1, 1]) slab(m, f, a + s * (w + 0.28) - 0.04, a + s * (w + 0.28) + 0.04, t - 0.45, t + 0.05, 0, 0.7, 'red');
}
const side = (f: typeof A, u0: number, v0: number, u1: number, v1: number) => plane(f.p(u0, v0), f.p(u1, v1));
function archive(m: Mesh) {
  const g = Y.archive,
    top = g + 4.9,
    win = (a: number): Hole => ({ a, y: g + 1.1, w: 0.75, h: 2, deep: 0.25, back: 'pane', shade: 0.9 }),
    wall = (u0: number, v0: number, u1: number, v1: number, n: number) => {
      const f = side(A, u0, v0, u1, v1),
        gap = f.len / n,
        at = Array.from({ length: n }, (_, i) => (i + 0.5) * gap);
      blue(m, f, top, at.map(win), [0.45, ...Array.from({ length: n - 1 }, (_, i) => (i + 1) * gap), f.len - 0.45]);
      for (const a of at) hooded(m, f, a, g + 1.1, 0.75, 2);
    };
  /* front left and right of the porch, ends, back */
  wall(-26.2, 8.4, -4.7, 8.4, 5);
  wall(7.9, 8.4, 26.8, 8.4, 4);
  wall(26.8, 8.4, 26.8, -9.1, 4);
  wall(-26.2, -9.1, -26.2, 8.4, 4);
  wall(26.8, -9.1, 7.7, -9.1, 4);
  wall(7.7, -9.1, 7.7, -16.1, 2);
  wall(7.7, -16.1, -9.4, -16.1, 4);
  wall(-9.4, -16.1, -9.4, -9.1, 2);
  wall(-9.4, -9.1, -26.2, -9.1, 4);
  /* behind the porch: the door between two windows */ const d = side(A, -4.7, 8.4, 7.9, 8.4);
  blue(m, d, top, [{ a: 6.3, y: g + 0.35, w: 1, h: 2.1, rise: 1, tip: 0.45, deep: 0.4, back: 'teak', shade: 0.9 }, win(2.4), win(10.2)], [0.45, 4.3, 8.3, 12.15]);
  m.flat(A.box(-26.2, 26.8, -9.1, 8.4), top, 'wood', 0.5);
  hip(m, A, -26.2, 26.8, -9.1, 8.4, top + 0.06, 3.5, 0.7, 'blush', 7);
  gable(m, { q: (u: number, v: number, y: number) => A.q(-v, u, y) } as never, -16.1, -2, -7.7, 9.4, top + 0.06, 3.4, 0.6, 'blush', 'powder', [true, false]);
  /* the raised middle: a gable with black edges and a round window over the porch */
  const e = top + 1.1;
  gable(m, { q: (u: number, v: number, y: number) => A.q(-v, u, y) } as never, -3, 8.2, -7.6, 4.4, e, 3.2, 0.55, 'blush', 'powder', [false, true]);
  const f = side(A, -4.4, 8.2, 7.6, 8.2);
  m.sheet(f, 0, 12, top, e, { skin: 'powder', foot: -9 });
  if (m.lod < 3) {
    for (const s of [-1, 1]) slopeBar(m, f, 6 + s * 6.5, e - 0.28, 6, e + 3.2);
    m.sheet((a, y, q) => f(a, y, q + 0.03), 5.2, 6.8, e + 0.6, e + 2.1, { skin: 'powder', foot: -9, holes: [{ a: 6, y: e + 1, w: 0.42, h: 0.28, rise: 0.42, tip: 0, deep: 0.12, back: 'dark' }] });
  }
  /* red lantern in the middle of the roof: a steep hipped foot, a box of louvres, a cap, a spike */
  const c = A.p(1.6, -0.8),
    L = (r: number, y: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]): V => A.q(1.6 + a * r, -0.8 + b * r, y)),
    stack = (r0: number, y0: number, r1: number, y1: number, s: 'red' | 'teak') => {
      const [p, q] = [L(r0, y0), L(r1, y1)];
      for (let i = 0; i < 4; i++) m.quad([p[(i + 1) % 4], p[i], q[i], q[(i + 1) % 4]], [0, 0, 2 * r0, 0, r0 + r1, y1 - y0, r0 - r1, y1 - y0], s);
    };
  stack(3.6, top + 2.9, 1, top + 5.9, 'red');
  stack(0.95, top + 5.9, 0.95, top + 6.9, 'teak');
  stack(1.35, top + 6.85, 0.2, top + 7.6, 'red');
  lathe(m, c, top + 7.5, [[0.18, 0], [0.24, 0.18], [0.08, 0.36], [0.05, 1.5], [0, 1.9]], 'red', m.lod > 1 ? 4 : 8);
  porch(m, g, g + 4.7);
}
/** A dark board along the slope of a gable. */
function slopeBar(m: Mesh, f: Face, a0: number, y0: number, a1: number, y1: number, s: 'dark' | 'teal' | 'cream' = 'dark', h = 0.32, d = 0.6) {
  const q = a0 < a1 ? [f(a0, y0, d), f(a1, y1, d), f(a1, y1 + h, d), f(a0, y0 + h, d)] : [f(a1, y1, d), f(a0, y0, d), f(a0, y0 + h, d), f(a1, y1 + h, d)];
  m.quad(q as [V, V, V, V], [0, 0, 6, 0, 6, h, 0, h], s);
}
/** The open porch: arches on thick piers on three sides, a low pediment with the name. */
function porch(m: Mesh, g: number, top: number) {
  const [u0, u1, v0, v1] = [-4.7, 7.9, 8.4, 19.8],
    t = 0.8,
    arch = (a: number, w: number, rise: number): Hole => ({ a, y: g, w, h: 2.25, rise, tip: 0.5, deep: t, back: null, door: true }),
    walls: [F, Hole[], number[]][] = [
      [side(A, u0, v1, u1, v1), [arch(2, 1.15, 1), arch(6.3, 1.85, 1.35), arch(10.6, 1.15, 1)], [0.42, 3.8, 8.8, 12.18]],
      [side(A, u1, v1, u1, v0), [arch(4.1, 2.45, 1.45), arch(9.3, 1.3, 1)], [0.42, 7.3, 10.98]],
      [side(A, u0, v0, u0, v1), [arch(7.3, 2.45, 1.45), arch(2.1, 1.3, 1)], [0.42, 4.1, 10.98]],
    ];
  for (const [f, holes, piers] of walls) {
    m.seed += 5;
    m.sheet(f, 0, f.len, g - 0.6, top, { skin: 'powder', foot: g, holes, reveal: 'cream' });
    m.sheet((a, y, d) => f(f.len - a, y, -t - d), t, f.len - t, g - 0.6, top, { skin: 'cream', foot: g, holes: holes.map((h) => ({ ...h, a: f.len - h.a, deep: 0.01 })) });
    if (m.lod > 2) continue;
    for (const a of piers) {
      slab(m, f, a - 0.42, a + 0.42, g - 0.3, g + 2.1, 0, 0.14, 'powder');
      slab(m, f, a - 0.42, a + 0.42, g + 2.35, top - 0.5, 0, 0.16, 'cream');
    }
    /* mouldings where the arches spring */ const cut = holes.map((h) => [h.a - h.w, h.a + h.w]).sort((p, q) => p[0] - q[0]);
    let x = 0;
    for (const [a, b] of [...cut, [f.len, f.len]]) {
      if (a - x > 0.1) for (const [y0, y1, d] of [[2.05, 2.2, 0.2], [2.2, 2.36, 0.28]]) slab(m, f, x, a, g + y0, g + y1, 0, d, 'cream');
      x = b;
    }
    slab(m, f, 0, f.len, top - 0.5, top - 0.14, 0, 0.18, 'cream', false);
    slab(m, f, -0.3, f.len + 0.3, top - 0.14, top + 0.05, 0, 0.45, 'cream');
  }
  m.flat(A.box(u0, u1, v0, v1), top - 0.02, 'cream', 0.55, 0, true);
  m.flat(A.box(u0, u1, v0, v1 - 0.01), g + 0.02, 'pave');
  const turned = { q: (u: number, v: number, y: number) => A.q(-v, u, y) };
  gable(m, turned as never, 8.2, v1, -u1, -u0, top + 0.05, 1.75, 0.45, 'blush', 'powder', [false, true]);
  const f = side(A, u0, v1, u1, v1);
  if (m.lod < 3) for (const s of [-1, 1]) slopeBar(m, f, 6.3 + s * 6.6, top + 0.02, 6.3, top + 1.72, 'cream', 0.24, 0.5);
  letters(m, f, 'NATIONAL ARCHIVES', 6.3 - wide('NATIONAL ARCHIVES', 0.29) / 2, top - 0.46, 0.29, { d: 0.22, skin: 'dark', stroke: 0.17 });
  for (const h of m.lod < 2 ? [-3.4, 3.4] : []) lathe(m, A.p(1.6 + h, 14), top - 1.1, [[0.03, 1.1], [0.03, 0.4], [0.2, 0.3], [0.22, 0.05], [0, 0]], 'glow', 8);
}
function railings(m: Mesh) {
  const { v, u0, u1, gates } = FENCE,
    y = Y.archive,
    l = [u0, ...gates.flat(), u1];
  for (let i = 0; i < l.length; i += 2) fence(m, A.q(l[i], v, y), A.q(l[i + 1], v, y), { base: 0.75, h: 1.35, skin: 'red', wall: 'rubble', pier: 6 });
  for (const [a, b] of gates) {
    /* leaves stand open into the garden */ for (const [u, s] of [[a, 1], [b, -1]]) {
      const c = A.p(u, v);
      lathe(m, c, y, [[0.34, -0.3], [0.34, 2.5], [0.42, 2.55], [0.42, 2.7], [0, 3]], 'cream', 4);
      if (m.lod < 2) fence(m, A.q(u, v - 0.3, y), A.q(u + s * 0.35, v - 2.9, y), { base: 0.14, h: 1.9, skin: 'red', wall: 'maroon', pier: 9, every: 0.2 });
    }
  }
}
function gallery(m: Mesh) {
  const g = Y.gallery,
    mid = g + 4,
    top = g + 7.9,
    s = side,
    green = (f: F, h: Hole) => {
      if (m.lod > 1) return;
      const r = h.rise ?? 0;
      for (const [a, b, y0, y1] of [[h.a - h.w - 0.13, h.a - h.w, h.y, h.y + h.h], [h.a + h.w, h.a + h.w + 0.13, h.y, h.y + h.h], [h.a - h.w - 0.2, h.a + h.w + 0.2, h.y - 0.13, h.y], ...(r ? [] : [[h.a - h.w - 0.13, h.a + h.w + 0.13, h.y + h.h, h.y + h.h + 0.13]]), [h.a - 0.04, h.a + 0.04, h.y, h.y + h.h + r * 0.95], [h.a - h.w, h.a + h.w, h.y + h.h * 0.66, h.y + h.h * 0.66 + 0.07]]) slab(m, f, a, b, y0, y1, h.a - 0.05 > a && a < h.a - h.w * 0.5 && b > h.a + h.w * 0.5 && y0 > h.y ? -0.18 : 0, 0.05, 'teal');
    },
    wall = (f: F, holes: Hole[], pipes: number[] = []) => {
      m.seed += 9;
      m.sheet(f, 0, f.len, g - 0.8, top, { skin: 'white', foot: g, holes });
      for (const h of holes) if (h.back === 'pane') green(f, h);
      if (m.lod > 1) return;
      for (const a of pipes) slab(m, f, a - 0.06, a + 0.06, g, top, 0.02, 0.14, 'teal');
      slab(m, f, 0, f.len, top - 0.2, top, 0, 0.12, 'white', false);
    },
    low = (a: number): Hole => ({ a, y: g + 1, w: 0.65, h: 1.9, deep: 0.22, back: 'pane', shade: 0.9 }),
    square = (a: number): Hole => ({ a, y: mid + 1, w: 0.62, h: 1.75, deep: 0.22, back: 'pane', shade: 0.9 }),
    arched = (a: number): Hole => ({ a, y: mid + 0.9, w: 0.48, h: 1.5, rise: 0.55, tip: 0.5, deep: 0.22, back: 'pane', shade: 0.9 }),
    door = (a: number): Hole => ({ a, y: g + 0.1, w: 0.85, h: 2, rise: 0.75, tip: 0.1, deep: 0.25, back: 'teal', shade: 0.9 });
  /* garden side: two end bays, between them rooms below and an open verandah above */
  wall(s(B, -12, 8.6, -5.5, 8.6), [low(2), low(4.6), arched(2), arched(4.6)], [6.3]);
  wall(s(B, 5.5, 8.6, 12, 8.6), [low(2), low(4.6), arched(2), arched(4.6)], [0.2]);
  const f = s(B, -5.5, 8, 5.5, 8),
    back = s(B, -5.5, 5.6, 5.5, 5.6);
  m.sheet(f, 0, 11, g - 0.8, mid, { skin: 'white', foot: g, holes: [low(1.9), door(5.5), low(9.1)] });
  green(f, low(1.9));
  green(f, low(9.1));
  m.flat(B.box(-5.5, 5.5, 5.6, 8), mid, 'wood');
  m.sheet(back, 0, 11, mid, top, { skin: 'white', foot: mid, holes: [arched(1.6), { ...door(5.5), y: mid }, arched(9.4)] });
  for (const u of [-5.5, 5.5]) m.sheet(u < 0 ? s(B, u, 8.6, u, 5.6) : s(B, u, 5.6, u, 8.6), 0, 3, mid, top, { skin: 'white', foot: mid });
  for (const u of [-5.5, 5.5]) m.sheet(u < 0 ? s(B, u, 8.6, u, 8) : s(B, u, 8, u, 8.6), 0, 0.6, g - 0.8, mid, { skin: 'white', foot: g });
  posts(m, f, 0.15, 10.85, 5, mid, top);
  /* the end towards the summer house: arched door, windows round and square, buttresses, the balcony at the corner */
  const e = s(B, 12, 8.6, 12, -8.6);
  wall(e, [arched(6.4), square(11), low(11), door(6.4), low(15), square(15)], [9]);
  if (m.lod < 3) for (const a of [8.2, 13]) slab(m, e, a - 0.3, a + 0.3, g - 0.5, top - 0.9, 0, 0.3, 'white');
  const deck = (v0: number, v1: number) => {
    const F = s(B, 14.3, v0, 14.3, v1);
    prism(m, B.box(12, 14.3, v1, v0), { y0: mid - 0.3, roof: mid, skin: 'teal', roofSkin: 'wood' });
    m.flat(B.box(12, 14.3, v1, v0), mid - 0.3, 'teal', 0.6, 0, true);
    posts(m, F, 0.1, v0 - v1 - 0.1, 3, mid, top - 0.3);
    posts(m, s(B, 12, v0, 14.3, v0), 0.1, 2.2, 1, mid, top - 0.3);
    posts(m, s(B, 14.3, v1, 12, v1), 0.1, 2.2, 1, mid, top - 0.3);
    for (const v of [v0 - 0.15, v1 + 0.15]) prism(m, B.box(14, 14.25, v - 0.12, v + 0.12), { y0: g - 0.3, roof: mid - 0.3, skin: 'teal' });
    slope(m, B.q(14.9, v0 + 0.4, top - 0.45), B.q(14.9, v1 - 0.4, top - 0.45), B.q(12, v1 - 0.4, top + 0.55), B.q(12, v0 + 0.4, top + 0.55), 'red');
  };
  deck(8.5, 3.6);
  wall(s(B, 12, -8.6, -12, -8.6), every(24, 3.4, low).concat(every(24, 3.4, square)), [0.3, 12, 23.7]);
  wall(s(B, -12, -8.6, -12, 8.6), [low(3), low(8.6), low(14.2), arched(3), arched(8.6), arched(14.2)], [0.3]);
  /* steep roof with cross gables over the end bays; the eight-sided corner with its own point */
  m.flat(B.box(-12, 12, -8.6, 8.6), top, 'wood', 0.5, 0, true);
  gable(m, B, -12, 12, -8.6, 8.6, top, 5.2, 0.7, 'red', 'white');
  const turned = { q: (u: number, v: number, y: number) => B.q(-v, u, y) };
  for (const u of [-8.75, 8.75]) gable(m, turned as never, 2, 8.6, -u - 3.25, -u + 3.25, top, 3.3, 0.5, 'red', 'white', [false, true]);
  if (m.lod < 3) for (const [q, c, w, r] of [[s(B, -12, 8.6, -5.5, 8.6), 3.25, 3.75, 3.3], [s(B, 5.5, 8.6, 12, 8.6), 3.25, 3.75, 3.3], [e, 8.6, 9.3, 5.2]] as const) for (const k of [-1, 1]) slopeBar(m, q, c + k * w, top - 0.45, c, top + r - 0.06, 'teal', 0.24, q === e ? 0.72 : 0.52);
  const o = B.p(-12.2, -8.8),
    O = (r: number, y: number) => Array.from({ length: 8 }, (_, i): V => [o[0] + Math.sin((i / 8) * 6.2832) * r, y, o[1] + Math.cos((i / 8) * 6.2832) * r]);
  prism(m, O(2.5, 0).map((p): P => [p[0], p[2]]), { y0: g - 0.8, roof: top + 0.2, skin: 'white', foot: g, holes: (_, l) => [{ ...low(l / 2), w: 0.5 }, { ...arched(l / 2), w: 0.45 }] });
  const r = O(3, top + 0.15);
  r.forEach((p, i) => slope(m, p, r[(i + 1) % 8], [o[0], top + 3.9, o[1]], [o[0], top + 3.9, o[1]], 'red'));
  /* chimneys */ for (const [u, v] of [[-4, 1.5], [5, -1.5]]) prism(m, B.box(u - 0.4, u + 0.4, v - 0.4, v + 0.4), { y0: top + 2, roof: top + 6, skin: 'white', roofSkin: 'dark' });
}
/** Green posts, rail and crosses of a balcony. */
function posts(m: Mesh, f: Face, a0: number, a1: number, n: number, y: number, top: number) {
  if (m.lod > 2) return;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    slab(m, f, a - 0.07, a + 0.07, y, top, -0.14, 0, 'teal');
    if (m.lod < 2 && i < n) for (const k of [0, 1]) slopeBar(m, f, k ? a + (a1 - a0) / n : a, y + 2.5, a + (a1 - a0) / n / 2, y + 3.2, 'teal', 0.1, -0.02);
  }
  slab(m, f, a0, a1, y + 0.95, y + 1.03, -0.13, 0.02, 'teal');
  slab(m, f, a0, a1, top - 0.3, top, -0.14, 0.02, 'teal');
  m.sheet((a, q, d) => f(a, q, d - 0.05), a0, a1, y, y + 0.35, { skin: 'teal', foot: -9 });
  if (m.lod < 2) for (let a = a0 + 0.14; a < a1; a += 0.15) slab(m, f, a - 0.02, a + 0.02, y + 0.35, y + 0.95, -0.08, -0.04, 'white', false);
}
function summer(m: Mesh) {
  const g = Y.gallery,
    p = (r: number): P[] => Array.from({ length: 8 }, (_, i) => [SUMMER[0] + Math.sin(((i + 0.5) / 8) * 6.2832) * r, SUMMER[1] + Math.cos(((i + 0.5) / 8) * 6.2832) * r]);
  prism(m, p(4.55), { y0: g - 0.4, roof: g + 2.9, skin: 'cream', roofSkin: 'tin', foot: g, holes: (_, l) => [0, 1, 2].flatMap((i) => [0, 1].map((k): Hole => ({ a: ((i + 0.5) * l) / 3, y: g + 0.8 + k * 1.05, w: l / 6 - 0.06, h: 0.95, deep: 0.06, back: 'pane', shade: 1 }))) });
  prism(m, p(4.62), { y0: g - 0.4, roof: g + 0.7, skin: 'brick', roofSkin: 'brick' });
  const r = p(5).map(([x, z]): V => [x, g + 2.85, z]);
  r.forEach((q, i) => slope(m, q, r[(i + 1) % 8], [SUMMER[0], g + 3.8, SUMMER[1]], [SUMMER[0], g + 3.8, SUMMER[1]], 'tin'));
}
const PARTS = { archive, fence: railings, gallery, summer };
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.cap = 'white';
  PARTS[b](m);
  return m.data();
}
