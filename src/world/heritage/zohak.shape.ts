/** The shapes of Shahr-e Zuhak from the plan: towers, walls, the tunnel gate, red rock over the steep ground, rubble, paths. Runs in the worker.
 *  Vertices as in the rest of heritage; k.z says what it is made of (see KIND), uv is the length along the wall and the height over the stone footing;
 *  on rock and loose earth its second part says how thick the earth lies (it thins out below 1). */
import { edgeOf, inflate, N, PAD, sample, STEP, unpack, type TileData } from '../valley/format';
import { Buf, clamp, fb, lerp, n3, pack, rng, smax, smooth, type MeshData } from './lib';
import { grad, nets, type Sdf } from './sdf';
import { AREA, carve, heights, MID, plan, slopeOf, type Ground, type HF, type Plan, type Tower, type Wall } from './zohak.plan';
import { get } from '../../core/get';
export const KIND = { rock: 0, way: 0.25, brick: 0.5, deco: 0.75 };
/** Pieces of the detailed model are cut by cells of this many metres. */
const CELL = 100,
  BIT = 7;
export type ZohakIn = { part: 'far'; url: string } | { part: 'near'; ground: Ground };
export interface ZohakFar {
  ground: Ground;
  mesh: MeshData;
  /** indices up to here stay when the real ground is shown; the rest is the flat ground between */ keep: number;
}
export interface ZohakNear {
  near: MeshData[];
  mid: MeshData[];
  /** small colliders with their middle and reach */ solid: { pos: Float32Array; idx: Uint32Array; x: number; z: number; r: number }[];
  way: { pos: Float32Array; idx: Uint32Array; x: number; z: number; r: number }[];
  /** x, y, z, half size */ blocks: Float32Array;
  top: [number, number, number, number];
  gate: [number, number, number, number];
  /** the mapped path to the plateau and the way on to the citadel: x, y, z, yaw every 1.5 m */ lines: Float32Array[];
  /** the ground with the plateau carried out to its edge, and what was added */ full: Ground;
  lift: Float32Array;
}
const TAU = Math.PI * 2;
/** Distance from the axis to a round or many-sided plan. */
const round = (x: number, z: number, sides: number, turn: number) => {
  if (!sides) return Math.hypot(x, z);
  const a = Math.atan2(z, x) - turn,
    s = TAU / sides;
  return Math.hypot(x, z) * Math.cos(a - Math.round(a / s) * s);
};
/** Top edge of a tower round its wall, over the footing. The same for the near and the far model, so the outline stays. */
const rim = (t: Tower, a: number) => {
  const c = smooth(0.1, 0.95, Math.cos(a - t.open));
  return t.h * (1 - c * t.gone) + fb(Math.cos(a) * 1.5 + t.seed * 70, Math.sin(a) * 1.5, 1, 3) * t.h * (0.16 + t.gone * 0.3);
};
/** Merlons with worn corners: 1 where the wall is let in. */
const gap = (u: number, seed: number) => {
  const f = Math.abs(((((u / 1.7 + seed) % 1) + 1) % 1) - 0.5);
  return smooth(0.36, 0.42, f) * (n3(Math.floor(u / 1.7 + seed), seed * 9, 2) > 0.18 ? 1 : 0);
};
interface Foot {
  lo: number;
  hi: number;
  y: number;
}
const foot = (H: HF, t: Tower): Foot => {
  let lo = 1e9,
    hi = -1e9;
  for (const r of [t.r * 0.6, t.r + 0.6])
    for (let i = 0; i < 12; i++) {
      const y = H(t.x + Math.cos((i / 12) * TAU) * r, t.z + Math.sin((i / 12) * TAU) * r);
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  const c = H(t.x, t.z);
  return { lo, hi, y: Math.min(hi, c + 2.2) };
};
/** Profile of a wall from a (0) to b (1): height over the ground. */
const crest = (w: Wall, k: number, len: number) => {
  const u = k * len,
    p = fb(u * 0.13 + w.seed, w.seed * 3, 1, 3) * 1.5 + (n3(u * 0.7, w.seed, 4) - 0.5) * 0.22;
  return w.h * clamp(0.86 + p * (w.cren ? 0.4 : 0.85), 0.14, 1.12);
};

/** One solid as triangles: x, y, z in its own frame, y over y0. Skips what is under the ground. */
export function solid(
  b: Buf,
  H: HF,
  o: {
    x: number;
    z: number;
    yaw: number;
    y0: number;
    lo: number[];
    hi: number[];
    f: Sdf;
    h: number;
    kind: number;
    tone: number | ((x: number, y: number, z: number) => number);
    uv: (x: number, y: number, z: number) => [number, number];
  },
) {
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw),
    { f, h } = o,
    N = nets(
      f,
      h,
      o.lo.map((v) => Math.floor(v / h)),
      o.hi.map((v) => Math.ceil(v / h)),
    ),
    P = N.pos,
    n = P.length / 3,
    map = new Int32Array(n).fill(-1),
    G = new Float32Array(n);
  for (let i = 0; i < n; i++) G[i] = P[i * 3 + 1] + o.y0 - H(o.x + c * P[i * 3] - s * P[i * 3 + 2], o.z + s * P[i * 3] + c * P[i * 3 + 2]);
  const vert = (i: number) => {
    if (map[i] >= 0) return map[i];
    const x = P[i * 3],
      y = P[i * 3 + 1],
      z = P[i * 3 + 2],
      g = grad(f, x, y, z, h * 0.4);
    let ao = 0,
      up = 0;
    for (const t of [0.4, 1, 2.2]) ao += clamp(f(x + g[0] * t, y + g[1] * t, z + g[2] * t) / t);
    for (const t of [1, 2.2]) up += clamp(f(x + g[0] * 0.4, y + 0.3 + t, z + g[2] * 0.4) / t + 0.15);
    const [u, v] = o.uv(x, y, z);
    return (map[i] = b.v(
      o.x + c * x - s * z,
      o.y0 + y,
      o.z + s * x + c * z,
      c * g[0] - s * g[2],
      g[1],
      s * g[0] + c * g[2],
      u,
      v,
      1,
      (0.12 + 0.88 * (ao / 3) * (0.35 + 0.325 * up)) * (0.6 + 0.4 * smooth(-0.2, 1.4, G[i])),
      o.kind,
      typeof o.tone === 'number' ? o.tone : o.tone(x, y, z),
    ));
  };
  for (let i = 0; i < N.idx.length; i += 3) {
    const p = N.idx[i],
      q = N.idx[i + 1],
      r = N.idx[i + 2];
    if (G[p] < -0.5 && G[q] < -0.5 && G[r] < -0.5) continue;
    b.tri(vert(p), vert(q), vert(r));
  }
}
/** Length round a tower in whole lozenges, so the pattern closes. */
const girth = (t: Tower) => Math.round((TAU * t.r) / 1.56) * 1.56;
function tower(b: Buf, H: HF, P: Plan, t: Tower, h: number) {
  const F = foot(H, t),
    base = F.y + 0.7 + ((t.seed * 7) % 1) * 1.1,
    th = Math.min(1.05, t.r * 0.32),
    turn = t.seed * 6,
    low = F.lo - base - 0.8,
    g0 = H(t.x, t.z) - base,
    ri = t.r - th;
  // round rooms: a dome springs from the wall, most have lost part of it
  const spring = 3.1,
    f: Sdf = (x, y, z) => {
      const a = Math.atan2(z, x),
        q = round(x, z, t.sides, turn),
        top = rim(t, a) - (t.dome ? 0 : gap(a * t.r, t.seed) * 0.95 * (1 - smooth(0.1, 0.5, Math.cos(a - t.open)) * t.gone)),
        rib = t.dome ? (Math.abs(n3(Math.cos(a) * 3.4 + t.seed * 50, y * 0.12, Math.sin(a) * 3.4) * 2 - 1) - 0.4) * 0.55 * smooth(-2, 2, y) : 0;
      const R = t.r + clamp((t.h - y) * 0.03, -0.1, 0.5) + (y < 0 ? 0.16 + clamp(-y * 0.03, 0, 0.35) : 0) + rib;
      let d = smax(q - R, y - top, 0.3);
      if (y > g0 - 1) {
        let hollow = Math.max(q - ri, g0 + 0.08 - y);
        if (t.dome) {
          const s = Math.hypot(q, Math.max(0, y - spring) * 1.05),
            hole = smooth(0, 1, t.dome) * ri * 1.05 + fb(a + t.seed * 20, 3, y * 0.5, 2) * 1.6;
          hollow = Math.max(hollow, s - ri, 0);
          if (q < hole) hollow = Math.max(q - Math.min(hole, ri), g0 + 0.08 - y);
          else hollow = Math.max(q - ri, s - ri, g0 + 0.08 - y);
        }
        d = Math.max(d, -hollow);
      }
      if (t.door !== undefined) {
        const c = Math.cos(t.door),
          s = Math.sin(t.door),
          al = x * c + z * s,
          ac = Math.abs(-x * s + z * c),
          v = y - g0;
        d = Math.max(d, -Math.max(v < 1.5 ? ac - 0.6 : Math.hypot(ac, v - 1.5) - 0.6, 0.05 - v, 1 - al));
      }
      return d + fb(x * 0.75 + t.seed * 90, y * 0.75, z * 0.75, 3) * 0.24;
    };
  const m = t.r + 1.3;
  solid(b, H, {
    x: t.x,
    z: t.z,
    yaw: 0,
    y0: base,
    lo: [-m, Math.max(low, -26), -m],
    hi: [m, t.h * 1.35 + 0.6, m],
    f,
    h,
    kind: t.deco ? KIND.deco : KIND.brick,
    tone: t.seed,
    uv: (x, y, z) => [(Math.atan2(z, x) / TAU + 0.5) * girth(t), t.deco ? y : y + base - H(t.x + x, t.z + z) - 0.55],
  });
}
function wall(b: Buf, H: HF, P: Plan, w: Wall, h: number) {
  const len = Math.hypot(w.bx - w.ax, w.bz - w.az),
    X = (w.ax + w.bx) / 2,
    Z = (w.az + w.bz) / 2,
    yaw = Math.atan2(w.bz - w.az, w.bx - w.ax),
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    y0 = H(X, Z),
    n = Math.max(2, Math.round(len / 1.5)),
    top = new Float32Array(n + 1),
    gr = new Float32Array(n + 1);
  let lo = 1e9,
    hi = -1e9;
  for (let i = 0; i <= n; i++) {
    const u = (i / n - 0.5) * len;
    let g = -1e9;
    for (const v of [-0.7, 0, 0.7]) {
      const y = H(X + c * u - s * v, Z + s * u + c * v) - y0;
      g = Math.max(g, y);
      lo = Math.min(lo, y);
    }
    gr[i] = Math.min(g, H(X + c * u, Z + s * u) - y0 + 1);
    top[i] = gr[i] + crest(w, i / n, len);
    hi = Math.max(hi, top[i]);
  }
  lo -= 0.7;
  const at = (a: Float32Array, x: number) => {
      const k = clamp(x / len + 0.5) * n,
        i = Math.min(n - 1, k | 0);
      return lerp(a[i], a[i + 1], k - i);
    },
    free = P.off(X, Z) > len / 2 + 4;
  const f: Sdf = (x, y, z) => {
    const e = Math.max(Math.abs(x) - len / 2, 0),
      g = at(gr, x),
      tp = at(top, x) - (w.cren ? gap(x + len / 2, w.seed) * 0.95 : 0);
    let d = smax(Math.hypot(e, z) - w.th / 2 - clamp((tp - y) * 0.035, 0, 0.35) - (y < g + 0.8 ? 0.12 : 0), y - tp, 0.3);
    if (w.cren) {
      const p = Math.abs(((((x / 6.2 + w.seed) % 1) + 1) % 1) - 0.5) * 6.2;
      d = Math.min(d, Math.max(Math.hypot(p, z) - w.th / 2 - 0.45, y - tp + 0.35)); /* half-round piers */
    }
    if (w.hole && n3(w.seed, 5, 1) > 0.3)
      d = Math.max(d, -(Math.hypot((x - (n3(w.seed, 1, 7) - 0.5) * len * 0.6) * 0.95, y - g - 1.3) - 0.85 - fb(x * 1.7, y * 1.7, w.seed, 2) * 0.8));
    if (!free) d = Math.max(d, 2.05 + fb(x, y * 0.7, z, 2) * 0.7 - P.off(X + c * x - s * z, Z + s * x + c * z));
    return d + fb(x * 0.8 + w.seed * 7, y * 0.8, z * 0.8, 3) * 0.24;
  };
  const m = w.th / 2 + 0.95;
  solid(b, H, {
    x: X,
    z: Z,
    yaw,
    y0,
    lo: [-len / 2 - 0.9, lo, -m],
    hi: [len / 2 + 0.9, hi + 0.5, m],
    f,
    h,
    kind: KIND.brick,
    tone: (w.seed * 0.37) % 1,
    uv: (x, y) => [x + len / 2 + w.seed * 11, y - at(gr, x) - 0.75],
  });
}
/** The path goes through a spur of rock. */
function tunnel(b: Buf, H: HF, P: Plan, h: number) {
  const { x, y, z, yaw } = P.tunnel,
    a = Math.PI / 2 - yaw,
    c = Math.cos(a),
    s = Math.sin(a),
    f: Sdf = (X, Y, Z) => {
      const r = 5.4 + fb(X * 0.23, Y * 0.12, Z * 0.23 + 40, 3) * 4.2,
        q = Math.hypot(Math.max(0, Math.abs(X) - 1.4) * 1.5, Z * 0.72, Math.max(0, Y - 1.2) * 1.12),
        v = Y + 0.05,
        k = P.off(x + c * X - s * Z, z + s * X + c * Z),
        bore = Math.max(v < 1.7 ? k - 1.35 : Math.hypot(k, (v - 1.7) * 1.15) - 1.35, -v - 0.6) - fb(X * 0.9, Y * 0.9, Z * 0.9 + 9, 3) * 0.35;
      return Math.max(q - r, -bore) + fb(X * 0.6, Y * 0.5, Z * 0.6, 3) * 0.7;
    };
  solid(b, H, { x, z, yaw: a, y0: y, lo: [-7.5, -9, -10], hi: [7.5, 8, 10], f, h, kind: KIND.rock, tone: 0.5, uv: (X, Y) => [X, Y] });
}
/** How much rock lies over the ground here (0 none). The bank a road is cut into is steep too, but it is earth: no rock near a road, nor where only a few metres are steep. */
export const cover = (H: HF, P: Plan, road: HF): HF => {
  const T = P.towers,
    ctr = new Map<string, Tower[]>();
  for (const t of T)
    for (let i = -1; i <= 1; i++)
      for (let k = -1; k <= 1; k++) {
        const q = `${Math.floor(t.x / 16) + i},${Math.floor(t.z / 16) + k}`,
          l = ctr.get(q);
        if (l) l.push(t);
        else ctr.set(q, [t]);
      }
  return (x, z) => {
    let a =
      smooth(0.6, 1.02, slopeOf(H, x, z, 2.5)) *
      smooth(AREA.x0 + 6, AREA.x0 + 50, x) *
      smooth(AREA.x0 + 534, AREA.x0 + 490, x) *
      smooth(AREA.z0 + 6, AREA.z0 + 40, z) *
      smooth(AREA.z0 + 614, AREA.z0 + 560, z);
    if (!a) return 0;
    a *= smooth(2.6, 9, P.off(x, z)) * smooth(7, 12, road(x, z)) * smooth(0.5, 0.75, slopeOf(H, x, z, 8));
    for (const t of ctr.get(`${Math.floor(x / 16)},${Math.floor(z / 16)}`) ?? []) a *= lerp(0.25, 1, smooth(t.r, t.r + 4, Math.hypot(t.x - x, t.z - z)));
    /* a trace of rock would be single stones without a cliff */ return clamp((a - 0.08) / 0.92);
  };
};
/** Rock pushed out of the slope: sharp ribs between gullies that run straight down it, needles, and the edges of the beds. gx, gz: which way is down. */
const rough = (x: number, y: number, z: number, gx: number, gz: number) => {
  const wx = x + fb(x * 0.06, 1, z * 0.06, 2) * 6,
    wz = z + fb(x * 0.06 + 9, 1, z * 0.06, 2) * 6;
  let a = 0,
    b = 0;
  for (let i = -3; i <= 3; i++) {
    const u = wx + gx * i * 3.4,
      v = wz + gz * i * 3.4;
    a += n3(u * 0.13, 1.5, v * 0.13);
    b += n3(u * 0.31 + 40, 1.5, v * 0.31);
  }
  const rib = (t: number, k: number) => 1 - clamp(Math.abs(t / 7 - 0.5) * k),
    r1 = rib(a, 5.5),
    r2 = rib(b, 7),
    beds = n3(3, y * 0.42 + fb(x * 0.03, 1, z * 0.03, 2) * 4, 5),
    needle = smooth(0.62, 0.8, n3(x * 0.16, y * 0.05, z * 0.16)) * r1;
  return 0.3 + 4.6 * r1 * Math.sqrt(r1) + 2.2 * r2 + 2.6 * needle + 1.1 * smooth(0.35, 0.65, beds) + (fb(x * 0.7, y * 0.5, z * 0.7, 3) + 0.4) * 1.7;
};
/** The rock skin. step: grid, edge: longest side of a triangle. all: also over flat ground (far model); returns how many indices are rock. */
function skin(b: Buf, H: HF, P: Plan, [lift, plate, road]: HF[], step: number, edge: number, all = false) {
  const A = cover(H, P, road),
    /* loose red earth over the ground of the map: all over the plateau, and between the path and the rock. 1 solid, thinning out to 0 at its edge */ earth: HF =
      (x, z) => {
        const o = P.off(x, z);
        return Math.max(plate(x, z), o < 9 ? smooth(9, 5.5, o) * smooth(0.24, 0.42, slopeOf(H, x, z, 2.5)) : 0);
      },
    need = (x: number, z: number) => A(x, z) > 0 || earth(x, z) > 0 || lift(x, z) > 0,
    from = b.count,
    start = b.i.length,
    ids = new Map<number, number>(),
    flat: number[] = [],
    W = (AREA.n - 1) * 2,
    D = (AREA.m - 1) * 2;
  const amount: number[] = [],
    vert = (x: number, z: number) => {
      const key = Math.round((x - AREA.x0) * 32) * 65536 + Math.round((z - AREA.z0) * 32);
      let q = ids.get(key);
      if (q !== undefined) return q;
      const y = H(x, z),
        a = A(x, z),
        e = 2.5,
        t = earth(x, z),
        over = smooth(0.05, 0.3, lift(x, z)),
        path = smooth(2, 2.9, P.off(x, z)),
        u = Math.max(over, smooth(0.02, 0.2, t)),
        /* over the ground of the map, but under the bed of a path */ rise = lerp(lerp(-0.45, -0.04, over), lerp(-0.45, 0.14, u), path);
      let nx = H(x - e, z) - H(x + e, z),
        nz = H(x, z - e) - H(x, z + e);
      const l = Math.hypot(nx, nz, 2 * e) || 1,
        up = (2 * e) / l;
      nx /= l;
      nz /= l;
      const q2 = Math.hypot(nx, nz) || 1,
        r = rough(x, y, z, nx / q2, nz / q2),
        d = lerp(all ? 0.25 : rise, r, all ? a : Math.min(1, a * 1.6));
      q = b.v(
        x + nx * d,
        y + up * d * 0.75,
        z + nz * d,
        0,
        1,
        0,
        x - AREA.x0,
        clamp(Math.max(t, over, a * 4)),
        1,
        lerp(1, 0.3 + 0.7 * smooth(0.8, 6.5, r), Math.min(1, a * 2)),
        lerp(KIND.way, KIND.rock, smooth(0.1, 0.45, a + fb(x * 0.4, y * 0.4, z * 0.4, 2) * 0.3)),
        0.5,
      );
      amount[q - from] = Math.max(a, u * path, over);
      ids.set(key, q);
      return q;
    };
  const tri = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number, n: number): void => {
    /* finer along the paths, where one stands before it; the limit belongs to the edge, so neighbours agree */ const L = (
        x: number,
        z: number,
        X: number,
        Z: number,
      ) => Math.hypot(X - x, H(X, Z) - H(x, z), Z - z) * (!all && P.off((x + X) / 2, (z + Z) / 2) < 9 ? edge / 1.3 : 1),
      l = [L(ax, az, bx, bz), L(bx, bz, cx, cz), L(cx, cz, ax, az)],
      m = Math.max(...l);
    if (m > edge && n < 12) {
      const i = l.indexOf(m);
      if (i === 1) return tri(bx, bz, cx, cz, ax, az, n);
      if (i === 2) return tri(cx, cz, ax, az, bx, bz, n);
      const x = (ax + bx) / 2,
        z = (az + bz) / 2;
      tri(ax, az, x, z, cx, cz, n + 1);
      tri(x, z, bx, bz, cx, cz, n + 1);
      return;
    }
    const p = vert(ax, az),
      q = vert(bx, bz),
      r = vert(cx, cz),
      k = Math.max(amount[p - from], amount[q - from], amount[r - from]);
    if (k > 0.03) b.tri(p, q, r);
    else if (all) flat.push(p, q, r);
  };
  for (let z = 0; z + step <= D; z += step)
    for (let x = 0; x + step <= W; x += step) {
      const X = AREA.x0 + x,
        Z = AREA.z0 + z,
        X1 = X + step,
        Z1 = Z + step;
      if (!all && !need(X, Z) && !need(X1, Z) && !need(X, Z1) && !need(X1, Z1)) continue;
      tri(X, Z1, X1, Z, X, Z, 0);
      tri(X1, Z, X, Z1, X1, Z1, 0);
    }
  const kept = b.i.length;
  b.i.push(...flat);
  b.smooth(from, start);
  b.i.length = kept;
  return flat;
}
/** Beds of the paths, with uv = metres off the middle, metres along. */
function ways(b: Buf, H: HF, P: Plan): number[][] {
  const Q = [-3.6, -2.7, -1.9, -1.1, 0, 1.1, 1.9, 2.7, 3.6],
    parts: number[][] = [];
  for (const { line: L, n } of P.ways) {
    const s0 = b.count,
      t0 = b.i.length;
    for (let i = 0; i < n; i++) {
      const o = i * 4,
        c = Math.cos(L[o + 3]),
        k = Math.sin(L[o + 3]),
        Y = Q.map((q) => P.bed(L[o] + c * q, L[o + 2] - k * q) ?? H(L[o] + c * q, L[o + 2] - k * q)),
        /* a side that is banked up is solid down to its foot; only a path level with the ground thins out */ high = [-1, 1].map((d) =>
          Q.some((q, j) => q * d > 1 && Y[j] - H(L[o] + c * q, L[o + 2] - k * q) >= 0.25),
        );
      Q.forEach((q, j) => {
        const x = L[o] + c * q,
          z = L[o + 2] - k * q,
          y = Y[j];
        b.v(
          x,
          y + (Math.abs(q) < 1.5 ? fb(x * 0.8, 0, z * 0.8, 2) * 0.05 : -0.012 * Math.abs(q)),
          z,
          0,
          1,
          0,
          q,
          i * 1.5,
          1,
          1,
          KIND.way,
          high[q < 0 ? 0 : 1] ? 0 : 1,
        );
      });
      if (i)
        for (let j = 0; j < Q.length - 1; j++) {
          const a = s0 + (i - 1) * Q.length + j;
          b.quad(a, a + Q.length, a + Q.length + 1, a + 1);
        }
    }
    b.smooth(s0, t0);
    const m = (Q.length - 1) * 6;
    for (let i = t0; i < b.i.length; i += m * 12) parts.push(b.i.slice(i, Math.min(b.i.length, i + m * 12)));
  }
  return parts;
}
/** Fallen brick and rock: cut stones, merged. Returns the big ones for colliders. */
function rubble(b: Buf, H: HF, P: Plan, small: boolean): number[] {
  const R = rng(4711),
    S: number[] = [],
    drop = (x: number, z: number, s: number, brick: boolean) => {
      if (P.off(x, z) > 1.5 + s) S.push(x, z, s, brick ? 1 : 0);
    };
  for (const w of P.walls) {
    const l = Math.hypot(w.bx - w.ax, w.bz - w.az),
      nx = -(w.bz - w.az) / l,
      nz = (w.bx - w.ax) / l;
    for (let i = 0; i < l * 0.8; i++) {
      const k = R(),
        e = (R() < 0.5 ? 1 : -1) * (w.th * 0.6 + R() * R() * 4);
      drop(lerp(w.ax, w.bx, k) + nx * e, lerp(w.az, w.bz, k) + nz * e, 0.1 + R() * R() * 0.42, true);
    }
  }
  for (const t of P.towers)
    for (let i = 0; i < t.r * 7; i++) {
      const a = t.open + (R() - 0.5) * 2.6,
        d = t.r * (1.08 + R() * 1.5);
      drop(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, 0.12 + R() * R() * 0.55, true);
    }
  for (let i = 0; i < 2200; i++) {
    const x = AREA.x0 + 60 + R() * 420,
      z = AREA.z0 + 90 + R() * 430,
      s = 0.2 + Math.pow(R(), 4) * 1.9,
      g = slopeOf(H, x, z);
    if (g > 0.22 && g < 0.75) drop(x, z, s, false);
  }
  const I = 1.618,
    V = [
      [-1, I, 0],
      [1, I, 0],
      [-1, -I, 0],
      [1, -I, 0],
      [0, -1, I],
      [0, 1, I],
      [0, -1, -I],
      [0, 1, -I],
      [I, 0, -1],
      [I, 0, 1],
      [-I, 0, -1],
      [-I, 0, 1],
    ],
    F = [
      0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2,
      4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
    ],
    big: number[] = [];
  for (let i = 0; i < S.length; i += 4) {
    const [x, z, s, k] = S.slice(i, i + 4),
      y = H(x, z) + s * 0.16,
      yaw = R() * TAU,
      c = Math.cos(yaw),
      q = Math.sin(yaw),
      sd = R() * 50;
    if (s < 0.3 && !small) continue;
    if (s > 0.75) big.push(x, y, z, s * 0.62);
    const s0 = b.count,
      t0 = b.i.length;
    V.forEach(([a, e, g], j) => {
      const m = (0.42 + n3(j * 1.7 + sd, sd, 1) * 0.34) * s;
      const X = clamp(a * m, -0.62 * s, 0.6 * s),
        Z = clamp(g * m * 0.85, -0.5 * s, 0.55 * s);
      b.v(
        x + c * X - q * Z,
        y + clamp(e * m * 0.7, -0.5 * s, 0.4 * s),
        z + q * X + c * Z,
        0,
        1,
        0,
        x,
        3,
        1,
        0.55 + 0.35 * (e > 0 ? 1 : 0),
        k ? KIND.brick : KIND.rock,
        0.5,
      );
    });
    for (let j = 0; j < F.length; j += 3) b.tri(s0 + F[j], s0 + F[j + 1], s0 + F[j + 2]);
    b.smooth(s0, t0);
  }
  return big;
}
/** Cuts a mesh by square cells of the triangle middles. */
export function cut(b: Buf, size: number): MeshData[] {
  const by = new Map<string, number[]>(),
    p = b.p;
  for (let i = 0; i < b.i.length; i += 3) {
    const [q, r, s] = [b.i[i] * 3, b.i[i + 1] * 3, b.i[i + 2] * 3],
      k = `${Math.floor((p[q] + p[r] + p[s]) / 3 / size)},${Math.floor((p[q + 2] + p[r + 2] + p[s + 2]) / 3 / size)}`,
      l = by.get(k);
    if (l) l.push(i);
    else by.set(k, [i]);
  }
  return [...by.values()].map((l) => {
    const map = new Map<number, number>(),
      ix = new Uint32Array(l.length * 3);
    let n = 0;
    l.forEach((i, j) => {
      for (let c = 0; c < 3; c++) {
        const v = b.i[i + c];
        let q = map.get(v);
        if (q === undefined) map.set(v, (q = n++));
        ix[j * 3 + c] = q;
      }
    });
    const pos = new Float32Array(n * 3),
      nor = new Float32Array(n * 3),
      uv = new Float32Array(n * 2),
      k = new Uint8Array(n * 4);
    for (const [v, q] of map) {
      for (let c = 0; c < 3; c++) {
        pos[q * 3 + c] = p[v * 3 + c];
        nor[q * 3 + c] = b.n[v * 3 + c];
      }
      uv[q * 2] = b.t[v * 2];
      uv[q * 2 + 1] = b.t[v * 2 + 1];
      for (let c = 0; c < 4; c++) k[q * 4 + c] = b.k[v * 4 + c];
    }
    return pack(pos, nor, uv, k, ix);
  });
}
/** Simple pieces for the far model: the same outlines, few triangles. */
function farWorks(b: Buf, H: HF, P: Plan) {
  for (const t of P.towers) {
    const F = foot(H, t),
      base = F.y + 0.7 + ((t.seed * 7) % 1) * 1.1,
      n = 10,
      s0 = b.count,
      t0 = b.i.length;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU,
        c = Math.cos(a),
        s = Math.sin(a),
        y = rim(t, a) - 0.3;
      for (const [r, h] of [
        [t.r + 0.9, F.lo - base - 3],
        [t.r + 0.3, 0],
        [t.r, y],
        [t.r * 0.7, y],
        [t.r * 0.7, Math.min(y, 1)],
      ])
        b.v(t.x + c * r, base + h, t.z + s * r, 0, 1, 0, (a / TAU + 0.5) * girth(t), h, 1, r < t.r * 0.8 ? 0.4 : 0.85, t.deco ? KIND.deco : KIND.brick, t.seed);
      if (i)
        for (let j = 0; j < 4; j++) {
          const p = s0 + (i - 1) * 5 + j;
          b.quad(p, p + 1, p + 6, p + 5);
        }
    }
    b.smooth(s0, t0);
  }
  for (const w of P.walls) {
    if (w.h < 1.4) continue;
    const len = Math.hypot(w.bx - w.ax, w.bz - w.az),
      n = Math.max(1, Math.round(len / 4)),
      nx = -(w.bz - w.az) / len,
      nz = (w.bx - w.ax) / len,
      s0 = b.count,
      t0 = b.i.length;
    for (let i = 0; i <= n; i++) {
      const k = i / n,
        x = lerp(w.ax, w.bx, k),
        z = lerp(w.az, w.bz, k),
        g = H(x, z),
        y = P.off(x, z) < 2 ? -1 : crest(w, k, len) - (w.cren ? 0.3 : 0.1);
      for (const [e, h] of [
        [1, -2.5],
        [0.9, y],
        [-0.9, y],
        [-1, -2.5],
      ])
        b.v(x + nx * e * w.th * 0.5, g + h, z + nz * e * w.th * 0.5, 0, 1, 0, k * len + w.seed * 11, h - 0.75, 1, 0.8, KIND.brick, (w.seed * 0.37) % 1);
      if (i)
        for (let j = 0; j < 3; j++) {
          const p = s0 + (i - 1) * 4 + j;
          b.quad(p, p + 1, p + 5, p + 4);
        }
    }
    b.smooth(s0, t0);
  }
}
async function far(url: string): Promise<ZohakFar> {
  const r = await get(url);
  if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error(`no ground for Shahr-e Zuhak: ${r.status}`);
  return farOf(groundOf(unpack(await inflate(r))));
}
/** Heights and roads of the area, from the tile it lies in. */
export function groundOf(d: TileData): Ground {
  const { n, m } = AREA,
    h = new Float32Array(n * m),
    road = new Float32Array(n * m).fill(14),
    X = AREA.x0 - edgeOf(d.i) + PAD,
    Z = AREA.z0 - edgeOf(d.k) + PAD;
  for (let k = 0, q = 0; k < m; k++)
    for (let i = 0; i < n; i++, q++) {
      h[q] = sample(d.h, X + i * 2, Z + k * 2);
      if (d.A[((Z / STEP + k) * N + X / STEP + i) * 4 + 1] > 100) road[q] = 0;
    }
  const near = (q: number, i: number, k: number) => {
    for (const [a, b, l] of [
      [1, 0, 2],
      [0, 1, 2],
      [1, 1, 2.83],
      [1, -1, 2.83],
    ])
      for (const s of [1, -1]) {
        const u = i + a * s,
          v = k + b * s;
        if (u >= 0 && v >= 0 && u < n && v < m) road[q] = Math.min(road[q], road[v * n + u] + l);
      }
  };
  for (let k = 0, q = 0; k < m; k++) for (let i = 0; i < n; i++, q++) near(q, i, k);
  for (let k = m - 1, q = n * m - 1; k >= 0; k--) for (let i = n - 1; i >= 0; i--, q--) near(q, i, k);
  return { ...AREA, h, road };
}
/** What the rock skin asks besides the heights: ground added at the plateau, its red earth, metres to a road. */
const sheets = (g: Ground, c: { lift: Float32Array; plate: Float32Array }): HF[] =>
  [c.lift, c.plate, g.road ?? new Float32Array(g.h.length).fill(14)].map((h) => heights({ ...g, h }));
