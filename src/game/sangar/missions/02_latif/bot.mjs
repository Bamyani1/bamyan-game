/** Mission two has a player of its own (tools/qa/sangar.mjs). Here are only those who don't play along. */
import { idle, tries } from '../../../../../tools/qa/rude.mjs';
const id = 's02_latif';
function bots() {
  const { dash, charge, stand } = window.__rude,
    night = (t) => t.B.run()?.data?.tak,
    men = (n) => n.squad.alive.filter((m) => !m.s.resting).map((m) => m.pos),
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
      return !n ? t.hold() : window.__how === 'stand' ? stand(t, [...men(n), ...(n.truck?.alive ? [n.truck.gunner.position] : [])], n.rifle) : charge(t, men(n));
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
  'stand-truck-s02_latif': job('stand', ['truck'], { secs: 240 }),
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
  /** Loses twice at the fight and twice at the truck: each time everybody and everything is there again, and he has his gun, his health and a bandage. */
  'again-post-s02_latif': async (t) => {
    await t.open('qa');
    for (const name of ['fight', 'truck']) {
      const n = await t.ev(([id, name]) => __game.missions.tale.steps(id).findIndex((q) => q.id === name), [id, name]);
      await t.open(`qa&mission=${id}&step=${n}`);
      for (let i = 1; i < 3; i++) {
        await t.until('he plays', (name) => __bot.step() === 's02_latif/' + name && __game.player.state === 'foot', 60, name);
        await t.ev(() => {
          window.__was = __bot.run();
          __game.player.damage(999);
        });
        await t.until('loss ' + i, () => __bot.run() && __bot.run() !== window.__was && __game.player.state === 'foot' && __bot.run().data.tak?.rifle.clip === 30, 60);
        await t.nap(3);
        await t.ev(() => __game.player.teleport(256, -235));
        const o = await t.until(
          'they come',
          () => {
            const d = __bot.run().data;
            return (d.waves ? d.waves.begun.length : d.tak.truck) && { men: d.waves?.left ?? 0, all: d.waves?.total ?? 0, cloth: d.tak.mend.count, clip: d.tak.rifle.clip, bottle: !!d.tak.bottle && !d.tak.bottle.gone, lamps: d.post.lamps.filter((l) => l.k > 0.9).length };
          },
          90,
        );
        t.ok(`${name}, after loss ${i} all is there again`, o && o.men === o.all && o.all >= (name === 'fight' ? 7 : 0) && o.cloth > 0 && o.clip === 30 && o.bottle && o.lamps === 6, JSON.stringify(o));
      }
    }
  },
  /** He hides from the gun truck and never shoots: it goes on. */
  'last-truck-s02_latif': async (t) => {
    await t.open('qa');
    const n = await t.ev((id) => __game.missions.tale.steps(id).findIndex((q) => q.id === 'truck'), id);
    await t.open(`qa&mission=${id}&step=${n}`);
    await t.ev(() => {
      window.__left = 0;
      setInterval(() => {
        const g = __game;
        if (!__bot.run()?.data?.tak?.truck) return;
        window.__left ||= g.time;
        g.player.health = 100;
        g.player.teleport(168, -196);
      }, 200);
    });
    const o = await t.until('a minute', () => window.__left && (__game.time - window.__left > 60 || __bot.step() !== 's02_latif/truck') && { step: __bot.step(), truck: __bot.run()?.data.tak?.truck?.mode }, 260);
    t.ok('the truck does not give up', o && o.step === 's02_latif/truck' && !!o.truck, JSON.stringify(o));
  },
};
