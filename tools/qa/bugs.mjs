// Faults that players could run into, each played once so that it does not come back: node tools/qa/bugs.mjs <play|leave|more|lakes|saves|title|first> [words of one test]
// Each test names what went wrong. URL_BASE picks the server. Time is counted in frames of the game, so a slow computer makes it slower, not wrong.
import { launch } from './browser.mjs';
const part = process.argv[2] ?? 'play',
  only = process.argv[3] ?? '',
  base = process.env.URL_BASE ?? 'http://localhost:5199';
const DONE = ['chai', 'kachalu', 'niche', 'dust', 'gholghola', 'light'],
  SAVE = { v: 1, done: DONE, money: 900, sherds: [], fares: 0 };
/** An old save with holes and unknown things in it. */
const BAD = {
  v: 1,
  done: ['chai', 'kachalu'],
  money: null,
  sherds: null,
  bag: null,
  friends: null,
  log: { tea: null },
  faces: null,
  own: {
    home: true,
    wear: { suit: 'gold', over: 'black' },
    closet: null,
    cars: [
      null,
      { id: 'own-1', look: 'spaceship', hp: 1, x: 60, y: 0, z: -224 },
      {
        id: 'own-2',
        look: 'wagon',
        color: 1,
        hp: null,
        x: -320,
        y: 13,
        z: -290,
        yaw: null,
        load: { potato: [3, 300], gold: [9, 1], onion: 'two' },
        kit: ['bar', 'wings'],
        run: null,
        dust: 7,
      },
    ],
    store: { potato: [30, 2700], flour: null },
    yard: ['cellar', 'tower', 'cellar'],
    due: [1, null, 2],
    press: { a: [1, 2], b: 'x' },
    played: 'long',
    clock: 4,
  },
  at: { id: 'gone', step: 'x' },
};
const OPEN = {
  play: ['/?qa', JSON.stringify(SAVE), null],
  leave: ['/?qa', JSON.stringify(SAVE), null],
  more: ['/?qa', JSON.stringify(SAVE), null],
  lakes: ['/?qa', JSON.stringify(SAVE), null],
  saves: ['/?qa', JSON.stringify(BAD), '{"quality":"huge"'],
  title: ['/', JSON.stringify(SAVE), null],
  first: ['/', null, null] /* a computer that has never seen the game */,
}[part];
/** Helpers in the page. */
const HELP = () => {
  const g = window.__game,
    M = g.missions,
    P = g.player,
    L = M.life,
    Q = (window.Q = { g, M, P, L, V: g.vehicles, W: L.wheels, frames: 0, items: new Set(), starts: 0 });
  const count = () => {
    Q.frames++;
    requestAnimationFrame(count);
  };
  count();
  g.on('game:start', () => Q.starts++);
  const { add, remove } = g.interact;
  g.interact.add = (i) => {
    Q.items.add(i.id);
    add(i);
  };
  g.interact.remove = (id) => {
    Q.items.delete(id);
    remove(id);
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
  Q.nap = (secs) => Q.until(() => false, secs);
  Q.tap = async (k) => {
    g.input.sim(k, true);
    await Q.nap(0.07);
    g.input.sim(k, false);
    await Q.nap(0.07);
  };
  Q.step = () => {
    const r = M.run;
    return r && !r.over ? `${r.mission.id}/${r.mission.steps[r.step].id}` : M.free.active ? 'free' : 'idle';
  };
  Q.goal = () => document.querySelector('.b-obj:not([hidden])')?.innerText ?? '';
  Q.leave = async () => {
    void M.leave();
    await Q.until(() => Q.step() === 'free');
    await Q.nap(1);
  };
  Q.well = () => Q.until(() => P.state === 'foot' && P.health > 90 && !M.free.down, 10);
  /** Starts an activity, standing at its place. */ Q.act = async (id) => {
    const a = L.acts.find((q) => q.info.id === id),
      s = a.spot;
    P.teleport(s.x, s.z, s.yaw, s.y);
    await Q.until(() => a.root && a.people.every((q) => q.rig));
    await Q.nap(0.5);
    L.start(a);
    await Q.nap(0.4);
    return L.cur === a ? a : null;
  };
  /** A place on the bazaar road. */ const r = g.world.nearestRoad(300, -240, 60, 7);
  Q.road = { x: r.road.p[r.k], y: r.road.p[r.k + 1], z: r.road.p[r.k + 2], yaw: 0 };
  /** A controller played by the test. */ const pad = {
    id: 'test',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })),
  };
  Q.pad = { plugged: false, axes: pad.axes, set: (i, v) => (pad.buttons[i] = { pressed: v > 0, value: v }) };
  navigator.getGamepads = () => (Q.pad.plugged ? [pad] : [null]);
};
/** Name, and a function in the page that returns [passed, detail]. */
const PLAY = [
  [
    'no sack prompts in the field after leaving Kachalu halfway',
    async () => {
      Q.M.start('kachalu');
      await Q.until(() => Q.step() === 'kachalu/load');
      await Q.until(() => {
        if (Math.random() < 0.05) {
          Q.g.emit('scene:skip', {});
          Q.g.ui.hush();
        }
        return Q.items.has('sack0');
      });
      const had = Q.items.has('sack0');
      await Q.leave();
      const left = [...Q.items].filter((i) => i.startsWith('sack'));
      return [had && !left.length, left];
    },
  ],
  [
    'he can get out of a wrecked vehicle',
    async () => {
      const out = {};
      for (const k of ['corolla', 'motorbike']) {
        const v = Q.V.spawn(k, { ...Q.road, id: 'qa', story: true });
        Q.V.enter(v);
        await Q.nap(0.5);
        v.damage(9999);
        await Q.nap(0.4);
        const was = Q.P.vehicle === v && v.dead;
        await Q.tap('KeyF');
        await Q.until(() => !Q.P.vehicle, 3);
        out[k] = was && Q.P.state === 'foot';
        Q.P.vehicle && Q.V.exit();
        v.remove();
        await Q.nap(0.5);
      }
      return [out.corolla && out.motorbike, out];
    },
  ],
  [
    'eating ends when he goes down',
    async () => {
      Q.L.put('naan', 1);
      const ate = Q.L.eat('naan');
      await Q.nap(0.8);
      Q.P.damage(999);
      await Q.nap(0.4);
      const still = Q.L.eating;
      await Q.well();
      return [ate && !still && !Q.P.peaceful, still];
    },
  ],
  [
    'vehicles at his house are repaired after a night, not after lying down',
    async () => {
      Q.M.saveData.own = { home: true, cars: [] };
      Q.g.sky.set(21);
      const y = Q.g.world.heightAt(-326, -291.5),
        r = Q.W.buy('wagon', 1, { x: -326, y, z: -291.5, yaw: 1.57 });
      r.hp = 0.4;
      const bed = await Q.act('myhouse');
      await Q.tap('KeyQ');
      await Q.until(() => bed.until < 0, 25);
      await Q.tap('KeyX');
      await Q.nap(0.5);
      const night = r.hp;
      Q.W.car(r)?.damage(60);
      Q.W.update(0, true);
      const hurt = r.hp;
      await Q.act('myhouse');
      await Q.tap('KeyX');
      await Q.nap(0.5);
      const after = r.hp;
      Q.W.sell(r);
      delete Q.M.saveData.own;
      return [night > 0.95 && hurt < 0.9 && after === hurt, { night, hurt, after }];
    },
  ],
];
const LEAVE = [
  [
    'taxi work ends when his own car is left far behind',
    async () => {
      Q.M.saveData.own = { cars: [] };
      Q.g.sky.set(11);
      Q.P.teleport(Q.road.x + 3, Q.road.z);
      await Q.nap(0.5);
      const r = Q.W.buy('wagon', 1, Q.road);
      await Q.nap(0.3);
      Q.V.enter(Q.W.car(r));
      await Q.nap(0.5);
      await Q.tap('KeyT');
      await Q.nap(0.4);
      const on = Q.M.free.busy;
      Q.V.exit();
      await Q.nap(0.3);
      Q.P.teleport(Q.road.x + 420, -150);
      await Q.nap(1.5);
      Q.P.teleport(Q.road.x + 3, Q.road.z);
      await Q.until(() => Q.W.car(r), 4);
      Q.V.enter(Q.W.car(r));
      await Q.nap(0.5);
      const goal = Q.goal(),
        seated = Q.P.vehicle?.id === r.id;
      if (Q.M.free.busy) await Q.tap('KeyT');
      Q.V.exit();
      await Q.nap(0.3);
      Q.W.sell(r);
      delete Q.M.saveData.own;
      return [on && seated && !/Get back/.test(goal), goal];
    },
  ],
  [
    'he gets up when the last blow comes with the last step of a mission',
    async () => {
      Q.M.start('kachalu', 1);
      await Q.until(() => Q.step() === 'kachalu/drive' && Q.P.vehicle);
      await Q.nap(0.5);
      void Q.M.passed(Q.M.run);
      await Q.nap(0.2);
      Q.P.damage(999);
      const down = Q.P.state;
      await Q.nap(7);
      return [down === 'dead' && Q.step() === 'free' && Q.P.state === 'foot' && Q.P.health > 90, [Q.step(), Q.P.state, Q.P.health]];
    },
  ],
];
const MORE = [
  [
    'a hungry man who rests does not get hungrier as if he ran',
    async () => {
      const S = Q.M.saveData,
        lose = async () => {
          const e = S.energy,
            t = Q.g.time;
          await Q.nap(4);
          return (e - S.energy) / (Q.g.time - t);
        };
      Q.g.sky.set(12);
      Q.P.teleport(Q.road.x + 3, Q.road.z);
      await Q.nap(1);
      S.energy = 95;
      Q.P.stamina = 100;
      await Q.nap(1);
      const full = await lose();
      S.energy = 30;
      await Q.nap(1);
      const hungry = await lose();
      const r = Q.g.world.nearestRoad(900, -200, 300, 7),
        q = r.road.p,
        k = Math.min(r.k, q.length - 6),
        yaw = Math.atan2(q[k + 3] - q[k], q[k + 5] - q[k + 2]);
      Q.P.teleport(q[k], q[k + 2], yaw);
      Q.P.camera.yaw = yaw;
      await Q.nap(1);
      S.energy = 95;
      Q.P.stamina = 100;
      for (const k of ['KeyW', 'ShiftLeft']) Q.g.input.sim(k, true);
      await Q.nap(1);
      const run = await lose();
      for (const k of ['KeyW', 'ShiftLeft']) Q.g.input.sim(k, false);
      return [Math.abs(hungry / full - 1) < 0.1 && run / full > 1.5, [...[full, hungry, run].map((v) => +v.toFixed(4)), Q.P.stamina]];
    },
  ],
  [
    'a controller that is pulled out lets go of everything',
    async () => {
      const I = Q.g.input,
        D = () => ['KeyW', 'KeyQ', 'ShiftLeft'].map((k) => I.down(k)).concat(I.mouse.left);
      Q.pad.plugged = true;
      Q.pad.axes[1] = -1;
      for (const i of [4, 7, 10]) Q.pad.set(i, 1);
      await Q.nap(0.3);
      const held = D();
      Q.pad.plugged = false;
      await Q.nap(0.2);
      const after = D();
      Q.pad.axes[1] = 0;
      for (const i of [4, 7, 10]) Q.pad.set(i, 0);
      return [held.every((q) => q) && !after.some((q) => q), after];
    },
  ],
  [
    'B on the controller leaves a job without crouching, and crouches otherwise',
    async () => {
      const B = async () => {
        Q.pad.set(1, 1);
        await Q.nap(0.15);
        Q.pad.set(1, 0);
        await Q.nap(0.2);
      };
      Q.pad.plugged = true;
      Q.g.sky.set(17);
      await Q.act('herd');
      const on = Q.L.cur?.info.id;
      await B();
      const left = !Q.L.cur,
        low = Q.P.crouching;
      Q.P.crouching = false;
      await B();
      const c = Q.P.crouching;
      Q.P.crouching = false;
      Q.pad.plugged = false;
      return [on === 'herd' && left && !low && c, { left, low, c }];
    },
  ],
  [
    'getting into a car ends his meal',
    async () => {
      Q.P.teleport(Q.road.x + 2, Q.road.z);
      const v = Q.V.spawn('corolla', { ...Q.road, id: 'qa', story: true });
      await Q.nap(0.5);
      Q.L.put('naan', 1);
      const ate = Q.L.eat('naan');
      await Q.nap(0.6);
      await Q.tap('KeyF');
      await Q.until(() => Q.P.vehicle, 5);
      await Q.nap(0.3);
      const r = [!!Q.P.vehicle, Q.L.eating, Q.P.peaceful];
      Q.V.exit();
      await Q.nap(0.3);
      v.remove();
      return [ate && r[0] && !r[1] && !r[2], r];
    },
  ],
  [
    'a full or blocked store does not stop the game',
    async () => {
      const set = Storage.prototype.setItem,
        had = Q.M.money;
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
      let e = null;
      try {
        Q.L.pay(10);
        Q.g.saveSettings();
        Q.M.start('kachalu', 1);
        await Q.until(() => Q.step() === 'kachalu/drive' && Q.P.vehicle);
        await Q.M.passed(Q.M.run);
      } catch (q) {
        e = q.message;
      }
      Storage.prototype.setItem = set;
      await Q.until(() => Q.step() === 'free', 4);
      const r = [e, Q.step(), Q.M.money - had];
      if (e) await Q.leave();
      return [!e && r[1] === 'free' && r[2] === 10, r];
    },
  ],
  [
    'a mission that starts during an arrest is not moved to the police post',
    async () => {
      let n = 0;
      Q.g.on('busted', () => n++);
      Q.M.start('chai');
      await Q.until(() => Q.step() === 'chai/wake');
      await Q.nap(3);
      const home = Q.P.position.clone();
      await Q.leave();
      await Q.well();
      Q.P.teleport(Q.road.x + 3, Q.road.z);
      await Q.nap(1);
      Q.V.addHeat(1.5);
      await Q.until(() => Q.V.list.some((c) => c.police), 30);
      const c = Q.V.list.find((q) => q.police);
      await Q.until(() => {
        if (!n && Q.frames % 30 === 0) Q.P.teleport(c.position.x + 3, c.position.z);
        return n;
      }, 15);
      Q.M.start('chai');
      await Q.until(() => Q.step() === 'chai/wake');
      await Q.nap(3);
      const off = Math.round(Q.P.position.distanceTo(home));
      await Q.leave();
      return [n === 1 && off < 3, { arrests: n, off }];
    },
  ],
  [
    'the panel and the prompt at the donkey say the same',
    async () => {
      Q.g.sky.set(10);
      const a = await Q.act('donkey');
      await Q.nap(0.3);
      const t = () => document.querySelector('#ui')?.innerText ?? document.body.innerText,
        stand = async (x, z) => {
          Q.P.teleport(x, z);
          await Q.nap(0.5);
          return t();
        };
      const b = await stand(a.pos.x + Math.sin(a.yaw + 1.57) * 0.9, a.pos.z + Math.cos(a.yaw + 1.57) * 0.9),
        s = a.loads[1].o.position,
        c = await stand(s.x, s.z);
      await Q.tap('KeyX');
      await Q.nap(0.4);
      const ride = /\bRide\b/.test(b),
        says = /or ride him first/.test(b),
        lift = /Lift the sack/.test(c) && !/or ride him first/.test(c);
      return [ride && says && lift, { ride, says, lift }];
    },
  ],
  [
    'shops and work are open when he has slept until morning',
    async () => {
      Q.g.sky.set(22);
      const bed = await Q.act('guest');
      await Q.tap('KeyQ');
      await Q.nap(0.5);
      await Q.until(() => bed.until < 0, 25);
      const t = Q.g.sky.time;
      await Q.tap('KeyX');
      await Q.nap(0.5);
      const shut = ['workshop', 'seller', 'parcels', 'fruit', 'tyre', 'bakery'].filter((id) => {
        const h = Q.L.acts.find((q) => q.info.id === id).info.hours;
        return t < h[0] || t > h[1];
      });
      return [t < 8 && !shut.length, { t, shut }];
    },
  ],
  [
    'parcels for a shop go to the door of such a shop',
    async () => {
      Q.g.sky.set(10);
      const a = Q.L.acts.find((q) => q.info.id === 'parcels'),
        was = Q.L.log.parcels,
        bad = [];
      let seen = 0,
        paid = 0;
      Q.P.teleport(a.spot.x, a.spot.z);
      await Q.until(() => a.root);
      for (let n = 0; n < 11 && seen < 2; n++) {
        a.hide();
        Q.L.log.parcels = { n };
        await Q.until(() => a.root && a.people.every((q) => q.rig));
        const d = a.drops.find((q) => q.name === 'Solar shops');
        if (!d) continue;
        seen++;
        const u = Q.g.world.shops
          .filter((q) => q.trade === 'solar')
          .map((q) => {
            const x = d.x - q.x,
              z = d.z - q.z;
            return [x * q.ax + z * q.az, x * -q.az + z * q.ax, q.w];
          })
          .find((q) => q[0] > 0 && q[0] < q[2] && q[1] > 0 && q[1] < 3);
        if (!u) {
          bad.push([n, d.x | 0, d.z | 0]);
          continue;
        }
        if (paid) continue;
        await Q.act('parcels');
        for (const q of a.drops) if (q !== d) q.done = true;
        await Q.nap(0.5);
        Q.P.teleport(d.x + Math.sin(d.yaw) * 5, d.z + Math.cos(d.yaw) * 5, d.yaw + Math.PI);
        await Q.nap(0.5);
        Q.P.camera.yaw = d.yaw + Math.PI;
        Q.g.input.sim('KeyW', true);
        await Q.until(() => Math.hypot(d.x - Q.P.position.x, d.z - Q.P.position.z) < 1.8, 6);
        Q.g.input.sim('KeyW', false);
        const m = Q.M.money;
        await Q.tap('KeyE');
        await Q.nap(2.5);
        paid = Q.M.money - m;
      }
      if (Q.L.cur) await Q.tap('KeyX');
      a.hide();
      if (was) Q.L.log.parcels = was;
      else delete Q.L.log.parcels;
      return [seen > 0 && !bad.length && paid === 35, { seen, bad, paid }];
    },
  ],
];
const LAKES = [
  [
    'a mission that starts during the road trip plays in Bamyan',
    async () => {
      const T = window.__amir.trip;
      Q.M.start('chai');
      await Q.until(() => Q.step() === 'chai/wake');
      await Q.nap(2);
      const home = Q.P.position.clone();
      await Q.leave();
      void T.go(true);
      await Q.nap(1.2);
      const on = T.busy;
      Q.M.start('chai');
      await Q.until(() => Q.step() === 'chai/wake');
      await Q.until(() => !T.busy, 40);
      await Q.nap(4);
      const off = Math.round(Q.P.position.distanceTo(home));
      const r = { on, off, lakes: Q.g.world.atLakes };
      await Q.leave();
      return [on && off < 3 && !r.lakes, r];
    },
  ],
  [
    'quitting during the road trip leads home, and he can move after Continue',
    async () => {
      const T = window.__amir.trip;
      void T.go(true);
      await Q.nap(1.2);
      const on = T.busy;
      await Q.M.quit();
      await Q.until(() => !T.busy, 40);
      await Q.nap(2);
      const lakes = Q.g.world.atLakes;
      Q.M.resume();
      await Q.until(() => Q.step() === 'free');
      await Q.nap(1.5);
      const r = [on, lakes, Q.P.state, Q.P.locked];
      return [on && !lakes && r[2] === 'foot' && !r[3], r];
    },
  ],
  [
    'a road trip that still loads does not fetch him back after quitting',
    async () => {
      const T = window.__amir.trip,
        w = Q.g.world;
      w.known = () => false;
      void T.go(true);
      const there = await Q.until(() => w.atLakes, 20);
      T.update = () => {};
      await Q.M.quit();
      await Q.nap(0.5);
      const z = Math.round(Q.P.position.z);
      delete T.update;
      delete w.known;
      await Q.until(() => !T.busy, 40);
      Q.M.resume();
      await Q.until(() => Q.step() === 'free');
      await Q.nap(1.5);
      return [there && z < 3000 && !w.atLakes, [there, z, w.atLakes]];
    },
  ],
  [
    'his feet turn the pedals of the swan boat',
    async () => {
      const A = window.__amir;
      void A.trip.go(true);
      await Q.nap(0.5);
      await Q.until(() => !A.trip.busy, 60);
      const d = A.swans.now.desk;
      Q.g.sky.set(11);
      Q.P.teleport(d.x, d.z, 0);
      await Q.nap(2);
      await Q.tap('KeyE');
      await Q.until(() => A.swans.now.out);
      await Q.nap(1.5);
      const w = [...Q.P.rig.footW];
      return [w.every((q) => Math.abs(q - 1) < 1e-6) /* the keeper marks a weight with a billionth */, w];
    },
  ],
  [
    'the boat ride ends when the lake freezes',
    async () => {
      const A = window.__amir,
        was = !!A.swans.now.out;
      Object.defineProperty(A.ice, 'value', { get: () => 1, set() {}, configurable: true });
      await Q.nap(2.5);
      const r = [was, !!A.swans.now.out, Q.P.state, Q.g.world.lakeDepth(Q.P.position.x, Q.P.position.z)];
      Object.defineProperty(A.ice, 'value', { value: 0, writable: true, configurable: true, enumerable: true });
      return [was && !r[1] && r[2] === 'foot' && r[3] < 0.05, r];
    },
  ],
  [
    'nobody stays on the bottom of a lake',
    async () => {
      const w = Q.g.world,
        d = window.__amir.swans.now.desk,
        x = d.x - Math.sin(d.yaw) * 40,
        z = d.z - Math.cos(d.yaw) * 40,
        r = [Math.round(w.lakeDepth(x, z))];
      Q.P.teleport(x, z);
      await Q.nap(4);
      r.push(w.lakeDepth(Q.P.position.x, Q.P.position.z));
      const v = Q.V.spawn('corolla', { x, z, y: w.heightAt(x, z) + 12, yaw: 0, id: 'qa', story: true });
      Q.V.enter(v);
      await Q.nap(6);
      r.push(w.lakeDepth(Q.P.position.x, Q.P.position.z), Q.P.state);
      v.remove();
      return [r[0] > 3 && r[1] < 0.05 && r[2] < 0.05 && (r[3] === 'foot' || r[3] === 'vehicle') /* the car comes out with him */, r];
    },
  ],
];
const SAVES = [
  [
    'a damaged save keeps what can be read',
    async () => {
      const s = Q.M.saveData;
      return [
        Q.M.money === 100 && Q.M.index === 2 && !Q.M.middle && s.own.home && s.own.wear.over === 'black' && !s.own.wear.suit && s.own.cars.length === 1,
        s,
      ];
    },
  ],
  [
    "a damaged save keeps the goods, the cellar and the workshop's work",
    async () => {
      const o = Q.M.saveData.own,
        c = o.cars[0],
        is = (a, q) => JSON.stringify(a) === JSON.stringify(q);
      return [
        is(c.load, { potato: [3, 300] }) &&
          is(c.kit, ['bar']) &&
          c.dust === 1 &&
          is(o.store, { potato: [30, 2700] }) &&
          is(o.yard, ['cellar']) &&
          is(Object.keys(o.press), ['a']) &&
          o.clock >= 4 &&
          o.clock < 5 &&
          !(o.played < 0) &&
          !Number.isNaN(o.played ?? 0),
        o,
      ];
    },
  ],
  [
    'the game goes on from a damaged save',
    async () => {
      Q.M.resume();
      await Q.nap(3);
      const v = Q.W.car(Q.W.rides[0]);
      return [Q.step() === 'free' && Q.P.state === 'foot' && !!v && Q.M.free.things.size === 12, [Q.step(), Q.P.state, !!v]];
    },
  ],
  ['damaged settings fall back to the standard ones', async () => [Q.g.settings.quality === 'high' && Q.g.settings.sens === 1, Q.g.settings.quality]],
];
const TITLE = [
  [
    'a double click on Continue starts the game once',
    async () => {
      const c = document.querySelector('[data-id=continue]');
      c.click();
      c.click();
      await Q.nap(0.2);
      c.click();
      await Q.until(() => Q.step() === 'free');
      await Q.nap(1.5);
      return [Q.starts === 1 && Q.step() === 'free', Q.starts];
    },
  ],
];
const FIRST = [
  [
    'free play on a new computer: the bazaar and no mission',
    async () => {
      document.querySelector('[data-id=free]').click();
      await Q.until(() => Q.step() === 'free');
      await Q.nap(3);
      const p = Q.P.position,
        r = [Q.step(), Q.P.state, Q.goal(), Q.M.active, Q.g.sky.time, Math.hypot(p.x + 38, p.z + 200) < 25, !!Q.g.ui.target()];
      return [r[0] === 'free' && r[1] === 'foot' && !r[2] && !r[3] && r[4] >= 9 && r[4] < 10 && r[5] && !r[6], r];
    },
  ],
  [
    'the first mission can be left, and Continue does not lead back into it',
    async () => {
      Q.M.start('chai');
      await Q.until(() => /^chai/.test(Q.step()) && Q.P.state === 'foot', 60);
      await Q.nap(2);
      const can = Q.M.canLeave;
      Q.g.ui.menus.pause();
      const row = document.querySelector('[data-id=leave]')?.innerText ?? '';
      Q.g.ui.menus.close();
      await Q.leave();
      const r = [can, row, Q.step(), Q.goal(), Q.M.saveData.at ?? null, Q.P.state];
      await Q.M.quit();
      await Q.nap(0.5);
      Q.M.resume();
      await Q.until(() => Q.step() !== 'idle');
      await Q.nap(2);
      r.push(Q.step());
      return [can && /Leave/.test(row) && r[2] === 'free' && !r[3] && !r[4] && r[5] === 'foot' && r[6] === 'free', r];
    },
  ],
  [
    'the left mission can be started again',
    async () => {
      Q.M.start('chai');
      return [await Q.until(() => Q.step() === 'chai/' + Q.M.run.mission.steps[0].id && Q.M.saveData.at?.id === 'chai', 60), Q.step()];
    },
  ],
  [
    'free play keeps the checkpoint for Continue',
    async () => {
      await Q.leave();
      const at = (Q.M.saveData.at = { id: 'chai', step: Q.M.list && 'home' }),
        was = JSON.stringify(at);
      await Q.M.quit();
      await Q.nap(0.5);
      Q.M.explore();
      await Q.until(() => Q.step() === 'free');
      await Q.nap(2);
      Q.M.save();
      const kept = JSON.stringify(JSON.parse(localStorage.getItem('bamyan.save')).at);
      return [kept === was && Q.M.middle?.id === 'chai', kept];
    },
  ],
];
const b = await launch();
let bad = 0;
const errors = [];
try {
  const p = await b.newPage({ viewport: { width: 960, height: 600 } });
  await p.routeWebSocket(/.*/, () => {});
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /^\[/.test(m.text()) && !/WebGL/.test(m.text())) errors.push(m.text().slice(0, 300));
  });
  await p.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '' }));
  await p.goto(base + '/blank');
  await p.evaluate(([s, t]) => {
    if (s) localStorage.setItem('bamyan.save', s);
    if (t) localStorage.setItem('bamyan.settings', t);
  }, OPEN.slice(1));
  await p.goto(base + OPEN[0]);
  const ready = await p.waitForFunction('window.__ready', null, { timeout: 150000 }).then(
    () => true,
    () => false,
  );
  if (!ready) {
    bad++;
    console.log('FAIL the game starts', errors.join(' / '));
  }
  if (ready && process.env.BLIND)
    await p.evaluate(() => {
      window.__game.engine.gate.on = false;
    }); /* nothing is drawn, so no shader ever gets ready */
  if (ready) {
    await p.evaluate(HELP).catch((e) => {
      bad++;
      console.log('FAIL the story module starts', e.message.slice(0, 200));
    });
    for (const [name, f] of { play: PLAY, leave: LEAVE, more: MORE, lakes: LAKES, saves: SAVES, title: TITLE, first: FIRST }[part].filter((t) =>
      t[0].includes(only),
    )) {
      const [ok, more] = await p.evaluate(f).catch((e) => [false, e.message.slice(0, 200)]);
      if (!ok) bad++;
      console.log(ok ? 'PASS' : 'FAIL', name, more === undefined ? '' : JSON.stringify(more));
    }
  }
  if (errors.length) {
    bad++;
    console.log('FAIL no error in the console', [...new Set(errors)].slice(0, 5).join(' / '));
  }
} finally {
  await b.close();
}
console.log(part, bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
