// Close combat with men who carry guns, in numbers and pictures: fists on a soldier, F with the gun in his hands, a soldier's kick, walls and tables behind a man, the grab from behind.
// node tools/qa/close.mjs [fists out boot bootlow boot2 bootrun kick dodge wall table wallfist wallme grab]   nothing = all of them
//   --out dir     numbers.json and sheets of pictures, default work/close
//   --pics        also pictures from the side (slow without a graphics chip); --every n one picture every n frames (default 4), --cols n (default 6), --size 360x240
//   --full        the whole game round it; otherwise only ground, people and the fight, which loads in a fraction of the time
// The clock is moved by hand, 60 steps a second, so the numbers are the same on every computer. Works in the cloud.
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
  has = (k) => av.includes(k),
  OUT = path.resolve(opt('--out', path.join(ROOT, 'work/close'))),
  [PW, PH] = opt('--size', '360x240').split('x').map(Number),
  EVERY = +opt('--every', 4),
  COLS = +opt('--cols', 6),
  VALUE = ['--out', '--every', '--cols', '--size'];

/** In the page. Each scene: who stands where, what is behind whom, what the hands do, how long. */
async function stage({ PW, PH, EVERY, COLS, PICS, FULL }) {
  const g = window.__game,
    I = g.input,
    T = window.THREE,
    P = g.player,
    C = window.__clock,
    e = g.engine,
    draw = e.render.bind(e),
    { combat } = await import('/src/combat/index.ts'),
    { soldier } = await import('/src/combat/soldier.ts'),
    { minds } = await import('/src/combat/mind/index.ts'),
    { close } = await import('/src/fight/close.ts'),
    w = combat(g),
    M = minds(g),
    Cl = close(g);
  let look = null,
    seed = 7;
  e.dynamic = false;
  e.render = (dt) => {
    if (!look) return;
    look();
    draw(dt);
  };
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  if (!FULL)
    g.missions = new Proxy(g.missions, { get: (t, k) => (k === 'life' ? null : t[k]) }); /* without the missions nothing says that his hands are free */
  else g.missions.explore?.();
  g.npcs.setAmbient?.(0);
  g.vehicles.setTraffic?.(0);
  /* not on a line of the ground's grid: a ray straight down along such a line can miss the ground */ const X = 300.3,
    Z = -236.4,
    yaw = Math.PI / 2,
    v = new T.Vector3(),
    BONES = ['Pelvis', 'Spine2', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot'],
    bones = (r) =>
      Object.fromEntries(
        BONES.map((k) => [
          k,
          r
            .bone(k, v)
            .toArray()
            .map((q) => +q.toFixed(3)),
        ]),
      );
  const held = new Set(),
    keys = (l) => {
      for (const k of [...held])
        if (!l.includes(k)) {
          held.delete(k);
          I.sim(k, false);
        }
      for (const k of l)
        if (!held.has(k)) {
          held.add(k);
          I.sim(k, true);
        }
    },
    tap = (at, k) => (i) => keys(at.some((a) => i >= a && i < a + 3) ? [k] : []),
    mouse = (l) => (i) => {
      for (const [f, k] of l) if (f === i) I.mouse[k] = true;
    };
  const things = [],
    box = (x, h, half = 0.2) => {
      const y = g.world.floorAt(x, Z),
        col = g.physics.staticBox(x + half, y + h / 2, Z, half, h / 2, 1.6),
        m = new T.Mesh(new T.BoxGeometry(half * 2, h, 3.2), new T.MeshStandardMaterial({ color: 0x8a6f4f, roughness: 1 }));
      m.position.set(x + half, y + h / 2, Z);
      g.scene.add(m);
      things.push(() => {
        g.physics.world.removeCollider(col, false);
        m.removeFromParent();
      });
    };
  const man = async (id, d, o = {}) => {
    const x = X + d,
      n = g.npcs.spawn({
        model: 'looter_a',
        look: 51,
        x,
        z: Z + (o.side ?? 0),
        y: g.world.floorAt(x, Z),
        yaw: o.yaw ?? yaw + Math.PI,
        id,
        story: true,
        health: o.hp ?? 500,
      });
    for (let k = 0; k < 300 && !n.rig; k++) await C.step();
    if (o.fist) {
      n.setHostile(true, { aggro: 40 });
      n.alert = true;
      n.cool = 99;
      return { n, m: null, log: { takes: [], shots: [] } };
    }
    const m = soldier(g, n, { side: 'them', gun: 'ak', id, grenades: 0, post: { x, z: Z + (o.side ?? 0), r: 0.4 } }),
      log = { takes: [], shots: [] },
      take = m.take.bind(m),
      shoot = m.shoot.bind(m);
    m.take = (b) => {
      const r = take(b);
      log.takes.push({ i: now, zone: b.zone, power: b.power, damage: b.damage, by: b.by?.id ?? null, got: r, limp: !!n.limp });
      return r;
    };
    m.shoot = (k) => {
      const l = shoot(k);
      if (l) log.shots.push(now);
      return l;
    };
    if (!o.low) m.low = () => {};
    /* in the open he would go down on one knee */ return { n, m, log };
  };
  let now = -1;
  const F10 = tap([10], 'KeyF'),
    S = {
      fists: {
        foe: { d: 1.25 },
        n: 200,
        hands: mouse([
          [10, 'leftHit'],
          [24, 'leftHit'],
          [38, 'leftHit'],
        ]),
      },
      out: {
        foe: { d: 1.25, hp: 40 },
        n: 170,
        hands: mouse([
          [10, 'leftHit'],
          [24, 'leftHit'],
          [38, 'leftHit'],
        ]),
      },
      boot: { gun: true, foe: { d: 1.7 }, n: 220, hands: F10 },
      bootlow: { gun: true, foe: { d: 1.7, low: true }, n: 220, hands: F10 },
      boot2: {
        gun: true,
        foe: { d: 1.7 },
        n: 300,
        hands: (i, st) => keys((i >= 10 && i < 13) || (st.second && i >= st.second && i < st.second + 3) ? ['KeyF'] : []),
        each: (i, st, A) => {
          /* again while he still stands bent where the first one sent him */ if (!st.second && st.blow && i > st.blow + 36) {
            P.teleport(A.n.position.x - 1.7, Z, yaw);
            st.second = i + 8;
          }
        },
      },
      bootrun: {
        gun: true,
        foe: { d: 1.7 },
        n: 300,
        hands: (i, st) => keys((i >= 10 && i < 13) || (st.second && i >= st.second && i < st.second + 3) ? ['KeyF'] : []),
        each: (i, st, A) => {
          /* again when he has come to himself and runs back to his place, at Jan */ if (!st.second && st.blow && i > st.blow + 75 && !A.m.resting) {
            P.teleport(A.n.position.x - 1.7, Z, yaw);
            st.second = i + 8;
          }
        },
      },
      kick: { gun: true, kicks: true, foe: { d: 1.15 }, n: 200, hands: () => {} },
      dodge: {
        gun: true,
        kicks: true,
        foe: { d: 1.15 },
        n: 200,
        hands: (i, st) => keys(st.wind && i >= st.wind + 12 && i < st.wind + 18 ? ['KeyS', 'KeyQ'] : []),
      },
      wall: { gun: true, foe: { d: 1.7 }, box: [1.7 + 1.05, 2.4], n: 200, hands: F10 },
      table: { gun: true, foe: { d: 1.7 }, box: [1.7 + 0.95, 0.85, 0.45], n: 200, hands: F10 },
      wallfist: { foe: { d: 1.25, fist: true }, box: [1.25 + 1.0, 2.4], n: 170, hands: mouse([[10, 'rightHit']]) },
      wallme: { gun: true, kicks: true, foe: { d: 1.15 }, box: [-1.0 - 0.4, 2.4], n: 200, hands: () => {} },
    };
  const reset = async (s) => {
    keys([]);
    for (const f of things.splice(0)) f();
    for (const n of [...g.npcs.list]) n.remove();
    w.clear();
    M.set({ hit: 0, grenades: false });
    seed = 7;
    P.respawn?.(X, Z, 0);
    P.teleport(X, Z, yaw);
    P.camera.yaw = yaw;
    P.camera.pitch = -0.12;
    P.hits = 0;
    P.combo = 0;
    P.safe = 0;
    Cl.kick = null;
    Cl.turn = 1e9;
    /* only where the scene is about it does the soldier kick first */ if (s.gun) {
      let got = false;
      void w.guns.give('ak').then(() => (got = true));
      for (let k = 0; k < 900 && !got; k++) await C.step();
    }
    if (s.box) box(X + s.box[0], s.box[1], s.box[2]);
    for (let k = 0; k < 20; k++) await C.step();
  };
  const film = (N, mid, far = 5.2) => {
    const pics = Math.ceil(N / EVERY),
      cv = document.createElement('canvas'),
      x = cv.getContext('2d');
    if (PICS) {
      cv.width = COLS * PW;
      cv.height = Math.ceil(pics / COLS) * PH;
      x.font = '13px sans-serif';
    }
    return {
      cv,
      shot: (i) => PICS && i % EVERY === 0,
      look: () => {
        const c = g.camera;
        if (P.rig) for (const m of [...P.rig.full, ...P.rig.low]) for (const q of [m.material].flat()) q.colorWrite = q.depthWrite = true;
        /* the game hides him when its own camera is squeezed by a wall; this camera stands elsewhere */ c.position.set(mid.x + 0.3, mid.y + 1.4, mid.z + far);
        c.fov = 42;
        c.updateProjectionMatrix();
        c.up.set(0, 1, 0);
        c.lookAt(mid.x, mid.y + 0.95, mid.z);
        c.updateMatrixWorld();
      },
      draw: (i, text) => {
        const k = i / EVERY,
          a = (k % COLS) * PW,
          b = ((k / COLS) | 0) * PH;
        x.drawImage(e.canvas, a, b, PW, PH);
        x.fillStyle = '#0009';
        x.fillRect(a, b, 190, 18);
        x.fillStyle = '#fff';
        x.fillText(text, a + 4, b + 13);
      },
    };
  };
  const listen = (ev) => [
    g.on('fight:blow', (x) => ev.push([now, 'blow', x.kind, x.got, x.who === P ? 'me' : 'him'])),
    g.on('fight:slam', (x) => ev.push([now, 'slam', x.low ? 'low' : 'wall', x.who === P ? 'me' : 'him', +x.at.x.toFixed(2)])),
    g.on('fight:grab', () => ev.push([now, 'grab'])),
    g.on('crime', () => ev.push([now, 'crime'])),
    g.on('player:damage', (x) => ev.push([now, 'damage', x.n])),
    g.on('npc:swing', () => ev.push([now, 'swing'])),
    g.on('npc:hit', () => ev.push([now, 'npcHit'])),
  ];
  const text = (i, ev) =>
    `${Math.round((i / 60) * 1000)} ms ${ev
      .filter((q) => q[0] > i - EVERY && q[0] <= i)
      .map((q) => q.slice(1, 3).join(' '))
      .join(', ')}`;
  window.__close = {
    names: [...Object.keys(S), 'grab'],
    async run(name) {
      if (name === 'grab') return this.grab();
      const s = S[name],
        f = [],
        ev = [],
        st = {};
      await reset(s);
      const A = await man('foe', s.foe.d, s.foe);
      if (A.m) {
        M.of(A.m)?.wake(0);
        M.alarm();
      }
      const xa = A.n.position.x,
        hold = () => {
          if (A.m) return;
          A.n.cool = 99;
          if (!ev.length) {
            /* he stands where he was put until the blow comes */ A.n.position.x = xa;
            A.n.position.z = Z;
            A.n.vx = A.n.vz = 0;
          }
        };
      for (let k = 0; k < 75; k++) await C.step(hold);
      if (s.kicks) Cl.turn = 0;
      const off = listen(ev),
        x0 = A.n.position.x,
        me0 = P.position.x,
        mid = new T.Vector3(X + s.foe.d * 0.5 + 0.7, P.position.y, Z),
        V = film(s.n, mid);
      for (let i = 0; i < s.n; i++) {
        now = i;
        const shot = V.shot(i);
        look = shot ? V.look : null;
        await C.step(
          () => {
            hold();
            s.each?.(i, st, A);
            s.hands(i, st);
          },
          () => {
            const n = A.n,
              m = A.m,
              kick = n.rig?.over?.some((o) => /kick/.test(o.c.name) && !o.out);
            if (kick && !st.wind) st.wind = i;
            if (!st.blow && ev.some((q) => q[1] === 'blow')) st.blow = i;
            P.health = P.maxHealth;
            f.push({
              me: bones(P.rig),
              it: n.rig ? bones(n.rig) : null,
              mx: +P.position.x.toFixed(3),
              x: +n.position.x.toFixed(3),
              limp: !!n.limp,
              floored: n.floored,
              alive: m ? m.alive : !n.down,
              rest: m ? m.resting : false,
              steady: m ? +m.steady.toFixed(2) : 0,
              free: w.guns.on,
              boot: !!P.booting,
              kick: !!kick,
            });
            if (shot) V.draw(i, text(i, ev));
          },
        );
      }
      look = null;
      keys([]);
      off.forEach((q) => q());
      const drops = w.drops.list.length;
      return {
        f,
        ev,
        st,
        takes: A.log.takes,
        shots: A.log.shots,
        drops,
        x0,
        me0,
        wallX: s.box ? X + s.box[0] : null,
        sheet: PICS ? V.cv.toDataURL('image/jpeg', 0.88) : null,
      };
    },
    async grab() {
      const ev = [],
        o = {},
        s = { gun: true, kicks: false },
        offer = () => g.interact.current?.id ?? null,
        steps = async (n) => {
          for (let k = 0; k < n; k++) {
            now++;
            await C.step();
          }
        };
      await reset(s);
      now = 0;
      /* he looks away from the player, who stands behind him; a second man 9 m off looks away too */ const A = await man('foe', 1.75, { yaw, hp: 100 }),
        B = await man('other', 10, { yaw, hp: 100, side: 2 });
      await steps(40);
      const off = listen(ev);
      o.behind = offer();
      o.sure = +(M.of(A.m)?.senses.traces.get(w.me)?.sure ?? 0).toFixed(2);
      /* in front of him: no offer, whether he has noticed him yet or not */ P.teleport(X + 3.3, Z, yaw + Math.PI);
      await steps(3);
      o.inFront = offer();
      /* behind one who is awake: none either */ P.teleport(X, Z, yaw);
      A.n.yaw = yaw;
      M.of(A.m)?.wake(0);
      await steps(8);
      o.awake = !!M.of(A.m)?.awake;
      o.behindAwake = offer();
      /* again, with one who knows nothing */ await reset(s);
      const A2 = await man('foe', 1.75, { yaw, hp: 100 }),
        B2 = await man('other', 10, { yaw, hp: 100, side: 2 });
      now = 0;
      await steps(40);
      o.offer = offer();
      const N = 260,
        mid = new T.Vector3(X + 1, P.position.y, Z),
        V = film(N, mid, 4.6),
        t0 = now;
      I.sim('KeyE', true);
      for (let i = 0; i < N; i++) {
        now = t0 + i;
        if (i === 3) I.sim('KeyE', false);
        const shot = V.shot(i);
        look = shot ? V.look : null;
        await C.step(null, () => {
          if (o.laid === undefined && A2.n.down) o.laid = i;
          if (shot) V.draw(i, text(now, ev));
        });
      }
      look = null;
      off.forEach((q) => q());
      Object.assign(o, {
        alive: A2.m.alive,
        down: A2.n.down,
        drops: w.drops.list.length,
        otherAwake: !!M.of(B2.m)?.awake,
        otherSure: +(M.of(B2.m)?.senses.traces.get(w.me)?.sure ?? 0).toFixed(2),
        phase: M.of(B2.m)?.squad.phase,
        takes: A2.log.takes.length,
        ev,
        heroBusy: !P.ready,
      });
      void A;
      void B;
      return { grab: o, sheet: PICS ? V.cv.toDataURL('image/jpeg', 0.88) : null };
    },
  };
}

const ms = (n) => Math.round((n * 1000) / 60),
  cm = (d) => Math.round(d * 100),
  first = (ev, k, from = 0) => ev.find((q) => q[1] === k && q[0] >= from)?.[0] ?? -1;
function judge(name, r, keyAt) {
  if (r.grab) return r.grab;
  const { f, ev, takes, shots, st } = r,
    o = {},
    blow = first(ev, 'blow') >= 0 ? first(ev, 'blow') : first(ev, 'npcHit'),
    slam = first(ev, 'slam'),
    dmg = ev.filter((q) => q[1] === 'damage');
  o.takes = takes.map((t) => `${t.zone} p${t.power} d${t.damage} ${t.got}${t.limp ? ' thrown' : ''}`);
  o.crime = ev.filter((q) => q[1] === 'crime').length;
  if (keyAt >= 0 && blow >= 0 && ev.find((q) => q[1] === 'blow')?.[4] !== 'me') o.keyToContactMs = ms(blow - keyAt + 1);
  if (blow >= 0 && takes.length) {
    const b4 = shots.filter((s) => s < blow).length,
      next = shots.find((s) => s > blow);
    o.shotsBefore = b4;
    o.noShotMs = next === undefined ? `none in the ${ms(f.length - blow)} ms left` : ms(next - blow);
    o.steadyBefore = f[Math.max(0, blow - 2)].steady;
    o.steadyLeast = Math.min(...f.slice(blow, blow + 40).map((q) => q.steady));
    const up = f.findIndex((q, i) => i > blow && !q.rest && !q.limp && !q.floored && q.alive);
    o.dazedMs = f[blow + 2]?.rest ? (up < 0 ? 'to the end' : ms(up - blow)) : 0;
  }
  const thrown = f.findIndex((q) => q.limp);
  if (thrown >= 0) o.thrownAtMs = ms(thrown);
  o.backCm = cm(Math.max(...f.map((q) => q.x)) - r.x0);
  o.alive = f.at(-1).alive;
  o.gunsOnGround = r.drops;
  if (f.some((q) => q.boot)) {
    o.gunHeldStillInKick = f.filter((q) => q.boot).every((q) => !q.free);
    o.freeAfter = f.at(-1).free;
  }
  if (st.wind) {
    const hit = ev.find((q) => q[1] === 'blow' && q[4] === 'me');
    o.soldierKick = {
      startsAtMs: ms(st.wind),
      windupMs: hit ? ms(hit[0] - st.wind + 1) : 'no contact',
      got: hit?.[3] ?? 'miss',
      damage: dmg.map((q) => q[2]),
      meBackCm: cm(r.me0 - Math.min(...f.map((q) => q.mx))),
      kicks: f.filter((q, i) => q.kick && !f[i - 1]?.kick).length,
    };
  }
  if (slam >= 0) {
    const e = ev.find((q) => q[1] === 'slam'),
      who = e[3],
      wx = r.wallX,
      back = who === 'me' ? -1 : 1,
      key = who === 'me' ? 'me' : 'it',
      pos = (q) => (who === 'me' ? q.mx : q.x),
      gap = (q) => back * (wx + (back < 0 ? 0.4 : 0) - pos(q)),
      through = f.filter((q) => q[key] && ['Pelvis', 'Spine2', 'Head'].some((b) => back * (q[key][b][0] - (wx + (back < 0 ? 0.4 : 0))) > 0.03)).length;
    o.slam = {
      atMs: ms(slam),
      kind: e[2],
      who,
      afterBlowMs: blow >= 0 ? ms(slam - blow) : null,
      middleToWallCm: cm(gap(f.at(-1))),
      nearestCm: cm(Math.min(...f.map(gap))),
      framesThroughWall: through,
      onHisFeet: !f.at(-1).floored && !f.at(-1).limp,
    };
  } else if (r.wallX !== null) o.slam = 'none';
  return o;
}
const KEY = { fists: 10, out: 10, boot: 10, bootlow: 10, boot2: 10, bootrun: 10, wall: 10, table: 10, wallfist: 10 };

fs.mkdirSync(OUT, { recursive: true });
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5580 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch(),
  names = av.filter((a, i) => !a.startsWith('--') && !VALUE.includes(av[i - 1]));
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: PW * 2, height: PH * 2 }, deviceScaleFactor: 1 });
  p.on('pageerror', (x) => {
    bad++;
    console.log('ERROR', x.message, x.stack?.slice(0, 500));
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && !/404|ReadPixels/.test(m.text())) {
      bad++;
      console.log('error:', m.text().slice(0, 400));
    }
  });
  await p.addInitScript(clock);
  const t0 = Date.now();
  await p.goto(
    `${srv.resolvedUrls.local[0]}?qa&t=10&crowd=0&quality=low${has('--full') ? '' : '&off=nature,heritage,town,animals,air,tracks,vehicles,audio,missions,occupied,planes'}`,
    { timeout: 120000 },
  );
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  console.log('loaded in', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage, { PW, PH, EVERY, COLS, PICS: has('--pics'), FULL: has('--full') });
  const all = await p.evaluate(() => __close.names),
    res = {};
  for (const n of names.length ? names : all) {
    const r = await p.evaluate((n) => __close.run(n), n);
    if (r.sheet) fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(r.sheet.split(',')[1], 'base64'));
    if (r.f) fs.writeFileSync(path.join(OUT, n + '.json'), JSON.stringify({ ev: r.ev, f: r.f, takes: r.takes, shots: r.shots }));
    res[n] = judge(n, r, KEY[n] ?? -1);
    console.log(n, JSON.stringify(res[n]));
  }
  fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(res, null, 1));
} finally {
  await b.close();
  await srv.close();
}
process.exit(bad ? 1 : 0);
