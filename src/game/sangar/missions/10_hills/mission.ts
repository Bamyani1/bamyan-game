import { num, took } from '../../../../core/read';
import type { V3 } from '../../../../core/types';
import type { Mission, Run } from '../../../run';
import { heard, spot } from '../../../kit';
import { face, turn, two } from '../../../story';
import { minds } from '../../../../combat/mind';
import { combat } from '../../../../combat';
import { SIGN } from '../../../team/signs';
import { glowSample } from '../../glow';
import type { TaleMission } from '../../info';
import { COUNT } from '../../words';
import { GUN } from '../../keys';
import { hhmm } from '../../pieces/clock';
import { arm, beat, begin, chat, checkpoint, hero, keep, line, mate, special, together, W } from './base';
import { BOX, EAST, Hold, kit as holdKit, LAMP, ROAD, SOUTH, YURTS } from './hold';
import { by, HILLS, IDS, on, sky, T, walk, type P2 } from './places';
import { Plan } from './plan';
import { field, kit, Post } from './post';
import { DAWN, FACTS, GOAL, GROUPS, HILL, HINT, HOLD, LABEL, LOST, MAP, MISSION, NUDGE, TALK, TEACH, THIRD, TIP, WAY, type HillId } from './words';
/** Mission 10: three guns look at the cliff, and the hero chooses in which order they are silenced before the sun is up. */
const START = { x: -971, z: -672, yaw: -2.52 },
  V = (g: Run['g'], [x, z]: P2, up = 0) => g.player.position.clone().set(x, g.world.floorAt(x, z) + up, z);
const at = (id: HillId) => HILLS[id].start,
  P2of = (s: { x: number; z: number }): P2 => [s.x, s.z];
/** All that stands on the hills, and he at this place. */
async function open(m: Run, step: string, where: { x: number; z: number; yaw: number }) {
  checkpoint(m, step);
  const first = !m.data.world,
    w = await begin(m, where);
  if (first) {
    const part = await field(m),
      k = keep(m);
    for (const id of IDS) w.posts.set(id, new Post(m, id, part));
    for (const id of k.pins) w.clock.silence(id);
  }
  await arm(m);
  return w;
}
/** A long way on foot: the screen is dark, and the clock runs. */
async function travel(m: Run, to: HillId, min: number, who?: string[]) {
  const g = m.g,
    w = W(m),
    P = g.player,
    s = at(to);
  w.clock.on = false;
  P.setControl(false);
  w.signs.off = true;
  await m.guard(g.ui.fade(1, 0.7));
  g.audio.music('explore');
  for (const q of w.posts.values()) q.clear();
  await w.clock.travel(Math.max(min, w.clock.min), [...HILL[to]] as [string, string]);
  m.put(on(g, P2of(s), s.yaw));
  await arm(m);
  await m.wait(0.3);
  together(m, P2of(s), s.yaw, who);
  w.signs.off = false;
  await m.wait(0.4);
  void g.ui.fade(0, 0.8);
}
const music = (m: Run, n: string) => m.g.audio.music(n as 'tense');
/** Whoever has shot everything gets cartridges from a friend. */
function share(m: Run) {
  let t = 0;
  m.each((dt) => {
    const l = combat(m.g).guns.own;
    if (!l.length || l.some((q) => q.rounds + q.spare > 0)) {
      t = 0;
      return;
    }
    if ((t += dt) < 2.5) return;
    t = 0;
    for (const q of l) q.spare = q.gun.mag * 2;
    m.g.audio.play('pickup', {});
    chat(m, WAY.share);
  });
}
/** The goal says how many are left, and how, as long as anybody is there. */
async function crew(m: Run, post: Post, third: boolean) {
  const w = W(m),
    h = HILL[post.h.id];
  share(m);
  let was = '';
  const far = () => Math.hypot(m.g.player.position.x - post.h.gun[0], m.g.player.position.z - post.h.gun[1]) > 26;
  m.mark('goal', () => V(m.g, post.h.gun, 1.6), 'place', LABEL.gun);
  m.near('men', () => post.left);
  await m.until(() => {
    const n = post.left,
      key = `${n}${post.alert}${far()}`;
    if (key !== was && n) {
      was = key;
      const t = post.alert ? (third ? GOAL.beat([...h], n) : GOAL.loud([...h], n)) : third ? GOAL.third([...h]) : GOAL.creep([...h], n);
      m.goal(t[0], t[1], {
        left: () => post.left,
        way: far() && !post.alert ? post.h.way : false,
        nudge: line(m, post.alert ? NUDGE.fight : third ? NUDGE.third : NUDGE.creep),
      });
    }
    return !n;
  });
  m.g.ui.unmark('goal');
  m.did();
  w.team.fire = 'free';
}
/** The pin: he takes it out himself, and from far the gun looks ready. */
async function pin(m: Run, post: Post) {
  const g = m.g,
    w = W(m),
    k = keep(m),
    id = post.h.id;
  post.alert = false;
  music(m, 'tense');
  w.clock.silence(id);
  w.team.sign('come');
  await m.wait(0.8);
  chat(m, WAY.empty);
  const back = by(post.h, 0, -2.3);
  await m.use([...GOAL.pin[0]], [...GOAL.pin[1]], () => post.breech, LABEL.pin, 2, V(g, back, 0.8), { name: LABEL.gun, nudge: line(m, NUDGE.pin), way: false });
  w.signs.off = true;
  w.team.held = true;
  k.pins.push(id);
  g.ui.hush();
  await post.take(k.pins.length as 1 | 2 | 3);
  w.team.held = false;
  w.signs.off = false;
}
async function leave(m: Run, post: Post, to: HillId) {
  const s = post.h.start,
    h = GOAL.leave([...HILL[to]]);
  post.clear();
  await m.reach(h[0], h[1], () => V(m.g, P2of(s)), { r: 7, foot: true, label: LABEL.way, way: [...post.h.way].reverse(), nudge: line(m, NUDGE.leave) });
}
function late(m: Run) {
  m.each(() => {
    if (W(m).clock.min >= T.sun) m.fail(...LOST.late);
  });
}

