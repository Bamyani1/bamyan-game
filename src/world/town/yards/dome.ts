/** Roofs of old Herat: a low dome of sun-dried brick and mud over every room, a long vault over a passage, wind towers open to the north.
 * Sizes from a survey of three houses (Kawish, Ando, Samimi 2017, doi 10.3130/aija.82.2741): rooms 3.6 to 4 m wide, domes 0.7 to 1.2 m high; one flat piece is where the family sits in the evening. */
import { L, noise3, rng, type MB, type RGB } from '../mb';
import { inPoly, type House } from '../layout';
/** One room: middle, axis, half sizes, height of its roof (0 = flat), and the wind tower on it: along, across, height, half width. */
export interface Room {
  x: number;
  z: number;
  ax: number;
  az: number;
  a: number;
  b: number;
  rise: number;
  wind: [number, number, number, number] | null;
}
const NONE: Room[] = [],
  known = new WeakMap<number[], Room[]>();
export function rooms(H: Pick<House, 'p' | 's' | 'cx' | 'cz' | 'dome'>): Room[] {
  if (!H.dome) return NONE;
  const old = known.get(H.p);
  if (old) return old;
  const p = H.p,
    n = p.length / 2,
    r = rng((H.s * 5.17 + 0.31) % 1),
    out: Room[] = [];
  let ax = 1,
    az = 0,
    most = 0;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n,
      dx = p[k * 2] - p[i * 2],
      dz = p[k * 2 + 1] - p[i * 2 + 1],
      l = Math.hypot(dx, dz);
    if (l > most) {
      most = l;
      ax = dx / l;
      az = dz / l;
    }
  }
  let u0 = 1e9,
    u1 = -1e9,
    v0 = 1e9,
    v1 = -1e9;
  for (let i = 0; i < n; i++) {
    const x = p[i * 2] - H.cx,
      z = p[i * 2 + 1] - H.cz,
      u = x * ax + z * az,
      v = z * ax - x * az;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  const RIM = 0.3,
    U = u1 - u0 - 2 * RIM,
    V = v1 - v0 - 2 * RIM,
    split = (l: number) => {
      const c = Math.max(1, Math.round(l / (3.9 + r() * 0.7))),
        w = Array.from({ length: c }, () => 0.8 + r() * 0.4),
        all = w.reduce((s, q) => s + q, 0),
        at = [0];
      for (const q of w) at.push(at[at.length - 1] + (q * l) / all);
      return at;
    },
    A = split(U),
    B = split(V);
  const at = (u: number, v: number): [number, number] => [H.cx + u * ax - v * az, H.cz + u * az + v * ax];
  for (let i = 0; i + 1 < A.length; i++)
    for (let k = 0; k + 1 < B.length; k++) {
      const a = (A[i + 1] - A[i]) / 2,
        b = (B[k + 1] - B[k]) / 2,
        u = u0 + RIM + A[i] + a,
        v = v0 + RIM + B[k] + b,
        q = r(),
        t = r(),
        w = r(),
        s = r(),
        h = r();
      if (
        Math.min(a, b) < 0.9 ||
        ![
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [0, 0],
        ].every(([e, f]) => inPoly(...at(u + e * a, v + f * b), p))
      )
        continue;
      const small = Math.min(a, b),
        rise = q < 0.13 && A.length * B.length > 5 ? 0 : Math.min(1.2, Math.max(0.42, small * (0.42 + t * 0.18))),
        [x, z] = at(u, v);
      out.push({
        x,
        z,
        ax,
        az,
        a: a - 0.04,
        b: b - 0.04,
        rise,
        wind: rise && small > 1.4 && w < 0.42 ? [(s - 0.5) * a, (h - 0.5) * b, 0.5 + s * 0.45, 0.34 + h * 0.14] : null,
      });
    }
  known.set(p, out);
  return out;
}
/** Outline of a room, for what may not stand on its dome. */
export const outline = (R: Room) =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].flatMap(([e, f]) => [R.x + e * R.a * R.ax - f * R.b * R.az, R.z + e * R.a * R.az + f * R.b * R.ax]);
/** Height over the flat roof at (s, t), both -1 to 1: round at the top, square at the walls, with a soft foot. Long rooms have a vault with round ends. */
function lift(R: Room, s: number, t: number) {
  const k = Math.max(R.a, R.b) / Math.min(R.a, R.b),
    cut = (q: number) => Math.max(0, (Math.abs(q) - 1 + 1 / k) * k),
    S = R.a > R.b ? cut(s) : s,
    T = R.a > R.b ? t : cut(t),
    m = Math.max(Math.abs(S), Math.abs(T)),
    d = Math.min(1, Math.hypot(S, T) * (1 - m * m) + m * m * m),
    q = 1 - d * d;
  return R.rise * (0.85 * q + 0.15 * q * q);
}
/** Domes and wind towers on the roof at height y. */
export function domes(m: MB, H: House, y: number, tint: RGB, lod: number) {
  const n = lod > 1 ? 2 : lod ? 4 : 10;
  for (const R of rooms(H)) {
    if (R.rise) {
      m.frame(R.x, y, R.z, R.ax, R.az);
      m.mat(L.ROOF, tint);
      const k = 1 / 3.7,
        o = m.vn,
        f = (i: number, j: number) => {
          const s = (i / n) * 2 - 1,
            t = (j / n) * 2 - 1;
          return lift(R, s, t) + (lod ? 0 : (noise3(s * R.a * 0.8 + R.x, 2, t * R.b * 0.8 + R.z) - 0.5) * 0.14);
        },
        e = 0.08;
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
          const s = (i / n) * 2 - 1,
            t = (j / n) * 2 - 1,
            nx = -(lift(R, Math.min(1, s + e), t) - lift(R, Math.max(-1, s - e), t)) / (2 * e * R.a),
            nz = -(lift(R, s, Math.min(1, t + e)) - lift(R, s, Math.max(-1, t - e))) / (2 * e * R.b),
            l = Math.hypot(nx, 1, nz);
          m.v(s * R.a, f(i, j) - 0.05, t * R.b, nx / l, 1 / l, nz / l, (R.x + s * R.a) * k, (R.z + t * R.b) * k);
        }
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const a = o + j * (n + 1) + i,
            b = a + 1,
            c = a + n + 1,
            d = c + 1;
          /* folds run away from the top */ if (i < n / 2 === j < n / 2) {
            m.t(a, c, d);
            m.t(a, d, b);
          } else {
            m.t(a, c, b);
            m.t(b, c, d);
          }
        }
    }
    if (R.wind) tower(m, R, y, tint, lod);
  }
}
/** A box of mud on the dome with one mouth to the north, where the wind of Herat comes from. */
function tower(m: MB, R: Room, y: number, tint: RGB, lod: number) {
  const [u, v, h, w] = R.wind!,
    lo = lift(R, u / R.a, v / R.b),
    x = R.x + u * R.ax - v * R.az,
    z = R.z + u * R.az + v * R.ax,
    d = w * 0.8,
    top = lo + h;
  m.frame(x, y, z, 1, 0);
  m.mat(L.MUD, tint, 0.97);
  if (lod > 1) {
    m.box(-w, 0, -d, w, top, d, 63 - 8);
    return;
  }
  const f = 0.09,
    y0 = lo + 0.12,
    y1 = top - 0.12;
  m.box(-w, 0, -d + 0.02, -w + f, top, d);
  m.box(w - f, 0, -d + 0.02, w, top, d);
  m.box(-w + f, 0, d - f, w - f, top, d);
  m.box(-w + f, 0, -d + 0.02, w - f, y0, -d + 0.12);
  m.mat(L.PLAIN, [26, 21, 17]).box(-w + f, y0, d - f - 0.03, w - f, y1, d - f);
  m.mat(L.ROOF, tint).box(-w - 0.05, y1, -d - 0.06, w + 0.05, top + 0.02, d + 0.05);
  if (!lod) m.heap(0, top, 0, w + 0.03, d + 0.03, 0.1, 9);
}
/** What one walks on: eight corners for each dome, a box for each tower. */
export function roofSolids(
  H: House,
  y: number,
  hull: (h: number[]) => void,
  box: (x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw: number) => void,
) {
  for (const R of rooms(H))
    if (R.rise) {
      const h: number[] = [];
      for (const [s, q, up] of [
        [1, 1, 0],
        [0.35, 0.35, 0.85],
      ])
        for (const [e, f] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          /* the ridge of a vault is as long as its straight part */ const c = Math.min(R.a, R.b),
            a = (R.a - c) * (up ? 1 : 0) + (up ? c : R.a) * s,
            b = (R.b - c) * (up ? 1 : 0) + (up ? c : R.b) * q;
          h.push(R.x + e * a * R.ax - f * b * R.az, y - 0.05 + up * R.rise, R.z + e * a * R.az + f * b * R.ax);
        }
      h.push(0);
      hull(h);
      if (R.wind) {
        const [u, v, t, w] = R.wind,
          hy = (lift(R, u / R.a, v / R.b) + t) / 2;
        box(R.x + u * R.ax - v * R.az, y + hy, R.z + u * R.az + v * R.ax, w, hy, w * 0.8, 0);
      }
    }
}
