/** The mausoleum in Zarnegar park as triangles. No writing and no flags on it; its doors and arches are shut. */
import { Mesh, Wall, type Hole, type Lod, type Look, type V } from '../khishti/mesh';
import { frame, hoop, over, reveal } from '../idgah/shape';
import { ART, METRES } from './art';
import { ARCHES, COLUMN, CORNER, DOME, HALL, OCTAGON } from './plan';
const { WHITE, RED, BRICK, TIN, DOOR, SLABS, GRILLE, STONE, WINDOW, PANES } = ART,
  FOOT = -1.5,
  LIME = { tint: 0xe6e3d8 },
  SHADE = { tint: 0xc6bda8 },
  ROSE = { tint: 0xa56a64 },
  PINK = { tint: 0xc08a81 },
  DARK = { tint: 0x3b3a3b },
  GREY = { tint: 0x9b9a94 },
  WOOD = { tint: 0x453632 },
  RUST = { tint: 0x403a38 },
  SHEET = { tint: 0xa0746e };
const seg = (m: Mesh, ...n: [number, number, number]) => n[m.lod];
type Side = 'n' | 's' | 'e' | 'w';
/** A wall that looks to one side: along x for north and south, along z for east and west; a and b its ends in that direction. */
const face = (m: Mesh, s: Side, at: number, a: number, b: number) =>
  s === 's' ? new Wall(m, a, at, b, at) : s === 'n' ? new Wall(m, b, at, a, at) : s === 'e' ? new Wall(m, at, b, at, a) : new Wall(m, at, a, at, b);
