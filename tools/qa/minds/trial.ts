/** One fight at a place from a `*.space.ts`: the men come wave after wave as in the game, against somebody who fights from cover, runs at them, or stays where he is and shoots. */
import type { Mind } from '../../../src/combat/mind/mind';
import type { Rules } from '../../../src/combat/mind/stage';
import type { Level } from '../../../src/combat/levels';
import { GUNS } from '../../../src/combat/guns';
import { KINDS } from '../../../src/combat/kinds';
import { PACE } from '../../../src/combat/view/link';
import { due, GAP, HARD_WAY, KIND_WAY, sets, Together, type P, type Space } from '../../../src/game/sangar/pieces/space';
import type { Place } from './place';
import { DT, flat, hands, Sim, V, visible, wrap, type Body, type Care, type Grunt } from './sim';

export type How = 'cover' | 'charge' | 'stand';
export interface Trial {
  seed: number;
  how: How;
  rules?: Partial<Rules>;
  /** they work together: pieces/space.ts */ kind?: string;
  /** how often he has lost here */ tries?: number;
  level?: Level;
  /** bandages he has; null: wounds close by themselves */ cloth?: number | null;
  /** the men stand at their places at once, without the way there */ there?: boolean;
  log?: boolean;
}
export interface Result {
  name: string;
  seed: number;
  how: How;
  dead: number | null;
  won: number | null;
  health: number;
  dist: number[];
  /** share of the time in which two he can see stand on opposite sides of him */ opposite: number;
  /** who did not get on for 4 s, and where */ stuck: string[];
  /** at most so many aimed at him at once */ most: number;
  left: string[];
  hits: number;
  fast: number;
  begun: number[];
  /** seconds he spent within 3 m of one place, at most, and until somebody stood beside him or in his flank */ reached: number | null;
  events?: string;
}
/** After so many seconds nobody waits any longer. */
export const LAST = 170;

/** Sets the cover of the fight between the walls of the town, once. */
export function furnish(place: Place, space: Space) {
  for (const c of [...space.cover, ...(space.there ?? [])]) {
    const [a, b, d] = c.half,
      [x, z] = c.at;
    place.physics.staticBox(x, place.height(x, z) + (c.up ?? 0) + b, z, a, b, d, c.yaw);
  }
  place.physics.world.step();
  return place;
}

/** Runs at the nearest of them and strikes with his fists, as `charge` in tools/qa/rude.mjs. */
function charge(s: Sim) {
  const me = s.me;
  let job: ReturnType<typeof s.ground.way> | null = null,
    to: Body | null = null,
    wayT = 0,
    hitT = 0,
    row = 0;
  return (dt: number) => {
    const f = s.fighters.foes(me, 200)[0] as Body | undefined;
    me.pace = PACE.sprint;
    if (!f) return void (me.way = []);
    const d = flat(f.position, me.position);
    hitT -= dt;
    s.look.copy(f.position).sub(me.position).setY(0).normalize();
    if (d < 1.5) {
      me.way = [];
      if (hitT > 0) return;
      hitT = 0.5;
      /* what pieces/hardy.ts leaves of a plain blow */ if (s.rnd() < [0.35, 0.6, 0.8][Math.min(row++, 2)]) return void (row = 0);
      f.take({ at: f.chest(V()), dir: s.look.clone(), zone: 'chest', bone: 'Spine1', damage: 18 * 0.6, power: 0.4, by: me });
      return;
    }
    /* straight at him only where he gets past with both shoulders, else he pushes against the corner of a heap of tyres for ever */ const free = (side: number) => {
      const x = side * s.look.z * 0.36,
        z = -side * s.look.x * 0.36;
      return !s.ground.wall(me.position.x + x, me.position.y + 0.6, me.position.z + z, f.position.x + x, f.position.y + 0.6, f.position.z + z);
    };
    if (d < 5 && free(0) && free(-1) && free(1)) {
      me.way = [{ x: f.position.x, z: f.position.z }];
      return;
    }
    if (job?.done) {
      if (job.out) me.way = job.out.way.map((q) => ({ ...q }));
      job = null;
    }
    if (!job && (f !== to || (wayT -= dt) <= 0)) {
      to = f;
      wayT = 1;
      job = s.ground.way(me.position, f.position);
    }
  };
}
/** Upright where he is, and shoots whom he sees, as `stand` in tools/qa/rude.mjs. */
function stand(s: Sim) {
  const me = s.me,
    g = s.ground;
  let aimT = 0,
    cool = 0,
    target: Body | null = null,
    burst = 0,
    rounds = GUNS.ak.mag;
  return (dt: number) => {
    cool -= dt;
    const sees = (f: Body) => !g.wall(me.position.x, me.position.y + 1.55, me.position.z, f.position.x, f.position.y + f.tall * 0.8, f.position.z),
      was = target;
    if (!target?.alive || !sees(target)) target = (s.fighters.foes(me, 80) as Body[]).find(sees) ?? null;
    if (target !== was) aimT = 0;
    if (!target) return;
    s.look.copy(target.position).sub(me.position).setY(0).normalize();
    if ((aimT += dt) < 0.5 || cool > 0) return;
    if (rounds-- <= 0) {
      rounds = GUNS.ak.mag;
      cool = GUNS.ak.load.empty;
      return;
    }
    burst = (burst + 1) % 3;
    cool = burst ? 0.1 : 0.4;
    s.fire(target, burst === 0);
  };
}

