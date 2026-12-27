import { mood } from '../../../../actors/moods';
import type { Person } from '../../../../actors/person';
import type { Hero } from '../../../../actors/player';
import { outOf, took } from '../../../../core/read';
import type { Run, Step } from '../../../run';
import { flat } from '../../noise';
import { soon } from '../../pieces/soon';
import { COUNT, MATE } from '../../words';
import { both, face, shine } from '../01_night/shots';
import { Busy } from './busy';
import { night } from './common';
import { late } from './hut';
import { bears, bullets } from './loot';
import { HOME } from './place';
import { said } from './voices';
import { GOAL, LAMPS_OUT } from './words';
/** Arman is asked as soon as he is past `me` (x); then Sohrab goes on by himself, as far as `on`. */
const ASKED = { me: 98.5, him: { x: 93.6, z: -212.9 }, on: { x: 60, z: -211.6 } };
/** on the road beside the raised pavement, whose edge is full of crates */ const START = { x: 109, z: -214.2, yaw: -1.57 };
const STROLL = 1.55;
/** Sohrab stands still with the crate and asks him once more. What Arman did not tell stands only in his face. */
async function asked(m: Run, r: Person) {
  const P = m.g.player as unknown as Hero,
    { beat } = said(m),
    see =
      (q: Person | Hero, d = 1.2) =>
      () => ((seen = q), face(m, q, { d, crowd: [q === P ? r : P] }));
  let seen: Person | Hero = r;
  P.limit = 0;
  r.faceTo(P.position);
  r.look = P.position;
  P.camera.yaw = P.yaw = Math.atan2(r.position.x - P.position.x, r.position.z - P.position.z);
  await m.wait(0.7);
  await m.scene(
    [
      beat('9.1', { cam: see(r), do: () => shine(m, () => seen, 0.35, 0.8) }),
      beat('9.2', { cam: see(P) }),
      /* he waits */ { secs: 2.2, cam: see(r, 1.1), do: () => mood(r, 'closed', 1) },
      { secs: 1.8, cam: see(P, 1.05), do: () => mood(P, 'ashamed', 1) },
      beat('9.3', { cam: see(r, 1.1), do: () => soon(m, 1.7, () => ((r.look = null), r.faceTo(null), void r.walkTo(ASKED.on.x, ASKED.on.z, { stop: 0.6 }))) }),
      { secs: 2.4, cam: () => both(m, P, r, { d: 3.2, az: [0.9, -0.9, 0.55, -0.55, 0.25] }), do: () => mood(P, 'ashamed', 1) },
    ],
    { stand: 0 },
  );
  P.limit = STROLL;
}
/** The two of them on the way back, past the dead checkpoint. */
export const home: Step = {
  id: 'home',
  back: (m) => {
    if (m.data.tak) return;
    late(m);
    m.put({ ...START, y: m.g.world.floorAt(START.x, START.z) });
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player as unknown as Hero,
      n = night(m),
      from = START,
      to = HOME.to,
      k = n.keep;
    await m.guard(g.ui.fade(1, 0.6));
    for (const id of ['mate', 'kaka']) {
      m.people.get(id)?.remove();
      m.people.delete(id);
    }
    for (const h of n.lights.live) h.silence();
    g.ui.unmark('mate');
    /* nobody has to hide any more: no rings, no signs of the night */ n.busy = true;
    n.rifle.drop();
    m.put({ ...from, y: g.world.floorAt(from.x, from.z) });
    P.limit = STROLL;
    P.peaceful = true;
    m.after(() => {
      P.limit = 1e9;
      P.peaceful = false;
    });
    const r = n.friend('mate', { x: from.x - 1.9, y: g.world.floorAt(from.x - 1.9, from.z - 1.1), z: from.z - 1.1, yaw: from.yaw });
    g.audio.music(null);
    await m.until(() => !!r.rig);
    const crate = bullets();
    g.scene.add(crate);
    g.engine.adopt(crate);
    m.after(() => crate.removeFromParent());
    bears(m, new Busy(m, r as unknown as Person), crate);
    void g.ui.fade(0, 0.8);
    m.goal(...GOAL.home);
    const follow = () => m.mark('goal', () => r.position, 'objective', [MATE.name, MATE.dari]);
    follow();
    void r.walkTo(ASKED.him.x, ASKED.him.z, { stop: 0.3 });
    await m.until(() => P.position.x < ASKED.me && flat(P.position, r.position) < 7);
    g.ui.unmark('goal');
    await asked(m, r);
    /* he doesn't wait for him */ follow();
    await m.until(() => P.position.x < HOME.to.x + 5 || flat(P.position, to) < 5);
    m.facts = [
      [COUNT.time, took(n.time)],
      [LAMPS_OUT, outOf(k.cut?.length ?? 0, 3)],
      [COUNT.hit, outOf(k.hits ?? 0, k.shots ?? 0)],
    ];
  },
};
