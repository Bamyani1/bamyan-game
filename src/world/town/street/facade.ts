/** Upper floors of the blocks, flats and rows of shops of a big city: glass, bands of windows, balconies, coolers, roof edges. Boards and everything on the ground floor belong to the shops (street/arcade.ts).
 *  Kinds after the photographs in sangar/kabul (T08 glass blocks, T10 the older centre, T11 rows of shops). Which house gets which is a guess. */
import { L, hex, pick, rng, type MB, type RGB, type Rnd } from '../mb';
import { reveal, type Edge, type Op, type Plan } from '../house';
import type { House } from '../layout';
import { floorsOf, isTall, tone } from '../yards/hotel';
import { blockOf, blockOut } from './blocks';
type Kind = 'glass' | 'band' | 'bays' | 'gallery' | 'fins' | 'old' | 'ribbon' | 'plain';
type Rim = 'wave' | 'rail' | 'cornice' | 'sheet' | 'bare' | 'none';
interface Look {
  kind: Kind;
  rim: Rim;
  wall: number;
  tint: RGB;
  side: number;
  sideTint: RGB;
  second: RGB;
  trim: RGB;
  frame: RGB;
  glass: RGB;
  win: number;
  /** metres from window to window */ pitch: number;
  /** share of the balconies closed with glass */ glazed: number;
  led: RGB | null;
}
/** Houses drawn here: those with shops below, and flats and business blocks of two floors and more. */
export const dressed = (H: House) => !!H.t && H.k !== 'construction' && (!!H.shops?.length || (H.h > 5.8 && /^T(03|06|07|08|10|11)$/.test(H.t)));
const GLASS = [0x79b09a, 0x86b4d8, 0x9ab8c0, 0xaaa690, 0x6a9cc8].map(hex),
  PANEL = [0xc2a878, 0xcfd2d3, 0xd6c6a8, 0x9fb0ba, 0xb8b4aa].map(hex),
  SECOND = [0x6fb3ae, 0xcf9f4a, 0xb8694f, 0x8fae8c, 0x7f93a8, 0xd9d2bc, 0xa89f8f].map(hex),
  WOOD = [0x6b5138, 0x8a6a48, 0x3f6f78, 0xe2ded0, 0x4f6f55].map(hex),
  LEDS: RGB[] = [
    [70, 130, 255],
    [90, 255, 140],
    [255, 90, 80],
    [240, 240, 255],
  ],
  CONC: RGB = [222, 214, 200];
