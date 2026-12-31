/** Abdul Rahman mosque with its courts, minarets and grounds as triangles. No writing and no flags on it. */
import { leaf } from '../khishti/leaf';
import { Mesh, Wall, type Hole, type Lod, type Look, type V } from '../khishti/mesh';
import { frame, hoop, over, reveal } from '../idgah/shape';
import { ART, METRES } from './art';
import { CROSS, DOME, DOOR, PARK_GATE, FENCE, FLOOR, GATE, HALL, lane, LANES, MID, MINARET, NOSE, PAVED, PORCH, RING, SMALL, STAIR, WAY, WING } from './plan';
const { TILE, FRIEZE, DOME: GLAZE, ROSE, MARBLE, SLABS, LANE, SHEET, STONE, WINDOW, PANES, STARS } = ART,
  FOOT = -1.6,
  CLAY = { tint: 0xbc9278 },
  PINK = { tint: 0xcaa38a },
  DARK = { tint: 0x3a3029 },
  WHITE = { tint: 0xe6e2da },
  BRONZE = { tint: 0x8a6a48 },
  IRON = { tint: 0x50504e };
const seg = (m: Mesh, ...n: [number, number, number]) => n[m.lod];
/** A wall that looks to one side: south and north between two x, east and west between two z. */
type Side = 'n' | 's' | 'e' | 'w';
const face = (m: Mesh, s: Side, at: number, a: number, b: number) =>
  s === 's' ? new Wall(m, a, at, b, at) : s === 'n' ? new Wall(m, b, at, a, at) : s === 'e' ? new Wall(m, at, b, at, a) : new Wall(m, at, a, at, b);