export function trial(place: Place, space: Space, o: Trial): Result {
  const care: Care | null = o.cloth === null || o.cloth === undefined ? null : { cloth: o.cloth, gives: 40, secs: 3, t: 0, used: 0 },
    rules = { ...space.rules, ...o.rules },
    s = new Sim(place, { seed: o.seed, play: 'cover', rules, level: o.level, tries: o.tries, log: o.log }),
    me = s.me,
    [x, z] = space.stand,
    W = space.waves,
    men: { n: Grunt; w: number; on: boolean }[] = [],
    wait = W.flatMap((w, i) => w.men.map((who, k) => ({ w: i, who, k, t: o.there ? w.t + k * GAP : sets(w, k, PACE.foe) }))),
    begun: number[] = [],
    dist: number[] = [],
    stuck = new Map<Grunt, string>(),
    was = new Map<Grunt, { x: number; z: number; t: number }>();
  me.position.set(x, place.height(x, z), z);
  s.look.set(-1, 0, 0);
  s.ground.follow(x, z, () => [me.position]);
  for (let i = 0; i < 3000 && !s.ground.ready; i++) s.ground.step(2);
  const play = o.how === 'cover' ? hands(s, 'cover', care) : o.how === 'charge' ? charge(s) : stand(s),
    shoot = s.shoot.bind(s);
  s.shoot = (q) => {
    if (q.by?.side === 'them') dist.push(flat(q.by.position, me.position));
    return shoot(q);
  };
  const pack = o.kind ? new Together(s.minds as never, me, rules, o.tries, o.kind === 'KIND' ? KIND_WAY : HARD_WAY, s.rnd) : null;
  let opposite = 0,
    looked = 0,
    frame = 0,
    most = 0,
    dead: number | null = null,
    won: number | null = null,
    reached: number | null = null;
  /** He is there: his own head takes over. */
  const free = (m: (typeof men)[number]) => {
    if (m.on) return;
    m.on = true;
    if (!m.n.alive) return;
    m.n.rest(false);
    s.minds.alarm();
  };
  while (s.t < LAST) {
    const i = begun.length,
      up = men.filter((m) => m.n.alive),
      out = !wait.some((q) => q.w < i) && men.every((m) => m.on || !m.n.alive);
    if (i < W.length && (!i || due(W[i], s.t - begun[i - 1], up.filter((m) => m.on).length, out))) {
      begun.push(s.t);
      if (o.log) s.events.push(`${s.t.toFixed(1).padStart(6)} --- ${W[i].id}, he has ${me.health.toFixed(0)}`);
    }
    for (const q of [...wait]) {
      if (begun[q.w] === undefined || s.t - begun[q.w] < q.t) continue;
      wait.splice(wait.indexOf(q), 1);
      const from = o.there ? [] : q.who.from,
        [X, Z] = from[0] ?? q.who.at,
        n = s.grunt('them', X, Z, q.who.kind ? KINDS[q.who.kind].gun : 'ak', `${W[q.w].id}${q.k + 1}`, { squad: 'all' }, q.who.kind),
        m = { n, w: q.w, on: false };
      n.grenades = 0;
      n.yaw = Math.atan2(x - X, z - Z);
      men.push(m);
      if (!from.length) {
        free(m);
        continue;
      }
      n.rest(true);
      void n.go(
        [...from.slice(1), q.who.at].map(([x, z]) => ({ x, z })),
        { run: true },
      );
    }
    pack?.update(DT);
    s.step(DT, (dt) => me.alive && play(dt));
    for (const m of men) if (!m.on && !m.n.moving) free(m);
    most = Math.max(most, s.minds.fair.aiming(me));
    if (++frame % 6 === 0) {
      const live = men.filter((m) => m.n.alive && m.on).map((m) => m.n);
      for (const n of live) {
        const goal = (s.minds.of(n) as Mind | undefined)?.goal,
          e = was.get(n);
        if (goal && e && flat(e, n.position) < 0.6) {
          if (s.t - e.t > 4 && !stuck.has(n)) stuck.set(n, `${n.id} at ${n.position.x.toFixed(1)}, ${n.position.z.toFixed(1)}`);
        } else was.set(n, { x: n.position.x, z: n.position.z, t: s.t });
      }
      const at = live
        .filter((n) => flat(n.position, me.position) < 45 && visible(s, n))
        .map((n) => Math.atan2(n.position.x - me.position.x, n.position.z - me.position.z));
      looked++;
      if (at.some((a, i) => at.some((b, k) => k > i && Math.abs(wrap(a - b)) > 2.1))) opposite++;
      if (reached === null && live.some((n) => flat(n.position, me.position) < 10)) reached = +s.t.toFixed(1);
    }
    if (!me.alive) {
      dead = +s.t.toFixed(1);
      break;
    }
    if (begun.length === W.length && !wait.length && men.every((m) => !m.n.alive)) {
      won = +s.t.toFixed(1);
      break;
    }
  }
  return {
    name: space.id,
    seed: o.seed,
    how: o.how,
    dead,
    won,
    health: Math.round(me.health),
    dist,
    opposite: opposite / Math.max(1, looked),
    stuck: [...stuck.values()],
    most,
    left: men.filter((m) => m.n.alive).map((m) => `${m.n.id} at ${m.n.position.x.toFixed(0)}, ${m.n.position.z.toFixed(0)}`),
    hits: s.hitsOnMe.length,
    fast: s.fast,
    begun: begun.map((t) => +t.toFixed(0)),
    reached,
    events: o.log ? s.events.join('\n') : undefined,
  };
}
