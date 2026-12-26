import type * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import { outOf, took } from '../../../../core/read';
import type { Step } from '../../../run';
import { face, two } from '../../../story';
import { COUNT, K } from '../../words';
import { begin, night, say } from './common';
import { POST } from './place';
import { book } from './post';
import { AFTER, LAMPS_OUT } from './words';
export const quiet: Step = {
  id: 'quiet',
  back: (m) => {
    if (!m.data.tak) {
      begin(m, false);
      m.put({ x: POST.x, z: POST.z, y: m.g.world.floorAt(POST.x, POST.z), yaw: Math.PI });
    }
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      n = night(m);
    n.busy = true;
    await m.guard(g.ui.fade(1, 0.6));
    P.crouching = false;
    n.rifle.take();
    P.carry(null);
    n.rifle.sling(true);
    const dp = (m.data.desk as THREE.Object3D).position,
      x = dp.x + 0.75,
      z = dp.z + 1.25;
    P.teleport(x, z, Math.PI + 0.7, g.world.floorAt(x, z));
    m.people.get('mate')?.remove();
    m.people.delete('mate');
    const rx = dp.x - 0.6,
      rz = dp.z + 0.95,
      r = n.friend('mate', { x: rx, y: g.world.floorAt(rx, rz), z: rz, yaw: 2.6 }) as Person;
    const kx = dp.x + 2.2,
      kz = dp.z + 1.9,
      k = m.person('kaka', 'elder_man', K, { x: kx, y: g.world.floorAt(kx, kz), z: kz, yaw: -1.9 });
    face(m, k);
    await m.wait(0.5);
    void g.ui.fade(0, 0.7);
    const c = two(
        m,
        () => P.position,
        () => r.position,
      ),
      d = two(
        m,
        () => P.position,
        () => k.position,
      );
    await m.scene([
      ...(n.keep.unread ? book(dp) : []),
      { cam: c.both, secs: 2.4, do: () => g.audio.play('line_ring', { pos: dp }) },
      say(AFTER.bamyan, { cam: d.b }),
      say(AFTER.quiet),
      say(AFTER.like, { cam: d.a }),
      say(AFTER.voice, { cam: d.b }),
      say(AFTER.scratch),
      say(AFTER.late, { cam: c.a }),
      say(AFTER.alive, { cam: c.b }),
      say(AFTER.road),
      say(AFTER.every, { cam: c.a }),
      say(AFTER.who, { cam: d.b }),
      say(AFTER.wolf, { cam: d.a }),
    ]);
    n.busy = true;
    const k2 = n.keep;
    m.facts = [
      [COUNT.time, took(n.time)],
      [LAMPS_OUT, outOf(k2.cut?.length ?? 0, 3)],
      [COUNT.hit, outOf(k2.hits ?? 0, k2.shots ?? 0)],
    ];
  },
};
