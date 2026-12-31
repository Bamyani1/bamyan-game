/** Cuts the outline of a mapped building back where a shop row or a hand-built place stands. */
import { inPoly } from '../layout';
interface R4 {
  x: number;
  z: number;
  ax: number;
  az: number;
  hw: number;
  hd: number;
}
const GAP = 0.3,
  MIN = 18,
  THIN = 2.5;
export const area = (p: number[]) => {
  let s = 0;
  for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1];
  return Math.abs(s) / 2;
};
/** What lies beyond one side of a rectangle: u, v point outwards, d is the distance of the line. The order of the corners stays. */
function clip(p: number[], u: number, v: number, d: number): number[] {
  const o: number[] = [],
    n = p.length,
    put = (x: number, z: number) => {
      const m = o.length;
      if (!m || Math.hypot(o[m - 2] - x, o[m - 1] - z) > 0.05) o.push(x, z);
    };
  for (let i = 0; i < n; i += 2) {
    const x = p[i],
      z = p[i + 1],
      X = p[(i + 2) % n],
      Z = p[(i + 3) % n],
      a = x * u + z * v - d,
      b = X * u + Z * v - d;
    if (a >= 0) put(x, z);
    if (a >= 0 !== b >= 0) {
      const t = a / (a - b);
      put(x + (X - x) * t, z + (Z - z) * t);
    }
  }
  while (o.length > 6 && Math.hypot(o[0] - o[o.length - 2], o[1] - o[o.length - 1]) < 0.05) o.length -= 2;
  return o;
}
/** Sides that touch or cross each other, as when a cut goes through both arms of a U. */
function crossed(p: number[]) {
  const n = p.length / 2,
    on = (ax: number, az: number, bx: number, bz: number, x: number, z: number) => {
      const l = Math.hypot(bx - ax, bz - az) || 1,
        t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l / l;
      return t > -0.01 && t < 1.01 && Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l < 0.02;
    },
    side = (ax: number, az: number, bx: number, bz: number, x: number, z: number) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
  for (let i = 0; i < n; i++)
    for (let k = i + 2; k < n; k++) {
      if (!i && k === n - 1) continue;
      const [a, b, c, d, e, f, g, h] = [
        p[i * 2],
        p[i * 2 + 1],
        p[((i + 1) % n) * 2],
        p[((i + 1) % n) * 2 + 1],
        p[k * 2],
        p[k * 2 + 1],
        p[((k + 1) % n) * 2],
        p[((k + 1) % n) * 2 + 1],
      ];
      if (on(a, b, c, d, e, f) || on(a, b, c, d, g, h) || on(e, f, g, h, a, b) || on(e, f, g, h, c, d)) return true;
      if (side(a, b, c, d, e, f) * side(a, b, c, d, g, h) < 0 && side(e, f, g, h, a, b) * side(e, f, g, h, c, d) < 0) return true;
    }
  return false;
}
const width = (p: number[]) => {
  let w = 1e9;
  const n = p.length;
  for (let i = 0; i < n; i += 2) {
    const dx = p[(i + 2) % n] - p[i],
      dz = p[(i + 3) % n] - p[i + 1],
      l = Math.hypot(dx, dz);
    if (l < 0.6) continue;
    let a = 1e9,
      b = -1e9;
    for (let k = 0; k < n; k += 2) {
      const q = (p[k] * dz - p[k + 1] * dx) / l;
      a = Math.min(a, q);
      b = Math.max(b, q);
    }
    w = Math.min(w, b - a);
  }
  return w;
};
const fine = (p: number[]) => p.length >= 6 && area(p) >= MIN && width(p) >= THIN && !crossed(p);
const inside = (g: R4, x: number, z: number, e = 0) => {
  const dx = x - g.x,
    dz = z - g.z;
  return Math.abs(dx * g.ax + dz * g.az) < g.hw + e && Math.abs(-dx * g.az + dz * g.ax) < g.hd + e;
};
/** Points every half metre inside the outline. */
export function fill(p: number[]) {
  let x0 = 1e9,
    x1 = -1e9,
    z0 = 1e9,
    z1 = -1e9;
  for (let i = 0; i < p.length; i += 2) {
    x0 = Math.min(x0, p[i]);
    x1 = Math.max(x1, p[i]);
    z0 = Math.min(z0, p[i + 1]);
    z1 = Math.max(z1, p[i + 1]);
  }
  const o: [number, number][] = [];
  for (let x = x0 + 0.25; x < x1; x += 0.5) for (let z = z0 + 0.25; z < z1; z += 0.5) if (inPoly(x, z, p)) o.push([x, z]);
  return o;
}
export function cutBack(p0: number[], rows: R4[], places: R4[]): number[] | null {
  const all = fill(p0);
  if (all.filter(([x, z]) => places.some((g) => inside(g, x, z))).length > all.length * 0.4) return null; // the place itself stands for it
  // best way through the rectangles, a few outlines kept at each step
  let best = [p0];
  for (const g of [...rows, ...places]) {
    const next: number[][] = [];
    for (const p of best) {
      if (!fill(p).some(([x, z]) => inside(g, x, z, GAP - 0.05))) {
        next.push(p);
        continue;
      }
      for (const [u, v, h] of [
        [g.ax, g.az, g.hw],
        [-g.ax, -g.az, g.hw],
        [-g.az, g.ax, g.hd],
        [g.az, -g.ax, g.hd],
      ]) {
        const q = clip(p, u, v, g.x * u + g.z * v + h + GAP);
        if (fine(q)) next.push(q);
      }
    }
    if (!next.length) return null;
    best = next.sort((a, b) => area(b) - area(a)).slice(0, 6);
  }
  return best[0];
}
