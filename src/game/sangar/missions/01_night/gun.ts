import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import { bodies } from '../../../../combat/bodies';
import { meet } from '../../../../combat/body';
import { Thing } from '../../../../combat/thing';
import type { Blow, Hit } from '../../../../combat/types';
import type { V3 } from '../../../../core/types';
import type { Run } from '../../../run';
import { worn } from '../../hold';
import { gunModel } from '../../../../combat/models';
import { Rifle } from '../../rifle';
import { EMPTY } from './street_words';
const BACK = worn('Spine2', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, -0.15, 'ZXY')).setPosition(-0.1, -0.17, -0.15));
export const gun = (m: Run) => m.data.rifle as Rifle | undefined;
/** Kaka's rifle on his back, with three rounds and no more. When the last one is gone it is only wood: it leaves the guns, hangs on his back, and his fists work again. `drop()` takes away both. */
export function arm(m: Run) {
  const g = m.g,
    P = g.player as unknown as Hero,
    guns = combat(g).guns;
  gun(m)?.drop();
  const r = new Rifle(g),
    drop = r.drop.bind(r);
  let worn = false,
    asked = 0,
    o: THREE.Object3D | null = null;
  void gunModel(g, 'enfield').then((q) => g.engine.adopt((o = q.o)));
  r.drop = () => {
    worn = false;
    o?.removeFromParent();
    drop();
  };
  m.data.rifle = r;
  m.after(() => r.drop());
  r.take({ back: true, rounds: 3, spare: 0 });
  const shelve = () => {
    drop();
    worn = true;
  };
  m.each((dt) => {
    if (gun(m) !== r) return;
    if (worn) {
      if (!P.rig || !o) return;
      if (o.parent !== P.root) P.root.add(o);
      P.rig.inHand(o, 'Spine2', BACK);
    } else if (r.out && guns.own.length) {
      if (r.left === 0 && guns.since > 0.3) {
        shelve();
        m.warn(EMPTY);
        return;
      }
      /* hands that can't take this gun must not keep him from using his fists */ const I = g.input;
      if (guns.now || !P.ready || g.ui.blocking) asked = 0;
      else if (asked || I.mouse.right || I.mouse.leftHit || I.pressed('KeyV')) asked += dt;
      if (asked > 1) shelve();
    }
  }, true);
  return r;
}
/** Somebody who knows of nothing yet, but a bullet hits him all the same. */
export class Unaware extends Thing {
  constructor(m: Run, id: string, n: Person) {
    super('unaware-' + id, n.position, 'body', {
      whole: () => !n.down && !n.gone && !n.hostile,
      reach: () => -1,
      hit: (b: Blow) => {
        const from = n.position.clone().addScaledVector(b.dir, -3);
        bodies(m.g).by(b, () => n.struck(b.damage, from, false));
        return n.down ? 'down' : 'hurt';
      },
    });
    this.meet = (o: V3, d: V3, max: number): Hit | null => (n.rig ? meet(n.rig, n.position, o, d, max) : null);
    m.after(combat(m.g).fighters.add(this), true);
  }
}