/** Metres along such a wall for a place on it. */
const on = (s: Side, a: number, b: number, q: number) => (s === 's' || s === 'w' ? q - a : b - q);
const flat = (m: Mesh, x0: number, x1: number, z0: number, z1: number, y: number, art: number, o: Look = {}) => m.lie([[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], art, o);
/** A window with a straight head in a raised frame. */
function pane(w: Wall, c: number, half: number, y0: number, y1: number, o: Look = {}) {
  w.rect(c - half, c + half, y0, y1, 0.02, PANES, { uv: [0, 0, 1, 1], ao: 0.85, ...o });
  if (!w.m.lod) frame(w, c - half - 0.12, c + half + 0.12, y0 - 0.12, y1 + 0.12, 0.13, 0.13, CLAY);
}
/** The arched window over a straight one in the high walls of the hall. */
function tall(w: Wall, c: number) {
  const h: Hole = { c, w: 1.2, y: 6.8, spring: 9.2, top: 10.1, sharp: 0.55 };
  w.fill(h, 0.02, WINDOW, { ao: 0.85 }, seg(w.m, 14, 8, 2));
  if (w.m.lod < 2) hoop(w, h, 0.25, 0.14, CLAY);
  pane(w, c, 1.2, 3.35, 6.4);
}
const pier = (w: Wall, a: number, b: number, y1: number, y0 = FLOOR, d = 0.14) => w.slab(a, b, y0, y1, 0, d, ROSE);
/** Foot, tiled field, squares cut into rose stone and the cornice. */
function wall(w: Wall, top: number, a0 = 0, a1 = w.len, y0 = FOOT) {
  const f0 = top - 2.85,
    f1 = top - 0.95,
    n = Math.max(1, Math.round((a1 - a0) / 1.77)),
    /* what stands out goes round the corners */ l = (d: number) => (a0 > 0 ? a0 : -d),
    r = (d: number) => (a1 < w.len ? a1 : a1 + d),
    band = (p: number, q: number, d: number) => w.slab(l(d - 0.004), r(d - 0.004), p, q, 0, d, STONE, PINK);
  w.rect(l(0.1), r(0.1), y0, FLOOR, 0.1, ROSE);
  w.rect(a0, a1, FLOOR, f0, 0, TILE);
  w.rect(l(0.04), r(0.04), f0, f1, 0.04, FRIEZE, { uv: [0, 0, n, 1] });
  if (w.m.lod < 2) {
    band(FLOOR - 0.14, FLOOR + 0.06, 0.16);
    band(f0 - 0.22, f0, 0.14);
    band(f1, f1 + 0.2, 0.16);
  }
  w.slab(l(0.335), r(0.335), f1 + 0.2, top, -0.45, 0.34, ROSE);
}
/** A dome on a ring, with a ball on its top. */
function dome(m: Mesh, x: number, z: number, r: number, y: number, top: number, big = false) {
  const n = big ? seg(m, 30, 18, 9) : seg(m, 20, 12, 7),
    k = seg(m, 8, 5, 3),
    h = top - y - r * 0.16,
    prof = [r * 1.06, y - 0.4, r * 1.06, y, r, y + 0.04];
  for (let i = 1; i < k; i++) prof.push(r * Math.cos((i / k) * 1.5), y + h * Math.sin((i / k) * 1.571));
  prof.push(0.12 * r, y + h);
  m.turned(x, z, prof, n, GLAZE);
  if (m.lod < 2) m.turned(x, z, [0.13 * r, y + h - 0.03, 0.08 * r, y + h + 0.06 * r, 0.12 * r, y + h + 0.12 * r, 0.05 * r, y + h + 0.2 * r, 0, y + h + 0.24 * r], 8, STONE, CLAY);
}
function hall(m: Mesh) {
  const { x0, x1, z, top } = HALL,
    H = z - NOSE.z;
  for (const s of [-1, 1]) {
    /* towards Mecca, beside the block that stands out */ const w = face(m, 'w', x0, s < 0 ? -z : NOSE.z, s < 0 ? -NOSE.z : z),
      a = (d: number) => (s < 0 ? d : H - d),
      out = (p: number, q: number, y: number) => pier(w, Math.min(a(p), a(q)), Math.max(a(p), a(q)), y);
    wall(w, top);
    out(0.45, 1.2, 11.9);
    out(1.7, 3.1, 11.9);
    tall(w, a(6.35));
    /* the long side */ const S: Side = s < 0 ? 'n' : 's',
      l = face(m, S, s * z, x0, x1),
      b = (x: number) => on(S, x0, x1, x);
    wall(l, top);
    for (const [p, q] of [[x0 + 0.45, x0 + 1.2], [x0 + 1.7, x0 + 3.1], [27.3, 28.7], [29.2, 30]]) pier(l, Math.min(b(p), b(q)), Math.max(b(p), b(q)), 11.9);
    for (let i = 0; i < PORCH.bays; i++) {
      const c = b(PORCH.x0 + 2.35 + 3.8 * i);
      pane(l, c, 1.15, 3.4, 7.1);
      l.fill({ c, w: 1.15, y: 7.5, spring: 9, top: 10.1, sharp: 0.55 }, 0.02, WINDOW, { ao: 0.7 }, seg(m, 10, 6, 2));
      if (m.lod < 2) l.rect(c - 0.9, c + 0.9, 0.45, 1.15, 0.12, PANES, { uv: [0, 0.35, 1, 1], ao: 0.7 });
    }
    porch(m, s);
    /* the block towards Mecca */ const e = face(m, S, s * NOSE.z, NOSE.x, x0),
      c = on(S, NOSE.x, x0, 1.4);
    wall(e, NOSE.top);
    pane(e, c, 0.75, 4, 7);
  }
  const back = face(m, 'e', x1, -z, z);
  wall(back, top, 0, back.len, 11);
  flat(m, x0 + 0.3, x1 - 0.3, -z + 0.3, z - 0.3, top - 0.25, SHEET);
  flat(m, NOSE.x + 0.3, x0 + 0.4, -NOSE.z + 0.3, NOSE.z - 0.3, top - 0.25, SHEET);
  nose(m);
  crown(m);
}
/** The front of the block towards Mecca: a low gable over a bricked field and a shut door. */
function nose(m: Mesh) {
  const w = face(m, 'w', NOSE.x, -NOSE.z, NOSE.z),
    c = NOSE.z;
  wall(w, NOSE.top);
  for (const s of [-1, 1])
    for (const [p, q] of [[5.05, 5.75], [6.15, 6.95]]) pier(w, Math.min(c + s * p, c + s * q), Math.max(c + s * p, c + s * q), 11.6);
  w.rect(c - 2.25, c + 2.25, 6.4, 7.15, 0.05, STARS, { uv: [0, 0, 6, 1] });
  frame(w, c - 2.35, c + 2.35, 6.3, 7.25, 0.1, 0.09, CLAY);
  const g = (a: number, y: number, d: number) => w.at(c + a, y, d),
    D = 0.95,
    T = 0.55,
    sand = { tint: 0xc9b487 };
  m.poly([g(-6.9, 1.5, 0.12), g(6.9, 1.5, 0.12), g(0, 4.95, 0.12)], [0, 0, 6, 0, 3, 1.6], TILE, sand);
  w.rect(c - 6.9, c + 6.9, FOOT, 1.5, 0.12, TILE, sand);
  w.rect(c - 1.5, c + 1.5, FOOT, 3.4, 0.16, STONE, { tint: 0x8d9293 });
  if (m.lod < 2) {
    w.slab(c - 0.04, c + 0.04, FOOT, 3.4, 0.15, 0.2, STONE, IRON);
    w.slab(c - 1.6, c + 1.6, 3.4, 3.55, 0.12, 0.24, STONE, PINK);
  }
  for (const s of [-1, 1]) {
    const [p, q, r, t] = [g(s * 7.4, 1.6 - T, D), g(0, 5.4 - T, D), g(0, 5.4, D), g(s * 7.4, 1.6, D)],
      [pb, qb, rb, tb] = [g(s * 7.4, 1.6 - T, 0), g(0, 5.4 - T, 0), g(0, 5.4, 0), g(s * 7.4, 1.6, 0)],
      put = (v: V[], h: number) => m.poly(s < 0 ? v : [v[1], v[0], v[3], v[2]], [0, 0, 2.6, 0, 2.6, h, 0, h], ROSE);
    put([p, q, r, t], 0.17);
    put([t, r, rb, tb], 0.3);
    put([pb, qb, q, p], 0.3);
    const e: V[] = [pb, p, t, tb];
    m.poly(s < 0 ? e : e.reverse(), [0, 0, 0.3, 0, 0.3, 0.17, 0, 0.17], ROSE);
  }
}
/** Five pointed arches high up on six slim columns. */
function porch(m: Mesh, s: number) {
  const { x0, x1, z, y, top, bays } = PORCH,
    S: Side = s < 0 ? 'n' : 's',
    w = face(m, S, s * z, x0, x1),
    L = w.len,
    /* depth of the piers */ T = 0.75,
    holes = Array.from({ length: bays }, (_, i): Hole => ({ c: L / 2 + (i - 2) * 3.8, w: 1.12, y, spring: 9, top: 10.25, sharp: 0.55 }));
  let from = 0;
  for (const h of [...holes, { c: L + 1.12, w: 1.12 }]) {
    w.rect(from, h.c - h.w, y, 9, 0, ROSE);
    if (m.lod < 2) m.poly([w.at(from, y, -T), w.at(h.c - h.w, y, -T), w.at(h.c - h.w, y), w.at(from, y)], [0, 0, 0.5, 0, 0.5, 0.2, 0, 0.2], ROSE, { ao: 0.7 });
    from = h.c + h.w;
  }
  over(w, 0, L, 9, top - 0.5, holes, ROSE);
  for (const h of holes) {
    if (m.lod === 2) {
      w.fill(h, 0.05, STONE, DARK, 2);
      continue;
    }
    hoop(w, h, 0.16, 0.06, PINK);
    reveal(w, h, 0, -T, PINK);
    const r = 0.42;
    w.rect(h.c - r, h.c + r, 11.05 - r, 11.05 + r, 0.03, STARS, { uv: [0, 0, 1, 1] });
  }
  w.slab(0, L, top - 0.5, top, -2, 0.16, STONE, PINK);
  flat(m, x0, x1, Math.min(s * HALL.z, s * z), Math.max(s * HALL.z, s * z), top, SHEET);
  for (const [k, X] of [['w', x0], ['e', x1]] as const) {
    const e = face(m, k, X, Math.min(s * HALL.z, s * z), Math.max(s * HALL.z, s * z));
    e.rect(0, e.len, y, top, 0, ROSE);
  }
  /* its back and its ceiling, seen from below */ if (m.lod < 2) {
    const k = face(m, s < 0 ? 's' : 'n', s * (z - T), x0, x1);
    over(k, 0, L, 9, 10.7, holes, ROSE, { ao: 0.7 });
    m.poly([w.at(0, 10.6, -2.2), w.at(L, 10.6, -2.2), w.at(L, 10.6, 0), w.at(0, 10.6, 0)], [0, 0, 6, 0, 6, 0.7, 0, 0.7], ROSE, { ao: 0.55 });
  }
  for (let i = 0; i <= bays; i++) {
    const [X, , Z] = w.at(L / 2 + (i - bays / 2) * 3.8, 0, -T / 2);
    m.turned(X, Z, m.lod === 2 ? [0.3, FOOT, 0.3, y] : [0.52, FOOT, 0.52, 0.7, 0.36, 0.82, 0.3, 1, 0.29, y - 0.5, 0.42, y - 0.12, 0.42, y], seg(m, 14, 8, 4), MARBLE);
  }
}
/** The great dome with its skirt and its ring of windows. */
function crown(m: Mesh) {
  const { x, r, skirt, sill, y, windows: N } = DOME,
    n = seg(m, 88, 44, 22),
    R = 10.25;
  m.turned(x, 0, [skirt, HALL.top - 0.3, 10.95, sill - 0.05], seg(m, 48, 32, 16), GLAZE, { tint: 0xfff4ea });
  m.turned(x, 0, [10.95, sill - 0.1, 10.95, sill + 0.5, R, sill + 0.52], n, ROSE);
  m.turned(x, 0, [R, sill + 0.5, R, y - 0.38], n, PANES, { round: N, ao: 0.8 });
  if (m.lod < 2)
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a),
        h = 0.33,
        w = new Wall(m, x + s * R - c * h, c * R + s * h, x + s * R + c * h, c * R - s * h);
      const e = new Wall(m, w.at(w.len, 0)[0], w.at(w.len, 0)[2], w.at(0, 0)[0], w.at(0, 0)[2]),
        k = e.at(0, 0, 1),
        /* outward side */ out = Math.hypot(k[0] - x, k[2]) > R ? e : w;
      if (m.lod) out.rect(0, out.len, sill + 0.5, y - 0.38, 0.3, STONE, CLAY);
      else out.slab(0, out.len, sill + 0.5, y - 0.38, -0.1, 0.42, STONE, CLAY);
    }
  m.turned(x, 0, [R, y - 0.4, 10.95, y - 0.36, 10.95, y + 0.02, r, y + 0.14], n, STONE, { tint: 0x9b705a });
  const prof = [r, y + 0.1, 9.95, 23, 9.76, 23.9, 9.43, 25.1, 9, 26.4, 8.37, 27.7, 7.61, 29, 6.47, 30.25, 4.82, 31.5, 2.9, 32.55];
  m.turned(x, 0, m.lod < 2 ? prof : [r, y, 9.76, 23.9, 9, 26.4, 7.61, 29, 4.82, 31.5, 2.9, 32.55], seg(m, 72, 40, 18), GLAZE);
  m.turned(x, 0, m.lod < 2 ? [2.92, 32.54, 2.35, 32.8, 1.75, 33.3, 1.22, 34, 0.95, 34.6, 0.91, 34.8, 1.32, 35.35, 1.32, 35.5, 0.97, 35.8, 1.25, 36, 1.35, 36.5, 1, 37, 0, 37.25] : [2.9, 32.55, 1.2, 34, 0.95, 34.8, 1.35, 35.6, 1.35, 36.5, 0, 37.25], seg(m, 24, 14, 7), STONE, CLAY);
}
/** The cross building behind the hall and its wings of three storeys. */
function cross(m: Mesh) {
  const X0 = HALL.x1,
    X1 = CROSS.x1,
    { x0, x1, z0, z, top } = WING;
  const w = face(m, 'e', X1, -z0, z0);
  wall(w, CROSS.top);
  for (let i = 0; i < 7; i++) {
    const c = w.len / 2 + (i - 3) * 3.6;
    w.fill({ c, w: 0.85, y: 3, spring: 6.6, top: 7.7, sharp: 0.5 }, 0.03, WINDOW, { ao: 0.85 }, seg(m, 10, 6, 2));
  }
  flat(m, X0, X1 - 0.2, -z0, z0, CROSS.top - 0.2, SHEET);
  dome(m, MID.x, 0, MID.r, CROSS.top + 0.4, 15.9, true);
  for (const s of [-1, 1]) {
    const S: Side = s < 0 ? 'n' : 's',
      a = Math.min(s * z0, s * z),
      b = Math.max(s * z0, s * z),
      f = face(m, S, s * z, x0, x1),
      sides = [f, face(m, 'w', x0, a, b), face(m, 'e', x1, a, b)];
    for (const q of sides) {
      q.rect(0, q.len, FOOT, top - 0.9, 0, ROSE);
      q.slab(-0.275, q.len + 0.275, top - 0.9, top, -0.3, 0.28, STONE, PINK);
      if (m.lod < 2) for (const y of [2.6, 6.9]) q.slab(-0.115, q.len + 0.115, y, y + 0.3, 0, 0.12, STONE, PINK);
      const n = q === f ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const c = q === f ? on(S, x0, x1, 33.15 + 3.7 * i) : q.len / 2 + (i - 0.5) * 4.4;
        for (const [y0, y1] of [[0.4, 2.1], [4, 6.3], [7.6, 10]])
          if (m.lod === 2) q.rect(c - 1.45, c + 1.45, y0, y1, 0.06, PANES, { uv: [0, 0, 2, 1] });
          else for (const e of [-0.74, 0.74]) pane(q, c + e, 0.62, y0, y1);
      }
    }
    flat(m, x0 + 0.2, x1 - 0.2, a, b, top - 0.15, SHEET);
    /* what stands over the hall's side of the wing */ const over0 = face(m, S, s * z0, X0, X1);
    over0.rect(0, over0.len, top - 0.3, CROSS.top, 0, ROSE);
    m.turned(MID.x, s * MID.z, [MID.r + 0.5, top - 0.2, MID.r + 0.5, 12.3, MID.r, 12.32], seg(m, 24, 14, 8), ROSE);
    dome(m, MID.x, s * MID.z, MID.r, 12.4, 15.7, true);
    /* a small arched porch at the side of the court */ const p = face(m, 'e', x1 + 1.9, s * 22.2 - 2.2, s * 22.2 + 2.2),
      h: Hole = { c: 2.2, w: 1.3, y: 0, spring: 3.7, top: 5, sharp: 0.55 };
    over(p, 0, 4.4, h.spring, 6.4, [h], ROSE);
    p.rect(0, 0.9, FOOT, h.spring, 0, ROSE);
    p.rect(3.5, 4.4, FOOT, h.spring, 0, ROSE);
    if (m.lod < 2) reveal(p, h, 0, -0.5, PINK);
    p.fill(h, m.lod < 2 ? -0.5 : 0.04, WINDOW, { ao: 0.7 }, seg(m, 10, 6, 2));
    p.slab(-0.1, 4.5, 6.1, 6.45, -1.9, 0.12, STONE, PINK);
    for (const k of ['n', 's'] as const) {
      const e = face(m, k, s * 22.2 + (k === 'n' ? -2.2 : 2.2), x1, x1 + 1.9);
      e.rect(0, e.len, FOOT, 6.2, 0, ROSE);
    }
  }
}
/** One minaret: a square foot, a shaft of eight sides with slots, two balconies, a round shaft and a lantern. */
function minaret(m: Mesh, z: number) {
  const { x, half: h, r, shaft } = MINARET,
    e = { a0: Math.PI / 8 },
    rnd = seg(m, 24, 14, 7);
  for (const k of ['n', 's', 'e', 'w'] as const) {
    const mid = k === 'n' || k === 's' ? x : z,
      w = face(m, k, (k === 'n' || k === 's' ? z : x) + (k === 'n' || k === 'w' ? -h : h), mid - h, mid + h);
    w.rect(0, 2 * h, FOOT, 18.1, 0, ROSE);
    if (m.lod < 2) {
      frame(w, 0.5, 2 * h - 0.5, 8.6, 16.6, 0.16, 0.08, PINK);
      w.rect(1.5, 2 * h - 1.5, 13.6, 15.8, 0.03, FRIEZE, { uv: [0, 0, 1, 1] });
    }
    w.slab(-0.1, 2 * h + 0.1, 17.9, 18.35, -0.5, 0.1, STONE, PINK);
    w.slab(-0.3, 2 * h + 0.3, 18.35, 18.9, -0.7, 0.3, STONE, PINK);
    w.slab(-0.6, 2 * h + 0.6, 18.9, 20.3, -0.5, 0.6, ROSE);
    if (m.lod < 2) w.slab(-0.68, 2 * h + 0.68, 20.2, 20.45, -0.65, 0.68, STONE, PINK);
  }
  flat(m, x - h - 0.3, x + h + 0.3, z - h - 0.3, z + h + 0.3, 19.6, SHEET);
  const R = r / Math.cos(Math.PI / 8);
  m.turned(x, z, m.lod < 2 ? [R * 1.12, 19.5, R * 1.12, 20.5, R, 20.6, R, 27.4] : [R, 19.5, R, 31.7], 8, ROSE, e);
  if (m.lod < 2) {
    m.turned(x, z, [R, 27.4, R * 1.05, 27.45, R * 1.05, 31.4, R, 31.7], 8, FRIEZE, { round: 8, ...e });
    for (let i = 0; i < 8; i++) {
      const p = (j: number): [number, number] => [x + Math.sin(((j + 0.5) / 4) * Math.PI) * R, z + Math.cos(((j + 0.5) / 4) * Math.PI) * R],
        [a, b] = [p(i - 1), p(i)],
        w = new Wall(m, a[0], a[1], b[0], b[1]),
        q: Hole = { c: w.len / 2, w: 0.36, y: 21, spring: 25.7, top: 26.6, sharp: 0.5 };
      w.fill(q, 0.012, STONE, DARK, seg(m, 8, 4, 2));
      hoop(w, q, 0.09, 0.09, PINK);
      if (!m.lod) m.turned(a[0], a[1], [0.13, 20.6, 0.13, 27.2], 6, STONE, PINK);
    }
  }
  const ring = (p: number[], art: number, o: Look & { round?: number } = {}) => m.turned(x, z, p, rnd, art, o);
  if (m.lod === 2) {
    ring([R, 31.7, 2.65, 33.4, 2.65, 34.7, shaft, 34.7, shaft, 43.3, 2.2, 45, 2.2, 46.1, 1.45, 46.1, 1.4, 52.5, 1.68, 53, 1.68, 54.6, 1.12, 54.7], STONE, CLAY);
    ring([1.12, 54.6, 1.12, 55.5, 1.43, 55.6, 1.43, 56.8, 0, 57.5], STONE, CLAY);
    return;
  }
  ring([R * 1.03, 31.6, R * 1.03, 32.2, 2.35, 32.9, 2.65, 33.4], STONE, CLAY);
  ring([2.65, 33.4, 2.65, 34.5], ROSE);
  ring([2.65, 34.4, 2.74, 34.45, 2.74, 34.7, 2.45, 34.72, 2.45, 33.7, shaft, 33.7], STONE, PINK);
  ring([shaft, 33.7, shaft, 43.2], ROSE);
  ring([shaft, 38.3, shaft + 0.09, 38.35, shaft + 0.09, 38.65, shaft, 38.7], STONE, PINK);
  ring([shaft, 43.2, shaft + 0.08, 43.4, 1.95, 44.4, 2.2, 45], STONE, CLAY);
  ring([2.2, 45, 2.2, 45.9], ROSE);
  ring([2.2, 45.85, 2.28, 45.9, 2.28, 46.1, 2.02, 46.12, 2.02, 45.4, 1.4, 45.4], STONE, PINK);
  /* the lantern: dark inside, slim columns, pointed openings between */ ring([1.12, 45.4, 1.12, 51], STONE, DARK);
  for (let i = 0; i < 8; i++) {
    const p = (j: number): [number, number] => [x + Math.sin((j / 4) * Math.PI) * 1.5, z + Math.cos((j / 4) * Math.PI) * 1.5],
      [a, b] = [p(i), p(i + 1)],
      w = new Wall(m, a[0], a[1], b[0], b[1]);
    if (m.lod) w.rect(0, 0.3, 45.4, 49.8, 0, STONE, CLAY);
    else m.turned(a[0], a[1], [0.17, 45.4, 0.17, 46.3, 0.12, 46.4, 0.12, 49.5, 0.18, 49.9], 7, STONE, CLAY);
    over(w, 0, w.len, 49.8, 51.05, [{ c: w.len / 2, w: w.len / 2 - 0.1, y: 46, spring: 49.8, top: 50.7, sharp: 0.55 }], STONE, CLAY);
  }
  ring([1.56, 51, 1.6, 51.15, 1.45, 51.2], STONE, PINK);
  ring([1.45, 51.2, 1.4, 52.5], FRIEZE, { round: 6 });
  ring([1.4, 52.5, 1.68, 52.75, 1.68, 54.4, 1.5, 54.65, 1.12, 54.7], STONE, CLAY);
  ring([1.12, 54.65, 1.1, 55.5], STONE, WHITE);
  ring([1.1, 55.45, 1.43, 55.65, 1.43, 56.5, 1.15, 57.1, 0.6, 57.42, 0, 57.5], STONE, CLAY);
  /* on the photo of 2018 only */ ring([0.4, 57.4, 0.4, 57.95, 0.3, 58.3, 0.05, 58.4, 0.04, 59.3, 0, 59.35], STONE, WHITE);
}
/** One stretch of the arcade: marble half columns in pairs under the domes, arched windows between them. */
function arcade(w: Wall, pairs: number[], windows: number[], base = FOOT) {
  const { top } = RING,
    { m } = w,
    L = w.len;
  w.rect(-0.12, L + 0.12, base, 0.8, 0.12, ROSE);
  w.rect(0, L, FLOOR, 6.2, 0, TILE);
  w.slab(-0.195, L + 0.195, 0.8, FLOOR, 0, 0.2, ROSE);
  w.slab(-0.215, L + 0.215, 6.2, 7.2, -0.3, 0.22, ROSE);
  if (m.lod < 2) w.slab(-0.295, L + 0.295, 7.15, top, -0.35, 0.3, STONE, PINK);
  for (const c of windows) {
    const h: Hole = { c, w: 0.78, y: 2.2, spring: 4.1, top: 5.15, sharp: 0.55 };
    w.fill(h, 0.02, WINDOW, { ao: 0.85 }, seg(m, 10, 6, 2));
    if (m.lod < 2) hoop(w, h, 0.17, 0.12, PINK);
    if (!m.lod && base < 0) w.rect(c - 0.6, c + 0.6, -0.05, 0.6, 0.14, PANES, { uv: [0, 0.35, 1, 1], ao: 0.7 });
  }
  if (m.lod < 2)
    for (const c of pairs)
      for (const e of [-0.42, 0.42]) {
        const [X, , Z] = w.at(c + e, 0, 0.06);
        m.turned(X, Z, m.lod ? [0.24, FLOOR, 0.24, 6.2] : [0.34, FLOOR, 0.34, 1.6, 0.25, 1.75, 0.24, 5.6, 0.34, 5.95, 0.34, 6.2], seg(m, 12, 6, 4), MARBLE);
      }
}
/** The arcades round the two open courts, the way between them, the gate with its dome. */
function courts(m: Mesh) {
  const { x0, x1, z, deep, top, bay } = RING,
    zi = z - deep,
    xi = x1 - deep,
    D = SMALL.slice(0, 5).map((p) => p[0]),
    B = D.slice(1).map((x) => x + bay / 2),
    G = GATE,
    roof = { tint: 0xf2ede6 };
  for (const s of [-1, 1]) {
    const S: Side = s < 0 ? 'n' : 's',
      I: Side = s < 0 ? 's' : 'n',
      lo = Math.min(s * G.z, s * z),
      hi = Math.max(s * G.z, s * z);
    arcade(face(m, S, s * z, x0, x1), D.map((x) => on(S, x0, x1, x)), B.map((x) => on(S, x0, x1, x)));
    arcade(face(m, 'e', x1, lo, hi), [18.1, 13.4, 8.7].map((q) => on('e', lo, hi, s * q)), [15.75, 11.05, 6.75].map((q) => on('e', lo, hi, s * q)));
    /* towards the court */ const a = Math.min(s * WAY.z, s * zi),
      b = Math.max(s * WAY.z, s * zi);
    arcade(face(m, I, s * zi, x0 - 4, xi), D.slice(1).map((x) => on(I, x0 - 4, xi, x)), B.slice(0).filter((x) => x < xi - 1).map((x) => on(I, x0 - 4, xi, x)), FLOOR);
    arcade(face(m, 'w', xi, a, b), [], [on('w', a, b, s * 11.05)], FLOOR);
    const y = face(m, S, s * WAY.z, CROSS.x1, xi);
    y.rect(0, y.len, FLOOR, WAY.top, 0, TILE);
    y.slab(0, y.len, WAY.top - 0.5, WAY.top + 0.1, -0.3, 0.25, ROSE);
    for (let i = 0; i < 6; i++) y.fill({ c: 2 + i * 3.9, w: 0.8, y: 2.2, spring: 5.2, top: 6.4, sharp: 0.55 }, 0.03, WINDOW, { ao: 0.8 }, seg(m, 10, 6, 2));
    flat(m, CROSS.x1, xi, a, b, FLOOR, SLABS);
    flat(m, x0 - 4, x1 - 0.2, Math.min(s * zi, s * z), Math.max(s * zi, s * z), top - 0.18, SHEET, roof);
    flat(m, xi, x1 - 0.2, Math.min(s * G.z, s * zi), Math.max(s * G.z, s * zi), top - 0.18, SHEET, roof);
    for (const [x, c] of SMALL) dome(m, x, s * c, 1.85, top - 0.02, 8.95);
  }
  flat(m, CROSS.x1, G.x0, -WAY.z, WAY.z, WAY.top, SHEET);
  /* the gate */ const F = face(m, 'e', G.x1, -G.z, G.z),
    c = G.z,
    h: Hole = { c, w: 1.9, y: FLOOR, spring: 5.6, top: 7.7, sharp: 0.5 },
    far = m.lod === 2;
  wall(F, G.top, 0, c - 1.9);
  wall(F, G.top, c + 1.9, F.len);
  F.rect(c - 1.9, c + 1.9, FOOT, FLOOR, 0.1, ROSE);
  over(F, c - 1.9, c + 1.9, h.spring, G.top - 2.85, [h], TILE);
  F.rect(c - 1.9, c + 1.9, G.top - 2.85, G.top - 0.95, 0.04, FRIEZE, { uv: [0, 0, 2, 1] });
  F.rect(c - 1.9, c + 1.9, G.top - 0.95, G.top - 0.75, 0.16, STONE, PINK);
  F.slab(c - 1.9, c + 1.9, G.top - 0.75, G.top, -0.45, 0.34, ROSE);
  if (!far) {
    hoop(F, h, 0.3, 0.14, CLAY);
    reveal(F, h, 0, -1.4, PINK);
    m.lie([F.at(c - 1.9, FLOOR, -1.4), F.at(c + 1.9, FLOOR, -1.4), F.at(c + 1.9, FLOOR, 0.1), F.at(c - 1.9, FLOOR, 0.1)].reverse(), SLABS);
    for (const e of [-1, 1]) {
      pier(F, c + e * 4.6 - 0.7, c + e * 4.6 + 0.7, G.top - 2.85);
      F.fill({ c: c + e * 3.05, w: 0.5, y: 2.6, spring: 5, top: 5.8, sharp: 0.5 }, 0.02, WINDOW, { ao: 0.85 }, 8);
    }
    const d: Hole = { c, w: 1.3, y: FLOOR, spring: 4.2, top: 5.3, sharp: 0.5 };
    F.fill(d, -1.36, STONE, BRONZE, 10);
    F.slab(c - 0.05, c + 0.05, FLOOR, 5.1, -1.36, -1.28, STONE, DARK);
  }
  F.fill(h, far ? 0.06 : -1.4, far ? STONE : TILE, far ? DARK : { ao: 0.7 }, seg(m, 14, 8, 2));
  for (const s of [-1, 1]) {
    const k: Side = s < 0 ? 'n' : 's',
      w = face(m, k, s * G.z, G.x0, G.x1);
    wall(w, G.top, 0, w.len, s ? FOOT : 0);
    if (!far) w.fill({ c: on(k, G.x0, G.x1, 75.4), w: 0.8, y: 2.4, spring: 5, top: 6, sharp: 0.5 }, 0.02, WINDOW, { ao: 0.85 }, 10);
  }
  const back = face(m, 'w', G.x0, -G.z, G.z);
  wall(back, G.top, 0, back.len, 7);
  flat(m, G.x0 + 0.2, G.x1 - 0.2, -G.z + 0.2, G.z - 0.2, G.top - 0.2, SHEET);
  m.turned(G.dome, 0, [G.r + 0.5, G.top - 0.3, G.r + 0.5, 11.9, G.r, 11.95], seg(m, 28, 16, 8), ROSE);
  dome(m, G.dome, 0, G.r, 12.05, 15.6, true);
}
export function mosque(lod: Lod) {
  const m = new Mesh(lod, METRES);
  hall(m);
  cross(m);
  courts(m);
  for (const s of [-1, 1]) minaret(m, s * MINARET.z);
  return m;
}
/** Paving, the stair before the gate, lanes and the fence along the streets. */
export function yard(lod: Lod) {
  const m = new Mesh(lod, METRES),
    Y = 0.06,
    T = STAIR;
  PAVED.forEach(([x0, x1, z0, z1], i) => flat(m, x0, x1, z0, z1, Y - i * 0.004, i === 3 ? SLABS : LANE, i === 3 ? { tint: 0xeed3c8 } : {}));
  LANES.forEach((l, i) => m.lie(lane(l).map(([x, z]): V => [x, Y - 0.03, z]).reverse(), i ? LANE : SLABS, i ? {} : { tint: 0xffffff }));
  /* the landing before the gate and its steps on three sides closed by low walls */ flat(m, GATE.x1 - 0.1, T.x, -T.z, T.z, FLOOR, SLABS);
  const f = face(m, 'e', T.x, -T.z, T.z),
    out = T.n * T.deep;
  if (lod < 2) for (let i = 1; i < T.n; i++) f.slab(0, f.len, i === T.n - 1 ? -0.4 : FLOOR - (FLOOR / T.n) * (i + 1), FLOOR - (FLOOR / T.n) * i, -0.05, T.deep * i, SLABS, { tint: i % 2 ? 0xefe8e0 : 0xf8f1ea });
  else m.poly([f.at(0, 0, out), f.at(f.len, 0, out), f.at(f.len, FLOOR), f.at(0, FLOOR)], [0, 0, 3, 0, 3, 0.6, 0, 0.6], SLABS);
  f.rect(0, f.len, FLOOR - 0.3, FLOOR, 0, SLABS);
  for (const s of [-1, 1] as const) {
    const w = face(m, s < 0 ? 'n' : 's', s * T.z, GATE.x1 - 4.3, T.x + out);
    const land = on(s < 0 ? 'n' : 's', GATE.x1 - 4.3, T.x + out, T.x);
    w.slab(s < 0 ? land : 0, s < 0 ? w.len : land, -0.6, FLOOR + 0.02, -0.02, 0.02, ROSE);
    const [a, b] = s < 0 ? [0, land] : [land, w.len];
    w.slab(a, b, -0.6, 0.9, -0.3, 0.1, ROSE);
  }
  if (lod < 2) fence(m);
  return m;
}
/** One straight piece of the fence, and which of its bays belong to a gate. */
function bay(m: Mesh, i: number) {
  const w = new Wall(m, FENCE[i], FENCE[i + 1], FENCE[i + 2], FENCE[i + 3]),
    n = Math.max(1, Math.round(w.len / 3.2)),
    step = w.len / n;
  return { w, n, step, gate: (j: number) => i === PARK_GATE * 2 || (!i && w.at((j + 0.5) * step, 0)[2] > DOOR[0] && w.at((j + 0.5) * step, 0)[2] < DOOR[1]) };
}
/** The fence to bump into, not drawn. */
export function rail() {
  const m = new Mesh(2, METRES);
  for (let i = 0; i + 3 < FENCE.length; i += 2) {
    const { w, n, step } = bay(m, i);
    for (let j = 0; j < n; j++) for (const d of [-0.14, 0.14]) w.slab(step * j, step * (j + 1), -1, 1.9, -d, d);
  }
  return m;
}
/** Pale posts on a low wall with bars between them. */
function fence(m: Mesh) {
  const post = { tint: 0xd2c8b6 },
    put = (w: Wall, a: number, b: number, lo: number, hi: number, t: number, o: Look, art = STONE) => {
      w.slab(a, b, lo, hi, -t, t, art, o);
      w.rect(a, b, lo, hi, t, art, o);
      const k = new Wall(m, w.at(b, 0)[0], w.at(b, 0)[2], w.at(a, 0)[0], w.at(a, 0)[2]);
      k.rect(0, k.len, lo, hi, t, art, o);
    };
  for (let i = 0; i + 3 < FENCE.length; i += 2) {
    const { w, n, step, gate } = bay(m, i);
    for (let j = 0; j <= n; j++) {
      const a = step * j;
      put(w, a - 0.2, a + 0.2, -0.6, 2, 0.2, post);
      if (j === n) break;
      if (gate(j)) {
        leaf(m, w, a + 0.22, a + step - 0.22, 0.08, 2.1, 0.02, IRON.tint);
        continue;
      }
      put(w, a + 0.2, a + step - 0.2, -0.6, 0.55, 0.14, post);
      for (const y of [0.75, 1.65]) put(w, a + 0.2, a + step - 0.2, y, y + 0.05, 0.02, IRON);
      const k = m.lod ? 0 : Math.round((step - 0.4) / 0.16);
      for (let q = 1; q < k; q++) {
        const c = a + 0.2 + ((step - 0.4) / k) * q,
          o = { tint: IRON.tint, uv: [0, 0, 0.1, 1] as [number, number, number, number] };
        w.rect(c - 0.02, c + 0.02, 0.55, 1.85, 0, STONE, o);
        const b = new Wall(m, w.at(c + 0.02, 0)[0], w.at(c + 0.02, 0)[2], w.at(c - 0.02, 0)[0], w.at(c - 0.02, 0)[2]);
        b.rect(0, b.len, 0.55, 1.85, 0, STONE, o);
      }
    }
  }
}
