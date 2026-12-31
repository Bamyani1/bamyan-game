import type { Person } from '../../../../actors/person';
import { combat } from '../../../../combat';
import type { V3 } from '../../../../core/types';
import type { Truck } from '../../../chapter2/brakes';
import type { Beat, Run } from '../../../run';
import { lamp, sack } from '../../../kit';
import { face, two } from '../../../story';
import { Glow, glowSample } from '../../glow';
import { Squad } from '../../guards';
import type { TaleMission } from '../../info';
import { CREEP, GUN } from '../../keys';
import { flat, Noise, V } from '../../noise';
import { Faulty, park, stops, type Fault } from '../../pieces/faults';
import { samples } from '../../props';
import { outOf, took } from '../../../../core/read';
import { COUNT, LEADS, MATE, type Line } from '../../words';
import { fight, type Ambush } from './ambush';
import { choose } from './card';
import { Porters, TOTAL } from './porters';
import { come, doorway, ends, Flour, FOOT, hideout, line, MEET, place, SACKS, TOP, truck, wall, walls } from './street';
import { BOOK, DO, DOWN, END, FACTS, FIGHT, FRIEND, GOAL, HINT, LOST, M, METER, MISSION, NIGHT, NUDGE, PLACES, TEACH } from './words';
/** What is remembered at a checkpoint. `clock`: seconds until the gun truck; `before`: sacks that were home when it came. */
interface Keep {
  faults: (Fault | null)[];
  free: boolean[];
  home: number;
  clock: number;
  gun?: boolean;
  before?: number;
  t?: number;
  shots?: number;
  hits?: number;
}
const CREW = [3, 3, 2],
  CLOCK = 240,
  KM: [number, number] = [-1560, -560];
const keep = (m: Run) => (m.data.keep ??= { faults: [null, null, null], free: [false, false, false], home: 0, clock: CLOCK }) as Keep;
/** Whoever does not lead helps. */
const friend = (m: Run) => (m.data.hero === 'latif' ? 'jan' : 'latif'),
  who = (m: Run, w: string) => (w === FRIEND ? LEADS[friend(m)][0] : w);
const chat = (m: Run, ...l: Line[]) => m.chat(l.map(([w, t, d]) => [who(m, w), t, d] as [string, string, string]));
const say = (m: Run, l: Line, o: Beat = {}): Beat => ({ who: who(m, l[0]), text: l[1], dari: l[2], secs: l[3], ...o });
const hint = (m: Run, [w, t, d]: [string, string, string]): [string, string, string] => [who(m, w), t, d];
const folk = (m: Run, id: 'marzia' | 'friend', w: Parameters<Run['person']>[3]) =>
  id === 'marzia'
    ? m.person(id, 'woman_a', M, w, { look: 3 })
    : friend(m) === 'latif'
      ? m.person(id, MATE.model, MATE.name, w, { look: MATE.look })
      : m.person(id, 'hero', LEADS.jan[0], w);
/** The plan as it stands; started in the middle for a test it is a good one. */
const plan = (m: Run) => keep(m).faults.map((f, i) => f ?? (['hose', 'water', 'drum'] as Fault[])[i]);
const where = (m: Run) => stops(plan(m), ends(m));
interface Day {
  trucks: Truck[];
  loads: Flour[];
  a: Ambush;
  folk: Porters;
  marks: V3 | null;
}
const day = (m: Run) => m.data.day as Day;

