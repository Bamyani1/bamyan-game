import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import type { LoopHandle } from '../../../../core/types';
import type { Run } from '../../../run';
import { TONES } from '../../glow';
import type { Night } from '../../night';
import { V } from '../../noise';
import { said } from './voices';
import { entrance } from './way_homes';
/** Out of the lane before the checkpoint and down the road, away from the town; and his own front door. */
const LANE = { x: 78.5, z: -231, yaw: 0 },
  WAY = [
    [77.5, -221],
    [70, -215.6],
    [65, -213.4],
  ],
  DOOR: [number, number] = [52.1, -225.3],
  /** the cart before him, and its handles, m */ AHEAD = 1.35,
  GRIP = { x: 0.3, y: 0.86, z: 0.5 };
/** A man with a loaded hand cart wants to leave the town. The searchlight catches him, he lifts his hands and answers, somebody shoots into the air, and he runs home. The cart stays as cover. Returns a function that starts it, and says whether it is over. */
export function carter(m: Run, n: Night) {
  const g = m.g,
    F = n.shops(),
    home = F ? entrance(n, F, DOOR) : null,
    at = V();
  let o: THREE.Object3D | null = null,
    he: Person | null = null,
    loop: LoopHandle | null = null,
    push = false,
    /** how far his hands are up */ up = 0,
    begs = false,
    over = false,
    held = false,
    yaw = 0;
  void Promise.all([g.assets.instance('props/hand_cart.glb'), g.assets.instance('props/sack_pile.glb')]).then(([c, s]) => {
    if (!c || m.over) return;
    if (s) {
      s.position.y = 0.6;
      s.rotation.y = Math.PI / 2;
      s.scale.setScalar(0.66);
      c.add(s);
      s.updateMatrix();
    }
    c.visible = false;
    g.scene.add(c);
    g.engine.adopt(c);
    m.after(() => c.removeFromParent());
    o = c;
  });
  m.after(() => loop?.stop(0.1));
  const roll = () => {
    if (!he || !o || !push) return;
    yaw = he.yaw;
    at.set(he.position.x + Math.sin(yaw) * AHEAD, 0, he.position.z + Math.cos(yaw) * AHEAD);
    at.y = g.world.floorAt(at.x, at.z, he.position.y + 0.5);
    o.position.copy(at);
    o.rotation.y = yaw;
    o.visible = true;
    loop?.set({ pos: at });
  };
  const hands = (r: Rig, dt: number) => {
    up = Math.max(0, Math.min(1, up + (begs ? dt : -dt) / 0.35));
    if (up > 0)
      for (const i of [0, 1]) {
        const h = r.palms[i],
          s = i ? -1 : 1;
        h.p.set(s * 0.34, 1.2 + 0.5 * up, 0.22);
        h.f.set(s * 0.15, 1, 0.1).normalize();
        h.n.set(0, 0, 1);
        h.dir = 1;
        h.grip = 0.05;
        h.w = up;
      }
    else if (push)
      for (const i of [0, 1]) {
        const h = r.palms[i],
          s = i ? -1 : 1;
        h.p.set(s * GRIP.x, GRIP.y, GRIP.z);
        h.f.set(0, -0.2, 1).normalize();
        h.n.set(0, -1, 0);
        h.dir = 1;
        h.grip = 0.9;
        h.w = 1;
      }
  };
  /** He lets go: from now on it stands there. */
  const drop = () => {
    push = false;
    loop?.stop(0.1);
    loop = null;
    const c = g.physics.staticBox(at.x, at.y + 0.5, at.z, 0.5, 0.5, 1.12, yaw);
    m.after(() => g.physics.world.removeCollider(c, false));
  };
  const lamp = () => n.lights.list[0];
  /** the light holds him, wherever he is */ const hold = () => {
    if (he && !he.gone) lamp()?.turn(he.position, 0.6);
  };
  const play = async () => {
    const y = g.world.floorAt(LANE.x, LANE.z);
    he = m.person('carter', 'man_c', '', { ...LANE, y }, { look: 2 }) as unknown as Person;
    he.act = hands;
    push = true;
    loop = g.audio.loop('handcart', { pos: V(LANE.x, y, LANE.z), vol: 0.8 });
    m.each(roll, true);
    for (const [x, z] of WAY) await m.guard(he.walkTo(x, z, { stop: 0.6 }));
    const l = lamp(),
      gun = l ? l.pos.clone() : V(88, y, -222);
    gun.y += 2;
    held = true;
    /* the beam stands on him, also for somebody who looks from the side */ n.more.push((q) => {
      if (!held || !he || he.gone || l?.cut) return;
      const p = he.position;
      q.streak(gun, V(p.x, p.y + 1, p.z), 1.1, TONES.beam, 0.16);
      q.ring(p.x, p.z, 0.9, 2.2, TONES.beam, 0.5, undefined, true);
      q.lamp(V(p.x, p.y + 1.1, p.z), 1.7, TONES.beam, 0.2);
    });
    m.each(() => {
      if (held) hold();
    }, true);
    m.data.gunner = gun;
    await m.wait(0.7);
    const { tell } = said(m);
    drop();
    he.faceTo(gun);
    begs = true;
    await tell('2.5');
    await tell('2.6');
    await tell('2.7');
    /* into the air, high over the roofs */ const sky = V(gun.x - 14, gun.y + 26, gun.z + 6);
    let k = 1;
    g.audio.play('foe_ak', { pos: gun, vol: 1 });
    n.more.push((q) => {
      if (k > 0) q.streak(gun, sky, 0.03, TONES.fire, (k -= 0.09));
    });
    await m.wait(0.35);
    begs = false;
    const d = home?.at ?? { x: 56, z: -223 };
    he.faceTo(null);
    home?.open(true);
    await m.guard(Promise.race([he.walkTo(d.x, d.z, { run: true, stop: 0.45 }), m.wait(11)]));
    held = false;
    he.remove();
    m.people.delete('carter');
    home?.open(false);
  };
  return {
    /** where the light can't see him for the cart */ behind: () => {
      const l = lamp()?.pos ?? V(88, 0, -222),
        d = Math.atan2(at.x - l.x, at.z - l.z);
      return V(at.x + Math.sin(d) * 1.3, at.y, at.z + Math.cos(d) * 1.3);
    },
    /** the cart */ at,
    /** the light is on him */ get held() {
      return held;
    },
    get over() {
      return over;
    },
    start() {
      if (he) return;
      void play()
        .catch(() => {})
        .finally(() => (over = true));
    },
    /** He was here before: only the cart stands on the road. */
    stands() {
      const [x, z] = WAY[2];
      yaw = -1.15;
      at.set(x + Math.sin(yaw) * AHEAD, 0, z + Math.cos(yaw) * AHEAD);
      at.y = g.world.floorAt(at.x, at.z);
      const wait = () => {
        if (!o || o.visible) return;
        o.position.copy(at);
        o.rotation.y = yaw;
        o.visible = true;
      };
      m.each(wait, true);
      drop();
      over = true;
    },
  };
}
