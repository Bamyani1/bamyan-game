/** Benches and lamps of a site, in squares of 130 m and three levels, with people on the benches and on the grass if `people`. */
import * as THREE from "three";
import type { Game, System } from "../../../../core/types";
import { Mesh, type Lod } from "../khishti/mesh";
import { METRES } from "../zarnegar/art";
import { bench, lamp } from "../zarnegar/park";
import { skin } from "../zarnegar/skin";
import type { Site } from "./site";
import { students } from "./students";
const CELL = 130,
  REACH = [16, 110, 320];
export function things(
  g: Game,
  name: string,
  sites: Site[],
  people = true,
): System {
  const sitting = students(
      g,
      sites.flatMap((s) => [
        ...(people ? s.bench.map(([x, z, a, y]) => ({ x, z, a, y })) : []),
        ...(people ? s.sit.map(([x, z, y]) => ({ x, z, y })) : []),
        ...(s.wait ?? []).map(([x, z, a]) => ({ x, z, a, y: 0, who: s.who })),
      ]),
    ),
    group = new THREE.Group(),
    parts: { x: number; y: number; z: number; now: number; m: THREE.Mesh[] }[] =
      [];
  group.name = `${name} things`;
  return {
    name: group.name,
    async init() {
      const mat = await skin(),
        cells = new Map<string, [number[][], number[][]]>();
      g.engine.adoptMaterial(mat);
      for (const s of sites)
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
            for (const e of b)
              bench(q, lod, e[0] - x, e[3] - y, e[1] - z, e[2]);
            for (const e of l) lamp(q, lod, e[0] - x, e[3] - y, e[1] - z);
            const m = new THREE.Mesh(q.geometry(), mat);
            m.name = `${group.name} ${lod}`;
            m.position.set(x, y, z);
            m.castShadow = m.receiveShadow = true;
            m.visible = false;
            group.add(m);
            return m;
          }),
        });
        for (const [X, Z, a, Y] of b)
          g.physics.stream(X, Z, 1, () =>
            g.physics.boxDesc(X, Y + 0.22, Z, 0.85, 0.24, 0.22, a),
          );
        for (const [X, Z, , Y] of l)
          g.physics.stream(X, Z, 1, () =>
            g.physics.boxDesc(X, Y + 1.5, Z, 0.1, 1.7, 0.1, 0),
          );
      }
      g.scene.add(group);
      g.engine.still(group);
    },
    update(dt) {
      sitting(dt);
      const c = g.camera.position;
      for (const p of parts) {
        const d = Math.hypot(
            Math.max(0, Math.abs(c.x - p.x) - CELL / 2),
            Math.max(0, Math.abs(c.z - p.z) - CELL / 2),
            Math.max(0, c.y - p.y - 15),
          ),
          l = REACH.filter((r) => d > r).length;
        if (l === p.now) continue;
        p.now = l;
        p.m.forEach((m, k) => (m.visible = k === l));
      }
    },
  };
}
