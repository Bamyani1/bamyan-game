// Skiing in the game itself: a robot takes the skis at the hut, rides the rope lift up, comes down with real keys, races the others through the gates, goes up again, falls, buys better skis, tries the two other runs, gives the skis back and is thrown out by a wound.
// BLIND=1 FAST=1 DARK=1 node tools/qa/slope.mjs <outdir> [lift down race again fall runs home hurt]     with SHOTS=1 (no DARK) also pictures; on a computer with a graphics chip without all these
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
const look = () => ev(() => { const g = __game, L = g.missions.life, A = L.cur, P = g.player, S = L.hero.ski, y = g.sky.look; return { cur: A?.info.id ?? null, state: A?.state, t: A?.t && +A.t.toFixed(1), ski: S.on, falls: S.falls, top: +(S.top * 3.6).toFixed(0), pose: P.state, pos: P.position.toArray().map((n) => +n.toFixed(1)), hp: Math.round(P.health), lie: +g.sky.lie.toFixed(2), bare: +y.bare.toFixed(2), black: +getComputedStyle(document.querySelector('.b-fade') ?? document.body).opacity, meter: document.querySelector('.b-meter:not([hidden])')?.textContent ?? '', best: g.missions.saveData.times?.ski?.best, sticks: !!A?.hill?.sticks }; });
/** Skis down the middle, or from side to side (`sway`, metres): W to push off and crouch, A and D for the way, S when too fast. */
const robot = ([most, sway = 0]) => {
  const g = __game, I = g.input, held = new Set(), S = g.missions.life.hero.ski, W = g.missions.life.cur.hill.way, R = Array.from({ length: Math.floor(W.len / 4) }, (_, i) => W.at(i * 4, 0)).flatMap((q) => [q.x, 0, q.z]), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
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
/** Through the gates of a race at this speed; `skip`: it leaves out so many of them. */
const racer = ([most, skip = 0]) => {
  const g = __game, I = g.input, held = new Set(), L = g.missions.life, S = L.hero.ski, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const hold = (...k) => { for (const q of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) if (k.includes(q) !== held.has(q)) { I.sim(q, k.includes(q)); k.includes(q) ? held.add(q) : held.delete(q); } };
  clearInterval(window.__rob?.id); const B = (window.__rob = { off: 0, top: 0, jam: 0 });
  B.id = setInterval(() => {
    const A = L.cur; if (!S.on || A?.state !== 'race') return hold();
    const G = S.glide, v = G.speed, s = A.s + 5 + v * 0.55, P = A.hill.passes, i = Math.max(0, P.findIndex((q) => q.s > s)), b = P.at(P.at(-1).s < s ? -1 : i), a = P[P.indexOf(b) - 1] ?? { s: b.s - 54, x: 0 }, k = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))), x = P.indexOf(b) < skip ? -Math.sign(b.x) * 3 : a.x + (b.x - a.x) * (0.5 - 0.5 * Math.cos(k * Math.PI)), to = A.hill.way.at(Math.min(A.hill.way.len, s), x), e = wrap(Math.atan2(to.x - G.p.x, to.z - G.p.z) - G.way), q = [];
    B.top = Math.max(B.top, v); if (Math.abs(e) > 0.05) q.push(e > 0 ? 'KeyA' : 'KeyD'); if (v < most) q.push('KeyW'); else if (v > most + 2.5) q.push('KeyS'); hold(...q);
  }, 40);
};
const field = () => ev(() => { const A = __game.missions.life.cur, C = A?.others; return C && { t: +C.t.toFixed(1), mine: +A.s.toFixed(0), lost: A.lost, next: A.next, of: A.hill.passes.length, all: C.list.map((o) => ({ n: o.who.name, does: o.s.does, s: +o.s.mind.s.toFixed(0), up: o.s.up && +o.s.up.toFixed(0), v: +o.s.glide.speed.toFixed(1), home: +o.home.toFixed(1), lost: o.lost, off: +(o.s.glide.p.y - __game.world.heightAt(o.s.glide.p.x, o.s.glide.p.z)).toFixed(2), body: +o.who.position.distanceTo(o.s.glide.p).toFixed(2), rig: !!o.who.rig })) }; });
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
  await press('KeyE'); ok('E: the man shows what there is', !!(await begun('hut'))); await nap(0.4); console.log('  ', await ev(() => document.querySelector('.b-act')?.innerText.replace(/\s+/g, ' '))); await shot('0-list');
  if (part('runs')) {
    await ev(() => { __game.missions.life.save.money += 4000; }); const cash = await ev(() => __game.missions.life.save.money); for (let i = 0; i < 3; i++) await press('KeyS'); await nap(0.3); await shot('0-skis'); await press('KeyE'); await nap(0.3); ok('better skis for 3000 afghani', (await ev(() => __game.missions.life.save.skis)) === 1 && (await ev(() => __game.missions.life.save.money)) === cash - 3000 && (await ev(() => __game.missions.life.cur.state)) === 'hut', await ev(() => __said.slice(-1)[0]));
    for (const [i, id] of [[1, 'ski_north'], [2, 'ski_south']]) {
      while ((await ev(() => __game.missions.life.cur.sel)) !== i) await press('KeyS'); await press('KeyE'); ok(`${id}: he stands at its top`, !!(await begun('run'))); await nap(0.6); await shot(`9-${id}0`); await ev(robot, [i === 1 ? 40 : 27]); let end = false, air = 0;
      for (let t = 0, n = 0; t < 100; t += 0.25) { await nap(0.25); const q = await look(); air = Math.max(air, await ev(() => __game.missions.life.hero.ski.glide.flight)); if (t && t % 7 === 0 && ++n < 7) await shot(`9-${id}${n}`); if (q.state === 'base') { end = true; break; } }
      await nap(5); const s = await look(); ok(`${id}: down, on his feet`, end && !s.falls && s.ski, JSON.stringify([s.pos, s.top, +air.toFixed(2), await ev((id) => __game.missions.saveData.times[id]?.best, id), await ev(() => +__rob.off.toFixed(1))])); await shot(`9-${id}9`);
      if (i === 2) { await press('KeyR'); await begun('line'); await ev(racer, [22]); await until(() => __game.missions.life.cur?.state === 'race', 12); await nap(9); await shot('9-race'); const e = await until(() => { const A = __game.missions.life.cur; return A?.state === 'base' && !A.open; }, 90); await nap(4); console.log('  ', await ev(() => __said.slice(-1)[0]), JSON.stringify((await field()).all.map((o) => [o.n, o.does, o.s, o.lost, o.home]))); ok('a race on the south run', !!e); }
      await press('KeyX'); await until(() => !__game.missions.life.cur, 20); await nap(1); await until(() => __game.interact.current?.id === 'life-ski', 20); await press('KeyE'); await begun('hut');
    }
  }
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
  if (part('race')) {
    const cash = () => ev(() => __game.missions.life.save.money), had = await cash(); await press('KeyR'); ok('R: in a row with the others at the top', !!(await begun('line'))); let f = await field(); console.log('  ', JSON.stringify(f)); ok('three others stand there on their skis', f.all.length === 3 && f.all.every((o) => o.rig && o.s < 9 && o.v < 0.3 && o.body < 0.5)); await shot('8-line');
    await ev(racer, [24]); ok('3, 2, 1, go', !!(await until(() => __game.missions.life.cur?.state === 'race', 12))); await nap(1.6); await shot('8-off'); let near = 9, high = 0, seen = new Set();
    for (let t = 0, n = 0; t < 110; t += 0.5) { await nap(0.5); f = await field(); if (!f) break; for (const o of f.all) high = Math.max(high, Math.abs(o.off)); near = Math.min(near, await ev(() => { const B = [__game.missions.life.hero.ski.glide, ...__game.missions.life.cur.others.bodies]; let d = 9; B.forEach((a, i) => B.slice(i + 1).forEach((b) => (d = Math.min(d, a.p.distanceTo(b.p))))); return d; })); const q = await look(); seen.add(q.meter.slice(0, 8).trim()); if (t % 6 === 0) console.log(`  ${t} s`, q.meter, '|', f.all.map((o) => `${o.n} ${o.s} m ${o.v}`).join(', ')); if (t % 8 === 4 && ++n < 6) await shot(`8-race${n}`); if (q.state !== 'race' && !(await ev(() => __game.missions.life.cur.open))) break; }
    s = await look(); f = await field(); const said = await ev(() => __said.slice(-1)[0]), paid = (await cash()) - had; console.log('  ', said, paid, JSON.stringify(f), [...seen].join(' ')); await shot('8-home'); ok('he comes in, gets his place and his money', s.state === 'base' && /^\d\w\w of 4 in/.test(said) && paid === (/^1st/.test(said) ? 1500 : /^2nd/.test(said) ? 700 : /^3rd/.test(said) ? 300 : 0)); ok('through every gate', f.lost === 0 && f.next === f.of, `${f.lost} s lost`); ok('nobody goes through anybody, or leaves the snow', near > 0.8 && high < 0.6, `${near.toFixed(2)} m, ${high.toFixed(2)} m`);
    ok('afterwards the others go up again', !!(await until(() => __game.missions.life.cur?.others.list.some((o) => o.s.up > 40), 90)), JSON.stringify((await field()).all)); await shot('8-up');
    await press('KeyR'); await begun('line'); await ev(racer, [30, 3]); await until(() => __game.missions.life.cur?.next > 3, 40); f = await field(); ok('missed gates cost two seconds each', f.lost >= 6 && f.lost <= f.next * 2, JSON.stringify([f.lost, f.next, (await look()).meter])); await press('KeyT'); ok('T: the race begins again', !!(await begun('line')) && (await field()).lost === 0); await until(() => __game.missions.life.cur?.state === 'race', 12); await press('KeyT'); await begun('line'); await until(() => __game.missions.life.cur?.state === 'race', 12); await ev(racer, [22]); await nap(4); await ev(() => clearInterval(__rob.id)); await ev(() => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) __game.input.sim(k, false); });
    if (!part('home')) { await press('KeyX'); await until(() => !__game.missions.life.cur, 20); await nap(1); ok('X in a race: on foot, nobody left behind', !(await look()).ski && (await ev(() => !__game.scene.getObjectByName('ski-gates')))); }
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
    if (!(await look()).cur) { await until(() => __game.interact.current?.id === 'life-ski', 20); await press('KeyE'); await begun('hut'); await press('KeyE'); await begun('base'); } await ev(() => __game.player.damage(1000)); await nap(10); s = await look();
    ok('badly hurt: it ends, he stands again, the season is back', !s.ski && !s.cur && s.pose === 'foot' && Math.abs(s.lie - was.lie) < 0.1, JSON.stringify(s));
  }
} finally {
  ok('no errors', !errs.size, [...errs].slice(0, 5).join(' | ')); console.log(bad ? `FAILED: ${bad}` : 'ALL PASS'); await b.close();
}
process.exit(bad ? 1 : 0);
