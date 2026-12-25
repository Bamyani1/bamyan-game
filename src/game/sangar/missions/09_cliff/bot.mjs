// How the robot plays "Fifty-Five and Thirty-Eight", see tools/qa/folders.mjs. It has keys only; it knows the numbers by adding them up.
export const limit = 1300, half = 'edge', why = /bell rang/;
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), g = window.__game, B = window.__bot, watch = () => B.run()?.data.watch;
  /** The way through the rock, in the world. */
  let way = null; void import('/src/world/heritage/route.ts').then((R) => { const f = g.heritage.big; way = R.line.map(([x, y, z]) => ({ x: f.ox + f.tx * x - f.nx * z, y: f.y0 + y, z: f.oz + f.tz * x - f.nz * z })); });
  const near = (p) => { let b = 0, d = 1e9; way.forEach((o, i) => { const e = Math.hypot(o.x - p.x, o.z - p.z, (o.y - p.y) * 2.5); if (e < d) { d = e; b = i; } }); return b; };
  const low = (t, on) => { if (g.player.crouching !== on) t.tap('KeyC', 0.8); };
  /** Up the stairs in a crouch: only while the man in front looks somewhere else, and to his back when he stands. */
  const creep = (t) => {
    if (!way) return t.hold(); const P = g.player, p = P.position, l = watch()?.men ?? [], M = (watch().bot ??= { i: near(p) }); if (/^Hold him/.test(g.interact.current?.label ?? '')) { t.hold(); t.tap('KeyE', 0.7); return; }
    const men = l.filter((q) => !q.out && !q.asleep), f = men.find((q) => Math.abs(q.n.position.y - p.y) < 6 && flat(q.n.position, p) < 22); low(t, l.some((q) => !q.out && q.n.position.distanceTo(p) < 24)); let to = way[M.i];
    if (f) { const n = f.n, dx = p.x - n.position.x, dz = p.z - n.position.z, d = Math.hypot(dx, dz), looks = (Math.sin(n.yaw) * dx + Math.cos(n.yaw) * dz) / (d || 1); if (d < 3 && looks < 0.2) to = { x: n.position.x, y: n.position.y, z: n.position.z }; else if (f.going ? looks > 0.1 && d < 16 : looks > 0.5) { if ((!f.sees && f.sus < 0.02 && f.n.position.y > p.y + 0.9) || M.i < 2) return t.hold(); if (M.i > 0 && flat(way[M.i - 1], p) < 0.7) M.i--; const b = way[Math.max(0, M.i - 1)]; P.camera.yaw = Math.atan2(b.x - p.x, b.z - p.z); return t.hold('KeyW'); } }
    if (flat(to, p) < 0.6 && M.i < way.length - 1) { M.i++; to = way[M.i]; } P.camera.yaw = Math.atan2(to.x - p.x, to.z - p.z); t.hold('KeyW');
  };
  /** To the mark of the box and down on the knees. */
  const box = (t) => { if (g.input.use === 'hands') return true; const q = B.goal(); low(t, false); if (/^Kneel at/.test(g.interact.current?.label ?? '')) { t.hold(); t.tap('KeyE', 0.9); return; } if (!q) return t.hold(); t.walk(q, 'box', false, 0.4); };
  /** The hands on the cords. The hero stands under the mission's orders here, so the robot looks after them by itself. */
  const press = (k, on) => { if (press[k] !== on || (on && !g.input.keys.has(k))) { press[k] = on; g.input.sim(k, on); } };
  setInterval(() => {
    const c = g.input.use === 'hands' && !g.paused && [...(B.run()?.data.boxes?.values() ?? [])].find((q) => !q.dead && flat(q.at, g.player.position) < 2.4); if (!c) { for (const k of ['KeyA', 'KeyD', 'KeyE']) press(k, false); return; }
    const L = B.run().data.line, n = c.p.cords.length, at = c.cords.map((q) => q.o.position.y).reduce((a, y, i, l) => (y > l[a] ? i : a), 0), good = (i) => !c.loose.has(i) && (window.__liar ? !c.right(i) : c.right(i)), want = [...Array(n).keys()].filter(good).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]; if (want === undefined) return;
    if (at !== want) { press('KeyE', false); const k = want > at ? 'KeyD' : 'KeyA', on = !press[k] && !((c.bot ??= 0) > performance.now()); if (on) c.bot = performance.now() + 420; for (const q of ['KeyA', 'KeyD']) press(q, q === k && on); return; } press('KeyA', false); press('KeyD', false); press('KeyE', !L.lit && L.left > (press.KeyE ? 0.12 : 0.4));
  }, 50);
  /** From one ribbon to the next with a rest on each; still while the torch searches. */
  const rope = ({ hold }) => {
    const r = B.run(), a = r.data.ab, f = r.data.face; if (!a || !g.ui.marks.get('goal')) return hold(); if (r.data.torch.on > 0) return hold(); const c = r.data.boxes.get('fourth'), M = (a.bot ??= { i: 0 }), l = f.pegs, t = c.dead && M.i < 3 ? ((M.i = 3), l[3]) : (l[M.i] ?? [-149.5, 66]), dx = t[0] - a.x, dy = a.y - t[1];
    if (Math.abs(dx) < 0.45 && Math.abs(dy) < 0.45) { if (a.grip > 0.9 && (M.i !== 2 || c.dead)) M.i++; return hold(); } const k = []; if (dy > 0.3) k.push('KeyS'); else if (dy < -0.4) k.push('KeyW'); if (Math.abs(dx) > 0.25) k.push(dx > 0 ? 'KeyD' : 'KeyA'); hold(...k);
  };
  /** Round the man on the slope, well out of his sight. */
  const slope = (t) => { const p = g.player.position, l = [[-128, -908], [-98, -908], [-94, -930]], M = (watch() && (watch().bot ??= { i: 0 })) ?? { i: 0 }; low(t, false); const q = l[M.i]; if (q) { if (Math.hypot(q[0] - p.x, q[1] - p.z) < 2) M.i++; return t.walk({ x: q[0], y: p.y, z: q[1] }, 'slope', false, 0.5); } const d = B.run().data.boxes.get('last').spot(-0.15, 0, 5.3); t.walk(d, 'door', false, 0.4); };
  window.__ch2 = { ...window.__ch2, 's09_cliff/stairs': creep, 's09_cliff/gallery': creep, 's09_cliff/first': box, 's09_cliff/second': box, 's09_cliff/third': box, 's09_cliff/edge': ({ hold, tap }) => { if (!/^Take the rope/.test(g.interact.current?.label ?? '')) return false; hold(); tap('KeyE', 0.7); }, 's09_cliff/rope': rope, 's09_cliff/ledge': rope, 's09_cliff/fifth': box, 's09_cliff/needle': slope, 's09_cliff/den': box };
}
/** One picture of every new thing he does. */
export async function look(t, s, seen) {
  const w = await t.ev(() => { const r = __bot.run(), l = r?.data.watch?.men ?? []; return `${__bot.step()} ${__game.input.use || (l.some((q) => q.out) ? 'held' : l.some((q) => q.n.position.distanceTo(__game.player.position) < 5) ? 'near' : __game.player.roped ? 'rope' : '')}${r?.data.torch?.on > 1 && r.data.torch.on < 4 ? ' torch' : ''}`; });
  if (seen.has(w)) return; seen.add(w); await t.nap(0.6); await t.shot('cliff-' + w.replace(/[^a-z]+/g, '-'));
}
/** He pulls the cord that does not belong, twice. */
export const lose = async (t) => { await t.open('qa&mission=s09_cliff&step=4'); await t.until('before the second box', () => /box 2 of 5/.test(__bot.obj()), 60); await t.ev(() => { window.__liar = true; }); await t.autopilot(bots); };
