/** What the game needs to know about the rooms one can walk into: how big they are, where the door and the fire are, and where people sit or stand. Made in the town worker. */
import type { Town } from '../layout';
import { TABLES } from './solids';
export type HallKind = 'home' | 'teahouse' | 'bakery' | 'shop';
export interface Hall {
  kind: HallKind;
  group: string;
  /** middle of the floor */ x: number;
  y: number;
  z: number;
  /** direction of the width */ ax: number;
  az: number;
  w: number;
  d: number;
  h: number;
  door: [number, number, number];
  fire: [number, number, number] | null;
  /** has a door that opens and shuts */ leaf: boolean;
}
/** Group, kind of place, x, y, z, the way he looks. */
export type Seat = [group: string, kind: string, x: number, y: number, z: number, yaw: number];
type Frame = { x: number; z: number; ax: number; az: number };
/** Rectangle x0..x1, z0..z1 in the frame of a front; the door at (dx, dz) and the fire in the same frame, its height above the floor. */
export function hallOf(
  T: Town,
  f: Frame,
  kind: HallKind,
  group: string,
  y: number,
  h: number,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  dx: number,
  dz: number,
  fire: [number, number, number] | null,
) {
  const at = (a: number, b: number): [number, number] => [f.x + f.ax * a - f.az * b, f.z + f.az * a + f.ax * b],
    [x, z] = at((x0 + x1) / 2, (z0 + z1) / 2),
    [p, q] = at(dx, dz),
    F = fire && at(fire[0], fire[2]);
  T.out.halls.push({
    kind,
    group,
    x,
    y,
    z,
    ax: f.ax,
    az: f.az,
    w: x1 - x0,
    d: z1 - z0,
    h,
    door: [p, y + 1.1, q],
    fire: F ? [F[0], y + fire![1], F[1]] : null,
    leaf: group.startsWith('walk'),
  });
}
const seats = (T: Town, f: Frame, group: string, y: number) => {
  const yaw = Math.atan2(-f.az, f.ax);
  return (kind: string, a: number, b: number, turn: number, up = 0) =>
    T.out.seats.push([group, kind, f.x + f.ax * a - f.az * b, y + up, f.z + f.az * a + f.ax * b, yaw + turn]);
};
/** Tea house: guests round the cloths on the platform and on the benches, its man before the hearth. Same measures as in tearoom.ts. */
export function teaSeats(
  T: Town,
  f: Frame,
  group: string,
  w: number,
  d: number,
  y: number,
  h: number,
  P: { deep: number; high: number; hz: [number, number]; pipe: number },
) {
  const S = seats(T, f, group, y),
    B = -d + 0.4,
    pw = w - 0.84,
    k = Math.max(1, Math.floor(pw / 3.6)),
    W = Math.PI;
  for (let i = 0; i < k; i++) {
    const x = 0.42 + (pw * (i + 0.5)) / k;
    for (const o of [-0.95, 0.05, 1.0]) S('guest', x + o, B + 0.5, 0, P.high + 0.13);
    if (P.deep > 2.95) S('guest', x - 0.35, B + P.deep - 0.52, W, P.high + 0.02);
  }
  for (const x of TABLES(w)) {
    S('bench', x + 0.5, -1.92, 0, 0.45);
    S('bench', x + 1.2, -0.78, W, 0.45);
  }
  const l = P.hz[0] - P.hz[1];
  S('teaman', w - 0.42 - (1.9 > l ? 1.35 : 1.6) - 0.42, (P.hz[0] + P.hz[1]) / 2, W / 2);
  hallOf(T, f, 'teahouse', group, y, h, 0.4, B, w - 0.4, 0, w / 2, 0, [P.pipe, 0.45, -2.9]);
}
export function shopSeats(T: Town, f: Frame, t: string, w: number, d: number, y: number) {
  const S = seats(T, f, t, y);
  if (t === 'bakery') {
    S('knead', 1.86, -4.35, -Math.PI / 2);
    S('sacks', w - 1.9, -4.3, -0.5);
  } else if (t === 'grocer') S('keeper', w / 2 - 0.5, -4.2, 0);
  else S('tin', w / 2, -1.9, 0, 0.23);
  hallOf(T, f, t === 'bakery' ? 'bakery' : 'shop', t, y, 3, 0.4, -d + 0.4, w - 0.4, 0, w / 2, 0, t === 'bakery' ? [w / 2, 0.6, -1] : null);
}
export function guestSeats(T: Town, f: Frame, w: number, d: number, y: number) {
  const S = seats(T, f, 'guest', y);
  for (const x of [3.7, 4.8, 6.1, 7.3]) if (x < w - 0.8) S('sleeper', x, -d + 0.9, 0, 0.14);
  S('sleeper', 0.88, -2.4, Math.PI / 2, 0.14);
  for (const x of [6.05, 7.95]) if (x < w - 0.9) S('bed', x, -d + 0.86, Math.PI / 2, 0.14);
  S('bed', 0.87, -2.6, 0, 0.14);
  S('host', w - 1.7, -2.95, -Math.PI / 2);
  hallOf(T, f, 'home', 'guest', y, 2.8, 0.4, -d + 0.4, w - 0.4, 0, 4.6, 0, [6.2, 0.45, -2.6]);
}
