/** Long public houses of a big city: universities, schools, ministries, offices, hospitals and halls, on all sides of the house. What the others get is in facade.ts.
 *  After photographs: schools by Article 25, the ministries and the Pashtany bank at Pashtunistan square, the Polytechnic (calogero.us, 2007). Which house has which form is a guess by kind, floors and length. */
import { L, hex, pick, rng, type MB, type RGB, type Rnd } from '../mb';
import { reveal, type Edge, type Op, type Plan } from '../house';
import { inPoly, type House, type Town } from '../layout';
import { floorsOf, isTall, tone } from '../yards/hotel';
import { hipped } from '../yards/cover';
import { here } from '../../../city';
type Sort = 'slab' | 'frame' | 'school' | 'office' | 'low' | 'hall';
interface Look {
  sort: Sort;
  wall: number;
  tint: RGB;
  trim: RGB;
  /** wall between two rows of windows */ second: RGB | null;
  plinth: RGB;
  frame: RGB;
  win: number;
  /** end walls of bare brick */ gable: RGB | null;
  /** metres from window to window */ pitch: number;
  /** sill and head of a window, as a part of the floor */ sill: number;
  head: number;
  /** width and depth of the piers */ pier: [number, number] | null;
  /** height and depth of the bands on the floors */ band: [number, number] | null;
  /** height and depth of the roof edge */ eave: [number, number];
  /** share of the rooms with light in the evening */ lit: number;
}
/** Windows of one wall: columns, their width, those with a door or a stair, the first floor that shows. */
export interface Bays {
  c: number;
  w: number;
  ent: number[];
  f0: number;
  /** end wall with one window to a floor */ gable: boolean;
  /** faces the same way as the front */ front: boolean;
}
/* Kabul alone has commerce: Herat's houses have kinds too and stay as they are */ const M = 0.45,
  /** brightest first: render is painted in pale colours */ RENDER = [0xeeebe2, 0xdfe0dc, 0xefe3c6, 0xeddcaa, 0xd8d7d0, 0xebd8be, 0xd3dcd9].map(hex),
  SECOND = [0xa3b4bb, 0xcbb07c, 0xb0bba4, 0xbab2a2, 0xcf9f82].map(hex),
  PLINTH = [0x8a8680, 0x7d5148, 0x9a9488, 0x70777c, 0x8f7a66].map(hex),
  FRAME = [0x2f6f78, 0x3f7fae, 0xe8e8e2, 0x6b4a34, 0xe8e8e2, 0xb4b8b8].map(hex),
  WHITE: RGB = [238, 236, 229],
  GREY: RGB = [208, 206, 200];
