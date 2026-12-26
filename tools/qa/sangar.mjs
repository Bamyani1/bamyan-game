// Plays the missions of Sangar with a bot that only has keys and mouse. Usage: node tools/qa/sangar.mjs <job> [--out dir] [--size 1200x750] [--roof low|tall] [--step 0..7] [--cut light1,light3] [--every 8] (with SHOTS=1: a picture every 8 seconds)
// Jobs: play (from the title of the mission to its end, creeping and with an eye on the lights), fight (from the post on), empty (the last fight when no guard of the night is left), loud (runs, is found, has to come back from a checkpoint), title (its entry in the title menu, Continue, chapter one untouched), saves (older, damaged and foreign saved games), free (its own free play, chapter one untouched)
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
const [, , what = 'play'] = process.argv;
const opt = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const [W, H] = opt('--size', '1200x750').split('x').map(Number),
  out = opt('--out', process.env.TMPDIR ?? '.');
mkdirSync(out, { recursive: true });
const b = await launch(),
  p = await b.newPage({ viewport: { width: W, height: H } });
await p.routeWebSocket(/.*/, () => {});
const errs = new Map();
const bad = (t) => errs.set(t, (errs.get(t) ?? 0) + 1);
p.on('console', (m) => {
  if (m.type() === 'error') bad(m.text().slice(0, 400));
});
p.on('pageerror', (e) => bad((e.stack ?? e.message).slice(0, 600)));
const t0 = Date.now(),
  log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), ...a),
  res = [],
  ok = (n, v, d = '') => {
    res.push(!!v);
    log(v ? 'PASS' : 'FAIL', n, d);
    return !!v;
  };
/* the page has its own clock: the game stands still while the bot is asked, and nothing depends on how busy the computer is */ const FAST = !!(
  process.env.BLIND && +process.env.FAST
);
/* then the clock of browser.mjs does it */ let clock = 0,
  own = false;
const ev = (f, a) => p.evaluate(f, a),
  nap = async (s) => {
    clock += s;
    if (!own) return p.waitForTimeout(s * 1000);
    await p.clock.runFor(Math.round(s * 1000));
  };
