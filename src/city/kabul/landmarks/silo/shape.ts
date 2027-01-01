/** The silo in three finenesses: four blocks of cells under one gallery, the head tower, the mill and the bridge between them. Pure. Own axes of the mesh: x = v, z = -s. */
import { Mesh, type Face, type Paint, type V } from '../shamshira/mesh';
import { BAY, BLOCKS, BRIDGE, DEEP, DOCK, END, H, HOUSE, MILL, NARROW, OUT, PIER, PIERS, WIDE } from './plan';
/** What the shader draws on a surface. */
export const COAT = 0,
  GLASS = 2,
  STONE = 3,
  SHEET = 4,
  PLAIN = 5;
export const YELLOW: Paint = { c: 0xcfa462, k: COAT },
  WHITE: Paint = { c: 0xe6dfd0, k: PLAIN };
const PALE: Paint = { c: 0xd6b17a, k: COAT },
  FIELD: Paint = { c: 0xdccfb4, k: PLAIN },
  PANE: Paint = { c: 0x262725, k: GLASS },
  /** panes, frames and pale fields between them as one, from afar */ BLUR: Paint = { c: 0x5d5850, k: PLAIN },
  FRAME: Paint = { c: 0x55504a, k: PLAIN },
  CEMENT: Paint = { c: 0x9d968a, k: PLAIN },
  EDGE: Paint = { c: 0x6a6158, k: PLAIN },
  ROOF: Paint = { c: 0xb4bdc8, k: SHEET },
  FLAT: Paint = { c: 0xb3a791, k: PLAIN },
  GREY: Paint = { c: 0x8b857b, k: STONE },
  IRON: Paint = { c: 0x3d3833, k: PLAIN },
  RUST: Paint = { c: 0x66482f, k: PLAIN },
  BLUE: Paint = { c: 0x8c9ba6, k: PLAIN };
/** How deep the walls go into the ground. */
const FOOT = -1.4;
/** A window: middle, half its width, sill, top. */
type Win = [number, number, number, number];
/** Fronts by the way they look; a runs to the right as seen from outside. West and east take s, south and north v: w() turns a stretch of them into a. */
interface Front {
  F: Face;
  w(a0: number, a1: number): [number, number];
}
const same = (a: number, b: number): [number, number] => [a, b],
  turned = (a: number, b: number): [number, number] => [-b, -a],
  west = (v: number): Front => ({ F: (a, y, d) => [v - d, y, a], w: turned }),
  east = (v: number): Front => ({ F: (a, y, d) => [v + d, y, -a], w: same }),
  south = (s: number): Front => ({ F: (a, y, d) => [a, y, -s + d], w: same }),
  north = (s: number): Front => ({ F: (a, y, d) => [-a, y, -s - d], w: turned });
