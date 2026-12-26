// Friends of team/mate.ts in the real game: do they keep up, find through doors, ride along, go down and get up, obey the arm signs? BLIND=1 FAST=4 LONG=15 node tools/qa/mates.mjs <outdir> [bazaar,gate,cellar,van,bed,road,signs,aim,down,lost,wolf,away,fight]
// Rules are checked at full speed without drawing; pictures are whole screens. How it feels, and the time each frame costs, can only be judged on a real computer.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/mates', want = 'bazaar,gate,cellar,van,bed,road,signs,aim,down,lost,wolf,away,fight'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(),
  log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
const srv = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  logLevel: 'error',
  server: { port: 5480 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => {
    bad++;
    log('PAGEERROR', (e.stack ?? e.message).slice(0, 500));
  });
  p.on('console', (m) => {
    if (m.type() === 'error') log('ERROR', m.text().slice(0, 300));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=${process.env.HOUR ?? 10}&quality=${process.env.QUALITY ?? 'high'}`, { timeout: 90000 });
  await p.waitForFunction('window.__ready', null, { timeout: 500000 });
  log('ready');
  await p.evaluate(
    async (n) => {
      window.CROWD = n;
      await (await import('/tools/qa/mates_page.js')).setup();
    },
    +(process.env.CROWD ?? 0),
  );
  const pic = async (n) => {
    if (process.env.NOPICS) return;
    await p.evaluate(async () => {
      await window.__look?.();
      window.__was = window.__speed;
      window.__speed = 0;
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, timeout: 180000 }).catch((e) => log('no picture', n, e.message.slice(0, 60)));
    await p.evaluate(() => {
      window.__speed = window.__was;
    });
  };
  const ok = (n, v, d) => {
      if (!v) bad++;
      log(v ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? ''));
    },
    ev = (f, a) => p.evaluate(f, a),
    near = (m = 9) => ev((m) => T.team.mates.every((q) => T.D(q.pos, T.P.position) < m && Math.abs(q.pos.y - T.P.position.y) < 2), m);
  const J = {
    /** 400 m of bazaar, a lane, and the foot bridge at 80 -282 */
    async bazaar() {
      await ev(async () => {
        T.start(410, -250.5, -1.67, 5);
        await T.wait(1);
        T.reset();
      });
      const a = await ev(() =>
        T.walk([
          [350, -243],
          [300, -237],
          [250, -231],
          [200, -227],
          [150, -222],
          [110, -219],
          [88, -216.5],
        ]),
      );
      await pic('bazaar');
      const c = await ev(() =>
        T.walk([
          [85.5, -222],
          [85, -236],
          [84, -247],
          [83, -260],
          [81.2, -272],
          [80.1, -282],
        ]),
      );
      await pic('bridge');
      const d = await ev(() =>
          T.walk([
            [79, -292],
            [78, -300],
          ]),
        ),
        s = await ev(() => T.sum());
      ok('bazaar, lane and bridge', a.done && c.done && d.done && s.far < 14 && !s.seenJumps && s.wall < 0.03 && (await near(12)), [
        a.secs + c.secs + d.secs,
        s,
      ]);
      ok('nobody is in his way', a.slow + c.slow + d.slow < 3 && s.inHero < 10, [a.slow, c.slow, d.slow, s.inHero]);
    },
    /** from the lane through the yard gate and the house door into a home, and out again */
    async gate() {
      const r = await ev(async () => {
        const g = T.g,
          P = T.P,
          A = g.world.anchors,
          l = [];
        for (const n of [...A.keys()].filter((k) => /^walk\d_-?\d+_-?\d+$/.test(k)).filter((_, i) => i === 5 || i === 7)) {
          const a = A.get(n),
            s = Math.sin(a.yaw),
            c = Math.cos(a.yaw),
            h = g.world.halls.filter((q) => T.D(q, a) < 9).sort((u, v) => T.D(u, a) - T.D(v, a))[0],
            far = { x: a.x + s * 24, z: a.z + c * 24 };
          T.start(far.x, far.z, a.yaw + Math.PI, 5);
          await T.wait(1.5);
          T.reset();
          const go = async (x, z, how) =>
            T.walk(
              (await T.way(P.position.x, P.position.z, x, z)).map((q) => [q[0], q[1], 0.5]),
              how,
              40,
            );
          const i1 = await go(a.x + s * 1.2, a.z + c * 1.2, 'jog'),
            i2 = await T.walk([[a.x - s * 2.2, a.z - c * 2.2, 0.4]], 'walk', 12),
            i3 = await go(h.x, h.z, 'walk');
          await T.wait(4);
          await T.wait(12, () => T.team.mates.every((m) => m.n.speed < 0.1));
          /* nobody passes through a door any more */ const doors = T.team.mates.filter((m) => T.team.narrow(m.pos)).length,
            inside = T.team.mates.filter((m) => (m.pos.x - a.x) * s + (m.pos.z - a.z) * c < 0).length;
          const o1 = await go(a.x - s * 2.2, a.z - c * 2.2, 'walk'),
            o2 = await T.walk([[a.x + s * 1.5, a.z + c * 1.5, 0.5]], 'walk', 12),
            o3 = await go(far.x, far.z, 'jog');
          await T.wait(9);
          const w = [i1, i2, i3, o1, o2, o3];
          l.push({
            n,
            done: w.every((q) => q.done),
            slow: +w.reduce((q, u) => q + u.slow, 0).toFixed(1),
            doors,
            inside,
            end: Math.max(...T.info().map((q) => q.d)),
            ...T.sum(),
          });
        }
        return l;
      });
      for (const q of r) ok('through a gate into a house and out: ' + q.n, q.done && q.slow < 4 && !q.doors && q.end < 9 && !q.seenJumps, q);
    },
    /** a room 60 m under the ground, reached through a hatch, and up again */
    async cellar() {
      const r = await ev(async () => {
        const g = T.g,
          P = T.P,
          Y = g.world.heightAt(280, -234) - 60,
          X = 280,
          Z = -234,
          F = g.physics,
          l = [
            F.staticBox(X, Y - 0.2, Z, 4, 0.2, 3),
            F.staticBox(X, Y + 2.8, Z, 4, 0.2, 3),
            F.staticBox(X - 4.2, Y + 1.3, Z, 0.2, 1.5, 3.2),
            F.staticBox(X + 4.2, Y + 1.3, Z, 0.2, 1.5, 3.2),
            F.staticBox(X, Y + 1.3, Z - 3.2, 4.2, 1.5, 0.2),
            F.staticBox(X, Y + 1.3, Z + 3.2, 4.2, 1.5, 0.2),
          ],
          deep = (x, z) => (Math.abs(x - X) < 4.4 && Math.abs(z - Z) < 3.4 ? Y : null);
        g.world.deep.push(deep);
        T.start(286, -236, -1.7, 5);
        await T.wait(2);
        P.teleport(X - 3, Z + 2, 1.6, Y + 0.1);
        await T.wait(1);
        const a = T.info(),
          w = await T.walk([[X + 2.8, Z - 1.8, 0.6]], 'walk', 12);
        await T.wait(4);
        const b = T.info(),
          wall = T.team.mates.filter((m) => T.team.nav.solid(m.pos.x, m.pos.z, m.pos.y)).length;
        P.teleport(286, -236, -1.7);
        await T.wait(1.5);
        const c = T.info();
        g.world.deep.splice(g.world.deep.indexOf(deep), 1);
        for (const q of l) F.world.removeCollider(q, false);
        return { a, w, b, wall, c };
      });
      const at = (l, m) => l.every((q) => q.d < m && Math.abs(q.dy) < 0.6);
      ok('down into a cellar and up again', at(r.a, 6) && at(r.b, 7) && at(r.c, 6) && r.w.done && !r.wall, [
        r.a.map((q) => q.d),
        r.w.secs,
        r.b.map((q) => q.d),
        r.wall,
        r.c.map((q) => q.d),
      ]);
    },
    async van() {
      await this.ride('van', 5, 5);
    },
    async bed() {
      await this.ride('hilux', 6, 6);
      await this.ride('motorbike', 2, 0);
    },
    async ride(kind, n, seats) {
      const r = await ev(
        async ([kind, n, seats]) => {
          const g = T.g,
            i = g.input;
          T.start(300, -237, -1.7, n);
          await T.wait(1);
          const v = g.vehicles.spawn(kind, { x: 294, z: -236.2, yaw: -1.67 });
          T.men.push(v);
          await T.wait(1);
          g.vehicles.enter(v);
          T.v = v;
          const into = await T.wait(18, () => T.team.mates.filter((m) => m.riding).length >= seats);
          i.sim('KeyW', true);
          await T.wait(6);
          i.sim('KeyW', false);
          return { into, rides: T.team.mates.filter((m) => m.riding).length, d: T.info().map((q) => q.d) };
        },
        [kind, n, seats],
      );
      await pic(kind);
      const o = await ev(async () => {
        const g = T.g,
          i = g.input,
          v = T.v;
        i.sim('Space', true);
        await T.wait(6, () => Math.abs(v.speed) < 0.3);
        i.sim('Space', false);
        await T.wait(0.4);
        g.vehicles.exit();
        const off = await T.wait(16, () => T.team.mates.every((m) => !m.riding && !m.n.ride));
        await T.wait(9);
        return { off, d: T.info().map((q) => q.d), down: T.team.mates.filter((m) => m.n.down).length };
      });
      ok(`${n} friends and a ${kind}`, r.rides === seats && o.d.every((d) => d < 7) && !o.down, [r, o]);
    },
    /** three get into a car on the road: past two taxis, thrown into the closed car by a leap, and left behind when the hero drives off too soon */
    async road() {
      const r = await ev(async () => {
        T.clear();
        T.P.teleport(420, -262, 0);
        await T.wait(2);
        const l = [await T.board(8), await T.board(20), await T.board(0, 0, true), await T.board(20, 2.4)];
        T.clear();
        return l;
      });
      for (const [k, q] of r.entries())
        ok(
          ['taxis close behind', 'taxis from 20 m', 'thrown into the car', 'left behind and fetched'][k],
          q.in.every((t) => t > 0 && t < [13, 13, 12, 35][k]) && !q.no.length && q.hurt.every((h) => !h),
          q,
        );
    },
    async signs() {
      const r = await ev(async () => {
        const g = T.g,
          i = g.input,
          o = {};
        T.start(300, -237, -1.7, 3);
        await T.wait(2);
        T.P.camera.pitch = -0.2;
        await T.wait(0.3);
        const tap = async () => {
          i.sim('KeyZ', true);
          await T.wait(0.1);
          i.sim('KeyZ', false);
          await T.wait(0.2);
        };
        await tap();
        o.tap = T.signs.last?.sign;
        const at = T.signs.last?.at;
        await T.wait(9);
        o.there = T.team.mates.map((m) => +T.D(m.pos, at).toFixed(1));
        await tap();
        o.again = T.signs.last?.sign;
        await T.wait(5);
        const yaw = T.P.camera.yaw;
        o.wheel = [];
        for (const [x, y] of [
          [20, 0],
          [20, 0],
          [-20, 0],
          [0, 20],
          [0, -20],
          [0, 0],
        ]) {
          const n = T.signs.given;
          i.sim('KeyZ', true);
          await T.wait(0.4);
          for (let k = 0; k < 8; k++) {
            i.mouse.dx += x;
            i.mouse.dy += y;
            await T.wait(0.02);
          }
          i.sim('KeyZ', false);
          await T.wait(0.2);
          o.wheel.push(T.signs.given > n ? T.signs.last.sign : '-');
          await T.wait(0.8);
        }
        o.turn = T.P.camera.yaw - yaw;
        return o;
      });
      ok(
        'one key gives every sign',
        r.tap === 'go' && r.again === 'come' && r.there.every((d) => d < 3) && r.wheel.join() === 'hold,fire,stay,come,go,-' && Math.abs(r.turn) < 0.01,
        r,
      );
      await ev(async () => {
        const i = T.g.input;
        T.start(300, -237, -1.7, 3);
        await T.wait(2);
        T.P.camera.pitch = -0.16;
        await T.wait(0.3);
        i.sim('KeyZ', true);
        await T.wait(0.4);
        for (let k = 0; k < 8; k++) {
          i.mouse.dy -= 15;
          await T.wait(0.02);
        }
      });
      await pic('wheel');
      await ev(async () => {
        const i = T.g.input;
        i.sim('KeyZ', false);
        await T.wait(1);
        i.usingPad = true;
        T.signs.at = T.P.position.clone().add({ x: -9, y: 0, z: 2 });
        T.signs.give('go');
        await T.wait(0.45);
      });
      await pic('go_pad');
      await ev(() => (T.g.input.usingPad = false));
    },
    /** he aims all round: nobody stays before the gun */
    async aim() {
      const r = await ev(async () => {
        T.start(300, -237, -1.7, 4);
        await T.wait(3);
        T.P.gun = { aim: true };
        const o = [];
        for (let k = 0; k < 6; k++) {
          T.P.camera.yaw += 1.05;
          await T.wait(1.3);
          const y = T.P.camera.yaw,
            h = T.P.position;
          o.push(
            T.team.mates.filter((m) => {
              const x = m.pos.x - h.x,
                z = m.pos.z - h.z;
              return x * Math.sin(y) + z * Math.cos(y) > 0.2 && Math.abs(x * Math.cos(y) - z * Math.sin(y)) < 0.8;
            }).length,
          );
        }
        T.P.gun = null;
        return o;
      });
      ok(
        'nobody stands before the gun',
        r.every((n) => !n),
        r,
      );
    },
    async down() {
      const r = await ev(async () => {
        const g = T.g,
          P = T.P,
          o = {};
        T.start(300, -237, -1.7, 4);
        await T.wait(2);
        const [a, b] = T.team.mates;
        a.hurt(200, P.position);
        await T.wait(2.6);
        o.lies = a.deed;
        await T.walk([[a.pos.x, a.pos.z, 1.2]], 'walk', 5);
        await T.wait(0.6);
        o.label = g.interact.current?.label[0];
        g.interact.current?.run();
        await T.wait(1.1);
        o.half = +a.helped.toFixed(2);
        return o;
      });
      await pic('help');
      const q = await ev(async () => {
        const P = T.P,
          o = {},
          [a, b] = T.team.mates;
        await T.wait(3);
        o.up = a.deed;
        o.kneels = P.kneeling;
        b.hurt(200, P.position);
        await T.wait(0.3);
        await T.walk([[284, -235]]);
        o.secs = await T.wait(30, () => b.deed !== 'down');
        await T.wait(8);
        o.b = b.deed;
        o.all = T.info().map((m) => m.d);
        return o;
      });
      ok('Jan helps a friend up', r.lies === 'down' && /^Help Sohrab/.test(r.label ?? '') && r.half > 0.3 && q.up === 'come' && !q.kneels, [r, q.up]);
      ok('a friend helps another up', q.b === 'come' && q.secs < 20 && q.all.every((d) => d < 8), q);
    },
    /** nobody comes: he is carried off, once, and the others go on */
    async lost() {
      const r = await ev(async () => {
        T.start(300, -237, -1.7, 2, { bleed: 6 });
        await T.wait(1);
        for (const m of T.team.mates.slice(1)) T.team.sign('stay', undefined, [m]);
        T.team.mates.forEach((m) => m.hurt(200, T.P.position));
        await T.walk([[270, -233]]);
        await T.wait(26);
        return { ev: T.ev, deeds: T.team.mates.map((m) => m.deed), left: T.g.interact.current?.label ?? null };
      });
      ok('who is not helped is carried off', r.deeds.every((d) => d === 'gone') && r.ev.filter((e) => e[0] === 'lost').length === 2, r);
    },
    /** friends with guns against four men: they shoot, stay out of his line of fire, one goes down, is helped up and fights on */
    async fight() {
      const r = await ev(async () => {
        T.start(215, -228, -0.4, 3, {}, 'ak');
        await T.wait(2.5);
        const f = await T.fight(4, 22, 45),
          [a] = T.team.mates,
          safe = () => {
            T.P.health = T.P.maxHealth;
          };
        if (a.deed !== 'down') a.hurt(300, { x: a.pos.x + 20, y: 0, z: a.pos.z });
        const lies = a.deed;
        T.P.teleport(a.pos.x + 6, a.pos.z, 0);
        const secs = await T.wait(40, () => (safe(), a.deed !== 'down'));
        await T.wait(4, safe);
        const l = { lies, secs, up: a.deed, alive: a.soldier.alive, limp: !!a.n.limp };
        T.foes.forEach((q) => q.remove());
        T.clear();
        return { f, l };
      });
      ok('friends with guns fight beside him', r.f.us.some((u) => u.hits > 0) && r.f.foes.length <= 1 && r.f.us.every((u) => u.block < 0.1 && u.far < 26), r.f);
      ok('one falls, is helped up and fights on', r.l.lies === 'down' && r.l.secs < 40 && r.l.up === 'come' && r.l.alive && !r.l.limp, r.l);
    },
    /** a stand-in for the man of src/combat, always in a fight: he is left alone near the hero, and breaks off when the hero is far */
    async away() {
      const r = await ev(async () => {
        const S = () => ({
            busy: true,
            resting: false,
            post: null,
            fire: 'free',
            crouching: false,
            rest(on) {
              this.resting = on;
            },
            low() {},
            remove() {},
            rise() {},
          }),
          L = [];
        T.start(300, -237, -1.7, 2, {
          arm: () => {
            const s = S();
            L.push(s);
            return s;
          },
        });
        await T.wait(1);
        const at = T.team.mates.map((m) => ({ ...m.pos }));
        await T.walk([[284, -235]]);
        const near = T.team.mates.map((m, i) => +T.D(m.pos, at[i]).toFixed(1)),
          post = L.map((s) => +T.D(s.post, T.P.position).toFixed(1));
        await T.walk(
          [
            [250, -231],
            [200, -227],
          ],
          'run',
        );
        await T.wait(9);
        return { near, post, far: +T.m.far.toFixed(1), end: T.info().map((q) => q.d), rest: L.map((s) => s.resting) };
      });
      ok('breaks off when the hero is far', r.near.every((d) => d < 0.5) && r.post.every((d) => d < 1) && r.far < 45 && r.end.every((d) => d < 26), r);
    },
    /** Gorgak and four friends beside him, through the bazaar */
    async wolf() {
      const r = await ev(async () => {
        const g = T.g,
          { Gorgak } = await import('/src/game/team/wolf.ts'),
          { Wolf, wolfFile } = await import('/src/world/animals/wolf.ts'),
          file = await wolfFile(g);
        T.start(300, -237, -1.7, 4);
        const w = new Gorgak(g, new Wolf(file), { x: 301, z: -234, yaw: -1.7 }, { foes: () => [] });
        let close = 0,
          n = 0,
          far = 0;
        T.also = (dt) => {
          w.update(dt);
          n++;
          far = Math.max(far, T.D(w.position, T.P.position));
          if (T.team.mates.some((m) => T.D(m.pos, w.position) < 0.35)) close++;
        };
        await T.wait(1);
        T.reset();
        const a = await T.walk([
          [250, -231],
          [200, -227],
        ]);
        await T.wait(3);
        T.also = null;
        const s = T.sum();
        w.remove();
        return { done: a.done, slow: a.slow, close: +(close / n).toFixed(3), wolfFar: +far.toFixed(1), far: s.far };
      });
      ok('with Gorgak', r.done && r.slow < 2 && r.close < 0.04 && r.far < 10 && r.wolfFar < 14, r);
    },
  };
  for (const j of want.split(',')) {
    try {
      await J[j]();
    } catch (e) {
      bad++;
      log('BROKE', j, e.message.slice(0, 300));
    }
  }
} finally {
  await b.close();
  await srv.close();
}
log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
