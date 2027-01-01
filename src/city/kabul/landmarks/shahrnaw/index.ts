/** Benches and lamps of Shahr-e Naw Park; its ground, paths and trees are laid while the tiles are read. Sources and guesses: plan.ts. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { Mesh, type Lod } from '../khishti/mesh';
import { METRES } from '../zarnegar/art';
import { bench, lamp } from '../zarnegar/park';
import { skin } from '../zarnegar/skin';
import { BENCHES, ground, LAMPS } from './plan';
const AT = { x: 3390, y: 6.5, z: -1060 },
  CELL = 130,
  REACH = [16, 110];
type Spot = [number, number, number];
const draw = (benches: Spot[], lamps: Spot[], lod: Lod) => {
  const m = new Mesh(lod, METRES);
  for (const [x, z, a] of benches) bench(m, lod, x - AT.x, ground(x, z) - AT.y, z - AT.z, a);
  if (lod < 2) for (const [x, z] of lamps) lamp(m, lod, x - AT.x, ground(x, z) - AT.y, z - AT.z);
  return m.geometry();
};
export function create(g: Game): System {
  const group = new THREE.Group(),
    parts: { x: number; z: number; now: number; m: THREE.Mesh[] }[] = [];
  group.name = 'shahrnaw';
  group.position.set(AT.x, AT.y, AT.z);
  return {
    name: 'shahrnaw',
    async init() {
      const mat = await skin(),
        cells = new Map<string, [Spot[], Spot[]]>();
      g.engine.adoptMaterial(mat);
      for (const [i, l] of [BENCHES, LAMPS].entries())
        for (const s of l) {
          const k = `${Math.floor(s[0] / CELL)} ${Math.floor(s[1] / CELL)}`;
          (cells.get(k) ?? cells.set(k, [[], []]).get(k)!)[i].push(s);
        }
      for (const [b, l] of cells.values()) {
        const all = [...b, ...l];
        parts.push({
          x: all.reduce((s, p) => s + p[0], 0) / all.length,
          z: all.reduce((s, p) => s + p[1], 0) / all.length,
          now: -1,
          m: ([0, 1, 2] as Lod[]).map((lod) => {
            const m = new THREE.Mesh(draw(b, l, lod), mat);
            m.name = `shahrnaw ${lod}`;
            m.castShadow = m.receiveShadow = true;
            m.visible = false;
            group.add(m);
            return m;
          }),
        });
      }
      g.scene.add(group);
      g.engine.still(group);
      for (const [x, z, a] of BENCHES) g.physics.stream(x, z, 1, () => g.physics.boxDesc(x, ground(x, z) + 0.22, z, 0.85, 0.24, 0.22, a));
      g.world.setAnchor('shahrnaw_park', 3397, -1000, 0.6, ground(3397, -1000));
      g.world.setAnchor('shahrnaw_open', 3545, -1160, 0.9, ground(3545, -1160));
    },
    update() {
      const c = g.camera.position;
      for (const p of parts) {
        const d = Math.hypot(Math.max(0, Math.abs(c.x - p.x) - CELL / 2), Math.max(0, Math.abs(c.z - p.z) - CELL / 2), Math.max(0, c.y - AT.y - 15)),
          l = d > 320 ? 3 : d > REACH[1] ? 2 : d > REACH[0] ? 1 : 0;
        if (l === p.now) continue;
        p.now = l;
        p.m.forEach((m, k) => (m.visible = k === l));
      }
    },
  };
}