// ---- the night ----
/** Three loaded trucks at the top of the street, and the guard who walks around them. */
function night(m: Run) {
  const g = m.g,
    v = TOP.map((s, i) => {
      const t = truck(m, i, s).v;
      (m.data.walls0 ??= []).push(park(m, t));
      return t;
    });
  m.data.lorries = v;
  g.audio.music('tense');
  const la = lamp(true),
    p = place(m, MEET + 0.5, 2.15);
  la.position.set(p.x, p.y, p.z);
  g.scene.add(la);
  g.engine.adopt(la);
  const beam = g.heritage.lantern(true);
  if (beam) {
    beam.pos.set(p.x, p.y + 0.8, p.z);
    beam.k = 0.7;
  }
  let lit = true;
  const dark = () => {
    if (!lit) return;
    lit = false;
    la.removeFromParent();
    g.heritage.lantern(false);
  };
  m.after(dark);
  m.data.walls0.push(dark);
  folk(m, 'marzia', place(m, MEET + 1.4, 2.9, 2.6));
  folk(m, 'friend', place(m, MEET - 0.7, 3.7, 1.9));
  return v;
}
function watch(m: Run) {
  const g = m.g,
    noise = new Noise(g),
    q = new Squad(m, noise),
    glow = new Glow(g);
  q.gloom = m.tries > 0 ? 0.45 : 0.6;
  g.scene.add(glow.mesh);
  g.engine.adopt(glow.mesh);
  const /* he turns before the last truck: the first one is easy, and Marzia's lamp is out of his sight */ [hi, lo] = [TOP[2] + 9, TOP[0] + 6.5],
    w = m.tries > 1 ? 7 : 4,
    r = (
      [
        [lo, 3.3],
        [lo, -3.3],
        [hi, -3.3],
        [hi, 3.3],
      ] as const
    ).map(([s, x], i) => ({ ...place(m, s, x), wait: i % 2 ? 1 : w }));
  const man = q.add(r);
  m.mark('watch', () => man.pos, 'enemy');
  g.ui.unmark('watch');
  let off = false,
    was = false;
  const end = () => {
    if (off) return;
    off = true;
    for (const k of q.men) k.leave();
    noise.clear();
    glow.mesh.removeFromParent();
    glow.mesh.geometry.dispose();
    g.ui.meter(null);
  };
  m.after(end, true);
  m.each((dt) => {
    if (!dt) return;
    noise.update(dt);
    const still = g.ui.titled || !!m.data.card || g.player.state === 'scripted';
    if (still !== was) {
      was = still;
      for (const k of q.men) if (!k.down) k.s.rest(still);
    }
    if (!still) q.update(dt);
    const s = q.sus;
    g.ui.meter(s > 0.05 ? METER.sees : null, s, 1);
    glow.begin();
    q.draw(glow);
    glow.end();
  });
  return q;
}
/** From one truck to the next, in any order; what is chosen can be chosen anew until he is back with Marzia. */
async function spoil(m: Run) {
  const g = m.g,
    P = g.player,
    K = keep(m),
    v = m.data.lorries as Truck[],
    q = watch(m);
  let caught = false,
    asked = -1;
  m.tip = LOST.caught[1];
  q.onRaise = () => {
    if (caught) return;
    caught = true;
    /* his words count, not his bullets */ combat(g).calm(9);
    chat(m, NIGHT.caught);
    g.audio.music('chase');
    let t = 0;
    m.each((dt) => {
      if ((t += dt) > 9 || (t > 3 && !g.ui.talking)) m.fail(...LOST.caught);
    });
  };
  q.onFallen = () => chat(m, NIGHT.asleep);
  const side = (i: number) => {
    const t = v[i],
      s = Math.sin(t.yaw),
      c = Math.cos(t.yaw),
      dx = P.position.x - t.position.x,
      dz = P.position.z - t.position.z,
      f = Math.max(-4, Math.min(3.4, dx * s + dz * c)),
      l = Math.max(-1.2, Math.min(1.2, dx * c - dz * s));
    return V(t.position.x + s * f + c * l, t.position.y + 0.4, t.position.z + c * f - s * l);
  };
  v.forEach((_, i) => {
    g.interact.add({
      id: 'spoil' + i,
      pos: () => side(i),
      r: 2.3,
      get label() {
        return K.faults[i] ? DO.change : DO.choose;
      },
      priority: 5,
      enabled: () => !caught && P.state === 'foot' && asked < 0,
      run: () => {
        asked = i;
      },
    });
    m.after(() => g.interact.remove('spoil' + i), true);
  });
  m.teach('creep', TEACH.creep, { when: () => !K.faults[0] || v.some((t) => flat(t.position, P.position) < 12), done: () => P.crouching });
  const next = () =>
    v
      .map((_, i) => i)
      .filter((i) => !K.faults[i])
      .sort((a, b) => flat(v[a].position, P.position) - flat(v[b].position, P.position))[0] ?? -1;
  let shown = -2;
  const aim = () => {
    const i = next();
    if (i === shown) return;
    shown = i;
    /* the way back is no second test */ if (i < 0) q.gloom = 0.4;
    const n = K.faults.filter(Boolean).length;
    if (i < 0) {
      const h = place(m, MEET, 2.2);
      m.goal(...GOAL.back, { nudge: hint(m, NUDGE.back), way: false });
      m.mark('goal', h, 'objective', DO.marzia, true);
    } else {
      m.goal(GOAL.faults, GOAL.done(n), { nudge: hint(m, NUDGE.faults), way: false, left: () => 3 - K.faults.filter(Boolean).length });
      m.mark('goal', () => V(v[i].position.x, v[i].position.y + 1.6, v[i].position.z), 'objective', DO.truck(i + 1), true);
    }
  };
  aim();
  for (;;) {
    await m.until(() => asked >= 0 || (next() < 0 && !caught && !q.angry && flat(P.position, place(m, MEET, 2.2)) < 4));
    if (asked < 0) break;
    const i = asked;
    m.data.card = true;
    const f = await choose(m, i, K.faults, CREW);
    m.data.card = false;
    if (f) {
      const n = K.faults.filter(Boolean).length,
        fresh = !K.faults[i];
      K.faults[i] = f;
      void P.play('work_dig', { upper: true });
      g.audio.play(f === 'water' ? 'pour' : f === 'drum' ? 'handbrake' : 'wire_cut', { pos: v[i].position });
      await m.wait(1.3);
      void P.play(null);
      if (fresh) chat(m, [NIGHT.first, NIGHT.second, NIGHT.third][n]);
    }
    asked = -1;
    aim();
  }
}

