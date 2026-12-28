import { bark } from '../../../../ui/bark';
import type { Run } from '../../../run';
import type { Night } from '../../night';
import { flat, V } from '../../noise';
import type { Waves } from '../../pieces/cover';
type P = [x: number, z: number];
const /** where shots are heard from until they come, 150 to 200 m away in the town, and s between two bursts */ FAR: P[] = [
    [120, -330],
    [425, -250],
    [230, -75],
  ],
  EVERY = 5.5,
  /** s between two rounds of a burst */ ROUND = 0.105,
  /** m of one stride, m/s of men who run, and how loud a step is, so that it is still heard through the houses */ STRIDE = 1.45,
  RUN = 4.4,
  STEP = 3.2,
  /** nearer than this he would see that nobody runs there, m */ NEAR = 25,
  /** a moment that has passed is not made up for, s */ LATE = 0.3,
  /** a shout waits so long until nobody else speaks, s */ WAITS = 2.5;
/** Boots behind the houses, where nobody sees them: s before the first group, the way, how many men. */
const BOOTS: [t: number, from: P, to: P, men: number][] = [
  [-10, [197, -211], [219, -214.5], 3],
  [-6, [229, -296], [235, -280], 2],
  [-3.4, [207, -213], [219.5, -217], 2],
];
/** What they call to each other: s before the first group, the words (CALLS), and whose group. */
const CRIES: [t: number, text: string, wave: number][] = [
  [-9.6, 'There! Spread out!', 0],
  [-5.2, 'Stay where you are!', 1],
];
/** While he waits for the first of them he hears them: far shots, boots behind the houses and two who shout. Only sounds: nothing of it hits or finds him. */
export function nearing(m: Run, n: Night, w: Waves) {
  const g = m.g,
    at = ([x, z]: P, up: number) => V(x, g.world.floorAt(x, z) + up, z),
    due: [number, () => void][] = [];
  for (const [t, a, b, men] of BOOTS) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      side: P = [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
    for (let i = 0; i < men; i++)
      for (let s = 0; s < l; s += STRIDE) {
        const k = s / l,
          p: P = [a[0] + (b[0] - a[0]) * k + side[0] * i, a[1] + (b[1] - a[1]) * k + side[1] * i];
        due.push([
          t + i * 0.43 + s / (RUN + i * 0.15),
          () => {
            const d = flat({ x: p[0], z: p[1] }, g.player.position);
            if (d > NEAR) g.audio.play('foe_run', { pos: at(p, 0.1), vol: STEP * Math.sqrt(10 / d), ref: d + 1 });
          },
        ]);
      }
  }
  due.sort((a, b) => a[0] - b[0]);
  const cries = CRIES.slice(),
    /** whoever stands nearest to where this group sets out */ one = (wave: number) => {
      const [x, z] = w.space.waves[wave].men[0].from[0];
      return n.squad.alive.sort((a, b) => flat(a.pos, { x, z }) - flat(b.pos, { x, z }))[0];
    };
  let next = 1.5,
    burst = 0,
    from = 0,
    over = false;
  m.each((dt) => {
    /* the first of them is there */ if ((over ||= w.met)) return;
    if ((next -= dt) <= 0) {
      if (!burst) burst = 3 + (from % 3);
      g.audio.play('gun_auto', { pos: at(FAR[from % FAR.length], 2), vol: 2.4 });
      next = --burst ? ROUND : EVERY;
      if (!burst) from++;
    }
    for (; due.length && due[0][0] <= w.t; due.shift()) if (w.t - due[0][0] < LATE) due[0][1]();
    if (!cries.length || w.t < cries[0][0]) return;
    const [t, text, wave] = cries[0],
      man = one(wave);
    if (w.t > t + WAITS || (man && !g.audio.voices?.busy() && bark(g, man.n, text))) cries.shift();
  });
}
