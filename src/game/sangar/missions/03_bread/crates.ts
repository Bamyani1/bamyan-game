import { num, type Pair } from '../../../../core/read';
import type { CameraShot } from '../../../../core/types';
import type { Help } from '../../../guide';
import type { Run, Step } from '../../../run';
import { flat } from '../../noise';
import { arrive, boxes, chat, day, face, goal, near, on, say, spot } from './common';
import { CRATES, SMELL, WHEELS } from './place';
import { END, FACTS, GOAL, LABEL, MEN, STUCK } from './words';
const { sin, cos } = Math;
/** The wheels, the crates, and the two numbers. */
async function numbers(m: Run) {
  const g = m.g,
    P = g.player,
    d = day(m),
    D = d.dog!;
  boxes(m);
  if (flat(D.position, P.position) > 16) D.place(P.position.x - 1.5, P.position.z + 1);
  D.heel();
  await m.use(...(GOAL.smell as [Pair, Pair]), on(m, WHEELS), LABEL.smell, 3.2, undefined, {
    name: LABEL.wheels,
    nudge: STUCK.smell as Help['nudge'],
    way: false,
  });
  chat(m, MEN.wheels);
  goal(m, 'follow');
  m.mark('goal', () => D.position, 'objective', LABEL.wolf);
  void D.track(SMELL, { wait: 9 });
  await m.until(() => near(m, CRATES, 5));
  m.did();
  m.goal(null);
  g.ui.unmark('goal');
  await m.guard(g.ui.fade(1, 0.35));
  g.ui.hush();
  d.part();
  const s = { x: CRATES.x - 0.7, z: CRATES.z + 2.6 },
    w = { x: CRATES.x - 2.2, z: CRATES.z + 1.9 };
  P.crouching = false;
  m.put(spot(m, { ...s, yaw: face(s, CRATES) }));
  P.setControl(false);
  D.place(w.x, w.z, face(w, CRATES));
  D.freeze(true);
  D.body.rest = 'sit';
  await m.wait(0.5);
  void g.ui.fade(0, 0.5);
  const c = on(m, CRATES),
    y = CRATES.yaw,
    close = (dx: number): CameraShot => {
      const X = c.x + cos(y) * dx,
        Z = c.z - sin(y) * dx;
      return {
        from: [X + sin(y) * 2.5 + 0.5, c.y + 1.25, Z + cos(y) * 2.5],
        to: [X + sin(y) * 2.1 + 0.3, c.y + 1.1, Z + cos(y) * 2.1],
        look: [X, c.y + 0.42, Z],
        fov: 44,
        dur: 6,
        ease: 'linear',
      };
    },
    wide = () => m.shot(() => P.position, P.yaw, { az: 2.5, d: 4.6, h: 2, look: 0.9, fov: 46, dur: 7 }),
    him = () => m.shot(() => P.position, P.yaw, { az: -0.5, d: 2, h: 1.6, fov: 38 });
  await m.scene([
    say(END.empty, { cam: close(0) }),
    say(END.know, { cam: him }),
    say(END.cliff, { cam: wide }),
    say(END.home, {
      cam: () => m.shot(() => D.position, D.body.yaw, { az: 0.6, d: 2.6, h: 0.9, look: 0.6, fov: 40 }),
      do: () => {
        D.freeze(false);
        D.act('howl');
      },
    }),
  ]);
  m.facts = [
    [FACTS.tracks, num(d.found)],
    [FACTS.men, m.data.keep?.fought ? FACTS.out : FACTS.tricked],
  ];
}
export const crates: Step = {
  id: 'crates',
  back: async (m) => {
    const p = { x: -2813, z: -42, yaw: 0.9 };
    await arrive(m, p);
    await day(m).wolf({ x: p.x - 1.4, z: p.z + 0.6, yaw: 1 });
  },
  enter: numbers,
};
