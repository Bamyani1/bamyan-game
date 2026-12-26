/** Cave openings: where they are, and their shape. Built once from the path, shared with the workers. */
import { SEATED } from './layout';
import { clamp, fb, n3, rng, type Path } from './lib';
/** u, h: middle of the sill on the face. e: roundness of the top (2 arch, 5 square). room: walk-in at ground level. seat: niche of a seated Buddha. */
export interface Cave {
  u: number;
  h: number;
  w: number;
  H: number;
  e: number;
  dep: number;
  big: number;
  s: number;
  room?: number;
  seat?: boolean;
  /** a room whose front wall fell: a wide shallow bay with one dark door in its back */ rec?: boolean;
  soot: number;
}
/** Outline radius at an angle, for half extents (a, b); flat sill, rounded top. */
export function radius(c: number, s: number, a: number, b: number, e: number, seed: number, rough: number) {
  if (e < 0) {
    /* seated niche: a wide body under a narrower round head */ const up = s < 0 ? 1 : 0.34,
      body = 1 / Math.pow(Math.pow(Math.abs(c) / a, 5) + Math.pow(Math.abs(s) / (b * up), 5), 0.2),
      x = Math.abs(c) / (a * 0.76),
      y = Math.abs(s) / b,
      head = s < 0 ? 0 : 1 / Math.pow(Math.pow(x, 3.2) + Math.pow(y, 3.2), 1 / 3.2);
    return Math.max(body, head) * (1 + (n3(c * 1.7 + seed * 31, s * 1.7 + 5, seed * 7) - 0.5) * rough);
  }
  const p = s < 0 ? 7 : e;
  const x = Math.abs(c) / a,
    y = Math.abs(s) / b;
  const r = 1 / Math.pow(Math.pow(x, p) + Math.pow(y, p), 1 / p);
  return r * (1 + (n3(c * 1.7 + seed * 31, s * 1.7 + 5, seed * 7) - 0.5) * rough);
}
export const rough = (c: Cave) => (c.room !== undefined ? 0.07 : c.seat ? 0.1 : 0.1 + (c.s > 0.8 ? 0.22 : 0));
/** Signed distance to the opening in the face (negative inside), approximate. */
export function openDist(c: Cave, u: number, h: number) {
  const x = u - c.u,
    y = h - c.h - c.H / 2,
    r = Math.hypot(x, y) || 1e-4;
  return r - radius(x / r, y / r, c.w / 2, c.H / 2, c.e, c.s, rough(c));
}
export interface RoomSpot {
  u: number;
  y: number;
}
export function makeCaves(p: Path, rooms: RoomSpot[]): Cave[] {
  const R = rng(4411),
    out: Cave[] = [];
  const { ub, us, L, u0 } = p.d;
  const A = u0 + 14,
    B = u0 + L - 14;
  const free = (u: number, h: number, w: number, H: number, pad = 0.7) => {
    const xb = u - ub,
      xs = u - us,
      top = h + H;
    if (top > p.a('H', u) * 0.86) return false;
    if (Math.abs(xb) < 12 + w / 2 + 0.9 && h < 63) return false;
    if (xb > 10 && xb < 34 && h < 56) return false;
    if (xb < -10 && xb > -31 && ((h > 40 && h < 60) || h < 7)) return false;
    if (Math.abs(xs) < 8 + w / 2 + 1 && h < 44) return false;
    if (Math.abs(xs) < 16 && h < 6) return false;
    return !out.some((c) => Math.abs(c.u - u) < (c.w + w) / 2 + pad && c.h < top + pad && h < c.h + c.H + pad);
  };
  rooms.forEach((r, i) =>
    out.push({
      u: r.u,
      h: r.y - p.a('foot', r.u) - 0.45,
      w: 2.5 + 0.3 * (i % 3),
      H: 3.7 + 0.25 * (i % 2),
      e: 2.6,
      dep: 1.3,
      big: 1,
      s: R(),
      room: i,
      soot: 0.5 + 0.5 * (i % 2),
    }),
  );
  const span = us - ub;
  for (const [f, h, w, H] of [
    [SEATED[0], 7, 9.4, 19],
    [SEATED[1], 8, 7.8, 12.5],
    [SEATED[2], 8, 6.6, 10],
  ])
    out.push({ u: ub + span * f, h, w, H, e: -1, dep: H > 15 ? 6.8 : 5.2, big: 1, s: R(), seat: true, soot: 0.5 });
  /** kind 0: window hole, 1: door, 2: arched mouth, 3: bay of a room whose front has fallen */
  const add = (u: number, h: number, kind: number) => {
    const big = 0.8 + R() * 0.55,
      w = [0.7 + R() * 0.8, 1.1 + R() * 0.9, 1.7 + R() * 2.1, 3.2 + R() * 3.6][kind],
      H = [0.7 + R() * 0.8, 1.7 + R() * 0.8, 1.9 + R() * 1.7, 2.2 + R() * 1.1][kind],
      s = R(),
      e = R(),
      soot = R(),
      d = R();
    if (u < A || u > B || h < Math.max(1.2, p.a('talus', u) * 1.12 + 0.6) || p.a('gully', u) > 0.45) return;
    if (p.a('keep', u) > 0 && h + H + p.a('foot', u) > 62) return; // the rope climb east of the small niche needs a closed wall
    const W = w * (kind === 3 ? 1 : big),
      T = H * (kind === 3 ? 1 : big);
    if (!free(u, h, W, T, 0.3 + d * 0.3)) return;
    out.push({
      u,
      h,
      w: W,
      H: T,
      e: kind === 3 ? 7 : kind === 2 ? 2 + e : e < 0.3 ? 2.4 : 6,
      dep: kind === 3 ? 1.3 + d * 1.2 : 0.7 + d * 0.6,
      big: 1.2 + d,
      s,
      soot: soot < 0.4 ? 0.8 + soot * 0.4 : soot * 0.4,
      rec: kind === 3 || undefined,
    });
  };
  /** Honeycomb: rows that follow the beds but break off, climb and crowd together. a..b along the wall, lo..hi heights, step between openings, share of fallen-open rooms. */
  const comb = (a: number, b: number, lo: number, hi: number, step: number, bays = 0.2) => {
    for (let h = lo; h < hi; h += 2.5 + R() * 1.5)
      for (let u = a + R() * step; u < b; u += step * (0.4 + R() * R() * 1.7)) {
        const thick = n3(u / 13 + h * 0.21, h / 7, 6.1),
          edge = Math.min(1, Math.min(u - a, b - u) / 9 + 0.25) * (1 - 0.5 * clamp((h - lo) / (hi - lo)));
        if (thick * 1.45 * edge < R() * 0.84) continue;
        const q = R();
        add(u, h + fb(u * 0.07, h, 2, 2) * 3.4 + (R() - 0.5) * 1.3, q < bays ? 3 : q < bays + 0.2 ? 2 : q < 0.8 ? 1 : 0);
      }
  };
  // After photographs of both ends: crowded round the niches and low down, bays stacked beside the big niche, a high band east of it, a band under the head of the small one, thin in between.
  for (const [du, h, w, H] of [
    [-15.6, 10.5, 5.2, 5.4],
    [-15.4, 20.5, 5, 3.4],
    [-15.2, 29.5, 4.8, 2.3],
    [-22, 29, 5, 2.2],
    [-51, 28.6, 5.6, 5],
    [37, 24, 5.4, 2],
  ])
    if (free(ub + du, h, w, H, 0.2)) out.push({ u: ub + du, h, w, H, e: 7, dep: 1.9, big: 1.2, s: R(), soot: 0.3, rec: true });
  for (const [a, b, lo, hi, step, bays] of [
    [-150, -12, 2.6, 20, 2.7, 0.12],
    [-120, -60, 20, 30, 4.4, 0.25],
    [-60, -12, 20, 34, 6, 0.1],
    [35, 78, 4, 27, 3.1, 0.2],
    [54, 80, 44, 50, 4.5, 0.5],
    [78, 200, 6, 24, 3.3, 0.2],
    [128, 212, 28, 43, 3.1, 0.35],
    [200, 262, 5, 20, 3.6, 0.2],
  ])
    comb(ub + a, ub + b, lo, hi, step, bays);
  for (const [a, b, lo, hi, step, bays] of [
    [-78, -9, 5.5, 21, 2.5, 0.14],
    [-50, -9, 22, 31, 4, 0.35],
    [9, 70, 5.5, 21, 2.5, 0.14],
    [-135, -78, 6, 17, 3.7, 0.2],
    [70, 124, 7, 17, 3.6, 0.2],
  ])
    comb(us + a, us + b, lo, hi, step, bays);
  for (const f of SEATED) comb(ub + span * f - 36, ub + span * f + 36, 5, 24, 3.2, 0.12);
  // a few lonely groups elsewhere
  for (let i = 0; i < 26; i++) {
    const u = A + R() * (B - A),
      h = 2.4 + Math.pow(R(), 1.6) * clamp(p.a('H', u) * 0.45, 6, 36);
    comb(u, u + 8 + R() * 20, h, h + 3 + R() * 7, 3.2, 0.2);
  }
  return out;
}
