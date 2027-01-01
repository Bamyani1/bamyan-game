// Kite fights over Chaman-e Hozori, played without drawing: duels against each rival, the run after the loose kite with both ends, the own kite cut, prizes and the save.
//   node tools/qa/kabul-kites.mjs new|old     with npm run dev running; some four minutes each, side by side. new: an empty save and the first three rivals; old: a save from Bamyan that has beaten them, so the gift, the old master and a kite that is lost. What the duels feel like in numbers: node tools/qa/kites.mjs
//   node tools/qa/kabul-kites.mjs look <outdir> "ready;fly;saw,4;saw,12,storms;run,6;caught;lost;far"     pictures, on a graphics chip: what, seconds into it, rival (waits, storms, drops, reads), hour
const looks = process.argv[2] === 'look';
if (!looks) process.env.BLIND = process.env.DARK = process.env.FAST = '1';
const { launch } = await import('./browser.mjs');
const base = process.env.URL_BASE ?? 'http://localhost:5199', b = await launch(), old = process.argv[2] === 'old';
let bad = 0;
const check = (ok, what, more = {}) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${JSON.stringify(more)}`); };
const HELP = (press) => {
  const g = window.__game, P = g.player, L = g.missions.life, a = L.acts.find((q) => q.info.id === 'kite_fight'), I = g.input, KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'];
  const nap = (s) => new Promise((r) => setTimeout(r, s * 1000)), till = async (f, s) => { for (let t = 0; t < s; t += 0.05) { if (f()) return true; await nap(0.05); } return false; };
  const keys = (o = {}) => KEYS.forEach((k) => I.sim(k, !!o[k])), tap = async (k) => { I.sim(k, true); await nap(press); I.sim(k, false); await nap(0.05); };
  const soft = (x, y, v) => { const t = Math.max(0, Math.min(1, (v - x) / (y - x))); return t * t * (3 - 2 * t); }, gust = (t) => soft(-0.35, 0.55, Math.sin(t * 0.86 + 0.9 * Math.sin(t * 0.31)) + 0.3 * Math.sin(t * 1.9 + 1)), lane = (x, z) => -x * 0.399 + z * 0.917;
  /** Before the stand, with everybody there. */
  const go = async () => { const s = a.spot; P.teleport(s.x - 1, s.z - 0.5, s.yaw); await till(() => g.world.there(s.x, s.z), 60); await till(() => a.root && a.manned && a.can(), 30); P.teleport(s.x, s.z, s.yaw); await nap(0.5); return a.can(); };
  /** Sends the kite up and fights: `way` is what he does line on line. */
  const duel = async (way, stop = () => false) => {
    for (let i = 0; i < 8 && a.phase === 'ready'; i++) { await nap(0.4); await tap('KeyE'); await till(() => a.phase === 'fly', i ? 1 : 3); }
    const o = { who: a.rival.how, t: 0, on: 0, meets: 0, high: 0, long: [200, 0] }; let was = false;
    for (; (a.phase === 'fly' || a.phase === 'throw') && o.t < 240 && !stop(o); o.t += 0.05) {
      const w = a.mine.w, c = a.cross, s = Math.sign(lane(a.foe.at[0], a.foe.at[1]) - lane(w.x, w.z)); let pull = 0, steer = 0;
      if (c.on) { pull = way === 'still' ? 0 : gust(g.time - 0.45) > 0.5 ? -1 : 1; if (w.len > w.most - 1) pull = 1; if (w.len < 36) pull = -1; if (way === 'still') pull = 0; }
      else if (!a.mind) { pull = w.len < 50 ? (w.el < 0.3 ? 1 : -1) : w.el < 0.5 ? 1 : 0; }
      else { const f = a.foe.bird.w, to = lane(f.kx, f.kz) + s * 6 - lane(w.x, w.z); steer = (to - w.side) * 0.1 - w.va * w.len * 0.1; pull = Number.isNaN(c.over) ? (w.len < 55 ? -1 : w.len > 85 ? 1 : 0) : c.over > 0 ? -1 : 1; }
      keys({ KeyW: pull < 0, KeyS: pull > 0, KeyA: steer < -0.25, KeyD: steer > 0.25 });
      if (c.on) o.on += 0.05; if (c.on && !was) o.meets++; was = c.on; o.high = Math.max(o.high, w.ky - a.spot.y); o.long = [Math.min(o.long[0], w.len), Math.max(o.long[1], w.len)]; await nap(0.05);
    }
    keys(); o.won = a.phase === 'cut' ? a.prey === a.foe.bird : null; for (const k of ['t', 'on', 'high']) o[k] = +o[k].toFixed(1); o.long = o.long.map(Math.round); return o;
  };
  /** Runs after it, or stands and looks. */
  const run = async (go = true, wait = 0, stop = () => false) => {
    await till(() => a.phase === 'run', 4); const l = a.prey.loose, from = P.position.clone(), o = { T: Math.round(l.T), way: Math.round(Math.hypot(l.aim[0] - from.x, l.aim[1] - from.z)), free: P.camera.mode === 'follow', t: 0 }; await nap(wait);
    for (; a.phase === 'run' && o.t < 120 && !stop(o); o.t += 0.05) {
      const k = a.prey.loose; if (!k) break; const p = P.position, near = k.t / k.T > 0.8, x = near ? k.x : k.aim[0], z = near ? k.z : k.aim[1], d = Math.hypot(x - p.x, z - p.z); P.camera.yaw = Math.atan2(x - p.x, z - p.z); keys(go ? { KeyW: d > 0.8, ShiftLeft: true } : {});
      const j = k.tail * (k.down ? 0.15 : 0.5), line = Math.hypot(k.x - 0.917 * j - p.x, k.z - 0.399 * j - p.z) < 1.5 && k.y - k.tail * 0.86 - p.y < 2; if (line) o.line = true;
      if (go && (line || (Math.hypot(k.x - p.x, k.z - p.z) < 1.7 && k.y - p.y < 2.5))) { keys(); await tap('KeyE'); o.t += 0.1; } await nap(0.05);
    }
    keys(); const q = a.prey?.loose ?? l; o.t = +o.t.toFixed(1); o.end = a.phase; o.fell = [Math.round(q.x), Math.round(q.z)]; o.down = +q.t.toFixed(1); o.men = a.chase.men.map((m) => +Math.hypot(m.p.position.x - q.x, m.p.position.z - q.z).toFixed(1)); o.me = +Math.hypot(P.position.x - q.x, P.position.z - q.z).toFixed(1); return o;
  };
  Object.assign(window, { K: { g, P, L, a, nap, till, keys, tap, go, duel, run, S: L.save } });
};
const OLD = { v: 1, done: ['chai'], money: 777, sherds: [1], fares: 3, bag: { naan: 2 }, energy: 90, log: { bakery: { n: 2, best: 5 }, kite_fight: { n: 4 } }, kites: { has: ['blue', 'red'], use: 'red', won: { waits: 1, storms: 2, drops: 1 } } };
const c = await b.newContext(looks ? { viewport: { width: 1600, height: 900 } } : {}); if (old) await c.addInitScript((s) => { if (!localStorage.getItem('bamyan.save')) localStorage.setItem('bamyan.save', s); }, JSON.stringify(OLD));
const p = await c.newPage(); p.on('pageerror', (e) => check(false, 'page error', e.stack?.slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error' && /kite|hozori|life/i.test(m.text())) check(false, 'console', m.text().slice(0, 300)); });
let on = true;
/** The game runs on while the page plays. */
const play = async (f, arg) => { let done = false; const r = p.evaluate(f, arg).finally(() => (done = true)); while (!done && on) await p.waitForTimeout(500); return r; };
const look = async () => {
  const fs = await import('fs'), out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
  await p.evaluate(async () => { const { g } = K; g.missions.resume(); g.sky.frozen = false; g.sky.set(16); await K.nap(2); await K.go(); await K.nap(6); });
  for (const [n, q] of process.argv[4].split(';').entries()) {
    const [what, secs = '3', who, hour] = q.split(',');
    const r = await p.evaluate(async ([what, secs, who, hour]) => {
      const { g, P, L, a, S, nap, till, tap, go, duel, run, keys } = K; L.stop(); P.camera.release({ cut: true }); keys(); g.sky.set(+(hour ?? 16)); const A = (x, z, up = 1.7) => [x, g.world.heightAt(x, z) + up, z];
      if (what === 'far') { const [x, z, tx, tz, h = 60] = who.split(':').map(Number); P.teleport(x, z, 0); await nap(1); P.camera.cinematic([{ from: A(x, z, 2.2), to: A(x, z, 2.2), look: [tx, g.world.heightAt(tx, tz) + h, tz], lookTo: [tx, g.world.heightAt(tx, tz) + h, tz], fov: 54, dur: 0.05 }], { hold: true, cut: true }); await nap(secs); return 'far'; }
      a.onClock(0); for (let i = 0; i < 60; i++) a.onClock(0); S.log ??= {}; S.kites = { has: ['blue', 'red'], won: who === 'reads' ? { waits: 1, storms: 1, drops: 1 } : {}, use: 'lent' }; S.log.kite_fight = { n: { waits: 0, storms: 1, drops: 2, reads: 4 }[who ?? 'waits'] }; a.mine.on = false; await go();
      if (what === 'stand') { const s = a.w(0.6, 0, -6.5); P.teleport(s.x, s.z, a.spot.yaw - 0.25); P.camera.yaw = a.spot.yaw - 0.25; P.camera.pitch = 0; await nap(secs); return 'stand'; }
      await tap('KeyE'); await till(() => a.on, 4); if (what === 'ready') { await nap(secs); return a.phase; }
      if (what === 'fly') { await duel('wind', (o) => o.t > secs); return `${a.phase} ${a.mine.w.len.toFixed(0)} m`; }
      const end = (o) => what === 'saw' && o.on > secs, d = await duel(what === 'own' ? 'still' : 'wind', end); if (what === 'saw') return { ...d, heat: [a.mine.w, a.foe.bird.w].map((w) => +(w.heat + w.worn).toFixed(2)) };
      if (what === 'cut') { await nap(secs); return d; } const r = await run(what !== 'lost', 0, (o) => what === 'run' && o.t > secs); if (what !== 'run') await nap(1.4);
      if (what === 'front') { const q = P.position, s = P.yaw + 0.6; P.camera.cinematic([{ from: A(q.x + Math.sin(s) * 3, q.z + Math.cos(s) * 3, 1.5), look: [q.x, q.y + 1.6, q.z], fov: 50, dur: 1 }], { hold: true, cut: true }); await nap(0.4); } return { ...d, ...r };
    }, [what, +secs, who, hour]);
    const file = `${n}_${what}${who && what !== 'far' ? '_' + who : ''}_${secs}.jpg`; await p.screenshot({ path: `${out}/${file}`, type: 'jpeg', quality: 88 });
    console.log(file, JSON.stringify(r), JSON.stringify(await p.evaluate(() => { const i = window.__game.engine.renderer.info.render; return { triangles: i.triangles, calls: i.calls }; })));
  }
};
try {
  await p.goto(`${base}/?qa&t=10&${looks ? 'look' : 'quality=low'}&city=kabul`); await p.waitForFunction('window.__ready', null, { timeout: 280000 }); await p.evaluate(HELP, looks ? 0.3 : 0.07);
  if (looks) { await look(); throw 0; }
  console.log(`loaded ${(performance.now() / 1000).toFixed(0)} s`);
  const s = await play(async () => { const { g, L, a, nap, go } = K; g.engine.gate.on = false; g.missions.resume(); g.sky.frozen = false; g.sky.set(15); window.__ms = [1000 / 30]; await nap(1); const can = await go(); return { can, acts: L.acts.length, people: a.people.length, wind: g.sky.wind, up: a.constructor.name && window.__game.scene.getObjectByName('hozori kites')?.visible, far: +Math.hypot(a.spot.x - g.player.position.x, a.spot.z - g.player.position.z).toFixed(1) }; });
  check(s.can && s.people >= 12 && s.up, 'the stand, the people and the kites over the field are there', s);
  const seen = new Set(); let n = 0;
  for (const [way, runs] of old ? [['wind', true], ['still', false]] : [['wind', true], ['wind', false], ['wind', true]]) {
    const r = await play(async ([way, runs]) => { const { a, L, S, tap, till, go, duel, run, nap, P } = K; const ready = await go(); await tap('KeyE'); const on = await till(() => a.on, 5); await till(() => a.foe.up > 0.96, 45); const d = await duel(way), was = [...(S.kites?.has ?? [])], e = await run(runs); await till(() => !L.cur, 8); await nap(0.5); return { ready, on, ...d, run: e, was, has: [...S.kites.has], use: S.kites.use, won: { ...S.kites.won }, foot: P.state, holds: L.hero.camera.mode, left: !a.on }; }, [way, runs]);
    check(r.on && r.won !== null && r.left && r.holds === 'follow', `duel ${++n} against ${r.who}: ${way}`, r); if (r.who) seen.add(r.who);
    check(r.run.end === (runs ? 'caught' : 'lost'), runs ? 'he runs and gets it' : 'he stands and somebody else gets it', { end: r.run.end, T: r.run.T, way: r.run.way, me: r.run.me, men: r.run.men });
  }
  check(seen.size === n, 'another rival each time', [...seen]);
  const end = await play(async () => { const { a, S, L, tap, till, go, nap, g } = K; await go(); await tap('KeyE'); await till(() => a.on, 5); await nap(0.5); const use = S.kites.use, size = a.mine.w.size, most = a.mine.w.most; await tap('KeyD'); await nap(0.3); const other = S.kites.use; await tap('KeyX'); await till(() => !L.cur, 4); const s = JSON.parse(localStorage.getItem('bamyan.save')); g.sky.force?.('shower'); return { kites: S.kites, use, size, most, other, saved: s.kites, money: s.money, bag: s.bag, record: a.record, free: g.player.camera.mode }; });
  if (old) check(end.kites.has.join() === 'blue,red,silk', 'the seller gave him the silk kite; he won the one of the old master and lost it again', end.kites);
  check(end.saved?.has?.length === end.kites.has.length && end.other !== end.use && (!old || (end.money === 777 && end.bag.naan === 2)), 'kites are kept in the save, and he can take another', end);
} catch (e) { if (e) check(false, 'broke off', e.message); } finally { on = false; await b.close(); }
console.log(`${bad ? `${bad} FAILED` : 'ALL PASS'} ${(performance.now() / 1000).toFixed(0)} s`); process.exit(bad ? 1 : 0);
