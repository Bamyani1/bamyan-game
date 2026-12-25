// How the robot plays The Thousand of Zuhak, with real keys only. An entry that returns false leaves the moment to the autopilot, which walks to the marker.
export function bots() {
  window.__ch2 ??= {}; const d = (B) => B.run()?.data.zuhak, label = (g) => String(g.interact.current?.label ?? ''), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const press = ({ g, hold, tap }, re, every = 1) => { if (!re.test(label(g))) return false; hold(); tap('KeyE', every); return true; };
  /** Along the path of the fort, low, and only when the next guard shows his back or is far enough away. */
  const path = [[14173.8, -662.4], [14150.8, -630.9], [14147.6, -624.2], [14147.2, -619.7], [14148.1, -615.3], [14154.5, -601.8], [14157, -593.2], [14158.2, -582.8], [14157.2, -576.9], [14152.5, -571.2], [14137.4, -564.6], [14132.9, -560.8], [14130.9, -556.7], [14130.3, -552.3], [14132.2, -531.4], [14130.7, -522.6], [14125.9, -517], [14105.8, -503.8], [14102.3, -499.1], [14104.1, -490.3], [14102.1, -477], [14103.5, -466.6], [14108.5, -455.7], [14115.9, -444.5], [14119.2, -437.8], [14120.4, -433.4], [14121.7, -417.1], [14132.1, -397.2], [14139.1, -369.6], [14137.9, -369.1], [14134.3, -371.9], [14124.6, -383.2], [14110.4, -387.5], [14103.2, -392.8], [14098.9, -398.9], [14091.2, -415.1], [14086.8, -419.1], [14075.5, -426.5], [14070.5, -432.1], [14057.1, -458.8], [14054.8, -460.6]].slice(1);
  let at = 0;
  const seg = (g, p, i) => { const [ax, az] = path[i - 1], [bx, bz] = path[i], dx = bx - ax, dz = bz - az, k = Math.min(1, Math.max(0, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz))), x = ax + dx * k, z = az + dz * k; return Math.hypot(p.x - x, p.z - z, g.world.floorAt(x, z) - p.y); }, to = (i, p) => Math.hypot(path[i][0] - p.x, path[i][1] - p.z);
  const creep = (t) => {
    const { g, B, hold, tap, walk, T } = t, P = g.player, p = P.position, a = d(B)?.asc; if (!a) return hold(); if (window.__loud) { walk(a.squad.alive[0]?.pos ?? p, 'loud'); return; }
    if (press(t, /^Knock/, 0.5)) return; if (!at || seg(g, p, at) > 6) { let l = 1e9; for (let i = 1; i < path.length; i++) { const e = seg(g, p, i); if (e < l) { l = e; at = i; } } } const men = a.squad.alive.map((q) => ({ q, l: flat(q.pos, p) })).sort((x, y) => x.l - y.l), m = men[0]; if (m && m.l < 45 && !P.crouching) tap('KeyC', 1);
    if (a.squad.angry) { creep.back = T() + 9; } if (creep.back > T()) { /* seen: down the path again, out of their sight */ if (at > 1 && to(at - 1, p) < 1.8) at--; const k = at - 1; return void walk({ x: path[k][0], y: g.world.floorAt(path[k][0], path[k][1]), z: path[k][1] }, 'back'); }
    if (a.prey && flat(a.prey.pos, p) < 36 && a.rest <= 0 && a.wolf.deed === 'heel') tap('Digit1', 2); if (at < path.length - 1 && to(at, p) < 1.8) at++;
    if (m && m.q !== a.phone && m.l < 24) { /* Gorgak does it, or he waits until the man walks away */ const dx = p.x - m.q.pos.x, dz = p.z - m.q.pos.z, back = (Math.sin(m.q.n.yaw) * dx + Math.cos(m.q.n.yaw) * dz) / (m.l || 1) < 0; if (!back || a.wolf.deed === 'seize') return hold(); const s = m.l > 5 ? path[Math.min(at, path.length - 1)] : [m.q.pos.x, m.q.pos.z]; return void walk({ x: s[0], y: g.world.floorAt(s[0], s[1]), z: s[1] }, 'behind' + at, false, 0.8); }
    if (m && m.q === a.phone && m.l < 16) return void walk(m.q.pos, 'phone', false, 0.8); const q = path[Math.min(at, path.length - 1)]; walk({ x: q[0], y: g.world.floorAt(q[0], q[1]), z: q[1] }, 'path' + at, !m || m.l > 45, 0.5);
  };
  const shoot = (t) => {
    const { g, B, hold, tap, T } = t, P = g.player, c = d(B)?.chain, k = c?.truck; if (!k || k.fate || k.mode !== 'hold') { g.input.mouse.right = false; if (/^Get behind/.test(B.obj())) return false; if (P.crouching !== true) tap('KeyC', 1); return hold(); } if (window.__idle) return hold();
    const firing = !k.open; if (firing !== P.crouching) { tap('KeyC', 0.8); } g.input.mouse.right = !firing; hold(); if (firing) return; const n = k.gunner, r = n.rig, q = n.position, o = g.camera.position, y = q.y + 1.32; void r; P.camera.yaw = Math.atan2(q.x - o.x, q.z - o.z); P.camera.pitch = Math.atan2(y - o.y, Math.hypot(q.x - o.x, q.z - o.z)); if (c.rifle.on && T() - (shoot.t ?? 0) > 1.1) { shoot.t = T(); g.input.mouse.leftHit = true; }
  };
  Object.assign(window.__ch2, {
    's13_zuhak/coats': (t) => (press(t, /^Hang/) ? undefined : false), 's13_zuhak/engines': (t) => (press(t, /^(Start|Try)/, 1.4) ? undefined : false),
    's13_zuhak/scouts': (t) => { if (window.__idle) return t.hold(); if (/^Stay/.test(t.B.obj())) return t.hold(); if (/^Frighten/.test(t.B.obj())) { t.hold(); const s = d(t.B).scout; if (flat(s.position, t.g.player.position) < 30) t.tap('Digit1', 3); return; } return false; },
    's13_zuhak/path': creep, 's13_zuhak/gate': creep, 's13_zuhak/call': (t) => (press(t, /^Pick up/) ? undefined : false), 's13_zuhak/chain': shoot,
  });
}
export const limit = 1500, half = 'path';
/** He stands still and lets the scout look at sticks. */
export const lose = async (t) => { await t.open('qa&mission=s13_zuhak&step=3'); await t.until('at the lamps', () => __bot.step() === 's13_zuhak/scouts', 60); await t.ev(() => { window.__idle = true; }); await t.autopilot(bots); };
export const why = /coats on sticks/;
/** One picture of every moment that matters. */
const MOMENTS = {
  plan: "B.scene() && S === 'plan'", talk: "B.scene() && S === 'plan' && /lamps/.test(B.sub())", coats: "S === 'coats' && D.belief.sum >= 24", row: "S === 'coats' && D.belief.sum >= 100 && far(40)", engines: "S === 'engines' && D.belief.sum >= 290", run: "S === 'scouts' && /^Be at/.test(B.obj()) && far(12)", stay: "S === 'scouts' && D.scout?.state === 'look'", near: "S === 'scouts' && /^Frighten/.test(B.obj()) && D.scout.eta < 5", howl: "S === 'scouts' && D.scout?.state === 'back' && /wol(f|ves)/.test(B.sub())", leave: "S === 'scouts' && B.scene()",
  path: "S === 'path' && far(20)", guard: "S === 'path' && D.asc && D.asc.near(P) < 14", tower: "S === 'gate'", gate: "S === 'gate' && /^Knock/.test(B.obj())", phone: "S === 'call' && !B.scene()", call: "S === 'call' && B.scene() && /Gholghola/.test(B.sub())", men: "S === 'call' && B.scene() && g.missions.run.people.has('gone5') && D.t % 1 > 0", rifles: "S === 'call' && /Forty rifles/.test(B.sub())", drive: "S === 'call' && /gun trucks/.test(B.sub())",
  chain: "S === 'chain' && far(0.5)", truck: "S === 'chain' && D.chain.truck?.mode === 'hold'", aim: "S === 'chain' && g.input.mouse.right", torn: "S === 'chain' && D.chain.fly > 0.9", end: "S === 'end' && B.scene()", key: "S === 'end' && /After/.test(B.sub())",
};
export const look = async (t, s, seen) => { if (!process.env.SHOTS) return; const now = await t.ev((M) => { const B = window.__bot, g = window.__game, P = g.player.position, r = B.run(), D = r?.data.zuhak, S = B.step().split('/')[1], L = (window.__from ??= { s: '', x: 0, z: 0 }); if (L.s !== S) { L.s = S; L.x = P.x; L.z = P.z; } const far = (m) => Math.hypot(P.x - L.x, P.z - L.z) > m; if (!D || getComputedStyle(document.querySelector('.b-fade')).opacity > 0.1) return []; return Object.entries(M).filter(([, c]) => { try { return new Function('B', 'g', 'P', 'D', 'S', 'far', 'return ' + c)(B, g, P, D, S, far); } catch { return false; } }).map(([k]) => k); }, MOMENTS); for (const k of now) if (!seen.has(k)) { seen.add(k); await t.shot('zuhak-' + k); } };
