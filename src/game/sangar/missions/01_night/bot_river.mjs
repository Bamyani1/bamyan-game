/** The robot of the way under the bridge: waits for each "Now!", goes in, along the pillar and out again. */
export function under() {
  const WAY = [
    [-256, -118],
    [-262.5, -106, 'wait'],
    [-269, -90.5],
    [-267.6, -86],
    [-265.5, -87.7],
    [-262.9, -85.2],
    [-259.6, -85.2, 'wait'],
    [-256.5, -86.3, 'run'],
    [-250.5, -90, 'run'],
    [-242, -99, 'run'],
    [-231, -105, 'run', 'wait'],
    [-230, -113.4, 'run'],
    [-221, -113.8, 'run'],
    [-213, -112.5, 'run'],
  ];
  Object.assign((window.__ch2 ??= {}), {
    's01_night/river': ({ g, B, T, hold, walk, tap }) => {
      const P = g.player,
        n = B.run()?.data?.s01;
      if (!n?.lamp) return hold();
      const W = (window.__way = window.__way?.of === B.run() ? window.__way : { of: B.run(), i: 0, now: 0, at: g.time, low: 100 }),
        [x, z, ...how] = WAY[W.i] ?? WAY.at(-1),
        run = how.includes('run'),
        low = (on) => P.crouching !== on && tap('KeyC', 0.7);
      W.low = Math.min(W.low, P.health);
      W.secs = g.time - W.at;
      W.found = n.eyes.found;
      if (Math.hypot(x - P.position.x, z - P.position.z) >= 0.9 && !W.there) {
        low(!run);
        return walk({ x, y: P.position.y, z }, 'under' + W.i, run, 0.6);
      }
      hold();
      if (how.includes('wait')) {
        W.there = true;
        low(true);
        if (!/Now!/.test(B.obj())) return void (W.now = 0);
        W.now ||= T();
        if (T() - W.now < 0.6) return;
      }
      W.there = false;
      W.now = 0;
      W.i++;
    },
  });
}
/** TRIES times (2 without it): never seen by one who waits twice, and Gorgak is with him again at the other bank. */
export const jobs = {
  'under-s01_night': async (t) => {
    const N = +process.env.TRIES || 2;
    await t.open('qa&mission=s01_night&step=2');
    await t.autopilot(under);
    for (let i = 1; i <= N; i++) {
      if (i > 1) {
        await t.ev(() => {
          window.__old = __bot.run();
          __game.missions.start('s01_night', 2);
        });
        await t.until('a new try', () => __bot.run() && __bot.run() !== window.__old, 60);
      }
      if (!(await t.until('at the river', () => __bot.step() === 's01_night/river' && window.__way?.of === __bot.run(), 90))) return;
      const over = await t.until(
        'at the other bank',
        () => {
          const w = window.__way,
            r = __bot.run(),
            n = w.of.data.s01,
            P = __game.player.position;
          if (r === w.of && !r.over && __bot.step() === 's01_night/river') return null;
          return {
            won: r === w.of && !r.over,
            secs: Math.round(w.secs),
            found: w.found,
            low: Math.round(w.low),
            dog: +n.dog.position.distanceTo(P).toFixed(1),
          };
        },
        150,
      );
      t.ok(
        `under the bridge ${i} of ${N}`,
        !!over?.won && !over.found && over.low > 99,
        JSON.stringify(over ?? (await t.ev(() => [window.__way.i, __bot.obj(), __game.player.position.toArray()]))),
      );
      t.ok('Gorgak is with him', over?.dog < 19, over?.dog);
    }
    const a = await t.ev(() => __bot.auto.tele);
    t.ok('on his own feet', !a.length, JSON.stringify(a));
  },
};
