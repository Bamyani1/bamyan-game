// Men with guns and minds in the real game: node tools/qa/soldiers.mjs [--place post|bazaar|village|x,z] [--foes 6] [--friends 3] [--secs 45] [--seed 1] [--out dir] [--wide] [--bare]
//   --row duck,low,give_up,fists: instead of the fight one man on open ground, eight stills from 6 m: a bullet passes 0.5 m from his head; he crouches; he gives up; he may not shoot and comes with his fists
// The fight also lists every call with its act and the seconds between.
// They fight round the player, who stands there unhurt. Says what each did and draws a man who aims, one who loads, one behind cover, one who throws and one who falls, from 4 m, and with --wide the whole screen; --bare: no pictures, only the numbers. The clock is moved by hand, 60 steps a second; works in the cloud.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf('--' + k);
    return i < 0 ? d : av[i + 1];
  },
  OUT = path.resolve(opt('out', path.join(ROOT, 'work/soldiers'))),
  PLACES = { post: [215, -228], bazaar: [40, -208], village: [300, -120] };
const [X, Z] = PLACES[opt('place', 'post')] ?? opt('place').split(',').map(Number),
  O = {
    X,
    Z,
    foes: +opt('foes', 6),
    friends: +opt('friends', 3),
    secs: +opt('secs', 45),
    seed: +opt('seed', 1),
    wide: av.includes('--wide'),
    bare: av.includes('--bare'),
    row: opt('row', ''),
    W: 480,
    H: 360,
  };

