/** The five trucks on the road: he moves in the light of the soldier and is shot, and the next try has to be the same scene again, soldier, light and all. */
const watch = () => {
  const g = __game,
    L = (window.__seen = []);
  let of = null,
    e = null;
  setInterval(() => {
    const r = __bot.run();
    if (!r || r.over || __bot.step() !== 's01_night/road') return;
    if (r !== of) L.push((e = { tries: r.tries, trucks: 0, crew: 0, still: false, stood: 0, down: 0, lit: 0 })) && (of = r);
    const n = r.data.s01,
      he = r.people.get('crew21'),
      v = r.cars.get('column2');
    e.trucks = Math.max(e.trucks, n?.column.length ?? 0);
    e.crew = Math.max(e.crew, [...r.people.keys()].filter((k) => /^crew/.test(k)).length);
    e.still ||= /Don.t move/.test(__bot.obj());
    if (he && !he.aboard && he.act) e.down ||= +g.time.toFixed(1);
    if (he && v) {
      e.truck = v.position.toArray().map(Math.round);
      e.man = he.position.toArray().map(Math.round);
    }
    e.at = g.player.position.toArray().map(Math.round);
    e.health = Math.round(g.player.health);
    e.task = __bot.obj();
    e.t = +g.time.toFixed(1);
  }, 100);
};
/** Where he hides at each try: at the mark itself, a few steps beside it, and far behind the house. */
const HIDES = [
  [-317, -163.3],
  [-321.5, -163.5],
  [-341, -168],
];
export const trucks = (bots) => ({
  'again-road-s01_night': async (t) => {
    await t.open('qa&mission=s01_night&step=1');
    await t.ev(watch);
    for (let i = 0; i < HIDES.length; i++) {
      await t.autopilot(bots);
      if (i) {
        await t.until('the trucks come', () => __bot.run()?.data.s01?.column.length === 5, 60);
        await t.ev(([x, z]) => {
          __bot.stop();
          const r = __bot.run(),
            P = __game.player;
          r.each(() => {
            if (!window.__free && Math.hypot(P.position.x - x, P.position.z - z) > 0.3) P.teleport(x, z);
            P.crouching = true;
          });
        }, HIDES[i]);
      }
      const met = await t.until(
        'the soldier gets down, try ' + (i + 1),
        (i) => (window.__seen.length > i && window.__seen[i].down) || !/road/.test(__bot.step()) || /to the river/.test(__bot.obj()),
        100,
        i,
      );
      const e = await t.ev((i) => window.__seen[i], i);
      t.ok(`try ${i + 1}: the trucks, the soldiers and the light`, met && e?.down && e.trucks === 5 && e.crew === 6 && e.still, JSON.stringify(e));
      if (i === HIDES.length - 1) break;
      /* he runs about in the light, or it is made up for him */ await t.ev((run) => {
        __bot.stop();
        const r = (window.__try = __bot.run());
        if (!run) return __game.player.damage(1e4);
        __game.input.sim('KeyW', true);
        r.after(() => __game.input.sim('KeyW', false));
      }, !i);
      if (!(await t.until('he is shot', () => window.__try.over, 40))) return;
      await t.until('the next try', () => __bot.run() !== window.__try && !__bot.scene() && !__bot.run().dark, 60);
    }
    t.ok('they drive on', await t.until('the river', () => /to the river/.test(__bot.obj()), 100));
  },
  /** Low and still he is left in peace, wherever he lies, also on the way of the soldier. Upright he is found there. */
  'seen-road-s01_night': async (t) => {
    await t.open('qa&mission=s01_night&step=1');
    for (const [x, z, up] of [
      [-317, -163.3],
      [-317, -163.3, true],
      [-318.5, -162.6],
      [-318.5, -162.6, true],
      [-321.5, -163.5],
      [-321.5, -163.5, true],
      [-341, -168],
    ]) {
      await t.ev(() => {
        window.__try = __bot.run();
        __game.missions.start('s01_night', 1);
      });
      if (!(await t.until('a new try', () => __bot.run() !== window.__try && __bot.step() === 's01_night/road' && !__bot.scene() && !__bot.run().dark, 60)))
        return;
      await t.ev(
        ([x, z, up]) => {
          const g = __game,
            P = g.player,
            r = (window.__try = __bot.run()),
            w = (window.__see = { near: 99, health: 100, sus: 0, t: 0 });
          let on = false;
          P.teleport(-320.5, -162.5);
          r.each((dt) => {
            if (!r.data.s01.column.length) return;
            const he = r.people.get('crew21');
            /* from then on he is left alone: Gorgak may draw him to his side */ if (!on) P.teleport(x, z);
            on = true;
            /* without a hand on Gorgak, who would keep him down */ if (up) r.data.s01.dog.calm = () => {};
            P.crouching = !up;
            w.health = Math.round(P.health);
            if (he && !he.aboard) {
              w.t += dt;
              if (P.state === 'foot' && w.t > 1) w.head = Math.max(w.head ?? 0, +(P.rig.bone('Head', P.position.clone()).y - P.position.y).toFixed(2));
              w.near = Math.min(w.near, +Math.hypot(he.position.x - P.position.x, he.position.z - P.position.z).toFixed(1));
            }
          });
        },
        [x, z, up],
      );
      const end = await t.until('it ends', () => (window.__try.over ? 'found' : /to the river/.test(__bot.obj()) ? 'gone' : null), 120);
      t.ok(`${x} ${z} ${up ? 'upright: found' : 'low: left in peace'}`, end === (up ? 'found' : 'gone'), JSON.stringify(await t.ev(() => window.__see)));
    }
  },
});
