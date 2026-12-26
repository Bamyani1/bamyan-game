// Short films of the running game: movement, guns, a fight, a car. node tools/qa/record.mjs [scene ...] --out dir [--live] [--size 960x540] [--fps 30] [--quality high]
//   needs URL_BASE=http://localhost:PORT or --base http://localhost:PORT of a running dev server; --live records in real time (a computer with a graphics chip) and writes frame times, without it the clock is moved by hand
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  LIVE = av.includes('--live'),
  OUT = path.resolve(opt('--out', 'work/record')),
  [W, H] = opt('--size', '960x540').split('x').map(Number),
  FPS = +opt('--fps', 30);
fs.mkdirSync(OUT, { recursive: true });
process.env.LONG ??= '60';
const names = av.filter((a, i) => !a.startsWith('--') && !(av[i - 1] ?? '').match(/^--(out|size|fps|quality|base)$/));

function stage() {
  const g = window.__game,
    I = g.input,
    held = new Set(),
    M = I.mouse;
  let G = null,
    w = null,
    V = g.player.position.constructor;
  const keys = (l) => {
    for (const k of [...held])
      if (!l.includes(k)) {
        held.delete(k);
        I.sim(k, false);
      }
    for (const k of l)
      if (k && !held.has(k)) {
        held.add(k);
        I.sim(k, true);
      }
  };
  /** [[from second, keys, mouse x per second, mouse y per second, 'aim fire']] */
  const plan = (l) => {
    let was = '';
    return (s, dt) => {
      let r = l[0];
      for (const q of l) if (s >= q[0]) r = q;
      keys((r[1] ?? '').split(' ').filter(Boolean));
      M.dx += (r[2] ?? 0) * dt;
      M.dy += (r[3] ?? 0) * dt;
      const b = r[4] ?? '';
      M.right = b.includes('aim');
      const f = b.includes('fire');
      if (f && !was.includes('fire')) M.leftHit = true;
      M.left = f;
      was = b;
    };
  };
  const at = (x, z, yaw) => {
      g.player.teleport(x, z, yaw);
      g.player.camera.reset(yaw);
    },
    street = () => {
      const [a, b] = g.vehicles.route({ x: 60, y: 0, z: -232 }, { x: 700, y: 0, z: -262 }),
        yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      at(a[0], a[1], yaw);
    };
  const guns = async (l, sights, view = 1) => {
    G.clear();
    g.settings.sights = sights;
    g.player.camera.view = view;
    for (const id of l) await G.give(id, { draw: id === l[0] });
  };
  const RX = -1250,
    RZ = -475,
    field = () => at(RX, RZ, Math.PI);
  const S = {
    move: {
      secs: 13,
      set: async () => {
        street();
      },
      hands: plan([
        [0, ''],
        [0.5, 'KeyW'],
        [2.5, ''],
        [3.2, 'KeyW'],
        [4.2, 'KeyD'],
        [5, 'KeyS'],
        [5.9, 'KeyA'],
        [6.7, 'KeyW ShiftLeft'],
        [8.6, 'KeyS ShiftLeft'],
        [9.8, 'KeyW ShiftLeft', 260],
        [11.2, 'KeyW ShiftLeft', -260],
        [12, ''],
      ]),
    },
    jump: {
      secs: 8,
      set: async () => {
        street();
      },
      hands: plan([
        [0, ''],
        [0.4, 'KeyW'],
        [1.4, 'KeyW Space'],
        [1.6, 'KeyW'],
        [2.6, 'KeyW ShiftLeft'],
        [3.6, 'KeyW ShiftLeft Space'],
        [3.8, 'KeyW ShiftLeft'],
        [5, 'KeyC'],
        [5.2, 'KeyW'],
        [7, ''],
      ]),
    },
    shoulder: {
      secs: 16,
      set: async () => {
        field();
        await guns(['ak', 'm4'], false);
      },
      hands: plan([
        [0, ''],
        [1, 'KeyW'],
        [2, ''],
        [2.4, '', 0, 0, 'aim'],
        [3.4, '', 0, 0, 'aim fire'],
        [3.5, '', 0, 0, 'aim'],
        [4.1, '', 60, 0, 'aim fire'],
        [5.1, '', -90, 0, 'aim'],
        [5.8, 'KeyD', 0, 0, 'aim'],
        [6.6, 'KeyA', 0, 0, 'aim fire'],
        [7.4, '', 0, 0, ''],
        [7.8, 'KeyR'],
        [8, ''],
        [11, 'KeyW ShiftLeft'],
        [12.6, '', 0, 0, 'aim'],
        [13.2, '', 0, 0, 'aim fire'],
        [14.2, ''],
      ]),
    },
    sights: {
      secs: 14,
      set: async () => {
        field();
        await guns(['ak', 'm4'], true);
      },
      hands: plan([
        [0, ''],
        [0.8, '', 0, 0, 'aim'],
        [1.8, '', 0, 0, 'aim fire'],
        [1.9, '', 0, 0, 'aim'],
        [2.6, '', 0, 0, 'aim fire'],
        [3.6, '', 60, 0, 'aim'],
        [4.4, 'KeyA', -60, 0, 'aim'],
        [5.4, ''],
        [6.2, '', 0, 0, 'aim'],
        [6.8, '', 0, 0, 'aim fire'],
        [7.8, ''],
        [8, 'KeyR'],
        [8.2, ''],
        [11.4, '', 0, 0, 'aim'],
        [12.2, 'KeyW', 0, 0, 'aim fire'],
        [13, ''],
      ]),
    },
    eyes: {
      secs: 18,
      set: async () => {
        field();
        await guns(['ak', 'makarov'], true, 2);
      },
      hands: plan([
        [0, ''],
        [0.8, 'KeyW'],
        [2.4, 'KeyW ShiftLeft'],
        [4, 'KeyW', 120],
        [4.8, '', -120],
        [5.6, '', 0, 0, 'fire'],
        [6.6, '', 0, 0, 'aim'],
        [7.4, '', 0, 0, 'aim fire'],
        [8.4, ''],
        [8.8, 'KeyR'],
        [9, ''],
        [12.2, 'KeyC'],
        [12.4, '', 0, 0, 'aim'],
        [13.4, 'KeyC'],
        [13.6, 'Tab'],
        [13.8, ''],
        [15.4, '', 0, 0, 'aim fire'],
        [15.6, '', 0, 0, 'aim'],
        [16.6, ''],
      ]),
    },
    pickup: {
      secs: 9,
      set: async () => {
        field();
        await guns([], false);
        const o = new g.scene.constructor();
        o.position.set(RX, g.world.heightAt(RX, RZ - 3) + 1, RZ - 3);
        g.scene.add(o);
        await w.drops.drop('ak', 30, o);
      },
      hands: plan([
        [0, ''],
        [1.2, 'KeyW'],
        [2.05, ''],
        [3.2, 'KeyE'],
        [3.4, ''],
        [6, '', 0, 0, 'aim'],
        [7, '', 0, 0, 'aim fire'],
        [7.8, ''],
      ]),
    },
    car: {
      secs: 13,
      set: async () => {
        street();
        const p = g.player.position,
          y = g.player.yaw;
        g.vehicles.spawn('corolla', { x: p.x + Math.sin(y) * 5, z: p.z + Math.cos(y) * 5, yaw: y, look: 'corolla', id: 'film' });
      },
      hands: plan([
        [0, ''],
        [0.4, 'KeyW'],
        [1.2, ''],
        [1.4, 'KeyF'],
        [1.6, ''],
        [4.6, 'KeyW'],
        [7.4, 'KeyW KeyA'],
        [8, 'KeyW KeyD'],
        [8.7, 'KeyS'],
        [10.4, ''],
        [10.8, 'KeyF'],
        [11, ''],
      ]),
    },
    /** three men who shoot back; a simple hand aims at the nearest one it can see */
    fight: {
      secs: 22,
      set: async () => {
        field();
        await guns(['ak', 'm4'], false);
        const { soldier } = await import('/src/combat/soldier.ts'),
          { minds } = await import('/src/combat/mind/index.ts');
        const men = [];
        for (let i = 0; i < 4; i++) {
          const x = RX + (i - 1.5) * 6,
            z = RZ - 34 - (i % 2) * 8,
            n = g.npcs.spawn({ model: i % 2 ? 'looter_b' : 'looter_a', look: 50 + i, x, z, yaw: 0, id: 'film' + i, story: true, health: 100 });
          men.push(n);
        }
        S.fight.men = men;
        S.fight.begin = () => {
          for (const n of men) n.s = soldier(g, n, { side: 'them', gun: 'ak', spare: 600, press: 0.5, post: { x: RX, z: RZ - 25, r: 30 } });
          minds(g).set({ hot: true, sight: 80 });
          minds(g).alarm();
        };
      },
      hands: (s, dt, i) => {
        const P = g.player,
          c = P.camera;
        P.health = Math.max(P.health, 55);
        if (i === 40) S.fight.begin();
        const o = S.fight.men.filter((n) => n.s?.alive).sort((a, b) => a.position.distanceTo(P.position) - b.position.distanceTo(P.position))[0],
          cyc = s % 3.6;
        keys(s < 1 ? [] : cyc < 0.9 ? [((s / 3.6) | 0) % 2 ? 'KeyD' : 'KeyA'] : cyc > 3.2 ? ['KeyR'] : []);
        const aim = o && s > 1 && cyc > 0.6 && cyc < 3.1;
        M.right = !!aim;
        const f = aim && cyc > 1.3 && (cyc * 2) % 1 < 0.62;
        if (f && !M.left) M.leftHit = true;
        M.left = !!f;
        if (o) {
          const q = new V(o.position.x, o.position.y + 1.2, o.position.z).sub(g.camera.position),
            y = Math.atan2(q.x, q.z),
            p = Math.atan2(q.y, Math.hypot(q.x, q.z)),
            e = Math.atan2(Math.sin(y - c.yaw), Math.cos(y - c.yaw));
          M.dx -= Math.max(-900, Math.min(900, (e / 0.0021) * 7)) * dt;
          M.dy -= Math.max(-400, Math.min(400, ((p - c.pitch) / 0.0021) * 7)) * dt;
        }
      },
    },
  };
  window.__rec = {
    S,
    names: Object.keys(S),
    async open() {
      const c = await import('/src/combat/index.ts');
      w = c.combat(g);
      G = w.guns;
      g.vehicles.setTraffic(0.4);
    },
    async set(n) {
      await S[n].set();
    },
    stop() {
      keys([]);
      M.left = M.right = false;
      if (g.player.vehicle) g.vehicles.exit?.();
      for (const c of g.npcs.list.filter((c) => /^film/.test(c.id))) {
        c.s?.remove();
        c.remove?.();
      }
      for (const c of g.vehicles.list.filter((c) => c.id === 'film')) c.remove?.();
      w.calm(1);
      w.clear();
      g.settings.sights = false;
      g.player.camera.view = 1;
      g.player.heal?.(1000);
    },
  };
}

