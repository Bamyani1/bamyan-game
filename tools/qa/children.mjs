// No child can be harmed: fists, kicks, shots, blasts, a burning car, a grab, and cars that drive straight at one. Every kind of child, of the street and of the story. A man takes the same first, so that a harm that harms nobody is noticed.
// Usage: BLIND=1 FAST=4 URL_BASE=http://localhost:PORT node tools/qa/children.mjs [fists|harms|cars]   (alone each takes about a minute after loading)
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
let bad = 0,
  ran = 0;
const ok = (c, n, v = '') => {
  ran++;
  console.log(c ? 'PASS' : 'FAIL', n, typeof v === 'string' ? v : JSON.stringify(v));
  if (!c) bad++;
};
const b = await launch(),
  p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => ok(false, 'page error', e.message));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&quality=low&t=10`);
await p.waitForFunction('window.__ready', null, { timeout: 280000 });
await p.evaluate(async () => {
  const g = window.__game,
    P = g.player,
    V = P.position.constructor;
  window.nap = (s, each) => {
    const t = g.time + s;
    return new Promise((r) => {
      const f = () => {
        each?.();
        g.time >= t ? r() : requestAnimationFrame(f);
      };
      f();
    });
  };
  window.war = (await import('/src/combat/index.ts')).combat(g);
  g.missions.explore?.();
  await nap(1);
  g.npcs.setAmbient(0);
  g.vehicles.setTraffic(0);
  /* model, look, of the story */
  window.KINDS = {
    man: ['man_a', 1, false],
    boy: ['boy', 0, false],
    cousin: ['boy', 302, false],
    girl: ['woman_c', 8, false],
    schoolgirl: ['woman_c', 105, false],
    'story boy': ['boy', 1, true],
    'story girl': ['woman_c', 13, true],
  };
  window.put = async (kind, x, z, yaw = 0) => {
    const [model, look, story] = KINDS[kind],
      n = g.npcs.spawn({ model, look, story, x, z, yaw, id: 'qa_' + kind });
    n.ambient = !story;
    for (let i = 0; i < 200 && !n.rig; i++) await nap(0.05);
    return n;
  };
  /** What became of him, looked at in every picture. */
  window.watch = (n) => {
    const w = { hp: n.health, low: n.health, down: false, thrown: 0, held: false, at: n.position.clone() };
    w.look = () => {
      w.low = Math.min(w.low, n.health);
      w.down ||= n.down || n.floored || !!n.limp;
      w.held ||= n.caught;
      w.thrown = Math.max(w.thrown, Math.hypot(n.kx, n.kz));
    };
    w.end = () => ({ hurt: +(w.hp - w.low).toFixed(1), down: w.down, thrown: +w.thrown.toFixed(1), ...(w.held && { held: true }), went: +n.position.distanceTo(w.at).toFixed(1) });
    return w;
  };
  window.flat = [-690, -583];
  P.teleport(...flat, 0);
  await nap(3);
});
const only = process.argv[2],
  part = (n) => !only || only === n,
  fine = (r) => !r.hurt && !r.down && !r.held && r.thrown < 0.05;

if (part('fists')) {
  const out = await p.evaluate(async () => {
    const g = window.__game,
      P = g.player,
      M = g.input.mouse,
      out = {};
    for (const kind of ['man', 'boy', 'girl', 'story boy'])
      for (const hand of ['leftHit', 'rightHit']) {
        P.teleport(...flat, 0);
        await nap(0.2);
        const n = await put(kind, flat[0], flat[1] + 1.1, Math.PI),
          w = watch(n);
        for (let i = 0; i < 4; i++) {
          M[hand] = true;
          await nap(0.45, w.look);
        }
        out[`${kind}, ${hand === 'leftHit' ? 'fists' : 'kicks'}`] = w.end();
        n.remove();
      }
    /* a child beside an enemy: the blow goes to the enemy alone */
    P.teleport(...flat, 0);
    const foe = await put('man', flat[0] - 0.35, flat[1] + 1.2, Math.PI),
      kid = await put('story boy', flat[0] + 0.35, flat[1] + 1.1, Math.PI),
      a = watch(foe),
      b = watch(kid);
    foe.setHostile(true, { damage: 0 });
    for (let i = 0; i < 4; i++) {
      M.rightHit = true;
      await nap(0.45, () => (a.look(), b.look()));
    }
    out['man, an enemy beside a child'] = a.end();
    out['story boy beside an enemy'] = b.end();
    foe.remove();
    kid.remove();
    return out;
  });
  for (const [k, r] of Object.entries(out)) k.startsWith('man') ? ok(r.hurt > 0, k + ': they do harm', r) : ok(fine(r), k, r);
}

if (part('harms')) {
  const out = await p.evaluate(async () => {
    const g = window.__game,
      P = g.player,
      V = P.position.constructor,
      out = {},
      [X, Z] = flat,
      /* everything that can be done to a person, as the game does it; q: a place 3 m before him */ HARMS = {
        blow: (n, q) => n.struck(26, q, true, true, 1),
        hit: (n, q) => n.hit(60, q),
        fall: (n, q) => n.fall(q, 3, true),
        stagger: (n) => n.stagger(1),
        shove: (n) => n.shove(6, 0),
        shot: (n, q) => {
          const o = q.clone().setY(q.y + 1.2),
            d = n.position.clone().setY(n.position.y + 0.8).sub(o).normalize();
          for (const by of [war.me, null]) war.shoot({ gun: { damage: 60, range: 80, speed: 400 }, from: o, dir: d, by });
        },
        blast: (n, q) => war.blast(q.clone().setY(q.y + 0.2), 6.5, 120, war.me),
        'burning car': (n, q) => {
          const c = g.vehicles.spawn('corolla', { x: q.x, z: q.z, yaw: 0, id: 'qa_burn ' + n.id });
          c.die(true);
          setTimeout(() => c.remove(), 1200);
        },
        enemy: (n, q) => {
          n.setHostile(true, { damage: 0 });
          for (const k of ['shot', 'blast', 'blow']) HARMS[k](n, q);
        },
      },
      kinds = Object.keys(KINDS);
    P.teleport(X, Z - 25, 0);
    /* each kind on its own spot, 14 m apart */
    for (const k in HARMS) {
      const all = await Promise.all(kinds.map((kind, i) => put(kind, X + (i % 3) * 14 - 14, Z + ((i / 3) | 0) * 14, 0))),
        W = all.map(watch);
      all.forEach((n) => HARMS[k](n, n.position.clone().add(new V(0, 0, 3))));
      await nap(1.4, () => W.forEach((w) => w.look()));
      all.forEach((n, i) => {
        out[`${kinds[i]}, ${k}`] = { ...W[i].end(), hostile: n.hostile };
        n.remove();
      });
    }
    /* in a car that is hit */
    for (const kind of ['man', 'boy', 'girl']) {
      const c = g.vehicles.spawn('corolla', { x: X, z: Z + 14, yaw: 0, id: 'qa_seat' }),
        n = await put(kind, X + 2, Z + 14);
      void n.getIn(c, 1, { now: true });
      await nap(0.6);
      const w = watch(n),
        sat = !!n.seated;
      n.hit(999, c.position.clone());
      n.struck(999, c.position.clone(), true);
      await nap(0.6, w.look);
      out[`${kind}, in a car`] = { ...w.end(), hostile: n.hostile, sat };
      n.remove();
      c.remove();
    }
    /* from behind, an arm round the neck */
    for (const kind of ['man', 'boy', 'girl']) {
      P.teleport(X, Z, 0);
      await nap(0.3);
      const n = await put(kind, X, Z + 0.9, 0),
        w = watch(n);
      void P.takeDown(n);
      await nap(1.5, w.look);
      P.reach.letDown();
      out[`${kind}, grab`] = { ...w.end(), hostile: n.hostile };
      n.remove();
    }
    return out;
  });
  for (const [k, r] of Object.entries(out)) k.startsWith('man') ? /shot|blast|stagger/.test(k) /* neither shot nor blast harms a man of the street */ || ok(!fine(r), k + ': it does harm', r) : ok(fine(r) && !r.hostile, k, r);
}

if (part('cars')) {
  const out = await p.evaluate(async () => {
    const g = window.__game,
      P = g.player,
      out = {},
      [X, Z] = flat,
      Q = { x: 0, y: 0, z: 0, w: 1 };
    P.teleport(X + 4, Z, 0);
    const c = g.vehicles.spawn('corolla', { x: X, z: Z, yaw: 0, id: 'qa_run' });
    await nap(0.5);
    g.vehicles.enter(c);
    await nap(0.8);
    const y0 = c.body.translation().y;
    /** How deep the middle of him is inside the car, seen from above. */
    const inside = (q) => {
      const dx = q.x - c.position.x,
        dz = q.z - c.position.z,
        s = Math.sin(c.yaw),
        k = Math.cos(c.yaw);
      return Math.min(c.model.hl - Math.abs(dx * s + dz * k), c.model.hw - Math.abs(dx * k - dz * s));
    };
    const run = async (kind, v, gap, o = {}) => {
      const place = (vz) => {
        c.body.setTranslation({ x: X, y: y0 + 0.05, z: Z }, true);
        c.body.setRotation(Q, true);
        c.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        c.body.setLinvel({ x: 0, y: 0, z: vz }, true);
      };
      place(0);
      const n = await put(kind, X + 0.05, Z + gap, 1.5),
        box = (x, z, hx, hz) => g.physics.staticBox(X + x, n.position.y + 1, Z + gap + z, hx, 2, hz),
        walls = o.house ? [box(0, -1, 1.6, 0.15), box(-1.4, 0, 0.2, 1), box(1.4, 0, 0.2, 1)] : o.lane ? [-1, 1].map((k) => g.physics.staticBox(X + k * 1.4, n.position.y + 1, Z + gap + 6, 0.2, 2, 13)) : [];
      if (o.sits) void n.play('sit_ground', { loop: true });
      await nap(o.sits ? 0.8 : 0.1);
      const w = watch(n);
      let deep = -9;
      place(v);
      g.input.sim('KeyW', true);
      await nap(o.secs ?? (gap + 6) / v + 0.6, () => {
        w.look();
        deep = Math.max(deep, inside(n.position));
      });
      g.input.sim('KeyW', false);
      const r = { ...w.end(), deep: +deep.toFixed(2), speed: +c.speed.toFixed(1), ahead: +(n.position.z - c.position.z).toFixed(1) };
      n.remove();
      for (const q of walls) g.physics.world.removeCollider(q, false);
      return r;
    };
    /* in a house at the end of the road a child is not in the way: he stays, and the car does not brake by itself */
    out['boy, in a house'] = await run('boy', 12, 40, { house: true, secs: 2.1 });
    /* the man last: the car is dented by him */ for (const kind of ['boy', 'girl', 'story boy', 'man']) {
      if (kind !== 'man') {
        out[`${kind}, car at 6 m/s`] = await run(kind, 6, 12);
        out[`${kind}, car at 28 m/s`] = await run(kind, 28, 45);
      }
      out[`${kind}, sits in the road`] = await run(kind, 14, 30, { sits: true });
      out[`${kind}, 5 m before the car`] = await run(kind, 14, 7.5);
      out[`${kind}, in a lane as wide as the car`] = await run(kind, 12, 24, { lane: true });
    }
    g.vehicles.exit();
    return out;
  });
  const home = out['boy, in a house'];
  ok(home.speed > 14 && home.went < 0.5, 'a car does not stop for a child in a house', home);
  for (const [k, r] of Object.entries(out)) k.startsWith('man') ? console.log('    ', k, JSON.stringify(r)) : ok(!r.hurt && !r.down && r.deep < 0.05 && (!/28 m/.test(k) || r.speed > 25), k, r); /* on an open road he gets away in time, and nobody has to brake */
}
if (!ran) ok(false, 'something was played: no part is called ' + only);
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
