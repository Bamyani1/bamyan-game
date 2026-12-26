/** Kaka digs out the rifle while Arman stands somewhere: across the beam, on the porch, behind the cart, in his way. From every place he gets it. Left of Kaka as he lay and ahead of him, metres. */
const PLACES = [[-2.29, -0.3], [-3.26, 0.33], [-1, -1], [1, -1], [-1.2, 1.4], [-0.55, 1.95], [-0.55, 3], [1.6, 1.5]];
const from = (places, bots) => async (t) => {
  await t.open('qa&god&mission=s01_night&step=3'); await t.until('in the bazaar', () => __bot.step() === 's01_night/bazaar' && !__bot.scene() && !!__bot.run().data.kaka?.h.rig, 90);
  await t.ev(() => { __game.player.teleport(-140, -142, 2.2); setInterval(() => { const g = __game, k = __bot.run()?.data.kaka, w = window.__place; if (!w || !k) return; if (k.stage === 'digs' && !k.things.ready) { const P = g.player.position; if (Math.hypot(P.x - w[0], P.z - w[1]) > 0.6) g.player.teleport(...w); } }, 50); });
  for (const [i, [l, f]] of places.entries()) {
    const a = -0.98, at = [-125.9 + Math.cos(a) * l + Math.sin(a) * f, -155.4 - Math.sin(a) * l + Math.cos(a) * f];
    await t.ev((at) => { window.__place = at; }, at);
    if (i) { await t.ev(() => { const M = __game.missions; window.__old = __bot.run(); M.go(M.run.mission, 3, {}, true); }); await t.until('again', () => __bot.run() !== window.__old && __bot.step() === 's01_night/bazaar' && !__bot.scene() && !!__bot.run().data.kaka?.h.rig, 90); await t.ev(() => __game.player.teleport(-140, -142, 2.2)); } else await t.autopilot(bots);
    const got = await t.until('he has it', () => __bot.run()?.data.kaka?.stage === 'empty', 110);
    const s = await t.ev(() => { const k = __bot.run()?.data.kaka, r = (p) => [+p.x.toFixed(2), +p.z.toFixed(2)]; return { arman: r(__game.player.position), kaka: k && r(k.h.position), stage: k?.stage, health: Math.round(__game.player.health) }; });
    t.ok(`the rifle from ${l} / ${f}`, !!got && s.health > 95, JSON.stringify(s)); if (!got) await t.shot('stuck' + i);
  }
};
export const rifle = (bots) => ({ 'rifle-s01_night': from(PLACES.slice(0, 4), bots), 'rifle-round-s01_night': from(PLACES.slice(4), bots) });
