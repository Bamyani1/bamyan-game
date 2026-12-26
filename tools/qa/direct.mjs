// The view and the clock in a fight, in numbers and pictures (src/fight/direct.ts, the shake and the cuts in src/actors/camera.ts):
//   how far a blow, a hit and a blast move and turn the view at Full, Less and Off; the slow moment for the last man and every way out of it; how fast the hand turns the view meanwhile; the jump of the view out of a scene and into one, cut and glided.
// node tools/qa/direct.mjs [feel frame last ways hand cuts]   nothing = all of them
//   --out dir   numbers.json and the sheets, default work/direct
//   --pics      also film strips from the game's own camera: a hard blow, the last man with fists and with guns, dust under a falling body, the way out of a scene (slow without a graphics chip)
// The clock is moved by hand, 60 steps a second, so the numbers are the same on every computer. Works in the cloud. Exit 1 when a rule is broken.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  OUT = path.resolve(opt('--out', path.join(ROOT, 'work/direct'))),
  names = av.filter((a, i) => !a.startsWith('--') && av[i - 1] !== '--out');

async function stage({ PICS, PW, PH, COLS }) {
  const g = window.__game,
    I = g.input,
    T = window.THREE,
    P = g.player,
    cam = P.camera,
    c = g.camera,
    C = window.__clock,
    e = g.engine,
    draw = e.render.bind(e),
    { combat } = await import('/src/combat/index.ts'),
    { soldier } = await import('/src/combat/soldier.ts'),
    { minds } = await import('/src/combat/mind/index.ts'),
    w = combat(g),
    V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
    F = 60,
    DEG = 57.29578;
  let look = false,
    seed = 7,
    ids = 0,
    even = false;
  e.dynamic = false;
  e.render = (dt) => {
    if (look) draw(dt);
  };
  /* even: no luck in it, nobody blocks or falls by chance */ Math.random = () => {
    if (even) return 0.5;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** What the last word on the picture did to it in this frame: glide, push and shake together. */
  const was = { p: V(), q: new T.Quaternion(), f: 0 },
    did = { cm: 0, deg: 0, fov: 0 },
    apply = cam.applyShake.bind(cam);
  cam.applyShake = (dt) => {
    was.p.copy(c.position);
    was.q.copy(c.quaternion);
    was.f = c.fov;
    apply(dt);
    did.cm = was.p.distanceTo(c.position) * 100;
    did.deg = was.q.angleTo(c.quaternion) * DEG;
    did.fov = c.fov - was.f;
  };
  const yaw = Math.PI / 2,
    X = 300,
    Z = -236,
    ahead = (d, s = 0) => [X + Math.sin(yaw) * d + Math.cos(yaw) * s, Z + Math.cos(yaw) * d - Math.sin(yaw) * s],
    r1 = (x) => Math.round(x * 10) / 10,
    r2 = (x) => Math.round(x * 100) / 100,
    ms = (n) => Math.round((n * 1000) / F);
  const calm = (n) => {
      n.cool = 99;
    },
    strike = (n, clip, heavy) => {
      n.c.turn = n;
      n.mode = 'close';
      n.mt = 0;
      n.heavy = heavy;
      n.clip = clip;
    };
  const place = async () => {
    g.setPaused(false);
    if (cam.mode === 'cinematic') cam.release({ cut: true });
    P.respawn?.(X, Z, 0);
    g.vehicles.wanted = 0;
    P.teleport(X, Z, yaw);
    cam.yaw = yaw;
    cam.pitch = -0.12;
    P.hits = 0;
    P.combo = 0;
    P.safe = 0;
    P.health = P.maxHealth;
    for (const n of [...g.npcs.list]) n.remove();
    w.clear();
    seed = 7;
  };
  const man = async (d, s = 0, hp = 500) => {
    const [x, z] = ahead(d, s),
      n = g.npcs.spawn({ model: 'looter_a', x, z, yaw: yaw + Math.PI, id: 'duel' + ids++, story: true, health: hp });
    for (let k = 0; k < 300 && !n.rig; k++) await C.step();
    n.setHostile(true, { aggro: 40 });
    n.alert = true;
    n.home = [x, z];
    return n;
  };
  const hold = (l) => () => {
    for (const n of l)
      if (!n.down) {
        n.position.x = n.home[0];
        n.position.z = n.home[1];
        n.vx = n.vz = 0;
        calm(n);
      }
  };
  /** A sheet of pictures from the game's own camera. */
  const sheet = (n) => {
    const cv = document.createElement('canvas'),
      x = cv.getContext('2d');
    cv.width = COLS * PW;
    cv.height = Math.ceil(n / COLS) * PH;
    x.font = '15px sans-serif';
    let k = 0;
    return {
      cv,
      add(text) {
        const a = (k % COLS) * PW,
          b = ((k / COLS) | 0) * PH;
        k++;
        x.drawImage(e.canvas, a, b, PW, PH);
        x.fillStyle = '#000a';
        x.fillRect(a, b, Math.min(PW, 12 + text.length * 8), 22);
        x.fillStyle = '#fff';
        x.fillText(text, a + 5, b + 16);
      },
      url: () => cv.toDataURL('image/jpeg', 0.9),
    };
  };
  /** Runs `n` frames; `shot(i)` says which ones are drawn, `tag(i)` what is written on them. */
  const run = async (n, before, after, pics) => {
    const S = pics && PICS ? sheet(pics.n) : null;
    for (let i = 0; i < n; i++) {
      const p = !!S && pics.shot(i);
      look = p;
      await C.step(
        () => before?.(i),
        () => {
          after?.(i);
          if (p) S.add(pics.tag(i));
        },
      );
    }
    look = false;
    return S?.url() ?? null;
  };
  const news = () => {
    const l = [],
      off = ['fight:start', 'fight:end', 'fight:last'].map((k) =>
        g.on(k, (x) => l.push([k, r2(g.time), JSON.stringify(x, (q, v) => (v && v.isVector3 ? undefined : v))])),
      );
    return { l, off: () => off.forEach((f) => f()) };
  };

  // ---- push and shake ----
  const FEEL = { light: 'his light blow lands', hard: 'his kick lands', taken: 'a fist hits him', blast: 'a blast 6 m in front of him' };
  const feel = async (what, S, pics, at) => {
    await place();
    const n = what === 'blast' ? null : await man(what === 'taken' ? 1.3 : 1.25),
      keep = hold(n ? [n] : []);
    for (let k = 0; k < 70; k++) await C.step(keep);
    const kick = cam.kick,
      shake = cam.shake;
    g.settings.shake = S === 'none' ? 1 : S;
    if (S === 'none') cam.kick = cam.shake = () => {};
    const o = { cm: 0, deg: 0, fov: 0 };
    let a = -1,
      b = -1,
      hit = -1;
    even = true;
    const off = [
      g.on('player:punch', (x) => {
        if (x.hit && hit < 0) hit = 1e3;
      }),
      g.on('player:damage', () => {
        if (hit < 0) hit = 1e3;
      }),
      g.on('combat:blast', () => {
        if (hit < 0) hit = 1e3;
      }),
    ];
    const url = await run(
      110,
      (i) => {
        if (hit === 1e3) hit = i - 1;
        if (i === 10) {
          if (what === 'light') I.mouse.leftHit = true;
          if (what === 'hard') I.mouse.rightHit = true;
          if (what === 'taken') strike(n, 'punch_r', false);
          if (what === 'blast') {
            const [x, z] = ahead(6);
            w.blast(V(x, P.position.y + 0.3, z), 6.5, 30, null);
          }
        } else if (n && (what !== 'taken' || n.mode === 'circle')) calm(n);
      },
      (i) => {
        o.cm = Math.max(o.cm, did.cm);
        o.deg = Math.max(o.deg, did.deg);
        if (Math.abs(did.fov) > Math.abs(o.fov)) o.fov = did.fov;
        if (did.cm > 0.02 || did.deg > 0.01) {
          if (a < 0) a = i;
          b = i;
        }
      },
      pics && { n: 16, shot: (i) => i >= at - 4 && i < at + 28 && (i - at) % 2 === 0, tag: (i) => `${ms(i - at)} ms  ${r1(did.cm)} cm ${r2(did.deg)}°` },
    );
    off.forEach((f) => f());
    even = false;
    cam.kick = kick;
    cam.shake = shake;
    g.settings.shake = 1;
    n?.remove();
    return { n: { cm: r1(o.cm), deg: r2(o.deg), fov: r2(o.fov), ms: a < 0 ? 0 : ms(b - a + 1), hitAt: hit }, url };
  };

  // ---- the last man ----
  /** Two men with fists; one is put down by hand, he strikes the other. `cut`: what breaks into the slow moment. `turn`: the mouse turns the view all the time. */
  const last = async (cut, turn, pics) => {
    await place();
    for (let k = 0; k < 80; k++) await C.step();
    /* the fight before is over */ const N = news(),
      a = await man(1.25, 0, 10),
      b = await man(2.6, 1.3, 10),
      keep = hold([a, b]);
    for (let k = 0; k < 70; k++) await C.step(keep);
    const f = [];
    let s0 = -1;
    const url = await run(
      cut ? 150 : 200,
      (i) => {
        keep();
        if (i === 5) b.struck(999, P.position, true);
        if (i === 50) I.mouse.rightHit = true;
        /* a kick: nobody blocks it */ if (turn) I.mouse.dx += 4;
        if (s0 >= 0 && i === s0 + 8) {
          if (cut === 'pause') g.setPaused(true);
          if (cut === 'death') P.damage(9999);
          if (cut === 'scene')
            void cam.cinematic([{ from: [X + 2, P.position.y + 1.6, Z + 3], look: [X, P.position.y + 1.3, Z], fov: 40, dur: 1 }], { hold: true });
        }
        if (cut === 'pause' && i === s0 + 30) g.setPaused(false);
        if (cut === 'scene' && i === s0 + 40) cam.release();
      },
      (i) => {
        if (s0 < 0 && g.rate < 1) s0 = i;
        f.push({ rate: g.rate, t: g.time, yaw: cam.yaw, sy: cam.sy, down: a.down });
      },
      pics && {
        n: 28,
        shot: (i) => s0 >= 0 && i >= s0 - 3 && i < s0 - 3 + 28 * 3 && (i - s0) % 3 === 0,
        /* the blow itself is a few frames before */ tag: (i) => `${ms(i - s0)} ms  clock × ${r2(g.rate)}`,
      },
    );
    N.off();
    a.remove();
    b.remove();
    const slow = f.filter((q) => q.rate < 0.999),
      i0 = f.findIndex((q) => q.rate < 0.999),
      i1 = f.length - 1 - [...f].reverse().findIndex((q) => q.rate < 0.999);
    const o = {
      news: N.l,
      slowFrames: slow.length,
      realMs: ms(slow.length),
      lowest: r2(Math.min(1, ...slow.map((q) => q.rate))),
      under05Ms: ms(slow.filter((q) => q.rate < 0.5).length),
      gameMs: i0 < 0 ? 0 : Math.round((f[i1].t - f[i0 - 1].t) * 1000),
      rateAfter: g.rate,
      backToOneWithinFrames: cut && s0 >= 0 ? f.slice(s0 + 8).findIndex((q) => q.rate === 1) + 1 : undefined,
    };
    if (turn && i0 > 12) {
      const per = (k, a, b) => r1(((f[b][k] - f[a][k]) / (b - a)) * F * DEG),
        lag = (i) => r2(Math.abs(f[i].yaw - f[i].sy) * DEG);
      o.hand = { before: per('sy', i0 - 12, i0 - 2), during: per('sy', i0 + 4, i0 + 20), lagBefore: lag(i0 - 2), lagDuring: lag(i0 + 20) };
    }
    return { n: o, url };
  };
  /** Two men with guns who have seen him; both are shot by hand, the second is the last. */
  const lastGun = async (pics) => {
    await place();
    const men = [];
    for (const [d, s] of [
      [7, -1.5],
      [9, 2],
    ]) {
      const [x, z] = ahead(d, s),
        n = g.npcs.spawn({ model: 'looter_b', x, z, yaw: yaw + Math.PI, id: 'gun' + ids++, story: true, health: 100 });
      for (let k = 0; k < 300 && !n.rig; k++) await C.step();
      men.push(soldier(g, n, { side: 'them', gun: 'ak', post: null }));
    }
    const N = news(),
      f = [];
    let at = -1;
    for (let k = 0; k < 60; k++) await C.step();
    minds(g).alarm();
    const shoot = (m) => m.take({ at: m.chest(V()), dir: V(Math.sin(yaw), 0, Math.cos(yaw)), zone: 'chest', bone: 'Spine2', damage: 999, power: 1, by: w.me });
    const url = await run(
      330,
      (i) => {
        P.health = P.maxHealth;
        if (at < 0 && i > 60 && N.l.some((q) => q[0] === 'fight:start') && men.every((m) => minds(g).of(m)?.awake)) at = i + 20;
        if (at > 0 && i === at) shoot(men[0]);
        if (at > 0 && i === at + 40) shoot(men[1]);
      },
      () => f.push({ rate: g.rate }),
      pics && {
        n: 24,
        shot: (i) => at > 0 && i >= at + 40 && i < at + 40 + 24 * 3 && (i - at - 40) % 3 === 0,
        tag: (i) => `${ms(i - at - 40)} ms  clock × ${r2(g.rate)}`,
      },
    );
    N.off();
    const slow = f.filter((q) => q.rate < 0.999);
    w.clear();
    for (const n of [...g.npcs.list]) n.remove();
    return { n: { news: N.l, realMs: ms(slow.length), lowest: r2(Math.min(1, ...slow.map((q) => q.rate))), rateAfter: g.rate }, url };
  };
  /** A man falls beside him: the dust. */
  const dust = async () => {
    await place();
    const n = await man(2.2, 0.8, 10),
      keep = hold([n]);
    for (let k = 0; k < 70; k++) await C.step(keep);
    let fall = -1;
    const off = g.on('body:fall', () => {
      if (fall < 0) fall = 1e3;
    });
    const url = await run(
      160,
      (i) => {
        if (fall === 1e3) fall = i - 1;
        keep();
        if (i === 5) n.struck(999, P.position, true);
      },
      null,
      {
        n: 12,
        shot: (i) => fall >= 0 && fall < 1e3 && i >= fall - 2 && i < fall + 46 && (i - fall + 2) % 4 === 0,
        tag: (i) => `${ms(i - fall)} ms after the body met the ground`,
      },
    );
    off();
    n.remove();
    return { n: { fallAt: fall }, url };
  };

  /** Three men with fists round him: the view steps back and towards them, and lets go when they are gone. */
  const frame = async () => {
    await place();
    for (let k = 0; k < 80; k++) await C.step();
    const d0 = cam.dist,
      l = [await man(2, 0), await man(2.6, 1.6), await man(3, -1.4)],
      keep = hold(l),
      F = cam.frame,
      read = () => ({ far: r2(F.far), tight: r2(F.tight * 1000) / 1000, leanCm: r1(F.lean.length() * 100), distCm: r1((cam.dist - d0) * 100) });
    for (let k = 0; k < 240; k++) await C.step(keep);
    const with3 = read(),
      y0 = cam.yaw;
    for (const n of l) n.remove();
    for (let k = 0; k < 300; k++) await C.step();
    return { n: { with3, after: read(), turned: r2((cam.yaw - y0) * DEG) } };
  };

  // ---- out of a scene and into one ----
  const cuts = async (how, pics) => {
    await place();
    for (let k = 0; k < 50; k++) await C.step();
    const p = P.position,
      f = [],
      out = how.startsWith('out'),
      old = how.endsWith('cut'),
      a = yaw + 0.6,
      front = { from: [p.x + Math.sin(a) * 3.1, p.y + 1.5, p.z + Math.cos(a) * 3.1], look: [p.x, p.y + 1.35, p.z], fov: 42, dur: 1 },
      q = c.position,
      r = V().setFromMatrixColumn(c.matrixWorld, 0),
      near = { from: [q.x + r.x * 1.2, q.y + 0.3, q.z + r.z * 1.2], look: [p.x, p.y + 1.4, p.z], fov: 46, dur: 1 };
    if (out) {
      void cam.cinematic([front], { hold: true, cut: true });
      for (let k = 0; k < 40; k++) await C.step();
    }
    if (how === 'out far') P.teleport(X + 30, Z, yaw);
    if (how === 'out dark') {
      void g.ui.fade(1, 0.01);
      await new Promise((ok) => C.real.st(ok, 120));
    }
    const url = await run(
      64,
      (i) => {
        if (i === 4) {
          if (out) cam.release(old ? { cut: true } : undefined);
          else void cam.cinematic([how === 'in far' ? front : near], { hold: true, cut: old });
        }
      },
      () => f.push({ p: c.position.clone(), q: c.quaternion.clone(), v: c.fov }),
      pics && { n: 16, shot: (i) => i >= 2 && i < 50 && i % 3 === 2, tag: (i) => `${ms(i - 4)} ms` },
    );
    if (how === 'out dark') {
      void g.ui.fade(0, 0.01);
      await new Promise((ok) => C.real.st(ok, 120));
    }
    if (cam.mode === 'cinematic') cam.release({ cut: true });
    let cm = 0,
      deg = 0,
      fov = 0,
      moved = 0;
    for (let i = 1; i < f.length; i++) {
      const d = f[i].p.distanceTo(f[i - 1].p) * 100,
        t = f[i].q.angleTo(f[i - 1].q) * DEG;
      cm = Math.max(cm, d);
      deg = Math.max(deg, t);
      fov = Math.max(fov, Math.abs(f[i].v - f[i - 1].v));
      if (d > 0.5 || t > 0.05) moved++;
    }
    return { n: { cm: r1(cm), deg: r2(deg), fov: r2(fov), movingMs: ms(moved), control: P.state }, url };
  };
  window.__direct = { feel, last, lastGun, dust, cuts, frame, FEEL };
}

fs.mkdirSync(OUT, { recursive: true });
const want = (k) => !names.length || names.includes(k),
  PICS = av.includes('--pics'),
  srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5580 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch(),
  res = {},
  bad = [];
const rule = (ok, text) => {
    if (!ok) {
      bad.push(text);
      console.log('BROKEN:', text);
    }
  },
  save = (name, url) => {
    if (url) fs.writeFileSync(path.join(OUT, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  };
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  p.on('pageerror', (x) => {
    bad.push(x.message);
    console.log('ERROR', x.message, x.stack?.slice(0, 500));
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) console.log('error:', m.text().slice(0, 400));
  });
  await p.addInitScript(clock);
  const t0 = Date.now();
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=10&crowd=0&quality=low&off=nature,heritage,town,animals,air,tracks,vehicles,audio,missions`, {
    timeout: 180000,
  });
  await p.waitForFunction('window.__ready', null, { timeout: 600000 });
  console.log('loaded in', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage, { PICS, PW: 480, PH: 270, COLS: 4 });
  const call = (f, ...a) => p.evaluate(([f, a]) => __direct[f](...a), [f, a]);
  if (want('feel')) {
    res.feel = {};
    for (const what of ['light', 'hard', 'taken', 'blast']) {
      const o = (res.feel[what] = {});
      for (const S of ['none', 1, 0.5, 0]) {
        const r = await call('feel', what, S, what === 'hard' && S === 1, o.without?.hitAt);
        o[S === 'none' ? 'without' : S === 1 ? 'full' : S ? 'less' : 'off'] = r.n;
        save('blow', r.url);
      }
      console.log(what, JSON.stringify(o));
      rule(o.off.cm === 0 && o.off.deg === 0 && o.off.fov === 0, `${what}: the view moves with shake Off`);
      rule(o.without.cm === 0 && o.without.deg === 0, `${what}: something else than push and shake moves the view`);
      rule(
        o.full.cm > 0.3 && o.full.cm < 9 && o.full.deg > 0.1 && o.full.deg < 3.2,
        `${what}: full is ${o.full.cm} cm and ${o.full.deg}°, outside 0.3 to 9 cm and 0.1 to 3.2°`,
      );
      rule(o.less.deg < o.full.deg, `${what}: Less is not less`);
    }
    await p.evaluate(async () => {
      for (let i = 0; i < 600; i++) await __clock.step();
    }); /* the smoke of the blasts is gone */
  }
  if (want('frame')) {
    const r = await call('frame');
    res.frame = r.n;
    console.log('frame', JSON.stringify(r.n));
    const a = r.n.with3,
      z = r.n.after;
    rule(
      Math.abs(a.far - 0.5) < 0.05 && a.leanCm > 3 && a.leanCm <= 30.5 && a.tight < 0.99 && a.tight > 0.95,
      'three men with fists do not frame the view as said',
    );
    rule(z.far < 0.02 && z.tight > 0.995 && z.leanCm < 1 && r.n.turned === 0, 'the view does not let go after the fight, or it was turned');
  }
  if (want('last')) {
    const r = await call('last', null, false, true);
    res.last = r.n;
    save('last', r.url);
    console.log('last', JSON.stringify(r.n));
    const n = r.n,
      k = (e) => n.news.filter((q) => q[0] === e).length;
    rule(k('fight:start') === 1 && k('fight:last') === 1 && k('fight:end') === 1, 'the fight is not told once each: start, last, end');
    rule(n.realMs >= 400 && n.realMs <= 620, `the slow moment takes ${n.realMs} ms, not 400 to 620`);
    rule(n.lowest >= 0.25 && n.lowest <= 0.4, `the clock goes down to ${n.lowest}`);
    rule(n.rateAfter === 1, 'the clock is not at 1 afterwards');
    await p.evaluate(async () => {
      for (let i = 0; i < 520; i++) await __clock.step();
    });
    if (PICS) {
      const q = await call('lastGun', true);
      res.lastGun = q.n;
      save('last_guns', q.url);
      console.log('lastGun', JSON.stringify(q.n));
      rule(q.n.rateAfter === 1 && q.n.realMs >= 400, 'guns: no slow moment, or the clock is not at 1 afterwards');
      const d = await call('dust');
      save('dust', d.url);
      await p.evaluate(async () => {
        for (let i = 0; i < 520; i++) await __clock.step();
      });
    }
  }
  if (want('ways')) {
    res.ways = {};
    for (const cut of ['pause', 'death', 'scene']) {
      const r = await call('last', cut, false, false);
      res.ways[cut] = r.n;
      console.log(cut, JSON.stringify(r.n));
      rule(r.n.slowFrames > 0, `${cut}: no slow moment to break into`);
      rule(r.n.rateAfter === 1 && r.n.backToOneWithinFrames <= 2, `${cut}: the clock stays slow`);
      await p.evaluate(async () => {
        for (let i = 0; i < 520; i++) await __clock.step();
      });
    }
  }
  if (want('hand')) {
    const r = await call('last', null, true, false);
    res.hand = r.n.hand ?? null;
    console.log('hand', JSON.stringify(r.n.hand), 'slow frames', r.n.slowFrames);
    rule(
      r.n.hand && Math.abs(r.n.hand.before - r.n.hand.during) < 3 && Math.abs(r.n.hand.lagBefore - r.n.hand.lagDuring) < 0.1,
      'the hand does not turn the view at its own speed in the slow moment',
    );
    await p.evaluate(async () => {
      for (let i = 0; i < 520; i++) await __clock.step();
    });
  }
  if (want('cuts')) {
    res.cuts = {};
    for (const how of ['out cut', 'out', 'out far', 'out dark', 'in cut', 'in', 'in far']) {
      const r = await call('cuts', how, how === 'out');
      res.cuts[how] = r.n;
      save('out_of_scene', r.url);
      console.log(how, JSON.stringify(r.n));
    }
    const c = res.cuts;
    rule(c.out.cm < c['out cut'].cm / 4 && c.out.deg < c['out cut'].deg / 4, 'the way out of a scene still jumps');
    rule(c.in.cm < c['in cut'].cm / 3, 'the way into a near shot still jumps');
    rule(c['out far'].cm > 1000 && c['out dark'].cm >= c['out cut'].cm * 0.9 && c['in far'].cm > 100, 'far away, in the dark or round a corner it has to cut');
  }
  fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(res, null, 1));
  console.log(bad.length ? `${bad.length} broken` : 'all rules hold', '· numbers and sheets in', OUT);
} finally {
  await b.close();
  await srv.close();
}
process.exit(bad.length ? 1 : 0);
