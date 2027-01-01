/** Serena Hotel, its garden and pool: plan.ts. Pure: runs in the worker. */
import { lathe, slab } from '../../../brick/bits';
import { every, Mesh, plane, prism, type Built, type Lod, type P, type Skin, type V } from '../../../brick/mesh';
import { Frame, lamp, letters, rows, sides, type Side } from '../kit';
import { CANOPY, CURVE, EAST, GARDEN, GROUND, HALL, LONG, MAIN, MID as AT, POOL, STAR, WEST } from './plan';
export { GROUND };
export const MID = AT;
export const BLOCKS = ['main', 'curve', 'wings', 'hall', 'garden', 'pool'] as const;
const G = GROUND,
  ST = 3.3,
  BAY = 3.9;
/** A front of rooms: stone piers from foot to roof, a window with wooden grille or shutters in each bay. */
function rooms(m: Mesh, F: Side, n: number, top: number, skin: Skin, court: boolean) {
  const L = F.len,
    k = Math.max(1, Math.round(L / BAY)),
    w = L / k;
  m.sheet(F, 0, L, G - 1.2, top, { skin, foot: G, holes: L < 3 ? [] : rows(m, L, { y: G + 0.5, storey: ST, n, gap: w, w: 0.95, h: 1.75, sill: 0.75, deep: 0.3 }) });
  if (m.lod > 2 || L < 3) return;
  for (let i = 0; i <= k; i++) {
    const a = i * w;
    slab(m, F, Math.max(0, a - 0.35), Math.min(L, a + 0.35), G - 0.5, top - 0.9, 0, 0.38, court ? skin : 'sand', m.lod < 2);
  }
  slab(m, F, 0, L, top - 0.9, top - 0.25, 0, 0.5, 'sand', false);
  if (m.lod > 1) return;
  for (let i = 0; i < k; i++)
    for (let j = 0; j < n; j++) {
      const a = (i + 0.5) * w,
        y = G + 0.5 + j * ST + 0.75;
      slab(m, F, a - 1.05, a + 1.05, y - 0.14, y, 0, 0.14, 'sand');
      /* shutters of slats beside the window at the court, a grille before its lower half at the street */
      if (court) for (const s of [-1, 1]) slab(m, F, a + s * 1.3 - 0.3, a + s * 1.3 + 0.3, y, y + 1.75, 0.01, 0.07, 'teak');
      else if (!m.lod) {
        for (let b = -0.85; b < 0.9; b += 0.21) slab(m, F, a + b - 0.025, a + b + 0.025, y, y + 1.05, 0.02, 0.07, 'teak', false);
        for (const t of [0, 0.5, 1]) slab(m, F, a - 0.95, a + 0.95, y + t, y + t + 0.06, 0.02, 0.09, 'teak');
      } else slab(m, F, a - 0.95, a + 0.95, y, y + 1.05, 0.02, 0.06, 'teak');
    }
}
function wing(m: Mesh, pts: P[], n: number, court: (s: Side) => boolean, stair: P[] = []) {
  const top = G + 0.5 + n * ST + 0.9;
  for (const F of sides(pts)) {
    m.seed += 11;
    const c = court(F);
    rooms(m, F, n, top, c ? 'cream' : 'sand', c);
  }
  prism(m, pts, { y0: top - 0.8, roof: top - 0.7, top, skin: 'sand', roofSkin: 'cement' });
  for (const [x, z] of stair) prism(m, new Frame([x, z], 0.5).box(-4, 4, -3.5, 3.5), { y0: top - 1, roof: top + 2.4, skin: 'white', roofSkin: 'white' });
  return top;
}
function main(m: Mesh) {
  const top = wing(m, MAIN, 4, (F) => F.n[1] > 0.5, [[4264, 346], [4341, 392]]);
  const F = sides(MAIN).reduce((a, b) => (b.n[1] < -0.6 && b.len > a.len ? b : a));
  letters(m, F, 'SERENA HOTEL', F.len / 2 - 6.6, top - 0.82, 1.3, { d: 0.62, hue: 'warm', stroke: 0.13 });
  /* plant on the roof */ for (let i = 0; i < 5; i++) prism(m, new Frame([4278 + i * 4.2, 352 + i * 2.2], 0.5).box(-1.3, 1.3, -0.9, 0.9), { y0: top - 1, roof: top + 0.9, skin: 'tin', roofSkin: 'tin' });
}
function curve(m: Mesh) {
  wing(m, CURVE, 3, (F) => F.n[1] > 0.3, [[4217, 322]]);
  /* the flat white roof before the door, on square pillars; the wall with the glass door behind it */
  const y = G + 4.6;
  prism(m, CANOPY, { y0: y, roof: y + 0.9, skin: 'white', roofSkin: 'white' });
  m.flat(CANOPY, y, 'white', 0.6, 0, true);
  const c: P = [(CANOPY[0][0] + CANOPY[2][0]) / 2, (CANOPY[0][1] + CANOPY[2][1]) / 2];
  for (const p of CANOPY)
    for (const t of [0.82]) {
      const q = new Frame([c[0] + (p[0] - c[0]) * t, c[1] + (p[1] - c[1]) * t], 0.47);
      prism(m, q.box(-0.45, 0.45, -0.45, 0.45), { y0: G - 0.3, roof: y, skin: 'sand', foot: G });
    }
  /* star fountain: two turned squares of stone, a smaller one on top */
  const star = (r: number, h: number, s: Skin) => {
    for (const t of [0.2, 0.2 + Math.PI / 4]) {
      prism(m, new Frame(STAR, t).box(-r, r, -r, r), { y0: G - 0.3, roof: G + h - 0.12, top: G + h, skin: s, roofSkin: 'pool', pt: 0.3, foot: G });
    }
  };
  star(2.1, 0.55, 'sand');
  star(1.1, 1, 'sand');
  lathe(m, STAR, G + 0.9, [[0.16, 0], [0.1, 0.6], [0.05, 0.95], [0, 1]], 'white', 8);
}
function wings(m: Mesh) {
  wing(m, WEST, 4, (F) => F.n[0] > 0.5, [[4221, 381]]);
  wing(m, EAST, 3, (F) => F.n[0] < -0.5, [[4299, 416]]);
}
/** The low hall with its glazed arcade towards the court and round skylights. */
function hall(m: Mesh) {
  const top = G + 5,
    glassy = (F: Side) => F.n[1] > 0.5 || F.n[0] < -0.5;
  for (const F of sides(HALL)) {
    const L = F.len,
      n = Math.round(L / 4.2),
      w = L / n;
    if (!glassy(F)) {
      m.sheet(F, 0, L, G - 1, top, { skin: 'sand', foot: G });
      continue;
    }
    m.sheet(F, 0, L, G - 1, top, { skin: 'sand', foot: G, holes: every(L, w, (a) => ({ a, y: G + 0.25, w: w / 2 - 0.38, h: 3.5, deep: 0.8, back: 'pane', shade: 1 })) });
    if (m.lod > 1) continue;
    /* the wooden sun screen along the eaves, slats seen from below */
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) * w;
      for (let k = 0; k < (m.lod ? 2 : 5); k++) slab(m, F, a - w / 2 + 0.38, a + w / 2 - 0.38, G + 3.05 + k * 0.15, G + 3.13 + k * 0.15, -0.12, -0.05, 'teak', false);
      slab(m, F, a - 0.05, a + 0.05, G + 0.25, G + 3.7, -0.8, -0.72, 'teak', false);
    }
    slab(m, F, -0.9, L + 0.9, top - 0.55, top - 0.35, 0, 1.3, 'teak');
  }
  prism(m, HALL, { y0: top - 0.6, roof: top - 0.35, top, skin: 'sand', roofSkin: 'limed' });
  for (const p of [[4282.5, 388.5], [4291, 393], [4297.5, 401.5], [4307, 401.5]] as P[]) lathe(m, p, top - 0.4, [[2.2, 0], [2.2, 0.55], [1.9, 0.6], [1.5, 0.85], [0.8, 1.1], [0, 1.2]], 'bluepane', m.lod > 1 ? 8 : 16);
}
function garden(m: Mesh) {
  const f = GARDEN,
    y = G + 0.02,
    flat = (u0: number, u1: number, v0: number, v1: number, s: Skin, h = 0) => m.flat(f.box(u0, u1, v0, v1), y + h, s, 1, f.turn);
  const kerb = (u0: number, u1: number, v0: number, v1: number, h: number, s: Skin, inside: Skin) => prism(m, f.box(u0, u1, v0, v1), { y0: y - 0.3, roof: y + h - 0.1, top: y + h, pt: 0.28, skin: s, roofSkin: inside, foot: y });
  /* the court before the hall, the two ways, the square at the end */
  flat(-14, 12, -7, 3, 'marble');
  flat(-5.5, -1.9, 3, LONG, 'marble');
  flat(1.9, 5.5, 3, LONG, 'marble');
  flat(-1.9, 1.9, LONG - 2, LONG, 'marble');
  flat(-6.5, 6.5, LONG, LONG + 9, 'marble');
  /* water on both sides of a long bed */
  kerb(-1.9, 1.9, 7, LONG - 2, 0.14, 'sand', 'pool');
  kerb(-1, 1, 7.3, LONG - 2.3, 0.3, 'sand', 'earth');
  flat(-1.9, 1.9, 3, 7, 'marble');
  const eight = (v: number, r: number, h: number, s: Skin, top: Skin) => {
    const c = f.p(0, v);
    prism(m, Array.from({ length: 8 }, (_, i): P => [c[0] + Math.sin(((i + 0.5) / 8) * 6.2832 - f.turn) * r, c[1] + Math.cos(((i + 0.5) / 8) * 6.2832 - f.turn) * r]), { y0: y - 0.3, roof: y + h - 0.13, top: y + h, pt: 0.35, skin: s, roofSkin: top, foot: y });
    lathe(m, c, y + h - 0.15, [[0.2, 0], [0.14, 0.6], [0.07, 1.1], [0, 1.2]], 'white', 8);
  };
  eight(3.2, 2.7, 0.5, 'sand', 'pool');
  eight(LONG + 3.5, 2.2, 0.5, 'sand', 'pool');
  /* paved places among the trees in the west and the east, each round a bed */
  for (const [u, v, a, b] of [[-13, 12, 5.5, 7], [-12, 27, 4.5, 6], [12, 17, 5, 7.5], [11.5, 32, 4, 6.5]]) {
    flat(u - a, u + a, v - b, v + b, 'sand');
    flat(u < 0 ? u + a : 5.5, u < 0 ? -5.5 : u - a, v - 1, v + 1, 'sand');
    kerb(u - a * 0.5, u + a * 0.5, v - b * 0.5, v + b * 0.5, 0.42, 'sand', 'grass');
  }
  /* benches and beds along the ways */
  for (let v = 9; v < LONG - 4; v += 7) for (const s of [-1, 1]) {
    kerb(s > 0 ? 5.6 : -6.5, s > 0 ? 6.5 : -5.6, v, v + 2.2, 0.45, 'white', 'white');
    kerb(s > 0 ? 5.6 : -6.6, s > 0 ? 6.6 : -5.6, v + 2.6, v + 6.6, 0.3, 'sand', 'hedge');
  }
  for (let v = 8; v < LONG; v += 11) for (const s of [-1, 1]) lamp(m, f.p(s * 7.1, v), y, 3.2);
  /* pergola: stone pillars and wooden beams */
  const v0 = LONG + 9.4;
  for (let u = -7.5; u <= 7.6; u += 3) for (const v of [v0, v0 + 2.6]) prism(m, f.box(u - 0.28, u + 0.28, v - 0.28, v + 0.28), { y0: y - 0.3, roof: y + 2.9, skin: 'sand', foot: y });
  for (const v of [v0, v0 + 2.6]) prism(m, f.box(-8.4, 8.4, v - 0.12, v + 0.12), { y0: y + 2.9, roof: y + 3.15, skin: 'teak', roofSkin: 'teak' });
  if (m.lod < 2) for (let u = -8.1; u < 8.2; u += 0.62) prism(m, f.box(u - 0.06, u + 0.06, v0 - 0.7, v0 + 3.3), { y0: y + 3.15, roof: y + 3.33, skin: 'teak', roofSkin: 'teak' });
  m.sheet(plane(f.p(8.4, v0 + 3), f.p(-8.4, v0 + 3)), 0, 16.8, y - 0.5, y + 2.6, { skin: 'cream', foot: y });
  m.sheet(plane(f.p(-8.4, v0 + 3.02), f.p(8.4, v0 + 3.02)), 0, 16.8, y - 0.5, y + 2.6, { skin: 'cream', foot: y });
}
function pool(m: Mesh) {
  const f = POOL,
    y = G + 0.05,
    [a, b] = [8, 4];
  for (const [u0, u1, v0, v1] of [[-15, -a, -8.5, 8.5], [a, 15, -8.5, 8.5], [-a, a, -8.5, -b], [-a, a, b, 8.5]]) m.flat(f.box(u0, u1, v0, v1), y, 'white', 1, f.turn);
  m.flat(f.box(-a, a, -b, b), y - 0.14, 'pool');
  prism(m, f.box(-a - 0.3, a + 0.3, -b - 0.3, b + 0.3), { y0: y - 0.3, roof: y - 0.16, top: y + 0.06, pt: 0.3, skin: 'sand', roofSkin: 'pool' });
  /* beige walls, and niches with a light between half pillars along the long one */
  const walls: [V, V][] = [[f.q(-15, 8.6, 0), f.q(15, 8.6, 0)], [f.q(15, -8.6, 0), f.q(-15, -8.6, 0)], [f.q(-15, -8.6, 0), f.q(-15, 8.6, 0)], [f.q(15, 8.6, 0), f.q(15, 2, 0)]];
  for (const [A, B] of walls) {
    const F = plane([A[0], A[2]], [B[0], B[2]]),
      B2 = plane([B[0], B[2]], [A[0], A[2]]);
    m.sheet(F, 0, F.len, y - 1, y + 2.6, { skin: 'cream', foot: y });
    m.sheet((q, h, d) => B2(q, h, d + 0.3), 0, F.len, y - 1, y + 2.6, { skin: 'cream', foot: y });
    slab(m, F, -0.1, F.len + 0.1, y + 2.6, y + 2.74, -0.36, 0.06, 'sand');
    if (m.lod < 2) for (let q = 2; q < F.len - 1; q += 3.6) slab(m, B2, q - 0.25, q + 0.25, y, y + 2.6, 0.3, 0.5, 'sand');
  }
  if (m.lod < 2) for (let u = -12; u <= 12; u += 3) {
    const F = f.face(u - 0.35, 6.6, u + 0.35, 6.6);
    slab(m, F, 0, 0.7, y + 0.28, y + 0.36, -1.7, 0, 'teak');
    for (const q of [0.05, 0.57]) for (const d of [-1.6, -0.2]) slab(m, F, q, q + 0.08, y, y + 0.28, d, d + 0.08, 'teak');
  }
}
const PARTS = { main, curve, wings, hall, garden, pool };
export function build(b: (typeof BLOCKS)[number], lod: Lod): Built {
  const m = new Mesh(lod, MID);
  m.cap = 'sand';
  PARTS[b](m);
  return m.data();
}
