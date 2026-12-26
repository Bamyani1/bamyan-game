import type { CameraShot } from '../../../../core/types';
import type { Run, Step } from '../../../run';
import { TONES } from '../../glow';
import { flat } from '../../noise';
import { Trail } from '../../pieces/trail';
import { arrive, chat, day, drawn, face, goal, near, on, say, spot } from './common';
import { BEHIND, COME, STAND, STRIP } from './place';
import { count, FLOCK, LABEL, LOST, TALK, TEACH } from './words';
const { sin, min } = Math;
/** The sheep over the tracks, before the hunters come to the first one that is still to be seen. */
async function cover(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    f = d.sheep(),
    t = (d.trail = new Trail(m, STRIP, { from: STRIP.length })),
    all = STRIP.length,
    slow = 1 + min(3, m.tries) * 0.3,
    done = () => STRIP.filter((_, i) => t.covered(i) >= 1).length;
  if (!m.tries) {
    let q = 0;
    await m.until((dt) => (q += dt) > 7 || !g.ui.talking);
    const y = (x: number, z: number) => g.world.heightAt(x, z),
      eye: CameraShot = {
        from: [-2430, y(-2430, -76.5) + 1.7, -76.5],
        to: [-2431.5, y(-2431.5, -77.2) + 1.5, -77.2],
        look: [-2438.5, y(-2438.5, -81.3) + 0.35, -81.3],
        fov: 46,
        dur: 8,
      };
    await m.scene([say(FLOCK.voices, { cam: () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 2.4, h: 1.6, fov: 40 }) }), say(FLOCK.idea, { cam: eye })]);
  }
  const men = d.hunters([
    { x: COME[0][0], z: COME[0][1], yaw: -1.2 },
    { x: COME[0][0] + 1.6, z: COME[0][1] + 1.4, yaw: -1.2 },
  ]);
  chat(m, FLOCK.how);
  goal(m, 'behind');
  m.tip = LOST[1];
  g.audio.music('tense');
  let gone = -14 * slow,
    round = false,
    n = 0,
    told = 0;
  men.forEach(
    (q, i) =>
      void (async () => {
        await m.until(() => gone > i * 0.7);
        for (const [x, z] of COME) await m.guard(q.walkTo(x + i * 1.2, z + i * 1.3, { stop: 1 }));
      })().catch(() => {}),
  );
  g.ui.mark({ id: 'hunters', pos: () => men[0].position, kind: 'enemy', label: LABEL.hunters });
  m.after(() => {
    g.ui.unmark('hunters');
    g.ui.unmark('goal');
    g.ui.meter(null);
    d.extra = null;
  }, true);
  const next = () =>
    STRIP.map((s, i) => ({ s, i }))
      .filter(({ i }) => t.covered(i) < 1)
      .sort((a, b) => flat(a.s, f.middle) - flat(b.s, f.middle))[0]?.s;
  m.mark('goal', () => (round ? on(m, next() ?? STRIP[0]) : on(m, BEHIND)), 'objective', LABEL.here, true);
  d.extra = (l) => {
    if (round)
      STRIP.forEach((s, i) => {
        if (t.covered(i) < 1) l.ring(s.x, s.z, 1.3, 0.5, TONES.lamp, 0.35 + 0.25 * sin(g.time * 2.4 + i));
      });
  };
  await m.until((dt) => {
    gone += dt;
    if (!round) {
      f.shy = !near(m, BEHIND, 11) || near(m, BEHIND, 2.6);
      if (near(m, BEHIND, 2.6)) {
        round = true;
        f.shy = true;
        m.did();
        goal(m, 'sheep', { left: () => STRIP.reduce((s, _, i) => s + 1 - Math.floor(t.covered(i) * 4) / 4, 0) });
        m.teach('sheep', TEACH.shout, { when: () => near(m, f.middle, 14) });
        m.mark('goal', () => on(m, next() ?? STRIP[0]), 'objective', LABEL.over, true);
      }
    }
    f.lean = next() ?? null;
    if (P.state === 'foot' && g.input.pressed('KeyE') && f.call() && !g.ui.talking) chat(m, FLOCK.hey);
    STRIP.forEach((s, i) => {
      if (t.covered(i) < 1) t.cover(i, t.covered(i) + f.over(s) * dt * 0.75);
    });
    const c = done();
    if (c !== n) {
      n = c;
      g.audio.play('ui_objective', { vol: 0.35 });
      if (c === 2 && told < 1) {
        told = 1;
        g.ui.remark(FLOCK.good[0], [FLOCK.good[1], FLOCK.good[2]]);
      }
    }
    g.ui.meter(count(c, all), c, all);
    const seen = STRIP.find((s, i) => t.covered(i) < 1 && men.some((q) => flat(q.position, s) < 4)),
      gap = min(...STRIP.filter((_, i) => t.covered(i) < 1).map((s) => flat(men[0].position, s)));
    if (gap < 45 && told < 2) {
      told = 2;
      chat(m, FLOCK.close);
    }
    if (seen) {
      m.fail(...LOST);
    }
    return c === all;
  });
}
/** They come and ask him, as if the sheep were his. */
async function asked(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    f = d.sheep(),
    A = { x: STAND.x + 3.4, z: STAND.z + 0.6 },
    B = { x: STAND.x + 3.1, z: STAND.z - 1.3 };
  g.ui.unmark('hunters');
  g.ui.unmark('goal');
  g.ui.meter(null);
  m.goal(null);
  await m.guard(g.ui.fade(1, 0.5));
  g.ui.hush();
  P.crouching = false;
  m.put(spot(m, STAND));
  P.setControl(false);
  f.shy = false;
  f.place({ x: STAND.x - 3.6, z: STAND.z - 3 });
  d.part();
  const [a, b] = d.hunters([
    { ...A, yaw: face(A, STAND) },
    { ...B, yaw: face(B, STAND) },
  ]);
  a.faceTo(P.position);
  b.faceTo(P.position);
  await drawn(m, d.men);
  await m.wait(0.5);
  void g.ui.fade(0, 0.6);
  const him = () => m.shot(() => P.position, P.yaw, { az: -0.45, d: 2.1, h: 1.6, fov: 38 }),
    them = () => m.shot(() => a.position.clone().lerp(b.position, 0.5), a.yaw, { az: 0.35, d: 3, h: 1.6, look: 1.35, fov: 42 }),
    all = (): CameraShot =>
      m.shot(() => P.position.clone().lerp(a.position, 0.3), P.yaw + Math.PI / 2, { az: 0.2, d: 6.8, h: 1.9, look: 0.9, fov: 46, dur: 7 });
  await m.scene([
    say(TALK.end, { cam: all, do: () => void a.play('point') }),
    say(TALK.you, { cam: them }),
    say(TALK.no, { cam: him }),
    say(TALK.caves, { cam: them }),
    say(TALK.crates, {
      do: () => {
        a.faceTo(null);
        b.faceTo(null);
        void a.walkTo(A.x + 6, A.z - 16);
        void b.walkTo(B.x + 7, B.z - 15);
      },
    }),
    say(TALK.first, { cam: him }),
  ]);
  m.still();
  await m.guard(g.ui.fade(1, 0.6));
  d.part();
  g.ui.letterbox(false);
  g.ui.hud(true);
  d.trail = null;
}

export const sheep: Step = {
  id: 'sheep',
  back: async (m) => {
    await arrive(m, { x: -2392, z: -66, yaw: -1.4 });
    day(m).sheep();
  },
  enter: async (m) => {
    await cover(m);
    await m.wait(0.8);
    await asked(m);
  },
};
