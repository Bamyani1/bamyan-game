// A new try finds what the first one found: in every step he plays some seconds, then he spoils what he can (`spoil`), loses, and after the same seconds the second try must have every person, car, sign, thing to press E at and task of the first.
// It does not see what only begins when he stands near a mark: such places need a test of their own.
/** In the page, once. `extra`, `spoil`: functions of the run as text; `extra` gives { name: list of what is there }. */
export function watch({ id, secs, extra, spoil }) {
  const f = (s) => new Function('r', `return (${s ?? '() => ({})'})(r)`),
    more = f(extra),
    harm = f(spoil),
    S = (window.__same = { all: {} }),
    keys = new Set(),
    I = window.__game.interact,
    { add, remove } = I;
  I.add = (i) => (keys.add(i.id), add(i));
  I.remove = (q) => (keys.delete(q), remove(q));
  let of = null,
    t0 = 0;
  setInterval(() => {
    const g = window.__game,
      r = g.missions.run;
    if (!r || r.over || r.dark || r.mission.id !== id) return;
    const s = r.mission.steps[r.step],
      k = s.id + (r.tries ? ' again' : '');
    if (of !== k) [of, t0] = [k, g.time];
    if (g.time - t0 > secs) {
      if (r.tries || !s.back || S.all[k].lost) return;
      S.all[k].lost = true;
      harm(r);
      return r.fail(['A test of the way back.', '']);
    }
    const e = (S.all[k] ??= {}),
      /* ids go on counting after a loss: guard7 is the first guard again */ see = (n, list) => {
        const had = {};
        for (const q of list) {
          const b = q.replace(/\d+$/, '');
          (e[n] ??= {})[b === q ? q : `${b} ${(had[b] = (had[b] ?? 0) + 1)}`] = 1;
        }
      };
    /* whoever he felled before the checkpoint stays down, and his gun is not there after a loss */ see('people', [...r.people].filter(([, n]) => !n.gone && !n.down).map(([q]) => q));
    see('cars', [...r.cars.keys()]);
    see('signs', [...g.ui.marks.keys()]);
    see('E', [...keys]);
    see('tasks', r.aim?.[0]?.[0] ? [r.aim[0][0]] : []);
    for (const [n, list] of Object.entries(more(r) ?? {})) see(n, list);
  }, 100);
}
/** What the second try lacks, one line for each step; `not`: what may be gone, a pattern for 'step kind name'. */
export function gone(all, not = /^$/) {
  const out = [],
    once = [];
  for (const [k, a] of Object.entries(all)) {
    if (/ again$/.test(k)) continue;
    const b = all[k + ' again'];
    if (!b) once.push(k);
    else
      for (const n of Object.keys(a))
        if (n !== 'lost') {
          const less = Object.keys(a[n]).filter((q) => !b[n]?.[q] && !not.test(`${k} ${n} ${q}`));
          if (less.length) out.push(`${k}: ${n} ${less.join(', ')}`);
        }
  }
  return { out, once };
}
