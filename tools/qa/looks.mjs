// Whole-screen pictures of somebody who can lead: talking distance, the whole body, walking, running, getting into a car, aiming. The clock is moved by hand; works in the cloud, about two minutes.
// node tools/qa/looks.mjs roya,ali,latif [--out dir] [--only talk,walk] [--at x,z,yaw] [--hour 16.2] [--bare: no town, loads in a minute]   with a dev server at URL_BASE (http://localhost:5199)
import fs from 'fs';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const who = process.argv[2] ?? 'roya',
  opt = (k, d) => {
    const i = process.argv.indexOf('--' + k);
    return i < 0 ? d : process.argv[i + 1];
  },
  out = opt('out', 'work/looks'),
  only = opt('only', '').split(',').filter(Boolean),
  [X, Z, YAW] = opt('at', '-117,263,0').split(',').map(Number);
fs.mkdirSync(out, { recursive: true });
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1600, height: 900 } });
await p.routeWebSocket(/.*/, () => {});
p.on('pageerror', (e) => console.log('ERROR', e.message));
p.on('console', (m) => {
  if (m.type() === 'error' && !/404/.test(m.text())) console.log('error', m.text().slice(0, 300));
});
await p.addInitScript(clock);
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&notraffic${process.argv.includes('--bare') ? '&only=player' : ''}&t=${opt('hour', 16.2)}`);
await p.waitForFunction('window.__ready', null, { timeout: 400000 });
await p.evaluate(
  async ([X, Z, YAW]) => {
    let who = 'jan';
    const C = window.__clock,
      g = window.__game,
      P = g.player,
      e = g.engine,
      draw = e.render.bind(e),
      { combat } = await import('/src/combat/index.ts'),
      { KIT } = await import('/src/game/team/skills.ts'),
      w = combat(g);
    await C.take();
    e.dynamic = false;
    e.gate.on = false;
    let want = false,
      eye = null;
    e.render = (dt) => {
      if (!want) return;
      if (eye) {
        const c = g.camera,
          [from, look, fov] = eye();
        c.position.set(...from);
        c.fov = fov;
        c.up.set(0, 1, 0);
        c.updateProjectionMatrix();
        c.lookAt(...look);
        c.updateMatrixWorld();
        for (const m of [...P.rig.full, ...P.rig.low]) for (const q of [m.material].flat()) q.colorWrite = q.depthWrite = true;
      }
      draw(dt);
    };
    const go = async (s, f) => {
        for (let i = 0; i < s * 60; i++) await C.step(f);
      },
      wait = async (q) => {
        let d = false;
        void q.then(() => {
          d = true;
        });
        while (!d) await C.step();
      },
      home = () => {
        P.teleport(X, Z, YAW);
        P.camera.reset(YAW);
      };
    /* round him: angle from his face, metres, height, what it looks at */ const round =
      (a, far, up, mid, fov, on = 0) =>
      () => {
        const q = P.position,
          y = P.yaw + a,
          m = [q.x + Math.sin(P.yaw) * on, q.z + Math.cos(P.yaw) * on];
        return [[m[0] + Math.sin(y) * far, q.y + up, m[1] + Math.cos(y) * far], [m[0], q.y + mid, m[1]], fov];
      };
    g.npcs.setAmbient(0);
    w.calm(1e6);
    await go(1);
    window.__who = async (h) => {
      who = h;
      if (P.vehicle) {
        g.vehicles.exit();
        await go(4);
      }
      w.guns.clear();
      await wait(g.missions.lead.lead(h));
      home();
      await go(2);
    };
    const key = (k, on) => g.input.sim(k, on),
      S = {
        talk: async () => {
          await go(2.2);
          return round(0.38, 1.25, (1.62 * P.rig.def.height) / 1.7, (1.5 * P.rig.def.height) / 1.7, 36);
        },
        whole: async () => {
          await go(2.2);
          return round(-0.55, 3.4, 1.35, 0.9, 36);
        },
        back: async () => {
          await go(1);
          return round(2.7, 3.2, 1.5, 0.95, 36);
        },
        game: async () => {
          await go(1);
          return null;
        },
        walk: async () => {
          P.walking = true;
          key('KeyW', true);
          await go(2.1);
          P.walking = false;
          return round(1.0, 3.2, 1.3, 0.92, 38, 0.2);
        },
        run: async () => {
          key('ShiftLeft', true);
          key('KeyW', true);
          await go(1.7);
          return round(0.9, 3.6, 1.3, 0.92, 38, 0.2);
        },
        car: async (k) => {
          if (!k) {
            window.__v = g.vehicles.spawn('corolla', { id: 'looks', x: X + 2.4 * Math.cos(YAW), z: Z - 2.4 * Math.sin(YAW), yaw: YAW, story: true });
            await go(2);
            key('KeyF', true);
            await go(0.12);
            key('KeyF', false);
            await go(0.7);
          } else await go(0.7);
          const v = window.__v,
            l = v.left,
            f = v.fwd,
            q = v.position;
          const s = Math.sign((P.position.x - q.x) * l.x + (P.position.z - q.z) * l.z) || 1;
          window.__s ??= s;
          const t = window.__s;
          return () => [
            [q.x + l.x * 3.4 * t + f.x * 1.9, q.y + 1.55, q.z + l.z * 3.4 * t + f.z * 1.9],
            [q.x + l.x * 0.9 * t, q.y + 0.85, q.z + l.z * 0.9 * t],
            46,
          ];
        },
        aim: async () => {
          for (const a of KIT[who] ?? [{ gun: 'ak' }]) await wait(w.guns.give(a.gun, { ...a, draw: a === (KIT[who] ?? [a])[0] }));
          g.settings.sights = false;
          await go(1.6);
          g.input.mouse.right = true;
          await go(1.4);
          return round(0.75, 2.5, 1.5, 1.2, 40);
        },
        side: async () => {
          await go(0.2);
          return round(-0.75, 2.5, 1.5, 1.2, 40);
        },
        over: async () => {
          return null;
        },
      };
    window.__pic = async (n, k) => {
      const G = document.querySelector('.c-glass');
      if (G) G.style.visibility = /aim|side/.test(n) ? 'hidden' : '';
      key('KeyW', false);
      key('ShiftLeft', false);
      if (!k && n !== 'over' && n !== 'side') {
        g.input.mouse.right = false;
        if (P.vehicle) {
          g.vehicles.exit();
          await go(4);
        }
        window.__v?.remove();
        window.__v = window.__s = null;
        if (n !== 'aim') w.guns.clear();
        home();
        await go(0.6);
      }
      eye = await S[n](k);
      want = true;
      for (let i = 0; i < 3; i++) await C.step();
      want = false;
    };
  },
  [X, Z, YAW],
);
for (const h of who.split(',')) {
  await p.evaluate((h) => window.__who(h), h);
  for (const [n, k] of [
    ['talk', 1],
    ['whole', 1],
    ['back', 1],
    ['game', 1],
    ['walk', 1],
    ['run', 1],
    ['car', 5],
    ['aim', 1],
    ['side', 1],
    ['over', 1],
  ])
    if (!only.length || only.includes(n) || (/over|side/.test(n) && only.includes('aim')))
      for (let i = 0; i < k; i++) {
        await p.evaluate(([n, i]) => window.__pic(n, i), [n, i]);
        const f = `${out}/${h}_${n}${k > 1 ? i + 1 : ''}.jpg`;
        await p.screenshot({ path: f, type: 'jpeg', quality: 88 });
        console.log(f);
      }
}
await b.close();
