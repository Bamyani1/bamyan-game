/** Fights against the types of src/combat/kinds.ts: a few of them against somebody who has the habit a type punishes, who does what helps against it, or who just shoots back from cover. */
import type { Mind } from '../../../src/combat/mind/mind';
import type { Job, Spot } from '../../../src/combat/mind/ground';
import { View } from '../../../src/combat/mind/ground';
import { KINDS, type Kind } from '../../../src/combat/kinds';
import type { GunId } from '../../../src/combat/types';
import type { Place } from './place';
import { DT, flat, hands, Sim, V, visible, wrap, type Body, type Grunt } from './sim';

/** cover: the plain way, as `cover` in sim.ts. sit: always the same corner, and eyes only for what is ahead; watch: the same corner, but who comes by the side is shot first. open: upright where nothing covers him; round: behind the gunner's back. zig: another corner after every look and as soon as a scope glints, each one nearer. circle: runs round the nearest of them, 7 to 12 m off, and does not shoot. between: stands still with one of them 2.5 m before him and one 6 m behind him, each in the other's line of fire. */
export type Way = 'between' | 'cover' | 'sit' | 'watch' | 'open' | 'round' | 'zig' | 'circle';
export interface Duel {
  seed: number;
  men: Kind[];
  way: Way;
  gun?: GunId;
  /** m to them at the beginning */ far?: number;
  secs?: number;
  log?: boolean;
}
export interface Score {
  place: string;
  won: number | null;
  died: number | null;
  /** health he lost, and seconds the fight lasted */ lost: number;
  secs: number;
  hits: number;
  most: number;
  stuck: number;
  /** right after another; just as he came out */ fast: number;
  early: number;
  /** theirs */ shots: number;
  /** health lost in the first minute, the most one hit took, and whose hits they all were */ soon: number;
  worst: number;
  /** belts the gunner put in */ belts: number;
  /** pictures in which a scope glinted beside him, and shots from it that no glint announced */ blind: number;
  from: Record<string, number>;
  /** m: the nearest anybody came */ near: number;
  /** s until one of them stood at his side, within 16 m */ beside: number | null;
}

function habit(s: Sim, way: Way, short = false) {
  const me = s.me,
    g = s.ground,
    foes = () => (s.fighters.foes(me, 130) as Grunt[]).filter((f) => f.alive),
    sees = (f: Body) => visible(s, f),
    first = foes()[0],
    front = first ? Math.atan2(first.position.x - me.position.x, first.position.z - me.position.z) : 0,
    aside = (f: Body) => Math.abs(wrap(Math.atan2(f.position.x - me.position.x, f.position.z - me.position.z) - front)) > 0.7,
    gunner = () => foes().find((f) => f.kind === 'gunner'),
    /** s he looks out, and s he is down */ [look, down] = way === 'zig' ? [1.6, 1.3] : way === 'sit' || way === 'watch' ? (short ? [1.6, 3] : [3.2, 1.3]) : [3.2, 1.3],
    been: { x: number; z: number; r: number }[] = [];
  let spot: Spot | null = null,
    job: Job<Spot | null> | null = null,
    run: Job<{ way: { x: number; z: number }[] }> | null = null,
    target: Grunt | null = null,
    up = false,
    t = 0.5,
    cool = 0,
    aimT = 0,
    last = -9,
    tries = 0,
    loose = false;
  me.onHurt = () => (last = s.t);
  /** The next place to shoot from. */
  const seek = () => {
    const l = foes(),
      f = (way === 'round' && gunner()) || l[0],
      views = [f, ...l.filter((q) => q !== f).slice(0, 2)].map((q) => {
        const v = new View(g);
        v.set(q.position.x, q.position.y + 1.55, q.position.z);
        return v;
      }),
      d = flat(f.position, me.position),
      round = way === 'round' && f.kind === 'gunner';
    return g.cover(me.position, {
      foes: views,
      near: round ? 6 : 9,
      best: round ? 11 : way === 'zig' ? Math.max(11, d - 12) : d,
      far: round ? 18 : way === 'zig' && !loose ? Math.max(14, d - 4) : 80,
      reach: round ? 150 : 40,
      fear: round ? 1 : 0.6,
      taken: been,
      ...(round && { round: { from: Math.atan2(me.position.x - f.position.x, me.position.z - f.position.z), least: 1.1 } }),
    }) as Job<Spot | null>;
  };
  return (dt: number) => {
    if (!me.alive) return;
    if (s.t - last > 6) me.health = Math.min(100, me.health + 3.2 * dt);
    const l = foes();
    if (!l.length) return;
    t -= dt;
    cool -= dt;
    me.pace = 5;
    if (way === 'circle' && !me.way.length) {
      if (!run) {
        const c = l[0].position,
          q = s.spot(c, 7, 12, (p) => flat(p, me.position) > 6);
        if (q) run = g.way(me.position, V(q.x, s.place.height(q.x, q.z), q.z));
      } else if (run.done) {
        me.way = run.out?.way.map((p) => ({ ...p })) ?? [];
        run = null;
      }
      return;
    }
    if (me.way.length) {
      me.crouching = false;
      s.look.set(me.velocity.x, 0, me.velocity.z).normalize();
      return;
    }
    if (way !== 'open') {
      if (!spot && !job && tries < 4) job = seek();
      if (job?.done) {
        const q = job.out;
        job = null;
        tries++;
        if (q) {
          spot = q;
          loose = false;
          me.way = q.way.map((p) => ({ ...p }));
          up = false;
          t = 0.6;
          return;
        }
        /* nothing nearer: then any other corner */ if (way === 'zig') loose = true;
      }
    }
    const side = way === 'watch' ? l.find((f) => aside(f) && flat(f.position, me.position) < 40 && sees(f)) : undefined;
    if (way === 'open') up = true;
    else if (side) up = true;
    else if (t <= 0 || (way === 'zig' && up && l.some((f) => f.glint > 0.4 && sees(f)))) {
      up = !up;
      t = up ? look : down + s.rnd();
      target = null;
      aimT = 0;
      if (!up && way === 'zig' && spot) {
        been.push({ x: spot.x, z: spot.z, r: 3 });
        if (been.length > 3) been.shift();
        spot = null;
        tries = 0;
        return;
      }
    }
    if (up && way !== 'open' && s.t - last < 0.4 && me.health < 60) {
      up = false;
      t = 2.5;
    }
    me.crouching = !up;
    const at = spot && (up && spot.peek ? spot.peek : spot);
    if (at && flat(me.position, at) > 0.25) me.position.set(at.x, me.position.y, at.z);
    if (!up) return;
    if (side && target !== side) {
      target = side;
      aimT = 0.15;
    }
    if (!target?.alive || !sees(target)) {
      const ok = l.filter((f) => sees(f) && (way !== 'sit' || !aside(f)));
      target = (way === 'round' && ok.find((f) => f.kind === 'gunner')) || ok[0] || null;
      aimT = 0;
    }
    if (!target) {
      if (way === 'round' && spot && (tries += dt) > 8) {
        spot = null;
        tries = 0;
      }
      return;
    }
    s.look.copy(target.position).sub(me.position).setY(0).normalize();
    if ((aimT += dt) < 0.5 || cool > 0) return;
    cool = s.pull(target);
  };
}

