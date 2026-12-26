import type * as THREE from 'three';
import { SOLID } from '../../../../core/physics';
import type { Run, Step } from '../../../run';
import { flat, V } from '../../noise';
import { stopFor } from '../../trap';
import { begin, chat, night } from './common';
import { COVER, POST } from './place';
import { DO, FIGHT, GOAL, NOTE, STUCK, TEACH, TIP } from './words';
/** The nearest place behind a wall, seen from where the gun truck will stop for him; he can walk there in a straight line. */
function shelter(m: Run): THREE.Vector3 | null {
  const g = m.g,
    p = g.player.position,
    clear = (a: THREE.Vector3, b: THREE.Vector3) => {
      const u = b.clone().sub(a),
        d = u.length();
      return !g.physics.raycast(a, u.normalize(), d - 0.3, SOLID);
    };
  for (let r = 3; r < 22; r += 2)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2,
        x = p.x + Math.sin(a) * r,
        z = p.z + Math.cos(a) * r,
        y = g.world.floorAt(x, z, p.y + 0.6);
      if (Math.abs(y - p.y) > 0.8 || !clear(V(p.x, p.y + 0.7, p.z), V(x, y + 0.7, z))) continue;
      const s = stopFor(g, { x, z });
      if ([-4, 0, 4].every((k) => !clear(V(s.x + k, g.world.heightAt(s.x + k, s.z) + 2, s.z), V(x, y + 1.5, z)))) return V(x, y, z);
    }
  return null;
}
export const fight: Step = {
  id: 'fight',
  back: (m) => {
    if (!m.data.tak) {
      const n = begin(m, true, POST);
      m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI / 2 });
      n.rifle.take();
      void n.gas();
      n.clock = 180 - 30 * n.lights.live.length;
      n.squad.saw(m.g.player.position);
    }
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      n = night(m),
      bags = V(COVER.x, g.world.floorAt(COVER.x, COVER.z), COVER.z),
      safe = () => flat(P.position, bags) < 3.2,
      shots = n.rifle.shots;
    m.tip = TIP.fight;
    g.audio.music('chase');
    if (!n.keep.unread) m.chat([chat(FIGHT.stay)]);
    m.teach('down', TEACH.down, { when: safe, done: () => P.crouching && safe() });
    m.teach('shoot', TEACH.shoot, { when: () => n.squad.alive.some((q) => q.sees), done: () => n.rifle.shots > shots });
    m.teach('load', TEACH.load, { when: () => n.rifle.clip < 3 && n.rifle.spare > 0 && n.rifle.loading < 0, done: () => n.rifle.loading >= 0 });
    /* he is to go to the sandbags: no light sends him elsewhere now */ n.lights.over = true;
    n.lights.onFound = () => {};
    m.goal(...GOAL.cover, { way: false });
    m.mark('cover', bags, 'objective', DO.bags, true);
    /* a moment to get there before they know: longer after a loss */ let run = 0;
    await m.until((dt) => !g.ui.titled && ((run += dt) > (m.tries ? 7 : 5) || (run > (m.tries ? 4 : 2) && safe())));
    if (safe()) {
      g.ui.unmark('cover');
      m.did();
    }
    n.wake(P.position);
    if (m.tries > 1) for (const q of n.squad.alive.slice(-Math.min(2, m.tries - 1))) q.leave();
    g.ui.toast(...NOTE.fight(n.left, n.lights.live.length));
    let was = -1,
      t = 0,
      a = 0;
    m.each((dt) => {
      t += dt;
      if (safe() || t > 25) g.ui.unmark('cover');
      const l = n.left;
      if (l !== was) {
        was = l;
        g.ui.meter(NOTE.left(l), l, n.total);
        m.goal(...GOAL.hold, { left: () => n.left, nudge: STUCK.hold });
      }
      if (a === 0 && t > 6) {
        a = 1;
        m.warn(chat(n.sees(P.position) ? FIGHT.seen : FIGHT.alone));
      }
      if (a === 1 && t > 40) {
        a = 2;
        g.ui.toast(...NOTE.bottle);
        g.ui.mark({ id: 'gas', pos: () => n.bottle?.pos ?? P.position, kind: 'place', label: DO.gas });
      }
    });
    m.after(() => g.ui.unmark('gas'));
    await m.until(() => n.left === 0 || !!n.truck);
    g.ui.meter(null);
  },
};
export const truck: Step = {
  id: 'truck',
  back: (m) => {
    if (!m.data.tak) {
      const n = begin(m, false);
      n.trucks();
      m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI / 2 });
      n.rifle.take();
      n.fight = n.squad.hot = n.lights.over = true;
      void n.gas();
      n.clock = 40;
      n.squad.saw(m.g.player.position);
    }
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      n = night(m);
    g.audio.music('chase');
    m.each(() => (m.tip = n.struck === 'man' ? TIP.fight : TIP.truck));
    if (!n.truck) {
      n.clock = Math.min(n.clock ?? 45, 60);
      m.goal(...GOAL.ready, { way: false });
      const w = shelter(m);
      if (w) m.mark('cover', w, 'objective', DO.wall, true);
      g.ui.mark({ id: 'gas', pos: () => n.bottle?.pos ?? P.position, kind: 'place', label: DO.gas });
      m.after(() => g.ui.unmark('gas'));
      n.squad.saw(P.position);
      if (n.sees(P.position)) m.warn(chat(FIGHT.heavy));
      m.each(() => {
        if (!n.truck && !n.trap) n.squad.saw(P.position);
      });
      await m.until(() => !!n.truck);
    }
    g.ui.unmark('gas');
    g.ui.unmark('cover');
    m.goal(...GOAL.stop, { left: () => n.truck!.car.health, nudge: STUCK.stop });
    g.ui.toast(...NOTE.truck);
    m.each(() => {
      const v = n.truck!.car;
      if (!n.truck!.fate) g.ui.meter(DO.truck, v.health, v.maxHealth);
    });
    await m.until(() => !!n.truck!.fate);
    g.ui.meter(null);
    m.data.fate = n.truck!.fate;
    await m.until(() => n.left === 0 || n.squad.alive.every((q) => flat(q.pos, P.position) > 45));
    for (const q of n.squad.alive) q.leave();
    g.audio.music(null);
    await m.wait(2.4);
  },
};
