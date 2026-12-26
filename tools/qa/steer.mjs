// Jan moved as a player moves him, mouse and keys mixed, in the running game with the clock moved by hand (60 steps a second however slow the computer is, or --slow 30).
// node tools/qa/steer.mjs [mix,mouse,strafe,taps,...] [--out dir] [--ref <commit>: another version of the game] [--look <commit>: Jan's body and clothes from there] [--dry: numbers only, nothing drawn] [--fps 30] [--seed 1] [--gun ak: in his hands, 'Aim' in a plan raises it] [--place street|bazaar|x,z,yaw] [--slow 30: a computer that draws only so many pictures a second] [--query '&..']
//   <scene>/00012.jpg   left as the player sees it, right the same moment from beside him     <scene>.json  the bones at every step     On a free Mac: npm run cloud -- --mac <branch> "steer.mjs mix --out out"
// Prints how far hips and shoulders turn against the way he goes, how often his body changes its direction, how the picture sways, and how far standing feet slide.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  ROOT = path.resolve(import.meta.dirname, '../..'),
  OUT = path.resolve(opt('--out', 'work/steer')),
  DRY = av.includes('--dry'),
  FPS = +opt('--fps', 30),
  HZ = +opt('--slow', 60),
  ref = opt('--ref'),
  look = opt('--look'),
  want = av[0] && !av[0].startsWith('--') ? av[0].split(',') : ['mix'];
fs.mkdirSync(OUT, { recursive: true });
process.env.LONG ??= '60';
let root = ROOT;
if (look)
  try {
    execFileSync('git', ['-C', ROOT, 'cat-file', '-e', look], { stdio: 'ignore' });
  } catch {
    execFileSync('git', ['-C', ROOT, 'fetch', '-q', '--depth', '1', 'origin', look]);
  }
if (ref) {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'steer-'));
  const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { stdio: 'inherit' });
  try {
    git('cat-file', '-e', ref);
  } catch {
    git('fetch', '-q', '--depth', '1', 'origin', ref);
  }
  git('worktree', 'add', '-q', '--detach', '--force', root, ref);
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(root, 'node_modules'));
}