const flat = (m: Mesh, x0: number, x1: number, z0: number, z1: number, y: number, art: number, o: Look = {}) => m.lie([[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], art, o);
/** A band that goes round the corners at both ends. */
const band = (w: Wall, y0: number, y1: number, d: number, o: Look, art = STONE) => w.slab(-d + 0.004, w.len + d - 0.004, y0, y1, 0, d, art, o);
/** A window with a round head in a raised surround. */
function pane(w: Wall, c: number, half: number, y: number, spring: number, o: Look, art = WINDOW) {
  const h: Hole = { c, w: half, y, spring, top: spring + half, sharp: 0 };
  if (w.m.lod === 2) return w.fill(h, 0.05, art, {}, 2);
  w.fill(h, 0.015, art, { ao: 0.85 }, seg(w.m, 12, 6, 2));
  hoop(w, h, 0.14, 0.09, o);
  w.slab(c - half - 0.2, c + half + 0.2, y - 0.14, y, 0, 0.14, STONE, o);
}
/** Three blind arches on slim half columns, a window in the middle one. */
const BLIND = { gap: 1.86, w: 0.68, y: 0.95, spring: 4.15, top: 4.85, deep: 0.13 };
function blind(w: Wall, a0: number, a1: number, window = true) {
  const c = (a0 + a1) / 2,
    { gap, y, spring, deep } = BLIND,
    holes = [-1, 0, 1].map((i): Hole => ({ c: c + i * gap, w: BLIND.w, y, spring, top: BLIND.top, sharp: 0 })),
    { m } = w;
  if (m.lod === 2) w.rect(a0, a1, FOOT, HALL.y, 0, WHITE);
  else {
    w.rect(a0, a1, FOOT, y, 0, WHITE);
    let from = a0;
    for (const h of [...holes, { c: a1 + 1, w: 1 }]) {
      w.rect(from, h.c - h.w, y, spring, 0, WHITE);
      from = h.c + h.w;
    }
    over(w, a0, a1, spring, HALL.y, holes, WHITE);
    for (const h of holes) {
      reveal(w, h, 0, -deep, LIME);
      w.fill(h, -deep, WHITE, {}, seg(m, 10, 6, 2));
      hoop(w, h, 0.1, 0.06, LIME);
    }
    for (let i = 0; i < 4; i++) {
      const [X, , Z] = w.at(c + (i - 1.5) * gap, 0, 0.03);
      m.turned(X, Z, m.lod ? [0.13, y, 0.13, 4.2] : [0.2, HALL.base, 0.2, 0.95, 0.13, 1.05, 0.12, 3.8, 0.2, 4, 0.2, 4.2, 0, 4.21], seg(m, 9, 5, 3), STONE, LIME);
    }
  }
  if (window) pane(w, c, 0.55, 1.02, 2.72, m.lod ? LIME : { tint: 0xeceae2 });
}
/** The bands under the terrace. */
function belt(w: Wall) {
  if (w.m.lod < 2) {
    band(w, 5.28, 5.36, 0.05, LIME);
    band(w, 5.62, 5.74, 0.09, LIME);
  }
  band(w, 5.9, HALL.y + 0.06, 0.17, LIME);
}
/** One field of the railing: urns of plaster side by side with a point between them, red at the edges. */
const URN = [0.18, 0, 0.27, 0.1, 0.22, 0.24, 0.17, 0.42, 0.23, 0.62, 0.31, 0.76, 0.31, 0.88, 0.17, 0.99, 0.07, 1.09, 0, 1.22];
function railing(w: Wall, a0: number, a1: number) {
  const { m } = w,
    y = HALL.y,
    L = a1 - a0,
    n = Math.max(1, Math.round(L / 0.62)),
    k = L / n,
    back = new Wall(m, w.at(w.len, 0, -0.1)[0], w.at(w.len, 0, -0.1)[2], w.at(0, 0, -0.1)[0], w.at(0, 0, -0.1)[2]);
  w.slab(a0, a1, y, y + 0.16, -0.18, 0.1, STONE, ROSE);
  if (m.lod === 2) {
    w.rect(a0, a1, y, y + 0.95, 0, STONE, { tint: 0xd8bab1 });
    back.rect(w.len - a1, w.len - a0, y, y + 0.95, 0, STONE, { tint: 0xd8bab1 });
    return;
  }
  const row = Array.from({ length: URN.length / 2 }, (_, i) => [URN[i * 2], URN[i * 2 + 1]]).filter((_, i) => !m.lod || i % 2 || i === 4),
    ring = (f: number, lift: number) => [...row.map(([r, h]) => [r * f, 0.14 + lift + h * (lift ? 0.88 : 1)]), ...row.slice(0, -1).reverse().map(([r, h]) => [-r * f, 0.14 + lift + h * (lift ? 0.88 : 1)])],
    fan = (v: Wall, c: number, f: number, lift: number, d: number, o: Look) => {
      const q = ring(f, lift);
      /* row by row, so that no piece leaves the outline */ for (let i = 0; i + 1 < row.length; i++) {
        const [a, b, e, g] = [q[i], q[i + 1], q[q.length - 1 - i] ?? q[i], q[q.length - 2 - i]].map(([x, h]) => v.at(c + x, y + h, d));
        const last = i + 2 === row.length;
        v.m.poly(last ? [a, b, e] : [a, b, g, e].map((p) => p), last ? [0, 0, 0.1, 0.1, 0, 0.1] : [0, 0, 0.1, 0, 0.1, 0.1, 0, 0.1], STONE, o);
      }
    };
  for (let i = 0; i < n; i++) {
    const c = a0 + k * (i + 0.5);
    for (const v of [w, back]) {
      const q = v === w ? c : w.len - c;
      fan(v, q, k / 0.6, 0, 0, m.lod ? { tint: 0xd8bab1 } : ROSE);
      if (!m.lod) fan(v, q, (k / 0.6) * 0.74, 0.05, 0.025, LIME);
    }
  }
}
/** A slim tower: shaft, open lantern, cap, ball and spike. y: foot, foot and head of the lantern, tip. */
function turret(m: Mesh, x: number, z: number, r: number, [y0, y1, y2, tip]: number[], o: Look, art = STONE) {
  const n = seg(m, 12, 7, 5),
    ring = (p: number[], q: Look = o, k = STONE, c = n) => m.turned(x, z, p, c, k, q);
  ring([r, y0, r, y1], art === STONE ? o : {}, art);
  if (m.lod === 2) return ring([r * 1.1, y1, r, y2, r * 1.2, y2, 0, tip]);
  ring([r, y1 - 0.12, r * 1.3, y1 - 0.02, r * 1.3, y1 + 0.08, r * 0.6, y1 + 0.1]);
  ring([r * 0.55, y1, r * 0.55, y2], DARK);
  const k = m.lod ? 4 : 6;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2;
    m.turned(x + Math.sin(a) * r * 0.86, z + Math.cos(a) * r * 0.86, [r * 0.2, y1 + 0.05, r * 0.2, y2 + 0.05], m.lod ? 3 : 5, STONE, o);
  }
  const h = tip - y2;
  ring([r * 0.7, y2 - 0.06, r * 1.12, y2 - 0.04, r * 1.32, y2 + 0.1, r * 1.32, y2 + 0.16, r * 0.95, y2 + h * 0.3, r * 0.42, y2 + h * 0.48, r * 0.16, y2 + h * 0.6]);
  ring([r * 0.16, y2 + h * 0.58, r * 0.3, y2 + h * 0.68, r * 0.12, y2 + h * 0.78, 0, tip], o, STONE, 6);
}
/** The two long fronts are alike: three arches with doors between two round columns, a tin roof over the middle one. */
function front(m: Mesh, s: 1 | -1) {
  const S: Side = s > 0 ? 's' : 'n',
    { x, z, y, base } = HALL,
    w = face(m, S, s * z, -x, x),
    c = x,
    a = x - CORNER.x,
    /* own direction: on the far front left and right change places */ on = (q: number) => c + s * q,
    holes = ARCHES.map((q): Hole => ({ c: on(q), w: 1.24, y: base, spring: 3.2, top: 4.42, sharp: 0 })).sort((p, q) => p.c - q.c);
  blind(w, 0, a);
  blind(w, w.len - a, w.len);
  w.rect(a, w.len - a, FOOT, base, 0, WHITE);
  if (m.lod === 2) {
    w.rect(a, w.len - a, base, y, 0, WHITE);
    for (const h of holes) w.fill(h, 0.05, DOOR, {}, 4);
  } else {
    let from = a;
    for (const h of [...holes, { c: w.len - a + 1, w: 1 }]) {
      w.rect(from, h.c - h.w, base, 3.2, 0, WHITE);
      from = h.c + h.w;
    }
    over(w, a, w.len - a, 3.2, y, holes, WHITE);
    for (const h of holes) {
      reveal(w, h, 0, -0.42, LIME);
      w.fill(h, -0.42, DOOR, { ao: 0.75 }, seg(m, 16, 8, 2));
      hoop(w, h, 0.2, 0.1, LIME);
      if (h.c !== c) frame(w, h.c - 1.35, h.c + 1.35, 4.82, 5.22, 0.07, 0.05, LIME);
      for (const e of [-1, 1]) {
        const [X, , Z] = w.at(h.c + e * (h.w + 0.1), 0, 0.04);
        m.turned(X, Z, [0.19, base, 0.19, 0.98, 0.13, 1.06, 0.12, 2.85, 0.2, 3.02, 0.2, 3.2], seg(m, 9, 5, 3), STONE, LIME);
      }
    }
  }
  belt(w);
  for (const e of [-1, 1]) {
    const [X, , Z] = w.at(on(e * COLUMN.x), 0, 0.05);
    m.turned(X, Z, [0.5, base - 0.7, 0.5, 1.15, COLUMN.r, 1.2], seg(m, 14, 8, 5), BRICK);
    turret(m, X, Z, COLUMN.r, [1.1, COLUMN.top, 7.72, 8.42], ROSE, BRICK);
    if (m.lod < 2) w.slab(on(e * COLUMN.x) - 0.52, on(e * COLUMN.x) + 0.52, base, 7.2, 0, 0.1, RED);
  }
  const l = on(-COLUMN.x * s),
    r = on(COLUMN.x * s);
  railing(w, a, l - 0.5);
  railing(w, l + 0.5, r - 0.5);
  railing(w, r + 0.5, w.len - a);
  canopy(w, c);
}
/** The bent tin roof before the middle door, on two thin posts, and the two steps under it. */
function canopy(w: Wall, c: number) {
  const { m } = w,
    R = 1.95,
    D = 2.5,
    n = seg(m, 12, 6, 4),
    p = (i: number, d: number, lift = 0): V => {
      const t = -Math.cos((i / n) * Math.PI);
      return w.at(c + t * R, 3.72 + lift + 1.25 * Math.sqrt(1 - t * t), d);
    };
  for (let i = 0; i < n; i++) {
    const u = (i / n) * 2.4,
      v = ((i + 1) / n) * 2.4;
    m.poly([p(i, D, 0.05), p(i + 1, D, 0.05), p(i + 1, 0, 0.05), p(i, 0, 0.05)].reverse(), [u, 0, u, 1, v, 1, v, 0].reverse(), TIN, { tint: 0x7a5650 });
    m.poly([p(i, D), p(i, 0), p(i + 1, 0), p(i + 1, D)].reverse(), [u, 1, u, 0, v, 0, v, 1], TIN, { tint: 0x8c8e8c, ao: 0.7 });
    if (m.lod < 2) m.poly([p(i, D, -0.1), p(i + 1, D, -0.1), p(i + 1, D, 0.07), p(i, D, 0.07)], [0, 0, 0.1, 0, 0.1, 0.1, 0, 0.1], STONE, DARK);
  }
  w.slab(c - 2.1, c + 2.1, FOOT, 0.5, 0, 2.7, SLABS);
  w.slab(c - 2.4, c + 2.4, FOOT, 0.25, 0, 3.05, SLABS);
  if (m.lod < 2)
    for (const e of [-1, 1]) {
      const [X, , Z] = w.at(c + e * 1.85, 0, D - 0.12);
      m.turned(X, Z, [0.1, 0.45, 0.1, 0.7, 0.055, 0.75, 0.05, 3.55, 0.09, 3.7, 0.09, 3.85], seg(m, 8, 5, 3), STONE, GREY);
      w.slab(c + e * 1.85 - 0.03, c + e * 1.85 + 0.03, 3.74, 3.8, 0, D - 0.1, STONE, GREY);
    }
}
/** The short side with a low door, and the one with open arches, now closed by grilles. */
function sides(m: Mesh) {
  const { x, z, y, base } = HALL,
    a = z - CORNER.z,
    E = face(m, 'e', x, -z, z),
    W = face(m, 'w', -x, -z, z);
  for (const w of [E, W]) {
    blind(w, 0, a);
    blind(w, w.len - a, w.len);
    w.rect(a, w.len - a, FOOT, base, 0, WHITE);
    belt(w);
  }
  E.rect(a, E.len - a, base, y, 0, WHITE);
  const d: Hole = { c: z + 0.4, w: 0.82, y: base, spring: 2.3, top: 3.05, sharp: 0.1 };
  E.fill(d, 0.03, DOOR, { tint: 0x8f8f90, ao: 0.6 }, seg(m, 12, 6, 2));
  if (m.lod < 2) {
    hoop(E, d, 0.16, 0.12, LIME);
    for (const [c, q] of [[z - 2.75, 2.5], [z + 2.55, 2.5], [z - 2.75, 1.5]]) {
      E.rect(c - 0.24, c + 0.24, q - 0.36, q + 0.36, 0.02, PANES);
      frame(E, c - 0.32, c + 0.32, q - 0.44, q + 0.44, 0.08, 0.06, LIME);
    }
  }
  const g = [-2.12, 0, 2.12].map((q): Hole => ({ c: z + q, w: 0.84, y: base, spring: 3.3, top: 4.14, sharp: 0 }));
  if (m.lod === 2) {
    W.rect(a, W.len - a, base, y, 0, WHITE);
    for (const h of g) W.fill(h, 0.05, GRILLE, {}, 4);
  } else {
    let from = a;
    for (const h of [...g, { c: W.len - a + 1, w: 1 }]) {
      W.rect(from, h.c - h.w, base, 3.3, 0, WHITE);
      from = h.c + h.w;
    }
    over(W, a, W.len - a, 3.3, y, g, WHITE);
    for (const h of g) {
      reveal(W, h, 0, -0.35, LIME);
      W.fill(h, -0.35, GRILLE, { ao: 0.8 }, seg(m, 14, 8, 2));
      hoop(W, h, 0.14, 0.08, LIME);
    }
  }
  for (let i = 0; i < 2; i++) W.slab(z - 3.2 - i * 0.3, z + 3.2 + i * 0.3, FOOT, 0.48 - i * 0.24, 0, 0.8 + i * 0.35, SLABS);
  railing(W, a, W.len - a);
  /* over the low door: walls in steps beside the railing */ railing(E, z - 1.3, z + 2.4);
  for (const [p, q, h] of [[a, z - 1.3, 8.7], [z + 2.4, W.len - a, 8.7]]) {
    E.slab(p, q, y, h, -2.4, -0.02, RED);
    E.slab(p - 0.05, q + 0.05, h, h + 0.18, -2.5, 0.12, STONE, ROSE);
  }
}
/** The houses on the four corners: red walls, a dark eave on brackets, a low tin roof. */
function corner(m: Mesh, sx: number, sz: number) {
  const { x, z, y } = HALL,
    { top, eave, roof } = CORNER,
    [x0, x1] = [Math.min(sx * CORNER.x, sx * x), Math.max(sx * CORNER.x, sx * x)],
    [z0, z1] = [Math.min(sz * CORNER.z, sz * z), Math.max(sz * CORNER.z, sz * z)],
    walls: [Wall, boolean][] = [
      [face(m, 's', z1, x0, x1), sz > 0],
      [face(m, 'n', z0, x0, x1), sz < 0],
      [face(m, 'e', x1, z0, z1), sx > 0],
      [face(m, 'w', x0, z0, z1), sx < 0],
    ],
    out = 0.44;
  for (const [w, outer] of walls) {
    const L = w.len;
    w.rect(0, L, y, top, 0, RED);
    if (outer) {
      if (m.lod < 2) frame(w, L / 2 - 1.05, L / 2 + 1.05, 6.5, 9.08, 0.1, 0.06, ROSE);
      pane(w, L / 2, 0.62, 6.75, 8.15, ROSE);
    }
    if (m.lod < 2) {
      band(w, 9.22, 9.32, 0.07, ROSE);
      const n = m.lod ? 0 : Math.round(L / 0.42);
      for (let i = 0; i <= n && n; i++) w.slab((L / n) * i - 0.06, (L / n) * i + 0.06, 9.45, top + 0.05, 0, 0.32, STONE, WOOD);
    }
    /* boards, then the thin edge of the sheet metal */ w.slab(-out + 0.104, L + out - 0.104, top, eave - 0.15, -0.3, out - 0.1, STONE, WOOD);
    w.slab(-out - 0.05, L + out + 0.05, eave - 0.15, eave, -0.3, out + 0.06, TIN, RUST);
  }
  /* hipped roof up to a short ridge */ const e = out + 0.02,
    [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2],
    A: V[] = [[x0 - e, eave, z1 + e], [x1 + e, eave, z1 + e], [x1 + e, eave, z0 - e], [x0 - e, eave, z0 - e]];
  for (let i = 0; i < 4; i++) m.poly([A[i], A[(i + 1) % 4], [cx, roof, cz]], [0, 0, 3.4, 0, 1.7, 1.8], TIN, SHEET);
  if (m.lod < 2) {
    m.turned(cx, cz, [0.2, roof - 0.12, 0.09, roof + 0.05, 0.17, roof + 0.22, 0.05, roof + 0.36, 0.09, roof + 0.5, 0, roof + 0.95], 7, STONE, DARK);
    /* square posts at the outer corners */ for (const [X, Z] of [[sx * x, sz * z], [sx * x, sz * CORNER.z], [sx * CORNER.x, sz * z]]) {
      const big = Math.abs(X) === x && Math.abs(Z) === z,
        r = big ? 0.21 : 0.17,
        h = big ? 11.05 : 10.75,
        q = { a0: Math.PI / 4, ...ROSE };
      m.turned(X, Z, [r * 1.1, 6.2, r * 1.1, 9.4], big ? 8 : 4, STONE, q);
      m.turned(X + Math.sign(X - cx) * 0.12, Z + Math.sign(Z - cz) * 0.12, [r * 1.5, 9.4, r * 1.5, h - 0.2, r * 1.9, h - 0.14, r * 1.9, h, 0, h + 0.42], 4, STONE, q);
    }
  }
}
/** Eight sides with pointed niches, towers at the corners, the ring under the dome, the dome with its tin cap. */
function crown(m: Mesh) {
  const { x, r, eave, top, tower } = OCTAGON,
    R = r / Math.cos(Math.PI / 8),
    p = (i: number, q = R): [number, number] => [x + Math.sin(((i - 0.5) / 4) * Math.PI) * q, Math.cos(((i - 0.5) / 4) * Math.PI) * q];
  for (let i = 0; i < 8; i++) {
    const [a, b] = [p(i), p(i + 1)],
      w = new Wall(m, a[0], a[1], b[0], b[1]),
      c = w.len / 2,
      h: Hole = { c, w: 1.12, y: 6.4, spring: 9.1, top: 10.25, sharp: 0.35 };
    if (m.lod === 2) {
      w.rect(0, w.len, HALL.y, eave, 0, RED);
      w.rect(0.75, w.len - 0.75, 6.4, 10.75, 0.04, STONE, LIME);
      w.fill(h, 0.08, STONE, { tint: 0x98807a }, 4);
    } else {
      w.rect(0, 0.75, HALL.y, eave, 0, RED);
      w.rect(w.len - 0.75, w.len, HALL.y, eave, 0, RED);
      w.rect(0.75, w.len - 0.75, 10.8, eave, 0, RED);
      over(w, 0.75, w.len - 0.75, h.spring, 10.8, [h], WHITE);
      w.rect(0.75, c - h.w, HALL.y, h.spring, 0, WHITE);
      w.rect(c + h.w, w.len - 0.75, HALL.y, h.spring, 0, WHITE);
      frame(w, 0.7, w.len - 0.7, 6.2, 10.85, 0.13, 0.12, ROSE);
      hoop(w, h, 0.13, 0.07, ROSE);
      reveal(w, h, 0, -0.55, PINK);
      w.fill(h, -0.55, STONE, { tint: 0xc9a59c, ao: 0.8 }, seg(m, 12, 6, 2));
      w.fill({ c, w: 0.42, y: 6.5, spring: 7.75, top: 8.2, sharp: 0.2 }, -0.53, WINDOW, { ao: 0.75 }, 8);
      band(w, 11, 11.08, 0.06, ROSE);
    }
    const k = 0.35;
    w.slab(-k * 0.42, w.len + k * 0.42, eave, eave + 0.24, -0.4, k * 0.6, STONE, ROSE);
    w.slab(-k * 0.42, w.len + k * 0.42, eave + 0.24, eave + 0.32, -0.4, k, TIN, RUST);
    const [t0, t1] = [p(i, R + 0.3), p(i + 1, R + 0.3)],
      [u0, u1] = [p(i, 4.1), p(i + 1, 4.1)];
    m.poly([[t0[0], eave + 0.32, t0[1]], [t1[0], eave + 0.32, t1[1]], [u1[0], top + 0.25, u1[1]], [u0[0], top + 0.25, u0[1]]], [0, 0, 2.4, 0, 1.9, 1, 0.5, 1], TIN, SHEET);
    const [X, Z] = p(i, R + 0.06);
    turret(m, X, Z, tower, [HALL.y, 13.2, 14.35, 15.65], PINK);
  }
  const n = seg(m, 48, 24, 12),
    N = 16,
    ring = (q: number[], o: Look = PINK, art = STONE, s = n) => m.turned(x, 0, q, s, art, o);
  ring([4.15, top, 4.15, 13.05, 4.25, 13.1, 4.25, 13.25, DOME.r, 13.3], ROSE);
  ring([DOME.r, 13.2, DOME.r, DOME.y], PINK);
  if (m.lod < 2)
    for (let i = 0; i < N; i++) {
      const at = (j: number, q: number): [number, number] => [x + Math.sin((j / N) * Math.PI * 2) * q, Math.cos((j / N) * Math.PI * 2) * q],
        [a, b] = [at(i - 0.32, DOME.r + 0.06), at(i + 0.32, DOME.r + 0.06)],
        w = new Wall(m, a[0], a[1], b[0], b[1]);
      w.fill({ c: w.len / 2, w: w.len * 0.36, y: 13.45, spring: 14.5, top: 14.95, sharp: 0.3 }, 0.03, STONE, { tint: 0xd8cbc2 }, 6);
      if (!m.lod) hoop(w, { c: w.len / 2, w: w.len * 0.36, y: 13.45, spring: 14.5, top: 14.95, sharp: 0.3 }, 0.09, 0.08, ROSE);
      const [s, t] = [at(i - 0.33, 4.17), at(i + 0.33, 4.17)],
        v = new Wall(m, s[0], s[1], t[0], t[1]);
      v.rect(0.1, v.len - 0.1, 12.2, 12.85, 0.05, STONE, LIME);
      const [P, Q] = at(i + 0.5, 4.2);
      m.turned(P, Q, [0.13, 11.9, 0.13, 13.6, 0.2, 13.68, 0.2, 13.8, 0.08, 14, 0.1, 14.1, 0, 14.35], seg(m, 7, 4, 3), STONE, ROSE);
      const [U, T] = at(i + 0.5, DOME.r + 0.04);
      m.turned(U, T, [0.11, 13.2, 0.11, 15.1], seg(m, 6, 4, 3), STONE, ROSE);
    }
  ring([DOME.r, 15.05, 3.72, 15.12, 3.72, 15.3, 3.55, 15.4], ROSE);
  ring([3.58, 15.38, 3.78, 15.8, 3.91, 16.3, 3.94, 16.8, 3.88, 17.3, 3.74, 17.8], PINK);
  ring([3.72, 17.68, 4.08, 17.73, 4.1, 17.8, 4, 17.84], RUST);
  ring([4.08, 17.8, 3.62, 18.28, 3, 18.78, 2.3, 19.25, 1.6, 19.72, 1, 20.2, 0.55, 20.65, 0.25, 21.05], { tint: 0xa06a65 }, TIN);
  if (m.lod < 2) ring([0.24, 21, 0.4, 21.16, 0.16, 21.4, 0.27, 21.62, 0.1, 21.85, 0.14, 22, 0, 22.5], DARK, STONE, 9);
}
export function tomb(lod: Lod) {
  const m = new Mesh(lod, METRES),
    { x, z, y, base } = HALL;
  front(m, 1);
  front(m, -1);
  sides(m);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) corner(m, sx, sz);
  crown(m);
  flat(m, -x + 0.02, x - 0.02, -z + 0.02, z - 0.02, y, SLABS, { tint: 0xd9b9ac });
  /* the base stands out a little */ const b = base - 0.02,
    k = 0.38;
  for (const [s, at, l] of [['s', z, x], ['n', -z, x], ['e', x, z], ['w', -x, z]] as const) {
    const w = face(m, s, at, -l, l);
    w.slab(-k, w.len + k, FOOT, b - 0.1, 0, k, SLABS, { tint: 0xcbb998 });
    w.slab(-k - 0.05, w.len + k + 0.05, b - 0.1, b, 0, k + 0.05, STONE, SHADE);
  }
  return m;
}
