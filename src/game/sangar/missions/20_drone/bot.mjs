// How the robot plays Their Drone, with real keys only. window.__way: 'ram' goes through the gate; window.__land: 'lake' takes the other landing place; window.__crash: it is flown into the ground there.
export function bots() {
  window.__ch2 ??= {}; const did = (window.__did ??= {}), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), label = (g) => String(g.interact.current?.label ?? ''), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const pos = (g, id) => { const q = g.ui.marks.get(id); return q ? (typeof q.pos === 'function' ? q.pos() : q.pos) : null; };
  const look = (g, p, up = 1.15) => { const c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z; g.player.camera.yaw = Math.atan2(dx, dz); g.player.camera.pitch = Math.atan2(p.y + up - c.y, Math.hypot(dx, dz)); };
  const sees = (g, p, up = 1.15, from = g.camera.position, mask = 3, not) => { const c = from.clone(), d = c.clone().set(p.x, p.y + up, p.z).sub(c), l = d.length(); return !g.physics.raycast(c, d.divideScalar(l), l - 0.1, mask, not); };
  const mouth = (P) => { const q = P.position.clone(); q.y += P.crouching ? 0.95 : 1.4; return q; };
  /** What shows of a man, chest before head; 0 when something stands between. */
  const shows = (g, s) => { const m = mouth(g.player); for (const part of ['chest', 'eyes']) { const up = s[part](m.clone()).y - s.position.y; if (sees(g, s.position, up) && sees(g, s.position, up, m, 51)) return up; } return 0; };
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
    if (Math.abs((q.y ?? p.y) - p.y) > 2.5 || (flat(p, q) < 38 && open(p, q))) return q;
    const G = floor(g), { N, S, free } = G, cell = (o) => { const i = Math.floor((o.x - G.x0) / S), j = Math.floor((o.z - G.z0) / S); return i < 0 || j < 0 || i >= N || j >= N ? -1 : i * N + j; }, mid = (c) => ({ x: G.x0 + (Math.floor(c / N) + 0.5) * S, y: p.y, z: G.z0 + ((c % N) + 0.5) * S });
    const nearest = (o) => { let b = -1, e = 1e9; for (let c = 0; c < N * N; c++) if (free[c]) { const m = mid(c), l = flat(m, o); if (l < e) { e = l; b = c; } } return b; };
    /* far off: to the free square she can reach that lies nearest to it */ const a = nearest(p); let z = nearest(q); if (a < 0 || z < 0) return q; if (flat(p, q) >= 38) { const seen = new Uint8Array(N * N), R = [a]; seen[a] = 1; let e = 1e9; for (let h = 0; h < R.length; h++) { const c = R[h], l = flat(mid(c), q); if (l < e) { e = l; z = c; } for (const n of [c - N, c + N, c % N ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1]) if (n >= 0 && n < N * N && free[n] && !seen[n]) { seen[n] = 1; R.push(n); } } }
    const from = new Int32Array(N * N).fill(-1), Q = [z]; from[z] = z;
    for (let h = 0; h < Q.length && from[a] < 0; h++) { const c = Q[h], i = Math.floor(c / N), j = c % N; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + u, y = j + v, n = x * N + y; if (x < 0 || y < 0 || x >= N || y >= N || !free[n] || from[n] >= 0 || (u && v && !(free[i * N + y] && free[x * N + j]))) continue; from[n] = c; Q.push(n); } }
    if (from[a] < 0) return q; let c = a, best = mid(a); for (let n = 0; n < 40 && c !== z; n++) { c = from[c]; const m = mid(c); if (open(p, m)) best = m; } return c === z && flat(p, q) < 38 && open(p, q) ? q : best;
  };
  const go = (t, q, key, run = true, stop = 0.6) => { const p = t.g.player.position, d = flat(p, q); if (go.key !== key || t.T() - (go.last ?? -9) > 1 || flat(p, go.from ?? p) > 0.5) { go.from = { x: p.x, z: p.z }; go.since = t.T(); } go.last = t.T(); if (t.T() - go.since > 2.5 && go.at) { const l = flat(p, go.at) || 1; bumps.push({ x: p.x + ((go.at.x - p.x) / l) * 0.8, z: p.z + ((go.at.z - p.z) / l) * 0.8 }); if (bumps.length > 40) bumps.shift(); floor.G = null; go.t = -9; go.since = t.T(); did.bumps = (did.bumps ?? 0) + 1; } if (t.T() - (go.t ?? -9) > 0.5 || go.key !== key) { go.t = t.T(); go.key = key; go.at = next(t.g, q); } t.walk(go.at, key, run, go.at === q ? stop : 0.3); return d; };
  const fire = (t, every = 1.2) => { const { g, T } = t; g.input.mouse.right = true; t.hold(); if (g.player.arms?.load >= 0) return; if (T() - (fire.t ?? 0) > every) { fire.t = T(); g.input.mouse.leftHit = true; did.shots = (did.shots ?? 0) + 1; } };
  const self = (t) => { const { g, tap } = t, A = g.player.arms, w = A?.now; if (w && w.spare && (!w.rounds || (w.rounds <= 10 && w.spare >= 30))) { if (A.load < 0) tap('KeyR', 1.5); return true; } return false; };
  /** Badly hurt, she goes where none of them sees her and stays low: there the general robot binds her. */
  const cover = (t, men) => {
    const { g, hold, tap, T } = t, P = g.player, p = P.position; if (!(P.health < 60 && t.B.run()?.data.care?.count)) { cover.t = -9; return false; } if (T() - (cover.t ?? -9) > 2.5) {
      cover.t = T(); cover.at = null; const eyes = men.filter((s) => s.alive).map((s) => s.eyes(p.clone())), chest = p.clone(); chest.y += 0.8; for (const r of [0, 2, 4, 6, 9, 12, 16]) { for (let i = 0; i < (r ? 12 : 1) && !cover.at; i++) { const q = { x: p.x + Math.sin(i / 1.91) * r, z: p.z + Math.cos(i / 1.91) * r }; q.y = g.world.floorAt(q.x, q.z, p.y + 1); if (Math.abs(q.y - p.y) < 1.2 && (!r || sees(g, q, 0.8, chest)) && !eyes.some((e) => sees(g, q, 1, e))) cover.at = q; } if (cover.at) break; }
    }
    if (!cover.at) return false; g.input.mouse.right = false; if (flat(p, cover.at) > 0.8) go(t, cover.at, 'cover', !P.crouching, 0.6); else { hold(); if (!P.crouching) tap('KeyC', 0.9); } return true;
  };
  /** From where she stands if she sees one, else nearer (`come`: never nearer than this to where she began). */
  const shoot = (t, men, far = 60, stay = false) => {
    if (cover(t, men) || self(t)) return; const { g, hold, tap } = t, P = g.player, l = men.filter((s) => s.alive).sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position)), s = l.find((q) => flat(q.position, P.position) < far && shows(g, q));
    if (!s) { g.input.mouse.right = false; if (!l.length || stay) return hold(); if (P.crouching) tap('KeyC', 0.9); return void go(t, l[0].position, 'foe', flat(l[0].position, P.position) > 40, 0.9); }
    if (!P.crouching && flat(s.position, P.position) > 12) tap('KeyC', 0.9); look(g, s.position, shows(g, s)); fire(t);
  };
  const board = (t, v, key, run = true) => { const P = t.g.player, l = v.model.hw + 0.6, f = v.spec.seat[2], q = { x: v.position.x + v.left.x * l + v.fwd.x * f, y: v.position.y, z: v.position.z + v.left.z * l + v.fwd.z * f }; t.g.input.mouse.right = false; if (P.crouching) return void (t.hold(), t.tap('KeyC', 0.9)); if (flat(P.position, q) < 0.9) { t.hold(); t.tap('KeyF', 1.5); } else go(t, q, key + 'board', run, 0.4); };
  const press = (t, q, words, key, run = true) => { if (words.test(label(t.g))) { t.hold(); return void t.tap('KeyE', 0.9); } if (!q) return t.hold(); go(t, q, key, run, 0.5); };
  // ---- the yard, in its own metres: f to the gate, l to the left ----
  const Y = [{ x: -1588, z: 888, yaw: Math.PI }, { x: -1335, z: 120, yaw: -0.7 }, { x: -1004, z: 122, yaw: -2.1 }], DEEP = 16, WIDE = 19;
  const yard = (r) => Y[r.data.keep.yard % 3], at = (g, y, f, l) => { const x = y.x + Math.sin(y.yaw) * f + Math.cos(y.yaw) * l, z = y.z + Math.cos(y.yaw) * f - Math.sin(y.yaw) * l; return { x, y: g.world.floorAt(x, z), z }; }, inn = (y, p) => { const x = p.x - y.x, z = p.z - y.z; return { f: x * Math.sin(y.yaw) + z * Math.cos(y.yaw), l: x * Math.cos(y.yaw) - z * Math.sin(y.yaw) }; };
  /** Round the fence to the loose sheet. */
  const round = (t, y) => {
    const { g, tap } = t, P = g.player, q = inn(y, P.position), L = WIDE + 5; let to;
    if (q.f > -DEEP - 1.5 && Math.abs(q.l) < WIDE + 2.5) to = [DEEP + 7, L]; else if (q.f > -DEEP - 3.5 && !(q.l > WIDE + 2.5 && q.f < DEEP + 9)) to = [DEEP + 6, L]; else if (q.f > -DEEP - 3.5) to = [-DEEP - 5, L]; else to = Math.abs(q.l - 9) > 1 ? [-DEEP - 4.5, 9] : [-DEEP + 1.6, 9];
    const near = q.f < -DEEP && q.l < WIDE; if (near) to = Math.abs(q.l - 9) > 0.8 ? [-DEEP - 2.4, 9] : [-DEEP + 1.8, 9]; if (q.f < DEEP + 9 && !P.crouching) return void (t.hold(), tap('KeyC', 0.9));
    /* in only behind the back of the man on his round: till then beside the sheet, behind the fence */ const w = t.B.run().data.world.men.find((s) => s.alive && s.person.id === 'yard1'), b = w && inn(y, w.position); /* only from beside the sheet and as he sets out: who comes later meets him on his way back */ if (near && w && b.l > 8 && b.f > -8.6 && b.f < -3 && Math.cos(w.person.yaw - y.yaw) > 0.5) did.slip = t.T() + 9; if (near && w && !(did.slip > t.T())) return flat(P.position, at(g, y, -DEEP - 2.6, 5)) > 0.7 ? void go(t, at(g, y, -DEEP - 2.6, 5), 'hide', false, 0.5) : t.hold();
    go(t, at(g, y, ...to), 'round' + to, /* beside the fence her steps are heard */ q.f > DEEP + 9, 0.5);
  };
  /** A man from behind: low, and out of the way of those who eat. He who walks is met where he stands and looks away. */
  const behind = (t, y, s) => {
    const { g, hold, tap } = t, P = g.player, p = P.position, n = s.person, q = s.position; if (/quietly/i.test(label(g))) { hold(); did.hold = (did.hold ?? 0) + (tap('KeyE', 0.9) ? 1 : 0); return; } if (!P.crouching) return void (hold(), tap('KeyC', 0.9));
    const back = { x: q.x - Math.sin(n.yaw) * 0.75, y: q.y, z: q.z - Math.cos(n.yaw) * 0.75 }, dot = Math.sin(n.yaw) * (p.x - q.x) + Math.cos(n.yaw) * (p.z - q.z), d = flat(p, q), a = inn(y, p), b = inn(y, back);
    /* he comes: she waits behind the fence */ if (dot > 0.3 && d < 15 && n.speed > 0.2) { const h = at(g, y, -DEEP - 2.5, 7.2); return flat(p, h) > 0.7 ? void go(t, h, 'wait', false, 0.5) : hold(); }
    if (a.f < -DEEP && Math.abs(a.l - 9) > 0.9) return void go(t, at(g, y, -DEEP - 2.2, 9), 'in', false, 0.5); if (a.f < -DEEP + 1) return void go(t, at(g, y, -DEEP + 1.8, 9), 'in2', false, 0.5);
    const cross = (a.f < -3) !== (b.f < -3) && Math.abs(a.l - 11) > 1.2 && a.l > 1; go(t, cross ? at(g, y, a.f, 11.2) : a.f < 4 && b.f > 6 && a.l > 9 ? at(g, y, 7, 10.5) : back, 'behind', false, 0.2);
  };
  // ---- the pilot: the steps rest while she has no control, so this runs beside them, every frame ----
  const held = new Set(), keys = (...k) => { for (const q of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyC']) { const on = k.includes(q); if (on !== held.has(q)) { window.__game.input.sim(q, on); if (on) held.add(q); else held.delete(q); } } };
  const LINE = { field: [[5795.1, 713.7], [5974.9, 1126.3]], lake: [[5898.3, 2538.2], [5803.1, 2320.2]] }, N = {};
  /** Heading, height over the sea and speed, by keys alone. */
  const steer = (B, yaw, y, v, soft = 1) => {
    const f = B.f, e = wrap(yaw - Math.atan2(f.v.x, f.v.z)), bank = Math.max(-0.85, Math.min(0.85, -e * 1.5)), sp = f.v.length(), want = Math.max(-0.28, Math.min(0.22, ((y - f.p.y) / Math.max(40, sp * 3)) * soft)), k = [];
    if (B.want.bank < bank - 0.12) k.push('KeyD'); else if (B.want.bank > bank + 0.12) k.push('KeyA'); if (f.want < want - 0.025) k.push('Space'); else if (f.want > want + 0.025) k.push('KeyC'); if (sp < v - 1) k.push('KeyW'); else if (sp > v + 1 && f.throttle > 0.03) k.push('KeyS'); keys(...k);
  };
  const ahead = (g, f, far = 260) => { const l = Math.hypot(f.v.x, f.v.z) || 1; let h = -1e9; for (let d = 0; d <= far; d += 40) h = Math.max(h, g.world.heightAt(f.p.x + (f.v.x / l) * d, f.p.z + (f.v.z / l) * d)); return h; };
  const pilot = () => {
    requestAnimationFrame(pilot); const g = window.__game, r = g?.missions.run, s = r && !r.over ? r.data.sky : null, B = s?.bird; if (!B || B.lost || g.paused) { if (held.size) keys(); N.t = null; return; }
    const f = B.f, p = f.p, step = r.mission.steps[r.step].id, land = r.data.keep.land, ground = ahead(g, f); did.flown = Math.round(Math.max(did.flown ?? 0, p.x)); did.hits = B.hits; did.bursts = s.flak?.bursts ?? did.bursts; did.top = Math.max(did.top ?? 0, Math.round(B.high));
    if (step === 'fly') {
      const q = pos(g, 'sign'); if (!q) return keys(); let yaw = Math.atan2(q.x - p.x, q.z - p.z); const hot = s.flak?.guns.find((c) => c.mode === 'warn' || (c.mode === 'fire' && c.left > 1));
      /* a light stays on it: hard to one side, the side that leads nearer to the way */ if (hot) { if (N.gun !== hot) { N.gun = hot; N.side = wrap(yaw - Math.atan2(f.v.x, f.v.z)) > 0 ? 1 : -1; did.turned = (did.turned ?? 0) + 1; } yaw = Math.atan2(f.v.x, f.v.z) + N.side * 1.2; } else N.gun = null;
      return steer(B, yaw, ground + 62, 38);
    }
    if (step !== 'land') return keys();
    const [a, b] = LINE[land], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(m[0] - p.x, m[1] - p.z), lit = s.lit; did.land = land;
    if (!lit) { /* out to the circle and round it */ const o = Math.atan2(p.x - m[0], p.z - m[1]), R = 330, w = d > R + 160 ? o + Math.PI : o - Math.PI / 2 - Math.max(-0.7, Math.min(0.7, (d - R) / 160)); return steer(B, w, ground + 72, 30); }
    did.circle = true; if (window.__crash) { const w = Math.atan2(m[0] - p.x, m[1] - p.z); return d > 120 ? steer(B, w, g.world.heightAt(...m) + 40, 30) : keys('KeyC', 'KeyW'); }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, x = (p.x - a[0]) * ux + (p.z - a[1]) * uz, y = (p.x - a[0]) * uz - (p.z - a[1]) * ux, line = Math.atan2(ux, uz), h0 = g.world.heightAt(...a);
    N.leg ??= 'out'; if (N.leg === 'out') { const to = [a[0] - ux * 900, a[1] - uz * 900]; if (Math.hypot(to[0] - p.x, to[1] - p.z) < 170) N.leg = 'in'; return steer(B, Math.atan2(to[0] - p.x, to[1] - p.z), ground + 75, 30); }
    const e = wrap(line - Math.atan2(f.v.x, f.v.z)), go = line - Math.max(-0.6, Math.min(0.6, y / 50)); if (f.rolling) { did.touch = true; return keys('KeyS', ...(y > 1.5 && e < 0.05 ? ['KeyD'] : y < -1.5 && e > -0.05 ? ['KeyA'] : [])); }
    if (x > L * 0.72 && B.high > 4) { N.leg = 'out'; did.again = (did.again ?? 0) + 1; return; } const over = B.high; if (x > -60 && over < 4.5) { const k = ['KeyS']; if (f.want < -0.035) k.push('Space'); else if (f.want > -0.015) k.push('KeyC'); return keys(...k); }
    /* the stand of the stadium lies before the field */ steer(B, go, h0 + Math.max(2, land === 'field' ? (70 - x) * 0.12 : (20 - x) * 0.085), 23.5, 2.2);
  };
  pilot();
  Object.assign(window.__ch2, {
    's20_drone/plan': (t) => { const { g, hold } = t; if (!document.querySelector('.m20-plan')) return hold(); did.sheet = true; press(t, pos(g, 'pick' + (window.__way === 'ram' ? 1 : 0)), /^Take this way/, 'pick', false); },
    's20_drone/yard': (t) => {
      const { g, B, hold, tap, out } = t, r = B.run(), D = r.data, k = D.keep, P = g.player, o = B.obj(), y = yard(r), men = D.world?.men; if (!men) return hold(); did.way = k.way; did.yard = k.yard; if (!k.loud && t.T() - (did.tick ?? -9) > 1.5 && /sentr|^Get into the y/.test(o)) { did.tick = t.T(); const a = inn(y, P.position), q = men[1], b = inn(y, q.position), R = Math.round; (did.trail ??= []).push([R(t.T()), R(a.f), R(a.l), P.crouching ? 1 : 0, '|', R(b.f), R(b.l), R((q.person.yaw - y.yaw) * 57.3) % 360, +q.person.speed.toFixed(1), q.alive ? 1 : 0, go.key].join(' ')); if (did.trail.length > 60) did.trail.splice(20, 1); } if (k.loud && !did.woke && k.way === 'meal') { const a = (p) => { const q = inn(y, p); return [+q.f.toFixed(1), +q.l.toFixed(1)]; }; did.woke = { me: a(P.position), low: P.crouching, pace: +Math.hypot(P.velocity.x, P.velocity.z).toFixed(1), at: o.slice(0, 30), men: men.slice(0, 2).map((s) => [s.alive, ...a(s.position), +(((s.person.yaw - y.yaw) * 57.3) % 360).toFixed(0)]), bar: g.ui.objective?.meter ?? null }; } did.loud = !!k.loud;
      if (document.querySelector('.m20-plan')) { did.sheet2 = true; return press(t, pos(g, 'pick' + (window.__land === 'lake' ? 1 : 0)), /^Take this way/, 'pick', false); }
      if (/^Get into Sohrab/.test(o)) return board(t, r.cars.get('truck'), 'truck');
      if (/^Drive through/.test(o)) { const v = P.vehicle; if (!v) return board(t, r.cars.get('truck'), 'truck'); const a = inn(y, v.position), c = at(g, y, DEEP + 17, 0), to = did.lined || (Math.abs(a.l) < 2.5 && a.f < DEEP + 24) ? ((did.lined = true), at(g, y, 0, 0)) : c; const e = wrap(Math.atan2(to.x - v.position.x, to.z - v.position.z) - v.yaw), q = []; if (Math.abs(e) > 0.05) q.push(e > 0 ? 'KeyA' : 'KeyD'); const want = Math.abs(e) > 0.5 ? 4 : did.lined ? 9 : 6; if (did.rev > t.T()) return hold('KeyS', e > 0 ? 'KeyD' : 'KeyA'); if (Math.abs(v.speed) < 0.4) { did.stood ??= t.T(); if (t.T() - did.stood > 2.5) { did.stood = undefined; did.rev = t.T() + 2; } } else did.stood = undefined; if (v.speed < want) q.push('KeyW'); else if (v.speed > want + 2) q.push('KeyS'); return hold(...q); }
      if (P.vehicle) return out();
      if (/^Get into the yard/.test(o)) return round(t, y); if (/sentr/.test(o)) { const l = men.filter((s) => s.alive), w = l.find((s) => s.person.id === 'yard1') ?? l[0]; /* not beside the man at the gate, who would hear it */ if (l.length > 1 && flat(l[0].position, l[1].position) < 14) return P.crouching ? hold() : void (hold(), tap('KeyC', 0.9)); return w ? behind(t, y, w) : hold(); }
      if (/^Surprise/.test(o)) { if (/^Hands up/.test(label(g))) { hold(); did.up = true; return void tap('KeyE', 0.9); } if (!P.crouching) return void (hold(), tap('KeyC', 0.9)); return void go(t, at(g, y, -3, 9.3), 'cloth', false, 0.4); }
      if (/^Guards? left|^One guard/.test(o)) { did.fight = true; return shoot(t, men); } g.input.mouse.right = false; if (/^Open the controls/.test(o)) { if (P.crouching) return void (hold(), tap('KeyC', 0.9)); return press(t, B.goal(), /^Open the controls/, 'van'); } hold();
    },
    's20_drone/fly': (t) => t.hold(), 's20_drone/land': (t) => t.hold(),
    's20_drone/load': (t) => {
      const { g, B, hold, tap } = t, r = B.run(), D = r.data, P = g.player, o = B.obj(), men = D.world?.men; if (!men) return hold(); did.end = D.keep.end; const near = men.filter((s) => s.alive && flat(s.position, P.position) < 45 && shows(g, s));
      if (near.length) { did.held = true; return shoot(t, men, 60, true); } g.input.mouse.right = false; const low = () => { if (!P.crouching) return false; hold(); tap('KeyC', 0.9); return true; };
      if (/^Fold/.test(o)) { if (low()) return; const q = pos(g, 'pin0') ?? pos(g, 'pin1'); if (/^Pull/.test(label(g))) did.pins = (did.pins ?? 0) + 1; return press(t, q, /^Pull the pin/, 'pin'); } if (/^Hook/.test(o)) return low() ? null : press(t, B.goal(), /^Hook/, 'hook'); if (/^Cut/.test(o)) return press(t, B.goal(), /^Cut/, 'cut'); if (/^Bring/.test(o)) return low() ? null : press(t, B.goal(), /^Put/, 'bring');
      if (/^Keep them/.test(o)) { const a = men.filter((s) => s.alive); return a.length ? shoot(t, a, 75, true) : hold(); } if (/^Get into Sohrab/.test(o)) return P.vehicle ? hold() : board(t, r.cars.get('truck'), 'truck'); hold();
    },
    's20_drone/out': (t) => { const { g, B, hold, drive } = t, v = g.player.vehicle, q = B.goal(); did.end = B.run()?.data.keep.end; if (!v) { const c = B.run()?.cars.get('truck'); return c ? board(t, c, 'truck') : hold(); } if (/^Drive to the street/.test(B.obj())) { /* straight over the open field */ const e = wrap(Math.atan2(q.x - v.position.x, q.z - v.position.z) - v.yaw), s = Math.abs(v.speed), far = Math.hypot(q.x - v.position.x, q.z - v.position.z); did.street = Math.round(far); if (did.back > t.T()) return hold('KeyS', e > 0 ? 'KeyD' : 'KeyA'); if (s < 0.5) { did.still ??= t.T(); if (t.T() - did.still > 2.5) { did.still = undefined; did.back = t.T() + 2; } } else did.still = undefined; return hold(...(Math.abs(e) > 0.06 ? [e > 0 ? 'KeyA' : 'KeyD'] : []), s < (Math.abs(e) > 0.5 ? 5 : far < 40 ? 6 : 11) ? 'KeyW' : s > 13 ? 'KeyS' : ''); } if (!q || !/^Drive out/.test(B.obj())) return hold(); did.drove = true; drive(q, 0, 17); },
  });
}
export const limit = 1500, half = 'fly', city = 'kabul', losses = 2;
const Q = '&city=kabul', ID = 's20_drone', begun = (t, step, secs = 150) => t.until('the mission runs in Kabul', (s) => { const r = window.__bot?.run?.(); return r && !r.over && __bot.step() === 's20_drone/' + s && !!(r.data.world || r.data.sky) && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1; }, secs, step);
/** Nobody flies it: straight on and down into the city. */
export const lose = async (t) => { await t.open(`qa&mission=${ID}&step=2${Q}`); await begun(t, 'fly'); await t.ev(() => { __game.input.sim('KeyC', true); __game.input.sim('KeyW', true); }); };
export const why = /drone/;
const state = (t) => t.ev(() => { const r = __bot.run(), P = __game.player; return { did: window.__did ?? {}, keep: r?.data.keep, who: P.who, fails: __bot.auto.fails, tele: __bot.auto.tele, err: __bot.auto.err, past: JSON.parse(localStorage.getItem('bamyan.sangar') ?? '{}').past }; });
const play = async (t, set, from, secs = limit) => { await t.p.addInitScript(set); let n = 0; await t.mission(ID, secs, async () => { if (!n++) await t.autopilot(bots); }, from + Q); const a = await state(t); t.ok('played as Arezu without help', a.who === 'roya' && !a.tele.length && !a.err, JSON.stringify(a)); t.ok('lost at most twice', a.fails.length <= 2, a.fails.map((f) => f.join(' ')).join(' | ')); return a; };
/** Through the gate, then the lake shore; the whole drone comes home. */
const ram = async (t) => { const a = await play(t, () => { window.__way = 'ram'; window.__land = 'lake'; }, '&step=1&way=ram&yard=1'); t.ok('through the gate and a fight in the yard', a.did.way === 'ram' && a.did.lined && a.did.fight, JSON.stringify(a.did)); t.ok('landed on the lake shore', a.did.land === 'lake' && a.did.touch, JSON.stringify(a.did)); t.ok('the whole drone is theirs', a.past?.drone === 1, JSON.stringify(a.past)); };
/** Flown into the ground at the landing place: only the camera is saved. */
const wreck = async (t) => { const a = await play(t, () => { window.__crash = true; }, '&step=3&land=field', 700); t.ok('only its camera is saved', a.did.end === 'camera' && a.past?.drone === 2, JSON.stringify(a)); };
/** The quiet way in each of the other yards, up to the flight. */
const quiet = (yard) => async (t) => { await t.open(`qa&mission=${ID}&step=1&way=meal&yard=${yard}${Q}`); if (!(await begun(t, 'yard'))) return; await t.autopilot(bots); await t.until('the yard is theirs', () => __bot.step() === 's20_drone/fly', 420); const a = await state(t); t.ok('quietly, hands up at the cloth', !a.keep?.loud && a.did.up && a.did.hold >= 2, JSON.stringify(a)); t.ok('without help', !a.tele.length && !a.err, JSON.stringify(a.tele)); };
/** The gate in the other two yards, up to the flight. */
const gate = (yard) => async (t) => { await t.open(`qa&mission=${ID}&step=1&way=ram&yard=${yard}${Q}`); if (!(await begun(t, 'yard'))) return; await t.ev(() => { window.__way = 'ram'; }); await t.autopilot(bots); await t.until('the yard is theirs', () => __bot.step() === 's20_drone/fly', 420); const a = await state(t); t.ok('with the truck through the gate', a.did.lined && a.did.fight && !a.tele.length, JSON.stringify(a)); };
/** Left in flight and at the loading: her own eyes and body again, and nothing of the job stays. */
const calm = async (t) => {
  const left = async () => { await t.ev(() => { __game.missions.quit(); }); await t.until('the mission is left', () => (!__bot.run() || __bot.run().over) && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1, 60); await t.nap(4); return t.ev(() => { const g = __game, P = g.player; return { men: g.npcs.list.filter((n) => n.foe).length, state: P.state, seen: P.root.visible, mode: P.camera.mode, aboard: !!P.aboard, hud: !!document.querySelector('.d20,.m20-plan'), drone: !!g.scene.getObjectByName('d20-drone'), cars: g.vehicles.list.filter((v) => v.story && /^(truck|van|taxi\d|flak)/.test(v.id)).length, things: g.scene.children.filter((o) => o.name.startsWith('d20')).length }; }); };
  const fine = (f) => !f.men && f.state === 'foot' && f.seen && f.mode === 'follow' && !f.aboard && !f.hud && !f.drone && !f.cars && !f.things;
  await t.open(`qa&mission=${ID}&step=2&land=field${Q}`); if (!(await begun(t, 'fly'))) return; await t.nap(5); const a = await left(); t.ok('left in flight: her own eyes and body again, nothing of the job stays', fine(a), JSON.stringify(a));
  await t.open(`qa&mission=${ID}&step=4&land=lake${Q}`); if (!(await begun(t, 'load'))) return; await t.nap(5); const b = await left(); t.ok('left at the loading: nothing of the job stays', fine(b), JSON.stringify(b));
};
export const jobs = { ['ram-' + ID]: ram, ['wreck-' + ID]: wreck, ['quiet1-' + ID]: quiet(0), ['quiet2-' + ID]: quiet(1), ['quiet3-' + ID]: quiet(2), ['gate1-' + ID]: gate(0), ['gate3-' + ID]: gate(2), ['calm-' + ID]: calm };
