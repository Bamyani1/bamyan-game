// How the robot plays the wedding cars, with real keys only. window.__way: 'staff' (default), 'guest' or 'wall' takes that way of the sheet.
export function bots() {
  window.__ch2 ??= {}; if (!window.__trail) { window.__trail = setInterval(() => { const g = window.__game, r = g?.missions?.run, w = r?.data?.world; if (!w?.team || g.time - (window.__tl ?? 0) < 1.5) return; window.__tl = g.time; console.log('LOST TRAIL ' + g.time.toFixed(1) + ' car ' + !!g.player.vehicle + ' ' + [g.player.position.x, g.player.position.z].map((v) => v.toFixed(0)).join(',') + ' ' + w.team.mates.map((s) => [s.id.slice(0, 2), s.deed, s.n.ride?.stage ?? '-', s.spot ? s.spot.x.toFixed(0) + '/' + s.spot.z.toFixed(0) : '-', s.soldier?.resting, s.pos.x.toFixed(1), s.pos.z.toFixed(1)].join(' ')).join(' | ')); (window.__tr ??= []).push(1); }, 200); } const did = (window.__did ??= {}), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), label = (g) => String(g.interact.current?.label ?? ''), world = (B) => B.run()?.data.world, way = () => window.__way ?? 'staff';
  /* the gate: metres along the wall from its northern post, and out to the road */ const S = [1117.6, -1579.5], AL = [0.38, -0.925], OUT = [0.925, 0.38], by = (g, a, o) => { const x = S[0] + AL[0] * a + OUT[0] * o, z = S[1] + AL[1] * a + OUT[1] * o; return { x, z, y: g.world.floorAt(x, z) }; }, out = (p) => (p.x - 1116.1) * OUT[0] + (p.z + 1575.85) * OUT[1];
  const pt = (g, x, z) => ({ x, z, y: g.world.floorAt(x, z) });
  /** At the wheel towards a point: no streets, as in a yard. True once there. */
  const S0 = { t: 0, back: 0 }; const steer = (t, q, max, stop = 2.5) => { const { g, hold, wrap } = t, v = g.player.vehicle, p = v.position, d = flat(p, q); /* against a post: back, then again */ if (g.time < S0.back) { hold('KeyS'); return false; } if (Math.abs(v.speed) > 0.5 || d < stop) S0.t = g.time; else if (g.time - S0.t > 3) { S0.t = g.time + 2; S0.back = g.time + 1.8; } if (d < stop) { hold(Math.abs(v.speed) > 0.8 ? 'KeyS' : ''); return true; } const e = wrap(Math.atan2(q.x - p.x, q.z - p.z) - v.yaw), want = Math.min(max, 1.5 + d * 0.5) * (Math.abs(e) > 0.5 ? 0.5 : 1), k = []; if (Math.abs(e) > 0.04) k.push(e > 0 ? 'KeyA' : 'KeyD'); if (v.speed < want) k.push('KeyW'); else if (v.speed > want + 1.5) k.push('KeyS'); hold(...k); return false; };
  /** On foot through the gate, whichever side she is on. */
  const through = (t, q, run = false) => { const { g, walk } = t, p = g.player.position, o = out(p), off = Math.abs((p.x - 1116.1) * AL[0] + (p.z + 1575.85) * AL[1]); if ((o > 0) === (out(q) > 0)) return void walk(q, 'in', run, 0.5); walk(by(g, -3.95, off < 2.4 ? (o > 0 ? -2.5 : 2.5) : o > 0 ? 3 : -3), 'gate' + (off < 2.4), run, 0.4); };
  Object.assign(window.__ch2, {
    's19_wedding/plan': (t) => { const { g, hold, tap, walk } = t; if (!document.querySelector('.m19-plan')) return hold(); did.sheet = true; const q = g.ui.marks.get('way' + ['staff', 'guest', 'wall'].indexOf(way())); if (!q) return hold(); if (/^Take this way/.test(label(g))) { hold(); return void tap('KeyE', 0.9); } walk(typeof q.pos === 'function' ? q.pos() : q.pos, 'way', false, 0.3); },
    's19_wedding/in': (t) => {
      const { g, B, hold, tap, walk, mount } = t, w = world(B), P = g.player, o = B.obj(), v = P.vehicle, q = B.goal(); if (!w?.team) return hold(); did.way = w.way;
      if (w.way === 'staff') { if (P.carrying || P.load) did.tray = true; return q ? through(t, q) : hold(); }
      if (w.way === 'guest') {
        const own = B.run().cars.get('own'); if (!own) return hold(); if (/^Get into/.test(o)) return v ? hold() : mount(own, 'own'); if (!v) return hold(); did.drove = true;
        if (/^Drive to the gate/.test(o)) { const a = pt(g, 1128, -1562); return void steer(t, did.turned || flat(v.position, a) < 5 ? ((did.turned = true), by(g, -4.6, 7)) : a, 7, 2.5); }
        if (/^Show the card/.test(o)) { hold(Math.abs(v.speed) > 0.5 ? 'KeyS' : ''); if (/^Show the card/.test(label(g))) { did.card = true; tap('KeyE', 1.2); } return; }
        if (/^Park/.test(o)) { if (w.bar.up < 0.9 && out(v.position) > -1) return hold(Math.abs(v.speed) > 0.5 ? 'KeyS' : ''); /* through the middle of the gate, then to the left */ const a = by(g, -4.2, -7); if (flat(v.position, a) < 4) did.inside = true; return void steer(t, did.inside ? pt(g, 1102.5, -1563.4) : out(v.position) > 0.5 ? by(g, -3.95, -0.5) : a, 5, did.inside ? 1.6 : 0.3); }
        if (/^Get out/.test(o)) return t.out(); return hold();
      }
      /* the wall: onto the crates from the lane, then up and over */ if (P.position.z < -1558.9 && P.position.y < g.world.floorAt(1093.8, -1561.3) + 0.6) { did.over = true; return q ? void walk(q, 'land', false, 0.6) : hold(); }
      const c = pt(g, 1093.8, -1555.2); const d = flat(P.position, c); if (!did.at && d > 0.5) return void walk(c, 'crates', d > 3, 0.3); if (!did.at) { did.at = true; did.since = g.time; } /* beside the crates: back, then again */ if (g.time - did.since > 8) did.at = false; P.camera.yaw = Math.PI; hold('KeyW'); tap('Space', 0.8);
    },
    's19_wedding/keys': (t) => {
      const { g, B, hold, tap, walk } = t, w = world(B), P = g.player, k = B.run().data.keep; if (!w?.team) return hold(); did.why = w.why; { const s = w.team.mates[3]; did.locks = [s.deed, +s.pos.x.toFixed(1), +s.pos.z.toFixed(1)]; } did.keys = k.keys; did.ready = w.keyed.filter((q, i) => q || w.opened[i] >= 1).length;
      if (w.way === 'wall') { if (!P.crouching) tap('KeyC', 0.9); return hold(); }
      /* only while the tea is poured, and away from the board before they look up again */ const ph = w.gazeT % 23, free = w.gaze !== 'watch' && (w.gaze !== 'pour' || (ph > 16.5 && ph < 21.4)), take = by(g, 2.1, -3.8), /* out of reach of board and cars: nobody minds a guest there */ away = by(g, -5, -2.2);
      if (k.keys >= 5 || window.__keys === k.keys) return void (flat(P.position, away) > 1 ? walk(away, 'away', false, 0.6) : hold());
      if (!free && w.way === 'guest') return void (flat(P.position, away) > 1 ? walk(away, 'away', true, 0.6) : hold());
      if (flat(P.position, take) > 0.7) return void walk(take, 'board', w.way === 'guest', 0.4); hold(); if (free && /^Take a key/.test(label(g))) tap('KeyE', 0.95);
    },
    's19_wedding/fire': (t) => {
      const { g, B, hold, tap, mount } = t, w = world(B), P = g.player, c = w?.cars[0], o = B.obj(); if (!c) return hold(); did.show = true; did.why = w.why; if (P.crouching) return void tap('KeyC', 0.9);
      if (P.vehicle !== c) { if (c.locked) return hold(); return void mount(c, 'first'); } did.sat = true; hold();
      if (/^Start the engines/.test(label(g)) && (window.__loud || w.bang < 0.9)) { did.start = w.bang; tap('KeyE', 1.5); }
    },
    's19_wedding/gate': (t) => {
      const { g, B, hold, tap } = t, w = world(B), v = g.player.vehicle; if (!v || !w) return hold(); did.crew = w.manned.filter(Boolean).length; const b = w.bar, open = b.broken || b.up > 0.9;
      if (!open && !w.loud && w.way !== 'wall') { hold(); if (/^Show the paper/.test(label(g))) { did.paper = true; tap('KeyE', 1.2); } return; } if (!open && b.want >= 1) return hold();
      if (!open) did.ram = true; steer(t, by(g, -3.95, 30), open ? 7 : 9, 1);
    },
    's19_wedding/run': (t) => {
      const { g, B, hold, drive } = t, w = world(B), v = g.player.vehicle, o = B.obj(), q = B.goal(); if (!v || !w) return hold(); did.loud = !!w.loud; did.hunters = Math.max(did.hunters ?? 0, w.hunters?.cars.length ?? 0); did.rid = w.rid; did.left = w.convoy?.cars.filter((d) => !d.out || d.mine).length;
      if (/^Drive into the yard/.test(o)) { /* from the side road in one bow through the gate: first to where the bow begins */ const p = v.position, west = p.x < -463, a = pt(g, west ? -471.5 : -454.5, 1465); if (!did.lined && flat(p, a) < 3.5) did.lined = true; /* still in the streets round the corner: along them */ if (!did.lined && flat(p, a) > 15) return void drive(a, 0, 9); return void steer(t, did.lined || Math.abs(p.x + 463) < 2.5 ? pt(g, -463, 1451) : a, 4.5, 1.5); }
      if (/^Lose/.test(o)) return void drive(pt(g, -1170, 587), 0, 22); if (!q) return hold(); drive(q, 0, 21);
    },
  });
}
export const limit = 1500, half = 'keys', city = 'kabul', losses = 1;
const Q = '&city=kabul', ID = 's19_wedding', begun = (t, step = 'plan', secs = 150) => t.until('the mission runs in Kabul', (s) => { const r = window.__bot?.run?.(); return r && !r.over && __bot.step() === 's19_wedding/' + s && !!r.data.world && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1; }, secs, step);
const facts = (t) => t.ev(() => ({ did: window.__did, who: __game.player.who, fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err, keep: __bot.run()?.data.keep ?? window.__keep }));
const play = async (t, way, more = () => {}) => { await t.p.addInitScript((w) => { Object.assign(window, w); }, way); let n = 0; await t.mission(ID, limit, async () => { if (!n++) await t.autopilot(bots); await t.ev(() => { const k = __bot.run()?.data.keep; if (k) window.__keep = { ...k }; }); await more(); }, Q); return facts(t); };
/** As a guest: her own car through the gate by the forged card, three keys lifted between two looks, the others opened by Sohrab, and out by the card again. */
const guest = async (t) => {
  const a = await play(t, { __way: 'guest', __keys: 3 }), d = a.did ?? {}, k = a.keep ?? {};
  t.ok('played as Arezu without help', a.who === 'roya' && !a.tele.length && !a.err, JSON.stringify(a)); t.ok('came in at her own wheel, by the card', d.way === 'guest' && d.drove && d.card, JSON.stringify(d)); t.ok('three keys lifted, five cars ready', d.keys === 3 && d.ready === 5, JSON.stringify(d));
  t.ok('engines started under a bang, out by the paper', d.start < 1.7 && d.paper && !d.ram && !k.loud, JSON.stringify({ d, k })); t.ok('never lost', !a.fails.length, a.fails.map((f) => f.join(' ')).join(' | '));
};
/** Over the wall: no key, Sohrab opens all five, the bar is rammed, and three gun pickups come at once. */
const wall = async (t) => {
  const a = await play(t, { __way: 'wall' }), d = a.did ?? {}, k = a.keep ?? {};
  t.ok('played as Arezu without help', a.who === 'roya' && !a.tele.length && !a.err, JSON.stringify(a)); t.ok('over the wall by the crates', d.way === 'wall' && d.over, JSON.stringify(d)); t.ok('no key, and yet cars ready', d.keys === 0 && d.ready >= 3, JSON.stringify(d));
  t.ok('the bar rammed, and they know', d.ram && k.loud, JSON.stringify({ d, k })); t.ok('three gun pickups came after them', d.hunters === 3 && d.rid === 3, JSON.stringify(d)); t.ok('lost at most once', a.fails.length <= 1, a.fails.map((f) => f.join(' ')).join(' | '));
};
/** Free play stays peaceful: while it runs no child is in the street, and after it is left there is no gun, no soldier, no bar, no black car. */
const calm = async (t) => {
  await t.open(`qa&mission=${ID}&step=2${Q}`); if (!(await begun(t, 'keys'))) return; await t.nap(6);
  const k = await t.ev(() => { const g = __game; return { kids: g.missions.kids, children: g.npcs.list.filter((n) => n.child && !n.story).length, cars: g.vehicles.list.filter((v) => /^chief/.test(v.id)).length, men: g.npcs.list.filter((n) => n.foe).length }; }); t.ok('five cars and three men stand there, no child in the street', k.kids === false && !k.children && k.cars === 5 && k.men === 3, JSON.stringify(k));
  await t.ev(() => { __game.missions.quit(); }); await t.until('the mission is left', () => (!__bot.run() || __bot.run().over) && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1, 60); await t.nap(4);
  const f = await t.ev(async () => { const g = __game, P = g.player, C = (await import('/src/combat/index.ts')).combat(g), H = (await import('/src/city/index.ts')).here; return { guns: C.guns.own.length, men: C.men.size, foes: g.npcs.list.filter((n) => n.foe).length, kids: g.missions.kids, off: Math.round(Math.hypot(P.position.x - H.start.x, P.position.z - H.start.z)), city: H.id, sheet: !!document.querySelector('.m19-plan'), cars: g.vehicles.list.filter((v) => /^(chief|own|h\d)/.test(v.id)).length, marks: [...g.ui.marks.keys()].filter((q) => /^(way|board|first)/.test(q)).length }; });
  t.ok('Kabul is peaceful again: no gun, no soldier, no black car, children allowed', f.city === 'kabul' && !f.guns && !f.men && !f.foes && f.kids === true && !f.sheet && !f.cars && !f.marks, JSON.stringify(f)); t.ok("at the city's own place", f.off < 8, f.off + ' m');
};
export const jobs = { ['guest-' + ID]: guest, ['wall-' + ID]: wall, ['calm-' + ID]: calm };
/** Her own car burns out on the run. */
export const lose = async (t) => { await t.open(`qa&mission=${ID}&step=5${Q}`); await begun(t, 'run'); await t.nap(2); await t.ev(() => { __bot.run().data.world.cars[0].damage(1e5); }); };
export const why = /burnt out/;
