// Plays the work in the valleys and at the lakes with real key presses: node tools/qa/far.mjs <job> [more jobs] [--out dir]   Needs a server (URL_BASE, default http://localhost:5199).
// BLIND=1 works without a graphics chip; SHOTS=1 then still takes pictures. Long ways are shortened: the bot is put down a few hundred metres before each goal and goes the rest itself.
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
const at = process.argv.indexOf('--out'), jobs = process.argv.slice(2, at > 0 ? at : undefined);
let job = jobs[0] ??= 'line'; const out = at > 0 ? process.argv[at + 1] : process.env.TMPDIR ?? '.', t0 = Date.now(); mkdirSync(out, { recursive: true });
let bad = 0; const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a), ok = (n, v, d = '') => { if (!v) bad++; log(v ? 'PASS' : 'FAIL', n, d); };
const b = await launch(), p = await b.newPage({ viewport: { width: 1200, height: 750 } }), errs = new Set();
p.on('pageerror', (e) => errs.add('PAGEERROR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' || /^(activity|valley tile)/.test(m.text())) errs.add(m.text().slice(0, 300)); }); await p.routeWebSocket(/.*/, () => {});
const nap = (s) => p.waitForTimeout(s * 1000), press = (k) => p.keyboard.press(k, { delay: 70 });
/** f gets the job, the game and an argument. */
const act = (f, a) => p.evaluate(`(${f})(__game.missions.life.acts.find((q) => q.info.id === ${JSON.stringify(job)}), __game, ${JSON.stringify(a ?? null)})`);
const until = async (n, f, s = 20, a) => { const end = Date.now() + s * 1000; while (Date.now() < end) { const v = await act(f, a).catch(() => null); if (v) return v; await nap(0.1); } ok(n, false, `not within ${s} s; ${await act('(c, g) => JSON.stringify({ mode: c.mode, p: g.player.position, said: document.querySelector(".b-act")?.innerText })')}`); return null; };
const shot = async (n) => { if (process.env.BLIND) { if (!process.env.SHOTS) return; await p.evaluate(() => window.__look()); } await p.screenshot({ path: `${out}/${n}.png`, timeout: 120000 }).then(() => log('shot', n), (e) => log('no picture', n, e.message.slice(0, 80))); };
const money = () => p.evaluate(() => __game.missions.money), said = () => p.evaluate(() => document.querySelector('.b-act:not([hidden])')?.innerText.replace(/\n/g, ' / ') ?? '');
/** Loads the game in free roam and stands the player at the job. */
async function open(hour = 10) {
  await p.addInitScript(() => localStorage.setItem('bamyan.save', JSON.stringify({ v: 1, done: ['chai'], money: 300, sherds: [], fares: 0 }))); await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=${hour}`); await p.waitForFunction('window.__ready', null, { timeout: 170000 }); if (process.env.BLIND) await p.evaluate(() => { __game.engine.gate.on = false; });
  await p.evaluate(tools); await nap(1); await visit(); log('ready');
}
async function visit(off = 0.5) {
  await p.evaluate((s) => (__game.sky.force = s), SEASON[job] ?? null);
  if (await act('(c) => c.spot.z > 12000')) { await p.evaluate(() => void __amir.trip.go(true)); await nap(0.5); await p.waitForFunction(() => !__amir.trip.busy, null, { timeout: 150000, polling: 200 }); }
  const go = '(c, g, off) => { const s = c.spot; g.player.teleport(s.x - Math.sin(s.yaw) * off, s.z - Math.cos(s.yaw) * off, s.yaw); }'; await act(go, off); await until('the ground is there', '(c, g) => g.world.known(c.spot.x, c.spot.z)', 60); await until('the place is built', '(c) => c.root && c.people.every((q) => q.rig)', 60); await nap(1); await act(go, off); await nap(0.8);
}
/** In the page: walking and driving with keys only. */
function tools() {
  const g = window.__game, I = g.input, held = new Set(), hold = (...k) => { for (const q of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) { const on = k.includes(q); if (on !== held.has(q)) { I.sim(q, on); on ? held.add(q) : held.delete(q); } } }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const B = (window.__far = { hold, goal: null, run: null });
  /** Walks to x, z; steps aside when something is in the way. */
  B.walk = (x, z, stop = 1, run = false) => new Promise((done) => { let best = 1e9, t = g.time, side = 1, till = 0; const t0 = g.time, step = () => { const P = g.player.position, d = Math.hypot(x - P.x, z - P.z), L = B.trail[B.trail.length - 1]; if (!L || Math.hypot(L[0] - P.x, L[1] - P.z) > 2) B.trail.push([P.x, P.z]); if (d < stop || g.time - t0 > 60) { hold(); done(d < stop); return; } if (d < best - 0.15) { best = d; t = g.time; } else if (g.time - t > 0.8 && g.time > till) { side = -side; till = g.time + 1.1; t = g.time + 1; best = 1e9; } g.player.camera.yaw = Math.atan2(x - P.x, z - P.z) + (g.time < till ? side * 1.2 : 0); hold('KeyW', run && d > 4 ? 'ShiftLeft' : ''); setTimeout(step, 30); }; step(); });
  /** The way he came, backwards, then to x, z. */
  B.trail = []; B.home = async (x, z, stop, run) => { const T = B.trail.splice(0).reverse(); for (const [a, c] of T) await B.walk(a, c, 0.9, run); const ok = await B.walk(x, z, stop, run); B.trail = []; return ok; };
  B.car = (x, z, yaw) => g.player.vehicle.place(x, z, yaw);
  /** Follows the road to x, z and stops there. */
  B.drive = (x, z, stop = 10, max = 14) => new Promise((done) => {
    const v = g.player.vehicle, V = v.position.constructor, r = g.vehicles.route(v.position, new V(x, 0, z)), t0 = g.time; const step = () => {
      const p = v.position, d = Math.hypot(x - p.x, z - p.z), s = v.speed; if ((d < stop && Math.abs(s) < 0.5) || g.time - t0 > 150) { hold(); done(d < stop); return; }
      let bi = 0, bd = 1e9; r.forEach(([a, c], i) => { const q = Math.hypot(a - p.x, c - p.z); if (q < bd) { bd = q; bi = i; } }); let k = bi; while (k < r.length - 1 && Math.hypot(r[k][0] - p.x, r[k][1] - p.z) < 6 + Math.abs(s) * 0.7) k++; const [a, c] = d < 14 ? [x, z] : r[k], e = wrap(Math.atan2(a - p.x, c - p.z) - v.yaw), want = d < stop ? 0 : Math.min(max * (1.1 - Math.min(0.8, Math.abs(e))), Math.sqrt(2 * 2.5 * Math.max(0.5, d - stop + 2)));
      hold(s < want ? 'KeyW' : s > want + 1.2 || want === 0 ? 'KeyS' : '', Math.random() < Math.min(1, Math.abs(e) * 2.4) ? (e > 0 ? 'KeyA' : 'KeyD') : ''); setTimeout(step, 30);
    }; step();
  });
}
/** Work that belongs to one season. */ const SEASON = { dig: 'autumn' };
const JOBS = {
  async line() {
    const m0 = await money(); await press('KeyE'); await until('it starts', '(c) => c.on && c.mode === "pick"', 5); await shot('line-pick'); await nap(0.6); await press('KeyS'); await press('KeyW'); await press('KeyE'); await until('they come', '(c) => c.mode === "board"', 5);
    await act('(c) => { const v = c.van.position; return __far.walk(v.x, v.z, 1.6); }'); await press('KeyF'); await until('at the wheel', '(c, g) => g.player.vehicle === c.van', 10); await until('all aboard', '(c) => c.mode === "drive"', 60); ok('four passengers sit', (await act('(c) => c.inside.length')) === 4); await shot('line-aboard');
    ok('it drives out of its place', await act('async (c) => { const v = c.van.position.clone(), q = c.spotOf(1), r = __game.vehicles.route(v, q), e = r.find(([x, z]) => Math.hypot(x - v.x, z - v.z) > 90) ?? r[r.length - 1]; return __far.drive(e[0], e[1], 14); }'));
    for (let n = 0; n < 2; n++) {
      await act('(c, g) => { const q = c.spotOf(c.next).clone(), r = g.vehicles.route(c.van.position, q); let k = r.length - 1; while (k > 1 && Math.hypot(r[k][0] - q.x, r[k][1] - q.z) < 160) k--; __far.car(r[k][0], r[k][1], Math.atan2(r[k + 1][0] - r[k][0], r[k + 1][1] - r[k][1])); }'); await until('the ground is there', '(c, g) => g.world.known(g.player.position.x, g.player.position.z)', 60); await nap(1.5);
      const h = await act('(c) => c.next'); ok('drives to halt ' + h, await act('async (c) => { const q = c.spotOf(c.next).clone(); return __far.drive(q.x, q.z, 14); }'), await said()); await until('they get out at ' + h, `(c) => c.mode !== 'halt' && c.next !== ${h}`, 25); if (!n) await shot('line-halt');
    }
    await until('end of the line', '(c) => c.mode === "end"', 5); const pay = (await money()) - m0; ok('paid by the kilometre', pay > 60, `${pay} afghani, soft ${await act('(c) => c.soft.toFixed(0)')}`); await shot('line-end');
    await nap(1); await press('KeyH'); await until('people for the way back', '(c) => c.mode === "drive" && c.back', 60); ok('three on the way back', (await act('(c) => c.inside.length')) === 3);
    await act('(c, g) => { const q = c.spotOf(0).clone(), r = g.vehicles.route(c.van.position, q); let k = r.length - 1; while (k > 1 && Math.hypot(r[k][0] - q.x, r[k][1] - q.z) < 120) k--; __far.car(r[k][0], r[k][1], Math.atan2(r[k + 1][0] - r[k][0], r[k + 1][1] - r[k][1])); }'); await nap(2); ok('drives back to Bamyan', await act('async (c) => { const q = c.spotOf(0).clone(); return __far.drive(q.x, q.z, 18); }')); await until('the work ends', '(c) => !c.on', 25); ok('counted in the journal', (await act('(c) => c.L.log.line?.n')) === 1);
    await p.evaluate(() => __game.vehicles.exit()); await nap(1); ok('free to walk', await p.evaluate(() => __game.player.state === 'foot')); await p.evaluate(() => __game.player.teleport(300, -240)); await nap(3); ok('nothing is left behind', await act('(c, g) => !c.root && !g.vehicles.get("line-van")'));
  },
  async cans() {
    const far = await act('(c) => Math.hypot(c.bank.x - c.spot.x, c.bank.z - c.spot.z)'); ok('the stream is a walk away', far > 30 && far < 130, `${far.toFixed(0)} m`); const m0 = await money(); await press('KeyE'); await until('it starts', '(c) => c.on', 5); await nap(1); await shot('cans-start');
    ok('walks to the stream', await act('(c) => { __far.trail = []; return __far.walk(c.bank.x, c.bank.z, 1.6); }')); await p.keyboard.down('KeyE'); await nap(1.5); await shot('cans-fill'); await until('the cans are full', '(c) => c.water >= 39.9', 20); await p.keyboard.up('KeyE');
    ok('walks home', await act('(c) => { const b = c.w(0, 0, 1.15); setTimeout(() => (window.__mid = c.water), 6000); return __far.home(b.x, b.z, 1.5); }')); const kept = await act('(c) => c.water'); ok('a walk keeps the water in', kept > 34, `${kept.toFixed(1)} litres, slosh ${await act('(c) => c.slosh.toFixed(2)')}`); await shot('cans-home');
    await press('KeyE'); await nap(1.2); await shot('cans-pour'); await until('it is in the barrel', '(c) => c.stored > 34 && c.pour < 0', 15); ok('paid by the litre', (await money()) - m0 >= 34, `${(await money()) - m0} afghani`);
    await act('(c) => { __far.trail = []; return __far.walk(c.bank.x, c.bank.z, 1.6); }'); await p.keyboard.down('KeyE'); await until('full again', '(c) => c.water >= 39.9', 20); await p.keyboard.up('KeyE'); await act('(c) => { const b = c.w(0, 0, 1.15); return __far.home(b.x, b.z, 1.5, true); }'); const ran = await act('(c) => c.water'); ok('running spills', ran < kept - 3, `${ran.toFixed(1)} litres after a run`);
    await press('KeyE'); await until('poured', '(c) => !c.on || c.pour < 0', 15); if (await act('(c) => c.on')) { await act('(c) => { __far.trail = []; return __far.walk(c.bank.x, c.bank.z, 1.6); }'); await p.keyboard.down('KeyE'); await until('full', '(c) => c.water >= 39.9', 20); await p.keyboard.up('KeyE'); await act('(c) => { const b = c.w(0, 0, 1.15); return __far.home(b.x, b.z, 1.5); }'); await press('KeyE'); }
    await until('the barrel is full and the work ends', '(c) => !c.on', 15); ok('counted in the journal', (await act('(c) => c.L.log.cans?.n')) === 1); ok('no second barrel today', await act('(c) => !c.can()')); ok('free to walk', await p.evaluate(() => __game.player.state === 'foot'));
    await act('(c, g) => g.player.teleport(c.spot.x + 170, c.spot.z)'); await nap(3); ok('nothing is left behind', await act('(c, g) => !c.root && !g.scene.children.some((o) => o === c.cans[0])'));
  },
  async wood() {
    const m0 = await money(); await press('KeyE'); await until('it starts', '(c) => c.on', 5); await nap(1.5); await shot('wood-start');
    /** Turns the crack to the front and swings to the given height. */ const swing = async (q) => { await until('a log is on the block', '(c) => c.mode === "aim" && c.power === 0', 6); ok('the crack is turned', await act('(c, g) => new Promise((done) => { const t = setInterval(() => { const a = Math.atan2(Math.sin(c.turn), Math.cos(c.turn)), ok = Math.abs(a) < 0.1; g.input.sim("KeyA", !ok && a < 0); g.input.sim("KeyD", !ok && a > 0); if (ok) { clearInterval(t); done(true); } }, 8); setTimeout(() => { clearInterval(t); done(false); }, 9000); })')); await act('(c, g, q) => new Promise((done) => { g.input.sim("KeyE", true); const t = setInterval(() => { const b = c.band; if (c.power >= (q < 0 ? b[0] - 0.12 : b[0] + 0.05)) { clearInterval(t); g.input.sim("KeyE", false); done(true); } }, 4); setTimeout(() => { clearInterval(t); g.input.sim("KeyE", false); done(false); }, 5000); })', q); };
    await swing(-1); await until('a low swing sticks', '(c) => c.mode === "stuck"', 3); for (let n = 0; n < 10; n++) { await swing(1); if (n === 1) { await nap(0.3); await shot('wood-split'); } await until(`log ${n + 1} is split`, '(c, g, n) => !c.on || c.n > n', 8, n); if (n === 5) { await until('next log', '(c) => c.mode === "aim"', 5); await p.keyboard.down('KeyE'); await nap(0.8); await shot('wood-up'); await p.keyboard.up('KeyE'); await until('settled', '(c, g) => c.mode === "aim" && c.power === 0 || c.n > 6', 6); } if (await act('(c, g, n) => c.n > n + 1', n)) n++; }
    await until('the work ends', '(c) => !c.on', 5); ok('paid', (await money()) - m0 >= 60, `${(await money()) - m0} afghani, ${await act('(c) => c.clean')} clean`); ok('counted in the journal', (await act('(c) => c.L.log.wood?.n')) === 1); ok('free to walk', await p.evaluate(() => __game.player.state === 'foot')); await shot('wood-end');
  },
};
try { const no = jobs.find((j) => !JOBS[j]); if (no) throw new Error('unknown job ' + no); await open(); for (const j of jobs) { if (j !== jobs[0]) { job = j; await visit(); } log('--', j); try { await JOBS[j](); } catch (e) { ok(j + ' ran to the end', false, e.message.slice(0, 400)); } } } catch (e) { ok('ran to the end', false, e.message.slice(0, 400)); }
finally { for (const e of [...errs].slice(0, 8)) { console.log(e); if (/PAGEERROR|^activity/.test(e)) bad++; } console.log(bad ? `${bad} FAILED` : 'ALL PASS'); await b.close(); } process.exit(bad ? 1 : 0);