/** A crew that should not notice him: he and his friends come from behind. */
async function strike(m: Run, i: number) {
  const g = m.g,
    w = W(m),
    k = keep(m),
    id = k.order[i],
    post = w.posts.get(id)!,
    P = hero(m),
    M = minds(g),
    s = at(id),
    all = k.mode === 'all';
  void g.ui.fade(0, 0.8);
  music(m, 'tense');
  w.clock.hide = false;
  w.clock.on = !all;
  M.set({ most: 2, grenades: i > 0 }, m.tries);
  late(m);
  const awake = w.clock.state(id) === 'awake';
  post.crew(awake);
  w.team.fire = awake ? 'free' : 'hold';
  special(
    m,
    () => post.men,
    () => (post.alert ? TIP.fight : TIP.creep),
  );
  post.onAlert = () => {
    w.team.fire = 'free';
    music(m, 'chase');
    if (!k.loud.includes(id)) k.loud.push(id);
    if (!awake) chat(m, WAY.seen);
  };
  m.after(() => {
    post.onAlert = () => {};
  }, true);
  if (awake) {
    k.loud.push(id);
    music(m, 'chase');
  }
  if (!i) chat(m, WAY.first);
  const c = w.clock.next(id) - w.clock.min;
  if (!awake && !all && c < T.soon) chat(m, WAY.wait(hhmm(w.clock.next(id))));
  m.teach('hills-creep', TEACH.creep, {
    when: () => !post.alert && Math.hypot(P.position.x - post.h.gun[0], P.position.z - post.h.gun[1]) < 45,
    done: () => P.crouching,
  });
  /* the friends stay behind a wall */ const wall = V(g, post.h.wall),
    sent = () => w.team.mates.some((q) => ((q.deed === 'go' || q.deed === 'stay') && Math.hypot(q.pos.x - s.x, q.pos.z - s.z) > 6) || q.deed === 'go');
  if (!awake && !k.taught) {
    meant(m, wall);
    m.goal([...GOAL.send[0]], [...GOAL.send[1]], { nudge: line(m, NUDGE.send), way: post.h.way });
    m.mark('goal', wall, 'objective', LABEL.wall, true);
    m.teach('hills-sign', TEACH.sign, { when: () => Math.hypot(P.position.x - wall.x, P.position.z - wall.z) < 58, done: () => w.signs.given > 0 });
    await m.until(() => sent() || post.alert || !post.left || Math.hypot(P.position.x - post.h.gun[0], P.position.z - post.h.gun[1]) < 11);
    k.taught = true;
    m.did();
    g.ui.unmark('goal');
    if (!post.alert) chat(m, WAY.cover);
  }
  await crew(m, post, false);
  await pin(m, post);
}
/** Who looks towards one of these marks means that place, also when a hill or a corner is in between. */
function meant(m: Run, ...l: V3[]) {
  const g = m.g,
    s = W(m).signs as unknown as { at: V3 | null };
  m.each(() => {
    const c = g.camera.position,
      d = g.camera.getWorldDirection(c.clone());
    let k = 0.985;
    for (const p of l) {
      const q = p.clone().sub(c).normalize().dot(d);
      if (q > k && p.distanceTo(g.player.position) < 60) {
        k = q;
        s.at = p.clone();
      }
    }
  });
}
/** After the crew: on to the next hill. */
async function next(m: Run, i: number) {
  const k = keep(m),
    w = W(m),
    a = k.order[i],
    b = k.order[k.mode === 'all' ? 2 : i + 1],
    post = w.posts.get(a)!;
  if (k.mode === 'all') {
    k.pins.push(k.order[1]);
    w.clock.silence(k.order[1]);
    chat(m, GROUPS.done([...HILL[k.order[1]]]), GROUPS.help([...HILL[k.order[2]]]));
  }
  await leave(m, post, b);
  await travel(m, b, w.clock.min + walk(a, b));
}

