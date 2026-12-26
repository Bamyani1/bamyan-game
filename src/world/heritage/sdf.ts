/** Hollow spaces cut in the rock, as distance fields (negative = air), the statue, and a surface-nets mesher. Local niche frame: x east, y up, z into the rock. */
import { clamp, fb, lerp, n3, smax, smin, smooth } from './lib';
import { BIG, cell, SMALL, type Cell } from './cells';
import { DIG, HT, HW, PLAT, pads as allPads, pieces as allPieces, wins as allWins } from './route';
let pads = allPads,
  pieces = allPieces,
  wins = allWins;
/** Keep only the stairs parts that matter between two heights (speed). */
export const range = (a: number, b: number) => {
  pads = allPads.filter((p) => p.y > a - 6 && p.y < b + 3);
  pieces = allPieces.filter((p) => p.y1 > a - 6 && p.y0 < b + 3);
  wins = allWins.filter((w) => w.y > a - 5 && w.y < b + 3);
};
export type Sdf = (x: number, y: number, z: number) => number;
const rbox = (x: number, y: number, hw: number, top: number, r: number) => {
  const a = Math.abs(x) - hw + r,
    b = y - top + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r;
};

/* ---- big niche: straight sides that draw in above the arms to a round arch. Photographs from the front show no step at the shoulders ---- */
export const bigHalf = (y: number) => lerp(11.3 - 0.026 * y, 7.1, smooth(31, 49, y));
export const outBig = (x: number, y: number) => Math.max(rbox(x, y, bigHalf(y), 58.6, 6.9), 0.97 * (Math.abs(x) - bigHalf(y)));
/** Measured (laser scan, ICOMOS 2009): 15.8 m wide at the foot, 14.6 at 26 m, a rough step in to 11.7 at the shoulders, about 10.4 under a flat arch at 40 m. */
export const smallHalf = (y: number) => (y < 25 ? 7.9 - 0.022 * y : lerp(7.35, 5.85, smooth(25, 30, y)) - Math.max(0, y - 30) * 0.075);
export const outSmall = (x: number, y: number) => {
  const w = smallHalf(y),
    t = 40.2 - x * x * 0.034;
  return smax(Math.abs(x) - w, y - t, 1.6);
};
/** Half width of the lost figure at a height, as a share of a 55 m statue. */
const GH: [number, number][] = [
  [0, 7.2],
  [5, 7.6],
  [14, 8],
  [24, 8.2],
  [31, 8.5],
  [37, 8.9],
  [41, 8.4],
  [43.4, 5.6],
  [45, 3.2],
  [47, 2],
  [48.5, -1],
  [60, -4],
];
const ghost = (y: number) => {
  let i = 1;
  while (i < GH.length - 1 && GH[i][0] < y) i++;
  const a = GH[i - 1],
    b = GH[i];
  return lerp(a[1], b[1], smooth(a[0], b[0], y));
};
/** How far the scar of the statue stands out from the back wall. */
export function relief(x: number, y: number, k: number) {
  const X = x / k,
    Y = y / k,
    w = ghost(Y) + fb(X * 0.3, Y * 0.22, 3, 3) * 4.4,
    e = w - Math.abs(X);
  const inside = smooth(-0.15, 0.55, e);
  const rag = 0.75 + fb(X * 0.28, Y * 0.16, 11, 4) * 3.2 + Math.abs(fb(X * 0.9, Y * 0.45, 5, 2)) * 1.3;
  let r = inside * Math.max(0.1, rag) * 0.62;
  r += (1 - inside) * -0.25 * smooth(-1.6, -0.1, e); // groove round the outline
  const s = X < 0 ? -1 : 1;
  r += 1.5 * smooth(26 + s * 5, 3, Y) * Math.exp(-(((Math.abs(X) - 6.5) / 1.25) ** 2)) * (0.6 + n3(X * 0.6, Y * 0.35, 2) * 0.9); // robe edges left standing at the sides
  r += 1.6 * smooth(36, 30, Y) * smooth(24, 29, Y) * Math.exp(-(((Math.abs(X) - 7.4) / 1.1) ** 2)); // stubs of the arms
  return r * k;
}
const feet = (x: number, y: number, z: number, k: number, back: number) => {
  const X = (Math.abs(x) - 3.3 * k) / (2.5 * k),
    Y = (y - 0.5 * k) / ((x < 0 ? 6.2 : 4.4) * k),
    Z = (z - back + 1.2 * k) / (4.4 * k);
  return (Math.hypot(X, Y, Z) - 1) * 2.4 * k + fb(x * 0.7, y * 0.7, z * 0.7, 3) * 1.6;
};
export function nicheBig(x: number, y: number, z: number) {
  const back = (y > 43 ? lerp(15, 13.4, smooth(43, 47, y)) : 15) - (y < 57 && z > 6 ? relief(x, y, 1) : 0);
  let d = smax(outBig(x, y) + 0.045 * Math.max(z, 0), z - back, y > 44 ? 5 : 3);
  if (Math.abs(d) < 2.5) d += fb(x * 0.45, y * 0.3, z * 0.45, 3) * 0.75 + (n3(3, y * 1.1, 8) - 0.5) * 0.28;
  if (y < 9) d = Math.max(d, -feet(x, y, z, 1, 15));
  return Math.max(d, -0.9 - y);
}
export function nicheSmall(x: number, y: number, z: number) {
  const back = 11 - (y < 38 && z > 4 ? relief(x, y, 0.68) : 0);
  let d = smax(outSmall(x, y) + 0.04 * Math.max(z, 0), z - back, 2.6);
  if (Math.abs(d) < 2.5) d += fb(x * 0.45, y * 0.3, z * 0.45 + 40, 3) * 0.7 + (n3(9, y * 1.1, 8) - 0.5) * 0.25;
  if (y < 7) d = Math.max(d, -feet(x, y, z, 0.68, 11));
  return Math.max(d, -0.9 - y);
}
/** The chapels round the feet of a niche. */
const chapels = (x: number, y: number, z: number, list: Cell[], b: number) => {
  if (y > 7) return b;
  for (const c of list) {
    const q = cell(c, x, y, z, true);
    if (q < b) b = q;
  }
  return b;
};
/** Everything cut at the big niche: niche, stairs, gallery, windows, platform, dig. */
export function voidBig(x: number, y: number, z: number) {
  let b = nicheBig(x, y, z);
  if (y > 60 || z > 24) return b;
  if (b < -2.5 && y < PLAT.y - 2) return b;
  b = chapels(x, y, z, BIG, b);
  let t = 1e9;
  for (const p of pieces) {
    const lo = p.y0 - 0.4 - y,
      hi = y - p.y1 - HT - 0.1,
      dy = Math.max(lo, hi);
    if (dy > t) continue;
    const al = p.x0 !== p.x1;
    const A = al ? p.x0 : p.z0,
      B = al ? p.x1 : p.z1,
      v = al ? x : z,
      o = al ? z - p.z0 : x - p.x0;
    const f = clamp((v - A) / (B - A)),
      c = y - (p.y0 + (p.y1 - p.y0) * f);
    const q = Math.max(rbox(o, c, HW + 0.08, HT, 0.75) * 0.93, -0.35 - c, Math.max(Math.min(A, B) - v, v - Math.max(A, B)) - 0.15);
    if (q < t) t = q;
  }
  for (const p of pads) {
    const c = y - p.y;
    if (Math.max(-0.35 - c, c - HT - 0.2) > t) continue;
    const q = Math.max(smax(Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) - 1.3, c - HT - 0.1, 0.6), -0.35 - c);
    if (q < t) t = q;
  }
  for (const w of wins) {
    const c = y - w.y;
    if (Math.max(-c, c - w.h) > t) continue;
    const a = (x - w.x) * w.dx + (z - w.z) * w.dz,
      o = w.dx ? z - w.z : x - w.x;
    const q = Math.max(rbox(o, c, w.w / 2, w.h, 0.32), -c, a - w.len, -a - 0.4);
    if (q < t) t = q;
  }
  if (y < 5) {
    t = Math.min(t, Math.max(rbox(x - 16, y, 1.05, 2.7, 0.8), -0.8 - y, z - 4, -4 - z), Math.max(rbox(z - 4.6, y, 0.95, 2.5, 0.8), -0.8 - y, x - 15.5, 9 - x));
  }
  {
    const c = y - DIG.y;
    if (c < 5 && c > -2) {
      const r = Math.hypot(x - DIG.x, z - DIG.z);
      t = Math.min(t, Math.max(smax(r - DIG.r, Math.hypot(r * 0.75, Math.max(c - 0.9, 0) * 1.25) - 2.9, 0.5), -0.35 - c));
      if (c > -1.2) t = Math.min(t, Math.max(Math.hypot(x - DIG.x + 1.3, z - DIG.z - 1.1) - 0.85 + c * -0.3, c - 0.1, -0.95 - c));
    }
  }
  {
    const c = y - PLAT.y;
    if (c > -2 && c < 5.5) {
      let q = Math.max(smax(Math.abs(x) - PLAT.hw, smax(z - PLAT.z1, c - PLAT.h - 0.5 + x * x * 0.03, 1), 1), -0.35 - c, PLAT.z0 - 2.5 - z);
      t = Math.min(t, q);
    }
  }
  if (t < 3) t += fb(x * 0.8, y * 0.8, z * 0.8, 2) * 0.18;
  b = Math.min(b, t);
  {
    const c = y - PLAT.y;
    if (c > -1 && c < 2.2 && z > 11 && z < 15)
      b = Math.max(b, -Math.max(Math.abs(x) - 7.5, Math.abs(z - PLAT.z0 - 0.28) - 0.33, c - 1.02 - fb(x, 1, 1, 2) * 0.12, -2 - c));
  }
  return b;
}
/** East niche: chapels, the windows of the two stairs in its side walls and the gallery with openings behind the crown (heights from the laser scan of 2007). */
export function voidSmall(x: number, y: number, z: number) {
  let b = chapels(x, y, z, SMALL, nicheSmall(x, y, z));
  if (y < 11 || y > 40.5) return b;
  const ax = Math.abs(x);
  for (const [h, q] of [
    [13, 5.4],
    [19, 4.2],
    [22, 5.8],
    [24.4, 4.4],
    [28, 5.2],
  ]) {
    const v = y - h;
    if (v < -1 || v > 2.4) continue;
    b = Math.min(b, Math.max(rbox(z - q, v, 0.36, 1.15, 0.3), -v, 5 - ax, ax - smallHalf(y) - 1.6));
  }
  const v = y - 36.9;
  if (v > -1 && v < 3) {
    let t = Math.max(rbox(z - 12.6, v, 0.62, 1.95, 0.5), -v, ax - 5.4);
    for (const c of [-3.3, 0, 3.3]) t = Math.min(t, Math.max(rbox(x - c, v, 0.55, 1.75, 0.5), -v - (c ? 0 : 0.2), z - 12.6, 8 - z));
    if (t < 2) t += fb(x * 0.8, y * 0.8, z * 0.8, 2) * 0.14;
    b = Math.min(b, t);
  }
  return b;
}

