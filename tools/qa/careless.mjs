// The careless robot: plays a mission of Sangar with the good robot (bot.mjs, missions.mjs) and makes the mistakes of a hurried player on top. It finds what blocks and what drags, never whether something is fun, clear or fair.
// Usage: node tools/qa/careless.mjs s10_hills [5 runs] [--seed 3] [--step 4: this step alone, 120 s] [--with upright,loses] [--steps: every checkpoint alone]   or: careless.mjs all
//        npm run replay -- careless:s10_hills     careless:s10_hills.3 plays only step 3 (counted from 0), careless:s10_hills.steps every checkpoint alone, careless:s10_hills.seed7 one run
// Mistakes: upright never crouches, idle does nothing for 20 to 45 s, back goes 20 to 60 m back or to the side and returns, hasty runs, skips scenes and leaves talks, deaf presses no key that was just taught for 60 s, loses is beaten once at each checkpoint.
// After two losses in one step he listens and plays that step well. He is never helped: where the good robot would be put at its goal, he may look for a way round on his own feet, or the run ends there.
// FAIL blocks or breaks, NOTE drags. SHOTS=1: a picture at each finding. REAL=1: the real clock. Results: work/careless/<id>.json
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  DIR = path.join(ROOT, 'src/game/sangar/missions'),
  OUT = path.join(ROOT, 'work/careless'),
  HABITS = ['upright', 'idle', 'back', 'hasty', 'deaf', 'loses'];

