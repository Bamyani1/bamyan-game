import { bots } from './bot.mjs';
/** Without Gorgak nobody gets over the river: straight through the water, under the bridge, over it, and far beside it. */
export function alone() {
  const WAYS = {
      water: [
        [-226, -124],
        [-213, -112.5],
      ],
      under: [
        [-256, -118],
        [-262.5, -106],
        [-269, -90.5],
        [-259.6, -85.2],
        [-250.5, -90],
        [-231, -105],
        [-213, -112.5],
      ],
      bridge: [
        [-290, -112],
        [-275, -96],
        [-262, -80],
        [-245, -76],
        [-222, -96],
        [-213, -112.5],
      ],
      far: [
        [-200, -160],
        [-172, -146],
        [-190, -120],
        [-213, -112.5],
      ],
    },
    of = {};
  Object.assign((window.__ch2 ??= {}), {
    's01_night/river': ({ g, B, walk }) => {
      if (of.run !== B.run()) Object.assign(of, { run: B.run(), i: 0 });
      const way = WAYS[window.__way],
        p = g.player.position,
        [x, z] = way[of.i];
      if (Math.hypot(x - p.x, z - p.z) < 1.6 && of.i < way.length - 1) of.i++;
      walk({ x, y: p.y, z }, window.__way + of.i, true, 0.6);
    },
  });
}
export const jobs = {
  'alone-s01_night': async (t) => {
    await t.open('qa&mission=s01_night&step=2');
    await t.autopilot(alone);
    let first = true;
    for (const way of ['water', 'under', 'bridge', 'far']) {
      await t.ev((w) => (window.__way = w), way);
      if (!first) await t.ev(() => __game.missions.start('s01_night', 2));
      first = false;
      if (!(await t.until('at the river', () => __bot.step() === 's01_night/river' && !__bot.scene() && __bot.run() !== window.__try, 90))) return;
      await t.ev(() => {
        window.__try = __bot.run();
        window.__from = __game.time;
      });
      const o = await t.until(
        'it ends',
        () => {
          const g = __game,
            r = window.__try,
            s = Math.round(g.time - window.__from);
          return (
            (r.over || __bot.run() !== r || !/river/.test(__bot.step()) || s > 60) && {
              lost: r.over || __bot.run() !== r,
              secs: s,
              at: g.player.position.toArray().map(Math.round),
              step: __bot.step(),
            }
          );
        },
        120,
      );
      t.ok(`${way}: not without Gorgak`, o && (o.lost || /river/.test(o.step)), JSON.stringify(o));
    }
  },
  /* the third truck stops: whoever stays behind the wall is not found, whoever comes out into the light is */
  'halt-s01_night': async (t) => {
    await t.open('qa&mission=s01_night&step=1');
    await t.autopilot(bots);
    for (const moves of [false, true]) {
      if (moves) await t.ev(() => __game.missions.start('s01_night', 1));
      if (!(await t.until('the truck stops', () => /Stay behind|He has seen/.test(__bot.obj()), 90))) return;
      await t.ev((on) => {
        window.__try = __bot.run();
        window.__walks = on;
      }, moves);
      const o = await t.until(
        'it ends',
        () => {
          const r = window.__try,
            g = __game;
          if (window.__walks && !r.people.get('crew21')?.aboard) {
            window.__walks = false;
            r.each(() => Math.hypot(g.player.position.x + 318.5, g.player.position.z + 162.6) > 0.8 && g.player.teleport(-318.5, -162.6));
          }
          const lost = r.over || __bot.run() !== r;
          return (
            (lost || /Go to the river/.test(__bot.obj()) || !/road/.test(__bot.step())) && {
              lost,
              health: Math.round(g.player.health),
              found: r.data.s01.eyes.found,
              step: __bot.step(),
            }
          );
        },
        120,
      );
      t.ok(moves ? 'whoever comes out into the light is shot' : 'whoever stays behind the wall is not found', o && (moves ? o.lost : !o.lost && o.health > 90), JSON.stringify(o));
    }
  },
};