const rect = (m: Mesh, { F, w }: Front, p: number, q: number, y0: number, y1: number, d: number, o: Paint) => {
  const [a, b] = w(p, q);
  m.quad([F(a, y0, d), F(b, y0, d), F(b, y1, d), F(a, y1, d)], o);
};
const block = (m: Mesh, { F, w }: Front, p: number, q: number, y0: number, y1: number, d0: number, d1: number, o: Paint) => {
  const [a, b] = w(p, q);
  m.slab(F, a, b, y0, y1, d0, d1, o);
};
/** What lies level: from s and v to s and v. */
const level = (m: Mesh, s0: number, s1: number, v0: number, v1: number, y: number, o: Paint, down = false) => {
  const q: V[] = [[v0, y, -s0], [v1, y, -s0], [v1, y, -s1], [v0, y, -s1]];
  m.quad(down ? q.reverse() : q, o);
};
/** One flat wall: cut into rows at sills and lintels, each row into wall and window, so that nothing lies on anything else far away. */
function front(m: Mesh, f: Front, p: number, q: number, y0: number, y1: number, wins: Win[], o: Paint, pane = PANE) {
  const ys = [...new Set([y0, y1, ...wins.flatMap((w) => [w[2], w[3]])])].sort((a, b) => a - b),
    deep = m.lod < 2 ? 0.2 : 0;
  for (let j = 0; j + 1 < ys.length; j++) {
    let from = p;
    for (const [c, h] of wins.filter((w) => w[2] <= ys[j] && w[3] >= ys[j + 1]).sort((a, b) => a[0] - b[0])) {
      rect(m, f, from, c - h, ys[j], ys[j + 1], 0, o);
      from = c + h;
    }
    rect(m, f, from, q, ys[j], ys[j + 1], 0, o);
  }
  for (const [c, h, lo, hi] of wins) {
    rect(m, f, c - h, c + h, lo, hi, -deep, { ...pane, ao: deep ? 0.75 : 1 });
    if (!deep) continue;
    const [a, b] = f.w(c - h, c + h),
      { F } = f,
      side: Paint = { ...o, ao: 0.6 };
    m.quad([F(a, hi, 0), F(a, hi, -deep), F(b, hi, -deep), F(b, hi, 0)], { ...o, ao: 0.4 });
    m.quad([F(a, lo, 0), F(b, lo, 0), F(b, lo, -deep), F(a, lo, -deep)], o);
    m.quad([F(a, lo, 0), F(a, lo, -deep), F(a, hi, -deep), F(a, hi, 0)], side);
    m.quad([F(b, lo, -deep), F(b, lo, 0), F(b, hi, 0), F(b, hi, -deep)], side);
    if (m.lod) continue;
    const bar = (x0: number, x1: number, h0: number, h1: number) => m.quad([F(x0, h0, 0.04 - deep), F(x1, h0, 0.04 - deep), F(x1, h1, 0.04 - deep), F(x0, h1, 0.04 - deep)], FRAME);
    bar((a + b) / 2 - 0.03, (a + b) / 2 + 0.03, lo, hi);
    for (let i = 0; i < 4; i++) {
      const y = lo + ((hi - lo - 0.05) * i) / 3;
      bar(a, b, y, y + 0.05);
    }
  }
}
/** A white pier; seen from afar it lies flat in the wall and its knob is part of it. */
function pier(m: Mesh, f: Front, c: number, y0: number, y1: number, half = PIER) {
  if (m.lod > 1) return rect(m, f, c - PIER, c + PIER, y0, y1 + H.knob, 0, WHITE);
  block(m, f, c - half, c + half, y0, y1, 0, OUT, WHITE);
}
/** A block standing free on the edge of a roof. */
function knob(m: Mesh, v: number, s: number, y: number) {
  if (m.lod > 1) return;
  const r = 0.36,
    o = WHITE;
  for (const [f, c] of [[west(v - r), s], [east(v + r), s], [south(s - r), v], [north(s + r), v]] as const) rect(m, f, c - r, c + r, y, y + H.knob, 0, o);
  level(m, s - r, s + r, v - r, v + r, y + H.knob, o);
}
/** The ledge between two storeys: white with a dark shadow line. */
function ledge(m: Mesh, f: Front, p: number, q: number, y: number) {
  if (m.lod < 2) block(m, f, p, q, y - 0.16, y + 0.16, 0, 0.36, WHITE);
}
function cells(m: Mesh) {
  const far = m.lod > 1,
    { gallery, eaves } = H;
  BLOCKS.forEach(({ s, n, blank }, b) => {
    const end = s + n * BAY;
    for (const f of [west(0), east(WIDE)]) {
      for (let i = 0; i < n; i++) {
        const p = s + i * BAY,
          c = p + BAY / 2,
          w: Win[] = blank && i === n - 1 ? [] : [[c, 0.45, 31.3, 33.35]];
        /* two doors or windows low beside the tower, in the yard */ if (!b && i < 2 && f.w(0, 1)[0] === 0) w.push([c, 0.45, 15.5, 17.4]);
        const [l, r] = [p + (far ? PIER : 0), p + BAY - (far ? PIER : 0)];
        if (far) {
          rect(m, f, l, r, FOOT, 31.3, 0, YELLOW);
          if (!w.length) rect(m, f, l, r, 31.3, eaves, 0, PALE);
          else {
            /* as much dark as the real window has, but narrow and up to the eaves: a third fewer faces */ rect(m, f, l, c - 0.3, 31.3, eaves, 0, PALE);
            rect(m, f, c + 0.3, r, 31.3, eaves, 0, PALE);
            rect(m, f, c - 0.3, c + 0.3, 31.3, eaves, 0, PANE);
          }
        } else {
          front(m, f, l, r, FOOT, gallery, w.filter((q) => q[2] < gallery), YELLOW);
          front(m, f, l, r, gallery, eaves, w.filter((q) => q[2] > gallery), PALE);
        }
      }
      for (let i = b ? 0 : 1; i <= n; i++) pier(m, f, s + i * BAY, FOOT, eaves, i % n ? 0.38 : PIER);
      if (far) continue;
      ledge(m, f, s + (b ? -PIER : PIER), end + PIER, gallery);
      for (let i = b ? 0 : 1; i <= n; i++) knob(m, f.F(0, 0, -PIER + 0.1)[0], s + i * BAY, eaves + 0.25);
    }
    /* ends of a block: piers only where the row ends */ const last = b === 3,
      s0 = s - (b ? PIER : 0),
      s1 = end + PIER;
    for (const f of [...(b ? [south(s0)] : []), north(s1)]) {
      rect(m, f, 0, WIDE, FOOT, eaves, 0, f.F(0, 0, 0)[2] < -s && last ? YELLOW : { ...YELLOW, ao: 0.8 });
    }
    if (!far) for (const f of b ? [south(s0), north(s1)] : [north(s1)]) for (const v of [0.4, WIDE - 0.4]) block(m, f, v - 0.4, v + 0.4, FOOT, eaves, 0, 0.06, WHITE);
    if (last) {
      for (const v of PIERS) pier(m, north(s1), v, FOOT, eaves);
      ledge(m, north(s1), 0, WIDE, gallery);
      if (!far) for (const v of PIERS) knob(m, v, s1 - 0.35, eaves + 0.25);
    }
    /* the sheet roof, its dark edge, and the gallery over the gap to the next block */ const over = far ? 0 : 0.5,
      e = eaves + 0.25,
      a = b ? s0 - over : DEEP;
    m.quad([[-over, e, -a], [WIDE / 2, e + 0.35, -a], [WIDE / 2, e + 0.35, -s1 - over], [-over, e, -s1 - over]], ROOF);
    m.quad([[WIDE / 2, e + 0.35, -a], [WIDE + over, e, -a], [WIDE + over, e, -s1 - over], [WIDE / 2, e + 0.35, -s1 - over]], ROOF);
    for (const f of [west(0), east(WIDE)]) rect(m, f, a, s1 + over, eaves - 0.15, e, 0.5, EDGE);
    for (const f of [south(a), north(s1 + over)]) if (b || f.F(0, 0, 0)[2] < -a) rect(m, f, -over, WIDE + over, eaves - 0.15, e, 0, EDGE);
    if (!far) level(m, a, s1 + over, -over, WIDE + over, eaves - 0.15, { ...EDGE, ao: 0.3 }, true);
    if (last) return;
    const next = BLOCKS[b + 1].s - PIER,
      mid = (s1 + next) / 2;
    front(m, west(0.7), s1, next, gallery, eaves, [], PALE);
    front(m, east(WIDE - 1.6), s1, next, gallery, eaves, [[mid, 0.45, 31.3, 33.35]], PALE);
    level(m, s1, next, 0.7, WIDE - 1.6, eaves, FLAT);
    level(m, s1, next, 0.7, WIDE - 1.6, gallery, { ...CEMENT, ao: 0.4 }, true);
  });
  /* the black flue on the yard's side */ tube(m, [WIDE + 0.75, 0, -14.6], [WIDE + 0.75, 37.8, -14.6], 0.3, IRON);
}
function tube(m: Mesh, p: V, q: V, r: number, o: Paint) {
  if (m.lod > 1) return;
  const up = Math.abs(q[1] - p[1]) > Math.hypot(q[0] - p[0], q[2] - p[2]),
    n = m.lod ? 5 : 10,
    ring = (c: V, g: number): V => (up ? [c[0] + Math.sin(g) * r, c[1], c[2] + Math.cos(g) * r] : [c[0], c[1] + Math.sin(g) * r, c[2] + Math.cos(g) * r]);
  for (let i = 0; i < n; i++) {
    const [g, h] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2],
      k = (x: number): V => (up ? [Math.sin(x), 0, Math.cos(x)] : [0, Math.sin(x), Math.cos(x)]),
      c = [ring(p, g), ring(p, h), ring(q, h), ring(q, g)],
      ns = [k(g), k(h), k(h), k(g)];
    m.quad(up ? c : c.reverse(), o, up ? ns : ns.reverse());
  }
}
function tower(m: Mesh) {
  const far = m.lod > 1,
    { gallery, eaves, ledge: sill, top } = H,
    c = PIERS.slice(0, -1).map((v, i) => (v + PIERS[i + 1]) / 2),
    e = NARROW[1] + (NARROW[2] - NARROW[1]) / 2,
    /* rows of its broad fronts, then single ones on the south side */ rows: P2[] = [[42.2, 44.3], [36.2, 38.3], [31.5, 33.5]],
    low: Win[] = [[c[1], 0.8, 15.3, 17.2], [c[1], 0.5, 11.8, 13.7], [c[3], 0.5, 15.5, 17.5], [c[3], 0.5, 12, 14], [c[3], 0.5, 8.4, 10.4]],
    wall = (f: Front, piers: number[], from: number, wins: Win[], ends: [number, number]) => {
      const all = far ? piers : [];
      /* from afar the piers lie in the wall, so the wall goes between them */ let p = ends[0];
      for (const q of [...all, ends[1] + PIER]) {
        const r = q - PIER,
          w = wins.filter((x) => x[0] > p && x[0] < r);
        if (r - p > 0.02) front(m, f, p, r, from, top, w, YELLOW);
        p = q + PIER;
      }
      for (const q of piers) pier(m, f, q, from, top);
      if (!far) for (const y of [gallery, eaves, sill]) if (y > from + 1) ledge(m, f, ends[0] - 0.36, ends[1] + 0.36, y);
    };
  /* the two corner houses on top stand higher than the terrace between them, so the broad fronts end at the upper ledge in the middle */
  const broad = (f: Front, from: number, wins: Win[]) => {
    const [a, b] = [PIERS[1] + PIER, PIERS[4] - PIER];
    const part = (p: number, q: number, y1: number, piers: number[]) => {
      let l = p;
      for (const x of [...(far ? piers : []), q + PIER]) {
        const r = Math.min(x - PIER, q);
        if (r - l > 0.02) front(m, f, l, r, from, y1, wins.filter((w) => w[0] > l && w[0] < r && w[2] >= from && w[3] <= y1), YELLOW);
        l = x + PIER;
      }
      for (const x of piers) if (y1 === top || !far) pier(m, f, x, from, y1);
        else rect(m, f, x - PIER, x + PIER, from, y1, 0, WHITE);
    };
    part(0, a, top, [PIERS[0], PIERS[1]]);
    part(a, b, sill, [PIERS[2], PIERS[3]]);
    part(b, WIDE, top, [PIERS[4], PIERS[5]]);
    if (far) return;
    for (const y of [gallery, eaves, sill]) if (y > from + 1) ledge(m, f, -0.36, WIDE + 0.36, y);
  };
  const high: Win[] = [c[0], c[4]].map((v) => [v, 0.5, 46, 47.9]),
    main = rows.flatMap(([a, b]) => [c[1], c[2], c[3]].map((v): Win => [v, 0.5, a, b]));
  broad(south(0), FOOT, [...high, ...main, ...low]);
  broad(north(DEEP), eaves, [...high, ...main.filter((w) => w[2] > 35)]);
  const sides = far ? NARROW.filter((_, i) => i !== 1) : NARROW,
    span: [number, number] = [0, DEEP];
  wall(west(0), sides, FOOT, [[e, 0.45, 42.4, 44.5], [e, 0.45, 31.5, 33.5]], span);
  wall(east(WIDE), sides, FOOT, [[38.2, 40.3], [31.4, 33.4], [25, 27.2], [19.7, 21.8], [14.6, 16.6]].map(([a, b]): Win => [e, 0.45, a, b]), span);
  /* corner houses and terrace */ const [v0, v1] = [PIERS[1] + PIER, PIERS[4] - PIER];
  rect(m, east(v0), 0, DEEP, sill, top, 0, YELLOW);
  rect(m, west(v1), 0, DEEP, sill, top, 0, YELLOW);
  level(m, 0, DEEP, v0, v1, sill, FLAT);
  for (const [a, b] of [[0, v0], [v1, WIDE]]) {
    level(m, 0, DEEP, a, b, top, FLAT);
    if (!far) for (const s of NARROW) for (const v of [a + PIER, b - PIER]) if (s < 1 || s > 5 || v < 1 || v > WIDE - 1) knob(m, v, Math.min(Math.max(s, 0.42), DEEP - 0.42), top);
  }
  /* an open row of posts under a beam, before the sky */ const t = far ? 0.3 : 0.36;
  for (const s of far ? [DEEP / 2] : [0.3, DEEP - 0.3]) {
    const [f, g] = [south(s - t / 2), north(s + t / 2)];
    for (const [a, b] of [[sill, sill + 0.7], [top - 0.62, top - 0.22]]) {
      for (const h of [f, g]) rect(m, h, v0, v1, a, b, 0, WHITE);
      if (!far) {
        level(m, s - t / 2, s + t / 2, v0, v1, b, WHITE);
        level(m, s - t / 2, s + t / 2, v0, v1, a, WHITE, true);
      }
    }
    for (let i = 1; i < 6; i++) {
      const v = v0 + ((v1 - v0) * i) / 6,
        o = i % 2 ? YELLOW : WHITE;
      for (const h of far ? [f, g] : [f, g, west(v - 0.24), east(v + 0.24)]) {
        const broadside = h === f || h === g;
        rect(m, h, broadside ? v - 0.24 : s - t / 2, broadside ? v + 0.24 : s + t / 2, sill + 0.7, top - 0.62, 0, o);
      }
    }
  }
  /* the chutes that drop flour and grain to the mill */ if (far) return rect(m, south(-1.2), 8.5, 9.5, BRIDGE.y1, 30, 0, RUST);
  const f = south(0);
  block(m, f, 8.5, 9.5, BRIDGE.y1, 30, 0.3, 1.3, RUST);
  for (const k of [-1, 1]) {
    const q = (a: number, y: number, d: number) => f.F(9 + k * a, y, d),
      ring = (d0: number, d1: number, y0: number, y1: number): V[] => [q(0.1, 29.2 + y0, d0), q(3.6, 32.3 + y0, d0), q(3.6, 32.3 + y1, d1), q(0.1, 29.2 + y1, d1)];
    for (const r of [ring(1.3, 1.3, 0, 0.9), ring(1.3, 0.3, 0.9, 0.9), ring(0.3, 1.3, 0, 0)]) m.quad(k > 0 ? r : r.reverse(), RUST);
    m.quad(k > 0 ? [q(3.6, 32.3, 1.3), q(3.6, 32.3, 0.3), q(3.6, 33.2, 0.3), q(3.6, 33.2, 1.3)] : [q(3.6, 32.3, 0.3), q(3.6, 32.3, 1.3), q(3.6, 33.2, 1.3), q(3.6, 33.2, 0.3)], RUST);
  }
  platform(m, f, 3.7, 7, 31.1, 1);
}
type P2 = [number, number];
/** An iron landing with its rail. */
function platform(m: Mesh, f: Front, p: number, q: number, y: number, out: number) {
  block(m, f, p, q, y - 0.1, y, 0, out, IRON);
  const [a, b] = f.w(p, q),
    bar = (x: number, h: number, d: number, x1: number, h1: number, d1: number) => m.bar(f.F(x, y + h, d), f.F(x1, y + h1, d1), 0.03, IRON);
  for (const h of m.lod ? [1] : [0.5, 1]) {
    bar(a, h, out, b, h, out);
    bar(a, h, 0, a, h, out);
    bar(b, h, 0, b, h, out);
  }
  for (let i = 0; i <= 3; i++) bar(a + ((b - a) * i) / 3, 0, out, a + ((b - a) * i) / 3, 1, out);
}
/** A ladder of iron from landing to landing. */
function escape(m: Mesh, f: Front, p: number, q: number, ys: number[]) {
  ys.forEach((y, i) => {
    platform(m, f, p, q, y, 1);
    const lo = ys[i - 1] ?? 0.4,
      [a, b] = f.w(p, q),
      [x0, x1] = i % 2 ? [b - 0.3, a + 0.5] : [a + 0.3, b - 0.5],
      at = (t: number, d: number) => f.F(x0 + (x1 - x0) * t, lo + (y - lo) * t, d);
    for (const d of [0.35, 0.9]) m.bar(at(0, d), at(1, d), 0.05, IRON);
    if (!m.lod) for (let k = 1; k < 9; k++) m.bar(at(k / 9, 0.35), at(k / 9, 0.9), 0.025, IRON);
  });
}
function mill(m: Mesh) {
  const far = m.lod > 1,
    M = MILL,
    col = (i: number) => M.first - i * M.next,
    rows: P2[] = [[17.8, 18.9], [14.4, 16.3], [9.7, 11.6], [5.8, 7.7], [1.6, 3.5]],
    /* from afar window over window with the field between is one dark strip */ seen: P2[] = far ? [[14.4, 18.9], [5.8, 11.6]] : rows,
    cols = Array.from({ length: M.n }, (_, i) => col(i)),
    [W, E, N] = [west(M.v0), east(M.v1), north(M.s1)],
    SO = south(M.s0),
    dark = far ? BLUR : PANE,
    /* the stone gate in the yard takes the place of three windows */ gate = (c: number, y: number) => Math.abs(c - col(5)) < 3 && y < 9;
  const side = (f: Front, yard: boolean) => {
    const wins = cols.flatMap((c) => seen.filter(([y]) => far || !(yard && gate(c, y))).map(([a, b]): Win => [c, 0.48, a, b]));
    if (yard) {
      front(m, f, M.s0, M.s1, FOOT, 4.5, wins.filter((w) => w[3] < 4.5), GREY);
      front(m, f, M.s0, M.s1, 4.5, M.eaves, wins.filter((w) => w[3] > 4.5), YELLOW, dark);
    } else front(m, f, M.s0, M.s1, FOOT, M.eaves, wins, YELLOW, dark);
    if (far) return;
    /* white fields over, between and under the windows */
    for (const c of cols)
      for (const [a, b] of [[16.3, 17.8], [13.65, 14.4], ...(yard && gate(c, 6) ? [[11.6, 12.5]] : [[11.6, 12.5], [7.7, 9.7], [5, 5.8]])]) block(m, f, c - 0.48, c + 0.48, a, b, 0, 0.05, FIELD);
    for (const s of [-19.35, -29.1, -38.95]) tube(m, f.F(f.w(s, s)[0], yard && s < -28 && s > -30 ? 8.6 : 0.3, 0.12), f.F(f.w(s, s)[0], M.eaves - 0.3, 0.12), 0.08, EDGE);
  };
  side(W, false);
  side(E, true);
  const vs = [6.1, 8.15, 11.35, 13.4];
  front(m, SO, M.v0, M.v1, FOOT, M.eaves, vs.flatMap((v) => (far ? seen : [...rows.slice(0, 3), [2.2, 3.9] as P2]).map(([a, b]): Win => [v, 0.48, a, b])), YELLOW, dark);
  front(m, N, M.v0, M.v1, FOOT, M.eaves, (far ? [] : [12.2, 13.9]).flatMap((v) => rows.slice(0, 4).map(([a, b]): Win => [v, 0.48, a, b])), YELLOW);
  if (!far) for (const v of vs) for (const [a, b] of [[16.3, 17.8], [13.7, 14.4]]) block(m, SO, v - 0.48, v + 0.48, a, b, 0, 0.05, FIELD);
  for (const [f, p, q] of [[W, M.s0, M.s1], [E, M.s0, M.s1], [SO, M.v0, M.v1], [N, M.v0, M.v1]] as [Front, number, number][]) {
    if (far) rect(m, f, p - 0.7, q + 0.7, M.eaves - 0.1, M.eaves + 0.3, 0.7, CEMENT);
    else {
      block(m, f, p - 0.22, q + 0.22, M.band - 0.14, M.band + 0.14, 0, 0.22, PALE);
      block(m, f, p - 0.35, q + 0.35, M.eaves - 0.35, M.eaves, 0, 0.35, PALE);
      block(m, f, p - 0.8, q + 0.8, M.eaves, M.eaves + 0.28, 0, 0.8, CEMENT);
    }
  }
  level(m, M.s0 - 0.8, M.s1 + 0.8, M.v0 - 0.8, M.v1 + 0.8, M.eaves + 0.3, FLAT);
  /* stair house on the roof */ const h = HOUSE,
    four: Win[] = [0, 1, 2, 3].map((i) => [h.s1 - 1.15 - i * 1.2, 0.24, 21.6, 23.4]);
  front(m, west(h.v0), h.s0, h.s1, M.eaves, h.top, far ? [] : four, YELLOW);
  front(m, east(h.v1), h.s0, h.s1, M.eaves, h.top, far ? [] : four, YELLOW);
  for (const f of [south(h.s0), north(h.s1)]) rect(m, f, h.v0, h.v1, M.eaves, h.top, 0, YELLOW);
  level(m, h.s0 - 0.3, h.s1 + 0.3, h.v0 - 0.3, h.v1 + 0.3, h.top + 0.2, FLAT);
  for (const [f, p, q] of [[west(h.v0), h.s0, h.s1], [east(h.v1), h.s0, h.s1], [south(h.s0), h.v0, h.v1], [north(h.s1), h.v0, h.v1]] as [Front, number, number][]) rect(m, f, p - 0.3, q + 0.3, h.top - 0.1, h.top + 0.2, 0.3, CEMENT);
  /* the bridge to the tower */ const B = BRIDGE;
  front(m, west(B.v0), M.s1, 0, B.y0, B.y1, [], BLUE);
  front(m, east(B.v1), M.s1, 0, B.y0, B.y1, far ? [] : [-3, -7, -11].map((s): Win => [s, 0.25, 18.1, 18.7]), BLUE);
  level(m, M.s1, 0, B.v0, B.v1, B.y1, CEMENT);
  level(m, M.s1, 0, B.v0, B.v1, B.y0, { ...BLUE, ao: 0.5 }, true);
  /* loading roof on the road's side */ const D = DOCK;
  for (const [f, p, q] of [[west(D.v0), D.s0, D.s1], [south(D.s0), D.v0, M.v0], [north(D.s1), D.v0, M.v0]] as [Front, number, number][]) rect(m, f, p, q, D.y - 0.35, D.y, 0, EDGE);
  level(m, D.s0, D.s1, D.v0, M.v0, D.y, CEMENT);
  level(m, D.s0, D.s1, D.v0, M.v0, D.y - 0.35, { ...CEMENT, ao: 0.4 }, true);
  if (far) return;
  for (const [s, v] of POSTS) for (const [f, c] of [[west(v - 0.16), s], [east(v + 0.16), s], [south(s - 0.16), v], [north(s + 0.16), v]] as [Front, number][]) rect(m, f, c - 0.16, c + 0.16, FOOT, D.y - 0.35, 0, CEMENT);
  escape(m, W, -42.9, -40.1, [4.6, 9, 13.6, 17.1]);
  escape(m, N, 4.7, 6.2, [4.6, 9, 13.6, 17.1]);
  /* the gate: dressed stone, a pale arch, a shut door of two leaves */ const c = col(5),
    g = E.F;
  block(m, E, c - 3.1, c + 3.1, FOOT, 8.2, 0, 0.18, GREY);
  block(m, E, c - 3.3, c + 3.3, 8.2, 8.5, 0, 0.34, WHITE);
  const arc = (r: number, t: number, d: number): V => g(c - Math.cos(t) * r, 3.6 + Math.sin(t) * r, d),
    n = m.lod ? 6 : 14;
  m.quad([g(c - 1.25, -0.3, 0.24), g(c + 1.25, -0.3, 0.24), g(c + 1.25, 3.6, 0.24), g(c - 1.25, 3.6, 0.24)], { c: 0x4a3526, k: PLAIN });
  for (let i = 0; i < n; i++) {
    const [t, u] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI];
    m.quad([arc(1.25, t, 0.42), arc(1.25, u, 0.42), arc(1.7, u, 0.42), arc(1.7, t, 0.42)], WHITE);
    m.quad([arc(1.7, t, 0.42), arc(1.7, u, 0.42), arc(1.7, u, 0.18), arc(1.7, t, 0.18)], WHITE);
    m.quad([arc(1.25, u, 0.42), arc(1.25, t, 0.42), arc(1.25, t, 0.24), arc(1.25, u, 0.24)], { ...WHITE, ao: 0.6 });
    m.quad([g(c, 3.6, 0.24), arc(1.25, u, 0.24), arc(1.25, t, 0.24)], PALE);
  }
  for (const k of [-1, 1]) block(m, E, c + k * 1.475 - 0.225, c + k * 1.475 + 0.225, FOOT, 3.6, 0.18, 0.42, WHITE);
  block(m, E, c - 1.25, c + 1.25, 3.5, 3.7, 0.24, 0.34, WHITE);
  block(m, E, c - 0.03, c + 0.03, 0, 3.5, 0.24, 0.27, IRON);
  /* posts and a thin rail round the roof */ if (m.lod) return;
  const r: P2[] = [[M.s0 - 0.4, M.v0 - 0.4], [M.s0 - 0.4, M.v1 + 0.4], [M.s1 + 0.4, M.v1 + 0.4], [M.s1 + 0.4, M.v0 - 0.4]];
  r.forEach(([s, v], i) => {
    const [s1, v1] = r[(i + 1) % 4],
      k = Math.round(Math.hypot(s1 - s, v1 - v) / 2.6);
    for (const y of [0.5, 1]) m.bar([v, M.eaves + 0.3 + y, -s], [v1, M.eaves + 0.3 + y, -s1], 0.014, IRON);
    for (let j = 0; j < k; j++) {
      const at = (y: number): V => [v + ((v1 - v) * j) / k, M.eaves + 0.3 + y, -s - ((s1 - s) * j) / k];
      m.bar(at(0), at(1), 0.025, IRON);
    }
  });
}
/** Posts of the loading roof: s, v. */
export const POSTS: P2[] = [-28.6, -23.9, -19.2, -14.6].map((s) => [s, DOCK.v0 + 0.3]);
export function build(lod: 0 | 1 | 2) {
  const m = new Mesh(lod);
  cells(m);
  tower(m);
  mill(m);
  return m;
}
/** What stops people and cars: s, v from and to, foot and top. */
export const SOLID: [number, number, number, number, number, number][] = [
  [0, BLOCKS[0].s + 6 * BAY + PIER, 0, WIDE, FOOT, H.eaves],
  ...BLOCKS.slice(1).map((b): [number, number, number, number, number, number] => [b.s - PIER, b.s + b.n * BAY + PIER, 0, WIDE, FOOT, H.eaves]),
  [0, DEEP, 0, WIDE, H.eaves, H.top],
  [BLOCKS[0].s, END, 0.7, WIDE - 1.6, H.gallery, H.eaves],
  [MILL.s0, MILL.s1, MILL.v0, MILL.v1, FOOT, MILL.eaves + 0.3],
  [HOUSE.s0, HOUSE.s1, HOUSE.v0, HOUSE.v1, MILL.eaves, HOUSE.top],
  [MILL.s1, 0, BRIDGE.v0, BRIDGE.v1, BRIDGE.y0, BRIDGE.y1],
  [DOCK.s0, DOCK.s1, DOCK.v0, MILL.v0, DOCK.y - 0.35, DOCK.y],
  ...POSTS.map(([s, v]): [number, number, number, number, number, number] => [s - 0.16, s + 0.16, v - 0.16, v + 0.16, FOOT, DOCK.y - 0.35]),
];
