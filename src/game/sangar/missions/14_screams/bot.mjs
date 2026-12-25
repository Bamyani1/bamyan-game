// How the robot plays City of Screams, with real keys only. An entry that returns false leaves the moment to the autopilot, which walks to the marker.
export function bots() {
  window.__ch2 ??= {}; void import('/src/combat/index.ts').then((q) => { window.__war = q.combat(window.__game); }); const label = (g) => String([g.interact.current?.label ?? ''].flat()[0]), at = (m) => (typeof m.pos === 'function' ? m.pos() : m.pos), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), S = (B) => B.run()?.data.storm;
  const press = ({ g, hold, tap }, re, every = 0.8) => { if (!re.test(label(g))) return false; g.input.mouse.right = g.input.mouse.left = false; hold(); tap('KeyE', every); return true; };
  /** The first of the two glasses, or the second one with `__way`. */
  const choose = (t) => { if (press(t, /^Choose this/)) return; const m = t.g.ui.marks.get('take' + (window.__way ?? 0)); if (!m) return t.hold(); const p = at(m); t.walk({ x: p.x, y: t.g.player.position.y, z: p.z }, 'take', false, 0.45); };
  /** Round the last corner of the tunnel, then to the ladder. */
  const tunnel = (t) => { const p = t.g.player.position; if (press(t, /^Climb up/)) return; if (p.x < 835.2) return void t.walk({ x: 836, y: p.y, z: 316 }, 'corner', false, 0.4); return false; };
  /** Along points on the ground, beginning with the one that lies ahead. */
  const FOOT = [[832, 330], [804, 322], [752, 372], [700, 424], [692, 450], [690, 520], [690, 576], [700, 588], [700, 630], [724, 654]]; let run = null, i = 0;
  const foot = (t) => { const { g, B, walk } = t, p = g.player.position; if (run !== B.run()) { run = B.run(); i = 0; let best = 1e9; FOOT.forEach((q, k) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < best) { best = d; i = k; } }); } while (i < FOOT.length - 1 && Math.hypot(FOOT[i][0] - p.x, FOOT[i][1] - p.z) < 3.5) i++; const q = FOOT[i]; walk({ x: q[0], y: g.world.floorAt(q[0], q[1]), z: q[1] }, 'foot' + i, true, 0.5); };
  /** Looks at something and pulls the trigger in short bursts. */
  const fire = (t, q, y) => { const { g, T } = t, P = g.player, o = g.camera.position, m = g.input.mouse; P.camera.yaw = Math.atan2(q.x - o.x, q.z - o.z); P.camera.pitch = Math.atan2(y - o.y, Math.hypot(q.x - o.x, q.z - o.z)); m.right = true; m.left = T() % 0.9 < 0.45; };
  const calm = (g) => { g.input.mouse.right = g.input.mouse.left = false; };
  /** Nothing solid between his eyes and that place. */
  const sees = (g, q, y) => { const P = g.player.position, o = P.clone(); o.y += 1.5; const d = o.clone().set(q.x - o.x, y - o.y, q.z - o.z), l = d.length(); d.multiplyScalar(1 / l); return !g.physics.raycast(o, d, Math.max(0.1, l - 0.7), 1 | 2 | 16 | 32); };
  /** Shoots at the nearest of his men whom he sees, or at the man on the truck while he loads. Goes to where he can see them, nearer when nothing happens, and back into cover when he is hurt. */
  const fight = (key, spots = [], cover) => { const st = { run: null, i: 0, who: null, t: 0, seenT: 0, hurt: false }; return (t) => {
    const { g, B, hold, tap, walk, T } = t, P = g.player, p = P.position, s = S(B); if (!s || window.__idle) { calm(g); return hold(); } if (press(t, /^(Take his rifle|Help)/)) return; if (st.run !== B.run()) { st.run = B.run(); st.i = 0; st.hurt = false; st.seenT = T(); }
    const men = s.up.map((q) => ({ q, l: flat(q.position, p) })).filter((x) => x.l < 110).sort((a, b) => a.l - b.l), k = [...s.trucks].find((x) => !x.fate && x.mode !== 'done'); if (!men.length && !k) { calm(g); return false; }
    if (P.health < 45) st.hurt = true; else if (P.health > 88) st.hurt = false; if (st.hurt) { calm(g); const i = s.H.near(p), q = cover ?? s.H.on(Math.max(0, i - 14)); if (flat(q, p) > 1.2) return void walk({ x: q.x, y: g.world.floorAt(q.x, q.z), z: q.z }, cover ? 'cover' : 'gholghola-cover', true, 0.8); hold(); if (!P.crouching) tap('KeyC', 1); st.i = 0; return; }
    if (st.i < spots.length) { calm(g); const q = spots[st.i]; if (flat(q, p) < 1.3) st.i++; else return void walk({ x: q.x, y: g.world.floorAt(q.x, q.z), z: q.z }, 'spot' + st.i, true, 0.8); }
    const m = men.find((x) => x.l < 60 && sees(g, x.q.position, x.q.position.y + 1.15)), w = window.__war?.guns.now, dry = w && !w.rounds && !w.spare; if (m !== undefined && m.q !== st.who) { st.who = m.q; st.t = T(); } /* a man who does not fall in a quarter of a minute sits behind something: nearer */ const near = m && m.l > 12 && (dry || (T() - st.t) % 24 > 14);
    if (m && !near) { st.seenT = T(); hold(); if (P.crouching) tap('KeyC', 1); return fire(t, m.q.position, m.q.position.y + 1.05); } if (near) { calm(g); const q = m.q.position; return void walk({ x: q.x, y: q.y, z: q.z }, key + 'man', true, 0.6); }
    if (k && !men.length) { const c = k.car.position, l = flat(c, p); if (l > 80) { calm(g); return void walk({ x: c.x, y: c.y, z: c.z }, key + 'truck', true, 0.6); } } if (k && k.mode === 'hold' && sees(g, k.gunner.position, k.gunner.position.y + 1.3)) { hold(); const n = k.gunner.position; if (k.open) { if (P.crouching) tap('KeyC', 1); return fire(t, n, n.y + 1.3); } calm(g); if (!P.crouching) tap('KeyC', 1); return; }
    calm(g); const q = men[0]?.q.position ?? k.car.position; if (T() - st.seenT < 2.5) return hold(); walk({ x: q.x, y: q.y, z: q.z }, key + 'man', true, 0.6);
  }; };
  /** Up to Qader's hill top: the path, the arm sign to the marked sandbags, Gorgak. */
  const top = (t) => {
    const { g, B, hold, tap, walk, T } = t, P = g.player, o = B.obj(), s = S(B); calm(g); if (press(t, /^Take his rifle/)) return; if (window.__alone) { const q = g.missions.run.people.get('qader'); if (q) return void walk(q.position, 'gholghola-alone', true, 0.5); }
    if (/^Send your friend/.test(o)) { hold(); const m = g.ui.marks.get('goal'); if (!m) return; const q = at(m), e = g.camera.position; P.camera.yaw = Math.atan2(q.x - e.x, q.z - e.z); P.camera.pitch = Math.atan2(q.y - 1.3 - e.y, Math.hypot(q.x - e.x, q.z - e.z)); if (s?.signs.last?.sign !== 'go' && T() - (top.t ?? 0) > 2.2) { top.t = T(); B.tap('KeyZ'); } return; }
    if (/^Send Gorgak/.test(o)) { hold(); tap('Digit1', 1.5); return; } if (/^Get to Qader/.test(o)) { const m = g.ui.marks.get('goal'); if (!m || !s) return hold(); const q = at(m); return void walk({ x: q.x, y: q.y - 2.1, z: q.z }, 'gholghola-top', true, 3); } return false;
  };
  const phone = (t) => { calm(t.g); return press(t, /^Lift the handset/) ? undefined : false; };
  Object.assign(window.__ch2, { 's14_screams/plan': choose, 's14_screams/tunnel': tunnel, 's14_screams/joy': (t) => (press(t, /^Raise the lamp/) ? undefined : false), 's14_screams/foot': foot, 's14_screams/yard': fight('yard', [{ x: 762.8, z: 720.6 }, { x: 772.6, z: 725 }], { x: 761.4, z: 726 }), 's14_screams/climb': fight('gholghola-climb'), 's14_screams/top': top, 's14_screams/end': phone });
}
export const limit = 2400, half = 'yard';
/** He goes up to Qader alone. */
export const lose = async (t) => { await t.open('qa&mission=s14_screams&step=8'); await t.until('below the top', () => __bot.step() === 's14_screams/top', 90); await t.ev(() => { window.__alone = true; }); await t.autopilot(bots); };
export const why = /Qader was faster/;
/** WATCH=1: a line every few seconds on how the night stands, for whoever looks for a fault. */
const watch = async (t) => { const now = Date.now(); if (now - (watch.t ?? 0) < 4000) return; watch.t = now; console.log('   ', JSON.stringify(await t.ev(() => { const g = window.__game, B = window.__bot, P = g.player, s = B.run()?.data.storm, r = (v) => Math.round(v); if (!s) return null; return { t: r(g.time), hp: r(P.health), p: [r(P.position.x), r(P.position.z)], crouch: !!P.crouching, walk: B.walk, up: s.up.map((q) => `${r(q.position.x)},${r(q.position.z)}${q.resting ? 'r' : ''}`), mates: s.team.mates.map((m) => `${m.id}:${m.deed}@${r(m.pos.x)},${r(m.pos.z)}`), trucks: [...s.trucks].map((k) => `${k.mode}${k.fate ?? ''}@${r(k.car.position.x)},${r(k.car.position.z)} hp${r(k.car.health)} open${k.open ? 1 : 0}`), wolf: s.wolf?.deed, o: String(B.obj()).slice(0, 26), marks: [...g.ui.marks.keys()].join(','), block: !!g.ui.blocking, sc: !!B.scene(), idle: !!window.__idle, gun: window.__war ? { n: window.__war.guns.now?.rounds, k: +window.__war.guns.k.toFixed(2), aim: !!g.input.mouse.right } : null, err: B.auto?.err, tele: B.auto?.tele?.length, fails: B.auto?.fails }; }))); };
export const look = async (t) => { if (process.env.WATCH) await watch(t); };
