/** Bagh-e Bala palace in its own axes (x is u, z is v): plan.ts. */
import { lathe, slab } from '../../../brick/bits';
import { every, Mesh, plane, prism, round, type Built, type Face, type Hole, type Lod, type P, type V } from '../../../brick/mesh';
import { block, floor, leaf } from '../babur/kit';
import { BED, DOME, EDGE, GARDEN, HALL, HOUSE, IN, MOSQUE, O, OUT, POOL, SMALL, TERRACE, TOWERS, U, Y } from './plan';
export const MID: P = [O[0], O[1]];
export const GROUND = 53;
const COURT = Y.court;
/** Battlements: one rounded tooth after the other. In the distance a wall two thirds as high. */
function teeth(m: Mesh, F: Face, len: number, y: number, h: number, thick = 0.3) {
  if (m.lod > 1) {
    m.sheet(F, 0, len, y, y + h * 0.7, { skin: 'lime', foot: 99 });
    m.sheet((a, q, d) => F(len - a, q, -thick - d), 0, len, y, y + h * 0.7, { skin: 'lime', foot: 99 });
    return;
  }
  const n = Math.max(1, Math.round(len / 0.72)),
    g = len / n,
    w = g * 0.3;
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * g,
      at = (a: number, q: number, d: number) => F(c + a, y + q, d),
      pts: P[] = m.lod ? [[-w, 0], [w, 0], [w, h * 0.7], [0, h], [-w, h * 0.7]] : [[-w, 0], [w, 0], [w, h * 0.62], [w * 0.55, h * 0.9], [0, h], [-w * 0.55, h * 0.9], [-w, h * 0.62]];
    for (const d of [0, -thick]) {
      const o = pts.map(([a, q]) => at(a, q, d)),
        nn = F(c, y, d ? -1 : 1).map((v, k) => v - F(c, y, 0)[k]) as V,
        ids = o.map((p, k) => m.v(p, nn, pts[k][0], pts[k][1], 'lime', 1, 99));
      for (let k = 2; k < ids.length; k++) d ? m.i.push(ids[0], ids[k], ids[k - 1]) : m.i.push(ids[0], ids[k - 1], ids[k]);
    }
    for (let k = 1; k < pts.length; k++) {
      const [a, b] = [pts[k], pts[(k + 1) % pts.length]];
      if (k === pts.length - 1 && !b[1] && !a[1]) continue;
      m.quad([at(a[0], a[1], 0), at(a[0], a[1], -thick), at(b[0], b[1], -thick), at(b[0], b[1], 0)], [0, 0, thick, 0, thick, 0.3, 0, 0.3], 'lime', 0.9);
    }
  }
}
const win = (a: number, y: number, w = 0.7, h = 2.1, rise = 0.85): Hole => ({ a, y, w, h, rise, deep: 0.35, back: 'pane', shade: 0.9 });
const arch = (a: number, y: number, w: number, h: number, rise: number): Hole => ({ a, y, w, h, rise, deep: 0.5, back: 'pane', shade: 0.8, tip: 0.35 });
/** A round table with four stools. */
export function table(m: Mesh, c: P, y: number) {
  if (m.lod > 2) return;
  const n = [14, 9, 6][m.lod];
  lathe(m, c, y, [[0.24, 0], [0.05, 0.05], [0.05, 0.7], [0.48, 0.71], [0.48, 0.75], [0, 0.75]], 'lime', n);
  for (let i = 0; i < 4; i++) {
    const g = (i + 0.3 + (c[0] % 1)) * (Math.PI / 2);
    lathe(m, [c[0] + Math.sin(g) * 0.85, c[1] + Math.cos(g) * 0.85], y, [[0.2, 0], [0.16, 0.42], [0.21, 0.43], [0.21, 0.46], [0, 0.46]], 'teak', Math.max(5, n - 4));
  }
}
/** One front: plaster, a plinth, a ledge, battlements. */
function front(m: Mesh, A: P, B: P, y0: number, holes: Hole[], top = Y.top, out = 0) {
  const F = plane(A, B, out),
    L = F.len;
  m.sheet(F, 0, L, y0, top - 0.5, { skin: 'lime', holes, foot: Math.max(y0, COURT) });
  m.sheet((a, y, d) => F(L - a, y, d - 0.3), 0, L, Y.roof, top - 0.5, { skin: 'lime', foot: 99 });
  m.quad([F(0, top - 0.5, 0), F(L, top - 0.5, 0), F(L, top - 0.5, -0.3), F(0, top - 0.5, -0.3)], [0, 0, L, 0, L, 0.3, 0, 0.3], 'lime');
  if (y0 < COURT) slab(m, F, 0, L, COURT, COURT + 0.55, 0, 0.07, 'lime', false);
  slab(m, F, -0.08, L + 0.08, Y.roof - 0.5, Y.roof - 0.3, 0, 0.14, 'lime');
  teeth(m, F, L, top - 0.5, 0.5);
  return F;
}
const post = (m: Mesh, F: Face, a: number, y0: number, y1: number, w = 0.28) => slab(m, F, a - w, a + w, y0, y1, 0, 0.13, 'lime');
function house(m: Mesh) {
  const n = HOUSE.length,
    side = (i: number): [P, P] => [HOUSE[i], HOUSE[(i + 1) % n]],
    sill = COURT + 1.1;
  /* west, towards the court: a door between tall windows */ {
    const [A, B] = side(0),
      L = plane(A, B).len,
      c = L / 2,
      F = front(m, A, B, 53, [{ ...arch(c, COURT, 1.35, 3, 1.3), back: 'teak' }, ...[4, 7.3, 10.6].flatMap((d) => [win(c - d, sill), win(c + d, sill)])]);
    for (const d of [2.3, 5.6, 8.95, 12.3]) for (const s of [-1, 1]) post(m, F, c + s * d, COURT, Y.roof - 0.5);
    slab(m, F, c - 2.1, c + 2.1, COURT, COURT + 0.16, 0, 1.2, 'tile');
  }
  /* cut corners: posts and a window, in the south-east a small door below it */ for (const i of [1, 3, 5, 7]) {
    const [A, B] = side(i),
      L = plane(A, B).len,
      low = i === 3 ? [{ a: L / 2, y: 56.5, w: 0.5, h: 1.75, deep: 0.3, back: 'teak' as const }] : [],
      F = front(m, A, B, 52, [win(L / 2, i === 1 || i === 3 ? 60.5 : sill, 0.6, 1.7, 0.7), ...low]);
    for (const a of [0.35, 1.25, L - 1.25, L - 0.35]) post(m, F, a, i === 1 || i === 3 ? Y.veranda - 0.1 : COURT, Y.roof - 0.5, 0.2);
  }
  /* east: a great door and arches onto the terrace, its middle and north half higher */ {
    const [A, B] = side(4),
      L = plane(A, B).len,
      F = front(m, A, B, 52, [arch(3.4, COURT, 1.3, 2.9, 1.4), { ...win(7.3, COURT, 0.5, 2, 0.6), back: 'teak' }, { ...arch(L / 2, COURT, 1.7, 3.5, 1.7), back: 'teak' }, { ...win(L - 7.3, COURT, 0.5, 2, 0.6), back: 'teak' }, arch(L - 3.4, COURT, 1.3, 2.9, 1.4)]);
    for (const a of [5.9, 8.9, L - 8.9, L - 5.9, L - 0.3]) post(m, F, a, COURT, Y.roof + 0.55, 0.32);
    slab(m, F, 8.6, L, Y.roof - 0.3, Y.roof + 0.55, 0, 0.1, 'lime');
  }
  /* north */ {
    const [A, B] = side(6);
    front(m, A, B, 52, every(plane(A, B).len, 3.6, (a) => win(a, sill)));
  }
  south(m);
  m.flat([...HOUSE.slice(0, 3), [-11.4, 16.3], [2.4, 16.3], [2.4, 17.4], ...HOUSE.slice(3)], Y.roof, 'cement', 0.95);
}
/** The south front: three wide arches on thin columns set back, three narrower ones in a wing that stands forward. */
function south(m: Mesh) {
  const A = HOUSE[2],
    E = HOUSE[3],
    step: P = [2.4, 17.4],
    back = 16.3,
    wall = 13.1,
    f = Y.veranda;
  m.seed = 11;
  const W = plane([A[0], back], [step[0], back]),
    R = plane(step, E),
    hole = (a: number, w: number): Hole => ({ a, y: f, w, h: 2.35, rise: 1.35, tip: 0.35, deep: 0.45, back: null, door: true }),
    parts: [Face & { len: number }, Hole[]][] = [[W, [2.5, 6.9, 11.3].map((a) => hole(a, 1.95))], [R, [1.55, 4.4, 7.25].map((a) => hole(a, 1.05))]];
  for (const [F, holes] of parts) {
    const L = F.len;
    m.sheet(F, 0, L, f, Y.top - 0.5, { skin: 'lime', holes, foot: COURT });
    m.sheet(F, 0, L, 53, f, { skin: 'lime', foot: 55.5 });
    m.sheet((a, y, d) => F(L - a, y, d - 0.3), 0, L, Y.roof, Y.top - 0.5, { skin: 'lime', foot: 99 });
    m.quad([F(0, Y.top - 0.5, 0), F(L, Y.top - 0.5, 0), F(L, Y.top - 0.5, -0.3), F(0, Y.top - 0.5, -0.3)], [0, 0, L, 0, L, 0.3, 0, 0.3], 'lime');
    slab(m, F, 0, L, f - 0.28, f, 0, 0.16, 'lime');
    slab(m, F, 0, L, Y.roof - 0.5, Y.roof - 0.3, 0, 0.14, 'lime');
    teeth(m, F, L, Y.top - 0.5, 0.5);
    /* a low balustrade between the columns */ for (const h of holes) slab(m, F, h.a - h.w, h.a + h.w, f, f + 0.75, -0.3, -0.14, 'lime', false);
    if (m.lod < 2) for (const h of holes) for (const s of [-1, 1]) {
      const q = F(h.a + s * (h.w + 0.18), 0, 0.02);
      lathe(m, [q[0], q[2]], f, [[0.2, 0], [0.2, 0.15], [0.13, 0.25], [0.12, 2.1], [0.21, 2.35]], 'lime', m.lod ? 6 : 10);
    }
  }
  /* the side of the wing, the room's wall behind, floor and ceiling */ m.sheet(plane([step[0], back], step), 0, 1.1, 53, Y.top - 0.5, { skin: 'lime', foot: COURT });
  m.sheet(plane(A, [A[0], back]), 0, 1.2, 53, Y.top - 0.5, { skin: 'lime', foot: COURT });
  const I = plane([A[0] - 2, wall], [E[0] + 2, wall]);
  m.sheet(I, 0, I.len, f, Y.roof, { skin: 'lime', foot: f, holes: every(I.len, 3.55, (a) => ({ a, y: f, w: 0.75, h: 2.3, rise: 0.8, deep: 0.25, back: 'pane', shade: 0.9 })) });
  const room: P[] = [[-13.2, wall], [13.2, wall], [13.2, 15], [11.1, 17.1], [step[0], 17.1], [step[0], 16.2], [-12.6, 16.2], [-13.2, 15.8]];
  m.flat(room, f, 'tile', 0.8);
  m.flat(room, Y.roof - 0.35, 'lime', 0.55, 0, true);
}
const needle = (m: Mesh, c: P, y: number, k: number) => m.lod < 3 && lathe(m, c, y, [[0.16 * k, 0], [0.1 * k, 0.12 * k], [0.22 * k, 0.34 * k], [0.08 * k, 0.55 * k], [0.05 * k, 0.9 * k], [0, 1.15 * k]], 'azure', m.lod ? 5 : 8);
/** What stands on the roof: the hall with four round towers at its corners, and the domes. */
function roof(m: Mesh) {
  const seg = [40, 24, 14, 8][m.lod],
    R = 2,
    [W, S, E, N] = [-5, 13, 9, -5.7],
    C: P[] = [[W, N], [W, S], [E, S], [E, N]];
  m.seed = 31;
  C.forEach((A, i) => {
    const B = C[(i + 1) % 4],
      F = plane(A, B),
      L = F.len,
      h = L / 2;
    m.sheet(F, 0, L, Y.roof - 0.1, HALL.top - 0.5, { skin: 'lime', foot: COURT, holes: [-0.62, 0.62].map((d) => win(h + d, Y.roof + 1.3, 0.42, 1.5, 0.5)) });
    m.sheet((a, y, d) => F(L - a, y, d - 0.3), 0, L, HALL.roof, HALL.top - 0.5, { skin: 'lime', foot: 99 });
    m.quad([F(0, HALL.top - 0.5, 0), F(L, HALL.top - 0.5, 0), F(L, HALL.top - 0.5, -0.3), F(0, HALL.top - 0.5, -0.3)], [0, 0, L, 0, L, 0.3, 0, 0.3], 'lime');
    slab(m, F, 2, L - 2, HALL.roof - 0.35, HALL.roof - 0.15, 0, 0.12, 'lime', false);
    teeth(m, F, L, HALL.top - 0.5, 0.5);
  });
  m.flat(C, HALL.roof, 'cement', 0.95);
  for (const [u, v] of TOWERS) {
    const F = round(u, v, () => R, R),
      L = 2 * Math.PI * R,
      out = Math.atan2(u - DOME[0], v - DOME[1]),
      a = (t: number) => (((out + t) / (2 * Math.PI) + 2) % 1) * L,
      holes = [0, 1.25, -1.25].map((t): Hole => ({ a: a(t), y: Y.roof + 4.15, w: 0.46, h: 1.9, deep: 0.3, back: 'pane', shade: 0.9 }));
    holes.push({ a: a(0), y: Y.roof, w: 0.5, h: 1.9, deep: 0.25, back: 'teak' }, { a: a(1.25), y: Y.roof + 1.2, w: 0.27, h: 0.6, deep: 0.25, back: 'pane' });
    m.seed += 13;
    m.sheet(F, 0, L, Y.roof - 0.1, 72.5, { skin: 'lime', step: L / seg, foot: COURT, holes: holes.map((h) => ({ ...h, a: Math.min(L - h.w - 0.05, Math.max(h.w + 0.05, h.a)) })) });
    if (m.lod < 3) lathe(m, [u, v], Y.roof + 3.3, [[R, 0], [R + 0.09, 0.03], [R + 0.09, 0.19], [R, 0.22]], 'lime', seg, 1, COURT);
    lathe(m, [u, v], 72.35, [[R, 0], [R + 0.36, 0.1], [R + 0.38, 0.24], [R + 0.2, 0.3]], 'lime', seg, 1, 66);
    lathe(m, [u, v], 72.62, [[R + 0.4, 0], [R + 0.3, 0.14], [R * 0.93, 0.7], [R * 0.7, 1.25], [R * 0.4, 1.6], [0.15, 1.75], [0, 1.76]].slice(0, m.lod > 2 ? 5 : 7) as P[], 'azure', seg);
    needle(m, [u, v], 74.3, 1.15);
  }
  const big = [48, 32, 18, 10][m.lod];
  lathe(m, DOME, HALL.roof, [[5, 0], [4.95, 0.45], [4.55, 1.5], [3.85, 2.5], [2.85, 3.3], [1.7, 3.85], [0.95, 4.05]], 'azure', big);
  const t = HALL.roof + 4;
  lathe(m, DOME, t, [[1.15, 0], [1.15, 0.2], [0.72, 0.24], [0.72, 1.55], [1.05, 1.62]], 'lime', m.lod > 1 ? 7 : 14);
  if (m.lod < 2) for (let i = 0; i < 8; i++) {
    const g = (i / 8) * 2 * Math.PI;
    lathe(m, [DOME[0] + Math.sin(g) * 0.95, DOME[1] + Math.cos(g) * 0.95], t + 0.2, [[0.09, 0], [0.07, 1.4]], 'azure', 6);
  }
  lathe(m, DOME, t + 1.55, [[1.32, 0], [1.25, 0.12], [0.72, 0.5], [0.36, 1.05], [0.13, 1.7], [0, 2.2]], 'azure', m.lod > 1 ? 8 : 16);
  const s = [32, 20, 12, 7][m.lod];
  lathe(m, SMALL, Y.roof, [[3.25, 0], [3.25, 0.9], [3.05, 1.1]], 'lime', s, 1, COURT);
  lathe(m, SMALL, Y.roof + 1, [[3.12, 0], [3.05, 0.5], [2.65, 1.5], [1.9, 2.5], [0.9, 3.2], [0, 3.45]], 'azure', s);
}
/** Stairs in a half turn from an end of the terrace down to the garden; s: 1 in the south, -1 in the north. */
function turning(m: Mesh, s: 1 | -1) {
  const { v, r, w } = TERRACE,
    c: P = [18.1 + r, s * v],
    n = [32, 32, 10, 5][m.lod],
    [i, o] = [r - w / 2, r + w / 2],
    at = (q: number, k: number, y: number): V => {
      const g = (k / n) * Math.PI;
      return [c[0] - Math.cos(g) * q, y, c[1] + s * Math.sin(g) * q];
    },
    H = COURT - Y.garden,
    face = (l: [V, V, V, V], uv: number[], k: Parameters<Mesh['quad']>[2], ao = 1) => m.quad(s > 0 ? l : ([l[1], l[0], l[3], l[2]] as [V, V, V, V]), s > 0 ? uv : [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], k, ao);
  for (let k = 0; k < n; k++) {
    const a = COURT - (H * k) / n,
      b = COURT - (H * (k + 1)) / n,
      fine = m.lod < 2,
      e = ((Math.PI * r) / n) * k,
      f = e + (Math.PI * r) / n;
    face([at(o, k, fine ? b : a), at(o, k + 1, b), at(i, k + 1, b), at(i, k, fine ? b : a)], [0, e, 0, f, w, f, w, e], 'tile', 0.95);
    if (fine) face([at(i, k, b), at(i, k, a), at(o, k, a), at(o, k, b)].reverse() as [V, V, V, V], [0, 0, w, 0, w, 0.17, 0, 0.17], 'tile', 0.75);
    /* walls a metre over the steps, outside and round the well */ for (const [q, d] of [[o, 1], [i, -1]] as const) {
      const wall = (r0: number, flip: boolean) => {
        const l: [V, V, V, V] = [at(r0, k, 52), at(r0, k + 1, 52), at(r0, k + 1, b + 0.95), at(r0, k, a + 0.95)];
        if (flip) m.quad([l[1], l[0], l[3], l[2]], [f, 52, e, 52, e, a + 1, f, b + 1], 'lime');
        else m.quad(l, [e, 52, f, 52, f, b + 1, e, a + 1], 'lime');
      };
      wall(q + d * 0.2, d > 0 !== s > 0);
      if (m.lod < 3) wall(q, d > 0 === s > 0);
      face([at(q + d * 0.2, k, a + 0.95), at(q + d * 0.2, k + 1, b + 0.95), at(q, k + 1, b + 0.95), at(q, k, a + 0.95)].reverse() as [V, V, V, V], [0, e, 0, f, 0.2, f, 0.2, e], 'lime');
      if (d < 0 && m.lod < 3) face([at(q - 0.2, k, a + 0.95), at(q - 0.2, k + 1, b + 0.95), at(q, k + 1, b + 0.95), at(q, k, a + 0.95)], [0, e, 0, f, 0.2, f, 0.2, e], 'lime');
    }
  }
}
/** A wall that holds the ground, its foot at y0, with a low parapet on top; seen from outside A is on the left. */
function bank(m: Mesh, A: P, B: P, y0: number, walk: number, high = 0.95, skin: 'rubble' | 'lime' = 'rubble') {
  const F = plane(A, B),
    L = F.len,
    t = walk + high;
  m.seed += 7;
  m.sheet(F, 0, L, y0, walk - 0.1, { skin, foot: y0 + 2 });
  m.sheet(F, 0, L, walk - 0.1, t, { skin: 'lime', foot: walk });
  m.sheet((a, y, d) => F(L - a, y, d - 0.3), 0, L, walk - 0.1, t, { skin: 'lime', foot: walk });
  slab(m, F, -0.05, L + 0.05, t, t + 0.1, -0.36, 0.06, 'lime');
}
function court(m: Mesh) {
  const c = COURT,
    { u, v } = TERRACE;
  m.flat([...EDGE, IN[1], [-14.9, 19.5], [-14.9, -14], [14.4, -14], [14.4, -19]], c, 'tile');
  m.flat([[-14.9, 14.5], [-14.9, 19.5], [-11.3, 17.6]], c, 'tile');
  floor(m, 14.3, u, -v, v, c, 'tile');
  m.flat([[14.3, -v], [18.1 + 1.1, -v], [18.1 - 1.1, -v], [14.4, -19]], c, 'tile');
  /* a sloping kerb where the way comes in */ const [p, q] = IN,
    out = (a: P, d: number, y: number): V => [a[0] - 0.4 * d, y, a[1] + 0.92 * d];
  for (const [d, y, e, w] of [[0.5, c - 0.1, 0, c], [0.55, c - 0.6, 0.5, c - 0.1]]) m.quad([out(p, d, y), out(q, d, y), out(q, e, w), out(p, e, w)], [0, 0, 29, 0, 29, 1, 0, 1], 'block');
  /* from the west round to the north-east, as the clock runs: outside on the left hand */ for (let i = EDGE.length - 1; i > 0; i--) bank(m, EDGE[i - 1], EDGE[i], 46, c);
  bank(m, IN[1], [-14.9, 19.5], 53, c);
  bank(m, [-14.9, 19.5], [-11.4, 17.6], 53, c);
  /* the terrace over the pool, between its two stairs */ bank(m, [u, v], [u, -v], 50.5, c, 0.95, 'lime');
  bank(m, [16.9, -v], [14.4, -19], 50.5, c, 0.95, 'lime');
  bank(m, [14.4, -19], EDGE[0], 50, c);
  bank(m, [14.5, v], [16.9, v], 52, c, 0.95, 'lime');
  for (const a of [-11, -7.5, 7.5, 11]) table(m, [u - 2, a], c);
  turning(m, 1);
  turning(m, -1);
  /* the oval bed with its two round basins */ const n = [48, 32, 20, 12][m.lod],
    ring = (d: number): P[] => Array.from({ length: n }, (_, i) => [BED.at[0] + Math.sin((i / n) * 6.2832) * (BED.u + d), BED.at[1] + Math.cos((i / n) * 6.2832) * (BED.v + d)]);
  const [a, b] = [ring(0.25), ring(0)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    m.quad([[a[i][0], c, a[i][1]], [a[j][0], c, a[j][1]], [a[j][0], c + 0.22, a[j][1]], [a[i][0], c + 0.22, a[i][1]]], [i, 0, i + 1, 0, i + 1, 0.2, i, 0.2], 'block');
    m.quad([[a[i][0], c + 0.22, a[i][1]], [a[j][0], c + 0.22, a[j][1]], [b[j][0], c + 0.22, b[j][1]], [b[i][0], c + 0.22, b[i][1]]], [i, 0, i + 1, 0, i + 1, 0.2, i, 0.2], 'block');
  }
  m.flat(b, c + 0.16, 'lawn');
  for (const d of [-5.8, 5.8]) lathe(m, [BED.at[0], BED.at[1] + d], c + 0.1, [[1.75, 0], [1.75, 0.5], [1.5, 0.5], [1.5, 0.2], [0.3, 0.2], [0.22, 0.9], [0.55, 1.05], [0, 1.05]], 'block', m.lod > 1 ? 9 : 20);
}
function garden(m: Mesh) {
  const g = Y.garden,
    { u0, u1, v0, v1 } = GARDEN,
    p = POOL,
    r = p.rim,
    w = 5;
  /* paving round the pool, its pale blue rim, its basin */ floor(m, p.u0 - 1.9, p.u0 - r, v0 + 6, v1 - 2.2, g, 'tile');
  floor(m, p.u1 + r, p.u1 + w, p.v0 - w, p.v1 + w, g, 'tile');
  floor(m, p.u0 - r, p.u1 + r, p.v0 - w, p.v0 - r, g, 'tile');
  floor(m, p.u0 - r, p.u1 + r, p.v1 + r, p.v1 + w, g, 'tile');
  floor(m, p.u0 - r, p.u1 + r, p.v0 - r, p.v0, g + 0.05, 'mint');
  floor(m, p.u0 - r, p.u1 + r, p.v1, p.v1 + r, g + 0.05, 'mint');
  floor(m, p.u0 - r, p.u0, p.v0, p.v1, g + 0.05, 'mint');
  floor(m, p.u1, p.u1 + r, p.v0, p.v1, g + 0.05, 'mint');
  floor(m, p.u0, p.u1, p.v0, p.v1, 52.15, 'mint', 0.7);
  const C: P[] = [[p.u0, p.v0], [p.u1, p.v0], [p.u1, p.v1], [p.u0, p.v1]];
  C.forEach((A, i) => m.sheet(plane(A, C[(i + 1) % 4]), 0, plane(A, C[(i + 1) % 4]).len, 52.1, g + 0.05, { skin: 'mint', ao: 0.8 }));
  /* walls round the garden; the way out in the south */ bank(m, [u0 - 1, v1], [OUT[0], v1], 51, g, 0.9);
  bank(m, [OUT[1], v1], [u1, v1], 49.5, g, 0.9);
  bank(m, [u1, v1], [u1, v0], 46, g, 0.9);
  bank(m, [u1, v0], [u0 - 3, v0], 47, g, 0.9);
  /* the hut of the pool's keeper */ const [a, b] = [61.4, -1.8];
  block(m, a - 1.1, a + 1.1, b - 1.3, b + 1.3, g, g + 2.5, 'lime');
  block(m, a - 1.4, a + 1.4, b - 1.6, b + 1.6, g + 2.5, g + 2.68, 'block');
  leaf(m, plane([a - 1.1, b - 1.3], [a - 1.1, b + 1.3]), { a: 1.3, y: g, w: 0.45, h: 2 }, 0.02, 'teak');
}
function mosque(m: Mesh) {
  const pair = (a: number) => [win(a - 1.15, 56.9, 0.42, 1.2, 0.45), win(a + 1.15, 56.9, 0.42, 1.2, 0.45)];
  prism(m, MOSQUE, { y0: 53, roof: 59.4, top: 59.72, skin: 'lime', roofSkin: 'cement', foot: 55.5, holes: (_, L) => [...pair(L * 0.2), ...pair(L * 0.8), ...(L > 19 ? [{ a: L / 2, y: 56.3, w: 0.8, h: 2.1, deep: 0.25, back: 'teak' as const }] : [])] });
  const c: P = [-16.5, 46.5];
  block(m, c[0] - 0.42, c[0] + 0.42, c[1] - 0.42, c[1] + 0.42, 59.4, 62, 'lime');
  block(m, c[0] - 0.75, c[0] + 0.75, c[1] - 0.75, c[1] + 0.75, 62, 62.16, 'lime');
  block(m, c[0] - 0.3, c[0] + 0.3, c[1] - 0.3, c[1] + 0.3, 62.16, 64, 'lime');
  lathe(m, c, 64, [[0.42, 0], [0.42, 0.1], [0.2, 0.15], [0.3, 0.45], [0.18, 0.75], [0, 1.1]], 'azure', 9);
}
const PARTS = { house, roof, court, garden, mosque };
export const BLOCKS = Object.keys(PARTS) as (keyof typeof PARTS)[];
export function build(b: keyof typeof PARTS, lod: Lod): Built {
  const m = new Mesh(lod, [0, 0]);
  PARTS[b](m);
  for (const l of [m.p, m.n])
    for (let i = 0; i < l.length; i += 3) {
      const [u, v] = [l[i], l[i + 2]];
      l[i] = U[0] * u - U[1] * v;
      l[i + 2] = U[1] * u + U[0] * v;
    }
  return m.data();
}
