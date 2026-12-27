import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import type { Run } from '../../../run';
import { gunModel } from '../../../../combat/models';
import { Sling } from '../../../../combat/sling';
import { Rifle } from '../../rifle';
import { EMPTY } from './lane_words';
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
    o: THREE.Object3D | null = null,
    sling: Sling | null = null;
  void gunModel(g, 'enfield').then((q) => {
    sling = new Sling(q, 'enfield');
    for (const x of [(o = q.o), sling.band]) g.engine.adopt(x);
  });
  r.drop = () => {
    worn = false;
    P.hung.delete(hang);
    o?.removeFromParent();
    sling?.band.removeFromParent();
    drop();
  };
  m.data.rifle = r;
  m.after(() => r.drop());
  r.take({ back: true, rounds: 3, spare: 0 });
  const hang = () => {
    if (!P.rig || !o || !sling) return;
    if (o.parent !== P.root) P.root.add(o, sling.band);
    sling.hang(P.rig, o, P.pack);
    sling.draw(P.rig, o, 1, P.pack);
  };
  /** In the same picture and place, so that nobody sees the change. */ const shelve = () => {
    drop();
    worn = true;
    P.hung.add(hang);
    hang();
  };
  /** He hangs it on his back himself first; out of the guns it goes when his hands are free. */
  const spend = () => {
    empty = true;
    for (const w of guns.own) w.spent = true;
    guns.draw(null);
    g.ui.toast(...EMPTY);
  };
  m.each((dt) => {
    if (gun(m) !== r || worn) return;
    if (r.out && guns.own.length) {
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
