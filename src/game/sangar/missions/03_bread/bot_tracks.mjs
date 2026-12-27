import { tries } from '../../../../../tools/qa/rude.mjs';
/** The robot of the first three scenes. `__how` dash, charge or stand: somebody who doesn't play along. `ravine`: he lays the false trail, `told`: he points at Gorgak, `bells`: he goes through the nets. */
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    ROCK = { x: -2808, z: -118 },
    /* round the nets */ ROUND = [
      [-2847, -170.5],
      [-2837.5, -162.5],
      [-2829.5, -157],
      [-2825.5, -150],
      [-2821, -142],
      [-2819, -135],
      [-2808, -118],
    ];
  const kit = (t) => {
    const { g, B, hold, tap, walk } = t,
      P = g.player,
      mark = (k) => {
        const q = g.ui.marks.get(k)?.pos;
        return typeof q === 'function' ? q() : q;
      },
      label = g.interact.current?.label?.[0] ?? '';
    return {
      m: B.run(),
      goal: B.obj(),
      P,
      p: P.position,
      mark,
      label,
      low: (on) => P.crouching !== on && tap('KeyC', 0.5),
      to: (q, stop = 0.6, run = false) => (q ? walk({ x: q.x, y: q.y ?? g.world.floorAt(q.x, q.z), z: q.z }, 'way', run, stop) : void hold()),
      use: (r) => r.test(label) && (hold(), tap('KeyE', 0.7), true),
    };
  };
  const west = (t) => {
    const { m, goal, mark, to, use, label, p } = kit(t),
      { hold } = t;
    if (/print/.test(goal)) return use(/^Put your hand/) || void to(mark('goal'), 0.5);
    if (/Take the bread/.test(goal)) return use(/^Take the bread/) || void to(mark('goal'), 1.3);
    if (/Put out/.test(goal)) {
      if (m.data.kneels || (/pour the tea/.test(label) && mark('fire'))) return hold('KeyE');
      if (mark('fire')) return void to(mark('fire'), 0.8);
      return use(/^Put it under/) || void to(mark('radio'), 0.7);
    }
    const q = mark('goal');
    if (!q) return hold();
    to(q, flat(p, q) < 4 && /shepherd/.test(goal) ? 2.4 : 0.8);
  };
  const sheep = (t) => {
    const { m, goal, mark, to, use, low, p } = kit(t),
      { hold } = t,
      H = m.data.tracks,
      F = H?.herd;
    if (!F) return hold();
    if (/Hide among/.test(goal)) {
      low(true);
      const c = F.middle;
      return flat((H.S.list.find((k) => k.deaf) ?? H.S.list[1]).pos, p) < 3.5 || (F.hides && flat(p, c) < 1.8) ? hold() : void to(c, 0.5);
    }
    low(false);
    if (/Drag it/.test(goal)) return use(/^Throw/) || void to(mark('goal'), 0.7);
    if (mark('stick') && window.__how === 'ravine') return use(/^Tie/) || void to(mark('stick'), 0.8);
    const o = H.open();
    if (!/Drive|Wipe/.test(goal) || !o) return void to(mark('goal'), 0.8);
    /* behind them, seen from the open print: round them, then on at a walk */ const c = F.middle,
      b = Math.atan2(c.x - o.x, c.z - o.z),
      a = Math.atan2(p.x - c.x, p.z - c.z),
      w = wrap(b - a),
      e = a + Math.sign(w) * 0.6;
    if (Math.abs(w) > 0.6) return void to({ x: c.x + Math.sin(e) * 8.5, z: c.z + Math.cos(e) * 8.5 }, 0.3);
    if (flat(c, o) < 1.6) return hold();
    to({ x: c.x + Math.sin(b) * 4.4, z: c.z + Math.cos(b) * 4.4 }, 0.4);
  };
  const search = (t) => {
    const { m, goal, mark, to, use, label, p, P, low } = kit(t),
      { g, hold, tap, T } = t,
      H = m.data.tracks,
      W = (window.__search = window.__search?.of === m ? window.__search : { of: m, i: 0, still: 0, since: 0, called: 0 }),
      how = window.__how;
    if (!H || /listen/.test(goal)) return hold();
    if (/Hide the gun/.test(goal)) return (low(false), use(/^Lay it/) || void to(mark('goal'), 0.8, true));
    if (/calm/.test(goal)) return hold();
    if (/^.*Point/.test(goal)) {
      hold();
      W.aim ??= T();
      P.camera.yaw = Math.atan2(ROCK.x - p.x, ROCK.z - p.z) + (how === 'told' ? 0.1 : 2.5);
      return T() - W.aim > 1.2 && use(/^Point/);
    }
    if (/Take the gun/.test(goal)) return use(/^Take/) || void to(mark('goal'), 0.8);
    /* a lantern comes near: low, and out of its way; from one who comes to a noise at a walk */ const k = H.S.nearest(),
      sight = m.data.s03.fog.sight,
      d = k ? flat(k.pos, p) : 99;
    if (how !== 'bells' && k?.eyes && d < sight + 4) {
      low(k.state !== 'listen' && d < sight + 1);
      if (d > sight + 2 && k.state !== 'listen') return hold();
      const y = Math.atan2(p.x - k.pos.x, p.z - k.pos.z),
        on = Math.atan2(ROCK.x - p.x, ROCK.z - p.z),
        q = y + Math.max(-0.9, Math.min(0.9, wrap(on - y)));
      return void to({ x: p.x + Math.sin(q) * 5, z: p.z + Math.cos(q) * 5 }, 0.3);
    }
    low(false);
    if (/^.*cut the net/.test(label) || m.data.kneels) if (!m.data.s03.keep.cut) return hold('KeyE');
    if (how !== 'bells' && !W.called && W.i > 0) return (hold(), (W.called = tap('KeyH', 0.5)), (W.since = g.time + 6));
    if (how === 'bells') return void to(ROCK, 0.4);
    /* now and then he stands and listens, but not where he has just whistled */ if (g.time - W.since > 6) {
      if (g.time - W.since > 9.5) W.since = g.time;
      return hold();
    }
    const [x, z] = ROUND[Math.min(W.i, ROUND.length - 1)];
    if (flat({ x, z }, p) < 1.2 && W.i < ROUND.length - 1) W.i++;
    to({ x, z }, 0.4);
  };
  const DASH = { west: [[-2704, -161], [-2752, -164]], sheep: [[-2796, -165], [-2857, -176]], search: [[-2808, -118]] };
  const as = (step, careful) => (t) => {
    const how = window.__how,
      R = window.__rude;
    if (!/^(dash|charge|stand)$/.test(how ?? '')) return careful(t);
    /* before the lanterns come the first scene only waits for him */ if (step === 'west' && !t.B.run().data.tracks?.S.list.length) {
      t.g.input.mouse.right = false;
      return careful(t);
    }
    if (how === 'dash') return R.dash(DASH[step])(t);
    const men = (t.B.run().data.tracks?.S.list ?? []).map((k) => k.pos);
    if (!men.length) return R.dash(DASH[step])(t);
    return how === 'stand' ? R.stand(t, men, t.B.run().data.s03.rifle) : R.charge(t, men);
  };
  Object.assign((window.__ch2 ??= {}), { 's03_bread/west': as('west', west), 's03_bread/sheep': as('sheep', sheep), 's03_bread/search': as('search', search) });
}
const run = (step, how, o = {}) =>
  tries({
    id: 's03_bread',
    steps: [step],
    how,
    bots,
    secs: 260,
    see: () => {
      const H = __try.data.tracks;
      return { wiped: H?.wiped, keep: __try.data.s03?.keep, lost: __bot.ev.filter((e) => e[0] === 'mission:fail').at(-1)?.[2] };
    },
    ...o,
  });
