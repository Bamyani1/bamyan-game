/** Kabul University and the Polytechnic: shut buildings, benches, lamps and students. Sources and guesses: plan.ts. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { sight } from '../../../brick/sight';
import type { V } from '../../../brick/mesh';
import { Mesh, type Lod } from '../khishti/mesh';
import { METRES } from '../zarnegar/art';
import { bench, lamp } from '../zarnegar/park';
import { skin } from '../zarnegar/skin';
import { TOMB } from './house';
import { SITES } from './plan';
import * as POLY from './polytechnic';
import { students } from './students';
import * as UNI from './university';
const CELL = 130,
  REACH = [16, 110, 320];
const railing = TOMB.ring.flatMap((_, i, r) =>
  i % 2 ? [] : [[[r[i], TOMB.y - 2, r[i + 1]], [r[(i + 2) % 8], TOMB.y - 2, r[(i + 3) % 8]], TOMB.fence + 2] as [V, V, number]],
);
export function create(g: Game): System {
  const S = [
      sight(g, {
        id: 'university',
        blocks: UNI.BLOCKS,
        mid: UNI.MID,
        rails: railing,
        spots: { university_library: [372, 678, 26, Math.PI], university_avenue: [330, 757, 27, -1.5], university_faculties: [222, 975, 27, Math.PI] },
      }),
      sight(g, { id: 'polytechnic', blocks: POLY.BLOCKS, mid: POLY.MID, spots: { polytechnic: [-1004, -1160, 38, 1.5] } }),
    ],
    sitting = students(
      g,
      SITES.flatMap((s) => [...s.bench.map(([x, z, a, y]) => ({ x, z, a, y })), ...s.sit.map(([x, z, y]) => ({ x, z, y }))]),
    ),
    group = new THREE.Group(),
    parts: { x: number; y: number; z: number; now: number; m: THREE.Mesh[] }[] = [];
  group.name = 'campus things';
  return {
    name: 'campus',
    async init() {
      const mat = await skin(),
        cells = new Map<string, [number[][], number[][]]>();
      g.engine.adoptMaterial(mat);
      for (const s of SITES)
        for (const [i, l] of [s.bench, s.lamp].entries())
          for (const q of l) {
            const k = `${Math.floor(q[0] / CELL)} ${Math.floor(q[1] / CELL)}`;
            (cells.get(k) ?? cells.set(k, [[], []]).get(k)!)[i].push(q);
          }
      for (const [b, l] of cells.values()) {
        const [x, z, , y] = [...b, ...l][0];
        parts.push({
          x: (Math.floor(x / CELL) + 0.5) * CELL,
          y,
          z: (Math.floor(z / CELL) + 0.5) * CELL,
          now: -1,
          m: ([0, 1, 2] as Lod[]).map((lod) => {
            const q = new Mesh(lod, METRES);
            for (const e of b) bench(q, lod, e[0] - x, e[3] - y, e[1] - z, e[2]);
            for (const e of l) lamp(q, lod, e[0] - x, e[3] - y, e[1] - z);
            const m = new THREE.Mesh(q.geometry(), mat);
            m.name = `campus things ${lod}`;
            m.position.set(x, y, z);
            m.castShadow = m.receiveShadow = true;
            m.visible = false;
            group.add(m);
            return m;
          }),
        });
        for (const [X, Z, a, Y] of b) g.physics.stream(X, Z, 1, () => g.physics.boxDesc(X, Y + 0.22, Z, 0.85, 0.24, 0.22, a));
        for (const [X, Z, , Y] of l) g.physics.stream(X, Z, 1, () => g.physics.boxDesc(X, Y + 1.5, Z, 0.1, 1.7, 0.1, 0));
      }
      g.scene.add(group);
      g.engine.still(group);
      await Promise.all(S.map((s) => s.init?.()));
    },
    update(dt) {
      for (const s of S) s.update?.(dt);
      sitting(dt);
      const c = g.camera.position;
      for (const p of parts) {
        const d = Math.hypot(Math.max(0, Math.abs(c.x - p.x) - CELL / 2), Math.max(0, Math.abs(c.z - p.z) - CELL / 2), Math.max(0, c.y - p.y - 15)),
          l = REACH.filter((r) => d > r).length;
        if (l === p.now) continue;
        p.now = l;
        p.m.forEach((m, k) => (m.visible = k === l));
      }
    },
  };
}