/** the first entry whose limit is above q */ const by = <T>(q: number, ...l: [number, T][]): T => (l.find((e) => q < e[0]) ?? l[l.length - 1])[1];
const looks = new WeakMap<House, Look>();
export function lookOf(H: House): Look {
  let k = looks.get(H);
  if (k) return k;
  const r = rng((H.s * 7.77 + 0.21) % 1),
    n = floors(H),
    q = r(),
    base = tone(H),
    block = H.t === 'T06',
    flats = /^T0[367]$/.test(H.t!);
  const kind: Kind = H.glass
    ? 'glass'
    : block
    ? 'gallery'
    : flats
      ? by<Kind>(q, [0.5, 'gallery'], [0.7, 'bays'], [0.86, 'old'], [1, 'plain'])
      : H.t === 'T08' && n > 2
        ? by<Kind>(q, [0.55, 'glass'], [1, 'band'])
        : n > 2
          ? by<Kind>(q, [0.24, 'bays'], [0.56, 'gallery'], [0.7, 'fins'], [0.84, 'old'], [0.92, 'band'], [1, 'glass'])
          : by<Kind>(q, [0.4, 'ribbon'], [0.62, 'bays'], [0.82, 'old'], [1, 'plain']);
  const e = r(),
    panel = kind === 'glass' || kind === 'band',
    rim: Rim = flats
      ? by<Rim>(e, [0.4, 'cornice'], [0.6, 'rail'], [1, 'none'])
      : panel
        ? by<Rim>(e, [0.4, 'wave'], [1, 'none'])
        : n < 3
          ? by<Rim>(e, [0.3, 'sheet'], [0.5, 'rail'], [0.7, 'bare'], [0.84, 'cornice'], [1, 'none'])
          : by<Rim>(e, [0.3, 'cornice'], [0.45, 'rail'], [0.65, 'bare'], [1, 'none']);
  const w = r(),
    wall = block ? L.CONCRETE : panel ? L.PLAIN : kind === 'plain' && w < 0.4 ? L.BRICK : w > 0.8 ? L.CONCRETE : L.PLASTER,
    sd = flats ? 1 : r(),
    side = block || (H.t === 'T08' && sd < 0.35) ? L.CONCRETE : sd < 0.35 ? L.BRICK : sd < 0.7 ? L.CONCRETE : L.PLASTER;
  const timber = kind === 'ribbon' || kind === 'old';
  k = {
    kind,
    rim,
    wall,
    tint: panel ? pick(r, PANEL) : wall === L.BRICK ? [194, 208, 210] : wall === L.CONCRETE ? [246, 240, 230] : base,
    side,
    sideTint: side === L.BRICK ? [188, 204, 206] : side === L.CONCRETE ? [240, 234, 224] : base,
    second: pick(r, SECOND),
    trim: r() < 0.5 ? [236, 230, 216] : [206, 198, 184],
    frame: timber || r() > 0.6 ? pick(r, WOOD) : [208, 210, 208],
    glass: pick(r, GLASS),
    win: kind === 'ribbon' || (kind === 'old' && r() < 0.7) ? L.WINWOOD : L.WINALU,
    pitch: kind === 'old' ? 2.1 + r() * 0.6 : kind === 'fins' ? 1.7 + r() * 0.6 : 3 + r() * 0.9,
    glazed: block ? 0.5 : flats ? 0.12 : 0.22,
    led: panel && r() < 0.6 ? pick(r, LEDS) : null,
  };
  if (H.pale) Object.assign(k, { wall: panel ? wall : L.PLASTER, side: L.PLASTER, tint: base, sideTint: base, second: k.trim });
  if (H.glass) Object.assign(k, { glass: hex(H.glass), tint: PANEL[3], side: L.PLAIN, sideTint: PANEL[3], led: null });
  looks.set(H, k);
  return k;
}
/** How far the front of the upper floors stands out from the wall, in metres: a board hangs before that. */
export const outOf = (H: House) => (blockOf(H) ? blockOut(blockOf(H)!) : !dressed(H) || floors(H) < 2 ? 0.05 : ({ gallery: 1.1, fins: 0.5 } as Record<string, number>)[lookOf(H).kind] ?? 0.17);
const floors = (H: House) => (isTall(H) ? floorsOf(H) : H.h > 5 ? 2 : 1),
  MARGIN = 0.45;
