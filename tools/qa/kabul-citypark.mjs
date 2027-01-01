// City Park of Kabul, played without drawing: people in it, a ride on the big wheel, a bumper car, closing time. node tools/qa/kabul-citypark.mjs, with npm run dev running; about two minutes. Pictures, on a graphics chip: node tools/qa/kabul-citypark.mjs look <outdir> [inside,gate]: all, or only these places without the rides
const look = process.argv[2] === 'look', out = process.argv[3] ?? 'out';
if (!look) process.env.BLIND = '1';
const { launch } = await import('./browser.mjs');
const base = process.env.URL_BASE ?? 'http://localhost:5199', b = await launch();
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${JSON.stringify(more)}`); };
/** Beside a man and a Corolla, inside the airliner, out of a cabin, in a bumper car. */
const pictures = async (p) => {
  (await import('node:fs')).mkdirSync(out, { recursive: true });
  const shot = async (n) => { await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 86 }); console.log(n, await p.evaluate(() => { const g = T.g, i = g.engine.renderer.info.render; return JSON.stringify({ at: g.player.position.toArray().map((v) => +v.toFixed(1)), tris: i.triangles, calls: i.calls }); })); };
  const A = [2665, 1510], U = [0.851543639265913, -0.5242837308421504], w = (s, o) => [A[0] + U[0] * s - U[1] * o, A[1] + U[1] * s + U[0] * o];
  /* name, where he stands, where he looks, height of his feet (or the ground), a car beside him, pitch */
  const L = [['first', 186, 20, 160, 2], ['carplane', 186, 20, 166, -1, 0, [182, 13.5, 1.2]], ['carwheel', 245, 4.6, 260, 12.5, 0, [249.5, 3.6, 0.9]], ['inside', 166, -1.9, 180, -2.1, 21.6], ['carousel', 157, 26.5, 150.7, 21.6], ['riders', 176.6, 20.6, 171, 15.4], ['river', 262, 33, 262, 60], ['hallfront', 288, 34.6, 292, 42], ['gate', 148, -13, 149, 10], ['east', 312, 12, 285, 14], ['west', -9, 3, 20, 4]];
  const only = process.argv[4]?.split(',');
  for (const [n, s, o, ts, to, y, car] of L) { if (only && !only.includes(n)) continue; const a = w(s, o), t = w(ts, to), c = car && w(car[0], car[1]);
    await p.evaluate(async ({ a, t, y, c, k }) => { const { g, nap, till } = T, P = g.player, yaw = Math.atan2(t[0] - a[0], t[1] - a[1]); if (T.car) g.vehicles.remove?.(T.car); P.teleport(a[0], a[1], yaw); await till(() => g.world.there(a[0], a[1]), 60); await nap(T.warm ? 8 : 30); T.warm = true; if (c) T.car = g.vehicles.spawn('corolla', { x: c[0], z: c[1], yaw: yaw + k, id: 'scale_' + Math.round(c[0]), color: 0xd9d6cc }); if (y) P.place(a[0], y, a[1], yaw); P.camera.yaw = yaw; await nap(5); }, { a, t, y, c, k: car?.[2] }); await shot(n); }
  if (only) return;
  const ride = async (id) => p.evaluate(async (id) => { const { g, tap, till, go } = T, a = await go(id); await tap('KeyE'); return till(() => a.on && g.player.aboard, 10); }, id);
  const turn = (yaw, pitch) => p.evaluate(async ([y, q]) => { const C = T.g.player.camera; C.yaw = y; C.pitch = q; await T.nap(0.5); }, [yaw, pitch]);
  console.log('wheel', await ride('ride_wheel')); await p.waitForTimeout(3000); await shot('ride_low');
  await p.evaluate(() => T.till(() => T.g.player.position.y > 27, 110));
  for (const [n, y] of [['ride_east', 1.3], ['ride_south', 0.3], ['ride_west', -1.8], ['ride_north', 2.7]]) { await turn(y, 0.1); await shot(n); }
  await p.evaluate(async () => { await T.tap('KeyV'); await T.nap(1); }); await shot('ride_outside'); await p.evaluate(() => T.tap('KeyV'));
  await p.evaluate(async () => { T.g.sky.set(19.6); await T.nap(4); }); await turn(1.2, 0.12); await shot('ride_night');
  await p.evaluate(async () => { await T.tap('KeyE'); await T.nap(3); T.g.sky.set(11); await T.nap(2); });
  console.log('cars', await ride('ride_cars')); await p.waitForTimeout(2000); await shot('car_start');
  await p.evaluate(async () => { T.g.input.sim('KeyW', true); await T.nap(5); }); await shot('car_drive'); await p.waitForTimeout(3000); await shot('car_bump');
  await p.evaluate(async () => { await T.tap('KeyV'); await T.nap(1.5); }); await shot('car_eyes'); await p.evaluate(() => T.g.input.sim('KeyW', false));
};
try {
  const p = await b.newPage(look ? { viewport: { width: 1600, height: 900 } } : {});
  p.on('pageerror', (e) => check(false, 'page error', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('LOG', m.text().slice(0, 300)));
  await p.goto(`${base}/?qa&t=${look ? 11 : 17}${look ? '&look' : '&quality=low'}&city=kabul`); await p.waitForFunction('window.__ready', null, { timeout: 280000 });
  await p.evaluate(async () => {
    const g = window.__game, M = g.missions, L = M.life, S = M.saveData, nap = (s) => new Promise((r) => setTimeout(r, s * 1000)); if (!g.q.has('look')) g.engine.gate.on = false;
    const till = async (f, s = 12) => { const t = performance.now(); while (performance.now() - t < s * 1000) { if (f()) return true; await nap(0.1); } return false; };
    const tap = async (k) => { g.input.sim(k, true); await nap(0.08); g.input.sim(k, false); await nap(0.12); };
    const go = async (id) => { const a = L.acts.find((q) => q.info.id === id); g.player.teleport(a.spot.x, a.spot.z, 0); await till(() => g.world.there(a.spot.x, a.spot.z), 40); await till(() => a.root && a.manned, 12); const q = a.w(0, 0, -0.3); g.player.teleport(q.x, q.z, a.spot.yaw); await nap(0.8); return a; };
    window.T = { g, M, L, S, nap, till, tap, go }; M.resume(); await nap(1); S.money = 500;
  });
  if (look) { await pictures(p); console.log(bad ? 'FAILED' : 'DONE'); await b.close(); process.exit(0); }
  const w = await p.evaluate(async () => {
    const { g, L, S, nap, till, tap, go } = T, a = await go('ride_wheel'); await nap(4);
    const A = g.npcs.ambient, near = A.souls.filter((s) => s.p.position.distanceTo(g.player.position) < 60), r = { at: g.player.position.toArray().map((v) => +v.toFixed(1)), people: near.length, sitting: near.filter((s) => s.p.aboard).length, kids: near.filter((s) => s.p.child).length };
    await tap('KeyE'); r.on = await till(() => a.on && g.player.aboard, 25); r.paid = 500 - S.money; const y = []; for (let i = 0; i < 9; i++) { await nap(1); y.push(+g.player.position.y.toFixed(2)); } r.y = y; r.dt = a.i; r.eyes = g.player.camera.seat && g.player.camera.first;
    await till(() => g.player.position.y > r.at[1] + 6, 60); r.high = +g.player.position.y.toFixed(1); await tap('KeyE'); r.off = await till(() => !a.on, 5); await nap(1.5); r.down = g.player.position.toArray().map((v) => +v.toFixed(1)); r.health = g.player.health; r.state = g.player.state; r.after = g.player.camera.seat; r.money = S.money; return r;
  });
  check(w.eyes && !w.after && w.on && w.paid === 50 && w.high > w.at[1] + 5, 'he rides the big wheel', w);
  check(w.off && Math.abs(w.down[1] - w.at[1]) < 0.4 && w.health > 99 && w.state === 'foot', 'he gets off high up and stands safe on the ground', w.down);
  check(w.people > 20 && w.sitting > 8 && w.kids > 0, 'people of all ages are there', [w.people, w.sitting, w.kids]);
  const c = await p.evaluate(async () => {
    const { g, L, S, nap, till, tap, go } = T, a = await go('ride_cars'); await nap(3); const m = S.money; await tap('KeyE'); const r = { on: await till(() => a.on && g.player.aboard, 25), paid: m - S.money, riders: g.npcs.ambient.souls.filter((s) => s.p.act && s.p.aboard).length };
    const at = [], box = [1e9, -1e9, 1e9, -1e9]; g.input.sim('KeyW', true); for (let i = 0; i < 40; i++) { g.input.sim('KeyA', i % 9 > 5); await nap(0.5); const q = g.player.position; at.push([q.x, q.z]); } g.input.sim('KeyW', false); g.input.sim('KeyA', false);
    r.way = +at.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - at[i - 1][0], q[1] - at[i - 1][1]) : 0), 0).toFixed(1); r.note = document.body.innerText.match(/\d+ seconds left, \d+ bumps?/)?.[0]; r.y = +g.player.position.y.toFixed(2); r.cam = +g.camera.position.distanceTo(g.player.position).toFixed(1); await tap('KeyX'); r.off = await till(() => !a.on, 5); await nap(1); r.end = g.player.position.toArray().map((v) => +v.toFixed(1)); r.health = g.player.health; r.spot = [a.spot.x, a.spot.y, a.spot.z].map((v) => +v.toFixed(1)); void L; return r;
  });
  check(c.on && c.paid === 50 && c.way > 12 && /bump/.test(c.note ?? ''), 'he drives a bumper car among others', c);
  check(c.off && Math.abs(c.end[1] - c.spot[1]) < 0.5 && c.health > 99, 'he gets out before the hall', c.end);
  const n = await p.evaluate(async () => { const { g, L, nap } = T; g.sky.set(23.4); await nap(6); const A = g.npcs.ambient; return { can: L.acts.find((q) => q.info.id === 'ride_wheel').can(), still: A.souls.filter((s) => s.p.aboard).length, seen: A.souls.length }; });
  check(!n.can, 'closed at night', n);
} finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
