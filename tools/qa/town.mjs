// The rules of the occupied town (src/game/town), each tried once without a picture: BLIND=1 FAST=4 node tools/qa/town.mjs [words of one test]
// node tools/qa/town.mjs --shots <dir> draws whole pictures of it instead (slow without a graphics chip).
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
const args = process.argv.slice(2),
  shots = args.indexOf('--shots'),
  dir = shots >= 0 ? args[shots + 1] : '',
  only = (shots >= 0 ? args[shots + 2] : args[0]) ?? '',
  base = process.env.URL_BASE ?? 'http://localhost:5199';
const b = await launch(),
  errs = new Map();
let failed = 0;
/** Opens the game in this state of the town. */
const open = async (q, w = 1200, h = 700) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('console', (m) => {
    if (m.type() === 'error') errs.set(m.text().slice(0, 300), 1);
  });
  p.on('pageerror', (e) => errs.set('PAGEERROR ' + (e.stack ?? e.message).slice(0, 500), 1));
  await p.goto(`${base}/?${q}`, { timeout: 60000 });
  await p.waitForFunction('window.__ready', null, { timeout: 280000 });
  await p.evaluate(HELP);
  return p;
};
const HELP = () => {
  const g = window.__game,
    T = g.town,
    P = g.player,
    Q = (window.Q = { g, T, P, amb: g.npcs.ambient, frames: 0, said: [] }),
    count = () => {
      Q.frames++;
      requestAnimationFrame(count);
    };
  count();
  const say = g.ui.say.bind(g.ui);
  g.ui.say = (who, line, ...r) => {
    Q.said.push([who, Array.isArray(line) ? line[0] : line]);
    return say(who, line, ...r);
  };
  Q.until = (f, secs = 12) =>
    new Promise((ok) => {
      const end = Q.frames + secs * 60,
        t = setInterval(() => {
          let v = false;
          try {
            v = f();
          } catch {
            /* not there yet */
          }
          if (v || Q.frames >= end) {
            clearInterval(t);
            ok(v);
          }
        }, 8);
    });
  Q.nap = (s) => Q.until(() => false, s);
  Q.tap = async (k) => {
    g.input.sim(k, true);
    await Q.nap(0.08);
    g.input.sim(k, false);
    await Q.nap(0.08);
  };
  Q.walk = async (secs, run) => {
    g.input.sim('KeyW', true);
    if (run) g.input.sim('ShiftLeft', true);
    await Q.nap(secs);
    g.input.sim('KeyW', false);
    g.input.sim('ShiftLeft', false);
  };
  Q.post = (i) => T.posts.get(i);
  /** Before (z < 0) or behind the pole of a post. */ Q.at = async (i, x, z, look = 0) => {
    const [a, c] = T.place.posts[i];
    P.teleport(a + 25, c);
    await Q.until(() => Q.post(i)?.men.every((m) => m.n.rig), 20);
    const p = Q.post(i),
      [X, Z] = p.at(x, z);
    P.teleport(X, Z, p.yaw + look);
    P.camera.yaw = p.yaw + look;
    await Q.nap(0.4);
    return p;
  };
  /** A patrol close by, coming towards him. */ Q.patrol = async () => {
    for (let i = 0; i < 40 && !T.patrols.length; i++) {
      T.nextT = 0;
      await Q.nap(0.5);
    }
    const p = T.patrols[0];
    if (!p) return null;
    await Q.until(() => p.men.every((m) => m.n.rig), 10);
    return p;
  };
  /** Stands before the two men, in their sight. */ Q.meet = (p, d) => {
    const m = p.men[0],
      y = m.n.yaw;
    P.teleport(m.pos.x + Math.sin(y) * d, m.pos.z + Math.cos(y) * d, y + Math.PI);
  };
  Q.hour = async (h) => {
    g.sky.set(h);
    T.hour = -1;
    await Q.nap(1.2);
  };
};
const RULES = [
  [
    'there is no traffic, no child and no music, and the forbidden shops are shut',
    async () => {
      await Q.hour(11);
      await Q.nap(6);
      const A = Q.amb,
        kids = A.souls.filter((s) => s.p.model === 'boy' || s.p.girl).length,
        F = A.folk.fronts.list,
        shut = F.filter((f) => /books|mobile/.test(f.u.trade)),
        others = F.filter((f) => !/books|mobile/.test(f.u.trade));
      const cars = Q.g.vehicles.list.filter((v) => v.driver === 'ai').length;
      return [
        !kids &&
          !cars &&
          A.souls.length > 6 &&
          shut.length > 0 &&
          shut.every((f) => f.k === 1) &&
          others.filter((f) => f.k === 0).length > others.length / 3 &&
          !A.folk.week.school,
        { souls: A.souls.length, kids, cars, shut: shut.length, open: others.filter((f) => f.k === 0).length, of: others.length },
      ];
    },
  ],
  [
    'a stamp opens the pole, and he may go on',
    async () => {
      await Q.hour(11);
      const p = await Q.at(2, 2.4, -1.5);
      const label = await Q.until(() => Q.g.interact.current?.id === 'town-paper', 3);
      await Q.tap('KeyE');
      await Q.until(() => Q.T.paper, 6);
      await Q.until(() => p.k === 1, 5);
      const up = p.k;
      const [X, Z] = p.at(0, -5);
      Q.P.teleport(X, Z, p.yaw);
      Q.P.camera.yaw = p.yaw;
      await Q.walk(5);
      const v = p.seen().v;
      const r = [label, Q.T.paper, up, v, p.mode];
      return [label && r[1] && up === 1 && v > 3 && p.mode === 'calm', r];
    },
  ],
  [
    'without a stamp nobody walks past: they run after him and take him to the post',
    async () => {
      await Q.hour(11);
      Q.T.paper = false;
      const p = await Q.at(2, -5.6, -5);
      await Q.walk(6);
      await Q.until(() => p.mode === 'chase', 4);
      const m = p.mode;
      const got = await Q.until(() => Q.T.held, 25);
      await Q.until(() => !Q.T.held, 12);
      return [m === 'chase' && got && p.mode === 'calm' && Q.P.state === 'foot' && Q.g.sky.time > 13.5, [m, got, p.mode, Q.P.state, Q.g.sky.time]];
    },
  ],
  [
    'a patrol asks and lets him go when he stands still',
    async () => {
      await Q.hour(11);
      Q.T.paper = false;
      Q.P.teleport(240, -231);
      await Q.nap(1);
      const p = await Q.patrol();
      if (!p) return [false, 'no patrol'];
      Q.T.askT = 0;
      Q.meet(p, 9);
      const s = await Q.until(() => p.mode === 'stop', 6);
      await Q.until(() => p.mode === 'calm', 25);
      return [s && p.mode === 'calm' && !Q.T.held && Q.said.some((l) => /stamp/i.test(l[1])), [s, p.mode, Q.said.slice(-6)]];
    },
  ],
  [
    'whoever walks away from a patrol is chased, and loses them when he is out of sight',
    async () => {
      await Q.hour(11);
      Q.P.teleport(240, -231);
      await Q.nap(1);
      const p = await Q.patrol();
      if (!p) return [false, 'no patrol'];
      Q.T.askT = 0;
      Q.meet(p, 9);
      await Q.until(() => p.mode === 'stop', 6);
      Q.meet(p, 24);
      const c = await Q.until(() => p.mode === 'chase', 6);
      const q = p.men[0].pos.clone();
      Q.P.teleport(q.x + 30, q.z - 90);
      const lost = await Q.until(() => p.mode !== 'chase', 20);
      return [c && lost && !Q.T.held, [c, p.mode]];
    },
  ],
  [
    'the loudspeaker calls, and at ten the street is empty',
    async () => {
      Q.T.held = true;
      /* nobody takes him away meanwhile */ Q.P.teleport(240, -231);
      await Q.hour(21.42);
      Q.g.sky.rate = 4;
      Q.said.length = 0;
      await Q.until(() => Q.said.some((l) => /Half an hour/.test(l[1])), 20);
      const soon = Q.said.some((l) => /Half an hour/.test(l[1]));
      await Q.until(() => Q.T.strict, 40);
      Q.g.sky.rate = 0.5;
      await Q.nap(45);
      const n = Q.amb.souls.filter((s) => s.job !== 'inside').length;
      Q.T.held = false;
      return [soon && Q.T.strict && n < 4, [soon, Q.T.strict, n, Q.said.slice(-4)]];
    },
  ],
  [
    'the telephone rings at ten',
    async () => {
      Q.T.held = true;
      await Q.at(2, 6, -8);
      Q.said.length = 0;
      await Q.hour(22.06);
      const p = Q.post(2),
        ok = await Q.until(() => Q.said.some((l) => /All quiet/.test(l[1])), 25);
      Q.T.held = false;
      return [ok && !!p, Q.said];
    },
  ],
  [
    'at curfew whoever is seen is taken and wakes at the post in the morning',
    async () => {
      await Q.hour(23);
      const p = await Q.at(2, 0, -9);
      const c = await Q.until(() => p.mode === 'chase', 8),
        got = await Q.until(() => Q.T.held, 20);
      await Q.until(() => !Q.T.held, 14);
      await Q.nap(2);
      return [
        c && got && Math.abs(Q.g.sky.time - 6) < 0.5 && Q.P.state === 'foot' && Q.said.some((l) => /receipt/.test(l[1])),
        [c, got, Q.g.sky.time, Q.P.state, Q.T.held],
      ];
    },
  ],
  [
    'a blow makes them use their fists, and he wakes again when he loses',
    async () => {
      await Q.hour(11);
      const p = await Q.at(2, 0, 3);
      p.men[0].n.hit(10, Q.P.position);
      await Q.nap(0.5);
      const m = p.mode,
        h = p.men.filter((q) => q.n.hostile).length;
      await Q.nap(4);
      Q.P.damage(999);
      await Q.nap(0.3);
      const dead = Q.P.state;
      await Q.until(() => !Q.T.held && Q.P.state === 'foot', 20);
      return [m === 'fight' && h > 0 && dead === 'dead' && Q.P.state === 'foot' && p.men.every((q) => !q.n.hostile), [m, h, dead, Q.P.state, p.mode]];
    },
  ],
  [
    'he can sleep in the tea house until morning',
    async () => {
      const s = Q.g.world.anchors.get('teahouse_door');
      await Q.hour(21);
      Q.P.teleport(s.x, s.z);
      await Q.nap(0.5);
      const l = Q.g.interact.current?.id;
      Q.g.interact.current?.run();
      await Q.until(() => !Q.T.held && Q.g.sky.time < 7, 15);
      return [l === 'town-sleep' && Math.abs(Q.g.sky.time - 6.2) < 0.4 && Q.P.state === 'foot', [l, Q.g.sky.time]];
    },
  ],
  [
    'leaving takes everything away, and the old street is back',
    async () => {
      Q.T.leave();
      await Q.nap(1);
      const men = Q.g.npcs.list.filter((n) => /^soldier/.test(n.id)).length,
        W = Q.amb.folk.week;
      Q.g.sky.set(11);
      Q.g.missions.roam(false);
      await Q.nap(5);
      return [
        !men && !W.order && !Q.amb.day.mood && Q.T.state === null && !Q.T.posts.size && Q.g.missions.free.active,
        { men, order: !!W.order, souls: Q.amb.souls.length },
      ];
    },
  ],
  [
    'the free town has children, open posts and full streets',
    async () => {
      Q.g.missions.free.leave();
      Q.T.enter('free');
      await Q.hour(16.5);
      await Q.at(2, 0, -6);
      await Q.nap(6);
      const p = Q.post(2),
        n = Q.amb.souls.length;
      return [
        p.open && !p.men.length && p.k === 1 && n > 20 && !Q.T.patrols.length,
        { n, kids: Q.amb.souls.filter((s) => s.p.model === 'boy' || s.p.girl).length },
      ];
    },
  ],
];
/** Name, state and hour, and where he stands. */
const PICS = [
  [
    'post-day',
    'occupied',
    10,
    async () => {
      await Q.at(2, -0.6, -7.5);
    },
  ],
  [
    'street-day',
    'occupied',
    14,
    async () => {
      Q.P.teleport(240, -231, 1.6);
      Q.P.camera.yaw = 1.6;
      await Q.nap(4);
    },
  ],
  [
    'post-night',
    'occupied',
    22.5,
    async () => {
      Q.T.held = true;
      await Q.at(2, 2, -13);
    },
  ],
  [
    'patrol-night',
    'occupied',
    23,
    async () => {
      Q.P.teleport(240, -231);
      const p = await Q.patrol();
      Q.T.held = true;
      if (p) {
        Q.meet(p, 7);
        Q.P.camera.yaw = p.men[0].n.yaw + Math.PI;
      }
      await Q.nap(1);
    },
  ],
  [
    'closed-shop',
    'occupied',
    15,
    async () => {
      const f = Q.amb.folk.fronts.list.find((q) => /books|mobile/.test(q.u.trade)),
        [x, z] = Q.amb.folk.fronts.at(f.u, f.u.w / 2, 4.6);
      Q.P.teleport(x, z, f.yaw + Math.PI);
      Q.P.camera.yaw = f.yaw + Math.PI;
      await Q.nap(3);
    },
  ],
  [
    'post-free',
    'free',
    15,
    async () => {
      await Q.at(2, -0.6, -7.5);
    },
  ],
  [
    'roofs-free',
    'free',
    20.3,
    async () => {
      Q.P.teleport(20, -208, 1.6);
      Q.P.camera.yaw = 1.6;
      await Q.nap(5);
    },
  ],
  [
    'above-free',
    'free',
    20.6,
    async () => {
      Q.P.teleport(330, -470, 0.2);
      Q.P.camera.yaw = 0.2;
      await Q.nap(3);
    },
  ],
];
if (shots >= 0) {
  mkdirSync(dir, { recursive: true });
  for (const state of ['occupied', 'free']) {
    const list = PICS.filter(([n, st]) => st === state && n.includes(only));
    if (!list.length) continue;
    const p = await open(`qa&town=${state}`, 1600, 900);
    for (const [n, , h, f] of list) {
      await p.evaluate(`Q.hour(${h}).then(${f})`).catch((e) => console.log(n, String(e).slice(0, 300)));
      await p.evaluate(() => {
        Q.g.sky.frozen = true;
      });
      if (process.env.BLIND) await p.evaluate(() => window.__look());
      await p.screenshot({ path: `${dir}/${n}.png`, timeout: 200000 });
      await p.evaluate(() => {
        Q.g.sky.frozen = Q.T.held = false;
      });
      console.log('shot', n);
    }
    await p.close();
  }
} else {
  const p = await open('qa&town=occupied');
  for (const [n, f] of RULES) {
    if (only && !n.includes(only)) continue;
    const [ok, d] = await p.evaluate(`(${f})()`).catch((e) => [false, String(e).slice(0, 400)]);
    if (!ok) failed++;
    console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d));
  }
}
for (const e of errs.keys()) {
  console.log('ERROR', e);
  failed++;
}
console.log(failed ? `${failed} FAILED` : 'ALL PASS');
await b.close();
process.exit(failed ? 1 : 0);
