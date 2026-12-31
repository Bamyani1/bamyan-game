/** The Sakhi shrine with its terraces at the foot of Koh-e Asmai. Sources and measures: plan.ts. Holy ground with graves round it: no fight and no damage belong here, its doors stay shut, and no words, flags or banners are drawn. */
import * as THREE from 'three';
import type { Game, System } from '../../../../core/types';
import { pigeons, type V3 } from '../../../pigeons';
import { look } from '../khishti/look';
import type { Lod } from '../khishti/mesh';
import { inside } from '../../../../world/valley/byhand';
import { ART, pictures, ROUGH } from './art';
import { AT, DEEP, FLOOR, ground, HALF, HALL, PEN, PORTAL, RING } from './plan';
import { shrine } from './shape';
import { yard } from './yard';
/** Metres from the eye at which the next plainer form takes over. */
const REACH = [70, 300];
export const PARTS: ((lod: Lod) => ReturnType<typeof shrine>)[] = [shrine, yard];
export const material = async () => look(await pictures(), { name: 'sakhi', rough: ROUGH, glass: [ART.WINDOW, ART.PANE], smooth: ART.DOME });
const EDGE = RING.flatMap((q) => [q.x, q.z]);
/** Height one stands on in the city's metres, null outside. */
function floor(x: number, z: number) {
  if (!inside(EDGE, x, z)) return null;
  if (x > HALL.x0 && x < HALL.x1 && z > HALL.z0 && z < HALL.z1) return null;
  const u = x - AT.x,
    v = z - AT.z,
    P = PORTAL.x - 0.22,
    n = 7 * 0.34;
  if (u > -0.22 && u < DEEP + 0.22 && Math.abs(v) < HALF + 0.22) return AT.y + FLOOR;
  if (u > P && u <= 0 && Math.abs(v) < PORTAL.z + 0.22) return AT.y + FLOOR;
  if (u > P - n && u <= P && Math.abs(v) < PORTAL.z) return Math.max(ground(x, z), AT.y - 0.35 + ((u - P + n) / n) * (FLOOR + 0.35));
  return ground(x, z);
}
function birds(g: Game) {
  const c = [(PEN.x0 + PEN.x1) / 2, (PEN.z0 + PEN.z1) / 2],
    at = (x: number, y: number, z: number): V3 => [x, y, z],
    spots: V3[] = [];
  /* edge of the hall's roof and of the shrine's front */ for (let i = 0; i < 40; i++) {
    const t = (i + 0.5 + 0.4 * Math.sin(i * 12.9)) / 40;
    if (i % 5 < 3) spots.push(at(HALL.x0 - 0.2, HALL.y + HALL.top, HALL.z0 + t * 30));
    else spots.push(at(AT.x + 0.1, AT.y + 8.4, AT.z + 6.4 + t * 6.5));
  }
  return pigeons(
    g,
    [
      { kind: 'walk', at: at(c[0], ground(c[0], c[1]), c[1]), r: 5.2, n: 280, ground },
      { kind: 'walk', at: at(1320, ground(1320, 486), 486), r: 3.2, n: 22, ground },
      { kind: 'sit', at: at(HALL.x0, HALL.y + HALL.top, 485), r: 12, n: spots.length, spots },
      { kind: 'fly', at: at(1322, HALL.y + 13, 455), r: 21, n: 24 },
    ],
    0.08,
  );
}
export function create(g: Game): System {
  const group = new THREE.Group(),
    forms: THREE.Mesh[][] = [];
  let flock: ReturnType<typeof pigeons> | null = null;
  const now = [-1, -1];
  group.name = 'sakhi';
  group.position.set(AT.x, AT.y, AT.z);
  return {
    name: 'sakhi',
    async init() {
      const mat = await material();
      g.engine.adoptMaterial(mat);
      for (const lod of [0, 1, 2] as Lod[])
        for (const [i, f] of PARTS.entries()) {
          const m = new THREE.Mesh(f(lod).geometry(), mat);
          m.name = `sakhi ${f.name} ${lod}`;
          m.castShadow = m.receiveShadow = true;
          m.visible = false;
          (forms[i] ??= []).push(m);
          group.add(m);
          await new Promise((r) => setTimeout(r));
        }
      g.scene.add(group);
      g.engine.still(group);
      for (const f of forms) g.physics.trimesh(f[2]);
      g.world.floors.push((x, z) => (Math.abs(x - 1340) < 90 && Math.abs(z - 440) < 75 ? floor(x, z) : null));
      flock = birds(g);
      g.scene.add(flock.group);
      const spot = (name: string, x: number, z: number, yaw: number) => g.world.setAnchor(name, x, z, yaw, floor(x, z) ?? undefined);
      spot('sakhi_gate', 1306, 424.6, Math.PI / 2);
      spot('sakhi_court', 1344.5, 434, Math.PI / 2);
      spot('sakhi_yard', 1309, 460, Math.PI / 2);
    },
    update() {
      flock?.update();
      const c = g.camera.position,
        gap = (v: number, a: number, b: number) => Math.max(0, a - v, v - b);
      [
        Math.hypot(gap(c.x, AT.x - 3, AT.x + DEEP), gap(c.y, AT.y, AT.y + 18), gap(c.z, AT.z - HALF, AT.z + HALF)),
        Math.hypot(gap(c.x, 1258, 1375), gap(c.y, 26, 45), gap(c.z, 380, 505)),
      ].forEach((d, i) => {
        /* it changes back a little later than it came */ const far = (k: number) => d > REACH[k] * (now[i] > k ? 0.94 : 1),
          l = far(1) ? 2 : far(0) ? 1 : 0;
        if (l === now[i]) return;
        now[i] = l;
        forms[i].forEach((m, k) => (m.visible = k === l));
      });
    },
  };
}
