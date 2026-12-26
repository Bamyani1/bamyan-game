import type { Run, Step } from '../../../run';
import { Trail, type Sign } from '../../pieces/trail';
import type { Line } from '../../words';
import { arrive, chat, cut, day, face, goal, near, say, spot } from './common';
import { BRIDGE, FIELDS, FLOCK as HERDED, HERD, HILL, PASTURE, START, WEST } from './place';
import { FOUND, HERDER, LABEL, LATER, lost, SHEPHERD, WHY } from './words';
const { sin, cos } = Math;
/** Follows signs to the last one. A marker stands on the first sign, and on the next whenever he has lost the way. */
async function follow(m: Run, signs: Sign[], g0: 'track' | 'hill', said: Record<number, Line>) {
  const g = m.g,
    d = day(m),
    t: Trail = (d.trail = new Trail(m, signs, {
      onFind: (i) => {
        d.found++;
        g.audio.play('ui_objective', { vol: 0.35 });
        g.ui.unmark('goal');
        if (said[i]) chat(m, said[i]);
      },
      onLost: (w, n) => {
        const l = lost(w, n);
        g.ui.remark(l[0], [l[1], l[2]]);
      },
    }));
  goal(m, g0, { left: () => signs.length - t.next });
  let shown = false;
  m.each(() => {
    const want = !t.done && (t.next === 0 || t.lost);
    if (want && !shown) g.ui.mark({ id: 'goal', pos: () => t.at(), kind: 'objective', label: LABEL.track, beam: true });
    shown = want;
  });
  m.after(() => g.ui.unmark('goal'), true);
  await m.until(() => t.done);
  m.did();
}

export const bridge: Step = {
  id: 'bridge',
  back: (m) => {
    m.put(spot(m, BRIDGE));
    day(m);
  },
  enter: async (m) => {
    const g = m.g,
      P = g.player,
      old = m.person('herder', 'elder_man', SHEPHERD, spot(m, HERD), { look: 3 });
    day(m);
    g.audio.music('explore');
    void g.audio.prepare?.('wolf');
    const him = (az: number, d: number) => () => m.shot(() => P.position, P.yaw, { az, d, h: 1.65, fov: 40, dur: 7 });
    await m.scene([say(WHY.hurt, { cam: him(-0.6, 3.4) }), say(WHY.bread, { cam: him(0.5, 2.3) })]);
    goal(m, 'talk', { way: undefined });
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
      say(HERDER.nets, { cam: his }),
      say(HERDER.where, { do: () => void old.play('point') }),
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
  },
};
export const fields: Step = {
  id: 'fields',
  back: (m) => {
    m.put(spot(m, { x: HERD.x - 3, z: HERD.z + 1, yaw: -1.4 }));
    day(m);
  },
  enter: (m) => {
    m.g.audio.music('explore');
    return follow(m, FIELDS, 'track', { 0: FOUND.first, 2: FOUND.wool, 5: FOUND.crumbs, 7: FOUND.west });
  },
};
export const west: Step = {
  id: 'west',
  back: async (m) => {
    await arrive(m, WEST);
    day(m).sheep();
  },
  enter: async (m) => {
    const g = m.g;
    if (!near(m, WEST, 60)) {
      let t = 0;
      await m.until((dt) => (t += dt) > 2.6 && (t > 10 || !g.ui.talking));
      await cut(m, WEST, () => {
        day(m).trail = null;
        day(m).sheep();
      });
      void g.ui.fade(0, 0.8);
    }
    chat(m, LATER);
    await follow(m, PASTURE, 'track', { 1: FOUND.fresh, 4: FOUND.bed });
  },
};
export const hill: Step = {
  id: 'hill',
  back: async (m) => {
    await arrive(m, START);
    day(m);
  },
  enter: async (m) => {
    const g = m.g;
    m.put(spot(m, START));
    const f = day(m).sheep();
    f.place(HERDED);
    f.shy = true;
    f.lean = null;
    g.audio.music('explore');
    await m.wait(0.3);
    void g.ui.fade(0, 0.7);
    await follow(m, HILL, 'hill', { 2: FOUND.wool, 5: FOUND.fresh, 8: FOUND.caves });
  },
};
