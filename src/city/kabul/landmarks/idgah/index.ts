/** Id Gah mosque with its terrace and park. Sources and measures: plan.ts. Holy ground: no fight or damage belongs here, and its doors stay shut. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { pines } from '../../../pine';
import { paint } from '../khishti/art';
import { look } from '../khishti/look';
import type { Lod } from '../khishti/mesh';
import { KIT, PAINT } from './art';
import { AT, BACK, END, GATE, LAWN, STEPS, TERRACE, toOwn, toWorld, YAW } from './plan';
import { mosque, park } from './shape';
/** Metres from the eye at which the next plainer form takes over. */
const REACH = [70, 300];
/** The dark trees at the foot of the terrace in the picture of 2022: x, z, height (a guess by the size of their crowns). */
const TREES = [[14.5, -107, 8], [15, -78, 7.5], [14.8, -47, 7], [15.5, -26, 8.5], [15.8, -19.5, 8], [15.6, 17, 10], [16.2, 21.5, 9], [14.8, 60, 7.5], [14.6, 81, 7]];
/** The height one stands on, over the terrace. */
function floor(x: number, z: number) {
  if (Math.abs(z) > TERRACE.z || x < BACK) return null;
  if (x <= TERRACE.x) return 0;
  const step = Math.ceil((x - TERRACE.x) / STEPS.deep);
  return Math.abs(z) < STEPS.z && step < STEPS.n ? (LAWN / STEPS.n) * step : null;
}
export function create(g: Game): System {
  const group = new THREE.Group(),
    eye = new THREE.Vector3(),
    forms: THREE.Mesh[][] = [];
  let trees: ReturnType<typeof pines> | null = null,
    now = -1;
  group.name = 'idgah';
  group.position.set(AT.x, AT.y, AT.z);
  group.rotation.y = YAW;
  return {
    name: 'idgah',
    async init() {
      const mat = look(await paint(PAINT), KIT);
      g.engine.adoptMaterial(mat);
      for (const lod of [0, 1, 2] as Lod[]) {
        forms.push(
          [mosque, park].map((f) => {
            const m = new THREE.Mesh(f(lod).geometry(), mat);
            m.name = `idgah ${f.name}`;
            m.castShadow = f === mosque;
            m.receiveShadow = true;
            group.add(m);
            return m;
          }),
        );
        await new Promise((r) => setTimeout(r));
      }
      g.scene.add(group);
      g.engine.still(group);
      for (const m of forms[2]) g.physics.trimesh(m);
      trees = pines(
        g,
        TREES.map(([x, z, h]) => {
          const [X, Z] = toWorld(x, z);
          return [X, AT.y + LAWN - 0.05, Z, h];
        }),
      );
      g.scene.add(trees.group);
      g.world.floors.push((x, z, y) => {
        if (Math.abs(x - AT.x) > 130 || Math.abs(z - AT.z) > 130) return null;
        const h = floor(...toOwn(x, z));
        return h === null || AT.y + h > y + 1.3 ? null : AT.y + h;
      });
      const spot = (name: string, x: number, z: number, yaw: number) => g.world.setAnchor(name, ...toWorld(x, z), YAW + yaw, AT.y + (floor(x, z) ?? LAWN));
      spot('idgah_gate', 8, 0, -Math.PI / 2);
      spot('idgah_park', 36, 0, -Math.PI / 2);
    },
    update() {
      if (!trees) return;
      trees.update();
      const c = g.camera.position,
        [x, z] = toOwn(c.x, c.z);
      eye.set(Math.max(0, x - GATE.x, BACK - x), Math.max(0, c.y - AT.y - 12), Math.max(0, Math.abs(z) - END));
      const d = eye.length(),
        /* it changes back a little later than it came */ slack = (i: number) => REACH[i] * (now > i ? 0.94 : 1),
        l = d < slack(0) ? 0 : d < slack(1) ? 1 : 2;
      if (l === now) return;
      now = l;
      forms.forEach((f, i) => f.forEach((m) => (m.visible = i === l)));
    },
  };
}
