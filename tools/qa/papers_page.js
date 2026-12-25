// Runs in the game's page: a small mission that only the test knows. It tries src/game/sangar/pieces/papers.ts and forge.ts at the tea house in Bamyan with the papers of missions 15 and 17. Used by papers.mjs.
export async function setup() {
  const g = window.__game, at = (f) => import('/src/game/sangar/' + f), { Papers } = await at('pieces/papers.ts'), F = await at('pieces/forge.ts'), W = await at('pieces/paper_words.ts'), { spot, vec } = await import('/src/game/kit.ts');
  const T = (window.T = { g, F, W, said: [], shows: [], done: [], stage: '' }), say = g.ui.say.bind(g.ui); g.ui.say = (who, ...r) => { T.said.push([who, r[0]]); return say(who, ...r); };
  const stage = (m, s) => { T.m = m; T.stage = s; }, papers = (m) => (T.papers = m.data.papers ??= new Papers(m)), before = (d, f, r = 0) => { const s = Math.sin(d.yaw), c = Math.cos(d.yaw), x = d.x + s * f - c * r, z = d.z + c * f + s * r; return { x, z, y: g.world.floorAt(x, z, d.y + 1), yaw: d.yaw }; };
  const steps = [
    { id: 'slips', enter: async (m) => {
      stage(m, 'slips'); const d = spot(g, 'teahouse_door'), P = papers(m), /* on a post of the veranda, on the side of the way in */ post = before(d, -0.55, 2.47), stand = { ...before(d, -0.98, 1.7), yaw: d.yaw - Math.PI / 2 }, nail = vec({ ...post, y: d.y + 1.55 }); m.put(stand); const n = m.person('rope', 'man_b', 'Guard', before(d, 1.2, -1.2), { look: 41 }); T.nail = nail;
      const place = P.lay(W.SLIPS, nail, { yaw: d.yaw + Math.PI / 2, wall: true, from: vec(stand), r: 2.2, title: ['Turn slips', 'کاغذهای نوبت'] }); m.goal(['Take a paper from the nail', 'از میخ یک کاغذ بگیر']);
      for (;;) { const p = await P.from(place); T.stage = 'carry'; await m.until(() => T.next === 'show'); T.next = ''; T.stage = 'show'; m.goal(['Show the guard your paper', 'کاغذت را به نگهبان نشان بده']); const q = before(d, 0.1, -1.2); m.put({ ...q, yaw: d.yaw }); n.faceTo(g.player.position); await m.wait(0.6); const r = await P.show(n, P.mine[0] ?? p, W.ROPE, { who: 'Guard', good: W.ROPE_GOOD }); T.shows.push([(P.mine[0] ?? p).id, r.ok, r.part]); if (r.ok) break; m.goal(['Take a paper from the nail', 'از میخ یک کاغذ بگیر']); m.put(stand); T.stage = 'slips'; await m.until(() => P.mine[0] !== p); }
      m.people.get('rope')?.remove(); m.people.delete('rope'); T.done.push('slips');
    } },
    { id: 'wire', enter: async (m) => { stage(m, 'wire'); await papers(m).spell(W.WIRE, W.REAL.name); T.done.push('wire'); } },
    { id: 'loads', enter: async (m) => { stage(m, 'loads'); await papers(m).spell(W.LOADS, ['The load', 'بار']); T.done.push('loads'); } },
    { id: 'forge', enter: async (m) => {
      stage(m, 'table'); const P = g.player, a = spot(g, 'tea_seat_player'), b = spot(g, 'tea_seat_uncle'), k = m.person('kaka', 'elder_man', 'Kaka Qurban', b, { anim: 'sit_ground' }), yaw = a.yaw, s = Math.sin(yaw), c = Math.cos(yaw); P.teleport(a.x, a.z, yaw, a.y); void P.play('sit_ground', { loop: true }); m.after(() => void P.play(null), true); k.faceTo(P.position);
      const t = (T.table = new F.Table(m, vec({ x: a.x + s * 0.72, y: a.y, z: a.z + c * 0.72 }), yaw + Math.PI, W.POTATO)); P.setControl(false); void P.camera.cinematic([t.view()], { hold: true }); m.after(() => { P.setControl(true); P.camera.release(); }, true); g.world.glow = { x: a.x + s * 0.9, y: a.y + 1.5, z: a.z + c * 0.9 }; m.after(() => { g.world.glow = null; }, true); await m.until(() => T.next === 'forge'); T.next = '';
      T.stage = 'forge'; T.forge = new F.Forge(m, W.POTATO, {}, t.press); const r = await T.forge.play(); T.result = { made: r.made, misses: r.misses, paper: r.paper }; T.papers = papers(m); T.papers.mine = [r.paper]; T.done.push('forge');
    } },
    { id: 'post', enter: async (m) => {
      stage(m, 'post'); const d = spot(g, 'teahouse_door'), P = papers(m), q = before(d, 0.1, -1.2); if (!P.mine.length) P.mine = [{ ...W.REAL, id: 'order', number: 213 }]; m.put({ ...q, yaw: d.yaw }); const n = m.person('officer', 'man_c', 'Officer', before(d, 1.2, -1.2), { look: 42 }); n.faceTo(g.player.position); await m.wait(1); const good = (part, f) => ({ part, ok: f, bad: ['This is not a real order.', 'این امر اصلی نیست.'] });
      const r = await P.show(n, P.mine[0], [good('seal', (p) => !!p.seal && !p.seal.mirror && !p.seal.fault), good('number', (p) => p.number === 213), good('reason', (p) => p.reason === null)], { who: 'Officer', good: ['It has a stamp. Then pack. All of it.', 'مهر دارد. پس بار کنید. همه‌اش را.'], keep: true }); T.shows.push(['order', r.ok, r.part, P.mine.length]); T.done.push('post'); T.stage = 'end'; await m.wait(1e9);
    } },
  ];
  T.start = (i = 0) => void g.missions.go({ id: 'papers-test', title: 'Papers', dari: 'کاغذها', sub: ['Test', 'آزمایش'], at: 'teahouse_door', hour: 17.6, traffic: 0, ambient: 0, heat: false, kids: false, steps }, i, {});
  T.tap = (k) => new Promise((ok) => { g.input.sim(k, true); setTimeout(() => { g.input.sim(k, false); setTimeout(ok, 60); }, 60); });
  /** The keys from one thing on the screen to another: the rule of `step` in board.ts. */
  const next = (p, i0, dx, dy) => { let best = i0, b = 1e9; p.forEach((q, i) => { if (i === i0) return; const x = q.x - p[i0].x, y = q.y - p[i0].y, on = dx ? x * dx : y * dy, off = Math.abs(dx ? y : x); if (on <= Math.max(2, off * 0.15)) return; const c = dx ? on + off * 2.6 : on * 4 + off; if (c < b) { b = c; best = i; } }); return best; };
  T.to = async (get, to) => { for (let n = 0; n < 40; n++) { const { at, p } = get(); if (at === to) return true; const from = new Map([[at, '']]), line = [at]; for (const a of line) for (const [k, x, y] of [['KeyD', 1, 0], ['KeyA', -1, 0], ['KeyS', 0, 1], ['KeyW', 0, -1]]) { const q = next(p, a, x, y); if (!from.has(q)) { from.set(q, from.get(a) || k); line.push(q); } } if (!from.get(to)) return false; await T.tap(from.get(to)); } return false; };
}
