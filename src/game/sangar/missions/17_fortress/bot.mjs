// How the robot plays the fortress job, with real keys only. window.__way: 'wall' or 'tanker' takes that way in, else the tunnel.
export function bots() {
  window.__ch2 ??= {}; const did = (window.__did ??= {}), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), label = (g) => String(g.interact.current?.label ?? ''), world = (B) => B.run()?.data.world, key = (g, on, end) => { key.end = end; if (!!key.on !== on) { key.on = on; g.input.sim('KeyE', on); } }; /* while she digs nobody asks the robot, so the key watches itself */ setInterval(() => { if (key.on && key.end?.()) key(window.__game, false); }, 25);
  const look = (g, p, up = 1.15) => { const c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z; g.player.camera.yaw = Math.atan2(dx, dz); g.player.camera.pitch = Math.atan2(p.y + up - c.y, Math.hypot(dx, dz)); };
  const sees = (g, p, up = 1.15, from = g.camera.position) => { const c = from.clone(), d = c.clone().set(p.x, p.y + up, p.z).sub(c), l = d.length(); return !g.physics.raycast(c, d.divideScalar(l), l - 0.1); };
  /** What shows of a man, chest before head; 0 when something stands between. */
  const shows = (g, s) => { const P = g.player, mouth = P.position.clone(); mouth.y += P.crouching ? 0.95 : 1.4; for (const part of ['chest', 'eyes']) { const up = s[part](mouth.clone()).y - s.position.y; if (sees(g, s.position, up) && sees(g, s.position, up, mouth)) return up; } return 0; };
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
  /** Her last rounds are gone: she picks up a gun of the fallen, there is always something left in it. False when she has enough or none lies near. */
  const more = (t) => {
    const { g, hold, tap, walk, T } = t, P = g.player, A = P.arms; if (!A || A.own.reduce((n, w) => n + w.rounds + w.spare, 0) > 2) return false; if (more.key && T() - more.t > 15) { (more.no ??= new Set()).add(more.key); more.key = ''; }
    const far = (q) => flat(q.m.o.position, P.position), q = A.war.drops.list.filter((d) => d.rounds > 0 && !more.no?.has(d.key) && far(d) < 45 && Math.abs(d.m.o.position.y - P.position.y) < 5).sort((a, b) => far(a) - far(b))[0]; if (!q) return false; if (more.key !== q.key) { more.key = q.key; more.t = T(); }
    g.input.mouse.right = false; if (/^Pick up/.test(label(g))) { hold(); tap('KeyE', 0.9); return true; } if (P.crouching) tap('KeyC', 0.9); walk({ x: q.m.o.position.x, y: P.position.y, z: q.m.o.position.z }, q.key, far(q) > 5, 0.3); return true;
  };
  /** From where she stands if she sees one, else nearer. `stay`: she does not go further from this place than so many metres. */
  const shoot = (t, men, far = 60, stay = null) => {
    if (cover(t, men) || more(t) || self(t)) return; const { g, hold, tap, walk, T } = t, P = g.player, l = men.filter((s) => s.alive).sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position)), s = l.find((q) => flat(q.position, P.position) < far && shows(g, q));
    if (!s) { g.input.mouse.right = false; if (!l.length) return hold(); if (P.crouching) tap('KeyC', 0.9); if (stay && flat(l[0].position, stay) > stay.r) return flat(P.position, stay) > 4 ? void walk(stay, 'stay', true, 1.5) : hold(); return void walk(l[0].position, 'foe', flat(l[0].position, P.position) > 70, 0.9); }
    /* something takes her bullets: after 14 s without a hit she goes nearer for a while */ if (shoot.n !== l.length) { shoot.n = l.length; shoot.since = T(); } if (!stay && T() - shoot.since > 14) { if (T() - shoot.since > 18) shoot.since = T(); g.input.mouse.right = false; if (P.crouching) tap('KeyC', 0.9); return void walk(s.position, 'other', false, 2); }
    if (!P.crouching && flat(s.position, P.position) > 12) tap('KeyC', 0.9); look(g, s.position, shows(g, s)); fire(t);
  };
  const E = (t, re) => { if (!re.test(label(t.g))) return false; t.hold(); t.tap('KeyE', 0.9); return true; };
  const low = (t, on) => { if (t.g.player.crouching !== on) t.tap('KeyC', 0.9); };
  /** A man who stands alone: round him in a bow, low, to his back, and the key. If he has made her out, the rifle. */
  const behind = (t, s) => {
    const { g, walk, hold } = t, P = g.player, n = s.person, p = n.position; if (!s.alive) return false; if (E(t, /^Knock/)) { did.knock = (did.knock ?? 0) + 1; return true; }
    if (P.state !== 'foot') { hold(); return true; } if ((behind.t ??= g.time) < g.time - 90 || t.B.run()?.data.found?.()) { shoot(t, [s]); return true; }
    const bx = p.x - Math.sin(n.yaw) * 6, bz = p.z - Math.cos(n.yaw) * 6, back = Math.sin(n.yaw) * (P.position.x - p.x) + Math.cos(n.yaw) * (P.position.z - p.z) < -1.5, d = flat(P.position, p);
    if (!back) { const side = (P.position.x - p.x) * Math.cos(n.yaw) - (P.position.z - p.z) * Math.sin(n.yaw) > 0 ? 1 : -1, q = { x: bx + Math.cos(n.yaw) * side * 14, y: p.y, z: bz - Math.sin(n.yaw) * side * 14 }; low(t, d < 30); walk(flat(P.position, q) > 3 ? q : { x: bx, y: p.y, z: bz }, 'round', d > 30, 0.5); return true; }
    low(t, true); walk({ x: p.x - Math.sin(n.yaw) * 0.5, y: p.y, z: p.z - Math.cos(n.yaw) * 0.5 }, 'back', false, 0.25); return true;
  };
  /** The lights and the men leave this stretch open, for somebody who creeps. */
  const open = (b, a, q) => b.lights.list.every((h) => h.now(a, q)) && b.squad.men.every((m) => m.free(a, q));
  /** What she does in the yard, one after the other: a cable to cut, a place to creep to, a man to take from behind. */
  const LEGS = { tunnel: [['wire', 'light_west'], [5476, 1946], [5498, 1936], [5503, 1934.5], ['man', 0]], tanker: [['man', 3], [5497, 1947], [5503, 1934.5], ['man', 0]], wall: [['man', 1], ['man', 2], [5471, 1950], [5478, 1946.5], [5498, 1936], [5503, 1934.5], ['man', 0]] };
  /** After a man on his round: she waits until he looks elsewhere for long enough, then creeps to his back. */
  const take = (t, man) => {
    const { g, hold, walk } = t, P = g.player, n = man.n, p = man.pos, me = { x: P.position.x, z: P.position.z }; low(t, true); if (E(t, /^Knock/)) return; const r = man.round, q = r[man.i] ?? r[0], o = r[(man.i + 1) % r.length] ?? q, l = flat(q, o) || 1, back = { x: q.x - ((q.x - o.x) / l) * 1.1, z: q.z - ((q.z - o.z) / l) * 1.1 };
    if (did.creep !== man && man.free(me, back)) { did.creep = man; did.crept = g.time; } if (did.creep !== man) { if ((did.lurk ??= g.time) < g.time - 150) did.creep = man; return hold(); }
    walk({ x: p.x - Math.sin(n.yaw) * 0.4, y: p.y, z: p.z - Math.cos(n.yaw) * 0.4 }, 'man', false, 0.25);
  };
  const goal = (t) => { const q = t.B.goal(); if (!q) return t.hold(); t.walk(q, 'goal', flat(q, t.g.player.position) > 6, 0.5); };
  Object.assign(window.__ch2, {
    's17_fortress/plan': (t) => { const { g, hold, walk } = t; if (!document.querySelector('.m17-plan')) return hold(); did.sheet = true; const i = { wall: 1, tanker: 2 }[window.__way] ?? 0, q = g.ui.marks.get('way' + i); if (!q) return hold(); if (E(t, new RegExp('^Take way ' + (i + 1)))) return; walk(typeof q.pos === 'function' ? q.pos() : q.pos, 'way', false, 0.3); },
    's17_fortress/fetch': (t) => { const { g, B } = t, r = B.run(), s = r.data.lone; did.plan = r.data.keep.plan; p = g.player.position; g.input.mouse.right = false; /* a house stands between the start and the hut: round its south end */ if (did.plan === 'tunnel' && s?.alive && p.x < 5395.5) return void t.walk(p.z < 1885.5 ? { x: 5385.5, y: p.y, z: 1887 } : { x: 5398, y: p.y, z: 1887 }, 'round the house', true, 0.5); if (s?.alive && behind(t, s)) return; low(t, false); if (E(t, /^(Take the picks|Go down|Get into the tank)/)) return; goal(t); },
    's17_fortress/in': (t) => {
      const { g, B, hold } = t, D = B.run().data, ears = D.ears, F = D.face; if (D.keep.plan !== 'tunnel') return false; if (!key.on && E(t, /^Climb up/)) return; if (!F || !ears || F.through || !/^Dig/.test(B.obj())) { key(g, false); return goal(t); }
      const p = F.point(0.1, 0, F.front - 1.25), quiet = () => F.through || !ears.safe || ears.left < 0.95; if (flat(g.player.position, p) > 0.8 && !key.on) { key(g, false); return void t.walk(p, 'dig', false, 0.3); } did.dig = true; hold(); key(g, !quiet(), quiet);
    },
    's17_fortress/yard': (t) => {
      const { g, B, hold, walk } = t, r = B.run(), w = world(B), b = w?.base, P = g.player; if (!b) return hold(); const k = r.data.keep, men = b.squad.men.map((q) => q.s); if (did.base !== b) { /* a new try */ did.base = b; did.leg = 0; did.go = false; did.creep = null; did.lurk = did.wait = undefined; did.track = false; }
      if (b.loud) { did.seen = true; return shoot(t, men); } g.input.mouse.right = false; did.quiet = b.squad.quiet;
      if (k.plan === 'wall' && !did.track) { const q = B.goal(); if (q && flat(q, P.position) > 12 && /track/.test(B.obj())) return void walk(q, 'track', true, 2); did.track = true; }
      const L = LEGS[k.plan] ?? LEGS.tunnel, i = (did.leg ??= 0), it = L[i], next = () => { did.leg = i + 1; did.go = false; did.creep = null; did.lurk = did.wait = undefined; hold(); };
      if (!it) { low(t, false); return goal(t); }
      if (it[0] === 'wire') { const h = b.lights.list.find((q) => q.p.id === it[1]); if (!h || h.cut) { did.cut = !!h?.cut; return next(); } if (E(t, /cable/i)) return; low(t, true); return void walk(h.wire, 'wire', false, 0.5); }
      if (it[0] === 'man') { const man = b.squad.men.find((q) => q.no === it[1]); if (!man || man.down) return next(); return take(t, man); }
      const a = { x: P.position.x, z: P.position.z }, q = { x: it[0], y: P.position.y, z: it[1] }; low(t, true); if (flat(a, q) < 1.2) return next();
      if (!did.go && !open(b, a, q) && (did.wait ??= g.time) > g.time - 60) return hold(); did.go = true; walk(q, 'leg' + i, false, 0.6);
    },
    's17_fortress/load': (t) => {
      const { g, B, hold, mount } = t, w = world(B), b = w?.base, P = g.player; if (!b) return hold(); const men = b.squad.men.map((q) => q.s), t1 = w.trucks[0]; did.crates = B.run().data.keep.carried;
      if (/^Get into/.test(B.obj())) { g.input.mouse.right = false; low(t, false); return P.vehicle ? hold() : mount(t1, 'truck'); }
      if (b.loud && men.some((s) => s.alive)) { did.held = true; return shoot(t, men, 60, { x: t1.position.x, y: t1.position.y, z: t1.position.z + 4, r: 45 }); }
      g.input.mouse.right = false; low(t, false); if (E(t, /^(Pick up a crate|Put the crate)/)) return; /* the goal is the truck's own middle: who pushes against it for 22 s is set down inside it */ if (/^Keep them off/.test(B.obj())) return hold(); goal(t);
    },
    's17_fortress/gate': (t) => { const { g, drive, hold } = t, v = g.player.vehicle; if (!v) return hold(); const p = v.position; did.gate = true; const turn = p.x < 5540 && p.z < 1948; drive(turn ? { x: 5541, z: 1954 } : { x: 5600, z: 1955 }, 0, turn ? 6 : 12); },
    's17_fortress/run': (t) => {
      const { g, B, drive, out, hold } = t, w = world(B), v = g.player.vehicle, k = B.run().data.keep; did.two = k.two; if (w?.hunt) did.hunt = true; if (w?.shook) did.shook = true;
      if (/^Stop the gun/.test(B.obj())) { if (v) return out(); const l = w.hunt.cars.filter((d) => d.gun && !d.gun.fate && d.gun.mode !== 'done'), c = l[0]?.car; if (!c) return hold(); if (self(t)) return; if (!sees(g, c.position, 1.2)) { g.input.mouse.right = false; return void t.walk(c.position, 'pickup', true, 3); } look(g, c.position, 0.8); return fire(t, 0.5); }
      if (!v) return /^Get back/.test(B.obj()) ? t.mount(w.trucks[0], 'truck') : hold(); const q = B.goal(), p = v.position; if (!q) return hold();
      /* a house stands at the very edge of the track down the hill: past it on the far side, slowly, by hand */ if (p.x > 5600 && p.z > 1800 && p.z < 1868) { const e = t.wrap(Math.atan2(5633.2 - p.x, -12) - v.yaw), k = []; if (Math.abs(e) > 0.05) k.push(e > 0 ? 'KeyA' : 'KeyD'); if (v.speed < 6) k.push('KeyW'); return hold(...k); }
      drive(q, 7, 15);
    },
    's17_fortress/mandawi': () => false,
    's17_fortress/shore': (t) => { t.g.input.mouse.right = false; if (E(t, /^Set it off/)) { did.fire = true; return; } goal(t); },
  });
}
export const limit = 2400, half = 'load', city = 'kabul', losses = 1;
const Q = '&city=kabul', ID = 's17_fortress', begun = (t, step, secs = 150) => t.until('the mission runs in Kabul', (s) => { const r = window.__bot?.run?.(); return r && !r.over && __bot.step() === 's17_fortress/' + s && !!r.data.world?.base && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1; }, secs, step);
/** She stands up in the open before the men of the gate, and her friends hold their fire. */
export const lose = async (t) => { await t.open(`qa&mission=${ID}&step=3${Q}`); await begun(t, 'yard'); await t.ev(() => { const g = __game; setInterval(() => { const w = __bot.run()?.data.world; if (w) { w.team.fire = 'hold'; for (const q of w.team.mates) if (q.deed !== 'stay') q.order('stay'); } }, 150); g.player.teleport(5543, 1955, 1.57); g.input.mouse.leftHit = true; }); };
export const why = /badly hurt/;
/** Another way in, played to the end. */
const way = (name) => async (t) => {
  await t.p.addInitScript((w) => { window.__way = w; }, name); let n = 0; await t.mission(ID, limit, async () => { if (!n++) await t.autopilot(bots); }, Q);
  const a = await t.ev(() => ({ did: Object.fromEntries(Object.entries(window.__did).filter(([, v]) => typeof v !== 'object')), who: __game.player.who, fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err })), d = a.did ?? {};
  t.ok('played as Arezu without help', a.who === 'roya' && !a.tele.length && !a.err, JSON.stringify(a)); t.ok('the way was taken', d.plan === name, JSON.stringify(d)); t.ok('four crates carried, the charge set off', d.crates === 4 && d.fire, JSON.stringify(d)); t.ok('lost at most twice', a.fails.length <= 2, a.fails.map((f) => f.join(' ')).join(' | '));
  console.log('   how it went', JSON.stringify(d));
};
/** After it Kabul is as peaceful as before: no soldier, no truck of the fort, no light. */
const calm = async (t) => {
  await t.open(`qa&mission=${ID}&step=3${Q}`); if (!(await begun(t, 'yard'))) return; await t.nap(5);
  const k = await t.ev(() => { const g = __game; return { foes: g.npcs.list.filter((n) => n.foe || /^guard/.test(n.id)).length, cars: g.vehicles.list.filter((v) => /^(fort|light_)/.test(v.id)).length }; }); t.ok('the fort is theirs during the job', k.foes >= 7 && k.cars === 4, JSON.stringify(k));
  await t.ev(() => { __game.missions.quit(); }); await t.until('the mission is left', () => !__bot.run() || __bot.run().over, 60); await t.nap(6);
  const a = await t.ev(() => { const g = __game; return { foes: g.npcs.list.filter((n) => n.foe || /^guard/.test(n.id)).length, cars: g.vehicles.list.filter((v) => /^(fort|light_|tanker)/.test(v.id)).length, guns: g.player.arms?.own?.length ?? 0 }; }); t.ok('after it nothing of the job is left in Kabul', !a.foes && !a.cars && !a.guns, JSON.stringify(a));
};
export const jobs = { ['wall-' + ID]: way('wall'), ['tanker-' + ID]: way('tanker'), ['calm-' + ID]: calm };
