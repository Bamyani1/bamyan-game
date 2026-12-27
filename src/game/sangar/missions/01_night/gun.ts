import * as THREE from 'three';
import type { Hero } from '../../../../actors/player';
import { combat } from '../../../../combat';
import type { Run } from '../../../run';
import { gunModel } from '../../../../combat/models';
import { Sling } from '../../../../combat/sling';
import { Rifle } from '../../rifle';
import { EMPTY } from './lane_words';
import { reach } from '../../../../actors/grasp';
import type { Pair } from '../../../../core/read';
/** What he finds when he picks up one of theirs. */
const NONE = { look: ['Look at the rifle'] as Pair, found: [['Their rifle is empty'], ['They have shot all they had. Without bullets it is no use to him']] as [Pair, Pair] };
/** Their rifles lie there, and he can't use them: the first one he takes up shows him why. Call it in every frame. */
export function theirs(m: Run) {
  const g = m.g,
    P = g.player as unknown as Hero,
    all = new Set<string>();
  const none = () => all.forEach((k) => g.interact.remove(k));
  m.after(none, true);
  return () => {
    for (const { key, m: gun } of combat(g).drops.list) {
      g.interact.remove(key);
      const id = 'empty_' + key;
      if (m.data.empty || all.has(id)) continue;
      all.add(id);
      g.interact.add({
        id,
        pos: () => gun.o.position,
        r: 2,
        priority: 1,
        label: NONE.look,
        enabled: () => !m.data.empty && P.state === 'foot',
        run: () =>
          void reach(P, {
            how: 'press',
            at: () => gun.o.position,
            touch: () => {
              m.data.empty = true;
              none();
              g.audio.play('gun_dry', { pos: gun.o.position });
              g.ui.toast(...NONE.found);
            },
          }),
      });
    }
  };
}
export const gun = (m: Run) => m.data.rifle as Rifle | undefined;
/** Kaka's rifle as a thing that hangs on his back, once its model is there. */
function slung(m: Run) {
  const g = m.g,
    P = g.player as unknown as Hero;
  let o: THREE.Object3D | null = null,
    sling: Sling | null = null;
  void gunModel(g, 'enfield').then((q) => {
    sling = new Sling(q, 'enfield');
    for (const x of [(o = q.o), sling.band]) g.engine.adopt(x);
  });
  const hang = () => {
    if (!P.rig || !o || !sling) return;
    if (o.parent !== P.root) P.root.add(o, sling.band);
    sling.hang(P.rig, o, P.pack);
    sling.draw(P.rig, o, 1, P.pack);
  };
  return {
    on: () => {
      P.hung.add(hang);
      hang();
    },
    off: () => {
      P.hung.delete(hang);
      o?.removeFromParent();
      sling?.band.removeFromParent();
    },
  };
}
/** He has it again, without a round in it. */
export function wears(m: Run) {
  const back = slung(m);
  back.on();
  m.after(back.off);
}
/** Kaka's rifle on his back, with three rounds and no more. When the last one is gone it is only wood: it leaves the guns, hangs on his back, and his fists work again. `drop()` takes away both. */
export function arm(m: Run) {
  const g = m.g,
    P = g.player as unknown as Hero,
    guns = combat(g).guns;
  gun(m)?.drop();
  const r = new Rifle(g),
    drop = r.drop.bind(r),
    back = slung(m);
  let worn = false,
    empty = false,
    asked = 0;
  r.drop = () => {
    worn = false;
    back.off();
    drop();
  };
  m.data.rifle = r;
  m.after(() => r.drop());
  r.take({ back: true, rounds: 3, spare: 0 });
  /** In the same picture and place, so that nobody sees the change. */ const shelve = () => {
    drop();
    worn = true;
    back.on();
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
