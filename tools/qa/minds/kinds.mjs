/** What the types of src/combat/kinds.ts must show: `node tools/qa/minds.mjs --kinds [60]`. The fights themselves stand in kinds.ts. */
const PLACES = ['post', 'bazaar', 'village'];
/** Who stands against him. */
const MEN = {
  guard: ['guard'],
  runner: ['runner'],
  gunner: ['gunner'],
  sharp: ['sharp'],
  'two guards': ['guard', 'guard'],
  'runner, guard': ['runner', 'guard'],
  'gunner, guard': ['gunner', 'guard'],
  'sharp, guard': ['sharp', 'guard'],
  'four guards': ['guard', 'guard', 'guard', 'guard'],
  'runner, 2 guards': ['runner', 'guard', 'guard'],
  'gunner, 2 guards': ['gunner', 'guard', 'guard'],
  'sharp, 2 guards': ['sharp', 'guard', 'guard'],
  'three guards': ['guard', 'guard', 'guard'],
  'gunner, runner, guard': ['gunner', 'runner', 'guard'],
  'sharp, runner, guard': ['sharp', 'runner', 'guard'],
  'gunner, sharp, guard': ['gunner', 'sharp', 'guard'],
  'gunner, runner, 2 guards': ['gunner', 'runner', 'guard', 'guard'],
  'sharp, runner, 2 guards': ['sharp', 'runner', 'guard', 'guard'],
  'gunner, sharp, 2 guards': ['gunner', 'sharp', 'guard', 'guard'],
};
/** The habit a type punishes, what helps against it, and from how many metres. */
const HABITS = [
  ['runner', 'sit', 'watch', 28],
  ['gunner', 'open', 'round', 28],
  ['sharp', 'open', 'zig', 50],
  ['sharp', 'watch', 'zig', 50],
];
/** The runner among others: does he still count where three guards punish the habit too? Four times as many fights, for the difference is smaller. */
const MIXED = ['runner, 2 guards', 'gunner, runner, guard'],
  MORE = 4;
/** m: so far off nobody but the sharpshooter does him any harm */
const FAR = 90;
/** One gun of each sort he may carry. With the AK he meets every squad, with the others those of three. */
const GUNS = ['ak', 'enfield', 'mp5', 'makarov', 'pump'],
  squads = (gun) => Object.keys(MEN).filter((k) => (gun === 'ak' ? MEN[k].length !== 2 : MEN[k].length === 3));
/** Known, and told instead of failed: a shotgun does not reach two who both keep their distance. Missions must not give him only that against them. */
const KNOWN = 'gunner, sharp, guard | cover | 28 | pump';
/** Limits. */
const L = {
  /** the habit: so many more of 100 fights lost than against guards, and × the health lost in the first minute */ lost: 10,
  worse: 1,
  /** health more in the first minute, where guards take next to nothing */ away: 15,
  /** the same for the runner among others: so many more of 100 lost within the first minute. Over a whole fight three guards beat this player nearly always, and then only how soon it happens can tell them apart */ quick: 10,
  /** what helps: × that health at most, and so many fewer of 100 lost */ better: 0.8,
  spared: 8,
  /** × the health he loses a minute against a guard while he runs round the gunner or the sharpshooter close by */ slow: 0.7,
  /** of 100 fights he wins at least from cover, with the AK and with any other gun; and at least this share of what he wins against as many guards */ ak: 45,
  any: 20,
  share: 0.4,
  /** of 100 fights: in so many at least he sees the gunner change his belt */ belt: 25,
  /** × faster than the plain way at most */ fast: 2.2,
  /** s: nine of ten who die live longer */ soon: 6,
};
const mid = (l, q = 0.5) => {
  l = l.filter((v) => v !== null).sort((a, b) => a - b);
  return l.length ? l[Math.min(l.length - 1, Math.floor(l.length * q))] : null;
};
const sum = (l, f) => l.reduce((s, r) => s + f(r), 0);
const r0 = (v) => (v === null ? '-' : Math.round(v));

