// City Park of Kabul, played without drawing: people in it, a ride on the big wheel, a bumper car, closing time. node tools/qa/kabul-citypark.mjs, with npm run dev running; about two minutes.
process.env.BLIND = '1';
const { launch } = await import('./browser.mjs');
const base = process.env.URL_BASE ?? 'http://localhost:5199', b = await launch();
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${JSON.stringify(more)}`); };
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => check(false, 'page error', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('LOG', m.text().slice(0, 300)));
  await p.goto(`${base}/?qa&t=17&quality=low&city=kabul`); await p.waitForFunction('window.__ready', null, { timeout: 280000 });
  await p.evaluate(async () => {
    const g = window.__game, M = g.missions, L = M.life, S = M.saveData, nap = (s) => new Promise((r) => setTimeout(r, s * 1000)); g.engine.gate.on = false;
    const till = async (f, s = 12) => { const t = performance.now(); while (performance.now() - t < s * 1000) { if (f()) return true; await nap(0.1); } return false; };
    const tap = async (k) => { g.input.sim(k, true); await nap(0.08); g.input.sim(k, false); await nap(0.12); };
    const go = async (id) => { const a = L.acts.find((q) => q.info.id === id); g.player.teleport(a.spot.x, a.spot.z, 0); await till(() => g.world.there(a.spot.x, a.spot.z), 40); await till(() => a.root && a.manned, 12); const q = a.w(0, 0, -0.3); g.player.teleport(q.x, q.z, a.spot.yaw); await nap(0.8); return a; };
    window.T = { g, M, L, S, nap, till, tap, go }; M.resume(); await nap(1); S.money = 500;
  });
  const w = await p.evaluate(async () => {
    const { g, L, S, nap, till, tap, go } = T, a = await go('ride_wheel'); await nap(4);
    const A = g.npcs.ambient, near = A.souls.filter((s) => s.p.position.distanceTo(g.player.position) < 60), r = { at: g.player.position.toArray().map((v) => +v.toFixed(1)), people: near.length, sitting: near.filter((s) => s.p.aboard).length, kids: near.filter((s) => s.p.child).length };
    await tap('KeyE'); r.on = await till(() => a.on && g.player.aboard, 8); r.paid = 500 - S.money; const y = []; for (let i = 0; i < 9; i++) { await nap(1); y.push(+g.player.position.y.toFixed(2)); } r.y = y; r.dt = a.i; r.view = g.player.camera.view;
    await till(() => g.player.position.y > r.at[1] + 6, 60); r.high = +g.player.position.y.toFixed(1); await tap('KeyE'); r.off = await till(() => !a.on, 5); await nap(1.5); r.down = g.player.position.toArray().map((v) => +v.toFixed(1)); r.health = g.player.health; r.state = g.player.state; r.view2 = g.player.camera.view; r.money = S.money; return r;
  });
  check(w.on && w.paid === 50 && w.high > w.at[1] + 5, 'he rides the big wheel', w);
  check(w.off && Math.abs(w.down[1] - w.at[1]) < 0.4 && w.health > 99 && w.state === 'foot', 'he gets off high up and stands safe on the ground', w.down);
  check(w.people > 20 && w.sitting > 8 && w.kids > 0, 'people of all ages are there', [w.people, w.sitting, w.kids]);
  const c = await p.evaluate(async () => {
    const { g, L, S, nap, till, tap, go } = T, a = await go('ride_cars'); await nap(3); const m = S.money; await tap('KeyE'); const r = { on: await till(() => a.on && g.player.aboard, 8), paid: m - S.money, riders: g.npcs.ambient.souls.filter((s) => s.p.act && s.p.aboard).length };
    const at = [], box = [1e9, -1e9, 1e9, -1e9]; g.input.sim('KeyW', true); for (let i = 0; i < 40; i++) { g.input.sim('KeyA', i % 9 > 5); await nap(0.5); const q = g.player.position; at.push([q.x, q.z]); } g.input.sim('KeyW', false); g.input.sim('KeyA', false);
    r.way = +at.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - at[i - 1][0], q[1] - at[i - 1][1]) : 0), 0).toFixed(1); r.note = document.body.innerText.match(/\d+ seconds left, \d+ bumps?/)?.[0]; r.y = +g.player.position.y.toFixed(2); r.cam = +g.camera.position.distanceTo(g.player.position).toFixed(1); await tap('KeyX'); r.off = await till(() => !a.on, 5); await nap(1); r.end = g.player.position.toArray().map((v) => +v.toFixed(1)); r.health = g.player.health; r.spot = [a.spot.x, a.spot.y, a.spot.z].map((v) => +v.toFixed(1)); void L; return r;
  });
  check(c.on && c.paid === 50 && c.way > 12 && /bump/.test(c.note ?? ''), 'he drives a bumper car among others', c);
  check(c.off && Math.abs(c.end[1] - c.spot[1]) < 0.5 && c.health > 99, 'he gets out before the hall', c.end);
  const n = await p.evaluate(async () => { const { g, L, nap } = T; g.sky.set(23.4); await nap(6); const A = g.npcs.ambient; return { can: L.acts.find((q) => q.info.id === 'ride_wheel').can(), still: A.souls.filter((s) => s.p.aboard).length, seen: A.souls.length }; });
  check(!n.can, 'closed at night', n);
} finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
