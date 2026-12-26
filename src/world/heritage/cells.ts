/** Rock-cut rooms as distance fields (negative = air): plan, walls, cornice and ceiling after the published plans of the Bamyan caves. Frame: x along the cliff, y up from the floor, z into the rock. */
import { clamp, fb, smax } from './lib';
export interface Cell {
  /** middle of the room, half width */ x: number;
  z: number;
  r: number;
  plan: 'square' | 'oct' | 'round';
  roof: 'dome' | 'squinch' | 'lantern' | 'barrel' | 'flat';
  /** height of the walls */ wall: number;
  /** way out and its length from the middle */ dx: number;
  dz: number;
  len: number;
  /** half width of the door */ door?: number;
  /** tall niches in the walls (sides of the plan) and small ones in a ring under the dome */ niches?: boolean;
  ring?: number;
  bench?: boolean;
  /** 0..1 blackened ceiling, painted ceiling */ soot: number;
  paint?: boolean;
}
/** Chapels round the feet of the great Buddha: I and II behind, IV on the east side, VI and VII on the west (survey plan of 2003; III, V and VIII to X are left out, two of them lay under rubble; I stands 1.2 m further west than surveyed, clear of the foot). */
export const BIG: Cell[] = [
  { x: -7.5, z: 19.3, r: 3.2, plan: 'oct', roof: 'dome', wall: 2.7, dx: 0, dz: -1, len: 6.2, niches: true, ring: 14, soot: 0.35 },
  { x: 7.6, z: 20.1, r: 3.6, plan: 'round', roof: 'dome', wall: 2.6, dx: 0, dz: -1, len: 7, niches: true, ring: 18, soot: 0.15, paint: true },
  { x: 16.8, z: 11.2, r: 2.3, plan: 'square', roof: 'squinch', wall: 2.3, dx: -1, dz: 0, len: 7, soot: 0.6, bench: true },
  { x: -17.6, z: 11.3, r: 2.5, plan: 'square', roof: 'dome', wall: 2.5, dx: 1, dz: 0, len: 8, niches: true, soot: 0.8 },
  { x: -17.2, z: 4.5, r: 2.2, plan: 'oct', roof: 'dome', wall: 2.3, dx: 1, dz: 0, len: 7.6, bench: true, soot: 1 },
];
/** Caves I to VII of the small niche, after the laser scan plan of 2007. The way to the first runs between the feet. */
export const SMALL: Cell[] = [
  { x: -0.2, z: 14.9, r: 1.95, plan: 'oct', roof: 'dome', wall: 2.2, dx: 0, dz: -1, len: 8.6, niches: true, soot: 0.5 },
  { x: 5.1, z: 15.2, r: 2.3, plan: 'oct', roof: 'dome', wall: 2.3, dx: 0, dz: -1, len: 5.4, bench: true, soot: 0.3 },
  { x: -5.6, z: 14.4, r: 1.7, plan: 'square', roof: 'flat', wall: 2.4, dx: 0, dz: -1, len: 4.6, soot: 0.9 },
  { x: -11.3, z: 7.9, r: 2.3, plan: 'round', roof: 'dome', wall: 2.1, dx: 1, dz: 0, len: 5, soot: 0.7 },
  { x: 11.4, z: 4.4, r: 2, plan: 'square', roof: 'lantern', wall: 2.3, dx: -1, dz: 0, len: 5, niches: true, soot: 0.25, paint: true },
];
/** Walk-in caves along the foot of the cliff. The room starts T metres behind the face. */
export const T = 2.2;
type Walk = Omit<Cell, 'x' | 'z' | 'dx' | 'dz' | 'len'> & { /** what is in it today */ use: 'home' | 'left' | 'store' | 'empty' };
export const WALK: Walk[] = [
  { r: 2.75, plan: 'square', roof: 'lantern', wall: 2.5, niches: true, soot: 0.2, paint: true, use: 'empty' },
  { r: 2.7, plan: 'oct', roof: 'dome', wall: 2.5, niches: true, ring: 12, soot: 0.12, paint: true, use: 'empty' },
  { r: 2.4, plan: 'square', roof: 'barrel', wall: 1.7, soot: 0.6, use: 'home' },
  { r: 2.7, plan: 'square', roof: 'squinch', wall: 2.3, niches: true, soot: 0.45, paint: true, use: 'empty' },
  { r: 2.5, plan: 'square', roof: 'flat', wall: 2.6, bench: true, soot: 1, use: 'left' },
  { r: 2.8, plan: 'round', roof: 'dome', wall: 2.3, niches: true, ring: 13, soot: 0.3, use: 'empty' },
  { r: 2.3, plan: 'oct', roof: 'dome', wall: 2.3, bench: true, soot: 0.9, use: 'store' },
  { r: 2.4, plan: 'square', roof: 'dome', wall: 2.3, soot: 0.7, use: 'home' },
  { r: 2.2, plan: 'square', roof: 'lantern', wall: 2.3, soot: 1, use: 'left' },
  { r: 2.3, plan: 'round', roof: 'dome', wall: 2.1, bench: true, soot: 0.8, use: 'store' },
];
export const walkCell = (i: number): Cell & Walk => {
  const w = WALK[i % WALK.length];
  return { ...w, x: 0, z: T + w.r - 0.02, dx: 0, dz: -1, len: w.r + 0.6, door: 0.82 };
};