const b = await launch(),
  p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: LIVE ? 2 : 1 });
p.on('pageerror', (e) => console.log('ERROR', e.message));
p.on('console', (m) => {
  if (m.type() === 'error') console.log('error:', m.text().slice(0, 300));
});
await p.routeWebSocket(/.*/, () => {});
if (!LIVE) await p.addInitScript(clock);
const t0 = Date.now();
await p.goto(`${opt('--base', process.env.URL_BASE ?? 'http://localhost:5311')}/?qa&t=10&quality=${opt('--quality', 'high')}`);
await p.waitForFunction('window.__ready', null, { timeout: 600000 });
console.log('ready after', Math.round((Date.now() - t0) / 1000), 's');
await p.evaluate(stage);
await p.evaluate(() => {
  if (!window.__clock) return;
  __game.engine.dynamic = false;
});
await p.evaluate(() => __rec.open());
const all = await p.evaluate(() => __rec.names);
for (const n of names.length ? names : all) {
  const s0 = Date.now();
  if (LIVE) {
    const r = await p.evaluate(async (n) => {
      const g = __game,
        s = __rec.S[n],
        cv = g.engine.canvas;
      await __rec.set(n);
      await new Promise((r) => setTimeout(r, 2500));
      const ms = new MediaRecorder(cv.captureStream(60), { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 16e6 }),
        part = [];
      ms.ondataavailable = (e) => part.push(e.data);
      ms.start();
      const f = [];
      let last = performance.now(),
        i = 0;
      const t0 = last;
      await new Promise((done) => {
        const go = (t) => {
          const now = performance.now(),
            dt = (now - last) / 1000,
            c = g.camera,
            P = g.player;
          last = now;
          const k = (now - t0) / 1000;
          s.hands(k, dt, i++);
          f.push([+(dt * 1000).toFixed(2), ...c.position.toArray(), c.rotation.x, c.rotation.y, ...P.position.toArray()].map((v) => +v.toFixed(4)));
          k < s.secs ? requestAnimationFrame(go) : done();
        };
        requestAnimationFrame(go);
      });
      await new Promise((r) => {
        ms.onstop = r;
        ms.stop();
      });
      __rec.stop();
      const u = new Uint8Array(await new Blob(part).arrayBuffer());
      let z = '';
      for (let i = 0; i < u.length; i += 32768) z += String.fromCharCode(...u.subarray(i, i + 32768));
      return { v: btoa(z), f };
    }, n);
    fs.writeFileSync(path.join(OUT, n + '.webm'), Buffer.from(r.v, 'base64'));
    fs.writeFileSync(path.join(OUT, n + '.json'), JSON.stringify(r.f));
    const d = r.f
        .map((q) => q[0])
        .slice(5)
        .sort((a, b) => a - b),
      at = (q) => d[Math.floor(q * (d.length - 1))];
    console.log(n, `frame ms: middle ${at(0.5)}, 95% ${at(0.95)}, 99% ${at(0.99)}, worst ${at(1)}`);
  } else {
    const every = Math.round(60 / FPS),
      N = await p.evaluate(async (n) => {
        const g = __game,
          e = g.engine;
        await __rec.set(n);
        await __clock.take();
        if (!e.__draw) {
          e.__draw = e.render.bind(e);
          e.render = (...a) => {
            if (e.__on) e.__draw(...a);
          };
        }
        e.__on = false;
        for (let i = 0; i < 100; i++) await __clock.step();
        return Math.round(__rec.S[n].secs * 60);
      }, n);
    const ff = spawn(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-c:v',
        'mjpeg',
        '-framerate',
        String(FPS),
        '-i',
        '-',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '20',
        '-pix_fmt',
        'yuv420p',
        path.join(OUT, n + '.mp4'),
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    for (let i = 0; i < N; i += every) {
      const j = await p.evaluate(
        async ([n, i, every]) => {
          const g = __game,
            e = g.engine;
          let u = '';
          for (let k = 0; k < every; k++) {
            const l = k === every - 1;
            e.__on = l;
            await __clock.step(
              () => __rec.S[n].hands((i + k) / 60, 1 / 60, i + k),
              () => {
                if (l) u = e.canvas.toDataURL('image/jpeg', 0.92);
              },
            );
          }
          return u;
        },
        [n, i, every],
      );
      ff.stdin.write(Buffer.from(j.split(',')[1], 'base64'));
      if (i === 60) console.log(n, 'seconds a picture', ((Date.now() - s0) / 1000 / (60 / every)).toFixed(2));
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
    await p.evaluate(() => __rec.stop());
    console.log(n, 'done in', Math.round((Date.now() - s0) / 1000), 's');
  }
}
await b.close();
process.exit(0);
