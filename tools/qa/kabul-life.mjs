// The basics of free life in Kabul, played without drawing: food, tea, work, people, a night, the journal, and one purse for both cities.
//   node tools/qa/kabul-life.mjs look <outdir> "tea_kote,tea_kote!,book"     pictures, on a graphics chip: a place from the street, ! from the moment he takes part, book the journal
//   node tools/qa/kabul-life.mjs [new|old]     with npm run dev running; new: an empty save; old: a save from Bamyan, then back to Bamyan with it. About two minutes each.
const part = process.argv[2];
if (part !== 'look') process.env.BLIND = '1';
const { launch } = await import('./browser.mjs');
const base = process.env.URL_BASE ?? 'http://localhost:5199', b = await launch();
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${typeof more === 'string' ? more : JSON.stringify(more)}`); };
const OLD = { v: 1, done: ['chai', 'kachalu'], money: 777, sherds: [1, 4], fares: 3, bag: { naan: 2 }, energy: 50, friends: { 'The baker': 4 }, faces: { a: 2 }, deeds: { a: 'gift' }, log: { bakery: { n: 2, best: 5 } }, old: { got: [] }, own: { home: true, cars: [{ id: 'own-1', look: 'wagon', color: 0xffffff, hp: 1, x: 300, y: 0, z: -240, yaw: 0 }] } };
const HELP = () => {
  const g = window.__game, M = g.missions, L = M.life, S = M.saveData, nap = (s) => new Promise((r) => setTimeout(r, s * 1000)); if (!g.q.has('look')) g.engine.gate.on = false;
  const till = async (f, s = 12) => { const t = performance.now(); while (performance.now() - t < s * 1000) { if (f()) return true; await nap(0.1); } return false; };
  const tap = async (k) => { let n = 0; const t0 = g.time; g.input.sim(k, true); await nap(0.08); await till(() => g.time - t0 > 0.05 && ++n > 1, 3); g.input.sim(k, false); const t1 = g.time; await till(() => g.time - t1 > 0.05, 3); await nap(0.1); };
  /** Stands before a place, with everybody there. */
  const go = async (id) => { const a = L.acts.find((q) => q.info.id === id); g.player.teleport(a.spot.x, a.spot.z, 0); await till(() => g.world.there(a.spot.x, a.spot.z), 40); await till(() => a.root && a.manned, 12); const p = a.w(0, 0, -0.3); g.player.teleport(p.x, p.z, a.spot.yaw); await nap(0.8); return a; };
  const start = async (a) => { await tap('KeyE'); return till(() => a.on, 6); };
  window.T = { g, M, L, S, nap, till, tap, go, start, saved: () => JSON.parse(localStorage.getItem('bamyan.save')) };
};
const open = async (c, city) => { const p = await c.newPage(part === 'look' ? { viewport: { width: 1600, height: 900 } } : {}); p.on('pageerror', (e) => check(false, 'page error', e.message)); await p.goto(`${base}/?qa&t=10&${part === 'look' ? 'look' : 'quality=low'}&city=${city}`); await p.waitForFunction('window.__ready', null, { timeout: 280000 }); await p.evaluate(HELP); return p; };
const fresh = async () => {
  const c = await b.newContext(), p = await open(c, 'kabul');
  await p.evaluate(() => { T.M.resume(); return T.nap(1.5); });
  const s = await p.evaluate(() => ({ on: T.L.on, acts: T.L.acts.length, money: T.S.money, sherds: T.g.interact.items?.filter?.((i) => i.id.startsWith('sherd')).length ?? 0, guide: !!T.L.guide }));
  check(s.on && s.acts > 20 && s.money === 100 && !s.sherds && !s.guide, 'a new save has free life in Kabul, without the sherds and the guide book of Bamyan', s);
  const food = await p.evaluate(async () => { const a = await T.go('bolani_kote'); T.S.energy = 40; const on = await T.start(a); await T.nap(0.5); await T.tap('KeyE'); const got = await T.till(() => T.L.bag.bolani, 8); await T.tap('KeyX'); await T.nap(0.3); const e = T.S.energy; T.L.eat('bolani'); await T.till(() => !T.L.eating, 40); return { on, got, money: T.S.money, up: T.S.energy - e }; });
  check(food.got && food.money < 100 && food.up > 25, 'he buys a bolani and eats it', food);
  const tea = await p.evaluate(async () => { const a = await T.go('tea_kote'); const m = T.S.money, on = await T.start(a); await T.nap(1); const p = T.g.player.position, d = p.distanceTo(a.stand); for (let i = 0; i < 4; i++) { await T.tap('KeyE'); await T.nap(2.8); } await T.tap('KeyX'); return { on, paid: m - T.S.money, sips: a.n, off: +d.toFixed(2) }; });
  check(tea.paid === 20 && tea.sips === 4 && tea.off < 0.1, 'he drinks tea on the seat', tea);
  const work = await p.evaluate(async () => { const a = await T.go('bakery_kote'), m = T.S.money; await T.start(a); await T.nap(1); for (let i = 0; i < 9; i++) await T.tap(i % 2 ? 'KeyD' : 'KeyA'); await T.till(() => a.mode === 'aim', 5); await T.till(() => a.aim > 0.7 && a.aim < 0.8, 8); await T.tap('KeyE'); await T.till(() => a.loaves[0]?.b > 0.9, 30); await T.tap('KeyQ'); await T.nap(2.6); await T.tap('KeyX'); return T.S.money - m; });
  check(work >= 5, 'the baker pays for a loaf', `${work} afghani`);
  const talk = await p.evaluate(async () => { const a = await T.go('meet_kote'); await T.start(a); await T.nap(0.5); await T.tap('KeyE'); const w = T.L.ui.waypoint, to = T.L.acts.find((q) => q.info.id === 'bolani_kote').spot; await T.tap('KeyX'); return { off: w && Math.hypot(w.x - to.x, w.z - to.z), knows: T.L.friends.Nabi }; });
  check(talk.off === 0 && talk.knows === 1, 'somebody shows him the way and knows him', talk);
  const bed = await p.evaluate(async () => { const a = await T.go('room_kote'); T.g.sky.frozen = false; T.g.sky.set(21); T.S.money += 100; const m = T.S.money; await T.nap(0.3); await T.start(a); await T.nap(0.4); await T.tap('KeyQ'); await T.till(() => !a.on, 25); await T.nap(1.8); return { hour: T.g.sky.time, paid: m - T.S.money, energy: T.S.energy, black: T.g.ui.black }; });
  check(bed.hour >= 7 && bed.hour < 8 && bed.paid === 100 && bed.energy > 90 && !bed.black, 'he sleeps until morning in a room', bed);
  const hurt = await p.evaluate(async () => { T.g.player.damage(999); const up = await T.till(() => T.g.player.state === 'foot' && T.g.player.health > 90, 15), p = T.g.player.position; return { up, x: Math.round(p.x), z: Math.round(p.z) }; });
  check(hurt.up && Math.hypot(hurt.x + 1465, hurt.z - 1068) < 60, 'after a bad hit he wakes at the minivan stop', hurt);
  await p.keyboard.press('KeyJ', { delay: 100 }); await p.waitForTimeout(500);
  const j = await p.evaluate(() => document.querySelector('.b-book')?.innerText ?? '');
  check(/Work for money/.test(j) && /People to meet/.test(j) && /The road to Bamyan/.test(j) && !/Sohrab|sherd|Guide book|Taxi|Band-e Amir/.test(j), 'the journal speaks of Kabul alone');
  const st = await p.evaluate(() => { const s = T.saved(); return { same: s.money === T.S.money, log: Object.keys(s.log).length, towns: Object.keys(s.towns ?? {}), faces: s.faces }; });
  check(st.same && st.log >= 5 && st.towns[0] === 'kabul' && !st.faces, 'all of it is saved', st);
  await c.close();
};
const old = async () => {
  const c = await b.newContext(); await c.addInitScript((s) => { if (!localStorage.getItem('bamyan.save')) localStorage.setItem('bamyan.save', s); }, JSON.stringify(OLD));
  let p = await open(c, 'kabul');
  const k = await p.evaluate(async () => { T.M.resume(); await T.nap(1.5); const r = { money: T.S.money, bag: { ...T.L.bag }, rides: T.L.wheels.rides.length, cars: T.g.vehicles.list.filter((v) => v.id.startsWith('own-')).length }; const a = await T.go('fruit_kote'); await T.start(a); await T.nap(0.5); await T.tap('KeyE'); await T.till(() => T.L.bag.apricot, 8); await T.tap('KeyX'); await T.nap(0.3); return { ...r, now: T.S.money, saved: T.saved() }; });
  check(k.money === 777 && k.bag.naan === 2 && !k.rides && !k.cars, 'an old save brings its money and its bag, its cars stay in Bamyan', { money: k.money, bag: k.bag, rides: k.rides });
  check(k.saved.own.cars.length === 1 && k.saved.sherds.length === 2 && k.saved.faces.a === 2 && k.saved.at === undefined && k.saved.done.length === 2, 'nothing of Bamyan is lost in the save', { cars: k.saved.own.cars.length, sherds: k.saved.sherds, faces: k.saved.faces, done: k.saved.done });
  await p.close(); p = await open(c, 'bamyan');
  const h = await p.evaluate(async () => { T.M.resume(); await T.nap(3); return { money: T.S.money, bag: T.L.bag, rides: T.L.wheels.rides.length, acts: T.L.acts.length, kabul: T.L.acts.some((a) => /kote|mandawi|maiwand|naw$/.test(a.info.id)), guide: !!T.L.guide, faces: T.S.faces.a, towns: Object.keys(T.S.towns ?? {}) }; });
  check(h.money === k.now && h.bag.apricot === 1 && h.rides === 1 && h.guide && !h.kabul && h.acts > 60 && h.faces === 2 && h.towns[0] === 'kabul', 'back in Bamyan the purse is the same and all that belongs there is there', h);
  await c.close();
};
const look = async () => {
  const out = process.argv[3] ?? 'out', fs = await import('fs'), p = await open(b, 'kabul');
  fs.mkdirSync(out, { recursive: true });
  await p.evaluate(() => { T.M.resume(); return T.nap(3); });
  for (const s of (process.argv[4] ?? 'tea_kote').split(',')) {
    const id = s.replace('!', '');
    if (id === 'book') { await p.keyboard.press('KeyJ', { delay: 150 }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/book.jpg`, type: 'jpeg', quality: 86 }); await p.keyboard.press('KeyJ', { delay: 150 }); await p.waitForTimeout(500); continue; }
    const r = await p.evaluate(async ([id, on]) => { const a = await T.go(id); if (on) await T.start(a); else { const q = a.w(0.9, 0, -2.2); T.g.player.teleport(q.x, q.z, a.spot.yaw - 0.35); T.g.player.camera.yaw = a.spot.yaw - 0.35; } await T.nap(on ? 4 : 12); return [a.spot.x, a.spot.z].map(Math.round); }, [id, s !== id]);
    await p.screenshot({ path: `${out}/${id}${s === id ? '' : '_on'}.jpg`, type: 'jpeg', quality: 86 }); console.log(s, ...r);
    if (s !== id) await p.evaluate(async () => { T.L.stop(); await T.nap(1); });
  }
};
try { if (part === 'look') await look(); else await Promise.all([part !== 'old' && fresh(), part !== 'new' && old()]); } catch (e) { check(false, 'broke off', e.message); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); // the words the replay runner reads (all.mjs) process.exit(bad ? 1 : 0);
