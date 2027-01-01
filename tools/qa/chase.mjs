// The stolen taxi (src/game/life/kabul/chase): driven by script from start to end, without drawing. Nobody may get stuck, nobody may be run over by the thief, and it should take 3 to 5 minutes.
//   node tools/qa/chase.mjs 1-5            with npm run dev running; each number is another way. The one behind follows at 20 m until the thief gives up
//   node tools/qa/chase.mjs 3 --box        he also tries to get before the thief's nose when the thief stands
//   node tools/qa/chase.mjs 3+box             the same, as a name for npm run cloud: chase:3+box
//   node tools/qa/chase.mjs 2 --at 2700 --secs 40 --trace   only the piece of way 2 that begins 2700 m along it
//   node tools/qa/chase.mjs 2+at2700+secs40+times4   the same for npm run cloud
//   --times 4                              each of them so often: cars come and go by chance
//   node tools/qa/chase.mjs 2 --lose       he stops once: the thief gets away, and it goes on from the last crossing
//   node tools/qa/chase.mjs look out '2,0,start,1,12;2,1800,lane,8'   pictures on a graphics chip: way, metres along it, name, seconds; with the triangles and draw calls up to there
const LOOK = process.argv[2] === 'look';
if (!LOOK) process.env.BLIND ??= '1'; if (!LOOK) { process.env.DARK ??= '1'; process.env.FAST ??= '1'; } process.env.LONG ??= '55';
const { launch } = await import('./browser.mjs');
const args = process.argv.slice(2), [from, to] = (args[0] ?? '1').split('+')[0].split('-').map(Number), has = (n) => args.includes('--' + n) || (args[0] ?? '').split('+').includes(n), base = process.env.URL_BASE ?? 'http://localhost:5199';
const opt = (n, d) => (args.includes('--' + n) ? +args[args.indexOf('--' + n) + 1] : +((args[0] ?? '').split('+').find((q) => new RegExp(`^${n}\\d+$`).test(q))?.slice(n.length) ?? d)), AT = opt('at', 0), MOST = opt('secs', 560), NERVE = opt('nerve', 0), TIMES = opt('times', 1);
const b = await launch(); let bad = 0; const all = [];
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${typeof more === 'string' ? more : JSON.stringify(more)}`); };
const p = await b.newPage({ viewport: LOOK ? { width: 1600, height: 900 } : { width: 480, height: 270 } }); p.on('pageerror', (e) => check(false, 'page error', e.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && console.log('console:', m.text().slice(0, 300)));
await p.goto(`${base}/?qa&t=${process.env.HOUR ?? 10}${LOOK ? '&look' : '&quality=low'}&city=kabul`); await p.waitForFunction('window.__ready', null, { timeout: 280000 });
await p.evaluate(async () => {
  const g = window.__game, M = g.missions; window.__speed = g.q.has('look') ? 1 : 0; if (g.engine.gate) g.engine.gate.on = false; M.resume(); const { Wheel } = await import('/src/game/life/kabul/chase/wheel.ts');
  const T = (window.T = { g, a: M.life.acts.find((q) => q.info.id === 'chase_kote'), Wheel });
  /** what stands round a car: metres to the front, and on to the right, every 30 degrees */ T.round = (c) => { const P = c.position.clone(), D = c.fwd.clone(); P.y += 0.6; return Array.from({ length: 12 }, (_, i) => { const a = c.yaw - (i * Math.PI) / 6; D.set(Math.sin(a), 0, Math.cos(a)); const h = g.physics.raycast(P, D, 12, 2 | 32); return h ? +h.dist.toFixed(1) : 0; }); };
  /* houses, walls and ground round him are there */ T.land = () => { const P = g.player.vehicle?.position ?? g.player.position; for (const q of window.__valley?.spots.values() ?? []) { const x0 = q.i * 1024 - 2048, z0 = q.k * 1024 - 2048; if (Math.hypot(Math.max(0, x0 - P.x, P.x - x0 - 1024), Math.max(0, z0 - P.z, P.z - z0 - 1024)) < 220 && !q.tile?.shown) return false; } return true; };
});
const pass = async (s) => { for (let i = 0; i < 400 && !(await p.evaluate('T.land()')); i++) await new Promise((r) => setTimeout(r, 50)); await p.waitForTimeout(s * 1000); };
await pass(2);
const go = async (seed, at) => {
  await p.evaluate(([seed, at]) => { const { g, a } = T; a.skip = at; if (a.on) a.L.stop(); if (g.player.vehicle) g.vehicles.exit(); a.seed = seed; g.player.teleport(a.spot.x, a.spot.z, a.spot.yaw); }, [seed, at]);
  await pass(3); for (let i = 0; i < 80 && !(await p.evaluate('!!T.a.root && !!T.a.manned')); i++) await p.waitForTimeout(500); const began = await p.evaluate(() => { const { a } = T; if (!a.root || !a.manned) return 'not built'; a.L.start(a); return a.on; }); if (began !== true) { check(false, `${seed}: starts`, String(began)); await pass(4); return false; }
  await p.evaluate(([box, lose, nerve, why]) => {
    const pr = [0, 0], { g, a, Wheel } = T, R = (T.R = { all: 0, secs: 0, hit: 0, jumps: 0, slidT: [], slidM: [], stood: [], far: 0, losses: 0, near: 0, top: 0, topMe: 0, trace: [], crash: 0, cars: 0 }); let w = null, thief = null, still = {}, stillM = {}, lost = !lose, hold = 0; T.off?.();
    const off1 = g.on('npc:hit', ({ npc }) => { const t = a.taxi; if (t && npc.position.distanceTo(t.position) < 4 && t.position.distanceTo(npc.position) < (a.mine?.position.distanceTo(npc.position) ?? 99)) R.hit++; }), off2 = g.on('vehicle:crash', (e) => { if (e.v === a.taxi && e.power > 4) R.crash++; });
    const id = setInterval(() => {
      if (a.on && (a.moving || a.how)) R.all += 0.1; const t = a.taxi, m = a.mine; if (!a.on || !t || !m || !a.thief) return; if (a.how) { R.done ??= Math.round(R.secs); if (R.w) R.w.most = Math.max(0, (m.position.distanceTo(t.position) - 8) * 0.6); } if (!a.moving) return; if (a.thief !== thief) { thief = a.thief; w = new Wheel(m, a.x, a.way); w.calm = 1; R.w = w; if (nerve) a.nerve = nerve; }
      if (m.brain !== w) m.brain = w; const d = m.position.distanceTo(t.position); R.secs += 0.1; R.near += d < 55 ? 0.1 : 0; R.far = Math.max(R.far, d); R.top = Math.max(R.top, t.speed); R.topMe = Math.max(R.topMe, m.speed); R.losses = a.losses; R.jumps = Math.max(R.jumps, a.street.jumps);
      w.most = Math.max(0, t.speed + (d - (a.how ? 9 : 20)) * 0.55); w.haste = 1.25; if (!lost && R.secs > 60) { w.most = 0; hold += 0.1; if (a.losses) lost = true; }
      /* past him on either side, then into his lane and slower */ if (box) { const gap = w.s - thief.s; w.most = gap > 4 ? Math.max(0, t.speed - 4) : t.speed + 7; if (gap > 4 && gap < 16) w.y = thief.lat; w.haste = 1.4; }
      /* no way made in twelve seconds, whatever he does there */ const stands = (q, c, o, name, free) => { if (free || q.s > (o.s ?? -99) + 8 || q.s < (o.s ?? 0) - 60) { o.s = q.s; o.t = 0; } else if (Math.abs((o.t += 0.1) - 12) < 0.05) R.stood.push([name, Math.round(c.position.x), Math.round(c.position.z), q.blocker?.look ?? q.blocker?.name ?? null, Math.round(d), T.round(c)]); };
      /* --why: what he sees when he has made no way for three seconds */ if (why && still.t > 3 && Math.abs((still.t * 10) % 20) < 1) R.trace.push(['why', JSON.stringify({ s: Math.round(thief.s), lat: +thief.lat.toFixed(1), y: +thief.y.toFixed(1), vt: +thief.vt.toFixed(1), press: thief.press, rev: +thief.rev.toFixed(1), yaw: +t.yaw.toFixed(2), room: [thief.at(a.way.left, thief.s), thief.at(a.way.right, thief.s)], free: thief.feel.map((q) => Math.round(q)).join(' '), cars: a.x.list.filter((c) => c !== t && c.position.distanceTo(t.position) < 22).map((c) => { thief.way.path.project(c.position.x, c.position.z, thief.s, 40, pr); return [c === m ? 'ME' : c.look, 'lat', +pr[0].toFixed(1), 'f', +((c.position.x - t.position.x) * t.fwd.x + (c.position.z - t.position.z) * t.fwd.z).toFixed(1), 'v', +c.speed.toFixed(1), c.brain?.mode, c.brain?.stopped > 0 ? 'stopped' : '', c.parked ? 'parked' : ''].join(' '); }) })]); stands(thief, t, still, 'taxi', thief.over); stands(w, m, stillM, 'me', !lost || d < 32); R.cars = Math.max(R.cars, a.x.list.filter((c) => c.traffic).length);
      R.slidT = thief.slid.slice(); R.slidM = w.slid.slice(); if (Math.round(R.secs * 10) % 50 === 0) R.trace.push([Math.round(R.secs), Math.round(t.position.x), Math.round(t.position.z), +t.speed.toFixed(1), +m.speed.toFixed(1), Math.round(d), Math.round(a.nerve), t.kin ? 1 : 0, +a.unseen.toFixed(0), +a.held.toFixed(1), /* cars on his way, 250 m ahead */ a.x.list.filter((c) => c !== t && c !== m && !c.parked && thief.way.path.project(c.position.x, c.position.z, thief.s, 260, pr) - thief.s > 0 && pr[1] < 9).length, a.street.came, a.street.jumps, a.goods?.hits ?? 0]);
    }, 100); T.off = () => { clearInterval(id); off1?.(); off2?.(); };
  }, [has('box'), has('lose'), NERVE, has('why')]); return true;
};
if (LOOK) {
  const out = args[1] ?? 'out'; (await import('fs')).mkdirSync(out, { recursive: true });
  await p.evaluate(() => { const I = T.g.engine.renderer.info, z = I.reset.bind(I); T.draw = []; I.reset = () => { if (I.render.calls) T.draw.push([I.render.triangles, I.render.calls]); z(); }; });
  const shot = async (name, t) => {
    /* BLIND=1 FAST=1 SHOTS=1: without a graphics chip, one drawing at a time */ await p.evaluate(async () => { if (!window.__look) return; window.__speed = 1; for (let i = 0; i < 3; i++) await window.__look(); window.__speed = 0; }); await p.screenshot({ path: `${out}/${name}_${t}.jpg`, type: 'jpeg', quality: 88 });
    console.log(name, t, await p.evaluate(() => { const D = T.draw.splice(0), m = (k) => Math.max(0, ...D.map((d) => d[k])), c = T.a.taxi; return `${(m(0) / 1e6).toFixed(2)} M triangles and ${m(1)} calls at most, in ${D.length} pictures (${D.slice(-5).map((d) => d[1])}), he is at ${c ? [c.position.x, c.position.z].map(Math.round) : 'an end'}`; }));
  };
  for (const q of (args[2] ?? '2,0,start,1,12').split(';')) {
    const [seed, at, name, ...ts] = q.split(',');
    /* here,x,z,yaw: the same street without the chase, to compare */ if (seed === 'here') {
      await p.evaluate(([x, z, yaw]) => { const { g, a } = T; if (a.on) a.L.stop(); if (g.player.vehicle) g.vehicles.exit(); g.player.teleport(x, z, yaw); window.__speed = 1; }, [+at, +name, +ts[0]]); await pass(20); await shot('here', 0); continue;
    }
    if (!(await go(+seed, +at))) continue; /* his last seconds */ await p.evaluate(() => (window.__speed = 1)); if (name === 'end') { await p.waitForFunction(() => T.a.moving && T.R.all > 0.5, null, { timeout: 240000, polling: 30 }); await p.evaluate(() => (T.a.nerve = 4)); }
    for (const t of ts) {
      await p.evaluate(() => (window.__speed = 1));
      await p.waitForFunction((t) => T.R.all >= t || !T.a.on, +t, { timeout: 240000, polling: 30 }); await shot(name, t);
    }
  }
  await b.close(); process.exit(0);
}
if (has('quit')) {
  const see = () => p.evaluate(() => { const { a, g } = T; return { on: a.on, losses: a.losses, inCar: !!a.mine && g.player.vehicle === a.mine, state: g.player.state, moving: a.moving, shown: a.shown, s: Math.round(a.thief?.s ?? -1), black: a.black, left: a.left?.length, heat: g.vehicles.heatEnabled, goods: !!a.goods, objective: document.body.innerText.includes('Stay on the stolen taxi') }; });
  await go(from, 1200); await pass(14); await p.evaluate(() => { T.off(); T.a.mine.brain = null; T.g.vehicles.exit(); }); await pass(3);
  let q = await see(); check(q.on && !q.inCar && q.shown, 'on foot he sees the keys', q);
  await p.keyboard.press('KeyT', { delay: 60 }); await pass(6); q = await see(); check(q.on && q.inCar && q.losses === 1 && q.moving, 'T: from the last crossing', q);
  await p.evaluate(() => T.g.vehicles.exit()); await pass(3); await p.keyboard.press('KeyX', { delay: 60 }); await pass(3); q = await see(); check(!q.on && q.state === 'foot' && q.heat && !q.goods && !q.black && !q.objective, 'X: given up, and everything is as before', q);
  check(await go(from + 1, 0), 'it starts again'); await pass(25); q = await see(); check(q.on && q.inCar && q.moving, 'and runs', q);
  console.log(bad ? `${bad} FAILED` : 'ALL PASS'); await b.close(); process.exit(bad ? 1 : 0);
}
for (let i = 0; i < ((to ?? from) - from + 1) * TIMES; i++) {
  const seed = from + Math.floor(i / TIMES), t0 = Date.now(); if (!(await go(seed, AT))) continue;
  let r, told = 0; for (let i = 0; i < 700; i++) { await pass(2); r = await p.evaluate(() => { const { w, ...R } = T.R; return { ...R, on: T.a.on, how: T.a.how, s: Math.round(T.a.thief?.s ?? 0), money: T.a.L.save.money }; }); if (!r.on || (r.how && has('fast'))) break; if (r.secs > MOST) break; if (has('trace')) { for (const l of r.trace.slice(told)) console.log(l.join(' ')); told = r.trace.length; } }
  const secs = Math.round(r.secs); all.push(secs);
  if (!AT && MOST > 500) check(!r.on && !!r.how, `${seed}: ends`, `${r.how} after ${secs} s, ${Math.round((Date.now() - t0) / 1000)} s of work`); check(!r.stood.length && !r.slidT.length && !r.slidM.length, `${seed}: nobody stuck`, { stood: r.stood, taxi: r.slidT, mine: r.slidM }); check(!r.hit, `${seed}: nobody run over`, `${r.hit} hit, ${r.jumps} jumped`); check(has('lose') ? r.losses === 1 : !r.losses, `${seed}: lost ${r.losses} times`); if (!AT && MOST > 500) check(r.done >= (has('box') ? 100 : 170) && r.done <= (has('lose') ? 360 : 310), `${seed}: takes 3 to 5 minutes`, `caught at ${r.done} s, all ${secs} s, top ${Math.round(r.top * 3.6)} and ${Math.round(r.topMe * 3.6)} km/h, near ${Math.round((r.near / r.secs) * 100)} %, far ${Math.round(r.far)} m, crashes ${r.crash}, cars ${r.cars}`);
}
console.log('seconds', all.join(' ')); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); await b.close(); process.exit(bad ? 1 : 0);
