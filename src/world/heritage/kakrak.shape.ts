/** The caves of Kakrak: a low cliff at the foot of the hills east of the stream, cells in rows, the empty niche of the standing Buddha that was blown up in 2001, and above them the ruin of the old watchtower. Runs in the worker.
 *  Known: the place (OpenStreetMap node 7474029286), the side of the valley, about 100 caves and niches in low cliffs, a niche about 7 m high that looks west into the evening sun, an Islamic watchtower on top. The tower follows a photo (Wikimedia Commons, Old Tower in Kakrak Valley of Bamiyan).
 *  A guess: how the cliff runs, and which cell sits where. */
import { Buf, clamp, fb, lerp, n3, rng, smax, smin, smooth, type MeshData } from './lib';
import type { Sdf } from './sdf';
import { cut, solid } from './zohak.shape';
/** Heights of the map, 2 m apart, n wide (x) and m deep (z). */
export const AREA = { x0: 2050, z0: 1640, n: 60, m: 76 };
/** The cliff: height of the ground at its foot, and from where to where it runs. */
const FOOT = 40,
  Z0 = 1672,
  Z1 = 1776,
  SLOPE = 0.85,
  TALL = 12.5;
export const NICHE = { z: 1746, floor: 2.6, half: 1.95, high: 7.2, deep: 3.2 },
  TOWER = { x: 2134, z: 1713 };
