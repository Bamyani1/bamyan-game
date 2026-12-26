// Watches the other drivers around someone who walks through the bazaar and counts what goes wrong. Usage: node tools/qa/drive-traffic.mjs [--minutes 10] [--seeds 1,2,3] [--snow] [--where] [--own]   (needs URL_BASE=http://localhost:PORT of a running dev server)
// People and animals are stand-ins that walk along the road and cross it, so that the same test can run on any version. With --own the whole game runs, with its own people and animals (slower: about as long as the minutes it plays).
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
const args = process.argv.slice(2),
  num = (n, d) => (args.includes(n) ? +args[args.indexOf(n) + 1] : d);
const seeds = (args.includes('--seeds') ? args[args.indexOf('--seeds') + 1] : '1,2,3').split(',').map(Number),
  minutes = num('--minutes', 10),
  all = [],
  b = await launch();
for (const seed of seeds) {
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.routeWebSocket(/.*/, () => {});
  const own = args.includes('--own');
  if (own)
    await p.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window),
        now = performance.now.bind(performance);
      let q = [],
        t = 0,
        on = false;
      window.requestAnimationFrame = (f) => (on ? q.push(f) : raf(f));
      performance.now = () => (on ? t : now());
      window.__real = now;
      window.__hand = async () => {
        t = now();
        on = true;
        await new Promise((r) => setTimeout(r, 200));
        return () => {
          t += 1000 / 60;
          const l = q;
          q = [];
          for (const f of l) f(t);
        };
      };
    });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&${own ? 'mission=free' : 'only=vehicles&notraffic'}&fulltraffic&quality=low&t=10`);
  await p.waitForFunction('window.__ready', null, { timeout: 150000 });
  all.push(
    await p.evaluate(
      async ([minutes, seed, snow, own]) => {
        let q0 = seed * 7919 + 17;
        const rnd = () => (q0 = (q0 * 16807) % 2147483647) / 2147483647;
        Math.random = rnd;
        const g = window.__game,
          T = window.THREE,
          P = g.physics,
          step = P.step.bind(P);
        let fixed, hand;
        if (own) hand = await window.__hand();
        else {
          await new Promise((f) => {
            P.step = (d, a, x) => {
              fixed = x;
              P.step = step;
              f();
            };
          });
          g.setPaused(true);
        }
        if (snow) g.sky.air.lie = 1;
        const X = (s) => 180 + 170 * Math.sin(s / 95),
          at = (x, z) => new T.Vector3(x, g.world.heightAt(x, z), z),
          x = g.vehicles.ctx,
          near = (px, pz) => g.world.nearestRoad(px, pz, 60, 5);
        if (own) g.player.teleport(180, -228, 0);
        else
          g.player = {
            position: at(180, -228),
            velocity: new T.Vector3(),
            root: new T.Object3D(),
            yaw: 0,
            health: 100,
            maxHealth: 100,
            state: 'scripted',
            vehicle: null,
            camera: { shake() {} },
            teleport() {},
            damage() {},
          };
        const M = own ? at(180, -228) : g.player.position;
        let tr = null;
        if (!own) {
          const { Traffic } = await import('/src/vehicles/traffic.ts');
          tr = new Traffic(x);
          tr.density = 1;
          tr.rows.tick(M, 0, true);
        }
        // people: walk beside the road, now and then across it. Animals: slower, and stop in the lane.
        const walkers = [],
          hits = { people: 0, beasts: 0 };
        const mk = (beast) => {
          const o = {
            position: at(M.x, M.z),
            down: false,
            beast,
            a: 0,
            n: null,
            k: 0,
            side: 1,
            t: 0,
            off: 0,
            hurt: -9,
            hit() {
              hits.people++;
            },
          };
          o.pos = o.position;
          place(o);
          return o;
        };
        const place = (o) => {
          for (let i = 0; i < 40; i++) {
            const px = M.x + (rnd() - 0.5) * 180,
              pz = M.z + (rnd() - 0.5) * 90,
              n = near(px, pz);
            if (!n) continue;
            o.n = n.road;
            o.k = Math.max(0, Math.min(n.k, n.road.p.length - 6));
            o.u = 0;
            o.dir = rnd() < 0.5 ? 1 : -1;
            o.side = rnd() < 0.5 ? 1 : -1;
            o.off = o.side;
            o.cross = false;
            o.t = 3 + rnd() * 25;
            return;
          }
        };
        if (!own) for (let i = 0; i < 26; i++) walkers.push(mk(i >= 22));
        const { crowd, beasts: every } = await import('/src/world/animals/crowd.ts'),
          beasts = walkers.filter((w) => w.beast);
        if (!own) {
          await crowd(g).all();
          for (const w of beasts) w.b = crowd(g).add('donkey');
        }
        if (!own)
          g.npcs = {
            list: walkers.filter((w) => !w.beast),
            ambient: { souls: [] },
            spawn: () => ({ walkTo: async () => {}, remove() {}, position: at(0, 0) }),
          };
        const move = (o, dt) => {
          const v = o.beast ? 0.7 : 1.3,
            p = o.n.p;
          if (o.halt > 0) {
            o.halt -= dt;
            return;
          }
          o.t -= dt;
          if (!o.cross && o.t < 0) {
            // looks first: nobody steps out right in front of a car
            const close = x.list.some((c) => {
              const dx = o.position.x - c.position.x,
                dz = o.position.z - c.position.z,
                d = dx * c.fwd.x + dz * c.fwd.z;
              return d > -4 && d < 6 + Math.max(0, c.speed) * (o.beast ? 1.4 : 1.8) && Math.abs(dx * c.left.x + dz * c.left.z) < 6;
            });
            if (!close) {
              o.cross = true;
              o.stop = o.beast && rnd() < 0.5;
            } else o.t = 1;
          }
          if (o.cross) {
            const w = o.n.w / 2 + 1;
            o.off -= (o.side * v * dt) / w;
            if (o.stop && Math.abs(o.off) < 0.4) {
              o.stop = false;
              o.halt = 12;
            }
            if (o.off * o.side < -1) {
              o.side = -o.side;
              o.off = o.side;
              o.cross = false;
              o.t = 10 + rnd() * 30;
            }
          } else {
            const l = Math.hypot(p[o.k + 3] - p[o.k], p[o.k + 5] - p[o.k + 2]) || 1;
            o.u += (o.dir * v * dt) / l;
            if (o.u > 1) {
              o.u = 0;
              o.k += 3;
            } else if (o.u < 0) {
              o.u = 1;
              o.k -= 3;
            }
            if (o.k < 0 || o.k > p.length - 6) return place(o);
          }
          const ax = p[o.k],
            az = p[o.k + 2],
            dx = p[o.k + 3] - ax,
            dz = p[o.k + 5] - az,
            l = Math.hypot(dx, dz) || 1,
            w = (o.n.w / 2 + 1) * o.off;
          o.position.x = ax + dx * o.u - (dz / l) * w;
          o.position.z = az + dz * o.u + (dx / l) * w;
          o.position.y = g.world.heightAt(o.position.x, o.position.z);
          if (Math.hypot(o.position.x - M.x, o.position.z - M.z) > 130) place(o);
        };
        const L = {
          cars: 0,
          metresPerCar: 0,
          kmh: 0,
          bumps: 0,
          crashes: 0,
          hitPeople: 0,
          hitAnimals: 0,
          standing: 0,
          longStops: 0,
          longest: 0,
          jams: 0,
          driveThrough: 0,
          reversing: 0,
          honks: 0,
          passed: 0,
          pullIns: 0,
          tooClose: 0,
          hardBrakes: 0,
          offRoad: 0,
          cost: 0,
          people: 0,
          beasts: 0,
        };
        const why = {},
          spots = [];
        g.on('vehicle:crash', (e) => {
          L.bumps++;
          if (e.power > 3) {
            L.crashes++;
            const a = e.v;
            const o = a.lastHitBy,
              B = a.brain;
            spots.push([
              'crash',
              +e.power.toFixed(1),
              a.look,
              Math.round(a.position.x),
              Math.round(a.position.z),
              'with',
              o?.look ?? (o ? 'thing' : 'wall'),
              o?.brain ? 'driven' : '',
              `speed ${a.v0.length().toFixed(1)} road ${B?.path ? g.world.nearestRoad(a.position.x, a.position.z, 9, 2)?.road.w : 0} lat ${B?.lat.toFixed(1)} dodge ${B?.dodge.toFixed(1)} rev ${B?.rev > 0} far ${Math.round(Math.hypot(a.position.x - M.x, a.position.z - M.z))}`,
            ]);
          }
        });
        const count = (c) => {
          if (c.rung) return;
          c.rung = true;
          const h = c.horn.bind(c);
          c.horn = () => {
            if (c.hornT <= 0 && !c.mute) L.honks++;
            h();
          };
        };
        let busy = 0;
        const clock = own ? window.__real : () => performance.now();
        const { Brain } = await import('/src/vehicles/ai.ts'),
          up = Brain.prototype.update;
        Brain.prototype.update = function (d) {
          const t = clock();
          up.call(this, d);
          busy += clock() - t;
        };
        const S = new Map(),
          pp = [0, 0];
        let n = 0,
          follow = 0;
        const dt = 1 / 60,
          dt2 = 0.1;
        for (let i = 0; i < minutes * 3600; i++) {
          const t = i * dt;
          if (!own) g.time += dt;
          M.x = X(t);
          M.z = near(M.x, -235) ? -228 : M.z;
          M.y = g.world.heightAt(M.x, M.z);
          if (own) {
            if (i % 6 === 0) {
              const n = near(M.x, -235);
              if (n) {
                const q = n.road.p,
                  k = Math.min(n.k, q.length - 6),
                  l = Math.hypot(q[k + 3] - q[k], q[k + 5] - q[k + 2]) || 1,
                  w = n.road.w / 2 + 1.2;
                M.z = q[k + 2] + ((q[k + 3] - q[k]) / l) * w;
              }
              g.player.teleport(M.x, M.z, 0);
            }
            hand();
            if (i % 60 === 0) await new Promise((r) => setTimeout(r, 0));
          } else {
            for (const w of walkers) {
              move(w, dt);
              if (w.b) {
                w.b.x = w.position.x;
                w.b.z = w.position.z;
              }
            }
            step(dt, M, fixed);
          }
          if (i % 6) continue;
          if (own) {
            walkers.length = 0;
            for (const n of g.npcs.list) if (!n.down) walkers.push(n);
            let nb = 0;
            for (const w of every()) {
              w.beast = true;
              w.position = w;
              walkers.push(w);
              nb++;
            }
            L.people += g.npcs.list.length;
            L.beasts += nb;
          }
          if (!own) {
            g.camera.position.set(M.x, M.y + 2, M.z);
            g.camera.updateMatrixWorld();
          }
          for (const c of x.list) {
            count(c);
            if (own) continue;
            c.sync(1);
            c.camD = g.camera.position.distanceTo(c.position);
            c.hornT -= dt2;
          }
          tr?.update(dt2);
          for (const c of x.list) {
            const B = c.brain;
            if (c.driver !== 'ai' || !B) continue;
            let q = S.get(c);
            if (!q) S.set(c, (q = { still: 0, ghost: false, rev: false, v: 0, halt: 0, seen: new Map() }));
            const d = Math.hypot(c.position.x - M.x, c.position.z - M.z);
            if (d > 130) {
              q.still = 0;
              q.v = c.speed;
              continue;
            }
            n++;
            const V = Math.abs(c.speed);
            L.kmh += V * 3.6;
            L.metresPerCar += V * dt2;
            if (B.halt === 2 && q.halt !== 2) L.pullIns++;
            q.halt = B.halt;
            if (V < 0.3 && B.halt !== 2) {
              L.standing += dt2;
              q.still += dt2;
              if (q.still > L.longest) L.longest = q.still;
              if (q.still >= 15 && q.still - dt2 < 15) {
                L.longStops++;
                const b = B.blocker,
                  k = !b
                    ? 'nothing'
                    : b === 'player'
                      ? 'player'
                      : b.spec
                        ? b.brain?.halt === 2
                          ? 'parked taxi'
                          : b.brain
                            ? 'driver'
                            : 'parked car'
                        : b.beast || b.pos === b
                          ? 'animal'
                          : 'person',
                  w = B.hold ? 'roundabout' : B.queue ? 'queue' : k;
                why[w] = (why[w] ?? 0) + 1;
                spots.push([
                  'stop',
                  w,
                  c.look,
                  Math.round(c.position.x),
                  Math.round(c.position.z),
                  `at ${Math.round(t)} s, lat ${B.lat.toFixed(1)} dodge ${B.dodge.toFixed(1)} gap ${B.gap.toFixed(1)}`,
                  b?.spec
                    ? `behind ${b.look} ${(B.path.project(b.position.x, b.position.z, B.s, 40, pp) - B.s) | 0} m on, lat ${pp[0].toFixed(1)} dot ${b.fwd.dot(c.fwd).toFixed(1)} brain ${b.brain ? `lat ${b.brain.lat.toFixed(1)} dodge ${b.brain.dodge.toFixed(1)} waits for ${b.brain.blocker === c ? 'this one' : (b.brain.blocker?.look ?? 'nobody')} rev ${b.brain.rev.toFixed(1)}` : 'none'}`
                    : '',
                ]);
              }
              if (q.still >= 40 && q.still - dt2 < 40) L.jams++;
            } else if (V > 1) q.still = 0;
            const gh = B.ghost > 0;
            if (gh && !q.ghost) L.driveThrough++;
            q.ghost = gh;
            const rv = B.rev > 0;
            if (rv && !q.rev) L.reversing++;
            q.rev = rv;
            if (!c.kin && q.v - c.speed > 0.62 && q.v > 2) L.hardBrakes++;
            q.v = c.speed;
            if (!c.kin && B.path && Math.abs(B.lat) > 4.8 && B.halt === 0) L.offRoad += dt2;
            for (const o of x.list) {
              if (o === c || Math.abs(o.speed) < 0.5) continue;
              const dx = o.position.x - c.position.x,
                dz = o.position.z - c.position.z;
              if (dx * dx + dz * dz > 900) continue;
              const a = dx * c.fwd.x + dz * c.fwd.z,
                s = dx * c.left.x + dz * c.left.z;
              if (o.fwd.dot(c.fwd) < 0.7) continue;
              const was = q.seen.get(o);
              if (Math.abs(s) < 5) {
                if (was > 3 && a < -3) L.passed++;
                if (a > 3 || a < -3) q.seen.set(o, a);
              }
              if (V > 4 && a > 0 && Math.abs(s) < 1.2) {
                follow += dt2;
                if ((a - o.model.hl - c.model.hl) / V < 0.7) L.tooClose += dt2;
              }
            }
            if (V > 1)
              for (const w of walkers) {
                const dx = w.position.x - c.position.x,
                  dz = w.position.z - c.position.z,
                  a = (dx * c.fwd.x + dz * c.fwd.z) * Math.sign(c.speed),
                  s = Math.abs(dx * c.left.x + dz * c.left.z);
                if (a > 0 && a > c.model.hl - 0.8 && a < c.model.hl + 0.15 && s < c.model.hw + 0.1 && t - (w.hurt ?? -9) > 3) {
                  w.hurt = t;
                  w.beast ? L.hitAnimals++ : L.hitPeople++;
                  spots.push([
                    w.beast ? 'animal' : 'person',
                    +V.toFixed(1),
                    c.look,
                    Math.round(c.position.x),
                    Math.round(c.position.z),
                    c.kin ? 'far' : 'near',
                  ]);
                }
              }
          }
        }
        L.people /= minutes * 600;
        L.beasts /= minutes * 600;
        L.cost = (busy / minutes / 3600) * 100;
        L.kmh /= n;
        L.cars = n / (minutes * 600);
        L.metresPerCar /= L.cars;
        L.tooClose = (100 * L.tooClose) / Math.max(1, follow);
        L.standing = (100 * L.standing) / (n * dt2);
        for (const k in L) L[k] = +L[k].toFixed(1);
        return { L, why, spots };
      },
      [minutes, seed, args.includes('--snow'), own],
    ),
  );
  await p.close();
}
const NAME = {
  cars: 'cars around',
  metresPerCar: 'driven by each, m',
  kmh: 'average speed, km/h',
  bumps: 'bumps',
  crashes: 'crashes (over 3 m/s)',
  hitPeople: 'people hit',
  hitAnimals: 'animals hit',
  standing: 'time standing still, %',
  longStops: 'stops over 15 s',
  longest: 'longest stop, s',
  jams: 'stops over 40 s',
  driveThrough: 'got free by driving through others',
  reversing: 'backed up',
  honks: 'honks',
  passed: 'overtook',
  pullIns: 'pulled in for passengers',
  tooClose: 'following closer than 0.7 s, % of the time',
  hardBrakes: 'very hard braking',
  offRoad: 'seconds off the lane',
  cost: 'thinking of all drivers, 1/100 ms per step',
  people: 'people about (--own)',
  beasts: 'animals about (--own)',
};
const why = {};
for (const r of all) for (const k in r.why) why[k] = (why[k] ?? 0) + r.why[k];
console.log(`${seeds.length} runs of ${minutes} minutes, average of one run`);
for (const k in NAME)
  console.log(NAME[k].padEnd(44), +(k === 'longest' ? Math.max(...all.map((r) => r.L[k])) : all.reduce((a, r) => a + r.L[k], 0) / all.length).toFixed(1));
console.log('why long stops, all runs:', JSON.stringify(why));
if (args.includes('--where')) for (const r of all) for (const s of r.spots) console.log('  ', s.join(' '));
await b.close();
