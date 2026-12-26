// Animals in the real world on a clock of our own (see people.mjs): the flock on its slope and on the road, a yard, a man on his donkey, a dog beside a car.
// Usage: node tools/qa/herds.mjs <outdir> [scene,scene] (needs the dev server). Each scene writes a whole screen and a strip of moments.
import { launch } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'fs';
const [, , out = 'refs/qa-herds', want] = process.argv;
mkdirSync(out, { recursive: true });
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => {
    bad++;
    console.log('PAGEERROR', e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && !/WebSocket|404/.test(m.text())) {
      bad++;
      console.log('ERROR', m.text().slice(0, 300));
    }
  });
  await p.routeWebSocket(/.*/, () => {});
  await p.addInitScript(() => {
    let now = 1000,
      q = [],
      id = 0;
    const real = performance.now.bind(performance);
    window.__own = false;
    performance.now = () => (window.__own ? now : real());
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => {
      if (!window.__own) return raf((t) => (window.__own ? q.push(f) : f(t)));
      q.push(f);
      return ++id;
    };
    /** Moves the game on by `s` seconds at 30 frames a second; only the last frame is drawn. */
    window.__step = (s, draw = true) => {
      const e = __game.engine,
        r = (window.__render ??= e.render.bind(e)),
        n = Math.max(1, Math.round(s * 30));
      for (let i = 0; i < n; i++) {
        window.__track?.();
        e.render = draw && i === n - 1 ? r : () => {};
        now += 1000 / 30;
        const l = q;
        q = [];
        for (const f of l) f(now);
      }
    };
    window.__take = () => {
      now = real();
      window.__own = true;
    };
    /** Camera at the end of an arm around a point; the player's place follows it, so that the world loads there. */
    window.__at = (x, z, a, r, h, look = 0.7) => {
      const w = __game.world,
        X = x + Math.sin(a) * r,
        Z = z + Math.cos(a) * r;
      __cam.splice(0, 6, X, Math.max(h, w.heightAt(x, z) - w.heightAt(X, Z) + h * 0.7), Z, x, look, z);
    };
  });
  await p.goto(
    `${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=${process.env.T ?? 13}&quality=${process.env.Q ?? 'medium'}&life=0&crowd=0.4&cam=300,1.6,300,300,1.4,296`,
  );
  await p.waitForFunction('window.__ready', null, { timeout: 280000 });
  await p.evaluate(() => __take());
  await p.waitForTimeout(1500);
  const ev = (f, a) => p.evaluate(f, a),
    shot = (n) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, timeout: 120000 }).then(() => console.log('wrote', n));
  const strip = async (name, n, every, w = 640, h = 360, cols = 3) => {
    const d = await ev(
      ({ n, every, w, h, cols }) => {
        const c = document.createElement('canvas');
        c.width = w * cols;
        c.height = h * Math.ceil(n / cols);
        const x = c.getContext('2d'),
          s = __game.engine.canvas;
        for (let i = 0; i < n; i++) {
          __step(every);
          x.drawImage(s, (i % cols) * w, Math.floor(i / cols) * h, w, h);
        }
        return c.toDataURL('image/jpeg', 0.88);
      },
      { n, every, w, h, cols },
    );
    writeFileSync(`${out}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    console.log('wrote', name);
  };
  /** Puts the player and the camera somewhere and lets the world settle. */
  const go = async (x, z, a, r, h) => {
    await ev(
      ([x, z, a, r, h]) => {
        __game.player.teleport(x + Math.sin(a) * (r + 6), z + Math.cos(a) * (r + 6), a + 3.14);
        __at(x, z, a, r, h);
      },
      [x, z, a, r, h],
    );
    await ev(() => __step(1, false));
    await p.waitForTimeout(2500);
    await ev(() => __step(0.5, false));
  };
  const scenes = {
    async graze() {
      const n = await ev(() => __game.zoo.flocks.length);
      for (let i = 0; i < Math.min(n, 2); i++) {
        const c = await ev((i) => {
          const f = __game.zoo.flocks[i],
            q = f.path[f.path.length - 1];
          f.route();
          return q;
        }, i);
        await go(c.x, c.z, 0.7, 11, 2);
        await ev(() => __step(6, false));
        await ev(() => __step(0.1));
        console.log(
          'heads',
          await ev((i) => {
            const f = __game.zoo.flocks[i];
            return f.heads.length + ' ' + f.heads.map((h) => h.b.kind[0]).join('');
          }, i),
        );
        await shot('graze_' + i);
      }
      await strip('graze_strip', 6, 2.5);
    },
    async drive() {
      await ev(() => {
        const s = __game.sky;
        s.set(6.4);
      });
      const c = await ev(() => {
        const f = __game.zoo.flocks[1] ?? __game.zoo.flocks[0];
        if (!f.way.length) f.route();
        const o = { x: 0, z: 0, dx: 0, dz: 0 };
        f.at(f.when(6.4) * f.len, o);
        return o;
      });
      await go(c.x, c.z, Math.atan2(c.dx, c.dz) + 0.6, 12, 2.2);
      await ev(() => {
        const f = __game.zoo.flocks[1] ?? __game.zoo.flocks[0];
        window.__track = () => __at(f.c.x, f.c.z, Math.atan2(f.c.dx, f.c.dz) + 0.6, 12, 2.2);
        __step(5, false);
        __step(0.1);
      });
      await shot('drive');
      await strip('drive_strip', 6, 0.35);
      await ev(() => {
        window.__track = null;
        __game.sky.set(13);
      });
    },
    async rider() {
      for (const ride of [true, false]) {
        const ok = await ev((ride) => {
          const z = __game.zoo,
            P = __game.player.position;
          __game.player.teleport(120, -215, 0);
          for (const t of z.trains) t.end();
          z.trains.length = 0;
          for (let i = 0; i < 60 && !z.trains.length; i++) {
            z.fresh = 1;
            z.send(P);
          }
          const t = z.trains[0];
          if (!t) return false;
          if (t.ride !== ride) {
            t.end();
            z.trains[0] = new t.constructor(z, t.p, 6, ride);
          }
          return true;
        }, ride);
        if (!ok) {
          console.log('no road found');
          continue;
        }
        const c = await ev(() => {
          const b = __game.zoo.trains[0].list[0].b;
          return { x: b.x, z: b.z, a: b.yaw };
        });
        await go(c.x, c.z, c.a + 0.9, 5.5, 1.5);
        await ev(() => {
          const t = __game.zoo.trains[0],
            b = t.list[0].b;
          window.__track = () => __at(b.x, b.z, b.yaw + 0.9, 5.5, 1.5, 1);
          __step(3, false);
          __step(0.1);
        });
        const n = ride ? 'rider' : 'train';
        await shot(n);
        await strip(n + '_strip', 6, 0.2);
        await ev(() => {
          window.__track = null;
        });
      }
    },
    async yard() {
      await go(300, 300, 0, 8, 2);
      const l = await ev(() => {
        const z = __game.zoo;
        for (let i = 0; i < 40; i++) {
          z.scan = 0;
          z.fresh = 1;
          __step(0.1, false);
        }
        return z.tied
          .filter((h) => !['cat'].includes(h.b.kind))
          .slice(0, 40)
          .map((h) => ({ k: h.b.kind, x: h.b.x, z: h.b.z, px: h.peg.x, pz: h.peg.z, o: !!h.o }));
      });
      const seen = new Set();
      let i = 0;
      for (const h of l) {
        if (seen.has(h.k + h.o) || i > 3) continue;
        seen.add(h.k + h.o);
        await ev((h) => {
          let a = 0;
          for (let k = 0; k < 12; k++) {
            const e = k * 0.52,
              X = h.x + Math.sin(e) * 5,
              Z = h.z + Math.cos(e) * 5;
            if (!__game.zoo.busy(X, Z, 1) && !__game.zoo.busy(h.x + Math.sin(e) * 3, h.z + Math.cos(e) * 3, 0.6)) {
              a = e;
              break;
            }
          }
          __at(h.x, h.z, a, 5, 1.6);
          __step(1.5);
        }, h);
        await shot(`yard_${i++}_${h.k}`);
      }
    },
    async chase() {
      const ok = await ev(() => {
        const g = __game,
          r = g.world.nearestRoad(300, 300, 400);
        if (!r) return false;
        const p = r.road.p,
          k = Math.max(0, Math.min(r.k, p.length - 12)),
          x = p[k],
          z = p[k + 2] ?? p[k + 1];
        const q = g.world.nearestRoad(x, z, 50);
        const X = q.road.p[q.k],
          Z = q.road.p[q.k + 2];
        window.__road = { x: X, z: Z };
        return true;
      });
      if (!ok) return;
      const c = await ev(() => __road);
      await go(c.x, c.z, 0, 14, 4);
      console.log(
        JSON.stringify(
          await ev(() => {
            const g = __game,
              x = __road.x,
              z = __road.z,
              n = g.world.nearestRoad(x, z, 30),
              P = n.road.p,
              k = n.k,
              k2 = k + 3 < P.length ? k + 3 : k - 3,
              yaw = Math.atan2(P[k2] - x, P[k2 + 2] - z),
              v = g.vehicles.spawn('corolla', { x, z, yaw, id: 'chase' });
            const pts = [];
            for (let i = k; i >= 0 && i < P.length; i += k2 - k) pts.push([P[i], P[i + 2]]);
            v.setAi({ mode: 'path', points: pts, speed: 6 });
            const D = (window.__dog = { a: null });
            const mod = import('/src/actors/animals.ts');
            return mod.then(({ Animal }) => {
              const s = Math.sin(yaw),
                c2 = Math.cos(yaw),
                d = new Animal(g, 'dog', x + s * 9 + c2 * 4, z + c2 * 9 - s * 4, { x: x + s * 9 + c2 * 4, z: z + c2 * 9 - s * 4, r: 2 });
              D.a = d;
              window.__track = () => {
                d.update(1 / 30, null);
                const V = v.position;
                __at(V.x, V.z, v.yaw + 1.1, 9, 2.4);
                const m = Math.hypot(d.pos.x - V.x, d.pos.z - V.z);
                D.min = Math.min(D.min ?? 99, m);
                D.run ||= !!d.run?.v;
                if (d.run && !d.run.v && !D.run) d.run.wait = 0;
              };
              __step(1.2, false);
              __step(0.1);
              return { at: [x, z] };
            });
          }),
        ),
      );
      await shot('chase');
      await strip('chase_strip', 9, 0.35);
      console.log('chase', JSON.stringify(await ev(() => ({ min: __dog.min, ran: __dog.run }))));
      await ev(() => {
        window.__track = null;
      });
    },
    /** Threshing oxen on their floor, close enough to see the yoke. */
    async oxen() {
      await go(300, 300, 0, 8, 2);
      const c = await ev(() => {
        const z = __game.zoo;
        for (const [x, y] of [
          [300, 300],
          [-600, 200],
          [900, 100],
          [-1100, -200],
          [500, 700],
        ]) {
          __game.player.teleport(x, y, 0);
          for (let i = 0; i < 25 && !z.team; i++) {
            z.fresh = 1;
            z.yoke(__game.player.position);
          }
          if (z.team) break;
        }
        if (!z.team) return null;
        const l = Object.values(z.team)
          .flat()
          .filter((h) => h?.b)
          .map((h) => h.b);
        window.__ox = l[0];
        return { x: l[0].x, z: l[0].z, a: l[0].yaw };
      });
      if (!c) return console.log('no threshing floor');
      await go(c.x, c.z, c.a + 0.8, 5, 1.7);
      await ev(() => {
        window.__track = () => __at(__ox.x, __ox.z, __ox.yaw + 0.8, 4.6, 1.7, 1);
        __step(3, false);
        __step(0.1);
      });
      await shot('oxen');
      await strip('oxen_strip', 6, 0.35);
      await ev(() => {
        window.__track = () => __at(__ox.x, __ox.z, __ox.yaw + 0.1, 4.2, 2.1, 1);
        __step(0.2);
      });
      await shot('oxen_front');
      await ev(() => {
        window.__track = null;
      });
    },
    /** The hero strokes a dog, then a donkey. */
    async stroke() {
      for (const k of ['dog', 'cow', 'cat', 'donkey']) {
        for (const [x, y] of [
          [300, 300],
          [-600, 200],
          [900, 100],
          [-1100, -200],
          [500, 700],
          [100, 900],
          [-900, -500],
        ]) {
          await go(x, y, 0, 8, 2);
          if (
            await ev((k) => {
              const z = __game.zoo;
              for (let i = 0; i < 40; i++) {
                z.scan = 0;
                z.fresh = 1;
                __step(0.1, false);
              }
              return z.tied.some((h) => h.b.kind === k);
            }, k)
          )
            break;
        }
        const ok = await ev((k) => {
          const z = __game.zoo,
            h = z.tied.find((h) => h.b.kind === k);
          if (!h) return false;
          const b = h.b;
          let a = b.yaw + 0.5;
          for (let i = 0; i < 12; i++) {
            const e = b.yaw + (i % 2 ? -1 : 1) * i * 0.25;
            if (!z.busy(b.x + Math.sin(e) * 1.4, b.z + Math.cos(e) * 1.4, 0.3)) {
              a = e;
              break;
            }
          }
          const X = b.x + Math.sin(a) * 1.35,
            Z = b.z + Math.cos(a) * 1.35;
          __game.player.teleport(X, Z, a + Math.PI);
          window.__track = () => __at(b.x, b.z, a + 0.9, 3, 1.5, k === 'dog' || k === 'cat' ? 0.5 : 0.8);
          __step(1.2, false);
          const near = !!z.pet;
          z.pet = h;
          z.stroke();
          return near;
        }, k);
        console.log(k, 'offered:', ok);
        if (!ok) continue;
        await strip('stroke_' + k, 6, 0.6);
        await ev(() => {
          window.__track = null;
          __step(4, false);
        });
      }
    },
    /** Wild animals: put where they live, then somebody walks up. */
    async wild() {
      for (const [k, x, z] of [
        ['ibex', -300, -900],
        ['pika', -900, -900],
        ['fox', 420, 420],
      ]) {
        await go(x, z, 0, 8, 3);
        const c = await ev((k) => {
          const z = __game.zoo,
            w = z.wild,
            P = __game.player.position,
            h = k === 'fox' ? 19.2 : 8.5;
          __game.sky.set(h);
          for (let i = 0; i < 900; i++) {
            z.fresh = 1;
            w.band.quiet = 0;
            w.look(P, h);
            const l = k === 'ibex' ? w.rams : k === 'pika' ? w.pikas : w.fox ? [w.fox] : [];
            if (l.length) {
              window.__w = l[0].b;
              return { x: l[0].b.x, y: l[0].b.y, z: l[0].b.z, n: l.length, slope: __game.world.slopeAt(l[0].b.x, l[0].b.z) };
            }
          }
          return null;
        }, k);
        console.log(k, JSON.stringify(c));
        if (!c) continue;
        const r = k === 'ibex' ? 9 : k === 'pika' ? 0.9 : 3,
          h = k === 'pika' ? 0.25 : 1.4;
        await ev(
          ([k, r, h]) => {
            const b = window.__w;
            __game.player.teleport(b.x + 200 * +(k === 'ibex') + 30, b.z + 10, 0);
            window.__track = () => {
              __at(b.x, b.z, b.yaw + 1, r, h, k === 'pika' ? 0.06 : 0.5);
            };
            __step(0.5, false);
          },
          [k, r, h],
        );
        await p.waitForTimeout(4000);
        await ev(() => __step(0.6));
        await shot('wild_' + k);
        await strip('wild_' + k + '_strip', 6, 0.4);
        await ev(
          ([k]) => {
            const b = window.__w;
            __game.player.teleport(b.x + (k === 'ibex' ? 60 : 5), b.z + 2, 0);
          },
          [k],
        );
        await strip('wild_' + k + '_flee', 6, 0.4);
        await ev(() => {
          window.__track = null;
        });
      }
    },
    /** Birds on the ground in four places, then in the air. */
    async birds() {
      for (const [n, x, z] of [
        ['town', 300, 300],
        ['steppe', -250, -640],
        ['field', 420, 420],
      ]) {
        await go(x, z, 0, 8, 3);
        const c = await ev((n) => {
          const S = __game.zoo.small,
            P = __game.player.position;
          S.rare = -1;
          for (let i = 0; i < 160; i++) S.fill(P, 9);
          const m = {};
          for (const b of S.list) m[b.k] = (m[b.k] ?? 0) + 1;
          const b = S.list.find((b) => n !== 'steppe' || b.k === 'lark' || b.k === 'wheatear') ?? S.list[0];
          window.__b = b;
          return { m, b: b && [b.k, b.x, b.z] };
        }, n);
        console.log(n, JSON.stringify(c));
        if (!c.b) continue;
        await ev(() => {
          const b = window.__b;
          __game.player.teleport(b.x + 20, b.z, 0);
          __at(b.x, b.z, 0.6, 1.9, 0.6, 0.1);
          __step(0.6);
        });
        await shot('birds_' + n);
        await strip('birds_' + n + '_strip', 3, 0.4);
        await ev(() => {
          const b = window.__b;
          __game.player.teleport(b.x + 2, b.z + 1, 0);
        });
        await strip('birds_' + n + '_up', 6, 0.18);
      }
    },
    /** The cliff with its choughs, martins and swifts. */
    async cliff() {
      const c = await ev(() => {
        const q = __game.zoo.small.cliff[2];
        return q;
      });
      await go(c.x, c.z, 0.3, 45, 3);
      await ev((c) => {
        __game.sky.set(9);
        __step(0.3, false);
        const g = __game.world.heightAt(c.x, c.z);
        __cam.splice(0, 6, c.x + 14, 3, c.z + 95, c.x, c.y + 20 - g, c.z);
        __step(0.5);
      }, c);
      console.log(
        JSON.stringify(
          await ev(() => {
            const B = __game.zoo.small.birds,
              D = B.data,
              o = [];
            for (let i = 0; i < B.n; i++) if (Math.abs(D[i * 36 + 21] - 2.5) < 0.01) o.push([D[i * 36 + 12] | 0, D[i * 36 + 13] | 0, D[i * 36 + 14] | 0]);
            return { n: B.n, o, cam: __game.camera.position.toArray(), P: __game.player.position.toArray(), h: __game.zoo.hour };
          }),
        ),
      );
      await shot('cliff');
    },
    /** The same yard in deep winter and at night. */
    async winter() {
      await ev(() => {
        const s = __game.sky;
        s.force = 'winter';
        s.scene?.({ season: 'winter', weather: 'snow' });
        for (let i = 0; i < 20; i++) __step(0.5, false);
      });
      await ev(() => {
        const z = __game.zoo;
        for (let i = 0; i < 60; i++) __step(0.5, false);
      });
      const c = await ev(() => {
        const f = __game.zoo.flocks[1] ?? __game.zoo.flocks[0];
        if (!f.way.length) f.route();
        return f.way[0];
      });
      await go(c.x, c.z, 0.7, 9, 2);
      await ev(() => {
        __game.zoo.fresh = 3;
        __step(5, false);
        __step(0.1);
        console.log('x');
      });
      console.log('snow', await ev(() => __game.zoo.snow + ' ' + __game.zoo.flocks.map((f) => f.heads.length).join()));
      await shot('winter_home');
      await scenes.yard();
    },
    /** One flock through the day: at home at dawn, out, grazing, back, at home. */
    async day() {
      const d = await ev(() => {
        const f = __game.zoo.flocks[1] ?? __game.zoo.flocks[0];
        if (!f.way.length) f.route();
        return { x: f.way[0].x, z: f.way[0].z, len: f.len };
      });
      for (const h of [5.2, 5.9, 7.5, 17.6, 18.7]) {
        const c = await ev((h) => {
          __game.sky.set(h);
          const f = __game.zoo.flocks[1] ?? __game.zoo.flocks[0],
            o = { x: 0, z: 0, dx: 0, dz: 1 };
          f.at(f.when(h) * f.len, o);
          return o;
        }, h);
        await go(c.x, c.z, 0.7, 10, 3);
        await ev(() => {
          __game.zoo.fresh = 3;
          __step(5, false);
          __step(0.1);
        });
        console.log(
          h,
          await ev(() => {
            const f = __game.zoo.flocks[1] ?? __game.zoo.flocks[0];
            return (
              f.heads.length +
              ' at ' +
              f.when(__game.zoo.hour).toFixed(2) +
              ' on the road: ' +
              f.heads.filter((q) => __game.world.roadAt(q.b.x, q.b.z) > 0.5).length
            );
          }),
        );
        await shot('day_' + h);
      }
      console.log(JSON.stringify(d));
    },
    /** Hens that settle at the wall. */
    async hens() {
      await go(300, 300, 0, 8, 2);
      for (const h of [17, 19.4]) {
        const c = await ev((h) => {
          __game.sky.set(h);
          const z = __game.zoo;
          for (let i = 0; i < 40; i++) {
            z.scan = 0;
            z.fresh = 1;
            __step(0.1, false);
          }
          const l = z.fowl.list.filter((o) => o.k !== 'chick'),
            o = l[0];
          return o && { x: o.home.x, z: o.home.z, nx: o.nest?.x, nz: o.nest?.z };
        }, h);
        if (!c) continue;
        const a = Math.atan2(c.x - (c.nx ?? c.x), c.z - (c.nz ?? c.z));
        await ev(
          ([c, a]) => {
            __game.player.teleport(c.x + 14, c.z + 14, 0);
            __at(c.nx ?? c.x, c.nz ?? c.z, a, 3.2, 1.1, 0.2);
            __step(12, false);
            __step(0.1);
          },
          [c, a],
        );
        await shot('hens_' + h);
      }
    },
    async night() {
      await ev(() => __game.sky.set(21.5));
      await scenes.yard();
    },
  };
  for (const [n, f] of Object.entries(scenes))
    if (!want || want.split(',').includes(n)) {
      const t = Date.now();
      console.log('--', n);
      await f();
      console.log(n, ((Date.now() - t) / 1000).toFixed(0), 's');
    }
} finally {
  await b.close();
}
process.exit(bad ? 1 : 0);
