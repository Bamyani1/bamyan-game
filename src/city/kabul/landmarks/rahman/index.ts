/** Abdul Rahman mosque with its courts and grounds. Sources and measures: plan.ts. Holy ground: no fight or damage belongs here, and its doors stay shut. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { pines } from '../../../pine';
import { paint } from '../khishti/art';
import { look } from '../khishti/look';
import { Mesh, type Lod } from '../khishti/mesh';
import { ART, KIT, METRES, PAINT } from './art';
import { AT, BUSHES, FLOOR, GATE, PINES, RING, STAIR, toOwn, toWorld, WING, YAW } from './plan';
import { mosque, rail, yard } from './shape';
/** Metres from the eye at which the next plainer form takes over. */
const REACH = [70, 300];
/** The height one stands on, over its ground. */
function floor(x: number, z: number) {
  if (Math.abs(z) > STAIR.z || x < GATE.x1) return null;
  const step = Math.ceil((x - STAIR.x) / STAIR.deep);
  return step <= 0 ? FLOOR : step < STAIR.n ? FLOOR - (FLOOR / STAIR.n) * step : null;
}
/** Round clipped bushes: rough balls of the picture of leaves. */
function bushes(lod: Lod) {
  const m = new Mesh(lod, METRES);
  BUSHES.forEach(([x, z, h], i) => {
    const r = h * 0.42,
      n = [11, 8, 5][lod];
    m.turned(x, z, [r * 0.5, -0.1, r * 0.92, h * 0.2, r * (1 + (i % 3) * 0.04), h * 0.45, r * 0.86, h * 0.74, r * 0.45, h * 0.95, 0, h], n, ART.LEAF, { a0: i * 1.7 });
  });
  return m;
}
export function create(g: Game): System {
  const group = new THREE.Group(),
    eye = new THREE.Vector3(),
    forms: THREE.Mesh[][] = [];
  let trees: ReturnType<typeof pines> | null = null,
    now = -1;
  group.name = 'rahman';
  group.position.set(AT.x, AT.y, AT.z);
  group.rotation.y = YAW;
  return {
    name: 'rahman',
    async init() {
      const mat = look(await paint(PAINT), KIT);
      g.engine.adoptMaterial(mat);
      const put = (m: THREE.Mesh, name: string) => {
        m.name = `rahman ${name}`;
        m.receiveShadow = true;
        group.add(m);
        return m;
      };
      for (const lod of [0, 1, 2] as Lod[]) {
        forms.push(
          [mosque, yard, bushes].map((f) => {
            const m = put(new THREE.Mesh(f(lod).geometry(), mat), f.name);
            m.castShadow = f !== yard || lod === 0;
            return m;
          }),
        );
        await new Promise((r) => setTimeout(r));
      }
      const fence = put(new THREE.Mesh(rail().geometry(), mat), 'rail');
      fence.visible = false;
      g.scene.add(group);
      g.engine.still(group);
      for (const m of [forms[2][0], forms[2][1], fence]) g.physics.trimesh(m);
      fence.removeFromParent();
      trees = pines(
        g,
        PINES.map(([x, z, h]) => {
          const [X, Z] = toWorld(x, z);
          return [X, AT.y - 0.05, Z, h];
        }),
      );
      g.scene.add(trees.group);
      g.world.floors.push((x, z, y) => {
        if (Math.abs(x - AT.x) > 130 || Math.abs(z - AT.z) > 130) return null;
        const h = floor(...toOwn(x, z));
        return h === null || AT.y + h > y + 1.3 ? null : AT.y + h;
      });
      const spot = (name: string, x: number, z: number, yaw: number) => g.world.setAnchor(name, ...toWorld(x, z), YAW + yaw, AT.y + (floor(x, z) ?? 0));
      spot('rahman_gate', 100, 0, -Math.PI / 2);
      spot('rahman_street', -14, 3.5, Math.PI / 2);
    },
    update() {
      if (!trees) return;
      trees.update();
      const c = g.camera.position,
        [x, z] = toOwn(c.x, c.z);
      eye.set(Math.max(0, x - RING.x1, -x), Math.max(0, c.y - AT.y - 15), Math.max(0, Math.abs(z) - WING.z));
      const d = eye.length(),
        /* it changes back a little later than it came */ slack = (i: number) => REACH[i] * (now > i ? 0.94 : 1),
        l = d < slack(0) ? 0 : d < slack(1) ? 1 : 2;
      if (l === now) return;
      now = l;
      forms.forEach((f, i) => f.forEach((m) => (m.visible = i === l)));
    },
  };
}