export type KakrakIn = { h: Float32Array };
interface Part {
  pos: Float32Array;
  idx: Uint32Array;
  x: number;
  z: number;
  r: number;
}
export interface KakrakOut {
  /** the cliff and the tower */ near: MeshData[];
  mid: MeshData[];
  solid: Part[];
  /** before the niche: x, y, z, and the way out */ front: [number, number, number, number, number];
}
type HF = (x: number, z: number) => number;
const field = (h: Float32Array): HF => {
  const { x0, z0, n, m } = AREA;
  return (x, z) => {
    const u = clamp((x - x0) / 2, 0, n - 1.001),
      v = clamp((z - z0) / 2, 0, m - 1.001),
      i = u | 0,
      k = v | 0,
      a = u - i,
      b = v - k,
      o = k * n + i;
    return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + n] * (1 - a) + h[o + n + 1] * a) * b;
  };
};
/** The same ground without its small lumps; the cliff follows its lines of equal height. */
function calm(h: Float32Array): HF {
  const { n, m } = AREA;
  let a = h;
  for (let q = 0; q < 3; q++) {
    const b = new Float32Array(n * m);
    for (let k = 0; k < m; k++)
      for (let i = 0; i < n; i++) {
        let s = 0,
          t = 0;
        for (let v = Math.max(0, k - 2); v <= Math.min(m - 1, k + 2); v++)
          for (let u = Math.max(0, i - 2); u <= Math.min(n - 1, i + 2); u++) {
            s += a[v * n + u];
            t++;
          }
        b[k * n + i] = s / t;
      }
    a = b;
  }
  return field(a);
}
interface Cell {
  x: number;
  z: number;
  tx: number;
  tz: number;
  y: number;
  w: number;
  high: number;
  deep: number;
  arch: number;
}
/** Spot on the cliff line at z, and which way it looks. */
function front(S: HF, z: number) {
  let x = AREA.x0 + 4;
  while (x < AREA.x0 + 100 && S(x, z) < FOOT) x += 0.25;
  const e = 3,
    gx = S(x + e, z) - S(x - e, z),
    gz = S(x, z + e) - S(x, z - e),
    l = Math.hypot(gx, gz) || 1;
  return { x, z, nx: -gx / l, nz: -gz / l };
}
/** The middle of the empty niche on this ground, and the way out of it. */
export const nicheAt = (h: HF) => ({ ...front(h, NICHE.z), y: FOOT + NICHE.floor + NICHE.high / 2 });
const box = (x: number, y: number, w: number, top: number, r: number) => {
  const a = Math.abs(x) - w + r,
    b = y - top + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r;
};
function cliff(H: HF, S: HF) {
  const at = front(S, NICHE.z),
    N = { ...at, tx: -at.nz, tz: at.nx },
    R = rng(2001),
    cells: Cell[] = [];
  // three storeys of cells, none in the way of the niche
  for (const [row, step] of [
    [1.7, 5.2],
    [4.7, 4.3],
    [7.6, 5.6],
  ])
    for (let z = Z0 + 7 + R() * 3; z < Z1 - 7; z += step * (0.7 + R() * 0.7)) {
      const f = front(S, z);
      if (Math.hypot(f.x - N.x, f.z - N.z) < NICHE.half + 2.4) continue;
      const big = R(),
        w = big > 0.85 ? 1.15 : 0.55 + R() * 0.3,
        y = row + (R() - 0.5) * 0.9,
        high = Math.min(1.5 + R() * 0.6 + (big > 0.85 ? 0.5 : 0), 2.4);
      cells.push({ x: f.x, z: f.z, tx: -f.nz, tz: f.nx, y, w, high, deep: clamp(y / SLOPE + 0.5, 1.5, 3.4), arch: 0.25 + R() * 0.75 });
    }
  const top = (z: number) =>
    smooth(Z0, Z0 + 15, z) * smooth(Z1, Z1 - 17, z) * (TALL + fb(z * 0.09, 3, 1, 2) * 4.2) -
    smooth(0.62, 0.8, n3(z * 0.13, 7, 2)) * 2.6 * smooth(4, 8, Math.abs(z - NICHE.z)) +
    0.4;
  /** Gullies that part the cliff into buttresses; none near the niche. */
  const cleft = (z: number) => smooth(0.58, 0.82, n3(z * 0.12, 11, 2)) * smooth(3.5, 8, Math.abs(z - NICHE.z));
  /** Air of the niche: straight sides, a round head a little narrower than the body. */
  const hollow = (t: number, v: number, q: number) => {
    const o = smin(box(t, v, NICHE.half, NICHE.high * 0.74, 0.7), box(t, v, NICHE.half * 0.78, NICHE.high, NICHE.half * 0.76), 0.3);
    /* broken rock where the figure stood */ const body = smooth(1.35, 0.8, Math.abs(t) + Math.max(0, v - 5.2) * 0.75) * smooth(6.6, 6, v);
    return Math.max(o, q - NICHE.deep + body * (0.45 + fb(t * 1.3, v * 1.1, 4, 3) * 1.1), -v, -q - 5);
  };
  const f: Sdf = (x, y, z) => {
    const d = (S(x, z) - FOOT) / SLOPE,
      v = y - FOOT,
      warp = z + fb(z * 0.2, y * 0.1, x * 0.1, 2) * 3,
      flute = Math.abs(n3(warp * 0.42, v * 0.045, 5) * 2 - 1),
      beds = n3(3, v * 0.85 + fb(z * 0.05, 1, 4, 2) * 2, 8);
    const calmed = smooth(NICHE.half + 0.2, NICHE.half + 2.2, Math.hypot(x - N.x, z - N.z)),
      out =
        (flute - 0.5) * 1.5 * lerp(0.25, 1, calmed) * smooth(0.5, 4, v) + (beds - 0.5) * 0.7 - clamp(v * 0.05, 0, 0.6) - fb(x * 0.6, y * 0.5, z * 0.6, 3) * 0.6;
    let s = smax(-d - 0.6 - out * 0.8 + cleft(z) * 2.2, v - top(z) + cleft(z + d * 0.3) * 3.5 - Math.max(0, d) * 0.5 - fb(x * 0.25, 2, z * 0.25, 2) * 1.6, 1.8);
    if (s > 1.5 || d > 9) return s;
    const a = x - N.x,
      b = z - N.z,
      rough = fb(x * 1.3, y * 1.3, z * 1.3, 2) * 0.22;
    if (Math.hypot(a, b) < 9) s = Math.max(s, -hollow(a * N.tx + b * N.tz, v - NICHE.floor, -(a * N.nx + b * N.nz)) + rough * 0.7);
    for (const c of cells) {
      const p = x - c.x,
        r = z - c.z;
      if (p * p + r * r > 30) continue;
      const t = p * c.tx + r * c.tz,
        q = r * c.tx - p * c.tz,
        u = v - c.y,
        w = c.w * lerp(1, 1.5, smooth(0.5, 1.2, q)),
        h = c.high * lerp(1, 1.1, smooth(0.5, 1.2, q));
      s = Math.max(s, -Math.max(box(t, u, w, h, w * c.arch), -u, q - c.deep, -q - 4) + rough);
    }
    return s;
  };
  /** How dark the soot is: black in the cells, grey over their mouths, none in the niche. */
  const tone = (x: number, y: number, z: number) => {
    let s = 0.5;
    for (const c of cells) {
      const p = x - c.x,
        r = z - c.z;
      if (p * p + r * r > 16) continue;
      const t = Math.abs(p * c.tx + r * c.tz),
        q = r * c.tx - p * c.tz,
        u = y - FOOT - c.y;
      if (t < c.w * 1.6 && u > -0.2 && u < c.high * 1.15) s = Math.min(s, lerp(0.5, 0.12, smooth(0.1, 1.2, q)));
      else if (t < c.w && u > 0 && u < c.high + 1.4) s = Math.min(s, 0.4);
    }
    return s;
  };
  return { f, tone, N, lo: [-16, -5, Z0 - 2 - NICHE.z], hi: [34, TALL + 8, Z1 + 2 - NICHE.z], H };
}
/** The watchtower after the photo: a mound with deep rain gullies, a square body with round corners, a band where a floor was, slits, and a thinner head that has lost one side. 0 is the top of the mound. */
const watch: Sdf = (x, y, z) => {
  const a = Math.atan2(z, x),
    q = Math.hypot(x, z),
    rib = Math.abs(n3(Math.cos(a) * 3.2 + 9, y * 0.09, Math.sin(a) * 3.2) * 2 - 1) - 0.4,
    mound = smax(q - 2.5 + Math.min(0, y) * 0.62 - rib * 1.7 * smooth(0, -2.5, y), y - 0.1, 0.6);
  const X = x + y * 0.02,
    sq = (w: number, cx: number) => {
      const p = Math.max(Math.abs(X - cx) - w + 0.6, 0),
        r = Math.max(Math.abs(z) - w + 0.6, 0);
      return Math.hypot(p, r) - 0.6 + Math.min(0, Math.max(Math.abs(X - cx) - w + 0.6, Math.abs(z) - w + 0.6));
    };
  const w = lerp(2.05, 1.62, clamp(y / 6.6)),
    body = Math.max(sq(w, 0), y - 6.5 - fb(x * 0.9, 2, z * 0.9, 2) * 1.5),
    w2 = lerp(1.4, 0.72, clamp((y - 5.5) / 5)),
    head = Math.max(sq(w2, -0.3), y - 10.4 - fb(x * 1.4, 5, z * 1.4, 2) * 1.2);
  let d = Math.min(Math.max(smin(body, head, 0.5), -1 - y), mound);
  d = Math.max(d, -Math.max(sq((y < 6 ? w : w2) - 0.72, y < 6 ? 0 : -0.3), 0.6 - y));
  /* hollow */ d += smooth(0.24, 0.05, Math.abs(y - 1.9)) * 0.16; /* the band */
  const slit = (t: number, c: number, y0: number, h: number) => Math.max(Math.abs(Math.abs(t) - c) - 0.15, Math.abs(y - y0) - h);
  d = Math.max(d, -Math.min(slit(z, 0.72, 4.1, 0.55), slit(x, 0.72, 4.1, 0.55), Math.max(Math.abs(z) - 0.17, Math.abs(y - 9.2) - 0.35)));
  return d + fb(x * 1.1, y * 0.35, z * 1.1, 3) * 0.42;
};
export function kakrak(o: KakrakIn): KakrakOut {
  const H = field(o.h),
    S = calm(o.h),
    C = cliff(H, S),
    { N } = C,
    ground = H(TOWER.x, TOWER.z),
    [near, mid] = [
      [0.4, 0.26],
      [0.85, 0.5],
    ].map(([h, t]) => {
      const a = new Buf(),
        b = new Buf();
      solid(a, H, {
        x: N.x,
        z: NICHE.z,
        yaw: 0,
        y0: FOOT,
        lo: C.lo,
        hi: C.hi,
        f: (x, y, z) => C.f(x + N.x, y + FOOT, z + NICHE.z),
        h,
        kind: 0,
        tone: (x, y, z) => C.tone(x + N.x, y + FOOT, z + NICHE.z),
        uv: (x, y, z) => [z, y + FOOT - H(x + N.x, z + NICHE.z)],
      });
      solid(b, H, {
        x: TOWER.x,
        z: TOWER.z,
        yaw: 0.35,
        y0: ground + 3.6,
        lo: [-10, -13, -10],
        hi: [10, 12, 10],
        f: watch,
        h: t,
        kind: 0,
        tone: 0.5,
        uv: (x, y) => [x, y + 3],
      });
      return [a, b];
    });
  const hold = (d: MeshData): Part => ({
    pos: d.pos,
    idx: d.idx,
    x: (d.box[0] + d.box[3]) / 2,
    z: (d.box[2] + d.box[5]) / 2,
    r: Math.hypot(d.box[3] - d.box[0], d.box[5] - d.box[2]) / 2,
  });
  return {
    near: near.map((b) => b.data()),
    mid: mid.map((b) => b.data()),
    solid: mid.flatMap((b) => cut(b, 9)).map(hold),
    front: [N.x, FOOT, N.z, N.nx, N.nz],
  };
}
