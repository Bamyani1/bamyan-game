/** The grounds of the shrine: terraces, steps, the wall round them with its gate, the green hall, the pigeons' fence. Corners are given in the city's metres and drawn from AT. */
import { Wall, type Hole, type Lod, type Mesh, type V } from '../khishti/mesh';
import { leaf } from '../khishti/leaf';
import { ears } from '../khishti/shape';
import { ART, mesh } from './art';
import { AT, clip, EAST, FAR, FLIGHTS, GATE, ground, HALL, LOW, MID, PEN, RAILS, RING, SLOPE, SOUTH, TERRACE, WAY } from './plan';
import { box, EDGE, GLAZE, rim } from './shape';
const { FRIEZE, SCROLL, CREAM, MARBLE, EARTH, STONE, PANE, PAVE, RUBBLE, BLUE, GREY, MEDAL } = ART;
const MINT = 0x74bf9f,
  IRON = 0x4f97b8,
  RAIL = 0x2f8fc4,
  CAP = 0xb3a78f,
  /** the gate's onions: pale, dusty grey-blue */ BALL = 0x7f999e,
  SLAB = 0x2e2f33;
const at = (x: number, y: number, z: number): V => [x - AT.x, y - AT.y, z - AT.z],
  wall = (m: Mesh, x0: number, z0: number, x1: number, z1: number) => new Wall(m, x0 - AT.x, z0 - AT.z, x1 - AT.x, z1 - AT.z),
  g = (x: number, z: number, plain = false) => ground(x, z, plain) - AT.y;