/** Width of a window: half a bay, as the picture of the far form has it. */ const glassOf = (w: number) => Math.min(w / 2, 3);
const stories = (H: House) => (isTall(H) ? floorsOf(H) : H.h > 5 ? 2 : 1);
const longest = (H: House) => {
  let l = 0;
  for (let i = 0, n = H.p.length; i < n; i += 2) l = Math.max(l, Math.hypot(H.p[(i + 2) % n] - H.p[i], H.p[(i + 3) % n] - H.p[i + 1]));
  return l;
};
const known = new WeakMap<House, Look | 0>();
/** null: no such house */
export function blockOf(H: House): Look | null {
  let k = known.get(H);
  if (k === undefined) known.set(H, (k = make(H) ?? 0));
  return k || null;
}
function make(H: House): Look | null {
  if (!here?.commerce || !H.t || H.glass || H.part || H.k === 'construction' || H.k === 'ruined' || H.k === 'mosque' || H.k === 'mud') return null;
  const own = /^T1[24]$/.test(H.t),
    far = longest(H);
  if (!own && (H.shops?.length || !isTall(H) || !(H.t === 'T07' || (/^T0[23]$/.test(H.t) && far > 30)))) return null;
  const r = rng((H.s * 3.91 + 0.37) % 1),
    n = stories(H),
    q = r(),
    /* houses of one ground were built together */ near = (Math.floor((H.cx + 512) / 341) * 0.37 + Math.floor((H.cz + 512) / 341) * 0.61 + 0.1) % 1;
  const sort: Sort =
    H.t === 'T14' && H.h < 9.5
      ? 'hall'
      : H.t === 'T14'
        ? 'frame'
        : H.t !== 'T12'
          ? q < 0.5 ? 'office' : q < 0.8 ? 'frame' : 'slab'
          : n === 1
            ? 'low'
            : n === 2
              ? q < 0.75 ? 'school' : 'office'
              : n === 3 && far < 60
                ? near < 0.4 ? 'slab' : q < 0.6 ? 'school' : 'office'
                : near < 0.45 ? 'slab' : q < 0.5 ? 'office' : 'frame';
  const b = r(),
    brick = (sort === 'school' && b < 0.4) || (sort === 'low' && b < 0.15) || (sort === 'hall' && b < 0.35),
    buff = sort !== 'hall' || b < 0.12,
    tint = H.pale ? tone(H) : RENDER[Math.floor(r() * (sort === 'hall' ? 5 : RENDER.length))],
    c = pick(r, SECOND);
  return {
    sort,
    wall: brick && !H.pale ? (buff ? L.BUFF : L.BRICK) : sort === 'hall' && b > 0.85 ? L.CONCRETE : L.PLASTER,
    tint: brick && !H.pale ? (buff ? [232, 224, 208] : [188, 204, 206]) : tint,
    trim: sort === 'hall' ? GREY : brick || sort === 'frame' || r() < 0.6 ? WHITE : GREY,
    second: sort === 'slab' || sort === 'frame' || (sort === 'school' && !brick && r() < 0.6) ? c : null,
    plinth: pick(r, PLINTH),
    frame: pick(r, FRAME),
    win: L.WINALU,
    gable: (sort === 'slab' && near < 0.7) || (sort === 'frame' && r() < 0.5) ? [222, 214, 212] : null,
    pitch: { slab: 3.8, frame: 3.9, school: 3.3, office: 3.7, low: 3.2, hall: 5 }[sort] + r() * 0.25,
    sill: sort === 'low' ? 0.28 : 0.27,
    head: sort === 'low' ? 0.74 : 0.77,
    pier: { slab: [0.42, 0.24], frame: [0.3, 0.26], school: null, office: null, low: null, hall: [0.42, 0.16] }[sort] as Look['pier'],
    band: { slab: null, frame: [0.3, 0.34], school: [0.34, 0.06], office: [0.2, 0.1], low: null, hall: null }[sort] as Look['band'],
    eave: { slab: [0.3, 0.38], frame: [0.3, 0.42], school: [0.16, 0.5], office: [0.24, 0.42], low: [0.14, 0.42], hall: [0.1, 0.3] }[sort] as [number, number],
    lit: H.t === 'T12' ? 0.1 : sort === 'hall' ? 0.05 : 0.22,
  };
}
/** How far its front stands out: a board hangs before that. */
export const blockOut = (K: Look) => Math.max(0.07, K.pier?.[1] ?? 0, K.band?.[1] ?? 0);
const at = (e: Edge, x: number, z: number): [number, number] => [e.x + e.ax * x - e.az * z, e.z + e.az * x + e.ax * z];
/** Openings of one wall, all floors. over: roof of the house before it; row: its ground floor belongs to shops. Doors stand every 30 to 40 m on the long sides, where there is room. */
export function blockWall(H: House, T: Town, K: Look, E: Edge[], i: number, over: number, row: boolean): Op[] {
  const e = E[i],
    { g, l } = e,
    n = K.sort === 'hall' ? 1 : stories(H),
    fh = H.h / n,
    top = H.y + H.h,
    main = i === H.fe,
    front = -e.az * H.fx + e.ax * H.fz > 0.8,
    most = Math.max(...E.map((q) => q.l)),
    side = l > most * 0.55,
    r = rng((H.s * 5.31 + i * 0.173) % 1),
    o: Op[] = [],
    hall = K.sort === 'hall',
    gable = !main && !side && !row && l > 8 && l < 21 && l < most * 0.5 && n > 1 && (K.sort === 'slab' || K.sort === 'frame') && e.t0 > 0.3 && e.t1 > 0.3;
  let k = row || gable || over > H.y ? 0 : main ? Math.max(1, Math.round(l / 38)) : side && l > 26 ? Math.max(1, Math.round(l / 38)) : 0;
  const span = l - 2 * M;
  let c = gable ? 1 : Math.max(1, Math.round(span / K.pitch));
  if (k > 1 || (k && l > 16)) c = k * (2 * Math.round((span / K.pitch / k - 1) / 2) + 1);
  const w = span / c,
    ent = Array.from({ length: k }, (_, j) => Math.floor(((j + 0.5) * c) / k));
  e.s = true;
  e.b = { c, w, ent, gable, front, f0: row ? 1 : over > H.y ? Math.min(n, Math.ceil((over - H.y) / fh)) : 0 };
  const lit = () => (r() < K.lit ? 110 + r() * 145 : 0),
    first = ent[k >> 1],
    y0 = Math.max(H.y, g + 0.05),
    tall = Math.min(hall ? 2.1 : 2.4, top - y0 - 0.4),
    room = (x: number) => y0 - T.height(...at(e, x, 1)) < 0.8 && [1.2, 2.8].every((z) => T.houseAt(...at(e, x, z)) < 0 && T.edge(...at(e, x, z)).d > 0.3);
  for (const j of [...ent].sort((a, b) => (a === first ? -1 : b === first ? 1 : 0))) {
    const x = M + (j + 0.5) * w,
      must = main && j === first;
    let shut = false;
    if (!hall || l < 7) {
      const d = Math.min(hall ? 2.2 : 1.7, w - 0.5, l - 0.9) / 2;
      if (must || room(x)) {
        o.push({ x0: x - d, x1: x + d, y0, y1: y0 + tall, t: 'd', lit: 0 });
        /* glass on both sides; before the main door of a tall house hotel.ts draws it */ const z = w / 2 - 0.36;
        if (n > 1 && z - d > 0.5 && !(must && isTall(H))) for (const q of [-1, 1]) o.push({ x0: q < 0 ? x - z : x + d + 0.12, x1: q < 0 ? x - d - 0.12 : x + z, y0: y0 + 0.38, y1: y0 + tall, t: 'o', lit: 0, panes: 1, win: L.GLASS });
      } else shut = true;
    } else if (must || room(x)) {
      /* a gate for lorries and a small door beside it */ const d = Math.min(3.6, w - 0.7) / 2,
        s = j + 1 < c ? x + w - 0.9 : x - w + 0.9;
      if (must) o.push({ x0: s - 0.5, x1: s + 0.5, y0, y1: y0 + tall, t: 'd', lit: 0 });
      o.push({ x0: x - d, x1: x + d, y0: y0 + 0.34, y1: Math.min(y0 + 3.8, top - 0.5), t: 'o', lit: 0, panes: 2, win: L.DOORMETAL, door: true });
    }
    if (n > 1 && !hall) {
      const d = Math.min(w * 0.64, 2.6) / 2;
      o.push({ x0: x - d, x1: x + d, y0: shut ? y0 + 1 : H.y + fh + 0.3, y1: top - 0.45, t: 'o', lit: r() < 0.6 ? 150 : 0, panes: 3, win: L.GLASS });
    }
  }
  if (hall && l < 8 && !main && H.h < 5) return o;
  for (let f = e.b.f0; f < n; f++)
    for (let j = 0; j < c; j++) {
      const p = lit();
      if (ent.includes(j)) continue;
      const x = M + (j + 0.5) * w,
        d = glassOf(w) / 2,
        b = hall ? top - 0.62 : H.y + fh * (f + K.head),
        a = hall ? Math.max(H.y + 1.5, b - 0.95) : H.y + fh * (f + K.sill);
      if (a < g + 0.35 || o.some((q) => q.t === 'd' && q.x1 > x - d - 0.15 && q.x0 < x + d + 0.15 && q.y1 > a - 0.1)) continue;
      o.push({ x0: x - d, x1: x + d, y0: a, y1: b, t: 'o', lit: p, panes: hall ? 4 : d > 0.9 ? 3 : 2 });
    }
  return o;
}
/** Glass, close by with its bars, and a steel gate the same way. */
function pane(m: MB, K: Look, o: Op, z: number, lod: number) {
  const { x0, x1, y0, y1 } = o,
    n = o.panes!,
    glass = o.win === L.GLASS,
    rows = glass ? Math.max(2, Math.round((y1 - y0) / 1.5)) : 1,
    c: RGB = o.door ? GREY : glass ? [200, 202, 200] : K.frame;
  m.cast = lod === 2 ? 0 : 2;
  m.glow = o.lit;
  if (glass) m.mat(L.GLASS, GLASSY).face(x0, y0, x1, y1, z, 0, 0, n, rows);
  else if (o.door) m.mat(L.DOORMETAL, GATES[Math.floor(x0 * 7) % GATES.length]).face(x0, y0, x1, y1, z, 0, 0, 2, 1);
  else m.mat(K.win, K.frame).face(x0, y0, x1, y1, z, 0, 0, n / 2, 1);
  m.glow = 0;
  m.cast = 0;
  if (lod) return;
  const f = 0.05,
    d = z + 0.06;
  m.mat(glass ? L.METAL : L.PLAIN, c, 0.95);
  m.box(x0, y0, z, x0 + f, y1, d, 1 | 16);
  m.box(x1 - f, y0, z, x1, y1, d, 2 | 16);
  m.box(x0, y0, z, x1, y0 + f, d, 4 | 16);
  m.box(x0, y1 - f, z, x1, y1, d, 8 | 16);
  for (let i = 1; i < n && !o.door; i++) m.box(x0 + ((x1 - x0) * i) / n - 0.025, y0, z, x0 + ((x1 - x0) * i) / n + 0.025, y1, d - 0.01, 1 | 2 | 16);
  for (let i = 1; i < rows; i++) m.box(x0, y0 + ((y1 - y0) * i) / rows - 0.03, z, x1, y0 + ((y1 - y0) * i) / rows + 0.03, d, 4 | 8 | 16);
}
const GLASSY: RGB = [112, 140, 146],
  GATES = [0x5d7f8f, 0x7a8a86, 0x6f7a80, 0x4f6f63].map(hex);
