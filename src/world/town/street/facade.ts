/** Upper floors of the houses with shops below on a main street of a big city: glass, rows of windows, balconies, boards of the offices, roof edges.
 *  Kinds after the photographs in sangar/kabul (T08 glass blocks, T10 the older centre, T11 rows of shops). Which house gets which is a guess. */
import { L, hex, pick, rng, signBoard, SIGN_COLS, SIGN_ROWS, type MB, type RGB, type Rnd } from '../mb';
import { reveal, type Edge, type Op, type Plan } from '../house';
import type { House } from '../layout';
import { floorsOf, isTall, tone } from '../yards/hotel';
import { OFFICES, OFFICE0 } from './offices';
type Kind = 'glass' | 'band' | 'bays' | 'gallery' | 'fins' | 'old' | 'ribbon' | 'plain';
type Rim = 'wave' | 'rail' | 'cornice' | 'sheet' | 'board' | 'bare' | 'none';
interface Look { kind: Kind; rim: Rim; wall: number; tint: RGB; side: number; sideTint: RGB; second: RGB; trim: RGB; frame: RGB; glass: RGB; win: number; boards: number; pitch: number; led: RGB | null }
export const dressed = (H: House) => !!H.t && !!H.shops?.length;
const GLASS = [0x5f9480, 0x6f98b8, 0x7d9aa0, 0x8f8a76, 0x4f7fa8].map(hex), PANEL = [0xc2a878, 0xcfd2d3, 0xd6c6a8, 0x9fb0ba, 0xb8b4aa].map(hex), SECOND = [0x6fb3ae, 0xcf9f4a, 0xb8694f, 0x8fae8c, 0x7f93a8, 0xd9d2bc, 0xa89f8f].map(hex), WOOD = [0x6b5138, 0x8a6a48, 0x3f6f78, 0xe2ded0, 0x4f6f55].map(hex), LEDS = [[70, 130, 255], [90, 255, 140], [255, 90, 80], [240, 240, 255]] as RGB[];
const looks = new WeakMap<House, Look>();
export function lookOf(H: House): Look {
  let k = looks.get(H); if (k) return k; const r = rng((H.s * 7.77 + 0.21) % 1), n = floors(H), q = r(), base = tone(H);
  const kind: Kind = H.t === 'T08' && n > 2 ? (q < 0.55 ? 'glass' : 'band') : n > 2 ? (q < 0.24 ? 'bays' : q < 0.56 ? 'gallery' : q < 0.7 ? 'fins' : q < 0.84 ? 'old' : q < 0.92 ? 'band' : 'glass') : q < 0.4 ? 'ribbon' : q < 0.62 ? 'bays' : q < 0.82 ? 'old' : 'plain';
  const e = r(), rim: Rim = kind === 'glass' || kind === 'band' ? (e < 0.4 ? 'wave' : e < 0.7 ? 'board' : 'none') : n < 3 ? (e < 0.3 ? 'sheet' : e < 0.52 ? 'board' : e < 0.68 ? 'rail' : e < 0.84 ? 'bare' : 'cornice') : e < 0.3 ? 'cornice' : e < 0.45 ? 'rail' : e < 0.65 ? 'bare' : e < 0.82 ? 'board' : 'none';
  const panel = kind === 'glass' || kind === 'band', w = r(), wall = panel ? L.PLAIN : kind === 'plain' && w < 0.4 ? L.BRICK : w > 0.8 ? L.CONCRETE : L.PLASTER, sd = r();
  k = { kind, rim, wall, tint: panel ? pick(r, PANEL) : wall === L.BRICK ? [226, 214, 198] : wall === L.CONCRETE ? [246, 240, 230] : base, side: sd < 0.35 ? L.BRICK : sd < 0.7 ? L.CONCRETE : L.PLASTER, sideTint: sd < 0.35 ? [222, 212, 196] : sd < 0.7 ? [240, 234, 224] : base, second: pick(r, SECOND), trim: r() < 0.5 ? [236, 230, 216] : [206, 198, 184], frame: kind === 'ribbon' || kind === 'old' ? pick(r, WOOD) : r() < 0.6 ? [208, 210, 208] : pick(r, WOOD), glass: pick(r, GLASS), win: kind === 'ribbon' || (kind === 'old' && r() < 0.7) ? L.WINWOOD : L.WINALU, boards: panel ? 0.1 : kind === 'gallery' ? 0.7 : kind === 'bays' ? 0.42 : kind === 'fins' ? 0.2 : 0.34, pitch: kind === 'old' ? 2.1 + r() * 0.6 : kind === 'fins' ? 1.7 + r() * 0.6 : 3 + r() * 0.9, led: panel && r() < 0.6 ? pick(r, LEDS) : null }; looks.set(H, k); return k;
}
const floors = (H: House) => (isTall(H) ? floorsOf(H) : H.h > 5 ? 2 : 1), MARGIN = 0.45;
const columns = (e: Edge, K: Look) => { const n = Math.max(1, Math.round((e.l - 2 * MARGIN) / K.pitch)); return { n, w: (e.l - 2 * MARGIN) / n }; };
/** Openings of the floors above the shops of one wall. panes: window lights side by side; the wall is only cut there, facade() fills them. */
export function openings(H: House, e: Edge, no: number): Op[] {
  const K = lookOf(H), n = floors(H), fh = H.h / n, r = rng((H.s * 5.31 + no * 0.173) % 1), o: Op[] = []; if (e.l < 2.6) return o; const { n: c, w } = columns(e, K), top = H.y + H.h - 0.3, lit = (p: number) => (r() < p ? 110 + r() * 145 : 0), put = (x0: number, x1: number, y0: number, y1: number, panes: number, l: number, door = false) => o.push({ x0, x1, y0, y1: Math.min(y1, top), t: 'o', lit: l, panes, door });
  for (let f = 1; f < n; f++) {
    const y = H.y + fh * f; if (K.kind === 'glass' || K.kind === 'band') { const m = K.kind === 'glass' ? 0.5 : 0.75; put(m, e.l - m, y + (f === 1 ? 0.95 : K.kind === 'glass' ? 0.22 : 1), y + fh - (K.kind === 'glass' ? 0.02 : 0.12), Math.max(2, Math.round((e.l - 2 * m) / 1.18)), 150 + r() * 100); continue; }
    if (K.kind === 'ribbon') { put(0.35, e.l - 0.35, y + 0.95, y + fh - 0.42, Math.max(3, Math.round((e.l - 0.7) / 0.78)), lit(0.6)); continue; }
    for (let i = 0; i < c; i++) {
      const x = MARGIN + i * w, m = x + w / 2, a = f === 1 ? 1.05 : 0.9; if (K.kind === 'plain' && r() < 0.22) continue;
      if (K.kind === 'bays') put(x + 0.2, x + w - 0.2, y + a, y + fh - 0.45, Math.max(2, Math.round((w - 0.4) / 0.85)), lit(0.5));
      else if (K.kind === 'gallery') { const s = i % 2 ? 1 : -1, d = m + s * w * 0.27; put(d - 0.42, d + 0.42, y + 0.06, y + 2.2, 1, lit(0.4), true); const b = m - s * w * 0.17; put(b - w * 0.23, b + w * 0.23, y + 0.95, y + 2.2, 2, lit(0.5)); }
      else if (K.kind === 'fins') put(x + 0.12, x + w - 0.12, y + (f === 1 ? 1.05 : 0.75), y + fh - 0.3, 2, lit(0.5));
      else if (K.kind === 'old') put(m - Math.min(0.62, w * 0.28), m + Math.min(0.62, w * 0.28), y + a, y + fh - 0.5, 2, lit(0.45));
      else put(m - 0.8, m + 0.8, y + a, y + a + 1.35, 2, lit(0.45));
    }
  }
  return o;
}
/** Board of an office or a shop. From afar only its picture. */
function board(m: MB, id: number, x: number, y: number, w: number, h: number, z: number, lod: number, frame: RGB, glow: number) { if (!lod) { signBoard(m, id, x, y, x + w, y + h, z, frame, glow); return; } const g = m.glow, c = id % SIGN_COLS, r = (id / SIGN_COLS) | 0; m.mat(L.SIGN).glow = glow; m.face(x, y, x + w, y + h, z, c / SIGN_COLS + 0.002, (r + 1) / SIGN_ROWS - 0.0006, (c + 1) / SIGN_COLS - 0.002, r / SIGN_ROWS + 0.0006); m.glow = g; }
/** Window lights in one opening: one face with the picture repeated, close by with real bars. */
function panes(m: MB, o: Op, K: Look, z: number, lod: number) {
  const n = o.panes!, { x0, x1, y0, y1 } = o, was = m.cast, glass = K.kind === 'glass' || K.kind === 'band'; m.cast = lod === 2 ? 0 : 2; m.glow = o.lit; const rows = Math.max(1, Math.round((y1 - y0) / 1.7));
  if (o.door) m.mat(L.WINALU, K.frame).face(x0, y0, x1, y1, z, 0, 0, 0.5, 1); else if (glass) m.mat(L.GLASS, K.glass).face(x0, y0, x1, y1, z, 0, 0, n, rows); else m.mat(K.win, K.frame).face(x0, y0, x1, y1, z, 0, 0, n / 2, 1);
  m.glow = 0; m.cast = 0; if (!lod) { const f = glass ? 0.03 : 0.028, d = z + (glass ? 0.06 : 0.05); m.mat(glass ? L.METAL : L.PLAIN, glass ? [196, 198, 196] : K.frame, 0.95); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; m.box(Math.max(x0, x - f), y0, z, Math.min(x1, x + f), y1, d, 1 | 2 | 16); } for (const y of [y0 + f, y1 - f, ...(glass && rows > 1 ? [y0 + (y1 - y0) / rows] : [])]) m.box(x0, y - f, z, x1, y + f, d, 4 | 8 | 16);
    if (glass) for (let i = 0; i < n; i++) if ((o.lit * 7.13 + i * 0.381) % 1 < 0.09) { /* a light stands open */ const a = x0 + ((x1 - x0) * i) / n + 0.05, b = a + (x1 - x0) / n - 0.1, t = y1 - 0.05, h = 0.62; m.mat(L.GLASS, K.glass).quad(a, t - h * 0.93, z + 0.3, b, t - h * 0.93, z + 0.3, b, t, z + 0.07, a, t, z + 0.07, i, 0, i + 1, 1); } }
  m.cast = was;
}
export function facade(m: MB, H: House, P: Plan, lod: number) {
  const K = lookOf(H), n = floors(H), fh = H.h / n, top = H.y + H.h; m.weather(); const seed = m.seed; m.seed = (H.s * 255) | 1;
  P.edges.forEach((e, no) => {
    if (!e.s) return; m.frame(e.x, 0, e.z, e.ax, e.az); const r = rng((H.s * 9.13 + no * 0.311) % 1), { n: c, w } = columns(e, K), deep = K.kind === 'fins' ? 0.26 : K.kind === 'glass' || K.kind === 'band' ? 0.07 : 0.16, up = e.ops.filter((o) => o.panes);
    for (const o of up) { if (lod < 2) { m.cast = 0; m.mat(K.wall, K.tint, 0.93); reveal(m, o, deep, () => 0); } panes(m, o, K, lod === 2 ? 0.05 : -deep, lod); }
    if (n > 1) body(m, H, K, e, r, lod, { n, fh, c, w }); if (lod < 2 && n > 1) things(m, H, K, e, r, lod, { fh, c, w }, up); rim(m, H, P, K, e, r, lod, top, no === P.fe);
  });
  m.seed = seed; m.glow = 0; m.cast = 2; m.world();
}
/** Where the board of a shop hangs: at the wall over its shutter box, or on the front of the first balcony. Height over the shop floor, metres from the wall. */
export function boardAt(H: House, fy: number, oh: number): [number, number] { const K = lookOf(H), n = floors(H); if (n < 2) return [oh + 0.3, 0.27]; return K.kind === 'gallery' ? [Math.max(oh + 0.3, H.y + H.h / n - fy - 0.3), 1.14] : [oh + 0.3, K.kind === 'fins' ? 0.54 : 0.27]; }
interface Grid { n: number; fh: number; c: number; w: number }
/** What stands out from the wall: bands, piers, slabs, balconies. */
function body(m: MB, H: House, K: Look, e: Edge, r: Rnd, lod: number, { n, fh, c, w }: Grid) {
  const Y = (f: number) => H.y + fh * f, top = H.y + H.h, y1 = Y(1), band = (f: number, a: number, b: number, z: number, t: RGB, l: number = L.CONCRETE) => m.mat(l, t).box(-0.04, Y(f) + a, 0, e.l + 0.04, Y(f) + b, z, lod === 2 ? 16 | 4 : 1 | 2 | 4 | 8 | 16); m.cast = lod ? 0 : 1;
  const pier = (x: number, wd: number, z: number, t: RGB, l: number = L.CONCRETE) => m.mat(l, t).box(x - wd / 2, y1, 0, x + wd / 2, top, z, lod === 2 ? 16 : 1 | 2 | 16);
  if (K.kind === 'glass' || K.kind === 'band') {
    for (const x of [0.22, e.l - 0.22]) pier(x, 0.5, 0.16, K.tint, L.PLAIN); if (e.l > 14) for (let i = 1, k = Math.round(e.l / 8); i < k; i++) pier((e.l * i) / k, 0.34, 0.14, K.tint, L.PLAIN); m.mat(L.PLAIN, K.tint, 0.9); for (let f = 1; f <= n; f++) m.box(0, Y(f) - 0.08, 0, e.l, Y(f) + 0.1, 0.1, 4 | 8 | 16);
    if (!lod) { m.mat(L.PLAIN, K.tint, 0.5); m.cast = 0; const p = 1.18; for (let f = 1; f < n; f++) { const h = f === 1 ? 0.92 : K.kind === 'band' ? 0.97 : 0; if (h) for (let x = 0.75; x < e.l - 0.5; x += p) m.box(x - 0.006, Y(f) + 0.1, 0, x + 0.006, Y(f) + h, 0.004, 16); } }
    if (K.led) { m.cast = 0; m.mat(L.EMIT, K.led).glow = 150; for (const x of [0.22, e.l - 0.22]) m.box(x - 0.025, y1 + 0.2, 0.16, x + 0.025, top, 0.185, 1 | 2 | 16); m.glow = 0; } return;
  }
  if (K.kind === 'bays') { for (let f = 1; f <= n; f++) band(f, f === n ? -0.28 : -0.1, 0.1, 0.12, K.trim); for (let i = 0; i <= c; i++) pier(MARGIN + i * w, 0.32, 0.09, K.trim); m.cast = 0; m.mat(L.PLASTER, K.second); for (let f = 1; f < n; f++) { const a = Y(f) + 0.1, b = Y(f) + (f === 1 ? 1.03 : 0.88); m.tq(MARGIN, a, 0.02, e.l - MARGIN, a, 0.02, e.l - MARGIN, b, 0.02, MARGIN, b, 0.02); } }
  else if (K.kind === 'fins') { for (let f = 1; f <= n; f++) band(f, -0.12, 0.08, 0.5, K.trim); for (let i = 0; i <= c; i++) pier(MARGIN + i * w, 0.16, 0.44, K.trim); }
  else if (K.kind === 'old') { for (let i = 0; i <= c; i += 2) pier(MARGIN + i * w, 0.34, 0.1, K.trim, K.wall); for (let f = 1; f < n; f++) band(f, -0.08, 0.14, 0.14, K.trim); if (lod < 2) { m.mat(L.CONCRETE, K.trim); for (const o of e.ops) if (o.panes) { m.box(o.x0 - 0.14, o.y1, 0, o.x1 + 0.14, o.y1 + 0.13, 0.16, 1 | 2 | 4 | 8 | 16); m.box(o.x0 - 0.1, o.y0 - 0.09, 0, o.x1 + 0.1, o.y0, 0.12, 1 | 2 | 4 | 16); } } }
  else if (K.kind === 'gallery') {
    const D = 1.1, solid = r() < 0.6; for (let f = 1; f < n; f++) { const y = Y(f); m.cast = lod ? 0 : 2; m.mat(L.CONCRETE, [222, 214, 200]).box(0.1, y - 0.14, 0, e.l - 0.1, y + 0.04, D, lod === 2 ? 4 | 8 | 16 : 63 - 32); m.cast = lod ? 0 : 1;
      if (solid) m.mat(K.wall, r() < 0.25 ? K.second : K.tint).box(0.1, y + 0.04, D - 0.1, e.l - 0.1, y + 0.92, D, lod === 2 ? 16 : 1 | 2 | 4 | 16 | 32); else { m.mat(L.METAL, [92, 104, 106]); m.box(0.1, y + 0.9, D - 0.06, e.l - 0.1, y + 0.95, D, 4 | 16 | 32); if (lod < 2) { m.box(0.1, y + 0.12, D - 0.05, e.l - 0.1, y + 0.16, D - 0.01, 16 | 32); const k = lod ? c * 3 : Math.round(e.l / 0.16); m.cast = 0; for (let i = 0; i <= k; i++) { const x = 0.12 + ((e.l - 0.24) * i) / k; m.box(x - 0.01, y + 0.04, D - 0.04, x + 0.01, y + 0.9, D - 0.02, lod ? 16 : 1 | 2 | 16); } } }
      for (let i = 0; i <= c; i++) if (!i || i === c || i % 2 === 0) { m.mat(K.wall, K.tint, 0.95); const x = Math.max(0.17, Math.min(e.l - 0.17, MARGIN + i * w)); m.box(x - 0.07, y + 0.04, 0, x + 0.07, Math.min(top, y + fh - 0.14), D - 0.1, lod === 2 ? 16 : 1 | 2 | 16); }
      /* some have closed their balcony with glass */ for (let i = 0; i < c; i++) if (r() < 0.22) { const a = MARGIN + i * w + 0.08, b = a + w - 0.16, o: Op = { x0: a, x1: b, y0: y + 0.92, y1: Math.min(top - 0.06, y + fh - 0.14), t: 'o', lit: r() < 0.4 ? 150 : 0, panes: Math.max(2, Math.round(w / 0.8)) }; panes(m, o, { ...K, kind: 'plain', win: L.WINALU, frame: r() < 0.5 ? K.frame : [214, 214, 208] }, D - 0.04, lod === 2 ? 1 : lod); m.cast = lod ? 0 : 1; } }
  } else for (let f = 1; f < n; f++) band(f, -0.1, 0.06, 0.08, K.trim);
}
/** Boards, coolers, pipes, washing. */
function things(m: MB, H: House, K: Look, e: Edge, r: Rnd, lod: number, { fh, c, w }: Omit<Grid, 'n'>, up: Op[]) {
  const n = floors(H), Y = (f: number) => H.y + fh * f, gal = K.kind === 'gallery', z = gal ? 1.12 : K.kind === 'fins' ? 0.53 : 0.17, any = () => OFFICE0 + Math.floor(r() * OFFICES.length), rust: RGB = [150, 146, 138];
  // a big one over the shops or a column of small ones at the corner of a business block, else one beside or under many windows
  const big = K.kind === 'glass' || K.kind === 'band' || r() < 0.3; if (big && e.l > 7) { const W = Math.min(e.l - 1.6, 5 + r() * 3), h = W / 4, x = 0.8 + r() * (e.l - 1.6 - W), y = Y(2) - 0.3; if (K.kind !== 'gallery' && n > 2) { m.cast = 1; board(m, any(), x, y, W, Math.min(h, 1.9), z + 0.06, lod, rust, 175); } }
  if (n > 2 && e.l > 9 && r() < (K.kind === 'glass' || K.kind === 'band' ? 0.5 : 0.16)) { const left = r() < 0.5, x = left ? 0.12 : e.l - 2.5; for (let y = Y(1) + 0.75; y < H.y + H.h - 0.7; y += 0.64) if (r() < 0.86) board(m, any(), x, y, 2.36, 0.59, z + 0.05, lod, rust, 120); }
  for (let f = 1; f < n; f++) for (let i = 0; i < c; i++) { const x = MARGIN + i * w; if (r() < K.boards) { const W = Math.min(w - 0.2, 1.3 + r() * 1.1), h = W * (0.25 + r() * 0.07), a = x + 0.1 + r() * (w - 0.2 - W), y = gal ? Y(f) + (f === 1 ? 0.55 : 0.02) + r() * 0.4 : Y(f) + (f === 1 ? 0.5 : 0.18) + r() * 0.12; m.cast = 0; m.push().move(a, y, z).rx(r() * 0.12); board(m, any(), 0, 0, W, h, 0, lod, rust, r() < 0.3 ? 110 : 0); m.pop(); if (gal && r() < 0.3) board(m, any(), a, y + 0.5, W, h, z, lod, rust, 0); } }
  for (const o of up) { if (o.door || K.kind === 'glass' || r() > (K.kind === 'band' ? 0.5 : 0.16)) continue; const a = o.x0 + 0.1 + r() * Math.max(0, o.x1 - o.x0 - 1), y = o.y0 - 0.72, q = gal ? 0.05 : z - 0.05; /* cooler */ m.cast = lod ? 0 : 1; m.mat(L.PLAIN, [206, 204, 196]).box(a, y, q, a + 0.82, y + 0.56, q + 0.3, 63 - 32); if (!lod) { m.push().move(a + 0.3, y + 0.28, q + 0.303).rx(1.5708); m.mat(L.PLAIN, [44, 46, 48]).lathe(0, 0, 0, [0.21, 0, 0, 0.001], 12); m.pop(); m.mat(L.METAL, [120, 118, 112]); for (const x of [a + 0.1, a + 0.7]) m.box(x, y - 0.04, 0, x + 0.03, y, q + 0.32, 1 | 2 | 8 | 16); m.mat(L.PLAIN, [190, 188, 180]).rod(a + 0.78, y + 0.3, q + 0.05, a + 0.86, Math.min(o.y1, y + 1.4), 0.03, 0.02, 4); } }
  if (r() < 0.6) { const x = r() < 0.5 ? 0.12 : e.l - 0.12; m.cast = 0; m.mat(L.METAL, r() < 0.5 ? [150, 146, 140] : [96, 122, 128]).rod(x, H.y + H.h - 0.1, z - 0.06, x, H.y + 2.9, z - 0.06, 0.05, lod ? 4 : 7); }
  if (gal || K.kind === 'plain' || K.kind === 'ribbon') for (let f = 1; f < n; f++) for (let i = 0; i < c; i++) if (r() < 0.08) { const x = MARGIN + i * w + 0.3, W = 0.9 + r() * 0.7, y = gal ? Y(f) + 0.94 : Y(f) + 0.95, c1 = pick(r, [[140, 52, 44], [70, 92, 120], [186, 170, 140], [96, 116, 84]] as RGB[]), l = r() < 0.4 ? L.CARPET : L.QUILT; m.cast = 0; m.mat(l, l === L.CARPET ? [230, 200, 190] : c1).quad(x, y - 0.75, z + 0.03, x + W, y - 0.75, z + 0.03, x + W, y, z + 0.03, x, y, z + 0.03, 0, 0, W, 0.75); }
  if (!lod) for (let k = 0, q = 2 + r() * 3; k < q; k++) { /* wires from house to house */ const y = Y(1) - 0.05 + r() * 0.7, s = Math.max(3, Math.round(e.l / 3)), sag = 0.05 + r() * 0.16; m.mat(L.PLAIN, [26, 25, 25]); for (let i = 0; i < s; i++) { const A = i / s, B = (i + 1) / s, g = (t: number) => y - sag * Math.abs(Math.sin(t * s * 0.5 * Math.PI)); m.rod(e.l * A, g(A), z + 0.02, e.l * B, g(B), z + 0.02, 0.011, 3); } }
}
/** Edge of the roof towards the street. The low wall and its cap are drawn by house.ts. */
function rim(m: MB, H: House, P: Plan, K: Look, e: Edge, r: Rnd, lod: number, top: number, front: boolean) {
  const pa = top + 0.35 + H.s * 0.4 + 0.06, l = e.l; m.cast = lod ? 0 : 1; if (l < 4) return;
  if (K.rim === 'cornice') { m.mat(L.CONCRETE, K.trim).box(-0.1, top - 0.02, 0, l + 0.1, top + 0.14, 0.42, 1 | 2 | 4 | 8 | 16); if (lod < 2) { m.box(-0.05, top - 0.14, 0, l + 0.05, top - 0.02, 0.24, 1 | 2 | 8 | 16); if (!lod) for (let x = 0.3; x < l; x += 0.62) m.box(x - 0.07, top - 0.3, 0, x + 0.07, top - 0.14, 0.2, 1 | 2 | 8 | 16); } }
  else if (K.rim === 'rail') { m.mat(L.METAL, [120, 150, 158]); for (const y of lod === 2 ? [0.6] : [0.25, 0.6]) m.box(0.05, pa + y, -0.12, l - 0.05, pa + y + 0.04, -0.08, 4 | 16 | 32); if (lod < 2) for (let x = 0.08, d = lod ? 1.6 : 0.8; x < l; x += d) m.box(x, pa - 0.05, -0.12, x + 0.035, pa + 0.62, -0.085, 1 | 2 | 16 | 32); }
  else if (K.rim === 'sheet') { const c: RGB = pick(r, [[196, 200, 200], [120, 158, 176], [168, 118, 92], [150, 150, 144]] as RGB[]), y0 = pa + 0.18, y1 = top + 0.12, d = 0.85; m.mat(L.CORR, c).tq(-0.1, y1, d, l + 0.1, y1, d, l + 0.1, y0, -0.6, -0.1, y0, -0.6); if (lod < 2) { m.mat(L.CORR, c, 0.55).tq(l + 0.1, y1 - 0.012, d, -0.1, y1 - 0.012, d, -0.1, y0 - 0.012, -0.6, l + 0.1, y0 - 0.012, -0.6); m.mat(L.WOOD, [190, 170, 140]); if (!lod) for (let x = 0.4; x < l; x += 1.3) m.rod(x, top - 0.25, 0, x, y1 - 0.03, d - 0.08, 0.035, 5); m.mat(L.PLAIN, K.second).box(-0.1, y1 - 0.2, d - 0.02, l + 0.1, y1 + 0.01, d + 0.01, 1 | 2 | 8 | 16 | 32); } }
  else if (K.rim === 'board') { if (!front || l < 5) return; const W = Math.min(l - 1, 4.4 + r() * 3.4), h = W * 0.25, x = 0.5 + r() * (l - 1 - W), y = pa + 0.35, id = OFFICE0 + Math.floor(r() * OFFICES.length); board(m, id, x, y, W, h, 0.02, lod, [140, 138, 132], 170); m.mat(L.METAL, [120, 116, 110]); if (lod < 2) { m.quad(x + W, y, 0, x, y, 0, x, y + h, 0, x + W, y + h, 0); for (let i = 0; i <= 3; i++) { const q = x + 0.1 + ((W - 0.2) * i) / 3; m.rod(q, pa - 0.1, -0.08, q, y + h, -0.05, 0.03, 4); m.rod(q, y + h * 0.8, -0.05, q, top + 0.1, -1.1, 0.024, 4); } } }
  else if (K.rim === 'wave') { const s = lod === 2 ? 6 : 14, a = 0.7 + r() * 0.5, up = r() < 0.5, ph = r() * 2, Y = (t: number) => pa + a * (up ? 0.35 + 0.65 * Math.sin(Math.PI * t) : 0.6 + 0.4 * Math.sin(t * 5.2 + ph)); m.mat(L.PLAIN, K.tint); for (let i = 0; i < s; i++) { const t0 = i / s, t1 = (i + 1) / s, x0 = l * t0, x1 = l * t1, y0 = Y(t0), y1 = Y(t1), z = 0.12; m.quad(x0, top - 0.02, z, x1, top - 0.02, z, x1, y1, z, x0, y0, z); if (lod < 2) { m.quad(x1, top, -0.1, x0, top, -0.1, x0, y0, -0.1, x1, y1, -0.1); m.quad(x0, y0, z, x1, y1, z, x1, y1, -0.1, x0, y0, -0.1); } } if (lod < 2) { m.quad(0, top, -0.1, 0, top, 0.12, 0, Y(0), 0.12, 0, Y(0), -0.1); m.quad(l, top, 0.12, l, top, -0.1, l, Y(1), -0.1, l, Y(1), 0.12); } if (K.led) { m.cast = 0; m.mat(L.EMIT, K.led).glow = 150; for (let i = 0; i < s; i++) { const x0 = (l * i) / s, x1 = (l * (i + 1)) / s, y0 = Y(i / s), y1 = Y((i + 1) / s); m.quad(x0, y0 - 0.08, 0.13, x1, y1 - 0.08, 0.13, x1, y1 - 0.03, 0.13, x0, y0 - 0.03, 0.13); } m.glow = 0; } }
  else if (K.rim === 'bare') { /* another floor was meant to come */ const { n: c, w } = columns(e, { ...K, pitch: 3.4 }); for (let i = 0; i <= c; i++) { const x = Math.max(0.2, Math.min(l - 0.2, MARGIN + i * w)), h = 0.35 + r() * 1.5; m.mat(L.CONCRETE, [226, 220, 208]).box(x - 0.16, top, -0.42, x + 0.16, pa + h, -0.1, 63 - 8); if (!lod) { m.mat(L.METAL, [132, 88, 62]); for (const [a, b] of [[-0.11, -0.37], [0.11, -0.37], [0.11, -0.15], [-0.11, -0.15]]) m.rod(x + a, pa + h, b, x + a + (r() - 0.5) * 0.24, pa + h + 0.5 + r() * 0.5, b + (r() - 0.5) * 0.2, 0.011, 4); } if (i < c && r() < 0.35) m.mat(L.BRICK, [226, 214, 198]).box(x + 0.16, top, -0.34, x + w - 0.16, pa + 0.2 + r() * 1.1, -0.14, 63 - 8 - 3); } }
}
