/** How the robot plays Wrong Number: it hides from the guard, reads the wall map and the order as the screen shows them, and leaves in the dark. */
const ID = 's07_exchange';
export const limit = 1100, half = 'order', why = /doctor/;
export const bots = () => {
  const K = (window.__ch2 ??= {}), id = 's07_exchange', X0 = -33.5, Z0 = 262, man = (g, n) => g.npcs.list.find((q) => q.id === n && !q.down);
  /* Goes to the wanted choice on the screen by the shortest way that the four keys allow (the rule of `step` in board.ts), then presses E. */
  const next = (p, at, dx, dy) => { let best = at, b = 1e9; p.forEach((q, i) => { if (i === at) return; const x = q.x - p[at].x, y = q.y - p[at].y, on = dx ? x * dx : y * dy, off = Math.abs(dx ? y : x); if (on <= Math.max(2, off * 0.15)) return; const c = dx ? on + off * 2.6 : on * 4 + off; if (c < b) { b = c; best = i; } }); return best; };
  const choose = (at, to, p, tap) => { if (at === to) return tap('KeyE', 1.2); const from = new Map([[at, '']]), line = [at]; for (const a of line) for (const [k, x, y] of [['KeyD', 1, 0], ['KeyA', -1, 0], ['KeyS', 0, 1], ['KeyW', 0, -1]]) { const n = next(p, a, x, y); if (!from.has(n)) { from.set(n, from.get(a) || k); line.push(n); } } if (from.get(to)) tap(from.get(to), 0.35); };
  const creep = (g, on, tap) => { if (g.player.crouching !== on) tap('KeyC', 0.7); };
  /* On the wall map and on the order the hero himself does not move, and the common robot rests then: this one goes on. */
  let last = null; const keep = (f) => (a) => { last = [f, a]; return f(a); }, more = () => { requestAnimationFrame(more); const d = window.__game.missions.run?.data; if (last && (d?.board || d?.order) && window.__game.player.state === 'scripted' && !window.__bot.scene() && window.__bot.auto.on) last[0](last[1]); }; more();
  K[id + '/street'] = ({ g, tap, walk, hold }) => {
    const n = man(g, 'guard'), door = { x: -43.4, y: g.player.position.y, z: 262 }; if (n?.hostile) return false; if (!n && !g.npcs.list.some((q) => q.id === 'guard')) return false;
    if (g.interact.current?.id === 'xdoor') { hold(); return tap('KeyE', 0.8); } const P = g.player.position, hide = { x: -62, y: P.y, z: 257 }; if (!n || (n.position.x > -34 && n.position.z < 262) || Math.hypot(P.x + 43.4, P.z - 262) < 6) return walk(door, 'door'); if (walk(hide, 'hide', false, 1.2) < 1.2) hold();
  };
  K[id + '/lines'] = keep(({ g, tap, walk, hold }) => { const b = g.missions.run.data.board?.state; if (!b) { if (g.interact.current?.id === 'mission-use') { hold(); return tap('KeyE', 0.8); } const W = (window.__in ??= { k: 0 }), way = [[-1, 2.7], [-1, -2.4], [2.6, -2.4]], q = way[Math.min(W.k, 2)]; if (walk({ x: X0 + q[0], y: g.player.position.y, z: Z0 + q[1] }, 'in' + W.k, false, 0.4) < 0.4) W.k++; return; } hold(); if (b.busy || b.phase === 'off' || b.phase === 'end') return; if (b.phase === 'find' && b.calls < 4) return; choose(b.at, b.phase === 'find' ? b.best : b.kaka, b.p.map((q) => ({ x: q.x * 160, y: q.y * 90 })), tap); });
  K[id + '/order'] = keep(({ g, tap, hold }) => { const o = g.missions.run.data.order?.state; if (!o) { if (g.interact.current?.id !== 'mission-use') return false; hold(); return tap('KeyE', 0.8); } hold(); if (!o.on) return; const fa = window.__sheet === 'fa', to = o.words.findIndex((w) => w.fa === fa && w.bad >= 0 && !w.got); if (to >= 0) choose(o.at, to, o.words.map((w) => w.r), tap); });
  K[id + '/relief'] = ({ g, tap, walk, hold }) => {
    const P = g.player.position, men = ['relief1', 'relief2'].map((n) => man(g, n)).filter(Boolean), at = (x, z) => ({ x: X0 + x, y: P.y, z: Z0 + z }); if (men.some((n) => n.hostile)) return false; if (!g.ui.marks.get('goal') || g.interact.current?.id === 'xlight') return g.interact.current?.id === 'xlight' ? tap('KeyE', 0.8) : hold();
    if (document.querySelector('.b-obj').innerText.startsWith('Put out')) return walk(at(4.9, 0.2), 'light', false, 0.4); if (g.interact.current?.id === 'xout') { hold(); return tap('KeyE', 0.8); }
    const S = (window.__out ??= { k: 0 }), way = [[3, -2.6], [-1, -2.6], [-1, 0.2]]; if (S.k < 3) { if (walk(at(...way[S.k]), 'aisle' + S.k, true, 0.5) < 0.5) S.k++; return; } creep(g, true, tap); if (S.k === 3) { hold(); if (men.length < 2 || men.some((n) => n.position.z - Z0 > 0.6) || Math.hypot(men[1].position.x - X0 + 4.6, men[1].position.z - Z0 - 2.9) < 1) return; S.k = 4; } if (S.k === 4) { if (walk(at(-1, 2.8), 'aisle4', false, 0.5) < 0.5) S.k = 5; return; } walk(at(-5, 2.9), 'aisle5', false, 0.4);
  };
};
/** Pictures of the moments that count, once each. */
export const look = async (t, s, seen) => { const k = await t.ev(() => { const r = window.__bot.run(), b = r?.data.board?.state, o = r?.data.order?.state; return b ? 'map-' + b.phase + Math.min(4, b.calls) : o ? 'order' + o.words.filter((w) => w.got).length : window.__game.npcs.list.some((n) => n.id === 'relief1') ? 'relief' : ''; }); const n = k || s.s.replace('/', '-') + '-' + s.o.slice(0, 14).replace(/\W/g, ''); if (seen.has(n)) return; seen.add(n); await t.shot(n); };
/** He is beaten in the dark room. */
export const lose = async (t) => { await t.open(`qa&mission=${ID}&step=4`); await t.until('the men are there', () => window.__game.npcs.list.some((n) => n.id === 'relief1'), 90); await t.ev(() => window.__game.player.damage(999)); };
/** Extra tests: he runs away from the exchange; with Dari switched on, the Dari sheet alone solves the order; Latif leads. */
export const jobs = {
  ['far-' + ID]: async (t) => { await t.open(`qa&mission=${ID}&step=1`); await t.until('the street', () => window.__game.missions.run?.data.wire, 60); await t.nap(2); await t.ev(() => window.__game.player.teleport(-60, -20, 0)); await t.failure('far', 60, /too far/); },
  ['dari-' + ID]: async (t) => { await t.p.addInitScript(() => localStorage.setItem('bamyan.settings', JSON.stringify({ dari: true, dariWas: false }))); await t.open(`qa&mission=${ID}&step=3`); await t.autopilot(bots); await t.ev(() => { window.__sheet = 'fa'; }); const ok = await t.until('the Dari sheet is enough', () => { if (window.__bot.scene()) window.__bot.tap('Enter'); return window.__bot.step().endsWith('/relief'); }, 200); t.ok('solved with the Dari sheet', !!ok); },
};