/** Runs in the page. o: { id, step, habits, seed, limit, alone } */
async function careless(o) {
  const g = window.__game,
    B = window.__bot,
    now = () => performance.now() / 1000,
    dice = (a) => () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    roll = dice(o.seed * 7919 + 1),
    span = (a, b) => a + (b - a) * roll(),
    flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  Math.random = dice(o.seed * 104729 + 7);
  const { Nav } = await import('/src/actors/nav.ts'),
    nav = new Nav(g);
  const C = (window.__care = { over: '', finds: [], lost: [], steps: [], done: [] }),
    P = g.player,
    real = window.__ch2,
    crumbs = [];
  let S = null,
    calm = false,
    act = null,
    nextIdle = now() + span(40, 90),
    nextBack = now() + span(30, 80),
    failT = 0,
    kill = null,
    spoke = false;
  const beaten = new Set(),
    taught = new Set(),
    ways = new Map();
  const has = (h) => o.habits.includes(h) && !calm;
  const at = () => [P.position.x, P.position.y, P.position.z].map((n) => +n.toFixed(1));
  const find = (kind, what, more = {}) =>
    C.finds.push({ kind, step: S?.id ?? '', at: at(), what, goal: B.obj(), t: S ? Math.round(now() - S.t0) : 0, ...more });
  const end = (why) => {
    C.over ||= why;
    if (S) C.done.push(S);
    S = null;
  };
  const CODE = { E: 'KeyE', C: 'KeyC', Q: 'KeyQ', Shift: 'ShiftLeft' },
    code = (k) => CODE[k] ?? (/^[A-Z]$/.test(k) ? 'Key' + k : /^\d$/.test(k) ? 'Digit' + k : k),
    deaf = (k) => has('deaf') && S && now() - S.t0 < 60 && taught.has(k);
  const dumb = (k) => (k === 'KeyC' && has('upright') && !P.crouching) || deaf(k);
  const sim = g.input.sim.bind(g.input);
  g.input.sim = (k, on) => {
    if (on && dumb(k)) return;
    sim(k, on);
  };
  const lesson = (R) => {
    const teach = R.teach;
    R.teach = function (id, text, ...r) {
      for (const m of text[0].matchAll(/\{(\w+)\}/g)) taught.add(code(m[1]));
      return teach.call(this, id, text, ...r);
    };
  };

  /** Points of a way round everything solid, or null. */
  const route = (to) => {
    const p = P.position,
      pts = [{ x: p.x, z: p.z }];
    let y = p.y;
    for (let i = 0; i < 6; i++) {
      const a = pts[pts.length - 1],
        d = flat(a, to),
        f = Math.min(1, 45 / (d || 1)),
        l = nav.path(a.x, a.z, a.x + (to.x - a.x) * f, a.z + (to.z - a.z) * f, y);
      for (let j = 0; j < 400 && !l.length; j++) nav.step(4);
      if (!l.length) return null;
      pts.push(...l.map(([x, z]) => ({ x, z })));
      const b = pts[pts.length - 1];
      y = g.world.floorAt(b.x, b.z, y + 1.5);
      if (flat(b, to) < 3) break;
      if (flat(a, b) < 1) return null;
    }
    return pts.slice(1);
  };
  /** Goes along points on his own feet, with no wall in his way unless there is one. False: he can't. */
  const follow = (t, A, run) => {
    const q = A.way[A.i];
    if (!q) return true;
    const d = flat(q, P.position);
    if (A.k !== A.i) [A.k, A.near, A.t] = [A.i, d, now()];
    if (d < A.near - 0.3) [A.near, A.t] = [d, now()];
    if (d < 0.8) {
      A.i++;
      return A.i >= A.way.length;
    }
    if (now() - A.t > 12) return null;
    P.camera.yaw = Math.atan2(q.x - P.position.x, q.z - P.position.z);
    const slow = now() - A.t;
    t.hold('KeyW', run ? 'ShiftLeft' : '', slow > 1.5 ? (Math.floor(slow / 1.5) % 2 ? 'KeyD' : 'KeyA') : '', slow > 3 && slow % 1.2 < 0.3 ? 'Space' : '');
    return false;
  };
  const stray = (metres) => {
    const way = [];
    let d = 0;
    for (let i = crumbs.length - 1; i >= 0 && d < metres; i--) {
      if (way.length) d += flat(crumbs[i], way[way.length - 1]);
      way.push(crumbs[i]);
    }
    if (d < 6) return null;
    return { kind: 'back', way, i: 0, wait: span(2, 9), metres: Math.round(d), run: roll() < 0.5, from: at() };
  };
  /** Off to one side, wherever that leads, until something stops him. He comes back by his own steps, or by any way there is. */
  const aside = (metres) => {
    const c = crumbs[Math.max(0, crumbs.length - 6)] ?? P.position,
      { x, z } = P.position,
      yaw = Math.atan2(x - c.x, z - c.z) + (roll() < 0.5 ? -1 : 1) * span(0.9, 2.2);
    return {
      kind: 'aside',
      way: [],
      trail: [{ x, z }],
      yaw,
      metres: Math.round(metres),
      until: now() + metres / 3 + 6,
      i: 0,
      wait: span(2, 9),
      from: at(),
      x,
      z,
      t0: now(),
    };
  };
  /** What a player does between walls: runs and jumps in every direction, first towards the goal. True while it lasts. */
  const climb = (t) => {
    const n = Math.floor((now() - act.t0) / 5),
      p = P.position;
    if (flat(act, p) > 14) {
      find('NOTE', 'walls all round, only a jump gets him out', { from: act.from });
      act = null;
      return false;
    }
    if (n > 7) {
      find('FAIL', `stuck (${act.why}) on the way to ${act.to}, also with jumps in every direction`, { from: act.from });
      end('stuck');
      act = null;
      return true;
    }
    P.camera.yaw = act.yaw + (Math.ceil(n / 2) * (n % 2 ? 1 : -1) * Math.PI) / 4;
    t.hold('KeyW', 'ShiftLeft', (now() - act.t0) % 1.2 < 0.3 ? 'Space' : '');
    return true;
  };
  /** A mistake that takes his whole attention. True while it lasts. */
  const busy = (t) => {
    const T = now();
    if (!act) {
      if (has('idle') && T > nextIdle) act = { kind: 'idle', until: T + span(20, 45) };
      else if (P.state === 'foot' && ((has('back') && T > nextBack) || (has('hasty') && g.ui.talking && !spoke && roll() < 0.35))) {
        const far = has('back') && T > nextBack;
        act = far && roll() < 0.5 ? aside(span(20, 45)) : stray(far ? span(25, 60) : span(8, 15));
        nextBack = T + (act ? span(60, 150) : 12);
      }
      spoke = !!g.ui.talking;
      if (!act) return false;
      g.input.mouse.right = false;
    }
    if (act.kind === 'idle') {
      t.hold();
      if (T < act.until) return true;
      nextIdle = T + span(40, 90);
      act = null;
      return false;
    }
    if (P.state !== 'foot') {
      act = null;
      return false;
    }
    if (act.kind === 'aside' && !act.stand && !act.home) {
      const p = P.position;
      if (flat(act.trail[act.trail.length - 1], p) > 0.8) act.trail.push({ x: p.x, z: p.z });
      if (flat(act, p) > 0.6) Object.assign(act, { x: p.x, z: p.z, t0: T });
      if (T > act.until || T - act.t0 > 2.5 || flat(act.trail[0], p) > act.metres) act.stand = T + act.wait;
      P.camera.yaw = act.yaw;
      t.hold('KeyW', 'ShiftLeft', T - act.t0 > 1.2 ? 'Space' : '');
      return true;
    }
    if (act.stand) {
      t.hold();
      if (T > act.stand) {
        act.stand = 0;
        act.home = true;
        act.way = (act.trail ?? act.way.slice(0, act.i)).slice().reverse();
        act.i = 0;
        act.k = -1;
      }
      return true;
    }
    if (act.kind === 'climb') return climb(t);
    const r = follow(t, act, act.run);
    if (r === false) return true;
    if (act.kind === 'round') {
      if (r) find('NOTE', `the straight way is shut, he found a way round of ${act.metres} m`, { from: act.from });
      else find('FAIL', `stuck on the way to ${act.to.map(Math.round)}, also with a way round`, { from: act.from });
      if (!r) end('stuck');
      act = null;
      return true;
    }
    if (act.home) {
      const way = r === null && !act.again && route(act.way[act.way.length - 1]);
      if (way) {
        act = { ...act, way, i: 0, k: -1, again: at() };
        return true;
      }
      /* a drop nobody climbs is no trap while there is a way on: if there is none, the good robot gets stuck here, and that is a FAIL */
      if (r === null) find('NOTE', `went ${act.kind}, no way leads back up from here, he goes on`, { from: act.from });
      else if (act.again)
        find('NOTE', `went ${act.kind}; at ${act.again[0]},${act.again[2]} the same steps did not lead back, another way did`, { from: act.from });
      act = null;
      return false;
    }
    if (r === null && act.i < 2) {
      act = null;
      return false;
    }
    act.stand = T + act.wait;
    return true;
  };
  const climbed = new Set();
  /** The good robot gives up here: a way round on foot, then a jump over the walls, or it is a finding. */
  const stuck = (e) => {
    const k = [S?.id, ...e.to.map((n) => Math.round(n / 8))].join(),
      n = (ways.get(k) ?? 0) + 1;
    ways.set(k, n);
    const p = P.position,
      to = { x: e.to[0], z: e.to[1] },
      way = /foot/.test(e.why) && n < 3 && P.state === 'foot' ? route(to) : null;
    if (way) {
      const all = [p, ...way];
      act = { kind: 'round', way, i: 0, to: e.to, from: at(), run: true, metres: Math.round(way.reduce((s, q, i) => s + flat(q, all[i]), 0)) };
    } else if (/foot/.test(e.why) && P.state === 'foot' && !climbed.has(k)) {
      climbed.add(k);
      ways.delete(k);
      act = { kind: 'climb', x: p.x, z: p.z, yaw: Math.atan2(to.x - p.x, to.z - p.z), t0: now(), to: e.to, why: e.why, from: at() };
    } else {
      find('FAIL', `stuck (${e.why}) on the way to ${e.to}`, { walls: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => reach(i * 45)) });
      end('stuck');
    }
  };
  /** Metres that are free in a direction, seen from his chest: 0 is +z, 90 is +x. */
  const reach = (deg) => {
    const a = (deg * Math.PI) / 180,
      p = P.position;
    for (let d = 0.5; d < 8; d += 0.5) if (nav.inBuilding(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 0.3)) return d;
    return 8;
  };

  window.__ch2 = new Proxy(real, {
    get: (own, s) => {
      if (typeof s !== 'string' || !s.includes('/')) return own[s];
      return (t) => {
        if (C.over || now() < (kill?.still ?? 0)) return void t.hold();
        if (deaf('KeyW') && P.state === 'foot') return void t.hold(); /* else he would seem to be stuck */
        if (busy(t)) return;
        const u = { ...t, tap: (k, every) => (dumb(k) ? true : t.tap(k, every)), walk: (q, k, run, stop) => t.walk(q, k, run !== false || has('hasty'), stop) },
          r = own[s] ? own[s](u) : false,
          M = g.input.mouse;
        if (deaf('Click')) M.leftHit = false;
        if (deaf('RightClick')) M.right = false;
        return r;
      };
    },
  });

  g.on('mission:fail', (e) => {
    const meant = !!kill?.hit;
    C.lost.push({
      step: S?.id ?? '',
      at: at(),
      why: e.reason,
      tip: (kill?.tip ?? g.missions.run?.tip)?.[0] ?? '',
      meant,
      habits: o.habits.filter(has),
      t: S ? Math.round(now() - S.t0) : 0,
    });
    if (!/\w{3}/.test(e.reason) || /went wrong with the story/.test(e.reason)) {
      find('FAIL', `lost without a reason: "${e.reason}"`);
      return end('broken');
    }
    failT = now();
    kill = null;
    act = null;
    crumbs.length = 0;
    /* a new try counts from its beginning */ if (S) S.still = 0;
    if (S && !meant) {
      S.lost++;
      if (S.lost >= 2) calm = true;
      if (S.lost >= 6) {
        find('FAIL', `lost ${S.lost} times in this step, the last ${S.lost - 2} without a mistake`);
        end('lost');
      }
    }
  });
  g.on('mission:pass', () => {
    end('pass');
  });
  g.on('game:end', () => end('pass'));

  const news = () => {
    const l = [];
    l.push(
      'line ' + B.sub(),
      'goal ' + B.obj(),
      'key ' + (g.interact.current?.label ?? ''),
      'help ' + (document.querySelector('.b-teach:not([hidden])')?.textContent ?? ''),
    );
    for (const m of g.ui.marks.values()) {
      const q = typeof m.pos === 'function' ? m.pos() : m.pos;
      if (q && m.kind !== 'enemy') l.push(`mark ${m.id} ${Math.round(q.x / 6)} ${Math.round(q.z / 6)}`);
    }
    for (const n of g.npcs.list) if (n.hostile && !n.down && n.position.distanceTo(P.position) < 45) l.push('foe ' + n.id);
    for (const e of document.querySelectorAll('.b-toast:not(.out)')) l.push('note ' + e.textContent);
    return l;
  };
  let last = now(),
    look = 0,
    enter = 0;
  const watch = () => {
    if (C.over) return;
    requestAnimationFrame(watch);
    const T = now(),
      dt = Math.min(0.1, T - last),
      r = g.missions.run;
    last = T;
    if (!r || g.paused) return;
    if (!lesson.done) {
      lesson.done = true;
      lesson(Object.getPrototypeOf(r));
    }
    const scene = B.scene(),
      free = (P.state === 'foot' || P.state === 'vehicle') && !scene && !g.ui.blocking,
      fade = document.querySelector('.b-fade'),
      black = fade ? +fade.style.opacity : 0;
    if (failT) {
      /* the card goes with a key, as soon as anybody could press it */ if (T - enter > 0.4 && T - failT > 0.5) {
        enter = T;
        B.tap('Enter');
      }
      if (!r.over && free && black < 0.1) {
        const d = T - failT;
        C.lost[C.lost.length - 1].back = +d.toFixed(1);
        if (d > 3) find('FAIL', `${d.toFixed(1)} s from the loss to playing again`);
        failT = 0;
        last = T;
      } else if (T - failT > 60) {
        find('FAIL', 'after a loss the checkpoint does not come back');
        end('no way back');
      }
      return;
    }
    if (r.over) return;
    const id = r.mission.steps[r.step]?.id;
    if (!S || S.id !== id) {
      if (S) C.done.push(S);
      S = {
        id,
        n: r.step,
        t0: T,
        secs: 0,
        still: 0,
        dull: 0,
        dullAt: null,
        goal: '',
        goalT: 0,
        goalMax: 0,
        goalOf: '',
        walk: 0,
        walkMax: 0,
        scene: 0,
        sceneMax: 0,
        shut: 0,
        lost: 0,
        seen: new Set(),
      };
      calm = false;
      taught.clear();
      if (r.mission.steps[r.step].back && has('loses') && !beaten.has(id)) {
        beaten.add(id);
        kill = { at: 0, wait: span(5, 20) };
      }
    }
    if (free) S.free = true;
    if (!free && (S.free || r.step > 0 || C.done.length)) S.shut += dt;
    S.all = (S.all ?? 0) + dt;
    if (scene) {
      S.scene += dt;
      S.sceneMax = Math.max(S.sceneMax, S.scene);
      if (o.habits.includes('hasty') && T - enter > 0.8) {
        enter = T;
        B.tap('Enter');
      }
    } else S.scene = 0;
    if (kill && free) {
      kill.at ||= T + kill.wait;
      if (T > kill.at && !kill.hit) {
        kill = { ...kill, hit: T, still: T + 5, tip: r.tip };
        if (P.vehicle) P.vehicle.damage(1e5);
        else P.damage(1e5);
      } else if (kill.hit && T > kill.hit + 6 && !kill.twice) {
        kill.twice = true;
        P.damage(1e5);
      }
    }
    if (kill?.hit && T > kill.hit + 25) {
      find('FAIL', 'he was beaten, and the mission did not end');
      return end('not lost');
    }
    if (free && !P.vehicle) {
      const c = crumbs[crumbs.length - 1],
        d = c ? flat(c, P.position) : 9;
      if (c && d > 6) crumbs.length = 0;
      if ((!act || act.kind === 'round') && (d > 1 || !c)) crumbs.push({ x: P.position.x, z: P.position.z });
      if (crumbs.length > 200) crumbs.shift();
    } else if (P.vehicle) crumbs.length = 0;
    const own = !act || act.kind === 'round';
    if (own || scene) {
      S.secs += dt;
      if (free) S.still += dt;
      if (B.obj() !== S.goal) [S.goal, S.goalT] = [B.obj(), 0];
      else if (S.goal && free && (S.goalT += dt) > S.goalMax) [S.goalMax, S.goalOf] = [S.goalT, S.goal];
      const go = free && !P.vehicle && Math.hypot(P.velocity.x, P.velocity.z) > 1;
      S.walk = go ? S.walk + dt : (S.halt = (go ? 0 : (S.halt ?? 0)) + dt) > 2 ? 0 : S.walk;
      if (go) S.halt = 0;
      S.walkMax = Math.max(S.walkMax, S.walk);
    }
    if ((look += dt) > 0.25) {
      look = 0;
      for (const k of news())
        if (!S.seen.has(k)) {
          S.seen.add(k);
          if (/\s\S/.test(k)) S.still = 0;
        }
    }
    if (scene) S.still = 0;
    if (S.still > S.dull) [S.dull, S.dullAt] = [S.still, at()];
    if (S.still > 90 && !calm) {
      calm = true;
      if (o.habits.length) find('NOTE', `90 s with nothing new, now he plays well (${o.habits.join(', ')})`);
    }
    if (S.still > 240) {
      find('FAIL', 'nothing new for 240 s, the step has no end');
      return end('no end');
    }
    if (S.secs > o.limit * 1.5) {
      find('FAIL', `the step neither ends nor is lost in ${Math.round(S.secs)} s`);
      return end('no end');
    }
    if (o.alone && T - (C.t0 ??= T) > 120 && (!S || S.still < 15)) return end('time');
  };
  requestAnimationFrame(watch);
  C.hook = () => {
    const A = B.auto;
    A.tele.push = (e) => {
      setTimeout(() => C.over || stuck(e), 0);
      throw new Error('not helped');
    };
  };
  C.state = () => ({
    over: C.over,
    finds: C.finds.length,
    step: S?.id,
    secs: S ? Math.round(S.secs) : 0,
    at: at(),
    act: act?.kind,
    goal: B.obj(),
    err: /not helped/.test(B.auto?.err ?? '') ? '' : B.auto?.err,
  });
  C.result = () => ({
    checks: g.missions.tale.steps(o.id).flatMap((s, i) => (s.back ? [i] : [])),
    ...C,
    steps: C.done.map(({ seen, goal, goalT, walk, scene, still, halt, free, ...s }) => ({ ...s, news: seen.size })),
  });
  window.__speed = 0;
  g.missions.start(o.id, o.step);
}

