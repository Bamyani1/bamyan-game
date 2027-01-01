// The basics of free life in Kabul, played without drawing: food, tea, work, people, a night, the journal, and one purse for both cities.
//   node tools/qa/kabul-life.mjs look <outdir> "tea_kote,tea_kote!,cart_mandawi!@19.5,eat:mantu,book"     pictures, on a graphics chip: a place from the street, ! from the moment he takes part (in the taxi, behind the moving cart), @ at this hour, eat: with it in his hand, book the journal
//   node tools/qa/kabul-life.mjs [new|old|quick]     with npm run dev running, one at a time; new: an empty save; old: a save from Bamyan, then back to Bamyan with it; quick: taxi, hand cart, football, hot food, clothes. About two minutes each.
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
  check(s.on && s.acts > 38 && s.money === 100 && !s.sherds && !s.guide, 'a new save has free life in Kabul, without the sherds and the guide book of Bamyan', s);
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
  check(/Work for money/.test(j) && /People to meet/.test(j) && /The road to Bamyan/.test(j) && /Taxi from Kote Sangi/.test(j) && /Football on Chaman-e Hozori/.test(j) && !/Sohrab|sherd|Guide book|In any car|Band-e Amir/.test(j), 'the journal speaks of Kabul alone');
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
/** Taxi, hand cart, football, hot food and clothes: each from its beginning to its pay. The car and the cart are set down near their goal, so this proves the rules and not the way there. */
const quick = async () => {
  const c = await b.newContext(), p = await open(c, 'kabul');
  await p.evaluate(() => { T.M.resume(); T.g.sky.set(11); T.S.money = 3000; return T.nap(1.5); });
  const eat = await p.evaluate(async () => { const r = []; for (const [id, k] of [['kebab_naw', 'kebab'], ['mantu_naw', 'mantu'], ['juice_naw', 'pomegranate']]) { const a = await T.go(id); T.S.energy = 30; await T.start(a); await T.nap(0.5); await T.tap('KeyE'); await T.till(() => T.L.bag[k], 8); await T.tap('KeyX'); await T.nap(0.3); const e = T.S.energy; T.L.eat(k); await T.till(() => !T.L.eating, 16); r.push(Math.round(T.S.energy - e)); } return r; });
  check(eat[0] > 45 && eat[1] > 40 && eat[2] > 12, 'kebab, mantu and juice are sold and give strength', eat);
  const wear = await p.evaluate(async () => { const a = await T.go('clothes_naw'), m = T.S.money; await T.start(a); await T.nap(0.8); for (let i = 0; i < 5 && T.S.money === m; i++) { await T.tap('KeyS'); await T.nap(0.3); await T.tap('KeyE'); await T.nap(0.3); } await T.tap('KeyX'); return { paid: m - T.S.money, closet: T.S.own?.closet?.length }; });
  check(wear.paid > 100 && wear.closet === 1, 'clothes from the rail are paid for and his', wear);
  const ball = await p.evaluate(async () => {
    const g = T.g, I = g.input, r = {};
    for (const id of ['football_naw', 'football_hozori']) {
      const c = await T.go(id); await T.start(c); let shot = 0; const t0 = performance.now();
      while (performance.now() - t0 < 45000 && c.on && !c.score[0]) { const S = c.spot, P = c.me.pos, own = c.owner === c.me, t = own ? { x: S.x - 29, z: S.z + (c.men[2].pos.z > S.z ? -2.6 : 2.6) } : { x: c.bp.x + c.bv.x * 0.2, z: c.bp.z + c.bv.z * 0.2 }; g.player.camera.yaw = Math.atan2(t.x - P.x, t.z - P.z) + S.yaw + Math.PI / 2; I.sim('KeyW', c.wait <= 0 && !(Math.hypot(P.x - c.bp.x, P.z - c.bp.z) < 0.4 && !own)); I.sim('ShiftLeft', !own); if (own && P.x - S.x < -12 && performance.now() - shot > 1500) { shot = performance.now(); I.sim('KeyE', true); await T.nap(0.42); I.sim('KeyE', false); } await T.nap(0.05); }
      for (const k of ['KeyW', 'ShiftLeft', 'KeyE']) I.sim(k, false); r[id] = c.score.join('-'); await T.tap('KeyX'); await T.nap(0.4);
    }
    return r;
  });
  check(Object.values(ball).every((s) => +s[0] > 0), 'he scores on both pitches', ball);
  const cart = await p.evaluate(async () => {
    const a = await T.go('cart_mandawi'), I = T.g.input, m = T.S.money; await T.till(() => a.can(), 30); await T.start(a); await T.nap(0.3); const n = a.pieces.length, from = a.pos.clone();
    T.g.player.camera.yaw = a.yaw; I.sim('KeyW', true); await T.nap(3); I.sim('KeyW', false); const way = a.pos.distanceTo(from); await T.nap(1.5);
    a.fall(1); await T.till(() => a.pieces.some((q) => /ground|broken/.test(q.at)), 4); const off = a.pieces.filter((q) => q.at !== 'cart').length; await T.tap('KeyE'); await T.nap(1.3); const on = a.held, glass = a.load.breaks;
    const s = a.to, to = a.w.call({ spot: s }, 0, 0, -1.6); a.pos.copy(to); a.yaw = s.yaw + Math.PI / 2; T.g.player.teleport(to.x, to.z, a.yaw); await T.till(() => T.g.world.there(to.x, to.z), 20); await T.nap(0.6); await T.tap('KeyE'); await T.till(() => a.trips, 10); await T.till(() => a.packed, 10); const next = a.pieces.length; await T.tap('KeyX'); await T.nap(0.4);
    return { way: +way.toFixed(1), off, all: on === n || (glass && on === n - 1), paid: T.S.money - m, next, left: !a.on && !T.g.player.mount };
  });
  check(cart.way > 2.5 && cart.off === 1 && cart.all && cart.paid > 0 && cart.next > 3 && cart.left, 'a cart is pushed, loses a piece, gets it back and is paid for', cart);
  const taxi = await p.evaluate(async () => {
    const a = await T.go('taxi_maiwand'), g = T.g, m = T.S.money; await T.till(() => a.can(), 20); await T.start(a); const car = a.car; g.vehicles.enter(car); await T.till(() => g.player.vehicle === car, 8); await T.till(() => a.offers.length, 20);
    const at = (x, z, side) => { const q = g.world.nearestRoad(x, z, 150, 5), p = q.road.p, k = q.k, i = Math.min(p.length - 3, k + 3), j = Math.max(0, k - 3), l = Math.hypot(x - p[k], z - p[k + 2]), f = side && l > 3 ? (l - 2.6) / l : 0; car.place(p[k] + (x - p[k]) * f, p[k + 2] + (z - p[k + 2]) * f, Math.atan2(p[i] - p[j], p[i + 2] - p[j + 2]), p[k + 1]); car.body.setLinvel({ x: 0, y: 0, z: 0 }, true); };
    const o = a.offers.filter((q) => q.kind !== 'two').sort((x, y) => x.way - y.way)[0]; at(o.at.x, o.at.z, true); const sat = await T.till(() => a.fare, 30); await T.nap(1); at(o.to[1], o.to[2]); await T.till(() => g.world.there(o.to[1], o.to[2]), 30); at(o.to[1], o.to[2]); await T.till(() => !a.fare, 20);
    const r = { kind: o.kind, sat, price: o.pay, paid: T.S.money - m, fares: T.S.fares }; const t0 = performance.now(); await T.till(() => a.offers.length, 12); r.next = a.offers.length; r.to = o.to[0]; r.after = Math.round((performance.now() - t0) / 1000); g.vehicles.exit(); await T.till(() => !g.player.vehicle, 6); await T.nap(1); const was = { foot: g.player.state, in: !!g.player.vehicle, view: g.player.camera.mode, window: g.ui.blocking, speed: +car.speed.toFixed(1) }; await T.tap('KeyX'); await T.nap(0.5); r.left = !a.on && car.locked; if (!r.left) r.was = { ...was, on: a.on, locked: car.locked, now: g.player.state }; return r;
  });
  check(taxi.sat && taxi.paid >= taxi.price && taxi.fares === 1 && taxi.next > 0 && taxi.left, 'a taxi fare gets in, arrives and pays, and the next ones wave', taxi);
  await c.close();
};
const look = async () => {
  const out = process.argv[3] ?? 'out', fs = await import('fs'), p = await open(b, 'kabul');
  fs.mkdirSync(out, { recursive: true });
  await p.evaluate(() => { T.M.resume(); return T.nap(3); });
  for (const s of (process.argv[4] ?? 'tea_kote').split(',')) {
    const [what, at] = s.split('@'), id = what.replace('!', ''), on = what !== id, name = `${id.replace(':', '_')}${on ? '_on' : ''}${at ? '_' + at : ''}`; if (at) await p.evaluate((h) => T.g.sky.set(h), +at);
    if (id.startsWith('eat:')) { await p.evaluate((k) => { const q = T.g.player; T.L.put(k); q.camera.yaw = q.yaw + 2.6; T.L.eat(k); return T.nap(1.6); }, id.slice(4)); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86 }); console.log(s); await p.evaluate(() => T.till(() => !T.L.eating, 20)); continue; }
    if (id === 'book') { await p.keyboard.press('KeyJ', { delay: 150 }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/book.jpg`, type: 'jpeg', quality: 86 }); await p.keyboard.press('KeyJ', { delay: 150 }); await p.waitForTimeout(500); continue; }
    const r = await p.evaluate(async ([id, on]) => { const a = await T.go(id); if (on) { await T.till(() => a.can(), 20); await T.start(a); if (a.car) { T.g.vehicles.enter(a.car); await T.till(() => a.offers.length, 20); } if (a.cart) { T.g.player.camera.yaw = a.yaw; T.g.input.sim('KeyW', true); } } else { const q = a.w(0.9, 0, -2.2); T.g.player.teleport(q.x, q.z, a.spot.yaw - 0.35); T.g.player.camera.yaw = a.spot.yaw - 0.35; } await T.nap(on ? 4 : 12); return [a.spot.x, a.spot.z].map(Math.round); }, [id, on]);
    await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86 }); console.log(s, ...r);
    if (on) await p.evaluate(async () => { T.g.input.sim('KeyW', false); T.L.stop(); await T.nap(1); });
  }
};
try { if (part === 'look') await look(); else if (part === 'quick') await quick(); else await Promise.all([part !== 'old' && fresh(), part !== 'new' && old()]); } catch (e) { check(false, 'broke off', e.message); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); /* the words the replay runner reads (all.mjs) */ process.exit(bad ? 1 : 0);
