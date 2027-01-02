import type * as THREE from 'three';
import { foe, KINDS } from '../../../../combat/foe';
import { enemy } from '../../../../actors/people';
import type { Person } from '../../../../actors/person';
import type { Soldier } from '../../../../combat/types';
import type { Run } from '../../../run';
import { generator, rack, sandbags } from '../../props';
import { THEM } from '../../words';
import { BAGS, CREW, NORTH, POST, POWER, RACK, type Bags, type P2 } from './place';
import { on, solid } from './stage';
/** The post at the north foot of the flyover: what stands there in every step, and its men, with or without guns. */
function put(m: Run, o: THREE.Object3D, at: P2, yaw = 0, up = 0) {
  const g = m.g;
  o.position.set(at[0], g.world.floorAt(...at) + up, at[1]);
  o.rotation.y = yaw;
  o.castShadow = o.receiveShadow = true;
  g.scene.add(o);
  g.engine.adopt(o);
  m.after(() => o.removeFromParent());
  return o;
}
function wall(m: Run, b: Bags) {
  const o = put(m, sandbags(b.n), b.at, b.yaw, -0.03);
  solid(m, b.at, o.position.y + 0.44, b.n * 0.25, 0.46, 0.2, b.yaw, 'earth');
}
/** Sandbags, rack and generator. Once for a try. */
export function post(m: Run) {
  if (m.data.post) return;
  m.data.post = true;
  for (const b of BAGS) wall(m, b);
  const r = put(m, rack(), RACK, 0.2);
  solid(m, RACK, r.position.y + 0.21, 0.65, 0.21, 0.25, 0.2, 'wood');
  const e = put(m, generator(), POWER, 1.3);
  solid(m, POWER, e.position.y + 0.35, 0.45, 0.35, 0.3, 1.3, 'metal');
}
/** Its men as people who only stand there: on the day she follows the convoy nobody fights. */
export function idlers(m: Run): Person[] {
  return CREW.map((c, i) => enemy(m, 'idle' + i, KINDS[c.kind].rank, i, on(m.g, c.at, NORTH), { name: THEM.one }) as unknown as Person);
}
/** Its men with their guns, looking up the street. */
export function crew(m: Run): Soldier[] {
  return CREW.map((c, i) => foe(m, c.kind, i, on(m.g, c.at, NORTH), { id: 'post' + i, name: THEM.one, squad: 'post', leader: i === 1, post: { x: POST[0], z: POST[1], r: c.kind === 'gunner' ? 4 : 30 } }));
}
/** Men of the post who come running to where the shots are. `from`: where they are first seen, if not at the post. */
export function help(m: Run, n: number, at: { x: number; z: number; y: number }, from?: { x: number; z: number; y: number; yaw: number }): Soldier[] {
  return CREW.slice(1, 1 + n).map((c, i) =>
    foe(m, c.kind, i + 4, from ? { ...from, x: from.x + i * 1.6 } : on(m.g, c.at, NORTH + Math.PI), { id: 'help' + i, name: THEM.one, squad: 'help', leader: i === 0, post: { x: at.x, z: at.z, r: 24 } }),
  );
}
