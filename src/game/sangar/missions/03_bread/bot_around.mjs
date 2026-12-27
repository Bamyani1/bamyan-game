import { tries } from '../../../../../tools/qa/rude.mjs';
/** The robot on the bare top. `__how` dash, charge or stand: somebody who doesn't play along. */
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    /* from rock to rock to the pass */ ROCKS = [
      [-2793.5, -117.5],
      [-2788, -108.5],
      [-2781.5, -101.5],
      [-2773.5, -94],
      [-2775, -84],
      [-2780.5, -75.5],
      [-2773.5, -67],
    ],
    PASS = { x: -2768, z: -54 },
    /* the side of rock `i` where it stands between him and the nearest of these men */ behind = (i, men) => {
      if (!ROCKS[i]) return PASS;
      const [x, z] = ROCKS[i],
        k = men.map((q) => q.pos).sort((a, b) => flat(a, { x, z }) - flat(b, { x, z }))[0],
        q = k && flat(k, { x, z }) < 36 ? k : { x: x + 3, z: z + 4 },
        l = flat(q, { x, z }) || 1;
      return { x: x + ((x - q.x) / l) * 1.95, z: z + ((z - q.z) / l) * 1.95 };
    };
  const careful = (t) => {
    const { g, B, T, hold, tap, walk } = t,
      m = B.run(),
      H = m.data.hill,
      P = g.player,
      p = P.position,
      c = P.camera,
      M = g.input.mouse,
      W = (window.__hill = window.__hill?.of === m ? window.__hill : { of: m, i: 0, since: g.time, sent: 0, hit: 0, aim: 0, told: [] }),
      say = (s) => W.told.at(-1)?.[1] !== s && W.told.push([Math.round(g.time - W.t0), s]),
      low = (on) => P.crouching !== on && tap('KeyC', 0.5),
      label = g.interact.current?.label?.[0] ?? '',
      look = (q, up = 1.2, k = 0.3) => {
        const e = g.camera.position,
          d = g.camera.getWorldDirection(e.clone()),
          v = e
            .clone()
            .set(q.x, (q.y ?? g.world.floorAt(q.x, q.z)) + up, q.z)
            .sub(e);
        c.yaw += wrap(Math.atan2(v.x, v.z) - Math.atan2(d.x, d.z)) * k;
        c.pitch += (Math.atan2(v.y, Math.hypot(v.x, v.z)) - Math.asin(d.y)) * k;
        return v.normalize().dot(d);
      };
    if (!H || document.querySelector('.b-lb')) return hold();
    W.t0 ??= g.time;
    if (H.S.angry) W.found ??= Math.round(g.time - W.t0);
    if (!W.asks) {
      const f = H.S.onRaise;
      W.asks = true;
      H.S.onRaise = (at, by, seen) => {
        W.by ??= by
          ? `${by.no} at ${Math.round(by.pos.x)},${Math.round(by.pos.z)}, ${Math.round(flat(by.pos, p))} m, ${seen ? 'saw' : 'heard'} him ${P.crouching ? 'low' : 'upright'} at ${Math.round(p.x)},${Math.round(p.z)}`
          : 'nobody';
        f(at, by, seen);
      };
    }
    const D = m.data.s03.dog,
      men = H.S.alive.filter((k) => !k.n.floored && !k.n.caught).sort((a, b) => flat(a.pos, p) - flat(b.pos, p)),
      near = men[0],
      free = (k) => !H.does.has(k);
    /* the net first */ if (H.nets.caught) {
      say('cuts the net');
      M.right = false;
      low(false);
      if (/^Cut/.test(label)) return (hold(), void tap('KeyE', 0.7));
      return void walk(D.position, 'net', true, 1.2);
    }
    /* one who stands before him with his boots */ if (near && flat(near.pos, p) < 2.3 && near.head?.awake) {
      say('fists');
      M.right = false;
      low(false);
      look(near.pos, 1.3);
      hold(flat(near.pos, p) > 1.35 ? 'KeyW' : '');
      if (T() - W.hit > 0.5) ((W.hit = T()), (M.leftHit = true));
      return;
    }
    if (/^Knock/.test(label)) return (say('from behind'), hold(), void tap('KeyE', 0.6));
    const calm = men.filter(free);
    if (W.i < ROCKS.length && flat(behind(W.i, calm), p) < 1.1) (W.i++, (W.since = g.time), (W.at = true));
    const { x, z } = behind(W.i, calm),
      /* round his rock, out of their sight: true while he creeps */ cover = (l) => {
        const q = W.i > 0 && behind(W.i - 1, l),
          d = q && flat(q, p);
        if (!q || d > 5 || d < (W.creeps ? 0.35 : 0.8)) return (W.creeps = false);
        walk({ x: q.x, y: p.y, z: q.z }, 'cover' + W.i, false, 0.3);
        return (W.creeps = true);
      },
      foes = men.filter((k) => free(k) && flat(k.pos, p) < 34);
    /* found: he shoots from behind his rock, and changes it now and then */ if (H.S.angry && foes.some((k) => k.head?.awake)) {
      say('shoots');
      W.at = true;
      W.since = g.time;
      const r = m.data.s03.rifle,
        q = foes.find((k) => {
          const e = g.camera.position,
            v = e
              .clone()
              .set(k.pos.x, k.pos.y + (k.low ? 0.8 : 1.25), k.pos.z)
              .sub(e),
            n = v.length();
          return !g.physics.raycast(e, v.divideScalar(n), n - 0.7, 3);
        });
      hold();
      if (r.clip === 0) return void tap('KeyR', 1.2);
      if (q) W.saw = g.time;
      /* nobody to be seen for a while: on to the next rock */ else if (g.time - (W.saw ??= g.time) > 14) {
        M.right = false;
        low(true);
        if (g.time - W.saw > 24) W.saw = g.time;
        return void walk({ x, y: p.y, z }, 'rock' + W.i, false, 0.5);
      }
      if (!q) {
        M.right = false;
        /* down behind the rock, and up for one shot when he sees nobody from there */ W.up = g.time - W.saw > 2 && P.health > 60 && r.clip > 0;
        low(!W.up);
        if (r.clip < 8 && !W.up) tap('KeyR', 1.2);
        if (!W.up) cover(foes);
        return;
      }
      W.up &&= P.health > 45;
      low(!W.up);
      M.right = true;
      const on = look(q.pos, q.low ? 0.8 : 1.2, 0.35);
      W.aim = on > 0.9995 ? W.aim || g.time : 0;
      if (W.aim && r.ready && g.time - W.aim > 0.35) {
        M.left = M.leftHit = true;
        setTimeout(() => (M.left = false), 60);
        W.aim = 0;
        W.up = false;
      }
      return;
    }
    M.right = false;
    low(true);
    /* on to the next rock when nobody looks that way */ const to = { x, z },
      block = men.filter((k) => free(k) && flat(k.pos, p) < 32 && !k.free(p, to)),
      safe = !block.length;
    if (W.at && !safe && g.time - W.since < 26) {
      say('waits');
      if (cover(calm)) return;
      hold();
      const k = block[0];
      if (H.pal.free && g.time - W.sent > 3) {
        /* a howl from somewhere else turns them round, best from behind them */ const e = g.camera.position,
          up = H.pal.perches
            .map((q) => ({ x: q.x, y: g.world.floorAt(q.x, q.z), z: q.z, l: flat(q, k.pos) }))
            .filter((q) => {
              const v = e
                  .clone()
                  .set(q.x, q.y + 0.8, q.z)
                  .sub(e),
                n = v.length();
              return q.l < 40 && flat(q, p) > 24 && flat(q, to) > 14 && !g.physics.raycast(e, v.divideScalar(n), n - 0.8, 3);
            })
            .sort((a, b) => b.l - a.l)[0],
          howl = up && (W.n ?? 0) % 2 === 0;
        look(howl ? up : k.pos, howl ? 0.8 : 1.1);
        if ((howl ? /^Gorgak: howl/ : /^Gorgak: run/).test(label) && tap('KeyE', 1)) {
          W.sent = g.time;
          W.n = (W.n ?? 0) + 1;
          say(label);
        }
      }
      return;
    }
    W.at = false;
    say('to rock ' + W.i);
    walk({ x, y: p.y, z }, 'rock' + W.i, false, 0.5);
  };
  /* as if he had lost here twice already: all but the first try */ if (window.__how === 'again') {
    const M = __game.missions;
    M.start = (id, step) => ((M.lost = { id, step, n: 2 }), void M.go(M.run.mission, step, {}, true));
  }
  Object.assign((window.__ch2 ??= {}), {
    's03_bread/around': (t) => {
      const how = window.__how,
        H = t.B.run().data.hill,
        R = window.__rude;
      if (!how || how === 'careful' || how === 'again') return careful(t);
      if (!H) return t.hold();
      if (how === 'dash') return R.dash([[-2768, -54]])(t);
      const men = H.S.alive.map((k) => k.pos);
      if (!men.length && H.nets.caught) return careful(t);
      if (!men.length) return R.dash([[-2768, -54]])(t);
      return how === 'stand' ? R.stand(t, men, t.B.run().data.s03.rifle) : R.charge(t, men);
    },
  });
}
const run = (how, o = {}) =>
  tries({
    id: 's03_bread',
    steps: ['around'],
    how,
    bots,
    secs: 240,
    see: () => {
      const H = __try.data.hill;
      return {
        found: window.__hill?.found,
        by: window.__hill?.by,
        men: H?.S.alive.length,
        sent: H?.pal.sent,
        nets: H?.nets.left,
        tries: __try.tries,
        lost: __bot.ev.filter((e) => e[0] === 'mission:fail').at(-1)?.[2]?.[0],
        told: (window.__hill?.told ?? [])
          .map((q) => q.join(' '))
          .join(', ')
          .slice(0, 900),
      };
    },
    ...o,
  });
export const jobs = {};
/** Runs by name, no group plays them. */
export const later = {
  'dash-around-s03_bread': run('dash'),
  'charge-around-s03_bread': run('charge'),
  'stand-around-s03_bread': run('stand'),
  'careful-around-s03_bread': run('careful', { most: 1, least: 3 / 8 }),
  'again-around-s03_bread': run('again', { most: 1, least: 5 / 8 }),
};
