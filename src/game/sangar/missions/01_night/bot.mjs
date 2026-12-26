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
    's01_night/taken': (t) => { const { g, B, hold, walk } = t, q = B.goal(); if (!q || flat(q, g.player.position) < 6) return hold(); low(t, false); walk(q, 'taken'); },
    's01_night/store': (t) => { const { g, B, hold, walk, tap } = t, q = B.goal(); if (/^Stand/.test(B.obj?.() ?? '')) tap('KeyC', 1); if (/^(Pick up the glasses|Feel under|Open the door)/.test(label(g))) { hold(); tap('KeyE', 0.8); return; } if (!q) return hold(); walk(q, 'store' + Math.round(q.x * 3), false, 1); },
    's01_night/fire': (t) => { const { g, B, hold, walk, tap } = t, q = B.goal(); if (/^Sit down/.test(label(g))) { hold(); tap('KeyE', 0.8); return; } if (!q) return hold(); low(t, false); walk(q, 'fire' + Math.round(q.x), false, 1.4); },
  });
}
export const limit = 600, half = 'bazaar', why = /doctor|help|Jan/;
/** Stands in the biggest fire until it is too much. */
export const lose = async (t) => { await t.open('qa&mission=s01_night&step=3'); await t.until('in the bazaar', () => __bot.step() === 's01_night/bazaar' && !__bot.scene(), 90); await t.ev(() => { const f = __bot.run().data.s01.fires.list[1].at; setInterval(() => { if (__game.player.state === 'foot') __game.player.teleport(f.x, f.z); }, 300); }); };
/** As he plays it: no test address, New game from the title, beaten once in every step, then on into the second mission without a card. */
export const jobs = {
  'menu-s01_night': async (t) => {
    const next = () => t.ev(async () => { const { next: n } = await import('/src/core/next.ts'); return { on: n.on, test: n.test }; });
    await t.open(''); t.ok('the old view at the title', !(await next()).on); await t.nap(1); await t.p.click('[data-id=sangar]');
    if (!(await t.until('it begins', () => __bot.step() === 's01_night/wake', 90))) return;
    const a = await next(); t.ok('the new view in the mission, no test', a.on && !a.test, JSON.stringify(a));
    await t.until('he walks', () => !__bot.scene() && __game.player.state === 'foot', 60); await t.p.keyboard.press('KeyN', { delay: 120 }); await t.nap(0.5); t.ok('N does nothing', (await next()).on);
    await t.ev(() => { const w = (window.__lost = { beaten: [], cards: [] }); let at = 0; __game.on('mission:pass', () => (w.pass = __game.time)); setInterval(() => { const g = __game, s = __bot.step(), r = __bot.run(), c = document.querySelector('.b-banner.end'); if (w.pass && c?.offsetParent) w.cards.push(c.innerText.slice(0, 60)); if (!r || r.over || !/^s01/.test(s) || !r.mission.steps[r.step].back && r.step || w.beaten.includes(s) || __bot.scene() || g.player.state !== 'foot') return (at = 0); if (!at) at = g.time; else if (g.time - at > 6) { w.beaten.push(s); at = 0; g.player.damage(1e4); } }, 200); });
    let n = 0; await t.play(limit + 300, async () => { if (!n++) await t.autopilot(bots); }, () => t.passed('s01_night'));
    const lost = await t.ev(() => __lost.beaten); t.ok('played to the end, beaten once in every step', (await t.passed('s01_night')) && lost.length > 3, lost.join(' '));
    t.ok('the second mission begins', !!(await t.until('mission two', () => /^s02_latif/.test(__bot.step()), 60))); const c = await t.ev(() => __lost.cards); t.ok('no card between', !c.length, c[0]); t.ok('the old view there', !(await next()).on);
  },
};