/* ---- the standing Buddha, 55 m, f = towards the viewer ---- */
const ell = (x: number, y: number, z: number, a: number, b: number, c: number) => {
  const k = Math.hypot(x / a, y / b, z / c);
  return (k - 1) * Math.min(a, b, c) * (k < 1 ? 1 : 0.5 + 0.5 / k);
};
const cap = (x: number, y: number, z: number, a: number[], b: number[], r0: number, r1: number) => {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    px = x - a[0],
    py = y - a[1],
    pz = z - a[2];
  const t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz));
  return Math.hypot(px - ux * t, py - uy * t, pz - uz * t) - lerp(r0, r1, t);
};
const BODY = [
  [3.6, 5.6, 3.2],
  [6, 6, 3.5],
  [12, 6.2, 3.6],
  [20, 6.45, 3.8],
  [27, 6.5, 3.8],
  [32, 6.3, 3.6],
  [37, 7, 3.75],
  [40.5, 7.5, 3.5],
  [42.6, 6.9, 3.1],
  [44, 4.9, 2.7],
  [45.2, 2.6, 2.3],
  [47, 2.1, 2.1],
];
export const statueHead: Sdf = (x, y, f) => {
  const ax = Math.abs(x);
  let d = ell(x, y - 49.4, f - 0.5, 3.05, 3.9, 3.35);
  d = smin(d, ell(x, y - 47.3, f - 1.5, 2.1, 1.9, 2.1), 1.2); // skull, jaw
  let hair = smin(ell(x, y - 50.7, f + 0.1, 3.4, 3.1, 3.55), ell(x, y - 53.7, f + 0.35, 1.75, 1.55, 1.75), 0.8);
  hair = Math.max(hair, -(y - 50.55 - 0.35 * Math.cos(x * 0.9) + smooth(2.2, -0.5, f) * 4));
  hair += 0.07 * Math.sin(y * 7 + 0.9 * Math.sin(x * 3.2)) * Math.cos(x * 1.2);
  d = smin(d, hair, 0.12);
  d = smin(d, cap(x, y, f, [0, 50, 3.75], [0, 48.75, 4.35], 0.2, 0.42), 0.35);
  d = smin(d, ell(ax - 0.33, y - 48.62, f - 4.05, 0.3, 0.24, 0.32), 0.15); // nose
  d = smin(d, cap(ax, y, f, [0.45, 50.15, 3.72], [2.05, 50.0, 2.95], 0.13, 0.08), 0.3);
  d = smax(d, -ell(ax - 1.18, y - 49.55, f - 4.1, 0.85, 0.42, 0.55), 0.35);
  d = smin(d, ell(ax - 1.18, y - 49.5, f - 3.3, 0.72, 0.33, 0.42), 0.08);
  d = smax(d, -ell(ax - 1.18, y - 49.38, f - 3.72, 0.7, 0.045, 0.16), 0.05); // brow, socket, lids
  d = smin(d, ell(x, y - 47.86, f - 3.78, 0.86, 0.17, 0.3), 0.14);
  d = smin(d, ell(x, y - 47.5, f - 3.72, 0.7, 0.2, 0.32), 0.14);
  d = smin(d, ell(x, y - 46.65, f - 3.25, 0.75, 0.55, 0.5), 0.35);
  d = smin(d, Math.max(ell(ax - 3.2, y - 48.5, f + 0.1, 0.36, 2.0, 0.8), -ell(ax - 3.5, y - 48.7, f - 0.1, 0.25, 1.3, 0.38)), 0.18);
  return d;
};
export const statue: Sdf = (x, y, f) => {
  const ax = Math.abs(x);
  let i = 1;
  while (i < BODY.length - 1 && BODY[i][0] < y) i++;
  const p = BODY[i - 1],
    q = BODY[i],
    t = smooth(p[0], q[0], y),
    a = lerp(p[1], q[1], t),
    b = lerp(p[2], q[2], t);
  const k = Math.pow(Math.pow(ax / a, 2.5) + Math.pow(Math.abs(f) / b, 2.5), 0.4);
  let d = Math.max((k - 1) * b * (f * f * a > x * x * b ? 1 : 1.15), 3.4 + 0.1 * ax * ax * 0.3 - y, y - 47.2);
  d = smin(d, cap(ax, y, f, [2.9, 25, 1.4], [2.75, 5, 1.0], 3.0, 2.35), 1.1);
  d = smin(d, ell(ax - 2.9, y - 17.2, f - 2.3, 1.9, 2.6, 2.0), 1.2); // legs and knees through the cloth
  d = smin(d, ell(x, y - 29.5, f - 1.6, 4.4, 4.2, 2.9), 1.5);
  d = smin(d, ell(ax - 2.6, y - 38.6, f - 1.9, 2.9, 2.7, 2.2), 1.2);
  d = smin(d, ell(ax - 6.3, y - 41, f, 2.1, 2.3, 2.6), 1.4);
  // his right arm raised, open palm to the valley; his left lowered, holding the hem
  const ra = Math.min(smin(cap(x, y, f, [-7.3, 40.6, 0], [-8.7, 32, 0.8], 2.0, 1.75), cap(x, y, f, [-8.7, 32, 0.8], [-8.3, 36.2, 5.2], 1.75, 1.15), 0.8)),
    la = smin(cap(x, y, f, [7.3, 40.6, 0], [8.6, 31, 0.4], 2.0, 1.75), cap(x, y, f, [8.6, 31, 0.4], [8.0, 27.6, 4.6], 1.7, 1.1), 0.8);
  // cloth hanging from the forearms
  const dr =
    Math.max(
      Math.abs(ax - 7.5 + (32 - y) * 0.045) - 1.15 + (f - 1) * 0.06,
      Math.abs(f - 0.9 - (y - 8) * 0.045) - 2.3 - (y - 8) * 0.02,
      y - 33,
      (x < 0 ? 8.5 : 6.5) + (f - 2) * 0.5 - y,
    ) * 0.9;
  d = smin(d, Math.min(ra, la), 1.0);
  d = smin(d, dr, 0.9);
  if (Math.abs(d) < 1 && y > 3 && y < 45) {
    // string folds: loops over chest and belly, then round each leg
    const leg = smooth(27, 20, y),
      u = lerp(x, ax - 2.85, leg),
      c = lerp(0.085, 0.2, leg);
    const w = (y - c * u * u - 0.018 * x * (1 - leg)) * 3.9 + fb(x * 0.2, y * 0.2, 4, 2) * 1.5;
    const s = 0.5 + 0.5 * Math.sin(w);
    d -= (s * s * s * 0.19 - 0.04) * smooth(45, 42.5, y) * smooth(3, 5, y) * (ax > 6.6 ? 0.55 : 1);
  }
  // under-robe hem, ankles, feet
  d = Math.min(d, Math.max(Math.pow(Math.pow(ax / 5.2, 2.5) + Math.pow(Math.abs(f) / 2.9, 2.5), 0.4) * 2.9 - 2.9 - 0.12 * Math.sin(x * 4), 2.1 - y, y - 5));
  d = smin(d, cap(ax, y, f, [2.7, 4, 0.2], [2.7, 1, 0.2], 1.35, 1.25), 0.3);
  d = smin(d, Math.max(ell(ax - 2.9, y - 0.5, f - 2, 1.75, 1.35, 3.6), -y), 0.5);
  for (let n = 0; n < 5; n++) d = smin(d, ell(ax - 1.75 - n * 0.56, y - 0.5, f - 5.35 + n * 0.22, 0.32, 0.42, 0.75), 0.12);
  // hands
  let h = ell(x + 8.25, y - 38, f - 5.9, 1.25, 1.5, 0.55);
  for (let n = 0; n < 4; n++)
    h = smin(h, cap(x, y, f, [-9.15 + n * 0.62, 39, 5.95], [-9.3 + n * 0.68, 41.6 - Math.abs(n - 1.6) * 0.35, 6.15], 0.31, 0.24), 0.12);
  h = smin(h, cap(x, y, f, [-7.3, 37.4, 6], [-6.6, 39.3, 6.3], 0.36, 0.26), 0.2);
  d = smin(d, h, 0.35);
  let l = ell(x - 7.9, y - 26.8, f - 5.4, 1.15, 1.0, 1.1);
  for (let n = 0; n < 4; n++) l = smin(l, cap(x, y, f, [7.1 + n * 0.52, 26.7, 6.1], [7.15 + n * 0.5, 25.6, 5.9], 0.32, 0.28), 0.1);
  d = smin(d, l, 0.3);
  return y > 43.5 ? smin(d, statueHead(x, y, f), 0.5) : d;
};

