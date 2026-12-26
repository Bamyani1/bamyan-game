import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { Run } from '../../../run';
import { V } from '../../noise';
import { CART, CARPETS } from './place';
import { STREET_SAY } from './street_talk';
import { chat, near, on } from './night';
import { YardRadio } from './open_place';
const at = V(0, 0, 0);
/** One roll on his shoulder, held from below; the other one under his arm. */
function burden(r: Rig, up: THREE.Object3D | null, low: THREE.Object3D | null) {
  const [L, R] = r.palms;
  r.local('R_UpperArm', at);
  up?.position.set(at.x - 0.02, at.y + 0.07, at.z + 0.16);
  up?.rotation.set(0.1, -Math.PI / 2 + 0.12, 0);
  R.p.set(at.x - 0.03, at.y + 0.05, at.z + 0.42);
  R.f.set(0.3, 0.75, 0.5).normalize();
  R.n.set(0.2, 0.55, -0.8).normalize();
  r.local('L_UpperArm', at);
  low?.position.set(at.x + 0.09, at.y - 0.46, at.z + 0.1);
  low?.rotation.set(0.12, -Math.PI / 2, 0);
  L.p.set(at.x + 0.12, at.y - 0.5, at.z + 0.26);
  L.f.set(-0.35, -0.1, 0.9).normalize();
  L.n.set(-0.1, 1, 0.1).normalize();
  for (const q of [L, R]) {
    q.w = q.dir = 1;
    q.grip = 0.55;
  }
}
/** Somebody carries carpets out of a shop that isn't his. The owner of the next one shouts at him; he stops, looks, and runs all the same. */
export function thief(m: Run) {
  const g = m.g,
    { from, stop, way, owner } = CARPETS,
    n = m.person('carpets', 'man_c', '', { x: from[0], z: from[1], y: g.world.floorAt(...from), yaw: -2.4 }, { look: 6 }) as unknown as Person,
    s = m.person('shopkeeper', 'elder_man', STREET_SAY.water[0], { ...owner, y: on(m, owner).y }, { look: 3 }) as unknown as Person;
  const rolls: (THREE.Object3D | null)[] = [null, null];
  rolls.forEach((_, i) =>
    g.assets.instance('props/carpet_rolled.glb').then((o) => {
      if (!o || n.gone) return;
      rolls[i] = o;
      if (i) o.scale.setScalar(0.86);
      n.root.add(o);
      g.engine.adopt(o);
    }),
  );
  n.act = (r) => burden(r, rolls[0], rolls[1]);
  const away = (q: Person) => {
    q.remove();
    m.people.delete(q.id);
  };
  void (async () => {
    await m.until(() => near(m, { x: stop[0], z: stop[1] }, 34));
    void n.walkTo(...stop, { stop: 0.8 });
    await m.wait(1.1);
    s.faceTo(n.position);
    void s.play('point', { upper: true });
    chat(m, STREET_SAY.water);
    await m.wait(1.3);
    await m.guard(n.walkTo(n.position.x, n.position.z));
    n.faceTo(s.position);
    await m.wait(1);
    n.faceTo(null);
    const run = async (q: Person) => {
      for (const [x, z] of way) if (!(await m.guard(q.walkTo(x, z, { run: true, stop: 1.6 })))) break;
      await m.until(() => !near(m, q.position, 60));
      away(q);
    };
    void run(n).catch(() => {});
    await m.wait(2.6);
    s.faceTo(null);
    await run(s);
  })().catch(() => {});
}
/** In a shop that burns the radio is still on. */
const SHOP = { x: -151.1, z: -123.4 };
function still(m: Run) {
  const g = m.g,
    set = new YardRadio(m, on(m, SHOP, 0.4), false);
  let told = false;
  m.each(() => {
    if (told || !near(m, SHOP, 15)) return;
    told = true;
    g.audio.play('radio_small_off', { pos: set.p, vol: 1 });
    chat(m, STREET_SAY.radio);
  }, true);
}
/** What burns in the middle of the road. */
export function wreck(m: Run) {
  still(m);
  const g = m.g,
    c = g.physics.staticBox(CART.x, on(m, CART).y + 0.42, CART.z, 0.5, 0.42, 1.12, CART.yaw);
  m.after(() => g.physics.world.removeCollider(c, false));
  void m.g.assets.instance('props/hand_cart.glb').then((o) => {
    if (!o || m.over) return;
    o.position.copy(on(m, CART, 0));
    o.rotation.y = CART.yaw;
    m.g.scene.add(o);
    m.g.engine.adopt(o);
    m.after(() => o.removeFromParent());
  });
}
