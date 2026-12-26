/** One guard with the real eyes and ears, and a man who creeps up behind him, past him, or straight through his view. */
import type { Mind } from '../../../src/combat/mind/mind';
import { steps } from '../../../src/combat/mind/senses';
import { Place } from './place';
import { Sim } from './sim';

export type Way = 'behind' | 'past' | 'view';
export type Guard = 'stands' | 'walks' | 'lamp';
export interface Try {
  seed: number;
  way: Way;
  guard: Guard;
  /** m/s, and metres he is heard; without it what senses.ts says */ v: number;
  ring?: number;
  /** seconds from "near enough" to the key */ slow: number;
}
export interface Result extends Try {
  end: 'taken' | 'turned' | 'seen' | 'through' | 'late';
  /** 0..1 how sure the guard was at most */ sure: number;
}
const DT = 1 / 60,
  NEAR = 1.75,
  P = (x: number, z: number) => ({ x, z });

/** Level ground without a house: only eyes and ears count here. */
export class Field extends Place {
  constructor(dir: string) {
    super('village', dir);
    const f = (this as unknown as { f: { out: unknown[]; h: number[] } }).f;
    f.out = [];
    f.h.fill(0);
  }
}

export function creep(place: Place, o: Try): Result {
  const s = new Sim(place, { seed: o.seed, play: 'still', calm: true, rules: { sight: 17, hunt: 17, grenades: false } }),
    me = s.me,
    w = s.rnd() * 6.283,
    q = { x: place.x, z: place.z, w, dx: Math.sin(w), dz: Math.cos(w) },
    at = (along: number, side = 0) => P(q.x + q.dx * along + q.dz * side, q.z + q.dz * along - q.dx * side),
    put = (p: { x: number; z: number }) => me.position.set(p.x, place.height(p.x, p.z), p.z);
  me.lit = o.guard === 'lamp' ? 1 : 0.75;
  if (o.ring !== undefined) {
    const k = () => o.ring! / Math.max(0.01, steps(me));
    s.minds.set({ sight: 17, hunt: 17, grenades: false, quiet: k }, 0);
  }
  me.crouching = true;
  me.pace = o.v;
  const late = s.rnd() * 5,
    /* before a walking one he crosses where that one will stop */ across = o.way === 'past' ? -3 : o.guard === 'walks' ? 19 : 6,
    from = o.way === 'behind' ? at(-13, (s.rnd() - 0.5) * 2) : at(across, -10);
  put(from);
  s.ground.follow(q.x, q.z, () => [me.position]);
  for (let i = 0; i < 2000 && !s.ground.ready; i++) s.ground.step(2);
  const walks = o.guard === 'walks',
    a = at(walks ? -4 : 0),
    b = at(13),
    man = s.grunt('them', a.x, a.z, 'ak', 'guard', {
      round: walks
        ? [
            { ...a, wait: 0.1, yaw: q.w },
            { ...b, wait: 9, yaw: q.w },
          ]
        : [{ ...a, wait: 999, yaw: q.w }],
    }),
    mind = s.minds.of(man) as Mind,
    done = (end: Result['end']): Result => ({ ...o, end, sure });
  man.yaw = q.w;
  let sure = 0,
    near = 0,
    turned = false;
  while (s.t < 45) {
    s.step(DT, () => {
      if (s.t < late) return;
      const p = man.position;
      if (o.way === 'behind') me.way = [P(p.x - Math.sin(q.w) * 0.9, p.z - Math.cos(q.w) * 0.9)];
      else if (!me.way.length) me.way = [at(across, 10)];
    });
    sure = Math.max(sure, mind.senses.traces.get(me)?.sure ?? 0);
    if (mind.awake || mind.squad.phase !== 'calm' || sure >= 1) return done('seen');
    if (mind.doing === 'look') turned = true;
    const l = Math.hypot(me.position.x - man.position.x, me.position.z - man.position.z),
      back = Math.cos(man.yaw) * (me.position.z - man.position.z) + Math.sin(man.yaw) * (me.position.x - man.position.x) < 0.15;
    if (o.way === 'behind') {
      near = l < NEAR && back ? near + DT : 0;
      if (near > o.slow) return done('taken');
    } else if (s.t > late + 1 && !me.way.length) return done(turned ? 'turned' : 'through');
  }
  return done(turned ? 'turned' : 'late');
}
