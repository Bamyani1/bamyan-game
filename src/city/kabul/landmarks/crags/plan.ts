/**
 * Two crags to climb: steps of rock with ledges between them, standing out of slopes that are about 40 degrees steep on the map. `asmai` stands under the ridge road of Koh-e Asmai, north of the summit, `darwaza` above Deh Mazang, under the old city wall on Koh-e Sher Darwaza.
 * Real: both hills, their steepness and height, road and wall. A guess: these two rocks. The heights of the map have a point every 30 m, which smooths every cliff away; photos show broken dark rock on both ridges, but none shows one of these two places. Pure.
 */
import type { ByHand } from '../../../../world/valley/byhand';
type P = [number, number];
/** A step of rock: height of its upper edge over the foot, metres it leans back in all, and how deep the ledge on top is (the last one is the top itself). */
export interface Step {
  top: number;
  lean: number;
  ledge: number;
}
/** A chimney: middle, from and to (heights over the foot), half its width. */
export interface Flue {
  x: number;
  y0: number;
  y1: number;
  w: number;
}
export interface Crag {
  id: string;
  /** middle of its foot, and the way its face looks */ at: P;
  yaw: number;
  foot: number;
  /** half the length of the straight front, radius of its corners, length of its sides */ half: number;
  round: number;
  side: number;
  steps: Step[];
  /** the ledges are as deep as they say from `from` to `to` along the front; the smooth part beyond is the rope's */ from: number;
  to: number;
  flues: Flue[];
  /** the ground before it: height over the foot in the middle, fall for each metre out, fall to both sides */ lie: [number, number, number];
  seed: number;
}
export const CRAGS: Crag[] = [
  {
    id: 'asmai',
    at: [2712, 596],
    yaw: Math.PI,
    foot: 261.4,
    half: 13,
    round: 12,
    side: 20,
    steps: [
      { top: 7.6, lean: 1, ledge: 1.7 },
      { top: 15.4, lean: 0.9, ledge: 1.6 },
      { top: 23.4, lean: 1.1, ledge: 0 },
    ],
    from: -13,
    to: 6.5,
    flues: [{ x: -0.5, y0: 7.9, y1: 15.3, w: 0.55 }],
    lie: [0.5, 0.75, 0],
    seed: 3,
  },
  {
    id: 'darwaza',
    at: [2895.4, 1768.5],
    yaw: -1.955,
    foot: 168.4,
    half: 11,
    round: 11,
    side: 12,
    steps: [
      { top: 8, lean: 1, ledge: 1.8 },
      { top: 16.2, lean: 1, ledge: 0 },
    ],
    from: -11,
    to: 5.5,
    flues: [{ x: -4, y0: 0, y1: 7.9, w: 0.55 }],
    lie: [-1.4, 0.79, 0.0022],
    seed: 8,
  },
];
/** In front of a rock: x to the right of whoever looks at it, z out of it towards him. */
export const world = (c: { at: P; yaw: number }, x: number, z: number): P => {
  const s = Math.sin(c.yaw),
    k = Math.cos(c.yaw);
  return [c.at[0] + x * k + z * s, c.at[1] - x * s + z * k];
};
/** Its outline on the ground: the front, round corners, two sides into the hill. Gives place and outward normal at s metres from the middle of the front. */
export function base(c: Crag, s: number): [number, number, number, number] {
  const a = Math.abs(s),
    k = s < 0 ? -1 : 1,
    { half, round } = c,
    q = (round * Math.PI) / 2;
  if (a <= half) return [s, 0, 0, 1];
  if (a <= half + q) {
    const g = (a - half) / round;
    return [k * (half + round * Math.sin(g)), -round * (1 - Math.cos(g)), k * Math.sin(g), Math.cos(g)];
  }
  return [k * (half + round), -round - (a - half - q), k, 0];
}
/** Under one of the rocks, where nothing else may come through its top. */
export const covered = (x: number, z: number) =>
  CRAGS.some((c) => {
    const [a, b] = [x - c.at[0], z - c.at[1]],
      [k, s] = [Math.cos(c.yaw), Math.sin(c.yaw)],
      u = Math.abs(a * k - b * s),
      v = a * s + b * k;
    return u < c.half + c.round && v < 0 && v > -c.round - c.side * 0.6;
  });
export const reach = (c: Crag) => c.half + (c.round * Math.PI) / 2 + c.side;
export const MID: P = [2800, 1180];
/** The map's own trees and what else stands there makes way. */
export const OUTLINES: ByHand[] = CRAGS.map((c) => ({
  id: `crag ${c.id}`,
  walk: true,
  p: Array.from({ length: 25 }, (_, i) => {
    const [x, z, nx, nz] = base(c, reach(c) * (i / 12 - 1));
    return world(c, x + nx * 1.5, z + nz * 1.5);
  }).flat(),
}));
