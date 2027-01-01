/** Khatam-un-Nabiyyin with its university, Haji Yaqub, Wazir Akbar Khan, the shrine of Abul Fazl, and four old houses of Murad Khani. Where they stand: plan.ts; sources over each shape. Holy ground: the doors stay shut. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { paint } from '../khishti/art';
import { look } from '../khishti/look';
import type { Lod, Mesh } from '../khishti/mesh';
import { KIT, PAINT } from './art';
import { AT, HOUSES, toWorld, type At } from './plan';
import { PARTS } from './parts';
/** Metres from the eye at which the next plainer form takes over: the mosques, the houses. */
const REACH = { far: [75, 320], near: [45, 170] };
interface Place {
  group: THREE.Group;
  forms: THREE.Mesh[];
  box: THREE.Box3;
  reach: number[];
  now: number;
}
export function create(g: Game): System {
  const places: Place[] = [],
    eye = new THREE.Vector3(),
    [mosque, court, university] = PARTS.khatam,
    list: [string, At, number[], (lod: Lod) => Mesh][] = [
      ['khatam', AT.khatam, REACH.far, mosque],
      ['khatam court', AT.khatam, REACH.far, court],
      ['university', AT.university, REACH.far, university],
      ...(['yaqub', 'wazir', 'fazl'] as const).map((n): [string, At, number[], (lod: Lod) => Mesh] => [n, AT[n], REACH.far, PARTS[n][0]]),
      ...HOUSES.map((h, i): [string, At, number[], (lod: Lod) => Mesh] => [`murad ${h.id}`, h.at, REACH.near, PARTS[`murad${i}`][0]]),
    ];
  return {
    name: 'mosques',
    async init() {
      const mat = look(await paint(PAINT), KIT);
      g.engine.adoptMaterial(mat);
      for (const [name, [x, y, z, yaw], reach, shape] of list) {
        const group = new THREE.Group(),
          forms: THREE.Mesh[] = [];
        group.name = name;
        group.position.set(x, y, z);
        group.rotation.y = yaw;
        for (const lod of [0, 1, 2] as Lod[]) {
          const m = new THREE.Mesh(shape(lod).geometry(), mat);
          m.name = `${name} ${lod}`;
          m.castShadow = m.receiveShadow = true;
          m.visible = lod === 2;
          group.add(m);
          forms.push(m);
          await new Promise((r) => setTimeout(r));
        }
        g.scene.add(group);
        g.engine.still(group);
        g.physics.trimesh(forms[2]);
        forms[0].geometry.computeBoundingBox();
        places.push({ group, forms, box: forms[0].geometry.boundingBox!, reach, now: 2 });
      }
      const spot = (name: string, at: At, x: number, z: number, yaw: number) => g.world.setAnchor(name, ...toWorld(at, x, z), at[3] + yaw);
      spot('khatam_gate', AT.khatam, 73, 0, -Math.PI / 2);
      spot('khatam_place', AT.khatam, -46, 36, 2.2);
      spot('yaqub_front', AT.yaqub, -17, 0, Math.PI / 2);
      spot('wazir_gate', AT.wazir, 0, 30, Math.PI);
      spot('fazl_front', AT.fazl, 22, 2.6, -Math.PI / 2);
      spot('murad_lane', HOUSES[0].at, -4, 8.5, Math.PI);
      spot('murad_court', HOUSES[0].at, 4, -8.2, -Math.PI / 2);
    },
    update() {
      for (const p of places) {
        const d = p.box.distanceToPoint(eye.copy(g.camera.position).sub(p.group.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -p.group.rotation.y)),
          /* it changes back a little later than it came */ slack = (i: number) => p.reach[i] * (p.now > i ? 0.94 : 1),
          l = d < slack(0) ? 0 : d < slack(1) ? 1 : 2;
        if (l === p.now) continue;
        p.now = l;
        p.forms.forEach((m, i) => (m.visible = i === l));
      }
    },
  };
}
