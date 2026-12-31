/** Pul-e Khishti mosque with its court on the bank of the Kabul river. Sources and measures: plan.ts. Holy ground: no fight or damage belongs here. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { pines } from '../../../pine';
import { paint } from './art';
import { look } from './look';
import type { Lod } from './mesh';
import { ARCADE, AT, COURT, DOOR, toOwn, toWorld, YAW } from './plan';
import { corner, court, mosque } from './shape';
import { inside } from '../../../../world/valley/byhand';
/** Metres from the eye at which the next plainer form takes over. */
const REACH = [75, 330];
/** Pines stand behind the wall along the streets, as in the photographs; none before the gate. */
function rows() {
  const out: [number, number, number, number][] = [];
  let left = 3,
    n = 0;
  for (let i = ARCADE[0] - 1; i < ARCADE[1] - 1; i++) {
    const a = corner(i),
      b = corner(i + 1),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    let s = left;
    for (; s < l; s += 6.4 + ((n * 37) % 10) / 6) {
      n++;
      const deep = 2.6 + ((n * 53) % 10) / 9,
        /* clockwise on the map: the court lies to the right */ x = a[0] + u[0] * s - u[1] * deep,
        z = a[1] + u[1] * s + u[0] * deep;
      if (Math.abs(z - DOOR.z) < 6 && x > 55) continue;
      const [X, Z] = toWorld(x, z);
      out.push([X, AT.y - 0.05, Z, 8.5 + ((n * 71) % 10) * 0.42]);
    }
    left = s - l;
  }
  return out;
}
export function create(g: Game): System {
  const group = new THREE.Group(),
    eye = new THREE.Vector3(),
    forms: THREE.Mesh[][] = [];
  let trees: ReturnType<typeof pines> | null = null,
    now = -1;
  group.name = 'khishti';
  group.position.set(AT.x, AT.y, AT.z);
  group.rotation.y = YAW;
  return {
    name: 'khishti',
    async init() {
      const mat = look(await paint());
      g.engine.adoptMaterial(mat);
      for (const lod of [0, 1, 2] as Lod[]) {
        forms.push(
          [mosque, court].map((f) => {
            const m = new THREE.Mesh(f(lod).geometry(), mat);
            m.name = `khishti ${f.name}`;
            m.castShadow = m.receiveShadow = true;
            group.add(m);
            return m;
          }),
        );
        await new Promise((r) => setTimeout(r));
      }
      g.scene.add(group);
      g.engine.still(group);
      for (const m of forms[2]) g.physics.trimesh(m);
      trees = pines(g, rows());
      g.scene.add(trees.group);
      g.world.floors.push((x, z) => (Math.abs(x - AT.x) < 130 && Math.abs(z - AT.z) < 130 && inside(COURT, ...toOwn(x, z)) ? AT.y : null));
      const [x, z] = toWorld(58, DOOR.z);
      g.world.setAnchor('khishti_court', x, z, YAW - Math.PI / 2, AT.y);
    },
    update() {
      if (!trees) return;
      trees.update();
      const c = g.camera.position,
        [x, z] = toOwn(c.x, c.z);
      eye.set(Math.max(0, x - 64, -14 - x), Math.max(0, c.y - AT.y - 27), Math.max(0, z - 95, -28 - z));
      const d = eye.length(),
        /* it changes back a little later than it came */ slack = (i: number) => REACH[i] * (now > i ? 0.94 : 1),
        l = d < slack(0) ? 0 : d < slack(1) ? 1 : 2;
      if (l === now) return;
      now = l;
      forms.forEach((f, i) => f.forEach((m) => (m.visible = i === l)));
    },
  };
}