export async function kinds({ n, opt, has, one, fan }) {
  if (has('log'))
    return one([
      { id: '', seed: +opt('log'), place: opt('place', PLACES[(+opt('log') - 1) % 3]), men: opt('men', 'runner,guard').split(','), way: opt('way', 'cover'), far: +opt('far', 28), gun: opt('gun', 'ak'), log: true },
    ]).then(() => 0);
  const t0 = Date.now(),
    cells = new Map(),
    cell = (men, way, far = 28, gun = 'ak') => {
      const id = `${men} | ${way} | ${far} | ${gun}`;
      if (!cells.has(id)) cells.set(id, { id, men: MEN[men], way, far, gun });
      return id;
    };
  for (const [kind, bad, good, far] of HABITS) for (const w of [bad, good, 'cover']) for (const men of [kind + ', guard', 'two guards']) cell(men, w, far);
  for (const men of [...MIXED, 'three guards']) for (const w of ['sit', 'watch']) cells.get(cell(men, w)).more = MORE;
  for (const men of ['sharp, guard', 'two guards']) cell(men, 'open', FAR);
  for (const men of ['two guards', 'runner, guard']) cell(men, 'between', 6);
  for (const kind of ['guard', 'gunner', 'sharp']) cell(kind, 'circle');
  for (const gun of GUNS) for (const men of squads(gun)) cell(men, 'cover', 28, gun);
  const jobs = [...cells.values()].flatMap(({ more = 1, ...c }) => Array.from({ length: n * more }, (_, i) => ({ ...c, seed: i + 1, place: PLACES[i % 3] }))),
    old = ['still', 'run', 'cover', 'hide', 'slip'].flatMap((play) =>
      Array.from({ length: Math.ceil(n / 3) }, (_, i) =>
        [false, true].map((named) => ({ id: `${play} ${named}`, seed: i + 1, place: /hide|slip/.test(play) ? 'corner' : PLACES[i % 3], men: [], play, named, secs: /hide|slip/.test(play) ? 180 : 90 })),
      ).flat(),
    );
  const all = await fan([...jobs, ...old]),
    got = new Map(),
    faults = [],
    held = [];
  for (const r of all) got.set(r.id, [...(got.get(r.id) ?? []), r]);
  const seen = new Set(),
    show = (id) => {
      const l = got.get(id),
        s = {
          won: (100 * l.filter((r) => r.won !== null).length) / l.length,
          died: (100 * l.filter((r) => r.died !== null).length) / l.length,
          secs: mid(l.map((r) => r.won)),
          soon: sum(l, (r) => r.soon) / l.length,
          minute: (100 * l.filter((r) => r.died !== null && r.died < 60).length) / l.length,
          rate: (60 * sum(l, (r) => r.lost)) / sum(l, (r) => r.secs),
          first: mid(l.map((r) => r.died), 0.1),
        };
      if (!seen.has(id)) {
        seen.add(id);
        const [men, way, far, gun] = id.split(' | '),
          stuck = l.filter((r) => r.stuck),
          dead = l.filter((r) => r.died !== null).length;
        console.log(
          `  ${men.padEnd(25)} ${way.padEnd(6)} ${far} m ${gun.padEnd(8)} wins ${r0(s.won)} (${r0(s.secs)} s), dies ${r0(s.died)} (first ${r0(s.first)} s), health lost ${r0(s.soon)} in the first minute, ${r0(s.rate)} a minute`,
        );
        if (dead > 4 && s.first < L.soon) faults.push(`${id}: dead too soon, ${s.first} s`);
        for (const r of stuck) held.push(`${id}: ${r.place} ${r.seed}`);
        if (l.some((r) => r.most > 2)) faults.push(`${id}: more than 2 aimed at him`);
        if (l.some((r) => r.worst > 50)) faults.push(`${id}: one hit took ${Math.max(...l.map((r) => r.worst)).toFixed(0)}`);
      }
      return s;
    },
    line = (ok, t) => {
      if (!ok) faults.push(t);
      console.log(`${ok ? 'PASS' : 'FAIL'} ${t}`);
    };

  console.log('\n1. A man called a guard is the man of today');
  for (const play of ['still', 'run', 'cover', 'hide', 'slip']) {
    const key = (named) =>
      JSON.stringify(
        got
          .get(`${play} ${named}`)
          .map(({ id, ms, worst, ...r }) => r)
          .sort((a, b) => a.seed - b.seed),
      );
    line(key(false) === key(true), `${play}: the same fights, shot for shot`);
  }
  for (const [kind, bad, good, far] of HABITS) {
    console.log(`\n${kind}: punishes "${bad}", weak against "${good}"`);
    const type = `${kind}, guard`,
      a = show(cell(type, bad, far)),
      g = show(cell('two guards', bad, far)),
      b = show(cell(type, good, far)),
      p = show(cell(type, 'cover', far));
    line(a.died >= g.died + L.lost && a.soon >= g.soon * L.worse, `2. bites: ${r0(a.died)} of 100 lost, against guards ${r0(g.died)} (at least ${L.lost} more); health lost × ${(a.soon / g.soon).toFixed(2)} (at least ${L.worse})`);
    line(b.died <= a.died - L.spared && b.soon <= a.soon * L.better, `3. helps: ${r0(b.died)} of 100 lost instead of ${r0(a.died)} (at least ${L.spared} fewer); health lost × ${(b.soon / a.soon).toFixed(2)} (at most ${L.better})`);
    line(p.secs <= b.secs * L.fast, `4. the plain way takes ${r0(p.secs)} s, the right one ${r0(b.secs)} s: × ${(p.secs / b.secs).toFixed(2)} (at most ${L.fast})`);
  }
  console.log(`\nsharp: ${FAR} m off, in the open`);
  const far = show(cell('sharp, guard', 'open', FAR)),
    none = show(cell('two guards', 'open', FAR));
  line(far.died >= none.died + L.lost && far.soon >= none.soon + L.away, `2. far off is not safe: ${r0(far.died)} of 100 lost, against guards ${r0(none.died)} (at least ${L.lost} more); health lost in the first minute ${r0(far.soon)}, against guards ${r0(none.soon)} (at least ${L.away} more)`);
  console.log('\nrunner among others: the same habit, the same help');
  const t = show(cell('three guards', 'sit'));
  for (const men of MIXED) {
    const a = show(cell(men, 'sit')),
      b = show(cell(men, 'watch')),
      p = show(cell(men, 'cover'));
    line(
      a.minute >= t.minute + L.quick && a.died >= t.died && a.soon >= t.soon * L.worse,
      `2. ${men} bite: ${r0(a.minute)} of 100 lost within a minute, against three guards ${r0(t.minute)} (at least ${L.quick} more); in the end ${r0(a.died)}, against guards ${r0(t.died)} (not fewer); health lost × ${(a.soon / t.soon).toFixed(2)} (at least ${L.worse})`,
    );
    line(b.died <= a.died - L.spared && b.soon <= a.soon * L.better, `3. helps: ${r0(b.died)} of 100 lost instead of ${r0(a.died)} (at least ${L.spared} fewer); health lost × ${(b.soon / a.soon).toFixed(2)} (at most ${L.better})`);
    line(p.secs <= b.secs * L.fast, `4. the plain way takes ${r0(p.secs)} s, the right one ${r0(b.secs)} s: × ${(p.secs / b.secs).toFixed(2)} (at most ${L.fast})`);
  }
  console.log('\n3. Slow barrels: he runs round one man, 7 to 12 m off');
  const g = show(cell('guard', 'circle'));
  for (const kind of ['gunner', 'sharp']) {
    const s = show(cell(kind, 'circle'));
    line(s.rate <= g.rate * L.slow, `${kind}: health lost a minute × ${(s.rate / g.rate).toFixed(2)} of a guard's (at most ${L.slow})`);
  }
  const m = got.get(cell('gunner, 2 guards', 'cover')),
    belts = (100 * m.filter((r) => r.belts).length) / m.length;
  line(belts >= L.belt, `the gunner changes his belt before he falls in ${r0(belts)} of 100 fights (at least ${L.belt})`);
  for (const gun of GUNS) {
    console.log(`\n4. Shooting back from cover, ${gun}`);
    const base = { 3: show(cell('three guards', 'cover', 28, gun)), ...(gun === 'ak' && { 1: show(cell('guard', 'cover', 28, gun)), 4: show(cell('four guards', 'cover', 28, gun)) }) };
    for (const men of squads(gun)) {
      if (/^(three|four)|^guard$/.test(men)) continue;
      const id = cell(men, 'cover', 28, gun),
        s = show(id),
        b = base[MEN[men].length].won,
        least = Math.max(gun === 'ak' ? L.ak : L.any, b * L.share),
        t = `${gun}, ${men}: he wins ${r0(s.won)} of 100 (at least ${r0(least)}; against as many guards ${r0(b)})`;
      if (id === KNOWN) console.log(`NOTE ${t}`);
      else line(s.won >= least, t);
    }
  }
  const duels = all.filter((r) => r.lost !== undefined),
    hits = sum(duels, (r) => r.hits),
    rash = Math.max(sum(duels, (r) => r.fast), sum(duels, (r) => r.early));
  console.log('\nHe stands between two of them, each in the other one\'s line of fire');
  for (const men of ['two guards', 'runner, guard']) {
    const s = show(cell(men, 'between', 6));
    line(s.died === 100, `${men}: one steps aside and shoots, ${r0(s.died)} of 100 lost (all)`);
  }
  console.log('\n5. The rules for all of them');
  line(rash <= hits * 0.03, `hits right after another or just as he came out: ${rash} of ${hits} (at most 3 of 100)`);
  const blind = sum(duels, (r) => r.blind);
  line(!blind, `a scope glints or fires before the barrel lies on him: ${blind} times (never)`);
  line(held.length <= duels.length * 0.004, `stuck: ${held.length} of ${duels.length} fights (at most 4 of 1000)${held.length ? '; ' + held.join('; ') : ''}`);
  console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)} s, ${jobs.length + old.length} fights. ${faults.length ? 'FAILED\n  ' + faults.join('\n  ') : 'all passed'}`);
  return faults.length ? 1 : 0;
}
