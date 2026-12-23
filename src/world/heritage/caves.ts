/** Cave openings: where they are, and their shape. Built once from the path, shared with the workers. */
import { clamp, fb, n3, rng, type Path } from './lib';
/** u, h: middle of the sill on the face. e: roundness of the top (2 arch, 5 square). room: walk-in at ground level. seat: niche of a seated Buddha. */
export interface Cave { u: number; h: number; w: number; H: number; e: number; dep: number; big: number; s: number; room?: number; seat?: boolean; soot: number }
/** Outline radius at an angle, for half extents (a, b); flat sill, rounded top. */
export function radius(c: number, s: number, a: number, b: number, e: number, seed: number, rough: number) { const p = s < 0 ? 7 : e; const x = Math.abs(c) / a, y = Math.abs(s) / b; const r = 1 / Math.pow(Math.pow(x, p) + Math.pow(y, p), 1 / p); return r * (1 + (n3(c * 1.7 + seed * 31, s * 1.7 + 5, seed * 7) - 0.5) * rough); }
export const rough = (c: Cave) => (c.room !== undefined ? 0.07 : c.seat ? 0.1 : 0.16 + (c.s > 0.7 ? 0.3 : 0));
/** Signed distance to the opening in the face (negative inside), approximate. */
export function openDist(c: Cave, u: number, h: number) { const x = u - c.u, y = h - c.h - c.H / 2, r = Math.hypot(x, y) || 1e-4; return r - radius(x / r, y / r, c.w / 2, c.H / 2, c.e, c.s, rough(c)); }
export interface RoomSpot { u: number; y: number }
export function makeCaves(p: Path, rooms: RoomSpot[]): Cave[] {
  const R = rng(4411), out: Cave[] = []; const { ub, us, L, u0 } = p.d; const A = u0 + 14, B = u0 + L - 14;
  const free = (u: number, h: number, w: number, H: number, pad = 0.7) => {
    const xb = u - ub, xs = u - us, top = h + H; if (top > p.a('H', u) * 0.86) return false; if (Math.abs(xb) < 12 + w / 2 + 0.9 && h < 63) return false; if (xb > 10 && xb < 34 && h < 56) return false; if (xb < -10 && xb > -31 && ((h > 40 && h < 60) || h < 7)) return false; if (Math.abs(xs) < 8 + w / 2 + 1 && h < 44) return false; if (Math.abs(xs) < 16 && h < 6) return false;
    return !out.some((c) => Math.abs(c.u - u) < (c.w + w) / 2 + pad && c.h < top + pad && h < c.h + c.H + pad); };
  rooms.forEach((r, i) => out.push({ u: r.u, h: r.y - p.a('foot', r.u) - 0.45, w: 2.5 + 0.3 * (i % 3), H: 3.7 + 0.25 * (i % 2), e: 2.6, dep: 1.3, big: 1, s: R(), room: i, soot: 0.5 + 0.5 * (i % 2) }));
  const span = us - ub; for (const [f, h, w, H] of [[0.36, 9, 7.2, 11.5], [0.52, 8, 8.4, 17], [0.73, 8, 6.4, 10.5]]) out.push({ u: ub + span * f, h, w, H, e: 2.2, dep: H > 15 ? 5.5 : 4.2, big: 1, s: R(), seat: true, soot: 0.5 });
  const add = (u: number, h: number) => { const q = R(); let w = 1.3 + R() * 1.1, H = 1.75 + R() * 0.95, e = R() < 0.6 ? 2.3 : 5; if (q > (h < 15 ? 0.76 : 0.92)) { w = 3 + R() * 4.2; H = 2 + R() * 1.5; e = 2.8; } else if (q > 0.62 && q < 0.72) { w = 0.8 + R() * 0.4; H = 0.9 + R() * 0.5; e = 4; } if (u < A || u > B || h < 1.5 || !free(u, h, w, H)) return; out.push({ u, h, w, H, e, dep: 0.7 + R() * 0.6, big: 1.2 + R() * 1.1, s: R(), soot: R() < 0.4 ? 0.8 + R() * 0.2 : R() * 0.4 }); };
  // tiers: long rows that follow the beds, dense next to the great niches and the seated ones, thin elsewhere
  const cl: [number, number, number][] = [[ub - 34, 16, 34], [ub + 48, 20, 36], [ub + 86, 18, 26], [us - 34, 22, 32], [us - 78, 22, 24], [us + 32, 20, 28], [us + 74, 18, 18]]; for (const c of out.filter((c) => c.seat)) cl.push([c.u - 16, 13, 27], [c.u + 17, 14, 24]); for (let i = 0; i < 9; i++) cl.push([A + R() * (B - A), 9 + R() * 14, 8 + R() * 16]);
  for (const [cu, hw, top] of cl) { let h = 2.6 + R() * 1.5; while (h < top) { const n = Math.round(hw * (1.25 - (h / top) * 0.7)); for (let i = 0; i < n; i++) { const u = cu + (R() + R() - 1) * hw * 1.25; add(u, h + fb(u * 0.06, h, 2, 2) * 2.4 + (R() - 0.5) * 0.7); } h += 3.5 + R() * 1.7; } }
  for (let i = 0; i < 620; i++) { const u = A + R() * (B - A); if (n3(u * 0.035, 3, 9) > 0.36) add(u, 2.2 + Math.pow(R(), 1.7) * clamp(p.a('H', u) * 0.5, 6, 38)); } return out;
}
