// Q held beside the end of a wall and behind a low one, in numbers and pictures: MOVES=ajian node tools/qa/corner.mjs <outdir> [left,right,low90,low105,low118,none,hillright,hillleft] [--who roya] [--every n]
// Only ground and people are loaded, the clock is moved by hand, 60 steps a second. `none`: no end in reach, Q stays the guard.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const [, , out = 'work/corner', want = 'left,right,low90,low105,low118,none', ...more] = process.argv,
  opt = (n, d) => (more.includes('--' + n) ? more[more.indexOf('--' + n) + 1] : d),
  ROOT = path.resolve(import.meta.dirname, '../..');
fs.mkdirSync(out, { recursive: true });
async function stage(who) {
  const g = window.__game, I = g.input, T = window.THREE, P = g.player, C = window.__clock, e = g.engine, draw = e.render.bind(e);
  let look = null;
  e.dynamic = false;
  e.render = (dt) => { if (look) { look(); draw(dt); } };
  g.missions = new Proxy(g.missions, { get: (t, k) => (k === 'life' ? null : t[k]) });
  g.npcs.setAmbient?.(0);
  if (who !== 'jan') { let ok = false; void P.become(who).then(() => (ok = true)); for (let i = 0; i < 900 && !ok; i++) await C.step(); }
  const X = 300.3, Z = -236.4, yaw = Math.PI / 2, v = new T.Vector3(), things = [];
  const box = (x, z, h, hx, hz) => {
    const y = g.world.floorAt(x, z), col = g.physics.staticBox(x, y + h / 2, z, hx, h / 2, hz), m = new T.Mesh(new T.BoxGeometry(hx * 2, h, hz * 2), new T.MeshStandardMaterial({ color: 0x8a6f4f, roughness: 1 }));
    m.position.set(x, y + h / 2, z);
    g.scene.add(m);
    things.push(() => (g.physics.world.removeCollider(col, false), m.removeFromParent()));
  };
  /* a slope of `deg` under her, up towards the wall or along it */ const hill = (deg, along) => {
    const col = g.physics.staticBox(X, g.world.floorAt(X, Z) + 0.9, Z, 5, 0.5, 5), a = (deg * Math.PI) / 360, q = { x: along ? Math.sin(a) : 0, y: 0, z: along ? 0 : Math.sin(a), w: Math.cos(a) }, m = new T.Mesh(new T.BoxGeometry(10, 1, 10), new T.MeshStandardMaterial({ color: 0x9a8a66, roughness: 1 }));
    col.setRotation(q);
    m.position.copy(col.translation());
    m.quaternion.copy(q);
    g.scene.add(m);
    const c = col.translation(), t = Math.tan((deg * Math.PI) / 180), top = c.y + 0.5 / Math.cos((deg * Math.PI) / 180), floor = (x, z) => (Math.abs(x - X) < 4.5 && Math.abs(z - Z) < 4.5 ? top + (along ? -(z - Z) : x - X) * t : null);
    g.world.floors.push(floor);
    things.push(() => (g.physics.world.removeCollider(col, false), m.removeFromParent(), g.world.floors.splice(g.world.floors.indexOf(floor), 1)));
  };
  const W = 0.75; /* from her to the wall's face */
  const S = {
    left: { wall: () => box(X + W + 0.15, Z - 0.45 + 2, 2.6, 0.15, 2), from: [1.9, -2.6], side: -1 },
    right: { wall: () => box(X + W + 0.15, Z + 0.45 - 2, 2.6, 0.15, 2), from: [1.9, 2.6], side: 1 },
    low90: { wall: () => box(X + W + 0.15, Z, 0.9, 0.15, 2.5), from: [0.4, -3.2], side: 0 },
    low105: { wall: () => box(X + W + 0.15, Z, 1.05, 0.15, 2.5), from: [0.4, -3.2], side: 0 },
    low118: { wall: () => box(X + W + 0.15, Z, 1.18, 0.15, 2.5), from: [0.4, -3.2], side: 0 },
    hillright: { hill: [16, false], wall: () => box(X + W + 0.15, Z + 0.45 - 2, 4.6, 0.15, 2), from: [1.9, 2.6], side: 1 },
    hillleft: { hill: [16, true], wall: () => box(X + W + 0.15, Z - 0.45 + 2, 4.6, 0.15, 2), from: [1.9, -2.6], side: -1 },
    none: { wall: () => box(X + W + 0.15, Z, 2.6, 0.15, 4), from: [-0.4, -3.2], side: 0 },
  };
  const cv = document.createElement('canvas'), x2 = cv.getContext('2d'), PW = 300, PH = 300;
  window.__corner = async (name, every) => {
    for (const f of things.splice(0)) f();
    const s = S[name], N = 230, f = [];
    if (s.hill) hill(...s.hill);
    await C.step();
    P.respawn?.(X, Z, yaw); P.teleport(X, Z, yaw); P.camera.yaw = yaw; P.camera.pitch = -0.1;
    s.wall();
    look = () => {};
    for (let i = 0; i < 60; i++) await C.step();
    look = null;
    cv.width = PW * 8; cv.height = Math.ceil((2 * N) / every / 8) * PH;
    let k = 0;
    const mid = new T.Vector3(X + 0.45, P.position.y + 0.9, Z + s.side * 0.45);
    for (let i = 0; i < N; i++) {
      if (i === 10) I.sim('KeyQ', true);
      if (i === 150) I.sim('KeyQ', false);
      const shot = i % every === 0;
      await C.step(null, () => {
        const r = P.rig, b = (n) => r.bone(n, v).toArray();
        f.push({ i, feet: [b('L_Toe0'), b('R_Toe0')], head: b('Head'), hands: [b('L_Hand'), b('R_Hand')], pel: b('Pelvis'), p: P.position.toArray(), yaw: P.yaw, miss: [0, 1].map((q) => [r.palms[q].w, r.palms[q].miss]), guard: !!P.guarding, over: r.over.map((o) => o.c.name) });
      });
      /* first what the player sees, then from beside her */ for (const own of shot ? [true, false] : []) {
        const c = g.camera, had = [c.position.clone(), c.quaternion.clone(), c.fov];
        if (!own) {
          for (const m of [...P.rig.full, ...P.rig.low]) for (const q of [m.material].flat()) q.colorWrite = q.depthWrite = true;
          c.position.set(mid.x + s.from[0], mid.y + 0.9, mid.z + s.from[1]);
          c.fov = 38; c.up.set(0, 1, 0); c.lookAt(mid);
          c.updateProjectionMatrix(); c.updateMatrixWorld();
        }
        draw(0.001);
        const a = (k % 8) * PW, d = Math.floor(k / 8) * PH, E = e.canvas, w = Math.min(E.width, E.height);
        k++;
        x2.drawImage(E, (E.width - w) / 2, (E.height - w) / 2, w, w, a, d, PW, PH);
        x2.fillStyle = '#000'; x2.font = '15px sans-serif'; x2.fillText(`${((i - 10) / 60).toFixed(2)}${own ? ' own' : ''}`, a + 5, d + 16);
        c.position.copy(had[0]); c.quaternion.copy(had[1]); c.fov = had[2]; c.updateProjectionMatrix(); c.updateMatrixWorld();
      }
    }
    look = null;
    return { f, wall: X + W, end: Z + s.side * 0.45, top: P.position.y + (name.startsWith('low') ? name.slice(3) / 100 : 2.6), side: s.side, sheet: cv.toDataURL('image/jpeg', 0.88) };
  };
}
const srv = await createServer({ root: ROOT, logLevel: 'error', cacheDir: path.join(ROOT, 'node_modules/.vite-react'), server: { port: 5480 + Math.floor(Math.random() * 90), hmr: false } });
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 480, height: 360 } });
  p.on('pageerror', (e) => console.log('ERROR', e.message, e.stack?.slice(0, 400)));
  p.on('console', (m) => m.type() === 'error' && !/404|ReadPixels/.test(m.text()) && console.log('error:', m.text().slice(0, 300)));
  await p.addInitScript(clock);
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=10&crowd=0&quality=low&off=nature,heritage,town,animals,air,tracks,vehicles,audio,missions,occupied,planes`, { timeout: 120000 });
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage, opt('who', 'roya'));
  for (const n of want.split(',')) {
    const r = await p.evaluate(([n, e]) => __corner(n, e), [n, +opt('every', 10)]), f = r.f;
    fs.writeFileSync(`${out}/${n}.jpg`, Buffer.from(r.sheet.split(',')[1], 'base64'));
    fs.writeFileSync(`${out}/${n}.json`, JSON.stringify(f));
    const rest = Math.min(...f.map((q) => Math.min(q.feet[0][1], q.feet[1][1])));
    let most = 0, when = 0, jerk = 0, jt = 0;
    f.forEach((q, i) => {
      if (i < 2) return;
      for (const k of [0, 1]) { const a = q.feet[k], o = f[i - 1].feet[k], s = Math.hypot(a[0] - o[0], a[2] - o[2]) * 60 * Math.max(0, 1 - Math.max(0, a[1] - rest) / 0.03); if (s > most) (most = s), (when = i); }
      const j = Math.hypot(...[0, 1, 2].map((c) => q.head[c] - 2 * f[i - 1].head[c] + f[i - 2].head[c])) * 3600;
      if (j > jerk) (jerk = j), (jt = i);
    });
    const held = f.slice(90, 150), m = (g) => Math.max(...held.map(g));
    console.log(n.padEnd(7), 'clips', [...new Set(f.flatMap((q) => q.over))].join(' '), '| guard', f.some((q) => q.guard), `| eyes past the end ${(Math.max(...held.map((q) => r.side * (q.head[2] - r.end))) * 100).toFixed(0)} cm, head to the wall ${(Math.min(...held.map((q) => r.wall - q.head[0])) * 100).toFixed(0)} cm, hips ${(Math.min(...held.map((q) => r.wall - q.pel[0])) * 100).toFixed(0)}, head up ${(m((q) => q.head[1] - q.p[1]) * 100).toFixed(0)} | hands off by ${[0, 1].map((k) => (held.at(-1).miss[k][0] > 0.5 ? (m((q) => q.miss[k][1]) * 100).toFixed(1) + ' cm' : '-')).join(' ')} | most a wrist is in the wall ${(Math.max(0, ...f.flatMap((q) => q.hands.map((h) => (h[1] < r.top && (!r.side || r.side * (h[2] - r.end) < 0) ? h[0] - r.wall : 0)))) * 100).toFixed(0)} cm | foot slides ${most.toFixed(2)} m/s at ${((when - 10) / 60).toFixed(2)} | head jerk ${jerk.toFixed(0)} at ${((jt - 10) / 60).toFixed(2)}`);
  }
} finally {
  await b.close();
  await srv.close();
}
