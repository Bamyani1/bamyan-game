// The stolen taxi (src/game/life/kabul/chase): driven by script from start to end, without drawing. Nobody may get stuck, nobody may be run over by the thief, and it should take 3 to 5 minutes.
//   node tools/qa/chase.mjs 1-5            with npm run dev running; each number is another way. The one behind follows at 20 m until the thief gives up
//   node tools/qa/chase.mjs 3 --box        he also tries to get before the thief's nose when the thief stands
//   node tools/qa/chase.mjs 3+box             the same, as a name for npm run cloud: chase:3+box
//   node tools/qa/chase.mjs 2 --at 2700 --secs 40 --trace   only the piece of way 2 that begins 2700 m along it
//   node tools/qa/chase.mjs 2 --lose       he stops once: the thief gets away, and it goes on from the last crossing
process.env.BLIND ??= '1'; process.env.DARK ??= '1'; process.env.FAST ??= '1'; process.env.LONG ??= '55';
const { launch } = await import('./browser.mjs');
const args = process.argv.slice(2), [from, to] = (args[0] ?? '1').split('+')[0].split('-').map(Number), has = (n) => args.includes('--' + n) || (args[0] ?? '').split('+').includes(n), base = process.env.URL_BASE ?? 'http://localhost:5199';
const opt = (n, d) => (args.includes('--' + n) ? +args[args.indexOf('--' + n) + 1] : d), AT = opt('at', 0), MOST = opt('secs', 560), NERVE = opt('nerve', 0);
const b = await launch(); let bad = 0; const all = [];
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${typeof more === 'string' ? more : JSON.stringify(more)}`); };
const p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.on('pageerror', (e) => check(false, 'page error', e.message)); p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && console.log('console:', m.text().slice(0, 300)));
await p.goto(`${base}/?qa&t=${process.env.HOUR ?? 10}&quality=low&city=kabul`); await p.waitForFunction('window.__ready', null, { timeout: 280000 });
await p.evaluate(async () => {
  const g = window.__game, M = g.missions; window.__speed = 0; if (g.engine.gate) g.engine.gate.on = false; M.resume(); const { Wheel } = await import('/src/game/life/kabul/chase/wheel.ts');
  const T = (window.T = { g, a: M.life.acts.find((q) => q.info.id === 'chase_kote'), Wheel });
  /** what stands round a car: metres to the front, and on to the right, every 30 degrees */ T.round = (c) => { const P = c.position.clone(), D = c.fwd.clone(); P.y += 0.6; return Array.from({ length: 12 }, (_, i) => { const a = c.yaw - (i * Math.PI) / 6; D.set(Math.sin(a), 0, Math.cos(a)); const h = g.physics.raycast(P, D, 12, 2 | 32); return h ? +h.dist.toFixed(1) : 0; }); };
  /* houses, walls and ground round him are there */ T.land = () => { const P = g.player.vehicle?.position ?? g.player.position; for (const q of window.__valley?.spots.values() ?? []) { const x0 = q.i * 1024 - 2048, z0 = q.k * 1024 - 2048; if (Math.hypot(Math.max(0, x0 - P.x, P.x - x0 - 1024), Math.max(0, z0 - P.z, P.z - z0 - 1024)) < 220 && !q.tile?.shown) return false; } return true; };
});
const pass = async (s) => { for (let i = 0; i < 400 && !(await p.evaluate('T.land()')); i++) await new Promise((r) => setTimeout(r, 50)); await p.waitForTimeout(s * 1000); };
await pass(2);
for (let seed = from; seed <= (to ?? from); seed++) {
  const t0 = Date.now(); await p.evaluate(([seed, at]) => { const { g, a } = T; a.skip = at; if (a.on) a.L.stop(); if (g.player.vehicle) g.vehicles.exit(); a.seed = seed; g.player.teleport(a.spot.x, a.spot.z, a.spot.yaw); }, [seed, AT]);
  await pass(3); const began = await p.evaluate(() => { const { a } = T; if (!a.root || !a.manned) return 'not built'; a.L.start(a); return a.on; }); if (began !== true) { check(false, `${seed}: starts`, String(began)); await pass(4); continue; }
  await p.evaluate(([box, lose, nerve]) => {
    const pr = [0, 0], { g, a, Wheel } = T, R = (T.R = { secs: 0, hit: 0, jumps: 0, slidT: [], slidM: [], stood: [], far: 0, losses: 0, near: 0, top: 0, topMe: 0, trace: [], crash: 0, cars: 0 }); let w = null, thief = null, still = {}, stillM = {}, lost = !lose, hold = 0; T.off?.();
    const off1 = g.on('npc:hit', ({ npc }) => { const t = a.taxi; if (t && npc.position.distanceTo(t.position) < 4 && t.position.distanceTo(npc.position) < (a.mine?.position.distanceTo(npc.position) ?? 99)) R.hit++; }), off2 = g.on('vehicle:crash', (e) => { if (e.v === a.taxi && e.power > 4) R.crash++; });
    const id = setInterval(() => {
      const t = a.taxi, m = a.mine; if (!a.on || !t || !m || !a.thief || !a.moving) return; if (a.thief !== thief) { thief = a.thief; w = new Wheel(m, a.x, a.way); w.calm = 1; R.w = w; if (nerve) a.nerve = nerve; }
      if (m.brain !== w) m.brain = w; const d = m.position.distanceTo(t.position); R.secs += 0.1; R.near += d < 55 ? 0.1 : 0; R.far = Math.max(R.far, d); R.top = Math.max(R.top, t.speed); R.topMe = Math.max(R.topMe, m.speed); R.losses = a.losses; R.jumps = Math.max(R.jumps, a.street.jumps);
      w.most = Math.max(0, t.speed + (d - (a.how ? 9 : 20)) * 0.55); if (a.how) R.done ??= Math.round(R.secs); w.haste = 1.25; if (!lost && R.secs > 60) { w.most = 0; hold += 0.1; if (a.losses) lost = true; }
      /* past him on either side, then into his lane and slower */ if (box) { const gap = w.s - thief.s; w.most = gap > 4 ? Math.max(0, t.speed - 4) : t.speed + 7; if (gap > 4 && gap < 16) w.y = thief.lat; w.haste = 1.4; }
      /* no way made in twelve seconds, whatever he does there */ const stands = (q, c, o, name, free) => { if (free || q.s > (o.s ?? -99) + 8 || q.s < (o.s ?? 0) - 60) { o.s = q.s; o.t = 0; } else if (Math.abs((o.t += 0.1) - 12) < 0.05) R.stood.push([name, Math.round(c.position.x), Math.round(c.position.z), q.blocker?.look ?? q.blocker?.name ?? null, Math.round(d), T.round(c)]); };
      stands(thief, t, still, 'taxi', thief.over); stands(w, m, stillM, 'me', !lost || d < 32); R.cars = Math.max(R.cars, a.x.list.filter((c) => c.traffic).length);
      R.slidT = thief.slid.slice(); R.slidM = w.slid.slice(); if (Math.round(R.secs * 10) % 50 === 0) R.trace.push([Math.round(R.secs), Math.round(t.position.x), Math.round(t.position.z), +t.speed.toFixed(1), +m.speed.toFixed(1), Math.round(d), Math.round(a.nerve), t.kin ? 1 : 0, +a.unseen.toFixed(0), +a.held.toFixed(1), /* cars on his way, 250 m ahead */ a.x.list.filter((c) => c !== t && c !== m && !c.parked && thief.way.path.project(c.position.x, c.position.z, thief.s, 260, pr) - thief.s > 0 && pr[1] < 9).length, a.street.came, a.street.jumps]);
    }, 100); T.off = () => { clearInterval(id); off1?.(); off2?.(); };
  }, [has('box'), has('lose'), NERVE]);
  let r, told = 0; for (let i = 0; i < 700; i++) { await pass(2); r = await p.evaluate(() => { const { w, ...R } = T.R; return { ...R, on: T.a.on, how: T.a.how, s: Math.round(T.a.thief?.s ?? 0), money: T.a.L.save.money }; }); if (!r.on || (r.how && has('fast'))) break; if (r.secs > MOST) break; if (has('trace')) { for (const l of r.trace.slice(told)) console.log(l.join(' ')); told = r.trace.length; } }
  const secs = Math.round(r.secs); all.push(secs);
  if (!AT && MOST > 500) check(!r.on && !!r.how, `${seed}: ends`, `${r.how} after ${secs} s, ${Math.round((Date.now() - t0) / 1000)} s of work`); check(!r.stood.length && !r.slidT.length && !r.slidM.length, `${seed}: nobody stuck`, { stood: r.stood, taxi: r.slidT, mine: r.slidM }); check(!r.hit, `${seed}: nobody run over`, `${r.hit} hit, ${r.jumps} jumped`); check(has('lose') ? r.losses === 1 : !r.losses, `${seed}: lost ${r.losses} times`); if (!AT && MOST > 500) check(r.done >= 170 && r.done <= 310, `${seed}: takes 3 to 5 minutes`, `caught at ${r.done} s, all ${secs} s, top ${Math.round(r.top * 3.6)} and ${Math.round(r.topMe * 3.6)} km/h, near ${Math.round((r.near / r.secs) * 100)} %, far ${Math.round(r.far)} m, crashes ${r.crash}, cars ${r.cars}`);
}
console.log('seconds', all.join(' ')); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); await b.close(); process.exit(bad ? 1 : 0);
