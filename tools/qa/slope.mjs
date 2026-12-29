// Skiing in the game itself: a robot takes the skis at the hut, rides the rope lift up, comes down with real keys, goes up again, falls, gives the skis back and is thrown out by a wound.
// BLIND=1 FAST=1 DARK=1 node tools/qa/slope.mjs <outdir> [lift down again fall home hurt]     with SHOTS=1 (no DARK) also pictures; on a computer with a graphics chip without all these
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
const [, , dir = 'out', ...only] = process.argv, base = process.env.URL_BASE ?? 'http://localhost:5199', part = (n) => !only.length || only.includes(n);
mkdirSync(dir, { recursive: true });
const b = await launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errs = new Set();
let bad = 0;
const ok = (n, v, d = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, d); };
p.on('pageerror', (e) => errs.add(e.message.slice(0, 300)));
p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|WebSocket/.test(m.text())) errs.add(m.text().slice(0, 300)); });
const ev = (f, a) => p.evaluate(f, a), nap = (s) => p.waitForTimeout(s * 1000);
const until = async (f, secs, a) => { for (let t = 0; t < secs; t += 0.25) { const v = await ev(f, a); if (v) return v; await nap(0.25); } return null; };
const drawn = async () => { if (!process.env.BLIND) return nap(0.05); const seen = ev(() => window.__look()); await nap(0.02); await seen; };
/** Nothing is drawn between two pictures, so what came near since then is still being made ready: he is held still until it is there, and goes on a moment longer. */
const shot = async (n) => { if (process.env.BLIND && !process.env.SHOTS) return;
  await ev(() => { const S = __game.missions.life.hero.ski; S.fixed = function () { return this.on; }; S.powder.step = () => {}; });
  for (let i = 0, still = 0; i < 40 && still < 3; i++) { await drawn(); await new Promise((f) => setTimeout(f, 150)); still = (await ev(() => __game.engine.gate.busy || window.__valley?.busy)) ? 0 : still + 1; }
  await ev(() => { const S = __game.missions.life.hero.ski; delete S.fixed; delete S.powder.step; }); for (let i = 0; i < 12; i++) { await nap(0.05); if (i > 9) await drawn(); }
  await p.screenshot({ path: `${dir}/${n}.jpg`, quality: 88, type: 'jpeg' }); console.log('shot', n); };
