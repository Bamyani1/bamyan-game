// A friend beside the driver of the armed buggy has its guns: he gets in, fights those who are after us, spares everybody else, holds fire when told, and the driver can take over. Usage: BLIND=1 FAST=4 node tools/qa/gunner.mjs [fight|rules]   (needs URL_BASE=http://localhost:PORT of a running dev server)
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, v);
  if (!c) bad++;
};
const b = await launch(),
  p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on('pageerror', (e) => ok(false, 'page error', e.message));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&notraffic&quality=low&t=10`);
await p.waitForFunction('window.__ready', null, { timeout: 280000 });
const part = process.argv[2] ?? 'all',
  r = await p.evaluate(async (part) => {
    const g = window.__game,
      out = {},
      nap = (s, each) => {
        const t = g.time + s;
        return new Promise((r) => {
          const f = () => {
            each?.();
            g.time >= t ? r() : setTimeout(f, 10);
          };
          f();
        });
      },
      till = async (f, s) => {
        const t0 = g.time;
        while (!f() && g.time < t0 + s) await nap(0.02);
        return g.time - t0;
      };
    const { combat } = await import('/src/combat/index.ts'),
      W = combat(g),
      S = [-690, -583, 1.75],
      I = g.input,
      m = I.mouse;
    g.missions.exploreTale();
    await nap(1.5);
    g.player.teleport(S[0] + 3, S[1] + 3, S[2]);
    const v = g.vehicles.spawn('hilux', { look: 'buggy', x: S[0], z: S[1], yaw: S[2], id: 'armed' }),
      V = v.position.constructor;
    await nap(1);
    const at = (d, side = 0) => [v.position.x + Math.sin(v.yaw) * d + Math.cos(v.yaw) * side, v.position.z + Math.cos(v.yaw) * d - Math.sin(v.yaw) * side];
    /* he walks round the car and gets in by himself */ const P = at(-3, 1),
      n = g.npcs.spawn({ model: 'man_b', x: P[0], z: P[1], id: 'mate', story: true });
    await nap(1);
    const t0 = g.time;
    out.sits = await Promise.race([n.getIn(v, 1, { run: true }), nap(25).then(() => false)]);
    out.took = g.time - t0;
    g.vehicles.enter(v);
    await nap(2.5);
    const t = g.missions.arms.of(v),
      M = t.mate;
    out.has = M.man === n && M.on;
    /* targets that stand there and can be hit */ const people = [],
      foe = async (d, side = 0, health = 100) => {
        const [x, z] = at(d, side),
          q = g.npcs.spawn({ model: 'looter_a', x, z, id: 'foe' + Math.random(), story: true, health });
        await nap(0.4);
        q.foe = true;
        const f = {
          id: q.id,
          side: 'them',
          position: q.position,
          velocity: new V(),
          yaw: 0,
          get alive() {
            return !q.down && !q.gone;
          },
          crouching: false,
          lit: 1,
          safe: 0,
          eyes: (o) => o.copy(q.position).setY(q.position.y + 1.6),
          chest: (o) => o.copy(q.position).setY(q.position.y + 1.25),
          got: 0,
          stuff: undefined,
        };
        f.meet = (o, dir, max) => {
          const c = f.chest(new V()),
            k = c.clone().sub(o).dot(dir);
          if (k < 0 || k > max) return null;
          const e = c.distanceTo(o.clone().addScaledVector(dir, k));
          return e < 0.32 ? { dist: k, zone: 'chest', bone: 'Spine2' } : null;
        };
        f.take = (w) => {
          f.got += w.damage;
          q.health -= w.damage;
          f.by = w.by?.id;
          if (q.health <= 0) {
            q.down = true;
            return 'down';
          }
          return 'hurt';
        };
        W.fighters.add(f);
        people.push([q, f]);
        return f;
      },
      clean = async () => {
        for (const [q, f] of people.splice(0)) {
          W.fighters.remove(f);
          q.remove();
        }
        await nap(0.3);
      };
    const spent = () => 600 - t.ammo[0],
      sum = () => 648 - t.ammo[0] - t.ammo[1];
    if (part !== 'rules') {
      /* no fight yet: he does not begin one with somebody far off */ let f = await foe(80);
      await nap(5);
      out.quiet = sum();
      /* a shot falls */ W.flash(f.position.clone(), new V(0, 0, 1), { loud: 150 }, f);
      out.first = await till(() => sum() > 0, 8);
      out.down = await till(() => !f.alive, 25);
      out.spent = spent();
      await clean();
      /* two behind the car and one beside it, one after the other */ t.fill();
      const l = [await foe(-40, 6), await foe(-55, -8), await foe(5, 45)];
      out.all = await till(() => l.every((q) => !q.alive), 45);
      out.rounds = sum();
      await clean();
    }
    if (part !== 'fight') {
      /* somebody stands in between */ t.fill();
      W.flash(v.position.clone(), new V(0, 0, 1), { loud: 150 }, W.me);
      f = await foe(60);
      const [cx, cz] = at(30),
        c = g.npcs.spawn({ model: 'man_a', x: cx, z: cz, id: 'between', story: true, health: 100 });
      await nap(6);
      out.held = sum();
      c.remove();
      out.then = await till(() => sum() > 0, 8);
      out.why = {
        foe: M.foe?.id,
        seen: M.seen,
        settle: M.settle,
        calm: M.calm,
        blocked: t.blocked,
        off: t.off,
        near: g.npcs.list
          .filter((q) => q.position.distanceTo(v.position) < 75)
          .map((q) => [q.id, ...[q.position.x - v.position.x, q.position.z - v.position.z].map(Math.round)].join(' ')),
      };
      await clean();
      /* a group far off: grenades; not with a child near */ t.fill();
      t.heat = 0;
      const [kx, kz] = at(76),
        kid = g.npcs.spawn({ model: 'boy', x: kx, z: kz, id: 'kid', story: true, health: 100 });
      let gr = [await foe(70, 0, 1e4), await foe(71, 2, 1e4), await foe(72, -2, 1e4)];
      await nap(5);
      out.child = 48 - t.ammo[1];
      kid.remove();
      await clean();
      M.foe = null;
      gr = [await foe(70, 0, 1e4), await foe(71, 2, 1e4), await foe(72, -2, 1e4)];
      W.flash(gr[0].position.clone(), new V(0, 0, 1), { loud: 150 }, gr[0]);
      await till(() => {
        for (const q of [...g.npcs.list])
          if (q !== n && !q.foe && Math.hypot(q.position.x - gr[0].position.x, q.position.z - gr[0].position.z) < 25) q.remove();
        /* walkers would rightly stop him */ return gr.some((q) => q.got > 200) && t.ammo[1] < 48;
      }, 16);
      out.lob = 48 - t.ammo[1];
      out.burst = gr.reduce((s, q) => s + q.got, 0);
      await clean();
      /* told to hold: a man with a sign from the team */ await nap(7);
      t.fill();
      t.swap(0);
      const s = {
        id: 'mate',
        side: 'us',
        person: n,
        fire: 'hold',
        skill: 0.5,
        position: n.position,
        velocity: new V(),
        alive: true,
        eyes: (o) => o.copy(n.position),
        chest: (o) => o.copy(n.position),
        meet: () => null,
        take: () => null,
        said: [],
        cry(x) {
          this.said.push(x);
        },
      };
      W.fighters.add(s);
      f = await foe(44, 0, 1e4);
      await nap(5);
      out.hold = sum();
      out.follows = M.foe === f;
      s.fire = 'free';
      await nap(4);
      out.free = sum();
      out.by = f.by;
      out.said = s.said.join();
      /* the driver takes it */ const k = g.player.camera;
      k.yaw = v.yaw + 1.6;
      m.right = true;
      await nap(0.8);
      out.his = !M.on && t.ready;
      m.right = false;
      await nap(3);
      out.back = M.on;
    }
    if (part !== 'rules') {
      /* driving: he still hits */ t.fill();
      t.heat = 0;
      t.hot = false;
      f = await foe(110, 14, 1e5);
      W.flash(f.position.clone(), new V(0, 0, 1), { loud: 150 }, f);
      I.sim('KeyW', true);
      out.kmh = 0;
      await nap(7, () => {
        out.kmh = Math.max(out.kmh, v.speed * 3.6);
        I.sim('KeyA', Math.sin(g.time * 2) > 0.5);
        I.sim('KeyD', Math.sin(g.time * 2) < -0.5);
      });
      for (const q of ['KeyW', 'KeyA', 'KeyD']) I.sim(q, false);
      out.go = [sum(), Math.round(f.got / (t.gun.damage * 0.6))];
      await clean();
    }
    I.sim('Space', true);
    await nap(3);
    I.sim('Space', false);
    await n.getOut();
    await nap(1);
    out.off = !M.man && !n.hands && n.rig.palms[0].w === 0;
    return out;
  }, part);
console.log(JSON.stringify(r));
const x = r;
ok(x.sits && x.took < 15, 'he walks round and gets in beside the driver', `${x.took.toFixed(1)} s`);
ok(x.has, 'he has the gun');
if (part !== 'rules') {
  ok(x.quiet === 0, 'he does not begin a fight far off');
  ok(x.first > 0.4 && x.first < 4, 'he answers a shot after a moment', `${x.first.toFixed(1)} s`);
  ok(x.down < 20, 'he stops a foe at 80 m', `${x.down.toFixed(1)} s, ${x.spent} rounds`);
  ok(x.all < 40, 'three round the car, one after the other', `${x.all.toFixed(1)} s, ${x.rounds} rounds`);
  ok(
    x.go[0] > 5 && x.go[1] > 0 && x.go[1] < x.go[0] * 0.8 && x.kmh > 20,
    'driving he hits now and then',
    `${x.go[1]} of ${x.go[0]} at up to ${x.kmh.toFixed(0)} km/h`,
  );
}
if (part !== 'fight') {
  ok(x.held === 0 && x.then < 5, 'he waits while somebody stands in between', JSON.stringify([x.held, x.then]));
  ok(x.child === 0, 'no grenades with a child near');
  ok(x.lob > 0 && x.burst > 60, 'grenades for a group', JSON.stringify([x.lob, x.burst]));
  ok(x.hold === 0 && x.follows && x.free > 0, 'told to hold fire he only follows with the gun', JSON.stringify([x.hold, x.free]));
  ok(x.by === 'mate' && x.said.includes('seen'), 'it is he who hits, and he calls out', x.said);
  ok(x.his && x.back, 'the driver takes the gun and gives it back');
}
ok(x.off, 'he gets out and his hands are free');
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
