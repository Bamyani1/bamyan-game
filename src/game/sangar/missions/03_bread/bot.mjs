import { idle, rude as rudeKit, tries } from '../../../../../tools/qa/rude.mjs';
/** The robot of the third morning: walks from track to track by the shine alone, goes round behind the sheep, calls and listens, and sends the wolf. */
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), day = (B) => B.run()?.data?.s03, label = (g) => g.interact.current?.label?.[0] ?? '', /* without the line over every goal */ task = (B) => B.obj().replace(/^Find Gorgak \/ /, '');
  const trail = (t) => { const T = day(t.B)?.trail; if (!T || T.done) return t.hold(); t.walk(T.at(), 'track' + T.next); };
  Object.assign((window.__ch2 ??= {}), {
    's03_bread/west': (t) => { if (/^Talk/.test(label(t.g))) { t.hold(); t.tap('KeyE', 1); return; } if (/^Talk/.test(task(t.B))) { const q = t.B.goal(); return q ? void t.walk(q, 'herder', true, 1.6) : t.hold(); } trail(t); }, 's03_bread/hill': trail,
    's03_bread/sheep': (t) => {
      const { g, B, hold, walk, tap } = t, d = day(B), T = d?.trail, f = d?.flock; if (!T || !f || !B.goal()) return hold(); const p = g.player.position, open = T.signs.filter((_, i) => T.covered(i) < 1); if (!open.length || window.__idle) return hold(); const c = f.middle, S = (B.herd ??= {}); if (S.T !== T) { S.T = T; S.round = false; }
      if (!S.round) { const q = B.goal(); const wide = { x: -2442, z: -68 }; if (p.x > -2440 && !S.wide) { if (flat(p, wide) < 3) S.wide = true; else return walk(wide, 'wide'); } if (flat(p, q) < 2) S.round = true; return walk(q, 'round', true, 0.8); }
      const to = open.sort((a, b) => flat(a, c) - flat(b, c))[0], a = Math.atan2(to.x - c.x, to.z - c.z), back = { x: c.x - Math.sin(a) * 6, z: c.z - Math.cos(a) * 6 }; if (flat(c, to) > 5) tap('KeyE', 4); walk(back, 'drive', flat(p, back) > 5, 0.7);
    },
    's03_bread/bread': (t) => { if (/^Give/.test(label(t.g))) { t.hold(); t.tap('KeyE', 1); return; } const q = t.B.goal(); return q ? void t.walk(q, 'wolf', true, 1.8) : t.hold(); },
    's03_bread/call': (t) => { const { B, hold, walk, tap } = t; const q = B.goal(); if (!q) { hold(); tap('KeyH', 5); return; } walk(q, 'wolf', true, 1.8); },
    's03_bread/men': (t) => {
      const { g, B, hold, walk, tap } = t, o = task(B); if (window.__loud && /^Send|^Choose/.test(o)) { hold(); tap(/^Send/.test(o) ? 'Digit1' : 'Digit3', 3); return; } if (/^Send/.test(o)) { hold(); tap('Digit1', 3); return; } if (/^Choose/.test(o)) { hold(); tap('Digit2', 3); return; }
      if (/^Beat/.test(o)) return false; const q = B.goal(); if (!q) return hold(); walk(q, 'wheels', true, 1);
    },
    's03_bread/crates': (t) => { const { g, B, hold, walk, tap } = t; if (/^Let him/.test(label(g))) { hold(); tap('KeyE', 1); return; } const q = B.goal(); if (!q) return hold(); walk(q, 'crates', true, 1.5); },
  });
}
export const limit = 900, half = 'sheep', why = /hunters saw the tracks/;
/** Stands still until the hunters are there, which takes them two minutes. */
export const lose = async (t) => { await t.open('qa&mission=s03_bread&step=1'); await t.until('at the sheep', () => __bot.step() === 's03_bread/sheep' && /Go round/.test(__bot.obj()) && !__bot.scene(), 90); await t.nap(30); };
/** The other way past the two men: with the fists and Gorgak. */
export const jobs = { 'fight-s03_bread': async (t) => { await t.open('qa&mission=s03_bread&step=5'); await t.until('at the men', () => __bot.step() === 's03_bread/men' && !__bot.scene(), 90); await t.ev(() => { window.__loud = true; }); await t.autopilot(bots); const r = await t.until('both are down', () => __bot.step() === 's03_bread/crates', 180); t.ok('beaten with Gorgak', !!r); t.ok('without help', await t.ev(() => !__bot.auto.tele.length && !__bot.auto.err), JSON.stringify(await t.ev(() => [__bot.auto.tele, __bot.auto.err, __bot.auto.fails]))); } };
/** One picture of the whole screen for each new goal, a moment after it has come up. */
export const look = async (t, s, seen) => { if (!process.env.SHOTS || s.sc || !s.o) return; const k = s.s + s.o.split(' / ')[1]; if (seen.has(k)) return; seen.add(k); await t.nap(1.5); await t.shot(`goal-${seen.size}-${s.s.split('/')[1]}`); };
/** Those who don't play along: past the sheep, through them, waiting, at the hunters, never still, at the men with the crates. */
const id = 's03_bread';
function rude() {
  const { dash, charge } = window.__rude,
    day = (t) => t.B.run()?.data?.s03,
    men = (t) => (day(t)?.men ?? []).filter((n) => !n.down).map((n) => n.position),
    on = dash([
      [-2403, -72.3],
      [-2432.8, -79.8],
      [-2470, -84],
      [-2560, -80],
      [-2726, -76],
    ]),
    crates = dash([[-2793.5, -37.6]]);
  Object.assign((window.__ch2 ??= {}), {
    's03_bread/sheep': (t) => {
      const h = window.__how,
        f = day(t)?.flock?.middle;
      if (h === 'dash') return on(t);
      if (h === 'hit') return charge(t, men(t));
      if (h !== 'charge' || !f) return t.hold();
      t.tap('KeyE', 0.9);
      const s = (window.__side ??= { k: 1 }),
        q = { x: f.x + 7 * s.k, y: f.y, z: f.z + 4 * s.k };
      if (window.__rude.flat(t.g.player.position, q) < 2) s.k = -s.k;
      return t.walk(q, 'through' + s.k, true, 0.5);
    },
    's03_bread/bread': (t) => {
      if (/^Give/.test(t.g.interact.current?.label?.[0] ?? '')) t.tap('KeyE', 0.8);
      const q = t.B.goal(),
        a = t.T() * 1.3;
      return q ? t.walk({ x: q.x + Math.sin(a) * 1.6, y: q.y, z: q.z + Math.cos(a) * 1.6 }, 'restless', true, 0.2) : t.hold();
    },
    's03_bread/men': (t) => (men(t).length ? charge(t, men(t)) : crates(t)),
  });
}
const job = (how, steps, most = 1 / 8) => tries({ id, how, steps, bots: rude, most });
export const later = {
  'dash-sheep-s03_bread': job('dash', ['sheep'], 0),
  'stand-sheep-s03_bread': job('stand', ['sheep'], 0),
  'hit-sheep-s03_bread': job('hit', ['sheep'], 0),
  'charge-sheep-s03_bread': job('charge', ['sheep']),
  'charge-men-s03_bread': job('charge', ['men']),
  'idle-s03_bread': idle({ id, steps: ['west', 'hill', 'call', 'bread', 'men'] }),
  /** He never keeps still, and Gorgak takes the bread all the same. */
  'restless-s03_bread': async (t) => {
    const n = await t.open('qa').then(() => t.ev((id) => __game.missions.tale.steps(id).findIndex((q) => q.id === 'bread'), id));
    await t.open(`qa&mission=${id}&step=${n}`);
    await t.until('at the wolf', () => __bot.step() === 's03_bread/bread' && !__bot.scene(), 90);
    await t.ev(rudeKit);
    await t.autopilot(rude);
    await t.ev(() => (window.__from = __game.time));
    const o = await t.until('he has the bread', () => (__bot.scene() || __bot.step() !== 's03_bread/bread') && Math.round(__game.time - __from), 90);
    t.ok('under a minute', o !== false && o < 60, `${o} s`);
  },
};
