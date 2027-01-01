// How the robot plays Three Hills, with real keys only. An entry that returns false leaves the moment to the autopilot, which walks to the marker.
export function bots() {
  window.__ch2 ??= {}; const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), label = (g) => String(g.interact.current?.label ?? ''), D = (B) => B.run()?.data;
  const press = ({ g, hold, tap }, re) => { if (!re.test(label(g))) return false; hold(); tap('KeyE', 0.9); return true; };
  const look = (g, p, up = 1.15) => { const c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z; g.player.camera.yaw = Math.atan2(dx, dz); g.player.camera.pitch = Math.atan2(p.y + up - c.y, Math.hypot(dx, dz)); };
  const sees = (g, p, up = 1.15, from = g.camera.position) => { const c = from.clone(), d = c.clone().set(p.x, p.y + up, p.z).sub(c), l = d.length(); return !g.physics.raycast(c, d.divideScalar(l), l - 0.1); };
  /** What shows of a man, chest before head: over sandbags only the head of one who kneels. Metres above his feet, 0 when nothing does, or when the big gun or a sandbag stands before his own barrel. */
  const shows = (g, s) => { const P = g.player, mouth = P.position.clone(); mouth.y += P.crouching ? 0.95 : 1.4; for (const part of ['chest', 'eyes']) { const up = s[part](mouth.clone()).y - s.position.y; if (sees(g, s.position, up) && sees(g, s.position, up, mouth)) return up; } return 0; };
  /** Along the way that the mission shows, until he is near the gun; true while he walks. */
  const come = (t, post) => { const { g, walk } = t, P = g.player.position, h = post.h, gun = { x: h.gun[0], z: h.gun[1] }; /* after a loss there is a new post, and he begins again */ if (come.post !== post) { come.post = post; come.i = 0; } const q = h.way[come.i]; if (!q || flat(P, gun) < 14) return false; const p = { x: q[0], y: P.y, z: q[1] }; if (flat(P, p) < 2.5) { come.i++; return true; } walk(p, 'way' + come.i, !g.player.crouching, 0.5); return true; };
  /** Round the gun and the sandbags, not into them: the next point on the way to `q`. */
  const round = (post, p, q) => { for (const [x, z] of post ? [post.h.gun, ...post.h.bags.map((b) => b.at)] : []) { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, t = ((x - p.x) * dx + (z - p.z) * dz) / l, side = ((x - p.x) * dz - (z - p.z) * dx) / l; if (t < 0.3 || t > Math.min(9, l - 0.4) || Math.abs(side) > 2.4) continue; const k = side > 0 ? 1 : -1; return { x: x - (k * dz * 4) / l, y: q.y, z: z + (k * dx * 4) / l }; } return q; };
  /** The same way back, not straight through the walls beside it; false at its end. */
  const home = (t, post) => { const P = t.g.player.position, l = [...post.h.way].reverse(); if (home.post !== post) { home.post = post; home.i = 0; } const q = l[home.i]; if (!q) return false; const p = { x: q[0], y: P.y, z: q[1] }; if (flat(P, p) < 2.5) home.i++; t.walk(round(post, P, p), 'home' + home.i, true, 0.5); };
  /** Badly hurt, he goes where none of them sees him, and stays down until his breath is back; false when he is well or there is no such place. */
  const cover = (t, men) => {
    const { g, hold, tap, walk, T } = t, P = g.player, p = P.position; cover.on = P.health < 60 && !!t.B.run()?.data.care?.count; if (!cover.on) { cover.t = -9; return false; } if (T() - (cover.t ?? -9) > 2.5) {
      cover.t = T(); cover.at = null; const eyes = men.filter((s) => s.alive).map((s) => s.eyes(p.clone())), chest = p.clone(); chest.y += 0.8; for (const r of [0, 2, 4, 6, 9, 12]) { for (let i = 0; i < (r ? 12 : 1) && !cover.at; i++) { const q = { x: p.x + Math.sin(i / 1.91) * r, z: p.z + Math.cos(i / 1.91) * r }; q.y = g.world.floorAt(q.x, q.z, p.y + 1); if (Math.abs(q.y - p.y) < 1.2 && (!r || sees(g, q, 0.8, chest)) && !eyes.some((e) => sees(g, q, 1, e))) cover.at = q; } if (cover.at) break; }
    }
    if (!cover.at) return false; g.input.mouse.right = false; if (flat(p, cover.at) > 0.8) walk(cover.at, 'cover', !P.crouching, 0.6); else { hold(); if (!P.crouching) tap('KeyC', 0.9); } return true;
  };
  /** His last rounds are gone: he picks up a gun of the fallen, there is always something left in it. False when he has enough or none lies near. */
  const fetch = (t) => {
    const { g, hold, tap, walk, T } = t, P = g.player, A = P.arms; if (!A || A.own.reduce((n, w) => n + w.rounds + w.spare, 0) > 2) return false; if (fetch.key && T() - fetch.t > 15) { (fetch.no ??= new Set()).add(fetch.key); fetch.key = ''; }
    const far = (q) => flat(q.m.o.position, P.position), q = A.war.drops.list.filter((d) => d.rounds > 0 && !fetch.no?.has(d.key) && far(d) < 45 && Math.abs(d.m.o.position.y - P.position.y) < 5).sort((a, b) => far(a) - far(b))[0]; if (!q) return false; if (fetch.key !== q.key) { fetch.key = q.key; fetch.t = T(); }
    g.input.mouse.right = false; if (/^Pick up/.test(label(g))) { hold(); tap('KeyE', 0.9); return true; } if (P.crouching) tap('KeyC', 0.9); walk({ x: q.m.o.position.x, y: P.position.y, z: q.m.o.position.z }, q.key, far(q) > 5, 0.3); return true;
  };
  /** From where he stands if he sees one, else nearer. */
  const shoot = (t, men, stay = false, post = null) => {
    if ((!stay && cover(t, men)) || fetch(t)) return; const { g, hold, tap, walk, T } = t, P = g.player, l = men.filter((s) => s.alive).sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position)), s = l.find((q) => flat(q.position, P.position) < (stay ? 62 : 32) && shows(g, q)); if (!s) { g.input.mouse.right = false; if (stay || !l.length || P.health < 65) return hold(); if (P.crouching) tap('KeyC', 0.9); return void walk(round(post, P.position, l[0].position), 'foe', false, 0.9); /* close enough to see him, whatever he kneels behind */ }
    /* neither hits the other round the corner: as a person would, he goes to another place */ if (shoot.n !== l.length) { shoot.n = l.length; shoot.since = T(); } if (!stay && T() - shoot.since > 14) { if (T() - shoot.since > 18) shoot.since = T(); g.input.mouse.right = false; if (P.crouching) tap('KeyC', 0.9); return void walk(round(post, P.position, l[0].position), 'other', false, 0.9); }
    look(g, s.position, shows(g, s)); g.input.mouse.right = true; hold(); if (P.gun?.reloading) return; /* the shield of the gun or a sandbag before him takes the bullet: he waits until the cross is on the man */ if (!stay && !P.arms?.foe) return; if (T() - (shoot.t ?? 0) > 1.3) { shoot.t = T(); g.input.mouse.leftHit = true; }
  };
  /** Behind his back, slowly, and then the key. */
  const creep = (t, post) => {
    if (come(t, post)) return; const { g, hold, tap, walk } = t, P = g.player, s = post.men.filter((q) => q.alive).sort((a, b) => flat(a.position, P.position) - flat(b.position, P.position))[0]; g.input.mouse.right = false; if (!s) return hold(); if (press(t, /^Hold him/)) return; if (!P.crouching) { tap('KeyC', 0.9); return; } if (flat(s.position, P.position) > 6) { const y = s.person.yaw; return void walk({ x: s.position.x - Math.sin(y) * 4, y: s.position.y, z: s.position.z - Math.cos(y) * 4 }, 'near', false, 0.6); } const y = s.person.yaw; walk({ x: s.position.x - Math.sin(y) * 1.1, y: s.position.y, z: s.position.z - Math.cos(y) * 1.1 }, 'back', false, 0.25);
  };
  const strike = (t) => {
    const { g, B, hold, tap, walk } = t, d = D(B), o = B.obj(), P = g.player, post = [...(d.world?.posts.values() ?? [])].find((p) => p.near); if (!post) return false; if (/^Send your friends/.test(o)) { const q = B.goal(); if (!q) return hold(); if (flat(q, P.position) > 50) { if (!come(t, post)) walk(q, 'wall'); return; } look(g, q, 0.05); hold(); tap('KeyZ', 1.5); return; }
    if (/^(Take the firing pin|Go on to)/.test(o)) g.input.mouse.right = false; if (/^Take the firing pin/.test(o)) { if (P.crouching) return void tap('KeyC', 0.9); if (press(t, /pin/)) return; const q = B.goal(), r = q && round(post, P.position, q); return r && r !== q ? void walk(r, 'round', false, 0.6) : false; } if (/^Go on to/.test(o)) return home(t, post); if (!post.left) return hold(); if (post.alert || window.__loud) { const seen = post.men.some((q) => q.alive && flat(q.position, P.position) < 32 && shows(g, q)); if (!seen && P.health >= 65 && come(t, post)) return; return shoot(t, post.men, false, post); } return creep(t, post);
  };
  /** A glass that has a clear line to him glints: a few steps aside at once, best to where that one does not see him, never far from the gun, until it is dark again. */
  const dodge = (t, h) => {
    const { g, walk } = t, p = g.player.position, gun = { x: -594, z: 300 }, chest = p.clone(); chest.y += 0.8; if (!dodge.s?.alive || !dodge.s.glint) dodge.s = null;
    const s = dodge.s ? null : h.men.find((q) => q.alive && q.glint && sees(g, p, 1.3, q.eyes(p.clone()))); if (s) { dodge.s = s; const e = s.eyes(p.clone()), l = flat(e, p); dodge.to = [3, 4.5].flatMap((r) => Array.from({ length: 12 }, (_, i) => ({ x: p.x + Math.sin(i / 1.91) * r, z: p.z + Math.cos(i / 1.91) * r, r }))).map((q) => ({ ...q, y: g.world.floorAt(q.x, q.z, p.y + 1) })).filter((q) => Math.abs(q.y - p.y) < 1.2 && flat(q, gun) < 12 && sees(g, q, 0.8, chest)).map((q) => ({ q, n: (sees(g, q, 1.3, e) ? 5 : 0) + Math.abs((q.x - p.x) * (e.x - p.x) + (q.z - p.z) * (e.z - p.z)) / q.r / l })).sort((a, b) => a.n - b.n)[0]?.q; }
    if (!dodge.s || !dodge.to || flat(dodge.to, p) < 0.8) return false; g.input.mouse.right = false; walk(dodge.to, 'aside', true, 0.6); return true;
  };
  const guard = (t) => { const { g, B, hold, walk } = t, h = D(B).hold, P = g.player, at = { x: -590, z: 311.4, y: P.position.y }; if (!h) return hold(); if (dodge(t, h)) return; if (h.truck && !h.truck.fate && h.truck.mode === 'hold' && !h.men.some((s) => s.alive && flat(s.position, P.position) < 22)) { const c = h.truck.car.position; look(g, c, 0.7); g.input.mouse.right = true; hold(); if (t.T() - (guard.t ?? 0) > 1.3) { guard.t = t.T(); g.input.mouse.leftHit = true; } return; } if (flat(P.position, at) > 3) { g.input.mouse.right = false; return void walk(at, 'bags', true, 1); } shoot(t, h.men, true); };
  Object.assign(window.__ch2, {
    's10_hills/plan': (t) => { t.hold(); if (document.querySelector('.xb.hills')) { const p = D(t.B).plan, w = window.__order; /* window.__order: 'all' or three hills */ if (w === 'all' && p.phase === 'mode' && !p.sel) return void t.tap('KeyS', 1); t.tap('KeyE', 1.1); } },
    's10_hills/first': strike, 's10_hills/second': strike, 's10_hills/third': strike,
    's10_hills/dig': (t) => { const { g, B, hold, tap } = t, o = B.obj(); g.input.mouse.right = false; if (press(t, /^Refill/.test(o) ? /^Take ammunition/ : /^Switch/.test(o) ? /^Turn/ : /^$/)) return; if (/^Send your friends/.test(o)) { look(g, B.run().data.sideA ?? { x: -600, y: 58.4, z: 311.2 }, 0.1); hold(); return void tap('KeyZ', 1.6); } return false; },
    's10_hills/wave1': guard, 's10_hills/wave2': guard,
  });
}
export const limit = 2400, half = 'third';
/** He stands in the open and does nothing. */
export const lose = async (t) => { await t.open('qa&mission=s10_hills&step=5'); await t.until('the first wave', () => __bot.step() === 's10_hills/wave1' && __bot.run().data.hold?.left, 90); await t.ev(() => { for (const q of __bot.run().data.world.team.mates) q.soldier.rest(true); __game.player.teleport(-560, 318, 1.5); }); };
export const why = /badly hurt|too far away|reached the gun|firing pin/;
