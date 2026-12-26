import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../../../core/types';
import type { Truck } from '../../../chapter2/brakes';
import { Line } from '../../../chapter2/line';
import { freeSpot, sack, via, type Spot } from '../../../kit';
import { mats, mesh, once } from '../../../life/things';
import type { Run } from '../../../run';
import { flat } from '../../noise';
import type { Fault } from '../../pieces/faults';
/** The steep street of the upper western village, the same that Hot Brakes drives down, and what stands on it. */
const WAY: [number, number][] = [
  [-1360, -1815],
  [-1421, -1609],
  [-1563, -1408],
  [-1647, -1185],
  [-1690, -1086],
  [-1764, -1015],
  [-1774, -940],
  [-1744, -838],
  [-1690, -691],
  [-1674, -640],
];
/** After the last house: straight on, into the open sand. */
const OUT: [number, number][] = [
  [-1672, -618],
  [-1664, -598],
  [-1651, -584],
  [-1636, -575],
];
/** Where each fault ends when nobody stands in the way. */
const STOP: Record<Fault, [number, number]> = { drum: [-1757, -882], water: [-1697, -711], hose: [-1654, -587] };
/** Where the trucks come into sight, round the bend above the crossing. */
const COME: [number, number] = [-1690, -1086];
/** On the valley road, where the street begins. */
export const FOOT: [number, number] = [-1704, -574];
/** The three trucks at night, the front one first, metres from the top. */
export const TOP = [66, 48, 30],
  MEET = 13;
