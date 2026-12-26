import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import type { Run } from '../../../run';
import { worn } from '../../hold';
import { gunModel } from '../../../../combat/models';
import { Rifle } from '../../rifle';
import { EMPTY } from './lane_words';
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
    empty = false,
    asked = 0,
    at = BACK,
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
  const hang = () => {
    if (!P.rig || !o) return;
    if (o.parent !== P.root) P.root.add(o);
    P.rig.inHand(o, 'Spine2', at);
  };
  /** In the same picture and place, so that nobody sees the change. */ const shelve = () => {
    at = guns.own[0]?.held.worn ?? BACK;
    drop();
    worn = true;
    hang();
  };
  /** He hangs it on his back himself first; out of the guns it goes when his hands are free. */
  const spend = () => {
    empty = true;
    for (const w of guns.own) w.spent = true;
    guns.draw(null);
    m.warn(EMPTY);
  };
  m.each((dt) => {
    if (gun(m) !== r) return;
    if (worn) hang();
    else if (r.out && guns.own.length) {
      if (empty) {
        if (!guns.now) shelve();
        return;
      }
      if (r.left === 0 && guns.since > 0.45) return spend();
      /* hands that can't take this gun must not keep him from using his fists */ const I = g.input;
      if (guns.now || !P.ready || g.ui.blocking) asked = 0;
      else if (asked || I.mouse.right || I.mouse.leftHit || I.pressed('KeyV')) asked += dt;
      if (asked > 1) shelve();
    }
  }, true);
  return r;
}
