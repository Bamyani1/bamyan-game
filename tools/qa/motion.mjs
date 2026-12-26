// The small things that move, in the real world on a clock of our own (see herds.mjs): cloth, smoke, steam, leaves, kites, insects, dust.
// Usage: node tools/qa/motion.mjs <outdir> [scene,scene] (needs the dev server on port 5199). Each scene writes a whole screen and a strip of moments.
import { launch } from './browser.mjs';
import { mkdirSync, writeFileSync } from 'fs';
const [, , out = 'refs/qa-motion', want] = process.argv;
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
      console.log('ERROR', m.text().slice(0, 600));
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
    /** Moves the game on by `s` seconds at 30 frames a second; only the last frame is drawn. The clock of the shaders runs on. */
    window.__step = (s, draw = true) => {
      const e = __game.engine,
        r = (window.__render ??= e.render.bind(e)),
        n = Math.max(1, Math.round(s * 30));
      for (let i = 0; i < n; i++) {
        window.__track?.();
        const last = draw && i === n - 1;
        e.render = last
          ? r
          : (dt) => {
              e.uniforms.gTime.value += dt;
            };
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
    /** Camera at the end of an arm around a point. */
    window.__at = (x, z, a, r, h, look = 1, dy = 0) => {
      const w = __game.world,
        X = x + Math.sin(a) * r,
        Z = z + Math.cos(a) * r;
      __cam.splice(0, 6, X, Math.max(h, w.heightAt(x, z) - w.heightAt(X, Z) + h * 0.7), Z, x, look, z);
      void dy;
    };
  });
  await p.goto(
    `${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=${process.env.T ?? 14}&quality=${process.env.Q ?? 'medium'}&life=0&crowd=0.4&cam=300,1.6,300,300,1.4,296`,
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
  const go = async (x, z, a, r, h, look = 1) => {
    await ev(
      ([x, z, a, r, h, look]) => {
        __game.player.teleport(x + Math.sin(a) * (r + 6), z + Math.cos(a) * (r + 6), a + 3.14);
        __at(x, z, a, r, h, look);
      },
      [x, z, a, r, h, look],
    );
    await ev(() => __step(1, false));
    await p.waitForTimeout(3000);
    await ev(() => __step(0.6, false));
  };
  const sky = (h, o) =>
    ev(
      ([h, o]) => {
        const s = __game.sky;
        s.set(h);
        if (o) s.scene?.(o);
        for (let i = 0; i < 20; i++) __step(0.5, false);
        return [s.kind, s.wind, __game.engine.uniforms.gWind.value.toArray()];
      },
      [h, o],
    ).then((d) => console.log('sky', JSON.stringify(d)));
  const scenes = {
    /** Washing in a yard on a normal and on a windy day. */
    async cloth() {
      for (const [n, w] of [
        ['calm', 'clear'],
        ['windy', 'windy'],
      ]) {
        await sky(14, { weather: w });
        await go(312, 214, -0.3 + 0.35, 3.4, 1.5, 1.2);
        await ev(() => __step(0.1));
        await shot('cloth_' + n);
        await strip(`cloth_${n}_strip`, 6, 0.4);
      }
    },
    /** Awnings and market shades of the bazaar. */
    async awnings() {
      await sky(14, { weather: 'windy' });
      await go(486, -246, 0.5, 8, 1.7, 1.9);
      for (
        let i = 0;
        i < 15 &&
        !(await ev(() => {
          __step(0.3, false);
          return [...__game.world.cloth.values()].some((c) => Math.hypot(c[0] - 494, c[2] + 253) < 40);
        }));
        i++
      )
        await p.waitForTimeout(1500); /* the town builds what is near while the clock runs */
      /* the largest loose cloth over the walk in front of a shop */ const l = await ev(() => {
        const w = __game.world,
          o = new Map();
        for (const c of w.cloth.values())
          for (let i = 0; i < c.length; i += 4)
            for (const u of w.shops) {
              const X = c[i] - u.x,
                Z = c[i + 2] - u.z,
                a = X * u.ax + Z * u.az,
                b = -X * u.az + Z * u.ax,
                h = c[i + 1] - u.fy;
              if (a > 0 && a < u.w && b > 0.2 && b < 2.2 && h > 1.9 && h < 3.2) {
                const k = u.x + ',' + u.z,
                  q = o.get(k) ?? { u, s: 0 };
                q.s += c[i + 3];
                o.set(k, q);
              }
            }
        return [...o.values()]
          .sort((a, b) => b.s - a.s)
          .slice(0, 3)
          .map(({ u, s }) => ({
            s,
            x: u.x + (u.ax * u.w) / 2 - u.az * 1.2,
            z: u.z + (u.az * u.w) / 2 + u.ax * 1.2,
            a: Math.atan2(-u.az, u.ax),
            w: u.w,
            trade: u.trade,
          }));
      });
      console.log(JSON.stringify(l));
      for (const [i, u] of l.slice(0, 2).entries()) {
        await go(u.x, u.z, u.a + (i ? -0.7 : 0.7), 4.2, 1.75, 2.35);
        await ev(() => __step(0.1));
        await shot('awnings_' + i);
        await strip(`awnings_${i}_strip`, 6, 0.4);
      }
    },
    /** Autumn under the poplars, then the same leaves on a channel. */
    async leaves() {
      await sky(15.5, { season: 'autumn', weather: 'windy' });
      const c = await ev(() => {
        const L = __loose;
        let b = null;
        for (const [k, l] of L.cells)
          if (l.length > 14 && (!b || L.wet.has(k))) {
            const T = __game.world.trees,
              i = l[0];
            b = { x: T[i], z: T[i + 2] };
            if (L.wet.has(k)) break;
          }
        return b;
      });
      await go(c.x, c.z, 0.8, 14, 1.8, 3);
      await ev(() => __step(12, false));
      await ev(() => __step(0.1));
      console.log(
        await ev(() =>
          JSON.stringify({
            swim: __loose.swim.length,
            lies: __loose.lies,
            near: Array.from({ length: 1500 }, (_, i) => [
              __loose.a.getX(__loose.a.count - 1500 + i) - __game.camera.position.x,
              __loose.a.getZ(__loose.a.count - 1500 + i) - __game.camera.position.z,
            ]).filter((q) => Math.hypot(...q) < 12).length,
            look: __game.sky.look,
            n: Array.from({ length: 640 }, (_, i) => __loose.a.getY(i)).filter((y) => y > -9000).length,
          }),
        ),
      );
      await shot('leaves');
      await strip('leaves_strip', 6, 0.3);
      /** With STICK=x,y,w,h (in a picture of 640 x 360): which things in the scene are drawn there. Halves the list again and again, on a small picture. */
      if (process.env.STICK) {
        const n = await ev(() => {
          const S = __game.scene.children.filter((o) => o.visible && !o.isLight && !o.isCamera);
          window.__S = S;
          return S.map((o) => o.name || o.type);
        });
        console.log(n.length, JSON.stringify([...new Set(n)]));
        const t0 = Date.now();
        for (let i = 0; i < n.length && Date.now() - t0 < 50000; i++) {
          if (!(process.env.ONLY ?? '').split(',').some((q) => q && n[i].startsWith(q))) continue;
          const d = await ev(
            ([i, R]) => {
              const c = document.createElement('canvas');
              c.width = 640;
              c.height = 360;
              const x = c.getContext('2d', { willReadFrequently: true }),
                see = () => {
                  __step(0.0001);
                  x.drawImage(__game.engine.canvas, 0, 0, 640, 360);
                  return x.getImageData(...R).data;
                },
                a = see(),
                o = __S[i],
                was = [];
              o.traverse((k) => {
                was.push([k, k.layers.mask]);
                k.layers.mask = 0;
              });
              const b = see();
              for (const [k, m] of was) k.layers.mask = m;
              let d = 0;
              for (let q = 0; q < a.length; q++) d += Math.abs(a[q] - b[q]);
              return Math.round((d / a.length) * 100) / 100;
            },
            [i, process.env.STICK.split(',').map(Number)],
          );
          if (d > 0.05) console.log(n[i], d);
        }
      }
    },
    async channel() {
      await sky(15.5, { season: 'autumn', weather: 'clear' });
      const c = await ev(() => {
        const f = __game.world.flows.filter((f) => f.w < 3 && f.p.length > 60),
          q = f[2] ?? f[0],
          k = Math.floor(q.p.length / 6) * 3;
        return { x: q.p[k], z: q.p[k + 2], a: Math.atan2(q.p[k + 3] - q.p[k], q.p[k + 5] - q.p[k + 2]) };
      });
      await go(c.x, c.z, c.a + 0.5, 3.2, 1.5, 0.1);
      await ev(() => __step(14, false));
      await ev(() => __step(0.1));
      console.log(
        await ev(() =>
          JSON.stringify({
            swim: __loose.swim.length,
            near: __loose.swim.map((s) => Math.hypot(s.f.p[s.k * 3] - __game.camera.position.x, s.f.p[s.k * 3 + 2] - __game.camera.position.z) | 0),
            hear: __game.world.stirring.length,
          }),
        ),
      );
      await shot('channel');
      await strip('channel_strip', 6, 0.5);
    },
    async small() {
      await sky(15.5, { season: 'autumn', weather: 'clear' });
      const c = await ev(() => {
        const w = __game.world,
          F = w.flows.filter((f) => f.flat).sort((a, b) => b.p.length - a.p.length),
          q = F[0].p,
          k = Math.floor(q.length / 6) * 3;
        console.log(F.length);
        return { n: F.length, m: F.reduce((s, f) => s + f.p.length / 3, 0) * 0.6, x: q[k], z: q[k + 2], a: Math.atan2(q[k + 3] - q[k], q[k + 5] - q[k + 2]) };
      });
      console.log(JSON.stringify(c));
      await go(c.x, c.z, c.a + 0.3, 3.2, 1.5, 0.1);
      await ev(() => __step(14, false));
      await ev(() => __step(0.1));
      console.log(await ev(() => __loose.swim.length));
      await shot('small');
      /* the lines from straight above: every one in the middle of its water? */ await ev(() => {
        const L = __loose,
          s = L.swim;
        s.length = 0;
        const q = __game.world.flows.filter((f) => f.flat).sort((a, b) => b.p.length - a.p.length)[0],
          k = Math.floor(q.p.length / 6);
        for (let i = 0; i < 40; i++) s.push({ f: q, k: k - 10 + (i >> 1), u: (i & 1) / 2, side: 0, held: true, seed: 0, size: 0.04, age: 2, c: [1, 0, 0] });
        const o = k * 3;
        __at(q.p[o], q.p[o + 2], 0, 0.6, 9, 0);
        __step(0.1);
      });
      await shot('small_top');
      await strip('small_strip', 6, 0.5);
    },
    async flies() {
      await sky(11, { season: 'summer', weather: 'clear' });
      const c = await ev(() => {
        const w = __game.world;
        for (let i = 0; i < 4000; i++) {
          const x = -200 + Math.random() * 1000,
            z = 100 + Math.random() * 800;
          if (
            w.fieldAt(x, z) > 0.8 &&
            w.cropAt(x, z) === 3 &&
            [0, 1, 2, 3, 4, 5].every((k) => w.fieldAt(x + 9 * Math.cos(k), z + 9 * Math.sin(k)) > 0.6 && w.isClear(x + 6 * Math.cos(k), z + 6 * Math.sin(k), 6))
          )
            return { x, z };
        }
      });
      await go(c.x, c.z, 0.8, 6, 1.6, 0.6);
      await ev(() => __step(20, false));
      await ev(() => {
        const f = __loose.fly[0];
        if (f) {
          __at(f.x, f.z, 0.6, 2.8, 1.5, 0.8);
          __step(0.1);
        }
        console.log('x');
      });
      console.log(
        'butterflies',
        await ev(() => {
          const L = __loose,
            V = L.fly[0],
            c = __game.camera,
            v = c.position.clone(),
            n = 708;
          c.updateMatrixWorld();
          /* where the first ones are in a picture of 1280 x 720 */ return JSON.stringify([
            L.fly.length,
            L.mesh.visible,
            L.mesh.geometry.instanceCount,
            L.fly.map((f, i) => {
              v.set(f.x, f.y + 0.6, f.z).project(c);
              const k = 640 + 8 + 60 + i;
              return [
                Math.round((v.x + 1) * 640),
                Math.round((1 - v.y) * 360),
                +v.z.toFixed(3),
                +Math.hypot(f.x - c.position.x, f.z - c.position.z).toFixed(1),
                L.a.getX(k).toFixed(1),
                L.a.getY(k).toFixed(1),
                f.y.toFixed(1),
                L.b.getY(k),
                L.c.getW(k),
                L.d.getW(k).toFixed(2),
              ];
            }),
          ]);
        }),
      );
      await shot('flies');
      await strip('flies_strip', 6, 0.1);
    },
    async midges() {
      await sky(18.1, { season: 'summer', weather: 'clear' });
      const c = await ev(() => {
        const f = __game.world.flows.filter((f) => f.w < 3 && f.p.length > 60),
          q = f[2] ?? f[0],
          k = Math.floor(q.p.length / 6) * 3;
        return { x: q.p[k], z: q.p[k + 2] };
      });
      await go(c.x, c.z, 1.6, 5, 1.6, 1.4);
      await ev(() => __step(2, false));
      await ev(() => {
        const T = __game.world.trees,
          far = (q) => {
            let m = 1e9;
            for (let i = 0; i < T.length; i += 6) m = Math.min(m, Math.hypot(T[i] - q[0], T[i + 2] - q[2]));
            return m;
          },
          d = [...__loose.dance].sort((a, b) => far(b) - far(a))[0],
          s = __game.engine.uniforms.gSunDir.value;
        if (d) __at(d[0], d[2], Math.atan2(-s.x, -s.z), 4, 1.5, 1.6);
        __step(0.1);
      });
      console.log('swarms', await ev(() => __loose.dance.length));
      await shot('midges');
      await strip('midges_strip', 6, 0.2);
    },
    async kites() {
      await sky(16.5, { season: 'summer', weather: 'windy' });
      await go(300, -60, 0.4, 8, 2, 1.5);
      await ev(() => __step(25, false));
      console.log('kites', await ev(() => JSON.stringify([__loose.kites, __loose.aloft])));
      /** Stands up the wind from the house and looks after the kite: how far back, how high to look. */ const look = (back, up) =>
        ev(
          ([back, up]) => {
            const l = __loose,
              W = __game.engine.uniforms.gWind.value,
              n = Math.hypot(W.x, W.y),
              k =
                l.aloft
                  .slice()
                  .sort((a, b) => b.y - a.y)
                  .find((k) => k.s > 0.1) ?? l.aloft[0],
              x = k.x - (W.x / n) * back,
              z = k.z - (W.y / n) * back,
              X = k.x + (W.x / n) * k.len * 0.6,
              Z = k.z + (W.y / n) * k.len * 0.6;
            __cam.splice(0, 6, x, 6, z, X, k.y + k.len * up - __game.world.heightAt(X, Z), Z);
            __step(0.5);
          },
          [back, up],
        );
      await look(50, 0.7);
      await shot('kites');
      await strip('kites_strip', 6, 0.6);
      await look(200, 0.4);
      await shot('kites_far');
    },
    /** Yard ovens before noon, a kebab grill, the samovar of a tea house in the cold, dust of running feet. */
    async ovens() {
      await sky(11.2, { season: 'summer', weather: 'clear' });
      const l = await ev(() => {
        const f = __game.world.fires.get(-1),
          o = [],
          C = __game.camera.position;
        for (let i = 0; i < f.length; i += 4) if (!f[i + 3]) o.push([f[i], f[i + 1], f[i + 2]]);
        return o.filter((q) => Math.abs(Math.sin(q[0] * 12.9898 + q[2] * 78.233) * 43758.5453) % 1 < 0.55);
      });
      console.log('ovens lit', l.length);
      const o = l[Math.floor(l.length / 2)];
      await go(o[0], o[2], 0.5, 60, 22, 3);
      await ev(() => __step(4, false));
      await ev(() => __step(0.1));
      console.log(await ev(() => __air.smoke.count));
      await shot('ovens');
      await ev(([x, , z]) => {
        __at(x, z, 0.5, 5, 2.6, 0.7);
        __step(1);
      }, o);
      await shot('oven_near');
    },
    async grill() {
      await sky(12.5, { season: 'summer', weather: 'clear' });
      const u = await ev(() => {
        const u = __game.world.shops.filter((u) => u.trade === 'kebab')[0];
        return { x: u.x + u.ax * 1.05 - u.az * 0.5, z: u.z + u.az * 1.05 + u.ax * 0.5, a: Math.atan2(-u.az, u.ax) };
      });
      await go(u.x, u.z, u.a + 0.4, 6, 1.7, 1.3);
      await ev(() => __step(3, false));
      await ev(() => __step(0.1));
      await shot('grill');
      await strip('grill_strip', 6, 0.4);
    },
    async steam() {
      await sky(7.5, { season: 'winter', weather: 'clear' });
      const u = await ev(() => {
        const u = __game.world.shops.filter((u) => u.trade === 'tea')[0];
        return { x: u.x + u.ax * (u.w - 0.7) + u.az * 0.7, z: u.z + u.az * (u.w - 0.7) - u.ax * 0.7, a: Math.atan2(-u.az, u.ax) };
      });
      await go(u.x, u.z, u.a - 0.15, 3.2, 1.7, 1.6);
      await ev(() => __step(3, false));
      await ev(() => __step(0.1));
      await shot('steam');
    },
    async feet() {
      await sky(16, { season: 'summer', weather: 'clear' });
      await ev(() => {
        __at(300, 100, 0.8, 7, 1.4, 0.4);
      });
      const q = await ev(() => {
        const w = __game.world;
        for (let i = 0; i < 9000; i++) {
          const x = 200 + Math.random() * 500,
            z = -300 + Math.random() * 500;
          if (w.surfaceAt(x, z) === 'dirt' && w.surfaceAt(x + 5, z) === 'dirt' && w.urbanAt(x, z) < 0.1 && w.isClear(x, z, 25)) return { x, z };
        }
      });
      await go(q.x, q.z, 0, 6, 1.3, 0.5);
      await ev(({ x, z }) => {
        for (let i = 0; i < 9; i++) {
          __game.emit('footstep', {
            pos: __game.player.position.clone().set(x - 2.5 + i * 0.6, __game.world.heightAt(x - 2.5 + i * 0.6, z), z),
            surface: 'dirt',
            run: true,
            player: false,
          });
          __step(0.24, false);
        }
        __step(0.05);
      }, q);
      console.log('dust', await ev(() => JSON.stringify([__game.zoo.dust.on, Array.from(__game.zoo.dust.a.slice(0, 20))])));
      await shot('feet');
    },
    async street() {
      await sky(15, { season: 'summer', weather: 'windy' });
      const u = await ev(() => {
        const u = __game.world.shops.filter((u) => !u.lite && u.x > 200 && u.x < 700)[22];
        return { x: u.x - u.az * 5, z: u.z + u.ax * 5 };
      });
      await go(u.x, u.z, 1.1, 8, 1.6, 0.4);
      await ev(() => __step(14, false));
      await ev(() => __step(0.1));
      console.log('scraps', await ev(() => Array.from({ length: 8 }, (_, i) => __loose.a.getY(640 + i)).filter((y) => y > -9000).length));
      await shot('street');
      await strip('street_strip', 6, 0.4);
    },
    /** One scrap of paper that runs before the wind, seen from a person's eyes two metres away. */
    async scraps() {
      await sky(15, { season: 'summer', weather: 'windy' });
      const u = await ev(() => {
        const u = __game.world.shops.filter((u) => !u.lite && u.x > 200 && u.x < 700)[22];
        return { x: u.x - u.az * 5, z: u.z + u.ax * 5 };
      });
      await go(u.x, u.z, 1.1, 8, 1.6, 0.4);
      const n = await ev(() => {
        const L = __loose,
          U = __game.engine.uniforms;
        for (let t = 0; t < 240; t++) {
          __step(0.25, false);
          const now = U.gTime.value;
          for (let i = 640; i < 648; i++) {
            const g = now - L.a.getW(i),
              life = L.b.getW(i);
            if (L.a.getY(i) > -9000 && g > 0.6 && g < life - 3.5) {
              const f = g + 0.8,
                x = L.a.getX(i) + L.d.getX(i) * f,
                z = L.a.getZ(i) + L.d.getY(i) * f;
              __at(x, z, Math.atan2(L.d.getX(i), L.d.getY(i)) + 1.57, 2.2, 1.1, 0.12);
              __step(0.4);
              return [i, g, life, L.b.getY(i), t];
            }
          }
        }
        return null;
      });
      console.log('scrap', JSON.stringify(n));
      await shot('scraps');
      await strip('scraps_strip', 6, 0.12);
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