export function farOf(g: Ground): ZohakFar {
  const c = carve(g),
    H = heights(c.g),
    P = plan(H),
    b = new Buf();
  farWorks(b, H, P);
  const flat = skin(b, H, P, sheets(g, c), 12, 26, true),
    keep = b.i.length;
  for (const q of flat) b.i.push(q);
  return { ground: g, mesh: b.data(), keep };
}
export function nearOf(g: Ground): ZohakNear {
  const cv = carve(g),
    H = heights(cv.g),
    U = sheets(g, cv),
    P = plan(H),
    A = new Buf(),
    M = new Buf();
  for (const [b, h] of [
    [A, 0.36],
    [M, 0.68],
  ] as [Buf, number][]) {
    for (const t of P.towers) tower(b, H, P, t, h);
    for (const w of P.walls) wall(b, H, P, w, h);
    tunnel(b, H, P, h * 1.25);
  }
  skin(A, H, P, U, 2.5, 2.7);
  skin(M, H, P, U, 5, 7);
  const bits = cut(M, BIT),
    hold = (d: { pos: Float32Array; idx: Uint32Array; box: number[] }) => ({
      pos: d.pos,
      idx: d.idx,
      x: (d.box[0] + d.box[3]) / 2,
      z: (d.box[2] + d.box[5]) / 2,
      r: Math.hypot(d.box[3] - d.box[0], d.box[5] - d.box[2]) / 2,
    });
  const W = new Buf(),
    parts = ways(W, H, P),
    way = parts.map((ix) => {
      const c = new Buf();
      c.p = W.p;
      c.n = W.n;
      c.t = W.t;
      c.k = W.k;
      c.i = ix;
      return hold(cut(c, 1e6)[0]);
    });
  for (const b of [A, M]) {
    const s = b.count;
    for (const v of W.p) b.p.push(v);
    for (const v of W.n) b.n.push(v);
    for (const v of W.t) b.t.push(v);
    for (const v of W.k) b.k.push(v);
    for (const v of W.i) b.i.push(v + s);
  }
  const blocks = rubble(A, H, P, true);
  rubble(M, H, P, false);
  const [m, u] = P.ways,
    L = u.line,
    e = (u.n - 1) * 4,
    t = P.tunnel;
  return {
    near: cut(A, CELL / 2),
    mid: cut(M, CELL),
    solid: bits.map(hold),
    way,
    blocks: new Float32Array(blocks),
    top: [L[e], L[e + 1], L[e + 2], L[e + 3]],
    full: cv.g,
    lift: cv.lift,
    gate: [t.x, t.y, t.z, t.yaw],
    lines: [m.line, L],
  };
}
export const zohak = (o: ZohakIn): Promise<ZohakFar> | ZohakNear => (o.part === 'far' ? far(o.url) : nearOf(o.ground));
export { MID };
