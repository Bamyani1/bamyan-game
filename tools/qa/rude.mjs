// Somebody who doesn't play along, for the missions of Sangar: runs past, runs straight in, stands and shoots, or stands about. Never crouches, hides, guards or binds himself.
// A folder's bot.mjs exports such jobs as `later`: they are called by name, npm run cloud -- <branch> dash-road-s02_latif, and no group plays them. TRIES=8 how often.
/** In the page, before the folder's own robot: window.__rude */
export function rude() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  /** On his way without a look at anybody. */
  const dash = (way) => (t) => {
    const { g, B, walk } = t,
      p = g.player.position,
      W = (window.__dash = window.__dash?.of === B.run() && window.__dash.way === way ? window.__dash : { of: B.run(), way, i: 0 }),
      [x, z] = way[Math.min(W.i, way.length - 1)];
    if (Math.hypot(x - p.x, z - p.z) < 2 && W.i < way.length - 1) W.i++;
    return walk({ x, y: p.y, z }, 'dash' + W.i, true, 0.4);
  };
  /** At the nearest of them, fists first. True: he has somebody. */
  const charge = (t, men) => {
    const { g, T, hold, walk } = t,
      P = g.player,
      m = men.sort((a, b) => flat(a, P.position) - flat(b, P.position))[0],
      W = (window.__fists ??= { hit: 0 });
    g.input.mouse.right = false;
    if (!m) return void hold();
    const d = flat(m, P.position);
    if (d > 2) return walk({ x: m.x, y: m.y, z: m.z }, 'at', true, 0.8), true;
    P.camera.yaw = Math.atan2(m.x - P.position.x, m.z - P.position.z);
    hold(d > 1.35 ? 'KeyW' : '');
    if (T() - W.hit > 0.5) {
      W.hit = T();
      g.input.mouse.leftHit = true;
    }
    return true;
  };
  /** Stays where he is and shoots whom he sees. `r`: the rifle of the mission. */
  const stand = (t, men, r) => {
    const { g, hold, tap } = t,
      c = g.player.camera,
      e = g.camera.position,
      W = (window.__gun ??= { aim: 0 });
    hold();
    if (r.clip === 0) return void tap('KeyR', 1);
    for (const m of men.sort((a, b) => flat(a, e) - flat(b, e))) {
      const v = e.clone().set(m.x, m.y + 1.2, m.z).sub(e),
        n = v.length();
      if (n > 80 || g.physics.raycast(e, v.clone().divideScalar(n), n - 0.8, 1)) continue;
      const look = g.camera.getWorldDirection(e.clone()),
        turn = Math.atan2(v.x, v.z) - Math.atan2(look.x, look.z);
      c.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.4 + (Math.random() - 0.5) * 0.01;
      c.pitch += (Math.atan2(v.y, Math.hypot(v.x, v.z)) - Math.asin(look.y)) * 0.4 + (Math.random() - 0.5) * 0.01;
      g.input.mouse.right = true;
      W.aim ||= g.time;
      if (r.ready && r.on && g.time - W.aim > 0.9) {
        g.input.mouse.left = g.input.mouse.leftHit = true;
        setTimeout(() => (g.input.mouse.left = false), 60);
        W.aim = 0;
      }
      return;
    }
    g.input.mouse.right = false;
    W.aim = 0;
    if (r.clip < 4) tap('KeyR', 1);
  };
  window.__rude = { flat, dash, charge, stand };
}
/** TRIES times the steps `steps` of mission `id` in the way `how` (window.__how), and he may get through at most `most` of them, and at least `least`. `see`: what else to write down, in the page. */
export const tries =
  ({ id, steps, how, bots, most = 1 / 8, least = 0, secs = 150, see = () => ({}) }) =>
  async (t) => {
    const N = +process.env.TRIES || 8,
      got = [];
    await t.open('qa');
    const from = await t.ev(([id, s]) => __game.missions.tale.steps(id).findIndex((q) => q.id === s), [id, steps[0]]);
    await t.open(`qa&mission=${id}&step=${from}`);
    await t.ev(([how, steps]) => Object.assign(window, { __how: how, __steps: steps }), [how, steps.map((s) => id + '/' + s)]);
    await t.ev(rude);
    await t.autopilot(bots);
    for (let i = 0; i < N; i++) {
      if (i) await t.ev(([id, s]) => __game.missions.start(id, s), [id, from]);
      if (!(await t.until('it begins', () => __steps[0] === __bot.step() && !__bot.scene() && __bot.run() !== window.__try, 90))) break;
      await t.ev(() => Object.assign(window, { __try: __bot.run(), __from: __game.time, __evs: __bot.ev.length }));
      const o = await t.until(
        'it ends',
        () => {
          const r = __try,
            same = __bot.run() === r,
            /* the last step ends with the mission */ passed = __bot.ev.slice(__evs).some((e) => e[0] === 'mission:pass');
          return (r.over || !same || !__steps.includes(__bot.step())) && { through: passed || (!r.over && same), secs: Math.round(__game.time - __from), health: Math.round(__game.player.health) };
        },
        secs,
      );
      got.push({ ...(o || { late: await t.ev(() => ({ at: __game.player.position.toArray().map(Math.round), step: __bot.step(), task: __bot.obj() })) }), ...(await t.ev(see)) });
      t.log(steps[0], how, i + 1, JSON.stringify(got.at(-1)));
    }
    const won = got.filter((o) => o.through).length;
    t.ok(`${how} from ${steps[0]}: got through ${won} of ${N}`, got.length === N && won <= Math.ceil(N * most) && won >= N * least, got.map((o) => (o.through ? `${o.secs} s, health ${o.health}` : o.late ? 'still there' : 'lost')).join(' | '));
  };
/** No key at each of these checkpoints for a minute: nobody comes, nothing is lost. `calm`: in the page, whether nobody is after him. */
export const idle =
  ({ id, steps, calm = () => true, secs = 60 }) =>
  async (t) => {
    for (const s of steps) {
      await t.open('qa');
      const n = await t.ev(([id, s]) => __game.missions.tale.steps(id).findIndex((q) => q.id === s), [id, s]);
      await t.open(`qa&mission=${id}&step=${n}`);
      if (!(await t.until('it begins', (w) => __bot.step() === w && !__bot.scene() && __game.player.state === 'foot', 90, `${id}/${s}`))) continue;
      await t.ev((calm) => Object.assign(window, { __try: __bot.run(), __from: __game.time, __calm: new Function(`return (${calm})()`) }), String(calm));
      const o = await t.until('a while', (secs) => (__game.time - __from > secs || !__calm() || __try.over || __bot.run() !== __try) && { secs: Math.round(__game.time - __from), calm: __calm(), over: __try.over || __bot.run() !== __try, health: Math.round(__game.player.health) }, secs + 60, secs);
      t.ok(`left in peace at ${s}`, o && o.calm && !o.over && o.health === 100, JSON.stringify(o));
    }
  };
