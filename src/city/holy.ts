/** Holy ground: mosques, shrines, graves. The hero never gets in: their gates and walls are shut, and this makes sure of it. No enemy stands there, and nothing and nobody there comes to harm. A city marks its places with `holy` in its hand-built outlines (world/valley/byhand.ts); Bamyan's come from its map, without the shut walls. */
import * as THREE from 'three';
import { G, groups } from '../core/physics';
import type { Game, System } from '../core/types';
import { edge, inside, off } from '../world/valley/byhand';
import { here } from './index';
interface Ground {
  p: number[];
  /** so many metres round the outline belong to it; below zero: it begins so far inside */ r: number;
  box: [x0: number, z0: number, x1: number, z1: number];
}
/** Bamyan: the yard round a mosque, in metres, and the shrines as x, z, radius: Yakhsoz with its grove, the old tomb, the shrine at Band-e Haibat. */
const YARD = 5,
  SHRINES = [[-569, -585, 22], [-692, -639, 9], [851.4, 18723.6, 14]];
const ground = (p: number[], r: number): Ground => {
  const X = p.filter((_, i) => !(i & 1)),
    Z = p.filter((_, i) => i & 1);
  return { p, r, box: [Math.min(...X) - r, Math.min(...Z) - r, Math.max(...X) + r, Math.max(...Z) + r] };
};
const closed = () => (here?.byhand ?? []).filter((o) => o.holy !== undefined);
let made: Ground[] | null = null;
const grounds = (g: Game) =>
  (made ??= here.core
    ? [...g.world.buildings.filter((b) => b.k === 'mosque').map((b) => ground(b.p, YARD)), ...SHRINES.map(([x, z, r]) => ground([x, z], r))]
    : closed().map((o) => ground(o.p, -Math.max(0, o.holy!))));
/** Is this spot on holy ground? In Bamyan only while no mission runs: their fights are laid out without it. */
export function holy(g: Game, p: { x: number; z: number }) {
  if (!here || (here.core && g.missions?.active)) return false;
  for (const { p: l, r, box } of grounds(g)) if (p.x > box[0] && p.x < box[2] && p.z > box[1] && p.z < box[3] && (r > 0 ? off(l, p.x, p.z) < r : inside(l, p.x, p.z) && edge(l, p.x, p.z) >= -r)) return true;
  return false;
}
/** The nearest spot outside under the open sky, a few steps from the edge; the spot itself when it is not holy. */
export function beside(g: Game, p: { x: number; z: number }) {
  if (!holy(g, p)) return { x: p.x, z: p.z };
  const open = (x: number, z: number) => {
    const y = g.world.floorAt(x, z),
      h = g.physics.raycast(new THREE.Vector3(x, y + 60, z), new THREE.Vector3(0, -1, 0), 70);
    return !h || Math.abs(h.point.y - y) < 0.5;
  };
  for (let r = 2; r < 400; r += 2)
    for (let a = 0; a < 24; a++) {
      const s = Math.sin((a * Math.PI) / 12),
        c = Math.cos((a * Math.PI) / 12),
        at = (m: number): [number, number] => [p.x + s * (r + m), p.z + c * (r + m)];
      if ([0, 1.5, 3].some((m) => holy(g, { x: at(m)[0], z: at(m)[1] })) || ![2, 3, 4].every((m) => open(...at(m)))) continue;
      return { x: at(3)[0], z: at(3)[1] };
    }
  return { x: p.x, z: p.z };
}
/** Does a climb end behind such a wall, or on it? */
export const barred = (p: { x: number; z: number }) => closed().some((o) => Math.abs(o.p[0] - p.x) < 400 && Math.abs(o.p[1] - p.z) < 400 && off(o.p, p.x, p.z) < 0.9);
/** Metres of one piece of the line that nobody crosses, and half its thickness. */
const PIECE = 24,
  THIN = 0.1;
/** Along each such wall stands a line that only the hero and cars feel, far up: whoever jumps down from a roof or a truck slides off it outside. Shots and the view pass. */
export function shut(g: Game): System {
  let wait = 0;
  return {
    name: 'shut holy places',
    init() {
      for (const { p, holy: d = 0 } of closed()) {
        let turn = 0;
        for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) turn += p[b] * p[a + 1] - p[a] * p[b + 1];
        for (let b = 0; b < p.length; b += 2) {
          const a = (b + 2) % p.length,
            L = Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1]);
          if (L < 0.01) continue;
          const u = (p[a] - p[b]) / L,
            w = (p[a + 1] - p[b + 1]) / L,
            s = d * Math.sign(turn),
            n = Math.ceil(L / PIECE);
          for (let i = 0; i < n; i++) {
            const t = (L * (i + 0.5)) / n,
              x = p[b] + u * t - w * s,
              z = p[b + 1] + w * t + u * s;
            g.physics.stream(x, z, L / n / 2, () => g.physics.boxDesc(x, 150, z, L / n / 2 + THIN, 400, THIN, Math.atan2(-w, u)).setFriction(0).setCollisionGroups(groups(G.FACE, G.PLAYER | G.VEHICLE)));
          }
        }
      }
    },
    /** An old saved game may have left him in there: then he stands outside. */ update(dt) {
      if (here.core || (wait -= dt) > 0) return;
      wait = 0.5;
      const P = g.player;
      if (!P || P.state === 'scripted' || !holy(g, P.position)) return;
      const { x, z } = beside(g, P.position);
      if (P.vehicle) (P.vehicle as unknown as { place(x: number, z: number, yaw: number): void }).place(x, z, P.vehicle.yaw);
      else P.teleport(x, z, Math.atan2(x - P.position.x, z - P.position.z));
    },
  };
}