/** Reads the good robot out of missions.mjs, so that there is only one of it. */
function good() {
  const s = fs.readFileSync(path.join(import.meta.dirname, 'missions.mjs'), 'utf8'),
    cut = (n) => {
      const m = s.match(new RegExp(`^(?:async )?function ${n}\\(\\) \\{[\\s\\S]*?^\\}`, 'm'));
      if (!m) throw new Error(`${n}() is not in missions.mjs any more`);
      return m[0];
    };
  return { inject: cut('inject'), autopilot: cut('autopilot') };
}
const text = (e) => (e.at?.length ? `${e.at[0]},${e.at[2]}` : '-');

async function play({ launch, bots, bot, id, step, habits, seed, alone, shots }) {
  const { inject, autopilot } = good(),
    errs = [],
    odd = new Map(),
    b = await launch(),
    t0 = Date.now();
  let R = null;
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 750 } });
    await p.routeWebSocket(/.*/, () => {});
    p.on('pageerror', (e) => errs.push((e.stack ?? e.message).slice(0, 400)));
    p.on('console', (m) => {
      const s = m.text().slice(0, 400);
      if (/^\[mission /.test(s)) errs.push(s);
      else if (m.type() === 'error' || /^clean-up/.test(s)) odd.set(s, (odd.get(s) ?? 0) + 1);
    });
    await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa`, { waitUntil: 'load', timeout: 240000 });
    await p.waitForFunction('window.__ready', null, { timeout: 400000 });
    const t1 = Date.now();
    await p.evaluate(`(${inject})()`);
    await p.evaluate(`(${bots})()`);
    await p.evaluate(`(${bot.bots})()`);
    await p.evaluate(careless, { id, step, habits, seed, limit: bot.limit ?? 900, alone });
    await p.evaluate(`(${autopilot})().then(() => __care.hook())`);
    let seen = 0,
      told = '',
      s;
    do {
      await p.waitForTimeout(500);
      s = await p.evaluate(() => __care.state());
      if (s.err && !errs.includes(s.err)) errs.push(s.err);
      if (process.env.TALK && s.step !== told) console.log(`      ${((Date.now() - t1) / 1000).toFixed(0)} s`, (told = s.step), JSON.stringify(s));
      if (shots && s.finds > seen) {
        const look = p.evaluate(() => window.__look?.());
        await p.waitForTimeout(40);
        await look;
        await p.screenshot({ path: path.join(OUT, `${id}-${seed}-${s.finds}.png`) }).catch(() => {});
      }
      seen = s.finds;
    } while (!s.over);
    R = await p.evaluate(() => __care.result());
    R.real = [t1 - t0, Date.now() - t1].map((n) => Math.round(n / 1000));
  } catch (e) {
    R ??= { over: 'broken', finds: [], lost: [], steps: [] };
    R.finds.push({ kind: 'FAIL', step: '', at: [], what: 'the test broke off: ' + e.message.slice(0, 200) });
  } finally {
    await b.close().catch(() => {});
  }
  for (const e of new Set(errs)) R.finds.push({ kind: 'FAIL', step: '', at: [], what: 'error in the page: ' + e.replace(/\s+/g, ' ') });
  for (const [e, n] of odd) R.finds.push({ kind: 'NOTE', step: '', at: [], what: `${n} x in the console: ${e.replace(/\s+/g, ' ').slice(0, 200)}` });
  return { seed, habits, step, alone, ...R };
}

/** What drags, from the numbers of one run. */
function drags(r, id) {
  const long = /^s(01|12|14)_/.test(id),
    l = [],
    note = (s, what, at = []) => l.push({ kind: 'NOTE', step: s.id, at, what });
  for (const s of r.steps) {
    if (s.dull > 45) note(s, `${Math.round(s.dull)} s with nothing new`, s.dullAt);
    if (s.sceneMax > 45 && !long) note(s, `a scene of ${Math.round(s.sceneMax)} s`);
    if (s.goalMax > 90) note(s, `the same goal for ${Math.round(s.goalMax)} s: ${s.goalOf}`);
  }
  for (const q of r.lost) if (!q.meant && !q.tip) l.push({ kind: 'NOTE', step: q.step, at: q.at, what: `lost without advice: ${q.why}` });
  const all = r.steps.reduce((a, s) => a + (s.all ?? 0), 0),
    shut = r.steps.reduce((a, s) => a + s.shut, 0);
  if (r.over === 'pass' && !r.lost.length && !r.habits.includes('hasty') && shut / all > 0.1)
    l.push({
      kind: 'NOTE',
      step: '',
      at: [],
      what: `${Math.round((shut / all) * 100)} % without control (${Math.round(shut)} of ${Math.round(all)} s: ${r.steps.map((s) => `${s.id} ${Math.round(s.shut)}`).join(', ')})`,
    });
  return l;
}

async function main() {
  const args = process.argv.slice(2),
    opt = (k) => {
      const i = args.indexOf(k);
      return i < 0 ? null : args.splice(i, 2)[1];
    },
    flag = (k) => args.includes(k) && !!args.splice(args.indexOf(k), 1),
    seedIn = opt('--seed'),
    only = opt('--step'),
    pick = opt('--with')?.split(',').filter(Boolean),
    all5 = flag('--steps'),
    [what = '', runs] = args,
    [name, last] = what.split(/[./]/),
    each = all5 || last === 'steps',
    lone = last?.match(/^seed(\d+)$/)?.[1],
    seed0 = +(lone ?? seedIn ?? 1),
    part = each || lone ? undefined : last,
    shots = !!process.env.SHOTS;
  if (!process.env.REAL) Object.assign(process.env, { BLIND: '1', FAST: '1', ...(shots ? {} : { DARK: '1' }) });
  process.env.LONG ||= '15';
  const { launch } = await import('./browser.mjs'),
    { bots } = await import('./chapter2.mjs'),
    ids = fs.readdirSync(DIR).filter((f) => fs.existsSync(path.join(DIR, f, 'bot.mjs')) && (name === 'all' || 's' + f === name || f === name));
  if (!ids.length) {
    console.log(`FAIL  no bot.mjs for ${name || 'nothing'}`);
    process.exit(1);
  }
  const bad = pick?.find((h) => !HABITS.includes(h));
  if (bad) throw new Error(`no such mistake: ${bad}. There are ${HABITS.join(', ')}`);
  fs.mkdirSync(OUT, { recursive: true });
  let fails = 0;
  for (const f of ids) {
    const id = 's' + f,
      bot = await import(pathToFileURL(path.join(DIR, f, 'bot.mjs')).href),
      one = part ?? only,
      list = [];
    const n = +(runs ?? (one != null || lone ? 1 : 5));
    for (let i = 0; i < n; i++) {
      const seed = seed0 + i,
        /* each mistake comes in its turn, two or three at a time */ mix = pick ?? [
          HABITS[seed % 6],
          HABITS[(seed + 2 + (seed % 2)) % 6],
          ...(seed % 3 ? [HABITS[(seed + 5) % 6]] : []),
        ];
      list.push({ seed, habits: [...new Set(mix)], step: +(one ?? 0), alone: one != null });
    }
    if (each) list.splice(0, 99, { seed: seed0, habits: pick ?? [HABITS[1], HABITS[2]], step: 0, alone: true });
    const all = [];
    for (const q of list) {
      const r = await play({ launch, bots, bot, id, shots, ...q });
      all.push(r);
      if (each && list.length === 1)
        list.push(
          ...(r.checks ?? [])
            .filter(Boolean)
            .map((step, i) => ({ seed: seed0 + i + 1, habits: pick ?? [HABITS[i % 5], HABITS[(i + 2) % 5]], step, alone: true })),
        );
      console.log(
        `${id} seed ${q.seed} (${q.habits.join(', ')})${q.alone ? ` step ${q.step}` : ''}: ${r.over}, ${r.steps.map((s) => `${s.id} ${Math.round(s.all ?? 0)}`).join(', ')} s of the game; ${r.real?.join(' + ') ?? '?'} s real`,
      );
      for (const e of [...r.finds, ...drags(r, id)]) {
        if (e.kind === 'FAIL') fails++;
        console.log(`${e.kind}  ${id}/${e.step}  at ${text(e)}  ${e.what}${e.goal && /stuck|end/.test(e.what) ? `  [goal: ${e.goal}]` : ''}  (seed ${q.seed})`);
      }
      for (const l of r.lost)
        console.log(
          `      ${l.meant ? 'beaten on purpose' : 'lost'} in ${l.step} at ${text(l)} after ${l.t} s, back in play after ${l.back ?? '?'} s: ${l.why}${l.tip ? ` [${l.tip}]` : ''}`,
        );
      fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify(all, null, 1));
    }
    const deaths = all.flatMap((r) => r.lost.filter((l) => !l.meant).map((l) => ({ ...l, seed: r.seed })));
    for (const d of deaths) {
      const same = deaths.filter((e) => e.step === d.step && Math.hypot(e.at[0] - d.at[0], e.at[2] - d.at[2]) < 5);
      if (same.length <= 3 || same.some((e) => e.told)) continue;
      same.forEach((e) => (e.told = true));
      fails++;
      console.log(
        `FAIL  ${id}/${d.step}  at ${text(d)}  lost ${same.length} times within 5 m: ${[...new Set(same.map((e) => e.why))].join(' / ')}  (seeds ${[...new Set(same.map((e) => e.seed))]})`,
      );
    }
    if (!fails) console.log(`PASS  ${id}`);
  }
  /* with this word GitHub does not play it all a second time only to find the same */ console.log(fails ? `STOPPED: FAILED, ${fails} found` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
}
await main();