/** The north and south edge of the grounds at x, from the wall. */
const north = (x: number) => {
  const i = Math.max(0, Math.min(8, RING.findIndex((q) => q.x > x) - 1)),
    [a, b] = [RING[i], RING[i + 1]];
  return a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x);
};
type Edge = number | ((x: number) => number);
/** Ground between x0 and x1, z0 and z1, in pieces that follow it. */
function sheet(m: Mesh, x0: number, x1: number, z0: Edge, z1: Edge, art: number, step = 7, tint = 0xffffff) {
  const s = m.lod === 2 ? step * 1.6 : step,
    nx = Math.max(1, Math.round((x1 - x0) / s)),
    f = (e: Edge, x: number) => (typeof e === 'number' ? e : e(x)),
    nz = Math.max(1, Math.round((f(z1, x0) - f(z0, x0)) / s)),
    p = (i: number, k: number) => {
      const x = x0 + ((x1 - x0) * i) / nx,
        a = f(z0, x),
        z = a + ((f(z1, x) - a) * k) / nz,
        X = Math.min(x1 - 0.01, Math.max(x0 + 0.01, x)),
        Z = Math.min(f(z1, x) - 0.01, Math.max(a + 0.01, z));
      return at(x, ground(X, Z, true), z);
    };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) m.lie([p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k)], art, { tint });
}
/** Everything one walks on. */
function floors(m: Mesh) {
  const west = clip(RING.map((q) => [q.x, q.z]), (q) => LOW - q[0]);
  for (const [half, lift] of [[clip(west, (q) => SOUTH - q[1]), 0], [clip(west, (q) => q[1] - SOUTH), 0.4]] as const)
    for (const t of ears(half.map((q) => at(q[0], 34.3 + 0.125 * (q[0] - LOW) + lift, q[1])).reverse())) m.lie(t, PAVE);
  const [S] = FLIGHTS;
  sheet(m, LOW, MID, north, WAY.z0, PAVE, 9);
  sheet(m, LOW, MID, WAY.z0, WAY.z1, PAVE, 6);
  sheet(m, LOW, MID, WAY.z1, HALL.z0, PAVE, 9);
  sheet(m, MID, 1364, north, S.z0, PAVE, 9);
  sheet(m, 1364, FAR, 396, S.z0, PAVE, 9);
  sheet(m, 1364, FAR, north, 396, EARTH, 4);
  sheet(m, MID, S.x0, S.z0, S.z1, PAVE, 9);
  sheet(m, S.x1, FAR, S.z0, S.z1, PAVE, 9);
  sheet(m, MID, FAR, S.z1, TERRACE, PAVE, 9);
  sheet(m, MID, EAST, TERRACE, HALL.z0, PAVE, 9);
  sheet(m, HALL.x1, EAST, HALL.z0, 490, PAVE, 9);
  sheet(m, FAR, SLOPE[0][0], north, 402, EARTH, 5);
  sheet(m, FAR, SLOPE[0][0], 402, TERRACE, MARBLE, 9);
  sheet(m, EAST, SLOPE[0][0], TERRACE, 501, PAVE, 8, 0xd9b8a4);
  SLOPE.forEach(([x], i) => sheet(m, x, SLOPE[i + 1]?.[0] ?? 1421.6, north, 501, EARTH, 7));
}
/** A wall of field stones that holds the higher ground: along x, facing west, its top a hand over the ground behind. */
function hold(m: Mesh, x: number, z0: number, z1: number, art = RUBBLE, more = 0.12) {
  const n = Math.max(1, Math.round((z1 - z0) / (m.lod ? 14 : 8)));
  for (let i = 0; i < n; i++) {
    const a = z0 + ((z1 - z0) * i) / n,
      b = z0 + ((z1 - z0) * (i + 1)) / n,
      w = wall(m, x, a, x, b),
      [l0, l1, h0, h1] = [g(x - 0.05, a + 0.05, true), g(x - 0.05, b - 0.05, true), g(x + 0.05, a + 0.05, true), g(x + 0.05, b - 0.05, true)].map((v, k) => (k < 2 ? v - 0.3 : v + more)),
      L = w.len,
      d = 0.02;
    m.poly([w.at(0, l0, d), w.at(L, l1, d), w.at(L, h1, d), w.at(0, h0, d)], [a / 2.2, l0 / 2.2, b / 2.2, l1 / 2.2, b / 2.2, h1 / 2.2, a / 2.2, h0 / 2.2], art);
    m.poly([w.at(0, h0, 0.06), w.at(L, h1, 0.06), w.at(L, h1, -0.42), w.at(0, h0, -0.42)], [0, 0, 4, 0, 4, 0.2, 0, 0.2], STONE, { tint: CAP });
    if (m.lod) continue;
    m.poly([w.at(0, h0 - 0.14, 0.06), w.at(L, h1 - 0.14, 0.06), w.at(L, h1, 0.06), w.at(0, h0, 0.06)], [0, 0, 4, 0, 4, 0.06, 0, 0.06], STONE, { tint: CAP });
    m.poly([w.at(L, h1 - more - 0.02, -0.42), w.at(0, h0 - more - 0.02, -0.42), w.at(0, h0, -0.42), w.at(L, h1, -0.42)], [0, 0, 4, 0, 4, 0.06, 0, 0.06], STONE, { tint: CAP });
  }
}
/** A low wall on level ground, both sides. */
function low(m: Mesh, x0: number, x1: number, z0: number, z1: number, high: number, tint = 0xffffff) {
  const y = Math.min(g(x0 + 0.02, z0), g(x1 - 0.02, z1)) - 0.6;
  box(m, x0 - AT.x, x1 - AT.x, y, Math.max(g(x0 + 0.02, z0 - 0.3), g(x1 - 0.02, z0 - 0.3)) + high, z0 - AT.z, z1 - AT.z, RUBBLE, tint);
}
function terraces(m: Mesh) {
  const [S] = FLIGHTS;
  hold(m, LOW, 381, WAY.z0);
  hold(m, LOW, WAY.z1, HALL.z0);
  hold(m, MID, north(MID), S.z0, RUBBLE, 0.02);
  hold(m, MID, S.z1, HALL.z0, RUBBLE, 0.02);
  hold(m, FAR, north(FAR), TERRACE, RUBBLE, 0.1);
  for (const [x] of SLOPE) hold(m, x, north(x), 501);
  /* walls that look south and north */ const across = (x0: number, x1: number, z: number, south: boolean, extra = 0.02) => {
    const w = south ? wall(m, x0, z, x1, z) : wall(m, x1, z, x0, z),
      e = south ? 0.05 : -0.05,
      [p, q] = south ? [x0 + 0.05, x1 - 0.05] : [x1 - 0.05, x0 + 0.05],
      [a, b] = [g(p, z + e) - 0.3, g(q, z + e) - 0.3],
      [c, d] = [g(p, z - e) + extra, g(q, z - e) + extra],
      u = w.len / 2.2;
    m.poly([w.at(0, a, 0.02), w.at(w.len, b, 0.02), w.at(w.len, d, 0.02), w.at(0, c, 0.02)], [0, a / 2.2, u, b / 2.2, u, d / 2.2, 0, c / 2.2], RUBBLE);
  };
  across(LOW, MID, WAY.z0, true);
  across(LOW, MID, WAY.z1, false);
  across(MID, S.x1, S.z0, true);
  across(MID, S.x1, S.z1, false);
  across(EAST, FAR, TERRACE, false, 0.3);
  across(1284, LOW, SOUTH, false);
  low(m, MID, S.x1 + 0.2, S.z0 - 0.5, S.z0, 0.42);
  low(m, MID, 1351, S.z1, S.z1 + 0.5, 0.42);
  /* pots with bushes on the walls beside the great steps */ if (m.lod < 2)
    for (let i = 0; i < 5; i++)
      for (const z of [S.z0 - 0.25, S.z1 + 0.25]) {
        const [x, , Z] = at(MID + 1 + i * 1.75, 0, z),
          h = g(MID + 1 + i * 1.75, z < 425 ? z - 0.6 : z + 0.6) + 0.4;
        m.turned(x, Z, [0.15, h, 0.24, h + 0.34, 0.27, h + 0.36, 0.2, h + 0.36], m.lod ? 5 : 9, STONE, { tint: 0x8c5b40 });
        m.turned(x, Z, [0.1, h + 0.34, 0.33, h + 0.55, 0.36, h + 0.8, 0.2, h + 1.02, 0, h + 1.1], m.lod ? 5 : 8, EARTH, { tint: 0x6f8f55 });
      }
}
function steps(m: Mesh) {
  for (const f of FLIGHTS) {
    const { x0, x1, z0, z1, y0, y1, n } = f;
    if (m.lod === 2) {
      m.lie([at(x0, y0, z0), at(x0, y0, z1), at(x1, y1, z1), at(x1, y1, z0)], MARBLE);
      for (const s of [0, 1]) {
        const q = [at(x0, y0, s ? z1 : z0), at(x1, y0 - 0.3, s ? z1 : z0), at(x1, y1, s ? z1 : z0)];
        m.poly(s ? q : q.reverse(), [0, 0, 1, 0, 1, 1], RUBBLE);
      }
      continue;
    }
    const d = (x1 - x0) / n,
      r = (y1 - y0) / n;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at(x0 + d * i, y0 + r * (i + 1), z0);
      box(m, x, x1 - AT.x, y - r - (i ? 0 : 0.4), y, z, z1 - AT.z, MARBLE, 0xe2d2b4);
    }
  }
}
/** Blue tiles between cream posts along the shrine's court. */
function blue(m: Mesh) {
  const z0 = TERRACE,
    z1 = 490,
    n = 11,
    w = wall(m, EAST, z0, EAST, z1),
    y = g(EAST - 1, 460),
    s = w.len / n;
  w.slab(0, w.len, y - 0.3, y + 0.32, -0.3, 0.14, MARBLE);
  w.rect(0, w.len, y + 0.32, y + 1.95, 0.03, BLUE, { uv: [0, 0, n * 2, 1] });
  w.slab(0, w.len, y + 1.95, y + 2.05, -0.3, 0.1, STONE, { tint: EDGE });
  if (m.lod < 2)
    for (let i = 0; i <= n; i++) {
      w.slab(i * s - 0.24, i * s + 0.24, y + 0.3, y + 2.3, -0.2, 0.16, STONE, { tint: EDGE });
      w.rect(i * s - 0.13, i * s + 0.13, y + 0.5, y + 2.05, 0.17, SCROLL, { tint: 0xe0b9b0 });
      w.slab(i * s - 0.31, i * s + 0.31, y + 2.3, y + 2.42, -0.26, 0.22, STONE, { tint: EDGE });
    }
  const back = wall(m, EAST + 0.3, z1, EAST + 0.3, z0);
  back.rect(0, back.len, y + 1.3, y + 2, 0, STONE, { tint: CAP });
}
/** The wall round it all. Towards the road green plaster, brown where rain and dust reach; elsewhere field stones. */
function ring(m: Mesh) {
  const n = RING.length,
    T = 0.38;
  for (let i = 0; i < n; i++) {
    const a = RING[i],
      b = RING[(i + 1) % n];
    if (i === 20 || i === 21) continue; /* there the hall is the edge */
    const w = wall(m, a.x, a.z, b.x, b.z),
      out = wall(m, b.x, b.z, a.x, a.z),
      L = w.len,
      green = i >= 22,
      art = green ? STONE : RUBBLE,
      u = [(b.x - a.x) / L, (b.z - a.z) / L],
      inn = (q: { x: number; z: number }, s: number) => g(q.x + u[0] * s - u[1] * 0.7, q.z + u[1] * s + u[0] * 0.7),
      [ga, gb] = [inn(a, 0.4), inn(b, -0.4)],
      [oa, ob] = [a.o - AT.y, b.o - AT.y],
      over = green ? 3.3 : 1.6,
      [ta, tb] = [Math.max(ga + 1.7, oa + over), Math.max(gb + 1.7, ob + over)],
      part = (s0: number, s1: number) => {
        const f = (p: number, q: number, s: number) => p + ((q - p) * s) / L,
          e = art === RUBBLE ? 2.2 : 2,
          face = (v: Wall, d: number, s: [number, number], foot: [number, number], top: [number, number], tint: number) =>
            m.poly([v.at(s[0], foot[0], d), v.at(s[1], foot[1], d), v.at(s[1], top[1], d), v.at(s[0], top[0], d)], [s[0] / e, foot[0] / e, s[1] / e, foot[1] / e, s[1] / e, top[1] / e, s[0] / e, top[0] / e], art, { tint });
        const t0 = f(ta, tb, s0),
          t1 = f(ta, tb, s1),
          o0 = f(oa, ob, s0),
          o1 = f(oa, ob, s1),
          G0 = f(ga, gb, s0),
          G1 = f(ga, gb, s1);
        face(w, 0, [s0, s1], [G0 - 0.8, G1 - 0.8], [t0, t1], green ? MINT : 0xffffff);
        const r: [number, number] = [L - s1, L - s0];
        if (green) {
          face(out, T, r, [o1 - 1.5, o0 - 1.5], [o1 + 1.5, o0 + 1.5], 0x9f9680);
          face(out, T, r, [o1 + 1.5, o0 + 1.5], [t1, t0], MINT);
        } else face(out, T, r, [o1 - 2.5, o0 - 2.5], [t1, t0], 0xffffff);
        m.poly([w.at(s0, t0, 0.05), w.at(s1, t1, 0.05), w.at(s1, t1, -T - 0.05), w.at(s0, t0, -T - 0.05)], [0, 0, 4, 0, 4, 0.2, 0, 0.2], STONE, { tint: green ? 0x8fbfae : CAP });
        /* the ground of the map falls towards the cut behind the wall: earth hides that */ if (i < 28 && i > 0 && (o0 > G0 + 0.2 || o1 > G1 + 0.2))
          m.lie([w.at(s0, o0 + 0.1, -T + 0.05), w.at(s1, o1 + 0.1, -T + 0.05), w.at(s1, o1 - 0.12, -T - 3), w.at(s0, o0 - 0.12, -T - 3)], EARTH);
        /* and at the north end of the street, tar */ if (i > 32) {
          const [h, d] = i === 33 ? [0.46, 2.1] : [0.28, 2.6];
          m.lie([w.at(s0, o0 - h, -T + 0.05), w.at(s1, o1 - h, -T + 0.05), w.at(s1, o1 - h - 0.1, -T - d), w.at(s0, o0 - h - 0.1, -T - d)], STONE, { tint: 0x6d6a65 });
        }
      };
    if (i === GATE.from) {
      part(0, GATE.at - GATE.half - 0.9);
      part(GATE.at + GATE.half + 0.9, L);
      sill(m, w, GATE.at - GATE.half, GATE.at + GATE.half, inn(a, GATE.at - GATE.half), inn(a, GATE.at + GATE.half));
      gate(m, w, g(a.x + u[0] * GATE.at - u[1], a.z + u[1] * GATE.at + u[0]));
    } else if (i === GATE.from + 1) {
      const y = ga;
      part(4.9, L);
      part(0, 0.7);
      sill(m, w, 0.7, 4.9, inn(a, 0.7), inn(a, 4.9));
      leaf(m, w, 0.7, 4.9, y - 0.2, y + 3.1, -0.15, IRON);
    } else part(0, L);
  }
}
/** Tar that runs out in front of an opening, down into the ground of the street. */
function sill(m: Mesh, w: Wall, a0: number, a1: number, y0: number, y1: number) {
  m.lie([w.at(a0, y0), w.at(a1, y1), w.at(a1, y1 - 0.75, -3.4), w.at(a0, y0 - 0.75, -3.4)], STONE, { tint: 0x6d6a65 });
}
/** The gate: a tiled arch between two pairs of round piers with green balls. Its iron leaves are shut. */
function gate(m: Mesh, w: Wall, y: number) {
  const c = GATE.at,
    h = GATE.half,
    T = 0.5,
    fine = m.lod < 2,
    hole: Hole = { c: 0, w: h, y: 0, spring: 0, top: 0, sharp: 0.5 };
  for (const back of [false, true]) {
    const p = w.at(back ? c - h - 0.9 : c + h + 0.9, 0, back ? 0.1 : -T),
      q = w.at(back ? c + h + 0.9 : c - h - 0.9, 0, back ? 0.1 : -T),
      f = new Wall(m, p[0], p[2], q[0], q[2]),
      L = f.len,
      M = L / 2,
      k = { ...hole, c: M, spring: y + 3.3, top: y + 5.4, y },
      n = [22, 12, 6][m.lod],
      line = f.curve(k, n);
    f.rect(0, M - h, y - 1, y + 5.7, 0, CREAM);
    f.rect(M + h, L, y - 1, y + 5.7, 0, CREAM);
    for (let i = 0; i < n; i++) {
      const [a, b] = [line[i], line[i + 1]],
        e = 1.3;
      m.poly([f.at(a[0], a[1]), f.at(b[0], b[1]), f.at(b[0], y + 5.7), f.at(a[0], y + 5.7)], [a[0] / e, a[1] / e, b[0] / e, b[1] / e, b[0] / e, (y + 5.7) / e, a[0] / e, (y + 5.7) / e], CREAM);
      if (!back) {
        const D = -T - 0.1;
        m.poly([f.at(a[0], a[1], D), f.at(b[0], b[1], D), f.at(b[0], b[1]), f.at(a[0], a[1])], [0, 0, 0.4, 0, 0.4, 0.3, 0, 0.3], STONE, { tint: EDGE, ao: 0.8 });
      }
    }
    if (!back) for (const s of [-1, 1]) {
      const a = M + s * h,
        q4 = [f.at(a, y - 1), f.at(a, y - 1, -T - 0.1), f.at(a, y + 3.3, -T - 0.1), f.at(a, y + 3.3)];
      m.poly(s < 0 ? q4 : q4.reverse(), [0, 0, 0.5, 0, 0.5, 4.5, 0, 4.5], STONE, { tint: EDGE, ao: 0.8 });
    }
    rim(f, k, 0.14, 0.05, EDGE, y);
    f.rect(0, L, y + 5.7, y + 6.95, 0.02, CREAM);
    if (m.lod < 2) f.rect(0.9, L - 0.9, y + 6.02, y + 6.62, 0.05, MEDAL, { uv: [0, 0, 1, 1] });
    for (const q of [5.7, 6.95]) f.slab(-0.05, L + 0.05, y + q, y + q + 0.1, -0.4, 0.1, STONE, { tint: EDGE });
  }
  for (const s of [-1, 1])
    for (const d of [0.25, -T - 0.25]) {
      const p = w.at(c + s * (h + 0.62), 0, d);
      m.turned(p[0], p[2], [0.3, y - 1, 0.29, y + 7.12, 0.33, y + 7.17, 0.33, y + 7.25, 0.16, y + 7.3], [12, 8, 5][m.lod], GREY, { round: 2 });
      m.turned(p[0], p[2], [0.15, y + 7.28, 0.3, y + 7.45, 0.35, y + 7.65, 0.27, y + 7.87, 0.1, y + 8, 0.04, y + 8.08, 0, y + 8.4], [12, 8, 5][m.lod], STONE, { tint: BALL });
    }
  for (const s of [-1, 1]) leaf(m, w, s > 0 ? c + 0.02 : c - h, s > 0 ? c + h : c - 0.02, y, y + 3.1, -0.2, IRON);
}
/** A round bar from a to b. */
function bar(m: Mesh, a: V, b: V, r: number) {
  const n = m.lod ? 3 : 6,
    d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(...d),
    f = Math.hypot(d[0], d[2]) || 1e-6,
    /* across, and up as far as the bar allows */ s = f < 1e-3 ? [1, 0, 0] : [-d[2] / f, 0, d[0] / f],
    t = [(d[1] * s[2] - d[2] * s[1]) / l, (d[2] * s[0] - d[0] * s[2]) / l, (d[0] * s[1] - d[1] * s[0]) / l],
    at = (p: V, i: number): V => {
      const c = Math.cos((i / n) * Math.PI * 2) * r,
        e = Math.sin((i / n) * Math.PI * 2) * r;
      return [p[0] + s[0] * c + t[0] * e, p[1] + s[1] * c + t[1] * e, p[2] + s[2] * c + t[2] * e];
    };
  for (let i = 0; i < n; i++) m.poly([at(a, i), at(a, i + 1), at(b, i + 1), at(b, i)], [0, 0, 0.1, 0, 0.1, l, 0, l], STONE, { tint: RAIL });
}
/** The blue rails in the street: a bent tube, a second one below. */
function rails(m: Mesh) {
  for (const [p, q] of RAILS) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      g = (s: number, h: number): V => at(p[0] + ((q[0] - p[0]) * s) / l, p[2] + ((q[2] - p[2]) * s) / l + h, p[1] + ((q[1] - p[1]) * s) / l);
    if (m.lod === 2) {
      m.poly([g(0, 0), g(l, 0), g(l, 1), g(0, 1)], [0, 0, 1, 0, 1, 1, 0, 1], STONE, { tint: RAIL });
      m.poly([g(l, 0), g(0, 0), g(0, 1), g(l, 1)], [0, 0, 1, 0, 1, 1, 0, 1], STONE, { tint: RAIL });
      continue;
    }
    const tube = [g(0, -0.3), g(0, 0.86), g(0.04, 0.96), g(0.14, 1), g(l - 0.14, 1), g(l - 0.04, 0.96), g(l, 0.86), g(l, -0.3)];
    for (let i = 1; i < tube.length; i++) bar(m, tube[i - 1], tube[i], 0.04);
    bar(m, g(0, 0.52), g(l, 0.52), 0.03);
    bar(m, g(l / 2, -0.3), g(l / 2, 1), 0.03);
  }
}
/** The green hall: pointed arches below, broad windows above, one bay with a lattice. */
function hall(m: Mesh) {
  const { x0, z0, x1, z1, y: base, top, bays } = HALL,
    y = base - AT.y,
    o = { tint: MINT },
    fine = m.lod < 2;
  const face = (w: Wall, n: number, front: boolean) => {
    const s = w.len / n,
      holes: Hole[] = [];
    w.rect(0, w.len, y - 2.5, y, 0, STONE, { tint: 0x62a88c });
    for (let i = 0; i < n; i++) holes.push({ c: (i + 0.5) * s, w: s * 0.36, y: y + 0.05, spring: y + 1.75, top: y + 3.05, deep: front && i > 4 ? 0.9 : 0.12, back: STONE, look: { tint: front && i > 4 ? 0x2f423d : 0x5cba95 }, sharp: 0.42 });
    w.field(0, w.len, y, y + 3.5, holes, STONE, o);
    w.rect(0, w.len, y + 3.5, y + top - 0.3, 0, STONE, o);
    if (fine) for (const h of holes) rim(w, h, 0.09, 0.05, 0x4fae8a);
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * s,
        r = Math.min(0.98, s * 0.3);
      if (front && i === 4) w.rect(c - 0.7, c + 0.7, y + 3.9, y + 6.3, 0.03, GREY, { tint: 0x9ed3bf });
      else {
        w.rect(c - r, c + r, y + 4.15, y + 5.95, 0.04, PANE, { uv: [0, 0, 1, 1] });
        if (!m.lod) w.slab(c - r - 0.08, c + r + 0.08, y + 4.02, y + 4.15, 0, 0.16, STONE, { tint: 0xa9cabd });
      }
      if (!m.lod && i) w.slab(i * s - 0.05, i * s + 0.05, y, y + top - 0.4, 0, 0.09, STONE, { tint: 0x55b08d });
    }
    w.slab(-0.35, w.len + 0.35, y + top - 0.3, y + top, -0.4, 0.35, STONE, { tint: 0xc9c9c0 });
  };
  face(wall(m, x0, z0, x0, z1), bays, true);
  face(wall(m, x1, z1, x1, z0), bays, false);
  face(wall(m, x0, z1, x1, z1), 5, false);
  face(wall(m, x1, z0, x0, z0), 5, false);
  m.lie([at(x0 - 0.35, base + top, z0 - 0.35), at(x0 - 0.35, base + top, z1 + 0.35), at(x1 + 0.35, base + top, z1 + 0.35), at(x1 + 0.35, base + top, z0 - 0.35)], STONE, { tint: 0xb7ab92 });
}
/** The low buildings behind the wall along the road. Corners from the open map; their fronts are a guess but for the arched windows of the northern one. */
function rows(m: Mesh) {
  const L: [number[], number, number, boolean][] = [
    [[1326, 373.6, 1313.8, 393.6, 1318.8, 397, 1331.2, 377], 4.6, 0xcfc4ae, true],
    [[1290.6, 434.4, 1273.6, 455, 1277.6, 459.6, 1295.6, 438.2], 3.7, MINT, false],
    [[1270.4, 459.6, 1260.4, 471, 1264.6, 474.8, 1274.6, 463.4], 3.7, MINT, false],
  ];
  for (const [p, high, tint, fancy] of L) {
    const q = [0, 1, 2, 3].map((i) => [p[i * 2], p[i * 2 + 1]]),
      lo = Math.min(...q.map((c) => g(c[0], c[1]))),
      top = Math.max(...q.map((c) => g(c[0], c[1]))) + high;
    for (let i = 0; i < 4; i++) {
      const a = q[i],
        b = q[(i + 1) % 4],
        w = wall(m, a[0], a[1], b[0], b[1]),
        n = Math.max(1, Math.round(w.len / 2.2)),
        s = w.len / n;
      const sill = top - (fancy ? 2.9 : 2.4);
      w.field(0, w.len, lo - 0.6, top - 0.8, i % 2 ? [] : Array.from({ length: n }, (_, k) => ({ c: (k + 0.5) * s, w: fancy ? 0.95 : 0.7, y: sill, spring: top - (fancy ? 1.9 : 1.5), top: top - 1.1, deep: 0.15, back: PANE })), STONE, { tint });
      if (fancy) w.band(0, w.len, top - 0.8, top - 0.12, 0.02, FRIEZE);
      else w.rect(0, w.len, top - 0.8, top - 0.12, 0, STONE, { tint });
      w.slab(-0.25, w.len + 0.25, top - 0.12, top, -0.4, 0.25, STONE, { tint: 0xc2bba9 });
    }
    m.lie(q.map((c) => [c[0] - AT.x, top, c[1] - AT.z] as V), STONE, { tint: fancy ? 0xc9cbc6 : 0xb7ab92 });
  }
}
/** Fence round the place where the pigeons are fed, lamps, dark memorial slabs in the paving (their words are left out). */
function small(m: Mesh) {
  if (m.lod === 2) return;
  const { x0, z0, x1, z1 } = PEN,
    fence = { tint: 0x5f96a0 };
  for (const [a, b, c, d] of [[x0, z0, x0, z1], [x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0]]) {
    const n = Math.round(Math.hypot(c - a, d - b) / 2.3);
    for (let i = 0; i < n; i++) {
      const p = [a + ((c - a) * i) / n, b + ((d - b) * i) / n],
        q = [a + ((c - a) * (i + 1)) / n, b + ((d - b) * (i + 1)) / n],
        y = Math.max(g(p[0], p[1]), g(q[0], q[1]));
      for (const turn of [false, true]) {
        const w = turn ? wall(m, q[0], q[1], p[0], p[1]) : wall(m, p[0], p[1], q[0], q[1]),
          L = w.len;
        w.rect(0, L, y - 0.4, y + 0.22, 0.1, STONE, { tint: CAP });
        for (const h of m.lod ? [1.95] : [0.3, 1.95]) w.rect(0, L, y + h, y + h + 0.05, 0.02, STONE, fence);
        w.rect(0, 0.06, y + 0.2, y + 2, 0.03, STONE, fence);
        if (m.lod) continue;
        for (let k = 1; k < 9; k++) w.rect(0, L, y + 0.3 + k * 0.185, y + 0.31 + k * 0.185, 0.01, STONE, fence);
        for (let k = 1; k < 12; k++) w.rect((L * k) / 12, (L * k) / 12 + 0.01, y + 0.3, y + 1.95, 0.01, STONE, fence);
      }
      const e = wall(m, p[0], p[1], q[0], q[1]);
      m.lie([e.at(0, y + 0.22, 0.1), e.at(e.len, y + 0.22, 0.1), e.at(e.len, y + 0.22, -0.1), e.at(0, y + 0.22, -0.1)], STONE, { tint: CAP });
    }
  }
  for (const [x, z] of LAMPS) {
    const [X, , Z] = at(x, 0, z),
      y = g(x, z);
    m.turned(X, Z, [0.09, y - 0.2, 0.06, y + 0.5, 0.045, y + 3.3, 0.16, y + 3.4, 0.2, y + 3.75, 0.24, y + 3.8, 0, y + 3.98], m.lod ? 4 : 7, STONE, { tint: 0xd6d6d0 });
  }
  let n = 5;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const [x0, x1, z0, z1, k] of [[1284, 1322, 431, 457, 16], [1290, 1323, 464, 490, 16], [1336, 1354, 384, 417, 9], [1337, 1368, 434, 464, 12]])
    for (let i = 0; i < k; i++) {
      const x = x0 + r() * (x1 - x0),
        z = z0 + r() * (z1 - z0),
        turn = r() < 0.5,
        a = turn ? 0.45 : 0.95,
        b = turn ? 0.95 : 0.45,
        q = (u: number, v: number, up: number) => at(x + u, ground(x + u, z + v) + up, z + v);
      if (x > PEN.x0 - 1.5 && x < PEN.x1 + 1.5 && z > PEN.z0 - 1.5 && z < PEN.z1 + 1.5) continue;
      m.lie([q(-a - 0.1, -b - 0.1, 0.012), q(-a - 0.1, b + 0.1, 0.012), q(a + 0.1, b + 0.1, 0.012), q(a + 0.1, -b - 0.1, 0.012)], STONE, { tint: 0xb9b3a6 });
      m.lie([q(-a, -b, 0.022), q(-a, b, 0.022), q(a, b, 0.022), q(a, -b, 0.022)], STONE, { tint: r() < 0.75 ? SLAB : 0xaaa79f });
    }
}
export const LAMPS = [[1300, 462], [1318, 459], [1329, 434], [1329, 414], [1310, 432], [1347, 412], [1347, 440], [1364, 462]];
/** The grounds in three pieces of work; the plainest is also what one stands on and bumps into. */
export function yard(lod: Lod) {
  const m = mesh(lod);
  floors(m);
  terraces(m);
  steps(m);
  blue(m);
  ring(m);
  hall(m);
  rows(m);
  small(m);
  rails(m);
  return m;
}
