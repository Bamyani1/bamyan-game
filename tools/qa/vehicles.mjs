// Drives the vehicles and prints numbers. Usage: node tools/qa/vehicles.mjs <scenario> [outdir] [--kind corolla] [--q "extra query"]
// Scenarios: flow garage look accel corner river hill wall flip exit flee chase traffic police full (whole game: get in, drive the bazaar, get out) park (slope, wall) calls (draw calls in the bazaar) lods
import { launch } from './browser.mjs';
import { mkdirSync } from 'fs';
const [, , scen = 'accel', dir = process.env.TMPDIR ?? '.'] = process.argv;
const opt = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const kind = opt('--kind', 'corolla');
mkdirSync(dir, { recursive: true });
const b = await launch()
  .catch(() => launch())
  .catch(() => launch());
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.routeWebSocket(/.*/, () => {});
/* no hot reload while measuring */ const seen = new Map();
p.on('console', (m) => {
  const t = m.text().slice(0, 500);
  if (['error', 'warning'].includes(m.type())) seen.set(t, (seen.get(t) ?? 0) + 1);
});
p.on('pageerror', (e) => seen.set('PAGEERROR ' + e.message, 1));
const live = ['traffic', 'flow', 'police', 'flee', 'chase'].includes(scen);
const url = `${process.env.URL_BASE ?? 'http://localhost:5199'}/?${['full', 'calls'].includes(scen) || process.argv.includes('--town') ? 'qa&mission=free' : 'qa&only=vehicles'}&t=${opt('--t', 16.5)}${['full', 'calls'].includes(scen) || (live && scen !== 'flee' && scen !== 'chase') || scen === 'home' ? '' : '&notraffic'}${opt('--q', '')}`;
const shot = async (n) => {
  await p.screenshot({ path: `${dir}/${scen}_${n}.png` }).catch(() => console.log('shot skipped, machine busy:', n));
};
const ev = (f, a) => p.evaluate(f, a);
const wait = (s) => p.waitForTimeout(s * 1000);
try {
  await p.goto(url);
  await p.waitForFunction('window.__ready', null, { timeout: 150000 });
  await ev(() => {
    // stand-in player and chase camera when the player module is absent
    const g = window.__game,
      T = window.THREE;
    if (typeof g.player.position.x !== 'number')
      g.player = {
        fake: true,
        root: new T.Object3D(),
        position: new T.Vector3(-46, 0, -201),
        velocity: new T.Vector3(),
        yaw: 0,
        health: 100,
        maxHealth: 100,
        state: 'foot',
        vehicle: null,
        camera: { shake() {} },
        teleport(x, z, y, h) {
          this.position.set(x, h ?? g.world.heightAt(x, z), z);
        },
        damage(n) {
          this.health -= n;
        },
        respawn(x, z) {
          this.teleport(x, z);
          this.state = 'foot';
        },
      };
    const Q = (window.Q = {
      log: {},
      cam: [0, 2.4, -7],
      look: 1,
      keys(...k) {
        for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) g.input.sim(c, k.includes(c));
      },
      on: null,
    });
    const r = g.engine.render.bind(g.engine);
    const c = g.camera,
      to = new T.Vector3(),
      d = new T.Vector3();
    let snap = true;
    Q.snap = () => (snap = true);
    g.engine.render = (dt) => {
      const v = Q.watch ?? (g.player.fake ? g.player.vehicle : null);
      if (v) {
        if (g.player.fake) g.player.position.copy(v.position);
        const s = Math.sin(v.yaw),
          k = Math.cos(v.yaw),
          [x, y, z] = Q.cam;
        to.set(v.position.x + s * z + k * x, v.position.y + y, v.position.z + k * z - s * x);
        to.y = Math.max(to.y, g.world.heightAt(to.x, to.z) + 0.6);
        if (snap || Q.hard) c.position.copy(to);
        else c.position.lerp(to, 0.2);
        snap = false;
        c.lookAt(d.copy(v.position).add(new T.Vector3(0, Q.look, 0)));
        c.updateMatrixWorld();
      }
      Q.on?.(dt);
      r(dt);
    };
    Q.car = (kind, x, z, yaw, o = {}) => {
      const v = g.vehicles.spawn(kind, { x, z, yaw, ...o });
      g.vehicles.enter(v);
      g.player.position.copy(v.position);
      snap = true;
      return v;
    };
    Q.straight = (min, cls, slope = 0.02) => {
      let best = null;
      g.world.j.roads.forEach((r, i) => {
        if (cls && !cls.includes(r.cls)) return;
        const p = r.p;
        for (let a = 0; a < p.length - 6; a += 9) {
          const y0 = Math.atan2(p[a + 3] - p[a], p[a + 5] - p[a + 2]);
          let l = 0,
            k = a;
          for (; k < p.length - 3; k += 3) {
            const y = Math.atan2(p[k + 3] - p[a], p[k + 5] - p[a + 2]);
            if (k > a + 9 && Math.abs(Math.sin(y - y0)) > 0.03) break;
            if (Math.abs(p[k + 4] - p[k + 1]) > 5 * slope + 0.1) break;
            l = Math.hypot(p[k + 3] - p[a], p[k + 5] - p[a + 2]);
          }
          if (l > (best?.l ?? 0)) best = { l, x: p[a], z: p[a + 2], yaw: Math.atan2(p[k] - p[a], p[k + 2] - p[a + 2]), cls: r.cls, i };
        }
      });
      return best;
    };
  });
  const S = {
    async look() {
      for (const [k, n] of opt('--kind') ? [[kind, 0]] : ['corolla', 'taxi', 'hilux', 'police', 'van', 'truck', 'motorbike', 'zarang'].map((k, i) => [k, i])) {
        await ev(
          ([k, n]) => {
            const g = __game;
            g.vehicles.exit();
            for (const v of [...g.vehicles.list]) v.remove();
            const s = Q.straight(100, ['primary']);
            Q.v = Q.car(k, s.x + Math.sin(s.yaw) * 20, s.z + Math.cos(s.yaw) * 20, s.yaw);
            const L = k === 'truck' ? 1.7 : 1;
            Q.cam = [3.4 * L, 1.7 * L, 4.6 * L];
            Q.look = 0.8 * L;
            Q.hard = true;
            Q.snap();
            void n;
          },
          [k, n],
        );
        await wait(1.6);
        await shot(k);
        console.log(
          k,
          await ev(() => ({
            up: +Q.v.up.y.toFixed(3),
            y: +(Q.v.position.y - __game.world.heightAt(Q.v.position.x, Q.v.position.z)).toFixed(3),
            asleep: Q.v.rest,
            calls: __game.engine.renderer.info.render.calls,
          })),
        );
      }
    },
    async fold() {
      // tractor with trailer, 14 s backwards on full lock: the angle must stay under the stop
      await ev(() => {
        const g = __game,
          s = Q.straight(100, ['primary']);
        const v = (Q.v = Q.car('truck', s.x + Math.sin(s.yaw) * 40, s.z + Math.cos(s.yaw) * 40, s.yaw, { look: 'tractor', trailer: true }));
        Q.cam = [6, 5, 7];
        const L = (Q.log = { trailer: !!v.trailer, max: 0, hp0: v.health, hits: 0, minUp: 1 });
        g.on('vehicle:crash', (e) => {
          if (e.v === v) L.hits++;
        });
        Q.on = () => {
          if (!v.trailer) return;
          const a = Math.atan2(Math.sin(v.trailer.yaw - v.yaw), Math.cos(v.trailer.yaw - v.yaw));
          L.max = Math.max(L.max, Math.abs(a));
          L.minUp = Math.min(L.minUp, v.up.y);
          L.hp = v.health;
          L.v = v.speed;
        };
      });
      await wait(1);
      await ev(() => Q.keys('KeyS', 'KeyA'));
      await wait(14);
      await shot('end');
      await ev(() => Q.keys());
      console.log(JSON.stringify(await ev(() => Q.log)));
    },
    async home() {
      // the Surf at the hero's home: seen from the gate, free on all sides, can be driven off. Needs --town
      console.log(
        JSON.stringify(
          await ev(() => {
            const g = __game,
              s = g.vehicles.parkedAt(-661, -583.6, 1);
            return {
              s,
              anchors: [...g.world.anchors]
                .map(([n, a]) => [n, +Math.hypot(a.x + 661, a.z + 583.6).toFixed(1)])
                .sort((a, b) => a[1] - b[1])
                .slice(0, 5),
            };
          }),
        ),
      );
      const go = (x, z, to) =>
        ev(
          ([x, z, to]) => {
            const g = __game;
            g.player.teleport(x, z, Math.atan2(to[0] - x, to[1] - z));
            Q.on = () => {
              const c = g.camera;
              c.position.set(x, g.world.heightAt(x, z) + 1.7, z);
              c.lookAt(to[0], g.world.heightAt(...to) + 0.8, to[1]);
              c.updateMatrixWorld();
            };
          },
          [x, z, to],
        );
      await go(-643.5, -583, [-661, -583.6]);
      await wait(5);
      await shot('gate');
      await go(-655, -589.5, [-661, -583.6]);
      await wait(2);
      await shot('near');
      await go(-666, -590.5, [-661, -583.6]);
      await wait(1.5);
      await shot('back');
      console.log(
        JSON.stringify(
          await ev(() => {
            Q.on = null;
            const g = __game,
              v = [...g.vehicles.list].find((c) => c.look === 'surf');
            if (!v) return 'no real car';
            Q.v = v;
            const o = { at: v.position.toArray().map((n) => +n.toFixed(1)), up: +v.up.y.toFixed(3), hp: v.health };
            g.vehicles.enter(v);
            return o;
          }),
        ),
      );
      await wait(1);
      await ev(() => Q.keys('KeyW'));
      await wait(4);
      await shot('drive');
      await ev(() => Q.keys());
      console.log(
        JSON.stringify(
          await ev(() => ({
            at: Q.v.position.toArray().map((n) => +n.toFixed(1)),
            v: +Q.v.speed.toFixed(1),
            hp: Q.v.health,
            in: __game.player.vehicle === Q.v,
            calls: __game.engine.renderer.info.render.calls,
          })),
        ),
      );
    },
    async garage() {
      // every vehicle at 5 m, 1 m, 20 m, from the driver's seat and at night: one sheet each. --kind a,b or a:front+seat,b:close
      const ks = (opt('--kind') ?? 'corolla,hilux,van,truck,motorbike,zarang').split(',');
      const { readFileSync } = await import('fs');
      await ev(
        ([f, c]) => {
          Q.full = f;
          if (c) Q.color = parseInt(c, 16);
        },
        [process.argv.includes('--full'), opt('--color')],
      );
      for (const kv of ks) {
        const [k, vs] = kv.split(':'),
          made = [];
        await ev((k) => {
          const g = __game;
          g.vehicles.exit();
          for (const v of [...g.vehicles.list]) v.remove();
          g.sky?.set?.(10);
          const s = (Q.st ??= Q.straight(100, ['primary']));
          Q.v = g.vehicles.spawn(k.split('/')[0], {
            look: k.split('/')[1],
            x: s.x + Math.sin(s.yaw) * 20,
            z: s.z + Math.cos(s.yaw) * 20,
            yaw: Q.yaw ?? 0.6,
            color: Q.color,
          });
          if (Q.color) Q.v.dust = 0.06;
          Q.v.setAi({ mode: 'park' });
          if (Q.full) Q.v.pass = 7;
          Q.watch = Q.v;
          Q.hard = true;
        }, k);
        const d = await ev(() => ({ hw: Q.v.model.hw, hl: Q.v.model.hl, h: Q.v.model.box.max.y, s: Q.v.spec.seat }));
        const V = {
          photo: [-d.hw - 3.4, 1.2, 0, 0.5 * d.h],
          front: [d.hw + 2.6, 1.6, d.hl + 2.4, 0.42 * d.h],
          rear: [-d.hw - 2.6, 1.7, -d.hl - 2.4, 0.42 * d.h],
          close: [d.hw + 0.55, 1.15, d.hl + 0.65, 0.4 * d.h],
          side: [d.hw + 1.1, 1.0, 0.45 * d.hl, 0.35 * d.h],
          seat: null,
          far: [d.hw + 12, 1.7, d.hl + 14, 0.5 * d.h],
          night: [d.hw + 2.2, 1.5, d.hl + 4, 0.4 * d.h],
          nightr: [-d.hw - 2.2, 1.5, -d.hl - 3.4, 0.4 * d.h],
        };
        for (const [n, c] of Object.entries(V)) {
          if (vs ? !vs.split('+').includes(n) : n === 'photo') continue;
          if (!c && d.s[1] > 0 && k.startsWith('motorbike')) continue;
          await ev(
            ([n, c, s]) => {
              const g = __game;
              if (n.startsWith('night')) g.sky?.set?.(21.5);
              if (c) {
                Q.cam = c.slice(0, 3);
                Q.look = c[3];
                Q.eye = null;
              } else {
                Q.eye = s;
              }
              g.camera.near = n === 'seat' ? 0.05 : 0.1;
              g.camera.updateProjectionMatrix();
              Q.v.vis.driver.scale.setScalar(n === 'seat' ? 0.001 : 1);
              if (!Q.eyeHook) {
                Q.eyeHook = true;
                Q.on = () => {
                  if (!Q.eye) return;
                  const v = Q.v,
                    e = Q.eye,
                    c = g.camera;
                  c.position.copy(v.root.localToWorld(new THREE.Vector3(e[0], e[1] + 0.7, e[2] - 0.05)));
                  c.lookAt(v.root.localToWorld(new THREE.Vector3(e[0] * 0.5, e[1] + 0.35, e[2] + 1.2)));
                  c.updateMatrixWorld();
                };
              }
            },
            [n, c, d.s],
          );
          await wait(n.startsWith('night') ? 1.6 : 0.9);
          const f = `${dir}/g_${k.replace('/', '_')}_${n}.png`;
          await p.screenshot({ path: f }).then(
            () => made.push([n, f]),
            () => console.log('shot skipped', n),
          );
        }
        const q = await b.newPage({ viewport: { width: 1920, height: 100 } });
        await q.setContent(
          `<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(3,1fr);gap:3px;font:13px sans-serif">${made.map(([n, f]) => `<div style="position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(f).toString('base64')}"><b style="position:absolute;left:0;top:0;background:#000;color:#ff0;padding:1px 5px">${k} ${n}</b></div>`).join('')}</body>`,
        );
        await q.waitForTimeout(300);
        await q.screenshot({ path: `${dir}/sheet_${k.replace('/', '_')}.jpg`, fullPage: true, type: 'jpeg', quality: 80 });
        await q.close();
        console.log(
          k,
          JSON.stringify(
            await ev(() => ({
              tris: Q.v.model.tris,
              len: +(Q.v.model.hl * 2).toFixed(2),
              wide: +(Q.v.model.hw * 2).toFixed(2),
              high: +Q.v.model.box.max.y.toFixed(2),
              fps: Math.round(__game.engine.fps),
            })),
          ),
        );
      }
    },
    async accel() {
      console.log(
        'road',
        JSON.stringify(
          await ev((kind) => {
            const g = __game,
              s = Q.straight(400, ['primary', 'secondary']);
            Q.v = Q.car(kind, s.x, s.z, s.yaw);
            Q.cam = [2.2, 1.7, -6.5];
            Q.s = s;
            const L = (Q.log = { t: 0, max: 0, rest: 0 });
            Q.on = (dt) => {
              const v = Q.v;
              if (Q.go) {
                L.t += dt;
                if (!L.t60 && v.speed > 16.67) L.t60 = +L.t.toFixed(2);
                if (!L.t100 && v.speed > 27.8) L.t100 = +L.t.toFixed(2);
                L.max = Math.max(L.max, v.speed);
                L.pitch = Math.max(L.pitch ?? 0, v.fwd.y);
                const e = Math.sin(s.yaw - v.yaw) + ((s.x - v.position.x) * Math.cos(s.yaw) - (s.z - v.position.z) * Math.sin(s.yaw)) * 0.03;
                g.input.sim('KeyA', e > 0.02);
                g.input.sim('KeyD', e < -0.02);
              }
            };
            return s;
          }, kind),
        ),
      );
      await wait(1.5);
      const y0 = await ev(() => Q.v.position.y);
      await wait(1);
      console.log('rest: drift', +(await ev((y) => Math.abs(Q.v.position.y - y), y0)).toFixed(5), 'asleep', await ev(() => Q.v.rest));
      await ev(() => {
        Q.go = true;
        __game.input.sim('KeyW', true);
      });
      await wait(1);
      await shot('launch');
      for (let i = 0, sh = 0; i < 60; i++) {
        await wait(0.2);
        const d = await ev(() => [Math.hypot(Q.v.position.x - Q.s.x, Q.v.position.z - Q.s.z), Q.s.l, Q.v.speed]);
        if (!sh && d[0] > d[1] * 0.45) {
          sh = 1;
          await shot('fast');
        }
        if (d[0] > d[1] - 55 - d[2] * 0.5) break;
      }
      await ev(() => {
        const g = __game;
        g.input.sim('KeyW', false);
        g.input.sim('KeyS', true);
        Q.b = { v: Q.v.speed, x: Q.v.position.x, z: Q.v.position.z, t: g.time };
        const f = Q.on;
        Q.on = (dt) => {
          f(dt);
          if (Q.v.speed < 16.67 && !Q.b.m) Q.b.m = [Q.v.position.x, Q.v.position.z];
          if (Q.v.speed < 0.6 && !Q.b.d) {
            Q.b.d = Math.hypot(Q.v.position.x - Q.b.x, Q.v.position.z - Q.b.z);
            Q.b.d60 = Q.b.m ? Math.hypot(Q.v.position.x - Q.b.m[0], Q.v.position.z - Q.b.m[1]) : 0;
            Q.b.s = g.time - Q.b.t;
            g.input.sim('KeyS', false);
          }
        };
      });
      await wait(0.7);
      await shot('brake');
      await wait(4.5);
      console.log(
        kind,
        JSON.stringify(
          await ev(() => ({
            '0-60': Q.log.t60,
            '0-100': Q.log.t100,
            topKmh: +(Q.log.max * 3.6).toFixed(1),
            brakeFrom: +(Q.b.v * 3.6).toFixed(1),
            brakeM: Q.b.d?.toFixed(1),
            'brake 60-0 m': Q.b.d60?.toFixed(1),
            surface: Q.v.surface,
            pitch: Q.log.pitch.toFixed(3),
            hp: Q.v.health,
            fps: Math.round(__game.engine.fps),
          })),
        ),
      );
    },
    async corner() {
      await ev((kind) => {
        const g = __game,
          w = g.world;
        let best = null;
        for (let x = -1800; x < 1800; x += 40)
          for (let z = -1700; z < 1700; z += 40) {
            let lo = 1e9,
              hi = -1e9,
              bad = 0;
            for (let a = -70; a <= 70; a += 14)
              for (let c = -70; c <= 70; c += 14) {
                const h = w.heightAt(x + a, z + c);
                lo = Math.min(lo, h);
                hi = Math.max(hi, h);
                if (w.wetAt(x + a, z + c) > 0.3 || !['dirt', 'asphalt', 'gravel'].includes(w.surfaceAt(x + a, z + c))) bad++;
              }
            const sc = hi - lo + bad * 0.12;
            if (!best || sc < best.sc) best = { sc, x, z, r: hi - lo, bad };
          }
        console.log('flat', JSON.stringify(best));
        Q.flat = best;
        Q.v = Q.car(kind, best.x - 40, best.z - 40, 0);
        const L = (Q.log = { roll: 0, yaw: 0, slip: 0, lat: 0 });
        Q.on = () => {
          const v = Q.v;
          L.roll = Math.max(L.roll, Math.abs(Math.asin(v.left.y)));
          L.yaw = Math.max(L.yaw, Math.abs(v.yawRate));
          L.slip = Math.max(L.slip, Math.abs(v.slip));
          L.lat = Math.max(L.lat, Math.abs(v.yawRate * v.speed));
          L.v = v.speed;
          L.up = Math.min(L.up ?? 1, v.up.y);
          L.nose = Math.max(L.nose ?? 0, Math.abs(v.fwd.y));
        };
        Q.keys('KeyW');
        Q.cam = [0, 2.6, -7.5];
        return best;
      }, kind);
      await wait(2.8);
      await ev(() => Q.keys('KeyW', 'KeyA'));
      await wait(1.4);
      await shot('turn');
      await ev(() => {
        Q.cam = [7, 1.6, 2];
        Q.hard = true;
      });
      await wait(0.5);
      await shot('side');
      await ev(() => {
        Q.cam = [0, 2.6, -7.5];
        Q.hard = false;
      });
      await wait(0.3);
      console.log(
        'turn',
        JSON.stringify(
          await ev(() => {
            const l = { ...Q.log };
            Object.assign(Q.log, { roll: 0, yaw: 0, slip: 0, lat: 0 });
            return l;
          }),
        ),
      );
      await ev(() => {
        Q.v.place(Q.flat.x - 40, Q.flat.z - 40, 0);
        Q.keys('KeyW');
        Q.snap();
      });
      await wait(2.6);
      await ev(() => Q.keys('KeyD', 'Space'));
      await wait(0.7);
      await shot('handbrake');
      await wait(0.4);
      await ev(() => Q.keys('KeyW', 'KeyD'));
      await wait(0.7);
      await shot('drift');
      await wait(0.6);
      console.log('handbrake', JSON.stringify(await ev(() => Q.log)));
      await ev(() => Q.keys());
      await wait(3);
      console.log('settled', JSON.stringify(await ev(() => ({ v: Q.v.speed, asleep: Q.v.rest, up: Q.v.up.y }))));
    },
    async river() {
      console.log(
        await ev((kind) => {
          const g = __game,
            r = g.world.j.rivers;
          let pick = null;
          for (const q of r)
            for (let k = 9; k < q.p.length - 9; k += 2) {
              const x = q.p[k],
                z = q.p[k + 1],
                dx = q.p[k + 2] - x,
                dz = q.p[k + 3] - z,
                l = Math.hypot(dx, dz) || 1,
                nx = -dz / l,
                nz = dx / l;
              let s = 0;
              for (let d = -28; d < 28; d += 2)
                s = Math.max(s, Math.abs(g.world.heightAt(x + nx * (d + 2), z + nz * (d + 2)) - g.world.heightAt(x + nx * d, z + nz * d)) / 2);
              if (g.world.surfaceAt(x, z) === 'water' && (!pick || s < pick.s)) pick = { s, x, z, nx, nz, w: q.w };
            }
          Q.v = Q.car(kind, pick.x - pick.nx * 26, pick.z - pick.nz * 26, Math.atan2(pick.nx, pick.nz));
          Q.cam = [4, 2, -6];
          Q.keys('KeyW');
          Q.log = { min: 99, wet: 0 };
          Q.on = (dt) => {
            if (Q.v.surface === 'water') Q.log.wet += dt;
            if (Q.v.surface === 'water') Q.log.min = Math.min(Q.log.min, Q.v.speed);
          };
          return JSON.stringify(pick);
        }, kind),
      );
      for (let i = 0; i < 10; i++) {
        await wait(0.35);
        if (await ev(() => Q.v.surface === 'water')) break;
      }
      await wait(0.25);
      await shot('ford');
      await wait(3);
      console.log(JSON.stringify(await ev(() => ({ ...Q.log, end: Q.v.surface, v: Q.v.speed, up: Q.v.up.y }))));
    },
    async hill() {
      console.log(
        await ev((kind) => {
          const R = __game.world.j.roads;
          let b = null;
          R.forEach((r) => {
            if (r.w < 4) return;
            const p = r.p;
            for (let k = 0; k + 60 < p.length; k += 15) {
              const l = Math.hypot(p[k + 60] - p[k], p[k + 62] - p[k + 2]),
                dy = p[k + 61] - p[k + 1];
              let m = 0;
              for (let j = k; j < k + 60; j += 3)
                m = Math.max(m, Math.abs(p[j + 4] - p[j + 1]) / Math.max(1, Math.hypot(p[j + 3] - p[j], p[j + 5] - p[j + 2])));
              if (m > 0.4) continue;
              const s = dy / l;
              if (!b || Math.abs(s) > Math.abs(b.s)) b = { s, l, pts: Array.from({ length: 21 }, (_, i) => [p[k + i * 3], p[k + i * 3 + 2]]) };
            }
          });
          if (b.s < 0) b.pts.reverse();
          const [a, c] = b.pts;
          Q.v = Q.car(kind, a[0], a[1], Math.atan2(c[0] - a[0], c[1] - a[1]));
          Q.v.setAi(null);
          Q.v.driver = 'player';
          Q.y0 = Q.v.position.y;
          Q.on = () => {
            const v = Q.v;
            let bi = 0,
              bd = 1e9;
            b.pts.forEach((p, i) => {
              const d = Math.hypot(p[0] - v.position.x, p[1] - v.position.z);
              if (d < bd) {
                bd = d;
                bi = i;
              }
            });
            const t = b.pts[Math.min(20, bi + 2)];
            const e = Math.sin(Math.atan2(t[0] - v.position.x, t[1] - v.position.z) - v.yaw);
            Q.keys(...(bi > 18 ? ['KeyS'] : v.speed > 11 ? [] : ['KeyW']), ...(e > 0.06 ? ['KeyA'] : e < -0.06 ? ['KeyD'] : []));
            if (bi > 18) Q.on = () => Q.keys(...(v.speed > 0.5 ? ['KeyS'] : []));
          };
          return 'slope ' + (Math.abs(b.s) * 100).toFixed(1) + '% over ' + b.l.toFixed(0) + ' m';
        }, kind),
      );
      await wait(4);
      await shot('climb');
      await wait(8);
      const a = await ev(() => [Q.v.position.x, Q.v.position.y, Q.v.position.z]);
      await wait(2);
      const c = await ev(() => [Q.v.position.x, Q.v.position.y, Q.v.position.z]);
      console.log('climbed', (a[1] - (await ev(() => Q.y0))).toFixed(1), 'm; creep in 2 s', Math.hypot(...a.map((v, i) => v - c[i])).toFixed(4));
    },
    async wall() {
      for (const sp of [10, 20, 35]) {
        await ev(
          ([kind, sp]) => {
            const g = __game;
            g.vehicles.exit();
            for (const v of [...g.vehicles.list]) v.remove();
            const s = Q.straight(100, ['primary', 'secondary']);
            const at = (d) => [s.x + Math.sin(s.yaw) * d, s.z + Math.cos(s.yaw) * d];
            if (!Q.wall) {
              const [x, z] = at(70);
              Q.wall = g.physics.staticBox(x, g.world.heightAt(x, z), z, 6, 4, 0.5, s.yaw);
              const m = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 1), new THREE.MeshStandardMaterial({ color: 0x9a7a58 }));
              m.position.set(x, g.world.heightAt(x, z), z);
              m.rotation.y = s.yaw;
              g.scene.add(m);
              g.on('vehicle:crash', (e) => (Q.crash ??= []).push(+e.power.toFixed(1)));
            }
            Q.crash = [];
            const [x, z] = at(25);
            Q.v = Q.car(kind, x, z, s.yaw);
            Q.cam = [6, 2.2, 3];
            Q.look = 0.7;
            Q.v.body.setLinvel({ x: Math.sin(s.yaw) * sp, y: 0, z: Math.cos(s.yaw) * sp }, true);
            Q.keys('KeyW');
            Q.passed = 0;
            Q.on = () => {
              const d = (Q.v.position.x - s.x) * Math.sin(s.yaw) + (Q.v.position.z - s.z) * Math.cos(s.yaw);
              Q.passed = Math.max(Q.passed, d);
              if (Q.crash.length) Q.keys();
            };
          },
          [kind, sp],
        );
        await wait(45 / sp + 0.12);
        await shot('hit' + sp);
        await wait(1.6);
        await shot('after' + sp);
        console.log(
          sp,
          'm/s',
          JSON.stringify(
            await ev(() => ({
              crash: Q.crash,
              hp: +Q.v.health.toFixed(1),
              noseAt: +(Q.passed + Q.v.model.hl).toFixed(2),
              wallAt: 69.5,
              up: +Q.v.up.y.toFixed(2),
            })),
          ),
        );
      }
    },
    async flip() {
      console.log(
        JSON.stringify(
          await ev((kind) => {
            const s = Q.straight(100, ['primary']);
            Q.v = Q.car(kind, s.x + Math.sin(s.yaw) * 20, s.z + Math.cos(s.yaw) * 20, s.yaw);
            Q.v.body.setTranslation({ x: Q.v.position.x, y: Q.v.position.y + 2, z: Q.v.position.z }, true);
            Q.v.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true);
            return 'dropped on the roof';
          }, kind),
        ),
      );
      await wait(2);
      await shot('roof');
      const up = await ev(() => Q.v.up.y);
      await ev(() => __game.input.sim('KeyR', true));
      await wait(0.2);
      await ev(() => __game.input.sim('KeyR', false));
      await wait(1.6);
      await shot('back');
      console.log('up before', up.toFixed(2), 'after', (await ev(() => Q.v.up.y)).toFixed(3));
      await ev(() => {
        for (let i = 0; i < 3; i++) Q.v.damage(40);
      });
      await wait(2);
      await shot('burning');
      await wait(3.6);
      await shot('blast');
      await wait(3);
      await shot('wreck');
      console.log(JSON.stringify(await ev(() => ({ dead: Q.v.dead, state: __game.player.state, hp: __game.player.health }))));
    },
    async dbg() {
      await ev((kind) => {
        const s = Q.straight(100, ['primary']);
        Q.v = Q.car(kind, s.x, s.z, s.yaw);
        const f = Q.v.fixed.bind(Q.v);
        Q.n = 0;
        Q.tr = [];
        Q.v.fixed = (d) => {
          Q.n++;
          const L = Q.v.body.linvel(),
            P = Q.v.body.translation();
          if (Q.n < 45)
            Q.tr.push(
              [
                Q.n,
                +P.y.toFixed(4),
                +L.y.toFixed(4),
                Q.v.rest ? 1 : 0,
                Q.v.onGround,
                Q.v.body.isSleeping() ? 1 : 0,
                Q.v.body.gravityScale(),
                Q.v.body.mass(),
              ].join(),
            );
          try {
            f(d);
          } catch (e) {
            Q.err = e.stack;
          }
        };
      }, kind);
      for (let i = 0; i < 3; i++) {
        await wait(0.4);
        console.log(
          JSON.stringify(
            await ev(() => {
              const v = Q.v,
                g = __game;
              return [Q.n, Q.err, v.body.translation(), v.body.linvel(), v.ctl, g.paused, g.time, g.physics.alpha, v.onGround, v.kin, v.body.bodyType()];
            }),
          ),
        );
      }
      console.log((await ev(() => Q.tr)).join(' | '));
    },
    async exit() {
      console.log(
        JSON.stringify(
          await ev(async (kind) => {
            const g = __game,
              s = Q.straight(100, ['primary']),
              x = s.x + Math.sin(s.yaw) * 20,
              z = s.z + Math.cos(s.yaw) * 20;
            const r = [],
              nap = () => new Promise((f) => setTimeout(f, 400));
            const side = (k) => {
              const c = Math.cos(s.yaw),
                n = Math.sin(s.yaw);
              return g.physics.staticBox(x + c * k, g.world.heightAt(x, z) + 1, z - n * k, 0.1, 2, 6, s.yaw);
            };
            const go = async (n) => {
              Q.v = Q.car(kind, x, z, s.yaw);
              await nap();
              g.vehicles.exit();
              const d = g.player.position.clone().sub(Q.v.position);
              r.push([n, 'left', +d.dot(Q.v.left).toFixed(2), 'fwd', +d.dot(Q.v.fwd).toFixed(2), 'up', +d.y.toFixed(2)]);
              Q.v.remove();
              await nap();
            };
            await go('free');
            side(1.2);
            await go('wall left');
            side(-1.2);
            await go('walls both');
            return r;
          }, kind),
        ),
      );
    },
    async flee() {
      const chase = +opt('--gap', 45),
        from = +opt('--from', 0);
      await ev((t) => {
        Q.trace = t;
      }, process.argv.includes('--trace'));
      await ev(
        ([chase, from]) => {
          const g = __game;
          const W = [
            [-1008, -576],
            [663, -473],
            [-46, -201],
            [1274, -123],
            [107, 71],
            [502, 199],
            [736, 745],
          ];
          const V = (a) => new THREE.Vector3(a[0], 0, a[1]);
          const order = [W[0], [-346, -672], [626, -615], W[1], [604, -270], [242, -230], [86, -216], [107, 71], [502, 199], [736, 745]];
          let pts = [];
          for (let i = 0; i < order.length - 1; i++) pts = pts.concat(g.vehicles.route(V(order[i]), V(order[i + 1])));
          let len = 0;
          for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          if (from) {
            let a = 0,
              i = 1;
            for (; i < pts.length - 9 && a < from; i++) a += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
            pts = pts.slice(i);
          }
          Q.f = g.vehicles.spawn('hilux', {
            x: pts[0][0],
            z: pts[0][1],
            yaw: Math.atan2(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]),
            id: 'flee',
            story: true,
          });
          Q.f.setAi({ mode: 'flee', points: pts });
          g.on('vehicle:crash', (e) =>
            (Q.log.hits ??= []).push([
              e.v === Q.f ? 'thief' : e.v.kind,
              +e.power.toFixed(1),
              ...e.pos.toArray().map((n) => +n.toFixed(1)),
              +e.v.speed.toFixed(1),
              +Q.f.brain.s.toFixed(0),
              +Q.f.brain.lat.toFixed(1),
            ]),
          );
          const L = (Q.log = {
            route: Math.round(len),
            path: Math.round(Q.f.brain.path.len),
            max: 0,
            gapMax: 0,
            gapMin: 1e9,
            low: 0,
            t: 0,
            vs: 0,
            stop: 0,
            fly: 0,
          });
          Q.watch = Q.f;
          Q.cam = [0, 3, -9];
          let s = 0;
          const o = [0, 0, 0, 0, 0, 0];
          const far = (opt) => opt;
          void far;
          Q.on = (dt) => {
            const f = Q.f,
              b = f.brain;
            if (!b || L.done) return;
            if (b.done || b.s > b.path.len - 6) {
              L.done = true;
              return;
            }
            L.t += dt;
            s = Math.max(0, b.s - chase);
            b.path.at(s, o);
            g.player.position.set(o[0], g.world.heightAt(o[0], o[1]), o[1]);
            const gap = Math.hypot(f.position.x - o[0], f.position.z - o[1]);
            L.gapMax = Math.max(L.gapMax, gap);
            L.max = Math.max(L.max, f.speed);
            L.s = Math.round(b.s);
            if (L.t > 3 && f.speed < 1) L.stop += dt;
            if ((L.tr ??= 0) < g.time) {
              L.tr = g.time + 0.5;
              if (Q.trace)
                (L.track ??= []).push(
                  [
                    Math.round(b.s),
                    +f.position.x.toFixed(1),
                    +f.position.z.toFixed(1),
                    +f.speed.toFixed(1),
                    +o[4].toFixed(1),
                    +b.lat.toFixed(1),
                    +f.up.y.toFixed(2),
                    f.kin ? 'k' : 'd',
                  ].join(' '),
                );
            }
            const h = f.position.y - Math.max(g.world.heightAt(f.position.x, f.position.z), b.x.roads.deck(f.position.x, f.position.z) ?? -99);
            L.low = Math.min(L.low, h);
            L.fly = Math.max(L.fly, h);
            if (h < -0.8) (L.bad ??= []).push([Math.round(f.position.x), Math.round(f.position.z), +h.toFixed(1)]);
            L.lat = Math.max(L.lat ?? 0, Math.abs(b.lat));
            L.kin = (L.kin ?? 0) + (f.kin ? dt : 0);
          };
        },
        [chase, from],
      );
      const T = +opt('--secs', 50);
      for (let i = 0; i < T / 10; i++) {
        await wait(10);
        await shot(String(i));
        const l = await ev(() => ({ ...Q.log, x: Math.round(Q.f.position.x), z: Math.round(Q.f.position.z), v: +Q.f.speed.toFixed(1), hp: Q.f.health }));
        if (l.bad) l.bad = l.bad.slice(0, 4);
        console.log(JSON.stringify(l));
        if (l.done) break;
      }
    },
    async chase() {
      // player pickup driven by a simple pursuit through real keys, behind the fleeing Hilux
      await ev((kind) => {
        const g = __game;
        const V = (a) => new THREE.Vector3(a[0], 0, a[1]);
        const pts = g.vehicles.route(V([-1008, -576]), V([663, -473]));
        const y = Math.atan2(pts[4][0] - pts[0][0], pts[4][1] - pts[0][1]);
        Q.f = g.vehicles.spawn('hilux', { x: pts[5][0], z: pts[5][1], yaw: y, id: 'flee', story: true });
        Q.v = Q.car(kind, pts[1][0], pts[1][1], y);
        Q.f.setAi({ mode: 'flee', points: pts.slice(5) });
        g.on('vehicle:hit', () => (Q.log.rams = (Q.log.rams ?? 0) + 1));
        const L = (Q.log = { gapMax: 0, gapMin: 1e9, t: 0, top: 0 });
        let s = 0;
        const o = [0, 0, 0, 0, 0, 0],
          pr = [0, 0];
        Q.on = (dt) => {
          const f = Q.f,
            v = Q.v,
            b = f.brain;
          L.t += dt;
          const gap = f.position.distanceTo(v.position);
          if (L.t > 2) L.gapMin = Math.min(L.gapMin, gap);
          L.gapMax = Math.max(L.gapMax, gap);
          L.top = Math.max(L.top, v.speed);
          L.gap = gap;
          L.fv = f.speed;
          L.v = v.speed;
          L.fhp = f.health;
          L.hp = v.health;
          if (!b?.path) return;
          s = b.path.project(v.position.x, v.position.z, s, 60, pr);
          b.path.at(Math.min(b.path.len, s + 5 + v.speed * 0.45), o);
          const e = Math.sin(Math.atan2(o[0] - v.position.x, o[1] - v.position.z) - v.yaw);
          b.path.at(Math.min(b.path.len, s + v.speed * 0.8), o);
          const vt = o[4] * 1.12;
          Q.keys(...(v.speed > vt + 2 ? ['KeyS'] : v.speed > vt ? [] : ['KeyW']), ...(e > 0.05 ? ['KeyA'] : e < -0.05 ? ['KeyD'] : []));
        };
        Q.cam = [0, 2.6, -7];
      }, kind);
      for (let i = 0; i < 5; i++) {
        await wait(10);
        await shot(String(i));
        console.log(JSON.stringify(await ev(() => Object.fromEntries(Object.entries(Q.log).map(([k, v]) => [k, +v.toFixed(1)])))));
      }
    },
    async traffic() {
      await ev(() => {
        const g = __game;
        g.player.teleport(420, -262);
        const L = (Q.log = { t: 0, fell: 0, minN: 99, maxN: 0, dist: 0, worst: 0, crashes: 0 });
        const last = new Map(),
          still = new Map();
        g.on('vehicle:crash', (e) => {
          L.crashes++;
          (L.where ??= []).push([e.v.kind, +e.power.toFixed(1), Math.round(e.pos.x), Math.round(e.pos.z)]);
        });
        g.camera.position.set(420, g.world.heightAt(420, -262) + 14, -240);
        g.camera.lookAt(520, g.world.heightAt(520, -270), -270);
        Q.on = (dt) => {
          L.t += dt;
          const T = g.vehicles.list.filter((c) => c.traffic);
          if (L.t > 2) {
            L.minN = Math.min(L.minN, T.length);
            L.maxN = Math.max(L.maxN, T.length);
          }
          for (const c of T) {
            const p = last.get(c);
            if (p) {
              const d = Math.hypot(p[0] - c.position.x, p[1] - c.position.z);
              if (d < 20) L.dist += d;
              const s = Math.abs(c.speed) < 0.3 ? (still.get(c) ?? 0) + dt : 0;
              still.set(c, s);
              if (s > L.worst) {
                L.worst = s;
                L.who = [c.kind, Math.round(c.position.x), Math.round(c.position.z), c.kin];
              }
            }
            last.set(c, [c.position.x, c.position.z]);
            const h = c.position.y - g.world.heightAt(c.position.x, c.position.z);
            if (h < -1) L.fell++;
          }
          L.dyn = T.filter((c) => !c.kin).length;
          L.parked = g.vehicles.list.filter((c) => c.parked).length;
          L.now = T.filter((c) => Math.abs(c.speed) < 0.3).length;
        };
      });
      for (let i = 0; i < +opt('--n', 4); i++) {
        await wait(15);
        await shot(String(i));
        console.log(
          JSON.stringify(
            await ev(() => ({
              ...Q.log,
              where: Q.log.where?.slice(-6),
              t: +Q.log.t.toFixed(1),
              meanSpeed: +(Q.log.dist / Q.log.t / Math.max(1, Q.log.maxN)).toFixed(1),
              fps: Math.round(__game.engine.fps),
              calls: __game.engine.renderer.info.render.calls,
              tris: __game.engine.renderer.info.render.triangles,
            })),
          ),
        );
      }
    },
    async flow() {
      // five minutes in numbers at the bazaar and at the busiest roundabout: --n minutes each, --at ring, --town with houses and people
      for (const place of opt('--at', 'bazaar,ring').split(',')) {
        console.log(
          place,
          JSON.stringify(
            await ev((place) => {
              const g = __game,
                x = g.vehicles.ctx,
                R = x.roads.rings;
              let P = [420, -262];
              if (place === 'ring') {
                const s = [...R].map((r) => [r, x.roads.samples.filter((q) => Math.hypot(q.x - r.x, q.z - r.z) < 120).length]).sort((a, b) => b[1] - a[1])[0];
                if (!s) return 'no roundabout';
                P = [s[0].x, s[0].z];
              }
              for (const v of [...g.vehicles.list]) if (v.traffic) v.remove();
              g.player.teleport(P[0], P[1] + (place === 'ring' ? 22 : 0));
              const cam = () => {
                g.camera.position.set(P[0], g.world.heightAt(P[0], P[1]) + 14, P[1] + 34);
                g.camera.lookAt(P[0] + 8, g.world.heightAt(P[0], P[1]), P[1]);
              };
              cam();
              const L = (Q.log = {
                  t: 0,
                  km: 0,
                  minN: 99,
                  maxN: 0,
                  stuck: 0,
                  longest: 0,
                  overlaps: 0,
                  hits: 0,
                  popIn: 0,
                  popOut: 0,
                  halts: 0,
                  passed: 0,
                  looks: {},
                }),
                last = new Map(),
                still = new Map(),
                over = new Map();
              Q.hits ??=
                (g.on('vehicle:crash', (e) => {
                  if (e.v.traffic) Q.log.hits++;
                }),
                1);
              const T3 = THREE,
                fr = new T3.Frustum(),
                M = new T3.Matrix4(),
                sp = new T3.Sphere(new T3.Vector3(), 1.5),
                dv = new T3.Vector3();
              const seen = (p) => {
                const c = g.camera.position,
                  d = c.distanceTo(p);
                if (d > 330) return false;
                sp.center.copy(p);
                sp.center.y += 1;
                if (!fr.intersectsSphere(sp)) return false;
                dv.copy(sp.center).sub(c).normalize();
                const h = g.physics.raycast(c, dv, d - 4);
                return !h;
              };
              Q.on = (dt) => {
                cam();
                g.camera.updateMatrixWorld();
                fr.setFromProjectionMatrix(M.multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse));
                L.t += dt;
                const T = g.vehicles.list.filter((c) => c.traffic),
                  now = new Set(T);
                if (L.t > 3) {
                  L.minN = Math.min(L.minN, T.length);
                  L.maxN = Math.max(L.maxN, T.length);
                }
                for (const c of T) {
                  const p = last.get(c);
                  if (!p) {
                    last.set(c, c.position.clone());
                    L.looks[c.look] = (L.looks[c.look] ?? 0) + 1;
                    if (L.t > 3 && seen(c.position)) {
                      L.popIn++;
                      (L.where ??= []).push(['in', c.look, Math.round(c.position.x), Math.round(c.position.z)]);
                    }
                    continue;
                  }
                  const d = p.distanceTo(c.position);
                  if (d < 20) L.km += d / 1000;
                  p.copy(c.position);
                  const b = c.brain,
                    s = Math.abs(c.speed) < 0.3 && !b?.halt ? (still.get(c) ?? 0) + dt : 0;
                  if (s > 30 && (still.get(c) ?? 0) <= 30) {
                    L.stuck++;
                    (L.where ??= []).push([
                      'stuck',
                      c.look,
                      Math.round(p.x),
                      Math.round(p.z),
                      c.kin,
                      b?.blocker?.look ?? b?.blocker?.name ?? typeof b?.blocker,
                    ]);
                  }
                  still.set(c, s);
                  L.longest = Math.max(L.longest, s);
                  if (b?.halt === 2 && c.h2 !== b.haltS) {
                    c.h2 = b.haltS;
                    L.halts++;
                  }
                  if (b?.dodge < -1.2 && !c.ps) {
                    c.ps = 1;
                    L.passed++;
                  } else if (b && b.dodge > -0.3) c.ps = 0;
                }
                for (const [c, p] of last)
                  if (!now.has(c)) {
                    last.delete(c);
                    if (seen(p) && L.t > 3) {
                      L.popOut++;
                      (L.where ??= []).push(['out', c.look, Math.round(p.x), Math.round(p.z)]);
                    }
                  }
                const all = g.vehicles.list;
                for (let i = 0; i < all.length; i++)
                  for (let j = i + 1; j < all.length; j++) {
                    const a = all[i],
                      b = all[j];
                    if (!a.traffic && !b.traffic) continue;
                    const dx = b.position.x - a.position.x,
                      dz = b.position.z - a.position.z;
                    if (dx * dx + dz * dz > 49) continue;
                    const hit = (A, B, x, z) => {
                      for (const f of [-0.8, 0, 0.8])
                        for (const s of [-0.7, 0.7]) {
                          const px = x + B.fwd.x * f * B.model.hl + B.left.x * s * B.model.hw,
                            pz = z + B.fwd.z * f * B.model.hl + B.left.z * s * B.model.hw;
                          if (Math.abs(px * A.fwd.x + pz * A.fwd.z) < A.model.hl * 0.85 && Math.abs(px * A.left.x + pz * A.left.z) < A.model.hw * 0.8)
                            return true;
                        }
                      return false;
                    };
                    const k = a.id + b.id;
                    if (hit(a, b, dx, dz) || hit(b, a, -dx, -dz)) {
                      if (!over.get(k)) {
                        over.set(k, 1);
                        L.overlaps++;
                        (L.where ??= []).push(['overlap', a.look, b.look, Math.round(a.position.x), Math.round(a.position.z), a.kin, b.kin]);
                      }
                    } else over.delete(k);
                  }
              };
              return P.map(Math.round);
            }, place),
          ),
        );
        const n = +opt('--n', 5) * 60;
        for (let i = 0; i < n / 30; i++) {
          await wait(30);
          if (i % 3 === 1) await shot(place + i);
        }
        console.log(
          place,
          JSON.stringify(
            await ev(() => ({
              ...Q.log,
              t: Math.round(Q.log.t),
              km: +Q.log.km.toFixed(1),
              where: Q.log.where?.slice(0, 14),
              fps: Math.round(__game.engine.fps),
            })),
          ),
        );
      }
    },
    async full() {
      const st = () =>
        ev(() => {
          const g = __game,
            v = Q.v,
            r = g.engine.renderer.info.render;
          return {
            state: g.player.state,
            inCar: g.player.vehicle === v,
            v: +v.speed.toFixed(1),
            up: +v.up.y.toFixed(2),
            hp: Math.round(v.health),
            x: Math.round(v.position.x),
            z: Math.round(v.position.z),
            above: +(v.position.y - g.world.heightAt(v.position.x, v.position.z)).toFixed(2),
            label: g.interact.current?.label ?? null,
            dbg: [v.gone && 'GONE', v.kin && 'kin', v.rest && 'rest', v.fresh && 'fresh', v.driver, v.parked && 'parked', v.traffic && 'traffic', v.touched]
              .filter(Boolean)
              .join(' '),
            lin: v.gone ? null : Object.values(v.body.linvel()).map((n) => +n.toFixed(2)),
            me: [Math.round(g.player.position.x), Math.round(g.player.position.z)],
            t: +g.time.toFixed(1),
            log: Q.enter,
            cars: g.vehicles.list.length,
            calls: r.calls,
            tris: r.triangles,
            fps: Math.round(g.engine.fps),
          };
        });
      const tap = async (k) => {
        await ev((k) => __game.input.sim(k, true), k);
        await wait(0.12);
        await ev((k) => __game.input.sim(k, false), k);
      };
      await wait(3);
      await ev((kind) => {
        const g = __game,
          n = g.world.nearestRoad(150, -222, 60, 6),
          p = n.road.p,
          k = Math.min(n.k, p.length - 6),
          yaw = Math.atan2(p[k + 3] - p[k], p[k + 5] - p[k + 2]);
        const r = g.vehicles.route({ x: p[k], z: p[k + 2] }, { x: 604, z: -270 });
        void yaw;
        const v = (Q.v = g.vehicles.spawn(kind, { x: p[k], z: p[k + 2], yaw: Math.atan2(r[2][0] - r[0][0], r[2][1] - r[0][1]) }));
        const a = v.yaw + Math.PI / 2;
        g.player.teleport(v.position.x + Math.sin(a) * 1.8, v.position.z + Math.cos(a) * 1.8, a + Math.PI);
      }, kind);
      await ev(() => {
        Q.enter = [];
        const g = __game;
        for (const k of ['vehicle:enter', 'vehicle:exit']) g.on(k, (e) => Q.enter.push(k.slice(8) + (e.v === Q.v ? ' own ' : ' other ') + g.time.toFixed(2)));
      });
      await wait(2);
      await shot('beside');
      console.log('beside', JSON.stringify(await st()));
      await tap('KeyF');
      await wait(2.2);
      await shot('seated');
      console.log('seated', JSON.stringify(await st()));
      await ev(() => {
        const g = __game,
          r = g.vehicles.route(g.player.position, { x: 604, y: 0, z: -270 });
        let i = 1;
        g.on('vehicle:crash', (e) => {
          if (e.v === Q.v) (Q.log.crash ??= []).push(+e.power.toFixed(1));
        });
        const id = setInterval(() => {
          const v = Q.v,
            p = v.position;
          while (i < r.length - 1 && Math.hypot(r[i][0] - p.x, r[i][1] - p.z) < 9) i++;
          const e = Math.sin(Math.atan2(r[i][0] - p.x, r[i][1] - p.z) - v.yaw);
          if (Q.stop) {
            clearInterval(id);
            Q.keys('KeyS');
            setTimeout(() => Q.keys(), 1800);
            return;
          }
          Q.keys(...(v.speed < 11 ? ['KeyW'] : []), ...(e > 0.06 ? ['KeyA'] : e < -0.06 ? ['KeyD'] : []));
        }, 30);
      });
      for (let i = 0; i < 4; i++) {
        await wait(5);
        await shot('drive' + i);
        console.log('drive', JSON.stringify(await st()));
      }
      await ev(() => {
        Q.stop = true;
      });
      await wait(3);
      await tap('KeyF');
      await wait(2);
      await shot('out');
      console.log('out', JSON.stringify(await st()), JSON.stringify(await ev(() => Q.log)));
    },
    async lods() {
      // same car near, at LOD1 and at LOD2, zoomed to the same size, plus a dented one
      for (const k of opt('--kind') ? [kind] : ['taxi', 'hilux', 'truck', 'motorbike', 'zarang', 'van'])
        for (const [n, d] of [
          ['near', 8],
          ['lod1', 40],
          ['lod2', 90],
        ]) {
          await ev(
            ([k, d]) => {
              const g = __game;
              if (Q.kind !== k) {
                for (const v of [...g.vehicles.list]) v.remove();
                const s = Q.straight(100, ['primary']);
                Q.v = g.vehicles.spawn(k, { x: s.x + Math.sin(s.yaw) * 20, z: s.z + Math.cos(s.yaw) * 20, yaw: s.yaw });
                Q.kind = k;
                Q.fov ??= g.camera.fov;
                setTimeout(() => Q.v.vis.bash(new THREE.Vector3(0.5, 0.7, Q.v.model.hl), new THREE.Vector3(0, 0, -1), 0.28, 0.9), 500);
              }
              Q.watch = Q.v;
              Q.cam = [0.55 * d, 0.22 * d, 0.8 * d];
              Q.hard = true;
              Q.look = 0.8;
              g.camera.fov = (2 * Math.atan((Math.tan((Q.fov * Math.PI) / 360) * 8) / d) * 180) / Math.PI;
              g.camera.updateProjectionMatrix();
            },
            [k, d],
          );
          await wait(1.3);
          await shot(k + '_' + n);
          console.log(
            k,
            n,
            JSON.stringify(
              await ev(() => {
                let main = 0,
                  sh = 0;
                Q.v.root.traverseVisible((o) => {
                  if (o.isMesh) {
                    main += Array.isArray(o.material) ? o.material.length : 1;
                    if (o.castShadow) sh++;
                  }
                });
                return { lod: Q.v.vis.lod, main, shadow: sh };
              }),
            ),
          );
        }
    },
    async calls() {
      await p.waitForFunction('__game.started', null, { timeout: 60000 });
      await wait(6);
      for (let i = 0; i < 4; i++) {
        const q = await ev(() => {
          const g = __game,
            c = g.camera.position;
          return [g.player.position.x, g.player.position.z, c.x, c.z].map(Math.round);
        });
        console.log('player, camera', q.join(' '));
        if (i && Math.hypot(q[2] - 20, q[3] + 206) < 12) break;
        await ev(() => __game.player.teleport(20, -206));
        await wait(8);
      }
      for (let k = 0; k < 3; k++) {
        await wait(15);
        console.log(
          JSON.stringify(
            await ev(async () => {
              const g = __game;
              const nap = (t) => new Promise((f) => setTimeout(f, t));
              const read = async () => {
                const a = [];
                for (let i = 0; i < 12; i++) {
                  await nap(60);
                  a.push([g.engine.renderer.info.render.calls, g.engine.renderer.info.render.triangles]);
                }
                return a.sort((x, y) => x[0] - y[0])[6];
              };
              const list = g.vehicles.list;
              const count = { cars: list.length, main: 0, shadow: 0, byLod: [0, 0, 0] };
              for (const c of list) {
                if (!c.root.visible) continue;
                count.byLod[c.vis.lod]++;
                c.root.traverseVisible((o) => {
                  if (o.isMesh) {
                    count.main += Array.isArray(o.material) ? o.material.length : 1;
                    if (o.castShadow) count.shadow++;
                  }
                });
              }
              const on = await read();
              Q.on = () => {
                for (const c of list) c.root.visible = false;
              };
              const off = await read();
              Q.on = null;
              const on2 = await read();
              return {
                on,
                off,
                on2,
                count,
                near: list
                  .map((c) => Math.round(c.camD))
                  .sort((a, b) => a - b)
                  .slice(0, 8),
                fps: Math.round(g.engine.fps),
              };
            }),
          ),
        );
      }
      await shot('bazaar');
    },
    async park() {
      console.log(
        JSON.stringify(
          await ev(async (kind) => {
            const g = __game,
              W = g.world,
              out = [];
            const nap = async (t) => {
              const e = g.time + t;
              while (g.time < e) await new Promise((f) => setTimeout(f, 20));
            };
            const off = async (name, keys, x, z, yaw) => {
              Q.v?.remove();
              const v = (Q.v = Q.car(kind, x, z, yaw));
              await nap(1.2);
              const p0 = v.position.clone();
              g.vehicles.exit();
              await nap(4);
              const slid = v.position.distanceTo(p0),
                foot = g.player.state;
              g.vehicles.enter(v);
              const p1 = v.position.clone();
              await nap(0.3);
              Q.keys(...keys);
              await nap(2.5);
              Q.keys();
              const d = v.position.clone().sub(p1);
              out.push({ name, slidParked: +slid.toFixed(3), foot, moved: +d.length().toFixed(1), up: +v.up.y.toFixed(2), hp: Math.round(v.health) });
              await nap(0.2);
            };
            let best = null;
            const at = (deg) => {
              best = null;
              const want = Math.tan((deg * Math.PI) / 180);
              for (let x = -1800; x < 1800; x += 23)
                for (let z = -1700; z < 1700; z += 23) {
                  if (!['dirt', 'gravel', 'asphalt'].includes(W.surfaceAt(x, z)) || W.wetAt(x, z) > 0.1) continue;
                  const h = (a, b) => W.heightAt(x + a, z + b),
                    gx = (h(8, 0) - h(-8, 0)) / 16,
                    gz = (h(0, 8) - h(0, -8)) / 16,
                    s = Math.hypot(gx, gz);
                  let e = Math.abs(s - want);
                  for (const [a, b] of [
                    [8, 0],
                    [-8, 0],
                    [0, 8],
                    [0, -8],
                    [6, 6],
                    [-6, -6],
                  ])
                    e += Math.abs(h(a, b) - h(0, 0) - gx * a - gz * b) * 0.15;
                  if (!best || e < best.e) best = { e, x, z, yaw: Math.atan2(gx, gz), deg: (Math.atan(s) * 180) / Math.PI };
                }
              return best;
            };
            for (const deg of [12, 20]) {
              const s = at(deg),
                n = ` ${s.deg.toFixed(0)} deg`;
              await off('uphill' + n, ['KeyW'], s.x, s.z, s.yaw);
              await off('downhill, reverse up' + n, ['KeyS'], s.x, s.z, s.yaw + Math.PI);
              await off('across' + n, ['KeyW'], s.x, s.z, s.yaw + Math.PI / 2);
            }
            const s = Q.straight(100, ['primary']),
              x = s.x + Math.sin(s.yaw) * 30,
              z = s.z + Math.cos(s.yaw) * 30,
              m = g.vehicles.list.find((c) => c.kind === kind)?.model ?? Q.v.model,
              c = Math.cos(s.yaw),
              n = Math.sin(s.yaw),
              box = (side, fwd, hx, hz) => g.physics.staticBox(x + c * side + n * fwd, W.heightAt(x, z) + 1, z - n * side + c * fwd, hx, 2, hz, s.yaw);
            box(m.hw + 0.12, 0, 0.1, 5);
            await off('wall along the left side, forward', ['KeyW'], x, z, s.yaw);
            await off('same, reverse', ['KeyS'], x, z, s.yaw);
            await off('same, steering away', ['KeyW', 'KeyD'], x, z, s.yaw);
            box(0, m.hl + 0.12, 3, 0.1);
            await off('nose to wall too, reverse', ['KeyS'], x, z, s.yaw);
            return out;
          }, kind),
          null,
          1,
        ),
      );
    },
    async police() {
      await ev((kind) => {
        const g = __game,
          n = g.world.nearestRoad(420, -262, 60, 6),
          p = n.road.p,
          k = Math.min(n.k, p.length - 6);
        Q.v = Q.car(kind, p[k], p[k + 2], Math.atan2(p[k + 3] - p[k], p[k + 5] - p[k + 2]));
        Q.ev = [];
        g.on('wanted', (e) => Q.ev.push('wanted ' + e.level));
        g.on('busted', () => Q.ev.push('busted'));
        g.emit('crime', { kind: 'test', heat: 2.2 });
        Q.on = () => {
          Q.near = Math.min(...g.vehicles.list.filter((c) => c.police).map((c) => c.position.distanceTo(Q.v.position)), 999);
        };
      }, kind);
      for (let i = 0; i < 5; i++) {
        await wait(8);
        await shot(String(i));
        console.log(
          JSON.stringify(
            await ev(() => ({
              ev: Q.ev,
              near: Math.round(Q.near),
              wanted: __game.vehicles.wanted,
              units: __game.vehicles.list.filter((c) => c.police).length,
              state: __game.player.state,
            })),
          ),
        );
      }
    },
  };
  await S[scen]();
} catch (e) {
  console.log('FAILED', e.message);
} finally {
  for (const [t, n] of [...seen].filter(([t]) => !/texture missing|Failed to load res/.test(t)).slice(0, 14)) console.log(n > 1 ? `(${n}x)` : '', t);
  setTimeout(() => process.exit(0), 3000);
  await b.close();
  process.exit(0);
}
