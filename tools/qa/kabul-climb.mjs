// Climbing in Kabul, played without drawing: every pitch up and down, every rope, a fall from every pitch, a step off a ledge, one whole way with the tea at its end.
//   node tools/qa/kabul-climb.mjs asmai|darwaza [up,down,rope,fall,off,way]     with npm run dev running; about a minute for each part
//   node tools/qa/kabul-climb.mjs look <outdir> "asmai,0,5,2.2,0.3,2.2;..."     pictures, on a graphics chip: rock, number of the start (tea: the tea), seconds on it[, view from: metres right, up, out from him][, hour]
const looks = process.argv[2] === 'look';
if (!looks) process.env.BLIND = process.env.DARK = process.env.FAST = '1';
const { launch } = await import('./browser.mjs');
const id = process.argv[2] ?? 'asmai', parts = looks ? [] : (process.argv[3] ?? 'up,down,rope,fall,off,way').split(','), base = process.env.URL_BASE ?? 'http://localhost:5199', b = await launch();
let bad = 0;
const check = (ok, what, more) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${JSON.stringify(more)}`); };
const HELP = (id) => {
  const g = window.__game, P = g.player, L = g.missions.life, V = P.position.constructor, KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  const nap = (s) => new Promise((r) => setTimeout(r, s * 1000)), till = async (f, s) => { for (let t = 0; t < s; t += 0.05) { if (f()) return true; await nap(0.05); } return false; };
  const keys = (o = {}) => KEYS.forEach((k) => g.input.sim(k, !!o[k])), tap = async (k) => { g.input.sim(k, true); await nap(0.05); g.input.sim(k, false); }, a = L.acts.find((q) => q.info.id === 'climb_' + id);
  const put = async (q, yaw) => { L.stop(); P.teleport(q.x, q.z, yaw, q.y + 0.05); await nap(0.6); g.player.heal(999); };
  const BONES = ['Head', 'Spine2', 'Pelvis', 'L_Calf', 'R_Calf', 'L_Forearm', 'R_Forearm', 'L_Foot', 'R_Foot', 'L_Hand', 'R_Hand'];
  /** how deep his bones are in the rock that is drawn: the deepest, and which */ const deep = (f, o) => { for (const k of BONES) { const q = f.front.in(P.rig.bone(k, new V())), d = f.stone.z(q.x, q.y) - q.z; if (d > (o[k] ?? 0.05)) o[k] = +d.toFixed(2); } };
  /** Plays what he is on until it ends: along the line of the pitch, leaping at the gaps, resting at the big holds. */
  const play = async (s, max = 40, stop = () => false) => { const o = { deep: {}, grip: 1, leaps: 0 }; let rest = false, t = 0, rested = 0; for (; L.cur === a && t < max && !stop(); t += 0.05) { const n = a.now, c = n?.c; if (n?.k === 'rock') { if (!c.start) deep(s.face, o.deep); o.grip = Math.min(o.grip, +c.grip.toFixed(2)); o.leaps = c.leaps; if (rest) rested += 0.05; rest = c.rested && (rest ? c.grip < 0.97 : c.grip < 0.9); const q = s.way.line.at(c.s + (s.down ? -0.5 : 0.5)), gap = (s.way.p.gaps ?? []).some(([x, y]) => c.s > x - (s.down ? 0 : 0.16) && c.s < y + (s.down ? 0.16 : 0)); keys(rest ? {} : { KeyW: !s.down, KeyS: s.down, KeyA: q[0] < c.x - 0.15, KeyD: q[0] > c.x + 0.15 }); if (gap && !rest && c.state === 'on') await tap('Space'); } else if (n?.k === 'rope') { if (n.t >= 1) deep(s.face, o.deep); keys({ KeyS: true }); } else keys(); await nap(0.05); } keys(); o.secs = +t.toFixed(1); o.rest = +rested.toFixed(1); o.hung = L.cur === a && t >= max; if (o.hung) L.stop(); await nap(0.4); return o; };
  const at = (q) => ({ off: +Math.hypot(P.p.x - q.x, P.p.z - q.z).toFixed(2), dy: +(P.p.y - q.y).toFixed(2), stands: P.state === 'foot' && P.grounded, hp: Math.round(P.health) }), name = (s) => `${s.face === a.faces[0] ? '' : 'wall '}${s.way ? `${s.way.step}.${s.way.i}` : 'rope'}`;
  Object.assign(window, { K: { g, P, L, a, nap, till, keys, tap, put, play, at, name, V } });
};
const p = await b.newPage(); p.on('pageerror', (e) => check(false, 'page error', e.stack?.slice(0, 400)));
let on = true;
/** The game runs on while the page plays. */
const play = async (f, arg) => { let done = false; const r = p.evaluate(f, arg).finally(() => (done = true)); while (!done && on) await p.waitForTimeout(500); return r; };
/** Pictures of him on the rock. */
const look = async () => {
  const fs = await import('fs'), out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', (e) => console.log('FAIL page error', e.message));
  await p.goto(`${base}/?qa&t=10&look&city=kabul`); await p.waitForFunction('window.__ready', null, { timeout: 280000 }); await p.evaluate(() => window.__game.missions.resume());
  for (const [n, q] of process.argv[4].split(';').entries()) {
    const [id, i, secs, x, y, z, hour] = q.split(','); await p.evaluate(HELP, id);
    const r = await p.evaluate(async ([i, secs, v, hour]) => { const { g, P, L, a, nap, till, tap, put, play, V } = K; L.stop(); P.camera.release(); if (hour) { g.sky.frozen = false; g.sky.set(+hour); } if (!a.faces.length) { P.teleport(a.spot.x, a.spot.z, 0, a.spot.y + 0.3); await till(() => a.faces.length, 60); await nap(10); } if (i === 'tea') { const t = L.acts.find((q) => q.info.id === a.info.id + '_tea'); P.teleport(t.spot.x, t.spot.z, t.spot.yaw, t.spot.y); await till(() => t.manned, 8); await tap('KeyE'); await nap(4); return 'tea'; }
      const s = a.starts[+i], f = s.face.front; await put(s.pos, f.yaw + Math.PI); P.camera.yaw = f.yaw + Math.PI; P.camera.pitch = -0.15; await nap(1.5); if (+secs) { a.go(s); const t = performance.now(); void play(s, 999, () => performance.now() - t > secs * 1000); await nap(secs - 0.1); } if (v) { const q = f.in(P.p.clone()), e = f.out(new V(q.x + v[0], q.y + 1 + v[1], q.z + v[2])), l = f.out(new V(q.x, q.y + 0.95, q.z)), A = (w) => [w.x, w.y, w.z]; P.camera.cinematic([{ from: A(e), to: A(e), look: A(l), lookTo: A(l), fov: 45, dur: 0.05 }], { hold: true, cut: true }); } await nap(0.3); return `${K.name(s)} ${a.now?.k} ${a.now?.c?.grip?.toFixed(2) ?? ''}`; }, [i, +secs, x === undefined || x === '' ? null : [+x, +y, +z], hour]);
    await p.screenshot({ path: `${out}/${n}_${id}_${i}.jpg`, type: 'jpeg', quality: 88 }); console.log(q, '->', r, JSON.stringify(await p.evaluate(() => { const i = window.__game.engine.renderer.info.render; return { triangles: i.triangles, calls: i.calls }; })));
  }
};
try {
  if (looks) { await look(); throw 0; }
  await p.goto(`${base}/?qa&t=10&quality=low&city=kabul`); await p.waitForFunction('window.__ready', null, { timeout: 280000 }); await p.evaluate(HELP, id); console.log(`loaded ${(performance.now() / 1000).toFixed(0)} s`);
  const n = await play(async () => { const { g, P, L, a, till, nap } = K; g.engine.gate.on = false; g.missions.resume(); await nap(1); const s = a.spot; P.teleport(s.x, s.z, 0, s.y + 0.3); await till(() => a.faces.length, 90); K.S = a.starts; window.__ms = [1000 / 30]; return { starts: a.starts.length, tea: L.acts.find((q) => q.info.id === a.info.id + '_tea').spot, guide: L.acts.find((q) => /^meet_/.test(q.info.id) && q.info.id.endsWith(a.info.id.slice(6))).spot }; });
  check(n.starts > 9, 'the rock is there', n);
  const c = await p.evaluate(() => K.S.map((s, i) => ({ i, n: K.name(s), down: s.down, way: !!s.way })));
  for (const s of c) if (parts.includes(!s.way ? 'rope' : s.down ? 'down' : 'up')) {
    const r = await play(async (i) => { const { a, S, put, play, at } = K, s = S[i]; await put(s.pos, s.face.front.yaw + Math.PI); const from = at(s.pos); a.go(s); if (K.L.cur !== a) return { on: false }; const o = await play(s); const f = s.face, to = s.way ? (s.down ? s.way.foot : s.way.head) : f.front.out(new K.V(f.rope.x, a.floor(f.front, f.rope.x, f.rope.y - 0.5, f.stone.out(f.rope.x, f.s.box[2], f.rope.y - 0.6) + 0.4), 0.6)); return { on: true, ...o, ...at(to), from }; }, s.i);
    check(r.on && !r.hung && r.stands && r.off < 1.3 && Math.abs(r.dy) < 0.6 && r.hp > 95 && !['Head', 'Spine2', 'Pelvis'].some((k) => r.deep[k] > 0.05), `${s.n} ${s.down ? 'down' : 'up'}`, r);
  }
  if (parts.includes('fall')) for (const s of c.filter((q) => q.way && !q.down)) {
    const r = await play(async (i) => { const { a, S, put, play, at, tap, till, L, P } = K, s = S[i]; await put(s.pos, s.face.front.yaw + Math.PI); a.go(s); await play(s, 40, () => a.now?.k === 'rock' && a.now.c.s > s.way.line.len * 0.8); const y = P.p.y; await tap('KeyX'); await till(() => !L.cur, 6); await K.nap(1.6); await till(() => P.grounded && P.state === 'foot', 3); return { fell: +(y - P.p.y).toFixed(1), ...at(s.pos) }; }, s.i);
    check(r.stands && r.hp > 40 && r.fell > 1 && r.dy > -1.5, `he lets go high up on ${s.n}`, r);
  }
  if (parts.includes('off')) { let n = 0; for (const s of c.filter((q) => q.way && q.down)) { const r = await play(async (i) => { const { a, S, at, P, nap, V, g } = K; g.player.heal(999); const w = S[i], f = w.face.front, q = f.in(w.pos.clone()); q.z += 2; const e = f.out(new V(q.x, q.y, q.z)); P.teleport(e.x, e.z, f.yaw, e.y); let most = 0, vy = 0; for (let t = 0; t < 4; t += 0.05) { await nap(0.05); vy = Math.min(vy, P.vy); if (K.L.cur === a) most++; } return { caught: most, vy: +vy.toFixed(1), ...at(w.pos) }; }, s.i); if (r.caught) n++; check(r.stands && r.hp > 40 && (r.caught > 3 || r.hp > 90), `he steps off over ${s.n}`, r); } check(n > 1, 'the rock catches him', n); }
  if (parts.includes('way')) { const r = await play(async () => { const { a, S, put, play, L, P, nap, till, tap } = K, first = S.find((s) => s.way && !s.down && s.way.i === 0), m = []; await put(first.pos, first.face.front.yaw + Math.PI); for (const f of a.faces) for (let k = 0; k < f.s.steps.length; k++) { const s = S.find((q) => q.face === f && q.way?.step === k && !q.down && q.way.p.ways.includes(0)); m.push(+Math.hypot(P.p.x - s.pos.x, P.p.z - s.pos.z).toFixed(1)); if (m.at(-1) > 1.4) { P.teleport(s.pos.x, s.pos.z, 0, s.pos.y); await nap(0.5); } a.go(s); await play(s); } const t = L.acts.find((q) => q.info.id === a.info.id + '_tea'); P.teleport(t.spot.x, t.spot.z, t.spot.yaw, t.spot.y); await till(() => t.manned, 8); await nap(0.5); await tap('KeyE'); await nap(1); const sat = L.cur === t; for (let i = 0; i < 4; i++) { await tap('KeyE'); await nap(2.8); } const sips = t.n; await tap('KeyX'); return { walks: m, log: L.log[a.info.id + '_0'], top: L.log[a.info.id], sat, sips, news: a.news[0] }; }); check(r.log?.n === 1 && r.sat && r.sips === 4, 'a whole way, and tea at the top', r); }
} catch (e) { if (e) check(false, 'broke off', e.message); } finally { on = false; await b.close(); }
console.log(`${bad ? `${bad} FAILED` : 'ALL PASS'} ${(performance.now() / 1000).toFixed(0)} s`); process.exit(bad ? 1 : 0);
