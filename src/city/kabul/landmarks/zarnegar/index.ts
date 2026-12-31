/** Zarnegar park and the mausoleum in it. Sources, measures and guesses: plan.ts. The park is open; the mausoleum is shut, and no fight or damage belongs there. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { off } from '../../../../world/valley/byhand';
import { pines } from '../../../pine';
import { shrubs } from '../../../shrub';
import { paint } from '../khishti/art';
import { look } from '../khishti/look';
import type { Lod, Mesh } from '../khishti/mesh';
import { KIT, PAINT } from './art';
import { basin, BAYS, fence, pavers, PAVING, solid, things } from './park';
import { AT, court, ground, HALL, PINES, POND, SHRUBS, toOwn, toWorld, WALLS, YAW } from './plan';
import { tomb } from './shape';
/** One piece with forms of its own: metres to it from a place, metres at which the plainer forms take over. */
interface Part {
  form: (lod: Lod) => Mesh;
  far: (x: number, z: number) => number;
  reach: [number, number];
}
const line =
  (side: number) =>
  (x: number, z: number) =>
    Math.min(...BAYS[side].filter((_, i) => i % 4 === 0).map(({ p }) => Math.hypot(p[0] - x, p[1] - z)));
export const PARTS: Part[] = [
  { form: tomb, far: (x, z) => off(WALLS, x, z), reach: [60, 240] },
  { form: pavers, far: (x, z) => Math.max(0, off(WALLS, x, z) - 8), reach: [30, 110] },
  { form: basin, far: (x, z) => Math.max(0, Math.hypot(x - POND.x, z - POND.z) - 20), reach: [50, 180] },
  { form: things, far: (x, z) => Math.max(0, Math.hypot(x - 4070, z - 310) - 110), reach: [12, 160] },
  ...BAYS.map((_, i): Part => ({ form: fence(i), far: line(i), reach: [38, 170] })),
];
/** The steps under the two tin roofs and before the closed arches: height over the ground round the mausoleum. */
function floor(x: number, z: number) {
  const a = Math.abs(x),
    d = Math.abs(z) - HALL.z,
    w = -x - HALL.x;
  if (d > 0 && a < 2.4 && d < 3.05) return a < 2.1 && d < 2.7 ? 0.5 : 0.25;
  if (w > 0 && Math.abs(z) < 3.5 && w < 1.15) return Math.abs(z) < 3.2 && w < 0.8 ? 0.48 : 0.24;
  return null;
}
export function create(g: Game): System {
  const group = new THREE.Group(),
    forms: THREE.Mesh[][] = [],
    now = PARTS.map(() => -1);
  let trees: ReturnType<typeof pines> | null = null,
    green: ReturnType<typeof shrubs> | null = null;
  /* nothing grows in the basin */ g.world.clear.push([POND.x, POND.z, POND.r]);
  group.name = 'zarnegar';
  group.position.set(AT.x, AT.y, AT.z);
  return {
    name: 'zarnegar',
    async init() {
      const mat = look(await paint(PAINT), KIT);
      g.engine.adoptMaterial(mat);
      for (const [i, { form }] of PARTS.entries()) {
        forms.push(
          ([0, 1, 2] as Lod[]).map((lod) => {
            const m = new THREE.Mesh(form(lod).geometry(), mat);
            m.name = `zarnegar ${form.name} ${lod}`;
            m.castShadow = form !== pavers;
            m.receiveShadow = true;
            m.visible = false;
            if (!i) m.rotation.y = YAW;
            group.add(m);
            return m;
          }),
        );
        await new Promise((r) => setTimeout(r));
      }
      const hard = new THREE.Mesh(solid().geometry(), mat);
      group.add(hard);
      g.scene.add(group);
      g.engine.still(group);
      for (const m of [forms[0][2], hard]) g.physics.trimesh(m);
      hard.removeFromParent();
      trees = pines(g, PINES);
      green = shrubs(g, SHRUBS.map(([x, y, z, h]) => [x, y, z, h, 'bush']));
      g.scene.add(trees.group, green.group);
      g.world.floors.push((x, z, y) => {
        if (Math.abs(x - AT.x) > 20 || Math.abs(z - AT.z) > 20) return null;
        const h = floor(...toOwn(x, z)) ?? (court(x, z) > 1.2 ? PAVING : null);
        return h === null || AT.y + h > y + 1.3 ? null : AT.y + h;
      });
      const spot = (name: string, x: number, z: number, yaw: number) => g.world.setAnchor(name, x, z, yaw, ground(x, z));
      spot('zarnegar_tomb', ...toWorld(-4, 24), YAW + Math.PI);
      spot('zarnegar_gate', 4157, 264.5, -2.2);
      spot('zarnegar_park', 4050, 342, 0.9);
    },
    update() {
      if (!trees) return;
      trees.update();
      green?.update();
      const c = g.camera.position,
        up = Math.max(0, c.y - AT.y - 15);
      PARTS.forEach(({ far, reach }, i) => {
        /* it changes back a little later than it came */ const d = Math.hypot(far(c.x, c.z), up),
          past = (k: 0 | 1) => d > reach[k] * (now[i] > k ? 0.94 : 1),
          l = past(1) ? 2 : past(0) ? 1 : 0;
        if (l === now[i]) return;
        now[i] = l;
        forms[i].forEach((m, k) => (m.visible = k === l));
      });
    },
  };
}
