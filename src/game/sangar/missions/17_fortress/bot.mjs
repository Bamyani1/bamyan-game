// How the robot plays the fortress job, with real keys only. window.__way: 'wall' or 'tanker' takes that way in, else the tunnel.
export function bots() {
  window.__ch2 ??= {}; const did = (window.__did ??= {}), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), label = (g) => String(g.interact.current?.label ?? ''), world = (B) => B.run()?.data.world;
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
  /** From where she stands if she sees one, else nearer. `stay`: she does not go further from this place than so many metres. */
  const shoot = (t, men, far = 60, stay = null) => {
    if (cover(t, men) || self(t)) return; const { g, hold, tap, walk } = t, P = g.player, l = men.filter((s) => s.alive).sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position)), s = l.find((q) => flat(q.position, P.position) < far && shows(g, q));
    if (!s) { g.input.mouse.right = false; if (!l.length) return hold(); if (P.crouching) tap('KeyC', 0.9); if (stay && flat(l[0].position, stay) > stay.r) return flat(P.position, stay) > 4 ? void walk(stay, 'stay', true, 1.5) : hold(); return void walk(l[0].position, 'foe', flat(l[0].position, P.position) > 70, 0.9); }
    if (!P.crouching && flat(s.position, P.position) > 12) tap('KeyC', 0.9); look(g, s.position, shows(g, s)); fire(t);
  };
  const E = (t, re) => { if (!re.test(label(t.g))) return false; t.hold(); t.tap('KeyE', 0.9); return true; };
  const low = (t, on) => { if (t.g.player.crouching !== on) t.tap('KeyC', 0.9); };
  /** A man who stands alone: round him in a bow, low, to his back, and the key. If he has made her out, the rifle. */
  const behind = (t, s) => {
    const { g, walk, hold } = t, P = g.player, n = s.person, p = n.position; if (!s.alive) return false; if (E(t, /^Knock/)) { did.knock = (did.knock ?? 0) + 1; return true; }
    if (P.state !== 'foot') { hold(); return true; } if ((behind.t ??= g.time) < g.time - 90 || s.mind?.awake) { shoot(t, [s]); return true; }
    const bx = p.x - Math.sin(n.yaw) * 6, bz = p.z - Math.cos(n.yaw) * 6, back = Math.sin(n.yaw) * (P.position.x - p.x) + Math.cos(n.yaw) * (P.position.z - p.z) < -1.5, d = flat(P.position, p);
    if (!back) { const side = (P.position.x - p.x) * Math.cos(n.yaw) - (P.position.z - p.z) * Math.sin(n.yaw) > 0 ? 1 : -1, q = { x: bx + Math.cos(n.yaw) * side * 14, y: p.y, z: bz - Math.sin(n.yaw) * side * 14 }; low(t, d < 30); walk(flat(P.position, q) > 3 ? q : { x: bx, y: p.y, z: bz }, 'round', d > 30, 0.5); return true; }
    low(t, true); walk({ x: p.x - Math.sin(n.yaw) * 0.5, y: p.y, z: p.z - Math.cos(n.yaw) * 0.5 }, 'back', false, 0.25); return true;
  };
  /** The lights and the men leave this stretch open, for somebody who creeps. */
  const open = (b, a, q) => b.lights.list.every((h) => h.now(a, q)) && b.squad.men.every((m) => m.free(a, q));
  const LEGS = { tunnel: [[5462, 1952], [5478, 1950], [5496, 1938], [5506, 1930]], tanker: [[5503, 1977.5], [5500, 1962], [5497, 1946], [5504, 1932]], wall: [[5440, 1989], [5463, 1975], [5478, 1948], [5496, 1938], [5506, 1930]] };
  const goal = (t) => { const q = t.B.goal(); if (!q) return t.hold(); t.walk(q, 'goal', flat(q, t.g.player.position) > 6, 0.5); };
  Object.assign(window.__ch2, {
    's17_fortress/plan': (t) => { const { g, hold, walk } = t; if (!document.querySelector('.m17-plan')) return hold(); did.sheet = true; const i = { wall: 1, tanker: 2 }[window.__way] ?? 0, q = g.ui.marks.get('way' + i); if (!q) return hold(); if (E(t, /^Take this way/)) return; walk(typeof q.pos === 'function' ? q.pos() : q.pos, 'way', false, 0.3); },
    's17_fortress/fetch': (t) => { const { g, B } = t, r = B.run(), s = r.data.lone; did.plan = r.data.keep.plan; g.input.mouse.right = false; if (s?.alive && behind(t, s)) return; low(t, false); if (E(t, /^(Take the picks|Go down|Get into the tank)/)) return; goal(t); },
    's17_fortress/in': (t) => {
      const { g, B, hold } = t, r = B.run(), ears = r.data.ears, q = B.goal(); if (r.data.keep.plan !== 'tunnel') return false; if (E(t, /^Climb up/)) return; if (!q) return hold();
      if (/^Dig/.test(label(g)) || g.player.state !== 'foot') { did.dig = true; return ears.safe && ears.left > 1.4 ? hold('KeyE') : hold(); } if (flat(q, g.player.position) > 1.6) return void t.walk(q, 'face', false, 0.4); hold();
    },
    's17_fortress/yard': (t) => {
      const { g, B, hold, walk } = t, r = B.run(), w = world(B), b = w?.base, P = g.player; if (!b) return hold(); const k = r.data.keep, men = b.squad.men.map((q) => q.s);
      if (b.loud) { did.seen = true; return shoot(t, men); } g.input.mouse.right = false; did.quiet = b.squad.quiet;
      if (k.plan === 'wall' && !did.track) { const q = B.goal(); if (q && flat(q, P.position) > 12 && /track/.test(B.obj())) return void walk(q, 'track', true, 2); did.track = true; }
      const L = LEGS[k.plan] ?? LEGS.tunnel, i = (did.leg ??= 0), man = b.squad.men.find((q) => q.no === 0);
      if (i >= L.length) { /* the man at the store: after him while he walks away, else wait low */ if (man && !man.down) { if (E(t, /^Knock/)) return; const n = man.n, p = man.pos, away = Math.sin(n.yaw) * (P.position.x - p.x) + Math.cos(n.yaw) * (P.position.z - p.z) < -0.5; low(t, true); if (away || flat(P.position, p) > 19) return void walk({ x: p.x - Math.sin(n.yaw) * 0.4, y: p.y, z: p.z - Math.cos(n.yaw) * 0.4 }, 'man', false, 0.25); return hold(); } low(t, false); return goal(t); }
      const a = { x: P.position.x, z: P.position.z }, q = { x: L[i][0], y: P.position.y, z: L[i][1] }; low(t, true); if (flat(a, q) < 1.2) { did.leg = i + 1; did.go = false; return hold(); }
      if (!did.go && !open(b, a, q) && (did.wait ??= g.time) > g.time - 45) return hold(); did.go = true; did.wait = undefined; walk(q, 'leg' + i, false, 0.6);
    },
    's17_fortress/load': (t) => {
      const { g, B, hold, mount } = t, w = world(B), b = w?.base, P = g.player; if (!b) return hold(); const men = b.squad.men.map((q) => q.s), t1 = w.trucks[0]; did.crates = B.run().data.keep.carried;
      if (/^Get into/.test(B.obj())) { g.input.mouse.right = false; low(t, false); return P.vehicle ? hold() : mount(t1, 'truck'); }
      if (b.loud && men.some((s) => s.alive)) { did.held = true; return shoot(t, men, 60, { x: t1.position.x, y: t1.position.y, z: t1.position.z + 4, r: 45 }); }
      g.input.mouse.right = false; low(t, false); if (E(t, /^(Pick up a crate|Put the crate)/)) return; goal(t);
    },
    's17_fortress/gate': (t) => { const { g, drive, hold } = t, v = g.player.vehicle; if (!v) return hold(); const p = v.position; did.gate = true; drive(p.x < 5540 && p.z < 1948 ? { x: 5543, z: 1955.5 } : { x: 5600, z: 1955 }, 0, 12); },
    's17_fortress/run': (t) => {
      const { g, B, drive, out, hold } = t, w = world(B), v = g.player.vehicle, k = B.run().data.keep; did.two = k.two; if (w?.hunt) did.hunt = true; if (w?.shook) did.shook = true;
      if (/^Clear/.test(B.obj())) { if (v) return out(); const l = w.hunt.cars.filter((d) => d.gun && !d.gun.fate), c = l[0]?.car; if (!c) return hold(); if (self(t)) return; look(g, c.position, 0.8); return fire(t, 0.5); }
      if (!v) return /^Get back/.test(B.obj()) ? t.mount(w.trucks[0], 'truck') : hold(); const q = B.goal(); if (!q) return hold(); drive(q, 7, 15);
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
  const a = await t.ev(() => ({ did: window.__did, who: __game.player.who, fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err })), d = a.did ?? {};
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