// ---- the morning ----
/** The three trucks where they stand, or on their way down, with the flour, the guards and the neighbours. */
function morning(m: Run, driving: boolean) {
  const g = m.g,
    K = keep(m),
    S = where(m),
    s0 = come(m),
    trucks: Truck[] = [],
    loads: Flour[] = [];
  g.sky.set(7.05);
  walls(m);
  let gone = K.home;
  for (let i = 0; i < 3; i++) {
    const off = K.free[i] ? Math.min(SACKS[i], gone) : 0;
    gone -= off;
    const t = truck(m, i, driving ? s0 - 22 - i * 19 : S[i], SACKS[i] - off);
    trucks.push(t.v);
    loads.push(t.load);
    if (!driving) park(m, t.v);
  }
  const a = fight(m, trucks, K),
    folk = new Porters(m, loads, S),
    d: Day = (m.data.day = { trucks, loads, a, folk, marks: null });
  folk.resume(K.home);
  folk.onHome = (n) => {
    K.home = n;
  };
  a.onRun = () => chat(m, FIGHT.runs);
  const free = () => [0, 1, 2].filter((i) => K.free[i]);
  folk.help(
    free,
    () => !a.hot,
    (on) => a.rifle.sling(on),
  );
  a.onFree = (i) => {
    K.free[i] = true;
    g.audio.music('tense');
    chat(m, FIGHT.free(3 - free().length));
    folk.open(i);
  };
  for (let i = 0; i < 3; i++)
    if (!K.free[i]) a.crew(i, Math.max(1, CREW[i] - (m.tries > 1 ? 1 : 0)), driving);
    else folk.open(i);
  return d;
}
/** The gun truck stops below the lowest truck on the street, or where the street begins. */
function post(m: Run): V3 {
  const S = where(m),
    E = ends(m),
    on = S.filter((s) => s < E.water + 20),
    sand = S.filter((s) => s > E.water + 20).length > 1,
    p = sand ? { x: FOOT[0], z: FOOT[1] } : line(m).at((on.length ? Math.max(...on) : E.water) + 27);
  return V(p.x, m.g.world.heightAt(p.x, p.z), p.z);
}
/** The clock runs from the first shout to the gun truck, over all steps. */
function clock(m: Run) {
  if (m.data.clock) return;
  m.data.clock = true;
  const g = m.g,
    K = keep(m),
    d = day(m);
  d.a.start();
  let was = -1;
  m.each((dt) => {
    if (!dt || g.ui.titled || d.a.busy || K.gun || g.player.state === 'dead') return;
    if (d.a.gun) {
      g.ui.meter(DO.gun, d.a.gun.car.health, d.a.gun.car.maxHealth);
      return;
    }
    K.clock -= dt;
    const s = Math.max(0, Math.ceil(K.clock));
    if (s !== was) {
      was = s;
      g.ui.meter(METER.clock(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`), Math.max(0, K.clock), CLOCK);
    }
    if (K.clock <= 0) {
      K.before = d.folk.home;
      g.ui.meter(null);
      d.folk.hide(true);
      m.warn([who(m, FIGHT.engine[0]), FIGHT.engine[1], FIGHT.engine[2]]);
      const p = post(m),
        t = d.a.roll(KM, p, m.tries > 1 ? 160 : 240, () => {
          K.gun = true;
          g.ui.meter(null);
          g.ui.unmark('stop');
          d.folk.hide(false);
          g.audio.music('tense');
          chat(m, FIGHT.over);
        });
      m.mark('stop', p, 'enemy', DO.stop);
      let near = false;
      m.each(() => {
        if (!near && flat(t.car.position, p) < 45) {
          near = true;
          g.ui.unmark('stop');
          g.audio.music('chase');
        }
      }, true);
    }
  }, true);
}
/** Back at a checkpoint of the morning: behind a wall, his face to the nearest guarded truck. */
function again(m: Run) {
  m.g.audio.music('tense');
  if (m.data.day) return;
  const K = keep(m),
    S = where(m);
  if (m.tries > 1) K.clock = Math.max(K.clock, 150);
  morning(m, false);
  const l = S.filter((_, i) => !K.free[i]);
  m.put(hideout(m, l.length ? l : [Math.max(...S)], l.length ? 46 : 24));
}
/** At least `n` trucks are free at this checkpoint. */
function begin(m: Run, n: number) {
  const f = keep(m).free;
  for (const i of [1, 0, 2]) if (f.filter(Boolean).length < n) f[i] = true;
  again(m);
}
/** One guarded truck, the nearest: until nobody guards it. */
async function drive(m: Run) {
  clock(m);
  const g = m.g,
    P = g.player,
    { a } = day(m),
    K = keep(m),
    E = ends(m),
    S = where(m),
    f = plan(m),
    shots = a.rifle.shots,
    held = () => [0, 1, 2].filter((k) => !K.free[k] && a.left(k)).sort((p, q) => a.near(p) - a.near(q)),
    n0 = held().length;
  if (!n0) return;
  let i = held()[0],
    was = '';
  m.tip = LOST.fight;
  const at = (k: number) => PLACES[S[k] < E[f[k]] - 1 ? ((['drum', 'water', 'hose'] as Fault[]).find((q) => S[k] <= E[q] + 1) ?? 'hose') : f[k]],
    calm = () => !g.ui.talking;
  m.teach('low', TEACH.low, { when: () => calm() && a.near(i) < 60 && !P.crouching && walls(m).some((w) => flat(w, P.position) < 3), done: () => P.crouching });
  m.teach('shoot', TEACH.shoot, { when: () => calm() && a.near(i) < 62, done: () => a.rifle.shots > shots });
  m.teach('load', TEACH.load, { when: () => a.rifle.clip < 2 && a.rifle.spare > 0 && a.rifle.loading < 0, done: () => a.rifle.loading >= 0 });
  m.near(
    'men',
    () => a.left(i),
    ['Truck free'],
    () => a.all(i),
  );
  await m.until(() => {
    const l = held();
    if (l.length < n0) return true;
    /* he goes to another one first: that is his goal now */ if (l[0] !== i && a.near(l[0]) < a.near(i) - 12) i = l[0];
    const n = a.left(i),
      k = `${i}/${n}/${a.rest}`;
    if (k !== was) {
      if (was[0] !== k[0]) a.mark('goal', i, DO.truck(i + 1));
      was = k;
      m.goal(GOAL.fight(i + 1), GOAL.where(at(i), n, a.rest), { nudge: hint(m, NUDGE.fight), left: () => (a.near(i) > 55 ? a.near(i) : a.left(i)) });
    }
    return false;
  });
  g.ui.unmark('goal');
  m.did();
}

const FAMILIES: TaleMission = {
  id: 's06_families',
  ...MISSION,
  at: 'upper_village',
  hour: 5.2,
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  sky: { season: 'autumn', weather: 'clear' },
  pay: 0,
  tale: 'sangar',
  city: 'bamyan',
  order: 6,
  needs: ['s05_cellars'],
  hint: HINT,
  heroes: ['jan', 'latif'],
  first: 'latif',
  keys: [...GUN, ...CREEP.slice(-2)],
  warm: () => [...samples(), glowSample(), wall(), sack(), doorway(2)],
  steps: [
    {
      id: 'book',
      back: (m) => {
        m.data.keep = undefined;
        keep(m);
        m.put(place(m, MEET, 1.2));
        night(m);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          w = m.people.get('marzia')!,
          f = m.people.get('friend')!;
        face(m, w);
        face(m, f);
        const c = two(
            m,
            () => P.position,
            () => w.position,
          ),
          k = two(
            m,
            () => P.position,
            () => f.position,
          ),
          eye = place(m, MEET + 6, -4.6),
          to = place(m, TOP[1]);
        await m.scene([
          say(m, BOOK.who, { cam: c.b }),
          say(m, BOOK.took, {
            cam: { from: [eye.x, eye.y + 2.6, eye.z], to: [eye.x, eye.y + 3.1, eye.z], look: [to.x, to.y + 1.6, to.z], fov: 46, dur: 6, ease: 'linear' },
          }),
          say(m, BOOK.drivers, { cam: c.b }),
          say(m, BOOK.seven, { cam: k.b }),
          say(m, BOOK.lamp, { cam: c.both }),
        ]);
      },
    },
    {
      id: 'faults',
      back: (m) => {
        /* what is broken stays broken when the guard sees him */ if (!m.data.lorries) {
          m.put(place(m, MEET + 2, 1));
          night(m);
        }
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player;
        g.input.use = 'gun';
        m.after(() => {
          g.input.use = '';
        }, true);
        await spoil(m);
        const w = m.people.get('marzia')!,
          f = m.people.get('friend')!;
        face(m, w);
        face(m, f);
        const c = two(
            m,
            () => P.position,
            () => w.position,
          ),
          k = two(
            m,
            () => P.position,
            () => f.position,
          );
        await m.scene([say(m, NIGHT.plan, { cam: k.b }), say(m, NIGHT.doors, { cam: c.b })]);
        m.still();
        await m.guard(g.ui.fade(1, 0.6));
      },
    },
    {
      id: 'wait',
      back: () => {},
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          K = keep(m);
        await m.guard(g.ui.fade(1, 0.05));
        for (const off of (m.data.walls0 ?? []) as (() => void)[]) off();
        for (const [id, n] of [...m.people]) {
          n.remove();
          m.people.delete(id);
        }
        Object.assign(K, { free: [false, false, false], home: 0, clock: CLOCK, gun: false });
        K.faults = plan(m);
        m.data.day = null;
        const S = where(m),
          d = morning(m, true),
          h = hideout(m, S, 44, line(m).at(ends(m).drum - 60)),
          F: Faulty[] = [];
        m.put(h);
        g.ui.letterbox(false);
        g.ui.hud(true);
        g.audio.music('tense');
        await m.wait(0.6);
        void g.ui.fade(0, 0.8);
        const n = () => F.filter((q) => q.stood).length;
        let was = -1;
        m.tip = LOST.left[1];
        m.stay(h, 14, GOAL.wait, { secs: 20, why: LOST.left[0], tip: LOST.left[1] });
        m.teach('low', TEACH.low, { when: () => !g.ui.talking, done: () => P.crouching });
        chat(m, DOWN.come);
        m.each(() => {
          const k = n();
          if (k === was) return;
          was = k;
          m.goal(GOAL.wait, GOAL.standing(k), { way: false, left: () => 3 - n() });
        });
        const L = line(m);
        await m.until(() => !g.ui.titled);
        d.trucks.forEach((v, i) => {
          const go = () => {
            const q = new Faulty(m, v, L, K.faults[i]!, L.near(v.position.x, v.position.z).s, S[i], 9 - i * 0.6);
            F.push(q);
            q.onBegin = () => chat(m, DOWN.begin[q.fault]);
            q.onStand = () => {
              const f = q.fault,
                k = S[i] < ends(m)[f] - 1 ? null : PLACES[f];
              chat(m, DOWN.stand(i + 1, k ?? ['behind the other', 'پشت سر دیگرش']));
              d.a.down(i);
            };
          };
          if (i) void m.wait(i * 4.5).then(go, () => {});
          else go();
        });
        await m.until(() => n() === 3);
        await m.wait(1);
        chat(m, DOWN.nobody);
        await m.wait(6);
        m.did();
      },
    },
    {
      id: 'fight',
      back: again,
      enter: async (m) => {
        chat(m, FIGHT.go);
        await drive(m);
      },
    },
    { id: 'second', back: (m) => begin(m, 1), enter: drive },
    { id: 'third', back: (m) => begin(m, 2), enter: drive },
    {
      id: 'truck',
      back: (m) => {
        keep(m).free = [true, true, true];
        again(m);
      },
      enter: async (m) => {
        const g = m.g,
          K = keep(m),
          d = day(m);
        clock(m);
        if (K.gun) return;
        m.tip = LOST.gun;
        const p = post(m);
        if (!d.a.gun) {
          K.clock = Math.min(K.clock, 25);
          m.goal(...GOAL.ready, { nudge: hint(m, NUDGE.gun) });
          m.mark('goal', p, 'objective', DO.stop, true);
          await m.until(() => !!d.a.gun || !!K.gun);
          g.ui.unmark('goal');
        }
        if (K.gun) return;
        m.goal(...GOAL.gun, {
          nudge: hint(m, NUDGE.gun),
          left: () => (flat(p, g.player.position) > 70 ? 1e3 + flat(p, g.player.position) : d.a.gun!.car.health),
        });
        m.near('truck', () => (K.gun ? 0 : (d.a.gun?.car.health ?? 0)), undefined, d.a.gun!.car.maxHealth);
        g.ui.unmark('guntruck');
        m.mark('goal', () => d.a.gun!.car.position, 'objective', DO.gun);
        await m.until(() => !!K.gun);
        g.ui.unmark('goal');
        m.did();
        await m.wait(1.5);
      },
    },
    {
      id: 'sacks',
      back: (m) => {
        const K = keep(m);
        K.free = [true, true, true];
        K.gun = true;
        again(m);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = day(m),
          F = d.folk,
          L = d.loads;
        clock(m);
        g.audio.music('explore');
        for (let i = 0; i < 3; i++) if (F.left(i)) F.open(i, 2);
        const his = [0, 1, 2].filter((i) => F.left(i)).sort((a, b) => flat(F.back(a), P.position) - flat(F.back(b), P.position))[0];
        F.own = [0, 1, 2].map((i) => (i === his ? 2 : 0));
        let mine: boolean | null = null,
          was = -1,
          t = 0;
        m.after(() => g.ui.meter(null), true);
        const near = () =>
            [0, 1, 2]
              .filter((i) => L[i].on.length)
              .map((i) => F.back(i, 4))
              .sort((a, b) => flat(a, P.position) - flat(b, P.position))[0],
          door = () => F.doors.flat().sort((a, b) => flat(a, P.position) - flat(b, P.position))[0];
        m.near('sacks', () => TOTAL - F.home, undefined, TOTAL);
        await m.until((dt) => {
          t += dt;
          if (mine && !F.mine) {
            /* he brought one: now they carry the rest with him */ F.own = [0, 0, 0];
          }
          if (t > 90) F.own = [0, 0, 0];
          if (F.home !== was) {
            was = F.home;
            g.ui.meter(METER.sacks(was), was, TOTAL);
          }
          const has = !!F.mine;
          if (has !== mine && (has || near())) {
            mine = has;
            let to = V();
            if (has) {
              const q = door();
              to = V(q.x, q.y + 1, q.z);
            }
            m.goal(...(has ? GOAL.bring : GOAL.take), { nudge: NUDGE.sacks, left: () => TOTAL - F.home });
            m.mark('goal', () => (has ? to : (near() ?? P.position)), 'objective', has ? DO.door : DO.take, true);
          }
          if (!near() && !has && mine !== null) {
            mine = null;
            g.ui.unmark('goal');
          }
          /* nobody has to wait for a donkey */ if (t > 150 || (!near() && !has && t > 25)) F.finish();
          return F.home >= TOTAL;
        });
        g.ui.meter(null);
        m.did();
        await m.wait(1.2);
      },
    },
    {
      id: 'doors',
      back: (m) => {
        const K = keep(m);
        K.free = [true, true, true];
        K.gun = true;
        K.home = TOTAL;
        again(m);
      },
      enter: async (m) => {
        const g = m.g,
          P = g.player,
          d = day(m),
          K = keep(m),
          /* in the street, clear of trucks and walls, the valley behind them */ E = ends(m).water,
          cars = [...d.trucks, ...(d.a.gun ? [d.a.gun.car] : [])],
          s0 = Array.from({ length: 17 }, (_, i) => E - 64 + i * 5)
            .map((s) => {
              const c = place(m, s);
              return {
                s,
                k: Math.min(11, ...cars.map((v) => flat(v.position, c))) + Math.min(5, ...walls(m).map((w) => flat(w, c))) - Math.abs(s - E + 14) * 0.03,
              };
            })
            .sort((a, b) => b.k - a.k)[0].s,
          q = place(m, s0),
          at = (r: number, f: number, y: number) => {
            const p = place(m, s0 + f, r, y);
            return p;
          };
        await m.guard(g.ui.fade(1, 0.6));
        d.a.busy = true;
        P.crouching = false;
        P.carry(null);
        d.a.rifle.sling(true);
        const me = at(-0.55, -0.7, 0);
        P.teleport(me.x, me.z, me.yaw, me.y);
        const w = folk(m, 'marzia', at(-0.3, 1, Math.PI)) as Person,
          f = folk(m, 'friend', at(0.75, -0.6, 0.2)),
          s = m.person('driver', 'man_b', 'Sabur', at(1.7, 0.7, -1.9), { look: 5 });
        if (d.folk.hands.length < 3) d.folk.open(1, 3);
        [0, 1, 2].forEach((i) => d.folk.unlock(i));
        face(m, w);
        face(m, f);
        face(m, s);
        await m.wait(0.6);
        void g.ui.fade(0, 0.7);
        const c = two(
            m,
            () => P.position,
            () => w.position,
          ),
          e = two(
            m,
            () => P.position,
            () => s.position,
          ),
          k = two(
            m,
            () => P.position,
            () => f.position,
          ),
          up = place(m, ends(m).water + 14, 2),
          far = place(m, line(m).len - 4),
          dn = at(-1.6, 7.5, 0),
          top = at(0.6, -16, 0);
        await m.scene([
          say(m, END.forty, { cam: c.b }),
          say(m, END.truck, { cam: e.b }),
          say(m, END.doors, {
            cam: { from: [dn.x, dn.y + 2.5, dn.z], to: [dn.x, dn.y + 2.9, dn.z], look: [top.x, top.y + 1.6, top.z], fov: 46, dur: 7, ease: 'linear' },
          }),
          {
            cam: { from: [up.x, up.y + 3.4, up.z], to: [up.x, up.y + 3.9, up.z], look: [far.x, far.y + 3, far.z], fov: 48, dur: 8, ease: 'linear' },
            secs: 1.4,
            do: () => g.audio.play('speaker_on', { vol: 0.8 }),
          },
          say(m, END.cliff),
          say(m, END.what, { cam: c.a }),
          say(m, END.phone, { cam: k.b }),
        ]);
        m.facts = [
          [FACTS.time, took(K.t ?? 0)],
          [FACTS.sacks, outOf(K.before ?? 0, TOTAL)],
          [COUNT.hit, outOf(K.hits ?? 0, K.shots ?? 0)],
        ];
      },
    },
  ],
};
export default FAMILIES;
