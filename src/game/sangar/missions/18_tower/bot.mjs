// How the robot plays The Glass Tower, with real keys only. window.__way: 'lift' or 'line' takes another way up; window.__wrong: the wrong answer at the goods door; window.__short: she leaves when the bar stands at that number.
export function bots() {
  window.__ch2 ??= {}; const did = (window.__did ??= {}), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), label = (g) => String(g.interact.current?.label ?? ''), data = (B) => B.run()?.data ?? {}, meter = () => document.querySelector('.b-meter:not([hidden]) span')?.textContent ?? '';
  const look = (g, p, up = 1.15) => { const c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z; g.player.camera.yaw = Math.atan2(dx, dz); g.player.camera.pitch = Math.atan2(p.y + up - c.y, Math.hypot(dx, dz)); };
  const sees = (g, p, up = 1.15, from = g.camera.position) => { const c = from.clone(), d = c.clone().set(p.x, p.y + up, p.z).sub(c), l = d.length(); return !g.physics.raycast(c, d.divideScalar(l), l - 0.1); };
  /** What shows of a man, chest before head; 0 when a wall or a crate stands between. Glass hides nobody: her first shot breaks it. */
  const shows = (g, s) => { const P = g.player, mouth = P.position.clone(); mouth.y += P.crouching ? 0.95 : 1.4; for (const part of ['chest', 'eyes']) { const up = s[part](mouth.clone()).y - s.position.y; if (sees(g, s.position, up) && sees(g, s.position, up, mouth)) return up; } return 0; };
  /** Where she walked against something that no ray had found (a person, a thin post): the way goes round it from then on. */
  const bumps = [], SEEN = 1 | 2 | 16 | 32 | 512 | 1024; /* ground, walls, cars, things, and walls as they are drawn: her body meets those too */
  /** A flat floor as squares of 1.25 m round her: free where the floor is at her height and nothing stands within half a metre. */
  const floor = (g) => {
    const p = g.player.position, G = floor.G; if (G && Math.abs(G.y - p.y) < 1.2 && Math.abs(p.x - G.x) < 22 && Math.abs(p.z - G.z) < 22) return G;
    const N = 64, S = 1.25, x0 = p.x - (N * S) / 2, z0 = p.z - (N * S) / 2, free = new Uint8Array(N * N), o = p.clone(), d = p.clone();
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + (i + 0.5) * S, z = z0 + (j + 0.5) * S; if (Math.abs(g.world.floorAt(x, z, p.y + 0.9) - p.y) > 0.6) continue; free[i * N + j] = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g.physics.raycast(o.set(x, p.y + 0.5, z), d.set(a, 0, b), 0.5, SEEN)) ? 0 : 1; }
    for (const q of bumps) for (let c = 0; c < N * N; c++) if (free[c] && Math.hypot(x0 + (Math.floor(c / N) + 0.5) * S - q.x, z0 + ((c % N) + 0.5) * S - q.z) < 1) free[c] = 0;
    return (floor.G = { x: p.x, y: p.y, z: p.z, x0, z0, N, S, free });
  };
  /** The next point of a way to `q` round what stands on the floor: the farthest square of the way she has free before her. */
  const next = (g, q) => {
    const p = g.player.position, open = (a, b) => { const l = Math.hypot(b.x - a.x, b.z - a.z); if (l < 0.3) return true; const o = p.clone(), d = p.clone().set((b.x - a.x) / l, 0, (b.z - a.z) / l); if (bumps.some((q) => { const k = Math.max(0, Math.min(l, (q.x - a.x) * d.x + (q.z - a.z) * d.z)); return Math.hypot(a.x + d.x * k - q.x, a.z + d.z * k - q.z) < 0.8; })) return false; return [0.45, 1.1].every((h) => !g.physics.raycast(o.set(a.x, p.y + h, a.z), d, l, SEEN)); };
    if (Math.abs((q.y ?? p.y) - p.y) > 2.5 || flat(p, q) > 38 || open(p, q)) return q;
    const G = floor(g), { N, S, free } = G, cell = (o) => { const i = Math.floor((o.x - G.x0) / S), j = Math.floor((o.z - G.z0) / S); return i < 0 || j < 0 || i >= N || j >= N ? -1 : i * N + j; }, mid = (c) => ({ x: G.x0 + (Math.floor(c / N) + 0.5) * S, y: p.y, z: G.z0 + ((c % N) + 0.5) * S });
    const nearest = (o) => { let b = -1, e = 1e9; for (let c = 0; c < N * N; c++) if (free[c]) { const m = mid(c), l = flat(m, o); if (l < e) { e = l; b = c; } } return b; };
    const a = nearest(p), z = nearest(q); if (a < 0 || z < 0) return q; const from = new Int32Array(N * N).fill(-1), Q = [z]; from[z] = z;
    for (let h = 0; h < Q.length && from[a] < 0; h++) { const c = Q[h], i = Math.floor(c / N), j = c % N; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + u, y = j + v, n = x * N + y; if (x < 0 || y < 0 || x >= N || y >= N || !free[n] || from[n] >= 0 || (u && v && !(free[i * N + y] && free[x * N + j]))) continue; from[n] = c; Q.push(n); } }
    if (from[a] < 0) return q; let c = a, best = mid(a); for (let n = 0; n < 40 && c !== z; n++) { c = from[c]; const m = mid(c); if (open(p, m)) best = m; } return c === z && open(p, q) ? q : best;
  };
  const go = (t, q, key, run = true, stop = 0.6) => { const p = t.g.player.position, d = flat(p, q); if (go.key !== key || t.T() - (go.last ?? -9) > 1 || flat(p, go.from ?? p) > 0.5) { go.from = { x: p.x, z: p.z }; go.since = t.T(); } go.last = t.T(); if (t.T() - go.since > 2.5 && go.at) { const l = flat(p, go.at) || 1; bumps.push({ x: p.x + ((go.at.x - p.x) / l) * 0.8, z: p.z + ((go.at.z - p.z) / l) * 0.8 }); if (bumps.length > 40) bumps.shift(); floor.G = null; go.t = -9; go.since = t.T(); did.bumps = (did.bumps ?? 0) + 1; } if (t.T() - (go.t ?? -9) > 0.5 || go.key !== key) { go.t = t.T(); go.key = key; go.at = next(t.g, q); } t.walk(go.at, key, run, go.at === q ? stop : 0.3); return d; };
  const fire = (t, every = 1.2) => { const { g, T } = t; g.input.mouse.right = true; t.hold(); if (g.player.arms?.load >= 0) return; if (T() - (fire.t ?? 0) > every) { fire.t = T(); g.input.mouse.leftHit = true; did.shots = (did.shots ?? 0) + 1; } };
  /** An empty gun is loaded, the rifle already with ten rounds left, and once in a fight her radio lies. */
  const self = (t) => {
    const { g, tap } = t, P = g.player, A = P.arms, w = A?.now; if (w && w.spare && (!w.rounds || (w.rounds <= 10 && w.spare >= 30))) { did.empty = true; if (A.load < 0) tap('KeyR', 1.5); return true; } if (did.empty && w?.rounds) did.reload = true; const R = g.missions.lead.skill; if (R && !R.spent && 'order' in R && g.time - (self.t ?? 0) > 2) { self.t = g.time; tap('KeyT', 0.1); } if (R?.spent) did.radio = R.told; return false;
  };
  /** Badly hurt, she goes where none of them sees her and stays low: there the general robot binds her. */
  const cover = (t, men) => {
    const { g, hold, tap, T } = t, P = g.player, p = P.position; if (!(P.health < 60 && t.B.run()?.data.care?.count)) { cover.t = -9; return false; } did.hurt = true; if (T() - (cover.t ?? -9) > 2.5) {
      cover.t = T(); cover.at = null; const eyes = men.filter((s) => s.alive).map((s) => s.eyes(p.clone())), chest = p.clone(); chest.y += 0.8; for (const r of [0, 2, 4, 6, 9, 12, 16]) { for (let i = 0; i < (r ? 12 : 1) && !cover.at; i++) { const q = { x: p.x + Math.sin(i / 1.91) * r, z: p.z + Math.cos(i / 1.91) * r }; q.y = g.world.floorAt(q.x, q.z, p.y + 1); if (Math.abs(q.y - p.y) < 1.2 && (!r || sees(g, q, 0.8, chest)) && !eyes.some((e) => sees(g, q, 1, e))) cover.at = q; } if (cover.at) break; }
    }
    if (!cover.at) return false; g.input.mouse.right = false; if (flat(p, cover.at) > 0.8) go(t, cover.at, 'cover', !P.crouching, 0.6); else { hold(); if (!P.crouching) tap('KeyC', 0.9); } return true;
  };
  /** From where she stands if she sees one, else nearer, round whatever stands between, glass too. */
  const shoot = (t, men, far = 55) => {
    if (cover(t, men) || self(t)) return; const { g, hold, tap } = t, P = g.player, l = men.filter((s) => s.alive).sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position)), s = l.find((q) => flat(q.position, P.position) < far && shows(g, q));
    if (!s) { if (!l.length) { g.input.mouse.right = false; return hold(); } const n = l[0], d = flat(n.position, P.position); g.input.mouse.right = false; if (P.crouching) tap('KeyC', 0.9); return void go(t, n.position, 'foe', d > 30, 0.9); }
    if (!P.crouching && flat(s.position, P.position) > 12) { did.low = true; tap('KeyC', 0.9); } look(g, s.position, shows(g, s)); fire(t);
  };
  /** The drone: she stands still while it flies, so the general robot does nothing; this flies it. Straight up, over to the roof camera and before its glass, then high over the roof with each man in the picture, and back. */
  const held = new Set(), keys = (...k) => { for (const q of ['KeyW', 'Space', 'ShiftLeft']) { const on = k.includes(q); if (on !== held.has(q)) { window.__game.input.sim(q, on); if (on) held.add(q); else held.delete(q); } } };
  const fly = () => {
    requestAnimationFrame(fly); const g = window.__game, r = g?.missions.run, d = r && !r.over ? r.data.drone : null; if (!d || d.lost || g.ui.titled || g.paused) { if (held.size) keys(); if (!d) fly.n = 0; return; }
    const t = r.data.top, p = d.p, e = t.eye.head.getWorldPosition(p.clone()), to = (x, y, z, near) => { const dx = x - p.x, dz = z - p.z, dy = y - p.y, l = Math.hypot(dx, dz); if (l > 0.3) d.yaw = Math.atan2(dx, dz); keys(l > near * 0.6 ? 'KeyW' : '', dy > 0.4 ? 'Space' : '', dy < -0.4 ? 'ShiftLeft' : ''); return l < near && Math.abs(dy) < near; };
    fly.n ??= 0; did.battery = Math.round(d.battery); did.blind = d.blind; did.seen = d.seen.size;
    if (fly.n === 0) { if (to(p.x, e.y + 2.5, p.z, 1.5)) fly.n = 1; return; }
    if (fly.n === 1) { if (d.blind) { fly.n = 2; return; } const q = t.eye.head.getWorldDirection(p.clone()); to(e.x + q.x * 2, e.y + 0.3, e.z + q.z * 2, 0.5); return; }
    const men = t.men.filter((s) => s.alive), mid = men.reduce((a, s) => ({ x: a.x + s.position.x / men.length, z: a.z + s.position.z / men.length }), { x: 0, z: 0 });
    if (fly.n === 2) { if (to(mid.x, e.y + 9, mid.z, 2.5)) { fly.n = 3; fly.t = g.time; } return; }
    const s = men.find((q) => !d.seen.has(q)); keys(); if (s && d.battery > 12 && g.time - fly.t < 40) { const q = s.position; d.yaw = Math.atan2(q.x - p.x, q.z - p.z); d.tilt = Math.atan2(q.y + 1 - p.y, flat(q, p)); return; }
    if (performance.now() - (fly.e ?? 0) > 1500) { fly.e = performance.now(); g.input.sim('KeyE', true); setTimeout(() => g.input.sim('KeyE', false), 80); }
  };
  fly();
  Object.assign(window.__ch2, {
    's18_tower/drone': (t) => t.hold(),
    's18_tower/way': (t) => { const { g, hold, tap, walk } = t; if (!document.querySelector('.m18-plan')) return hold(); did.sheet = true; const q = g.ui.marks.get('way' + Math.max(0, ['cradle', 'lift', 'line'].indexOf(window.__way))); if (!q) return hold(); const p = typeof q.pos === 'function' ? q.pos() : q.pos; if (flat(g.player.position, p) < 0.9 && /^Take this way/.test(label(g))) { hold(); return void tap('KeyE', 0.9); } walk(p, 'way', false, 0.3); },
    's18_tower/up': (t) => {
      const { g, B, hold, tap } = t, P = g.player, D = data(B), way = D.keep?.way; did.way = way;
      if (P.roped) { if (way !== 'cradle') { did.line = true; return hold('KeyW'); } did.cradle = true; return /wait|still/.test(meter()) ? hold() : hold('KeyW'); }
      const card = document.querySelector('.m18-pass'), ask = document.querySelector('.m18-ask'); if (card) did.pass = card.querySelector('dl').textContent;
      if (ask) { hold(); const a = [...ask.querySelectorAll('span')].map((s) => s.lastChild.textContent), right = a.findIndex((x) => (did.pass ?? '').includes(x)); did.answer = window.__wrong ? 'wrong' : 'right'; return void tap('Digit' + (((right + (window.__wrong ? 1 : 0)) % 3) + 1), 0.9); }
      if (D.door?.some((s) => s.alive)) { did.door = true; return shoot(t, D.door); } g.input.mouse.right = false;
      if (/^(Get in|Take the lift|Pull|Show)/.test(label(g))) { hold(); return void tap('KeyE', 0.9); } const q = B.goal(); if (!q || P.state !== 'foot') return hold(); go(t, q, 'up', true, 0.5);
    },
    's18_tower/room': (t) => { const D = data(t.B); if (!D.top) return t.hold(); did.roof = t.g.player.position.y > 60; did.men = D.top.men.length; shoot(t, D.top.men); },
    's18_tower/bar': (t) => {
      const { g, B, hold, tap } = t, D = data(B), k = D.keep ?? {}, men = [...(D.top?.men ?? []), ...(D.waves ?? [])], pct = k.share ?? 0; did.lied = !!k.lied; did.pct = pct; did.waves = (D.waves ?? []).length;
      if (men.some((s) => s.alive)) return shoot(t, men); g.input.mouse.right = false;
      if (pct >= 100 || (window.__short && pct >= window.__short)) { const q = g.ui.marks.get('rope'); if (!q) return hold(); if (/rope|Leave/.test(label(g))) { hold(); return void tap('KeyE', 0.9); } return void go(t, typeof q.pos === 'function' ? q.pos() : q.pos, 'rope', true, 0.5); }
      hold(); if (!k.lied && D.waves) tap('KeyT', 2.5);
    },
    's18_tower/down': (t) => { const { g, B, hold, T } = t, P = g.player; if (P.roped) { did.rope = true; hold('KeyS'); if (T() - (did.pushT ?? 0) > 1.5) { did.pushT = T(); B.tap('Space'); } return; } const q = B.goal(); if (!q || P.state !== 'foot') return hold(); go(t, q, 'car', true, 1.5); },
  });
}
export const limit = 1500, half = 'bar', city = 'kabul', losses = 1;
const Q = '&city=kabul', ID = 's18_tower', begun = (t, step, secs = 150) => t.until('the mission runs in Kabul', (s) => { const r = window.__bot?.run?.(); return r && !r.over && __bot.step() === 's18_tower/' + s && !!r.data.world && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1; }, secs, step);
/** She stands on the open roof among them, and her friends hold their fire. */
export const lose = async (t) => { await t.open(`qa&mission=${ID}&step=3${Q}`); await begun(t, 'room'); await t.ev(() => { const g = __game; setInterval(() => { const w = __bot.run()?.data.world; if (w) { w.team.fire = 'hold'; for (const q of w.team.mates) if (q.deed !== 'stay') q.order('stay'); } }, 150); const s = __bot.run().data.top.men[3].position; g.player.teleport(s.x + 3, s.z + 3, 0, s.y + 0.1); g.input.mouse.leftHit = true; }); };
export const why = /badly hurt/;
const state = (t) => t.ev(() => { const g = __game, r = __bot.run(), D = r?.data ?? {}, P = g.player, up = (id) => D.world?.team.mates.find((q) => q.id === id)?.pos.y > 60; return { did: window.__did ?? {}, keep: D.keep, who: P.who, y: +P.position.y.toFixed(1), men: D.top?.men.length, arman: up('arman'), omid: up('omid'), farhad: up('farhad'), rode: D.rode, hauled: D.hauled && { secs: Math.round(D.hauled.secs) }, asked: D.asked, fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err }; });
/** From the sheet on: what `set` puts into the page decides the way; plays until `step` runs. */
const upTo = async (t, set, step, secs = 500) => { await t.p.addInitScript(set); await t.open(`qa&mission=${ID}&step=1${Q}`); if (!(await begun(t, 'way'))) return null; await t.autopilot(bots); if (!(await t.until('she is on the roof', (s) => __bot.step() === 's18_tower/' + s && __game.player.state === 'foot' && __game.player.position.y > 60, secs, step))) return null; await t.nap(1.5); return state(t); };
/** The second way and the short end: the pass read on the way, the right answer, the lift with all three; she leaves at 40 % and a part of the city stays watched. */
const lift = async (t) => {
  await t.p.addInitScript(() => { window.__way = 'lift'; window.__short = 40; }); let n = 0; await t.mission(ID, limit, async () => { if (!n++) await t.autopilot(bots); }, '&step=1' + Q);
  const a = await state(t), d = a.did, past = await t.ev(() => JSON.parse(localStorage.getItem('bamyan.sangar') ?? '{}').past);
  t.ok('played as Arezu without help', a.who === 'roya' && !a.tele.length && !a.err, JSON.stringify(a)); t.ok('the lift, with the right answer from the pass', d.way === 'lift' && d.answer === 'right' && !d.door, JSON.stringify(d)); t.ok('she left before the bar was full', d.pct >= 40 && d.pct < 100, String(d.pct));
  t.ok('a part of the city stays watched in later jobs', past?.watched > 0 && past.watched <= 60, JSON.stringify(past)); t.ok('down the glass on the rope', !!d.rope); t.ok('lost at most once', a.fails.length <= 1, a.fails.map((f) => f.join(' ')).join(' | '));
};
/** The wrong answer at the goods door: a fight below, and a roof that waits with two men more. */
const wrong = async (t) => { const a = await upTo(t, () => { window.__way = 'lift'; window.__wrong = true; }, 'room', 700); if (!a) return; t.ok('the wrong answer brings a fight at the door', a.did.answer === 'wrong' && a.did.door && a.asked?.right === false, JSON.stringify(a.did)); t.ok('the roof was warned: eight men', !!a.keep.warned && a.men === 8, JSON.stringify([a.keep, a.men])); t.ok('without help', !a.tele.length && !a.err, JSON.stringify(a)); };
/** The third way: the rope pulled through at the blind south end, and up it with Arman alone. */
const line = async (t) => { const a = await upTo(t, () => { window.__way = 'line'; }, 'room'); if (!a) return; t.ok('up the blind end on the rope', a.did.line && a.hauled?.secs > 5, JSON.stringify(a)); t.ok('Arman is up with her, Omid and Farhad wait below', a.arman && !a.omid && !a.farhad, JSON.stringify(a)); t.ok('nobody was warned: six men', !a.keep.warned && a.men === 6, JSON.stringify([a.keep, a.men])); t.ok('without help', !a.tele.length && !a.err, JSON.stringify(a)); };
/** Left in the middle of the drone flight and on the rope: she has her body and her camera again, and Kabul is as peaceful as before, with its cameras on. */
const calm = async (t) => {
  const left = async () => { await t.ev(() => { __game.missions.quit(); }); await t.until('the mission is left', () => (!__bot.run() || __bot.run().over) && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1, 60); await t.nap(4); return t.ev(async () => { const g = __game, P = g.player, C = (await import('/src/combat/index.ts')).combat(g), cams = (await import('/src/city/cameras.ts')).cameras; let things = 0; g.scene.traverse((o) => { if (/^t18/.test(o.name)) things++; }); return { guns: C.guns.own.length, men: C.men.size, foes: g.npcs.list.filter((n) => n.foe).length, kids: g.missions.kids, state: P.state, roped: !!P.roped, eye: !!document.querySelector('.t18-eye'), sheet: !!document.querySelector('.m18-plan, .m18-pass, .m18-ask'), meter: !!document.querySelector('.b-meter:not([hidden])'), dead: cams.dead, things, marks: [...g.ui.marks.keys()].filter((k) => /^(way|cam|room|desk|rope|foot|roof)/.test(k)).length }; }); };
  const fine = (f) => !f.guns && !f.men && !f.foes && f.kids === true && f.state === 'foot' && !f.roped && !f.eye && !f.sheet && !f.meter && !f.dead && !f.things && !f.marks;
  await t.open(`qa&mission=${ID}${Q}`); if (!(await begun(t, 'drone'))) return; await t.until('the drone flies', () => !!__bot.run()?.data.drone, 60); await t.nap(3); const a = await left(); t.ok('left in flight: her own eyes and body again, nothing of the job is left', fine(a), JSON.stringify(a));
  await t.open(`qa&mission=${ID}&step=5${Q}`); if (!(await begun(t, 'down'))) return; await t.until('she hangs on the rope', () => !!__game.player.roped, 60); await t.ev(() => { __game.input.sim('KeyS', true); }); await t.nap(4); await t.ev(() => { __game.input.sim('KeyS', false); }); const b = await left(); t.ok('left on the rope: on her feet in a peaceful Kabul, cameras on', fine(b), JSON.stringify(b));
};
export const jobs = { ['lift-' + ID]: lift, ['wrong-' + ID]: wrong, ['line-' + ID]: line, ['calm-' + ID]: calm };