/** Stretches of a wall between its stairs. */
const stretches = (b: Bays, l: number): [number, number][] => {
  const o: [number, number][] = [];
  let a = 0;
  for (const j of b.ent) {
    o.push([a, M + j * b.w]);
    a = M + (j + 1) * b.w;
  }
  o.push([a, l]);
  return o.filter(([p, q]) => q - p > 0.3);
};
const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as unknown as RGB;
/** The foot of a wall in the far form, which ends where the picture with the windows begins. */
export const footOf = (H: House, K: Look, e: Edge) => (K.sort === 'hall' ? (e.ops.some((o) => o.panes && !o.door) ? strip(H)[0] : H.y + H.h) : H.y + (e.b!.f0 * H.h) / stories(H));
/** Band of the wall that holds the high windows of a hall. */
const strip = (H: House): [number, number] => {
  const b = H.y + H.h - 0.62,
    h = b - Math.max(H.y + 1.5, b - 0.95);
  return [b - h * (0.7 / 0.45), b + h * (0.25 / 0.45)];
};
export function block(m: MB, H: House, P: Plan, K: Look, lod: number) {
  const n = K.sort === 'hall' ? 1 : stories(H),
    fh = H.h / n,
    top = H.y + H.h,
    seed = m.seed,
    flat = !hipped(H);
  m.seed = (H.s * 255) | 1;
  P.edges.forEach((e, i) => {
    if (e.l < 0.8) return;
    m.weather();
    m.frame(e.x, 0, e.z, e.ax, e.az);
    const r = rng((H.s * 9.13 + i * 0.311) % 1);
    if (e.b) {
      if (lod === 2) distant(m, H, K, e, e.b, n, fh, top);
      else wall(m, H, K, e, e.b, n, fh, top, lod);
      things(m, H, K, e, e.b, r, lod, top, flat, !!H.boards?.some((q) => q.e === i && !q.f && !q.big));
    }
    if (lod === 2 || !flat) return;
    /* the roof edge runs round the corners */ const [h, z] = K.eave;
    m.cast = lod ? 0 : 2;
    m.mat(K.sort === 'hall' ? L.PLAIN : L.CONCRETE, K.trim).box(-Math.max(-0.5, Math.min(1, e.t0)) * z, top - h, 0, e.l + Math.max(-0.5, Math.min(1, e.t1)) * z, top, z, lod ? (isTall(H) ? 24 : H.h > 5 ? 20 : 16) : 31);
  });
  m.seed = seed;
  m.glow = 0;
  m.cast = 2;
  m.world();
}
function distant(m: MB, H: House, K: Look, e: Edge, b: Bays, n: number, fh: number, top: number) {
  const l = e.l,
    bare = K.wall === L.BRICK ? ([168, 138, 114] as RGB) : K.wall === L.BUFF ? ([206, 184, 150] as RGB) : K.wall === L.CONCRETE ? mix(K.tint, [150, 146, 140], 0.4) : K.tint,
    c = K.second ? mix(mix(K.tint, K.second, 0.45), K.trim, 0.3) : mix(bare, K.trim, 0.15),
    u = (x: number) => (x - M) / b.w;
  m.cast = 2;
  m.mat(L.FACADE, c).weather(e.g, 1e9);
  if (K.sort === 'hall') {
    for (const o of e.ops) if (o.door) pane(m, K, o, 0.06, 2);
    m.mat(L.FACADE, bare);
    m.cast = 2;
    if (!e.ops.some((o) => o.panes && !o.door)) return;
    const [a, z] = strip(H);
    m.quad(0, a, 0, l, a, 0, l, top, 0, 0, top, 0, u(0), 0.05, u(l), 0.05 + (top - a) / (z - a));
    return;
  }
  const y = H.y + fh * b.f0;
  if (b.f0 >= n) return;
  if (b.gable) {
    const x = l / 2;
    m.quad(0, y, 0, l, y, 0, l, top, 0, 0, top, 0, x < 9 ? -0.12 : -0.2, 0, 1.12, n - b.f0);
    return;
  }
  m.quad(0, y, 0, l, y, 0, l, top, 0, 0, top, 0, u(0), 0, u(l), n - b.f0);
  m.weather();
  for (const o of e.ops) if (o.win === L.GLASS && o.panes! > 1) pane(m, K, o, 0.06, 2);
}
/** Windows and what stands out from the wall; the middle form draws a row of windows as one strip and lays the wall between them over it. */
function wall(m: MB, H: House, K: Look, e: Edge, b: Bays, n: number, fh: number, top: number, lod: number) {
  const l = e.l,
    hall = K.sort === 'hall',
    ops = e.ops.filter((o) => o.panes),
    plain = ops.filter((o) => !o.win),
    parts = stretches(b, l),
    lo = H.y + fh * b.f0,
    quad = (x0: number, x1: number, y0: number, y1: number, z: number) => x1 - x0 > 0.02 && y1 - y0 > 0.02 && m.tq(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z);
  if (!lod)
    for (const o of ops) {
      m.cast = 0;
      m.mat(K.wall, K.tint, 0.93);
      reveal(m, o, 0.16, () => 0);
      pane(m, K, o, -0.16, 0);
    }
  const ring = K.sort === 'office' || K.sort === 'low' ? 0.14 : 0,
    rows = !lod || hall || (n - b.f0 < 2 && !ring) || b.gable ? [] : Array.from({ length: n }, (_, f) => plain.filter((o) => Math.abs(o.y0 - H.y - fh * (f + K.sill)) < 0.1)).filter((q) => q.length);
  if (lod) for (const o of ops) if (!rows.length || o.win) pane(m, K, o, o.win === L.GLASS ? 0.06 : 0.045, 1);
  m.cast = 0;
  for (const q of rows) {
    const c = K.win;
    for (let i = 0, j = 0; i < q.length; i = j) {
      for (j = i + 1; j < q.length && q[j].lit === q[i].lit && q[j].x0 - q[j - 1].x1 < b.w * 0.7; ) j++;
      if (ring && !i) {
        /* the raised frames show between the glass and the wall laid over it */ m.mat(L.PLASTER, K.trim);
        for (const [p, v] of parts) quad(p, v, q[0].y0 - 0.08, q[0].y1 + ring, 0.03);
      }
      m.mat(c, K.frame).glow = q[i].lit;
      const w = glassOf(b.w) / (q[i].panes! / 2),
        a = (q[i].x0 + q[i].x1) / 2 - b.w / 2,
        z = (q[j - 1].x0 + q[j - 1].x1) / 2 + b.w / 2;
      /* every window gets the same piece of the picture as close by */ m.face(a, q[i].y0, z, q[i].y1, 0.04, (a - q[i].x0) / w, 0, (z - q[i].x0) / w, 1);
      m.glow = 0;
    }
  }
  m.cast = lod ? 0 : 1;
  if (b.gable && K.gable) {
    /* bare brick on both sides of the window of the corridor */ const o = plain[0],
      [a, z] = o ? [o.x0 - 0.35, o.x1 + 0.35] : [l / 2, l / 2];
    m.mat(L.BUFF, K.gable).weather(e.g, 1e9);
    quad(0, a, H.y, top, 0.02);
    quad(z, l, H.y, top, 0.02);
    m.weather();
    if (K.sort === 'frame') {
      m.mat(L.PLASTER, K.trim);
      for (let f = 0; f < n; f++) for (const u of [0.15, 0.5, 0.85]) for (const [p, q] of [[0, a], [z, l]]) quad(p, q, H.y + fh * (f + u) - 0.16, H.y + fh * (f + u) + 0.16, 0.03);
    }
  }
  /* wall between the windows, or the coloured one under them */ const two = K.second;
  if (!hall && !b.gable) {
    if (two) {
      m.mat(L.PLASTER, two).weather(e.g, 1e9);
      for (const [p, q] of parts) for (let f = b.f0; f < n; f++) quad(p, q, f > b.f0 ? H.y + fh * (f - 1 + K.head) : K.sort === 'school' ? Math.max(lo, H.y) : lo, H.y + fh * (f + K.sill), 0.022);
      m.weather();
    }
    if (rows.length) {
      const pier = K.pier && two,
        x = (j: number) => M + j * b.w,
        half = (b.w - glassOf(b.w)) / 2 - ring;
      m.mat(K.wall, K.tint).weather(e.g, 1e9);
      for (const [p, q] of parts) {
        const j0 = Math.round((p - M) / b.w),
          j1 = Math.round((q - M) / b.w);
        for (let j = j0; j <= j1; j++) {
          const a = j === j0 ? p : x(j) - half,
            z = j === j1 ? q : x(j) + half;
          if (pier || !two) quad(a, z, lo, top, 0.05);
          else for (let f = b.f0; f < n; f++) quad(a, z, H.y + fh * (f + K.sill), H.y + fh * (f + K.head), 0.05);
        }
      }
      m.weather();
    } else if (!lod && K.pier && two) {
      const half = (b.w - glassOf(b.w)) / 2 - 0.02;
      m.mat(K.wall, K.tint).weather(e.g, 1e9);
      for (const [p, q] of parts) for (let j = Math.round((p - M) / b.w); j <= Math.round((q - M) / b.w); j++) quad(Math.max(p, M + j * b.w - half), Math.min(q, M + j * b.w + half), lo, top, 0.03);
      m.weather();
    }
  }
  const box = (x0: number, x1: number, y0: number, y1: number, z: number, mask: number) => m.box(x0, y0, 0, x1, y1, z, mask);
  if (K.pier && !b.gable && (!hall || l > 7)) {
    const [w, z] = K.pier;
    m.mat(hall ? K.wall : L.CONCRETE, hall ? K.tint : K.trim);
    for (let j = 0; j <= b.c; j++) {
      const x = Math.max(w / 2, Math.min(l - w / 2, M + j * b.w)),
        in_ = b.ent.includes(j) || b.ent.includes(j - 1);
      if (in_ && !hall) continue;
      box(x - w / 2, x + w / 2, hall ? H.y : lo, top, z, 1 | 2 | 16);
    }
  }
  /* a stair stands between two strong piers */ if (!hall) {
    m.mat(L.CONCRETE, K.trim);
    for (const j of b.ent)
      if (n > 1)
        for (const s of [0, 1]) {
          const x = M + (j + s) * b.w;
          box(x - 0.22, x + 0.22, H.y, top, 0.32, 1 | 2 | 16);
        }
  }
  if (K.band) {
    const [h, z] = K.band;
    m.mat(L.CONCRETE, K.trim);
    for (let f = Math.max(1, b.f0); f < n; f++) {
      if (K.sort === 'office' && f > 1) break;
      for (const [p, q] of b.gable && K.sort !== 'frame' ? [] : parts) box(p ? p + 0.2 : 0, q < l ? q - 0.2 : l, H.y + fh * f - h / 2, H.y + fh * f + h / 2, z, z > 0.2 ? 4 | 8 | 16 | (lod ? 0 : 3) : lod ? 16 : 4 | 8 | 16);
    }
  }
  if (K.sort === 'school' || K.sort === 'office') {
    /* strong corners, and every few windows on a long school */ const w = K.sort === 'school' ? 0.5 : 0.7;
    m.mat(L.CONCRETE, K.trim);
    box(0, w, lo, top, 0.07, lod ? 16 : 1 | 16);
    box(l - w, l, lo, top, 0.07, lod ? 16 : 2 | 16);
    if (K.sort === 'school') for (let j = 4; j < b.c - 2; j += 4) if (![j, j - 1].some((q) => b.ent.includes(q))) box(M + j * b.w - 0.2, M + j * b.w + 0.2, lo, top, 0.07, lod ? 16 : 1 | 2 | 16);
  }
  if (!lod && !hall) {
    /* sills, and a raised frame round the windows of an office */ m.mat(ring ? L.PLASTER : L.CONCRETE, K.trim);
    for (const o of plain) {
      box(o.x0 - 0.08, o.x1 + 0.08, o.y0 - 0.08, o.y0, 0.1, 4 | 16);
      if (!ring) continue;
      quad(o.x0 - 0.14, o.x0, o.y0, o.y1, 0.035);
      quad(o.x1, o.x1 + 0.14, o.y0, o.y1, 0.035);
      quad(o.x0 - 0.14, o.x1 + 0.14, o.y1, o.y1 + 0.14, 0.035);
    }
  } else if (ring) {
    m.mat(L.PLASTER, K.trim);
    if (!rows.length) for (const o of plain) quad(o.x0 - 0.14, o.x1 + 0.14, o.y0 - 0.08, o.y1 + 0.14, 0.03);
  }
  if (b.f0) return;
  m.mat(L.CONCRETE, K.plinth).weather(e.g, 1e9);
  const up = H.y + (K.sort === 'office' ? 0.75 : 0.5);
  let x = -0.09;
  for (const o of [...e.ops.filter((q) => q.y0 < up), { x0: l + 0.09, x1: 0 }].sort((a, c) => a.x0 - c.x0)) {
    if (o.x0 > x) box(x, o.x0, H.lo, up, 0.1, lod ? 16 : 4 | 16);
    x = o.x1;
  }
  m.weather();
}
/** Canopies, heads of the stairs over the roof, rain pipes. */
function things(m: MB, H: House, K: Look, e: Edge, b: Bays, r: Rnd, lod: number, top: number, flat: boolean, sign: boolean) {
  const hall = K.sort === 'hall',
    tall = isTall(H) && e.ops[0]?.t === 'd' && !hall;
  if (flat && b.front && !hall && top - H.y > 5)
    for (const j of b.ent) {
      const a = M + j * b.w - 0.22,
        z = a + b.w + 0.44;
      if (![a, z].every((x) => inPoly(...at(e, x, -3.4), H.p))) continue;
      m.cast = 2;
      m.mat(L.PLASTER, K.tint).box(a, top - 0.02, -3, z, top + 1.9, 0.32, lod > 1 ? 1 | 2 | 16 : 55);
      if (lod < 2) m.mat(L.CONCRETE, K.trim).box(a - 0.15, top + 1.9, -3.15, z + 0.15, top + 2.06, 0.55, lod ? 21 : 63);
    }
  if (lod > 1) return;
  e.ops.forEach((d, i) => {
    if (d.door) {
      /* a ramp of concrete up to the gate */ m.cast = 0;
      m.mat(L.CONCRETE, GREY).tq(d.x0 - 0.2, H.lo, 1.9, d.x1 + 0.2, H.lo, 1.9, d.x1 + 0.2, d.y0 + 0.02, 0.08, d.x0 - 0.2, d.y0 + 0.02, 0.08);
      for (const x of [d.x0 - 0.2, d.x1 + 0.2]) {
        const q = x < d.x1 ? 1.9 : 0.08;
        m.tq(x, H.lo, q === 1.9 ? 0 : 1.9, x, H.lo, q === 1.9 ? 1.9 : 0, x, d.y0 + 0.02, 0.08, x, d.y0 + 0.02, 0.08);
      }
      return;
    }
    if (sign || d.t !== 'd' || (tall && !i && first(H, e))) return;
    const x = (d.x0 + d.x1) / 2,
      w = hall ? 0.8 : Math.max(1.4, Math.min(1.9, b.w / 2 + 0.1)),
      y = d.y1 + 0.16;
    if (y + 0.2 > top - K.eave[0]) return;
    m.cast = lod ? 0 : 2;
    m.mat(L.CONCRETE, K.trim).box(x - w, y, 0, x + w, y + 0.16, hall ? 0.8 : 1.5, lod ? 4 | 16 : 31);
  });
  if (K.sort === 'slab' || K.sort === 'frame' || b.f0) return;
  m.cast = 0;
  m.mat(L.METAL, r() < 0.5 ? [196, 196, 190] : [120, 128, 130]);
  const s = Math.max(2, Math.round(11 / b.w));
  for (let j = 0; j <= b.c; j += s) {
    const x = Math.max(0.3, Math.min(e.l - 0.3, M + j * b.w + 0.28));
    if (e.ops.some((o) => o.x0 - 0.1 < x && o.x1 + 0.1 > x)) continue;
    if (lod) m.bar(x, H.y + 0.1, top - 0.1, 0.2, 0.05, 3);
    else m.rod(x, top - 0.1, 0.17, x, H.y + 0.15, 0.17, 0.05, 6);
  }
}
/** The first door of a tall house gets its canopy from hotel.ts. */
const first = (H: House, e: Edge) => e.x === H.p[H.fe * 2] && e.z === H.p[H.fe * 2 + 1];
/** Tall flats and shops keep their front; the walls beside and behind it get wide windows, here with a band of another colour from window to window. Which house has one is a guess. */
export const sided = (H: House) => !!here?.commerce && !!H.t && /^T(02|03|06|07|08|10)$/.test(H.t) && isTall(H) && H.k !== 'construction' && !H.glass;
export function sides(m: MB, H: House, P: Plan, lod: number) {
  const q = (H.s * 53.9) % 1;
  if (lod > 1 || q > 0.6) return;
  const c = q < 0.3 ? mix(P.tint, SECOND[Math.floor(q * 16.6) % SECOND.length], 0.7) : mix(P.tint, WHITE, 0.6);
  m.cast = 0;
  for (const e of P.edges) {
    const W = e.ops.filter((o) => o.t === 'w' && !o.hole);
    if (e.s || e.l < 8 || W.length < 4) continue;
    m.frame(e.x, 0, e.z, e.ax, e.az);
    m.mat(L.PLASTER, c).weather(e.g, P.top);
    for (const y of new Set(W.map((o) => o.y0))) {
      const R = W.filter((o) => o.y0 === y).sort((a, b) => a.x0 - b.x0),
        y1 = R[0].y1;
      if (R.length < 2) continue;
      /* close by it leaves the windows open, from afar they lie on it */ for (let i = 1; i < (lod ? 2 : R.length); i++) {
        const a = R[i - 1].x1,
          b = lod ? R[R.length - 1].x0 : R[i].x0;
        m.tq(a, y, 0.015, b, y, 0.015, b, y1, 0.015, a, y1, 0.015);
      }
    }
  }
  m.cast = 2;
  m.weather();
  m.world();
}
