// Plays the game with a bot. Usage: node tools/qa/missions.mjs <scenario> [--out dir] [--size 1600x900] [--extra "off=nature"]
// Scenarios: story (all six missions from New game, real input only) title ui chai kachalu niche dust gholghola fight light free, fail-kachalu-time fail-kachalu-sacks fail-dust fail-dead fail-car fail-light, life-rooms life-food life-bakery life-football, life-own (buys clothes, vehicles and the house), life-trade (bags bought here and sold there), life-shops (workshop extras, offers), life-fare (taxi work in his own car), life-yard (house in parts, cellar, hens), life-again (loads such a save, then a mission and a new game); chapter two: see chapter2.mjs; the mission folders of Sangar: see folders.mjs
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
import { CHAPTER2, bots } from './chapter2.mjs';
import { JOBS } from './folders.mjs';
import { learn } from './kinds.mjs';
const [, , what = 'chai'] = process.argv;
const opt = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const [W, H] = opt('--size', '1600x900').split('x').map(Number),
  out = opt('--out', process.env.TMPDIR ?? '.'),
  extra = opt('--extra', '');
mkdirSync(out, { recursive: true });
const PACE = process.argv.includes('--pace'); /* real time only: where the picture stood still, by step; a picture taken by the test is not counted */
const b = await launch();
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.routeWebSocket(/.*/, () => {});
/* no hot reload in the middle of a run */ let three = '';
p.on('request', (r) => {
  if (/deps\/three\.js/.test(r.url())) three = r.url();
});
const errs = new Map();
p.on('console', (m) => {
  if (m.type() === 'error' || /sound/i.test(m.text())) {
    const t = m.text().slice(0, 400);
    errs.set(t, (errs.get(t) ?? 0) + 1);
  }
});
p.on('pageerror', (e) => errs.set('PAGEERROR ' + e.message, 1));
if (PACE)
  await p.addInitScript(() => {
    const w = (window.__pace = { n: 0, sum: 0, halts: [], skip: 0 });
    let last = 0;
    const each = (t) => {
      const g = window.__game,
        r = g?.missions?.run,
        dt = t - last;
      last = t;
      if (r && window.__ready && t > w.skip) {
        w.n++;
        w.sum += dt;
        if (dt > 120)
          w.halts.push([
            Math.round(dt),
            r.mission.steps[r.step].id,
            document.querySelector('.b-obj')?.innerText.split('\n')[0].slice(0, 40) ?? '',
            +g.time.toFixed(1),
          ]);
      }
      requestAnimationFrame(each);
    };
    requestAnimationFrame(each);
  });
const t0 = Date.now(),
  T = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(5);
const log = (...a) => console.log(T(), ...a);
const res = [];
const ok = (n, v, d = '') => {
  res.push(!!v);
  log(v ? 'PASS' : 'FAIL', n, d);
};
// The old activities run on the page's own clock: the game stands still while the bot thinks, so a busy computer cannot make a run fail.
const STEP = /^life-/.test(what) && !/^life-(new|sorting|loom|pakhsa|tyre|marbles|parcels|tour)$/.test(what) && !process.env.REAL;
/* so does everything else with FAST=1, see browser.mjs. Its seconds are exact, while a screen gives the robot more than it counts, so the limits are wider. */ const OWN =
  !!(process.env.BLIND && +process.env.FAST);
let vt = 0,
  stepping = false;