/** The last crew wakes up, whatever he did before. */
async function last(m: Run) {
  const g = m.g,
    w = W(m),
    k = keep(m),
    id = k.order[2],
    post = w.posts.get(id)!,
    M = minds(g),
    all = k.mode === 'all',
    awake = all || w.clock.state(id) !== 'calls';
  void g.ui.fade(0, 0.8);
  w.clock.hide = false;
  w.clock.on = true;
  late(m);
  M.set({ most: 2, hit: 0.95 }, m.tries);
  special(
    m,
    () => post.men,
    () => TIP.fight,
  );
  music(m, awake ? 'chase' : 'tense');
  post.crew(awake, true);
  w.team.fire = awake ? 'free' : 'hold';
  const fight = () => {
    w.team.fire = 'free';
    music(m, 'chase');
    w.clock.wake();
  };
  post.onAlert = fight;
  m.after(() => {
    post.onAlert = () => {};
  }, true);
  if (awake) {
    m.warn(line(m, THIRD.awake));
    fight();
  } else {
    chat(m, THIRD.asleep);
    meant(m, V(g, post.h.wall));
    m.mark('wall', V(g, post.h.wall), 'objective', LABEL.wall);
    let t = 0,
      sent = 1e9;
    const n = w.signs.given;
    void m
      .until((dt) => {
        t += dt;
        if (sent > 1e8 && w.signs.given > n) sent = t;
        return post.alert || t > 60 || t > sent + 22 || post.left <= 2;
      })
      .then(async () => {
        g.ui.unmark('wall');
        if (post.alert) return;
        post.ring();
        await m.wait(1.4);
        post.ring();
        chat(m, THIRD.ring);
        await m.wait(3);
        post.wake();
        chat(m, THIRD.fight);
      })
      .catch(() => {});
  }
  await crew(m, post, true);
  chat(m, THIRD.won);
  await pin(m, post);
  if (id !== 'yurt') {
    await leave(m, post, 'yurt');
    await travel(m, 'yurt', w.clock.min + walk(id, 'yurt'));
  } else {
    g.player.setControl(false);
    await m.guard(g.ui.fade(1, 0.7));
    post.clear();
    await w.clock.travel(w.clock.min + 4, [...HILL.yurt] as [string, string]);
  }
}
/** At the gun of Yurt Hill, with his friends round him. */
const TOP: P2 = [-593, 305.6];
const hold = (m: Run) => (m.data.hold ??= new Hold(m)) as Hold;
function boxes(m: Run) {
  const g = m.g;
  g.interact.add({
    id: 'boxes',
    pos: V(g, BOX, 0.5),
    r: 2,
    label: LABEL.boxes,
    priority: 3,
    run: () => {
      for (const q of combat(g).guns.own) q.spare = Math.max(q.spare, q.gun.mag * 6);
      g.audio.play('pickup', {});
      m.data.full = (m.data.full ?? 0) + 1;
    },
  });
  m.after(() => g.interact.remove('boxes'), true);
}
function light(m: Run) {
  const g = m.g,
    h = hold(m);
  g.interact.add({ id: 'light', pos: V(g, LAMP, 1.2), r: 1.9, label: LABEL.light, priority: 4, run: () => h.turn() });
  m.after(() => g.interact.remove('light'), true);
}
/** Whoever still stands somewhere else goes behind the sandbags. */
function manned(m: Run) {
  const w = W(m),
    t = w.team,
    pal = mate(m, 'pal')!,
    s = mate(m, 'sabur')!;
  t.fire = 'free';
  if (pal.deed === 'come') t.sign('go', { x: ROAD[0], z: ROAD[1] }, [pal]);
  if (s.deed === 'come') t.sign('go', { x: YURTS[0], z: YURTS[1] }, [s]);
}
async function wave(m: Run, goal: (n: number) => readonly [readonly [string, string?], readonly [string, string?]], left: () => number) {
  let was = -1;
  share(m);
  m.near('foes', left);
  m.stay(() => V(m.g, HILLS.yurt.gun), 34, [...GOAL.back[0]], { secs: 25, why: LOST.gun[0], tip: LOST.gun[1] });
  await m.until(() => {
    const n = left();
    if (n !== was && n) {
      was = n;
      const t = goal(n);
      m.goal([...t[0]], [...t[1]], { left, way: false, nudge: line(m, NUDGE.hold) });
    }
    return !n;
  });
  m.did();
}
async function atHill(m: Run, step: string) {
  const w = await open(m, step, { x: TOP[0], z: TOP[1], yaw: 0.2 });
  together(m, TOP, 0.2);
  hold(m);
  return w;
}
/** The hands of the clock run while they wait: the morning comes nearer, and he sees more. */
function later(m: Run, to: number, secs = 7) {
  const c = W(m).clock,
    from = Math.min(c.min, to);
  let t = 0;
  /* nobody is left at a telephone */ for (const id of IDS) c.night.state[id] = 'cut';
  void m
    .until((dt) => {
      t = Math.min(1, t + dt / secs);
      const n = from + (to - from) * t * t * (3 - 2 * t);
      if (n > c.min) c.skip(n, t >= 1);
      return t >= 1;
    })
    .catch(() => {});
}
const ready = async (m: Run, side: number) => {
  const h = hold(m),
    w = W(m),
    g = m.g;
  w.clock.hide = false;
  w.clock.on = false;
  if (!h.lit) {
    h.lit = true;
    h.yaw = h.to = side;
  }
  manned(m);
  light(m);
  boxes(m);
  special(
    m,
    () => h.men,
    () => TIP.hold,
  );
  minds(g).set({ most: 3, sight: 60, hunt: 60, hot: true }, m.tries);
  void g.ui.fade(0, 0.8);
};

