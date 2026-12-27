import { tries } from '../../../../../tools/qa/rude.mjs';
/** The robot at the rock and at the truck. `__how` restless: he presses his key at the wrong time, noisy: under the lantern too, lazy: he lets the truck drive away. */
export function bots() {
  const kit = (t) => {
    const { g, B, hold, tap, walk } = t,
      mark = () => {
        const q = g.ui.marks.get('goal')?.pos;
        return typeof q === 'function' ? q() : q;
      },
      label = g.interact.current?.label?.[0] ?? '';
    return {
      m: B.run(),
      goal: B.obj(),
      mark,
      to: (q, stop = 0.6, run = false) => (q ? walk({ x: q.x, y: q.y ?? g.world.floorAt(q.x, q.z), z: q.z }, 'way', run, stop) : void hold()),
      use: (r) => r.test(label) && (hold(), tap('KeyE', 0.7), true),
    };
  };
  const bread = (t) => {
    const { m, goal, mark, to, use } = kit(t),
      { g, hold } = t,
      O = m.data.offer,
      how = window.__how;
    if (/Lay your gun/.test(goal)) return use(/^Lay the gun/) || void to(mark(), 0.5);
    /* a mark: he has to kneel down there first */ if (/Bind his leg/.test(goal)) return mark() ? use(/^Kneel/) || void to(mark(), 0.7) : hold('KeyH');
    if (/Take the scarf/.test(goal)) return use(/^Take it/) || void to(mark(), 0.8);
    if (/Take your gun/.test(goal)) return use(/gun/i) || void to(mark(), 0.7);
    if (O && O.mood !== 'end') {
      const W = (window.__bread = window.__bread?.of === m ? window.__bread : { of: m, from: g.time, frights: 0, was: '' });
      if (O.mood === 'fright' && W.was !== 'fright') W.frights++;
      W.was = O.mood;
      W.secs = Math.round(g.time - W.from);
      const wild = (g.time * 0.9) % 1 < 0.6;
      if (how === 'noisy') return hold(wild ? 'KeyW' : '');
      if (how === 'restless' && O.mood !== 'light') return hold(wild ? 'KeyW' : '');
      return hold(O.mood === 'away' ? 'KeyW' : '');
    }
    const q = mark();
    return q ? void to(q, 1) : hold();
  };
  const truck = (t) => {
    const { goal, mark, to, use } = kit(t),
      { hold } = t;
    if (/Look into|last crate/.test(goal)) return use(/^Lift/) || void to(mark(), 0.9);
    if (/Run after/.test(goal)) return window.__how === 'lazy' ? hold() : use(/^Hold on/) || void to(mark(), 0.8, true);
    if (/Tie the scarf/.test(goal)) return use(/^Tie/) || hold();
    const q = mark();
    return q ? void to(q, 1, /Run/.test(goal)) : hold();
  };
  /* as if he had lost here twice already: all but the first try */ if (window.__how === 'again') {
    const M = __game.missions;
    M.start = (id, step) => ((M.lost = { id, step, n: 2 }), void M.go(M.run.mission, step, {}, true));
  }
  Object.assign((window.__ch2 ??= {}), { 's03_bread/bread': bread, 's03_bread/truck': truck });
}
const run = (step, how, o = {}) =>
  tries({
    id: 's03_bread',
    steps: [step],
    how,
    bots,
    secs: 300,
    see: () => ({
      offer: window.__bread?.secs,
      frights: window.__bread?.frights,
      lost: __bot.ev.filter((e) => e[0] === 'mission:fail').at(-1)?.[2]?.[0],
    }),
    ...o,
  });
export const jobs = {};
/** Runs by name, no group plays them. */
export const later = {
  'careful-bread-s03_bread': run('bread', 'careful', { most: 1, least: 1 }),
  'restless-bread-s03_bread': run('bread', 'restless', { most: 1, least: 1 }),
  'noisy-bread-s03_bread': run('bread', 'noisy'),
  'again-bread-s03_bread': run('bread', 'again', { most: 1, least: 1 }),
  'careful-truck-s03_bread': run('truck', 'careful', { most: 1, least: 1 }),
  'lazy-truck-s03_bread': run('truck', 'lazy', { most: 1, least: 1 }),
};
