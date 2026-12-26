// Plays the work in the valleys and at the lakes with real key presses: node tools/qa/far.mjs <job> [more jobs] [--out dir]   Needs a server (URL_BASE, default http://localhost:5199).
// BLIND=1 works without a graphics chip; SHOTS=1 then still takes pictures. Long ways are shortened: the bot is put down a few hundred metres before each goal and goes the rest itself.
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
const at = process.argv.indexOf('--out'),
  jobs = process.argv.slice(2, at > 0 ? at : undefined);
let job = (jobs[0] ??= 'line') === 'views' ? 'line' : jobs[0] === 'climb' ? 'climb_tower' : jobs[0];
const out = at > 0 ? process.argv[at + 1] : (process.env.TMPDIR ?? '.'),
  t0 = Date.now();
mkdirSync(out, { recursive: true });
let bad = 0;
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a),
  ok = (n, v, d = '') => {
    if (!v) bad++;
    log(v ? 'PASS' : 'FAIL', n, d);
  };
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1200, height: 750 } }),
  errs = new Set();
p.on('pageerror', (e) => errs.add('PAGEERROR ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /^(activity|valley tile)/.test(m.text())) errs.add(m.text().slice(0, 300));
});
await p.routeWebSocket(/.*/, () => {});
const nap = (s) => p.waitForTimeout(s * 1000),
  press = (k) => p.keyboard.press(k, { delay: 70 });
/** f gets the job, the game and an argument. */
const act = (f, a) => p.evaluate(`(${f})(__game.missions.life.acts.find((q) => q.info.id === ${JSON.stringify(job)}), __game, ${JSON.stringify(a ?? null)})`);
const until = async (n, f, s = 20, a) => {
  const end = Date.now() + s * 1000;
  while (Date.now() < end) {
    const v = await act(f, a).catch(() => null);
    if (v) return v;
    await nap(0.1);
  }
  ok(
    n,
    false,
    `not within ${s} s; ${await act('(c, g) => JSON.stringify({ mode: c.mode, p: g.player.position, on: c.on, t: +g.time.toFixed(1), state: g.player.state, blocking: g.ui.blocking, water: c.water, filling: c.filling, pour: c.pour, bank: c.bank && +Math.hypot(c.bank.x - g.player.position.x, c.bank.z - g.player.position.z).toFixed(1), prompt: g.interact.current?.id, hurt: __far.hits, stops: __far.stops, health: Math.round(g.player.health), said: document.querySelector(".b-act")?.innerText })')}`,
  );
  return null;
};
const shot = async (n) => {
  if (process.env.BLIND) {
    if (!process.env.SHOTS) return;
    await p.evaluate(() => window.__look());
  }
  await p.screenshot({ path: `${out}/${n}.png`, timeout: 120000 }).then(
    () => log('shot', n),
    (e) => log('no picture', n, e.message.slice(0, 80)),
  );
};
const money = () => p.evaluate(() => __game.missions.money),
  said = () => p.evaluate(() => document.querySelector('.b-act:not([hidden])')?.innerText.replace(/\n/g, ' / ') ?? '');