/* ---- mesher ---- */
export interface Nets {
  pos: Float32Array;
  idx: Uint32Array;
}
/** Surface nets on a lattice of step h whose cells are indexed from i0 to i1 (exclusive). Triangles face the positive side in a right-handed frame, so the air side once a void is mapped from the (left-handed) niche frame. Blocks far from the surface are skipped. */
export function nets(sdf: Sdf, h: number, i0: number[], i1: number[], flip = false): Nets {
  const B = 8,
    X = i1[0] - i0[0] + 2,
    Y = i1[1] - i0[1] + 2,
    Z = i1[2] - i0[2] + 2;
  const F = new Float32Array(X * Y * Z).fill(1e3);
  const R = h * B * 0.87 * 1.35;
  for (let bz = 0; bz < Z; bz += B)
    for (let by = 0; by < Y; by += B)
      for (let bx = 0; bx < X; bx += B) {
        const c = sdf((i0[0] + bx + B / 2 - 0.5) * h, (i0[1] + by + B / 2 - 0.5) * h, (i0[2] + bz + B / 2 - 0.5) * h);
        const far = Math.abs(c) > R;
        for (let k = bz; k < Math.min(Z, bz + B); k++)
          for (let j = by; j < Math.min(Y, by + B); j++) {
            let o = (k * Y + j) * X + bx;
            for (let i = bx; i < Math.min(X, bx + B); i++) F[o++] = far ? c : sdf((i0[0] + i) * h, (i0[1] + j) * h, (i0[2] + k) * h);
          }
      }
  const V = new Int32Array(X * Y * Z).fill(-1),
    pos: number[] = [],
    idx: number[] = [];
  const sx = 1,
    sy = X,
    sz = X * Y;
  const C = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  const E = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];
  for (let k = 0; k < Z - 1; k++)
    for (let j = 0; j < Y - 1; j++)
      for (let i = 0; i < X - 1; i++) {
        const o = k * sz + j * sy + i;
        let m = 0;
        for (let c = 0; c < 8; c++) if (F[o + C[c]] < 0) m++;
        if (m === 0 || m === 8) continue;
        let x = 0,
          y = 0,
          z = 0,
          n = 0;
        for (let e = 0; e < 24; e += 2) {
          const a = E[e],
            b = E[e + 1],
            p = F[o + C[a]],
            q = F[o + C[b]];
          if (p < 0 === q < 0) continue;
          const t = p / (p - q);
          x += (a & 1) + ((b & 1) - (a & 1)) * t;
          y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          n++;
        }
        V[o] = pos.length / 3;
        pos.push((i0[0] + i + x / n) * h, (i0[1] + j + y / n) * h, (i0[2] + k + z / n) * h);
      }
  const quad = (a: number, b: number, c: number, d: number, s: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (s !== flip) idx.push(a, b, c, a, c, d);
    else idx.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < Z - 1; k++)
    for (let j = 1; j < Y - 1; j++)
      for (let i = 1; i < X - 1; i++) {
        const o = k * sz + j * sy + i,
          s = F[o] < 0;
        if (i < X - 1 && s !== F[o + sx] < 0) quad(V[o], V[o - sy], V[o - sy - sz], V[o - sz], s);
        if (s !== F[o + sy] < 0) quad(V[o], V[o - sz], V[o - sz - sx], V[o - sx], s);
        if (s !== F[o + sz] < 0) quad(V[o], V[o - sx], V[o - sx - sy], V[o - sy], s);
      }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
export const grad = (f: Sdf, x: number, y: number, z: number, e: number): [number, number, number] => {
  const a = f(x + e, y, z) - f(x - e, y, z),
    b = f(x, y + e, z) - f(x, y - e, z),
    c = f(x, y, z + e) - f(x, y, z - e),
    l = Math.hypot(a, b, c) || 1;
  return [a / l, b / l, c / l];
};
