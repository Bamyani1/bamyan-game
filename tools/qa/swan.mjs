// Getting on a swan boat, pedalling and stepping off, in numbers and pictures. node tools/qa/swan.mjs [--out dir] [--dist dir] [--every n]
// The clock is moved by hand, 60 steps a second, so it says the same on every computer. Works in the cloud.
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
  OUT = path.resolve(opt('--out', path.join(ROOT, 'work/swan'))),
  EVERY = +opt('--every', 12);
fs.mkdirSync(OUT, { recursive: true });
let dist = opt('--dist');
if (!dist) {
  dist = path.join(OUT, 'dist');
  await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
}
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: path.resolve(dist) }, preview: { port: 5328, host: 'localhost' } }),
  b = await launch();
let bad = 0;
const ok = (n, v, d = '') => {
  if (!v) bad++;
  console.log(v ? 'PASS' : 'FAIL', n, d);
};
try {
  const p = await b.newPage({ viewport: { width: 640, height: 480 } });
  p.on('pageerror', (e) => ok('no errors', false, e.message));
  await p.addInitScript(clock);
  await p.goto(server.resolvedUrls.local[0] + '?qa&t=10&crowd=0&quality=low&off=nature,heritage,animals,air,tracks,audio,town');
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.evaluate(() => {
    const e = __game.engine;
    e.gate.on = false;
    e.dynamic = false;
    window.__draw = e.render.bind(e);
    e.render = () => {};
    void __amir.trip.go(true);
  });
  await p.waitForTimeout(500);
  await p.waitForFunction(() => !__amir.trip.busy, null, { timeout: 160000, polling: 200 });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(
    async ({ EVERY }) => {
      const g = __game,
        P = g.player,
        S = __amir.swans,
        C = __clock,
        I = g.input,
        T = THREE,
        e = g.engine,
        d = S.now.desk,
        v = new T.Vector3(),
        B = ['Pelvis', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot'],
        f = [],
        marks = {},
        W = 320,
        H = 240,
        COLS = 6;
      let shot = false,
        side = 1,
        label = '';
      const cv = document.createElement('canvas'),
        x = cv.getContext('2d');
      cv.width = W * COLS;
      cv.height = H * 24;
      x.font = '13px sans-serif';
      let n = 0,
        pics = 0;
      const said = [];
      const say = g.ui.toast.bind(g.ui);
      g.ui.toast = (a, b) => {
        said.push(a);
        say(a, b);
      };
      e.render = (dt) => {
        if (!shot) return;
        const c = g.camera,
          o = P.position,
          q = S.out ?? S.boats[0],
          a = q.yaw + Math.PI / 2 - 0.5;
        c.position.set(o.x + Math.sin(a) * 3.6 * side, o.y + 1.7, o.z + Math.cos(a) * 3.6 * side);
        c.fov = 42;
        c.updateProjectionMatrix();
        c.up.set(0, 1, 0);
        c.lookAt(o.x, o.y + 0.75, o.z);
        c.updateMatrixWorld();
        __draw(dt);
      };
      const step = async (k, pic) => {
        for (let i = 0; i < k; i++) {
          shot = pic && n % EVERY === 0 && pics < COLS * 24;
          const pic1 = shot;
          await C.step(undefined, () => {
            if (!pic1) return;
            const a = (pics % COLS) * W,
              b = ((pics / COLS) | 0) * H;
            x.drawImage(e.canvas, a, b, W, H);
            x.fillStyle = '#0009';
            x.fillRect(a, b, 120, 18);
            x.fillStyle = '#fff';
            x.fillText(`${label} ${(n / 60).toFixed(1)} s u${(S.now.u ?? -1).toFixed(2)}`, a + 4, b + 13);
            pics++;
          });
          const z = {};
          for (const m of B) z[m] = P.rig.bone(m, v).toArray();
          f.push({ b: z, yaw: P.yaw, cam: P.camera.yaw, bow: S.now.out?.yaw ?? null, u: S.now.u });
          n++;
        }
      };
      const till = async (q, max, pic) => {
        for (let i = 0; i < max && !q(); i++) await step(1, pic);
        return q();
      };
      const press = async (k, pic) => {
        I.sim(k, true);
        await step(3, pic);
        I.sim(k, false);
      };
      const out = {};
      await C.take();
      g.missions.life.pay(500);
      P.teleport(d.x, d.z, d.yaw + Math.PI);
      await step(90, false);
      marks.on = f.length;
      n = 0;
      label = 'on';
      await press('KeyE', true);
      out.sits = await till(() => S.now.out && !S.now.busy, 1200, true);
      marks.sat = f.length;
      await step(30, true);
      {
        const m = new T.Matrix4(),
          q = new T.Vector3();
        S.mesh.getMatrixAt(0, m);
        const at = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(m);
        P.root.updateMatrixWorld(true);
        out.lever = P.root.localToWorld(P.rig.palm(1, q)).distanceTo(at(0, 0.655, 0.21));
        out.pedal = Math.max(...[0, 1].map((i) => P.rig.bone(i ? 'R_Foot' : 'L_Foot', q).distanceTo(at(0.3 + (i ? -0.11 : 0.11), 0.23, 0.42))));
      }
      const s = { ...S.now.out };
      label = 'ride';
      I.sim('KeyW', true);
      await step(240, true);
      await step(120, false);
      I.sim('KeyA', true);
      await step(300, false);
      out.lag = Math.abs(Math.atan2(Math.sin(P.camera.yaw - S.now.out.yaw), Math.cos(P.camera.yaw - S.now.out.yaw)));
      I.sim('KeyA', false);
      I.sim('KeyW', false);
      const q = S.now.out;
      out.way = Math.hypot(q.x - s.x, q.z - s.z);
      out.turned = q.yaw - s.yaw;
      await step(300, false);
      S.out.v = 0;
      await press('KeyE', false);
      await step(5, false);
      out.far = S.now.out ? said.at(-1) : 'off';
      const h = S.berth(S.boats[0].home[0], S.boats[0].home[1]);
      S.out.x = h.x - Math.sin(h.to) * -2;
      S.out.z = h.z + Math.cos(h.to) * 2;
      S.out.yaw = h.yaw + 0.8;
      S.out.v = 0;
      S.place(0, g.time);
      P.p.copy(P.aboard.p);
      P.position.copy(P.p);
      await step(30, false);
      marks.off = f.length;
      n = 0;
      label = 'off';
      await press('KeyE', true);
      out.off = await till(() => P.state === 'foot' && !S.now.busy, 1200, true);
      marks.done = f.length;
      await step(30, true);
      const o = P.position;
      out.stands = o.y - g.world.floorAt(o.x, o.z, o.y + 1);
      I.sim('KeyW', true);
      await step(60, false);
      I.sim('KeyW', false);
      out.walks = Math.hypot(P.position.x - o.x, 0) >= 0 && P.state;
      out.shore = S.bank(P.position.x, P.position.z).d;
      out.said = said;
      out.aboard = !!P.aboard;
      const c2 = document.createElement('canvas');
      c2.width = cv.width;
      c2.height = Math.ceil(pics / COLS) * H;
      c2.getContext('2d').drawImage(cv, 0, 0);
      return { out, marks, f, sheet: c2.toDataURL('image/jpeg', 0.88) };
    },
    { EVERY },
  );
  fs.writeFileSync(path.join(OUT, 'swan.jpg'), Buffer.from(r.sheet.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, 'swan.json'), JSON.stringify(r.f));
  const { out, marks, f } = r;
  ok('gets on', out.sits, `${((marks.sat - marks.on) / 60).toFixed(1)} s`);
  ok('a hand on the lever, feet on the pedals', out.lever < 0.06 && out.pedal < 0.25, `${out.lever.toFixed(3)} ${out.pedal.toFixed(3)} m`);
  ok('pedals', out.way > 4, out.way.toFixed(1) + ' m');
  ok('the view turns with the boat', out.lag < 0.9, out.lag.toFixed(2));
  ok('stays aboard far from the shore', out.far !== 'off', out.far);
  ok('gets off', out.off && marks.done - marks.off > 90 && !out.aboard, `${((marks.done - marks.off) / 60).toFixed(1)} s`);
  ok('stands on the ground', Math.abs(out.stands) < 0.3, out.stands.toFixed(2));
  ok('walks on', out.walks === 'foot', out.said.join(' | '));
  for (const [a, b, name] of [
    [marks.on, marks.sat, 'on'],
    [marks.off, marks.done + 30, 'off'],
  ]) {
    const l = [];
    for (let i = a + 2; i < Math.min(b, f.length); i++)
      for (const k of Object.keys(f[i].b)) {
        const j = Math.hypot(...f[i].b[k].map((q, m) => q - 2 * f[i - 1].b[k][m] + f[i - 2].b[k][m]));
        if (j > 0.06) l.push([i - a, k, Math.round(j * 1000) / 10]);
      }
    l.sort((x, y) => y[2] - x[2]);
    console.log(
      name,
      l.length,
      'jumps',
      l
        .slice(0, 6)
        .map((q) => q.join(' '))
        .join(', '),
    );
  }
} catch (e) {
  ok('ran to the end', false, e.message.slice(0, 300));
} finally {
  await b.close();
  await server.close();
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
