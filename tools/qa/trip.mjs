// The road trip to Band-e Amir and back: node tools/qa/trip.mjs [foot|car|boat|mission|tale]   Needs a server (URL_BASE, default http://localhost:5199). BLIND=1 works without a graphics chip.
// foot and car: the right place is shown, the player stands on the ground, a car comes along, the clock moves on. boat: a ride on a swan boat, and off again on dry ground. mission: one that starts while the player is at the lakes brings him home. tale: from the title menu into Sangar's free play in the occupied town, there and back with the key on foot and by car, and trips that are called off.
import { launch } from './browser.mjs';
const how = process.argv[2] ?? 'foot',
  b = await launch(),
  t0 = Date.now();
let bad = 0;
const ok = (n, v, d = '') => {
  if (!v) bad++;
  console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), v ? 'PASS' : 'FAIL', n, d);
};
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => ok('no errors', false, e.message));
  if (how === 'tale') await p.addInitScript(() => localStorage.setItem('bamyan.sangar', '{"v":2,"done":["s02_latif"]}'));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/${how === 'tale' ? '' : '?qa&t=10'}`);
  await p.waitForFunction('window.__ready', null, { timeout: 170000 });
  if (process.env.BLIND)
    await p.evaluate(() => {
      window.__game.engine.gate.on = false;
    }); /* nothing is drawn, so nothing would ever be let through the gate of the shaders */
  const now = () =>
    p.evaluate(() => {
      const g = window.__game,
        P = g.player.position,
        w = g.world;
      return { x: P.x, z: P.z, off: P.y - w.floorAt(P.x, P.z, P.y + 1), lakes: w.atLakes, car: g.player.vehicle?.kind, t: g.sky.time, state: g.player.state };
    });
  const go = async (out) => {
    await p.evaluate((o) => void window.__amir.trip.go(o), out);
    await p.waitForTimeout(500);
    await p.waitForFunction(() => !window.__amir.trip.busy, null, { timeout: 120000, polling: 200 });
    await p.waitForTimeout(1500);
    return now();
  };
  /** Sangar's free play, as a player gets there and with the keys he has. */
  async function tale() {
    const ev = (f, a) => p.evaluate(f, a),
      nap = (ms) => p.waitForTimeout(ms),
      until = (f, ms = 40000) =>
        p.waitForFunction(f, null, { timeout: ms, polling: 200 }).then(
          () => true,
          () => false,
        );
    const seen = () =>
        ev(() => {
          const g = window.__game;
          return {
            state: g.player.state,
            black: +getComputedStyle(g.ui.fadeEl).opacity,
            card: getComputedStyle(document.querySelector('.b-trip')).visibility,
            lakes: !!g.world.atLakes,
            car: g.player.vehicle?.kind,
            town: g.town.state,
            x: g.player.position.x,
            z: g.player.position.z,
            t: g.sky.time,
          };
        }),
      fine = (s) => (s.state === 'foot' || s.state === 'vehicle') && s.black < 0.05 && s.card === 'hidden';
    const menu = async () => {
      await until(() => !!document.querySelector('[data-id=sangar-list]'));
      await ev(() => document.querySelector('[data-id=sangar-list]').click());
      await until(() => !!document.querySelector('[data-id=tale-free]'), 9000);
      await ev(() => document.querySelector('[data-id=tale-free]').click());
      await until(() => window.__game.started && window.__game.player.state === 'foot' && !!window.__game.town.state);
      await nap(2500);
    };
    const at = async (id, car) => {
      await ev(
        ([id, car]) => {
          const g = window.__game,
            q = window.__amir.trip.gates.find((a) => a.id === id);
          if (car) {
            if (!g.player.vehicle) g.vehicles.enter(g.vehicles.spawn('corolla', { x: q.x, z: q.z, yaw: q.yaw }));
          } else g.player.teleport(q.x, q.z, q.yaw);
        },
        [id, car],
      );
      await nap(1500);
      return ev(() => {
        const c = window.__game.interact.current;
        return [c?.id, String(c?.label?.[0] ?? '')];
      });
    };
    const ride = async () => {
      await p.keyboard.press('KeyE', { delay: 120 });
      await nap(600);
      const on = await ev(() => window.__amir.trip.busy);
      await until(() => !window.__amir.trip.busy, 120000);
      await nap(2200);
      return on;
    };
    /* counted in frames of the game: without a graphics chip the page sometimes stands still for a while */
    await ev(() => {
      window.__frames = 0;
      const f = () => {
        window.__frames++;
        requestAnimationFrame(f);
      };
      f();
    });
    const play = async (secs) => {
      const t = Date.now(),
        n = await ev(() => window.__frames);
      await p.waitForFunction((k) => window.__frames >= k, n + secs * 60, { timeout: 150000, polling: 200 });
      const lost = (Date.now() - t) / 1000 - secs;
      if (lost > 3) console.log(`     the page stood still for ${lost.toFixed(0)} s`);
    };
    await menu();
    let s = await seen();
    ok('free play of the occupied town', s.town === 'occupied' && fine(s), JSON.stringify(s));
    for (const car of [false, true]) {
      const n = car ? 'by car' : 'on foot',
        l = await at('town', car);
      ok(`${n}: it is offered`, l[0] === 'trip-town' && /Band-e Amir/.test(l[1]) && !/not/.test(l[1]), l.join());
      const on = await ride();
      s = await seen();
      ok(`${n}: at the lakes, with picture and control`, on && s.lakes && fine(s) && !!s.car === car, JSON.stringify(s));
      if (!car) {
        await ev(() => window.__game.sky.set(23));
        await nap(25000);
        const c = await ev(() => [window.__game.town.patrols.length, window.__game.town.strict, window.__game.town.hunted]);
        ok('no soldier and no curfew there', !c[0] && !c[1] && !c[2], c.join());
        await ev(() => window.__game.sky.set(9));
      }
      const b = await at(car ? 'pass' : 'van', car);
      await ride();
      s = await seen();
      ok(`${n}: back in the occupied town`, !s.lakes && s.town === 'occupied' && fine(s), b.join() + JSON.stringify(s));
    }
    await ev(() => {
      const g = window.__game;
      if (g.player.vehicle) g.vehicles.exit();
    });
    await nap(3000);
    /* called off on the way: he goes down, nobody takes over, a mission begins */
    await at('town');
    await p.keyboard.press('KeyE', { delay: 120 });
    await nap(1500);
    await ev(() => window.__game.player.damage(999));
    await until(() => !window.__game.town.held && window.__game.player.state === 'foot', 60000);
    await play(6);
    s = await seen();
    ok('down on the way: he wakes in the town', fine(s) && !s.lakes, JSON.stringify(s));
    await at('town');
    await p.keyboard.press('KeyE', { delay: 120 });
    await nap(1500);
    await ev(() => window.__game.town.leave());
    await play(7);
    s = await seen();
    ok('called off with nobody to take over: picture and control are back', fine(s) && !(await ev(() => window.__amir.trip.busy)), JSON.stringify(s));
    await ev(() => window.__game.town.enter('occupied'));
    await at('town');
    await p.keyboard.press('KeyE', { delay: 120 });
    await nap(1500);
    await ev(() => window.__game.missions.start('s02_latif'));
    await until(() => window.__game.missions.active === 's02_latif' && !window.__amir.trip.busy);
    await play(9);
    s = await seen();
    ok('a mission begins on the way: it has the screen', !s.lakes && s.black < 0.05 && s.card === 'hidden', JSON.stringify(s));
    await until(() => window.__game.player.state === 'foot', 120000);
    await play(3);
    /* the mission sets him down at its start first */ const l = await at('town');
    await p.keyboard.press('KeyE', { delay: 120 });
    await nap(1200);
    ok('not during a mission', /not during a mission/.test(l[1]) && !(await ev(() => window.__amir.trip.busy)), l.join());
  }
  if (how === 'tale') {
    await tale();
    throw 0;
  }
  if (how === 'car')
    await p.evaluate(() => {
      const g = window.__game,
        q = window.__amir.trip.gates[0];
      g.vehicles.enter(g.vehicles.spawn('corolla', { x: q.x, z: q.z, yaw: q.yaw }));
    });
  await p.waitForTimeout(1500);
  const a = await now(),
    c = await go(true);
  ok('at the lakes', c.lakes && c.z > 12000, JSON.stringify(c));
  ok('on the ground', Math.abs(c.off) < 0.5, c.off.toFixed(2));
  ok('an hour and a half later', Math.abs(c.t - a.t - 1.5) < 0.2, c.t.toFixed(2));
  if (how === 'car') ok('the car came along', c.car === 'corolla');
  {
    const room = await p.evaluate(() => window.__amir.trip.gates.map((q) => Math.round(window.__game.world.end?.room(q.x, q.z) ?? 999)));
    ok(
      'every way home lies inside the end of the map',
      room.every((m) => m > 20),
      room.join(' '),
    );
  }
  if (how === 'boat') {
    await p.evaluate(() => {
      const g = window.__game,
        d = window.__amir.swans.now.desk;
      g.missions.life.pay(500);
      g.player.teleport(d.x, d.z, 0);
    });
    await p.waitForTimeout(2500);
    await p.keyboard.press('KeyE');
    await p.waitForFunction(() => window.__amir.swans.now.out && !window.__amir.swans.now.busy, null, { timeout: 15000 }).catch(() => {});
    /* he walks to it and climbs in */ const s = await p.evaluate(() => window.__amir.swans.now.out);
    ok('sits in the boat', !!s && (await now()).state === 'scripted');
    await p.keyboard.down('KeyW');
    await p.waitForTimeout(6000);
    await p.keyboard.up('KeyW');
    const q = await p.evaluate(() => window.__amir.swans.now.out),
      way = Math.hypot(q.x - s.x, q.z - s.z);
    ok('it moves', way > 5, way.toFixed(1) + ' m');
    await p.keyboard.press('KeyE');
    await p.waitForTimeout(1500);
    ok('stays aboard far from the shore', (await now()).state === 'scripted');
    await p.keyboard.down('KeyS');
    await p.waitForFunction(
      ([x, z]) => {
        const o = window.__amir.swans.now.out;
        return Math.hypot(o.x - x, o.z - z) < 4;
      },
      [s.x, s.z],
      { timeout: 60000 },
    );
    await p.keyboard.up('KeyS');
    await p.evaluate(() => {
      const u = window.__game.ui,
        t = u.toast.bind(u);
      window.__said = [];
      u.toast = (a, b) => {
        window.__said.push(a);
        t(a, b);
      };
    });
    await p.keyboard.press('KeyE', { delay: 120 });
    await p.waitForFunction(() => window.__game.player.state === 'foot', null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(800);
    const said = await p.evaluate(() => window.__said.join());
    const e = await now();
    ok('off again on dry ground', e.state === 'foot' && Math.abs(e.off) < 0.5, JSON.stringify(e) + ' ' + said);
  }
  if (how === 'mission') {
    await p.evaluate(() => window.__game.missions.start('chai'));
    await p.waitForTimeout(9000);
    const m = await now();
    ok('the mission is in Bamyan', !m.lakes && m.z < 5000 && Math.abs(m.off) < 0.6, JSON.stringify(m));
    ok('the town is shown', await p.evaluate(() => window.__game.terrain.group.visible && !window.__amir.root.visible));
  } else {
    const h = await go(false);
    ok('back in Bamyan', !h.lakes && Math.abs(h.off) < 0.5, JSON.stringify(h));
  }
} catch (e) {
  if (e !== 0) ok('ran to the end', false, e.message.slice(0, 300));
} finally {
  await b.close();
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
