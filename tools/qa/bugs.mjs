// Faults that players could run into, each played once so that it does not come back: node tools/qa/bugs.mjs <play|saves|title> [words of one test]
// Each test names what went wrong. URL_BASE picks the server. Time is counted in frames of the game, so a slow computer makes it slower, not wrong.
import { launch } from './browser.mjs';
const part = process.argv[2] ?? 'play', only = process.argv[3] ?? '', base = process.env.URL_BASE ?? 'http://localhost:5199';
const DONE = ['chai', 'kachalu', 'niche', 'dust', 'gholghola', 'light'], SAVE = { v: 1, done: DONE, money: 900, sherds: [], fares: 0 };
/** An old save with holes and unknown things in it. */
const BAD = { v: 1, done: ['chai', 'kachalu'], money: null, sherds: null, bag: null, friends: null, log: { tea: null }, faces: null, own: { home: true, wear: { suit: 'gold', over: 'black' }, closet: null, cars: [null, { id: 'own-1', look: 'spaceship', hp: 1, x: 60, y: 0, z: -224 }, { id: 'own-2', look: 'wagon', color: 1, hp: null, x: -320, y: 13, z: -290, yaw: null }] }, at: { id: 'gone', step: 'x' } };
const OPEN = { play: ['/?qa', JSON.stringify(SAVE), null], saves: ['/?qa', JSON.stringify(BAD), '{"quality":"huge"'], title: ['/', JSON.stringify(SAVE), null] }[part];
/** Helpers in the page. */
const HELP = () => {
  const g = window.__game, M = g.missions, P = g.player, L = M.life, Q = (window.Q = { g, M, P, L, V: g.vehicles, W: L.wheels, frames: 0, items: new Set(), starts: 0 }); const count = () => { Q.frames++; requestAnimationFrame(count); }; count(); g.on('game:start', () => Q.starts++);
  const { add, remove } = g.interact; g.interact.add = (i) => { Q.items.add(i.id); add(i); }; g.interact.remove = (id) => { Q.items.delete(id); remove(id); };
  Q.until = (f, secs = 12) => new Promise((ok) => { const end = Q.frames + secs * 60, t = setInterval(() => { let v = false; try { v = f(); } catch { /* not there yet */ } if (v || Q.frames >= end) { clearInterval(t); ok(v); } }, 8); }); Q.nap = (secs) => Q.until(() => false, secs);
  Q.tap = async (k) => { g.input.sim(k, true); await Q.nap(0.07); g.input.sim(k, false); await Q.nap(0.07); };
  Q.step = () => { const r = M.run; return r && !r.over ? `${r.mission.id}/${r.mission.steps[r.step].id}` : M.free.active ? 'free' : 'idle'; }; Q.goal = () => document.querySelector('.b-obj:not([hidden])')?.innerText ?? '';
  Q.leave = async () => { void M.leave(); await Q.until(() => Q.step() === 'free'); await Q.nap(1); }; Q.well = () => Q.until(() => P.state === 'foot' && P.health > 90 && !M.free.down, 10);
  /** Starts an activity, standing at its place. */ Q.act = async (id) => { const a = L.acts.find((q) => q.info.id === id), s = a.spot; P.teleport(s.x, s.z, s.yaw, s.y); await Q.until(() => a.root && a.people.every((q) => q.rig)); await Q.nap(0.5); L.start(a); await Q.nap(0.4); return L.cur === a ? a : null; };
  /** A place on the bazaar road. */ const r = g.world.nearestRoad(300, -240, 60, 7); Q.road = { x: r.road.p[r.k], y: r.road.p[r.k + 1], z: r.road.p[r.k + 2], yaw: 0 };
  /** A controller played by the test. */ const pad = { id: 'test', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; Q.pad = { plugged: false, axes: pad.axes, set: (i, v) => (pad.buttons[i] = { pressed: v > 0, value: v }) }; navigator.getGamepads = () => (Q.pad.plugged ? [pad] : [null]);
};
/** Name, and a function in the page that returns [passed, detail]. */
const PLAY = [
  ['no sack prompts in the field after leaving Kachalu halfway', async () => { Q.M.start('kachalu'); await Q.until(() => Q.step() === 'kachalu/load'); await Q.until(() => { if (Math.random() < 0.05) { Q.g.emit('scene:skip', {}); Q.g.ui.hush(); } return Q.items.has('sack0'); }); const had = Q.items.has('sack0'); await Q.leave(); const left = [...Q.items].filter((i) => i.startsWith('sack')); return [had && !left.length, left]; }],
  ['he can get out of a wrecked vehicle', async () => { const out = {}; for (const k of ['corolla', 'motorbike']) { const v = Q.V.spawn(k, { ...Q.road, id: 'qa', story: true }); Q.V.enter(v); await Q.nap(0.5); v.damage(9999); await Q.nap(0.4); const was = Q.P.vehicle === v && v.dead; await Q.tap('KeyF'); await Q.until(() => !Q.P.vehicle, 3); out[k] = was && Q.P.state === 'foot'; Q.P.vehicle && Q.V.exit(); v.remove(); await Q.nap(0.5); } return [out.corolla && out.motorbike, out]; }],
  ['eating ends when he goes down', async () => { Q.L.put('naan', 1); const ate = Q.L.eat('naan'); await Q.nap(0.8); Q.P.damage(999); await Q.nap(0.4); const still = Q.L.eating; await Q.well(); return [ate && !still && !Q.P.peaceful, still]; }],
  ['vehicles at his house are repaired after a night, not after lying down', async () => { Q.M.saveData.own = { home: true, cars: [] }; Q.g.sky.set(21); const y = Q.g.world.heightAt(-326, -291.5), r = Q.W.buy('wagon', 1, { x: -326, y, z: -291.5, yaw: 1.57 }); r.hp = 0.4; const bed = await Q.act('myhouse'); await Q.tap('KeyQ'); await Q.until(() => bed.until < 0, 25); await Q.tap('KeyX'); await Q.nap(0.5); const night = r.hp; Q.W.car(r)?.damage(60); Q.W.update(0, true); const hurt = r.hp; await Q.act('myhouse'); await Q.tap('KeyX'); await Q.nap(0.5); const after = r.hp; Q.W.sell(r); delete Q.M.saveData.own; return [night > 0.95 && hurt < 0.9 && after === hurt, { night, hurt, after }]; }],
  ['taxi work ends when his own car is left far behind', async () => { Q.M.saveData.own = { cars: [] }; Q.g.sky.set(11); Q.P.teleport(Q.road.x + 3, Q.road.z); await Q.nap(0.5); const r = Q.W.buy('wagon', 1, Q.road); await Q.nap(0.3); Q.V.enter(Q.W.car(r)); await Q.nap(0.5); await Q.tap('KeyT'); await Q.nap(0.4); const on = Q.M.free.busy; Q.V.exit(); await Q.nap(0.3); Q.P.teleport(Q.road.x + 420, -150); await Q.nap(1.5); Q.P.teleport(Q.road.x + 3, Q.road.z); await Q.until(() => Q.W.car(r), 4); Q.V.enter(Q.W.car(r)); await Q.nap(0.5); const goal = Q.goal(), seated = Q.P.vehicle?.id === r.id; if (Q.M.free.busy) await Q.tap('KeyT'); Q.V.exit(); await Q.nap(0.3); Q.W.sell(r); delete Q.M.saveData.own; return [on && seated && !/Get back/.test(goal), goal]; }],
  ['he gets up when the last blow comes with the last step of a mission', async () => { Q.M.start('kachalu', 1); await Q.until(() => Q.step() === 'kachalu/drive' && Q.P.vehicle); await Q.nap(0.5); void Q.M.passed(Q.M.run); await Q.nap(0.2); Q.P.damage(999); const down = Q.P.state; await Q.nap(4); return [down === 'dead' && Q.step() === 'free' && Q.P.state === 'foot' && Q.P.health > 90, [Q.step(), Q.P.state, Q.P.health]]; }],
];
const SAVES = [
  ['a damaged save keeps what can be read', async () => { const s = Q.M.saveData; return [Q.M.money === 100 && Q.M.index === 2 && !Q.M.middle && s.own.home && s.own.wear.over === 'black' && !s.own.wear.suit && s.own.cars.length === 1, s]; }],
  ['the game goes on from a damaged save', async () => { Q.M.resume(); await Q.nap(3); const v = Q.W.car(Q.W.rides[0]); return [Q.step() === 'free' && Q.P.state === 'foot' && !!v && Q.M.free.things.size === 12, [Q.step(), Q.P.state, !!v]]; }],
  ['damaged settings fall back to the standard ones', async () => [Q.g.settings.quality === 'high' && Q.g.settings.sens === 1, Q.g.settings.quality]],
];
const TITLE = [
  ['a double click on Continue starts the game once', async () => { const c = document.querySelector('[data-id=continue]'); c.click(); c.click(); await Q.nap(0.2); c.click(); await Q.until(() => Q.step() === 'free'); await Q.nap(1.5); return [Q.starts === 1 && Q.step() === 'free', Q.starts]; }],
];
const b = await launch(); let bad = 0; const errors = [];
try {
  const p = await b.newPage({ viewport: { width: 960, height: 600 } }); await p.routeWebSocket(/.*/, () => {}); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && /^\[/.test(m.text()) && !/WebGL/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await p.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '' })); await p.goto(base + '/blank'); await p.evaluate(([s, t]) => { localStorage.setItem('bamyan.save', s); if (t) localStorage.setItem('bamyan.settings', t); }, OPEN.slice(1)); await p.goto(base + OPEN[0]);
  const ready = await p.waitForFunction('window.__ready', null, { timeout: 150000 }).then(() => true, () => false); if (!ready) { bad++; console.log('FAIL the game starts', errors.join(' / ')); }
  if (ready) { await p.evaluate(HELP).catch((e) => { bad++; console.log('FAIL the story module starts', e.message.slice(0, 200)); }); for (const [name, f] of { play: PLAY, saves: SAVES, title: TITLE }[part].filter((t) => t[0].includes(only))) { const [ok, more] = await p.evaluate(f).catch((e) => [false, e.message.slice(0, 200)]); if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', name, more === undefined ? '' : JSON.stringify(more)); } }
  if (errors.length) { bad++; console.log('FAIL no error in the console', [...new Set(errors)].slice(0, 5).join(' / ')); }
} finally { await b.close(); }
console.log(part, bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
