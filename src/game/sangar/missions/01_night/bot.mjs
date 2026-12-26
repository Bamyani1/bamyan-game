/** The robot of the first night: gives the bread, runs home to river, lies low when headlights come, sends the wolf, frees the old man, creeps up at the gate, and lets Latif out. */
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), night = (B) => B.run()?.data?.s01;
  const low = ({ g, tap }, on) => { if (g.player.crouching !== on) tap('KeyC', 0.7); };
  const label = (g) => g.interact.current?.label ?? '';
  Object.assign((window.__ch2 ??= {}), {
    's01_night/wake': (t) => { const q = t.B.goal(); if (/^Give/.test(label(t.g))) { t.hold(); t.tap('KeyE', 1); return; } if (!q) return t.hold(); t.walk(q, 'wake' + Math.round(q.x)); },
    's01_night/road': (t) => {
      const { g, B, hold, walk } = t, n = night(B), p = g.player.position, q = B.goal(); if (!q || !n) return hold(); if (n.eyes.hot > 0 || (/trucks pass/.test(B.obj()) && flat(q, p) < 2)) { low(t, true); return hold(); } low(t, false); walk(q, 'road' + Math.round(q.x));
    },
    's01_night/river': (t) => {
      const { g, B, hold, walk, tap } = t, n = night(B), q = B.goal(); if (!q || !n) return hold(); if (/^Send/.test(label(g))) { hold(); low(t, true); tap('KeyE', 1); return; } if (!n.barked) { hold(); return low(t, true); } low(t, false); walk(q, 'river');
    },
    's01_night/bazaar': (t) => { const { g, B, hold, walk, tap } = t, q = B.goal(); if (/^Lift/.test(label(g))) { hold(); tap('KeyE', 0.8); return; } if (!q) return hold(); low(t, false); walk(q, 'bazaar' + Math.round(q.x)); },
    's01_night/gate': (t) => {
      const { g, B, hold, walk, tap } = t, n = night(B), M = g.input.mouse; if (!n) return hold(); if (/^Knock/.test(label(g))) { hold(); M.right = false; tap('KeyE', 0.6); return; }
      const L = B.run().data.lamp, r = B.run().data.rifle, c = g.player.camera; if (L && !L.cut && r?.out && r.shots < 2 && g.time - (L.bot ??= g.time) < 9 /* else with his fists */ && !window.__loud && !n.guards.some((m) => m.n.hostile)) { hold(); low(t, true); const e = g.camera.position, x = L.lens.x - e.x, y = L.lens.y - e.y, z = L.lens.z - e.z; c.yaw = Math.atan2(x, z); c.pitch = Math.atan2(y, Math.hypot(x, z)); M.right = true; if (r.ready && r.guns?.k > 0.95) M.leftHit = true; return; } M.right = false;
      const men = n.guards.filter((m) => !m.n.down); if (!men.length || men.some((m) => m.n.hostile) || window.__loud) { low(t, false); return false; } low(t, true); const m = men.sort((a, b) => flat(a.n.position, g.player.position) - flat(b.n.position, g.player.position))[0].n, y = m.yaw; walk({ x: m.position.x - Math.sin(y) * 0.9, y: m.position.y, z: m.position.z - Math.cos(y) * 0.9 }, 'man', false, 0.4);
    },
    's01_night/taken': (t) => { const { g, B, hold, walk, tap } = t, q = B.goal(); if (/^(Pick up the glasses|Look under|Unlock)/.test(label(g))) { hold(); tap('KeyE', 0.8); return; } if (!q) return hold(); walk(q, 'taken' + Math.round(q.x * 3), false, 1); },
  });
}
export const limit = 600, half = 'bazaar', why = /doctor|help|Jan/;
/** Stands in the biggest fire until it is too much. */
export const lose = async (t) => { await t.open('qa&mission=s01_night&step=3'); await t.until('in the bazaar', () => __bot.step() === 's01_night/bazaar' && !__bot.scene(), 90); await t.ev(() => { const f = __bot.run().data.s01.fires.list[1].at; setInterval(() => { if (__game.player.state === 'foot') __game.player.teleport(f.x, f.z); }, 300); }); };