const columns = (e: Edge, pitch: number) => {
  const n = Math.max(1, Math.round((e.l - 2 * MARGIN) / pitch));
  return { c: n, w: (e.l - 2 * MARGIN) / n };
};
/** Openings of the floors above the first one of one wall. panes: window lights side by side; facade() fills them. */
export function openings(H: House, e: Edge, no: number): Op[] {
  const K = lookOf(H),
    n = floors(H),
    fh = H.h / n,
    r = rng((H.s * 5.31 + no * 0.173) % 1),
    o: Op[] = [],
    top = H.y + H.h - 0.3;
  if (e.l < 2.6) return o;
  const { c, w } = columns(e, K.pitch),
    lit = (p: number) => (r() < p ? 110 + r() * 145 : 0),
    put = (x0: number, x1: number, y0: number, y1: number, panes: number, l: number, door = false) =>
      o.push({ x0, x1, y0, y1: Math.min(y1, top), t: 'o', lit: l, panes, door });
  for (let f = 1; f < n; f++) {
    const y = H.y + fh * f,
      low = f === 1;
    if (K.kind === 'glass' || K.kind === 'band') {
      const all = K.kind === 'glass',
        m = all ? 0.5 : 0.75;
      put(m, e.l - m, y + (low ? 0.95 : all ? 0.22 : 1), y + fh - (all ? 0.02 : 0.12), Math.max(2, Math.round((e.l - 2 * m) / 1.18)), 150 + r() * 100);
      continue;
    }
    if (K.kind === 'ribbon') {
      put(0.35, e.l - 0.35, y + 0.95, y + fh - 0.42, Math.max(3, Math.round((e.l - 0.7) / 0.78)), lit(0.6));
      continue;
    }
    for (let i = 0; i < c; i++) {
      const x = MARGIN + i * w,
        m = x + w / 2,
        a = low ? 1.05 : 0.9;
      if (K.kind === 'plain' && r() < 0.22) continue;
      if (K.kind === 'bays') put(x + 0.2, x + w - 0.2, y + a, y + fh - 0.45, Math.max(2, Math.round((w - 0.4) / 0.85)), lit(0.5));
      else if (K.kind === 'gallery') {
        const s = i % 2 ? 1 : -1,
          d = m + s * w * 0.27,
          b = m - s * w * 0.17;
        put(d - 0.42, d + 0.42, y + 0.06, y + 2.2, 1, lit(0.4), true);
        put(b - w * 0.23, b + w * 0.23, y + 0.95, y + 2.2, 2, lit(0.5));
      } else if (K.kind === 'fins') put(x + 0.12, x + w - 0.12, y + (low ? 1.05 : 0.75), y + fh - 0.3, 2, lit(0.5));
      else if (K.kind === 'old') put(m - Math.min(0.62, w * 0.28), m + Math.min(0.62, w * 0.28), y + a, y + fh - 0.5, 2, lit(0.45));
      else put(m - 0.8, m + 0.8, y + a, y + a + 1.35, 2, lit(0.45));
    }
  }
  return o;
}
/** Window lights in one opening: one face with the picture repeated, close by with real bars. */
function panes(m: MB, o: Op, K: Look, z: number, lod: number) {
  const n = o.panes!,
    { x0, x1, y0, y1 } = o,
    was = m.cast,
    glass = K.kind === 'glass' || K.kind === 'band',
    rows = Math.max(1, Math.round((y1 - y0) / 1.7));
  m.cast = lod === 2 ? 0 : 2;
  m.glow = o.lit;
  if (o.door) m.mat(L.WINALU, K.frame).face(x0, y0, x1, y1, z, 0, 0, 0.5, 1);
  else if (glass) m.mat(L.GLASS, K.glass).face(x0, y0, x1, y1, z, 0, 0, n, rows);
  else m.mat(K.win, K.frame).face(x0, y0, x1, y1, z, 0, 0, n / 2, 1);
  m.glow = 0;
  m.cast = 0;
  if (!lod) {
    const f = glass ? 0.03 : 0.028,
      d = z + (glass ? 0.06 : 0.05);
    m.mat(glass ? L.METAL : L.PLAIN, glass ? [196, 198, 196] : K.frame, 0.95);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      m.box(Math.max(x0, x - f), y0, z, Math.min(x1, x + f), y1, d, 1 | 2 | 16);
    }
    for (const y of [y0 + f, y1 - f, ...(glass && rows > 1 ? [y0 + (y1 - y0) / rows] : [])]) m.box(x0, y - f, z, x1, y + f, d, 4 | 8 | 16);
    if (glass)
      for (let i = 0; i < n; i++)
        if ((o.lit * 7.13 + i * 0.381) % 1 < 0.09) {
          /* a light stands open */ const a = x0 + ((x1 - x0) * i) / n + 0.05,
            b = a + (x1 - x0) / n - 0.1,
            t = y1 - 0.05,
            h = 0.62;
          m.mat(L.GLASS, K.glass).quad(a, t - h * 0.93, z + 0.3, b, t - h * 0.93, z + 0.3, b, t, z + 0.07, a, t, z + 0.07, i, 0, i + 1, 1);
        }
  }
  m.cast = was;
}
export function facade(m: MB, H: House, P: Plan, lod: number) {
  const K = lookOf(H),
    n = floors(H),
    fh = H.h / n,
    seed = m.seed;
  m.seed = (H.s * 255) | 1;
  P.edges.forEach((e, no) => {
    if (!e.s) return;
    m.weather();
    m.frame(e.x, 0, e.z, e.ax, e.az);
    const r = rng((H.s * 9.13 + no * 0.311) % 1),
      G: Grid = { n, fh, ...columns(e, K.pitch) },
      deep = K.kind === 'fins' ? 0.26 : K.kind === 'glass' || K.kind === 'band' ? 0.07 : 0.16,
      up = e.ops.filter((o) => o.panes);
    if (lod === 2) distant(m, H, P, K, e, r, G, up);
    else {
      for (const o of up) {
        if (!lod) {
          m.cast = 0;
          m.mat(K.wall, K.tint, 0.93);
          reveal(m, o, deep, () => 0);
        }
        panes(m, o, K, lod ? 0.04 : -deep, lod);
      }
      if (n > 1) {
        body(m, H, K, e, r, lod, G);
        things(m, H, K, e, r, lod, G, up);
      }
    }
    rim(m, H, K, e, r, lod);
  });
  m.seed = seed;
  m.glow = 0;
  m.cast = 2;
  m.world();
}
interface Grid {
  n: number;
  fh: number;
  c: number;
  w: number;
}
/** From afar: rows of glass as one strip each, other windows as a picture on the wall, balconies as their front. */
function distant(m: MB, H: House, P: Plan, K: Look, e: Edge, r: Rnd, { n, fh, c }: Grid, up: Op[]) {
  const y1 = H.y + fh,
    top = H.y + H.h;
  m.cast = 2;
  if (n < 2) return;
  if (K.kind === 'glass' || K.kind === 'band' || K.kind === 'ribbon') {
    m.mat(K.wall, K.tint).tq(0, y1, 0, e.l, y1, 0, e.l, top, 0, 0, top, 0);
    for (const o of up) panes(m, o, K, 0.06, 2);
    return;
  }
  m.mat(L.FACADE, K.tint).quad(0, y1, 0, e.l, y1, 0, e.l, top, 0, 0, top, 0, 0, 0, K.kind === 'old' || K.kind === 'fins' ? c : c * 1.5, n - 1);
  if (K.kind !== 'gallery') return;
  const solid = r() < (H.t === 'T06' ? 1 : 0.6);
  m.cast = 0;
  for (let f = 1; f < n; f++) {
    m.mat(solid ? K.wall : L.CONCRETE, solid ? (r() < 0.25 ? K.second : K.tint) : CONC);
    m.box(0.1, H.y + fh * f - 0.14, 0, e.l - 0.1, H.y + fh * f + (solid ? 0.92 : 0.1), 1.1, 1 | 2 | 8 | 16);
  }
}
/** What stands out from the wall: bands, piers, slabs, balconies. */
function body(m: MB, H: House, K: Look, e: Edge, r: Rnd, lod: number, { n, fh, c, w }: Grid) {
  const Y = (f: number) => H.y + fh * f,
    top = H.y + H.h,
    y1 = Y(1),
    X = (i: number) => MARGIN + i * w,
    band = (f: number, a: number, b: number, z: number, t: RGB) => m.mat(L.CONCRETE, t).box(-0.04, Y(f) + a, 0, e.l + 0.04, Y(f) + b, z, lod ? 4 | 16 : 31),
    pier = (x: number, wd: number, z: number, t: RGB, l: number = L.CONCRETE) => m.mat(l, t).box(x - wd / 2, y1, 0, x + wd / 2, top, z, 1 | 2 | 16);
  m.cast = lod ? 0 : 1;
  if (K.kind === 'glass' || K.kind === 'band') {
    for (const x of [0.22, e.l - 0.22]) pier(x, 0.5, 0.16, K.tint, L.PLAIN);
    if (e.l > 14) for (let i = 1, k = Math.round(e.l / 8); i < k; i++) pier((e.l * i) / k, 0.34, 0.14, K.tint, L.PLAIN);
    m.mat(L.PLAIN, K.tint, 0.9);
    for (let f = 1; f <= n; f++) m.box(0, Y(f) - 0.08, 0, e.l, Y(f) + 0.1, 0.1, 4 | 8 | 16);
    m.cast = 0;
    if (!lod) {
      /* joints of the panels under the windows */ m.mat(L.PLAIN, K.tint, 0.5);
      for (let f = 1; f < n; f++) {
        const h = f === 1 ? 0.92 : K.kind === 'band' ? 0.97 : 0;
        if (h) for (let x = 0.75; x < e.l - 0.5; x += 1.18) m.box(x - 0.006, Y(f) + 0.1, 0, x + 0.006, Y(f) + h, 0.004, 16);
      }
    }
    if (K.led) {
      m.mat(L.EMIT, K.led).glow = 150;
      for (const x of [0.22, e.l - 0.22]) m.box(x - 0.025, y1 + 0.2, 0.16, x + 0.025, top, 0.185, 1 | 2 | 16);
      m.glow = 0;
    }
    return;
  }
  if (K.kind === 'bays') {
    for (let f = 1; f <= n; f++) band(f, f === n ? -0.28 : -0.1, 0.1, 0.12, K.trim);
    for (let i = 0; i <= c; i++) pier(X(i), 0.32, 0.09, K.trim);
    m.cast = 0;
    m.mat(L.PLASTER, K.second);
    for (let f = 1; f < n; f++) {
      const a = Y(f) + 0.1,
        b = Y(f) + (f === 1 ? 1.03 : 0.88);
      m.tq(MARGIN, a, 0.02, e.l - MARGIN, a, 0.02, e.l - MARGIN, b, 0.02, MARGIN, b, 0.02);
    }
  } else if (K.kind === 'fins') {
    for (let f = 1; f <= n; f++) band(f, -0.12, 0.08, 0.5, K.trim);
    for (let i = 0; i <= c; i++) pier(X(i), 0.16, 0.44, K.trim);
  } else if (K.kind === 'old') {
    for (let i = 0; i <= c; i += 2) pier(X(i), 0.34, 0.1, K.trim, K.wall);
    for (let f = 1; f < n; f++) band(f, -0.08, 0.14, 0.14, K.trim);
    if (!lod) {
      m.mat(L.CONCRETE, K.trim);
      for (const o of e.ops)
        if (o.panes) {
          m.box(o.x0 - 0.14, o.y1, 0, o.x1 + 0.14, o.y1 + 0.13, 0.16, 31);
          m.box(o.x0 - 0.1, o.y0 - 0.09, 0, o.x1 + 0.1, o.y0, 0.12, 1 | 2 | 4 | 16);
        }
    }
  } else if (K.kind === 'gallery') balconies(m, H, K, e, r, lod, { n, fh, c, w });
  else for (let f = 1; f < n; f++) band(f, -0.1, 0.06, 0.08, K.trim);
}
function balconies(m: MB, H: House, K: Look, e: Edge, r: Rnd, lod: number, { n, fh, c, w }: Grid) {
  const D = 1.1,
    top = H.y + H.h,
    a0 = 0.1,
    a1 = e.l - 0.1,
    solid = r() < (H.t === 'T06' ? 1 : 0.6);
  for (let f = 1; f < n; f++) {
    const y = H.y + fh * f;
    m.cast = lod ? 0 : 2;
    m.mat(L.CONCRETE, CONC).box(a0, y - 0.14, 0, a1, y + 0.04, D, 31);
    m.cast = lod ? 0 : 1;
    if (solid) m.mat(K.wall, r() < 0.25 ? K.second : K.tint).box(a0, y + 0.04, D - 0.1, a1, y + 0.92, D, 1 | 2 | 4 | 16 | 32);
    else {
      m.mat(L.METAL, [92, 104, 106]).box(a0, y + 0.9, D - 0.06, a1, y + 0.95, D, 4 | 16 | 32);
      m.cast = 0;
      if (!lod) m.box(a0, y + 0.12, D - 0.05, a1, y + 0.16, D - 0.01, 16 | 32);
      const k = Math.max(1, Math.round((a1 - a0) / 0.16));
      for (let i = 0; i <= k; i++) {
        const q = i % 8 === 0 || i === k ? 3 : i % 4 === 0 ? 2 : i % 2 === 0 ? 1 : 0;
        if (lod ? q > 1 : true) m.bar(a0 + 0.02 + ((a1 - a0 - 0.04) * i) / k, y + 0.04, y + 0.9, D - 0.03, 0.013, q);
      }
    }
    m.cast = lod ? 0 : 1;
    m.mat(K.wall, K.tint, 0.95);
    for (let i = 0; i <= c; i++)
      if (i === c || i % 2 === 0) {
        const x = Math.max(0.17, Math.min(e.l - 0.17, MARGIN + i * w));
        m.box(x - 0.07, y + 0.04, 0, x + 0.07, Math.min(top, y + fh - 0.14), D - 0.1, 1 | 2 | 16);
      }
    for (let i = 0; i < c; i++)
      if (r() < K.glazed) {
        /* some have closed their balcony with glass */ const a = MARGIN + i * w + 0.08,
          o: Op = { x0: a, x1: a + w - 0.16, y0: y + 0.92, y1: Math.min(top - 0.06, y + fh - 0.14), t: 'o', lit: r() < 0.4 ? 150 : 0, panes: Math.max(2, Math.round(w / 0.8)) };
        panes(m, o, { ...K, kind: 'plain', win: L.WINALU, frame: r() < 0.5 ? K.frame : [214, 214, 208] }, D - 0.04, lod);
        m.cast = lod ? 0 : 1;
      }
  }
}
/** A company's board hangs under this window. */
const named = (H: House, e: Edge, o: Op) => o.y0 < H.y + 5.5 && !!H.shops?.some((s) => s.bays.some((u) => u.biz?.brand && Math.abs((u.x - e.x) * e.az - (u.z - e.z) * e.ax) < 0.1 && (u.x - e.x) * e.ax + (u.z - e.z) * e.az < o.x1 && (u.x - e.x) * e.ax + (u.z - e.z) * e.az + u.w > o.x0));
/** Coolers under the windows, a rain pipe, washing. */
function things(m: MB, H: House, K: Look, e: Edge, r: Rnd, lod: number, { n, fh, c, w }: Grid, up: Op[]) {
  const gal = K.kind === 'gallery',
    z = outOf(H);
  for (const o of up) {
    if (o.door || K.kind === 'glass' || r() > (K.kind === 'band' ? 0.4 : 0.16) || named(H, e, o)) continue;
    const a = o.x0 + 0.1 + r() * Math.max(0, o.x1 - o.x0 - 1),
      y = o.y0 - 0.72,
      q = gal ? 0.05 : z - 0.05;
    m.cast = lod ? 0 : 1;
    m.mat(L.PLAIN, [206, 204, 196]).box(a, y, q, a + 0.82, y + 0.56, q + 0.3, 31);
    if (lod) continue;
    m.push()
      .move(a + 0.3, y + 0.28, q + 0.303)
      .rx(1.5708);
    m.mat(L.PLAIN, [44, 46, 48]).lathe(0, 0, 0, [0.21, 0, 0, 0.001], 12);
    m.pop();
    m.mat(L.METAL, [120, 118, 112]);
    for (const x of [a + 0.1, a + 0.7]) m.box(x, y - 0.04, 0, x + 0.03, y, q + 0.32, 1 | 2 | 8 | 16);
  }
  m.cast = 0;
  if (!lod && r() < 0.6) {
    const x = r() < 0.5 ? 0.12 : e.l - 0.12;
    m.mat(L.METAL, r() < 0.5 ? [150, 146, 140] : [96, 122, 128]).rod(x, H.y + H.h - 0.1, 0.11, x, H.y + 2.9, 0.11, 0.05, 7);
  }
  if (lod || !(gal || K.kind === 'plain' || K.kind === 'ribbon')) return;
  for (let f = 1; f < n; f++)
    for (let i = 0; i < c; i++)
      if (r() < 0.08) {
        const x = MARGIN + i * w + 0.3,
          W = 0.9 + r() * 0.7,
          y = H.y + fh * f + 0.95,
          rug = r() < 0.4,
          t = pick(r, [
            [140, 52, 44],
            [70, 92, 120],
            [186, 170, 140],
            [96, 116, 84],
          ] as RGB[]);
        m.mat(rug ? L.CARPET : L.QUILT, rug ? [230, 200, 190] : t).quad(x, y - 0.75, z + 0.03, x + W, y - 0.75, z + 0.03, x + W, y, z + 0.03, x, y, z + 0.03, 0, 0, W, 0.75);
      }
}
/** Edge of the roof towards the street. The low wall and its cap are drawn by house.ts. */
function rim(m: MB, H: House, K: Look, e: Edge, r: Rnd, lod: number) {
  const top = H.y + H.h,
    pa = top + 0.35 + H.s * 0.4 + 0.06,
    l = e.l;
  m.cast = lod ? 0 : 1;
  if (l < 4) return;
  if (K.rim === 'cornice') {
    m.mat(L.CONCRETE, K.trim).box(-0.1, top - 0.02, 0, l + 0.1, top + 0.14, 0.42, lod > 1 ? 8 | 16 : 31);
    if (lod) return;
    m.box(-0.05, top - 0.14, 0, l + 0.05, top - 0.02, 0.24, 1 | 2 | 8 | 16);
    for (let x = 0.3; x < l; x += 0.62) m.box(x - 0.07, top - 0.3, 0, x + 0.07, top - 0.14, 0.2, 1 | 2 | 8 | 16);
  } else if (K.rim === 'rail') {
    if (lod > 1) return;
    m.mat(L.METAL, [120, 150, 158]);
    for (const y of [0.25, 0.6]) m.box(0.05, pa + y, -0.12, l - 0.05, pa + y + 0.04, -0.08, 4 | 16 | 32);
    for (let x = 0.08, i = 0; x < l; x += 0.8, i++) if (!lod || i % 2 === 0) m.bar(x + 0.02, pa - 0.05, pa + 0.62, -0.1, 0.018, i % 2 ? 1 : 3);
  } else if (K.rim === 'sheet') {
    const c = pick(r, [
        [196, 200, 200],
        [120, 158, 176],
        [168, 118, 92],
        [150, 150, 144],
      ] as RGB[]),
      y0 = pa + 0.18,
      y1 = top + 0.12,
      d = 0.85;
    m.mat(L.CORR, c).tq(-0.1, y1, d, l + 0.1, y1, d, l + 0.1, y0, -0.6, -0.1, y0, -0.6);
    if (lod > 1) return;
    m.mat(L.CORR, c, 0.55).tq(l + 0.1, y1 - 0.012, d, -0.1, y1 - 0.012, d, -0.1, y0 - 0.012, -0.6, l + 0.1, y0 - 0.012, -0.6);
    m.mat(L.WOOD, [190, 170, 140]);
    if (!lod) for (let x = 0.4; x < l; x += 1.3) m.rod(x, top - 0.25, 0, x, y1 - 0.03, d - 0.08, 0.035, 5);
    m.mat(L.PLAIN, K.second).box(-0.1, y1 - 0.2, d - 0.02, l + 0.1, y1 + 0.01, d + 0.01, 1 | 2 | 8 | 16 | 32);
  } else if (K.rim === 'wave') {
    const s = lod === 2 ? 6 : 14,
      a = 0.7 + r() * 0.5,
      up = r() < 0.5,
      ph = r() * 2,
      Y = (t: number) => pa + a * (up ? 0.35 + 0.65 * Math.sin(Math.PI * t) : 0.6 + 0.4 * Math.sin(t * 5.2 + ph)),
      z = 0.12;
    m.mat(L.PLAIN, K.tint);
    for (let i = 0; i < s; i++) {
      const x0 = (l * i) / s,
        x1 = (l * (i + 1)) / s,
        y0 = Y(i / s),
        y1 = Y((i + 1) / s);
      m.quad(x0, top - 0.02, z, x1, top - 0.02, z, x1, y1, z, x0, y0, z);
      m.quad(x1, top, -0.1, x0, top, -0.1, x0, y0, -0.1, x1, y1, -0.1);
      if (lod < 2) m.quad(x0, y0, z, x1, y1, z, x1, y1, -0.1, x0, y0, -0.1);
    }
    if (lod > 1) return;
    m.quad(0, top, -0.1, 0, top, z, 0, Y(0), z, 0, Y(0), -0.1);
    m.quad(l, top, z, l, top, -0.1, l, Y(1), -0.1, l, Y(1), z);
    if (!K.led) return;
    m.cast = 0;
    m.mat(L.EMIT, K.led).glow = 150;
    for (let i = 0; i < s; i++) {
      const y0 = Y(i / s),
        y1 = Y((i + 1) / s);
      m.quad((l * i) / s, y0 - 0.08, 0.13, (l * (i + 1)) / s, y1 - 0.08, 0.13, (l * (i + 1)) / s, y1 - 0.03, 0.13, (l * i) / s, y0 - 0.03, 0.13);
    }
    m.glow = 0;
  } else if (K.rim === 'bare' && lod < 2) {
    /* another floor was meant to come */ const { c, w } = columns(e, 3.4);
    for (let i = 0; i <= c; i++) {
      const x = Math.max(0.2, Math.min(l - 0.2, MARGIN + i * w)),
        h = 0.35 + r() * 1.5;
      m.mat(L.CONCRETE, [226, 220, 208]).box(x - 0.16, top, -0.42, x + 0.16, pa + h, -0.1, 63 - 8);
      const rods = [0, 1, 2, 3].map(() => [r(), r(), r()]);
      if (!lod) {
        m.mat(L.METAL, [132, 88, 62]);
        rods.forEach(([a, b, d], j) => {
          const u = x + (j === 1 || j === 2 ? 0.11 : -0.11),
            v = j > 1 ? -0.15 : -0.37;
          m.rod(u, pa + h, v, u + (a - 0.5) * 0.24, pa + h + 0.5 + b * 0.5, v + (d - 0.5) * 0.2, 0.011, 4);
        });
      }
      if (i < c && r() < 0.35) m.mat(L.BRICK, [218, 212, 208]).box(x + 0.16, top, -0.34, x + w - 0.16, pa + 0.2 + r() * 1.1, -0.14, 4 | 16 | 32);
    }
  }
}
