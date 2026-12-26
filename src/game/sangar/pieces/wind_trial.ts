import * as THREE from 'three';
import { combat } from '../../../combat';
import type { Landed } from '../../../combat/types';
import { num, took } from '../../../core/read';
import type { Game } from '../../../core/types';
import type { Mission, Run } from '../../run';
import { Gust } from './gust';
import { Shade } from './shade';
import { SunSign } from './sun_sign';
import { roofs, Teacher } from './teacher';
import type { Fired } from './teacher_mind';
import { KETTLE, TRIAL as T, WARNED, WHY } from './wind_words';
/**
 * Not a mission of the story: Bamyan's bazaar at nine in the morning, from the tea house to the bakery, to try shade, wind and the Teacher before Herat's map is there.
 * Started with ?qa&try=wind or by tools/qa/wind.mjs. Nothing is saved and nothing counts as passed. A hit only brings him back into the last shade, with the one sentence that says why.
 */
const { hypot } = Math,
  END: [number, number] = [92, -210.6],
  AXIS: [number, number][] = [
    [-48, -206.5],
    [104, -219.5],
  ],
  TURN = 0.085;
/** Cloth roofs on the sunny north side, a second way for whoever runs: x, z, metres across. */
const SAILS: [number, number, number][] = [
  [-25, -214.4, 5.2],
  [14, -217.6, 4.6],
  [52, -222.4, 5.4],
];
/** Kettles on their coals, out in the sun where he passes. */
const KETTLES: [number, number][] = [
  [-25.5, -202.2],
  [3, -205.2],
  [24.5, -208],
  [66, -212.2],
];
export interface Trial {
  gust: Gust;
  shade: Shade;
  teacher: Teacher;
  sign: SunSign;
  warned: number;
  hits: number;
  done: boolean;
  last: { x: number; z: number; yaw: number };
}
async function street(m: Run) {
  const g = m.g,
    P = g.player,
    W = combat(g);
  m.put('teahouse_door');
  P.camera.yaw = 1.45;
  const gust = new Gust(m, { first: 10 }),
    shade = new Shade(m),
    hero = shade.hero(),
    sign = new SunSign(m, gust, hero);
  for (const c of gust.span(AXIS, 7.6, 19)) shade.cover(c[0], c[1], c[2], c[3], true);
  gust.line(AXIS, 6.4, 27);
  for (const [x, z, long] of SAILS) shade.sail(x, z, TURN, { long });
  const teacher = new Teacher(m, { gust, shade, wins: roofs(shade, g, AXIS) });
  teacher.hero();
  for (const [x, z] of KETTLES) teacher.kettle(x, z, false);
  const D: Trial = (m.data.trial = {
    gust,
    shade,
    teacher,
    sign,
    warned: 0,
    hits: 0,
    done: false,
    last: { x: P.position.x, z: P.position.z, yaw: P.camera.yaw },
  });
  let busy = false,
    told = false;
  const t0 = g.time;
  m.goal(T.goal, T.how);
  W.me.saved = (b) => b.by === teacher.fighter;
  m.after(() => {
    W.me.saved = null;
  });
  const struck = async (l: Landed) => {
    busy = true;
    D.hits++;
    sign.note(WHY, 9);
    if (P.state === 'foot') P.tumble(0, new THREE.Vector3().copy(P.position).addScaledVector(l.normal ?? new THREE.Vector3(1, 0, 0), 3));
    P.setControl(false);
    await m.wait(1.6);
    await m.guard(g.ui.fade(1, 0.45));
    const s = D.last;
    P.respawn(s.x, s.z, s.yaw);
    P.teleport(s.x, s.z, s.yaw);
    P.setControl(true);
    P.camera.release();
    P.camera.yaw = s.yaw;
    teacher.mind.pardon('hero');
    W.me.safe = g.time + 2.5;
    gust.hold('strong', 8);
    await m.wait(0.4);
    await m.guard(g.ui.fade(0, 0.6));
    m.goal(T.goal, T.back);
    busy = false;
  };
  teacher.onShot = (s: Fired, l: Landed) => {
    if (s.mark.id !== 'hero') {
      if (!told && s.mark.kind === 'thing') {
        told = true;
        sign.note(KETTLE, 6);
      }
      return;
    }
    if (!s.counts) {
      D.warned++;
      sign.note(WARNED, 6);
    } else if (l.who === W.me && !busy) void struck(l).catch(() => {});
  };
  const done = async () => {
    busy = D.done = true;
    teacher.mind.on = false;
    await m.guard(
      g.ui.card(`${T.title}|${T.dari}`, T.done, 'pass', {
        facts: [
          [T.facts.time, took(g.time - t0)],
          [T.facts.warned, num(D.warned)],
          [T.facts.hit, num(D.hits)],
          [T.facts.shots, num(teacher.mind.shots.length)],
        ],
        secs: 7,
      }),
    );
    void (g.missions as unknown as { leave(): Promise<void> }).leave();
  };
  let look = 0;
  m.each((dt) => {
    if (busy) return;
    const p = P.position;
    /* where he is brought back to: shade that stays, not the shadow of a cloth that will fly up again */ if (
      (look -= dt) <= 0 &&
      !hero.sun &&
      hero.since > 0.4 &&
      P.state === 'foot'
    ) {
      look = 0.25;
      if (!shade.lit(p, 1.72, true)) {
        D.last.x = p.x;
        D.last.z = p.z;
        D.last.yaw = P.camera.yaw;
      }
    }
    for (const k of teacher.kettles as ((typeof teacher.kettles)[number] & { armed: boolean })[]) k.armed = hypot(k.position.x - p.x, k.position.z - p.z) < 34;
    if (hypot(p.x - END[0], p.z - END[1]) < 4.5) void done().catch(() => {});
  }, true);
}
export const TRIAL: Mission = {
  id: 'try_wind',
  title: T.title,
  dari: T.dari,
  sub: T.sub,
  why: T.why,
  at: 'teahouse_door',
  hour: 9,
  traffic: 0,
  ambient: 0.2,
  heat: false,
  kids: false,
  steps: [{ id: 'street', enter: street, update: () => false }],
};
/** Starts the trial from anywhere. */
export function tryWind(g: Game) {
  return (g.missions as unknown as { go(m: Mission, from: number, keep: Record<string, unknown>): Promise<void> }).go(TRIAL, 0, {});
}