/** What each step needs when he comes to it, first or after a loss, in the page. */
const THERE = {
  west: () => { const c = __bot.run().data.camp, H = __bot.run().data.tracks; return { ok: !!c && c.burns && c.plays && c.barks && !!c.loaf.parent && H.herd.list.length > 6, fire: c?.burns, radio: c?.plays, loaf: !!c?.loaf.parent, flock: H?.herd.list.length }; },
  sheep: () => { const H = __bot.run().data.tracks; return { ok: !!H && H.S.list.length === 3 && H.herd.list.length > 6 && H.wiped === 0 && !__bot.run().data.s03.keep.ravine, men: H?.S.list.length, flock: H?.herd.list.length, wiped: H?.wiped }; },
  search: () => { const m = __bot.run(), H = m.data.tracks; return { ok: !!H && H.S.list.length === 3 && !m.data.s03.laid && m.data.s03.rifle.out && m.data.s03.keep.cut === 0, men: H?.S.list.length, gun: m.data.s03.rifle.out, cut: m.data.s03.keep.cut }; },
};
/** Loses twice in the middle of a step: everything has to be there again. */
const again = (step, n) => async (t) => {
  await t.open(`qa&mission=s03_bread&step=${n}`);
  await t.autopilot(bots);
  for (let i = 0; i < 3; i++) {
    const s = await t.until('at the checkpoint', (w) => __bot.step() === w && !__bot.scene() && !__bot.run().over && __game.player.state === 'foot' && __bot.run() !== window.__try && __bot.run().data.tracks?.S && __bot.obj(), 90, 's03_bread/' + step);
    if (!s) return;
    await t.nap(1);
    const o = await t.ev(THERE[step]);
    t.ok(`${step}: everything is there, time ${i + 1}`, o.ok, JSON.stringify(o));
    if (i === 2) break;
    /* he plays a while, then it is lost */ await t.ev(() => (window.__try = __bot.run()));
    const at = await t.ev(() => __game.time);
    await t.until('some way on', (a) => __game.time - a > 25 || __bot.run() !== __try || __try.over, 90, at);
    await t.ev(() => __try.over || __bot.run() !== __try || __try.fail(['The robot gives up.'], ['Once more.']));
  }
};
export const jobs = {};
/** Runs by name, no group plays them. */
export const later = {
  'dash-west-s03_bread': run('west', 'dash', { most: 0 }),
  'stand-west-s03_bread': run('west', 'stand', { most: 0 }),
  'dash-sheep-s03_bread': run('sheep', 'dash', { most: 0, secs: 230 }),
  'stand-sheep-s03_bread': run('sheep', 'stand', { most: 0 }),
  'charge-sheep-s03_bread': run('sheep', 'charge', { most: 1 / 8 }),
  'dash-search-s03_bread': run('search', 'dash', { most: 1 / 8 }),
  'stand-search-s03_bread': run('search', 'stand', { most: 0 }),
  'charge-search-s03_bread': run('search', 'charge', { most: 0 }),
  'told-search-s03_bread': run('search', 'told', { most: 0 }),
  'bells-search-s03_bread': run('search', 'bells', { most: 1, least: 0 }),
  'wipe-sheep-s03_bread': run('sheep', 'wipe', { most: 1, least: 1 / 2 }),
  'ravine-sheep-s03_bread': run('sheep', 'ravine', { most: 1, least: 1 / 2 }),
  'careful-search-s03_bread': run('search', 'careful', { most: 1, least: 1 / 2 }),
  'again-west-s03_bread': again('west', 0),
  'again-sheep-s03_bread': again('sheep', 1),
  'again-search-s03_bread': again('search', 2),
};
