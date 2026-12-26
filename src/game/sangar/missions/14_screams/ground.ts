import * as THREE from 'three';
import type { Game } from '../../../../core/types';
import { spot, type Spot } from '../../../kit';
import { SEVEN, type Room, type Way } from '../../pieces/cellar';
/** The real ground of the night. Everything is where the map has it: the market cellar of mission 5, the houses of Joy-e Shahr at the north foot of the hill, Sayedabad Street west of it, the car park, and the path of Shahr-e Gholghola with its six guard places. Invented: the cellar under the house, and the last ditch. */
export type P2 = [x: number, z: number];
const E90 = Math.PI / 2,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const MARKET = SEVEN.market;
/** Under a mapped house of Joy-e Shahr. */
export const JOY: Room = {
  id: 'joy',
  x: 851,
  z: 320.5,
  yaw: E90,
  L: 4.6,
  W: 2.9,
  h: 2.7,
  use: 'bare',
  hatch: [3.2, -1.9],
  lamps: [
    [-2.2, 2],
    [2.4, -0.6],
  ],
};
/** The last hundred and twenty metres under the fields; the 480 m before lie behind a fade. A corner every 24 m or so, as hands dig. */
export const LAST: Way = {
  id: 'fields-joy',
  pts: [
    [786, 214],
    [797, 236],
    [806, 252],
    [818, 273],
    [828, 296],
    [836, 316],
    [847, 320.5],
  ],
};
/** Where he begins in it, metres from its far end. */
export const DEPTH = 46;
/** On the bare ground above the yard wall of that house, where the hatch lets them out, and the edge of the houses, from where the valley sees a lamp. */
export const OUT = { x: 846, z: 341, yaw: -2.2 },
  SIGN: P2 = [834, 333];
/** Along the west foot of the hill, over ground that can be walked (slope under 0.56), to the last fold before the open shoulder. */
export const FOOT: P2[] = [
  [846, 341],
  [832, 330],
  [804, 322],
  [752, 372],
  [700, 424],
  [692, 450],
  [690, 520],
  [690, 576],
  [700, 588],
  [700, 630],
  [724, 654],
];
export const DITCH: P2 = [724, 654];
/** Behind the west wall of the ticket office (a mapped mud compound beside the gate): neither the gate nor the light sees him there. */
export const OFFICE: P2 = [761.4, 726];
/** Where Gorgak runs to and fro in the beam, away from their way. */
export const LURE: P2[] = [
  [731, 703],
  [713, 727],
  [724, 712],
  [708, 716],
];
/** Sayedabad Street beside it, from the car park to the north. */
export const STREET: P2[] = [
  [727, 723],
  [738, 752],
  [728, 778],
  [687, 731],
  [671, 669],
  [651, 608],
  [632, 545],
  [613, 483],
  [598, 420],
  [585, 356],
];
/** Where the coats and lamps of the false attack stand: beyond the street in the west, or below the car park in the south. */
export const FALSE: Record<'west' | 'south', { at: P2; wide: number; turn: number }> = {
  west: { at: [505, 520], wide: 150, turn: 0.2 },
  south: { at: [800, 905], wide: 130, turn: 1.4 },
};
/** Where the trucks wait for what they take to be an attack. */
export const WATCH: Record<'west' | 'south', P2> = { west: [640, 572], south: [733, 792] };

export interface Hill {
  /** the path from the car park to the top, a point every 1.5 m */ pts: P2[];
  parking: Spot;
  gate: Spot;
  yard: Spot;
  top: Spot;
  guards: Spot[];
  /** index of the point nearest to a place */ near(p: { x: number; z: number }): number;
  /** a place on the path with its height, `side` metres to the right of the way up */ on(i: number, side?: number): THREE.Vector3;
  /** the way up there */ yaw(i: number): number;
  /** the path between two of its points */ way(a: number, b: number): P2[];
}
/** The hill as the heritage built it. Its path is worked out while the game loads, so this waits for it. */
export function hill(g: Game): Hill | null {
  const L = (g.heritage as unknown as { line?: Float32Array }).line;
  if (!L || !g.world.anchors.has('ghol_top')) return null;
  const n = L.length / 4,
    pts: P2[] = [];
  for (let i = 0; i < n; i++) pts.push([L[i * 4], L[i * 4 + 2]]);
  const A = (s: string) => spot(g, s),
    cl = (i: number) => Math.max(0, Math.min(n - 1, Math.round(i))),
    yaw = (i: number) => {
      const a = pts[cl(i - 1)],
        b = pts[cl(i + 1)];
      return Math.atan2(b[0] - a[0], b[1] - a[1]);
    };
  return {
    pts,
    parking: A('ghol_parking'),
    gate: A('ghol_gate'),
    yard: A('ghol_yard'),
    top: A('ghol_top'),
    guards: [1, 2, 3, 4, 5, 6].map((i) => A('ghol_guard_' + i)),
    yaw,
    near: (p) => {
      let b = 1e9,
        k = 0;
      pts.forEach((q, i) => {
        const d = Math.hypot(q[0] - p.x, q[1] - p.z);
        if (d < b) {
          b = d;
          k = i;
        }
      });
      return k;
    },
    on: (i, side = 0) => {
      const [x, z] = pts[cl(i)],
        w = yaw(i),
        X = x + Math.cos(w) * side,
        Z = z - Math.sin(w) * side;
      return V(X, g.world.floorAt(X, Z, L[cl(i) * 4 + 1] + 1.5), Z);
    },
    way: (a, b) => pts.slice(cl(Math.min(a, b)), cl(Math.max(a, b)) + 1).filter((_, i) => i % 3 === 0),
  };
}
/** A place on the ground. */
export const ground = (g: Game, x: number, z: number, up = 0) => V(x, g.world.floorAt(x, z) + up, z);
export const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export const at = (p: P2) => ({ x: p[0], z: p[1] });
