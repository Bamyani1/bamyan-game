/** Pashtany Bank: brown stone, white panels with pale blue frames, a tall stair window, a pale blue top floor behind a terrace. Measures and guesses: plan.ts. */
import { slab } from '../../../brick/bits';
import { plane, prism, type Hole, type Mesh, type P, type Skin } from '../../../brick/mesh';
import { glass, letters, rows, wide } from '../kit';
import { at, BANK as B } from './plan';
const STONE: Skin = 'honey',
  BLUE: Skin = 'mint',
  /** foot of the white panels: the top of the board over the ground floor */ SIGN = B.y + 3.9,
  /** foot of each row of windows */ ROWS = [1.75, 5.35, 8.75].map((y) => SIGN + y),
  TALL = 1.65;
const face = (s0: number, t0: number, s1: number, t1: number) => plane(at(s0, t0), at(s1, t1)),
  rect = (s0: number, s1: number, t0: number, t1: number): P[] => [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)];
const win = (a: number, y: number, w = 0.55, h = TALL): Hole => ({ a, y, w, h, deep: 0.16, back: 'office', shade: 0.85 });
/** A flat roof that stands out over the walls, thin and dark below. */
function lid(m: Mesh, s0: number, s1: number, t0: number, t1: number, y: number, thick: number, edge: Skin) {
  const r = rect(s0, s1, t0, t1);
  prism(m, r, { y0: y - thick, roof: y, skin: edge, roofSkin: 'cement' });
  if (m.lod < 3) m.flat(r, y - thick, 'dark', 0.8, 0, true);
}
/** The long front on the street: three bays of six windows, then the stone wing with its own stair window. a = end - s. */
function long(m: Mesh) {
  const F = face(B.end, 0, 0, 0),
    a = (s: number) => B.end - s,
    L = m.lod,
    holes: Hole[] = [];
  if (L < 3) {
    for (const y of ROWS) {
      for (let b = 0; b < 3; b++) for (let i = 0; i < 6; i++) holes.push(win(a(b * B.bay + 1 + i * 1.6), y));
      for (const s of [40.1, 41.3]) holes.push(win(a(s), y + 0.65, 0.36, 0.8));
    }
    for (const y of [SIGN + 0.5, SIGN + 4.3, SIGN + 7.9]) holes.push({ ...win(a(37.2), y, 1.1, 2.9), back: 'pane' });
    /* glass of the banking hall: a guess */ for (let b = 0; b < 3; b++) for (const e of [2.1, 5.1, 8.1]) holes.push({ ...win(a(b * B.bay + e), B.y + 0.55, 1.3, 2.25), back: 'pane' });
    holes.push({ a: a(37.2), y: B.y, w: 1.1, h: 2.6, deep: 0.5, back: 'office', door: true, shade: 0.6 });
  }
  m.sheet(F, 0, B.end, B.lo, B.eave, { skin: STONE, holes, foot: B.y, reveal: 'white' });
  for (let b = 0; b < 3; b++) {
    const [r, l] = [b * B.bay + 0.12, b * B.bay + 9.95];
    if (L > 2) {
      slab(m, F, a(l), a(r), SIGN, B.eave - 0.55, 0, 0.1, 'white');
      for (const y of ROWS) m.quad([F(a(l), y, 0.13), F(a(r), y, 0.13), F(a(r), y + 1.1, 0.13), F(a(l), y + 1.1, 0.13)], [0.01, 0, 5.99, 0, 5.99, 1, 0.01, 1], 'office', 0.8);
      continue;
    }
    /* white panels above and below the windows, blue uprights between them */
    let y = SIGN;
    for (const w of [...ROWS, B.eave - 0.55 + 0]) {
      slab(m, F, a(l), a(r), y, w, 0, 0.09, 'white', false);
      y = w + TALL;
    }
    for (let i = 0; i <= 6; i++) {
      const s = b * B.bay + 0.2 + i * 1.6,
        u = i === 6 ? 0.3 : 0.24;
      for (const w of ROWS) slab(m, F, a(s + (i === 6 ? u - 0.05 : u)), a(s - (i ? u : 0.06)), w, w + TALL, 0, 0.11, BLUE);
      if (L < 2) slab(m, F, a(s) - 0.05, a(s) + 0.05, SIGN, B.eave - 0.55, 0.09, 0.17, BLUE);
    }
    slab(m, F, a(l), a(r), B.eave - 0.72, B.eave - 0.5, 0, 0.14, BLUE);
    if (L < 2) slab(m, F, a(b * B.bay + 10.55) - 0.06, a(b * B.bay + 10.55) + 0.06, B.y, B.eave - 0.3, 0, 0.14, 'iron');
  }
  if (L < 2) for (const y of [SIGN + 0.5, SIGN + 4.3, SIGN + 7.9]) for (const e of [-1, 1]) slab(m, F, a(37.2 - e * 1.17) - 0.08, a(37.2 - e * 1.17) + 0.08, y - 0.1, y + 3, 0, 0.12, BLUE);
  /* blue sheets under the board */ if (L < 3) for (const [y0, y1] of [[B.y, B.y + 0.5], [B.y + 2.84, SIGN - 1.05]]) slab(m, F, a(33.2), a(0.1), y0, y1, 0, 0.06, 'blue', false);
  board(m, F, a(33.2), a(-0.1), true);
  slab(m, F, a(39.2), a(35.2), B.y + 2.9, B.y + 3.1, 0, 1.5, 'white');
  /* the name up the wall of the wing */ if (L < 3) letters(m, F, 'PASHTANY BANK', a(42.55), SIGN + 0.6, 0.72, { d: 0.3, skin: 'red', up: true, stroke: 0.18 });
}
/** White board over the ground floor. */
function board(m: Mesh, F: ReturnType<typeof face>, a0: number, a1: number, two = false) {
  slab(m, F, a0, a1, SIGN - 1.05, SIGN, 0, 0.3, 'white');
  const t = 'PASHTANY BANK',
    w = wide(t, 0.55);
  for (const a of two ? [a0 + 2, a1 - w - 1.5] : [(a0 + a1 - w) / 2]) letters(m, F, t, a, SIGN - 0.8, 0.55, { d: 0.35, skin: 'dark' });
}
/** The short front on the crossing: the tall stair window between stone. a = t. */
function short(m: Mesh) {
  const F = face(0, 0, 0, B.short),
    L = m.lod,
    [g0, g1] = [7.9, 15],
    [y0, y1] = [SIGN - 0.4, SIGN + 10.3],
    holes: Hole[] = [{ a: (g0 + g1) / 2, y: y0, w: (g1 - g0) / 2, h: y1 - y0, deep: 0.3, back: null, door: true }, { a: (g0 + g1) / 2, y: B.y, w: 3.3, h: SIGN - 0.75 - B.y, deep: 1, back: 'dark', door: true }];
  if (L < 3) for (const y of ROWS) for (const [t, w] of [[4.65, 0.78], [17.45, 0.75], [20.05, 0.75]]) holes.push(win(t, y, w, TALL + 0.05));
  m.sheet(F, 0, B.short, B.lo, B.eave, { skin: STONE, holes, foot: B.y, reveal: BLUE });
  const w = (g1 - g0) / 3;
  glass(m, F, g0, g1, y0, y1, 'pane', w / 2, 1.7, -0.3);
  if (L < 3) {
    for (let i = 0; i < 4; i++) slab(m, F, g0 + i * w - (i === 3 ? 0.3 : i ? 0.2 : 0), g0 + i * w + (i === 3 ? 0 : i ? 0.2 : 0.3), y0, y1, -0.3, 0.12, BLUE);
    for (const [a, b] of [[g0 - 0.3, g0], [g1, g1 + 0.3]]) slab(m, F, a, b, y0, y1 + 0.25, 0, 0.14, BLUE);
    slab(m, F, g0, g1, y1, y1 + 0.25, 0, 0.14, BLUE);
    slab(m, F, g0 - 0.5, g1 + 0.3, y0 - 0.25, y0, -0.3, 0.9, 'slab');
    if (L < 2)
      for (let i = 0; i < 3; i++) {
        const [a, b] = [g0 + i * w + 0.25, g0 + (i + 1) * w - 0.25];
        for (const e of [1, 2]) slab(m, F, a + ((b - a) * e) / 3 - 0.03, a + ((b - a) * e) / 3 + 0.03, y0, y1, -0.3, -0.2, 'white', false);
        for (let y = y0 + 0.9; y < y1 - 0.3; y += 0.9) slab(m, F, a, b, y - 0.03, y + 0.03, -0.3, -0.2, 'white', false);
      }
    if (L < 2) for (const e of [8.6, 10.5, 12.4, 14.3]) slab(m, F, e - 0.14, e + 0.14, y0 - 0.8, y0 - 0.25, -0.2, 0.7, 'slab');
    slab(m, F, 9.1, 13.8, B.y, B.y + 2.5, -0.95, -0.85, 'blue');
    if (L < 1) for (const t of [14.95 + 0.45, 0.5]) slab(m, F, t - 0.05, t + 0.05, B.y, B.eave - 0.3, 0, 0.12, 'iron');
  }
  board(m, F, 0.2, 7.3);
}
/** Plain walls round the yard: what they look like is a guess. */
function back(m: Mesh, s0: number, t0: number, s1: number, t1: number, top: number, n: number) {
  const F = face(s0, t0, s1, t1);
  m.seed += 31;
  m.sheet(F, 0, F.len, B.lo, top, { skin: 'render', foot: B.y, holes: rows(m, F.len, { y: B.y, storey: (top - B.y) / n, n, gap: 3.2, w: 0.75, sill: 1, h: TALL, back: 'office' }) });
}
function roof(m: Mesh) {
  const L = m.lod,
    e = 0.75;
  for (const r of [rect(-e, 35.9, -e, B.deep + 0.3), rect(-e, 9.6, B.deep, B.short + e), rect(B.wing - 0.2, B.end + e, -e, 23.4 + 0.3)]) {
    const y = r[0][0] === at(B.wing - 0.2, -e)[0] ? B.eave + 0.3 : B.eave + 0.02;
    prism(m, r, { y0: y - 0.28, roof: y, skin: 'dark', roofSkin: 'cement' });
    if (L < 3) m.flat(r, y - 0.28, 'dark', 0.8, 0, true);
  }
  /* the top floor: flush on the short front, 4.6 m back from the street */
  const y = B.eave + 0.02,
    top = B.roof - 0.45,
    [t0, t1, s1] = [4.6, B.short - 0.3, B.wing - 1.5],
    A = face(0.05, t0, 0.05, t1),
    W = face(s1, t0, 0.05, t0),
    wall = (F: ReturnType<typeof face>, skin: Skin, holes: Hole[]) => m.sheet(F, 0, F.len, y, top, { skin, holes, foot: y - 3, reveal: 'white' });
  wall(A, BLUE, L < 3 ? [5.3, 8].map((a) => win(a, y + 1.35, 0.92, 1.3)) : []);
  wall(W, 'white', rows(m, W.len, { y, storey: 3.2, n: 1, gap: 2.05, w: 0.8, sill: 0.9, h: 1.7, back: 'office' }));
  wall(face(0.05, t1, 9.4, t1), BLUE, []);
  wall(face(9.4, t1, 9.4, B.deep - 0.3), 'render', []);
  wall(face(9.4, B.deep - 0.3, s1, B.deep - 0.3), 'render', rows(m, s1 - 9.4, { y, storey: 3.2, n: 1, gap: 3.2, w: 0.75, sill: 1, h: 1.4, back: 'office' }));
  wall(face(s1, B.deep - 0.3, s1, t0), BLUE, []);
  lid(m, -0.9, s1 + 0.6, t0 - 2.1, B.deep + 0.3, B.roof, 0.4, 'white');
  lid(m, -0.9, 10, B.deep + 0.2, B.short + 0.6, B.roof, 0.4, 'white');
  prism(m, rect(4, 7, 8, 11), { y0: B.roof - 0.1, roof: B.roof + 1, skin: 'dark', roofSkin: 'dark' });
  prism(m, rect(36.5, 41.5, 5, 10), { y0: B.eave, roof: B.eave + 2.3, skin: BLUE, roofSkin: 'tin' });
  if (L > 2) return;
  /* railing of the terrace */
  const rail = (F: ReturnType<typeof face>) => {
    for (const h of L < 2 ? [0.35, 0.68, 1] : [1]) slab(m, F, 0, F.len, y + h, y + h + 0.05, -0.05, 0, 'white', false);
    if (L < 2) for (let a = 0; a <= F.len; a += F.len / Math.round(F.len / 1.6)) slab(m, F, a - 0.03, a + 0.03, y, y + 1.03, -0.05, 0, 'white', false);
  };
  rail(face(B.wing - 0.3, -0.45, -0.45, -0.45));
  rail(face(-0.45, -0.45, -0.45, t0));
  /* the name on a frame over the roof */
  const t = 'PASHTANY BANK',
    w = wide(t, 1.25),
    F = face(13 + w, t0 - 1, 13, t0 - 1);
  for (let a = 0; a <= w + 0.1; a += w / 5) slab(m, F, a - 0.04, a + 0.04, B.roof, B.roof + 2, -0.14, -0.06, 'zinc');
  for (const h of [0.35, 1.9]) slab(m, F, 0, w, B.roof + h, B.roof + h + 0.06, -0.14, -0.06, 'zinc', false);
  letters(m, F, t, 0, B.roof + 0.5, 1.25, { d: 0.06, skin: 'red', stroke: 0.2 });
}
export function bank(m: Mesh) {
  m.seed = 41;
  long(m);
  short(m);
  const E = B.eave;
  back(m, 0, B.short, 9.6, B.short, E, 4);
  back(m, 9.6, B.short, 9.6, B.deep, E, 4);
  back(m, 9.6, B.deep, 35.9, B.deep, E, 4);
  back(m, 35.9, B.deep, 35.9, 23.4, E, 4);
  back(m, 35.9, 23.4, B.end, 23.4, E, 4);
  back(m, B.end, 23.4, B.end, 0, E, 4);
  const low = B.y + 4.2;
  back(m, B.end, B.deep, B.annex, B.deep, low, 1);
  back(m, B.annex, B.deep, B.annex, 0, low, 1);
  back(m, B.annex, 0, B.end, 0, low, 1);
  m.flat(rect(B.end, B.annex, 0, B.deep), low, 'tin');
  roof(m);
}
