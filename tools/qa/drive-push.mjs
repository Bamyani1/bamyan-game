// Nobody on foot moves a car. The hero walks, runs, sprints and jumps against every kind of vehicle, parked, with a driver, wrecked and burning; cars drive up to him; cars hit each other.
// Usage: node tools/qa/drive-push.mjs [corolla truck motorbike ...] [--only parked,wreck,driver,slope,feet,others,moving,beast,round,slow,weight,rails]   (two minutes, nothing is drawn, works without a graphics chip)
import { launch } from './browser.mjs';
Object.assign(process.env, { BLIND: '1', DARK: '1', FAST: '1' });
const argv = process.argv.slice(2),
  at = argv.indexOf('--only'),
  only = at < 0 ? null : argv.splice(at, 2)[1].split(','),
  kinds = argv.length ? argv : ['corolla', 'hilux', 'van', 'truck', 'motorbike', 'zarang', 'bicycle', 'buggy', 'tractor'];
let base = process.env.URL_BASE,
  server = null,
  bad = 0;
if (!base) {
  const { createServer } = await import('vite');
  server = await createServer({ logLevel: 'error', server: { port: 5294, hmr: false } });
  await server.listen();
  base = server.resolvedUrls.local[0].replace(/\/$/, '');
}
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on('pageerror', (e) => {
    bad++;
    console.log('PAGEERROR', e.message);
  });
  await p.routeWebSocket(/.*/, () => {});
  await p.goto(`${base}/?qa&only=ground,player,npcs,vehicles&notraffic&quality=low&t=12`);
  await p.waitForFunction('window.__ready', null, { timeout: 200000 });
  await p.evaluate(lab);
  const show = (name, rows) => {
    for (const [n, v, most, least = 0] of rows) {
      const ok = Number.isFinite(v) && v <= most && v >= least;
      if (!ok) bad++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(10)} ${n.padEnd(46)} ${String(v).padStart(8)}   allowed ${least} to ${most}`);
    }
  };
  for (const s of ['parked', 'driver', 'wreck', 'slope', 'feet', 'others', 'moving', 'beast', 'round', 'slow'])
    if (!only || only.includes(s)) for (const k of kinds) show(k, await p.evaluate(([s, k]) => window.__push[s](k), [s, k]));
  for (const s of ['weight', 'rails']) if (!only || only.includes(s)) show('', await p.evaluate((s) => window.__push[s](), s));
} finally {
  await b.close();
  await server?.close();
}
console.log(bad ? `\n${bad} WRONG` : '\nALL PASS');
process.exit(bad ? 1 : 0);

/** Runs in the page. */
function lab() {
  const g = window.__game,
    V = g.vehicles,
    P = g.player,
    I = g.input,
    L = V.ctx.list,
    X = 300.2,
    Z = -236.3,
    R = (n, d = 2) => +n.toFixed(d),
    OWN = { bicycle: 'motorbike', buggy: 'hilux', tractor: 'truck' };
  const pass = (s) => window.__pass(s * 1000),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    keys = (...on) => {
      for (const c of ['KeyW', 'ShiftLeft', 'Space']) I.sim(c, on.includes(c));
    };
  const fresh = () => {
    keys();
    for (const c of [...L]) c.remove();
    P.health = P.maxHealth;
  };
  const put = (k, x = X, z = Z, yaw = 0, more = {}) => V.spawn(OWN[k] ?? k, { x, z, yaw, look: k, id: `push${Math.random()}`, ...more });
  const where = (c) => {
      const t = c.body.translation();
      return { x: t.x, y: t.y, z: t.z, yaw: c.yaw };
    },
    off = (c, a) => {
      const t = where(c);
      return Math.hypot(t.x - a.x, t.z - a.z);
    };
  /** Puts the hero in the car's own frame: `f` metres ahead of its middle, `l` to its left, looking at it. */
  const stand = (c, f, l) => {
    const t = where(c),
      x = t.x + c.fwd.x * f + c.left.x * l,
      z = t.z + c.fwd.z * f + c.left.z * l,
      yaw = Math.atan2(t.x - x, t.z - z);
    P.teleport(x, z, yaw);
    P.camera.yaw = yaw;
    return yaw;
  };
  /** The greatest shift of a car in cm and turn in degrees, while the hero goes at it from four sides, a corner, and with a leap. */
  const shove = async (c, s = 1.8) => {
    let far = 0,
      turn = 0,
      reached = 0;
    const a = where(c),
      hl = c.model.hl,
      hw = c.model.hw;
    for (const [f, l, ...k] of [
      [0, hw + 1.6, 'KeyW'],
      [0, -hw - 1.6, 'KeyW', 'ShiftLeft'],
      [hl + 2, 0, 'KeyW', 'ShiftLeft'],
      [-hl - 2, 0, 'KeyW'],
      [hl + 1, hw + 1, 'KeyW', 'ShiftLeft'],
      [hl * 0.8, hw + 2, 'KeyW', 'Space'],
    ]) {
      const yaw = stand(c, f, l);
      await pass(0.15);
      keys(...k);
      let near = 99;
      for (let t = 0; t < s; t += 0.15) {
        P.camera.yaw = yaw;
        await pass(0.15);
        far = Math.max(far, off(c, a));
        turn = Math.max(turn, Math.abs(wrap(c.yaw - a.yaw)));
        const p = P.position;
        near = Math.min(
          near,
          Math.max(
            Math.abs((p.x - c.position.x) * c.fwd.x + (p.z - c.position.z) * c.fwd.z) - hl,
            Math.abs((p.x - c.position.x) * c.left.x + (p.z - c.position.z) * c.left.z) - hw,
          ),
        );
      }
      keys();
      if (near < 0.6) reached++;
    }
    return [
      ['pushed on foot: moved, cm', R(far * 100, 1), 1],
      ['pushed on foot: turned, deg', R((turn * 180) / Math.PI), 0.2],
      ['times he touched it, of 6', reached, 6, 5],
    ];
  };
  const name = (s, r) => r.map(([n, ...q]) => [`${s} ${n}`, ...q]);
  window.__push = {
    async parked(k) {
      fresh();
      const c = put(k);
      await pass(1.5);
      return name('parked:', await shove(c));
    },
    async driver(k) {
      fresh();
      const c = put(k);
      c.setAi({ mode: 'park' });
      await pass(1.5);
      return name('driver waits:', await shove(c));
    },
    async wreck(k) {
      fresh();
      const c = put(k);
      await pass(1);
      c.die(true);
      await pass(4);
      return name('burning:', await shove(c));
    },
    async slope(k) {
      fresh();
      let best = null;
      for (let i = 0; i < 4000 && !best; i++) {
        const x = -900 + (i % 80) * 22,
          z = 100 + ((i / 80) | 0) * 16,
          h = g.world.heightAt.bind(g.world),
          a = (h(x, z + 3) - h(x, z - 3)) / 6;
        if (Math.abs(a) > 0.1 && Math.abs(a) < 0.15 && Math.abs(h(x + 2, z) - h(x - 2, z)) < 0.15 && Math.abs(h(x, z + 6) - h(x, z - 6) - a * 12) < 0.2)
          best = [x, z];
      }
      P.teleport(best[0], best[1] + 9, 0);
      await pass(1);
      const c = put(k, ...best);
      await pass(2.5);
      return name('on a slope:', await shove(c, 1.2));
    },
    async feet(k) {
      /* along its side: he must slide on, not stick */ fresh();
      const c = put(k);
      await pass(1);
      const l = c.model.hw + 0.32;
      stand(c, -c.model.hl + 0.1, l);
      const yaw = c.yaw - 0.35;
      P.camera.yaw = yaw;
      const p0 = P.position.clone();
      keys('KeyW');
      for (let i = 0; i < 10; i++) {
        P.camera.yaw = yaw;
        await pass(0.15);
      }
      keys();
      const d = (P.position.x - p0.x) * c.fwd.x + (P.position.z - p0.z) * c.fwd.z;
      return [['slides along its side in 1.5 s, m', R(d), 9, 2]];
    },
    async others(k) {
      /* a man of the street wants to go to its other side, an enemy goes for the hero who stands there */ fresh();
      const c = put(k);
      await pass(1);
      const a = where(c),
        w = c.model.hw + 2.2;
      let far = 0,
        inside = 0;
      for (const enemy of [false, true]) {
        P.teleport(enemy ? X - w : X, enemy ? Z : Z - 12, 0);
        const n = g.npcs.spawn({ model: 'man_a', x: X + w, z: Z + 0.3, id: 'push' + enemy });
        await pass(0.4);
        if (enemy) n.setHostile(true);
        else void n.walkTo(X - w, Z + 0.3);
        for (let i = 0; i < 60; i++) {
          await pass(0.1);
          far = Math.max(far, off(c, a));
          inside = Math.max(inside, Math.min(c.model.hl - Math.abs(n.position.z - a.z), c.model.hw - Math.abs(n.position.x - a.x)));
        }
        n.remove();
      }
      return [
        ['people and enemies against it: moved, cm', R(far * 100, 1), 1],
        ['people and enemies: how deep inside it, m', R(Math.max(0, inside)), 0.2],
      ];
    },
    async moving(k) {
      /* a driver on his way, the hero stands in the lane */ fresh();
      const c = put(k, X - 30, Z, Math.PI / 2);
      P.teleport(X, Z, -Math.PI / 2);
      await pass(0.6);
      const hp = P.health;
      c.setAi({
        mode: 'path',
        points: [
          [X - 30, Z],
          [X, Z],
          [X + 40, Z],
        ],
        speed: 9,
      });
      let gap = 99,
        top = 0;
      for (let i = 0; i < 80; i++) {
        for (const n of [...g.npcs.list]) n.remove();
        /* he would stop for them too */ await pass(0.1);
        top = Math.max(top, c.speed);
        const dx = P.position.x - c.position.x,
          dz = P.position.z - c.position.z;
        gap = Math.min(gap, Math.max(Math.abs(dx * c.fwd.x + dz * c.fwd.z) - c.model.hl, Math.abs(dx * c.left.x + dz * c.left.z) - c.model.hw));
      }
      return [
        ['drives, m/s', R(top), 12, 2],
        ['driving: closest to the man in its way, m', R(gap), 30, 0.3],
        ['driving: hurt him by', R(hp - P.health), 0],
      ];
    },
    async beast(k) {
      /* a donkey stands in the lane: he brakes for it and finds his way round */ fresh();
      P.teleport(X, Z + 30, 0);
      const c = put(k, X - 30, Z, Math.PI / 2),
        { crowd } = await import('/src/world/animals/crowd.ts');
      await crowd(g).all();
      const b = crowd(g).add('donkey');
      b.x = X;
      b.z = Z;
      b.y = g.world.heightAt(X, Z);
      await pass(0.6);
      c.setAi({
        mode: 'path',
        points: [
          [X - 30, Z],
          [X, Z],
          [X + 40, Z],
        ],
        speed: 9,
      });
      let gap = 99,
        t = 0;
      for (; t < 50 && c.position.x < X + 12; t += 0.05) {
        for (const n of [...g.npcs.list]) n.remove();
        await pass(0.05);
        const dx = X - c.position.x,
          dz = Z - c.position.z;
        gap = Math.min(gap, Math.max(Math.abs(dx * c.fwd.x + dz * c.fwd.z) - c.model.hl, Math.abs(dx * c.left.x + dz * c.left.z) - c.model.hw));
      }
      crowd(g).drop(b);
      return [
        ['a donkey in the lane: closest to its middle, m', R(gap), 30, 0.25],
        ['a donkey in the lane: past it after, s', R(t, 1), 45],
      ];
    },
    async round(k) {
      /* somebody stands in the lane and does not go away, near the hero, further off and far off: the car finds its way round him */ const out = [];
      for (const away of [30, 75, 125]) {
        fresh();
        P.teleport(X, Z + away, 0);
        await pass(0.6);
        const c = put(k, X - 30, Z, Math.PI / 2),
          n = g.npcs.spawn({ model: 'man_a', x: X, z: Z, id: 'push' + away, story: true });
        let hits = 0,
          t = 0;
        n.hit = () => {
          hits++;
        };
        c.setAi({
          mode: 'path',
          points: [
            [X - 30, Z],
            [X, Z],
            [X + 40, Z],
          ],
          speed: 9,
        });
        for (; t < 50 && c.position.x < X + 12; t += 0.05) {
          for (const q of [...g.npcs.list]) if (q !== n) q.remove();
          n.position.x = X;
          n.position.z = Z;
          await pass(0.05);
          if (
            Math.abs(c.speed) > 0.5 &&
            Math.abs((X - c.position.x) * c.fwd.x + (Z - c.position.z) * c.fwd.z) < c.model.hl &&
            Math.abs((X - c.position.x) * c.left.x + (Z - c.position.z) * c.left.z) < c.model.hw
          )
            hits++;
        }
        n.remove();
        out.push([`${away} m away: past a man who stands in the lane, s`, R(t, 1), 45], [`${away} m away: hit him`, hits, 0]);
      }
      return out;
    },
    async slow(k) {
      /* a car that rolls slowly into him moves him aside or stops: never through him, and he does not hold it back like a wall or throw it */ fresh();
      const c = put(k, X - 8, Z, Math.PI / 2);
      P.teleport(X - 8 + c.model.hl + 1.5, Z, 0);
      await pass(0.6);
      let inside = 0,
        most = 0;
      for (let i = 0; i < 180; i++) {
        const q = c.body.linvel();
        if (i < 120) c.body.setLinvel({ x: c.fwd.x * 1.6, y: q.y, z: c.fwd.z * 1.6 }, true);
        await pass(1 / 60);
        most = Math.max(most, Math.hypot(q.x, q.z));
        const dx = P.position.x - c.position.x,
          dz = P.position.z - c.position.z;
        inside = Math.max(inside, Math.min(c.model.hl - Math.abs(dx * c.fwd.x + dz * c.fwd.z), c.model.hw - Math.abs(dx * c.left.x + dz * c.left.z)));
      }
      return [
        ['rolls into him: how deep he is inside it, m', R(Math.max(0, inside)), 0.12],
        ['rolls into him: fastest, m/s', R(most), 2],
      ];
    },
    async weight() {
      const hit = async (a, b, v) => {
        fresh();
        const o = put(b, X, Z, 0),
          m = put(a, X - 9, Z, Math.PI / 2);
        P.teleport(X, Z + 14, 0);
        await pass(1);
        const s = where(o);
        m.body.setLinvel({ x: v, y: 0, z: 0 }, true);
        let top = 0;
        for (let i = 0; i < 40; i++) {
          await pass(0.05);
          top = Math.max(top, Math.hypot(o.vel.x, o.vel.z));
        }
        return [R(top), R(off(o, s)), m.spec.mass / (m.spec.mass + o.spec.mass)];
      };
      const out = [];
      for (const [a, b] of [
        ['corolla', 'corolla'],
        ['corolla', 'truck'],
        ['truck', 'corolla'],
        ['motorbike', 'corolla'],
        ['hilux', 'motorbike'],
      ]) {
        const [v, d, share] = await hit(a, b, 10);
        const free = 10 * share;
        out.push([`${a} at 10 m/s into a ${b}: it leaves at, m/s`, v, R(free * 1.45 + 0.3), R(free * 0.45)], [`${a} into a ${b}: it slides, m`, d, 9]);
      }
      return out;
    },
    async rails() {
      /* far from the hero a driver moves along a line without forces; what he meets must not fly */ const out = [];
      for (const [a, b] of [
        ['corolla', 'truck'],
        ['corolla', 'corolla'],
      ]) {
        fresh();
        const o = put(b, X, Z, 0),
          m = put(a, X - 25, Z, Math.PI / 2);
        P.teleport(X, Z + 75, 0);
        await pass(1);
        const s = where(o);
        m.setAi({
          mode: 'path',
          points: [
            [X - 25, Z],
            [X, Z],
            [X + 40, Z],
          ],
          speed: 9,
        });
        await pass(0.4);
        if (m.brain)
          m.brain.look = function () {
            this.gap = 1e9;
            this.blocker = null;
          };
        const kin = m.kin ? 1 : 0;
        let top = 0;
        for (let i = 0; i < 80; i++) {
          await pass(0.05);
          top = Math.max(top, Math.hypot(o.vel.x, o.vel.z));
        }
        const share = m.spec.mass / (m.spec.mass + o.spec.mass);
        out.push(
          [`${a} on rails (${kin}) into a ${b}: it leaves at, m/s`, R(top), R(9 * share * 1.45 + 0.3)],
          [`${a} on rails into a ${b}: it slides, m`, R(off(o, s)), 9],
        );
      }
      return out;
    },
  };
}