const rbox = (x: number, y: number, hw: number, top: number, r: number) => {
  const a = Math.abs(x) - hw + r,
    b = y - top + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r;
};
const sq = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)),
  oct = (x: number, z: number) => Math.max(sq(x, z), (Math.abs(x) + Math.abs(z)) * 0.70711);
const H2 = Math.SQRT1_2;
/** Height of the crown over the floor. */
export const crown = (c: Cell) =>
  c.wall + (c.roof === 'flat' ? 0 : c.roof === 'barrel' ? c.r * 0.8 : c.roof === 'lantern' ? 1.85 : c.roof === 'squinch' ? 0.75 + c.r * 0.8 : c.r * 0.85);
export function cell(c: Cell, x: number, y: number, z: number, plain = false): number {
  const X = x - c.x,
    Z = z - c.z,
    r = c.r,
    top = crown(c);
  if (y > top + 2 || Math.abs(X) > r + c.len + 2 || Math.abs(Z) > r + c.len + 2) return 2;
  const p = (c.plan === 'square' ? sq(X, Z) : c.plan === 'oct' ? oct(X, Z) : Math.hypot(X, Z)) - r,
    v = y - c.wall;
  let d = smax(p, v, c.roof === 'flat' ? 0.35 : 0.06);
  // cornice: a rounded band between wall and ceiling
  const cor = Math.hypot(Math.max(0, Math.abs(p + 0.02) - 0.02), v) - 0.1;
  if (c.roof === 'dome') {
    const R = r * 0.93;
    let k = Math.max(Math.hypot(X, v * 1.1, Z) - R, -v - 0.3);
    if (c.ring && !plain && v > 0.05 && v < 1.1) {
      const s = 6.28318 / c.ring;
      let a = Math.atan2(X, Z);
      a -= Math.round(a / s) * s;
      const q = Math.hypot(X, Z),
        w = 0.36 * s * R;
      k = Math.min(k, Math.max(rbox(Math.sin(a) * q, v - 0.2, w, 0.62, w * 0.9), 0.2 - v, q - R * Math.sqrt(Math.max(0.05, 1 - ((v * 1.1) / R) ** 2)) - 0.13));
    }
    d = Math.min(d, k);
  } else if (c.roof === 'squinch') {
    const w = 0.75;
    d = Math.min(d, Math.max(oct(X, Z) - r * 0.99, -v - 0.3, v - w));
    const cx = Math.abs(X) - r * 0.66,
      cz = Math.abs(Z) - r * 0.66,
      o = (cx + cz) * H2,
      q = (cx - cz) * H2;
    for (const [e, s] of [
      [0, 0.42],
      [0.16, 0.3],
    ])
      d = Math.min(d, Math.max(Math.hypot(q, Math.max(v, 0) * 0.95, Math.max(0, o) * 0.8) - r * s - e * 0.2, -v - 0.2, o - r * 0.36 + e * -0.6, sq(X, Z) - r));
    d = Math.min(d, Math.max(Math.hypot(X, (v - w) * 1.12, Z) - r * 0.9, w - 0.12 - v));
  } else if (c.roof === 'lantern') {
    let h = r * 0.97;
    for (let k = 0; k < 4; k++) {
      const b = k & 1 ? (Math.abs(X) + Math.abs(Z)) * H2 : sq(X, Z);
      d = Math.min(d, Math.max(b - h, v - (k + 1) * 0.36, -v - 0.2));
      h *= H2 * 1.02;
    }
    d = Math.min(d, Math.max(Math.hypot(X, (v - 1.35) * 0.9, Z) - h * 1.2, 1.2 - v));
  } else if (c.roof === 'barrel') d = Math.min(d, Math.max(Math.hypot(c.dx ? Z : X, Math.max(v, 0) * 1.22) - r * 0.98, Math.abs(c.dx ? X : Z) - r, -v - 0.2));
  if (c.roof !== 'flat' && c.roof !== 'barrel' && !plain) d = Math.max(d, -cor);
  const a = c.dx ? X * c.dx : Z * c.dz,
    o = c.dx ? Z : X;
  if (c.niches && !plain && y > 0.3 && y < 2.6) {
    // one tall niche to each side of the plan, none over the door
    const n = c.plan === 'square' ? 4 : 8,
      s = 6.28318 / n;
    let t = Math.atan2(X, Z);
    t -= Math.round(t / s) * s;
    const q = Math.hypot(X, Z),
      px = Math.sin(t) * q,
      pz = Math.cos(t) * q;
    const w = c.plan === 'square' ? r * 0.36 : r * 0.24,
      hi = Math.min(c.wall - 0.35, c.plan === 'square' ? 2.05 : 1.95);
    if (!(a > r * 0.5 && Math.abs(o) < w + 0.75))
      d = Math.min(d, Math.max(rbox(px, y - 0.75, w, hi - 0.75, w * 0.95), 0.75 - y, pz - r - (c.plan === 'square' ? 0.5 : 0.36), r * 0.6 - pz));
  }
  if (c.bench && !plain) {
    const s = Math.max(y - 0.44, -0.55 - p);
    if (!(a > 0 && Math.abs(o) < 0.95)) d = Math.max(d, -s);
  }
  const w = c.door ?? 0.72;
  d = Math.min(d, Math.max(rbox(o, y, w, c.door ? 2.75 : 2.3, w * 0.8), a - c.len, -a));
  if (Math.abs(d) < 0.6) d += fb(x * 1.3, y * 1.3, z * 1.3, 3) * 0.13 + fb(x * 5, y * 5, z * 5, 2) * (plain ? 0 : 0.045);
  return Math.max(d, -0.9 - y);
}
/** Box of the finely meshed part: the room and the inner end of its door. */
export function zone(c: Cell, pad = 0): [number[], number[]] {
  const o = c.r + 0.9 - pad,
    f = c.r + Math.min(0.55, c.len - c.r) - pad;
  const lo = [c.x - o, -1.2, c.z - o],
    hi = [c.x + o, crown(c) + 0.7, c.z + o];
  if (c.dx > 0) hi[0] = c.x + f;
  if (c.dx < 0) lo[0] = c.x - f;
  if (c.dz < 0) lo[2] = c.z - f;
  return [lo, hi];
}
export const inZone = (c: Cell, x: number, y: number, z: number, pad = 0) => {
  const [lo, hi] = zone(c, pad);
  return x > lo[0] && x < hi[0] && y < hi[1] && z > lo[2] && z < hi[2];
};
/** 0..1 how much soot a point of a room carries. */
export const smoke = (c: Cell, x: number, y: number, z: number) =>
  clamp((y - c.wall * 0.45) / (c.wall * 0.7)) * c.soot * clamp(1 + fb(x * 0.7, y * 0.7, z * 0.7, 3) * 1.5);
