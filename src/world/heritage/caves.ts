/** Cave openings: where they are, and their shape. Built once from the path, shared with the workers. */
import { SEATED } from './layout';
import { clamp, fb, n3, rng, type Path } from './lib';
/** u, h: middle of the sill on the face. e: roundness of the top (2 arch, 5 square). room: walk-in at ground level. seat: niche of a seated Buddha. */
export interface Cave { u: number; h: number; w: number; H: number; e: number; dep: number; big: number; s: number; room?: number; seat?: boolean; soot: number }
/** Outline radius at an angle, for half extents (a, b); flat sill, rounded top. */
export function radius(c: number, s: number, a: number, b: number, e: number, seed: number, rough: number) { const p = s < 0 ? 7 : e; const x = Math.abs(c) / a, y = Math.abs(s) / b; const r = 1 / Math.pow(Math.pow(x, p) + Math.pow(y, p), 1 / p); return r * (1 + (n3(c * 1.7 + seed * 31, s * 1.7 + 5, seed * 7) - 0.5) * rough); }
export const rough = (c: Cave) => (c.room !== undefined ? 0.07 : c.seat ? 0.1 : 0.1 + (c.s > 0.8 ? 0.22 : 0));
/** Signed distance to the opening in the face (negative inside), approximate. */
export function openDist(c: Cave, u: number, h: number) { const x = u - c.u, y = h - c.h - c.H / 2, r = Math.hypot(x, y) || 1e-4; return r - radius(x / r, y / r, c.w / 2, c.H / 2, c.e, c.s, rough(c)); }
export interface RoomSpot { u: number; y: number }
export function makeCaves(p: Path, rooms: RoomSpot[]): Cave[] {
  const R = rng(4411), out: Cave[] = []; const { ub, us, L, u0 } = p.d; const A = u0 + 14, B = u0 + L - 14;
  const free = (u: number, h: number, w: number, H: number, pad = 0.7) => {
    const xb = u - ub, xs = u - us, top = h + H; if (top > p.a('H', u) * 0.86) return false; if (Math.abs(xb) < 12 + w / 2 + 0.9 && h < 63) return false; if (xb > 10 && xb < 34 && h < 56) return false; if (xb < -10 && xb > -31 && ((h > 40 && h < 60) || h < 7)) return false; if (Math.abs(xs) < 8 + w / 2 + 1 && h < 44) return false; if (Math.abs(xs) < 16 && h < 6) return false;
    return !out.some((c) => Math.abs(c.u - u) < (c.w + w) / 2 + pad && c.h < top + pad && h < c.h + c.H + pad); };
  rooms.forEach((r, i) => out.push({ u: r.u, h: r.y - p.a('foot', r.u) - 0.45, w: 2.5 + 0.3 * (i % 3), H: 3.7 + 0.25 * (i % 2), e: 2.6, dep: 1.3, big: 1, s: R(), room: i, soot: 0.5 + 0.5 * (i % 2) }));
  const span = us - ub; for (const [f, h, w, H] of [[SEATED[0], 7, 9.4, 19], [SEATED[1], 8, 7.8, 12.5], [SEATED[2], 8, 6.6, 10]]) out.push({ u: ub + span * f, h, w, H, e: 3, dep: H > 15 ? 5.5 : 4.2, big: 1, s: R(), seat: true, soot: 0.5 });
  /** size 0: window hole, 1: door, 2: wide mouth where front walls have fallen */
  const add = (u: number, h: number, size: number) => { const w = [0.8 + R() * 0.6, 1.3 + R() * 0.9, 2.6 + R() * 2.9][size], H = [0.9 + R() * 0.6, 1.8 + R() * 0.8, 1.9 + R() * 1.1][size]; if (u < A || u > B || h < Math.max(1.2, p.a('talus', u) * 1.12 + 0.6) || !free(u, h, w, H, 0.45)) return; out.push({ u, h, w, H, e: R() < 0.35 ? 2.6 : 6, dep: 0.7 + R() * 0.6, big: 1.2 + R() * 1.1, s: R(), soot: R() < 0.4 ? 0.8 + R() * 0.2 : R() * 0.4 }); };
  /** Row along a bed: from a to b, sill height, mean step, share of wide mouths. */
  const row = (a: number, b: number, h: number, step: number, wide: number, spread = 0.5) => { for (let u = a; u < b; u += step * (0.55 + R() * 0.9)) { const q = R(); add(u, h + fb(u * 0.05, h, 2, 2) * 2 + (R() - 0.5) * spread, q < wide ? 2 : q < 0.8 ? 1 : 0); } };
  // Placed after photographs of both ends. West: long low rows left of the niche, square holes beside it, a high row to the right behind the fan. East: a honeycomb on both sides, and a band just under the head.
  for (const [a, b, h, step, wide] of [[-150, -13, 3, 3.4, 0.45], [-140, -14, 6.6, 4.2, 0.3], [-120, -60, 11, 4.5, 0.25], [-62, -14, 14, 6, 0.1], [-48, -14, 20, 6, 0], [-44, -14, 26, 6.5, 0], [-40, -14, 32, 7, 0], [-150, -84, 21, 5, 0.25], [-140, -90, 27, 6, 0.2], [36, 60, 5, 4, 0.2], [36, 66, 12, 5, 0.1], [40, 62, 19, 6, 0], [54, 78, 45, 6, 0.4], [128, 190, 9, 3.8, 0.35], [130, 200, 30, 4.4, 0.4], [135, 205, 36, 3.8, 0.4], [150, 215, 40, 5, 0.3], [190, 250, 14, 4.2, 0.3]]) row(ub + a, ub + b, h, step, wide);
  for (const [a, b, h, step, wide] of [[-72, -10, 6.5, 3.2, 0.3], [-70, -10, 10.6, 3.1, 0.35], [-66, -10, 14.8, 3.2, 0.3], [-58, -10, 19, 3.6, 0.25], [-46, -9, 24, 4, 0.5], [-34, -10, 29, 6, 0.1], [10, 62, 6.5, 3.2, 0.3], [10, 68, 10.6, 3, 0.35], [10, 64, 15, 3.2, 0.3], [10, 54, 19.4, 3.6, 0.25], [9, 50, 24.4, 4.2, 0.5], [12, 30, 30, 6, 0.1], [-130, -72, 8, 4.4, 0.3], [-120, -74, 14, 5, 0.3], [68, 120, 9, 4.2, 0.3], [70, 112, 15, 5, 0.25]]) row(us + a, us + b, h, step, wide);
  for (const f of SEATED) for (const [h, step] of [[6, 3.6], [10.5, 3.8], [15.5, 4.6], [21, 6]]) row(ub + span * f - 34, ub + span * f + 34, h, step, 0.25);
  // thin scatter, always in short rows
  for (let i = 0; i < 70; i++) { const u = A + R() * (B - A), h = 2.4 + Math.pow(R(), 1.8) * clamp(p.a('H', u) * 0.5, 6, 40); row(u, u + 6 + R() * 16, h, 3.6, 0.22); } return out;
}
