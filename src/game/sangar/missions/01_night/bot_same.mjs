/** Beaten once in every step after some seconds: what stands, burns, waits and is asked of him at the second try has to be what was there at the first. */
export const same = (bots) => ({
  'same-s01_night': async (t) => {
    await t.open('qa&mission=s01_night&step=0');
    await t.ev(() => {
      const S = (window.__same = { of: null, all: {} });
      setInterval(() => {
        const g = __game,
          r = __bot.run(),
          s = __bot.step();
        if (!r || r.over || r.dark || !/^s01/.test(s)) return;
        const back = r.mission.steps[r.check].id,
          two = r.tries > 0,
          k = s + (two ? ' again' : '');
        if (S.of !== k) Object.assign(S, { of: k, t: 0, at: g.time });
        const e = (S.all[k] ??= { people: {}, cars: {}, asks: {}, back });
        if (__bot.scene() || g.player.state !== 'foot') return;
        S.t += 0.2;
        for (const [id, n] of r.people) if (!n.gone) e.people[id] = 1;
        for (const id of r.cars.keys()) e.cars[id] = 1;
        e.asks[__bot.obj().split(' / ').slice(0, 2).join(': ')] = 1;
        const c = g.interact.current?.label;
        if (c) e.asks['[E] ' + c] = 1;
        e.fires = r.data.s01?.fires.list.length;
        e.eyes = Math.max(e.eyes ?? 0, r.data.s01?.eyes.list.length ?? 0);
        e.data = Object.keys(r.data).sort().join(' ');
        e.secs = Math.round(S.t);
        if (!two && S.t > 9 && r.mission.steps[r.step].back) {
          S.t = -999;
          g.player.damage(1e4);
        }
      }, 200);
    });
    let n = 0;
    await t.play(
      900,
      async () => {
        if (!n++) await t.autopilot(bots);
      },
      () => t.passed('s01_night'),
    );
    const all = await t.ev(() => __same.all),
      twice = Object.keys(all).filter((k) => all[k + ' again']);
    t.ok('played to the end', await t.passed('s01_night'));
    t.ok('a second try was compared', twice.length > 3, twice.length + ' steps');
    for (const [k, a] of Object.entries(all)) {
      const b = all[k + ' again'];
      if (!b) {
        if (!/again/.test(k)) t.log(k, 'only once', a.secs);
        continue;
      }
      for (const f of ['people', 'cars', 'asks']) {
        const less = Object.keys(a[f]).filter((q) => !b[f][q]),
          more = Object.keys(b[f]).filter((q) => !a[f][q]);
        t.log(k, f, 'gone the second time:', less.join(' | ') || '-', '· new:', more.join(' | ') || '-');
      }
      t.log(k, `fires ${a.fires} ${b.fires}, eyes ${a.eyes} ${b.eyes}, secs ${a.secs} ${b.secs}`, '\n   ', a.data, '\n   ', b.data);
    }
  },
});