/** [from second, keys, mouse: pixels a second across] */
const PLANS = {
  mouse: [
    12,
    [
      [0, ''],
      [0.5, 'KeyW'],
      [2, 'KeyW', 300],
      [2.6, 'KeyW'],
      [3.2, 'KeyW', -420],
      [3.8, 'KeyW'],
      [4.4, 'KeyW', 900],
      [4.7, 'KeyW'],
      [5.4, 'KeyW', -1100],
      [5.7, 'KeyW'],
      [6.4, 'KeyW ShiftLeft'],
      [7.6, 'KeyW ShiftLeft', 500],
      [8.2, 'KeyW ShiftLeft', -500],
      [9, 'KeyW ShiftLeft', 1200],
      [9.25, 'KeyW ShiftLeft'],
      [10, 'KeyW', -200],
      [11, ''],
    ],
  ],
  strafe: [
    12,
    [
      [0, ''],
      [0.5, 'KeyW'],
      [1.6, 'KeyW KeyA'],
      [2.2, 'KeyW'],
      [2.7, 'KeyW KeyD'],
      [3.3, 'KeyD'],
      [3.9, 'KeyW KeyD'],
      [4.3, 'KeyW'],
      [4.9, 'KeyA'],
      [5.4, 'KeyD'],
      [6, 'KeyS'],
      [6.6, 'KeyS KeyA'],
      [7.1, 'KeyA'],
      [7.6, 'KeyW KeyA', 300],
      [8.3, 'KeyW', -300],
      [9, 'KeyD', -300],
      [9.8, 'KeyW'],
      [10.6, 'KeyS'],
      [11.3, ''],
    ],
  ],
  low: [
    15,
    [
      [0, ''],
      [0.5, 'KeyC'],
      [0.6, ''],
      [2, 'KeyW'],
      [4, 'KeyW KeyA'],
      [5, 'KeyW', 250],
      [6, 'KeyD'],
      [7, 'KeyA'],
      [8, 'KeyS'],
      [9, 'KeyW'],
      [9.6, ''],
      [10.6, 'KeyW'],
      [11.6, 'KeyW KeyC'],
      [11.7, 'KeyW'],
      [12.6, 'KeyW KeyC'],
      [12.7, 'KeyW'],
      [14, ''],
    ],
  ],
  /* one thing after the other, with time to settle: how long does he take to answer? */ keys: [
    27,
    [
      [0, ''],
      [1, 'KeyW'],
      [3, ''],
      [4.5, 'KeyW ShiftLeft'],
      [7, ''],
      [9, 'KeyW'],
      [10.5, 'KeyD'],
      [12, 'KeyA'],
      [13.5, 'KeyW'],
      [15, 'KeyS'],
      [16.5, ''],
      [18, 'KeyD'],
      [18.4, ''],
      [19.5, 'KeyS'],
      [21, ''],
      [22, 'KeyW ShiftLeft'],
      [23.5, 'KeyS ShiftLeft'],
      [25.5, ''],
    ],
  ],
  aim: [
    14,
    [
      [0, ''],
      [1, 'Aim'],
      [1.6, 'Aim KeyW'],
      [2.6, 'Aim KeyD'],
      [3.6, 'Aim KeyS'],
      [4.6, 'Aim KeyA'],
      [5.6, 'KeyC'],
      [5.7, ''],
      [7, 'KeyW'],
      [8, 'Aim KeyW'],
      [9, 'Aim KeyD'],
      [10, 'Aim KeyS'],
      [11, 'Aim'],
      [12, 'KeyC'],
      [12.1, 'KeyW'],
      [13.2, ''],
    ],
  ],
  taps: [
    10,
    [
      [0, ''],
      [0.5, 'KeyW'],
      [0.7, ''],
      [1.2, 'KeyW'],
      [1.35, ''],
      [1.8, 'KeyD'],
      [2, ''],
      [2.5, 'KeyA'],
      [2.8, ''],
      [3.3, 'KeyS'],
      [3.6, ''],
      [4.2, 'KeyW'],
      [5, ''],
      [5.3, 'KeyW'],
      [6, 'KeyW KeyD'],
      [6.2, 'KeyW'],
      [6.4, 'KeyW KeyA'],
      [6.6, 'KeyW'],
      [7.2, ''],
      [7.4, '', 700],
      [7.9, 'KeyW'],
      [8.8, ''],
    ],
  ],
};
{
  /* a hand that looks about: a key changes every half second or so, the mouse is never quite still */ let s = +opt('--seed', 1) * 7919;
  const r = () => (s = (s * 48271) % 2147483647) / 2147483647,
    l = [[0, '']],
    K = ['KeyW', 'KeyW', 'KeyW', 'KeyW', 'KeyW KeyA', 'KeyW KeyD', 'KeyW ShiftLeft', 'KeyW ShiftLeft', 'KeyA', 'KeyD', 'KeyS', ''];
  for (let t = 0.5, k = 'KeyW', n = 0; t < 19;) {
    if (n-- <= 0) {
      k = K[Math.floor(r() * K.length)];
      n = 1 + Math.floor(r() * 3);
    }
    const m = r() < 0.35 ? 0 : (r() - 0.5) * (r() < 0.25 ? 1800 : 500);
    l.push([+t.toFixed(2), k, Math.round(m)]);
    t += 0.15 + r() * 0.35;
  }
  l.push([19, '']);
  PLANS.mix = [20, l];
}
const BONES = ['Pelvis', 'L_Thigh', 'R_Thigh', 'L_UpperArm', 'R_UpperArm', 'Spine2', 'Head', 'L_Foot', 'R_Foot', 'L_Toe0', 'R_Toe0', 'L_Hand', 'R_Hand'];

