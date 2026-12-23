/** The way up inside the cliff at the big niche, in the niche frame (x east, y up, z into the rock). Shared by the void, the floors and the props. */
export const SLOPE = 0.49, HW = 1.18, HT = 2.8, HALF = 1.2;
/** Corridor piece: centre line from (x0,z0) to (x1,z1), floor y0 to y1. */
export interface Piece { x0: number; z0: number; y0: number; x1: number; z1: number; y1: number }
/** Square landing. */
export interface Pad { x: number; z: number; y: number }
export interface Win { x: number; y: number; z: number; /** direction the opening runs, from the corridor outwards */ dx: number; dz: number; len: number; w: number; h: number; out: boolean }
export const pieces: Piece[] = [], pads: Pad[] = [], wins: Win[] = [], line: [number, number, number][] = [];
const A = [16, 4.6], B = [30, 4.6], C = [30, 12.6], D = [16, 12.6];
let cur = A, y = 0; pads.push({ x: A[0], z: A[1], y: 0 }); line.push([16, 0, -2.5], [16, 0, 0], [16, 0, 4.6]);
export function go(to: number[], ramp: boolean) {
  const dx = Math.sign(to[0] - cur[0]), dz = Math.sign(to[1] - cur[1]), len = Math.hypot(to[0] - cur[0], to[1] - cur[1]), run = len - 2 * HALF; const y1 = ramp ? y + run * SLOPE : y; const p: Piece = { x0: cur[0] + dx * HALF, z0: cur[1] + dz * HALF, y0: y, x1: to[0] - dx * HALF, z1: to[1] - dz * HALF, y1 };
  pieces.push(p); line.push([p.x0, y, p.z0], [p.x1, y1, p.z1]); y = y1; cur = to; pads.push({ x: to[0], z: to[1], y }); line.push([to[0], y, to[1]]); return p;
}
const front = (p: Piece) => { for (const t of [0.12, 0.5, 0.88]) wins.push({ x: p.x0 + (p.x1 - p.x0) * t, y: p.y0 + (p.y1 - p.y0) * t + 1.1, z: p.z0 - 0.9, dx: 0, dz: -1, len: 7, w: 1.45, h: 1.65, out: true }); };
const side = (p: Piece, x: number) => wins.push({ x: x - 0.9, y: p.y0 + (p.y1 - p.y0) * 0.5 + 1.15, z: (p.z0 + p.z1) / 2, dx: -1, dz: 0, len: 6.5, w: 1.2, h: 1.6, out: false });
for (let l = 0; l < 3; l++) { front(go(B, true)); go(C, true); go(D, true); if (l < 2) side(go(A, true), 16); }
/** Gallery behind the head. */
export const GAL = y; go([16, 16.5], false); go([-13.5, 16.5], false); go([-13.5, 5.5], false);
for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) wins.push({ x, y: GAL + 0.95, z: 15.6, dx: 0, dz: -1, len: 4.5, w: 1.3, h: 1.9, out: false });
for (const z of [8.2, 11.6]) wins.push({ x: -12.6, y: GAL + 0.95, z, dx: 1, dz: 0, len: 7.2, w: 1.3, h: 1.7, out: false });
wins.push({ x: -13.5, y: GAL + 1.05, z: 4.6, dx: 0, dz: -1, len: 8, w: 1.5, h: 1.7, out: true });
go([-18.5, 5.5], false); go([-18.5, 19], true); export const DIGY = y; const west = cur; go([-23, 19], false); export const DIG = { x: -26, z: 19, y: DIGY, r: 3.1 };
line.push([-26, y, 19], [-23, y, 19]); cur = west; line.push([-18.5, y, 19]); go([-12, 19], true); export const TOP = y; go([-6.5, 19], false);
/** Head platform: x half width, z range. */
export const PLAT = { hw: 5.6, z0: 12.6, z1: 20.4, y: TOP, h: 3.3 }; line.push([0, TOP, 18], [0, TOP, 15.2]);
/** Lanterns: x, y, z. */
export const LAMPS: [number, number, number][] = [[16, 2.35, 5.4], [29.2, 0, 12.9], [16.4, 0, 13.4], [15.6, GAL + 2.3, 17.2], [-18.5, DIGY + 2.35, 19.9], [-26.3, DIGY + 1.0, 20.6]];
{ const c = pads.filter((p) => p.x === 30 && p.z === 12.6), d = pads.filter((p) => p.x === 16 && p.z === 12.6); LAMPS[1][1] = c[1].y + 2.3; LAMPS[2][1] = d[0].y + 2.3; }
/** Small rooms round the feet: centre, half size, door side (dx, dz) and door length. Floor is the ground. */
export const FEET: { x: number; z: number; h: number; dx: number; dz: number; len: number }[] = [
  { x: -8, z: 20, h: 2.1, dx: 0, dz: -1, len: 6 }, { x: 0, z: 20.5, h: 2.3, dx: 0, dz: -1, len: 6 }, { x: 8, z: 20, h: 2.1, dx: 0, dz: -1, len: 6 }, { x: -17.5, z: 5, h: 2, dx: 1, dz: 0, len: 7 }, { x: -17.8, z: 11.5, h: 2.1, dx: 1, dz: 0, len: 7 }];
/** Highest walkable floor at a local x, z not above `top`. */
export function floorY(x: number, z: number, top: number) {
  let b: number | null = null; const put = (q: number) => { if (q <= top && (b === null || q > b)) b = q; };
  for (const p of pads) if (Math.abs(x - p.x) <= HALF + 0.05 && Math.abs(z - p.z) <= HALF + 0.05) put(p.y);
  for (const p of pieces) { const al = p.x0 !== p.x1; const a = al ? (x - p.x0) / (p.x1 - p.x0) : (z - p.z0) / (p.z1 - p.z0), o = al ? z - p.z0 : x - p.x0; if (a >= 0 && a <= 1 && Math.abs(o) <= HW) put(p.y0 + (p.y1 - p.y0) * a); }
  if (Math.hypot(x - DIG.x, z - DIG.z) < DIG.r) put(DIG.y); if (Math.abs(x) < PLAT.hw + 0.2 && z > PLAT.z0 + 0.6 && z < PLAT.z1) put(PLAT.y); return b;
}
