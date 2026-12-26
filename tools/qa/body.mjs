// What the hero does with his body besides walking and fighting, in numbers and pictures: jumps, walls, falls, loads, sitting, the motorbike, a meal.
// node tools/qa/body.mjs [jump run drop fall crash over vault high climb lift sit bike eat ...]   nothing = all of them
//   --out dir     numbers.json and sheets of pictures, default work/body
//   --pics        also pictures from the side (slow without a graphics chip); --every n one picture every n frames (default 4), --cols n (default 6), --size 280x250
//   --dist dir    a built game instead of building this one, to compare an older version
// The clock is moved by hand, 60 steps a second, so the numbers are the same on every computer. Works in the cloud.
import fs from 'fs';
import path from 'path';
import { build, preview } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  has = (k) => av.includes(k),
  OUT = path.resolve(opt('--out', path.join(ROOT, 'work/body'))),
  [PW, PH] = opt('--size', '280x250').split('x').map(Number),
  EVERY = +opt('--every', 4),
  COLS = +opt('--cols', 6),
  VALUE = ['--out', '--every', '--cols', '--size', '--dist'];

/** In the page. Each scene: blocks in his way [distance, half depth, height], where he starts, what the hands do, how long. `key` is the frame that counts as the start. */
function stage({ PW, PH, EVERY, COLS, PICS }) {
  const g = window.__game,
    I = g.input,
    T = window.THREE,
    P = g.player,
    C = window.__clock,
    e = g.engine,
    draw = e.render.bind(e),
    X = 300.2,
    Z = -236.3 /* not on a seam of the ground */,
    Y = Math.PI / 2;
  let look = null;
  e.dynamic = false;
  e.render = (dt) => {
    if (!look) return;
    look();
    draw(dt);
  };
  const BONES = ['Pelvis', 'Spine2', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot', 'L_Calf', 'R_Calf'],
    v = new T.Vector3(),
    held = new Set(),
    keys = (l) => {
      for (const k of [...held])
        if (!l.includes(k)) {
          held.delete(k);
          I.sim(k, false);
        }
      for (const k of l)
        if (!held.has(k)) {
          held.add(k);
          I.sim(k, true);
        }
    };
  const tap =
      (k, f, n = 3) =>
      (i) =>
        i >= f && i < f + n ? [k] : [],
    go = (from, to, fast) => (i) => (i >= from && i < to ? (fast ? ['KeyW', 'ShiftLeft'] : ['KeyW']) : []),
    both =
      (...l) =>
      (i) =>
        keys(l.flatMap((f) => f(i)));
  const box = (d, hd, h, w = 1.5) => {
    const y = g.world.floorAt(X + d, Z),
      m = new T.Mesh(new T.BoxGeometry(hd * 2, h + 0.3, w * 2), new T.MeshStandardMaterial({ color: 0xa08560 }));
    m.position.set(X + d, y + h / 2 - 0.15, Z);
    g.scene.add(m);
    const c = g.physics.staticBox(X + d, y + h / 2 - 0.15, Z, hd, (h + 0.3) / 2, w);
    return () => {
      m.removeFromParent();
      g.physics.world.removeCollider(c, false);
    };
  };
  const thing = (d) => {
    const o = new T.Mesh(new T.BoxGeometry(0.46, 0.26, 0.34), new T.MeshStandardMaterial({ color: 0x94784e }));
    o.geometry.translate(0, 0.13, 0);
    o.position.set(X + d, g.world.floorAt(X + d, Z), Z);
    g.scene.add(o);
    return o;
  };
  const life = () => g.missions.life,
    S = {
      jump: { n: 90, key: 10, hands: both(tap('Space', 10)) },
      run: { n: 130, key: 60, hands: both(go(5, 120), tap('Space', 60)) },
      sprint: { n: 140, key: 80, hands: both(go(5, 125, true), tap('Space', 80)) },
      drop: { n: 90, key: 10, boxes: [[0, 1, 1.1]], hands: both(go(10, 60)) },
      fall: { n: 130, key: 10, boxes: [[0, 1, 2.6]], hands: both(go(10, 40)) },
      crash: { n: 300, key: 10, boxes: [[0, 1, 6]], hands: both(go(10, 40)) },
      stairs: {
        n: 260,
        key: 10,
        boxes: [
          [2, 0.15, 0.17],
          [2.3, 0.15, 0.34],
          [2.6, 0.15, 0.51],
          [2.9, 0.15, 0.68],
          [4.05, 1, 0.85],
        ],
        hands: (i) => {
          P.walking = i < 258;
          keys(i > 9 && i < 250 ? ['KeyW'] : []);
        },
      },
      kerb: {
        n: 150,
        key: 10,
        boxes: [[3, 1, 0.1]],
        hands: (i) => {
          P.walking = i < 148;
          keys(i > 9 && i < 140 ? ['KeyW'] : []);
        },
      },
      stairsrun: {
        n: 150,
        key: 10,
        boxes: [
          [2, 0.15, 0.17],
          [2.3, 0.15, 0.34],
          [2.6, 0.15, 0.51],
          [2.9, 0.15, 0.68],
          [4.05, 1, 0.85],
        ],
        hands: both(go(10, 140)),
      },
      over: { n: 100, key: 10, boxes: [[0.75, 0.15, 0.7]], hands: both(tap('Space', 10)) },
      overrun: { n: 120, key: 0, boxes: [[4.5, 0.15, 0.85]], near: 1.15, hands: both(go(5, 110)) },
      oversprint: { n: 130, key: 0, boxes: [[7, 0.15, 0.7]], near: 1.5, hands: both(go(5, 120, true)) },
      onto: { n: 100, key: 10, boxes: [[1.7, 1, 1]], hands: both(tap('Space', 10)) },
      climb: { n: 150, key: 10, boxes: [[1.7, 1, 1.75]], hands: both(tap('Space', 10)) },
      high: { n: 170, key: 10, boxes: [[1.7, 1, 2.3]], hands: both(tap('Space', 10)) },
      lift: {
        n: 200,
        key: 10,
        thing: 0.75,
        hands: (i, s) => {
          if (i === 10) P.carry(s.o);
          if (i === 120) {
            P.carry(null);
            s.from = s.o.position.clone();
          }
          /* set down as the porter does it */ if (i >= 120) {
            const k = Math.min(1, (i - 119) / 50),
              q = k * k * (3 - 2 * k),
              y = g.world.floorAt(X + 0.6, Z);
            s.o.position.set(X + 0.6, y, Z).lerp(s.from, 1 - q);
            s.o.position.y += Math.sin(q * Math.PI) * 0.06;
          }
        },
      },
      carry: {
        n: 200,
        key: 10,
        thing: 0.6,
        hands: (i, s) => {
          if (i === 10) P.carry(s.o);
          keys(i > 80 && i < 170 ? ['KeyW'] : []);
        },
      },
      sit: { n: 240, key: 10, hands: both(tap('KeyZ', 10), tap('KeyX', 140)) },
      chair: {
        n: 200,
        key: 10,
        hands: (i) => {
          if (i === 10) void P.play('sit_chair', { loop: true });
          if (i === 120) void P.play(null);
        },
      },
      bike: { n: 330, key: 10, bike: true, hands: both(tap('KeyF', 10), tap('KeyF', 200)) },
      slidelow: {
        n: 130,
        key: 45,
        slow: 40 /* 25 pictures a second: he must not stay sitting afterwards */,
        hands: (i) => keys(i > 4 && i < 53 ? (i > 44 && i < 48 ? ['KeyW', 'ShiftLeft', 'KeyC'] : i > 47 ? ['KeyW'] : ['KeyW', 'ShiftLeft']) : []),
      },
      wave: {
        n: 150,
        key: 40,
        boxes: [[1.7, 1, 1.75]],
        hands: (i) => {
          if (i === 5) P.mind?.begin(2, 1.5);
          keys(tap('Space', 40)(i));
        },
      },
      door: {
        n: 170,
        key: 10,
        door: 2,
        hands: (i) => {
          P.walking = i < 168;
          keys(i > 9 && i < 150 ? ['KeyW'] : []);
        },
      },
      doorrun: { n: 130, key: 10, door: 5, hands: both(go(5, 110, true)) },
      eat: {
        n: 330,
        close: true,
        key: 10,
        hands: (i) => {
          if (i === 10) {
            life().put('naan');
            life().eat('naan');
          }
        },
      },
      drink: {
        n: 330,
        close: true,
        key: 10,
        hands: (i) => {
          if (i === 10) {
            life().put('water');
            life().eat('water');
          }
        },
      },
    };
  window.__body = {
    names: Object.keys(S),
    async run(name) {
      const s = S[name],
        out = [],
        ev = [];
      let i = -1,
        key = s.key;
      keys([]);
      P.respawn(X, Z, Y);
      g.vehicles.wanted = 0;
      for (const n of [...g.npcs.list]) n.remove();
      const undo = (s.boxes ?? []).map((b) => box(...b));
      await C.step();
      const lift = s.boxes?.[0]?.[0] === 0 ? s.boxes[0][2] : 0;
      P.teleport(X, Z, Y, g.world.floorAt(X, Z) + lift);
      P.camera.yaw = Y;
      P.camera.pitch = -0.12;
      if (s.bike) {
        const b = g.vehicles.spawn('motorbike', { x: X + 1.6, z: Z + 0.5, yaw: 0, look: 'motorbike', id: 'body' });
        undo.push(() => {
          if (P.vehicle) g.vehicles.exit();
          b.remove();
        });
      }
      if (s.thing) {
        s.o = thing(s.thing);
        undo.push(() => {
          P.carry(null);
          s.o.removeFromParent();
        });
      }
      if (s.door) {
        /* the same leaves as in src/world/town/leaves.ts: 1 m wide, they swing in when he comes near */ const D = {
            x: X + s.door,
            z: Z,
            y: g.world.floorAt(X + s.door, Z),
            k: 0,
            yaw: -Math.PI / 2,
          },
          w = 0.45,
          mk = (q) => {
            const m = new T.Mesh(new T.BoxGeometry(w, 2, 0.04), new T.MeshStandardMaterial({ color: 0x6b4a2e }));
            m.geometry.translate((q * w) / 2, 1, 0);
            g.scene.add(m);
            return m;
          },
          a = mk(1),
          b = mk(-1),
          was = g.world.leaves,
          C0 = Math.cos(D.yaw),
          S0 = Math.sin(D.yaw),
          h = 0.44,
          sm = () => D.k * D.k * (3 - 2 * D.k) * 1.75;
        a.position.set(D.x - C0 * h, D.y, D.z + S0 * h);
        b.position.set(D.x + C0 * h, D.y, D.z - S0 * h);
        s.tick = () => {
          const v = Math.hypot(P.velocity.x, P.velocity.z);
          const o = D.x - P.p.x,
            want = Math.max(0, Math.min(1, (0.66 + 0.12 * v - o) / 0.5));
          if (want > D.k) D.k = Math.min(want, D.k + 4.5 / 60);
          a.rotation.y = D.yaw + sm();
          b.rotation.y = D.yaw - sm() * 0.96;
        };
        g.world.leaves = {
          near(x, z) {
            const dx = x - D.x,
              dz = z - D.z;
            if (Math.abs(dx) > 2 || Math.abs(dz) > 2) return null;
            const q = dx * C0 - dz * S0 > 0 ? 1 : -1,
              r = D.yaw - sm() * q,
              e = 0.37;
            return {
              hx: D.x + C0 * h * q - Math.cos(r) * e * q,
              hy: D.y + 1.05,
              hz: D.z - S0 * h * q + Math.sin(r) * e * q,
              nx: -Math.sin(r),
              nz: -Math.cos(r),
              k: D.k,
            };
          },
        };
        undo.push(() => {
          a.removeFromParent();
          b.removeFromParent();
          g.world.leaves = was;
          s.tick = null;
        });
      }
      const clear = () => {
        P.camera.yaw = Y;
        for (const v of [...g.vehicles.list]) if (v.id !== 'body' && !v.gone && Math.hypot(v.position.x - X, v.position.z - Z) < 30) v.remove?.();
      };
      for (let k = 0; k < 70; k++) await C.step(clear);
      const off = [
        g.on('player:land', (x) => ev.push([i, 'land ' + x.speed.toFixed(1)])),
        g.on('player:damage', (x) => ev.push([i, 'damage ' + Math.round(x.n)])),
        g.on('body:fall', () => ev.push([i, 'thud'])),
      ];
      const N = s.n,
        pics = Math.ceil(N / EVERY),
        cv = document.createElement('canvas'),
        x = cv.getContext('2d');
      if (PICS) {
        cv.width = COLS * PW;
        cv.height = Math.ceil(pics / COLS) * PH;
        x.font = '13px sans-serif';
      }
      let cx = P.position.x,
        cy = P.position.y,
        jumped = false;
      for (i = 0; i < N; i++) {
        const shot = PICS && i % EVERY === 0;
        look = shot
          ? () => {
              const c = g.camera;
              c.position.set(cx + 0.3 + (s.door ? -1.2 : 0), cy + (s.close ? 1.45 : 1.2), Z + (s.close ? 2.2 : s.door ? 2.6 : 4.3));
              c.fov = 42;
              c.updateProjectionMatrix();
              c.up.set(0, 1, 0);
              c.lookAt(cx + 0.3, cy + (s.close ? 1.3 : 0.85), Z);
              c.updateMatrixWorld();
            }
          : null;
        await C.step(
          () => {
            clear();
            s.tick?.();
            s.hands(i, s);
            if (s.near && !jumped && X + s.boxes[0][0] - s.boxes[0][1] - P.position.x < s.near) {
              jumped = true;
              key = i;
              I.sim('Space', true);
            } else if (s.near && jumped && i === key + 3) I.sim('Space', false);
          },
          () => {
            cx += (P.position.x - cx) * 0.2;
            cy += (P.position.y - cy) * 0.12;
            const r = P.rig,
              f = {};
            for (const k of BONES) f[k] = r.bone(k, v).toArray();
            const ground = ['L_Foot', 'R_Foot'].map((k) => {
              const q = f[k],
                t = g.physics.raycast(v.set(q[0], q[1] + 0.5, q[2]), new T.Vector3(0, -1, 0), 6, 0x0003);
              return t ? t.point.y : null;
            });
            out.push({
              b: f,
              ground,
              root: P.root.position.toArray(),
              load: s.o ? s.o.getWorldPosition(new T.Vector3()).toArray() : null,
              state: P.state,
              air: !P.ground,
              clips: r.over.map((o) => o.c.name + (o.out ? '-' : '')).join(' '),
            });
            if (shot) {
              const k = i / EVERY,
                a = (k % COLS) * PW,
                b = ((k / COLS) | 0) * PH;
              x.drawImage(e.canvas, a, b, PW, PH);
              x.fillStyle = '#0009';
              x.fillRect(a, b, 170, 18);
              x.fillStyle = '#fff';
              x.fillText(
                `${Math.round(((i - key) / 60) * 1000)} ms ${ev
                  .filter((q) => q[0] > i - EVERY && q[0] <= i)
                  .map((q) => q[1])
                  .join(' ')}`,
                a + 4,
                b + 13,
              );
            }
          },
          s.slow,
        );
      }
      look = null;
      keys([]);
      I.sim('Space', false);
      off.forEach((f) => f());
      if (life()?.cur) life().stop();
      life()?.endMeal();
      undo.forEach((f) => f());
      void P.play(null);
      return { f: out, ev, key, sheet: PICS ? cv.toDataURL('image/jpeg', 0.88) : null };
    },
  };
}

const len = (a) => Math.hypot(...a),
  ms = (n) => Math.round((n * 1000) / 60),
  cm = (d) => Math.round(d * 1000) / 10;
/** key: ms from the key to a body part that moves 0.9 m/s faster than before. jumps: how many times a part leaves an even motion by more than 6 cm in one frame, and the worst. under: deepest ankle below the ground. slide: how far standing feet slide. load: the largest jump of what he carries, and how far it is from between his hands. */
function judge({ f, ev, key }) {
  const o = {},
    B = Object.keys(f[0].b),
    vel = (i, k) => f[i].b[k].map((q, n) => q - f[i - 1].b[k][n]);
  let start = -1;
  for (let i = Math.max(key, 2); i < f.length && start < 0; i++)
    for (const k of B)
      if (len(vel(i, k).map((q, n) => q - vel(Math.max(1, key - 1), k)[n])) * 60 > 0.9) {
        start = i;
        break;
      }
  o.keyToMove = start < 0 ? 'none' : ms(start - key + 1);
  const l = [];
  for (let i = 2; i < f.length; i++)
    for (const k of B) {
      const j = len(vel(i, k).map((q, n) => q - vel(i - 1, k)[n]));
      if (j > 0.06) l.push([ms(i - key), k, cm(j)]);
    }
  l.sort((a, b) => b[2] - a[2]);
  o.jumps = l.length;
  o.worst = l.slice(0, 4).map((q) => q.join(' '));
  let under = 0,
    when = 0,
    slide = 0;
  for (let i = 1; i < f.length; i++)
    for (const [n, k] of ['L_Foot', 'R_Foot'].entries()) {
      const a = f[i].b[k],
        b = f[i - 1].b[k],
        y = f[i].ground[n];
      if (y === null) continue;
      const h = a[1] - y;
      if (h < under) {
        under = h;
        when = i;
      }
      if (h < 0.13 && Math.abs(a[1] - b[1]) < 0.004) slide += Math.hypot(a[0] - b[0], a[2] - b[2]);
    }
  o.underCm = cm(under) + (under < -0.02 ? ` at ${ms(when - key)}` : '');
  o.slideCm = cm(slide);
  if (f[0].load) {
    let j = 0,
      at = 0,
      far = 0;
    for (let i = 2; i < f.length; i++) {
      const d = len(f[i].load.map((q, n) => q - 2 * f[i - 1].load[n] + f[i - 2].load[n]));
      if (d > j) {
        j = d;
        at = i;
      }
    }
    o.load = { jumpCm: cm(j), at: ms(at - key) };
    void far;
  }
  const left = f.at(-1).clips;
  if (left) o.left = left;
  o.events = ev.map(([i, k]) => `${ms(i - key)} ${k}`);
  return o;
}

fs.mkdirSync(OUT, { recursive: true });
let dist = opt('--dist');
if (!dist) {
  dist = path.join(OUT, 'dist');
  await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
}
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: path.resolve(dist) }, preview: { port: 5327, host: 'localhost' } }),
  url = server.resolvedUrls.local[0],
  b = await launch(),
  names = av.filter((a, i) => !a.startsWith('--') && !VALUE.includes(av[i - 1]));
try {
  const p = await b.newPage({ viewport: { width: PW * 2, height: PH * 2 }, deviceScaleFactor: 1 });
  p.on('pageerror', (x) => console.log('ERROR', x.message));
  await p.addInitScript(clock);
  await p.goto(url + `?qa&t=10&crowd=0&quality=low&off=nature,heritage,animals,air,tracks,audio${has('--pics') ? ',town' : ''}`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage, { PW, PH, EVERY, COLS, PICS: has('--pics') });
  const all = await p.evaluate(() => __body.names),
    res = {};
  for (const n of names.length ? names : all) {
    try {
      const r = await p.evaluate((n) => __body.run(n), n);
      if (r.sheet) fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from(r.sheet.split(',')[1], 'base64'));
      fs.writeFileSync(path.join(OUT, n + '.json'), JSON.stringify(r.f));
      res[n] = judge(r);
      console.log(n, JSON.stringify(res[n]));
    } catch (x) {
      console.log(n, 'BROKEN', x.message.split('\n')[0]);
    }
  }
  fs.writeFileSync(path.join(OUT, 'numbers.json'), JSON.stringify(res, null, 1));
} finally {
  await b.close();
  await server.close();
}
process.exit(0);