async function stage({ BONES, DRY, HZ, place, gun }) {
  const g = window.__game,
    P = g.player,
    I = g.input,
    e = g.engine,
    V = P.position.constructor,
    draw = e.render.bind(e),
    held = new Set(),
    cam = g.camera,
    { next } = await import('/src/core/next.ts'),
    { link } = await import('/src/combat/view/link.ts');
  next.use(g, true);
  e.dynamic = false;
  let skip = true;
  e.render = (...a) => {
    if (!skip) draw(...a);
  };
  const keys = (l) => {
      I.mouse.right = l.includes('Aim');
      for (const k of [...held])
        if (!l.includes(k)) {
          held.delete(k);
          I.sim(k, false);
        }
      for (const k of l)
        if (k && k !== 'Aim' && !held.has(k)) {
          held.add(k);
          I.sim(k, true);
        }
    },
    W = 640,
    H = 480,
    c = document.createElement('canvas'),
    x = c.getContext('2d'),
    v = new V();
  c.width = W + H;
  c.height = H;
  const put = () => {
    let q = place.includes(',') ? place.split(',').map(Number) : [-213, -112.5, 1.7];
    if (place === 'street') {
      const [a, b] = g.vehicles.route({ x: 60, y: 0, z: -232 }, { x: 700, y: 0, z: -262 });
      q = [a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1])];
    }
    P.teleport(...q);
    P.camera.reset(q[2]);
    P.camera.yaw = q[2];
    P.stamina = 100;
    g.vehicles.setTraffic?.(0);
  };
  const clear = () => {
    for (const n of [...g.npcs.list]) if (Math.hypot(n.position.x - P.position.x, n.position.z - P.position.z) < 9) n.position.x += 40;
  };
  let side = 0;
  window.__steer = {
    on: () => [next.on, link.gun.eyes],
    async begin() {
      keys([]);
      put();
      if (gun) {
        const { combat } = await import('/src/combat/index.ts');
        g.settings.sights = false;
        await combat(g).guns.give(gun);
      }
      for (let i = 0; i < 90; i++) await __clock.step();
      side = P.camera.yaw;
    },
    async run([, l], i, n, shot) {
      const out = [];
      let pic = '';
      for (let j = i; j < i + n; j++) {
        let q = l[0];
        for (const r of l) if (j / HZ >= r[0]) q = r;
        const last = shot && j === i + n - 1;
        clear();
        await __clock.step(
          () => {
            keys(q[1].split(' '));
            I.mouse.dx += (q[2] ?? 0) / HZ;
            P.stamina = 100;
            skip = !last || DRY;
          },
          null,
          1000 / HZ,
        );
        const b = BONES.flatMap((k) => {
          P.rig.bone(k, v);
          return [v.x, v.y, v.z];
        });
        out.push(
          [
            j / HZ,
            P.position.x,
            P.position.y,
            P.position.z,
            P.yaw,
            P.camera.yaw,
            Math.hypot(P.velocity.x, P.velocity.z),
            cam.position.x,
            cam.position.y,
            cam.position.z,
            P.rig.steps?.at ?? -1,
            P.rig.steps?.jumps ?? 0,
            +(P.rig.steps?.down?.[0] ?? 0),
            +(P.rig.steps?.down?.[1] ?? 0),
            q[1].length,
            ...b,
          ].map((y) => +y.toFixed(4)),
        );
        side += Math.atan2(Math.sin(P.camera.yaw - side), Math.cos(P.camera.yaw - side)) * 0.05;
        if (last && !DRY) {
          const cv = e.canvas,
            put2 = (X, w) => {
              const f = Math.max(w / cv.width, H / cv.height);
              x.save();
              x.beginPath();
              x.rect(X, 0, w, H);
              x.clip();
              x.drawImage(cv, X + (w - cv.width * f) / 2, (H - cv.height * f) / 2, cv.width * f, cv.height * f);
              x.restore();
            };
          skip = false;
          draw(0);
          put2(0, W);
          const kp = cam.position.clone(),
            kq = cam.quaternion.clone(),
            kf = cam.fov;
          cam.position.set(P.position.x + Math.cos(side) * 3.6, P.position.y + 1.15, P.position.z - Math.sin(side) * 3.6);
          cam.lookAt(P.position.x, P.position.y + 0.92, P.position.z);
          cam.fov = 36;
          cam.updateProjectionMatrix();
          cam.updateMatrixWorld(true);
          skip = false;
          draw(0);
          put2(W, H);
          cam.position.copy(kp);
          cam.quaternion.copy(kq);
          cam.fov = kf;
          cam.updateProjectionMatrix();
          cam.updateMatrixWorld(true);
          x.fillStyle = '#000';
          x.fillRect(0, 0, 330, 30);
          x.fillStyle = '#ff0';
          x.font = '18px sans-serif';
          x.fillText(
            `${(j / 60).toFixed(2)}  ${q[1].replace(/Key|Left/g, '')}  mouse ${q[2] ?? 0}  ${Math.hypot(P.velocity.x, P.velocity.z).toFixed(1)} m/s`,
            8,
            22,
          );
          pic = c.toDataURL('image/jpeg', 0.85);
        }
      }
      return { out, pic };
    },
  };
}
/** What a row of steps says, in numbers. */
function tell(name, L) {
  const D = 180 / Math.PI,
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    X = (n) => 15 + BONES.indexOf(n) * 3,
    line = (l, a, b) => {
      const c = Math.cos(l[4]),
        s = Math.sin(l[4]),
        dx = l[X(a)] - l[X(b)],
        dz = l[X(a) + 2] - l[X(b) + 2];
      return Math.atan2(dx * s + dz * c, dx * c - dz * s) * D;
    };
  const go = L.filter((l) => l[6] > 1.5),
    spread = (v) => {
      const q = [...v].sort((a, b) => a - b);
      return Math.round(q[Math.floor(q.length * 0.95)] - q[Math.floor(q.length * 0.05)]);
    },
    rate = L.slice(1).map((l, i) => wrap(l[4] - L[i][4]) * HZ * D);
  let slid = 0,
    stood = 0;
  for (let i = 2; i < L.length; i++)
    for (const [f, t] of [
      [12, 'L_Toe0'],
      [13, 'R_Toe0'],
    ])
      if (L[i][f] && L[i - 1][f] && L[i - 2][f]) {
        slid += Math.hypot(L[i][X(t)] - L[i - 1][X(t)], L[i][X(t) + 2] - L[i - 1][X(t) + 2]);
        stood++;
      }
  const off = go.map((l) => {
    const i = L.indexOf(l),
      p = L[Math.max(0, i - 1)],
      d = Math.atan2(l[1] - p[1], l[3] - p[3]);
    return Math.abs(wrap(d - l[4])) * D;
  });
  let pop = 0;
  for (let i = 2; i < L.length; i++)
    for (const b of ['Pelvis', 'Spine2', 'Head']) {
      const k = X(b);
      pop = Math.max(pop, Math.hypot(...[0, 1, 2].map((j) => L[i][k + j] - 2 * L[i - 1][k + j] + L[i - 2][k + j])) * HZ * HZ);
    }
  console.log(
    name.padEnd(8),
    `hips turn ${spread(go.map((l) => line(l, 'L_Thigh', 'R_Thigh')))} deg, shoulders ${spread(go.map((l) => line(l, 'L_UpperArm', 'R_UpperArm')))}, body turns up to ${Math.round(Math.max(...rate.map(Math.abs)))} deg/s, ${rate.filter((r, i) => i && Math.sign(r) !== Math.sign(rate[i - 1]) && Math.abs(r) > 20).length} times the other way, body against his way ${Math.round(off.reduce((a, b) => a + b, 0) / off.length)} deg, standing foot slides ${((slid / Math.max(1, stood)) * HZ).toFixed(2)} m/s, other recording ${L.at(-1)[11] - L[0][11]} times, largest jump ${Math.round(pop)} m/s2`,
  );
}
const srv = await createServer({
  root,
  logLevel: 'error',
  cacheDir: path.join(os.tmpdir(), 'steer-vite-' + process.pid),
  server: { port: 5700 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 960, height: 720 } }),
    t0 = Date.now();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.addInitScript(clock);
  if (look) {
    const at = (n, enc) => execFileSync('git', ['-C', ROOT, 'show', `${look}:public/assets/characters/${n}`], { maxBuffer: 1 << 28, encoding: enc }),
      body = at('hero.glb'),
      hero = JSON.parse(at('manifest.json', 'utf8')).characters.hero;
    await p.route('**/characters/hero.glb*', (r) => r.fulfill({ body, contentType: 'model/gltf-binary' }));
    await p.route('**/characters/manifest.json*', async (r) => {
      const m = JSON.parse(fs.readFileSync(path.join(root, 'public/assets/characters/manifest.json'), 'utf8'));
      m.characters.hero = hero;
      await r.fulfill({ json: m });
    });
  }
  if (DRY)
    await p.addInitScript(() => {
      let game;
      Object.defineProperty(window, '__game', {
        configurable: true,
        get: () => game,
        set: (g) => {
          game = g;
          if (g.engine.gate) {
            g.engine.gate.first = async () => {};
            g.engine.gate.note = () => {};
          }
        },
      });
    });
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&god&t=${opt('--time', '15')}&quality=${DRY ? 'low' : opt('--quality', 'high')}${opt('--query', '')}`, {
    timeout: 90000,
  });
  await p.waitForFunction('window.__ready', null, { timeout: 600000 });
  console.log('ready after', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage, { BONES, DRY, HZ, place: opt('--place', 'street'), gun: opt('--gun') });
  for (const n of want) {
    const plan = PLANS[n],
      every = Math.max(1, Math.round(HZ / FPS)),
      L = [];
    if (!plan) {
      console.log('no scene', n);
      bad = 1;
      continue;
    }
    if (!DRY) fs.mkdirSync(path.join(OUT, n), { recursive: true });
    await p.evaluate(() => __steer.begin());
    for (let i = 0, k = 0; i < plan[0] * HZ; k++) {
      const w = DRY ? 60 : every,
        r = await p.evaluate(([a, i, n, s]) => __steer.run(a, i, n, s), [plan, i, w, !DRY]);
      L.push(...r.out);
      if (r.pic) fs.writeFileSync(path.join(OUT, n, `${String(k).padStart(5, '0')}.jpg`), Buffer.from(r.pic.split(',')[1], 'base64'));
      i += w;
    }
    fs.writeFileSync(path.join(OUT, n + '.json'), JSON.stringify(L));
    tell(n, L);
  }
  console.log('new version on, in his eyes:', JSON.stringify(await p.evaluate(() => __steer.on())), Math.round((Date.now() - t0) / 1000), 's');
} finally {
  await b.close();
  await srv.close();
  if (ref) {
    fs.rmSync(path.join(root, 'node_modules'), { force: true });
    execFileSync('git', ['-C', ROOT, 'worktree', 'remove', '--force', root]);
  }
}
process.exit(bad);