const press = async (k) => { await ev((k) => __game.input.sim(k, true), k); await nap(0.1); await ev((k) => __game.input.sim(k, false), k); await nap(0.1); };
const look = () => ev(() => { const g = __game, L = g.missions.life, A = L.cur, P = g.player, S = L.hero.ski, y = g.sky.look; return { cur: A?.info.id ?? null, state: A?.state, t: A?.t && +A.t.toFixed(1), ski: S.on, falls: S.falls, top: +(S.top * 3.6).toFixed(0), pose: P.state, pos: P.position.toArray().map((n) => +n.toFixed(1)), hp: Math.round(P.health), lie: +g.sky.lie.toFixed(2), bare: +y.bare.toFixed(2), black: +getComputedStyle(document.querySelector('.b-fade') ?? document.body).opacity, meter: document.querySelector('.b-meter:not([hidden])')?.textContent ?? '', best: g.missions.saveData.times?.ski?.best, sticks: !!A?.sticks }; });
/** Skis down the middle, or from side to side (`sway`, metres): W to push off and crouch, A and D for the way, S when too fast. */
const robot = ([most, sway = 0]) => {
  const g = __game, I = g.input, held = new Set(), S = g.missions.life.hero.ski, R = g.world.valley.runs[0].p, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const hold = (...k) => { for (const q of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) if (k.includes(q) !== held.has(q)) { I.sim(q, k.includes(q)); k.includes(q) ? held.add(q) : held.delete(q); } };
  clearInterval(window.__rob?.id); const B = (window.__rob = { off: 0, top: 0, jam: 0, i: 0 });
  B.id = setInterval(() => {
    const P = g.player.position; if (!S.on || g.missions.life.cur?.state !== 'run') { B.i = 0; return hold(); }
    const d = (i) => Math.hypot(R[i * 3] - P.x, R[i * 3 + 2] - P.z), n = R.length / 3; while (B.i < n - 2 && d(B.i + 1) < d(B.i)) B.i++;
    const v = S.glide.speed, a = Math.min(n - 1, B.i + 3 + Math.round(v / 5)), s = Math.sin(a / 5) * sway, w = Math.atan2(R[a * 3 + 3] - R[a * 3 - 3], R[a * 3 + 5] - R[a * 3 - 1]) || 0, to = Math.atan2(R[a * 3] + Math.cos(w) * s - P.x, R[a * 3 + 2] - Math.sin(w) * s - P.z), e = wrap(to - S.glide.way), k = [];
    B.off = Math.max(B.off, d(B.i)); B.top = Math.max(B.top, v); if (v < 0.4) B.jam++;
    if (Math.abs(e) > 0.06) k.push(e > 0 ? 'KeyA' : 'KeyD'); if (v < most) k.push('KeyW'); else if (v > most + 3) k.push('KeyS'); hold(...k);
  }, 50);
};
const begun = (s = 'run') => until((s) => { const A = __game.missions.life.cur; return A?.state === s && +getComputedStyle(document.querySelector('.b-fade') ?? document.body).opacity < 0.05; }, 40, s);
try {
  await p.goto(`${base}/?qa`, { timeout: 120000 });
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await ev(() => { __game.missions.explore(); const u = __game.ui, f = u.toast.bind(u); window.__said = []; u.toast = (...a) => { __said.push(a.slice(0, 2).flat().join(': ')); return f(...a); }; });
  if (process.env.BLIND) await ev(() => { const k = setInterval(() => { const t = [...(window.__valley?.spots.values() ?? [])].find((s) => s.tile)?.tile; if (t) { Object.getPrototypeOf(t).through = () => true; clearInterval(k); } }, 200); });
  await nap(2);
  const was = await look();
  await ev(() => { const g = __game, a = g.missions.life.acts.find((q) => q.info.id === 'ski'), s = a.spot; g.player.teleport(s.x, s.z, s.yaw); g.player.camera.yaw = s.yaw + 0.4; g.sky.set(11); });
  await until(() => { const g = __game, a = g.missions.life.acts.find((q) => q.info.id === 'ski'), s = a.spot; if (!a.root || !a.people.length) return false; if (Math.hypot(g.player.position.x - s.x, g.player.position.z - s.z) > 1) g.player.teleport(s.x, s.z, s.yaw); return g.interact.current?.id === 'life-ski'; }, 40);
  await nap(1);
  ok('the man at the hut offers skis', (await ev(() => __game.interact.current?.id)) === 'life-ski', JSON.stringify(await ev(() => [__game.interact.current?.id, __game.interact.current?.label]))); await shot('0-hut');
  await press('KeyE');
  ok('he stands on skis at the foot of the lift', !!(await begun('base'))); let s = await look(); ok('snow lies', s.lie > 0.5 && s.ski && s.sticks, JSON.stringify(s)); await nap(3); await shot('1-foot');
  if (part('lift')) {
    const rope = () => ev(() => { const g = __game, A = g.missions.life.cur, S = g.missions.life.hero.ski, R = A.lift, n = R.near(g.player.position.x, g.player.position.z), P = g.player.position; return { up: S.up && +S.up.toFixed(1), len: +R.len.toFixed(1), d: +n.d.toFixed(2), v: +S.glide.speed.toFixed(1), rope: +R.v.toFixed(1), over: +(P.y - g.world.heightAt(P.x, P.z)).toFixed(2), y: +P.y.toFixed(1), keys: document.querySelector('.b-act')?.innerText?.replace(/\s+/g, ' ') }; });
    ok('the rope is in reach', (await rope()).d < 2.6, JSON.stringify(await rope())); await press('KeyE'); await nap(1.2); await shot('1-hold'); await nap(2.5); let r = await rope(); ok('it pulls him', r.up > 20 && r.v > 6.5 && Math.abs(r.d - 0.37) < 0.15, JSON.stringify(r)); await shot('1-lift1');
    let worst = 0, off = 0; for (let t = 0, n = 0; t < 180; t++) { await nap(1); r = await rope(); if (r.up === null) break; worst = Math.max(worst, Math.abs(r.over)); off = Math.max(off, Math.abs(r.d - 0.37)); if (t % 30 === 14 && n < 4) await shot(`1-lift${++n + 1}`); if (t % 20 === 0) console.log('  ', JSON.stringify(r)); }
    ok('beside the rope and on the snow all the way', worst < 0.35 && off < 0.35, `${worst} ${off}`); await nap(5); s = await look(); r = await rope(); ok('at the top he lets go, stops and looks down the run', s.pos[1] > 378 && s.state === 'run' && s.t === 0 && r.v < 0.5, JSON.stringify([s, r, await ev(() => __game.missions.life.hero.ski.glide.yaw)])); await shot('1-lifted');
  } else { await press('KeyT'); ok('T: at the top at once', !!(await begun())); }
  await nap(0.6); await shot('1-top');
  if (part('down')) {
    await ev(robot, [40]); let n = 0, end = false;
    for (let t = 0; t < 200; t += 0.5) { await nap(0.5); const q = await look(); if (t % 10 === 0) console.log(`  ${t} s`, q.pos.join(' '), q.meter); if (t && t % 9 === 0 && ++n < 6) await shot(`2-down${n}`); if (q.state === 'base') { end = true; break; } if (!q.cur) break; }
    s = await look(); ok('down through the gate', end && s.best > 0, JSON.stringify({ ...s, rob: await ev(() => ({ off: +__rob.off.toFixed(1), top: +(__rob.top * 3.6).toFixed(0), jam: __rob.jam })), said: await ev(() => __said.slice(-1)) })); await shot('3-gate'); await nap(6); s = await look(); ok('he runs out before the road', s.ski && s.pos[0] < 1424, JSON.stringify(s.pos)); await shot('4-rest');
  }
  if (part('again')) { await press('KeyT'); ok('T brings him up again', !!(await begun())); s = await look(); ok('the clock is back at zero', s.t < 1.5 && s.pos[1] > 370, JSON.stringify(s)); await ev(robot, [15, 7]); for (let i = 1; i < 5; i++) { await nap(4.3); await shot(`5-turn${i}`); } s = await look(); ok('turns from side to side', s.falls === 0 && s.state === 'run' && s.pos[1] < 345, JSON.stringify([s.pos, s.top, s.meter])); await press('KeyT'); await begun(); }
  if (part('fall')) {
    await ev(robot, [40]); await until(() => __game.missions.life.hero.ski.glide.speed > 15, 40); await ev(() => clearInterval(__rob.id)); await ev(() => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) __game.input.sim(k, false); __game.missions.life.hero.ski.spill(9); });
    const f = await until(() => __game.missions.life.hero.ski.falls > 0, 5); ok('a fall counts', !!f); await nap(0.7); await shot('6-fall'); await nap(7); s = await look(); ok('he gets up on his skis and is still in it', s.ski && s.cur === 'ski' && s.pose === 'foot' && s.hp > 0, JSON.stringify(s));
  }
  if (part('home')) {
    await press('KeyX'); await until(() => !__game.missions.life.cur, 20); await nap(2); s = await look();
    ok('X: on foot at the hut, the season is back', !s.ski && !s.cur && s.pose === 'foot' && Math.hypot(s.pos[0] - 1398.6, s.pos[2] - 5058.4) < 3 && Math.abs(s.lie - was.lie) < 0.1 && s.black < 0.6 && !s.meter, JSON.stringify(s)); await shot('7-home');
  }
  if (part('hurt')) {
    if (!(await look()).cur) { await until(() => __game.interact.current?.id === 'life-ski', 20); await press('KeyE'); await begun(); } await ev(() => __game.player.damage(1000)); await nap(10); s = await look();
    ok('badly hurt: it ends, he stands again, the season is back', !s.ski && !s.cur && s.pose === 'foot' && Math.abs(s.lie - was.lie) < 0.1, JSON.stringify(s));
  }
} finally {
  ok('no errors', !errs.size, [...errs].slice(0, 5).join(' | ')); console.log(bad ? `FAILED: ${bad}` : 'ALL PASS'); await b.close();
}
process.exit(bad ? 1 : 0);
