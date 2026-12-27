import { tries } from '../../../../../tools/qa/rude.mjs';
/** The robot on the bare top. `__how` dash, charge or stand: somebody who doesn't play along. */
export function bots() {
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    /* behind the rocks, one after the other */ WAY = [
      [-2794.3, -119.2],
      [-2789.4, -110],
      [-2782.6, -103.2],
      [-2774.8, -95.6],
      [-2776, -85.9],
      [-2781.6, -77.2],
      [-2774.4, -68.8],
      [-2768, -54],
    ];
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
    if (W.i < WAY.length - 1 && flat({ x: WAY[W.i][0], z: WAY[W.i][1] }, p) < 1.1) (W.i++, (W.since = g.time), (W.at = true));
    const [x, z] = WAY[Math.min(W.i, WAY.length - 1)],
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
          return !g.physics.raycast(e, v.divideScalar(n), n - 0.7, 1);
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
      hold();
      say('waits');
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
              return q.l < 40 && flat(q, p) > 24 && flat(q, to) > 14 && !g.physics.raycast(e, v.divideScalar(n), n - 0.8, 1);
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