const M: TaleMission = {
  id: 's10_hills',
  ...MISSION,
  at: [START.x, START.z],
  hour: sky(T.start),
  traffic: 0,
  ambient: 0,
  heat: false,
  kids: false,
  pay: 0,
  sky: { season: 'autumn', weather: 'clear' },
  tale: 'sangar',
  city: 'bamyan',
  order: 10,
  needs: ['s09_cliff'],
  hint: HINT,
  heroes: ['jan', 'latif'],
  keys: [[['C'], 'Crouch', ['B']], [['E'], 'Hold a man from behind, take the pin, turn the light', ['Y']], ...SIGN, ...GUN],
  warm: () => [...kit(), ...holdKit(), glowSample()],
  brings: (m) => ({ past: { hills: Math.min(2, keep(m).loud.filter((id) => id !== keep(m).order[2]).length) } }),
  steps: [
    {
      id: 'plan',
      back: (m) => void (m.data.keep = undefined),
      enter: async (m) => {
        const g = m.g,
          w = await open(m, 'plan', START),
          P = g.player,
          k = keep(m),
          pal = mate(m, 'pal')!,
          sab = mate(m, 'sabur')!;
        music(m, 'tense');
        w.team.held = true;
        w.signs.off = true;
        const s = Math.sin(START.yaw),
          c = Math.cos(START.yaw),
          put = (q: typeof pal, f: number, r: number) => {
            q.place(START.x + s * f + c * r, START.z + c * f - s * r);
            face(m, q.n);
          };
        put(pal, 1.7, 0.5);
        put(sab, 0.7, -1.6);
        put(mate(m, 'nabi')!, -1.6, 1.9);
        turn(m, pal.pos);
        if (w.light) {
          w.light.pos.set(START.x + s * 0.9 + c * 1.4, P.position.y + 1.7, START.z + c * 0.9 - s * 1.4);
          w.light.k = 0.45;
        }
        const v = two(
            m,
            () => P.position,
            () => pal.pos,
          ),
          u = two(
            m,
            () => P.position,
            () => sab.pos,
          ),
          b = spot(g, 'big_base');
        await m.scene([
          beat(m, TALK.where, {
            from: [START.x + 14, P.position.y + 3.2, START.z + 20],
            to: [START.x + 11, P.position.y + 3, START.z + 16],
            look: [b.x, b.y + 24, b.z],
            fov: 50,
            dur: 7,
            ease: 'linear',
          }),
          beat(m, TALK.pin, v.a),
          beat(m, TALK.call, v.both),
          beat(m, TALK.voice, v.a),
          beat(m, TALK.sabur, u.b),
          beat(m, TALK.map, v.b),
        ]);
        P.setControl(false);
        const p = await (m.data.plan = new Plan(m)).choose();
        k.mode = p.mode;
        k.order = p.order;
        w.team.held = false;
        if (k.mode === 'all') {
          chat(m, GROUPS.go);
          await heard(m, 9);
          for (const id of IDS) w.clock.night.state[id] = 'cut';
        }
        const id = k.order[0];
        await travel(m, id, k.mode === 'all' ? T.cut : w.clock.min + walk('start', id), k.mode === 'all' ? ['sabur'] : undefined);
      },
    },
    {
      id: 'first',
      back: async (m) => {
        const k = keep(m),
          id = k.order[0];
        await open(m, 'first', at(id));
        if (k.mode === 'all') together(m, P2of(at(id)), at(id).yaw, ['sabur']);
      },
      enter: async (m) => {
        checkpoint(m, 'first');
        await strike(m, 0);
        await next(m, 0);
      },
    },
    {
      id: 'second',
      back: async (m) => {
        await open(m, 'second', at(keep(m).order[1]));
      },
      enter: async (m) => {
        checkpoint(m, 'second');
        /* the others have taken that one */ if (keep(m).mode === 'all') return;
        await strike(m, 1);
        await next(m, 1);
      },
    },
    {
      id: 'third',
      back: async (m) => {
        await open(m, 'third', at(keep(m).order[2]));
      },
      enter: async (m) => {
        checkpoint(m, 'third');
        await last(m);
      },
    },
    {
      id: 'dig',
      back: async (m) => {
        await atHill(m, 'dig');
      },
      enter: async (m) => {
        checkpoint(m, 'dig');
        const g = m.g,
          w = W(m),
          P = g.player,
          h = hold(m);
        m.put(on(g, TOP, 0.2));
        together(m, TOP, 0.2);
        w.team.held = true;
        w.signs.off = true;
        w.clock.on = false;
        w.clock.hide = false;
        const pal = mate(m, 'pal')!;
        pal.place(TOP[0] + 1.5, TOP[1] + 0.6);
        face(m, pal.n);
        turn(m, pal.pos);
        music(m, 'tense');
        void g.ui.fade(0, 0.8);
        const v = two(
          m,
          () => P.position,
          () => pal.pos,
        );
        await m.scene([
          beat(m, HOLD.come, {
            from: [-588, P.position.y + 7, 292],
            to: [-589, P.position.y + 6.5, 295],
            look: [-600, P.position.y - 2, 380],
            fov: 54,
            dur: 8,
            ease: 'linear',
          }),
          beat(m, HOLD.until, v.a),
          beat(m, HOLD.light, v.b),
          beat(m, HOLD.place, v.both),
        ]);
        w.team.held = false;
        w.signs.off = false;
        light(m);
        boxes(m);
        m.teach('hills-come', TEACH.come, { when: () => w.signs.given > 0 });
        m.goal([...GOAL.boxes[0]], [...GOAL.boxes[1]], { way: false, nudge: line(m, NUDGE.boxes) });
        m.mark('goal', V(g, BOX, 0.5), 'objective', LABEL.box);
        await m.until(() => !!m.data.full);
        m.did();
        m.goal([...GOAL.light[0]], [...GOAL.light[1]], { way: false, nudge: line(m, NUDGE.light) });
        m.mark('goal', V(g, LAMP, 1.3), 'objective', LABEL.lamp);
        await m.until(() => h.lit);
        m.did();
        g.ui.unmark('goal');
        const A = V(g, ROAD),
          B = V(g, YURTS);
        m.mark('A', A, 'place', LABEL.bagsA);
        m.mark('B', B, 'place', LABEL.bagsB);
        const near = (p: typeof A) => !!w.signs.last?.at && w.signs.last.sign === 'go' && Math.hypot(w.signs.last.at.x - p.x, w.signs.last.at.z - p.z) < 6;
        w.signs.last = null;
        meant(m, A, B);
        m.goal([...GOAL.place[0]], [...GOAL.place[1]], { way: false, nudge: line(m, NUDGE.place) });
        let here: typeof A | null = null;
        await m.until(() => !!(here = near(A) ? A : near(B) ? B : null));
        const other = here === A ? B : A;
        w.team.sign('go', here!, [pal, mate(m, 'nabi')!]);
        w.team.sign('go', other, [mate(m, 'sabur')!]);
        chat(m, HOLD.other);
        m.did();
        await m.wait(2.5);
      },
    },
    {
      id: 'wave1',
      back: async (m) => {
        await atHill(m, 'wave1');
      },
      enter: async (m) => {
        checkpoint(m, 'wave1');
        await ready(m, 1.28);
        later(m, T.east);
        const h = hold(m),
          k = keep(m);
        music(m, 'chase');
        chat(m, HOLD.east);
        h.come(EAST, k.mode === 'all' ? 6 : 4, 0.42);
        await wave(m, GOAL.hold, () => h.left);
        music(m, 'tense');
        chat(m, HOLD.pause);
        await m.wait(9);
      },
    },
    {
      id: 'wave2',
      back: async (m) => {
        await atHill(m, 'wave2');
      },
      enter: async (m) => {
        checkpoint(m, 'wave2');
        await ready(m, -0.1);
        later(m, T.south);
        const g = m.g,
          h = hold(m),
          k = keep(m);
        music(m, 'chase');
        m.warn(line(m, HOLD.south));
        m.data.full = 0;
        h.come(SOUTH, k.mode === 'all' ? 7 : 5, 0.42);
        await m.wait(m.tries > 1 ? 14 : 8);
        const t = h.drive();
        m.warn(line(m, HOLD.truck));
        let burnt = false;
        await wave(
          m,
          (n) => (t.fate ? GOAL.hold(n) : h.left ? GOAL.truck(h.left) : GOAL.truckOnly),
          () => {
            if (t.fate && !burnt) {
              burnt = true;
              chat(m, HOLD.burnt);
            }
            return h.left + (t.fate ? 0 : 1);
          },
        );
        chat(m, HOLD.over);
        music(m, 'explore');
        await heard(m, 7);
        g.player.setControl(false);
        await m.guard(g.ui.fade(1, 0.8));
        await W(m).clock.travel(T.sun - 3, [...HILL.yurt] as [string, string]);
      },
    },
    {
      id: 'dawn',
      back: async (m) => {
        const w = await atHill(m, 'dawn');
        w.clock.skip(T.sun - 3);
      },
      enter: async (m) => {
        const g = m.g,
          w = W(m),
          P = g.player,
          k = keep(m),
          post = w.posts.get('yurt')!,
          h = hold(m),
          pal = mate(m, 'pal')!;
        h.lit = false;
        h.clear();
        w.clock.hide = true;
        w.clock.on = false;
        w.team.held = true;
        w.signs.off = true;
        const a = by(HILLS.yurt, 2.6, 0.9),
          b = by(HILLS.yurt, 3.7, 0.2),
          c = by(HILLS.yurt, -2.9, 0.3);
        m.put(on(g, a, post.yaw));
        together(m, b, post.yaw);
        pal.place(b[0], b[1], post.yaw);
        mate(m, 'sabur')!.place(c[0], c[1], post.yaw);
        const far = spot(g, 'big_base'),
          y = P.position.y,
          cam = (s: number, f: number, up: number): [number, number, number] => {
            const q = by(HILLS.yurt, s, f);
            return [q[0], y + up, q[1]];
          };
        /* the sky turns by itself, that costs less than setting it */ g.sky.set(sky(T.sun - 3));
        g.sky.rate = 0.9;
        void g.ui.fade(0, 1.2);
        music(m, 'tense');
        const v = two(
            m,
            () => P.position,
            () => pal.pos,
          ),
          cliff: [number, number, number] = [far.x, far.y + 26, far.z];
        const out = (q: { do?: () => void }) => {
          g.audio.play('speaker_on', { vol: 0.5 });
          q.do?.();
        };
        await m.scene([
          beat(m, DAWN.qader, { from: cam(3.6, -7.5, 2.4), to: cam(3, -6.6, 2.3), look: cliff, fov: 40, dur: 8, ease: 'linear' }, { do: () => out({}) }),
          beat(
            m,
            DAWN.fire,
            { from: cam(1.9, 5.2, 1.1), to: cam(1.7, 4.9, 1.15), look: cam(0, 0, 1.2), fov: 40, dur: 4, ease: 'linear' },
            { do: () => out({}) },
          ),
          {
            secs: 3.4,
            cam: { from: cam(-1.5, -4.2, 1.7), to: cam(-1.4, -3.9, 1.7), look: cam(0, 1, 1.25), fov: 42, dur: 4, ease: 'linear' },
            do: () => g.audio.music(null as never),
          },
          beat(m, DAWN.again, v.both, { do: () => out({}) }),
          {
            secs: 5,
            cam: { from: cam(0.5, 12, 7), to: cam(0.5, 20, 9), look: cliff, fov: 26, dur: 6, ease: 'linear' },
            do: () => {
              g.sky.set(sky(T.sun + 22));
              g.sky.rate = 0.5;
              g.audio.play('rooster', { vol: 0.5 });
              g.audio.play('speaker_off', { vol: 0.4 });
              music(m, 'explore');
            },
          },
          beat(m, DAWN.sun, v.a),
          beat(m, DAWN.pins, v.b),
          beat(m, DAWN.doors, { from: cam(5.5, -5.5, 2.2), to: cam(5, -5, 2.6), look: cliff, fov: 44, dur: 8, ease: 'linear' }),
        ]);
        m.facts = [
          [COUNT.time, took(k.t)],
          [FACTS.plan, k.mode === 'all' ? [...MAP.all[0]] : [k.order.map((id) => HILL[id][0]).join(', '), k.order.map((id) => HILL[id][1]).join('، ')]],
          [FACTS.quiet, num(k.loud.filter((id) => id !== k.order[2]).length)],
        ];
      },
    },
  ],
} satisfies Mission as TaleMission;
export default M;
