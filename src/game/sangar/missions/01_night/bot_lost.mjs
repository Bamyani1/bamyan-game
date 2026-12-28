/** Somebody who runs the wrong way: the arrow and Gorgak come, and whoever follows one of them gets back to his way. `window.__after`: 'dog' or 'arrow', whom he follows then; 'far': the dog, but only after a minute. */
function strays() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    run = (away) => (t) => {
      const { g, B, walk, hold } = t,
        W = window.__stray,
        r = B.run(),
        p = g.player.position,
        D = r.data.s01?.dog,
        mark = g.ui.marks.get('back');
      if (!W || !D) return hold();
      if (W.of !== r) Object.assign(W, { of: r, i: 0, from: g.time, lost: 0, back: 0, log: [], in: 0, far: 0, said: {}, own: [], where: {}, leads: 0, barks: 0, was: '' });
      const nav = g.npcs.nav,
        line = document.querySelector('.b-obj .full')?.textContent ?? '',
        at = (q) => [q.x, q.z].map(Math.round).join();
      W.said[line] = Math.round(g.time - W.from);
      /* in a house, and not on the ground the hero stood on himself */ if (nav.inBuilding(p.x, p.z, 0)) W.own.push({ x: p.x, z: p.z });
      if (nav.inBuilding(D.position.x, D.position.z, 0) && nav.solid(D.position.x, D.position.z, D.position.y)) W.in++;
      if (nav.inBuilding(D.position.x, D.position.z, 0) && !W.own.some((q) => flat(q, D.position) < 3)) W.where[at(D.position)] = D.deed;
      if (D.body.doing === 'bark' && W.was !== 'bark') W.barks++;
      W.was = D.body.doing;
      if (g.time > (W.logT ?? 0)) {
        W.logT = g.time + 2;
        W.log.push([Math.round(g.time - W.from), 'he', at(p), 'dog', at(D.position), D.deed, mark ? 'arrow ' + at(mark.pos()) : '-', line.slice(0, 18)].join(' '));
      }
      if (mark) {
        W.lost ||= g.time;
        W.far = Math.max(W.far, flat(p, D.position));
        if (D.deed === 'track') W.leads ||= g.time;
      } else if (W.lost && !W.back) W.back = g.time;
      if (W.back) return hold();
      /* he runs on for a while, although they call him */ if (!W.turns && !(W.lost && g.time - W.lost > (window.__after === 'far' ? 55 : 9))) {
        const [x, z] = away[Math.min(W.i, away.length - 1)];
        if (Math.hypot(x - p.x, z - p.z) < 3 && W.i < away.length - 1) W.i++;
        return walk({ x, y: p.y, z }, 'away' + W.i, true, 1);
      }
      W.turns ||= g.time;
      if (window.__after === 'arrow' || /arrow/.test(line)) return mark && walk(mark.pos(), 'arrow' + at(mark.pos()), true, 1);
      if (flat(D.position, p) < 3) return hold();
      /* he has got stuck on the straight way to him: then as the arrow says */ if (mark && Math.floor((g.time - W.turns) / 8) % 2) return walk(mark.pos(), 'arrow' + at(mark.pos()), true, 1);
      walk({ x: D.position.x, y: D.position.y, z: D.position.z }, 'dog', true, 2);
    };
  Object.assign((window.__ch2 ??= {}), {
    's01_night/road': run([
      [-376, -205],
      [-393, -203],
      [-442, -186],
      [-460, -178],
      [-466, -149],
      [-443, -130],
      [-411, -127],
    ]),
    's01_night/bazaar': run([
      [-225, -112],
      [-243, -111],
      [-280, -105],
      [-319, -101],
      [-329, -97],
      [-342, -95],
      [-348, -83],
      [-358, -64],
      [-349, -58],
      [-347, -44],
      [-358, -64],
      [-383, -63],
      [-430, -60],
    ]),
  });
}
export const jobs = {
  'lost-s01_night': async (t) => {
    let first = true;
    for (const [step, id] of [
      [1, 'road'],
      [3, 'bazaar'],
    ])
      for (const how of (process.env.HOW ?? 'dog,arrow,far').split(',')) {
        if (first) {
          await t.open('qa&mission=s01_night&step=' + step);
          await t.ev(() => (window.__stray = {}));
          await t.autopilot(strays);
          first = false;
        } else await t.ev((s) => __game.missions.start('s01_night', s), step);
        await t.ev((h) => {
          window.__after = h;
          window.__stray.turns = 0;
        }, how);
        const s = 's01_night/' + id;
        await t.until('it begins', (s) => __bot.step() === s && window.__stray.of === __bot.run(), 90, s);
        const ends = () =>
            t.until('he is back on his way', () => {
              const W = window.__stray;
              return W.back && __game.time - W.back > 1.5;
            }, 150),
          ok = await ends(),
          o = await t.ev(() => {
            const W = window.__stray,
              s = (k) => (k ? Math.round(k - W.from) : 0);
            return { lost: s(W.lost), leads: s(W.leads), turns: s(W.turns), back: s(W.back), far: Math.round(W.far), in: W.in, where: W.where, barks: W.barks, said: W.said, tele: __bot.auto.tele.length, deed: W.of.data.s01.dog.deed, log: W.log.splice(0) };
          });
        for (const l of o.log) t.log('  ' + l);
        delete o.log;
        const said = Object.keys(o.said);
        t.ok(`${id}, after the ${how}: back on his way`, ok && !o.tele, JSON.stringify(o));
        t.ok('Gorgak came and led', o.leads > 0 && said.includes('Follow Gorgak'));
        /* ground without walls may lie inside an outline of the map */ t.ok('he ran through no wall', !o.in, JSON.stringify(o.where));
        await t.ev(() => (__bot.auto.tele.length = 0));
      }
  },
};
