// The test fight at the crossroads (?qa&try=post): a robot plays old, new and aim from the start to the card. BLIND=1 FAST=4 LONG=20 node tools/qa/post.mjs <outdir> [fights=3] [jobs=play,again,keys,roof,pics]
// play: `fights` times each of old/old, new/new, aim/new. WITH=new:old,old:new names other pairs (version:place). again: 20 restarts in a row, everything counted. keys: N, Shift+N, lens, bob, Enter. pics: whole pictures at the moments in PICS (start,bags,crate,west,north,east,south,roof,card), VERSION and PLACE choose, HOUR another hour. own: the job that the file JOB makes out of { p, ev, pic, log, ok, out, room }.
// It proves the rules, never how it looks, sounds or feels.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/post', many = '3', jobs = 'play,again,keys'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(),
  log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
/** Runs in the page: a simple hand that looks at the next man it sees, shoots in short bursts and hides when it is hurt. */
async function robot() {
  const g = window.__game,
    P = g.player,
    I = g.input,
    V3 = P.position.constructor,
    { combat } = await import('/src/combat/index.ts'),
    { minds } = await import('/src/combat/mind/index.ts'),
    { next } = await import('/src/core/next.ts'),
    { MADE } = await import('/src/combat/stuff.ts'),
    w = combat(g),
    held = new Set();
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    a = new V3(),
    b = new V3(),
    post = () => window.__post,
    R = (window.__R = { on: false, told: '', log: {} });
  const hold = (...k) => {
      for (const q of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) {
        const on = k.includes(q);
        if (on !== held.has(q)) {
          I.sim(q, on);
          if (on) held.add(q);
          else held.delete(q);
        }
      }
    },
    last = {},
    ups = [];
  const tap = (R.tap = (k, every = 0.6) => {
      if (g.time - (last[k] ?? -9) < every) return;
      last[k] = g.time;
      I.sim(k, true);
      ups.push([k, 3]);
    }),
    low = (on) => {
      if (P.crouching !== on) tap('KeyC', 0.5);
    };
  let side = 0,
    sideT = 0,
    px = 0,
    pz = 0,
    mt = 0,
    hurt = false,
    spot = null,
    spotT = 0,
    seen = 0,
    burst = 0,
    rest = 0,
    way = null,
    foeT = 0,
    off = null;
  const go = (q, run, stop = 0.6) => {
    const p = P.position,
      d = flat(p, q);
    P.camera.yaw += wrap(Math.atan2(q.x - p.x, q.z - p.z) - P.camera.yaw) * 0.3;
    if (d < stop) {
      hold();
      return d;
    }
    if (g.time - mt > 1) {
      if (Math.hypot(p.x - px, p.z - pz) < 0.35) {
        side = side === 'KeyD' ? 'KeyA' : 'KeyD';
        sideT = g.time + 0.8;
        tap('Space', 1);
      }
      px = p.x;
      pz = p.z;
      mt = g.time;
    }
    hold('KeyW', g.time < sideT ? side : '', run ? 'ShiftLeft' : '');
    return d;
  };
  const trek = (q, run, stop) => {
    if (!way || flat(way.to, q) > 4 || g.time - way.t > 4)
      way = { to: { x: q.x, z: q.z }, t: g.time, i: 0, job: minds(g).ground.way(P.position.clone(), a.set(q.x, g.world.floorAt(q.x, q.z), q.z).clone()) };
    const W = way.job?.done ? way.job.out?.way : null;
    if (!W?.length || flat(P.position, q) < stop) return go(q, run, stop);
    while (way.i < W.length - 1 && flat(P.position, W[way.i]) < 0.8) way.i++;
    go(W[way.i], run, 0.4);
    return flat(P.position, q);
  };
  const wall = (p, q, y0, y1) => {
    a.copy(p);
    a.y += y0;
    b.copy(q);
    b.y += y1;
    const l = a.distanceTo(b);
    return !!g.physics.raycast(a, b.sub(a).normalize().clone(), l - 0.5, 3);
  };
  const look = (q, k = 0.25) => {
    g.camera.getWorldDirection(b);
    a.subVectors(q, g.camera.position).normalize();
    const y = wrap(Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z)),
      e = Math.asin(a.y) - Math.asin(b.y);
    P.camera.yaw += y * k;
    P.camera.pitch += e * k;
    return Math.hypot(y, e);
  };
  const foes = () =>
    post()
      .runners.filter((r) => r.s?.alive && r.stage !== 'wait')
      .map((r) => r.s);
  const PATH = [
    [222, -229.8],
    [229, -231.6],
    [234, -233.4],
    [240, -235],
    [246, -236.8],
    [252.6, -238.2],
  ];
  let k = 0;
  const think = (dt) => {
    for (const u of [...ups])
      if (--u[1] <= 0) {
        I.sim(u[0], false);
        ups.splice(ups.indexOf(u), 1);
      }
    const T = post();
    if (!R.on || !T) return;
    const L = R.log;
    I.mouse.left = false;
    if (T.state === 'walk') {
      if (R.state !== 'walk') {
        k = 0;
        hurt = false;
        spot = null;
        L.walk = 0;
        low(false);
        I.mouse.right = false;
      }
      L.walk += dt;
      if (k < PATH.length) {
        const [x, z] = PATH[k];
        if (go({ x, z }, L.walk > 40, k === PATH.length - 1 ? 0.6 : 1) < (k === PATH.length - 1 ? 0.6 : 1)) k++;
      } else {
        hold();
        if (next.on) tap('KeyV', 2);
        else if (L.walk > 45) go({ x: 253.4, z: -238.6 }, false, 0.3);
      }
    } else if (T.state === 'fight') fight(dt, T, L);
    else {
      hold();
      I.mouse.right = false;
    }
    R.state = T.state;
  };
  const fight = (dt, T, L) => {
    const F = foes(),
      p = P.position,
      see = F.filter((f) => !wall(p, f.position, P.crouching ? 1.1 : 1.6, f.crouching ? 1 : 1.5)).sort((x, y) => flat(x.position, p) - flat(y.position, p));
    L.frames = (L.frames ?? 0) + 1;
    const near = see.filter((f) => flat(f.position, p) < 45).map((f) => Math.atan2(f.position.x - p.x, f.position.z - p.z));
    if (near.some((x, i) => near.some((y, j) => j > i && Math.abs(wrap(x - y)) > 2.1))) L.opp = (L.opp ?? 0) + 1;
    if (P.health < 45) hurt = true;
    else if (P.health > 85) hurt = false;
    const gun = w.guns.now;
    if (!gun) {
      I.mouse.right = false;
      hold();
      return;
    }
    if (hurt || (gun.rounds === 0 && see.length)) {
      if (gun.rounds < 12) tap('KeyR', 1.5);
      I.mouse.right = false;
      R.told = 'hide';
      if (!spot || g.time - spotT > 4) {
        spotT = g.time;
        let best = -99;
        for (let i = 0; i < 48; i++) {
          const u = (i / 48) * 6.283,
            l = 2 + (i % 4) * 3,
            x = p.x + Math.sin(u) * l,
            z = p.z + Math.cos(u) * l,
            y = g.world.floorAt(x, z, p.y + 0.6);
          if (Math.abs(y - p.y) > 0.7) continue;
          const q = new V3(x, y, z);
          if (wall(p, q, 0.7, 0.7)) continue;
          let s = -l * 0.4 - Math.hypot(x - 251, z + 236) * 0.15;
          for (const f of F.slice(0, 4)) if (wall(f.position, q, 1.5, 0.9)) s += 8;
          if (s > best) {
            best = s;
            spot = q;
          }
        }
      }
      if (spot && flat(p, spot) > 0.7) {
        low(false);
        go(spot, true, 0.6);
      } else {
        hold();
        low(true);
      }
      return;
    }
    low(false);
    const f = see[0];
    if (!f) {
      I.mouse.right = false;
      seen += dt;
      burst = 0;
      foeT = 0;
      if (gun.rounds < 16) tap('KeyR', 2);
      const q = F.sort((x, y) => flat(x.position, p) - flat(y.position, p))[0];
      R.told = 'look';
      if (q && seen > 6) trek(q.position, false, 10);
      else {
        hold();
        if (q)
          look(
            a
              .clone()
              .copy(q.position)
              .setY(q.position.y + 1.2),
            0.08,
          );
      }
      return;
    }
    seen = 0;
    hold();
    foeT += dt;
    I.mouse.right = true;
    R.told = 'aim';
    /* he misses as often as the hand in the simulation does */ if (rest <= 0 && !burst && off === null) {
      const d = flat(f.position, p),
        q = (f.velocity.lengthSq() > 2 ? 0.5 : 1) * Math.max(0.08, 0.66 - d * 0.013);
      off = Math.random() < q ? 0 : (0.4 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1);
    }
    const at = f.chest(new V3()),
      y9 = Math.atan2(at.x - p.x, at.z - p.z);
    at.x += Math.cos(y9) * (off ?? 0);
    at.z -= Math.sin(y9) * (off ?? 0);
    const e = look(at, 0.16);
    if ((rest -= dt) > 0) return;
    if (foeT > 0.45 && e < 0.03) {
      I.mouse.left = true;
      if (!burst) I.mouse.leftHit = true;
      if ((burst += dt) > 0.36) {
        burst = 0;
        rest = 0.35;
        off = null;
      }
    }
  };
  g.on('combat:shot', (e) => {
    if (e.by && e.by !== w.me && e.by.side === 'them') {
      const L = R.log;
      (L.dist ??= []).push(flat(e.by.position, P.position));
      L.first ??= post().t;
    }
  });
  /* between two frames: a key pressed inside one would be forgotten before the mission looks */ let t9 = g.time;
  const loop = () => {
    const dt = g.time - t9;
    t9 = g.time;
    if (dt > 0)
      try {
        think(dt);
      } catch (e) {
        R.on = false;
        console.error('robot', e.stack);
      }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  R.until = (secs, f) =>
    new Promise((ok) => {
      const t = g.time;
      const on = () => {
        if (f?.()) return (w.also.delete(on), ok(+(g.time - t).toFixed(2)));
        if (g.time - t > secs) {
          w.also.delete(on);
          ok(null);
        }
      };
      w.also.add(on);
    });
  R.count = () => {
    let all = 0,
      lit = 0;
    g.scene.traverse((o) => {
      all++;
      if (o.isLight) lit++;
    });
    const W = g.physics.world;
    return {
      children: g.scene.children.length,
      all,
      lights: lit,
      colliders: W.colliders.len(),
      bodies: W.bodies.len(),
      fighters: w.fighters.list.length,
      men: w.men.size,
      minds: minds(g).men?.size ?? 0,
      people: g.npcs.list.length,
      cars: g.vehicles.list.length,
      drops: w.drops.list.length,
      before: g.engine.before.length,
      also: w.also.size,
      made: MADE.size,
      marks: g.ui.marks.size,
      geometries: g.engine.renderer?.info.memory.geometries ?? 0,
    };
  };
  R.set = async (v, place) => {
    next.version = v;
    next.place = place;
    await post().restart();
    await R.until(4, () => post().state === 'walk');
  };
  R.strike = (s, z = 'chest') => s.take({ at: s.chest(new V3()), dir: new V3(1, 0, 0), zone: z, bone: 'Spine2', damage: 999, power: 1, by: w.me });
  const say = g.ui.say.bind(g.ui);
  R.lines = [];
  g.ui.say = (who, l, ...r) => {
    if (who === 'Sohrab') R.lines.push(`${post().t.toFixed(0)}:${l[0]}`);
    return say(who, l, ...r);
  };
  Object.assign(R, { g, P, w, next, foes, look, V3, minds });
}
const srv = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  logLevel: 'error',
  cacheDir: process.env.VITE_CACHE,
  server: { port: 5580 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
let bad = 0,
  errors = [];
const mid = (l, q = 0.5) => {
  const s = [...l].sort((x, y) => x - y);
  return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(1) : null;
};
try {
  const p = await b.newPage({
    viewport: { width: +(process.env.WIDE ?? 1280), height: Math.round((+(process.env.WIDE ?? 1280) * 9) / 16) },
    deviceScaleFactor: +(process.env.DPR ?? 1),
  });
  p.on('pageerror', (e) => {
    bad++;
    errors.push(e.message);
    log('PAGEERROR', (e.stack ?? e.message).slice(0, 700));
  });
  p.on('console', (m) => {
    if (m.type() === 'error' || /warm-up|first draw/.test(m.text())) {
      bad++;
      errors.push(m.text());
      log('ERROR', m.text().slice(0, 500));
    }
  });
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&try=post&t=${process.env.HOUR ?? 21.6}&quality=${process.env.QUALITY ?? 'high'}${process.env.MORE ?? ''}`, {
    timeout: 90000,
  });
  await p.waitForFunction('window.__ready', null, { timeout: 500000 });
  log('ready');
  await p.waitForFunction('window.__post?.state === "walk"', null, { timeout: 120000 });
  log('at the start');
  await p.evaluate(robot);
  const ev = (f, a) => p.evaluate(f, a),
    ok = (n, v, d) => {
      if (!v) bad++;
      log(v ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? ''));
    };
  /** drawing takes 3 GB more: with a second game beside it the machine would kill one of them */ const room = async (gb = +(process.env.ROOM ?? 4.5)) => {
    for (let i = 0; i < 240; i++) {
      let k = 99;
      try {
        k = +fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/)[1] / 1e6;
      } catch {
        /* no such file on a Mac */
      }
      if (k > gb) return;
      if (!i) log('waiting for memory', k.toFixed(1));
      await new Promise((r) => setTimeout(r, 1000));
    }
  };
  const pic = async (n) => {
    await room();
    await ev(async () => {
      window.__was = window.__speed;
      window.__speed = 1;
      for (let i = 0; i < 2; i++) await window.__look?.();
      window.__speed = 0;
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, timeout: 240000 }).catch((e) => log('no picture', n, e.message.slice(0, 60)));
    await ev(() => {
      window.__speed = window.__was;
    });
    log('picture', n);
  };
  const J = {
    async play() {
      const sets = (process.env.WITH ?? 'old:old,new:new,aim:new').split(',').map((q) => q.split(':'));
      for (const [v, place] of sets) {
        const all = [];
        for (let i = 0; i < +many; i++) {
          const e0 = errors.length,
            r = await ev(
              async ([v, place]) => {
                const { until } = __R,
                  T = __post;
                __R.on = false;
                __R.log = {};
                await __R.set(v, place);
                T.words.log.length = 0;
                __R.lines = [];
                const n0 = T.starts;
                __R.on = true;
                const s = await until(260, () => T.state === 'card' || T.state === 'lost');
                __R.on = false;
                const L = __R.log;
                return {
                  s,
                  state: T.state,
                  won: T.won,
                  secs: T.secs,
                  shots: T.shots,
                  hits: T.hits,
                  hurts: T.hurts,
                  begun: T.begun,
                  came: T.came,
                  walk: L.walk,
                  first: L.first,
                  dist: L.dist ?? [],
                  opp: (L.opp ?? 0) / (L.frames || 1),
                  latif: [...new Set(__R.lines)],
                  said: T.words.log.map((q) => `${q.id.slice(5)} ${q.text}`),
                  left: T.left,
                  sheet: document.querySelector('.pt-card')?.innerText.replace(/\s+/g, ' '),
                  starts: T.starts - n0,
                  told: __R.told,
                  p: [__R.P.position.x, __R.P.position.z],
                };
              },
              [v, place],
            );
          r.errors = errors.length - e0;
          all.push(r);
          log(
            `${v}/${place} ${i + 1}`,
            r.state,
            r.won ? 'won' : r.state === 'lost' ? 'fell' : 'time over',
            `${r.secs.toFixed(0)} s, walk ${r.walk?.toFixed(0)} s, waves begin ${r.begun.map((x) => x.toFixed(0)).join('/')} come ${r.came.map((x) => x?.toFixed(1)).join('/')}, first shot ${r.first?.toFixed(1)}, ${r.hits}/${r.shots} hits, hit ${r.hurts}x, from ${mid(r.dist)} m, opposite ${(r.opp * 100).toFixed(1)} %, left ${r.left}, Latif: ${r.latif.join(' ') || '-'} men: ${r.said.join('; ') || '-'}`,
            r.sheet ? `card: ${r.sheet}` : `at ${r.p.map((x) => x.toFixed(0))} ${r.told}`,
          );
        }
        const D = all.flatMap((r) => r.dist);
        ok(
          `${v}/${place}: ${all.length} fights ended`,
          all.every((r) => r.state !== 'walk' && r.state !== 'fight'),
          {
            won: all.filter((r) => r.won).length,
            fell: all.filter((r) => r.state === 'lost').length,
            over: all.filter((r) => r.state === 'card' && !r.won).length,
            secs: mid(all.map((r) => r.secs)),
            dist: [mid(D, 0.1), mid(D), mid(D, 0.9)],
            opposite: +((100 * all.reduce((x, r) => x + r.opp, 0)) / all.length).toFixed(1),
            hits: +(all.reduce((x, r) => x + r.hurts, 0) / all.length).toFixed(1),
            errors: all.reduce((x, r) => x + r.errors, 0),
          },
        );
      }
    },
    async again() {
      const n = +(process.env.TIMES ?? 20),
        r = await ev(async (n) => {
          const { until, count, set, w } = __R,
            T = __post,
            at = [];
          __R.on = false;
          await set('new', 'new');
          await until(2);
          const first = count();
          let slow = 0;
          for (let i = 0; i < n; i++) {
            void w.guns.draw(w.guns.own[0]);
            await until(4, () => T.state === 'fight');
            await until(i % 5 === 4 ? 16 : 5);
            T.lost({ dir: new __R.V3(1, 0, 0) });
            const t = await until(6, () => T.state === 'walk' && !T.busy);
            slow = Math.max(slow, t ?? 99);
            await until(1);
            at.push(count());
          }
          await until(3);
          return { first, last: count(), slow, at };
        }, n),
        keys = Object.keys(r.first),
        off = keys.filter((k) => r.first[k] !== r.last[k]);
      ok(`${n} restarts leave nothing behind`, !off.length, { off: Object.fromEntries(off.map((k) => [k, r.at.map((q) => q[k])])), ...r.last });
      ok('back at the start within 2 s after he falls', r.slow <= 2, r.slow);
      const q = await ev(async () => {
        const { until, count, set } = __R;
        const a = [];
        for (let i = 0; i < 3; i++) {
          await set('old', 'old');
          await until(1);
          a.push(count());
          await set('new', 'new');
          await until(2);
          a.push(count());
        }
        return a;
      });
      const o2 = keys.filter((k) => q[1][k] !== q[5][k] || q[0][k] !== q[4][k]);
      ok('changing the place back and forth leaves nothing behind', !o2.length, Object.fromEntries(o2.map((k) => [k, q.map((x) => x[k])])));
    },
    async keys() {
      const r = await ev(async () => {
        const { until, tap, next, set, P, g } = __R,
          T = __post,
          o = {},
          go = async (k) => {
            tap(k, 0);
            await until(0.2);
            await until(4, () => T.state === 'walk' && !T.busy);
            return `${next.version}/${next.place}`;
          };
        __R.on = false;
        await set('old', 'old');
        o.n = [await go('KeyN'), await go('KeyN'), await go('KeyN')];
        g.input.sim('ShiftLeft', true);
        o.shift = [await go('KeyN'), await go('KeyN')];
        g.input.sim('ShiftLeft', false);
        o.edge = document.querySelector('.pt-edge').textContent;
        const l = next.lens;
        tap('Equal', 0);
        await until(0.3);
        o.lens = [l, next.lens, document.querySelector('.pt-short').textContent];
        tap('Minus', 0);
        await until(0.3);
        o.lens.push(next.lens);
        tap('Digit0', 0);
        await until(0.3);
        o.bob = next.bob;
        tap('Digit0', 0);
        await until(0.3);
        o.p = [P.position.x.toFixed(1), P.position.z.toFixed(1)];
        T.lost(null);
        await until(0.1);
        tap('Enter', 0);
        o.enter = await until(3, () => T.state === 'walk');
        return o;
      });
      ok(
        'keys',
        r.n.join() === 'new/new,aim/new,old/old' &&
          r.shift.join() === 'old/new,old/old' &&
          r.lens[1] === r.lens[0] + 5 &&
          r.lens[3] === r.lens[0] &&
          r.bob === 0 &&
          r.enter < 2,
        r,
      );
    },
    /** by the two blocks in the alley onto the roof, on foot */
    async roof() {
      const r = await ev(async () => {
        const { until, tap, set, P, g } = __R,
          up = [],
          H = () => +(P.position.y - y0).toFixed(1);
        __R.on = false;
        await set('new', 'new');
        P.teleport(243.1, -214.4, Math.PI);
        P.camera.reset(Math.PI);
        await until(0.4);
        const y0 = P.position.y;
        const climb = async (yaw, high) => {
          P.camera.yaw = yaw;
          g.input.sim('KeyW', true);
          for (let i = 0; i < 12 && H() < high; i++) {
            tap('Space', 0.5);
            await until(0.3);
            up.push(H());
          }
          g.input.sim('KeyW', false);
          await until(0.9);
        };
        await climb(Math.PI, 0.9);
        await climb(Math.PI, 1.8);
        await climb(Math.PI / 2, 3.4);
        return { up, high: H(), at: [P.position.x.toFixed(1), P.position.z.toFixed(1)] };
      });
      ok('onto the roof by the two blocks', r.high > 3.2, r);
    },
    async pics() {
      const want = (process.env.PICS ?? 'start,crate,west,north,east,south,card').split(','),
        v = process.env.VERSION ?? 'new',
        place = process.env.PLACE ?? 'new';
      await ev(
        async ([v, place]) => {
          __R.on = false;
          await __R.set(v, place);
          await __R.until(1);
        },
        [v, place],
      );
      if (want.includes('start')) await pic('start');
      const stand = (x, z, tx, tz, pitch = -0.06) =>
        ev(
          ([x, z, tx, tz, e]) => {
            const { P, g } = __R;
            P.teleport(x, z, Math.atan2(tx - x, tz - z), g.world.floorAt(x, z));
            P.camera.reset(Math.atan2(tx - x, tz - z));
            P.camera.pitch = e;
          },
          [x, z, tx, tz, pitch],
        );
      if (want.includes('bags')) {
        await stand(224.5, -230.6, 240, -235);
        await ev(() => __R.until(0.6));
        await pic('bags');
      }
      if (want.includes('crate')) {
        await stand(248.6, -236.8, 253.6, -239.4, -0.12);
        await ev(() => __R.until(0.8));
        await pic('crate');
      }
      if (want.includes('roof')) {
        await stand(245.5, -213, 243, -218);
        await ev(() => __R.until(0.6));
        await pic('roof');
      }
      await stand(252.6, -238.2, 223, -224.6);
      await ev(async () => {
        const { w, until } = __R;
        w.guns.draw(w.guns.own[0]);
        w.me.take = () => null;
        await until(4, () => __post.state === 'fight');
      });
      const W = await ev(() => __post.space.waves.map((q) => ({ id: q.id, at: q.men[0].at }))),
        SAY = +(process.env.LATER ?? 0.8);
      const FROM = { west: [252.6, -238.2], north: [243.6, -235], east: [249.5, -232.8], south: [243, -233.5], ring: [252.6, -238.2], more: [252.6, -238.2] };
      for (const [i, q] of W.entries()) {
        /* he stands where he sees this way in, holds the gun up and follows them */ const t = await ev(
          async ([i, late, at, to, aim]) => {
            const { until, P, g, look, V3, strike } = __R,
              T = __post;
            for (let k = 0; k < 300 && T.came[i] === undefined; k++) {
              for (const r of T.runners) if (r.s?.alive && r.stage === 'on' && T.space.waves.indexOf(r.wave) < i) strike(r.s);
              await until(0.25);
            }
            const y = Math.atan2(to[0] - at[0], to[1] - at[1]);
            P.teleport(at[0], at[1], y);
            P.camera.reset(y);
            g.input.mouse.right = aim;
            const c = new V3(),
              mine = T.runners.filter((r) => r.n && T.space.waves.indexOf(r.wave) === i);
            let e = 9;
            for (let k = 0; k < late * 30; k++) {
              c.set(0, 0, 0);
              for (const r of mine) c.add(r.n.position);
              c.divideScalar(mine.length);
              c.y += 1.2;
              e = look(c, 0.3);
              await until(0.03);
            }
            return {
              begun: +T.begun[i].toFixed(1),
              came: +T.came[i]?.toFixed(1),
              off: +e.toFixed(2),
              men: mine.map((r) => [r.n.position.x.toFixed(1), r.n.position.z.toFixed(1), r.n.position.distanceTo(P.position).toFixed(0) + ' m'].join()),
            };
          },
          [i, SAY, FROM[q.id], q.at, !process.env.NOAIM],
        );
        log(q.id, JSON.stringify(t));
        if (want.includes(q.id)) await pic(q.id);
        await ev(
          ([i]) => {
            __R.g.input.mouse.right = false;
            for (const r of __post.runners) if (r.s?.alive && r.wave === __post.space.waves[i]) __R.strike(r.s);
          },
          [i],
        );
      }
      if (want.includes('card')) {
        await ev(() => __R.until(20, () => __post.state === 'card'));
        await ev(() => __R.until(0.6));
        await pic('card');
      }
    },
  };
  if (process.env.JOB) J.own = (await import(path.resolve(process.env.JOB))).default({ p, ev, pic, log, ok, out, room });
  for (const k of jobs.split(',')) await J[k]();
} catch (e) {
  bad++;
  log('ERROR', e.stack.slice(0, 900));
} finally {
  await b.close();
  await srv.close();
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
