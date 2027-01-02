/** Ministry of Finance: salmon walls, white uprights between narrow windows, pale blue bands at the floors. Measures and guesses: plan.ts. */
import { slab } from '../../../brick/bits';
import { plane, type Hole, type Mesh, type P, type Skin } from '../../../brick/mesh';
import { letters, rows, wide } from '../kit';
import { FINANCE as M, financeAt as at } from './plan';
type Wall = ReturnType<typeof plane>;
const RED: Skin = 'salmon',
  BAND: Skin = 'powder',
  Y = M.y,
  TOP = Y + M.top,
  /** foot and head of each band */ BANDS = M.bands.map((b) => b.map((h) => Y + h)),
  /** foot and head of the walls between them */ FLOORS = BANDS.map((b, i) => [b[1], BANDS[i + 1]?.[0] ?? Y + M.brow]);
const face = (u0: number, v0: number, u1: number, v1: number) => plane(at(u0, v0), at(u1, v1));
function bands(m: Mesh, F: Wall, a0: number, a1: number, out: number) {
  for (const [y0, y1] of BANDS) slab(m, F, a0, a1, y0, y1, 0, out, BAND);
  slab(m, F, a0, a1, Y + M.brow, TOP, 0, out, 'white');
}
/** White uprights, a narrow window between every two, small windows under the first band. */
function fins(m: Mesh, F: Wall, a0: number, a1: number) {
  const L = m.lod,
    n = Math.round((a1 - a0) / 1.285),
    g = (a1 - a0) / n,
    holes: Hole[] = [];
  if (L < 3)
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + 0.5) * g;
      holes.push({ a, y: Y + 2.75, w: 0.45, h: 0.85, deep: 0.15, back: 'office', shade: 0.8 });
      if (i % 2) for (const [y0, y1] of FLOORS) holes.push({ a, y: y0 + 0.12, w: 0.46, h: y1 - y0 - 0.24, deep: 0.3, back: 'office', shade: 0.75 });
    }
  m.sheet(F, a0, a1, M.lo, TOP, { skin: 'white', holes, foot: Y });
  for (const [y0, y1] of [[M.lo, Y + 2.7], [Y + 3.65, BANDS[0][0]]]) slab(m, F, a0, a1, y0, y1, 0, 0.06, RED, false);
  if (L > 2) for (const [y0, y1] of FLOORS) m.quad([F(a0, y0, 0.05), F(a1, y0, 0.05), F(a1, y1 - 1.6, 0.05), F(a0, y1 - 1.6, 0.05)], [1, 0, 1 + n / 2, 0, 1 + n / 2, 1, 1, 1], 'office', 0.8);
  else for (let i = 0; i <= n; i++) for (const [y0, y1] of FLOORS) slab(m, F, a0 + i * g - 0.11, a0 + i * g + 0.11, y0, y1, 0, 0.42, 'white', false);
  bands(m, F, a0, a1, 0.6);
}
/** Salmon wall with a band of windows on every floor. */
function plain(m: Mesh, F: Wall, a0: number, a1: number, doors: number[] = []) {
  const len = a1 - a0,
    holes: Hole[] = [];
  m.seed += 19;
  for (const [i, [y0]] of [[Y + 0.2, 0], ...FLOORS].entries()) for (const h of rows(m, len, { y: y0, storey: 3, n: 1, gap: 2, w: 0.82, sill: 0.75, h: 1.75, back: 'office', edge: 1.6 })) if (i || !doors.some((d) => Math.abs(d - a0 - h.a) < 2.6)) holes.push({ ...h, a: h.a + a0 });
  for (const a of doors) holes.push({ a, y: Y, w: 1.7, h: 2.7, deep: 0.4, back: 'office', door: true, shade: 0.6 });
  m.sheet(F, a0, a1, M.lo, TOP - 0.6, { skin: RED, holes, foot: Y });
  if (m.lod < 3) for (const [y0] of FLOORS) for (const [e, k] of [[0.6, BAND], [2.55, 'white']] as [number, Skin][]) slab(m, F, a0 + 0.6, a1 - 0.6, y0 + e, y0 + e + 0.14, 0, 0.22, k);
  slab(m, F, a0, a1, TOP - 0.75, TOP - 0.55, 0, 0.35, 'white');
  for (const a of doors) slab(m, F, a - 3, a + 3, Y + 3.05, Y + 3.3, 0, 2.2, 'white');
}
/** A shaft of stairs that stands out, its front pierced in three fields of small holes. */
function shaft(m: Mesh, u0: number, u1: number, out: number, top: number, holed: boolean) {
  const F = face(u0, -out, u1, -out),
    w = u1 - u0,
    holes: Hole[] = [];
  if (holed && m.lod < 2) for (const [y0, y1] of FLOORS) for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 || m.lod < 1) holes.push({ a: w * 0.2 + (i * w * 0.6) / 6, y: y0 + 0.5 + (j * (y1 - y0 - 1.1)) / 4, w: 0.2, h: 0.28, deep: 0.25, back: 'dark' });
  if (!holed) holes.push(...rows(m, w, { y: FLOORS[0][0], storey: 3, n: 3, gap: 2.4, w: 0.8, sill: 0.6, h: 1.6, back: 'office', edge: 2 }));
  m.sheet(F, 0, w, M.lo, top, { skin: RED, holes, foot: Y });
  for (const S of [face(u0, 0, u0, -out), face(u1, -out, u1, 0)]) m.sheet(S, 0, S.len, M.lo, top, { skin: RED, foot: Y });
  m.flat([at(u0, -out), at(u0, 3), at(u1, 3), at(u1, -out)], top, 'yard');
  m.sheet(face(u1, 3, u0, 3), 0, w, TOP - 0.7, top, { skin: RED, foot: Y });
}
export function finance(m: Mesh) {
  m.seed = 57;
  const { long, deep, arm, leg } = M,
    F = face(0, 0, long, 0),
    E = face(0, deep, 0, 0);
  fins(m, F, 0, 27.3);
  fins(m, F, 36, 65);
  shaft(m, 27.3, 36, 1.7, TOP + 0.35, true);
  plain(m, F, 65, long, [78]);
  shaft(m, 93, 102, 1, TOP - 0.1, false);
  /* the short end: one window a floor, white corners */
  const mid = deep - 8.25;
  m.sheet(E, 0, deep, M.lo, TOP, { skin: RED, foot: Y, holes: m.lod < 3 ? FLOORS.map(([y0, y1]) => ({ a: mid, y: y0 + 0.1, w: 0.95, h: y1 - y0 - 0.35, deep: 0.2, back: 'office' as Skin, shade: 0.85 })) : [] });
  for (const a of [0, deep - 0.4]) for (const [y0, y1] of FLOORS) slab(m, E, a, a + 0.4, y0, y1, 0, 0.15, 'white');
  bands(m, E, 0, deep + 0.6, 0.6);
  /* towards the square, and the backs: guesses after the far part of the long front */
  const W = face(long, 0, long, leg);
  plain(m, W, 0, leg, [26]);
  plain(m, face(long, leg, arm, leg), 0, long - arm);
  plain(m, face(arm, leg, arm, deep), 0, leg - deep);
  plain(m, face(arm, deep, 0, deep), 0, arm, [60]);
  const t = 'MINISTRY OF FINANCE',
    w = wide(t, 1.1),
    a = 26 - w / 2;
  slab(m, W, a - 0.5, a + w + 0.5, TOP - 0.7, TOP + 0.9, -0.1, 0.25, 'white');
  letters(m, W, t, a, TOP - 0.45, 1.1, { d: 0.32, skin: 'blue' });
  const r = (u0: number, u1: number, v0: number, v1: number): P[] => [at(u0, v0), at(u0, v1), at(u1, v1), at(u1, v0)];
  m.flat(r(-0.1, 65, -0.1, deep), TOP - 0.02, 'zinc');
  m.flat(r(65, long, 0, deep), TOP - 0.6, 'zinc');
  m.flat(r(arm, long, deep, leg), TOP - 0.6, 'zinc');
  m.sheet(face(65, 0, 65, deep), 0, deep, TOP - 0.7, TOP, { skin: 'white' });
}
