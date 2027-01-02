// How the robot plays the money truck job, with real keys only. window.__plan: 'deck' or 'escort' takes another plan on the sheet; window.__end = 'loud' runs for the river at once.
export function bots() {
  window.__ch2 ??= {}; const did = (window.__did ??= {}), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), label = (g) => String(g.interact.current?.label ?? ''), CAR = { jam: 'lorry', deck: 'bus', escort: 'relief' };
  const pos = (g, id) => { const q = g.ui.marks.get(id); return q ? (typeof q.pos === 'function' ? q.pos() : q.pos) : null; };
  const look = (g, p, up = 1.15) => { const c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z; g.player.camera.yaw = Math.atan2(dx, dz); g.player.camera.pitch = Math.atan2(p.y + up - c.y, Math.hypot(dx, dz)); };
  /* 51: ground, houses, cars and things: a bullet stops at all of them */ const sees = (g, p, up = 1.15, from = g.camera.position, mask = 3, not) => { const c = from.clone(), d = c.clone().set(p.x, p.y + up, p.z).sub(c), l = d.length(); return !g.physics.raycast(c, d.divideScalar(l), l - 0.1, mask, not); };
  const mouth = (P) => { const q = P.position.clone(); q.y += P.crouching ? 0.95 : 1.4; return q; };
  /** What shows of a man, chest before head; 0 when something stands between. */
  const shows = (g, s) => { const m = mouth(g.player); for (const part of ['chest', 'eyes']) { const up = s[part](m.clone()).y - s.position.y; if (sees(g, s.position, up) && sees(g, s.position, up, m, 51)) return up; } return 0; };
  const fire = (t, every = 1.2) => { const { g, T } = t; g.input.mouse.right = true; t.hold(); if (g.player.arms?.load >= 0) return; if (T() - (fire.t ?? 0) > every) { fire.t = T(); g.input.mouse.leftHit = true; did.shots = (did.shots ?? 0) + 1; } };
  /** An empty gun is loaded, the rifle already with ten rounds left. */
  const self = (t) => { const { g, tap } = t, A = g.player.arms, w = A?.now; if (w && w.spare && (!w.rounds || (w.rounds <= 10 && w.spare >= 30))) { if (A.load < 0) tap('KeyR', 1.5); return true; } return false; };
  /** Badly hurt, she goes where none of them sees her and stays low: there the general robot binds her. */
  const cover = (t, men) => {
    const { g, hold, tap, walk, T } = t, P = g.player, p = P.position; if (!(P.health < 60 && t.B.run()?.data.care?.count)) { cover.t = -9; return false; } if (T() - (cover.t ?? -9) > 2.5) {
      cover.t = T(); cover.at = null; const eyes = men.filter((s) => s.alive).map((s) => s.eyes(p.clone())), chest = p.clone(); chest.y += 0.8; for (const r of [0, 2, 4, 6, 9, 12, 16]) { for (let i = 0; i < (r ? 12 : 1) && !cover.at; i++) { const q = { x: p.x + Math.sin(i / 1.91) * r, z: p.z + Math.cos(i / 1.91) * r }; q.y = g.world.floorAt(q.x, q.z, p.y + 1); if (Math.abs(q.y - p.y) < 1.2 && (!r || sees(g, q, 0.8, chest)) && !eyes.some((e) => sees(g, q, 1, e))) cover.at = q; } if (cover.at) break; }
    }
    if (!cover.at) return false; g.input.mouse.right = false; if (flat(p, cover.at) > 0.8) walk(cover.at, 'cover', !P.crouching, 0.6); else { hold(); if (!P.crouching) tap('KeyC', 0.9); } return true;
  };
  /** From where she stands if she sees one, else nearer. */
  const shoot = (t, men, far = 55) => {
    if (cover(t, men) || self(t)) return; const { g, hold, tap, walk } = t, P = g.player, l = men.filter((s) => s.alive).sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position)), s = l.find((q) => flat(q.position, P.position) < far && shows(g, q));
    if (!s) { g.input.mouse.right = false; if (!l.length) return hold(); if (P.crouching) tap('KeyC', 0.9); return void walk(l[0].position, 'foe', flat(l[0].position, P.position) > 70, 0.9); }
    if (!P.crouching && flat(s.position, P.position) > 12) tap('KeyC', 0.9); look(g, s.position, shows(g, s)); fire(t);
  };
  /** Behind another car: about `gap` metres, never nearer than `least`. */
  const follow = (t, v, gap, least, top = 19) => { const c = t.g.player.vehicle, d = flat(v.position, c.position); if (d < least) { t.hold(c.speed > 0.5 ? 'KeyS' : ''); return d; } t.drive({ x: v.position.x, z: v.position.z, v }, 0, Math.max(3, Math.min(top, Math.abs(v.speed) + (d - gap) * 0.35))); return d; };
  /** Far behind another car in its own track: a route of his own would take the street under the flyover. */
  const crumbs = []; let whose = null;
  const trail = (t, v, gap, least, top = 19) => {
    const c = t.g.player.vehicle, p = c.position, d = flat(v.position, p), l = crumbs.at(-1); if (whose !== v || (l && flat(l, v.position) > 40)) { crumbs.length = 0; whose = v; } if (!crumbs.length || flat(crumbs.at(-1), v.position) > 3) crumbs.push({ x: v.position.x, z: v.position.z });
    if (d < least) return void t.hold(c.speed > 0.5 ? 'KeyS' : ''); let n = 0; crumbs.forEach((q, i) => { if (flat(q, p) < flat(crumbs[n], p)) n = i; }); if (flat(crumbs[n], p) > 25) return void follow(t, v, gap, least, top);
    while (n < crumbs.length - 1 && flat(crumbs[n], p) < 7 + Math.abs(c.speed) * 0.6) n++; const q = crumbs[n], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let off = 0, want = Math.max(3, Math.min(top, Math.abs(v.speed) + (d - gap) * 0.35));
    for (const o of t.g.vehicles.list) { if (o === c) continue; const x = o.position.x - p.x, z = o.position.z - p.z, f = x * fx + z * fz, s = x * fz - z * fx; if (f > 1 && f < 9 + c.speed * 1.3 && Math.abs(s) < 2.2) { off = s >= 0 ? -3 : 3; want = Math.min(want, 7); } }
    const e = t.wrap(Math.atan2(q.x - p.x + fz * off, q.z - p.z - fx * off) - c.yaw), k = []; want = Math.max(4, Math.min(want, top * (1.15 - Math.abs(e) * 1.2))); if (Math.abs(e) > 0.03 && (Math.abs(e) > 0.14 || Math.random() < 0.5)) k.push(e > 0 ? 'KeyA' : 'KeyD'); if (c.speed < want - 0.3) k.push('KeyW'); else if (c.speed > want + 1.5) k.push('KeyS'); t.hold(...k);
  };
  /** Close behind another car, on a road that forks: straight after its back, no route of his own. */
  const tow = (t, v, gap, top) => {
    const c = t.g.player.vehicle, d = flat(v.position, c.position), e = t.wrap(Math.atan2(v.position.x - c.position.x, v.position.z - c.position.z) - c.yaw), want = Math.max(0, Math.min(top, Math.abs(v.speed) + (d - gap) * 0.5)), k = []; if (Math.abs(e) > 0.03 && (Math.abs(e) > 0.14 || Math.random() < 0.5)) k.push(e > 0 ? 'KeyA' : 'KeyD'); if (c.speed < want - 0.2) k.push('KeyW'); else if (c.speed > want + 1 && c.speed > 0.4) k.push('KeyS'); t.hold(...k);
  };
  /** A bag for the pickup that is close behind, while there are enough. */
  const bag = (t, r) => { const c = r.data.chase, k = r.data.keep; did.bags = k.bags; if (c && c.near(38) && k.bags > 8 && t.tap('KeyG', 6)) did.drop = (did.drop ?? 0) + 1; };
  /** The third order names the rear pickup and Thursday. While the orders lie over the picture the robot's steps rest, so this runs beside them. */
  window.__order ??= setInterval(() => { if (!document.querySelector('.fan') || !window.__bot) return; const i = [...document.querySelectorAll('.fan > *')].findIndex((e) => e.classList.contains('sel')); did.paper = true; window.__bot.tap(i < 2 ? 'KeyD' : 'KeyE'); }, 700);
  /** To the door of a car, however wide it is, and in. */
  const board = (t, v, key, run = true) => { const P = t.g.player, l = v.model.hw + 0.6, f = v.spec.seat[2], q = { x: v.position.x + v.left.x * l + v.fwd.x * f, y: v.position.y, z: v.position.z + v.left.z * l + v.fwd.z * f }; if (flat(P.position, q) < 0.9) { t.hold(); t.tap('KeyF', 1.5); } else t.walk(q, key + 'board', run, 0.4); };
  Object.assign(window.__ch2, {
    's16_truck/tail': (t) => {
      const { g, B, hold } = t, r = B.run(), P = g.player, car = r.cars.get('corolla'), back = r.cars.get('back'); if (!car || !back) return hold(); if (!P.vehicle) { did.passed = false; return /^Get into/.test(B.obj()) ? board(t, car, 'car') : hold(); }
      /* they come from behind: she lets them pass, then keeps well back */ const f = (back.position.x - car.position.x) * Math.sin(car.yaw) + (back.position.z - car.position.z) * Math.cos(car.yaw); if (!did.passed) { if (f > 14 && Math.abs(back.speed) > 2) did.passed = true; return hold(); } did.tail = true; trail(t, back, 72, 54);
    },
    's16_truck/plan': (t) => {
      const { g, hold, tap, walk } = t; if (g.player.vehicle) return t.out(); if (!document.querySelector('.m16-plan')) return hold(); did.sheet = true; const p = pos(g, 'plan' + ['deck', 'jam', 'escort'].indexOf(window.__plan ?? 'jam')); if (!p) return hold();
      if (/^Take this plan/.test(label(g))) { hold(); return void tap('KeyE', 0.9); } walk(p, 'plan', false, 0.3);
    },
    's16_truck/steal': (t) => {
      const { g, B, hold, tap, walk } = t, r = B.run(), k = r.data.keep, P = g.player, men = r.data.lot;
      if (!men) return hold(); const car = r.cars.get(CAR[k.plan]); did.plan = k.plan; if (P.vehicle) return hold();
      if (k.plan !== 'escort') { if (men.some((s) => s.alive)) return shoot(t, men, 38); g.input.mouse.right = false; if (P.crouching) tap('KeyC', 0.9); return void board(t, car, 'steal'); }
      /* low and slowly all the way: they hear who runs */ if (!car.locked) { did.key = true; if (!P.crouching) tap('KeyC', 0.9); return void board(t, car, 'steal', false); }
      /* the man with the key, from behind, while the other one walks away from him */ if (/quietly/.test(label(g))) { hold(); did.hold = true; return void tap('KeyE', 0.9); }
      if (!P.crouching) tap('KeyC', 0.9); const q = men[0].position, w = men[1], away = !w.alive || (w.position.x < q.x - 3 && Math.sin(w.person.yaw) < -0.3), d = flat(q, P.position);
      if (d > 9) return void walk({ x: q.x, y: q.y, z: q.z - 7.5 }, 'wait', false, 0.6); if (!away && d > 3) return hold(); walk({ x: q.x, y: q.y, z: q.z - 0.7 }, 'behind', false, 0.25);
    },
    's16_truck/stop': (t) => {
      const { g, B, hold, tap, walk, drive, out } = t, r = B.run(), k = r.data.keep, P = g.player, o = B.obj(), c = r.data.convoy, v = P.vehicle, truck = r.cars.get('truck'), mine = r.cars.get(CAR[k.plan]); did.plan = k.plan; if (!c || !mine) return hold();
      if (/^(Put the|Drive to their post)/.test(o)) { if (!v) return board(t, mine, 'mine'); const q = pos(g, 'block'); return q ? void drive(q, 2.5, 11) : hold(); }
      if (/^(Get out and take cover|Show the order)/.test(o)) return v ? out() : hold();
      if (/^Wait for the convoy/.test(o)) { /* behind her own car, on the side away from them, and low */ const a = mine.position, f = c.get('front').car.position, l = flat(a, f) || 1, q = { x: a.x + ((a.x - f.x) / l) * 5, y: a.y, z: a.z + ((a.z - f.z) / l) * 5 }; if (flat(P.position, q) > 1.2) return void walk(q, 'cover', false, 0.8); hold(); if (!P.crouching) tap('KeyC', 0.9); return; }
      if (/^Beat the escort/.test(o)) {
        did.fight = true; const men = [...(r.data.foes ?? [])], guns = [...c.guns].sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position)), near = men.some((s) => s.alive && flat(s.position, P.position) < 50 && shows(g, s));
        if (!near && guns.length) { if (cover(t, men) || self(t)) return; const q = guns[0].car, p = q.position, d = flat(p, P.position); /* the barrel must see it too: not her own bus or the money truck between */ if (d < 60 && sees(g, p, 0.9) && sees(g, p, 0.9, mouth(P), 51, q.body)) { look(g, p, 0.75); return fire(t, 0.5); } if (men.some((s) => s.alive && shows(g, s))) return shoot(t, men, 70); g.input.mouse.right = false; if (P.crouching) tap('KeyC', 0.9); return void walk({ x: p.x + q.left.x * 2.6, y: p.y, z: p.z + q.left.z * 2.6 }, 'gun', d > 60, 3); }
        return shoot(t, men, 70);
      }
      if (/^Get into the money truck/.test(o)) { g.input.mouse.right = false; if (v) return v === truck ? hold() : out(); if (P.crouching) tap('KeyC', 0.9); return void board(t, truck, 'truck'); }
      if (/^Get back into the pickup/.test(o)) return v ? hold() : board(t, mine, 'mine');
      if (/^Take the place behind/.test(o) && v) { const q = { x: truck.position.x - truck.fwd.x * 10.5, z: truck.position.z - truck.fwd.z * 10.5, v: truck }; return void drive(q, 1.5, 6); }
      if (/^(Ride behind|Send the false)/.test(o) && v) { if (/^Send/.test(o) && tap('KeyT', 0.8)) did.order = true; return void tow(t, truck, 12.5, 16); }
      if (/^Take the truck from its crew/.test(o)) { if (v) return out(); return void walk({ x: truck.position.x + truck.left.x * 4, y: truck.position.y, z: truck.position.z + truck.left.z * 4 }, 'crew', true, 1.5); }
      hold();
    },
    's16_truck/away': (t) => {
      const { g, B, hold, drive, out } = t, r = B.run(), P = g.player, truck = r.cars.get('truck'); did.plan = r.data.keep.plan; did.quiet = r.data.keep.quiet; if (!truck) return hold(); if (P.vehicle !== truck) return P.vehicle ? out() : board(t, truck, 'truck');
      did.away = true; bag(t, r); drive({ x: -1300, z: 1626 }, 0, 19);
    },
    's16_truck/vanish': (t) => {
      const { g, B, hold, drive, T } = t, r = B.run(), P = g.player, k = r.data.keep, c = r.data.chase, truck = r.cars.get('truck'); did.end = k.gone; did.bags = k.bags; if (!truck || !c || P.vehicle !== truck) return hold(); bag(t, r);
      /* three times seen in the court: then the river */ if (window.__end === 'loud' || (did.tried ?? 0) > 2) return void drive({ x: -1397, z: 2022 }, 0, 19);
      if (flat(truck.position, { x: -1152, z: 1561 }) < 13) { if (Math.abs(truck.speed) > 1) return hold('KeyS'); hold(); if (c.near(150) && T() - (did.wt ?? 0) > 12) { did.wt = T(); did.tried = (did.tried ?? 0) + 1; } return; }
      drive({ x: -1152, z: 1561 }, 4, 10);
    },
  });
}
export const limit = 1800, half = 'stop', city = 'kabul', losses = 2;
const Q = '&city=kabul', ID = 's16_truck', begun = (t, step, secs = 150) => t.until('the mission runs in Kabul', (s) => { const r = window.__bot?.run?.(); return r && !r.over && __bot.step() === 's16_truck/' + s && !!r.data.world && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1; }, secs, step);
/** For the escort's plan the car yard must stay silent: she takes any order, walks in among them and shoots. */
export const lose = async (t) => {
  await t.open(`qa&mission=${ID}&step=2&plan=escort${Q}`); await begun(t, 'steal');
  await t.ev(() => { const g = __game; setInterval(() => { const r = __bot.run(); if (!r || r.over || +getComputedStyle(document.querySelector('.b-fade')).opacity > 0.1) return; if (document.querySelector('.fan')) return void __bot.tap('KeyE'); if (!r.data.lot) return; if (Math.hypot(g.player.position.x + 1309, g.player.position.z - 772) > 3) g.player.teleport(-1309, 772, 0); g.input.mouse.right = true; g.input.mouse.leftHit = true; }, 700); });
};
export const why = /radio the number/;
const result = (t) => t.ev(() => ({ did: window.__did ?? {}, who: __game.player.who, fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err }));
/** One of the other plans, from the car yard to the end. */
const plan = (name) => async (t) => {
  await t.p.addInitScript((p) => { window.__plan = p; }, name); let n = 0; await t.mission(ID, limit, async () => { if (!n++) await t.autopilot(bots); }, `&step=2&plan=${name}${Q}`);
  const a = await result(t), d = a.did; t.ok('played as Arezu without help', a.who === 'roya' && !a.tele.length && !a.err, JSON.stringify(a)); t.ok(`the plan was ${name}`, d.plan === name, JSON.stringify(d)); t.ok('she drove the money truck away', !!d.away && typeof d.end === 'boolean', JSON.stringify(d));
  if (name === 'deck') t.ok('the escort was beaten on the flyover', !!d.fight && d.shots > 3, JSON.stringify(d));
  if (name === 'escort') { t.ok('the right order, the key taken from behind', !!d.paper && !!d.hold && !!d.key, JSON.stringify(d)); t.ok('the false order stopped the truck without a shot', !!d.order && d.quiet === true, JSON.stringify(d)); }
  t.ok('lost at most twice', a.fails.length <= 2, a.fails.map((f) => f.join(' ')).join(' | '));
};
/** Only the last step: with two pickups behind her to the river, and with nobody behind her into the court. */
const end = (loud) => async (t) => {
  if (loud) await t.p.addInitScript(() => { window.__end = 'loud'; }); let n = 0; await t.mission(ID, 600, async () => { if (!n++) await t.autopilot(bots); }, `&step=5&plan=jam&hunt=${loud ? 2 : 0}${Q}`);
  const a = await result(t), d = a.did; t.ok('without help', !a.tele.length && !a.err, JSON.stringify(a)); t.ok(loud ? 'the loud end at the river, with money lost' : 'the quiet end in the court, with all the money', loud ? d.end === false && d.bags <= 9 : d.end === true && d.bags === 12, JSON.stringify(d));
};
/** After leaving it Kabul is as peaceful as before: no gun, no soldier, no car of theirs, children allowed. */
const calm = async (t) => {
  await t.open(`qa&mission=${ID}&step=3&plan=jam${Q}`); if (!(await begun(t, 'stop'))) return; await t.nap(6);
  t.ok('no child in the street during the job', await t.ev(() => __game.missions.kids === false && !__game.npcs.list.filter((n) => n.child && !n.story).length));
  await t.ev(() => { __game.missions.quit(); }); await t.until('the mission is left', () => (!__bot.run() || __bot.run().over) && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1, 60); await t.nap(4);
  const f = await t.ev(async () => { const g = __game, C = (await import('/src/combat/index.ts')).combat(g); return { guns: C.guns.own.length, men: C.men.size, foes: g.npcs.list.filter((n) => n.foe).length, kids: g.missions.kids, cars: g.vehicles.list.filter((v) => /^(front|back|truck|lorry|bus|relief|hunt)/.test(v.id)).length, sheet: !!document.querySelector('.m16-plan'), marks: [...g.ui.marks.keys()].filter((k) => /^(block|plan|court|river|omid|corner|truck)/.test(k)).length }; });
  t.ok('Kabul is peaceful again', !f.guns && !f.men && !f.foes && f.kids === true && !f.cars && !f.sheet && !f.marks, JSON.stringify(f));
};
export const jobs = { ['deck-' + ID]: plan('deck'), ['escort-' + ID]: plan('escort'), ['loud-' + ID]: end(true), ['quiet-' + ID]: end(false), ['calm-' + ID]: calm };