let pics = 0;
const shot = async (n) => {
  if (process.env.BLIND) {
    if (!process.env.SHOTS) return;
    const seen = ev(() => window.__look());
    if (own) await p.clock.runFor(40);
    await seen;
  }
  await p.screenshot({ path: `${out}/${String(++pics).padStart(2, '0')}-${n}.png` });
};
let first = true;
const open = async (q) => {
  if (!process.env.REAL && !FAST && first) await p.clock.install();
  else if (own) {
    await p.clock.resume();
    own = false;
  }
  first = false;
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${q}`, { timeout: 60000 });
  await p.waitForFunction('window.__ready', null, { timeout: 240000 });
  for (let i = 1; !own && !FAST && !process.env.REAL; i++) {
    const at = (await ev(() => Date.now())) + 3000 * i;
    try {
      await p.clock.pauseAt(at);
      own = true;
    } catch (e) {
      if (i > 5) throw e;
    }
  }
  await ev(bot);
};
/** Lives in the page. */
function bot() {
  const g = window.__game,
    B = (window.__bot = { ev: [], log: [], falls: 0, seen: 0, heard: 0, style: 'quiet', roof: 'low', on: true, told: '' }),
    P = g.player,
    held = new Set(),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    dist = (a, q) => Math.hypot(a.x - q.x, a.z - q.z);
  for (const k of ['mission:start', 'mission:pass', 'mission:fail', 'game:end'])
    g.on(k, (e) => {
      B.ev.push([k, e.id ?? '', e.reason ?? '']);
      if (k === 'mission:fail') B.falls++;
    });
  const hold = (...k) => {
    for (const q of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) {
      const on = k.includes(q);
      if (on !== held.has(q) || (on && !g.input.keys.has(q))) {
        g.input.sim(q, on);
        if (on) held.add(q);
        else held.delete(q);
      }
    }
  };
  const last = {};
  const tap = (k, every = 0.6) => {
    if (g.time - (last[k] ?? -9) < every) return false;
    last[k] = g.time;
    g.input.sim(k, true);
    setTimeout(() => g.input.sim(k, false), 70);
    return true;
  };
  const low = (on) => {
    if (P.crouching !== on) tap('KeyC', 0.5);
  };
  let side = 0,
    sideT = 0,
    px = 0,
    pz = 0,
    mt = 0;
  /** Walks to a place: 'creep', 'walk' or 'run'. Steps aside when something is in the way. */
  const go = (q, how, stop = 0.7) => {
    const p = P.position,
      d = dist(p, q);
    if (!P.gun?.aim) P.camera.yaw += wrap(Math.atan2(q.x - p.x, q.z - p.z) - P.camera.yaw) * 0.35;
    low(how === 'creep');
    if (d < stop) {
      hold();
      return d;
    }
    if (g.time - mt > 1.2) {
      if (Math.hypot(p.x - px, p.z - pz) < 0.35) {
        side = side === 'KeyD' ? 'KeyA' : 'KeyD';
        sideT = g.time + 0.7 + Math.random() * 1.2;
      }
      px = p.x;
      pz = p.z;
      mt = g.time;
    }
    hold('KeyW', g.time < sideT ? side : '', how === 'run' ? 'ShiftLeft' : '');
    return d;
  };
  let mind = null,
    way = null;
  import('/src/combat/mind/index.ts').then(
    (m) => (mind = m.minds),
    () => {},
  ); /** The same, but round the houses, by the map that his enemies walk by: a straight line leads into yards with one way out. */
  const trek = (q, how, stop) => {
    const p = P.position;
    if (!way || dist(way.to, q) > 5 || g.time - way.t > 4)
      way = { to: { x: q.x, z: q.z }, t: g.time, i: 0, job: mind?.(g).ground.way(p.clone(), { x: q.x, y: q.y ?? g.world.floorAt(q.x, q.z), z: q.z }) };
    const W = way.job?.done ? way.job.out?.way : null;
    if (!W?.length || dist(p, q) < stop) return go(q, how, stop);
    while (way.i < W.length - 1 && dist(p, W[way.i]) < 0.9) way.i++;
    go(W[way.i], how, 0.4);
    return dist(p, q);
  };
  const N = () => g.missions.run?.data?.tak,
    men = (n) => n.squad.alive;
  const step = () => {
    const r = g.missions.run;
    return r && !r.over ? r.mission.steps[r.step].id : '';
  };
  /** Is he turned to me, and how far could he see me? */
  const eyes = (m) => {
    const p = m.pos,
      d = dist(p, P.position);
    return { d, me: Math.abs(wrap(Math.atan2(P.position.x - p.x, P.position.z - p.z) - m.n.yaw)) < 0.95 };
  };
  const ROAD = [
    [-30, -203],
    [0, -206],
    [30, -209],
    [61, -213],
    [76, -214],
    [90, -214.5],
    [94.3, -222.3],
    [103, -222.3],
    [116, -220],
    [130, -219.5],
    [150, -223.5],
    [185, -228],
    [215, -231],
    [238, -233.5],
    [250, -235.4],
  ];
  let k = 0;
  const nearest = () =>
    ROAD.reduce(
      (b, q, i) => (Math.hypot(q[0] - P.position.x, q[1] - P.position.z) < Math.hypot(ROAD[b][0] - P.position.x, ROAD[b][1] - P.position.z) ? i : b),
      0,
    );
  let waitT = 0,
    fled = 0,
    tossT = 0,
    toss = null;
  /** One careful step along the road to `end`: hides from eyes, lies still in the light, walks while something is louder. */
  let lx = 0,
    lz = 0;
  const sneak = (n, end) => {
    const p = P.position;
    if (Math.hypot(p.x - lx, p.z - lz) > 5) {
      k = nearest();
      spot = null;
    }
    /* set down somewhere else */ lx = p.x;
    lz = p.z;
    const cover = n.noise.cover,
      M = men(n)
        .map((m) => ({ m, ...eyes(m) }))
        .sort((a, b) => a.d - b.d);
    if (n.squad.angry && dist(p, { x: 251.6, z: -235.6 }) < (P.health > 55 ? 42 : 24)) {
      B.told = 'to the rifle';
      go({ x: 251.6, z: -235.6 }, 'run', 0.5);
      return;
    }
    if (n.squad.angry && fled && g.time - fled > 40) {
      /* they wait for him to come out: nobody hides for ever */ B.told = 'dash to the rifle';
      trek({ x: 251.6, z: -235.6 }, 'run', 2.5);
      return;
    }
    if (n.squad.angry) {
      B.told = 'flee';
      if (!fled) {
        fled = g.time;
        k = Math.max(0, nearest() - 2);
        spot = null;
      }
      const S = M.filter((q) => q.d < 60).map((q) => q.m);
      if (S[0] && dist(S[0].pos, p) < 2.2) {
        P.camera.yaw = Math.atan2(S[0].pos.x - p.x, S[0].pos.z - p.z);
        hold(dist(S[0].pos, p) > 1.2 ? 'KeyW' : '');
        if (g.time - (last.hit ?? 0) > 0.45) {
          last.hit = g.time;
          g.input.mouse.leftHit = true;
        }
        return;
      }
      hide(
        S.map((q) => q.pos),
        4,
        p.x - 15,
      );
      return;
    }
    if (fled) {
      fled = 0;
      k = nearest();
    }
    const f = M[0];
    if (f && f.d < 30 && /round|look/.test(f.m.mind) && g.interact.current?.id === f.m.id) {
      hold();
      tap('KeyE');
      B.told = 'knock';
      return;
    }
    const L = n.lights.live.map((h) => ({ h, d: dist(h.pos, p) })).sort((a, b) => a.d - b.d),
      h = L[0],
      on = L.find((q) => (q.h.inside && q.h.clear) || (q.h.soon !== null && q.h.soon < 0.9))?.h;
    if (on && !(f && f.d < 5)) {
      if (on.lit && on.ear > 0.5) {
        B.told = 'out of the light';
        hide([on.lens], 3, p.x - 4, 'creep');
      } else {
        B.told = 'still';
        low(true);
        hold();
      }
      return;
    }
    if (f && f.d < 24 && (f.d < 15 || Math.abs(f.m.pos.y - p.y) < 3)) {
      const his = f.m.round,
        at = his?.[f.m.i],
        way = at ? dist(f.m.pos, at) : 0,
        left = f.m.mind === 'look' ? 2.5 : his?.length < 2 ? 3 : f.m.rest,
        mine = cover && cover.left > 2 ? 3.2 : 1.6,
        time = f.m.going && way / 1.35 > f.d / (mine - 1.35 || 1) ? f.d / (mine - 1.35) : (f.d + way) / mine;
      /* does he reach him before he turns round? */ if (!f.me && time < left - 0.4) {
        B.told = 'behind ' + f.m.no;
        go(f.m.pos, cover || f.d > 14 ? 'walk' : 'creep', 0.4);
        return;
      }
      if (tossT > 0 || (f.me && f.d > 11 && f.d < 19 && f.m.mind === 'round' && !n.orders.no('stone') && g.time - (last.stone ?? -99) > 12)) {
        /* a stone behind him: he turns and goes there */ B.told = 'stone';
        low(true);
        hold();
        if (tossT <= 0) {
          tossT = 0.7;
          const w = Math.atan2(f.m.pos.x - p.x, f.m.pos.z - p.z),
            l = Math.min(22, f.d + 9);
          toss = v.set(p.x + Math.sin(w) * l, 0, p.z + Math.cos(w) * l).clone();
          toss.y = g.world.floorAt(toss.x, toss.z, p.y + 1);
        }
        tossT -= 1 / 60;
        look(toss, 0.4);
        g.input.sim('Digit3', tossT > 0.1);
        if (tossT <= 0.1) {
          tossT = 0;
          last.stone = g.time;
        }
        return;
      }
      if ((f.me && f.d < 20) || (!f.me && f.d < 11)) {
        B.told = 'out of his eyes';
        hide(
          M.filter((q) => q.d < 40).map((q) => q.m.pos),
          4,
          p.x - 6,
          'creep',
        );
        return;
      }
      if (f.me) {
        B.told = 'wait for him';
        low(true);
        hold();
        waitT += 1 / 60;
        if (waitT < 14) return;
      }
    } else waitT = 0;
    if (h && B.style === 'quiet' && B.cut?.includes(h.h.p.id) && h.d < 34 && p.x < h.h.pos.x + 12) {
      /* the battery stands behind the pickup: round it at a distance, then to it */ if (g.interact.current?.id === 'wire-' + h.h.p.id) {
        hold();
        tap('KeyE', 1.4);
        B.told = 'cut';
        return;
      }
      const w = h.h.wire,
        y = h.h.car.yaw,
        bx = -Math.sin(y),
        bz = -Math.cos(y),
        behind = (p.x - h.h.pos.x) * bx + (p.z - h.h.pos.z) * bz;
      if (behind < 1) {
        B.told = 'round the light';
        go({ x: h.h.pos.x + bx * 5, z: h.h.pos.z + 9 }, f && f.d < 26 ? 'creep' : 'walk', 1.2);
        return;
      }
      B.told = 'to the battery';
      go(w, f && f.d < 26 ? 'creep' : 'walk', 0.5);
      return;
    }
    while (k < ROAD.length - 1 && (dist(p, { x: ROAD[k][0], z: ROAD[k][1] }) < 3 || (ROAD[k][0] < p.x - 4 && !end))) k++;
    let to = { x: ROAD[k][0], z: ROAD[k][1] };
    if (end && (dist(p, end) < 14 || end.x < to.x)) to = end;
    const danger = f && f.d < 30;
    B.told = 'on';
    const A = ROAD[Math.max(0, k - 1)],
      ux = to.x - A[0],
      uz = to.z - A[1],
      u = Math.max(0, Math.min(1, ((p.x - A[0]) * ux + (p.z - A[1]) * uz) / (ux * ux + uz * uz || 1))),
      off = Math.hypot(p.x - A[0] - ux * u, p.z - A[1] - uz * u);
    /* he fled into a yard: round the houses back to the road */ (off > 5 ? trek : go)(to, danger && !cover ? 'creep' : 'walk', off > 5 ? 2.5 : undefined);
  };
  /** Behind the nearest wall that hides him from all of them, away from them if there is a choice. */
  const hide = (from, every, x0 = null, how = 'run') => {
    const p = P.position;
    if (!spot || g.time - goalT > every) {
      goalT = g.time;
      let best = -99;
      for (let i = 0; i < 40 && from.length; i++) {
        const w = (i / 40) * 6.283,
          l = 4 + (i % 4) * (how === 'run' ? 7 : 3),
          x = p.x + Math.sin(w) * l,
          z = p.z + Math.cos(w) * l,
          y = g.world.floorAt(x, z, p.y + 0.6);
        if (Math.abs(y - p.y) > 1.2) continue;
        /* a wall on the way: he would only push against it */ c.copy(p);
        c.y += 0.7;
        v.set(x, y + 0.7, z).sub(c);
        const way = v.length();
        if (g.physics.raycast(c, v.normalize(), way + 0.4, 3)) continue;
        let far = 99;
        for (let j = 1; j < ROAD.length; j++) {
          const [ax, az] = ROAD[j - 1],
            ux = ROAD[j][0] - ax,
            uz = ROAD[j][1] - az,
            t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
          far = Math.min(far, Math.hypot(x - ax - ux * t, z - az - uz * t));
        }
        let s = -l * 0.25 - Math.max(0, far - 12) * 1.5 /* it knows no way through the yards */ - (x0 === null ? 0 : Math.abs(x - x0) * 0.05);
        for (const q of from.slice(0, 3)) {
          v.set(x, y + 1.1, z);
          c.copy(q);
          c.y += 1.6;
          const L = c.distanceTo(v);
          if (g.physics.raycast(c, v.clone().sub(c).normalize(), L - 0.3, 3)) s += 8;
          s += Math.min(20, L) * 0.1;
        }
        if (s > best) {
          best = s;
          spot = { x, z };
        }
      }
    }
    if (spot && dist(p, spot) > 0.9) {
      go(spot, how, 0.8);
      return false;
    }
    if (how !== 'run') low(true);
    hold();
    return true;
  };
  // ---- with the rifle ----
  const v = P.position.clone(),
    c = P.position.clone();
  /** Turns the eye to a point; the angle still missing. */ const look = (q, sp = 0.3) => {
    const cam = g.camera;
    c.subVectors(q, cam.position);
    const a = wrap(Math.atan2(c.x, c.z) - P.camera.yaw),
      e = Math.atan2(c.y, Math.hypot(c.x, c.z));
    cam.getWorldDirection(v);
    const y0 = wrap(Math.atan2(v.x, v.z)),
      p0 = Math.asin(v.y),
      da = wrap(Math.atan2(c.x, c.z) - y0),
      de = e - p0;
    P.camera.yaw += da * sp;
    P.camera.pitch += de * sp;
    void a;
    return Math.hypot(da, de);
  };
  const right = (on) => {
    g.input.mouse.right = on;
  };
  let goalT = 0,
    spot = null;
  let offT = 0,
    other = 0;
  const shoot = (n) => {
    const p = P.position,
      T = n.truck && !n.truck.fate ? n.truck : null,
      r = n.rifle,
      see = (q, y) => {
        v.set(q.x, q.y + y, q.z);
        c.copy(g.camera.position);
        const l = c.distanceTo(v);
        v.sub(c).normalize();
        return !g.physics.raycast(c, v.clone(), l - 0.8, 51 /* walls, cars and things */, T?.car.body);
      };
    const M = men(n)
        .filter((m) => dist(m.pos, p) < 75)
        .sort((a, b) => dist(a.pos, p) - dist(b.pos, p)),
      f = M.find((m) => see(m.pos, 1.3));
    let aim = null;
    if (f) aim = f.pos.clone().setY(f.pos.y + (f.low ? 0.75 : 1.2));
    else if (T && see(T.car.position, 1.6)) {
      const q = T.gunner.position;
      aim = q.clone();
      if (T.open && T.rest > 0.35) {
        T.gunner.rig?.bone('Head', aim);
        aim.y += 0.07;
      } else if (dist(T.car.position, p) < 45 && T.warn < 0 && T.left <= 0) {
        aim.copy(T.car.position);
        aim.y += 1;
      } else aim = null;
    }
    if (n.bottle && !n.bottle.gone && !n.bottle.held && T && T.car.position.distanceTo(n.bottle.pos) < 5.2 && dist(n.bottle.pos, p) > 9) {
      aim = n.bottle.pos.clone();
      aim.y += 0.35;
    }
    const danger = P.health < 45 || (T && (T.warn >= 0.35 || T.left > 0));
    B.told = aim ? 'aim' : 'look';
    if (danger || r.loading >= 0) {
      right(false);
      low(false);
      if (hide([...(T ? [T.car.position] : []), ...M.slice(0, 3).map((m) => m.pos)], 2.5, 251) && r.clip < 3) tap('KeyR', 1);
      return;
    }
    if (r.clip + r.spare < 7 && (!T || T.left <= 0)) {
      /* to the crate */ right(false);
      low(false);
      B.told = 'bullets';
      if (/bullets/.test(g.interact.current?.label?.[0] ?? '')) tap('KeyE', 1);
      trek({ x: 253.4, z: -238 }, 'run', 0.8);
      return;
    }
    if (r.clip === 0) {
      tap('KeyR', 1);
      return;
    }
    if (!aim) {
      right(false);
      hold();
      if (r.clip < 4) tap('KeyR', 1);
      const q = M[0]?.pos ?? (T ? T.car.position : null);
      if (q && (T && !M.length ? !see(T.car.position, 1.6) : dist(q, p) > 26 || g.time % 9 > 5)) trek(q, 'walk', M.length ? 2 : 8);
      else if (q) look(q.clone().setY(q.y + 1.2), 0.1);
      return;
    }
    if (g.time < other) {
      /* the cross says that something stands between the barrel and him: to another place, as a person would */ right(false);
      low(false);
      B.told = 'another place';
      trek({ x: aim.x, z: aim.z }, 'walk', 3);
      return;
    }
    low(!T);
    hold();
    right(true);
    const e = look(aim);
    if (e > 0.02 || !r.ready || r.on) offT = g.time;
    else if (g.time - offT > 1.5) {
      offT = g.time;
      other = g.time + 1.6;
    }
    B.told = `aim ${f ? 'man' : 'truck'} off ${e.toFixed(3)} on ${r.on}`;
    if (e < 0.02 && r.ready && r.on) {
      g.input.mouse.left = true;
      g.input.mouse.leftHit = true;
      setTimeout(() => (g.input.mouse.left = false), 60);
    }
  };
  const tidy = () => {
    right(false);
    hold();
  };
  let was = '',
    acts = {};
  B.sneak = sneak;
  /** How it came that they found him. */ const watch = (n) => {
    if (n.squad.told) return;
    n.squad.told = true;
    const f = n.squad.onRaise;
    n.squad.onRaise = (q, by, seen) => {
      B.why = `${g.time.toFixed(0)} found by ${by?.no ?? '-'} ${seen ? 'seen' : 'heard'} at ${by ? dist(by.pos, P.position).toFixed(0) : '?'} m, ring ${n.noise.ring.toFixed(1)} heard ${n.noise.heard.toFixed(1)} crouching ${P.crouching} doing ${B.told}`;
      f(q, by, seen);
    };
    for (const h of n.lights.list) {
      const u = h.update.bind(h);
      h.update = (dt) => {
        const w = h.rest;
        u(dt);
        if (h.rest > w + 1) B.why = `${g.time.toFixed(0)} ${h.p.id} found him at ${h.dist.toFixed(0)} m, crouching ${P.crouching} doing ${B.told}`;
      };
    }
  };
  const think = () => {
    const n = N(),
      s = step();
    if (n) watch(n);
    if (s !== was) {
      B.log.push(`${g.time.toFixed(0)} ${s || 'none'} hp ${Math.round(P.health)}`);
      was = s;
      tidy();
      k = nearest();
      acts = {};
    }
    if (!n || !s) return tidy();
    if (P.state === 'dead' || g.ui.blocking || g.paused) return tidy();
    if (P.state === 'scripted' || n.busy) {
      tidy();
      if (document.querySelector('.b-next, .b-skip') || true) tap('Enter', B.slow ? 99 : 0.9);
      return;
    }
    B.seen = n.squad.angry ? B.seen + 1 : B.seen;
    if (B.style === 'loud' && (s === 'roof' || s === 'cross' || s === 'half')) {
      const m = g.ui.marks.get(s === 'roof' ? 'roof-' + B.roof : 'goal');
      const q = typeof m?.pos === 'function' ? m.pos() : m?.pos;
      if (!q) return;
      if (/Send \w+ up/.test(g.interact.current?.label?.[0] ?? '')) return void tap('KeyE');
      if (/Knock/.test(g.interact.current?.label?.[0] ?? '')) tap('KeyE');
      while (k < ROAD.length - 1 && (dist(P.position, { x: ROAD[k][0], z: ROAD[k][1] }) < 4 || ROAD[k][0] < P.position.x)) k++;
      go(dist(P.position, q) < 16 || q.x < ROAD[k][0] ? q : { x: ROAD[k][0], z: ROAD[k][1] }, 'run', 1);
      return;
    }
    if (s === 'roof') {
      const m = g.ui.marks.get('roof-' + B.roof),
        q = typeof m?.pos === 'function' ? m.pos() : m?.pos;
      if (!q) return tidy();
      if (new RegExp('Send \\w+ up: ' + B.roof).test(g.interact.current?.label?.[0] ?? '')) {
        hold();
        tap('KeyE');
        return;
      }
      return sneak(n, q);
    }
    if (s === 'cross' || s === 'half') return sneak(n, null);
    if (s === 'post') {
      const m = g.ui.marks.get('goal') ?? [...g.ui.marks.values()].find((q) => (q.kind ?? 'objective') === 'objective'),
        q = typeof m?.pos === 'function' ? m.pos() : m?.pos;
      if (/Take the rifle/.test(g.interact.current?.label?.[0] ?? '')) {
        hold();
        tap('KeyE');
        return;
      }
      if (q) go(q, n.squad.angry ? 'run' : 'creep', 0.6);
      return;
    }
    if (s === 'fight' || s === 'truck') {
      if (n.bottle?.held && (n.truck || men(n).length)) {
        /* nobody shoots with a bottle in his arms */ B.told = 'bottle down';
        right(false);
        hold();
        tap('KeyE', 1);
        return;
      }
      /* before the truck comes he fetches the bottle and sets it at the roadside */ if (
        B.bottle &&
        n.bottle &&
        !n.bottle.gone &&
        !n.truck &&
        men(n).length === 0
      ) {
        const b = n.bottle,
          t = n.trap;
        B.told = 'the trap';
        if (b.held) {
          right(false);
          if (t && go({ x: t.x - 1, z: t.z + 1.5 }, 'walk', 1.2) < 1.3) tap('KeyE', 1);
          return;
        }
        if (!t || dist(b.pos, t) > 5) {
          right(false);
          if (go(b.pos, 'run', 1.1) < 1.8) tap('KeyE', 1);
          return;
        }
        const s = { x: t.x - 22, z: t.z + 2 };
        if (dist(P.position, s) > 2) {
          go(s, 'run', 1);
          return;
        }
      }
      return shoot(n);
    }
  };
  const loop = () => {
    if (B.on)
      try {
        think();
      } catch (e) {
        B.err = String(e.stack ?? e);
      }
    requestAnimationFrame(loop);
  };
  loop();
  B.state = () => {
    const n = N(),
      r = g.missions.run;
    return {
      s: step(),
      told: B.told,
      hp: Math.round(P.health),
      p: P.position.toArray().map((x) => Math.round(x)),
      st: P.state,
      left: n?.left,
      clock: n?.clock == null ? null : Math.round(n.clock),
      cut: (n?.keep.cut ?? []).join('+') || 0,
      down: n?.keep.down?.length ?? 0,
      shots: n ? [n.rifle.shots, n.rifle.hits] : 0,
      truck: n?.truck ? [n.truck.mode, n.truck.fate, Math.round(n.truck.car.health)] : null,
      falls: B.falls,
      err: B.err,
      why: B.why,
      men: n?.squad.alive
        .filter((m) => dist(m.pos, P.position) < 40)
        .map((m) => `${m.no}:${m.mind}@${m.pos.x.toFixed(0)},${m.pos.z.toFixed(0)}`)
        .join(' '),
      over: r?.over ?? true,
      clip: n ? [n.rifle.clip, n.rifle.spare] : 0,
    };
  };
}
/** Follows the run and writes down what changes, until `done` or the time is over. */
const follow = async (limit, done) => {
  const now = () => (own || FAST ? clock : (Date.now() - t0) / 1000),
    end = now() + limit;
  let was = '',
    t = 0,
    snap = now();
  const every = Number(opt('--every', 0));
  while (now() < end) {
    const s = await ev(() => __bot.state());
    if (s.err) {
      log('BOT', s.err);
      await ev(() => (__bot.err = ''));
    }
    if (s.why) {
      log('     ', s.why);
      await ev(() => (__bot.why = ''));
    }
    const key = `${s.s}|${s.cut}|${s.down}|${s.falls}|${s.truck?.[1]}`;
    if (key !== was || (t += 0.5) > 12) {
      if (key !== was) await shot(`${s.s || 'end'}-${s.falls}`);
      was = key;
      t = 0;
      log(
        now().toFixed(0).padStart(4),
        s.s,
        s.told,
        `hp ${s.hp}`,
        s.p.join(','),
        s.st === 'foot' ? '' : s.st,
        `left ${s.left} clock ${s.clock} cut ${s.cut} down ${s.down} shots ${s.shots} clip ${s.clip}`,
        s.truck ?? '',
        s.falls ? `falls ${s.falls}` : '',
        s.men ?? '',
      );
    }
    if (every && now() - snap >= every) {
      snap = now();
      await shot(`${s.s}-${Math.round(now())}`);
    }
    if (await done(s)) return true;
    await nap(0.5);
  }
  return false;
};
const passed = () => ev(() => __bot.ev.some((e) => e[0] === 'mission:pass' && e[1] === 's02_latif')),
  roof = opt('--roof', 'low');
if (what === 'play' || what === 'loud' || what === 'fight') {
  await open(`qa&mission=s02_latif${what === 'fight' ? '&step=4' : opt('--step', '') ? '&step=' + opt('--step', '') : ''}`);
  await ev(
    ([style, roof, cut]) => Object.assign(__bot, { style, roof, cut, bottle: style === 'quiet' }),
    [what === 'loud' ? 'loud' : 'quiet', roof, opt('--cut', 'light1').split(',')],
  );
  ok('Sangar, first mission, played to the end (' + what + ')', await follow(Number(opt('--limit', what === 'fight' ? 420 : 900)), passed));
  await nap(1);
  await shot('end');
  log('times', (await ev(() => __bot.log)).join(' | '));
}
if (what === 'title') {
  // the entry in the title menu, Continue at a checkpoint, and nothing of it in the save of chapter one
  const until = async (n, f, s = 60) => {
    for (let i = 0; i < s * 5; i++) {
      const v = await ev(f).catch(() => null);
      if (v) return ok(n, true, v === true ? '' : JSON.stringify(v));
      await nap(0.2);
    }
    return ok(n, false, 'timed out');
  };
  const one = { v: 1, done: ['chai'], money: 40 };
  await p.addInitScript((s) => {
    if (!sessionStorage.once) {
      sessionStorage.once = 1;
      localStorage.setItem('bamyan.save', s);
      localStorage.setItem('bamyan.sangar', '{"v":2,"done":["s01_night"]}');
    }
  }, JSON.stringify(one));
  await open('');
  await ev(() => (__bot.on = false));
  const row = () => ev(() => document.querySelector('[data-id=sangar]')?.innerText.replace(/\s+/g, ' ') ?? '');
  await nap(1);
  ok('its own line in the title menu', /Sangar.*Next: Sohrab/.test(await row()), await row());
  await shot('title');
  const before = await ev(() => localStorage.getItem('bamyan.save'));
  await ev(() => document.querySelector('[data-id=sangar]').click());
  await until('the first scene begins', () => __bot.state().s === 'tea');
  await nap(4);
  await shot('tea');
  await ev(() => Object.assign(__bot, { on: true, roof: 'low' }));
  await until('his friend is on the roof', () => __bot.state().s === 'cross', 200);
  await nap(1);
  const at = await ev(() => localStorage.getItem('bamyan.sangar'));
  ok('the step is saved', /"step":"cross"/.test(at) && /"roof":"low"/.test(at), at);
  await open('');
  await ev(() => (__bot.on = false));
  await nap(1);
  ok('the title says where he is', /In the middle of Sohrab/.test(await row()), await row());
  await ev(() => document.querySelector('[data-id=sangar]').click());
  await until('it goes on at the checkpoint', () => {
    const s = __bot.state(),
      n = __game.missions.run?.data?.tak;
    return s.s === 'cross' && !!n?.mate && s.p;
  });
  ok('chapter one is as it was', (await ev(() => localStorage.getItem('bamyan.save'))) === before, before);
}
if (what === 'empty') {
  // all six guards of the night are down when he comes back to the last fight: the new ones still know where he is and come
  await p.addInitScript(() =>
    localStorage.setItem(
      'bamyan.sangar',
      JSON.stringify({ v: 2, done: ['s01_night'], at: { id: 's02_latif', step: 'fight', keep: { roof: 'low', down: [0, 1, 2, 3, 4, 5] } } }),
    ),
  );
  await open('');
  await ev(() => (__bot.on = false));
  await nap(1);
  await ev(() => document.querySelector('[data-id=sangar]').click());
  for (let i = 0; i < 300 && (await ev(() => __bot.state().s)) !== 'fight'; i++) await nap(0.2);
  await ev(() => {
    __game.player.maxHealth = __game.player.health = 1e6;
  });
  const born = () =>
    ev(() => {
      const l = (window.__born ??= new Map()),
        S = __game.missions.run.data.tak.squad;
      for (const m of S.alive) if (!l.has(m)) l.set(m, m.pos.clone());
      return S.alive.map((m) => [m.head.squad.phase, Math.round(l.get(m).distanceTo(m.pos))]);
    });
  let men = [];
  for (let i = 0; i < 80; i++) {
    await nap(0.5);
    men = await born();
  }
  ok('they are after him', men.length > 3 && men.every((m) => m[0] !== 'calm'), men.map((m) => m.join(' ')).join(', '));
  ok('and leave their doors', men.filter((m) => m[1] > 5).length > 2);
}
if (what === 'free') {
  // the town after the first mission: nothing done there reaches the save of chapter one
  const one = JSON.stringify({ v: 1, done: ['chai'], money: 40, sherds: [], fares: 0 }),
    until = async (n, f, s = 60) => {
      for (let i = 0; i < s * 5; i++) {
        if (await ev(f).catch(() => null)) return ok(n, true);
        await nap(0.2);
      }
      ok(n, false, 'timed out');
    };
  await p.addInitScript((s) => {
    if (!sessionStorage.once) {
      sessionStorage.once = 1;
      localStorage.setItem('bamyan.save', s);
      localStorage.setItem('bamyan.sangar', '{"v":2,"done":["s02_latif"]}');
    }
  }, one);
  await open('');
  await ev(() => {
    __bot.on = false;
    __game.town ??= {
      log: [],
      enter(s) {
        this.log.push(s);
      },
      leave() {
        this.log.push('leave');
      },
    };
  });
  await nap(1);
  await ev(() => document.querySelector('[data-id=sangar-list]').click());
  await nap(0.5);
  await shot('list');
  await ev(() => document.querySelector('[data-id=tale-free]').click());
  await until(
    'in the bazaar, no mission',
    () =>
      __game.started &&
      !__game.missions.active &&
      __game.missions.inTale &&
      (() => {
        const a = __game.world.anchors.get('teahouse_door'),
          p = __game.player.position;
        return Math.hypot(p.x - a.x, p.z - a.z) < 30;
      })() &&
      getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1,
  );
  await shot('free');
  ok(
    'no marker of the old story',
    await ev(() => !__game.interact.list?.some?.((i) => i.id === 'story-start') && !__game.missions.free.life.g.ui.marks?.has?.('story')),
  );
  await ev(() => {
    const M = __game.missions;
    M.free.life.pay(500, 'test');
    M.save();
  });
  ok('his afghani count here', (await ev(() => __game.missions.money)) === 540);
  ok(
    'chapter one on the disk is as it was',
    (await ev(() => localStorage.getItem('bamyan.save'))) === one,
    await ev(() => localStorage.getItem('bamyan.save')),
  );
  await ev(() => __game.ui.menus.quit());
  await until('back in the title', () => !__game.started && document.querySelector('[data-id=free]'));
  ok('and in the game too', (await ev(() => __game.missions.money)) === 40);
  const log = await ev(() => __game.town.log?.join());
  ok('the town was told', !log || log === 'occupied,leave', log);
  await ev(() => document.querySelector('[data-id=free]').click());
  await until('the old free play is the old one', () => __game.started && !__game.missions.inTale && !__game.missions.active);
  await nap(1);
  ok('its story goes on where it was', (await ev(() => __game.missions.index)) === 1);
}
if (what === 'saves') {
  // a saved game of version 1 keeps its place; what this build does not know stays in the file; damaged ones cost nothing else
  await p.addInitScript(() => {
    if (!sessionStorage.once) {
      sessionStorage.once = 1;
      localStorage.setItem('bamyan.sangar', JSON.stringify({ v: 1, done: [], at: { id: 'latif', step: 'half', keep: { roof: 'tall', cut: ['light1'] } } }));
    }
  });
  const tale = () => ev(() => __game.missions.tale.data),
    load = async (s) => {
      await ev((s) => localStorage.setItem('bamyan.sangar', s), typeof s === 'string' ? s : JSON.stringify(s));
      /* read again as at the start of the game, without loading all of it */ await ev(() => {
        const M = __game.missions;
        M.tale = new M.tale.constructor();
      });
      return tale();
    };
  await open('');
  await ev(() => (__bot.on = false));
  await nap(1);
  let s = await tale();
  ok('version 1 becomes version 2, checkpoint kept', s.v === 2 && s.hero === 'jan' && s.at?.step === 'half' && s.at.keep.roof === 'tall', JSON.stringify(s));
  await ev(() => document.querySelector('[data-id=sangar]').click());
  for (let i = 0; i < 300 && (await ev(() => __bot.state().s)) !== 'half'; i++) await nap(0.2);
  ok('it goes on half way, with his friend on the tall house', await ev(() => __bot.state().s === 'half' && __game.missions.run.data.keep.roof === 'tall'));
  await nap(2);
  s = await load({ v: 1, done: ['latif', 'gone'] });
  ok('version 1, passed: passed missions stay, also unknown ones', s.done.join() === 's02_latif,gone' && !s.at, JSON.stringify(s));
  s = await load({
    v: 2,
    hero: 'latif',
    wolf: 'away',
    city: 'mazar',
    team: { roya: 'with', ali: 'king' },
    towns: { bamyan: 'free' },
    done: ['s02_latif', 'other'],
    at: { id: 'other', step: 'x', keep: { a: 1 } },
    bag: { rope: 1 },
  });
  await ev(() => __game.missions.tale.save());
  const back = await ev(() => JSON.parse(localStorage.getItem('bamyan.sangar')));
  ok(
    'version 2 comes back as it was, what is wrong gets its start value',
    back.hero === 'latif' &&
      back.wolf === 'away' &&
      back.city === 'mazar' &&
      back.team.roya === 'with' &&
      back.team.ali === 'away' &&
      back.team.latif === 'with' &&
      back.towns.bamyan === 'free' &&
      back.towns.kabul === 'occupied',
    JSON.stringify(back),
  );
  ok('nothing foreign is lost', back.at?.id === 'other' && back.at.keep.a === 1 && back.bag?.rope === 1 && back.done.includes('other'));
  const lead = (h, done = false) =>
      ev(
        ([heroes, done]) => {
          const T = __game.missions.tale;
          if (done) T.data.done.push('x');
          return T.leads({ id: 'x', heroes }).join();
        },
        [h, done],
      ),
    all = ['jan', 'latif', 'roya', 'ali'];
  s = await load({ v: 2, hero: 'ali', team: { roya: 'away' }, done: [] });
  ok('before Mazar only Jan and Latif can lead', (await lead(all)) === 'jan,latif');
  ok(
    'who is not there cannot lead, also when chosen before',
    (await ev(() => __game.missions.tale.leader({ id: 'x', heroes: ['jan', 'latif', 'ali'] }))) === 'jan',
  );
  s = await load({ v: 2, team: { roya: 'with', ali: 'captive' }, done: [] });
  ok('who has joined can lead, a captive only what is passed', (await lead(all)) === 'jan,latif,roya' && (await lead(all, true)) === 'jan,latif,roya,ali');
  s = await load({ v: 2, done: [], past: { trucks: 2, no: -1, bad: 'x' } });
  const won = (n) =>
    ev((n) => {
      const T = __game.missions.tale;
      T.pass({ mission: { id: 'x', brings: (r) => ({ past: { trucks: r.data.n, horses: 1 } }) }, data: { n } });
      return JSON.stringify(JSON.parse(localStorage.getItem('bamyan.sangar')).past);
    }, n);
  ok('numbers of passed missions: broken ones go', JSON.stringify(s.past) === '{"trucks":2}', JSON.stringify(s.past));
  await ev(() => {
    __game.missions.tale.data.past = {};
  });
  const past = [await won(1), await won(2), await won(0)];
  ok(
    'played again they get smaller, never bigger',
    past.join() === ['{"trucks":1,"horses":1}', '{"trucks":1,"horses":1}', '{"trucks":0,"horses":1}'].join(),
    past.join(' '),
  );
  for (const bad of ['{"v":2', '[]', '7', '{"v":2,"done":"x","at":5,"team":null}']) {
    s = await load(bad);
    ok('damaged: ' + bad, s.v === 2 && s.done.length === 0 && s.team.jan === 'with' && !s.at);
  }
}
for (const [t, n] of errs) log('ERROR', n + 'x', t);
const cut = await ev(() => __game.ui.talk.cut).catch(() => []);
if (cut?.length) log('cut off before anybody could read them:', cut.map((c) => c.slice(0, 60)).join(' | '));
ok('no errors on the page', !errs.size);
log(res.every(Boolean) ? 'ALL PASS' : 'FAILED');
await b.close();
process.exit(res.every(Boolean) ? 0 : 1);