export function duel(place: Place, o: Duel): Score {
  const s = new Sim(place, { seed: o.seed, play: 'cover', gun: o.gun ?? 'ak', log: o.log }),
    me = s.me,
    far = o.far ?? 28,
    again = () => duel(place, { ...o, seed: o.seed + 10007 });
  for (let i = 0; i < 400; i++) {
    /* far apart: he at one edge of the piece, they at the other */ const wide = far > 60 ? 110 : 60,
      x = place.x + (s.rnd() - 0.5) * wide,
      z = place.z + (s.rnd() - 0.5) * wide;
    if (!place.free(x, z) || (far > 60 && Math.abs(Math.hypot(x - place.x, z - place.z) - 48) > 8)) continue;
    me.position.set(x, place.height(x, z), z);
    break;
  }
  s.ground.follow(me.position.x, me.position.z, () => [me.position]);
  for (let i = 0; i < 2000 && !s.ground.ready; i++) s.ground.step(2);
  if (s.ground.size < 3000) return again();
  const clear = (p: { x: number; z: number }) =>
      !s.ground.wall(me.position.x, me.position.y + 1.5, me.position.z, p.x, place.height(p.x, p.z) + 1.5, p.z),
    /* so far off the map of the ground, 60 m round him, knows no places: any free one he sees */ afar: Sim['spot'] = (c, lo, hi, ok = () => true) => {
      for (let i = 0; i < 4000; i++) {
        const w = s.rnd() * 6.283,
          l = lo + s.rnd() * (hi - lo),
          q = { x: c.x + Math.cos(w) * l, z: c.z + Math.sin(w) * l };
        if (Math.hypot(q.x - place.x, q.z - place.z) < 66 && place.free(q.x, q.z) && clear(q) && ok(q)) return q;
      }
      return null;
    },
    a = far > 60 ? afar(me.position, far * 0.9, far * 1.1) : s.spot(me.position, far * 0.8, far * 1.2, (p) => o.way !== 'open' || clear(p));
  if (!a) return again();
  s.look.set(a.x - me.position.x, 0, a.z - me.position.z).normalize();
  const men: Grunt[] = [];
  if (o.way === 'between') {
    let two: { x: number; z: number }[] | null = null;
    for (let i = 0; i < 4000 && !two; i++) {
      const c = s.spot(me.position, 0, 25);
      if (!c) break;
      const w = s.rnd() * 6.283,
        l = [2.5, -6].map((r) => ({ x: c.x + Math.cos(w) * r, z: c.z + Math.sin(w) * r })),
        y = place.height(c.x, c.z) + 1.2;
      if (!l.every((p) => place.free(p.x, p.z)) || s.ground.wall(l[0].x, y, l[0].z, l[1].x, y, l[1].z)) continue;
      me.position.set(c.x, y - 1.2, c.z);
      two = l;
    }
    if (!two) return again();
    o.men.forEach((kind, i) => men.push(s.grunt('them', two![i].x, two![i].z, KINDS[kind].gun, `${kind}${i + 1}`, {}, kind)));
  } else
  o.men.forEach((kind, i) => {
    const q = (far > 60 ? afar : s.spot.bind(s))(V(a.x, 0, a.z), 0, 9, (p) => men.every((m) => flat(m.position, p) > 1.2) && flat(p, me.position) > 14) ?? a,
      m = s.grunt('them', q.x, q.z, KINDS[kind].gun, `${kind}${i + 1}`, {}, kind);
    m.yaw = Math.atan2(me.position.x - q.x, me.position.z - q.z);
    men.push(m);
  });
  const ahead = Math.atan2(a.x - me.position.x, a.z - me.position.z),
    play = o.way === 'between' ? () => {} : o.way === 'cover' ? hands(s, 'cover') : habit(s, o.way, far < 40),
    was = new Map<Grunt, { x: number; z: number; t: number }>(),
    stuck = new Set<Grunt>(),
    fired = new Map<Grunt, { n: number; glint: number }>(),
    hurt = me.onHurt;
  const from: Record<string, number> = {};
  let lost = 0,
    belts = 0,
    blind = 0,
    loading = false,
    soon = 0,
    worst = 0,
    had = 100,
    most = 0,
    frame = 0,
    near = 99,
    beside: number | null = null,
    won: number | null = null,
    died: number | null = null;
  me.onHurt = (b) => {
    const took = had - Math.max(0, me.health);
    lost += took;
    if ((b.by as Grunt | null)?.kind === 'sharp') worst = Math.max(worst, had - me.health);
    if (s.t < 60) soon += took;
    const by = (b.by as Grunt | null)?.kind ?? '-';
    from[by] = (from[by] ?? 0) + 1;
    had = me.health;
    if (o.log) s.events.push(`${s.t.toFixed(1).padStart(6)} --- hit by ${b.by?.id} from ${flat(b.by!.position, me.position).toFixed(0)} m, ${me.health.toFixed(0)} left`);
    hurt(b);
  };
  while (s.t < (o.secs ?? 200)) {
    if (s.t > 1 && s.t - DT <= 1) s.minds.alarm();
    s.step(DT, (dt) => {
      play(dt);
      had = me.health;
    });
    most = Math.max(most, s.minds.fair.aiming(me));
    for (const m of men)
      if (m.kind === 'sharp' && m.alive) {
        if (m.glint > 0 && Math.abs((s.minds.of(m) as unknown as { lag: number }).lag) > 0.06) blind++;
        /* the picture before the shot, for with the last one it goes out */ const b = fired.get(m);
        if (b && m.shots > b.n && b.glint < 0.9) blind++;
        fired.set(m, { n: m.shots, glint: m.glint });
      }
    if (++frame % 6 === 0)
      for (const m of men) {
        if (!m.alive) continue;
        near = Math.min(near, flat(m.position, me.position));
        if (Math.abs(wrap(Math.atan2(m.position.x - me.position.x, m.position.z - me.position.z) - ahead)) > 0.8 && flat(m.position, me.position) < 16)
          beside ??= +s.t.toFixed(1);
        const e = was.get(m),
          mind = s.minds.of(m) as Mind;
        if (mind.goal && e && flat(e, m.position) < 0.6) {
          if (s.t - e.t > 4 && !stuck.has(m)) {
            stuck.add(m);
            s.note(m, `STUCK at ${m.position.x.toFixed(1)}, ${m.position.z.toFixed(1)}: ${mind.role} ${mind.doing}, moving ${m.moving}`);
          }
        } else was.set(m, { x: m.position.x, z: m.position.z, t: s.t });
        if (o.log && frame % 60 === 0)
          s.events.push(
            `${s.t.toFixed(1).padStart(6)}     ${m.id} ${mind.role} ${mind.doing} ${flat(m.position, me.position).toFixed(0)} m${mind.sees(me) ? ' sees' : ''} ${m.health.toFixed(0)}, ${m.rounds} rounds`,
          );
      }
    const g = men.some((m) => m.kind === 'gunner' && m.alive && m.loading);
    if (g && !loading) belts++;
    loading = g;
    if (!me.alive) {
      died = +s.t.toFixed(1);
      break;
    }
    if (men.every((m) => !m.alive)) {
      won = +s.t.toFixed(1);
      break;
    }
  }
  if (o.log) console.log(s.events.join('\n'));
  return { place: place.name, won, died, lost, secs: s.t, hits: s.hitsOnMe.length, most, stuck: stuck.size, shots: men.reduce((n, m) => n + m.shots, 0), near, beside, soon, from, worst, belts, blind, fast: s.fast, early: s.early };
}
