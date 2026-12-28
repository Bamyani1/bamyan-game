/** Somebody who doesn't play along: runs past, runs straight in, or stands and shoots. Never crouches, hides, guards, binds himself or uses Gorgak. */
export function rude() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    /* on his way without a look at anybody */ dash = (way) => (t) => {
      const { g, B, walk } = t,
        W = (window.__dash = window.__dash?.of === B.run() && window.__dash.step === B.step() ? window.__dash : { of: B.run(), step: B.step(), i: 0 }),
        p = g.player.position,
        [x, z] = way[Math.min(W.i, way.length - 1)];
      if (Math.hypot(x - p.x, z - p.z) < 2 && W.i < way.length - 1) W.i++;
      walk({ x, y: p.y, z }, 'dash' + W.i, true, 0.4);
    };
  Object.assign((window.__ch2 ??= {}), {
    's01_night/road': dash([
      [-349, -184],
      [-341, -166.5],
      [-317, -163],
      [-274, -164.5],
      [-244, -160],
      [-226, -143],
      [-226.5, -135],
      [-229, -127.5],
      [-246, -129.5],
    ]),
    's01_night/river': dash([
      [-226, -124],
      [-213, -112.5],
    ]),
    /* down the middle of the street, with his gun as in the lane if he is to shoot */ 's01_night/patrol': (t) => {
      if (/^Pick up the list/.test(t.g.interact.current?.label ?? '')) {
        t.hold();
        return void t.tap('KeyE', 0.8);
      }
      /* where nothing hides him, and there he stays */ if (window.__lane === 'open') {
        const p = t.g.player.position,
          to = { x: -108.5, y: p.y, z: -165 };
        return flat(to, p) > 1.5 ? t.walk(to, 'open', false, 1) : t.hold();
      }
      const L = t.B.run()?.data?.patrol,
        near = L?.men.find((k) => !k.down && flat(k.pos, t.g.player.position) < (window.__lane === 'stand' ? 60 : 3));
      return near && window.__lane !== 'dash'
        ? fight(t, L)
        : dash([
            [-108, -166],
            [-92, -174],
            [-78, -181],
            [-53, -187.5],
          ])(t);
    },
    's01_night/gate': (t) => fight(t, t.B.run()?.data?.lane),
  });
  const fight = (t, L) => {
    const { g, B, T, hold, walk } = t,
      P = g.player,
      p = P.position,
      c = P.camera,
      M = g.input.mouse,
      r = B.run()?.data?.rifle;
    if (!L) return hold();
    const W = (L.rude ??= { hit: 0, t: g.time }),
      m = L.men.filter((k) => !k.down).sort((a, b) => flat(a.pos, p) - flat(b.pos, p))[0];
    if (!m) return hold();
    const d = flat(m.pos, p),
      left = r?.out ? 3 - r.shots : 0;
    M.right = false;
    if (d < 2 || (!left && d < 3)) {
      c.yaw = Math.atan2(m.pos.x - p.x, m.pos.z - p.z);
      hold(d > 1.35 ? 'KeyW' : '');
      if (d < 1.9 && T() - W.hit > 0.5) {
        W.hit = T();
        M.leftHit = true;
      }
      return;
    }
    if (window.__lane === 'stand' && left > 0) {
      const q = m.s.chest(g.camera.position.clone()),
        e = g.camera.position,
        v = q.clone().sub(e),
        n = v.length();
      if (!g.physics.raycast(e, v.clone().divideScalar(n), n - 0.5, 1)) {
        hold();
        c.yaw = Math.atan2(v.x, v.z) + (Math.random() - 0.5) * 0.014;
        c.pitch = Math.atan2(v.y, n) + (Math.random() - 0.5) * 0.014;
        M.right = true;
        W.aim ||= g.time;
        if (r.ready && r.guns?.k > 0.95 && g.time - W.aim > 0.9) {
          M.leftHit = true;
          W.aim = 0;
        }
        return;
      }
    }
    walk({ x: m.pos.x, y: m.pos.y, z: m.pos.z }, 'at' + m.id, true, 0.8);
  };
}
/** `TRIES` times one step in one way, and he may get through at most one time in eight. */
const tries = (step, id, how) => async (t) => {
  const N = +process.env.TRIES || 8,
    got = [];
  await t.open('qa&mission=s01_night&step=' + step);
  await t.ev((h) => (window.__lane = h), how);
  await t.ev(() => {
    const g = __game;
    g.on('combat:shot', ({ by }) => by?.side === 'them' && (window.__shot ||= g.time));
    g.on('combat:hurt', ({ who }) => who.id === 'player' && (window.__hit ||= g.time));
  });
  await t.autopilot(rude);
  for (let i = 0; i < N; i++) {
    if (i) await t.ev((s) => __game.missions.start('s01_night', s), step);
    if (!(await t.until('it begins', (s) => __bot.step() === s && !__bot.scene() && __bot.run() !== window.__try, 90, 's01_night/' + id))) break;
    await t.ev(() => {
      window.__try = __bot.run();
      window.__from = __game.time;
      window.__shot = window.__hit = 0;
    });
    const o = await t.until(
      'it ends',
      (s) => {
        const g = __game,
          r = window.__try,
          n = r.data.s01;
        return (
          (r.over || __bot.run() !== r || __bot.step() !== s) && {
            through: !r.over && __bot.run() === r,
            secs: Math.round(g.time - window.__from),
            health: Math.round(g.player.health),
            found: n?.eyes?.found,
            shots: r.data.rifle?.shots,
            /* seconds from their first shot to the first that hits him, and to the end */ hit: +((window.__hit || g.time) - (window.__shot || g.time)).toFixed(1),
            under: +(g.time - (window.__shot || g.time)).toFixed(1),
          }
        );
      },
      150,
      's01_night/' + id,
    );
    const late =
      o ||
      (await t.ev(() => ({
        late: true,
        at: __game.player.position.toArray().map(Math.round),
        task: __bot.obj(),
        left: __bot.run()?.data.patrol?.alive.map((k) => [k.mind, ...k.pos.toArray().map(Math.round)]),
      })));
    got.push(late);
    t.log(id, how ?? 'dash', i + 1, JSON.stringify(late));
  }
  const won = got.filter((o) => o.through).length;
  t.ok(
    `${id} ${how ?? 'dash'}: got through ${won} of ${N}`,
    got.length === N && won <= Math.ceil(N / 8),
    got.map((o) => (o.through ? `${o.secs} s, health ${o.health}` : 'lost')).join(' | '),
  );
  return got;
};
/** Somebody who only stands in the open street has a few seconds, and then he loses. */
const open = async (t) => {
  const got = await tries(4, 'patrol', 'open')(t),
    lost = got.filter((o) => o.through === false);
  t.ok('whoever stays in the open loses', lost.length >= got.length - 1, `${lost.length} of ${got.length}, under fire ${lost.map((o) => o.under).join(' ')} s`);
  t.ok('the first shots are a warning', lost.every((o) => o.hit > 3), `first hit after ${lost.map((o) => o.hit).join(' ')} s`);
};
export const jobs = {
  'open-patrol-s01_night': open,
  'dash-road-s01_night': tries(1, 'road'),
  'dash-river-s01_night': tries(2, 'river'),
  'dash-patrol-s01_night': tries(4, 'patrol', 'dash'),
  'charge-patrol-s01_night': tries(4, 'patrol', 'charge'),
  'stand-patrol-s01_night': tries(4, 'patrol', 'stand'),
  'charge-s01_night': tries(5, 'gate', 'charge'),
  'stand-s01_night': tries(5, 'gate', 'stand'),
};
