// Jan peeks, slides and sits, as rows of pictures with the clock moved by hand: node tools/qa/moves.mjs <outdir> [old|new] [scene,...]
// Each picture is drawn twice where it says so: from beside him, and as the player sees it.
import fs from 'fs';
import { createServer } from 'vite';
import { launch, ROOT as _ } from './browser.mjs';
import { clock } from './clock.mjs';
import path from 'path';
const [, , out = 'work/moves', ver = 'old', want = ''] = process.argv;
fs.mkdirSync(out, { recursive: true });
const srv = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  logLevel: 'error',
  cacheDir: process.env.VITE_CACHE,
  server: { port: 5600 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch(),
  t0 = Date.now(),
  log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
async function stage() {
  const g = __game,
    P = g.player,
    I = g.input,
    T = P.position.constructor,
    C = __clock,
    { combat } = await import('/src/combat/index.ts'),
    w = combat(g),
    held = new Set(),
    e = g.engine,
    draw = e.render.bind(e),
    cam = g.camera;
  let skip = true,
    side = null;
  g.engine.dynamic = false;
  g.settings.help = 0;
  const keys = (s) => {
    const l = s.split(' ').filter(Boolean);
    I.mouse.right = l.includes('Aim');
    for (const k of [...held])
      if (!l.includes(k)) {
        held.delete(k);
        I.sim(k, false);
      }
    for (const k of l)
      if (k !== 'Aim' && !held.has(k)) {
        held.add(k);
        I.sim(k, true);
      }
  };
  e.render = (...a) => {
    if (skip) return;
    if (!side) return draw(...a);
    const keep = [cam.position.clone(), cam.quaternion.clone(), cam.fov],
      [ang, far, up] = side,
      y = P.yaw + ang,
      q = P.root.position,
      hid = [];
    P.root.traverse((o) => {
      if (o.isMesh)
        for (const m of [o.material].flat())
          if (!m.colorWrite && m.name !== 'shade') {
            m.colorWrite = m.depthWrite = true;
            hid.push(m);
          }
    });
    cam.position.set(q.x + Math.sin(y) * far, q.y + up, q.z + Math.cos(y) * far);
    cam.lookAt(q.x, q.y + 0.75, q.z);
    cam.fov = 40;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    draw(...a);
    for (const m of hid) m.colorWrite = m.depthWrite = false;
    cam.position.copy(keep[0]);
    cam.quaternion.copy(keep[1]);
    cam.fov = keep[2];
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  };
  const put = (x, z, yaw) => {
    P.teleport(x, z, yaw);
    P.camera.reset(yaw);
    P.camera.yaw = yaw;
    P.camera.pitch = -0.03;
    P.crouching = false;
    P.stamina = 100;
  };
  window.__film = {
    g,
    P,
    w,
    put,
    async run({ plan, secs, at, sides, W = 480, H = 270 }) {
      const c = document.createElement('canvas'),
        x = c.getContext('2d'),
        n = [];
      c.width = W * at.length;
      c.height = H * sides.length;
      let k = 0;
      const cv = e.canvas;
      const say = [];
      for (let i = 0; i <= secs * 60 && k < at.length; i++) {
        let q = '';
        for (const [t, v] of plan) if (i / 60 >= t) q = v;
        const now = i / 60 >= at[k] - 1e-6;
        const h0 = P.position.clone();
        await C.step(() => {
          keys(q);
          skip = true;
          if (now) {
            skip = false;
            side = sides[0];
          }
        });
        say.push(Math.hypot(P.velocity.x, P.velocity.z));
        if (now) {
          for (let j = 0; j < sides.length; j++) {
            side = sides[j];
            skip = false;
            e.render(0);
            const f = Math.min(cv.width / W, cv.height / H);
            x.drawImage(cv, (cv.width - W * f) / 2, (cv.height - H * f) / 2, W * f, H * f, k * W, j * H, W, H);
          }
          skip = true;
          x.fillStyle = '#fff';
          x.font = '15px sans-serif';
          x.fillText(`${(i / 60).toFixed(2)} s ${q.replace(/Key|Left/g, '')}  ${say.at(-1).toFixed(1)} m/s`, k * W + 6, 18);
          n.push([+(i / 60).toFixed(2), P.crouching, P.skid.on, +P.lean.toFixed(2), +P.position.y.toFixed(2), +P.camera.yaw.toFixed(2)]);
          k++;
        }
      }
      keys('');
      for (let i = 0; i < 60; i++) await C.step();
      return { pic: c.toDataURL('image/jpeg', 0.88), n, way: say.reduce((a, v) => a + v / 60, 0) };
    },
  };
}
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => log('PAGEERROR', e.stack?.slice(0, 600)));
  p.on('console', (m) => {
    if (m.type() === 'error') log('ERROR', m.text().slice(0, 400));
  });
  await p.addInitScript(clock);
  await p.addInitScript(() => {
    let game;
    /* without a graphics chip the warm-up alone takes minutes */ Object.defineProperty(window, '__game', {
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
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&god&t=10&quality=low&${ver === 'old' ? 'range=ak' : 'try=post&v=new&place=new'}`, { timeout: 90000 });
  await p.waitForFunction('window.__ready', null, { timeout: 500000 });
  log('ready');
  await p.waitForTimeout(6000);
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage);
  log(
    'stage',
    await p.evaluate(async () => {
      for (let i = 0; i < 120; i++) await __clock.step();
      const { P, w } = __film;
      return [P.position.toArray(), P.yaw, P.state, !!w.guns.now, w.guns.own.map((o) => o.gun.id), P.rig.lib.clips.has('slide_in')];
    }),
  );
  const S = JSON.parse(fs.readFileSync(process.env.SCENES, 'utf8'));
  for (const [n, s] of Object.entries(S)) {
    if (want && !want.split(',').includes(n)) continue;
    await p.evaluate(async (s) => {
      const F = __film,
        P = F.P;
      if (s.pre) await (0, eval)(`(async()=>{${s.pre}})()`);
      if (s.put) F.put(...s.put);
      for (let i = 0; i < 60; i++) await __clock.step();
    }, s);
    const r = await p.evaluate((s) => __film.run(s), s);
    fs.writeFileSync(`${out}/${ver}_${n}.jpg`, Buffer.from(r.pic.split(',')[1], 'base64'));
    log(n, 'way', r.way.toFixed(1), JSON.stringify(r.n));
  }
} finally {
  await b.close();
  await srv.close();
}
process.exit(0);