const now = () => (stepping || OWN ? vt : Date.now());
const ev = (f, a) => {
  vt += 1;
  return p.evaluate(f, a);
};
const nap = async (s) => {
  if (!stepping) {
    vt += s * 1000;
    return p.waitForTimeout(s * 1000);
  }
  vt += s * 1000;
  await p.clock.runFor(Math.round(s * 1000));
};
const shot = async (n) => {
  if (process.env.BLIND) {
    if (!process.env.SHOTS) return;
    const seen = p.evaluate(() => window.__look());
    if (stepping) await p.clock.runFor(40);
    /* the page's clock stands still in between */ await seen;
  }
  if (PACE) await p.evaluate(() => (__pace.skip = Infinity));
  await p.screenshot({ path: `${out}/${n}.png` }).then(
    () => log('shot', n),
    () => log('shot skipped, machine busy:', n),
  );
  if (PACE) await p.evaluate(() => (__pace.skip = performance.now() + 400));
};
const until = async (n, f, s = 20, a) => {
  const e = now() + s * 1000 * (OWN ? 3 : +process.env.SLOW || 1);
  /* SLOW=3: more patience on a slow computer */ while (now() < e) {
    const v = await ev(f, a).catch(() => null);
    if (v) return v;
    await nap(0.12);
  }
  ok(n, false, 'timed out');
  return null;
};
async function open(q, load = false) {
  if (STEP && !load) await p.clock.install();
  if (load) {
    if (stepping) await p.clock.resume();
    stepping = false;
    await p.evaluate(() => {
      sessionStorage.keep = 1;
    });
  }
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${q}${extra ? '&' + extra : ''}`, {
    waitUntil: load ? 'commit' : 'load',
    timeout: 60000 * (+process.env.SLOW || 1),
  });
  await p.waitForFunction('window.__ready', null, { timeout: 150000 * (+process.env.SLOW || 1) }).catch(() => ok('ready', false));
  if (STEP) {
    for (let i = 1; !stepping; i++) {
      const at = (await p.evaluate(() => Date.now())) + 4000 * i;
      try {
        await p.clock.pauseAt(at);
        stepping = true;
      } catch (e) {
        if (i > 5) throw e;
      }
    }
  }
  await ev(inject);
  log('ready', q);
}
function inject() {
  const g = window.__game,
    on = g.missions?.active,
    B = (window.__bot = { ev: on ? [['mission:start', on, '']] : [], /* on a busy computer it began before this listens */ keys: [], said: 0 });
  for (const k of ['mission:start', 'mission:pass', 'mission:fail', 'game:end', 'game:pause']) g.on(k, (e) => B.ev.push([k, e.id ?? '', e.reason ?? '']));
  B.tap = (k) => {
    g.input.sim(k, true);
    setTimeout(() => g.input.sim(k, false), 60);
  };
  B.run = () => g.missions.run;
  B.step = () => {
    const r = g.missions.run;
    return r && !r.over ? r.mission.id + '/' + r.mission.steps[r.step].id : g.missions.free.active ? 'free' : 'idle';
  };
  B.goal = () => {
    const m = g.ui.marks.get('goal') ?? g.ui.marks.get('ride') ?? [...g.ui.marks.values()].find((x) => x.id.startsWith('sack'));
    if (!m) return null;
    return typeof m.pos === 'function' ? m.pos() : m.pos;
  };
  B.scene = () => !!document.querySelector('.b-lb');
  let oT = '',
    oV = '',
    oN = 0;
  /* innerText makes the browser lay out the page anew: only when the text has changed, and five times a second */ B.obj = () => {
    const e = document.querySelector('.b-obj');
    if (!e) return '';
    const k = e.hidden + e.innerHTML;
    const t = performance.now();
    if (k !== oT || t > oN) {
      oT = k;
      oN = t + 200;
      oV = e.innerText.replace(/\n/g, ' / ');
    }
    return oV;
  };
  B.sub = () => document.querySelector('.b-sub:not([hidden])')?.innerText.replace(/\n/g, ' / ') ?? '';
  B.car = (x, z, yaw = 0) => {
    const v = g.player.vehicle;
    v.wake();
    v.body.setTranslation({ x, y: g.world.floorAt(x, z) + 0.9, z }, true);
    v.body.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true);
    v.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    v.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  };
  /** Moves next to the goal, then walks or drives the last metres with real input. */
  B.go = (off = 5) => {
    const q = B.goal();
    if (!q) return false;
    const v = g.player.vehicle;
    const d = Math.hypot(q.x - g.player.position.x, q.z - g.player.position.z);
    if (v) {
      if (d > off * 3) {
        const r = g.world.nearestRoad(q.x, q.z, 40);
        const x = r ? r.road.p[r.k] : q.x,
          z = r ? r.road.p[r.k + 2] : q.z;
        const dd = Math.hypot(x - q.x, z - q.z);
        B.car(dd < 8 ? x : q.x, dd < 8 ? z : q.z);
      } else (g.input.sim('Space', true), setTimeout(() => g.input.sim('Space', false), 400));
      return true;
    }
    if (d > off + 3) {
      const a = Math.atan2(g.player.position.x - q.x, g.player.position.z - q.z);
      let x = q.x + Math.sin(a) * off,
        z = q.z + Math.cos(a) * off;
      if (q.y - g.world.heightAt(x, z) > 2.5) {
        x = q.x;
        z = q.z;
      }
      g.player.teleport(x, z, a + Math.PI, g.world.floorAt(x, z, q.y + 0.5));
    }
    g.player.camera.yaw = Math.atan2(q.x - g.player.position.x, q.z - g.player.position.z);
    g.input.sim('KeyW', d > 1.2);
    return true;
  };
  B.stop = () => g.input.sim('KeyW', false);
}
/** Plays with real input only. Falls back to a teleport after a long time without progress and writes each one down. */
async function autopilot() {
  const g = window.__game,
    B = window.__bot,
    R = await import('/src/world/heritage/route.ts');
  const A = (B.auto = { tele: [], log: [], times: {}, fails: [], on: true });
  const held = new Set(),
    KEYS = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft', 'Space', 'KeyQ', 'KeyE'];
  const hold = (...k) => {
    for (const q of KEYS) {
      const on = k.includes(q);
      if (on !== held.has(q) || (on && !g.input.keys.has(q)) /* the page lost the focus, and the game let go of every key */) {
        g.input.sim(q, on);
        if (on) held.add(q);
        else held.delete(q);
      }
    }
  };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const T = () => performance.now() / 1000;
  let tapT = 0;
  const tap = (k, every = 0.8) => {
    if (T() - tapT < every) return false;
    tapT = T();
    B.tap(k);
    return true;
  };
  let t0 = 0;
  g.on('mission:start', (e) => {
    t0 = g.time;
    A.log.push(`${g.time.toFixed(0)} start ${e.id}`);
  });
  g.on('mission:pass', (e) => {
    A.times[e.id] = Math.round(g.time - t0);
    A.log.push(`${g.time.toFixed(0)} pass ${e.id} after ${A.times[e.id]} s`);
  });
  const hits = [],
    away = (q) => (q ? Math.round(Math.hypot(q.x - g.player.position.x, q.z - g.player.position.z)) + ' m' : '');
  g.on('combat:hurt', ({ who, by, zone }) => {
    if (who.id === 'player')
      hits.push(`${g.time.toFixed(0)} s ${by?.id} ${by?.gun?.id ?? ''} ${zone} ${away(by?.position)}, ${Math.round(g.player.health)} left`);
  });
  g.on('combat:blast', ({ at, by }) => hits.push(`${g.time.toFixed(0)} s blast of ${by?.id} ${away(at)}, ${Math.round(g.player.health)} left`));
  g.on('mission:fail', (e) => {
    A.fails.push([B.lastStep, e.reason, 'last hits ' + hits.splice(0).slice(-6).join('; ')]);
    A.log.push(`${g.time.toFixed(0)} fail ${B.lastStep} ${e.reason}`);
  });
  const an = (n) => g.world.anchors.get(n);
  const b0 = an('big_base'),
    dig = an('dig_site'),
    st = an('big_stairs');
  const ix = Math.sin(b0.yaw),
    iz = Math.cos(b0.yaw),
    ox = b0.x + ix * 6,
    oz = b0.z + iz * 6;
  let tx = -iz,
    tz = ix;
  if ((st.x - ox) * tx + (st.z - oz) * tz < 0) {
    tx = -tx;
    tz = -tz;
  }
  const y0 = dig.y - R.DIGY;
  const cliff = R.line.map(([x, y, z]) => ({ x: ox + tx * x + ix * z, y: y0 + y, z: oz + tz * x + iz * z }));
  const L = g.heritage.line,
    hill = [];
  for (let i = 0; i < L.length; i += 8) hill.push({ x: L[i], y: L[i + 1], z: L[i + 2] });
  const l4 = L.length - 4;
  hill.push({ x: L[l4], y: L[l4 + 1], z: L[l4 + 2] });
  const near = (p, q) => {
    let b = 0,
      d = 1e9;
    p.forEach((o, i) => {
      const e = Math.hypot(o.x - q.x, o.z - q.z, (o.y - q.y) * 2.5);
      if (e < d) {
        d = e;
        b = i;
      }
    });
    return b;
  };
  let wp = null,
    wpKey = '',
    sharp = false,
    backT = -99,
    there = false,
    left = 0;
  // progress watch
  const W = { key: '', best: 1e9, t: 0, px: 0, pz: 0, mt: 0, side: 1, until: 0, back: 0, last: 0 };
  const tele = (why, x, z, y) => {
    const o = g.player.position;
    A.tele.push({ step: B.step(), what: B.obj().slice(0, 50), why, from: [o.x, o.y, o.z].map((n) => +n.toFixed(1)), to: [Math.round(x), Math.round(z)] });
    A.log.push(`${g.time.toFixed(0)} TELEPORT ${B.step()} ${why}`);
    void y;
  };
  const walk = (q, key, run = true, stop = 0.6) => {
    const P = g.player,
      p = P.position;
    let to = q;
    const inCliff = /^niche/.test(key),
      onHill = /^gholghola/.test(key);
    const path = inCliff ? cliff : onHill ? hill : null;
    if (path) {
      const k = key + Math.round(q.x) + ',' + Math.round(q.z);
      const goalI = near(path, q);
      if (k !== wpKey) {
        wpKey = k;
        wp = near(path, p);
        there = false;
      }
      const flat = Math.hypot(path[wp].x - p.x, path[wp].z - p.z);
      if (flat < (onHill ? 1.6 : 0.75)) {
        if (wp !== goalI) wp += Math.sign(goalI - wp);
      }
      const dq = Math.hypot(q.x - p.x, q.z - p.z);
      if ((wp === goalI && Math.hypot(path[goalI].x - p.x, path[goalI].z - p.z) < 1.8) || (onHill && dq < 8 && Math.abs(q.y - p.y) < 1.5)) there = true;
      to = there ? q : path[wp];
      left = there ? 0 : 1 + Math.abs(goalI - wp);
      const st = Math.sign(goalI - wp),
        nx = path[wp + st];
      let bend = 0;
      if (st && nx) bend = Math.abs(wrap(Math.atan2(nx.x - path[wp].x, nx.z - path[wp].z) - Math.atan2(path[wp].x - p.x, path[wp].z - p.z)));
      sharp = bend > 0.6 && Math.hypot(path[wp].x - p.x, path[wp].z - p.z) < 3;
      if (!there && T() - W.t > 9 && T() - backT > 9) {
        backT = T();
        wp = near(path, p) - st;
        wp = Math.max(0, Math.min(path.length - 1, wp));
        to = path[wp];
      }
      if (Math.hypot(q.x - p.x, q.z - p.z) < 2.2 && Math.abs(q.y - p.y) < 2) to = q;
      run = true;
    }
    if (T() - W.last > 1) W.t = T();
    W.last = T();
    /* he stood and waited: that was not being stuck */ const dx = to.x - p.x,
      dz = to.z - p.z,
      d = Math.hypot(dx, dz);
    const key2 = key + Math.round(q.x / 3) + ',' + Math.round(q.z / 3),
      prog = path ? left * 100 + d : d;
    if (key2 !== W.key) {
      W.key = key2;
      W.best = prog;
      W.t = T();
    }
    if (prog < W.best - 0.7) {
      W.best = prog;
      W.t = T();
    }
    P.camera.yaw = Math.atan2(dx, dz);
    if (d < stop) {
      hold();
      return d;
    }
    if (T() - W.mt > 1.3) {
      if (Math.hypot(p.x - W.px, p.z - W.pz) < 0.5) {
        W.side = -W.side;
        const b = T() - W.t > 4 && !path && (W.n = (W.n ?? 0) + 1) % 2 ? 0.9 : 0;
        /* out of a dead end backwards, then round it */ W.back = T() + b;
        W.until = W.back + 0.5 + b + Math.random() * 1.1;
      }
      W.px = p.x;
      W.pz = p.z;
      W.mt = T();
    }
    const side = T() < W.until ? (W.side > 0 ? 'KeyD' : 'KeyA') : '';
    if (T() < W.back) hold('KeyS');
    else hold('KeyW', side, run && (path ? !sharp : d > 4) ? 'ShiftLeft' : '');
    if (T() - W.t > 22) {
      tele('on foot, stuck', to.x, to.z);
      P.teleport(to.x, to.z, undefined, g.world.floorAt(to.x, to.z, (to.y ?? p.y) + 0.8));
      W.t = T();
    }
    B.walk = { idle: T() - W.t, to: [to.x, to.z].map(Math.round), left };
    return d;
  };
  const D = { r: null, t: 0, gx: 0, gz: 0, stuck: 0, rev: 0, n: 0, best: 1e9, bt: 0 };
  const drive = (q, stop, max) => {
    const v = g.player.vehicle,
      p = v.position,
      dG = Math.hypot(q.x - p.x, q.z - p.z);
    if (!D.r || T() - D.t > 2.5 || Math.hypot(q.x - D.gx, q.z - D.gz) > 25) {
      const r = g.vehicles.route(p, q);
      D.r =
        Array.isArray(r) && r.length > 1
          ? [...r, [q.x, q.z]]
          : [
              [p.x, p.z],
              [q.x, q.z],
            ];
      D.t = T();
      if (Math.hypot(q.x - D.gx, q.z - D.gz) > 25) {
        D.best = 1e9;
        D.bt = T();
      }
      D.gx = q.x;
      D.gz = q.z;
    }
    const r = D.r;
    let bi = 0,
      bt = 0,
      bd = 1e9;
    for (let i = 0; i < r.length - 1; i++) {
      const ax = r[i][0],
        az = r[i][1],
        ux = r[i + 1][0] - ax,
        uz = r[i + 1][1] - az,
        t = Math.max(0, Math.min(1, ((p.x - ax) * ux + (p.z - az) * uz) / (ux * ux + uz * uz || 1))),
        d = Math.hypot(ax + ux * t - p.x, az + uz * t - p.z);
      if (d < bd - 0.01) {
        bd = d;
        bi = i;
        bt = t;
      }
    }
    const ahead = (m) => {
      let i = bi,
        t = bt;
      while (i < r.length - 1) {
        const l = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]),
          left = l * (1 - t);
        if (m <= left) {
          const k = t + m / (l || 1);
          return [r[i][0] + (r[i + 1][0] - r[i][0]) * k, r[i][1] + (r[i + 1][1] - r[i][1]) * k];
        }
        m -= left;
        i++;
        t = 0;
      }
      return r[r.length - 1];
    };
    const s = v.speed,
      A1 = dG < 14 ? [q.x, q.z] : ahead(5 + Math.abs(s) * 0.55),
      A2 = ahead(10 + Math.abs(s) * 1.7);
    let off = 0,
      lim = max;
    const fx = Math.sin(v.yaw),
      fz = Math.cos(v.yaw);
    for (const o of g.vehicles.list) {
      if (o === v || o === q.v) continue;
      const x = o.position.x - p.x,
        z = o.position.z - p.z,
        f = x * fx + z * fz,
        l = x * fz - z * fx;
      if (f > 1 && f < 9 + s * 1.3 && Math.abs(l) < 2.2) {
        off = l >= 0 ? -3 : 3;
        lim = Math.min(lim, 7);
      }
    }
    const e = wrap(Math.atan2(A1[0] - p.x + fz * off, A1[1] - p.z - fx * off) - v.yaw),
      e2 = wrap(Math.atan2(A2[0] - p.x, A2[1] - p.z) - v.yaw);
    let want = Math.max(4, Math.min(lim, max * (1.1 - Math.abs(e2) * 1.5), max * (1.15 - Math.abs(e) * 1.2)));
    if (stop) want = Math.min(want, dG < stop ? 0 : Math.sqrt(2 * 3 * (dG - stop + 1)));
    const k = [];
    const ks = Math.min(1, Math.abs(e) * 2.4);
    if (dG < D.best - 8) {
      D.best = dG;
      D.bt = T();
      D.n = 0;
    }
    if (T() < D.rev) {
      hold('KeyS', e > 0 ? 'KeyD' : 'KeyA');
      return dG;
    }
    if (want > 0 && Math.abs(s) < 0.7) {
      D.stuck ||= T();
      if (T() - D.stuck > 2.2) {
        D.rev = T() + 1.7;
        D.stuck = 0;
        D.n++;
      }
    } else D.stuck = 0;
    if (T() - (D.rt ?? -99) > 40) D.rk = 0;
    if (D.n > 3 && (D.rk ?? 0) < 2) {
      if (Math.abs(s) > 1) {
        hold(s > 0 ? 'KeyS' : 'KeyW');
        return dG;
      }
      hold();
      B.tap('KeyR');
      D.rk = (D.rk ?? 0) + 1;
      D.rt = T();
      D.n = 0;
      D.stuck = 0;
      D.r = null;
      A.keyR = [...(A.keyR ?? []), [B.step(), Math.round(p.x), Math.round(p.z)]];
      A.log.push(`${g.time.toFixed(0)} KEY R ${B.step()} at ${Math.round(p.x)},${Math.round(p.z)}`);
      return dG;
    }
    if (D.n > 6) {
      const a = ahead(14);
      tele('driving, stuck', a[0], a[1]);
      B.car(a[0], a[1], Math.atan2(ahead(18)[0] - a[0], ahead(18)[1] - a[1]));
      D.n = 0;
    }
    if (Math.random() < ks) k.push(e > 0 ? 'KeyA' : 'KeyD');
    if (s < want) k.push('KeyW');
    else if (s > want + 1.5 || want === 0) k.push(want === 0 && Math.abs(s) < 0.6 ? '' : 'KeyS');
    hold(...k);
    return dG;
  };
  const out = () => {
    const v = g.player.vehicle;
    if (Math.abs(v.speed) < 1.2) {
      hold();
      tap('KeyF', 1.2);
    } else hold(v.speed > 0 ? 'KeyS' : 'KeyW');
  };
  const mount = (v, key) => {
    const y = v.yaw + Math.PI / 2,
      s = { x: v.position.x + Math.sin(y) * 1.5, y: v.position.y, z: v.position.z + Math.cos(y) * 1.5 };
    const d = g.player.position.distanceTo(v.position);
    if (d < 2.4) {
      hold();
      tap('KeyF', 1.2);
    } else walk(s, key + 'mount');
  };
  const punch = (n) => {
    const P = g.player,
      dx = n.position.x - P.position.x,
      dz = n.position.z - P.position.z,
      d = Math.hypot(dx, dz);
    P.camera.yaw = Math.atan2(dx, dz);
    if (P.health < 40 && Math.sin(T() * 2.2) > 0) {
      hold('KeyQ');
      return;
    }
    hold(d > 1.35 ? 'KeyW' : '', d > 5 ? 'ShiftLeft' : '');
    if (d < 1.9 && T() - (punch.t ?? 0) > 0.42) {
      punch.t = T();
      if (Math.random() < 0.3) g.input.mouse.rightHit = true;
      else g.input.mouse.leftHit = true;
    }
  };
  const FOOT = /^(Get into the ruins|Climb to|Reach the summit|Go to the stairs|Find where|Photograph|Load|Sit down|Take the painting \/|Walk)/;
  const think = () => {
    const P = g.player,
      s = B.step(),
      o = B.obj(),
      v = P.vehicle;
    if (s !== 'idle' && s !== B.lastStep) {
      A.log.push(`${g.time.toFixed(0)} ${s}`);
      B.lastStep = s;
    }
    if (
      g.ui.blocking ||
      g.paused ||
      B.scene() ||
      P.state === 'dead' ||
      (P.state === 'scripted' && !P.roped && !document.querySelector('.b-beat, .xb.hills')) ||
      s === 'idle'
    ) {
      hold();
      return;
    }
    const own = window.__ch2?.[s];
    if (own && own({ g, B, T, hold, tap, walk, drive, out, mount, wrap }) !== false) return;
    if (v && (/^Get (off|out)/.test(o) || FOOT.test(o))) return out();
    const run = g.missions.run,
      q = B.goal();
    const foe = g.npcs.list
      .filter((n) => n.hostile && !n.down && n.position.distanceTo(P.position) < 16)
      .sort((a, b) => a.position.distanceTo(P.position) - b.position.distanceTo(P.position))[0];
    if (foe && !v) return punch(foe);
    const c = g.interact.current;
    if (c && !v && /^(Knock|Pick|Put|Sit|Start|Take the painting|Load|Set|Drop|Carry)/.test(c.label) && tap('KeyE', 0.7)) {
      hold();
      return;
    }
    if (/^Get (on|in|back)\b/.test(o) && !v) {
      const car = (run.mission.id !== 'chai' && run.cars.get('hilux')) || run.cars.get('bike');
      if (car) return mount(car, s);
    }
    if (s === 'free') {
      const m = g.ui.marks.get('story');
      if (!m) {
        hold();
        return;
      }
      const m0 = B.direct ?? (typeof m.pos === 'function' ? m.pos() : m.pos),
        d = Math.hypot(m0.x - P.position.x, m0.z - P.position.z);
      const park = g.missions.park,
        dp = park ? Math.hypot(park.x - P.position.x, park.z - P.position.z) : 1e9;
      if (v && park) {
        if (dp < 14) return out();
        drive(park, 8, 15);
        return;
      }
      if (v) {
        if (d < 13 || (d < 45 && D.n > 2)) {
          if (Math.abs(v.speed) < 1) return out();
          hold('KeyS');
          return;
        }
        drive(m0, 9, 15);
        return;
      }
      const bike = g.vehicles.get('bike');
      if (d > 60 && dp > 170 && bike && !bike.dead && bike.position.distanceTo(P.position) < 200) return mount(bike, 'free');
      if (d < 4.5 && c?.label[0].startsWith('Start')) {
        tap('KeyE', 0.7);
        hold();
        return;
      }
      walk(m0, 'free');
      return;
    }
    if (s === 'niche/evidence' && /^Photograph/.test(o)) {
      const m = [...g.ui.marks.values()].find((x) => x.id.startsWith('ev'));
      if (!m) {
        if (P.camera.mode === 'photo') tap('KeyP', 1);
        hold();
        return;
      }
      const e = m.pos,
        d = Math.hypot(e.x - P.position.x, e.z - P.position.z);
      const dx = e.x - P.position.x,
        dz = e.z - P.position.z,
        dy = e.y - P.position.y - 1.62;
      if (d > 6) {
        if (P.camera.mode === 'photo') {
          tap('KeyP', 1);
          return;
        }
        walk(e, 'photo');
        return;
      }
      hold();
      if (P.camera.mode !== 'photo') {
        tap('KeyP', 1.2);
        return;
      }
      P.camera.yaw = Math.atan2(dx, dz);
      P.camera.pitch = Math.atan2(dy, d);
      if (T() - (think.p ?? 0) > 1.4) {
        think.p = T();
        g.input.mouse.leftHit = true;
        think.n = (think.n ?? 0) + 1;
        if (think.n % 5 === 0) {
          P.camera.mode === 'photo' && B.tap('KeyP');
          const a = Math.random() * 6.28,
            h = an('dig_site');
          think.w = { x: h.x + Math.cos(a) * 1.5, y: h.y, z: h.z + Math.sin(a) * 1.5, t: T() + 2 };
        }
      }
      if (think.w && T() < think.w.t) walk(think.w, 'photo');
      return;
    }
    if (!q) {
      hold();
      return;
    }
    if (v) {
      const chase = s === 'dust/chase';
      const th = chase ? run.cars.get('thief') : null;
      if (th) {
        const gap = v.position.distanceTo(th.position);
        drive({ x: th.position.x, z: th.position.z, v: th }, 0, Math.min(26, 13 + gap * 0.22));
      } else
        drive(
          q,
          s === 'light/home' ? 7 : 6,
          s === 'light/home' ? 14.5 : s === 'kachalu/drive' && Math.hypot(v.position.x - an('hilux_spot').x, v.position.z - an('hilux_spot').z) < 110 ? 7 : 13,
        );
      return;
    }
    walk(q, s);
  };
  const loop = () => {
    if (!A.on) return;
    try {
      think();
    } catch (e) {
      A.err = String(e.stack ?? e);
    }
    requestAnimationFrame(loop);
  };
  loop();
}
const state = () =>
  ev(() => ({
    s: __bot.step(),
    sc: __bot.scene(),
    o: __bot.obj(),
    sub: __bot.sub(),
    ev: __bot.ev.length,
    v: !!__game.player.vehicle,
    st: __game.player.state,
    cur: __game.interact.current?.label ?? null,
    hp: Math.round(__game.player.health),
    p: __game.player.position.toArray().map((x) => Math.round(x * 10) / 10),
  }));
/** Presses on until the step or mission changes. */
async function play(limit, each, done) {
  const end = now() + limit * 1000 * (OWN ? 2 : Math.min(3, +process.env.SLOW || 1));
  let last = '',
    since = now(),
    shots = new Set();
  while (now() < end) {
    const s = await state().catch(() => null);
    if (!s) {
      await nap(0.2);
      continue;
    }
    const k = s.s + ' | ' + s.o;
    if (k !== last) {
      last = k;
      since = now();
      log(k, JSON.stringify(s.p), s.v ? 'car' : '');
    } else if (now() - since > 30000) {
      /* is the game standing still, or the robot? */ since = now();
      log(
        '  nothing new for 30 s',
        JSON.stringify(
          await ev(() => {
            const g = __game,
              P = g.player,
              r = (v) => v.toArray().map((x) => +x.toFixed(1));
            return {
              game: Math.round(g.time),
              at: r(P.position),
              camera: r(g.camera.position),
              health: Math.round(P.health),
              state: P.state,
              aims: P.gun?.aim,
              walk: __bot.walk,
              folk: g.npcs.list
                .filter((n) => !n.down && n.position.distanceTo(P.position) < 40)
                .map((n) => [n.id, ...r(n.position)])
                .slice(0, 8),
            };
          }).catch((e) => String(e)),
        ),
      );
    }
    if (await done(s)) {
      await ev(() => __bot.stop());
      return true;
    }
    if (s.sc) {
      await ev(() => {
        __bot.stop();
      });
      if (!shots.has(s.s) && s.sub) {
        shots.add(s.s);
        await nap(0.5);
        await shot(`scene-${s.s.replace('/', '-')}`);
      }
      if (SCENES && s.sub && !shots.has(s.sub)) {
        shots.add(s.sub);
        await nap(0.35);
        await shot(`line-${s.s.replace('/', '-')}-${shots.size}`);
      }
      await ev(() => __bot.tap('Enter'));
      await nap(0.25);
    } else {
      await each(s);
      await nap(0.2);
    }
  }
  log('state at timeout', last, JSON.stringify(await state()));
  return false;
}
const UNTIL = process.argv.includes('--until') ? process.argv[process.argv.indexOf('--until') + 1] : null,
  FROM = process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from') + 1].split(',').map(Number) : null;
/* story only: where to stop, where the hero starts */ const SCENES = process.argv.includes('--scenes');
const passed = (id) => ev((i) => __bot.ev.some((e) => e[0] === 'mission:pass' && e[1] === i), id);
const failed = () => ev(() => __bot.ev.find((e) => e[0] === 'mission:fail') ?? null);
/** General walker: gets into the vehicle when asked, goes to the goal, uses it. */
const walk = async (s) => {
  if (s.v && /^(Get into the ruins|Climb to the old|Reach the summit)/.test(s.o)) {
    await ev(() => __bot.tap('KeyF'));
    await nap(0.5);
    return;
  }
  if (/Get (on|in|back)\b/.test(s.o)) {
    await ev(() => {
      const r = __bot.run(),
        g = __game;
      const v = r.cars.get(r.mission.id === 'chai' ? 'bike' : 'hilux');
      if (v && g.player.position.distanceTo(v.position) > 2) {
        const y = v.yaw + Math.PI / 2;
        g.player.teleport(v.position.x + Math.sin(y) * 1.7, v.position.z + Math.cos(y) * 1.7, y + Math.PI);
      }
      __bot.stop();
    });
    await nap(0.4);
    await ev(() => __bot.tap('KeyF'));
    await nap(0.5);
    return;
  }
  if (/Get (off|out)/.test(s.o)) {
    await ev(() => __bot.tap('KeyF'));
    await nap(0.5);
    return;
  }
  if (s.v && /^Sit down/.test(s.o)) {
    await ev(() => __bot.tap('KeyF'));
    await nap(0.5);
    return;
  }
  if (s.cur && !/Get (in|on)\b|Take the|locked/.test(s.cur) && !s.v) {
    await ev(() => {
      __bot.stop();
      __bot.tap('KeyE');
    });
    await nap(0.35);
    return;
  }
  await ev(() => __bot.go());
};
const mission = async (id, limit, each = walk, q = '') => {
  await open(`qa&mission=${id}${q}`);
  await until('started', () => __bot.ev.some((e) => e[0] === 'mission:start'), 40);
  await nap(1.1);
  await shot(`banner-start-${id}`);
  const r = await play(limit, each, () => passed(id));
  ok(`${id} passed`, r);
  if (r) {
    await nap(1.1);
    await shot(`banner-pass-${id}`);
  }
  return r;
};
const WHY = {
  'fail-kachalu-time': /closed his shop/,
  'fail-kachalu-sacks': /More potatoes on the road/,
  'fail-dust': /dust settled/,
  'fail-dead': /doctor/,
  'fail-car': /pickup gave up/,
  'fail-light': /pickup is wrecked/,
  'fail-race': /finished before you/,
  'fail-guest': /lost him between the shops/,
  'fail-lamb': /found Omid first/,
  'fail-ledge': /hands gave up/,
  'fail-hot': /truck (lies on its side|left the road|is wrecked)|potatoes are frozen/,
  'fail-road': /engine froze/,
};
const failure = async (n, limit, why = WHY[n]) => {
  const e = await until(n, () => __bot.ev.find((x) => x[0] === 'mission:fail'), limit);
  if (!e) return;
  ok(n, why.test(e[2]), e[2]);
  await nap(1);
  await shot(n);
  const t0 = now(),
    a = await until(
      n + ' retry',
      () => {
        const r = __bot.run();
        return r && !r.over && __game.player.state !== 'dead' && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.1 && __bot.step();
      },
      120 /* the card stands up to 14 s; on a busy computer the place itself takes longer, with a clock that runs fast */,
    );
  if (now() - t0 > 24000) log(n, 'back only after', Math.round((now() - t0) / 1000), 's');
  if (!a)
    log(
      'stands at',
      await ev(() => {
        const g = __game,
          r = __bot.run(),
          f = document.querySelector('.b-fade'),
          T = g.time;
        return new Promise((q) =>
          setTimeout(
            () =>
              q(
                JSON.stringify({
                  run: r?.mission.id,
                  over: r?.over,
                  step: __bot.step(),
                  busy: g.missions.busy,
                  him: g.player.state,
                  black: [f.style.opacity, getComputedStyle(f).opacity],
                  time: [T, g.time],
                  paused: g.paused,
                  cards: [...document.querySelectorAll('.b-card,.b-menu,.b-banner')]
                    .filter((e) => !e.hidden && e.offsetParent)
                    .map((e) => e.innerText.slice(0, 80)),
                }),
              ),
            4000,
          ),
        );
      }),
    );
  ok(n + ' retries from checkpoint', !!a, a ?? '');
  await nap(1);
  await shot(n + '-retry');
};
/** Activities between missions, played with real key presses. life-food, life-bakery, life-football ... */
const saved = (id) => ev((i) => JSON.parse(localStorage.getItem('bamyan.save') ?? '{}').done?.includes(i) ?? false, id);
const press = async (k, ms = 60) => {
  await p.keyboard.down(k);
  await nap(ms / 1000);
  await p.keyboard.up(k);
};
const panel = () => ev(() => document.querySelector('.b-act:not([hidden])')?.innerText ?? ''),
  lf = (f, a) => ev(`(${f})(__game.missions.life, __game, ${JSON.stringify(a ?? null)})`);
/** Stands the player at an activity and starts it with E. */
async function startLife(id, off = 0.6) {
  await lf(
    (L, g, [id, off]) => {
      const a = L.acts.find((q) => q.info.id === id),
        s = a.spot;
      g.player.teleport(s.x - Math.sin(s.yaw) * off, s.z - Math.cos(s.yaw) * off, s.yaw, s.y);
    },
    [id, off],
  );
  await until(
    id + ' is built',
    `(() => { const a = __game.missions.life.acts.find((q) => q.info.id === '${id}'); return a.root && a.people.every((q) => q.rig); })()`,
    15,
  );
  await nap(1.2);
  await press('KeyE');
  return until(id + ' starts', `__game.missions.life.cur?.info.id === '${id}'`, 4);
}
/** Largest gap between a palm and the thing it should touch, while the hands are fully placed. */
const soon = async (f, sec = 8) => {
  const e = now() + sec * 1000;
  while (now() < e) {
    if (await f()) return true;
    await nap(0.05);
  }
  return !!(await f());
};
// Presses E when the prompt with this text is on screen, as a player does.
const when = async (text, sec = 8) => {
  const seen = await soon(() => ev((t) => document.body.innerText.includes(t), text), sec);
  if (!seen) log('no prompt:', text);
  await press('KeyE');
  return seen;
};
const behind = async (n) => {
  for (const [k, a] of [
    ['back', 0.35],
    ['side', 1.75],
  ]) {
    await ev((a) => {
      const P = __game.player,
        c = P.camera;
      c.yaw = P.yaw + a;
      c.pitch = 0.02;
    }, a);
    await nap(0.45);
    await shot(`${n}-${k}`);
  }
};
const watchHands = () =>
  ev(() => {
    const r = __game.player.rig,
      W = (window.__hands = { max: 0, n: 0, sum: 0 });
    const o = __game.player.posed;
    clearInterval(window.__hw);
    W.by = {};
    window.__hw = setInterval(() => {
      for (const q of r.palms)
        if (q.w > 0.98) {
          W.n++;
          W.sum += q.miss;
          const c = __game.missions.life.cur,
            k = (c?.mode ?? c?.info.id) + (q === r.palms[0] ? ' L' : ' R'),
            b = (W.by[k] ??= [0, 0]);
          b[0]++;
          b[1] += q.miss;
          const T = c?.t ?? c?.u ?? 0;
          (W.run ??= {})[k] = q.miss > 0.05 ? (W.run[k] ?? 0) + 50 : 0;
          W.long = Math.max(W.long ?? 0, W.run[k]);
          if (q.miss > W.max) {
            W.max = q.miss;
            W.held = q.held;
            W.at = `${k} at ${(+T).toFixed(2)}, hand ${q.p.toArray().map((x) => x.toFixed(2))}, bend ${r.bend.toFixed(2)}`;
          }
        }
    }, 50);
    void o;
  });
const hands = async (n) => {
  const h = await ev(() => window.__hands);
  ok(
    n + ': hands reach',
    h.n && h.sum / h.n < 0.05,
    `mean ${((100 * h.sum) / Math.max(1, h.n)).toFixed(1)} cm, worst ${(h.max * 100).toFixed(1)} cm (${h.at}), longest over 5 cm ${h.long} ms, ` +
      Object.entries(h.by)
        .map(([k, b]) => `${k} ${((100 * b[1]) / b[0]).toFixed(0)}`)
        .join(', '),
  );
};
// Every loop an activity starts is noted from the start of the run; far away none may be left.
const LOOPS = () => {
  if (window.__loops) return;
  const a = __game.audio,
    f = a.loop,
    live = (window.__loops = new Map());
  window.__looped = new Set();
  let n = 0;
  a.loop = (name, o) => {
    const h = f(name, o),
      k = ++n;
    live.set(k, name);
    window.__looped.add(name);
    return {
      set: (q) => h.set(q),
      stop: (t) => {
        live.delete(k);
        h.stop(t);
      },
    };
  };
};
// Can the player see the hero? Every 0.25 s: camera at least 1.6 m from the chest and nothing solid or drawn between them.
const SEE = async () => {
  if (window.__see) return;
  const W = (window.__see = { n: 0, near: 0, hid: 0, by: {} });
  const T = await import(window.__three);
  const ray = new T.Raycaster(),
    a = new T.Vector3(),
    c = new T.Vector3(),
    d = new T.Vector3();
  setInterval(() => {
    try {
      const g = __game,
        L = g.missions.life,
        P = g.player,
        r = P.rig;
      if (!L?.cur || !r || P.state !== 'foot' || P.camera.mode === 'photo' || P.camera.view === 2) return;
      a.copy(g.camera.position);
      r.root.updateMatrixWorld();
      r.root.localToWorld(r.local('Spine2', c));
      d.copy(c).sub(a);
      const l = d.length();
      d.normalize();
      W.n++;
      let why = '';
      if (l < 1.6) {
        W.near++;
        why = 'near ' + l.toFixed(1) + ' ' + L.cur.id + ' ' + P.camera.mode;
      } else {
        const h = g.physics.raycast(a, d, l - 0.4, 1 | 2 | 16 | 32);
        if (h) why = 'solid';
        else {
          ray.set(a, d);
          ray.near = 0.05;
          ray.far = l - 0.4;
          const set = [...g.vehicles.list.filter((v) => v.position.distanceTo(a) < 14).map((v) => v.root), L.cur.root, L.cur.body].filter((o) => o?.isObject3D);
          const q = ray.intersectObjects(set, true).find((q) => {
            let o = q.object;
            const m = [o.material].flat()[0];
            if (m?.transparent && !/glass/i.test(m.name)) return false;
            for (; o; o = o.parent) if (!o.visible) return false;
            return true;
          });
          if (q) {
            let o = q.object;
            const path = [];
            for (; o && !set.includes(o); o = o.parent) path.push(o.name || o.type);
            const v = g.vehicles.list.find((v) => v.root === o);
            why =
              'drawn ' +
              (v ? 'car ' + v.look + (v.traffic ? ' in traffic' : '') : 'job ' + L.cur.id) +
              ' ' +
              path.slice(0, 3).join('<') +
              ' at ' +
              q.distance.toFixed(1) +
              ' of ' +
              l.toFixed(1) +
              ' m';
          }
        }
        if (why) W.hid++;
      }
      if (why) W.by[why] = (W.by[why] ?? 0) + 1;
      W.now = why ? (W.now ?? 0) + 1 : 0;
      W.run = Math.max(W.run ?? 0, W.now); /* looks in a row */
    } catch (e) {
      W.err = String(e);
    }
  }, 250);
};
const quiet = async () => {
  const W = await ev(() => window.__see);
  if (!W) return;
  /* loaded again */ if (W.n)
    ok(
      'the hero is in view',
      !W.err && ((W.near + W.hid) / W.n <= 0.05 || (W.run <= 2 && (W.near + W.hid) / W.n <= 0.1)) /* or only for a moment while turning */,
      `${W.n} looks, longest ${W.run * 0.25} s, too near ${W.near}, hidden ${W.hid} ${JSON.stringify(W.by)} ${W.err ?? ''}`,
    );
  await nap(1.5);
  const left = await ev(() => [...window.__loops.values()].filter((n) => ['reel', 'kite', 'ditch'].includes(n)));
  ok('no work sound after the job', !left.length, left.join(' '));
  if (await ev(() => __game.player.state === 'vehicle')) {
    /* a car would keep him where it stands */ await ev(() => __game.vehicles.exit());
    await nap(3);
  }
  await ev(() => __game.player.teleport(-1500, 300, 0));
  await nap(2.5);
  const far = await ev(() => ({ left: [...window.__loops.values()], had: [...window.__looped] }));
  ok('no loop left far away', !far.left.length, `started ${far.had.join(' ') || 'none'}, left ${far.left.join(' ') || 'none'}`);
};
let opened = false;
async function life(id) {
  if (opened)
    await ev(([x, z]) => {
      const g = __game;
      g.player.teleport(x, z, 0);
      const L = g.missions.life;
      L.stop();
      L.save.bag = {};
      L.save.energy = 80;
      L.save.friends = {};
      L.save.money = 300;
      g.player.health = 100;
      g.sky.frozen = false;
      g.sky.set(10);
      const W = window.__see;
      if (W) Object.assign(W, { n: 0, near: 0, hid: 0, run: 0, now: 0, by: {} });
      window.__looped?.clear();
      clearInterval(window.__hw);
    }, opened);
  else {
    // Heading to a target; when the hero stops getting nearer, he steps round what is in the way, first one side, then the other.
    await p.addInitScript(() => {
      window.__head = (tx, tz) => {
        const g = __game,
          P = g.player.position,
          d = Math.hypot(tx - P.x, tz - P.z),
          H = (window.__hd ??= { d: 1e9, t: 0, off: 0, till: 0, side: 1, tx, tz }),
          now = performance.now();
        if (Math.hypot(H.tx - tx, H.tz - tz) > 1.5) Object.assign(H, { d: 1e9, off: 0, till: 0 });
        H.tx = tx;
        H.tz = tz;
        if (d < H.d - 0.12) {
          H.d = d;
          H.t = now;
        } else if (now - H.t > 700 && now > H.till) {
          H.off = 1.25 * H.side;
          H.side = -H.side;
          H.till = now + 1100;
          H.t = now + 1100;
          H.d = 1e9;
        }
        const C = g.player.camera,
          a = Math.atan2(tx - P.x, tz - P.z) + (now < H.till ? H.off : 0) - C.yaw;
        C.yaw += Math.max(-0.45, Math.min(0.45, Math.atan2(Math.sin(a), Math.cos(a))));
        /* as fast as a quick hand on the mouse */ return d;
      };
    });
    await p.addInitScript(() => {
      if (!sessionStorage.keep) localStorage.setItem('bamyan.save', JSON.stringify({ v: 1, done: ['chai'], money: 300, sherds: [], fares: 0 }));
    });
    await open('qa&t=10');
    await ev(LOOPS);
    await ev((u) => {
      window.__three = u;
    }, three);
    await ev(SEE);
    await nap(0.5);
    opened = await ev(() => {
      const q = __game.player.position;
      return [q.x, q.z];
    });
  }
  const money = () => ev(() => __game.missions.money);
  const clockTo = (h) =>
    ev((h) => {
      __game.sky.frozen = false;
      __game.sky.set(h);
    }, h);
  // life-own: money spent, and everything as it should be in the save.
  const save = () => ev(() => JSON.parse(localStorage.getItem('bamyan.save'))),
    rich = (n) =>
      lf((L, g, n) => {
        L.save.money = n;
      }, n),
    car = (id) =>
      ev((i) => {
        const v = __game.vehicles.get(i);
        return v
          ? {
              x: v.position.x,
              y: v.position.y,
              z: v.position.z,
              yaw: v.yaw,
              hp: v.health / v.maxHealth,
              ground: __game.world.floorAt(v.position.x, v.position.z, v.position.y + 1),
            }
          : null;
      }, id),
    put = (x, z) => ev(([x, z]) => __game.player.teleport(x, z, 0), [x, z]),
    worn = () => ev(() => __game.player.worn),
    idle = () => ev(() => !__game.missions.life.cur);
  if (id === 'own') {
    // clothes: a blue shirt is bought, a white one only tried on
    await clockTo(10);
    if (!(await startLife('clothes', 0))) return;
    await nap(1.2);
    await shot('own-clothes');
    await press('KeyS');
    await nap(0.3);
    await press('KeyE');
    await nap(0.3);
    ok('too poor for the white shirt', (await money()) === 300);
    await rich(12000);
    await press('KeyS');
    await nap(0.4);
    await press('KeyE');
    await nap(0.5);
    ok('blue shirt paid', (await money()) === 11650, String(await money()));
    await press('KeyQ');
    await nap(0.2);
    await press('KeyS');
    await nap(0.3);
    await press('KeyE');
    await nap(0.3);
    await press('KeyW');
    await nap(0.8);
    await press('KeyX');
    await until('own clothes back on', () => __game.player.worn.suit === 'blue' && __game.player.worn.over === 'black', 20);
    ok('black waistcoat bought and worn', (await save()).own.wear.over === 'black');
    ok('free again', (await idle()) && (await ev(() => __game.player.state)) === 'foot');
    // a motorbike in another colour and an estate car
    if (!(await startLife('seller', 0))) return;
    await nap(1.3);
    await shot('own-seller');
    await press('KeyD');
    await nap(0.2);
    const m0 = await money();
    await press('KeyE');
    await nap(0.5);
    ok('motorbike paid', m0 - (await money()) === 1500, String(m0 - (await money())));
    ok('the screen closes after buying', await idle());
    let s = await save();
    ok('the motorbike is his', s.own.cars?.length === 1 && s.own.cars[0].look === 'motorbike' && s.own.cars[0].color === 0x1c2f55, JSON.stringify(s.own.cars));
    await startLife('seller', 0);
    await nap(0.4);
    await press('KeyS');
    await press('KeyS');
    await nap(0.2);
    await press('KeyE');
    await nap(0.5);
    s = await save();
    ok('Corolla estate bought', s.own.cars.length === 2 && s.own.cars[1].look === 'wagon', String(await money()));
    ok(
      'it is open and has no price tag',
      await ev(() => {
        const v = __game.vehicles.get('own-2');
        return v && !v.locked;
      }),
    );
    // he drives it, leaves it on the road, and goes far away
    await ev(() => {
      const g = __game;
      g.vehicles.enter(g.vehicles.get('own-2'));
    });
    await nap(0.4);
    await p.keyboard.down('KeyW');
    await nap(1.6);
    const fast = await ev(() => __game.player.vehicle?.speed ?? 0);
    await p.keyboard.up('KeyW');
    ok('it drives', fast > 3, `${fast.toFixed(1)} m/s`);
    await p.keyboard.down('Space');
    await nap(2.5);
    await p.keyboard.up('Space');
    await ev(() => __game.vehicles.get('own-2').damage(50));
    await ev(() => __game.vehicles.exit());
    await nap(3);
    const left = await car('own-2');
    await put(-329, -290);
    await nap(1.5);
    ok('far away it is only a note', !(await car('own-2')));
    await put(left.x - 40, left.z);
    await nap(1.5);
    const back = await car('own-2');
    ok(
      'it stands where he left it',
      back && Math.hypot(back.x - left.x, back.z - left.z) < 0.3 && Math.abs(back.y - left.y) < 0.15 && Math.abs(back.hp - left.hp) < 0.02,
      JSON.stringify([left, back]),
    );
    // workshop: brought there, repaired, painted; a colour that is not paid goes away
    if (!(await startLife('workshop', 0))) return;
    await nap(0.4);
    await press('KeyS');
    await nap(0.2);
    const m1 = await money();
    await press('KeyE');
    await until(
      'it is brought',
      () => {
        const v = __game.vehicles.get('own-2'),
          c = __game.missions.life.cur;
        return v && c && !c.busy && Math.hypot(v.position.x - 752, v.position.z + 278) < 12;
      },
      12,
    );
    await nap(1.5);
    ok('pick-up costs 100', m1 - (await money()) === 100);
    await shot('own-workshop');
    await press('KeyE');
    await nap(0.4);
    const w = await car('own-2');
    ok('repaired for money', w.hp === 1 && (await money()) < m1 - 100, `${m1 - 100 - (await money())} afghani`);
    ok('stands on the workshop floor', Math.abs(w.y - w.ground) < 0.12, `${w.y.toFixed(2)} over ${w.ground.toFixed(2)}`);
    await press('KeyQ');
    await nap(0.2);
    await press('KeyD');
    await nap(0.2);
    const m2 = await money(),
      old = (await save()).own.cars[1].color;
    await press('KeyX');
    await nap(0.5);
    ok(
      'unpaid colour is not kept',
      (await save()).own.cars[1].color === old &&
        (await money()) === m2 &&
        (await ev((c) => {
          const v = __game.vehicles.get('own-2'),
            a = v.vis.a.array,
            T = v.position.constructor;
          void T;
          return Math.abs(a[0] - (((c >> 16) & 255) / 255) ** 2.2) < 0.03;
        }, old)),
    );
    // sell the motorbike, half the price comes back
    await startLife('seller', 0);
    await nap(0.4);
    await press('KeyQ');
    await nap(0.3);
    const m3 = await money();
    await press('KeyE');
    await until('sold', () => __game.missions.life.save.own.cars.length === 1, 6);
    await nap(1.5);
    ok('half the price comes back', (await money()) - m3 === 750, String((await money()) - m3));
    ok('the motorbike is gone', !(await car('own-1')));
    await press('KeyX');
    await nap(0.4);
    // the house
    await rich(17000);
    if (!(await startLife('house', 0))) return;
    await nap(1.2);
    await shot('own-house');
    await press('KeyE');
    await nap(0.3);
    ok('too poor for the house', !(await save()).own.home);
    await rich(18500);
    await press('KeyE');
    await nap(0.6);
    ok('the house is his', (await save()).own.home && (await money()) === 500);
    ok(
      'no more sale at the door',
      await ev(() => !__game.missions.life.list.some((a) => a.id === 'house') && __game.missions.life.list.some((a) => a.id === 'myhouse')),
    );
    if (await startLife('wardrobe', 0)) {
      await nap(0.8);
      const t = await panel();
      ok('only his own clothes in the chest', /Light blue/.test(t) && !/but white/.test(t));
      await press('KeyX');
      await nap(0.4);
    }
    await lf((L, g) => {
      const r = L.wheels.rides[0];
      r.hp = 0.3;
      L.wheels.bring(r, { x: -326, y: g.world.heightAt(-326, -291.5), z: -291.5, yaw: 1.57 });
    });
    await clockTo(21);
    if (await startLife('myhouse', 0)) {
      await press('KeyQ');
      await until('morning', () => __game.sky.time > 5 && __game.sky.time < 9, 30);
      await press('KeyX');
      await nap(0.5);
      ok('repaired overnight', (await car('own-2'))?.hp === 1);
    }
    return;
  }
  // life-trade: bags bought at one trader, carried in his own vehicle and sold at another.
  const post = (id) =>
    lf((L, g, id) => {
      const a = L.acts.find((q) => q.info.id === id);
      return {
        x: a.spot.x,
        z: a.spot.z,
        yaw: a.spot.yaw,
        ask: L.market.ask(a.post, 'potato', L.friends[a.post.who]),
        bid: L.market.bid(a.post, 'potato', L.friends[a.post.who]),
      };
    }, id);
  const parkAt = (id, ride) =>
    lf(
      (L, g, [id, ride]) => {
        const s = L.acts.find((q) => q.info.id === id).spot,
          r = g.world.nearestRoad(s.x, s.z, 60, 3),
          k = r.k,
          p = r.road.p,
          q = L.wheels.rides.find((c) => c.id === ride),
          x = p[k],
          z = p[k + 2];
        g.player.teleport(s.x, s.z, 0);
        L.wheels.bring(q, { x, y: g.world.heightAt(x, z), z, yaw: Math.atan2(p[k + 3] - x, p[k + 5] - z) || 0 });
      },
      [id, ride],
    );
  if (id === 'trade') {
    await clockTo(10);
    await rich(3000);
    await lf((L) => {
      L.save.own = { cars: [{ id: 'own-1', look: 'zarang', color: 0x1c5a8c, hp: 1, x: -300, y: 0, z: 240, yaw: 0 }] };
      L.store();
    });
    for (const [k, l] of [
      ['summer', 1.5],
      ['autumn', 2.4],
      ['winter', 3.5],
    ]) {
      const r = await lf((L, g, l) => {
        const M = L.market.constructor,
          o = {},
          m = new M(
            () => o,
            () => l,
          ),
          P = L.acts.filter((a) => a.post).map((a) => a.post);
        return {
          ok: P.every((p) => Object.keys(p.rate).every((i) => m.bid(p, i) < m.ask(p, i))),
          far: P.reduce((n, p) => n + (m.tip(p) ? 1 : 0), 0),
          pot: m.ask(P[0], 'potato'),
        };
      }, l);
      ok(`${k}: nobody earns by buying and selling on the spot, and there is a trip worth making`, r.ok && r.far >= 2, JSON.stringify(r));
    }
    // without a vehicle of his own nearby nothing is loaded
    if (!(await startLife('trade_field', 0))) return;
    await nap(0.8);
    const m0 = await money();
    await press('KeyE');
    await nap(0.3);
    ok('no vehicle, no trade', (await money()) === m0);
    await press('KeyX');
    await nap(0.4);
    await parkAt('trade_field', 'own-1');
    await nap(1);
    const a = await post('trade_field');
    if (!(await startLife('trade_field', 0))) return;
    await nap(1.2);
    ok('nothing is bought by saying hello', (await money()) === m0);
    await lf((L) => {
      L.cur.sel = 0;
    });
    await press('KeyE');
    await nap(0.3);
    let s = await save();
    ok('one bag bought', s.own.cars[0].load?.potato?.[0] === 1 && m0 - s.money === a.ask, `${m0 - s.money} for ${a.ask}`);
    await press('KeyE', 2600);
    await nap(0.3);
    s = await save();
    const n = s.own.cars[0].load.potato[0];
    ok(
      'holding E loads until it is full',
      n === 16,
      `${n} ${JSON.stringify(await lf((L, g) => [L.cur?.held, g.input.down('KeyE'), L.cur?.info.id]))} ${await panel()}`,
    );
    const paid = m0 - s.money;
    ok('many bags make it dearer', paid > a.ask * 16 && paid === s.own.cars[0].load.potato[1], `${paid} for 16, first ${a.ask}`);
    ok('sacks lie on the vehicle', (await ev(() => __game.vehicles.get('own-1').cargo.children.filter((o) => o.name === 'bag').length)) === 4);
    await shot('own-trade');
    await press('KeyX');
    await nap(0.4);
    ok('free again', (await idle()) && (await ev(() => __game.player.state)) === 'foot');
    // the load stays with the vehicle over a long way
    await put(-329, -290);
    await nap(1.5);
    ok('far away it is only a note', !(await car('own-1')));
    await parkAt('trade_bazaar', 'own-1');
    await nap(1);
    const b = await post('trade_bazaar');
    if (!(await startLife('trade_bazaar', 0))) return;
    await nap(1);
    const m1 = await money();
    await lf((L) => {
      L.cur.sel = 0;
    });
    await press('KeyQ', 2600);
    await nap(0.4);
    s = await save();
    ok('all sold', !s.own.cars[0].load?.potato, JSON.stringify(s.own.cars[0].load));
    const got = s.money - m1;
    ok('the trip pays', got > paid, `${paid} paid, ${got} back`);
    ok('the last bags bring less', got < b.bid * 16);
    ok('the vehicle is empty', (await ev(() => __game.vehicles.get('own-1').cargo.children.filter((o) => o.name === 'bag').length)) === 0);
    await press('KeyX');
    await nap(0.4);
    ok('the best trade is written down', (await save()).own.trip === got - paid);
    // sleep does not bring the price back, playing does; the photo clock is no day; the loaded vehicle comes first
    {
      const r = await lf((L, g) => {
        const P = L.acts.find((q) => q.info.id === 'trade_bazaar').post,
          o = L.save.own,
          M = new L.market.constructor(
            () => o,
            () => 1.5,
          ),
          day = o.clock,
          fresh = { clock: day, played: 0 },
          F = new L.market.constructor(
            () => fresh,
            () => 1.5,
          ),
          low = M.bid(P, 'potato') / F.bid(P, 'potato');
        fresh.clock = o.clock = day + 5;
        const slept = M.bid(P, 'potato') / F.bid(P, 'potato');
        o.clock = day;
        fresh.clock = day;
        const was = o.played;
        o.played += 9000;
        const later = M.bid(P, 'potato') / F.bid(P, 'potato');
        o.played = was;
        g.sky.frozen = true;
        const c = o.clock;
        for (let i = 0; i < 40; i++) {
          g.sky.time = (g.sky.time + 0.05) % 24;
          L.days(g.sky.time, 0);
        }
        const turned = o.clock - c;
        g.sky.frozen = false;
        return { low, slept, later, turned };
      });
      ok('sleep does not bring the price back, playing does', r.low < 0.93 && r.slept < 0.93 && r.later > 0.98, JSON.stringify(r));
      ok('turning the hours by hand is no day', r.turned === 0);
      await clockTo(10);
    }
    await lf((L) => {
      const r = L.wheels.rides[0];
      r.load = { onion: [2, 200] };
      L.save.own.cars.push({ id: 'own-2', look: 'bicycle', color: 0x14201a, hp: 1, x: 0, y: 0, z: 0, yaw: 0 });
      const s = L.acts.find((q) => q.info.id === 'trade_bazaar').spot;
      L.wheels.bring(L.wheels.rides[1], { x: s.x + 1.8, y: s.y, z: s.z, yaw: 0 });
    });
    await nap(0.8);
    if (await startLife('trade_bazaar', 0)) {
      await nap(0.4);
      ok('the loaded vehicle comes first', /Zarang: 2 of 16/.test(await panel()));
      await press('KeyD');
      await nap(0.2);
      ok('D takes the other one', /Bicycle: 0 of 2/.test(await panel()));
      await press('KeyX');
      await nap(0.4);
    }
    await lf((L) => {
      L.wheels.sell(L.wheels.rides[1]);
    });
    // a wreck loses its load
    await lf((L) => {
      const r = L.wheels.rides[0];
      r.load = { flour: [3, 600] };
      L.wheels.stow(r);
      __game.vehicles.get('own-1').damage(9999);
    });
    await nap(1.2);
    ok('a wreck loses its load', !(await save()).own.cars[0].load);
    const c0 = (await save()).own.clock;
    await clockTo(9);
    await nap(1);
    ok('setting the clock is not a day', (await save()).own.clock - c0 < 0.05);
    return;
  }
  // life-shops: the workshop's extras, a used vehicle, offers, friends and warm clothes.
  if (id === 'shops') {
    await clockTo(10);
    await rich(20000);
    await lf((L) => {
      L.save.own = {
        clock: 0,
        cars: [
          { id: 'own-1', look: 'motorbike', color: 0x7a1512, hp: 0.5, x: -300, y: 0, z: 240, yaw: 0, run: 26000, dust: 0.8 },
          { id: 'own-2', look: 'wagon', color: 0xe4e0d4, hp: 1, x: -310, y: 0, z: 240, yaw: 0 },
        ],
      };
      L.store();
    });
    if (!(await startLife('workshop', 0))) return;
    const there = (n) =>
      until(
        'it is brought',
        `(() => { const v = __game.vehicles.get('${n}'), c = __game.missions.life.cur; return v && c && !c.busy && Math.hypot(v.position.x - 752, v.position.z + 278) < 12; })()`,
        12,
      );
    await lf((L) => {
      L.cur.sel = 0;
    });
    await nap(0.2);
    await press('KeyE');
    await there('own-1');
    await nap(1.2);
    const seen = [];
    let r;
    for (let i = 0; i < 6; i++) {
      const t = await panel(),
        m = /(\w[\w ]+) for (\d+) afghani/.exec(await ev(() => document.querySelector('.b-main')?.innerText ?? ''));
      if (!m) break;
      seen.push(m[1]);
      const a = await money();
      await press('KeyE');
      await nap(0.4);
      if (a - (await money()) !== +m[2]) ok('the price is the price: ' + m[1], false, t);
    }
    r = (await save()).own.cars[0];
    ok('repair first, then what is due', seen[0] === 'Repair' && /Service/.test(seen[1] ?? ''), seen.join(', '));
    ok('everything done once', r.hp === 1 && r.run === 0 && r.dust < 0.05 && JSON.stringify(r.kit) === '["bags"]', JSON.stringify(r));
    ok('saddlebags hang on it', await ev(() => __game.vehicles.get('own-1').cargo.children.some((o) => o.name === 'kit-bags')));
    ok('they take two bags more', (await lf((L) => L.wheels.room(L.wheels.rides[0]))) === 5);
    await shot('own-extras');
    await press('KeyS');
    await nap(0.2);
    await press('KeyE');
    await there('own-2');
    await nap(1.2);
    for (let i = 0; i < 5 && /front bar/.test(await ev(() => document.querySelector('.b-main')?.innerText ?? '')) === false; i++) {
      await press('KeyD');
      await nap(0.25);
    }
    await press('KeyE');
    await nap(0.4);
    ok('A and D reach the front bar', (await save()).own.cars[1].kit?.[0] === 'bar');
    await press('KeyX');
    await nap(0.4);
    // the same knock at the nose and at the tail; the dents stay in the save and on the metal, the repair takes them away
    const knock = async (side) => {
      const h = await ev((k) => {
        const v = __game.vehicles.get('own-2'),
          f = v.fwd,
          P = v.position.clone();
        P.x += f.x * 2 * k;
        P.z += f.z * 2 * k;
        P.y += 0.6;
        const h = v.health;
        v.vel.set(f.x * 8 * k, 0, f.z * 8 * k);
        v.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        v.contact(8, null, P);
        return h;
      }, side);
      await nap(1.2);
      return h - (await ev(() => __game.vehicles.get('own-2').health));
    };
    const nose = await knock(1),
      tail = await knock(-1);
    ok('the bar halves a knock at the nose', nose > 1 && Math.abs(nose / tail - 0.5) < 0.12, `${nose.toFixed(1)} and ${tail.toFixed(1)}`);
    await lf((L) => {
      L.wheels.update(0, true);
      const r = L.wheels.rides[1];
      window.__dents = JSON.stringify(r.dents);
      L.wheels.bring(r, r);
    });
    await nap(0.8);
    ok(
      'the dents are still there next time',
      await lf((L) => {
        const v = __game.vehicles.get('own-2');
        return v.dents.length === 2 && v.vis.dent && JSON.stringify(v.dents) === window.__dents;
      }),
      await ev(() => window.__dents),
    );
    ok(
      'washing takes off mud and snow',
      await lf((L) => {
        const v = __game.vehicles.get('own-2');
        v.mud = 0.7;
        v.bare = 0;
        L.wheels.wash(L.wheels.rides[1]);
        return v.mud === 0 && v.bare > 0.9 && v.dust === 0;
      }),
    );
    await lf((L) => L.wheels.mend(L.wheels.rides[1]));
    await nap(0.8);
    ok('the repair takes the dents out', await lf((L) => !__game.vehicles.get('own-2').vis.dent && !L.save.own.cars[1].dents));
    // bags weigh, and stronger springs carry them
    const sit = async (n, kit) => {
      await lf(
        (L, g, q) => {
          const r = L.wheels.rides[1];
          r.kit = q.kit;
          r.load = q.n ? { potato: [q.n, 100] } : undefined;
          L.wheels.fit(r);
          L.wheels.stow(r);
          g.vehicles.get('own-2').wake?.();
        },
        { n, kit },
      );
      await nap(2);
      return ev(() => {
        const v = __game.vehicles.get('own-2');
        return { y: v.body.translation().y, m: v.body.mass() };
      });
    };
    const e0 = await sit(0, ['bar']),
      e1 = await sit(8, ['bar']),
      e2 = await sit(8, ['bar', 'bags']);
    ok(
      'eight bags weigh 56 kg and press it down, stronger springs lift it',
      Math.abs(e1.m - e0.m - 56) < 1 && e0.y - e1.y > 0.002 && e2.y > e1.y,
      [e0, e1, e2].map((q) => `${q.m.toFixed(0)} kg ${q.y.toFixed(3)} m`).join(', '),
    );
    await sit(0, ['bar']);
    // the motorbike of the story, left before the workshop, is looked after too; what stands there by chance is not
    await lf((L, g) => {
      const m = L.acts.find((a) => a.info.id === 'workshop').middle,
        v = g.vehicles.spawn('motorbike', { id: 'lent', x: m.x + 2, y: m.y, z: m.z + 5, yaw: 0, story: true });
      v.health = v.maxHealth * 0.5;
    });
    if (!(await startLife('workshop', 0))) return;
    await nap(0.4);
    ok('a vehicle that he did not come with is not offered', !/This vehicle/.test(await panel()));
    await press('KeyX');
    await nap(0.4);
    await ev(() => __game.vehicles.enter(__game.vehicles.get('lent')));
    await nap(0.8);
    await ev(() => __game.vehicles.exit());
    await nap(1.5);
    if (!(await startLife('workshop', 0))) return;
    await nap(0.4);
    ok('the vehicle he came on is offered', /This vehicle/.test(await panel()), await panel());
    await press('KeyX');
    await nap(0.4);
    // driving counts, and wears a vehicle that has had no service
    await lf((L, g) => {
      const r = L.wheels.rides[1];
      r.run = 24990;
    });
    await parkAt('trade_field', 'own-2');
    await nap(1);
    await ev(() => __game.vehicles.enter(__game.vehicles.get('own-2')));
    await nap(0.4);
    const h0 = (await car('own-2')).hp;
    await p.keyboard.down('KeyW');
    await nap(5);
    await p.keyboard.up('KeyW');
    await nap(0.7);
    r = await lf((L) => L.wheels.rides[1].run);
    ok('metres are counted', r > 25005 && r < 25200, String(r));
    ok('without service it wears', (await car('own-2')).hp < h0);
    await p.keyboard.down('Space');
    await nap(2.5);
    await p.keyboard.up('Space');
    await ev(() => __game.vehicles.exit());
    await nap(2);
    // the seller's worn vehicle, from the second day on
    const day = await lf((L) => {
      const A = L.acts.find((a) => a.info.id === 'seller');
      let d = 1;
      for (; d < 60; d++) {
        L.save.own.clock = d;
        if (/corolla estate/i.test(A.news)) break;
      }
      return d;
    });
    await put(-329, -290);
    await nap(1);
    if (!(await startLife('seller', 0))) return;
    await nap(0.6);
    await lf((L) => {
      L.cur.sel = 3;
    });
    await nap(0.3);
    ok('a worn car costs less', /Worn, 3410/.test(await panel()), `day ${day}`);
    const m1 = await money();
    await press('KeyE');
    await nap(0.6);
    r = (await save()).own.cars[2];
    ok('bought as it is', r?.look === 'wagon' && r.hp > 0.4 && r.hp < 0.5 && m1 - (await money()) === 3410, JSON.stringify(r));
    ok(
      'no profit in selling it back',
      (await lf((L) => {
        const r = L.save.own.cars[2];
        return 5500 * (0.2 + 0.3 * r.hp);
      })) < 3410,
    );
    // the clothes shop: a friend pays less; a coat keeps warm
    await lf((L) => {
      L.friends['The tailor'] = 5;
      L.save.own.clock = 0;
    });
    if (!(await startLife('clothes', 0))) return;
    await nap(0.6);
    ok('a friend pays ten per cent less', /White\D*315/.test(await panel()), await panel());
    await press('KeyX');
    await nap(0.4);
    const cold = await lf((L, g) => {
      const l = g.sky.look,
        c = l.cold;
      l.cold = 0.9;
      const thin = L.chill;
      L.save.own.wear = { suit: 'beige', over: 'coat', head: 'pakol', scarf: 'check' };
      const warm = L.chill;
      l.cold = c;
      return { thin, warm, summer: L.chill };
    });
    ok('a coat and a hat keep the cold out', cold.thin > 0.5 && cold.warm < 0.05 && cold.summer === 0, JSON.stringify(cold));
    return;
  }
  // life-fare: taxi work in his own clean car pays more; not with bags where the passenger sits.
  if (id === 'fare') {
    await clockTo(10);
    await lf((L) => {
      L.save.own = {
        cars: [
          { id: 'own-1', look: 'wagon', color: 0xe4e0d4, hp: 1, dust: 0, x: 0, y: 0, z: 0, yaw: 0 },
          { id: 'own-2', look: 'zarang', color: 0x1c5a8c, hp: 1, x: -300, y: 0, z: 240, yaw: 0, load: { onion: [2, 200] } },
        ],
      };
      L.store();
    });
    await parkAt('trade_bazaar', 'own-2');
    await nap(0.8);
    await ev(() => __game.vehicles.enter(__game.vehicles.get('own-2')));
    await nap(0.6);
    await press('KeyT');
    await nap(0.5);
    ok('no passenger among the bags', await ev(() => !__game.missions.free.busy));
    await ev(() => __game.vehicles.exit());
    await nap(2);
    await parkAt('trade_bazaar', 'own-1');
    await nap(0.8);
    await ev(() => {
      __game.vehicles.enter(__game.vehicles.get('own-1'));
      const T = (window.__toasts = []),
        u = __game.ui,
        f = u.toast.bind(u);
      u.toast = (a, b) => {
        T.push([a, b].map((w) => [w].flat()[0]).join(' | '));
        f(a, b);
      };
    });
    await nap(0.6);
    await press('KeyT');
    await nap(1);
    ok('fare offered', /Pick up/.test((await state()).o));
    await play(
      150,
      async () => ev(() => __bot.go()),
      (s) => /Drive to/.test(s.o),
    );
    const m0 = await money();
    await play(
      150,
      async () => ev(() => __bot.go()),
      () => ev((m) => __game.missions.money > m, m0),
    );
    const t = (await ev(() => window.__toasts)).filter((q) => /^\d+ afghani/.test(q)).pop() ?? '',
      m = /^(\d+) afghani .* (\d+) more for your own (clean )?car/.exec(t),
      got = (await money()) - m0;
    ok('the own car earns a part more', m && +m[1] === got && +m[2] >= 10 && Math.abs(+m[2] / (got - +m[2]) - (m[3] ? 0.35 : 0.25)) < 0.06, `${got}: ${t}`);
    await press('KeyT');
    await nap(0.5);
    return;
  }
  // life-yard: the house paid in parts, then cellar, hens and travellers.
  if (id === 'yard') {
    await clockTo(10);
    await rich(2500);
    await lf((L) => {
      L.save.own = {};
    });
    if (!(await startLife('house', 0))) return;
    await nap(0.6);
    await press('KeyQ');
    await nap(0.3);
    await press('KeyQ');
    await nap(0.3);
    await press('KeyQ');
    await nap(0.3);
    let s = await save();
    ok('paid in two parts, the third is too much', s.own.paid === 2000 && s.money === 500 && !s.own.home, JSON.stringify([s.own.paid, s.money]));
    await rich(16100);
    await nap(0.2);
    ok('the rest is asked for', /last 16000/.test(await ev(() => document.querySelector('.b-main')?.innerText ?? '')));
    await press('KeyE');
    await nap(0.6);
    s = await save();
    ok('the house is his', s.own.home && s.money === 100 && s.own.paid === undefined);
    ok('no cellar yet', await ev(() => !__game.missions.life.list.some((a) => a.id === 'cellar')));
    await rich(5000);
    if (!(await startLife('yard', 0))) return;
    await nap(0.8);
    for (let i = 0; i < 3; i++) {
      await press('KeyE');
      await nap(0.3);
      await press('KeyS');
      await nap(0.3);
    }
    s = await save();
    ok('cellar, hens and guest room', s.own.yard?.length === 3 && s.money === 2500, JSON.stringify([s.own.yard, s.money]));
    await shot('own-yard');
    await press('KeyX');
    await nap(0.4);
    // eggs and rent come with playing, not with sleeping
    await lf((L) => {
      L.save.own.due[0] = 599.5;
    });
    await nap(1.5);
    ok('a round brings eggs and rent', await lf((L) => L.save.own.due[1] === 3 && L.save.own.due[2] === 80));
    if (await startLife('myhouse', 0)) {
      await press('KeyQ');
      await until('morning', () => __game.sky.time > 5 && __game.sky.time < 9, 30);
      await press('KeyX');
      await nap(0.5);
      ok('sleep brings none', await lf((L) => L.save.own.due[1] === 3 && L.save.own.due[2] === 80));
    }
    await lf((L) => {
      L.save.own.due = [0, 9, 160];
    });
    const m0 = await money();
    await clockTo(10);
    if (await startLife('yard', 0)) {
      await nap(0.4);
      s = await save();
      ok('collected once', s.money - m0 === 190 && s.bag.egg === 6 && s.own.due[1] === 0, JSON.stringify([s.money - m0, s.bag]));
      await press('KeyX');
      await nap(0.4);
    }
    ok(
      'an egg can be eaten',
      await lf((L) => {
        L.save.energy = 30;
        return L.eat('egg');
      }),
    );
    await nap(6.5);
    ok('and gives strength', (await lf((L) => L.energy)) > 40);
    // potatoes go down in autumn and come up in winter
    await lf((L, g) => {
      const c = L.acts.find((a) => a.info.id === 'cellar').spot;
      L.save.own.cars = [{ id: 'own-1', look: 'zarang', color: 0x1c5a8c, hp: 1, x: 0, y: 0, z: 0, yaw: 0, load: { potato: [16, 1300] } }];
      g.player.teleport(c.x, c.z, 0);
      const x = c.x - Math.sin(c.yaw) * 4,
        z = c.z - Math.cos(c.yaw) * 4;
      L.wheels.bring(L.save.own.cars[0], { x, y: g.world.heightAt(x, z), z, yaw: c.yaw + 1.57 });
    });
    await nap(1);
    if (!(await startLife('cellar', 0))) return;
    await nap(0.6);
    await press('KeyE', 2600);
    await nap(0.3);
    s = await save();
    ok('all bags are down', s.own.store.potato?.[0] === 16 && s.own.store.potato[1] === 1300 && !s.own.cars[0].load.potato, JSON.stringify(s.own.store));
    await shot('own-cellar');
    await press('KeyQ', 700);
    await nap(0.3);
    s = await save();
    const up = s.own.cars[0].load.potato;
    ok('some come up again', up?.[0] > 1 && up[0] + s.own.store.potato[0] === 16 && up[1] + s.own.store.potato[1] === 1300, JSON.stringify([up, s.own.store]));
    const gain = await lf((L) => {
      const M = L.market.constructor,
        o = {},
        P = L.acts.find((a) => a.info.id === 'trade_bazaar').post,
        F = L.acts.find((a) => a.info.id === 'trade_field').post;
      return (
        new M(
          () => o,
          () => 3.5,
        ).bid(P, 'potato') /
        new M(
          () => o,
          () => 2.4,
        ).ask(F, 'potato')
      );
    });
    ok('winter pays at least double', gain > 2, gain.toFixed(2));
    await press('KeyX');
    await nap(0.4);
    return;
  }
  // life-again: a save with a house, a car and other clothes is loaded, then a mission and a new game. Kept short: the clock of a long run does not survive a new page.
  if (id === 'again') {
    await lf((L, g) => {
      L.save.money = 500;
      L.save.own = {
        home: true,
        wear: { suit: 'blue', over: 'black', head: 'bare', scarf: 'check' },
        closet: ['suit:blue', 'over:black'],
        cars: [{ id: 'own-2', look: 'wagon', color: 0x24324a, hp: 1, x: -326, y: g.world.heightAt(-326, -291.5), z: -291.5, yaw: 1.57 }],
      };
      L.store();
    });
    const before = await save();
    await open('', true);
    await ev(() => __game.missions.resume());
    await nap(2.5);
    const at = await ev(() => {
      const p = __game.player.position;
      return [p.x, p.z];
    });
    ok('Continue starts at the house', Math.hypot(at[0] + 327.4, at[1] + 295.1) < 4, at.map((q) => q.toFixed(0)).join());
    ok(
      'same clothes',
      JSON.stringify(await worn()) === JSON.stringify({ suit: 'blue', over: 'black', head: 'bare', scarf: 'check' }),
      JSON.stringify(await worn()),
    );
    const c = await car('own-2');
    ok('the car stands outside', c && Math.hypot(c.x + 326, c.z + 291.5) < 1 && Math.abs(c.y - c.ground) < 0.12, JSON.stringify(c));
    ok('same money', (await money()) === before.money);
    // a mission clears the street; back in free roam the car is there again
    await ev(() => __game.missions.start('kachalu'));
    await until(
      'the mission runs',
      () => __game.missions.active && __game.vehicles.get('own-2') === undefined && __game.missions.run?.mission.id === 'kachalu',
      25,
    );
    ok('no own vehicle in the way of the story', !(await car('own-2')));
    ok('he keeps his clothes in the mission', (await worn()).suit === 'blue');
    await nap(2);
    await ev(() => void __game.missions.leave());
    await until('free roam', () => __bot.step() === 'free', 15);
    await put(-329, -290);
    await nap(1.5);
    ok('the car is back after the mission', !!(await car('own-2')));
    // a new game starts with nothing
    await ev(() => __game.missions.newGame());
    await until('new game', () => __game.missions.active === 'chai', 25);
    await nap(2);
    const s = await save();
    ok('a new game owns nothing', !s.own?.home && !s.own?.cars && s.money === 100 && !(await car('own-2')), JSON.stringify(s.own));
    await until("the story's clothes", () => __game.player.worn.suit === 'beige' && __game.player.worn.over === 'brown', 20);
    return;
  }
  // life-small: seats, pump, viewer, photo mode, doors.
  const left = async (n) => {
    await press('KeyX');
    await nap(0.5);
    ok(n + ': X leaves', await ev(() => !__game.missions.life.cur && __game.player.state === 'foot'));
  };
  const NEW = {
    async small() {
      if (await startLife('seat_river', -0.4)) {
        await nap(1.4);
        await shot('life-seat');
        await left('seat');
      }
      if (await startLife('pump_home', 0.2)) {
        await watchHands();
        await lf((L) => {
          L.save.energy = 40;
        });
        await p.keyboard.down('KeyE');
        await until('water runs', () => (__game.missions.life.cur?.water ?? 0) > 1, 6);
        await shot('life-pump');
        await p.keyboard.up('KeyE');
        await press('KeyQ');
        await nap(1.9);
        ok('a drink helps', (await lf((L) => L.energy)) > 41);
        await hands('pump');
        await left('pump');
      }
      if (await startLife('scope_cliff', 0.2)) {
        await nap(1.3);
        await press('KeyE');
        await nap(0.6);
        ok('the viewer comes closer', await ev(() => __game.camera.fov < 9), String(await ev(() => __game.camera.fov)));
        await left('scope');
      }
      await clockTo(10);
      const t0 = await ev(() => __game.sky.time);
      await press('KeyP');
      await nap(0.8);
      ok('camera up', await ev(() => __game.player.camera.mode === 'photo'));
      await press('KeyX', 2200);
      const t1 = await ev(() => __game.sky.time);
      ok('hours turn', t1 > t0 + 1, `${t0.toFixed(1)} to ${t1.toFixed(1)}`);
      await press('KeyT');
      await press('KeyP');
      await nap(0.4);
      const t2 = await ev(() => __game.sky.time);
      ok('the hour comes back', Math.abs(t2 - t0) < 0.4 && (await ev(() => !__game.sky.frozen)), t2.toFixed(2));
      if (await ev(() => !!__game.world.doors?.length)) {
        await ev(() => {
          const g = __game,
            D = g.world.doors,
            P = g.player;
          let b = 0,
            m = 1e9;
          for (let i = 0; i < D.length; i += 4) {
            const d = Math.hypot(D[i] - 300, D[i + 2] + 60);
            if (d < m) {
              m = d;
              b = i;
            }
          }
          P.teleport(D[b] + Math.sin(D[b + 3]) * 0.9, D[b + 2] + Math.cos(D[b + 3]) * 0.9, D[b + 3] + Math.PI);
        });
        await nap(1.5);
        await when('Knock at the door');
        await nap(1.8);
        await shot('life-knock');
        ok('somebody answers', await ev(() => /voice|nobody answers/i.test(document.querySelector('.b-hud, #ui')?.innerText ?? '')));
      } else log('no doors from the town, knocking not tested');
    },
  };
  // Plays inside the page, frame by frame, with the same keys: a slow machine only makes it slower, not wrong.
  const SEVEN = [
    ['sorting', 70],
    ['loom', 100],
    ['pakhsa', 60],
    ['tyre', 45],
    ['marbles', 0],
    ['parcels', 105],
    ['tour', 160],
  ]; // life-new plays all seven, life-tour one of them
  if (id === 'new' || SEVEN.some((q) => q[0] === id)) {
    await nap(2);
    await ev(() => {
      const g = __game,
        I = g.input,
        L = g.missions.life,
        held = new Set(),
        B = (window.__fast = { id: null, t: 0, bad: 0, n: 0, wait: 0 });
      const hold = (k, on) => {
          if (on === held.has(k)) return;
          on ? held.add(k) : held.delete(k);
          I.sim(k, on);
        },
        tap = (k) => {
          if (B.wait > 0) return;
          I.sim(k, true);
          setTimeout(() => I.sim(k, false), 0);
          B.wait = 4;
        };
      const go = (x, z, r) => {
        const p = g.player.position,
          d = Math.hypot(x - p.x, z - p.z);
        g.player.camera.yaw = Math.atan2(x - p.x, z - p.z);
        hold('KeyW', d > r);
        return d <= r;
      };
      const WAY = [
        [-363, -901],
        [-351, -911],
        [-341, -921],
        [-332, -933],
        [-320, -940],
        [-305, -943],
        [-291, -945],
        [-276, -945],
        [-261, -946],
        [-246, -947],
        [-236, -948],
      ];
      const DO = {
        tour(c) {
          if (c.asking) {
            hold('KeyW', false);
            if (c.wait > 0 || !c.ask) return;
            const w = (c.ask.k + (c.stop === 2 && c.n === 1 ? 1 : 0)) % 3;
            tap(c.sel === w ? 'KeyE' : 'KeyS');
            return;
          }
          const p = g.player.position,
            near = (x, z) => WAY.reduce((b, q, i) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(WAY[b][0] - x, WAY[b][1] - z) ? i : b), 0),
            a = near(p.x, p.z),
            b = near(c.goal.x, c.goal.z),
            q = a === b ? [c.goal.x, c.goal.z] : WAY[a + Math.sign(b - a)];
          go(q[0], q[1], a === b ? 2 : 0.5);
        },
        sorting(c) {
          if (c.mode !== 'look') return;
          const w = B.n ? c.kind : (c.kind + 1) % 3;
          if (c.tray !== w) tap(c.tray < w ? 'KeyD' : 'KeyA');
          else if (B.wait <= 0) {
            tap('KeyE');
            B.n++;
          }
        },
        marbles(c) {
          if (c.mode === 'over') {
            B.over = Math.max(...c.score);
            tap('KeyX');
            return;
          }
          if (c.mode !== 'aim') {
            hold('KeyE', false);
            hold('KeyA', false);
            hold('KeyD', false);
            return;
          }
          const T = c.p
              .slice(1)
              .filter((q) => q.in)
              .map((q) => Math.atan2(q.x, q.z - 0.5))
              .sort((a, b) => Math.abs(a) - Math.abs(b)),
            d = (T[0] ?? 0) - c.ang;
          if (!held.has('KeyE') && Math.abs(d) > 0.02) {
            hold('KeyA', d > 0);
            hold('KeyD', d < 0);
            return;
          }
          hold('KeyA', false);
          hold('KeyD', false);
          hold('KeyE', c.power < 0.75);
        },
        loom(c) {
          if (c.u >= 0 || c.beat >= 0) return;
          if (c.col > 7) tap('KeyE');
          else if (!B.n) {
            if (B.wait <= 0) {
              B.n = 1;
              tap(['KeyA', 'KeyS', 'KeyD'][(c.want + 1) % 3]);
              B.wait = 12;
            }
          } else tap(['KeyA', 'KeyS', 'KeyD'][c.want]);
        },
        pakhsa(c) {
          if (c.mode === 'pick') hold('KeyE', true);
          else if (c.mode === 'lift') {
            if (c.power > (B.n ? 0.76 : 0.2)) {
              hold('KeyE', false);
              B.n = 1;
            }
          } else hold('KeyE', false);
        },
        tyre(c) {
          if (c.mode === 'find') {
            const o = c.off;
            hold('KeyD', o < -0.15 || o > 2);
            hold('KeyA', o > 0.15 && o <= 2);
            if (Math.abs(o) < 0.15) tap('KeyE');
          } else if (c.mode !== 'pump') {
            hold('KeyA', false);
            hold('KeyD', false);
            hold('KeyE', true);
          } else {
            hold('KeyE', false);
            if (c.air > 0.73) tap('KeyQ');
            else tap('KeyE');
          }
        },
        parcels(c) {
          const d = c.to;
          if (!d || c.give > 0) {
            hold('KeyW', false);
            return;
          }
          const p = g.player.position;
          if (B.n !== c.n + 1) {
            B.n = c.n + 1;
            g.player.teleport(d.x + Math.sin(d.yaw) * 6, d.z + Math.cos(d.yaw) * 6, d.yaw + Math.PI);
            return;
          }
          if (go(d.x, d.z, 1.5)) tap('KeyE');
          void p;
        },
      };
      let last = g.time;
      const step = () => {
        requestAnimationFrame(step);
        const c = L.cur,
          dt = g.time - last;
        last = g.time;
        B.wait--;
        if (!B.id) return;
        B.t += dt;
        if (c && c.info.id === B.id) DO[B.id](c);
        else for (const k of [...held]) hold(k, false);
      };
      step();
      window.__letgo = () => {
        for (const k of [...held]) hold(k, false);
      };
    });
    for (const [k, pay] of SEVEN.filter((q) => id === 'new' || q[0] === id)) {
      await clockTo(10);
      await lf((L, g, k) => {
        L.stop();
        const s = L.acts.find((q) => q.info.id === k).spot;
        g.player.teleport(s.x - Math.sin(s.yaw) * 0.2, s.z - Math.cos(s.yaw) * 0.2, s.yaw, s.y);
      }, k);
      await until(
        k + ' is built',
        `(() => { const a = __game.missions.life.acts.find((q) => q.info.id === '${k}'); return a.root && a.people.every((q) => q.rig); })()`,
        60,
      );
      await nap(1.5);
      const m0 = await money();
      await lf((L, g, k) => {
        Object.assign(window.__fast, { id: k, t: 0, n: 0, wait: 30, over: 0 });
        L.start(L.acts.find((q) => q.info.id === k));
      }, k);
      if (k === 'loom' || k === 'tour') {
        await nap(6);
        await shot('fast-' + k);
      }
      const end = now() + 90000;
      let s;
      do {
        await nap(0.5);
        s = await lf((L, g, k) => ({ on: !!L.cur, t: window.__fast.t, n: L.log[k]?.n ?? 0, over: window.__fast.over }), k);
      } while (s.on && s.t < 110 && now() < end);
      await ev(() => {
        window.__fast.id = null;
        window.__letgo();
      });
      const st = s.on
        ? JSON.stringify(
            await lf((L, g) => {
              const c = L.cur;
              return (
                c && {
                  mode: c.mode,
                  n: c.n,
                  stop: c.stop,
                  row: c.row,
                  col: c.col,
                  score: c.score,
                  air: c.air,
                  off: c.off,
                  p: g.player.position.toArray().map((q) => +q.toFixed(1)),
                }
              );
            }),
          )
        : '';
      ok(k + ': played to the end', !s.on && s.n === 1, `${s.t.toFixed(0)} s of play ${st}`);
      const m = (await money()) - m0;
      ok(k + ': pay', k === 'pakhsa' ? m >= pay : m === pay, String(m));
      await lf((L) => L.stop());
      await nap(0.4);
      ok(k + ': free to walk', await ev(() => __game.player.state === 'foot' && __game.ui.blocking === false));
      if (k === 'marbles') ok('marbles: to four', s.over >= 4, String(s.over));
      const DAY = { sorting: 1, loom: 1, tyre: 3 }[k];
      if (DAY) {
        // the work of a day ends, and comes back after a night
        const more = await lf(
          (L, g, q) => {
            const a = L.acts.find((e) => e.info.id === q.k);
            let n = 1;
            while (a.can() && n < 9) {
              a.finish ? a.finish() : (a.closed = true);
              n++;
            }
            return { n, shut: a.closed && !a.can(), why: a.why() };
          },
          { k, DAY },
        );
        ok(`${k}: ${DAY} a day`, more.n === DAY && more.shut && /tomorrow/.test(more.why ?? ''), JSON.stringify(more));
        await clockTo(23);
        await clockTo(10);
        await until(`${k}: again the next day`, `__game.missions.life.acts.find((q) => q.info.id === '${k}').can()`, 20);
      }
    }
    return;
  }
  if (NEW[id]) {
    await nap(2);
    for (const k of [id]) {
      log('--', k);
      try {
        await clockTo(10);
        await NEW[k]();
      } catch (e) {
        ok(k + ' script', false, e.message.slice(0, 300));
        await press('KeyX');
        await nap(0.5);
      }
    }
    return;
  }
  if (id === 'food') {
    for (const [a, buy] of [
      ['fruit', 'apricot'],
      ['bolani', 'bolani'],
    ]) {
      if (!(await startLife(a))) return;
      await nap(1.3);
      await shot(`life-${a}`);
      if (a === 'fruit')
        for (let i = 0; i < 3; i++) {
          // every ware can be seen when it is chosen: on the screen, left of the price list, and not behind him
          const v = await lf((L) => {
            const c = L.cur,
              g = __game,
              q = c.place(c.list[c.sel].id),
              w = c.w(q.x, q.y, q.z),
              C = g.camera.position,
              h = g.player.position,
              dx = w.x - C.x,
              dz = w.z - C.z,
              off = Math.abs((h.x - C.x) * dz - (h.z - C.z) * dx) / Math.hypot(dx, dz),
              n = w.clone().project(g.camera);
            return { id: c.list[c.sel].id, x: n.x, y: n.y, off };
          });
          ok(
            `fruit: ${v.id} in sight`,
            Math.abs(v.y) < 0.95 && v.x > -0.8 && v.x < 0.45 && v.off > 0.3,
            `at ${v.x.toFixed(2)} ${v.y.toFixed(2)}, ${v.off.toFixed(2)} m beside him`,
          );
          await press('KeyS');
          await nap(1.3);
        }
      await watchHands();
      const m0 = await money(),
        p0 = +/(\d+)\s*$/m.exec((await panel()).split('\n').find((l) => /^\d+$/.test(l.trim())) ?? '')?.[1];
      await press('KeyQ');
      await nap(0.8);
      await press('KeyQ');
      await nap(0.8);
      const ask = await lf((L) => L.cur.list[L.cur.sel].ask);
      ok(a + ': price came down', ask < p0, `${p0} to ${ask}`);
      await press('KeyE');
      await nap(1.25);
      await shot(`life-${a}-hand`);
      await until(a + ' bought', `__game.missions.life.bag['${buy}'] === 1`, 5);
      ok(a + ': paid', (await money()) === m0 - ask);
      await hands(a);
      await press('KeyX');
      await nap(0.5);
      ok(a + ': X leaves', await ev(() => !__game.missions.life.cur && __game.player.state === 'foot'));
    }
    await lf((L) => {
      L.save.energy = 40;
    });
    await press('KeyB');
    await nap(0.5);
    await shot('life-bag');
    ok('bag shows food', /Potato bolani/.test(await ev(() => document.querySelector('.b-book')?.innerText ?? '')));
    await p.click('.b-book [data-id=bolani]');
    await nap(0.95);
    await ev(() => {
      const c = __game.player.camera;
      c.yaw = __game.player.yaw + 2.6;
    });
    await nap(1.7);
    await shot('life-eating');
    await until('eaten', () => !__game.missions.life.eating, 14);
    ok('energy went up', (await lf((L) => L.energy)) > 60);
    await press('KeyJ');
    await nap(0.5);
    await shot('life-journal');
    await press('KeyJ');
    await nap(0.3);
    if (await startLife('tea', 0)) {
      await nap(1.5);
      await press('KeyE');
      await nap(1.45);
      await shot('life-tea');
      await nap(1.6);
      ok('tea gives energy', (await lf((L) => L.energy)) > 70);
      await press('KeyX');
      await nap(0.6);
    }
  }
  if (id === 'football') {
    if (!(await startLife('football', 0))) return;
    await nap(1);
    const m0 = await money();
    await shot('life-football-start');
    await ev(() => {
      let m = 0;
      window.__peak = () => m;
      const t = setInterval(() => {
        const c = __game.missions.life.cur;
        if (!c?.bv) return clearInterval(t);
        m = Math.max(m, Math.hypot(c.bv.x, c.bv.z));
      }, 30);
    });
    let shotAt = 0,
      best = [0, 0],
      seenKick = false;
    const end = now() + 46000;
    let held = {};
    const key = async (k, on) => {
      if (!!held[k] !== on) {
        held[k] = on;
        await (on ? p.keyboard.down(k) : p.keyboard.up(k));
      }
    };
    let far = 0;
    // Runs to the ball, dribbles at the goal and shoots, with W, Shift and E only; the mouse turns the view.
    while (now() < end) {
      const s = await lf((L, g) => {
        const c = L.cur;
        if (!c) return null;
        const S = c.spot,
          P = c.me.pos,
          own = c.owner === c.me,
          t = own ? { x: S.x - 29, z: S.z + (c.men[2].pos.z > S.z ? -2.6 : 2.6) } : { x: c.bp.x + c.bv.x * 0.2, z: c.bp.z + c.bv.z * 0.2 };
        /* the pitch lies at an angle: its own frame is turned by S.yaw + 90 degrees */ g.player.camera.yaw =
          Math.atan2(t.x - P.x, t.z - P.z) + S.yaw + Math.PI / 2;
        return {
          score: c.score,
          own,
          d: P.x - S.x + 27,
          wait: c.wait,
          over: c.over,
          bh: c.bp.y - c.y,
          bs: Math.hypot(c.bv.x, c.bv.z),
          kick: c.me.kick?.t ?? 0,
          near: Math.hypot(P.x - c.bp.x, P.z - c.bp.z),
        };
      });
      if (!s) break;
      best = s.score;
      far = Math.max(far, s.bs);
      if (best[0] >= 1) break;
      await key('KeyW', s.wait <= 0 && !(s.near < 0.4 && !s.own));
      await key('ShiftLeft', !s.own);
      if (s.own && s.d < 15 && now() - shotAt > 1500) {
        shotAt = now();
        await press('KeyE', 420);
        await nap(0.12);
        if (!seenKick) {
          await key('KeyW', false);
          await key('ShiftLeft', false);
          seenKick = true;
          await shot('life-football-kick');
        }
      }
      await nap(0.05);
    }
    for (const k of Object.keys(held)) await key(k, false);
    await shot('life-football-play');
    far = Math.max(far, await ev(() => window.__peak()));
    ok('a goal was scored', best[0] >= 1, best.join(' to '));
    ok('ball is struck', far > 8, far.toFixed(1) + ' m/s');
    await press('KeyQ');
    await nap(0.6);
    await press('KeyX');
    await nap(0.5);
    ok('X leaves', await ev(() => !__game.missions.life.cur && __game.player.state === 'foot'));
    ok('friends at the pitch', (await lf((L) => L.friends['The boys at the pitch'])) === 1);
    ok('no money for play', (await money()) === m0);
  }
  if (id === 'donkey') {
    if (!(await startLife('donkey', 0))) return;
    const D = (f, a) => lf(`(L, g, a) => { const c = L.acts.find((q) => q.info.id === 'donkey'); return (${f})(c, g, a); }`, a);
    const m0 = await money();
    // Walks to a point with W, turning the view the way a mouse would.
    const go = async (f, stop, sec = 14, run = false) => {
      const end = now() + sec * 1000;
      await p.keyboard.down('KeyW');
      if (run) await p.keyboard.down('ShiftLeft');
      let d = 99;
      while (now() < end) {
        d = await D(`(c, g) => { const t = (${f})(c, g), P = g.player.position; return window.__head(t.x, t.z); }`);
        if (d < stop) break;
        await nap(0.05);
      }
      await p.keyboard.up('KeyW');
      if (run) await p.keyboard.up('ShiftLeft');
      await nap(0.3);
      return d;
    };
    await press('KeyR');
    for (const i of [0, 1]) {
      await go(`(c) => c.loads[${i}].o.position`, 1.1);
      await press('KeyE');
      ok(`sack ${i + 1} lifted`, await soon(() => D(`(c) => c.loads[${i}].at === 'hand'`)));
      await nap(0.4);
      if (!i) {
        await shot('life-donkey-carry');
        await behind('life-donkey');
      }
      await go('(c) => c.pos', 1.25);
      await press('KeyE');
      await nap(0.45);
      if (i) await shot('life-donkey-load');
      ok(`sack ${i + 1} on the donkey`, await soon(() => D(`(c) => c.loads[${i}].at === 'back'`)));
      await nap(0.8);
    }
    await go('(c) => c.drop', 5, 7);
    await nap(0.2);
    await ev(() => {
      const c = __game.player.camera;
      c.yaw += 2.4;
    });
    await nap(0.7);
    await shot('life-donkey-lead');
    ok('the donkey follows', await D('(c, g) => c.pos.distanceTo(g.player.position) < 6'));
    // The middle of the way is skipped to keep the run short.
    await D(
      '(c, g) => { const a = c.drop, h = c.spot, l = Math.hypot(h.x - a.x, h.z - a.z), x = a.x + (h.x - a.x) / l * 14, z = a.z + (h.z - a.z) / l * 14; g.player.teleport(x, z); c.pos.set(x + (h.x - a.x) / l * 2, g.world.heightAt(x, z), z + (h.z - a.z) / l * 2); c.trail = []; }',
    );
    await nap(0.6);
    await go('(c) => c.drop', 1.2, 14);
    await nap(1);
    for (const i of [0, 1]) {
      await go('(c) => c.pos', 1.3);
      await when('Take a sack down');
      await soon(() => D('(c) => c.loads.some((q) => q.at === "hand")'));
      await nap(0.3);
      await go('(c) => c.drop', 1.5);
      await when('Put the sack down');
      await soon(() => D('(c) => !c.loads.some((q) => q.at === "hand")'));
      await nap(0.8);
    }
    ok('paid for two sacks', await soon(async () => (await money()) === m0 + 90), String((await money()) - m0));
    await shot('life-donkey-drop');
    await go('(c) => c.pos', 1.2);
    await when('Ride');
    ok('riding', await soon(() => D('(c, g) => c.ride && !!g.player.mount')));
    await go('(c) => c.spot', 5, 5, true);
    await ev(() => {
      const c = __game.player.camera;
      c.yaw = __game.player.yaw + 2.5;
    });
    await nap(0.8);
    await shot('life-donkey-ride');
    await ev(() => {
      const c = __game.player.camera;
      c.yaw = __game.player.yaw - 1.4;
    });
    await nap(0.8);
    await shot('life-donkey-ride-2');
    await press('KeyX');
    await nap(0.5);
    ok('X stops', await ev(() => !__game.missions.life.cur && !__game.player.mount && __game.player.state === 'foot'));
  }
  // Walks to a point with W, turning the view the way a mouse would.
  const goTo = async (f, stop, sec = 12) => {
    const end = now() + sec * 1000;
    await p.keyboard.down('KeyW');
    let d = 99;
    while (now() < end) {
      d = await lf(`(L, g) => { const c = L.cur, t = (${f})(c, g), P = g.player.position; return window.__head(t.x, t.z); }`);
      if (d < stop) break;
      await nap(0.05);
    }
    await p.keyboard.up('KeyW');
    await nap(0.25);
    return d;
  };
  if (id === 'porter' || id === 'minivan') {
    if (id === 'minivan') await clockTo(5);
    if (!(await startLife(id, 0))) return;
    const n = await lf((L) => L.cur.items.length),
      m0 = await money();
    ok('goods are there', n >= 4, String(n));
    const want = id === 'porter' ? 3 : 4;
    for (let i = 0; i < want; i++) {
      await goTo('(c) => c.items.find((q) => q.at === "pile").o.position', 1.05);
      await press('KeyE');
      await soon(() => lf((L) => L.cur?.items.some((q) => q.at === 'hand')));
      await nap(0.3);
      if (i === 1) {
        await ev(() => {
          __game.player.camera.yaw += 2.2;
        });
        await nap(0.4);
        await shot(`life-${id}-carry`);
        if (id === 'porter') await behind('life-porter');
      }
      await goTo('(c) => c.items.find((q) => q.at === "hand")?.slot ?? c.spot', id === 'porter' ? 1.1 : 1.3);
      await press('KeyE');
      await nap(0.55);
      if (i === 1) await shot(`life-${id}-put`);
      await soon(() => lf((L) => !L.cur?.items.some((q) => q.at === 'hand')));
      await nap(0.8);
    }
    ok('paid for each', (await money()) - m0 === want * (id === 'porter' ? 15 : 20), String((await money()) - m0));
    if (id === 'porter') {
      await press('KeyX');
      await nap(0.4);
    } else {
      await nap(5);
      await shot('life-minivan-board');
      await nap(6);
      await shot('life-minivan-leave');
      ok(
        'the van drives off',
        await lf((L) => {
          const a = L.acts.find((q) => q.info.id === 'minivan');
          return Math.abs(a.van?.speed ?? 0) > 1;
        }),
      );
    }
    ok('it stops', await ev(() => !__game.missions.life.cur && __game.player.state === 'foot'));
  }
  if (id === 'quiet') {
    await clockTo(14);
    await lf((L) => {
      L.save.energy = 30;
    });
    await press('KeyZ');
    await nap(1.2);
    ok('Z sits down', await lf((L) => L.cur?.info.id === 'sit'));
    await shot('life-sit');
    await press('KeyE');
    await nap(4.2);
    ok('an hour goes by', await ev(() => __game.sky.time > 14.9 && __game.sky.time < 15.6), String(await ev(() => __game.sky.time)));
    ok('rest gives energy', (await lf((L) => L.energy)) > 38);
    await press('KeyX');
    await nap(0.4);
    await clockTo(19.4);
    if (await startLife('dambura', 0)) {
      await nap(1.5);
      await press('KeyE');
      await nap(0.7);
      await shot('life-dambura');
      await press('KeyX');
      await nap(0.4);
    }
    if (await startLife('guest', 0)) {
      await nap(1);
      await press('KeyQ');
      await nap(1.5);
      await shot('life-sleep');
      await until('morning', () => __game.sky.time > 6.9 && __game.sky.time < 7.5, 18);
      await press('KeyX');
      await nap(0.4);
    }
  }
  // life-rooms: through the door of a house, the family at home, a glass of tea on the cushions; then the tea house.
  if (id === 'rooms') {
    const H = 'walk2_-20_1512',
      inn = () =>
        ev(() => {
          const g = __game,
            R = g.world.roomSound,
            I = g.npcs.ambient.indoors,
            c = g.camera.position;
          return {
            kind: R.kind,
            w: R.w,
            door: R.door,
            fire: !!R.fire,
            people: R.people,
            n: I.n,
            cam: Math.hypot(c.x - g.player.position.x, c.z - g.player.position.z),
          };
        });
    await clockTo(19);
    await ev((n) => {
      const g = __game,
        a = g.world.anchors.get(n),
        y = a.yaw + Math.PI;
      g.player.teleport(a.x + Math.sin(a.yaw) * 3, a.z + Math.cos(a.yaw) * 3, y);
      g.player.camera.yaw = y;
    }, H);
    await nap(4);
    ok('the family is at home', (await inn()).n >= 2, JSON.stringify(await inn()));
    await shot('life-rooms-door');
    let open = 0,
      frames = 0;
    await p.keyboard.down('KeyW');
    for (let i = 0; i < 26 && (await inn()).kind !== 'home'; i++) {
      await nap(0.15);
      open = Math.max(
        open,
        await ev((n) => {
          const a = __game.world.anchors.get(n);
          return __game.world.leaves.far(a.x, a.z);
        }, H),
      );
      frames++;
    }
    await nap(0.4);
    await p.keyboard.up('KeyW');
    let q = await inn();
    ok('the door swings open', open > 0.9, open.toFixed(2));
    ok('he is inside', q.kind === 'home', JSON.stringify(q));
    await nap(2.5);
    q = await inn();
    ok('the view stays in the room', q.cam < 3.2, q.cam.toFixed(2));
    await shot('life-rooms-in');
    if (await startLife('cushion_' + H, 0)) {
      await nap(1.2);
      await lf((L) => {
        L.save.energy = 40;
      });
      await press('KeyE');
      await nap(3.4);
      await shot('life-rooms-tea');
      ok('tea gives energy', (await lf((L) => L.energy)) > 42);
      await press('KeyX');
      await nap(0.6);
      ok('he gets up', await ev(() => !__game.missions.life.cur && __game.player.state === 'foot'));
      const y = await ev(() => {
        const P = __game.player.position;
        return P.y - __game.world.roomSound.dy + 1.1;
      });
      ok('he stands on the floor', Math.abs(y) < 0.3, y.toFixed(2));
    }
    await clockTo(12.4);
    await ev(() => {
      const g = __game,
        a = g.world.anchors.get('teahouse2_seat');
      g.player.teleport(a.x + Math.sin(a.yaw) * 2.6, a.z + Math.cos(a.yaw) * 2.6, a.yaw + 2.6);
      g.player.camera.yaw = a.yaw + 2.6;
    });
    await nap(4);
    q = await inn();
    ok('guests in the tea house at noon', q.kind === 'teahouse' && q.people >= 5 && q.fire, JSON.stringify(q));
    await shot('life-rooms-teahouse');
    await clockTo(23);
    await nap(2.5);
    q = await inn();
    ok('nobody there at night', q.n === 0, JSON.stringify(q));
    // the rooms behind the shops: in by the street door of a carpet shop, then through the curtain of every other one
    const backs = await ev(() => [...__game.world.anchors.keys()].filter((n) => n.startsWith('back_'))),
      into = async (n, from, t) => {
        await ev(
          ([n, from]) => {
            const g = __game,
              a = g.world.anchors.get(n),
              y = a.yaw + Math.PI;
            g.player.teleport(a.x + Math.sin(a.yaw) * from, a.z + Math.cos(a.yaw) * from, y);
            g.player.camera.yaw = y;
          },
          [n, from],
        );
        await nap(0.5);
        await p.keyboard.down('KeyW');
        await nap(t);
        await p.keyboard.up('KeyW');
        return ev((n) => {
          const g = __game,
            a = g.world.anchors.get(n),
            P = g.player.position,
            R = g.world.roomSound;
          return R.kind === 'shop' && (P.x - a.x) * Math.sin(a.yaw) + (P.z - a.z) * Math.cos(a.yaw) < 0.6 && Math.abs(P.y - a.y) < 0.3;
        }, n);
      };
    await clockTo(10);
    const L0 = backs.find((n) => n.includes('loom'));
    ok('there are rooms behind shops', backs.length >= 10, String(backs.length));
    ok('from the street to the looms', await into(L0, 6.4, 3.4));
    await nap(2.5);
    q = await inn();
    ok('weavers at work', q.people >= 2, JSON.stringify(q));
    ok('the view stays in the room there', q.cam < 3.4, q.cam.toFixed(2));
    await shot('life-rooms-loom');
    const no = [];
    for (const n of backs) if (!(await into(n, 2.8, 2.3 /* he sets off slowly */))) no.push(n);
    ok('every curtain leads into a room', !no.length, no.join(' '));
    const homes = await ev(() => [...__game.world.anchors.keys()].filter((n) => /^walk\d_-?\d+_-?\d+$/.test(n))),
      shut = [];
    for (const n of homes) {
      let k = '';
      for (let i = 0; i < 2 && k !== 'home'; i++) {
        await into(n, 1.2, 2 + i);
        k = (await inn()).kind;
      }
      if (k !== 'home') shut.push(n);
    }
    ok('every home can be entered', homes.length >= 18 && !shut.length, `${homes.length} ${shut.join(' ')}`);
  }
  if (id === 'views') {
    await lf((L, g) => {
      const a = g.world.anchor('viewpoint_town', 0, 116),
        j = g.world.j.cliff,
        t = { x: (j.big.x + j.small.x) / 2, z: (j.big.z + j.small.z) / 2 },
        y = Math.atan2(t.x - a.x, t.z - a.z);
      g.player.teleport(a.x, a.z, y);
      g.player.camera.yaw = y;
      g.player.camera.pitch = 0.02;
    });
    await nap(3);
    const m0 = await money();
    await press('KeyP');
    await nap(0.8);
    await shot('life-view');
    await p.mouse.move(800, 450);
    await p.mouse.down();
    await nap(0.1);
    await p.mouse.up();
    await nap(0.7);
    ok('the picture counts', (await lf((L) => L.save.views?.join())) === 'town', String(await lf((L) => L.save.views?.join())));
    ok('paid for it', (await money()) === m0 + 40);
    await press('KeyP');
    await nap(0.4);
    await press('KeyJ');
    await nap(0.5);
    await shot('life-journal-2');
    await press('KeyJ');
    await nap(0.3);
    await press('KeyM');
    await nap(0.7);
    await shot('life-map');
    await press('KeyM');
  }
  // life-folk: noon and closing time in the bazaar. life-folk-home: house doors, the morning, the same man again. life-folk-deeds: a dropped load, a grudge, what the save keeps, the farmer's day.
  if (/^folk/.test(id)) {
    const D = (f, a) => ev(`(${f})(__game.npcs.ambient, __game, ${JSON.stringify(a ?? null)})`),
      look = (x, z, tx, tz) =>
        ev(
          ([x, z, tx, tz]) => {
            const y = Math.atan2(tx - x, tz - z);
            __game.player.teleport(x, z, y);
            __game.player.camera.yaw = y;
            __game.player.camera.pitch = 0.02;
          },
          [x, z, tx, tz],
        ),
      wait = async (f, s, a) => {
        const e = now() + s * 1000;
        while (now() < e) {
          const v = await D(f, a);
          if (v) return v;
          await nap(0.25);
        }
        return null;
      };
    const before = async (i, z = 6.5, side = 2) => {
      const q = await D(
        '(a, g, [i, z, s]) => { const F = a.folk.fronts, f = F.list[i]; return [...F.at(f.u, f.u.w / 2 + s, z), ...F.at(f.u, f.u.w / 2, 0)]; }',
        [i, z, side],
      );
      await look(...q);
    };
    const pick = await D(
      '(a, g) => { const F = a.folk.fronts; return F.list.filter((f) => f.way !== null && f.goods.length && f.u.x > 60 && f.u.x < 900 && f.hours[1] < 19.5 && !a.kept(...F.at(f.u, f.u.w / 2, 0.6)) && !a.solid(...F.at(f.u, f.way, 1.72))).sort((p, q) => Math.abs(p.u.x - 330) - Math.abs(q.u.x - 330))[0]?.i; }',
    );
    const T = await D('(a, g, i) => { const f = a.folk.fronts.list[i]; return { trade: f.u.trade, hours: f.hours, way: f.way, goods: f.goods }; }', pick);
    log('shop', pick, JSON.stringify(T));
    const there = (i) =>
      D(
        '(a, g, i) => { const f = a.folk.fronts.list[i]; if (!a.taken(1e5 + i)) a.folk.put(f); return a.day.name(a.folk.keeperAt(f).p, a.folk.keeperAt(f)); }',
        i,
      );
    await D('(a) => { a.folk.week.hold = 0; }');
    await ev(() => {
      __game.sky.setWeather?.('clear', 0);
    });
    if (id === 'folk') {
      await clockTo(12.3);
      await look(330, -236, 380, -240);
      await nap(5);
      const noon = await D(
        '(a) => ({ keepers: a.souls.filter((s) => s.job === "shop" && s.b >= 1e5).length, shut: a.folk.fronts.list.filter((f) => f.k > 0).length, all: a.folk.fronts.list.length, way: a.folk.fronts.list.filter((f) => f.way !== null).length })',
      );
      log('noon', JSON.stringify(noon));
      ok('keepers in their shops at noon', noon.keepers > 2);
      ok('most shops open at noon', noon.shut < noon.all * 0.1);
      await shot('folk-noon');
      const meal = await wait('(a) => a.folk.meals.list[0] && a.folk.meals.list[0].who.size > 1 && a.folk.meals.list[0].o.position.toArray()', 25);
      ok('people eat together at noon', !!meal);
      if (meal) {
        await look(meal[0] + 2.6, meal[2] + 2.6, meal[0], meal[2]);
        await nap(3);
        await shot('folk-meal');
      }
      await clockTo(T.hours[1] - 0.12);
      await before(pick);
      await nap(1);
      const name = await there(pick);
      log('keeper', name);
      await nap(1);
      await shot('folk-open');
      await D('(a) => { a.folk.cool = 0; a.folk.need = null; }');
      /* a keeper asks for 16 seconds only: be there as soon as the first one calls, it may be the neighbour, before the picked shop closes */ const stuck =
        await wait('(a) => a.folk.need?.label', 60);
      await shot('folk-closing');
      ok('it jams and he asks', String(stuck?.[0] ?? '') === 'Help with the shutter', stuck);
      if (stuck) {
        /* it may be the neighbour's that jams */ const who = await D('(a) => a.folk.front(a.folk.need.s).i');
        await D(
          '(a, g, i) => { const f = a.folk.fronts.list[i], s = a.folk.need.at(), [x, z] = a.folk.fronts.at(f.u, f.way ?? f.u.w / 2, 2.2); const y = Math.atan2(s.x - x, s.z - z); g.player.teleport(x, z, y); g.player.camera.yaw = y; }',
          who,
        );
        await nap(0.5);
        log(
          'he asks',
          JSON.stringify(
            await D(
              '(a, g) => a.folk.need && { shop: a.folk.front(a.folk.need.s).i, left: a.folk.need.t, away: a.folk.need.at().distanceTo(g.player.position) }',
            ),
          ),
        );
        await press('KeyE');
        await nap(0.6);
        await shot('folk-help');
        ok(
          'help is remembered',
          await wait('(a, g, i) => { const k = a.folk.key(a.folk.fronts.list[i]); return a.day.mem[k] >= 2 && a.day.deeds[k] === "lift"; }', 8, who),
        );
        await before(pick);
      }
      ok('the shutter comes down', await wait('(a, g, i) => a.folk.fronts.list[i].k > 0.3', 60, pick));
      ok('shut and covered', await wait('(a, g, i) => { const f = a.folk.fronts.list[i]; return f.k === 1 && f.c === 1; }', 25, pick));
      await nap(0.4);
      await shot('folk-shut');
      ok('he leaves for home', await wait('(a, g, i) => !a.taken(1e5 + i) && !a.folk.fronts.list[i].held', 8, pick));
      await nap(2);
      await shot('folk-leaves');
      ok(
        'nobody walks through the shutter',
        await D(
          '(a, g, i) => { const f = a.folk.fronts.list[i], [x, z] = a.folk.fronts.at(f.u, f.way, 1.6), [X, Z] = a.folk.fronts.at(f.u, f.way, -1); const o = g.player.position.clone().set(x, f.u.fy + 1, z), d = o.clone().set(X - x, 0, Z - z).normalize(), h = g.physics.raycast(o, d, 2.6); return !!h && h.dist < 1.8; }',
          pick,
        ),
      );
      {
        // a shallow shop: its keeper stays inside, and the hero still reaches the shutter
        const low = await D(
          '(a, g) => { const F = a.folk.fronts, P = g.player.position, f = F.list.filter((f) => f.way === null && f.k === 0 && !f.held && F.open(f, 17) && !a.kept(...F.at(f.u, f.u.w / 2, 0.6)) && !a.solid(...F.at(f.u, f.u.w / 2, 2.2))).sort((p, q) => Math.hypot(p.u.x - P.x, p.u.z - P.z) - Math.hypot(q.u.x - P.x, q.u.z - P.z))[0]; return f && f.i; }',
        );
        await clockTo(17);
        await before(low, 6, 1);
        await nap(1);
        await there(low);
        await D('(a, g, i) => { a.folk.need = null; a.folk.cool = 0; const f = a.folk.fronts.list[i]; a.folk.close(a.folk.keeperAt(f), f); }', low);
        ok('a shallow shop jams too', await wait('(a, g, i) => a.folk.need && a.folk.front(a.folk.need.s).i === i', 12, low));
        await before(low, 2.2, 0);
        await nap(0.5);
        await press('KeyE');
        ok('he can be helped from the street', await wait('(a, g, i) => a.day.deeds[a.folk.key(a.folk.fronts.list[i])] === "lift"', 8, low));
      }
      await clockTo(22.5);
      await look(330, -236, 380, -240);
      await nap(3);
      const night = await D('(a) => ({ shut: a.folk.fronts.list.filter((f) => f.k === 1).length, all: a.folk.fronts.list.length })');
      log('night', JSON.stringify(night));
      ok('the bazaar is shut at night', night.shut > night.all * 0.95);
      await shot('folk-night');
    }
    if (id === 'folk-home') {
      await clockTo(18.9);
      const lane = await D(
        '(a, g) => { const w = g.world, D = w.doors; let b = null; for (let i = 0; i < D.length / 4 && !b; i += 7) { const q = a.folk.doors.test(i); if (q && w.urbanAt(q.x, q.z) > 0.3) b = [q.x + Math.sin(q.yaw + 0.5) * 9, q.z + Math.cos(q.yaw + 0.5) * 9, q.x, q.z, i]; } return b; }',
      );
      ok('a house door by a road', !!lane);
      if (lane) {
        await look(...lane);
        await nap(6);
        const go = await D(
          '(a, g, i) => { const q = a.folk.doors.list.find((d) => d.i === i); if (!q) return "no door"; q.busy = 0; const x = q.x + Math.sin(q.yaw) * 5, z = q.z + Math.cos(q.yaw) * 5, s = a.add("walk", "man_b", x, z, 0, {}); window.__home = s; return a.folk.doors.send(s, 0, 12) || "not sent"; }',
          lane[4],
        );
        log('sent', go);
        const way = await wait('(a) => a.folk.doors.ways.some((w) => w.k > 0.6)', 25);
        ok('the door opens for him', !!way);
        await shot('folk-door');
        ok('he is at home', await wait('() => window.__home.p.gone', 12));
        const out = await D(
          '(a, g, i) => { const q = a.folk.doors.list.find((d) => d.i === i); q.busy = 0; const s = a.folk.doors.exit(q, "man_a"); window.__out = s; window.__from = [q.x, q.z]; return !!s; }',
          lane[4],
        );
        await nap(2.2);
        await shot('folk-door-out');
        ok(
          'somebody comes out',
          out &&
            (await wait(
              '() => { const p = __out.p; return !p.gone && !__out.steps && Math.hypot(p.position.x - __from[0], p.position.z - __from[1]) > 0.9; }',
              12,
            )),
        );
      }
      await clockTo(13);
      await before(pick, 8, 3);
      await nap(1);
      const name = await there(pick);
      await clockTo(T.hours[0] - 0.45);
      await before(pick, 8, 3);
      await D('(a) => { a.folk.cool = 999; }');
      await nap(1.2);
      ok('after a long sleep the shop is shut and empty', await D('(a, g, i) => a.folk.fronts.list[i].k === 1 && !a.taken(1e5 + i)', pick));
      ok('he comes in the morning', await wait('(a, g, i) => a.taken(1e5 + i)', 60, pick));
      ok('the shutter goes up', await wait('(a, g, i) => a.folk.fronts.list[i].k < 0.5', 110, pick));
      await shot('folk-opening');
      ok(
        'he is in his shop',
        await wait('(a, g, i) => { const f = a.folk.fronts.list[i], s = a.folk.keeperAt(f); return f.k === 0 && s && s.job === "shop"; }', 30, pick),
      );
      ok('the same man', (await there(pick)) === name, await there(pick));
      await shot('folk-opened');
    }
    if (id === 'folk-stalls') {
      // the men at the carts: there by day, home at night with cart and umbrella; and no invisible door leaves beside a shut shop
      await clockTo(15);
      const st = await D(
        '(a, g) => { const S = a.folk.stalls, q = S.list.filter((q) => q.trade === "fruit seller" && q.x > 60 && q.x < 900 && q.z < -225 /* beside the main road, where every cart is solid */ && !a.kept(q.x, q.z)).sort((p, q) => Math.abs(p.x - 300) - Math.abs(q.x - 300))[0]; return { no: q.no, x: q.x, z: q.z, hours: q.hours, at: S.at(q, 2, 7), back: S.at(q, 0, 30) }; }',
      );
      log('stall', JSON.stringify(st));
      await look(...st.at, st.x, st.z);
      await nap(3);
      ok('a cart is solid', await D('(a, g, [x, z]) => a.solid(x, z)', [st.x, st.z]));
      const sell = () =>
        D(
          '(a, g, no) => { const q = a.folk.stalls.list[no - 1]; if (!a.taken(2e5 + no)) a.folk.seller(q.x, q.z, () => true); const s = a.souls.find((s) => s.stall === q); return s ? a.day.name(s.p, s) : null; }',
          st.no,
        );
      const name = await sell();
      log('seller', name);
      ok('a seller stands at his cart', /, fruit seller$/.test(name ?? ''));
      await nap(1);
      await shot('folk-stall-day');
      const leaf = await D(
        '(a, g) => { const F = a.folk.fronts; for (const f of F.list) { if (Math.hypot(f.u.x - g.player.position.x, f.u.z - g.player.position.z) > 60 || f.goods.some((b) => b[0] < 0.4)) continue; const [x, z] = F.at(f.u, 0.23, 0.5); if (g.physics.groundY(x, f.u.fy + 2, z, 1) !== null) return [f.i, x, z]; } return null; }',
      );
      ok('an open door leaf is solid', !!leaf);
      await clockTo(st.hours[1] - 0.05);
      await look(...st.at, st.x, st.z);
      await nap(1.5);
      await sell();
      ok('he packs up in the evening', await wait('(a, g, no) => !a.taken(2e5 + no)', 40, st.no));
      ok('the cart does not vanish before his eyes', await D('(a, g, no) => !a.folk.stalls.list[no - 1].gone', st.no));
      await nap(1);
      await shot('folk-stall-leaves');
      await look(...st.at, ...st.back);
      await nap(1.5);
      ok('it is gone when he looks again', await D('(a, g, no) => a.folk.stalls.list[no - 1].gone', st.no));
      await look(...st.at, st.x, st.z);
      await nap(1);
      ok('and nothing solid is left', await D('(a, g, [x, z]) => !a.solid(x, z)', [st.x, st.z]));
      await shot('folk-stall-gone');
      await clockTo(22.5);
      await nap(1.5);
      if (leaf)
        ok(
          'no invisible leaf beside a shut shop',
          await D('(a, g, [i, x, z]) => a.folk.fronts.list[i].k === 1 && g.physics.groundY(x, a.folk.fronts.list[i].u.fy + 2, z, 1) === null', leaf),
        );
      await shot('folk-stall-night');
      await clockTo(9.5);
      await nap(1.5);
      ok('in the morning it is back', await D('(a, g, q) => !a.folk.stalls.list[q.no - 1].gone && a.solid(q.x, q.z)', st));
      if (leaf) ok('and so is the leaf', await D('(a, g, [i, x, z]) => g.physics.groundY(x, a.folk.fronts.list[i].u.fy + 2, z, 1) !== null', leaf));
      ok('the same man again', (await sell()) === name, await sell());
      await clockTo(22);
      await nap(1);
      await ev(() => {
        __game.missions.start('kachalu');
      });
      await nap(4);
      ok('in a mission every stall is there', await D('(a) => a.folk.stalls.list.every((q) => !q.gone)'));
      await ev(() => {
        void __game.missions.leave();
      });
      await nap(4);
    }
    if (id === 'folk-guests') {
      // from the street to a cushion and back, the baker's way home, bread for a buyer
      await ev(() => {
        const g = __game,
          u = g.npcs.ambient.guests;
        g.npcs.ambient.folk.week.hold = 0;
        g.sky.setWeather('clear', 0);
        u.t = 1e9;
        window.__room = (n) => g.world.halls.find((h) => h.group === n);
      });
      const from = async (n, a, c, ta, tc) => {
        const l = await D('(a, g, q) => { const u = a.guests, H = __room(q[0]); return [...u.at(H, q[1], q[2]), ...u.at(H, q[3], q[4])]; }', [n, a, c, ta, tc]);
        await look(...l);
      };
      for (const n of ['teahouse2', 'teahouse']) {
        await clockTo(12.5);
        await from(n, -1.6, -3.4, 1.5, -6.5);
        await nap(5);
        ok(n + ': people sit there at noon', await D('(a, g, n) => a.indoors.places(n).filter((p) => p.soul && p.s[1] === "guest").length > 1', n));
        ok(
          n + ': somebody sets off for the tea house',
          await wait(
            '(a, g, n) => { const u = a.guests, H = __room(n); if (!u.arrive(H)) { const p = a.indoors.places(n).find((p) => p.soul && p.s[1] === "guest" && u.way(H, p)); if (p) { a.drop(p.soul); p.soul = null; p.wait = 60; } return false; } window.__trip = u.trips[u.trips.length - 1]; return true; }',
            40,
            n,
          ),
        );
        ok(
          n + ': he sits down at his place',
          await wait('() => __trip.p.soul === __trip.s && __trip.s.job === "inside"', 90),
          await D(
            '(a, g, n) => { const s = __trip.s, p = s.p.position; return JSON.stringify([s.job, s.p.gone, !!s.dest, (s.steps ?? []).length, s.p.sat, a.guests.own(__room(n), p.x, p.z)]); }',
            n,
          ),
        );
        if (n === 'teahouse2') await shot('folk-guest-sits');
        ok(
          n + ': another gets up',
          await D(
            '(a, g, n) => { const u = a.guests, p = a.indoors.places(n).find((p) => p.soul && p.s[1] === "guest" && p.soul !== __trip.s && u.way(__room(n), p)) ?? __trip.p; window.__out = p.soul; return u.depart(__room(n), p); }',
            n,
          ),
        );
        await nap(3);
        if (n === 'teahouse2') await shot('folk-guest-goes');
        ok(
          n + ': and is out in the street',
          await wait('(a, g, n) => { const p = __out.p.position; return a.guests.own(__room(n), p.x, p.z)[1] > 0.8 && __out.job === "walk"; }', 40, n),
        );
      }
      await clockTo(17.3);
      await from('bakery', 0, 6, 0, 0);
      await nap(5);
      ok(
        'bakery: a buyer comes',
        await wait(
          '(a) => { if (!a.guests.buy(__room("bakery"))) return false; window.__buyer = a.guests.trips[a.guests.trips.length - 1].s; return true; }',
          40,
        ),
      );
      ok('and walks on with bread', await wait('() => __buyer.job === "walk" && !__buyer.dest && !!__buyer.p.act', 90));
      await nap(1);
      await shot('folk-bread');
      await clockTo(16.6);
      await nap(5);
      /* the buyer took his time */ const baker = await wait(
        '(a) => { const p = a.indoors.places("bakery").find((p) => p.s[1] === "knead"); if (!p.soul && a.guests.trips.length === 0) a.guests.arrive(__room("bakery")); window.__baker = p.soul; return !!p.soul; }',
        60,
      );
      ok('the baker is at his dough', baker);
      if (baker) {
        await D('(a) => { a.guests.t = 0; }');
        await ev(() => __game.sky.set(17.55));
        ok(
          'after work he goes home',
          await wait('(a) => { const p = __baker.p.position; return __baker.p.gone || a.guests.own(__room("bakery"), p.x, p.z)[1] > 0.8; }', 70),
        );
      }
    }
    if (id === 'folk-year') {
      // the week, rain, snow, autumn, school and who knows whom
      await D('(a) => { a.folk.week.hold = 6; }');
      await clockTo(10);
      await look(330, -236, 380, -240);
      await nap(3);
      const fri = await D(
        '(a) => ({ open: a.folk.fronts.list.filter((f) => f.to === 0 && a.folk.fronts.open(f)).length, n: a.folk.fronts.list.length, bread: a.folk.fronts.list.filter((f) => f.u.trade === "bakery").every((f) => a.folk.fronts.open(f)), people: a.souls.length })',
      );
      log('friday', JSON.stringify(fri));
      ok('on Friday many shops stay shut', fri.open < fri.n * 0.7 && fri.open > fri.n * 0.3);
      ok('the baker works on Friday', fri.bread);
      await shot('folk-friday');
      await D('(a) => { a.folk.week.hold = 5; }');
      await clockTo(15.5);
      await nap(3);
      const thu = await D('(a) => ({ open: a.folk.fronts.list.filter((f) => a.folk.fronts.open(f)).length, people: a.souls.length })');
      log('thursday', JSON.stringify(thu));
      ok('Thursday afternoon is full', thu.open > fri.n * 0.95 && thu.people >= fri.people);
      const inCar = '(a) => a.souls.filter((s) => a.parked(s.p.position.x, s.p.position.z, -0.15) && s.p.camD < 60).length';
      for (const [x, z] of [
        [508, -262.5],
        [420, -250],
        [326, -240.5],
      ]) {
        await look(-700, 700, -690, 700);
        await nap(1);
        await look(x, z, x + 20, z - 4);
        await nap(3);
        /* who brushes against one walks out again within a second or so */ ok(
          'nobody stays in a parked car',
          await wait(`(a) => (${inCar})(a) === 0`, 3),
          String(await D(inCar)),
        );
      }
      const put = await D(
        '(a, g) => { const v = g.vehicles.list.find((v) => v.parked && a.parked(v.position.x, v.position.z, -0.4) && v.position.distanceTo(g.player.position) < 45); if (!v) return false; window.__stuck = a.add("walk", "man_a", v.position.x, v.position.z, 0); return true; }',
      );
      ok(
        'who is caught in one walks out of it',
        put &&
          (await wait('(a) => __stuck.p.gone || (__stuck.job === "walk" && !__stuck.steps && !a.parked(__stuck.p.position.x, __stuck.p.position.z, 0))', 12)),
      );
      await D('(a) => { a.folk.week.hold = 0; }');
      await clockTo(16);
      await nap(2);
      await D('(a, g) => { Object.defineProperty(g.sky, "rain", { get: () => window.__rain, configurable: true }); window.__rain = 0.9; }');
      await nap(16);
      const under =
        '(a) => a.souls.filter((s) => s.dry && s.job === "stand").map((s) => +Math.hypot(s.p.position.x - s.dry.x, s.p.position.z - s.dry.z).toFixed(2))';
      log('under awnings', JSON.stringify(await D(under)));
      /* a passer-by may have pushed somebody aside: he gets a moment to step back */ ok(
        'rain sends people under the awnings',
        await wait(`(a) => { const l = (${under})(a); return l.length >= 3 && l.every((d) => d < 0.9); }`, 8),
        JSON.stringify(await D(under)),
      );
      await D('() => { window.__rain = 0; }');
      ok('they walk on when it is over', await wait('(a) => !a.souls.some((s) => s.dry)', 40));
      await D('(a, g) => { delete g.sky.rain; }');
      await ev(() => {
        __game.sky.force = 'winter';
        __game.sky.setWeather('clear', 0);
      });
      await clockTo(9);
      await before(pick, 7, 1);
      await nap(2);
      await there(pick);
      const sw = await D(
        '(a, g, i) => { const f = a.folk.fronts.list[i], s = a.folk.keeperAt(f); a.folk.shelter.clear.delete(f); const v = a.folk.shelter.sweep(s, f); return [v, g.sky.lie]; }',
        pick,
      );
      log('snow', JSON.stringify(sw));
      ok('a keeper takes the shovel', sw[0] && sw[1] > 0.2);
      await nap(8);
      await shot('folk-snow');
      ok(
        'then he is back in his shop',
        await wait(
          '(a, g, i) => { const f = a.folk.fronts.list[i], s = a.folk.keeperAt(f); return s && s.job === "shop" && !s.steps && !f.held && a.folk.shelter.swept(f); }',
          60,
          pick,
        ),
      );
      ok('no school in winter', await D('(a) => !a.folk.week.school && a.day.kids()'));
      await ev(() => {
        __game.sky.force = 'autumn';
        __game.sky.setWeather('clear', 0);
      });
      await clockTo(10);
      const crew = await D(
        '(a, g) => { const w = g.world; for (let i = 0; i < 9000; i++) { const x = -900 + (i * 37) % 1800, z = 60 + (i * 91) % 900; if (w.fieldAt(x, z) < 0.7 || w.cropAt(x, z) !== 1) continue; g.player.teleport(x + 14, z + 4, 0); if (a.folk.harvest.crew(x, z, () => true)) return a.souls.filter((s) => s.gathers).length; } return 0; }',
      );
      ok('potatoes are gathered in autumn', crew >= 2, String(crew));
      await nap(2);
      ok('they sit at their work', await D('(a) => a.souls.filter((s) => s.gathers).every((s) => s.p.sat && s.job === "farm")'));
      await clockTo(12.5);
      await nap(3);
      await clockTo(19);
      await nap(2);
      ok('in the evening the field is empty', await D('(a) => !a.souls.some((s) => s.gathers && s.job === "farm")'));
      await ev(() => {
        __game.sky.force = null;
        __game.sky.setWeather('clear', 0);
      });
      await clockTo(7.1);
      await look(-774, -349, -787, -361);
      ok(
        'pupils come to the gate by themselves',
        await wait('(a) => a.souls.filter((s) => s.bag && Math.hypot(s.p.position.x + 787, s.p.position.z + 359) < 15).length > 1', 80),
      );
      await shot('folk-school-own');
      await clockTo(7);
      await look(-775, -352, -793, -372);
      await nap(1);
      const pupil = await D(
        '(a, g) => { const s = a.add("walk", "woman_c", -775, -350, 3.6, { goal: { x: -787.5, z: -359.5 } }); a.day.satchel(s); window.__pupil = s; return !!s.bag; }',
      );
      ok('a pupil with a satchel', pupil);
      await nap(2);
      /* now, for once she is inside she goes to class */ await shot('folk-school');
      ok('she goes in at the gate', await wait('() => !__pupil.goal && (__pupil.p.gone || __pupil.job === "stand")', 45));
      const lane = await D(
        '(a, g) => { const w = g.world, D = w.doors; for (let i = 0; i < D.length / 4; i += 7) { const q = a.folk.doors.test(i); if (q && w.urbanAt(q.x, q.z) > 0.2 && Math.hypot(q.x - 200, q.z - 700) < 900) return [q.x, q.z, q.yaw]; } return null; }',
      );
      if (lane) {
        await look(lane[0] + Math.sin(lane[2]) * 9 + 3, lane[1] + Math.cos(lane[2]) * 9, lane[0], lane[1]);
        await clockTo(7.2);
        await nap(4);
        /* nobody else comes out while twelve pupils are on the road */ ok(
          'children leave the house for school',
          await wait(
            '(a, g) => { if (!window.__cleared) { window.__cleared = true; for (const s of [...a.souls]) if (s.bag) a.drop(s); } a.day.leaves(g.player.position.x, g.player.position.z); return a.souls.some((s) => s.bag && s.goal && s.steps); }',
            20,
          ),
          await D('(a) => "on the road " + a.souls.filter((s) => s.goal).length'),
        );
        ok('and walk on with the satchel', await wait('(a) => a.souls.some((s) => s.bag && s.goal && !s.steps && s.job === "walk" && s.p.act === s.bag)', 20));
      }
      const kin = await D(
        '(a, g) => { const L = a.folk.fronts.list, K = a.day.kin; let n = 0; for (const f of L) if (K.of(a.folk.key(f)).some((t) => t.they !== "neighbour")) n++; const f = L.find((f) => K.of(a.folk.key(f)).some((t) => t.they === "brother")), t = K.of(a.folk.key(f)).find((t) => t.they === "brother"); return { n, all: L.length, i: f.i, key: t.to.key, name: t.to.name }; }',
      );
      log('kin', JSON.stringify(kin));
      ok('many keepers have relatives here', kin.n > kin.all * 0.3);
      await clockTo(11);
      await before(kin.i);
      await nap(1);
      await there(kin.i);
      const told = await D(
        '(a, g, k) => { const s = a.folk.keeperAt(a.folk.fronts.list[k.i]); a.folk.thank(s, "lift", "Thank you."); const m = a.day.mem[k.key], d = a.day.deeds[k.key]; return { m, d }; }',
        kin,
      );
      log('told', JSON.stringify(told));
      ok('his brother hears of it', told.m >= 1 && /^kin:1:lift:brother /.test(told.d ?? ''));
      const word = await D(
        '(a, g, k) => { const L = a.folk.fronts.list, f = L.find((f) => a.folk.key(f) === k.key); if (!f) return "stall"; if (!a.taken(1e5 + f.i)) a.folk.put(f); return a.day.answer(a.folk.keeperAt(f).p, "shop")[1]; }',
        kin,
      );
      log(word);
      ok('and says so', word === 'stall' || /You helped my brother/.test(word));
      await ev(() => {
        __game.missions.start('kachalu');
      });
      await nap(4);
      ok(
        'a mission clears the field and the snow work',
        await D('(a) => !a.folk.harvest.crews.length && !a.souls.some((s) => s.sweeps || s.gathers || s.dry)'),
      );
      await ev(() => {
        void __game.missions.leave();
      });
      await nap(4);
    }
    if (id === 'folk-break') {
      // trouble on purpose: a mission begins with a load in the hero's hands and with a shutter half way; the keeper runs from a blow
      const clean = () =>
          D(
            '(a, g) => ({ need: !!a.folk.need, jobs: a.folk.jobs, steps: a.souls.filter((s) => s.steps).length, shut: a.folk.fronts.list.filter((f) => f.k || f.c || f.held).length, meals: a.folk.meals.list.length, load: !!g.player.load, state: g.player.state, loose: g.scene.children.filter((o) => o.geometry && o.geometry === a.props.bundle).length })',
          ),
        fine = (q) => !q.need && !q.jobs && !q.steps && !q.meals && !q.load && !q.loose,
        load = () =>
          D(
            '(a, g) => { const P = g.player.position, y = g.player.camera.yaw, s = a.add("carry", "man_a", P.x + Math.sin(y) * 6, P.z + Math.cos(y) * 6, y, {}); s.p.carry = 1; const o = a.kit().find((m) => m.geometry === a.props.bundle); s.p.root.add(o); s.p.held = { o, k: "both", off: o.matrix.clone() }; window.__load = s; a.folk.need = null; for (const q of a.souls) if (q !== s && q.job === "carry") q.job = "walk"; }',
          ),
        close = async () => {
          await clockTo(T.hours[1] - 0.12);
          await before(pick);
          await nap(1);
          await there(pick);
          await D('(a) => { a.folk.cool = 999; }');
          return wait('(a, g, i) => a.folk.fronts.list[i].k > 0.3', 60, pick);
        };
      ok('closing', await close());
      await D('(a, g, i) => { a.folk.keeperAt(a.folk.fronts.list[i]).p.struck(4, g.player.position, false); }', pick);
      await nap(9);
      const hit = await D(
        '(a, g, i) => { const f = a.folk.fronts.list[i]; return { k: f.k, to: f.to, held: f.held, jobs: a.folk.jobs, steps: a.souls.filter((s) => s.steps).length }; }',
        pick,
      );
      log('after the blow', JSON.stringify(hit));
      ok('nothing is left half way', hit.jobs === hit.steps && (hit.k === 0 || hit.k === 1 || hit.held));
      await clockTo(10);
      await look(330, -236, 380, -240);
      await nap(2);
      await load();
      await nap(1.5);
      ok('a load falls', await D('(a) => a.folk.spill()'));
      await nap(0.8);
      await D(
        '(a, g) => { const q = a.folk.need.at(), P = g.player, y = Math.atan2(q.x - P.position.x, q.z - P.position.z); P.teleport(q.x - Math.sin(y) * 1.1, q.z - Math.cos(y) * 1.1, y); }',
      );
      await nap(0.5);
      await press('KeyE');
      await nap(1.6);
      ok('it is in his hands', await D('(a, g) => !!g.player.load'));
      await ev(() => {
        __game.missions.start('kachalu');
      });
      await nap(4);
      let q = await clean();
      log('mission with a load', JSON.stringify(q));
      ok('hands and street are free in the mission', fine(q) && !q.shut);
      await ev(() => {
        void __game.missions.leave();
      });
      await nap(5);
      ok('closing again', await close());
      await ev(() => {
        __game.missions.start('kachalu');
      });
      await nap(4);
      q = await clean();
      log('mission while a shutter moves', JSON.stringify(q));
      ok('every shop is open in the mission', fine(q) && !q.shut);
      await ev(() => {
        void __game.missions.leave();
      });
      await nap(5);
      ok('the day goes on after it', await D('(a) => a.day.on && a.folk.free'));
    }
    if (id === 'folk-deeds') {
      await clockTo(10);
      await look(330, -236, 380, -240);
      await nap(2);
      const sp = await D(
        '(a, g) => { const P = g.player.position, y = g.player.camera.yaw, s = a.add("carry", "man_a", P.x + Math.sin(y) * 6, P.z + Math.cos(y) * 6, y, {}); s.p.carry = 1; const o = a.kit().find((m) => m.geometry === a.props.bundle); s.p.root.add(o); s.p.held = { o, k: "both", off: o.matrix.clone() }; window.__load = s; a.folk.need = null; return 1; }',
      );
      await nap(1.5);
      ok('a load falls', sp && (await D('(a) => { for (const s of a.souls) if (s !== __load && s.job === "carry") s.job = "walk"; return a.folk.spill(); }')));
      await nap(0.8);
      await shot('folk-spill');
      const near2 = () =>
        D(
          '(a, g) => { const n = a.folk.need; if (!n) return null; const q = n.at(), P = g.player, y = Math.atan2(q.x - P.position.x, q.z - P.position.z); P.teleport(q.x - Math.sin(y) * 1.1, q.z - Math.cos(y) * 1.1, y); P.camera.yaw = y; return n.label; }',
        );
      log(await near2());
      await nap(0.5);
      await press('KeyE');
      await nap(1.6);
      log(await near2());
      await nap(0.4);
      await shot('folk-load');
      await press('KeyE');
      await nap(0.6);
      ok('the load is given back', await D('(a) => __load.p.carry === 1 && a.day.deeds[a.day.key(__load.p)] === "load"'));
      await shot('folk-thanks');
      const foe = await D(
        '(a, g, i) => { const f = a.folk.fronts.list[i]; if (!a.taken(1e5 + i)) a.folk.put(f); const s = a.folk.keeperAt(f); a.day.mem[a.folk.key(f)] = -3; a.day.deeds[a.folk.key(f)] = "hit"; return s.job; }',
        pick,
      );
      log('foe', foe);
      await before(pick, 6, 0);
      ok(
        'he lets the shutter down before somebody who hurt him',
        await wait('(a, g, i) => { const f = a.folk.fronts.list[i]; return f.k > 0.55 && f.k < 0.9 && f.to === f.k; }', 12, pick),
      );
      await shot('folk-foe');
      await look(330 + 120, -245, 500, -250);
      await nap(2);
      ok('and opens when he has gone', await wait('(a, g, i) => a.folk.fronts.list[i].k < 0.1', 10, pick));
      const saved = await ev(() => JSON.parse(localStorage.getItem('bamyan.save') ?? '{}'));
      log('saved', JSON.stringify(saved.faces), JSON.stringify(saved.deeds));
      ok('kept in the save', Object.values(saved.deeds ?? {}).includes('load'));
      await clockTo(12.6);
      const fld = await D(
        '(a, g) => { const w = g.world; for (let i = 0; i < 4000; i++) { const x = -900 + (i * 37) % 1800, z = 100 + (i * 53) % 700; if (w.fieldAt(x, z) > 0.8 && w.urbanAt(x, z) < 0.2 && w.wetAt(x, z) < 0.1 && w.slopeAt(x, z) < 0.08 && !a.nav.inBuilding(x, z, 6)) return [x, z]; } return null; }',
      );
      await look(fld[0], fld[1] + 6, fld[0], fld[1]);
      await nap(1.5);
      const farm = () =>
        D(
          '(a, g, [x, z]) => { const s = a.add("farm", "man_c", x, z, 0.4, {}); const o = a.kit().find((m) => m.geometry === a.props.spade); o.userData.spade = true; s.p.root.add(o); s.p.held = { o, k: "shaft", off: o.matrix.clone() }; window.__farmer = s; return 1; }',
          fld,
        );
      await farm();
      await nap(4);
      ok('the farmer eats at noon', await D('() => __farmer.p.sat && !!__farmer.p.act'));
      await shot('folk-farmer-noon');
      await ev(() => {
        __game.sky.time = 13.4;
      });
      await nap(3);
      ok('and works again', await D('() => !__farmer.p.sat && !!__farmer.p.held'));
      await ev(() => {
        __game.sky.time = 18.95;
      });
      await nap(2.5);
      ok('and goes home in the evening', await D('() => __farmer.job !== "farm"'));
      await shot('folk-farmer-home');
    }
  }
  if (id === 'street') {
    const D = (f) => ev(`(${f})(__game.npcs.ambient, __game)`),
      put = (x, z, y) =>
        ev(
          ([x, z, y]) => {
            __game.player.teleport(x, z, y);
            __game.player.camera.yaw = y;
            __game.player.camera.pitch = -0.05;
          },
          [x, z, y],
        );
    await clockTo(7.2);
    await put(330, -236, 1.75);
    let seen = { pupils: 0, wait: 0, shutters: 0, n: 0 };
    for (let i = 0; i < 24; i++) {
      await nap(0.5);
      const q = await D(
        '(a) => ({ pupils: a.souls.filter((s) => s.goal).length, wait: a.souls.filter((s) => s.job === "wait").length, shutters: a.folk.fronts.list.filter((f) => f.k > 0.01 && f.k < 0.99).length, n: a.souls.length })',
      );
      for (const k in q) seen[k] = Math.max(seen[k], q[k]);
      if (i === 6) await shot('life-street-7');
    }
    log('street at seven', JSON.stringify(seen));
    ok('pupils walk to school', seen.pupils > 1);
    ok('traders lift shutters', seen.shutters > 0);
    ok('labourers wait', seen.wait > 1);
    const mid = seen.n;
    let w = null;
    for (let i = 0; i < 12; i++) {
      /* somebody with no car and no jammed shutter beside him: there E means something else */ w = await ev((i) => {
        const g = __game,
          a = g.npcs.ambient,
          l = a.souls.filter((s) => ['wait', 'chat', 'sit', 'stand'].includes(s.job) && !a.parked(s.p.position.x, s.p.position.z, 3)),
          s = l[i % (l.length || 1)];
        if (!s) return null;
        const q = s.p;
        g.player.teleport(q.position.x + Math.sin(q.yaw) * 1.6, q.position.z + Math.cos(q.yaw) * 1.6, q.yaw + Math.PI);
        g.player.camera.yaw = q.yaw + Math.PI + 0.5;
        window.__who = q;
        return a.day.key(q);
      }, i);
      await nap(0.9);
      if (
        w &&
        (await ev(() => {
          const g = __game,
            n = g.npcs.ambient.near;
          if (g.interact.current?.id !== 'npc_greet' || !n) return false;
          window.__who = n;
          /* in a group the nearest one answers */ return true;
        }))
      )
        break;
    }
    await press('KeyE');
    await nap(0.9);
    await shot('life-street-greet');
    const f1 = await D('(a) => a.day.mem[a.day.key(window.__who)] ?? 0');
    ok('a greeting is remembered', w && f1 >= 1, String(f1));
    await ev(() => {
      __who.struck(4, __game.player.position, false);
    });
    await nap(0.4);
    ok('a blow is remembered', (await D('(a) => a.day.mem[a.day.key(window.__who)] ?? 0')) < 0);
    await clockTo(23);
    await put(500, -262, 1.75);
    await nap(5);
    const late = await D('(a) => a.souls.length');
    ok('few people at night', late < mid * 0.5, `${mid} by day, ${late} at night`);
    await clockTo(17.6);
    await put(122, 390, Math.PI);
    await nap(4);
    ok('families sit in the evening', (await D('(a) => a.day.fam?.people.length ?? 0')) > 2);
    await shot('life-street-park');
  }
  if (id === 'herd') {
    await clockTo(17.6);
    if (!(await startLife('herd', 0))) return;
    const m0 = await money();
    const end = now() + 44000;
    let s,
      shots = 0;
    await p.keyboard.down('KeyW');
    let shout = 0;
    // Keeps behind the sheep that are furthest from the fold.
    while (now() < end) {
      s = await lf((L, g) => {
        const c = L.cur;
        if (!c) return null;
        const P = g.player.position,
          out = c.flock.filter((o) => !o.in),
          G = c.w(c.fx, 0, c.fz - c.half + 1);
        let f = null,
          fd = -1;
        for (const o of out) {
          const d = Math.hypot(o.p.x - G.x, o.p.z - G.z);
          if (d > fd) {
            fd = d;
            f = o;
          }
        }
        if (!f) return { n: 8 };
        const l = Math.hypot(f.p.x - G.x, f.p.z - G.z) || 1,
          tx = f.p.x + ((f.p.x - G.x) / l) * 3.4,
          tz = f.p.z + ((f.p.z - G.z) / l) * 3.4,
          side = Math.hypot(P.x - G.x, P.z - G.z) < l ? 4.5 : 0;
        const q = Math.hypot(tx - P.x, tz - P.z);
        g.player.camera.yaw = Math.atan2(tx - P.x + ((G.z - f.p.z) / l) * side, tz - P.z - ((G.x - f.p.x) / l) * side);
        return { n: 8 - out.length, q, fd };
      });
      if (!s) break;
      if (s.q < 0.8) await p.keyboard.up('KeyW');
      else await p.keyboard.down('KeyW');
      if (!shots && s.n >= 1) {
        shots = 1;
        await shot('life-herd');
      }
      if (now() - shout > 3500) {
        shout = now();
        await press('KeyE', 40);
      }
      await nap(0.06);
    }
    await p.keyboard.up('KeyW');
    await shot('life-herd-end');
    ok('all in the fold and paid', (await money()) === m0 + 80, `${s ? s.n : 8} of 8`);
  }
  if (id === 'kite') {
    if (!(await startLife('kite', 0))) return;
    await nap(1);
    await watchHands();
    await press('KeyE');
    await nap(1.3);
    const K = () =>
      lf((L) => {
        const c = L.cur;
        return c ? { h: c.mine.at.y - c.spot.y, w: c.mine.tight, el: c.mine.el, best: c.best, ph: c.phase } : null;
      });
    const end = now() + 34000;
    let key = '',
      s,
      shots = 0;
    const set = async (k) => {
      if (k === key) return;
      if (key) await p.keyboard.up(key);
      key = k;
      if (k) await p.keyboard.down(k);
    };
    while (now() < end) {
      s = await K();
      if (!s || s.best > 32) break;
      if (s.ph === 'ready') {
        await set('');
        await press('KeyE');
        await nap(1.2);
        continue;
      }
      await set(s.el < 0.45 || s.w < 0.6 ? 'KeyS' : 'KeyW');
      if (!shots && s.h > 12) {
        shots = 1;
        await shot('life-kite');
      }
      await nap(0.1);
    }
    await set('');
    await press('KeyA', 900);
    await nap(0.4);
    await ev(() => {
      const c = __game.player.camera;
      c.yaw += 2.2;
      c.pitch = 0.05;
    });
    await nap(0.25);
    await shot('life-kite-hands');
    ok('the kite is high', s && s.best > 30, s ? s.best.toFixed(0) + ' m' : '');
    await hands('kite');
    await behind('life-kite');
    await press('KeyX');
    await nap(0.6);
    ok('X stops', await ev(() => !__game.missions.life.cur && __game.player.state === 'foot'));
    ok('best height kept', (await lf((L) => L.log.kite?.best)) > 30);
  }
  if (id === 'farm' || id === 'wheat' || id === 'water') {
    const row = async (a, tie) => {
      if (!(await startLife(a, 0.2))) return;
      await nap(0.8);
      await watchHands();
      const m0 = await money();
      await p.keyboard.down('KeyE');
      const end = now() + 44000;
      let n = 0;
      while (now() < end && (await money()) === m0) {
        const s = await lf((L) => ({ s: L.cur?.s, u: L.cur?.u, loose: L.cur?.loose }));
        if (tie && s.loose >= 4) await press('KeyQ');
        if (s.s === 5 && s.u > 0.15 && n === 0) {
          n = 1;
          await ev(() => {
            const c = __game.player.camera;
            c.yaw = __game.player.yaw - 2.1;
            c.pitch = 0.18;
          });
          await nap(0.35);
          await shot('life-' + a);
        }
        if (s.s >= 6 && n === 1) {
          n = 2;
          await shot('life-' + a + '-2');
          await behind('life-' + a);
        }
        await nap(0.04);
      }
      await p.keyboard.up('KeyE');
      ok(a + ': a row is paid', (await money()) > m0, `${m0} to ${await money()}`);
      await shot('life-' + a + '-row');
      await hands(a);
      await press('KeyX');
      await nap(0.5);
      ok(a + ': X stops', await ev(() => !__game.missions.life.cur && __game.player.state === 'foot'));
    };
    if (id === 'farm') return void (await row('hoe'));
    if (id === 'wheat') return void (await row('wheat', true));
    if (!(await startLife('water', 0.4))) return;
    await nap(1.2);
    const m0 = await money();
    await press('KeyE');
    await nap(0.8);
    await shot('life-water-lift');
    await until('water reaches the last furrow', () => (__game.missions.life.cur?.fill ?? 0) > 0.25, 24);
    await shot('life-water-run');
    await until('the last furrow is full', () => (__game.missions.life.cur?.fill ?? 0) > 0.93, 24);
    await press('KeyE');
    await until('board is down', () => !__game.missions.life.cur, 6);
    ok('water paid', (await money()) === m0 + 20, String((await money()) - m0));
  }
  // life-fresh: faults from the code review of 23 December, each played once.
  if (id === 'fresh') {
    const cur = () => lf((L) => L.cur?.info.id ?? null),
      at = (id) =>
        lf((L, g, id) => {
          const s = L.acts.find((q) => q.info.id === id).spot;
          g.player.teleport(s.x, s.z, s.yaw, s.y);
        }, id);
    await at('seat_park');
    await nap(2);
    await press('KeyP');
    await nap(0.8);
    ok('camera is up', await ev(() => __game.player.camera.mode === 'photo'));
    await press('KeyE');
    await nap(0.8);
    ok('E only takes the picture', (await cur()) === null);
    await press('KeyP');
    await nap(0.6);
    if (await startLife('sorting', 0.2)) {
      for (let i = 0; i < 2; i++) {
        await until('a sherd to look at', () => __game.missions.life.cur?.mode === 'look', 5);
        await lf((L) => {
          L.cur.tray = L.cur.kind;
        });
        await press('KeyE');
        await nap(1);
      }
      const n = await lf((L) => L.cur.bits.filter((b) => b.at === 'tray').length);
      await press('KeyX');
      await nap(0.8);
      await startLife('sorting', 0.2);
      ok('sorting starts afresh', n === 2 && (await lf((L) => L.cur.bits.every((b) => b.at !== 'tray'))), `${n} in the trays before`);
      await press('KeyX');
      await nap(0.6);
    }
    if (await startLife('parcels', 0.2)) {
      await nap(0.8);
      await ev(() => {
        const g = __game,
          P = g.player.position,
          r = g.world.nearestRoad(P.x, P.z, 80, 4),
          p = r.road.p;
        const v = g.vehicles.spawn('corolla', { x: p[r.k], z: p[r.k + 2], id: 'qa', story: true });
        g.vehicles.enter(v);
      });
      await nap(1.5);
      ok('parcels go on in a car', (await cur()) === 'parcels' && (await lf((L) => !L.cur.box.visible)));
      await shot('fresh-car');
      await ev(() => {
        const d = __game.missions.life.cur.to,
          r = __game.world.nearestRoad(d.x, d.z, 80, 4),
          q = r.road.p;
        __bot.car(q[r.k], q[r.k + 2]); /* on the road, not in the door */
      });
      await nap(1.5);
      await press('KeyF');
      await until('out of the car', () => !__game.player.vehicle && __game.player.state === 'foot', 8);
      await nap(0.6);
      ok('the parcel is in his hands again', await lf((L) => L.cur?.box.visible && !!L.cur.box.parent && L.cur.box.parent !== __game.scene));
      await lf((L, g) => {
        const d = L.cur.to;
        g.player.teleport(d.x + Math.sin(d.yaw) * 1.5, d.z + Math.cos(d.yaw) * 1.5, d.yaw + Math.PI);
      });
      await nap(0.6);
      await press('KeyE');
      await nap(2.2);
      ok('handed over after the drive', (await lf((L) => L.cur?.n)) === 1);
      await press('KeyX');
      await nap(0.5);
      ok('parcels: X stops', (await cur()) === null);
    }
    await ev(() => {
      __game.settings.map = 'off';
      __game.player.teleport(-326, 232, 0);
    });
    await nap(2.5);
    const name = () => ev(() => __game.ui.placeEl.innerText);
    const a = await name();
    await ev(() => __game.player.teleport(330, -236, 0));
    await nap(2.5);
    const c = await name();
    ok('place name goes on without the small map', a !== c && !!c, `${a} / ${c}`.replace(/\n/g, ' '));
    await ev(() => {
      __game.settings.map = 'turn';
    });
    await press('KeyM');
    await nap(0.8);
    await p.click('.b-side input');
    await p.keyboard.type('great niche');
    ok('spaces in the search field', (await ev(() => document.querySelector('.b-side input').value)) === 'great niche');
    await nap(0.3);
    await shot('fresh-search');
    await ev(() => __game.ui.menus.close());
    await nap(0.5);
    const was = await ev(() => {
      const f = __game.missions.free;
      f.found(0);
      f.found(3);
      return [f.things.size, f.life.guide.got.size];
    });
    await ev(() => __game.missions.newGame());
    await nap(2);
    const is = await ev(() => {
      const f = __game.missions.free;
      return [f.things.size, f.life.guide.got.size, f.save.sherds.length, (f.save.places ?? []).length];
    });
    ok('a new game starts empty', was[1] > 0 && is.join() === '12,0,0,0', `${was} then ${is}`);
  }
  if (id === 'bakery') {
    if (!(await startLife('bakery'))) return;
    await nap(1.2);
    await watchHands();
    const m0 = await money();
    let shots = 0,
      pulled = 0;
    const end = now() + 75000;
    while (now() < end && pulled < 3) {
      const s = await lf((L) => ({
        m: L.cur?.mode,
        taps: L.cur?.taps,
        aim: L.cur?.aim,
        t: L.cur?.t,
        side: L.cur?.side,
        top: Math.max(0, ...(L.cur?.loaves ?? []).map((l) => l.b)),
        n: L.cur?.loaves.length,
        good: L.cur?.good,
        guest: L.cur?.guestAt,
      }));
      pulled = s.good;
      if (s.m === 'pull') {
        if (shots < 3 && s.t > 0.8) {
          shots = 3;
          await shot('life-bakery-pull');
        }
        await nap(0.1);
        continue;
      }
      if ((s.m === 'shape' || s.m === 'aim') && s.top > 0.85) {
        await press('KeyQ');
        continue;
      }
      if (s.m === 'shape' && s.taps < 8) {
        await press(s.side === 1 ? 'KeyD' : 'KeyA', 40);
        await nap(0.09);
        if (s.taps === 4 && !shots) {
          shots = 1;
          await shot('life-bakery-shape');
        }
        continue;
      }
      if (s.m === 'aim' && s.aim > 0.66 && s.aim < 0.8) {
        await press('KeyE', 30);
        if (shots === 1) {
          shots = 2;
          await nap(0.75);
          await shot('life-bakery-slap');
        }
        continue;
      }
      await nap(0.02);
    }
    ok('three good loaves', pulled >= 3, String(pulled));
    const g = await until('customer', () => __game.missions.life.cur?.guestAt, 12);
    if (g) {
      await until('hands free', () => /shape|aim/.test(__game.missions.life.cur?.mode), 5);
      await press('KeyR');
      await nap(1.1);
      await shot('life-bakery-sell');
      await until('sale ends', () => __game.missions.life.cur?.sold > 0, 8);
      ok('sold one', (await lf((L) => L.cur.sold)) === 1);
    }
    ok('paid', (await money()) > m0, `${m0} to ${await money()}`);
    await hands('bakery');
    await press('KeyX');
    await nap(0.6);
    ok('X stops', await ev(() => !__game.missions.life.cur && __game.player.state === 'foot'));
    ok('naan in the bag', (await lf((L) => L.bag.naan)) === 1);
  }
}
const niche = async (s) => {
  if (s.s !== 'niche/evidence' || !/Photograph/.test(s.o)) return walk(s);
  await ev(() => __bot.stop());
  await ev(() => {
    const g = __game,
      m = [...g.ui.marks.values()].find((x) => x.id.startsWith('ev'));
    if (!m) return;
    const q = m.pos,
      d = g.world.anchor('dig_site', q.x, q.z),
      P = g.player;
    const c = P.camera;
    if (c.mode !== 'photo') {
      __bot.tap('KeyP');
    }
    const a = Math.atan2(d.x - q.x, d.z - q.z);
    if (P.position.distanceTo(q) > 3.5) P.teleport(q.x + Math.sin(a) * 1.8, q.z + Math.cos(a) * 1.8, a + Math.PI, q.y - 0.3);
    const dx = q.x - P.position.x,
      dz = q.z - P.position.z,
      dy = q.y - P.position.y - 1.62;
    c.yaw = Math.atan2(dx, dz);
    c.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  });
  await nap(0.7);
  if (!niche.s) {
    niche.s = 1;
    await shot('photo-mode');
  }
  await ev(() => {
    __game.input.mouse.leftHit = true;
  });
  await nap(0.5);
  if (niche.s === 1) {
    niche.s = 2;
    await shot('photo-print');
  }
};
const fight = async (s, sneak) => {
  if (/Beat Dalal/.test(s.o)) {
    if (!fight.s) {
      fight.s = 1;
      await nap(1.5);
      await shot('broker');
    }
    await ev(() => {
      const g = __game,
        d = [...g.npcs.list].find((n) => n.id === 'dalal');
      __bot.stop();
      const P = g.player;
      if (!d || d.down || P.state === 'dead') return;
      P.health = 100;
      const a = Math.atan2(P.position.x - d.position.x, P.position.z - d.position.z);
      if (P.position.distanceTo(d.position) > 1.6) P.teleport(d.position.x + Math.sin(a) * 1.1, d.position.z + Math.cos(a) * 1.1, a + Math.PI, d.position.y);
      P.camera.yaw = a + Math.PI;
      g.input.mouse.rightHit = true;
    });
    await nap(0.25);
    return;
  }
  if (sneak && s.s === 'gholghola/sneak')
    await ev(() => {
      const g = __game;
      for (const n of g.npcs.list) if (n.id.startsWith('guard')) g.__guards = 1;
    });
  return walk(s);
};
try {
  if (what === 'title') {
    await open('');
    await nap(3);
    await shot(`title-${H}`);
    for (const k of ['settings', 'controls', 'credits']) {
      await p.click(`[data-id=${k}]`);
      await nap(0.4);
      await shot(`title-${k}-${H}`);
      await p.keyboard.press('Escape');
      await nap(0.2);
      ok(k + ' closes', !(await p.$('.b-sheet')));
    }
    await p.focus('[data-id=settings]');
    await p.keyboard.press('ArrowDown');
    ok('arrow keys', (await ev(() => document.activeElement.dataset.id)) === 'controls');
  } else if (what === 'ui') {
    await open('');
    await nap(1.5);
    await p.click('[data-id=new]');
    await until('new game starts', () => __bot.ev.some((e) => e[0] === 'mission:start'), 40);
    ok('new game', true);
    ok('save written', await ev(() => !!localStorage.getItem('bamyan.save')));
    await play(
      25,
      async () => {},
      (s) => /Walk to the motorbike/.test(s.o),
    );
    ok('blocking off in play', await ev(() => __game.ui.blocking === false));
    await nap(1);
    await shot(`hud-foot-${H}`);
    const locked = await ev(() => __game.input.locked);
    log('pointer lock', locked);
    await p.keyboard.press('Escape');
    await nap(0.5);
    if (!(await ev(() => __game.paused))) {
      await ev(() => document.exitPointerLock());
      await nap(0.4);
    }
    ok('pause', await ev(() => __game.paused && __game.ui.blocking));
    await shot(`pause-${H}`);
    await p.click('[data-id=settings]');
    await nap(0.3);
    await shot('pause-settings');
    await p.click('.b-sheet [role=tab]:nth-child(3)');
    await nap(0.2);
    const f = await ev(() => {
      const i = document.querySelector('input[type=range]');
      i.value = '2';
      i.dispatchEvent(new Event('input'));
      return JSON.parse(localStorage.getItem('bamyan.settings')).sens;
    });
    ok('settings saved', f === 2);
    await p.keyboard.press('Escape');
    await p.click('[data-id=resume]');
    await nap(1.6);
    ok('resume', await ev(() => !__game.paused && !__game.ui.blocking));
    log('pointer lock after resume', await ev(() => __game.input.locked));
    await p.keyboard.press('KeyM');
    await nap(0.8);
    ok('map', await ev(() => __game.ui.blocking));
    await shot(`map-${H}`);
    await p.mouse.click(W * 0.72, H * 0.4);
    await nap(0.4);
    ok('waypoint', await ev(() => !!__game.ui.waypoint));
    await p.mouse.move(W * 0.6, H * 0.5);
    for (let i = 0; i < 6; i++) await p.mouse.wheel(0, -240);
    await nap(0.4);
    await shot('map-zoom');
    await p.keyboard.press('KeyM');
    await nap(0.5);
    ok('map closes', await ev(() => !__game.ui.blocking && !__game.paused));
    await nap(1);
    await shot('hud-waypoint');
    await ev(() => {
      localStorage.setItem('bamyan.save', JSON.stringify({ v: 1, done: ['chai'], money: 300, sherds: [2], fares: 0 }));
    });
    await p.reload();
    await p.waitForFunction('window.__ready', null, { timeout: 150000 });
    await ev(inject);
    await nap(2);
    ok('continue offered', (await p.textContent('[data-id=continue]')).includes('Potatoes'));
    await p.click('[data-id=continue]');
    await until('continue', () => __bot.step() === 'free' && getComputedStyle(document.querySelector('.b-fade')).opacity < 0.05, 12);
    await nap(1);
    ok('story marker', await ev(() => __game.ui.marks.has('story')));
    await shot('continue');
    await ev(() => {
      const q = __game.ui.marks.get('story').pos,
        m = typeof q === 'function' ? q() : q;
      __game.player.teleport(m.x + 1, m.z + 1);
    });
    await nap(0.6);
    await ev(() => __bot.tap('KeyE'));
    await until('story start by marker', () => __bot.ev.some((e) => e[1] === 'kachalu'), 8);
    ok('mission starts at marker', await ev(() => __bot.step().startsWith('kachalu/')), await ev(() => __bot.step()));
  } else if (what.startsWith('story')) {
    // the whole game from the title screen, with real input and no skipped lines
    const from = what.split('-')[1];
    if (from) {
      await open('qa&mission=' + from);
    } else {
      await open('');
      await nap(1.5);
      await p.click('[data-id=new]');
    }
    if (FROM) await ev(([x, z]) => __game.player.teleport(x, z), FROM);
    await ev(autopilot);
    let stuckT = -99,
      stuckShots = 0;
    let seen = 0,
      last = Date.now(),
      lastG = -1,
      stepNow = '',
      stepT = 0,
      skips = 0,
      fin = 0;
    const end = Date.now() + 60 * 60e3;
    const shots = new Set();
    while (Date.now() < end) {
      const a = await ev(() => ({
        log: __bot.auto.log,
        t: __game.time,
        step: __bot.step(),
        o: __bot.obj(),
        p: __game.player.position.toArray().map(Math.round),
        hp: Math.round(__game.player.health),
        v: __game.player.vehicle ? Math.round(__game.player.vehicle.speed * 3.6) : null,
        err: __bot.auto.err,
        dbg: [
          __game.interact.current?.label ?? '-',
          ...__game.npcs.list
            .filter((n) => n.hostile && !n.down && n.position.distanceTo(__game.player.position) < 25)
            .map((n) => `${n.id} hp${Math.round(n.health)} ${n.position.toArray().map(Math.round)}`),
        ].join('; '),
        sc: __bot.scene(),
        sub: document.querySelector('.b-sub:not([hidden])')?.textContent ?? '',
        cred: !!document.querySelector('.b-cred'),
        idle: __bot.walk?.idle ?? 0,
      })).catch(() => null);
      if (!a) {
        await nap(2);
        continue;
      }
      for (; seen < a.log.length; seen++) log(a.log[seen]);
      if (UNTIL && a.step === UNTIL) {
        log('until', UNTIL, 'at', a.t.toFixed(0));
        break;
      }
      if (a.idle > 6 && a.v === null && stuckShots < 6 && a.t - stuckT > 7) {
        stuckT = a.t;
        log(
          '  STUCK on foot',
          JSON.stringify(
            await ev(() => {
              const g = __game,
                P = g.player,
                p = P.position,
                w = __bot.walk,
                dx = w.to[0] - p.x,
                dz = w.to[1] - p.z,
                l = Math.hypot(dx, dz) || 1,
                dir = p.clone().set(dx / l, 0, dz / l);
              const hit = [0.25, 0.6, 1.1, 1.6].map((h) => {
                const o = p.clone();
                o.y += h;
                const q = g.physics.raycast(o, dir, 6, 1 | 2 | 16 | 32);
                return q ? [+(q.distance ?? q.toi ?? q.dist ?? -1).toFixed(2), Object.keys(q).join('/')] : null;
              });
              return {
                p: p.toArray().map((n) => +n.toFixed(1)),
                to: w.to,
                ground: [0, 1, 2, 3, 4, 6].map((m) => +g.world.floorAt(p.x + dir.x * m, p.z + dir.z * m, p.y + 1.5).toFixed(2)),
                hit,
                state: P.state,
                grounded: P.ground,
                cars: g.vehicles.list.filter((v) => v.position.distanceTo(p) < 7).map((v) => [v.look, +v.position.distanceTo(p).toFixed(1)]),
                people: g.npcs.list.filter((n) => n.position.distanceTo(p) < 3).map((n) => n.id),
                block: g.ui.blocking,
              };
            }).catch((e) => String(e)),
          ),
        );
        await shot('stuck-' + stuckShots++);
      }
      if (Date.now() - last > 30000) {
        last = Date.now();
        log('  at', a.t.toFixed(0), a.step, '|', a.o, JSON.stringify(a.p), 'hp', a.hp, a.v === null ? '' : a.v + ' km/h', a.dbg, a.err ?? '');
        if (a.t === lastG) log('  game clock stands still');
        lastG = a.t;
      }
      if (a.step === 'dust/chase' && !a.sc) {
        const k = 'chase-' + Math.floor((a.t - stepT) / 40);
        if (a.t - stepT > 12 && !shots.has(k)) {
          shots.add(k);
          await shot('story-' + k);
        }
      }
      if (a.step === 'gholghola/sneak' && a.p[1] > 112 && !shots.has('hilltop')) {
        shots.add('hilltop');
        await shot('story-hilltop');
      }
      if (a.step === 'light/home' && !a.sc) {
        const k = 'home-' + Math.floor((a.t - stepT) / 50);
        if (a.t - stepT > 12 && !shots.has(k)) {
          shots.add(k);
          await shot('story-' + k);
        }
      }
      if (a.step === 'light/light' && a.sub && !shots.has(a.sub)) {
        shots.add(a.sub);
        await nap(0.6);
        await shot('story-finale-' + fin++);
      }
      if (a.sc && a.sub) {
        const who = /^\W*(Ustad Zahra|Zahra|Basir|Dalal|Kaka Qurban|Kaka|Murad)/.exec(a.sub)?.[1],
          k = who ? 'who-' + who.replace(' ', '-') : 'scene-' + a.step.replace('/', '-');
        if (!shots.has(k)) {
          shots.add(k);
          await shot('story-' + k);
        }
      }
      if (a.step !== stepNow) {
        stepNow = a.step;
        stepT = a.t;
      } else if (/\//.test(a.step) && a.t - stepT > 400) {
        log('BOTSKIP', a.step, a.o, JSON.stringify(a.p));
        await ev(() => {
          const r = __game.missions.run,
            n = r.step + 1;
          if (n < r.mission.steps.length) __game.missions.start(r.mission.id, n);
          else
            __game.missions.start(
              ['chai', 'kachalu', 'niche', 'dust', 'gholghola', 'light'][
                ['chai', 'kachalu', 'niche', 'dust', 'gholghola', 'light'].indexOf(r.mission.id) + 1
              ] ?? 'light',
            );
        });
        stepT = a.t;
        skips++;
      }
      if (a.cred) break;
      await nap(1);
    }
    ok('no step skipped by the bot', !skips, skips);
    await shot('story-credits');
    const a = await ev(() => {
      const A = __bot.auto;
      A.on = false;
      return {
        times: A.times,
        tele: A.tele,
        keyR: A.keyR ?? [],
        fails: A.fails,
        total: Math.round(__game.time),
        done: JSON.parse(localStorage.getItem('bamyan.save'))?.done ?? [],
        cred: !!document.querySelector('.b-cred'),
      };
    });
    log('mission times in game seconds', JSON.stringify(a.times), 'whole game', a.total);
    log('teleports', a.tele.length);
    for (const t of a.tele) log('  ', JSON.stringify(t));
    log('KEY R uses', JSON.stringify(a.keyR));
    log('fails on the way', JSON.stringify(a.fails));
    ok('no teleports', !a.tele.length, a.tele.length);
    ok('credits reached', a.cred);
    await p.keyboard.press('Escape');
    await until('free roam', () => __bot.step() === 'free', 20);
    /* the last mission counts once the credits are over */ if (!from) {
      const d = await ev(() => JSON.parse(localStorage.getItem('bamyan.save')).done);
      ok('six missions in order', JSON.stringify(d) === JSON.stringify(['chai', 'kachalu', 'niche', 'dust', 'gholghola', 'light']), JSON.stringify(d));
    }
  } else if (what === 'walkup' || what === 'walkup-direct') {
    // from the parking spot to the niche on foot: no jumps, no teleports
    await p.addInitScript(() => localStorage.setItem('bamyan.save', JSON.stringify({ v: 1, done: ['chai', 'kachalu'], money: 900, sherds: [], fares: 0 })));
    await open('qa');
    await nap(1);
    const from = await ev(() => {
      const k = __game.missions.park;
      __game.player.teleport(k.x, k.z, 0);
      return [k.x, k.z].map(Math.round);
    });
    log('from', from);
    await shot(what + '-start');
    await ev(autopilot);
    if (what === 'walkup-direct')
      await ev(() => {
        const b = __game.world.anchor('big_base');
        __bot.direct = { x: b.x, y: b.y, z: b.z };
      });
    let done = false;
    for (let i = 0; i < 100 && !done; i++) {
      await nap(2);
      const a = await ev(() => ({
        p: __game.player.position.toArray().map(Math.round),
        t: Math.round(__game.time),
        tele: __bot.auto.tele.length,
        ev: __bot.ev,
      }));
      log(JSON.stringify(a.p), a.t, a.tele);
      if (i === 5) await shot(what + '-mid');
      done = a.tele > 0 || a.ev.some((e) => e[0] === 'mission:start');
    }
    const a = await ev(() => ({ n: __bot.auto.tele, s: __bot.ev.some((e) => e[0] === 'mission:start' && e[1] === 'niche') }));
    ok('niche starts from the footpath', a.s);
    ok('no teleports', !a.n.length, JSON.stringify(a.n));
  } else if (what === 'chai') {
    let once = false;
    await mission('chai', 75, async (s) => {
      if (s.s === 'chai/road' && s.v && !once) {
        once = true;
        await ev(() => __game.input.sim('KeyW', true));
        await nap(3.2);
        await shot(`hud-drive-${H}`);
        await ev(() => __game.input.sim('KeyW', false));
      }
      return walk(s);
    });
  } else if (what === 'kachalu') {
    let once = false;
    await mission('kachalu', 260, async (s) => {
      if (/Carry it/.test(s.o) && !once) {
        once = true;
        await nap(0.6);
        await shot('carry');
      }
      if (s.s === 'kachalu/drive' && s.v && once !== 2) {
        once = 2;
        await ev(() => __game.input.sim('KeyW', true));
        await nap(2.5);
        await until('fast enough to lose one', () => __game.player.vehicle.speed > 5, 10);
        await shot('sacks-in-bed');
        await ev(() => {
          __game.input.sim('KeyW', false);
          __game.emit('vehicle:crash', { v: __game.player.vehicle, power: 9, pos: __game.player.position });
        });
        await nap(0.5);
        await shot('sack-lost');
        ok('sack falls', await ev(() => __bot.run().data.load.on.length === 5));
        await ev(autopilot); /* the way to the depot is really driven, with keys (needs the dev server) */
      }
      if (once === 2) return;
      return walk(s);
    });
    {
      const a = await ev(() => {
        __bot.auto.on = false;
        return { fails: __bot.auto.fails, tele: __bot.auto.tele, keyR: __bot.auto.keyR ?? [] };
      });
      log('fails', JSON.stringify(a.fails), 'resets', JSON.stringify(a.keyR));
      ok('driven without a failed try', !a.fails.length);
      ok('no teleports', !a.tele.length, JSON.stringify(a.tele));
    }
    await until('free roam after', () => __bot.step() === 'free', 10);
    ok('money saved', await ev(() => JSON.parse(localStorage.getItem('bamyan.save')).money > 100));
  } else if (what === 'niche') {
    await mission('niche', 85, niche);
    await until('dust chained', () => __bot.ev.some((e) => e[0] === 'mission:start' && e[1] === 'dust'), 14);
    ok('chains to Dust', true);
  } else if (what === 'dust') {
    let n = 0,
      cut = false;
    await mission('dust', 95, async (s) => {
      if (!n++) await ev(autopilot);
      /* steers like the story, real keys only */ if (n === 40) await shot('chase');
      if (n >= 90 && !cut && s.s === 'dust/chase') {
        cut = true;
        /* once, and not while the mission starts again */ const q = await ev(() => {
          const t = __bot.run().cars.get('thief');
          const e = __game.world.anchor('ghol_parking', 736, 745);
          return [Math.round(Math.hypot(t.position.x - e.x, t.position.z - e.z)), Math.round(t.speed)];
        });
        log('thief distance to the end, speed', q);
        await ev(() => {
          const r = __bot.run(),
            g = __game,
            t = r.cars.get('thief'),
            pts = r.data.pts;
          const back = (d) => {
            let i = pts.length - 1,
              a = 0;
            while (i > 0 && a < d) {
              a += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
              i--;
            }
            const p = pts[i],
              q = pts[i + 1];
            return [p[0], p[1], Math.atan2(q[0] - p[0], q[1] - p[1])];
          };
          const T = back(190),
            P = back(220),
            y = g.world.floorAt(T[0], T[1]) + 0.8,
            h = T[2] / 2;
          t.body.setTranslation({ x: T[0], y, z: T[1] }, true);
          t.body.setRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) }, true);
          __bot.car(P[0], P[1], P[2]);
        });
      }
    });
    const a = await ev(() => {
      __bot.auto.on = false;
      return { fails: __bot.auto.fails, tele: __bot.auto.tele };
    });
    log('broke off', JSON.stringify(a.fails), 'teleports', JSON.stringify(a.tele));
  } else if (what === 'gholghola' || what === 'fight') {
    if (what === 'fight') {
      let n = 0,
        noticed = false;
      const loud = async (s) => {
        noticed ||= await ev(() => !!__bot.run()?.data?.seen);
        if (s.s === 'gholghola/sneak' && n < 30) {
          n++;
          if (n === 6) await shot('guards');
          await ev(() => {
            const g = __game,
              P = g.player,
              q = g.npcs.list.filter((x) => x.id.startsWith('guard') && !x.down)[0];
            if (!q) return;
            P.health = Math.max(P.health, 60);
            const a = q.yaw;
            if (P.position.distanceTo(q.position) > 1.7)
              P.teleport(q.position.x + Math.sin(a) * 1.1, q.position.z + Math.cos(a) * 1.1, a + Math.PI, q.position.y);
            P.camera.yaw = Math.atan2(q.position.x - P.position.x, q.position.z - P.position.z);
            g.input.mouse.leftHit = true;
          });
          await nap(0.2);
          return;
        }
        return fight(s);
      };
      await mission('gholghola', 95, loud);
      ok('guards noticed', noticed);
    } else {
      let k = 0;
      await mission('gholghola', 95, async (s) => {
        if (s.s === 'gholghola/sneak' && k < 8) {
          k++;
          await ev(() => {
            const g = __game,
              q = g.npcs.list.find((x) => x.id.startsWith('guard') && !x.down && !x.hostile),
              P = g.player;
            if (q) {
              const a = q.yaw + Math.PI;
              P.teleport(q.position.x + Math.sin(a) * 1.2, q.position.z + Math.cos(a) * 1.2, q.yaw, q.position.y);
              P.camera.yaw = q.yaw;
            }
          });
          await nap(0.3);
          if (k === 1) await shot('sneak');
          const l = await ev(() => __game.interact.current?.label?.[0]);
          if (l === 'Knock him out') {
            await ev(() => __bot.tap('KeyE'));
            ok('quiet takedown', !!(await until('guard down', () => __game.npcs.list.some((n) => n.id.startsWith('guard') && n.down), 4)), l);
            k = 9;
          }
          return;
        }
        return fight(s);
      });
    }
  } else if (what === 'light') {
    let n = 0;
    await open('qa&mission=light');
    await until('started', () => __bot.ev.some((e) => e[0] === 'mission:start'), 40);
    let seenHunters = false;
    const finale = async () => {
      await until('finale', () => __bot.scene() && document.querySelector('.b-sub:not([hidden])'), 25);
      await nap(1.2);
      await shot('finale-0');
      for (let i = 1; i < 12; i++) {
        await ev(() => __bot.tap('Enter'));
        await nap(i === 6 ? 9 : i === 8 ? 5 : 1.4);
        await shot('finale-' + i);
        if (await p.$('.b-cred')) break;
      }
    };
    const r = await play(
      330,
      async () => {
        if (!n++) await ev(autopilot);
        /* the whole way, real keys only */ if (n === 5) await shot('dusk-drive');
        if (!seenHunters && (await ev(() => __game.ui.marks.has('hunter0')))) {
          seenHunters = true;
          await nap(3);
          await shot('hunters');
        }
      },
      async (s) => s.s === 'light/light',
    );
    await ev(() => {
      __bot.auto.on = false;
    });
    ok('drive home', r);
    ok('pursuers came', seenHunters);
    await finale();
    await until('credits', () => document.querySelector('.b-cred'), 45);
    ok('credits', true);
    await nap(2.5);
    await shot('credits');
    await ev(() => __game.input.sim('Enter', true));
    await nap(5);
    await shot('credits-2');
    await ev(() => __game.input.sim('Enter', false));
    await p.keyboard.press('Escape');
    await until('free roam', () => __bot.step() === 'free', 15);
    ok('game end', await ev(() => __bot.ev.some((e) => e[0] === 'game:end')));
    ok('the last mission is saved', await saved('light'));
    await nap(1.5);
    await shot('after');
  } else if (what.startsWith('life-')) {
    for (const id of what.slice(5).split('+')) {
      const n = res.length;
      log('== ' + id);
      try {
        await life(id);
        await quiet();
      } catch (e) {
        ok('script ' + id, false, e.message.slice(0, 300));
      }
      log('RESULT', id, res.slice(n).every(Boolean) ? 'pass' : 'FAIL');
    }
  } // life-farm+wheat plays both in one page
  else if (what === 'free') {
    await ev(() => 0).catch(() => {});
    await p.addInitScript(() =>
      localStorage.setItem(
        'bamyan.save',
        JSON.stringify({ v: 1, done: ['chai', 'kachalu', 'niche', 'dust', 'gholghola', 'light'], money: 900, sherds: [], fares: 0 }),
      ),
    );
    await open('qa');
    await nap(1);
    ok('free roam', (await state()).s === 'free');
    await shot('free');
    const got = await ev(async () => {
      const g = __game,
        f = g.missions.free;
      let n = 0;
      for (const [i, o] of [...f.things]) {
        g.player.teleport(o.position.x + 0.8, o.position.z, 0, o.position.y);
        await new Promise((r) => setTimeout(r, 350));
        if (i === 0) window.__sh = o.position.toArray();
        __bot.tap('KeyE');
        await new Promise((r) => setTimeout(r, 250));
        if (!f.things.has(i)) n++;
        else console.warn('sherd', i, g.interact.current?.label);
      }
      return n;
    });
    ok('12 sherds', got === 12, got);
    await shot('sherds');
    await ev(() => {
      const g = __game,
        s = g.world.anchor('tea_seat_player', 62, -228);
      g.player.health = 30;
      g.player.teleport(s.x, s.z, s.yaw, s.y);
    });
    for (let i = 0; i < 30 && !(await ev(() => !!__game.missions.life.cur)); i++) {
      await nap(0.5);
      await ev(() => __bot.tap('KeyE'));
    }
    ok('sits down to tea', (await ev(() => __game.missions.life.cur?.info.id)) === 'tea');
    for (let i = 0; i < 40 && (await state()).hp <= 95; i++) {
      await ev(() => __bot.tap('KeyE'));
      /* one sip */ await nap(1);
    }
    ok('tea heals', (await state()).hp > 95);
    await shot('tea');
    await ev(() => __bot.tap('KeyX'));
    await until('gets up from tea', () => !__game.missions.life.cur, 15);
    await ev(() => {
      const g = __game,
        r = g.world.nearestRoad(300, -240, 60, 7).road.p;
      const v = g.vehicles.spawn('taxi', { x: r[0], z: r[2], id: 'qa', story: true });
      g.vehicles.enter(v);
    });
    await nap(0.8);
    await ev(() => __bot.tap('KeyT'));
    await nap(1);
    ok('fare offered', /Pick up/.test((await state()).o));
    await play(
      20,
      async () => ev(() => __bot.go()),
      (s) => /Drive to/.test(s.o),
    );
    await shot('fare');
    const m0 = await ev(() => __game.missions.money);
    await play(
      20,
      async () => ev(() => __bot.go()),
      () => ev((m) => __game.missions.money > m, m0),
    );
    ok('fare paid', await ev((m) => __game.missions.money > m, m0));
    await nap(0.5);
    await shot('fare-paid');
    await ev(() => __bot.tap('KeyT'));
    await nap(0.5);
    await ev(() => __game.vehicles.exit());
    await ev(() => __game.vehicles.addHeat(1.5));
    await nap(0.6);
    await shot('heat');
    await ev(() => __game.player.damage(999));
    await nap(1);
    await shot('down');
    await until('carried to tea house', () => __game.player.state === 'foot' && __game.player.health > 90, 10);
    ok('recovers', true);
    await p.keyboard.press('KeyM');
    await nap(0.5);
    await shot('map-free');
    await p.click('.b-ms >> nth=1');
    await nap(0.3);
    await p.click('.b-more button');
    await until('replay', () => __bot.ev.some((e) => e[0] === 'mission:start' && e[1] === 'kachalu'), 10);
    ok('replay from map', true);
  } else if (what === 'fail-kachalu-time' || what === 'fail-kachalu-sacks') {
    await open('qa&mission=kachalu&step=1');
    await until('driving', () => __bot.step() === 'kachalu/drive' && !!__game.player.vehicle, 15);
    await nap(1);
    if (what.endsWith('sacks'))
      for (let i = 0; i < 9 && !(await failed()); i++) {
        const t = await ev(() => {
          const v = __game.player.vehicle;
          v.body.setLinvel({ x: Math.sin(v.yaw) * 7, y: 0, z: Math.cos(v.yaw) * 7 }, true);
          return new Promise((r) =>
            setTimeout(() => {
              __game.emit('vehicle:crash', { v, power: 9, pos: __game.player.position });
              r(__game.time);
            }, 120),
          );
        });
        await until('clock runs', (q) => __game.time > q + 5.2 || __bot.run()?.over, 60, t);
      }
    else
      await ev(() => {
        const r = __bot.run();
        for (let i = 0; i < 260 && !r.over; i++) r.tick(1);
      });
    await failure(what, 8);
  } else if (what === 'book') {
    /* own keys, journal, album: the parts between the missions */
    await p.addInitScript(() => localStorage.setItem('bamyan.save', JSON.stringify({ v: 1, done: ['chai'], money: 900, sherds: [], fares: 0 })));
    await open('qa');
    await nap(1);
    const press = async (k, s = 0.6) => {
      await p.keyboard.press(k);
      await nap(s);
    };
    await press('Escape');
    await p.click('[data-id=controls]');
    await p.click('.b-sheet [role=tab] >> nth=2');
    await p.click('.b-own button:has-text("Map")');
    await press('KeyL', 0.2);
    ok('map moved to L', await ev(() => __game.settings.keys.KeyM === 'KeyL'));
    await p.click('.b-own button:has-text("Journal")');
    await press('KeyB', 0.2);
    ok('journal and bag change places', await ev(() => __game.settings.keys.KeyJ === 'KeyB' && __game.settings.keys.KeyB === 'KeyJ'));
    await p.click('.b-own button:has-text("Run")');
    await press('Escape', 0.2);
    ok('Esc leaves the key and the page', await ev(() => !!document.querySelector('.b-own') && !__game.settings.keys.ShiftLeft));
    await press('Escape');
    await press('Escape');
    await press('KeyM');
    ok('the old key does nothing', await ev(() => !document.querySelector('.b-map')));
    await press('KeyL');
    ok('the new key opens the map', await ev(() => !!document.querySelector('.b-map')));
    await press('KeyL');
    await press('KeyB');
    ok(
      'journal by groups',
      await ev(() => document.querySelectorAll('.b-book h3').length > 3 && !!document.querySelector('.b-book .tale')),
      await ev(() => [...document.querySelectorAll('.b-book h3')].map((h) => h.textContent).join(', ')),
    );
    ok('hint shows the new key', await ev(() => /B closes/.test(document.querySelector('.b-book .foot').textContent)));
    await p.click('.b-book .act >> nth=8');
    await nap(0.5);
    ok('a line sets the marker', await ev(() => !!__game.ui.waypoint && !__game.paused));
    await press('Escape');
    await p.click('[data-id=controls]');
    await p.click('.b-sheet .b-btn');
    ok('standard keys again', await ev(() => !Object.keys(__game.settings.keys).length));
    await press('Escape');
    await press('Escape');
    await press('KeyP', 1);
    const look = ev(() => window.__look?.());
    await look;
    await p.mouse.click(600, 375);
    await nap(0.3);
    await ev(() => window.__look?.());
    await nap(1.5);
    await press('KeyP', 1);
    await press('KeyJ');
    await p.click('.b-book [role=tab] >> nth=3');
    await nap(0.8);
    ok('the picture is in the album', (await p.$$('.b-book .prints button')).length >= 1);
    await shot('album');
  } else if (what === 'fail-dust') {
    await open('qa&mission=dust');
    await until('driving', () => __bot.step() === 'dust/chase' && __game.player.vehicle && document.querySelector('.b-obj').innerText.includes('Stay'), 15);
    await nap(1);
    await failure('fail-dust', 45);
  } else if (what === 'fail-car' || what === 'fail-light') {
    const id = what === 'fail-car' ? 'dust' : 'light';
    await open('qa&mission=' + id);
    await until('driving', () => __game.player.vehicle && __bot.goal(), 15);
    await nap(1.5);
    await ev(() => __game.player.vehicle.damage(9999));
    await failure(what, 8);
  } else if (what === 'fail-dead') {
    await open('qa&mission=gholghola');
    await until('on foot', () => /ruins/.test(__bot.obj()), 15);
    await nap(1.5);
    await ev(() => __game.player.damage(9999));
    await failure('fail-dead', 8);
  } else if (CHAPTER2[what] ?? JOBS[what])
    await (CHAPTER2[what] ?? JOBS[what])({
      p,
      ev,
      nap,
      shot,
      until,
      ok,
      log,
      open,
      play,
      mission,
      passed,
      failed,
      failure,
      saved,
      autopilot: async (own) => {
        await ev(bots);
        if (own) await ev(own);
        await ev(autopilot);
      },
      state,
    });
  else ok('unknown scenario ' + what, false);
} catch (e) {
  ok('script', false, e.message.slice(0, 500));
} finally {
  for (const [t, n] of [...errs].slice(0, 12)) console.log(`(${n}x)`, t);
  console.log(JSON.stringify(await ev(() => ({ fps: Math.round(__game.engine.fps), calls: __game.engine.renderer.info.render.calls })).catch(() => ({}))));
  const cut = await ev(() => __game.ui.talk.cut).catch(() => []);
  if (cut?.length) console.log(`cut off before anybody could read them: ${cut.map((c) => c.slice(0, 60)).join(' | ')}`);
  const raw = await ev(() => __game.engine.gate.raw).catch(() => []);
  if (raw.length) console.log(`not prepared while loading: ${raw.map((r) => r.name + (r.kind ? '' : ' (by hand)')).join(', ')}`);
  /* each may halt the game on a computer that is new to it, see first.mjs; LEARN=1 cures the usual ones */ const cold = await ev(() => [
    ...(__audio.m.cold ?? []),
  ]).catch(() => []);
  if (cold.length) console.log(`sounds that nobody fetched before they were asked for: ${cold.join(' ')}`);
  if (process.env.LEARN) learn(raw);
  if (PACE) {
    const w = await ev(() => __pace).catch(() => null);
    if (w) {
      console.log(`pictures a second ${((1000 * w.n) / w.sum).toFixed(1)}, halts over 120 ms: ${w.halts.length}`);
      for (const h of w.halts) console.log('  ' + h.join(' | '));
    }
  }
  console.log(what, res.every(Boolean) ? 'ALL PASS' : 'FAILED', T() + ' s');
  await b.close();
}
