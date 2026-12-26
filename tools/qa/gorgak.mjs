// Gorgak in the real game: does he follow, warn, scout, track, lure, pull down, run off and come back? BLIND=1 FAST=4 node tools/qa/gorgak.mjs <outdir> [walk,cars,turns,town,rest,warn,scout,track,lure,seize,hurt,pat,feed,chase,veil,room,units]
// Rules are checked at full speed without drawing; the pictures are whole screens, drawn one at a time. His pace and his feel can only be judged on a real computer.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/gorgak', want = 'walk,cars,turns,town,rest,warn,scout,track,lure,seize,hurt,pat,feed,chase,veil,room,units'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(),
  log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
const srv = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  cacheDir: 'node_modules/.vite-gorgak' /* its own, or it spoils that of a server beside it */,
  logLevel: 'error',
  server: { port: 5390 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => log('PAGEERROR', (e.stack ?? e.message).slice(0, 500)));
  p.on('console', (m) => {
    if (m.type() === 'error') log('ERROR', m.text().slice(0, 300));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=${process.env.HOUR ?? 16.2}&quality=${process.env.QUALITY ?? 'high'}`, { timeout: 90000 });
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  log('ready');
  /** A whole screen. Far off the hero looks at him; `side`: from this many metres beside him, `up` above the ground. */
  const pic = async (n, side = 0, up = 1.1, ahead = 0.8) => {
    await p.evaluate(
      async ([side, up, ahead]) => {
        const g = __game,
          P = g.player,
          w = T.w.body,
          q = w.position,
          d = T.D(q, P.position);
        if (side)
          void P.camera.cinematic(
            [
              {
                from: [q.x + Math.cos(w.yaw) * side + Math.sin(w.yaw) * ahead, q.y + up, q.z - Math.sin(w.yaw) * side + Math.cos(w.yaw) * ahead],
                look: [q.x + Math.sin(w.yaw) * 0.4, q.y + 0.55, q.z + Math.cos(w.yaw) * 0.4],
                fov: 42,
                dur: 1,
              },
            ],
            { hold: true },
          );
        else if (d > 3) {
          P.camera.yaw = Math.atan2(q.x - P.position.x, q.z - P.position.z) + 0.16;
          await new Promise((f) => setTimeout(f, 200));
        }
        await window.__look?.();
        window.__was = window.__speed;
        window.__speed = 0; /* the game stands still for the picture */
      },
      [side, up, ahead],
    );
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, timeout: 90000 }).catch((e) => log('no picture', n, e.message.slice(0, 60)));
    await p.evaluate((side) => {
      window.__speed = window.__was;
      if (side) __game.player.camera.release();
    }, side);
  };
  await p.evaluate(async () => {
    const g = window.__game,
      { Gorgak } = await import('/src/game/team/wolf.ts'),
      { Wolf, wolfFile } = await import('/src/world/animals/wolf.ts'),
      file = await wolfFile(g),
      P = g.player,
      D = (a, c) => Math.hypot(a.x - c.x, a.z - c.z);
    g.npcs.setAmbient(0);
    g.vehicles.setTraffic(0);
    g.on('player:dead', () => console.error('the hero died'));
    let run = null;
    const each = (f) => {
      run = f;
    };
    const T = { ev: [], foes: [] };
    window.T = T;
    const up = g.npcs,
      old = g.sky.update.bind(g.sky);
    /* once in each game frame */ g.sky.update = (dt) => {
      T.w?.update(dt);
      run?.(dt);
      old(dt);
    };
    Object.assign(T, {
      D,
      start(x, z, yaw, o = {}) {
        T.w?.remove();
        for (const f of T.foes) f.remove();
        T.foes = [];
        T.ev = [];
        g.input.sim('KeyW', false);
        g.input.sim('ShiftLeft', false);
        if (P.crouching) P.crouching = false;
        P.teleport(x, z, yaw);
        P.camera.yaw = yaw;
        P.camera.pitch = -0.12;
        T.w = new Gorgak(
          g,
          new Wolf(file),
          { x: x + 1.5 * Math.cos(yaw), z: z - 1.5 * Math.sin(yaw), yaw },
          {
            foes: () => T.foes,
            onSpot: (f) => T.ev.push(['spot', T.foes.indexOf(f)]),
            onNoise: (q, r) => T.ev.push(['noise', r]),
            onAway: () => T.ev.push(['away']),
            onBack: () => T.ev.push(['back']),
            ...o,
          },
        );
        return T.w;
      },
      foe(x, z, yaw = 0) {
        const f = up.spawn({ model: 'looter_a', x, z, yaw, story: true, id: 'foe' + T.foes.length, health: 100 });
        T.foes.push(f);
        return f;
      },
      /** walks along points with the keys; resolves at the end with what was measured */ walk(l, how = 'walk') {
        let k = 0,
          far = 0,
          sum = 0,
          n = 0,
          inside = 0,
          stuck = 0;
        const nav = up.nav;
        g.input.sim('ShiftLeft', how === 'run');
        return new Promise((ok) => {
          const t = g.time;
          each(() => {
            const p = P.position;
            if (k < l.length && D(p, { x: l[k][0], z: l[k][1] }) < 1.6) k++;
            if (k >= l.length || g.time - t > 120) {
              g.input.sim('KeyW', false);
              g.input.sim('ShiftLeft', false);
              run = null;
              ok({
                done: k >= l.length,
                secs: +(g.time - t).toFixed(1),
                far: +far.toFixed(1),
                mean: +(sum / n).toFixed(1),
                inWall: inside,
                frames: n,
                end: +D(T.w.position, p).toFixed(1),
              });
              return;
            }
            const w = Math.atan2(l[k][0] - p.x, l[k][1] - p.z),
              e = Math.atan2(Math.sin(w - P.camera.yaw), Math.cos(w - P.camera.yaw));
            P.camera.yaw += e * 0.1;
            g.input.sim('KeyW', true);
            const d = D(T.w.position, p);
            far = Math.max(far, d);
            sum += d;
            n++;
            if (nav.solid(T.w.position.x, T.w.position.z, T.w.position.y)) inside++;
          });
        });
      },
      wait: (s, f) =>
        new Promise((ok) => {
          const t = g.time;
          each(() => {
            if (f?.() || g.time - t > s) {
              run = null;
              ok(+(g.time - t).toFixed(1));
            }
          });
        }),
      info() {
        const w = T.w,
          B = w.body;
        return {
          deed: w.deed,
          d: +D(B.position, P.position).toFixed(1),
          v: +B.speed.toFixed(1),
          rest: B.rest,
          alert: +B.alert.toFixed(1),
          gone: w.gone,
          dy: +(B.position.y - g.world.floorAt(B.position.x, B.position.z, B.position.y + 0.6)).toFixed(2),
        };
      },
    });
  });
  const ok = (n, v, d) => {
      if (!v) bad++;
      log(v ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? ''));
    },
    ev = (f, a) => p.evaluate(f, a),
    info = () => ev(() => T.info());
  const ROAD = [
      [-30, -203],
      [0, -206],
      [30, -209],
      [61, -213],
      [76, -214],
    ],
    J = {
      async walk() {
        await ev(() => T.start(-49, -203.5, 1.7));
        await ev(() => T.wait(1));
        await pic('walk0');
        const r = ev((l) => T.walk(l), ROAD);
        for (let i = 1; i < 4; i++) {
          await ev(
            () =>
              new Promise((f) => {
                const t = __game.time;
                const q = setInterval(() => {
                  if (__game.time - t > 4) {
                    clearInterval(q);
                    f();
                  }
                }, 15);
              }),
          );
          await pic('walk' + i, i === 2 ? 2.6 : i === 3 ? -2.4 : 0);
        }
        const m = await r;
        ok('walks with him', m.done && m.mean < 5 && m.far < 14 && m.inWall / m.frames < 0.02, m);
        const q = await ev((l) => T.walk(l, 'run'), [...ROAD].reverse());
        ok('runs with him', q.done && q.far < 10 && q.mean < 4, q);
        await pic('run');
      },
      /** cars stand along his way, close beside Jan: he walks into none of them and moves none */ async cars() {
        await ev(() => {
          T.start(-49, -203.5, 1.7);
          const k = __game.vehicles;
          T.cs = [
            ['corolla', -28, -201.2, 1.7],
            ['truck', -10, -207.2, 1.7],
            ['motorbike', 4, -204.3, 0.2],
            ['hilux', 20, -205.8, 1.7],
            ['van', 45, -213.4, 1.7],
          ].map(([n, x, z, yaw]) => k.spawn(n, { x, z, yaw, story: true }));
          T.deep = 0;
        });
        await ev(() => T.wait(1.5));
        await ev(() => {
          T.at0 = T.cs.map((c) => c.position.clone());
          T.near = T.cs.map(() => 99);
          const u = T.w.update.bind(T.w);
          T.w.update = (dt) => {
            u(dt);
            const p = T.w.position;
            T.cs.forEach((c, i) => {
              const dx = p.x - c.position.x,
                dz = p.z - c.position.z,
                f = Math.abs(dx * c.fwd.x + dz * c.fwd.z) - c.model.hl,
                l = Math.abs(dx * c.left.x + dz * c.left.z) - c.model.hw,
                m = Math.max(f, l);
              T.near[i] = Math.min(T.near[i], m);
            });
          };
        });
        const m = [await ev((l) => T.walk(l), ROAD), await ev((l) => T.walk(l, 'run'), [...ROAD].reverse())],
          q = await ev(() => {
            const r = { closest: T.near.map((v) => +v.toFixed(2)), moved: T.cs.map((c, i) => +c.position.distanceTo(T.at0[i]).toFixed(3)) };
            T.cs.forEach((c) => c.remove());
            return r;
          });
        ok('walks round cars and moves none', m.every((v) => v.done) && q.moved.every((v) => v < 0.03) && q.closest.every((v) => v > -0.1), [q, m]);
      },
      /** the hero runs to and fro through the lanes, with sharp turns */ async turns() {
        await ev(() => T.start(0, -206, 1.6));
        const q = await ev(
          (l) => T.walk(l, 'run'),
          [
            [30, -209],
            [0, -206],
            [61, -213],
            [76, -214],
            [61, -213],
            [90, -214.5],
            [94.3, -222.3],
            [103, -222.3],
            [94.3, -222.3],
            [90, -214.5],
            [76, -214],
            [90, -214.5],
            [94.3, -222.3],
            [103, -222.3],
            [116, -220],
            [130, -219.5],
            [116, -220],
            [103, -222.3],
            [94.3, -222.3],
            [90, -214.5],
            [30, -209],
          ],
        );
        ok('keeps up in sharp turns', q.done && q.far < 10 && q.mean < 4, q);
      },
      async town() {
        await ev(() => T.start(-30, -203, 1.6));
        const m = await ev(
          (l) => T.walk(l),
          [
            [0, -206],
            [30, -209],
            [61, -213],
            [76, -214],
            [90, -214.5],
            [94.3, -222.3],
            [103, -222.3],
            [116, -220],
            [130, -219.5],
          ],
        );
        ok('through the lanes', m.done && m.far < 18 && m.inWall / m.frames < 0.03, m);
        await pic('town');
      },
      async rest() {
        await ev(() => T.start(-30, -203, 1.6));
        await ev(() => T.wait(12));
        ok('sits when the hero waits', (await info()).rest === 'sit', await info());
        await pic('rest');
        await ev(() => T.wait(34));
        ok('lies down later', (await info()).rest === 'lie', await info());
        await pic('lie');
      },
      async warn() {
        await ev(() => {
          T.start(-49, -203.5, 1.7);
          T.foe(-20, -204, -1.6);
        });
        const s = await ev(() => T.wait(2, () => T.w.body.alert > 0.9)),
          a = await info(),
          e = await ev(() => T.ev);
        ok('warns of a man', e.some((q) => q[0] === 'spot') && a.alert >= 0.9 && a.v < 0.3, [s, e, a]);
        await pic('warn');
        /* the hero walks on: he stares after the man for a moment, then comes too */ const m = await ev((l) => T.walk(l), [[-40, -202]]),
          c = await ev(() => T.wait(8, () => T.D(T.w.position, __game.player.position) < 2.8));
        ok('comes on after the warning', (await info()).d <= 3, [m, c, await info()]);
      },
      async scout() {
        await ev(() => {
          T.start(-49, -203.5, 1.7);
          T.foe(20, -207, -1.6);
          T.foe(26, -209, 0);
          T.r = T.w.scout(-4, -205);
        });
        await ev(() => T.wait(4));
        await pic('scout', 4);
        const s = await ev(() => T.wait(60, () => T.w.deed === 'heel'));
        const r = await ev(() => T.r);
        ok('scouts and comes back', r && (await ev(() => T.w.known.size)) === 2, [s, r, await ev(() => T.ev), await info()]);
      },
      async track() {
        await ev(() => {
          T.start(-49, -203.5, 1.7);
          T.r = T.w.track([
            [-45, -202],
            [-30, -203],
            [0, -206],
          ]);
        });
        await ev(() => T.wait(3));
        await pic('track', 3);
        const s = await ev(() => T.wait(12));
        ok('waits for the hero', (await ev(() => T.w.deed)) === 'track' && (await info()).d < 18, [s, await info()]);
        await ev(
          (l) => T.walk(l),
          [
            [-30, -203],
            [-6, -205],
          ],
        );
        await ev(() => T.wait(15, () => T.w.deed === 'heel'));
        ok('finds the end of the trail', await ev(() => (T.w.deed === 'heel' ? T.r : false)), await info());
      },
      async lure() {
        await ev(() => {
          T.start(-49, -203.5, 1.7);
          T.foe(10, -207, -1.6);
          T.r = T.w.lure(-12, -204);
        });
        await ev(() => T.wait(30, () => T.w.body.doing === 'bark'));
        await pic('lure', 3);
        const s = await ev(() => T.wait(60, () => T.w.deed === 'heel')),
          e = await ev(() => T.ev);
        ok('lures them away', (await ev(() => (T.w.deed === 'heel' ? T.r : false))) && e.filter((q) => q[0] === 'noise').length > 3, [s, e, await info()]);
      },
      async seize() {
        await ev(() => {
          T.start(-49, -203.5, 1.7);
          T.foe(-32, -204, -1.6);
          T.r = T.w.seize(T.foes[0]);
        });
        await ev(() => T.wait(12, () => T.w.body.air !== null && T.w.body.air > 0.45));
        await pic('seize1', 3.4);
        await ev(() => T.wait(0.5));
        await pic('seize2', 3.4, 1.5);
        await ev(() => T.wait(6, () => T.w.body.doing === 'tug' && T.w.body.part > 0.3));
        await pic('seize3', -3, 1.5);
        const s = await ev(() => T.wait(12, () => T.w.deed === 'heel'));
        ok('pulls a man down', (await ev(() => T.foes[0].down)) && (await ev(() => T.r)), [s, await info()]);
      },
      async hurt() {
        await ev(() => {
          T.start(-30, -203, 1.6, { away: 14 });
          T.w.hurt(new THREE.Vector3(-20, 0, -204));
        });
        await ev(() => T.wait(1.5));
        await pic('hurt', 4);
        const a = await ev(() => T.wait(25, () => T.w.gone));
        ok('runs off out of sight', await ev(() => T.w.gone), [a, await info()]);
        const s = await ev(() => T.wait(60, () => T.w.deed === 'heel'));
        ok('comes back', (await ev(() => T.ev)).some((q) => q[0] === 'back') && (await info()).d < 4, [s, await ev(() => T.ev), await info()]);
        await pic('back');
      },
      async pat() {
        await ev(() => T.start(-30, -203, 1.6));
        await ev(() => T.wait(3));
        const l = await ev(() => __game.interact.current?.label);
        await ev(() => __game.interact.current?.run());
        const on = await ev(() => [!!T.w.pat, !!__game.player.pose, __game.player.state]);
        await ev(() => T.wait(3));
        await pic('pat', 2.4);
        await ev(() => T.wait(0.8));
        await pic('pat2', -2.4);
        await ev(() => T.wait(0.5));
        await pic('pat3', 1.6, 1.0, 1.9);
        ok('can be stroked', [l].flat()[0] === 'Stroke Gorgak' && on[0], [l, on, await info()]);
        await ev(() => T.wait(5));
      },
      /** gun in his hands: ahead on the left, further out while he aims; and as always without it. Needs the page with the new view. */ async gun() {
        await ev(async () => {
          const { next } = await import('/src/core/next.ts'),
            { link } = await import('/src/combat/view/link.ts');
          T.next = next;
          T.link = link;
          T.keep = [next.can, next.version];
          next.can = true;
          next.version = 'new';
          T.deg = () => {
            const P = __game.player,
              q = T.w.position,
              w = Math.atan2(q.x - P.position.x, q.z - P.position.z) - P.camera.yaw;
            return [Math.round(Math.atan2(Math.sin(w), Math.cos(w)) * 57.3), +T.D(q, P.position).toFixed(1)];
          };
          T.hold = (out, ads) => {
            T.link.gun.out = out;
            T.link.gun.ads = ads;
          };
          T.start(-30, -203, 1.6);
        });
        const at = (out, ads, turn = 0) =>
          ev(
            async ([out, ads, turn]) => {
              __game.player.camera.yaw += turn;
              const t = __game.time;
              await T.wait(5, () => {
                T.hold(out, ads);
                return false;
              });
              return T.deg();
            },
            [out, ads, turn],
          );
        const a = await at(true, 0),
          b = await at(true, 1),
          c = await at(true, 1, 1.2),
          d = await at(true, 0);
        await ev(() => {
          [T.next.can, T.next.version] = [true, 'old'];
        });
        const e = await at(true, 0, -1.5);
        await ev(() => {
          [T.next.can, T.next.version] = T.keep;
          T.link.gun.out = false;
          T.link.gun.ads = 0;
        });
        ok('keeps out of the line of fire', a[0] > 10 && b[0] > 25 && c[0] > 25 && d[0] > 10, {
          'gun low': a,
          aims: b,
          'aims after a turn': c,
          'low again': d,
          'switched off': e,
        });
      },
      /** ten moments of being stroked from each side, seen from beyond him and from Jan's side in turn; how far the palm is over the place on his coat where it belongs, m */ async strokes() {
        for (const side of [1, -1]) {
          await ev((k) => {
            T.start(-30, -203, 1.6);
            T.w.stop();
            const y = k > 0 ? 1.6 : 1.6 + Math.PI;
            T.w.body.put(-30 - 0.72 * Math.cos(y) * k, -203 + 0.72 * Math.sin(y) * k, y);
          }, side);
          await ev(() => T.wait(0.3));
          const l = await ev(() => {
              T.w.body.rest = 'sit';
              T.w.stroke();
              return T.w.pat?.side;
            }),
            gaps = [];
          await ev(() => T.wait(0.9));
          for (let i = 0; i < 10; i++) {
            await ev(() => T.wait(0.45));
            gaps.push(
              await ev(() => {
                const r = __game.player.rig,
                  b = T.w.body,
                  k = T.w.pat?.side,
                  v = () => new THREE.Vector3(),
                  q = r.root.localToWorld(r.palm(k > 0 ? 1 : 0, v())),
                  c = v(),
                  n = v();
                if (!k) return null;
                let best = 9,
                  out = 0;
                for (let u = 0; u <= 1; u += 0.05) {
                  b.coat(u, k, c, n);
                  const d = c.distanceTo(q);
                  if (d < best) {
                    best = d;
                    out = c.clone().sub(q).negate().dot(n);
                  }
                }
                return [+best.toFixed(3), +out.toFixed(3)];
              }),
            );
            await pic(`stroke${side > 0 ? 'A' : 'B'}${i}`, (i % 2 ? 1 : -1) * l * 1.35, 1.3, i % 2 ? 1.5 : 0.9);
          }
          log('stroked from side', l, JSON.stringify(gaps));
          await ev(() => T.wait(3));
        }
      },
      /** bread out of Jan's hand in eight moments, from the side and from his eyes, and how far the teeth are from it */ async bite() {
        for (const eyes of [0, 1]) {
          await ev(async () => {
            const { Hands } = await import('/src/game/life/hands.ts'),
              { crust } = await import('/src/game/sangar/pieces/trail.ts'),
              g = __game,
              P = g.player,
              hands = new Hands(),
              up = new THREE.Vector3(0, 1, 0);
            T.start(-30, -203, 1.6);
            await T.wait(0.5);
            const h = P.position;
            T.at = new THREE.Vector3(h.x + 0.52, h.y + 0.92, h.z - 0.02);
            T.loaf ??= crust();
            g.scene.add(T.loaf);
            g.engine.adopt(T.loaf);
            T.took = false;
            P.pose = (r, dt) => {
              hands.world(1, new THREE.Vector3(T.at.x - 0.07, T.at.y - 0.02, T.at.z), { n: up, grip: 0.25 });
              hands.apply(r, dt);
              if (!T.took) T.loaf.position.copy(T.at).x -= 0.03;
              else T.w.body.mouth(T.loaf.position);
            };
            P.lent = true;
            T.r = T.w.feed(T.at).then(() => {
              T.took = true;
            });
          });
          await ev(() => T.wait(12, () => T.w.body.doing === 'eat'));
          const gaps = [];
          for (let i = 0; i < 8; i++) {
            await ev((s) => T.wait(s), i ? 0.3 : 0.15);
            gaps.push(await ev(() => [+(T.w.body.part * 3.2).toFixed(2), +T.w.body.mouth(new THREE.Vector3()).distanceTo(T.at).toFixed(3), T.took]));
            await p.evaluate(async (eyes) => {
              const g = __game,
                h = g.player.position,
                a = T.at;
              void g.player.camera.cinematic(
                [
                  {
                    from: eyes ? [a.x - 0.42, h.y + 1.6, a.z + 0.06] : [a.x, h.y + 1.15, a.z + 1.25],
                    look: [a.x + (eyes ? 0.12 : 0), a.y - 0.06, a.z],
                    fov: eyes ? 60 : 45,
                    dur: 1,
                  },
                ],
                { hold: true },
              );
              g.player.root.visible = !eyes;
              await window.__look?.();
              await new Promise((f) => setTimeout(f, 120));
              window.__was = window.__speed;
              window.__speed = 0;
            }, eyes);
            await p.screenshot({ path: `${out}/bite${eyes ? 'E' : 'S'}${i}.jpg`, type: 'jpeg', quality: 88, timeout: 90000 });
            await p.evaluate(() => {
              window.__speed = window.__was;
            });
          }
          log(eyes ? 'from his eyes' : 'from the side', 's into it, teeth to bread, taken', JSON.stringify(gaps));
          await ev(() => {
            const P = __game.player;
            P.pose = null;
            P.lent = false;
            P.root.visible = true;
            P.camera.release();
            T.loaf.removeFromParent();
          });
        }
      },
      /** sixteen moments of walking beside Jan */ async film() {
        await ev(() => T.start(-49, -203.5, 1.7));
        await ev(() => T.wait(1));
        const r = ev((l) => T.walk(l), ROAD.slice(0, 3));
        await p.waitForTimeout(2500);
        for (let i = 0; i < 16; i++) {
          await p.waitForTimeout(110);
          await pic('film' + String(i).padStart(2, '0'), 3.4, 1.1, 0.2);
        }
        await r;
      },
      /** bread from a hand, from three sides and three heights */ async feed() {
        for (const [i, [x, z, up]] of [
          [0.9, 0.5, 0.7],
          [-0.6, 0.4, 0.95],
          [0.1, 0.75, 0.6],
        ].entries()) {
          await ev(
            ([x, z, up]) => {
              T.start(-30, -203, 1.6);
              const h = __game.player.position;
              T.at = new THREE.Vector3(h.x + x, h.y + up, h.z + z);
              T.gap = null;
              T.r = T.w.feed(T.at).then((ok) => {
                T.gap = [ok, +T.w.body.mouth(new THREE.Vector3()).distanceTo(T.at).toFixed(3)];
              });
            },
            [x, z, up],
          );
          const s = await ev(() => T.wait(15, () => T.gap));
          if (i === 0) await pic('feed', 2.2, 1, 0.8);
          const e = await ev(() => T.wait(6, () => T.w.deed === 'heel'));
          ok('eats out of the hand', await ev(() => T.gap?.[0] && T.gap[1] < 0.03 && T.w.deed === 'heel'), [s, await ev(() => T.gap), e, await info()]);
        }
      },
      /** after the truck of the first night, down the lane, as the man on the ground sees it */ async chase() {
        await ev(async () => {
          const { AWAY, DOWN, TRUCK } = await import('/src/game/sangar/missions/01_night/place.ts'),
            g = __game,
            y = Math.atan2(TRUCK.x - DOWN.x, TRUCK.z - DOWN.z);
          T.start(DOWN.x, DOWN.z, y, { away: 1e6 });
          T.car?.remove();
          T.car = g.vehicles.spawn('hilux', { x: TRUCK.x, z: TRUCK.z, yaw: TRUCK.yaw, story: true });
          T.shots = 0;
          T.done = null;
          await T.wait(0.5);
          T.car.setAi({ mode: 'path', points: AWAY, speed: 9 });
          T.film = [];
          const t = g.time;
          T.r = T.w
            .chase(T.car, {
              to: { x: -64.5, z: -158.5 },
              shots: () => {
                T.shots = +(g.time - t).toFixed(1);
                T.hitAt = [+T.w.position.x.toFixed(1), +T.w.position.z.toFixed(1), +T.D(T.w.position, T.car.position).toFixed(1)];
              },
            })
            .then((ok) => {
              T.done = [ok, +(g.time - t).toFixed(1), +T.w.position.x.toFixed(1), +T.w.position.z.toFixed(1)];
            });
          T.t = t;
        });
        for (const s of [0.9, 0.9, 0.4, 0.2, 0.25, 0.4, 0.5, 0.7]) {
          await ev((s) => T.wait(s), s);
          if (!process.env.DARK) {
            const n = 'chase' + (J.n = (J.n ?? 0) + 1);
            await p.evaluate(async () => {
              const g = __game,
                h = g.player.position,
                w = T.w.position;
              void g.player.camera.cinematic([{ from: [h.x - 0.5, h.y + 0.45, h.z + 0.3], look: [w.x, w.y + 0.5, w.z], fov: 42, dur: 1 }], { hold: true });
              await T.wait(0.08);
              await window.__look?.();
              window.__was = window.__speed;
              window.__speed = 0;
            });
            await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88, timeout: 90000 });
            await p.evaluate(() => {
              window.__speed = window.__was;
              __game.player.camera.release();
            });
          }
          log(
            JSON.stringify(
              await ev(() => [
                +(__game.time - T.t).toFixed(1),
                T.w.body.doing,
                +T.w.body.speed.toFixed(1),
                +T.w.position.x.toFixed(1),
                +T.w.position.z.toFixed(1),
                'car',
                +T.car.position.x.toFixed(1),
                +T.car.position.z.toFixed(1),
              ]),
            ),
          );
        }
        await ev(() => T.wait(12, () => T.done));
        ok('after the truck, shot, gone', await ev(() => T.done?.[0] && T.w.gone), await ev(() => [T.shots, T.hitAt, T.done]));
        await ev(() => T.car.remove());
      },
      /** he never stays between the camera and Jan: eight ways the camera can stand, Jan upright and low */ async veil() {
        for (const low of [0, 1]) {
          const m = await ev(async (low) => {
            T.start(-30, -203, 1.6);
            const P = __game.player,
              w = T.w,
              l = [];
            let worst = 0;
            for (let i = 0; i < 8; i++) {
              const y = (i / 8) * 6.283;
              P.camera.yaw = y;
              P.crouching = !!low;
              w.body.put(P.position.x - Math.sin(y) * 1.4, P.position.z - Math.cos(y) * 1.4, y + 1.5);
              await T.wait(0.1);
              let s = 0;
              await T.wait(6, () => {
                P.camera.yaw = y;
                if (low) P.crouching = true;
                const c = __game.camera.position,
                  h = P.position,
                  p = w.position,
                  a = Math.atan2(c.x - h.x, c.z - h.z),
                  on = (p.x - h.x) * Math.sin(a) + (p.z - h.z) * Math.cos(a),
                  off = Math.abs((p.x - h.x) * Math.cos(a) - (p.z - h.z) * Math.sin(a));
                s = on > 0.05 && on < 4 && off < 0.7 ? s + 1 / 60 : 0;
                worst = Math.max(worst, s);
              });
              l.push(+s.toFixed(1));
            }
            return { worst: +worst.toFixed(1), left: l };
          }, low);
          ok('out of the way of the camera' + (low ? ', Jan low' : ''), m.left.every((q) => q === 0) && m.worst < 3, m);
          await pic('veil' + low);
        }
      },
      /** Jan takes a man from behind while Gorgak stands in the way, in five places: s his body is in the man's, while he is held and where he lies */ async room() {
        const all = [];
        for (const [i, [f, s, w]] of [
          [0, 0, 1.5],
          [0, 0, 0],
          [0.3, 0.9, -1.5],
          [-0.3, -0.9, 1.5],
          [-1.6, 0.2, 0.8],
        ].entries()) {
          await ev(
            async ([f, s, w]) => {
              const yaw = 1.6,
                sn = Math.sin(yaw),
                cs = Math.cos(yaw);
              T.start(-30, -203, yaw);
              const n = T.foe(-30 + sn * 0.9, -203 + cs * 0.9, yaw),
                P = __game.player;
              T.w.near = null;
              T.w.warnT = 99;
              await T.wait(0.4);
              T.w.body.put(n.position.x + sn * f + cs * s, n.position.z + cs * f - sn * s, yaw + w);
              T.m = { ok: null, held: 0, inHeld: 0, lies: 0, inLies: 0, last: 0 };
              T.r = P.takeDown(n).then((ok) => (T.m.ok = ok));
              T.t0 = __game.time;
              T.watch = () => {
                const p = T.w.position,
                  y = T.w.body.yaw,
                  on = (q, r) => {
                    const k = Math.max(-0.7, Math.min(0.6, (q.x - p.x) * Math.sin(y) + (q.z - p.z) * Math.cos(y)));
                    return Math.hypot(q.x - p.x - Math.sin(y) * k, q.z - p.z - Math.cos(y) * k) < r;
                  },
                  V = new THREE.Vector3(),
                  in_ = ['Head', 'Pelvis', 'L_Foot', 'R_Foot'].some((k) => {
                    const q = n.rig.bone(k, V);
                    return on(q, 0.3);
                  }),
                  m = T.m;
                if (n.down) {
                  m.lies += 1 / 60;
                  if (in_) m.inLies += 1 / 60;
                } else {
                  m.held += 1 / 60;
                  if (in_) m.inHeld += 1 / 60;
                }
                if (in_) m.last = +(__game.time - T.t0).toFixed(1);
              };
            },
            [f, s, w],
          );
          if (i < 2) {
            await ev(() => T.wait(1.6, () => void T.watch()));
            await pic('room' + i, 0);
          }
          await ev(() => T.wait(9, () => void T.watch()));
          if (i < 2) await pic('room_down' + i, 0);
          all.push(await ev(() => Object.fromEntries(Object.entries(T.m).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(1) : v]))));
        }
        ok(
          'steps away from a man who is held and falls',
          all.every((m) => m.ok && m.inHeld < 1 && m.last < 1.5 && m.inLies < 0.2),
          all,
        );
      },
      /** pictures each drawing program reads, with him in the scene: 16 at most */
      async units() {
        await ev(() => T.start(-49, -203.5, 1.7));
        await ev(() => T.wait(1));
        const l = await ev(() => {
          const R = __game.engine.renderer,
            gl = R.getContext(),
            S = new Set([
              gl.SAMPLER_2D,
              gl.SAMPLER_3D,
              gl.SAMPLER_CUBE,
              gl.SAMPLER_2D_SHADOW,
              gl.SAMPLER_2D_ARRAY,
              gl.SAMPLER_2D_ARRAY_SHADOW,
              gl.SAMPLER_CUBE_SHADOW,
            ]);
          return R.info.programs
            .map((q) => {
              let n = 0;
              for (let i = 0; i < gl.getProgramParameter(q.program, gl.ACTIVE_UNIFORMS); i++) {
                const u = gl.getActiveUniform(q.program, i);
                if (S.has(u.type) && gl.getUniformLocation(q.program, u.name)) n += u.size;
              }
              return [n, q.name];
            })
            .sort((a, b) => b[0] - a[0]);
        });
        ok('no material reads more than 16 pictures', l[0][0] <= 16, l.slice(0, 4));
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
