import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { mats, mesh } from '../../../life/things';
import type { Run, Step } from '../../../run';
import { combat } from '../../../../combat';
import { as } from '../../../../actors/cast';
import { aim0, hold, letGo } from '../../hold';
import { rifle } from '../../props';
import { BLAST, GAP, HAJI, LANE, ROADSIDE, SHORE, STREET, STREET2 } from './place';
import { FIRE, GOAL, LABEL, TIP } from './words';
import { arm, gun } from './gun';
import { KAKA, KEYS, NAME, SAY } from './street_words';
import { at, begin, chat, goal, near, night, on, say } from './night';

export const bazaar: Step = {
  id: 'bazaar',
  back: async (m) => {
    at(m, { ...SHORE, yaw: 1.7 });
    (await begin(m)).dog.place(SHORE.x - 1.5, SHORE.z);
  },
  enter: async (m) => {
    const n = await begin(m),
      g = m.g,
      P = g.player;
    for (const q of n.guards.splice(0)) {
      q.n.remove();
      m.people.delete(q.n.id);
      g.ui.unmark(q.n.id);
    }
    n.eyes.list = [];
    n.lamp?.silence();
    goal(m, GOAL.bazaar, undefined);
    m.tip = TIP.fire;
    let to: { x: number; z: number } = GAP;
    m.mark('goal', () => on(m, to), 'objective', LABEL.way, true);
    const { h, wood } = pinned(m);
    let a = 0,
      up = false;
    m.each(() => {
      const p = P.position;
      if (a === 0 && near(m, GAP, 3)) {
        a = 1;
        to = HAJI;
        n.folk.start(STREET);
        chat(m, FIRE.water);
      }
      if (a === 1 && near(m, HAJI, 42)) {
        a = 2;
        chat(m, KAKA.help);
      }
      if (a < 1 && p.x > ROADSIDE.x + 6) {
        a = 1;
        to = HAJI;
        n.folk.start(STREET);
      }
    });
    await m.until(() => near(m, HAJI, 12));
    blast(m);
    await m.wait(0.7);
    goal(m, SAY.beam);
    m.mark('goal', on(m, HAJI), 'objective', NAME.kaka);
    g.interact.add({
      id: 'beam',
      pos: () => h.position,
      r: 2.6,
      label: LABEL.lift,
      priority: 5,
      enabled: () => !up && P.state === 'foot',
      run: () => {
        up = true;
      },
    });
    m.after(() => g.interact.remove('beam'), true);
    await m.until(() => up);
    await lift(m, h, wood);
    n.folk.start(STREET2);
    m.teach('rifle', KEYS.rifle, { when: () => !!gun(m)?.out, done: () => !!combat(g).guns.now });
    goal(m, GOAL.lane, undefined);
    to = LANE;
    m.mark('goal', () => on(m, to), 'objective', LABEL.way, true);
    await m.until(() => near(m, LANE, 5));
  },
};
/** Kaka under a beam of the burning house. */
function pinned(m: Run) {
  const g = m.g,
    role = as('kaka'),
    h = m.person('kaka', role.model, KAKA.help[0], { ...HAJI, y: g.world.floorAt(HAJI.x, HAJI.z) }, { look: role.look }) as unknown as Person;
  void h.play('sit_ground', { loop: true });
  const wood = mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 10).rotateZ(Math.PI / 2), mats().wood);
  wood.position.copy(on(m, { x: HAJI.x + Math.sin(HAJI.yaw) * 0.55, z: HAJI.z + Math.cos(HAJI.yaw) * 0.55 }, 0.24));
  wood.rotation.set(0, HAJI.yaw + 0.2, 0.06);
  g.scene.add(wood);
  g.engine.adopt(wood);
  m.after(() => wood.removeFromParent());
  return { h, wood };
}
/** The next house goes up while he is on his way to him. */
function blast(m: Run) {
  const n = night(m),
    g = m.g,
    p = on(m, BLAST, 1.6);
  n.fires.burst(p, 7);
  g.audio.play('blast', { pos: p });
  g.audio.play('glass_break', { pos: p });
  g.player.camera.shake(0.7, 0.9);
  n.fires.add(BLAST);
  n.fires.add({ ...BLAST, x: BLAST.x - 1.6, z: BLAST.z - 2.8, y: g.world.heightAt(BLAST.x, BLAST.z) + 3.5, size: 3.8, smoke: 1.4 });
}
async function lift(m: Run, h: Person, wood: THREE.Object3D) {
  const g = m.g,
    P = g.player,
    n = night(m);
  P.crouching = false;
  n.busy = true;
  P.setControl(false);
  g.ui.unmark('goal');
  const y0 = wood.position.y,
    a = Math.atan2(h.position.x - P.position.x, h.position.z - P.position.z);
  P.teleport(P.position.x, P.position.z, a, P.position.y);
  void P.play('work_dig', { speed: 0.8 });
  g.audio.play('load_up', { pos: wood.position });
  m.warn([KAKA.lift[0], KAKA.lift[1], KAKA.lift[2]]);
  let t = 0;
  try {
    await m.until((dt) => {
      t += dt;
      const k = Math.min(1, t / 1.3);
      wood.position.y = y0 + Math.sin(k * 1.57) * 0.75;
      wood.rotation.z = 0.06 + k * 0.28;
      return t > 1.5;
    });
  } finally {
    P.setControl(true);
  }
  void P.play(null);
  void h.play('getup');
  g.audio.play('load_down', { pos: wood.position });
  await m.until((dt) => {
    wood.position.y = Math.max(y0 - 0.12, wood.position.y - dt * 3.2);
    wood.rotation.z *= 0.9;
    return wood.position.y <= y0 - 0.11;
  });
  h.faceTo(P.position);
  const eye = () => m.shot(() => h.position, Math.atan2(P.position.x - h.position.x, P.position.z - h.position.z), { az: -1.05, d: 2.3, h: 1.6, fov: 40 });
  const o = bundle(),
    aim = aim0();
  g.engine.adopt(o);
  const give = () => {
    h.act = null;
    letGo(h.rig);
    o.removeFromParent();
  };
  m.after(give, true);
  await m.scene([
    say(KAKA.why, { cam: eye }),
    say(KAKA.rifle, {
      do: () => {
        g.audio.play('cloth', { pos: h.position });
        h.root.add(o);
        h.act = (r) => hold(r, o, aim);
      },
      cam: () =>
        m.shot(() => h.position, Math.atan2(P.position.x - h.position.x, P.position.z - h.position.z), { az: 0.75, d: 2.2, h: 1.45, look: 1.25, fov: 42 }),
    }),
    say(KAKA.go, { cam: () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 2.1, h: 1.6, fov: 38 }) }),
    say(KAKA.course, { cam: eye }),
  ]);
  give();
  g.audio.play('gun_up', { pos: P.position, vol: 0.7 });
  arm(m);
  n.busy = false;
  h.faceTo(null);
  void h.walkTo(-150, -130, { run: true, stop: 2 }).then(() => void h.walkTo(-210, -88, { run: true }));
}
/** His father's rifle, wrapped in a cloth. */
function bundle() {
  const o = rifle(),
    c = mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.62, 12).rotateX(Math.PI / 2), mats().cloth);
  c.scale.set(0.75, 1.15, 1);
  c.position.set(0, -0.005, 0.2);
  o.add(c);
  return o;
}