async function play(O) {
  const g = window.__game,
    T = window.THREE,
    P = g.player,
    C = window.__clock,
    e = g.engine,
    draw = e.render.bind(e),
    { combat } = await import('/src/combat/index.ts'),
    { soldier } = await import('/src/combat/soldier.ts'),
    { minds } = await import('/src/combat/mind/index.ts'),
    { G, SOLID } = await import('/src/core/physics.ts'),
    w = combat(g),
    M = minds(g),
    V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  let look = null,
    body = 0,
    s0 = O.seed * 7919 + 1;
  Math.random = () => {
    s0 = (s0 + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s0 ^ (s0 >>> 15), 1 | s0);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  e.dynamic = false;
  e.render = (dt) => {
    if (!look) return;
    look();
    draw(dt);
  };
  const ALL = SOLID | G.VEHICLE | G.PROP,
    nav = g.npcs.nav,
    fine = (x, z, y) => {
      const f = g.world.floorAt(x, z, y + 1);
      return Math.abs(f - y) < 2.5 &&
        !nav.solid(x, z, f) &&
        g.physics.raycast(V(x, f + 1.9, z), V(0, 1, 0), 6, 1) === null &&
        [
          [0, 0],
          [0.5, 0],
          [-0.5, 0],
          [0, 0.5],
          [0, -0.5],
        ].every(([a, b]) => (g.physics.raycast(V(x + a, f + 2.4, z + b), V(0, -1, 0), 2.2, ALL)?.dist ?? 9) > 2.05)
        ? f
        : null;
    };
  g.npcs.setAmbient(0);
  g.vehicles.setTraffic(0);
  g.vehicles.wanted = 0;
  P.teleport(O.X, O.Z, 0);
  for (let i = 0; i < 90; i++) await C.step();
  for (let i = 0; i < 300; i++) {
    const x = O.X + (Math.random() - 0.5) * 30,
      z = O.Z + (Math.random() - 0.5) * 30;
    if (fine(x, z, P.position.y) !== null) {
      P.teleport(x, z, 0);
      break;
    }
  }
  for (let i = 0; i < 60; i++) await C.step();
  const h = P.position.clone(),
    way = Math.random() * 6.28,
    spot = (cx, cz, lo, hi) => {
      for (let i = 0; i < 600; i++) {
        const a = Math.random() * 6.28,
          r = lo + Math.random() * (hi - lo),
          x = cx + Math.sin(a) * r,
          z = cz + Math.cos(a) * r,
          y = fine(x, z, h.y);
        if (y !== null && men.every((m) => Math.hypot(m.position.x - x, m.position.z - z) > 1.3)) return { x, y, z };
      }
      return null;
    },
    men = [],
    said = [],
    acts = [],
    log = new Map(),
    GUN = ['ak', 'ak', 'pkm', 'ak', 'enfield', 'svd'];
  const add = async (side, i, here) => {
    const c = side === 'us' ? [h.x, h.z] : [h.x + Math.sin(way) * 26, h.z + Math.cos(way) * 26],
      q = here ?? spot(...c, side === 'us' ? 1.5 : 0, side === 'us' ? 6 : 11);
    if (!q) return;
    const n = g.npcs.spawn({
      model: side === 'us' ? ['man_a', 'man_b', 'man_c'][i % 3] : i % 2 ? 'looter_b' : 'looter_a',
      look: side === 'us' ? i + 1 : 50 + (i % 5),
      ...q,
      yaw: Math.random() * 6.28,
      id: side + i,
      story: true,
      health: 100,
    });
    for (let k = 0; k < 300 && !n.rig; k++) await C.step();
    const m = soldier(g, n, { side, gun: side === 'us' ? 'ak' : GUN[i % GUN.length], post: side === 'us' ? { x: h.x, z: h.z, r: 12 } : null });
    men.push(m);
    for (const f of ['pose', 'steer']) {
      const old = m[f].bind(m);
      m[f] = (...a) => {
        const t = C.real.now();
        old(...a);
        body += C.real.now() - t;
      };
    }
    log.set(m, { id: m.id, gun: m.gun.id, shots: 0, hits: 0, loads: 0, throws: 0, falls: 0, cries: {}, went: 0, stuck: 0, down: null, inWall: 0 });
    {
      const go = m.go.bind(m);
      m.go = (...a) => {
        if (side === 'them' && M.of(m)?.doing === 'flank') acts.push({ id: m.id, k: 'flank', t: g.time });
        return go(...a);
      };
    }
    const shoot = m.shoot.bind(m),
      take = m.take.bind(m),
      load = m.reload.bind(m),
      toss = m.throw.bind(m),
      L = log.get(m);
    m.shoot = (k) => {
      const l = shoot(k);
      if (l) {
        L.shots++;
        if (l.who) L.hits++;
      }
      return l;
    };
    m.take = (b) => {
      const r = take(b);
      if (r === 'hurt' && n.limp) L.falls++;
      return r;
    };
    m.reload = () => {
      const o = m.loading,
        more = m.gun.load.each && m.rounds > m.gun.mag * 0.45;
      load();
      if (!o && m.loading) {
        L.loads++;
        if (side === 'them' && !more) acts.push({ id: m.id, k: 'loading', t: g.time });
      }
    };
    m.throw = (p) => {
      L.throws++;
      if (side === 'them') acts.push({ id: m.id, k: 'grenade', t: g.time });
      toss(p);
    };
    m.onCry = (c) => (L.cries[c] = (L.cries[c] ?? 0) + 1);
  };
  g.on('combat:shout', (q) => said.push({ id: q.by.id, say: q.say, t: g.time, to: q.to ? [+q.to.x.toFixed(1), +q.to.z.toFixed(1)] : null }));
  if (O.row) return rows();
  for (let i = 0; i < O.foes; i++) await add('them', i);
  for (let i = 0; i < O.friends; i++) await add('us', i);
  for (let i = 0; i < 90; i++) await C.step();
  M.alarm();
  /* one man, eight stills side by side */ async function rows() {
    /* two places 11 m apart with nothing between them, and room for a camera round the man */ const open = () => {
      const free = (q, a, l) =>
        !g.physics.raycast(V(q.x, q.y + 1.1, q.z), V(Math.sin(a), 0, Math.cos(a)), l, ALL) &&
        !g.physics.raycast(V(q.x, q.y + 0.5, q.z), V(Math.sin(a), 0, Math.cos(a)), l, ALL);
      for (let i = 0; i < 6000; i++) {
        const far = 10 + i / 80,
          x = h.x + (Math.random() - 0.5) * far,
          z = h.z + (Math.random() - 0.5) * far,
          y = fine(x, z, h.y);
        if (y === null) continue;
        const man = { x, y, z };
        if ([0, 1, 2, 3, 4, 5, 6, 7].some((k) => !free(man, k * 0.785, 6.5))) continue;
        for (let k = 0; k < 24; k++) {
          const a = k * 0.262,
            X = x + Math.sin(a) * 11,
            Z = z + Math.cos(a) * 11,
            Y = fine(X, Z, y);
          if (Y !== null && Math.abs(Y - y) < 0.8 && free(man, a, 11.5)) return { man, me: { x: X, y: Y, z: Z } };
        }
      }
      throw new Error('no open ground here');
    };
    const out = {},
      notes = [];
    M.set({ most: 1, grenades: false, flank: false });
    for (const kind of O.row.split(',')) {
      men.length = 0;
      const at = open();
      await add('them', 0, at.man);
      const m = men[0],
        n = m.person,
        p = m.position;
      P.teleport(at.me.x, at.me.z, Math.atan2(p.x - at.me.x, p.z - at.me.z));
      n.yaw = Math.atan2(at.me.x - p.x, at.me.z - p.z);
      for (let i = 0; i < 240; i++) await C.step();
      if (kind !== 'fists') m.rest(true);
      const cv = document.createElement('canvas'),
        X = cv.getContext('2d'),
        W = 480,
        H = 400;
      cv.width = W * 4;
      cv.height = H * 2;
      let k = 0;
      const c = g.camera,
        cam = P.camera,
        old = cam.update;
      let from = p.clone(),
        yaw = n.yaw;
      const eye = () => {
        const a = yaw + 0.75,
          far = kind === 'duck' ? 4 : 6;
        c.position.set(from.x + Math.sin(a) * far, from.y + 1.6, from.z + Math.cos(a) * far);
        c.fov = 40;
        c.updateProjectionMatrix();
        c.up.set(0, 1, 0);
        c.lookAt(p.x, p.y + 0.95, p.z);
        c.updateMatrixWorld();
      };
      cam.update = () => eye();
      const still = async (t) => {
        look = eye;
        await C.step(null, () => {
          X.drawImage(
            e.canvas,
            (e.canvas.width - (e.canvas.height * W) / H) / 2,
            0,
            (e.canvas.height * W) / H,
            e.canvas.height,
            (k % 4) * W,
            (k >> 2) * H,
            W,
            H,
          );
          X.fillStyle = '#fff';
          X.font = '20px sans-serif';
          X.fillText(t, (k % 4) * W + 10, (k >> 2) * H + 26);
        });
        look = null;
        k++;
      };
      const run = async (times, each) => {
        const t0 = g.time;
        for (const t of times) {
          while (g.time - t0 < t) {
            await C.step();
            each?.(g.time - t0);
          }
          await still(t.toFixed(2) + ' s');
        }
      };
      if (kind === 'duck') {
        m.rest(false);
        m.fire = 'hold';
        const q = M.of(m);
        q.update = () => {};
        m.look(P.position);
        m.aim(P.eyes ? P.position : V(p.x + Math.sin(yaw) * 20, p.y + 1.4, p.z + Math.cos(yaw) * 20));
        for (let i = 0; i < 60; i++) await C.step();
        yaw = n.yaw;
        const h = m.eyes(V()),
          side = V(Math.cos(yaw), 0, -Math.sin(yaw)),
          dir = V(-Math.sin(yaw), 0, -Math.cos(yaw)),
          low = [];
        await still('before');
        w.shoot({ from: h.clone().addScaledVector(side, 0.5).addScaledVector(dir, -12), dir, gun: (await import('/src/combat/guns.ts')).GUNS.ak, by: w.me });
        await run([0.06, 0.13, 0.2, 0.3, 0.45, 0.6, 0.9], (t) => low.push([+t.toFixed(2), +(h.y - m.eyes(V()).y).toFixed(3)]));
        const top = low.reduce((a, b) => (b[1] > a[1] ? b : a));
        notes.push({ kind, down_m: top[1], at_s: top[0], left_after: low.at(-1) });
      }
      if (kind === 'low') {
        m.rest(false);
        m.fire = 'hold';
        const q = M.of(m);
        q.update = () => {};
        const u = V(Math.sin(n.yaw), 0, Math.cos(n.yaw)),
          at = p
            .clone()
            .addScaledVector(u, 20)
            .setY(p.y + 1.2),
          to = (a, b) => [{ x: p.x + u.x * a + u.z * b, z: p.z + u.z * a - u.x * b }],
          wait = async (s, f) => {
            for (let i = 0; i < s * 60; i++) {
              await C.step();
              f?.();
            }
          },
          here = () => from.copy(p);
        yaw = n.yaw;
        m.look(at);
        /* his clothes and his gun come only when he is drawn */ look = eye;
        for (let i = 0; i < 40; i++) await C.step();
        look = null;
        m.low(true);
        await wait(0.4);
        await still('going down');
        await wait(1.2);
        await still('on one knee');
        m.aim(at);
        await wait(1);
        await still('aims');
        m.aim(null);
        void m.go(to(5, 0));
        await wait(1.2, here);
        await still('goes');
        await wait(0.25, here);
        await still('goes');
        m.halt();
        await wait(0.5);
        m.aim(at);
        void m.go(to(0, 4), { facing: at });
        await wait(1, here);
        await still('aims and goes sideways');
        await wait(0.3, here);
        await still('aims and goes sideways');
        m.halt();
        m.low(false);
        await wait(0.8, here);
        await still('up');
      }
      if (kind === 'give_up') {
        m.rest(false);
        const q = M.of(m),
          way = [];
        M.alarm();
        for (let i = 0; i < 30; i++) await C.step();
        from = p.clone();
        yaw = n.yaw;
        const u = V(p.x - P.position.x, 0, p.z - P.position.z).normalize();
        let l = 16;
        const o = V(p.x, p.y + 1, p.z);
        const hit = g.physics.raycast(o, u, 16, ALL);
        if (hit) l = Math.max(3, hit.dist - 1);
        way.push({ x: p.x + u.x * l, z: p.z + u.z * l });
        m.surrender(way, w.me);
        const feet = [],
          r = n.rig;
        let was = null;
        await run([0.3, 0.6, 0.9, 1.4, 2.4, 3.2, 4.5, 6.5], (t) => {
          if (t < 3) return;
          const f = ['L_Foot', 'R_Foot'].map((b) => r.bone(b, V()));
          if (was) feet.push(...f.map((a, i) => (a.y - p.y < 0.13 ? Math.hypot(a.x - was[i].x, a.z - was[i].z) * 60 : null)).filter((x) => x !== null));
          was = f;
        });
        feet.sort((a, b) => a - b);
        notes.push({
          kind,
          alive: m.alive,
          health: m.health,
          guns: w.drops.list.length,
          foes: w.fighters.foes(w.me, 99).length,
          slide_mid: +feet[feet.length >> 1]?.toFixed(2),
          way: l.toFixed(1),
          speed: +n.speed.toFixed(2),
        });
      }
      if (kind === 'fists') {
        m.fire = 'hold';
        M.alarm();
        M.of(m).take('press');
        const d = [],
          hp = P.health,
          does = [];
        from = P.position.clone();
        yaw = Math.atan2(p.x - from.x, p.z - from.z);
        let near = null;
        await run([1, 2, 3.5, 5, 6.5, 8, 9.5, 11], (t) => {
          const l = Math.hypot(p.x - P.position.x, p.z - P.position.z);
          if (l < 1.6) near ??= +t.toFixed(1);
          const q = M.of(m),
            now = `${q.role} ${m.resting ? 'resting' : q.doing || '-'}${m.crouching ? ' low' : ''}`;
          if (does.at(-1)?.[1] !== now) does.push([+t.toFixed(1), now]);
          if (Math.round(t * 60) % 60 === 0) d.push(+l.toFixed(1));
          if (t > 1 && Math.round(t * 60) % 240 === 0) M.of(m)?.take('press');
        });
        notes.push({ kind, near, metres: d, does, lost: +(hp - P.health).toFixed(0), shots: log.get(m).shots });
      }
      cam.update = old;
      out[kind] = cv.toDataURL('image/jpeg', 0.9);
      w.clear();
      n.remove();
      P.health = P.maxHealth;
      for (let i = 0; i < 20; i++) await C.step();
    }
    return { out: { men: [], notes, said }, shots: out };
  }
  const shots = {},
    cost = [],
    legs = [],
    cv = document.createElement('canvas'),
    X = cv.getContext('2d');
  cv.width = O.W;
  cv.height = O.H;
  const upd = w.update.bind(w);
  w.update = (dt) => {
    const t = C.real.now();
    upd(dt);
    cost.push(C.real.now() - t);
    legs.push(body);
    body = 0;
  };
  const clear = (m, a, far) => {
    const p = m.position,
      o = V(p.x, p.y + 1.25, p.z),
      d = V(Math.sin(a) * far, 0.45, Math.cos(a) * far),
      l = d.length() + 0.3;
    d.normalize();
    return (
      !g.physics.raycast(o.addScaledVector(d, 0.5), d, l - 0.5, ALL) &&
      men.every(
        (n) =>
          n === m ||
          Math.abs(Math.sin(Math.atan2(n.position.x - p.x, n.position.z - p.z) - a)) * Math.hypot(n.position.x - p.x, n.position.z - p.z) > 0.6 ||
          Math.cos(Math.atan2(n.position.x - p.x, n.position.z - p.z) - a) < 0,
      )
    );
  };
  const seen = (m) => {
    const o = P.position.clone().setY(P.position.y + 1.7),
      d = V(m.position.x, m.position.y + 1.4, m.position.z).sub(o),
      l = d.length();
    return !g.physics.raycast(o, d.normalize(), l - 0.4, ALL);
  };
  const sideOf = (m, far = 4) => [0.9, -0.9, 0.5, -0.5, 1.3, -1.3, 1.7, -1.7, 2.2, -2.2].map((a) => m.yaw + a).find((a) => clear(m, a, far));
  const pic = async (name, m, y, far = 4) => {
    const c = g.camera,
      p = m.position;
    look = () => {
      c.position.set(p.x + Math.sin(y) * far, p.y + 1.6, p.z + Math.cos(y) * far);
      c.fov = 40;
      c.updateProjectionMatrix();
      c.up.set(0, 1, 0);
      c.lookAt(p.x, p.y + 0.95, p.z);
      c.updateMatrixWorld();
    };
    const cam = P.camera,
      old = cam.update,
      view = look;
    look = null;
    cam.update = () => view();
    /* first the body near by, then the picture */ for (let i = 0; i < 8; i++) await C.step();
    look = view;
    await C.step(null, () => X.drawImage(e.canvas, 0, 0, O.W, O.H));
    shots[name] = cv.toDataURL('image/jpeg', 0.92);
    cam.update = old;
    look = null;
  };
  const want = {
      aim: (m) => m.side === 'them' && m.steady > 0.8 && !m.crouching,
      aim_us: (m) => m.side === 'us' && m.steady > 0.8,
      load: (m) => m.loading && m.held?.done > 0.3 && m.held?.done < 0.5,
      cover: (m) => m.crouching && !m.moving && !m.loading && M.of(m)?.spot && M.of(m).settled,
      run: (m) => m.moving && m.person.speed > 3.5,
      throw: (m) => m.toss && m.toss.t > 0.1 && m.toss.t < 0.2,
      fall: (m) => m.side === 'them' && !m.alive && m.person.limp,
    },
    got = {};
  let wide = null,
    hurt = 0;
  const t0 = g.time,
    last = new Map();
  for (let k = 0; k < O.secs * 60; k++) {
    hurt += P.maxHealth - P.health;
    P.health = P.maxHealth;
    await C.step();
    const t = g.time - t0;
    if (P.state === 'dead') return { error: 'player died' };
    for (const m of men) {
      const L = log.get(m),
        p = m.position,
        q = last.get(m);
      if (!m.alive) {
        if (L.down === null && !m.alive) L.down = +t.toFixed(1);
        continue;
      }
      if (!q) last.set(m, { x: p.x, z: p.z, t, gx: p.x, gz: p.z });
      else {
        L.went += Math.hypot(p.x - q.gx, p.z - q.gz);
        q.gx = p.x;
        q.gz = p.z;
        if (!m.moving || Math.hypot(p.x - q.x, p.z - q.z) > 0.5) {
          q.x = p.x;
          q.z = p.z;
          q.t = t;
        } else if (t - q.t > 3) {
          L.stuck++;
          q.t = t;
          L.at = [+p.x.toFixed(1), +p.z.toFixed(1)];
        }
      }
      if (k % 10 === 0 && nav.solid(p.x, p.z, p.y)) L.inWall++;
    }
    if (k % 3 === 0 && !O.bare)
      for (const [n, f] of Object.entries(want)) {
        if (got[n]) continue;
        const m = men.find((m) => m.person.rig && f(m) && sideOf(m) !== undefined);
        if (m) {
          got[n] = m.id + ' at ' + t.toFixed(1);
          await pic(n, m, sideOf(m));
        }
      }
    const near =
      O.wide &&
      !wide &&
      t > 5 &&
      k % 10 === 0 &&
      men
        .filter((m) => m.side === 'them' && m.alive && m.person.camD < 45 && (m.steady > 0.5 || t > 9) && seen(m))
        .sort((a, b) => a.person.camD - b.person.camD)[0];
    if (near) {
      got.wide = near.id + ' at ' + t.toFixed(1);
      P.camera.yaw = Math.atan2(near.position.x - P.position.x, near.position.z - P.position.z);
      P.camera.pitch = -0.05;
      for (let i = 0; i < 20; i++) await C.step();
      look = () => {};
      await C.step(null, () => (wide = e.canvas.toDataURL('image/jpeg', 0.9)));
      look = null;
    }
    if (!men.some((m) => m.side === 'them' && m.alive)) break;
  }
  const calls = () => {
    const o = {};
    for (const k of ['flank', 'loading', 'grenade']) {
      const S = said.filter((q) => q.say === k),
        A = acts.filter((q) => q.k === k),
        gaps = [];
      let none = 0;
      for (const a of A) {
        const s = S.filter((q) => q.id === a.id && q.t <= a.t && a.t - q.t < 6.5).at(-1);
        if (s) {
          gaps.push(+(a.t - s.t).toFixed(2));
          s.done = true;
        } else none++;
      }
      o[k] = {
        acts: A.length,
        without_call: none,
        before: gaps,
        not_done: S.filter((q) => !q.done).length,
        without_place: k === 'loading' ? 0 : S.filter((q) => k === 'flank' && !q.to).length,
      };
    }
    o.list = said.map((q) => `${(q.t - t0).toFixed(1)} ${q.id} ${q.say}${q.to ? ' ' + q.to : ''}`);
    return o;
  };
  const ms = (l) => (l.sort((a, b) => a - b), { mean: +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(2), p99: +l[Math.floor(l.length * 0.99)].toFixed(2) }),
    out = {
      secs: +(g.time - t0).toFixed(1),
      men: [...log.values()],
      calls: calls(),
      got,
      hurt: Math.round(hurt),
      ms: { fight: ms(cost), bodies: ms(legs) },
      drops: w.drops.list.length,
      pals: w.fighters.list.length,
    };
  w.clear();
  await C.step();
  out.after = {
    fighters: w.fighters.list.length,
    men: w.men.size,
    minds: M.men.length,
    palms: men.map((m) => m.person.rig?.palms[1].w).filter((x) => x > 0).length,
  };
  return { out, shots, wide };
}
fs.mkdirSync(OUT, { recursive: true });
const srv = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5480 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  p.on('pageerror', (x) => {
    bad++;
    console.log('ERROR', x.message, x.stack?.slice(0, 600));
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && !/404/.test(m.text())) {
      bad++;
      console.log('error:', m.text().slice(0, 500));
    }
  });
  await p.addInitScript(clock);
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=11&quality=low`, { timeout: 120000 });
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(() => __clock.take());
  const r = await p.evaluate(play, O);
  if (r.error) {
    bad++;
    console.log(r.error);
  } else {
    for (const [k, v] of Object.entries(r.shots)) fs.writeFileSync(path.join(OUT, k + '.jpg'), Buffer.from(v.split(',')[1], 'base64'));
    if (r.wide) fs.writeFileSync(path.join(OUT, 'wide.jpg'), Buffer.from(r.wide.split(',')[1], 'base64'));
    for (const m of r.out.men) console.log(JSON.stringify(m));
    delete r.out.men;
    console.log(JSON.stringify(r.out));
    console.log('pictures in', OUT);
  }
} finally {
  await b.close();
  await srv.close();
}
process.exit(bad ? 1 : 0);