export const SACKS = [13, 13, 14];
const PAINT = [0x9c2a1c, 0x24508c, 0x2c7a4b];
export const line = (m: Run) => {
  if (m.data.line) return m.data.line as Line;
  const p = via(m.g, WAY);
  while (p.length > 1 && p[p.length - 1][1] > OUT[0][1] - 6) p.pop();
  return (m.data.line = new Line([...p, ...OUT], 3));
};
export const ends = (m: Run) => {
  const L = line(m),
    f = (k: Fault) => L.near(...STOP[k]).s;
  return { drum: f('drum'), water: f('water'), hose: f('hose') };
};
export const come = (m: Run) => line(m).near(...COME).s;
export const place = (m: Run, s: number, right = 0, turn = 0): Spot => {
  const a = line(m).at(s, right);
  return { x: a.x, z: a.z, y: m.g.world.floorAt(a.x, a.z), yaw: a.yaw + turn };
};
/** Front doors near each stop that one reaches from the street, no yard wall or shut gate in between: measured with rays in the game. */
export const HOMES = {
  drum: [
    [-1732.2, -870.6],
    [-1733.6, -853.8],
    [-1748.5, -840],
  ],
  water: [
    [-1726.4, -715.2],
    [-1742.5, -723.3],
    [-1711.4, -684.7],
  ],
  hose: [
    [-1659.5, -617.1],
    [-1628.9, -603.5],
    [-1642.3, -636.3],
  ],
} as const;
/** The flour that one can see on a truck, at its open back. */
export class Flour {
  on: THREE.Object3D[] = [];
  constructor(
    m: Run,
    public car: Truck,
    n: number,
  ) {
    for (let i = 0; i < n; i++) {
      const o = sack(),
        k = i % 4,
        row = i >> 2;
      car.cargo.add(o);
      o.position.set((k - 1.5) * 0.49 + (row % 2 ? 0.05 : -0.05), 0.03 + row * 0.28, -1.72 + (((i * 7) % 5) - 2) * 0.03);
      o.rotation.set(0, Math.sin(i * 2.3) * 0.14, 0);
      this.on.push(o);
    }
    m.g.engine.adopt(car.cargo);
    m.after(() => {
      for (const o of this.on) o.removeFromParent();
    });
  }
  take() {
    const o = this.on.pop() ?? null;
    o?.removeFromParent();
    o?.rotation.set(0, 0, 0);
    return o;
  }
}
export function truck(m: Run, i: number, s: number, left = SACKS[i]) {
  const v = m.car('flour' + i, 'truck', place(m, s), { look: 'jingle', color: PAINT[i], health: 900, locked: true }) as Truck;
  return { v, load: new Flour(m, v, left) };
}
/** A low wall of field stones, 3.4 m long and 1.1 m high, long side on x. */
const wallGeo = once(() => {
  const o: THREE.BufferGeometry[] = [],
    r = (k: number) => {
      const q = Math.sin(k * 127.1) * 43758.5;
      return q - Math.floor(q);
    };
  let k = 1;
  for (let row = 0; row < 8; row++)
    for (const side of [-1, 1])
      for (let x = -1.72 + row * 0.02 + r(k) * 0.12; x < 1.6;) {
        const w = 0.15 + r(k++) ** 1.6 * 0.3,
          h = 0.082 + r(k++) * 0.03;
        o.push(
          new THREE.DodecahedronGeometry(1, 0)
            .rotateX(r(k++) * 6)
            .rotateY(r(k++) * 6)
            .scale(w / 1.75, h, 0.15 + r(k++) * 0.05)
            .rotateZ((r(k++) - 0.5) * 0.24)
            .translate(x + w / 2, 0.06 + row * 0.135 + r(k++) * 0.02, side * (0.15 - row * 0.008)),
        );
        x += w * 0.94;
      }
  return mergeGeometries(o)!;
});
const night = once(() => new THREE.MeshBasicMaterial({ color: 0x120c08 }));
/** An open front door over the painted shut one: the dark of the house, and the leaves turned out. */
export function doorway(w = 1, h = 2) {
  const o = new THREE.Group(),
    two = w > 1.4,
    l = two ? w / 2 : w,
    hole = new THREE.Mesh(new THREE.PlaneGeometry(w, h), night());
  hole.position.set(0, h / 2, 0.035);
  o.add(hole);
  for (const s of two ? [-1, 1] : [-1]) {
    const leaf = mesh(
      mergeGeometries([
        new THREE.BoxGeometry(l, h * 0.98, 0.045),
        ...[0.18, 0.5, 0.82].map((k) => new THREE.BoxGeometry(l * 0.9, 0.09, 0.075).translate(0, (k - 0.5) * h, 0)),
      ])!.translate((-s * l) / 2, h / 2, 0),
      mats().wood,
    );
    leaf.position.set((s * w) / 2, 0, 0.06);
    leaf.rotation.y = s * 1.85;
    o.add(leaf);
  }
  return o;
}
export const wall = () => mesh(wallGeo(), mats().plaster);
/** No house, no water and no steep ground at this point. */
const open = (g: Game, x: number, z: number) => {
  const f = freeSpot(g, x, z, 2.2);
  return f.x === x && f.z === z;
};
/** Stone walls beside the street round every place where a truck can stand: from one to the next a crouching man is covered. Kept for the search for cover. */
export function walls(m: Run) {
  if (m.data.walls) return m.data.walls as Spot[];
  const g = m.g,
    E = ends(m),
    out: Spot[] = (m.data.walls = []);
  for (const [i, s0] of [E.drum, E.water, E.hose].entries())
    for (const [j, d] of [-62, -44, -29, -14, 13, 27, 42].entries())
      for (const side of (i + j) % 2 ? [1, -1] : [-1, 1]) {
        let done = false;
        for (const r of [4.7, 5.6, 6.6]) {
          const p = place(m, s0 + d, side * r);
          if (s0 + d > line(m).len - 6 || !open(g, p.x, p.z) || out.some((q) => flat(p, q) < 9)) continue;
          const o = wall(),
            c = Math.cos(p.yaw),
            e = Math.sin(p.yaw),
            hy = [-1.4, 1.4].map((l) => g.world.heightAt(p.x + c * l, p.z - e * l));
          o.position.set(p.x, Math.min(...hy, p.y) - 0.04, p.z);
          o.rotation.set(0, p.yaw, Math.max(-0.2, Math.min(0.2, Math.atan2(hy[1] - hy[0], 2.8))));
          g.scene.add(o);
          g.engine.adopt(o);
          const k = g.physics.staticBox(p.x, p.y + 0.52, p.z, 1.68, 0.56, 0.26, p.yaw);
          m.after(() => {
            o.removeFromParent();
            g.physics.world.removeCollider(k, false);
          });
          out.push(p);
          done = true;
          break;
        }
        if (done) break;
      }
  return out;
}
/** Behind which wall he waits: near the guarded trucks, but not so near that they see him. `from`: metres down the road of what is guarded. */
export function hideout(m: Run, from: number[], near = 48, to: { x: number; z: number } | null = null): Spot {
  const L = line(m),
    W = walls(m),
    P = from.map((s) => L.at(s)),
    far = (q: Spot) => Math.min(...P.map((p) => flat(p, q))),
    most = (q: Spot) => Math.max(...P.map((p) => flat(p, q)));
  const w = [...W].filter((q) => far(q) >= near).sort((a, b) => most(a) - most(b))[0] ?? W[0],
    t = to ?? P.sort((a, b) => flat(a, w) - flat(b, w))[0] ?? L.at(0),
    a = Math.atan2(t.x - w.x, t.z - w.z),
    side = Math.cos(a - w.yaw) > 0 ? -1 : 1;
  const x = w.x + Math.sin(w.yaw) * 0.95 * side,
    z = w.z + Math.cos(w.yaw) * 0.95 * side;
  return { x, z, y: m.g.world.floorAt(x, z), yaw: a };
}
