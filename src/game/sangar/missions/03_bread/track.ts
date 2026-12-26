import type { Run, Step } from '../../../run';
import { Trail, type Sign } from '../../pieces/trail';
import type { Line } from '../../words';
import { arrive, chat, cut, day, face, goal, say, spot } from './common';
import { FLOCK as HERDED, HERD, HILL, PASTURE, START, WEST } from './place';
import { FOUND, HERDER, LABEL, SHEPHERD } from './words';
const { sin, cos } = Math;
/** Follows signs to the last one. A mark stands on the first sign, and on the next whenever he has lost the way. */
async function follow(m: Run, signs: Sign[], g0: 'track' | 'hill', said: Record<number, Line> = {}) {
  const g = m.g,
    d = day(m),
    t: Trail = (d.trail = new Trail(m, signs, {
      onFind: (i) => {
        d.found++;
        g.audio.play('ui_objective', { vol: 0.35 });
        g.ui.unmark('goal');
        if (said[i]) chat(m, said[i]);
      },
    }));
  goal(m, g0, { left: () => signs.length - t.next });
  let shown = false;
  m.each(() => {
    const want = !t.done && (t.next === 0 || t.lost);
    if (want && !shown) m.mark('goal', () => t.at(), 'objective', LABEL.track, true);
    shown = want;
  });
  await m.until(() => t.done);
  m.did();
}
/** The shepherd on the path tells him of the thief, and gives him a loaf for him. */
async function shepherd(m: Run) {
  const g = m.g,
    P = g.player,
    old = m.person('herder', 'elder_man', SHEPHERD, spot(m, HERD), { look: 3 });
  goal(m, 'talk');
  m.mark('goal', () => old.position, 'objective', LABEL.herder, true);
  let hit = false;
  g.interact.add({
    id: 'herder',
    pos: () => old.position,
    r: 2.6,
    label: LABEL.ask,
    priority: 5,
    enabled: () => !hit,
    run: () => {
      hit = true;
    },
  });
  m.after(() => g.interact.remove('herder'), true);
  await m.until(() => hit);
  m.did();
  g.ui.unmark('goal');
  g.interact.remove('herder');
  m.goal(null);
  const a = { x: HERD.x + sin(HERD.yaw) * 1.7, z: HERD.z + cos(HERD.yaw) * 1.7 };
  P.teleport(a.x, a.z, face(a, HERD), g.world.floorAt(a.x, a.z));
  old.faceTo(P.position);
  const his = () => m.shot(() => old.position, HERD.yaw, { az: 0.42, d: 2.3, h: 1.6, fov: 38 }),
    mine = () => m.shot(() => P.position, P.yaw, { az: -0.42, d: 2.2, h: 1.6, fov: 38 });
  await m.scene([
    say(HERDER.thief, { cam: his, do: () => void old.play('talk_a', { loop: true }) }),
    say(HERDER.mine, { cam: mine }),
    say(HERDER.where, { cam: his, do: () => void old.play('point') }),
    say(HERDER.take, {
      cam: () => m.shot(() => P.position.clone().lerp(old.position, 0.5), P.yaw + Math.PI / 2, { az: 0.2, d: 3.6, h: 1.6, look: 1.2, fov: 40 }),
      do: () => {
        void P.play('pickup');
        g.audio.play('cloth', { pos: P.position });
      },
    }),
  ]);
  void old.play(null);
  old.faceTo(null);
}
export const west: Step = {
  id: 'west',
  back: async (m) => {
    await arrive(m, WEST);
    day(m).sheep();
  },
  enter: async (m) => {
    m.g.audio.music('explore');
    void m.g.audio.prepare?.('wolf');
    await shepherd(m);
    await follow(m, PASTURE, 'track', { 0: FOUND.first, 4: FOUND.bed });
  },
};
export const hill: Step = {
  id: 'hill',
  back: async (m) => {
    await arrive(m, START);
    day(m);
  },
  enter: async (m) => {
    const g = m.g,
      f = day(m).flock;
    /* from the flock it is 300 m: a cut, a little later */ if (f) {
      await cut(m, START);
      f.place(HERDED);
      f.lean = null;
    }
    g.audio.music('explore');
    void g.ui.fade(0, 0.7);
    await follow(m, HILL, 'hill');
  },
};
