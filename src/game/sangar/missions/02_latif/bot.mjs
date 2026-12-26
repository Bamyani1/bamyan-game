/** Mission two has a player of its own (tools/qa/sangar.mjs). Here are only those who don't play along. */
import { idle, tries } from '../../../../../tools/qa/rude.mjs';
const id = 's02_latif';
function bots() {
  const { dash, charge, stand } = window.__rude,
    night = (t) => t.B.run()?.data?.tak,
    men = (n) => n.squad.alive.map((m) => m.pos),
    crate = [252.8, -238.2],
    street = [
      [76, -214],
      [90, -214.5],
      [94.3, -222.3],
      [103, -222.3],
      [116, -220],
      [130, -219.5],
    ],
    road = [
      [150, -223.5],
      [185, -228],
      [215, -231],
      [238, -233.5],
      [250, -235.4],
    ],
    take = (t) => {
      if (!/^Take the rifle/.test(t.g.interact.current?.label?.[0] ?? '')) return dash([crate])(t);
      t.hold();
      t.tap('KeyE', 0.8);
    },
    fight = (t) => {
      const n = night(t);
      return !n ? t.hold() : window.__how === 'stand' ? stand(t, men(n), n.rifle) : charge(t, men(n));
    },
    on = dash(road),
    /* the soldier who comes in: `m.data.guest`, from the moment he stands in the door */ guest = (t) => t.B.run()?.data?.guest,
    out = dash([
      [-36.2, -193.4],
      [-36, -199],
      [-20, -203],
    ]);
  Object.assign((window.__ch2 ??= {}), {
    's02_latif/tea': (t) => (window.__how === 'idle' || !guest(t) ? t.hold() : window.__how === 'dash' ? out(t) : void charge(t, [guest(t).position])),
    's02_latif/cross': dash(street),
    's02_latif/half': on,
    's02_latif/look': on,
    's02_latif/post': take,
    's02_latif/fight': fight,
    's02_latif/truck': fight,
  });
}
const see = () => {
    const n = __try.data.tak;
    return { shots: n?.rifle.shots, men: n?.squad.alive.length, truck: n?.truck?.fate ?? !!n?.truck };
  },
  job = (how, steps, o) => tries({ id, how, steps, bots, see, ...o });
export const later = {
  /* need the soldier in the tea house */ 'idle-tea-s02_latif': job('idle', ['tea'], { most: 1, least: 1 }),
  'dash-tea-s02_latif': job('dash', ['tea'], { most: 0 }),
  'charge-tea-s02_latif': job('charge', ['tea'], { most: 0 }),
  'dash-cross-s02_latif': job('dash', ['cross']),
  'dash-road-s02_latif': job('dash', ['half', 'look']),
  'dash-post-s02_latif': job('dash', ['look', 'post', 'fight'], { secs: 240 }),
  'charge-post-s02_latif': job('charge', ['fight'], { secs: 240 }),
  'stand-post-s02_latif': job('stand', ['fight'], { secs: 240 }),
  'idle-s02_latif': idle({ id, steps: ['roof', 'cross', 'half', 'look', 'post'], calm: () => !__bot.run()?.data?.tak?.squad.angry }),
  /** One man is left and never sees him: the fight is not over, and it doesn't end by itself. */
  'last-post-s02_latif': async (t) => {
    await t.open('qa');
    const n = await t.ev((id) => __game.missions.tale.steps(id).findIndex((q) => q.id === 'fight'), id);
    await t.open(`qa&mission=${id}&step=${n}`);
    await t.ev(() => {
      const g = __game;
      window.__left = 0;
      setInterval(() => {
        const S = __bot.run()?.data?.tak?.squad;
        if (__bot.step() !== 's02_latif/fight' || !S?.hot || !S.alive.length) return;
        window.__left ||= g.time;
        g.player.health = 100;
        for (const m of S.alive.slice(1)) m.s.take({ at: m.s.chest(m.pos.clone()), dir: m.pos.clone().set(1, 0, 0), zone: 'head', bone: 'Head', damage: 999, power: 0.5, by: null });
        g.player.teleport(168, -196);
      }, 200);
    });
    const o = await t.until('a minute', () => window.__left && (__game.time - window.__left > 60 || __bot.step() !== 's02_latif/fight') && { secs: Math.round(__game.time - window.__left), step: __bot.step(), men: __bot.run()?.data.tak?.squad.alive.length }, 200);
    t.ok('the fight goes on while one man stands', o && o.step === 's02_latif/fight' && o.men > 0, JSON.stringify(o));
  },
};
