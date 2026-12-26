/** The robot of the third morning: walks from track to track by the shine alone, goes round behind the sheep, calls and listens, and sends the wolf. */
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), day = (B) => B.run()?.data?.s03, label = (g) => g.interact.current?.label?.[0] ?? '';
  const trail = (t) => { const T = day(t.B)?.trail; if (!T || T.done) return t.hold(); t.walk(T.at(), 'track' + T.next); };
  Object.assign((window.__ch2 ??= {}), {
    's03_bread/bridge': (t) => { if (/^Talk/.test(label(t.g))) { t.hold(); t.tap('KeyE', 1); return; } const q = t.B.goal(); if (!q) return t.hold(); /* along the road: straight on stand the houses at the bridge */ if (t.g.player.position.x > -344) return void t.walk({ x: -345.5, z: -87 }, 'road'); t.walk(q, 'herder', true, 1.6); },
    's03_bread/fields': trail, 's03_bread/west': trail, 's03_bread/hill': trail,
    's03_bread/sheep': (t) => {
      const { g, B, hold, walk, tap } = t, d = day(B), T = d?.trail, f = d?.flock; if (!T || !f || !B.goal()) return hold(); const p = g.player.position, open = T.signs.filter((_, i) => T.covered(i) < 1); if (!open.length || window.__idle) return hold(); const c = f.middle, S = (B.herd ??= {}); if (S.T !== T) { S.T = T; S.round = false; }
      if (!S.round) { const q = B.goal(); const wide = { x: -2442, z: -68 }; if (p.x > -2440 && !S.wide) { if (flat(p, wide) < 3) S.wide = true; else return walk(wide, 'wide'); } if (flat(p, q) < 2) S.round = true; return walk(q, 'round', true, 0.8); }
      const to = open.sort((a, b) => flat(a, c) - flat(b, c))[0], a = Math.atan2(to.x - c.x, to.z - c.z), back = { x: c.x - Math.sin(a) * 6, z: c.z - Math.cos(a) * 6 }; if (flat(c, to) > 5) tap('KeyE', 4); walk(back, 'drive', flat(p, back) > 5, 0.7);
    },
    's03_bread/call': (t) => { const { g, B, hold, walk, tap } = t; if (/^Give/.test(label(g))) { hold(); tap('KeyE', 1); return; } const q = B.goal(); if (!q) { hold(); tap('KeyH', 5); return; } walk(q, 'wolf', true, 1.8); },
    's03_bread/men': (t) => {
      const { g, B, hold, walk, tap } = t, o = B.obj(); if (window.__loud && /^Send|^Choose/.test(o)) { hold(); tap(/^Send/.test(o) ? 'Digit1' : 'Digit3', 3); return; } if (/^Send/.test(o)) { hold(); tap('Digit1', 3); return; } if (/^Choose/.test(o)) { hold(); tap('Digit2', 3); return; }
      if (/^Beat/.test(o)) return false; const q = B.goal(); if (!q) return hold(); walk(q, 'wheels', true, 1);
    },
    's03_bread/crates': (t) => { const { g, B, hold, walk, tap } = t; if (/^Let him/.test(label(g))) { hold(); tap('KeyE', 1); return; } const q = B.goal(); if (!q) return hold(); walk(q, 'crates', true, 1.5); },
  });
}
export const limit = 900, half = 'sheep', why = /hunters saw the tracks/;
/** Stands still until the hunters are there, which takes them two minutes. */
export const lose = async (t) => { await t.open('qa&mission=s03_bread&step=3'); await t.until('at the sheep', () => __bot.step() === 's03_bread/sheep' && /^Go round/.test(__bot.obj()) && !__bot.scene(), 90); await t.nap(30); };
/** The other way past the two men: with the fists and Gorgak. */
export const jobs = { 'fight-s03_bread': async (t) => { await t.open('qa&mission=s03_bread&step=6'); await t.until('at the men', () => __bot.step() === 's03_bread/men' && !__bot.scene(), 90); await t.ev(() => { window.__loud = true; }); await t.autopilot(bots); const r = await t.until('both are down', () => __bot.step() === 's03_bread/crates', 180); t.ok('beaten with Gorgak', !!r); t.ok('without help', await t.ev(() => !__bot.auto.tele.length && !__bot.auto.err), JSON.stringify(await t.ev(() => [__bot.auto.tele, __bot.auto.err, __bot.auto.fails]))); } };
/** One picture of the whole screen for each new goal, a moment after it has come up. */
export const look = async (t, s, seen) => { if (!process.env.SHOTS || s.sc || !s.o) return; const k = s.s + s.o.split(' / ')[0]; if (seen.has(k)) return; seen.add(k); await t.nap(1.5); await t.shot(`goal-${seen.size}-${s.s.split('/')[1]}`); };