/** Loads the game in free roam and stands the player at the job. */
async function open(hour = 10) {
  await p.addInitScript(() => localStorage.setItem('bamyan.save', JSON.stringify({ v: 1, done: ['chai'], money: 300, sherds: [], fares: 0 })));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=${hour}`);
  await p.waitForFunction('window.__ready', null, { timeout: 170000 });
  if (process.env.BLIND)
    await p.evaluate(() => {
      __game.engine.gate.on = false;
    });
  await p.evaluate(tools);
  await nap(1);
  await visit();
  log('ready');
}
async function visit(off = 0.5) {
  await p.evaluate((s) => (__game.sky.force = s), SEASON[job] ?? null);
  if (await act('(c) => c.spot.z > 12000')) {
    await p.evaluate(() => void __amir.trip.go(true));
    await nap(0.5);
    await p.waitForFunction(() => !__amir.trip.busy, null, { timeout: 150000, polling: 200 });
  }
  const go = '(c, g, off) => { const s = c.spot; g.player.teleport(s.x - Math.sin(s.yaw) * off, s.z - Math.cos(s.yaw) * off, s.yaw); }';
  await act(go, off);
  await until('the ground is there', '(c, g) => g.world.known(c.spot.x, c.spot.z)', 60);
  await until('the place is built', '(c) => c.root && c.people.every((q) => q.rig)', 60);
  await nap(1);
  await act(go, off);
  await nap(0.8);
}
/** In the page: walking and driving with keys only. */
function tools() {
  const g = window.__game,
    I = g.input,
    held = new Set(),
    hold = (...k) => {
      for (const q of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) {
        const on = k.includes(q);
        if (on !== held.has(q) || (on && !I.keys.has(q))) {
          I.sim(q, on);
          on ? held.add(q) : held.delete(q);
        }
      }
    },
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const B = (window.__far = { hold, hits: [] });
  g.on('player:damage', (e) => B.hits.push(`${g.time.toFixed(0)}: ${e.n.toFixed(0)}`));
  {
    const L = g.missions.life,
      old = L.stop;
    B.stops = [];
    L.stop = function () {
      if (this.cur)
        B.stops.push(
          `${g.time.toFixed(0)} ${this.cur.info.id} ${new Error().stack
            .split('\n')
            .slice(2, 5)
            .map((l) => l.trim().replace(/\(?http.*\/(\w+\.ts)[^:]*:(\d+).*/, '$1:$2'))
            .join(' < ')}`,
        );
      return old.call(this);
    };
  }
  /** Walks to x, z; steps aside when something is in the way. */
  B.walk = (x, z, stop = 1, run = false, on = false, max = 60) =>
    new Promise((done) => {
      let best = 1e9,
        t = g.time,
        side = 1,
        till = 0;
      const t0 = g.time,
        step = () => {
          const P = g.player.position,
            d = Math.hypot(x - P.x, z - P.z),
            L = B.trail[B.trail.length - 1];
          if (!L || Math.hypot(L[0] - P.x, L[1] - P.z) > 2) B.trail.push([P.x, P.z]);
          if (d < stop || g.time - t0 > max) {
            hold();
            done(d < stop);
            return;
          }
          if (d < best - 0.15) {
            best = d;
            t = g.time;
          } else if (g.time - t > 0.8 && g.time > till) {
            side = -side;
            till = g.time + 1.1;
            t = g.time + 1;
            best = 1e9;
          }
          g.player.camera.yaw = Math.atan2(x - P.x, z - P.z) + (g.time < till ? side * 1.2 : 0);
          hold('KeyW', run && (on || d > 4) ? 'ShiftLeft' : '');
          setTimeout(step, 30);
        };
      step();
    });
  /** The way he came, backwards, then to x, z. */
  B.trail = [];
  B.home = async (x, z, stop, run) => {
    const T = B.trail.splice(0).reverse();
    for (const [a, c] of T) await B.walk(a, c, 0.9, run, true);
    /* on: the points are close together, he must not slow down at each */ const ok = await B.walk(x, z, stop, run);
    B.trail = [];
    return ok;
  };
  B.car = (x, z, yaw) => g.player.vehicle.place(x, z, yaw);
  /** Follows the road to x, z and stops there. */
  B.drive = (x, z, stop = 10, max = 14) =>
    new Promise((done) => {
      const v = g.player.vehicle,
        V = v.position.constructor,
        r = g.vehicles.route(v.position, new V(x, 0, z)),
        t0 = g.time;
      const step = () => {
        const p = v.position,
          d = Math.hypot(x - p.x, z - p.z),
          s = v.speed;
        if ((d < stop && Math.abs(s) < 0.5) || g.time - t0 > 150) {
          hold();
          done(d < stop);
          return;
        }
        let bi = 0,
          bd = 1e9;
        r.forEach(([a, c], i) => {
          const q = Math.hypot(a - p.x, c - p.z);
          if (q < bd) {
            bd = q;
            bi = i;
          }
        });
        let k = bi;
        while (k < r.length - 1 && Math.hypot(r[k][0] - p.x, r[k][1] - p.z) < 6 + Math.abs(s) * 0.7) k++;
        const [a, c] = d < 14 ? [x, z] : r[k],
          e = wrap(Math.atan2(a - p.x, c - p.z) - v.yaw),
          want = d < stop ? 0 : Math.min(max * (1.1 - Math.min(0.8, Math.abs(e))), Math.sqrt(2 * 2.5 * Math.max(0.5, d - stop + 2)));
        hold(s < want ? 'KeyW' : s > want + 1.2 || want === 0 ? 'KeyS' : '', Math.random() < Math.min(1, Math.abs(e) * 2.4) ? (e > 0 ? 'KeyA' : 'KeyD') : '');
        setTimeout(step, 30);
      };
      step();
    });
}
/** Work that belongs to one season. */ const SEASON = { dig: 'autumn' };
const JOBS = {
  async line() {
    const m0 = await money();
    await press('KeyE');
    await until('it starts', '(c) => c.on && c.mode === "pick"', 5);
    await shot('line-pick');
    await nap(0.6);
    await press('KeyS');
    await press('KeyW');
    await press('KeyE');
    await until('they come', '(c) => c.mode === "board"', 5);
    await act('(c) => { const v = c.van.position; return __far.walk(v.x, v.z, 1.6); }');
    await press('KeyF');
    await until('at the wheel', '(c, g) => g.player.vehicle === c.van', 10);
    await until('all aboard', '(c) => c.mode === "drive"', 60);
    ok('four passengers sit', (await act('(c) => c.inside.length')) === 4);
    await shot('line-aboard');
    ok(
      'it drives out of its place',
      await act(
        'async (c) => { const v = c.van.position.clone(), q = c.spotOf(1), r = __game.vehicles.route(v, q), e = r.find(([x, z]) => Math.hypot(x - v.x, z - v.z) > 90) ?? r[r.length - 1]; return __far.drive(e[0], e[1], 14); }',
      ),
    );
    for (let n = 0; n < 2; n++) {
      await act(
        '(c, g) => { const q = c.spotOf(c.next).clone(), r = g.vehicles.route(c.van.position, q); let k = r.length - 1; while (k > 1 && Math.hypot(r[k][0] - q.x, r[k][1] - q.z) < 160) k--; __far.car(r[k][0], r[k][1], Math.atan2(r[k + 1][0] - r[k][0], r[k + 1][1] - r[k][1])); }',
      );
      await until('the ground is there', '(c, g) => g.world.known(g.player.position.x, g.player.position.z)', 60);
      await nap(1.5);
      const h = await act('(c) => c.next');
      ok('drives to halt ' + h, await act('async (c) => { const q = c.spotOf(c.next).clone(); return __far.drive(q.x, q.z, 14); }'), await said());
      await until('they get out at ' + h, `(c) => c.mode !== 'halt' && c.next !== ${h}`, 25);
      if (!n) await shot('line-halt');
    }
    await until('end of the line', '(c) => c.mode === "end"', 5);
    const pay = (await money()) - m0;
    ok('paid by the kilometre', pay > 60, `${pay} afghani, soft ${await act('(c) => c.soft.toFixed(0)')}`);
    await shot('line-end');
    await nap(1);
    await press('KeyH');
    await until('people for the way back', '(c) => c.mode === "drive" && c.back', 60);
    ok('three on the way back', (await act('(c) => c.inside.length')) === 3);
    await act(
      '(c, g) => { const q = c.spotOf(0).clone(), r = g.vehicles.route(c.van.position, q); let k = r.length - 1; while (k > 1 && Math.hypot(r[k][0] - q.x, r[k][1] - q.z) < 120) k--; __far.car(r[k][0], r[k][1], Math.atan2(r[k + 1][0] - r[k][0], r[k + 1][1] - r[k][1])); }',
    );
    await nap(2);
    ok('drives back to Bamyan', await act('async (c) => { const q = c.spotOf(0).clone(); return __far.drive(q.x, q.z, 18); }'));
    await until('the work ends', '(c) => !c.on', 25);
    ok('counted in the journal', (await act('(c) => c.L.log.line?.n')) === 1);
    await p.evaluate(() => __game.vehicles.exit());
    await nap(1);
    ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
    await p.evaluate(() => __game.player.teleport(300, -240));
    await nap(3);
    ok('nothing is left behind', await act('(c, g) => !c.root && !g.vehicles.get("line-van")'));
  },
  async cans() {
    const far = await act('(c) => Math.hypot(c.bank.x - c.spot.x, c.bank.z - c.spot.z)');
    ok('the stream is a walk away', far > 30 && far < 130, `${far.toFixed(0)} m`);
    const m0 = await money();
    await press('KeyE');
    await until('it starts', '(c) => c.on', 5);
    await nap(1);
    await shot('cans-start');
    ok('walks to the stream', await act('(c) => { __far.trail = []; return __far.walk(c.bank.x, c.bank.z, 1.6); }'));
    await p.keyboard.down('KeyE');
    await nap(1.5);
    await shot('cans-fill');
    await until('the cans are full', '(c) => c.water >= 39.9', 20);
    await p.keyboard.up('KeyE');
    /* a small knock on the way */ await act('(c, g) => g.player.damage(6)');
    await nap(0.4);
    ok('a small knock does not end the work', await act('(c) => c.on && c.water < 20 && c.water > 5'), String(await act('(c) => c.water.toFixed(1)')));
    await nap(2.5);
    await act('(c) => __far.walk(c.bank.x, c.bank.z, 1.6)');
    await p.keyboard.down('KeyE');
    await until('filled again', '(c) => c.water >= 39.9', 20);
    await p.keyboard.up('KeyE');
    ok('walks home', await act('(c) => { const b = c.w(0, 0, 1.15); setTimeout(() => (window.__mid = c.water), 6000); return __far.home(b.x, b.z, 1.5); }'));
    const kept = await act('(c) => c.water');
    ok('a walk keeps the water in', kept > 32, `${kept.toFixed(1)} litres, slosh ${await act('(c) => c.slosh.toFixed(2)')}`);
    await shot('cans-home');
    await press('KeyE');
    await nap(1.2);
    await shot('cans-pour');
    await until('it is in the barrel', '(c) => c.stored > 32 && c.pour < 0', 15);
    ok('paid by the litre', (await money()) - m0 >= 64, `${(await money()) - m0} afghani`);
    await act('(c) => { __far.trail = []; return __far.walk(c.bank.x, c.bank.z, 1.6); }');
    await p.keyboard.down('KeyE');
    await until('full again', '(c) => c.water >= 39.9', 20);
    await p.keyboard.up('KeyE');
    const fast = await act(
      'async (c, g) => { const b = c.w(0, 0, 1.15), v = []; const t = setInterval(() => v.push(Math.hypot(g.player.velocity.x, g.player.velocity.z)), 50); await __far.home(b.x, b.z, 1.5, true); clearInterval(t); v.sort((a, b) => a - b); return v[v.length >> 1]; }',
    );
    ok('he really runs', fast > 4.5, `${fast.toFixed(1)} m/s in the middle`);
    const ran = await act('(c) => c.water');
    ok('running spills', ran < kept - 3, `${ran.toFixed(1)} litres after a run`);
    await press('KeyE');
    await until('poured', '(c) => !c.on || c.pour < 0', 15);
    if (await act('(c) => c.on')) {
      await act('(c) => { __far.trail = []; return __far.walk(c.bank.x, c.bank.z, 1.6); }');
      await p.keyboard.down('KeyE');
      await until('full', '(c) => c.water >= 39.9', 20);
      await p.keyboard.up('KeyE');
      await act('(c) => { const b = c.w(0, 0, 1.15); return __far.home(b.x, b.z, 1.5); }');
      await press('KeyE');
    }
    await until('the barrel is full and the work ends', '(c) => !c.on', 15);
    ok('counted in the journal', (await act('(c) => c.L.log.cans?.n')) === 1);
    ok('no second barrel today', await act('(c) => !c.can()'));
    ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
    await act('(c, g) => g.player.teleport(c.spot.x + 170, c.spot.z)');
    await nap(3);
    ok('nothing is left behind', await act('(c, g) => !c.root && !g.scene.children.some((o) => o === c.cans[0])'));
  },
  async dig() {
    const m0 = await money();
    log(
      'plot',
      await act('(c, g) => [c.spot.x, c.spot.z, g.world.cropAt(c.spot.x, c.spot.z), g.world.fieldAt(c.spot.x, c.spot.z)].map((v) => +v.toFixed(1)).join(" ")'),
    );
    await press('KeyE');
    await until('it starts', '(c) => c.on', 5);
    await nap(1.5);
    await shot('dig-start');
    /** E at the moment the needle is there. */ const strike = (lo, hi) =>
      act(
        '(c, g, q) => new Promise((done) => { const t = setInterval(() => { if (c.u < 0 && c.pace < 0.3 && c.needle > q[0] && c.needle < q[1]) { clearInterval(t); g.input.sim("KeyE", true); setTimeout(() => { g.input.sim("KeyE", false); done(true); }, 60); } }, 4); setTimeout(() => { clearInterval(t); done(false); }, 15000); })',
        [lo, hi],
      );
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 8; k++) {
        const bad = !row && k === 3;
        ok(`row ${row + 1} plant ${k + 1}`, await strike(...(bad ? [0.86, 0.99] : [0.6, 0.74])));
        if (!row && k === 2) {
          await nap(0.75);
          await shot('dig-stroke');
        }
        await until('dug', '(c, g, k) => c.gather || c.s > k', 8, k);
      }
      if (!row) {
        const [w, c] = await act('(c) => [c.whole, c.cut]');
        ok('one bad stroke cuts two', w === 38 && c === 2, `${w} whole, ${c} cut`);
        await shot('dig-row');
      }
      await p.keyboard.down('KeyE');
      if (!row) {
        await nap(3);
        await shot('dig-gather');
      }
      await until('gathered', '(c, g, r) => !c.on || (!c.gather && c.full[r])', 25, row);
      await p.keyboard.up('KeyE');
    }
    await until('the work ends', '(c) => !c.on', 5);
    ok('paid', (await money()) - m0 > 150, `${(await money()) - m0} afghani`);
    ok('counted in the journal', (await act('(c) => c.L.log.dig?.n')) === 1);
    ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
    await shot('dig-end');
  },
  async wood() {
    const m0 = await money();
    await press('KeyE');
    await until('it starts', '(c) => c.on', 5);
    await nap(1.5);
    await shot('wood-start');
    /** Turns the crack to the front and swings to the given height. */ const swing = async (q) => {
      await until('a log is on the block', '(c) => c.mode === "aim" && c.power === 0', 6);
      ok(
        'the crack is turned',
        await act(
          '(c, g) => new Promise((done) => { const t = setInterval(() => { const a = Math.atan2(Math.sin(c.turn), Math.cos(c.turn)), ok = Math.abs(a) < 0.1; g.input.sim("KeyA", !ok && a < 0); g.input.sim("KeyD", !ok && a > 0); if (ok) { clearInterval(t); done(true); } }, 8); setTimeout(() => { clearInterval(t); done(false); }, 9000); })',
        ),
      );
      await act(
        '(c, g, q) => new Promise((done) => { g.input.sim("KeyE", true); const t = setInterval(() => { const b = c.band; if (c.power >= (q < 0 ? b[0] - 0.12 : b[0] + 0.05)) { clearInterval(t); g.input.sim("KeyE", false); done(true); } }, 4); setTimeout(() => { clearInterval(t); g.input.sim("KeyE", false); done(false); }, 5000); })',
        q,
      );
    };
    await swing(-1);
    await until('a low swing sticks', '(c) => c.mode === "stuck"', 3);
    for (let n = 0; n < 10; n++) {
      await swing(1);
      if (n === 1) {
        await nap(0.3);
        await shot('wood-split');
      }
      await until(`log ${n + 1} is split`, '(c, g, n) => !c.on || c.n > n', 8, n);
      if (n === 5) {
        await until('next log', '(c) => c.mode === "aim"', 5);
        await p.keyboard.down('KeyE');
        await nap(0.8);
        await shot('wood-up');
        await p.keyboard.up('KeyE');
        await until('settled', '(c, g) => c.mode === "aim" && c.power === 0 || c.n > 6', 6);
      }
      if (await act('(c, g, n) => c.n > n + 1', n)) n++;
    }
    await until('the work ends', '(c) => !c.on', 5);
    ok('paid', (await money()) - m0 >= 60, `${(await money()) - m0} afghani, ${await act('(c) => c.clean')} clean`);
    ok('counted in the journal', (await act('(c) => c.L.log.wood?.n')) === 1);
    ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
    await shot('wood-end');
    /* another light for a picture is not another day */ await p.evaluate(() => {
      __game.sky.set(20, true);
      __game.sky.set(9, true);
    });
    await nap(1);
    ok('photo mode brings no new logs', !(await act('(c) => c.can()')));
    await tomorrow();
    await act('(c) => (c.n = 9)');
    await press('KeyE');
    await until('the last log is on the block', '(c) => c.mode === "aim"', 6);
    const m1 = await money();
    await act('(c) => { c.turn = 0; c.power = c.band[1] - 0.02; c.mode = "hit"; c.u = 0; }');
    await until('it splits', '(c) => c.mode === "split"', 3);
    await press('KeyX');
    await nap(0.4);
    ok('leaving during the last log still pays', (await money()) - m1 === 60, `${(await money()) - m1} afghani`);
    ok('and it is over for today', !(await act('(c) => c.can()')));
  },
  async stuck() {
    await act('(c, g) => { const s = c.stand; g.player.teleport(s.x, s.z, s.yaw); }');
    await nap(2);
    await shot('stuck-wait');
    await press('KeyE');
    await until('it starts', '(c) => c.on', 5);
    const from = await act('(c) => c.s');
    await p.keyboard.down('KeyE');
    await nap(1.6);
    await shot('stuck-push');
    ok('it rolls', (await act('(c) => c.v')) > 0.4);
    /* push, let it roll, push again */ await act(
      '(c, g) => new Promise((done) => { const t = setInterval(() => { if (!c.on) { clearInterval(t); g.input.sim("KeyE", false); done(true); return; } g.input.sim("KeyE", c.breath > (c.pause_ ? 0.75 : 0.12)); c.pause_ = c.breath < 0.13 || (c.pause_ && c.breath < 0.75); }, 30); setTimeout(() => { clearInterval(t); done(false); }, 60000); })',
    );
    await p.keyboard.up('KeyE');
    ok('the engine catches', await act('(c) => c.gone > 0'), `after ${((await act('(c) => c.s')) - from).toFixed(0)} m`);
    await nap(3);
    await shot('stuck-off');
    ok('apples in the bag', await act('(c) => c.L.bag.apple === 2'));
    await until('the car drives away', '(c) => Math.hypot(c.car.position.x - c.spot.x, c.car.position.z - c.spot.z) > 90', 40);
    ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
    /* away from where the car went */ await act(
      '(c, g) => { const s = Math.sign(c.spot.x - c.car.position.x) || 1; g.player.teleport(c.spot.x + s * 200, c.spot.z); }',
    );
    await nap(4);
    const gone = await act(
      '(c, g) => ({ built: !!c.root, absent: c.absent, car: !!g.vehicles.get("stuck-car"), far: c.car && Math.round(c.car.position.distanceTo(g.player.position)) })',
    );
    ok('not a second car today', !gone.built && gone.absent && !gone.car, JSON.stringify(gone));
  },
  async shore() {
    ok('pieces lie on the shore', (await act('(c) => c.bits.length')) >= 10, `${await act('(c) => c.bits.length')} pieces`);
    ok(
      'none lies up on the bank',
      await act('(c) => c.bits.every((b) => c.onShore(b.p.x, b.p.z) && b.p.y < c.spot.y + 6)'),
      await act('(c) => c.bits.map((b) => `${b.p.x.toFixed(0)},${b.p.z.toFixed(0)} up ${(b.p.y - c.spot.y).toFixed(1)}`).join("  ")'),
    );
    const m0 = await money();
    await press('KeyE');
    await until('it starts', '(c) => c.on', 5);
    await nap(1);
    await shot('shore-start');
    await press('KeyQ');
    await nap(0.5);
    await shot('shore-hint');
    for (let n = 0; n < 14 && (await act('(c) => c.on')); n++) {
      const had = await act('(c) => c.n');
      const miss = await act(
        'async (c, g) => { const t = g.time, P = g.player.position; let q; for (let k = 0; k < 6 && c.on && g.time - t < 40; k++) { q = c.near(P); if (!q || q.d < 1.3) return; /* round the spur, not over it: past the warden */ let free = true; for (let d = 2; d < q.d; d++) if (!c.onShore(P.x + ((q.b.p.x - P.x) * d) / q.d, P.z + ((q.b.p.z - P.z) * d) / q.d)) free = false; if (!free && Math.hypot(c.spot.x - P.x, c.spot.z - P.z) > 4) await __far.walk(c.spot.x, c.spot.z + 2, 3, true, false, 20); q = c.near(P); if (q) await __far.walk(q.b.p.x, q.b.p.z, 1.1, true, false, 20); } q = c.on && c.near(P); if (q && q.d > 1.5) return `piece at ${q.b.p.x.toFixed(1)}, ${q.b.p.z.toFixed(1)}, he stands at ${P.x.toFixed(1)}, ${P.z.toFixed(1)}`; }',
      );
      if (miss) {
        ok('every piece can be walked to', false, miss);
        break;
      }
      if (!(await act('(c) => c.on'))) break;
      await press('KeyE');
      if (!n) {
        await nap(0.35);
        await shot('shore-pick');
      }
      await until('in the sack', '(c, g, h) => !c.on || (c.n > h && c.grab < 0) || !c.near(g.player.position) || c.near(g.player.position).d > 1.6', 5, had);
    }
    await until('the shore is clean', '(c) => !c.on', 6);
    ok('most of it is in the sack', (await act('(c) => c.n')) >= 8, `${await act('(c) => c.n')} pieces`);
    ok('paid', (await money()) - m0 >= 40, `${(await money()) - m0} afghani`);
    ok('counted in the journal', (await act('(c) => c.L.log.shore?.n')) === 1);
    ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
    await shot('shore-end');
  },
  async roadtea() {
    const m0 = await money();
    await press('KeyE');
    await until('it starts', '(c) => c.on', 5);
    await nap(5);
    await shot('roadtea-hear');
    for (let k = 0; k < 9; k++) {
      await until('time to pour', '(c) => c.mode === "make" && !c.mix.tea', 25);
      const o = await act('(c) => c.orders[c.turn[c.i]]'),
        wrong = k === 1;
      await press(o.green ? 'KeyA' : 'KeyD');
      if (!k) {
        await nap(0.75);
        await shot('roadtea-pour');
      }
      await until('poured', '(c) => c.mode === "make" && c.mix.tea', 6);
      for (let s = 0; s < o.sugar + (wrong ? 1 : 0); s++) {
        await press('KeyW');
        await nap(0.5);
      }
      if (o.cardamom) {
        await press('KeyS');
        await nap(0.5);
      }
      if (k === 2) await shot('roadtea-made');
      await press('KeyE');
      if (k === 4) {
        await nap(0.9);
        await shot('roadtea-serve');
        const d = await act('(c, g) => Math.hypot(g.player.position.x - c.spot.x, g.player.position.z - c.spot.z)');
        ok('he stands behind the table', d < 0.15, `${d.toFixed(2)} m off his place`);
      }
      await until('served', '(c) => !c.on || c.mode !== "serve"', 5);
    }
    await until('the work ends', '(c) => !c.on', 5);
    ok('one glass was wrong', (await act('(c) => c.good')) === 8, `${await act('(c) => c.good')} of 9`);
    ok('paid', (await money()) - m0 === 125, `${(await money()) - m0} afghani`);
    ok('counted in the journal', (await act('(c) => c.L.log.roadtea?.n')) === 1);
    ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
  },
  async family() {
    const walls = await act(
      '(c, g) => { const s = c.spot, V = g.player.position.clone(), hit = []; for (const x of [-1.6, 0, 1.6]) for (const f of c.folk) { const e = V.clone().set(s.x + Math.cos(s.yaw) * x, s.y + 1.5, s.z - Math.sin(s.yaw) * x), d = f.p.position.clone(); d.y += 1.1; d.sub(e); const l = d.length(), t = g.physics.raycast(e, d.normalize(), l); if (t && t.dist < l - 0.5) hit.push(`${f.f.n} behind something ${t.dist.toFixed(1)} m away`); } return hit; }',
    );
    ok(
      'nothing stands between him and the family',
      !walls.length,
      `${walls.length} of 15 looks blocked ${walls[0] ?? ''}, at ${await act('(c) => c.spot.x.toFixed(1) + ", " + c.spot.z.toFixed(1)')}`,
    );
    ok(
      'no house close to them',
      await p.evaluate(async () => {
        const { gap, housesBy } = await import('/src/game/life/far/land.ts'),
          g = __game,
          c = g.missions.life.acts.find((q) => q.info.id === 'family'),
          L = housesBy(g.world, c.spot.x, c.spot.z, 80);
        return [c.spot, ...c.folk.map((f) => f.p.position)].every((q) => gap(L, q) > 3);
      }),
    );
    const m0 = await money();
    await press('KeyE');
    await until('it starts', '(c) => c.on', 5);
    await nap(2);
    await shot('family-start');
    for (let k = 0; k < 3; k++) {
      if (!k) {
        await act(
          '(c, g) => new Promise((done) => { const t = setInterval(() => { const on = Math.abs(c.cx) > 0.1; g.input.sim("KeyD", on && c.cx > 0); g.input.sim("KeyA", on && c.cx < 0); const w = c.seen.size < 0.4 && c.seen.inn >= 5; g.input.sim("KeyW", !on && w); if (!on && !w) { clearInterval(t); done(true); } }, 20); setTimeout(() => { clearInterval(t); for (const q of ["KeyA", "KeyD", "KeyW"]) g.input.sim(q, false); done(false); }, 15000); })',
        );
      }
      await until('they can be called', '(c) => c.call <= 0', 9);
      await press('KeyQ');
      await until('all five look', '(c) => c.seen.inn === 5 && c.seen.eyes === 5', 12);
      if (!k) {
        ok(
          'his own head and hands are not in the picture',
          await act(
            '(c, g) => { const P = g.player, e = g.camera.position; return Math.hypot(e.x - P.position.x, e.z - P.position.z) > 0.9 || P.rig.full.every((m) => [m.material].flat().every((x) => !x.colorWrite)); }',
          ),
        );
        await shot('family-frame');
      }
      await press('KeyE');
      await nap(1.9);
    }
    await until('the work ends', '(c) => !c.on', 5);
    ok('he is seen again', await p.evaluate(() => __game.player.rig.full.every((m) => [m.material].flat().every((x) => x.colorWrite))));
    ok('three good pictures', (await money()) - m0 >= 60, `${(await money()) - m0} afghani`);
    ok('counted in the journal', (await act('(c) => c.L.log.family?.n')) === 1);
    ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
    await shot('family-end');
  },
  /** The places to photograph out here: raises the camera, looks where a visitor would and takes the picture. */
  async views() {
    for (const [id, x, z, tx, tz, trip] of [
      ['foladi', -3667, 2231, -3736, 2244],
      ['zuhak', 14360, -388, 14014, -306],
      ['haibat', 884, 18718, 976, 18680, true],
    ]) {
      if (trip) {
        await p.evaluate(() => void __amir.trip.go(true));
        await nap(0.5);
        await p.waitForFunction(() => !__amir.trip.busy, null, { timeout: 150000, polling: 200 });
      }
      const go = () => p.evaluate(([x, z]) => __game.player.teleport(x, z, 0), [x, z]);
      await go();
      await p.waitForFunction(([x, z]) => __game.world.known(x, z), [x, z], { timeout: 60000, polling: 200 });
      await nap(4);
      await go();
      await nap(1);
      const m0 = await money();
      await p.evaluate(
        ([id, tx, tz]) => {
          const g = __game,
            P = g.player.position;
          g.player.camera.yaw = Math.atan2(tx - P.x, tz - P.z);
          g.player.camera.pitch = 0;
        },
        [id, tx, tz],
      );
      await press('KeyP');
      await nap(1.2);
      await shot('view-' + id);
      await p.mouse.click(600, 375);
      await nap(1);
      ok(`${id}: the picture counts`, (await money()) - m0 === 80, `${(await money()) - m0} afghani`);
      await press('KeyP');
      await nap(0.6);
    }
  },
  async adrift() {
    ok(
      'three boats are out',
      (await act('(c, g) => [1, 2, 3].filter((k) => { const b = g.world.swans.at(k); return Math.hypot(b.x - b.home[0], b.z - b.home[1]) > 20; }).length')) ===
        3,
    );
    await shot('adrift-shore');
    const m0 = await money();
    await press('KeyE');
    await until('in the boat', '(c, g) => c.on && !c.going && g.world.swans.riding', 12);
    await nap(1);
    await shot('adrift-boat');
    /** Pedals to a goal: the next loose boat, or the rental. */ const pedal = (home) =>
      act(
        '(c, g, home) => new Promise((done) => { const B = g.world.swans, t0 = g.time, t = setInterval(() => { const r = B.riding, n = home ? null : c.near(); if (!r) { clearInterval(t); done(false); return; } const q = home ? { x: B.at(0).home[0], z: B.at(0).home[1] } : B.at(n.i), d = Math.hypot(q.x - r.x, q.z - r.z), e = Math.atan2(q.x - r.x, q.z - r.z) - r.yaw, a = Math.atan2(Math.sin(e), Math.cos(e)), near = d < (home ? 9 : 4), S = (k, v) => g.input.sim(k, v); (window.__trail ??= []).push([r.x, r.z, r.v, r.yaw, q.x, q.z, B.deep(r.x + Math.sin(r.yaw) * 1.45, r.z + Math.cos(r.yaw) * 1.45)]); S("KeyW", !near && (Math.abs(a) < 1 || r.v < 0.7)); S("KeyA", !near && a > 0.08); S("KeyD", !near && a < -0.08); if (near || g.time - t0 > 110) { clearInterval(t); window.__pedal = { d, a, v: r.v, yaw: r.yaw, x: r.x, z: r.z, on: c.on, tied: c.tied, boats: [0, 1, 2, 3].map((k) => { const b = B.at(k); return [b.x, b.z, B.deep(b.x, b.z)].map((q) => +q.toFixed(1)); }), blocked: g.ui.blocking, t: g.time - t0 }; done(near); } }, 30); })',
        home,
      );
    for (let k = 0; k < 3; k++) {
      {
        const at = await pedal(false);
        ok(
          `reaches boat ${k + 1}`,
          at,
          at
            ? ''
            : JSON.stringify(
                await p.evaluate(() => ({
                  ...window.__pedal,
                  trail: window.__trail.filter((_, i) => i % 90 === 0).map((q) => q.map((v) => +v.toFixed(1)).join(' ')),
                })),
              ),
        );
      }
      await press('KeyQ');
      await until('it is on the rope', '(c, g, k) => c.tied.length > k', 3, k);
      if (k === 1) await shot('adrift-two');
    }
    ok('comes home with all of them', await pedal(true));
    await shot('adrift-home');
    await press('KeyQ');
    await until('the work ends', '(c) => !c.on', 4);
    ok('paid', (await money()) - m0 === 150, `${(await money()) - m0} afghani`);
    await nap(1.5);
    ok('stands on land', await p.evaluate(() => __game.player.state === 'foot' && !__game.world.swans.riding));
    ok('counted in the journal', (await act('(c) => c.L.log.adrift?.n')) === 1);
    await shot('adrift-end');
  },
  /* ---- small meetings (src/game/life/meet) ---- */
  /** Three stones, thrown in the green. */
  async skip() {
    const green = (m) =>
      act(
        '(c, g, m) => new Promise((done) => { const t0 = g.time, w = { flat: 2.1, hard: 3 }[m], t = setInterval(() => { const v = 0.5 - 0.5 * Math.cos(c.t * w); if (c.mode === m && c.t > 0.35 && v > 0.74 && v < 0.82) { clearInterval(t); g.input.sim("KeyE", true); setTimeout(() => { g.input.sim("KeyE", false); done(true); }, 60); } else if (g.time - t0 > 15) { clearInterval(t); done(false); } }, 8); })',
        m,
      );
    await meet();
    await nap(2);
    await shot('skip-start');
    for (let k = 0; k < 3; k++) {
      ok(`stone ${k + 1} lies flat`, await green('flat'));
      ok(`stone ${k + 1} is thrown`, await green('hard'));
      await until('it jumps', '(c) => c.jumps >= 2 || c.mode !== "fly" && c.mode !== "throw"', 8);
      if (!k) await shot('skip-fly');
      await until('it sinks', '(c) => !c.on || c.mode === "flat"', 12);
    }
    await over();
    const n = await act('(c) => c.mem.best');
    ok('good throws jump far', n >= 5, `best ${n}`);
    await tomorrow();
    await press('KeyE');
    await until('it starts again', '(c) => c.on', 5);
    await nap(0.8);
    ok('the boy remembers the number', (await heard()).includes(String(n)), await heard());
    await press('KeyX');
  },
  async spring() {
    await act('(c) => (c.L.save.energy = 40)');
    await meet();
    await nap(0.9);
    await shot(job + '-drink');
    const e = await act('(c) => c.L.energy');
    await until('he has drunk', '(c) => c.sips > 0 && c.u < 0', 8);
    await press('KeyE');
    await until('and again', '(c) => c.sips > 1', 8);
    ok('it refreshes', (await act('(c) => c.L.energy')) > e);
    await nap(1.5);
    await press('KeyX');
    await over();
    await shot(job + '-place');
  },
  async echo() {
    await meet();
    await nap(1);
    await shot('echo-start');
    const a = await act('(c) => [c.spot.x, c.spot.z, c.wall.x, c.wall.z]'),
      d = Math.hypot(a[2] - a[0], a[3] - a[1]);
    await press('KeyE');
    await nap(0.2);
    await shot('echo-clap');
    await until('the caves answer', '(c) => c.marks.length === 1', 8);
    await nap(1.6);
    await press('KeyE');
    await nap(2);
    ok('the same place counts once', (await act('(c) => c.marks.length')) === 1);
    for (const [k, f] of [
      [2, 20],
      [3, 40],
    ]) {
      const u = [(a[2] - a[0]) / d, (a[3] - a[1]) / d],
        m = k === 2 ? -20 : 18;
      ok('walks to another place', await act('(c, g, q) => __far.walk(q[0], q[1], 1.5)', [a[0] + u[0] * m, a[1] + u[1] * m]));
      await nap(0.5);
      await press('KeyE');
      await until(`answer ${k}`, '(c, g, k) => c.marks.length >= k', 8, k);
      await nap(1.2);
      void f;
    }
    await over();
    await shot('echo-end');
    await tomorrow();
    ok('he knows him the next day', /Sit with/.test(await act('(c) => c.label()')));
  },
  async niche() {
    await meet();
    await nap(2.5);
    await shot('niche-sit');
    await press('KeyE');
    await nap(3.5);
    await shot('niche-look');
    const one = await heard();
    await press('KeyE');
    await nap(2.2);
    await shot('niche-close');
    await press('KeyE');
    await over();
    await tomorrow();
    await press('KeyE');
    await until('it starts again', '(c) => c.on', 5);
    await nap(0.8);
    const two = await heard();
    ok('another story the next day', two !== one && /came back/.test(two), two);
    await press('KeyX');
  },
  async hoof() {
    await meet();
    await nap(1.5);
    await shot('hoof-start');
    await press('KeyE');
    await nap(1.2);
    ok('pulling at a restless ewe does not help', (await act('(c) => c.pulls')) === 0);
    for (let k = 0; k < 14 && (await act('(c) => c.on')); k++) {
      await p.keyboard.down('KeyQ');
      await until('she is calm', '(c) => !c.on || c.fear < 0.12', 12);
      if (k === 1) await shot('hoof-calm');
      await p.keyboard.up('KeyQ');
      await press('KeyE');
      await nap(0.95);
    }
    await over();
    ok('qurut in the bag', (await act('(c) => c.L.bag.qurut')) === 1);
    await shot('hoof-end');
    await tomorrow();
    ok('he asks again another day', /again/.test(await act('(c) => c.label()')));
  },
  async bundle() {
    await meet();
    await nap(1.6);
    await shot('bundle-up');
    const far = await act('(c, g) => Math.hypot(c.home.x - g.player.position.x, c.home.z - g.player.position.z)');
    ok('her house is a walk away', far > 60 && far < 170, `${far.toFixed(0)} m`);
    /* at her pace: waits when she falls behind */ const go = act(
      'async (c, g) => { const f = async () => { for (let k = 0; k < 90 && c.on; k++) { const P = g.player.position, w = c.people[0].position, d = Math.hypot(c.home.x - P.x, c.home.z - P.z); if (Math.hypot(w.x - P.x, w.z - P.z) > 9) { __far.hold(); await new Promise((r) => setTimeout(r, 700)); continue; } let to = [c.home.x, c.home.z]; if (d > 14) { let i = 0, b = 1e9; c.way.forEach((q, n) => { const e = Math.hypot(q[0] - P.x, q[1] - P.z); if (e < b) { b = e; i = n; } }); while (i < c.way.length - 1 && Math.hypot(c.way[i][0] - P.x, c.way[i][1] - P.z) < 9) i++; to = c.way[i]; } await __far.walk(to[0], to[1], d > 14 ? 4 : 1.6); } }; await f(); return !c.on; }',
    );
    await nap(14);
    await shot('bundle-walk');
    ok('carries it home with her', await go);
    await over();
    await nap(1);
    await shot('bundle-home');
    await tomorrow();
    await press('KeyE');
    await nap(1.2);
    ok('the next day she sits at her door and gives him bolani', (await act('(c) => c.L.bag.bolani')) === 1, await heard());
    await shot('bundle-door');
  },
  async steam() {
    await meet();
    await nap(2);
    await shot('steam-hot');
    await press('KeyE');
    await nap(0.4);
    await shot('steam-burst');
    ok('too early is punished with steam', await act('(c) => c.mode === "wait" && c.burst > 0'));
    await until('it cools down', '(c) => c.heat < 0.28', 40);
    await press('KeyE');
    await until('the cap is off', '(c) => c.mode === "pour"', 5);
    await p.keyboard.down('KeyE');
    await nap(1.5);
    await shot('steam-pour');
    await until('it is full', '(c) => c.mode === "lift"', 12);
    await p.keyboard.up('KeyE');
    await nap(1.2);
    await shot('steam-lift');
    await press('KeyA');
    await until('he is in Bamyan', '(c, g) => !c.on && !c.going && Math.hypot(g.player.position.x - c.spot.x, g.player.position.z - c.spot.z) > 3000', 40);
    await over();
    await shot('steam-town');
    await tomorrow();
    ok('the next day he stands somewhere else and knows him', /Greet/.test(await act('(c) => c.label()')));
    await press('KeyE');
    await nap(1.5);
    await shot('steam-friend');
    await press('KeyD');
    await until('he is at the Red City', '(c, g) => !c.on && !c.going && g.player.position.x > 12000', 40);
    await nap(1);
    await shot('steam-zuhak');
    ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
  },
  async climb() {
    await p.evaluate(() => __game.player.teleport(14173, -662, 0));
    await p.waitForFunction(() => __game.world.anchors.get('zohak_rooms'), null, { timeout: 120000, polling: 300 });
    await nap(3);
    const m0 = await money();
    for (const id of ['tower', 'door', 'rooms', 'top']) {
      job = 'climb_' + id;
      await act('(c) => (c.spot = c.find())');
      await visit(0.2);
      ok(
        `${id}: stands on the path`,
        await act('(c, g) => Math.abs(g.player.position.y - c.spot.y) < 1.2'),
        await act('(c, g) => `${g.player.position.y.toFixed(1)} on ${c.spot.y.toFixed(1)}`'),
      );
      await press('KeyE');
      await until('he looks', '(c) => c.on', 5);
      await nap(2.2);
      await shot('climb-' + id + '-1');
      await until('second look', '(c) => c.k === 1', 15);
      await nap(3.5);
      await shot('climb-' + id + '-2');
      await over();
    }
    ok('paid once for the whole path', (await money()) - m0 === 120, `${(await money()) - m0} afghani`);
  },
};
JOBS.shafa = JOBS.spring;
/** Starts a small meeting. */ async function meet() {
  ok('it is on no map', await act('(c) => !c.L.list.some((q) => q.id === c.info.id)'));
  await press('KeyE');
  await until('it starts', '(c) => c.on', 5);
}
/** It is finished, remembered in the save and the player is free. */ async function over() {
  await until('the meeting ends', '(c) => !c.on', 15);
  await nap(0.4);
  ok('remembered in the save', await act('(c) => JSON.parse(localStorage.getItem("bamyan.save")).met?.[c.info.id]?.n > 0'));
  ok('free to walk', await p.evaluate(() => __game.player.state === 'foot' && __game.player.control !== false));
}
/** Over midnight, then back to the place. */ async function tomorrow() {
  await nap(3);
  await p.evaluate(() => __game.sky.set(23.4));
  await nap(1.2);
  await p.evaluate(() => __game.sky.set(9.5));
  await nap(1.5);
  await visit();
  ok('open again the next day', await act('(c) => c.can()'));
}
const heard = () => p.evaluate(() => __game.ui.subT.textContent);
try {
  const no = jobs.find((j) => !JOBS[j]);
  if (no) throw new Error('unknown job ' + no);
  await open();
  for (const j of jobs) {
    if (j !== jobs[0] && j !== 'views' && j !== 'climb') {
      job = j;
      await visit();
    }
    log('--', j);
    try {
      await JOBS[j]();
    } catch (e) {
      ok(j + ' ran to the end', false, e.message.slice(0, 400));
    }
  }
} catch (e) {
  ok('ran to the end', false, e.message.slice(0, 400));
} finally {
  for (const e of [...errs].slice(0, 8)) {
    console.log(e);
    if (/PAGEERROR|^activity/.test(e)) bad++;
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASS');
  await b.close();
}
process.exit(bad ? 1 : 0);
