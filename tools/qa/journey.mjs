// The road between Bamyan and Kabul, there and back with the keys a player has: BLIND=1 FAST=4 DARK=1 node tools/qa/journey.mjs [foot|car|hurt|tale|free [prefix]]   Needs a server (URL_BASE, default http://localhost:5199).
// foot, car: chosen on the list of the bus station, there he stands on the ground with control, the clock moved on, and the stop on the other side brings him home. car: the same car, with its dents. hurt: he goes down in Kabul and stands up at the stop. tale, free: he comes to Kabul out of the occupied town or out of free play as Laila, and goes back into the same. With a prefix: pictures of every scene (without FAST and DARK).
import { launch } from './browser.mjs';
const how = process.argv[2] ?? 'foot', pre = process.argv[3], b = await launch(), t0 = Date.now();
let bad = 0;
const ok = (n, v, d = '') => { if (!v) bad++; console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), v ? 'PASS' : 'FAIL', n, d); };
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), url = process.env.URL_BASE ?? 'http://localhost:5199';
  p.on('pageerror', (e) => ok('no errors', false, e.message));
  p.on('console', (m) => { if (/journey/.test(m.text())) ok('no trouble on the way', false, m.text()); });
  const ev = (f, a) => p.evaluate(f, a), until = (f, a, ms = 60000) => p.waitForFunction(f, a, { timeout: ms, polling: 100 }).then(() => true, () => false);
  const key = async (k) => { await p.keyboard.press(k, { delay: 120 }); await p.waitForTimeout(400); };
  const ready = async () => { await p.waitForFunction('window.__ready', null, { timeout: 280000 }); if (process.env.BLIND) await ev(() => { window.__game.engine.gate.on = false; }); };
  const now = () => ev(() => { const g = window.__game, P = g.player, w = g.world, c = P.vehicle; return { city: new URLSearchParams(location.search).get('city') ?? 'bamyan', x: +P.position.x.toFixed(1), z: +P.position.z.toFixed(1), off: +(P.position.y - w.floorAt(P.position.x, P.position.z, P.position.y + 1)).toFixed(2), state: P.state, seen: P.root.visible, car: c?.look, dust: c?.dust, dents: c?.dents.length, hp: c?.health, kin: c?.kin, t: +g.sky.time.toFixed(2), black: +getComputedStyle(g.ui.fadeEl).opacity, view: P.camera.mode, bus: g.vehicles.list.filter((v) => v.id === 'trip-bus').length, offer: g.interact.current?.id, says: String(g.interact.current?.label?.[0] ?? '') }; });
  const look = async (n) => { if (!pre) return; await ev(() => window.__look?.()); await p.screenshot({ path: `${pre}-${n}.png`, timeout: 120000 }); console.log('     picture', n); };
  const fine = (s, car) => s.state === (car ? 'vehicle' : 'foot') && s.black < 0.05 && Math.abs(s.off) < (car ? 0.9 : 0.5) && s.seen && !/cinematic/.test(s.view);
  const over = () => until(() => !window.__game.missions.journey.busy, null, 150000);
  /** the scene of leaving, the new page, the scene of arriving */
  const travel = async (to, tag) => {
    await ev(() => { const u = new URL(location.href); u.searchParams.delete('qa'); u.searchParams.set('all', ''); history.replaceState(null, '', u.href); }); /* there the page opens as a player of the whole game sees it (`all`, src/core/edition.ts): the name of the city, and it waits for a key */
    await key('KeyE');
    ok(`${tag}: he sets out`, await until(() => window.__game.missions.journey.busy, null, 5000));
    if (pre) for (let i = 0; i < 5; i++) { await p.waitForTimeout(900); if (await ev(() => !window.__ready)) break; await look(`${tag}-away${i}`); }
    await p.waitForURL((u) => (u.searchParams.get('city') ?? 'bamyan') === to, { timeout: 150000 });
    await ready();
    ok(`${tag}: the name of the city waits for a key`, await until(() => !!document.getElementById('arrive'))); await look(`${tag}-name`); await key('KeyF');
    ok(`${tag}: the arrival begins`, await until(() => window.__game.missions.journey.busy, null, 8000));
    if (pre) for (let i = 0; i < 7; i++) { await until(() => +getComputedStyle(window.__game.ui.fadeEl).opacity < 0.5, null, 60000); if (await ev(() => !window.__game.missions.journey.busy)) break; await look(`${tag}-in${i}`); await p.waitForTimeout(1300); }
    ok(`${tag}: the scene ends`, await over());
    await p.waitForTimeout(1500);
    const s = await now();
    await look(`${tag}-there`);
    return s;
  };
  if (how === 'hurt') {
    await p.goto(`${url}/?qa&city=kabul`); await ready();
    const s = await now(); ok('he stands in Kabul', fine(s, false), JSON.stringify(s)); ok('a minivan waits', await until(() => { const g = window.__game, v = g.missions.journey.stop.van; return g.vehicles.parkedAt(v.x, v.z, 6) !== null; }, null, 9000));
    await ev(() => window.__game.player.damage(999)); await until(() => window.__game.player.state === 'foot' && +getComputedStyle(window.__game.ui.fadeEl).opacity < 0.05 && window.__game.player.health > 1, null, 60000);
    const e = await now(); ok('down, and up again at the stop', fine(e, false) && /trip-home/.test(e.offer), JSON.stringify(e)); throw 0;
  }
  if (how === 'tale' || how === 'free') {
    await p.addInitScript((mode) => {
      if (sessionStorage.getItem('begun')) return;
      sessionStorage.setItem('begun', '1');
      localStorage.setItem('bamyan.sangar', '{"v":2,"done":["s02_latif"]}');
      sessionStorage.setItem('bamyan.trip', JSON.stringify({ city: 'kabul', from: 'bamyan', at: null, hour: 12, by: null, mode }));
    }, how);
    const kind = () => ev(() => { const g = window.__game, m = g.missions; return { tale: m.inTale, salsal: m.salsal, town: typeof g.town?.state === 'string' ? g.town.state : null, active: m.active }; });
    await p.goto(`${url}/?all&city=kabul`); await ready();
    await until(() => !!document.getElementById('arrive')); if (how === 'free') await ev(() => { window.__game.missions.me = 'roya'; }); await key('KeyF'); await until(() => window.__game.missions.journey.busy, null, 8000); await over(); await p.waitForTimeout(1500);
    let s = await now(), k = await kind(); ok('in Kabul as before', fine(s, false) && k.tale === (how === 'tale') && k.salsal === (how === 'free'), JSON.stringify([k, s]));
    await ev(() => { const g = window.__game, o = g.missions.journey.stop; g.player.teleport(o.foot.x, o.foot.z, o.foot.yaw); }); await p.waitForTimeout(2500);
    s = await travel('bamyan', 'back'); k = await kind(); ok('and so in Bamyan', fine(s, false) && k.tale === (how === 'tale') && k.salsal === (how === 'free') && (k.town === 'occupied') === (how === 'tale'), JSON.stringify([k, s])); throw 0;
  }
  const car = how === 'car';
  await p.goto(`${url}/?qa`); await ready(); await ev(() => window.__game.sky.set(6));
  await ev((car) => { const g = window.__game, q = window.__amir.trip.gates.find((a) => a.id === 'bus'); if (car) { const c = g.vehicles.spawn('corolla', { x: q.x, z: q.z, yaw: q.yaw }); c.health = c.maxHealth * 0.7; g.vehicles.enter(c); } else g.player.teleport(q.x, q.z, q.yaw); }, car);
  await p.waitForTimeout(1800);
  let s = await now(); ok('the station offers its list', s.offer === 'trip-bus', s.says); const t = s.t;
  await key('KeyE');
  for (let i = 0; i < 12 && !(await ev(() => (document.querySelector('.b-main')?.innerText ?? '').includes('Kabul'))); i++) await key('KeyS');
  await look('list');
  s = await travel('kabul', 'there');
  ok('in Kabul, on the ground, with control', s.city === 'kabul' && fine(s, car), JSON.stringify(s));
  ok('nine hours later', Math.abs(s.t - t - 9) < 0.6, (s.t - t).toFixed(2));
  if (car) ok('in his own car, as it was', s.car === 'corolla' && s.hp > 1 && !s.kin && s.dust > 0.2);
  ok('the minivan has driven on', await until(() => !window.__game.vehicles.list.some((v) => v.id === 'trip-bus')));
  await ev((car) => { const g = window.__game, o = g.missions.journey.stop, c = g.player.vehicle; if (car) c.place(o.x, o.z, o.yaw); else g.player.teleport(o.foot.x, o.foot.z, o.foot.yaw); }, car);
  await p.waitForTimeout(2500);
  s = await now(); ok('the way back is offered', s.offer === 'trip-home' && /Bamyan/.test(s.says), s.says); await look('home-stop');
  s = await travel('bamyan', 'back');
  ok('at the station in Bamyan, with control', s.city === 'bamyan' && fine(s, car) && Math.hypot(s.x + 131, s.z + 192) < 22, JSON.stringify(s));
  if (car) ok('still the same car', s.car === 'corolla');
  ok('the next day at one', Math.abs(s.t - 13) < 0.3, String(s.t));
  await p.waitForTimeout(3000); s = await now(); ok('and it stays so', fine(s, car), JSON.stringify(s));
} catch (e) { if (e !== 0) ok('ran to the end', false, e.message.slice(0, 400)); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
