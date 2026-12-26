// The gun of the test fight in the whole game, picture by picture with a clock of its own: numbers (nothing drawn) and, with --pics, sheets. Needs the camera's part joined.
// node tools/qa/gungame.mjs <outdir> [--pics draw,shots,load,sprint,away,last,aim,hud] [--hour 21.6] [--quality low] [--gun enfield] [--mission s01_night --step 4: there, where he stands, instead of the test fight] [--fresh: what goes to the chip for the first time, and who sent it] [--lean: without trees and animals, fits beside another game in 16 GB]
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  OUT = path.resolve(av[0] ?? 'work/gungame'),
  PICS = opt('--pics', '');
fs.mkdirSync(OUT, { recursive: true });
process.env.LONG ??= '45';
async function stage([gun, mission]) {
  const g = window.__game,
    I = g.input,
    P = g.player,
    c = P.camera,
    T = window.THREE,
    C = window.__clock,
    { next } = await import('/src/core/next.ts'),
    { link } = await import('/src/combat/view/link.ts'),
    war = (await import('/src/combat/index.ts')).combat(g),
    S = war.guns,
    V = () => new T.Vector3(),
    G = link.gun,
    L = link.cam,
    e = g.engine,
    draw = e.render.bind(e),
    held = new Set(),
    view = window.__gunview;
  e.dynamic = false;
  e.render = () => {};
  const keys = (l) => {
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
  if (window.__fresh) {
    const R = e.renderer,
      d = R.renderBufferDirect;
    R.renderBufferDirect = function (c, sc, ge, m, o, k) {
      const l = [];
      for (let q = o; q && l.length < 4; q = q.parent) l.push(q.name || q.type);
      window.__fresh.draws = `${sc ? 'seen' : 'shadow'} ${l.join(' in ')}, ${m.name || m.type}`;
      d.call(R, c, sc, ge, m, o, k);
      window.__fresh.draws = '';
    };
  }
  let mouse = '';
  const buttons = (b) => {
    I.mouse.right = b.includes('r');
    const l = b.includes('l');
    if (l && !mouse.includes('l')) I.mouse.leftHit = true;
    I.mouse.left = l;
    mouse = b;
  };
  const step = async (k = '', b = '', dx = 0, dy = 0) => {
      if (mission) P.health = 100;
      else for (const f of [...war.men]) f.remove();
      for (const v of [...g.vehicles.list])
        if (v !== window.__post?.car && v !== window.__post?.parked && Math.hypot(v.position.x - P.position.x, v.position.z - P.position.z) < 25) v.remove?.();
      keys(k.split(' ').filter(Boolean));
      buttons(b);
      I.mouse.dx += dx;
      I.mouse.dy += dy;
      await C.step();
    },
    run = async (n, k, b, f) => {
      for (let i = 0; i < n; i++) {
        await step(k, b);
        f?.(i);
      }
    };
  const X = +(new URLSearchParams(location.search).get('x') ?? 300.2),
    Z = +(new URLSearchParams(location.search).get('z') ?? -236.3),
    Y = Math.PI / 2;
  const begin = async (v = 'new') => {
    keys([]);
    buttons('');
    if (mission) {
      if (S.now) S.draw(null);
      for (const w of S.own) Object.assign(w, v === 'last' ? { rounds: 1, spare: 0 } : { rounds: 3, spare: 20 });
      await run(70);
      return;
    }
    next.version = v;
    P.respawn(X, Z, Y);
    P.teleport(X, Z, Y, g.world.floorAt(X, Z));
    g.emit('next:change', {});
    if (S.own[0]?.gun.id !== gun) {
      S.clear();
      await S.give(gun, { spare: 240, draw: false });
    }
    P.crouching = false;
    P.stamina = 100;
    c.yaw = Y;
    c.pitch = -0.05;
    await run(45);
  };
  const until = async (n, k, b, f) => {
    for (let i = 1; i <= n; i++) {
      await step(k, b);
      if (f()) return +(i / 60).toFixed(3);
    }
    return null;
  };
  const N = {
    async draw(o) {
      await begin();
      o['gun on his back, view behind him'] = !S.now && L.into === 0;
      await step('KeyV');
      o['V: in his eyes after s'] = await until(60, '', '', () => L.into >= 1);
      await begin();
      await step('KeyV', 'l');
      o['V with the trigger held: first shot after s'] = await until(90, '', 'l', () => S.own[0].rounds < 30);
      await begin();
      o['gun away, trigger pressed: first shot after s'] = await until(90, '', 'l', () => S.own[0].rounds < 30);
      await begin();
      let n = await until(90, '', 'r', () => view.arms.k >= 1);
      o['gun away, right button: sights up after s'] = n;
      await run(30, '', '');
      o['sights down again: s'] = null;
      await step('', 'r');
      o['sights up from the hip, s'] = await until(60, '', 'r', () => view.arms.k >= 1);
      await run(40);
      await step('KeyV');
      o['V again: gun on his back after s'] = await until(90, '', '', () => !S.now);
      o['... and behind him'] = L.into;
    },
    async aimed(o) {
      await begin();
      await step('KeyV');
      await run(80);
      await run(60, '', 'r');
      const w = [0, 0, 0, 0];
      for (let i = 0; i < 240; i++) {
        await step('', 'r');
        [...view.arms.pixel('rear', 810), ...view.arms.pixel('front', 810)].forEach((x, k) => (w[k] = Math.max(w[k], Math.abs(x))));
      }
      o['sights in the game, worst of 4 s, px (rear right/down, front right/down)'] = w.map((x) => +x.toFixed(2));
      const d = V(),
        a = V();
      let far = 0;
      for (let i = 0; i < 10; i++) {
        view.log.length = 0;
        for (let j = 0; j < 40 && !view.log.length; j++) await step('', j < 2 ? 'rl' : 'r');
        const hit = view.log[0];
        if (!hit) continue;
        g.camera.getWorldDirection(d);
        a.copy(hit.at).sub(g.camera.position).normalize();
        far = Math.max(far, a.angleTo(d));
        await run(30, '', 'r');
      }
      o['ten aimed shots: worst way from the middle of the picture, degrees'] = +((far * 180) / Math.PI).toFixed(3);
      o['spread over the sights, degrees'] = +((S.wide * 180) / Math.PI).toFixed(3);
    },
    async burst(o) {
      await begin();
      await step('KeyV');
      await run(80);
      await run(60, '', 'r');
      const p0 = c.lookPitch,
        y0 = c.lookYaw,
        l = [];
      let was = S.own[0].rounds;
      for (let i = 0; i < 190 && S.own[0].rounds; i++) {
        await step('', 'rl');
        if (S.own[0].rounds !== was) {
          was = S.own[0].rounds;
          l.push([+(((c.lookPitch - p0) * 180) / Math.PI).toFixed(2), +(((y0 - c.lookYaw) * 180) / Math.PI).toFixed(2)]);
        }
        if (S.own[0].rounds === 20 && !o.ten) o.ten = +(i / 60).toFixed(2);
      }
      o['view while firing 30 rounds, degrees up / right, each shot'] = l.map((x) => x.join('/')).join(' ');
      o['30 rounds, shots'] = l.length;
      const top = c.lookPitch;
      await run(40, '', 'r');
      o['climb and what comes back by itself, degrees'] = [+(((top - p0) * 180) / Math.PI).toFixed(2), +(((top - c.lookPitch) * 180) / Math.PI).toFixed(2)];
      o['empty: loads by itself'] = !!S.loading;
      o['empty load, can fire again after s'] = await until(300, '', '', () => !S.loading);
      o.rounds = S.own[0].rounds;
    },
    async load(o) {
      await begin();
      await step('KeyV');
      await run(80);
      await run(8, '', 'l');
      await run(20);
      await step('KeyR');
      o['load, rounds in after s'] = await until(200, '', '', () => S.own[0].rounds === 30);
      o['load, whole s'] = await until(200, '', '', () => !S.loading);
      await run(60);
      await run(8, '', 'l');
      await run(30, 'KeyW ShiftLeft');
      await step('KeyW ShiftLeft KeyR');
      await run(20, 'KeyW ShiftLeft');
      o['loads while he runs, Shift still held'] = !!S.loading;
      o['speed then'] = +Math.hypot(P.velocity.x, P.velocity.z).toFixed(1);
      await run(4, 'KeyW');
      await run(3, 'KeyW ShiftLeft');
      o['Shift anew breaks it off'] = !S.loading;
      o.rounds = S.own[0].rounds;
    },
    async sprint(o) {
      await begin();
      await step('KeyV');
      await run(80);
      const t = await until(200, 'KeyW ShiftLeft', '', () => view.arms.run >= 1);
      o['sprint pose after s'] = t;
      const n = S.own[0].rounds;
      o['sprint, trigger: shot after s'] = await until(60, 'KeyW ShiftLeft', 'l', () => S.own[0].rounds < n);
    },
    async away(o) {
      await begin();
      await step('KeyV');
      await run(80);
      for (const [n, f, u] of [
        ['stagger', () => P.shove(1, 0, 0.3)],
        ['jump', () => {}],
      ]) {
        f();
        await run(3, n === 'jump' ? 'Space' : '');
        await run(60);
        o[`after ${n}: in his eyes, gun in hand`] = [L.into, !!S.now, view.arms.o.visible];
      }
      g.emit('next:change', {});
      o['after a change: rounds, gun, eyes'] = [S.own[0].rounds, !!S.now, G.eyes];
      await run(3);
      o['arms drawn'] = view.arms.o.visible;
    },
    async low(o) {
      await begin('aim');
      await step('KeyV');
      await run(60);
      o['aim version, gun out: view'] = L.into;
      o['gun in his hands'] = !!S.now;
      const n = S.own[0].rounds;
      o['fires from behind him after s'] = await until(60, '', 'l', () => S.own[0].rounds < n);
      await run(60);
      o['right button: in his eyes after s'] = await until(60, '', 'r', () => L.into >= 1);
      o['sights up after s more'] = await until(60, '', 'r', () => view.arms.k >= 1);
      const m = S.own[0].rounds;
      await until(60, '', 'rl', () => S.own[0].rounds < m);
      await run(2, '', 'r');
      o['let go: behind him after s'] = await until(80, '', '', () => L.into <= 0);
    },
    async case(o) {
      const f = war.fx,
        was = f.shell.bind(f);
      let k = null;
      f.shell = (a, v, q) => {
        k = { a: a.clone(), v: v.clone(), t: 0 };
        was(a, v, q);
      };
      for (const [n, b] of [
        ['hip', ''],
        ['sights', 'r'],
      ]) {
        await begin();
        await step('KeyV');
        await run(80);
        await run(40, '', b);
        k = null;
        await until(20, '', b + 'l', () => k);
        const q = V(),
          rows = (0.042 / q.copy(k.a).sub(g.camera.position).length() / 2 / Math.tan((g.camera.fov * Math.PI) / 360)) * 810;
        let t = 0;
        for (; t < 60; t++) {
          q.copy(k.a)
            .addScaledVector(k.v, t / 60)
            .setY(q.y - 4.9 * (t / 60) ** 2)
            .project(g.camera);
          if (Math.abs(q.x) > 1 || Math.abs(q.y) > 1) break;
        }
        o[`case, ${n}: rows of 810, seconds in the picture`] = [Math.round(rows), +(t / 60).toFixed(3)];
      }
      f.shell = was;
    },
    async kinds(o) {
      const s = new Set();
      view.arms.o.traverse((x) => x.isMesh && s.add(e.renderer.properties.get(x.material).currentProgram?.id ?? '-'));
      o['drawing recipes of arms and gun'] = [...s].join(',');
      o['not prepared while loading'] = e.gate.raw.filter((x) => /own_arms|ak74|armmesh|Object_7/.test(x.name)).map((x) => x.name);
      o['parts drawn'] = view.arms.things.filter((x) => x.visible).length;
    },
    async old(o) {
      await begin('old');
      await S.draw(S.own[0]);
      await run(60);
      o['old version: gun out, view, arms of the new one'] = [!!S.now, c.view, view.arms.o.visible];
      await run(30, '', 'r');
      const n = S.own[0].rounds;
      await run(6, '', 'rl');
      o['old version fires'] = n - S.own[0].rounds;
    },
  };
  const shot = async (k, b) => {
    let u = '';
    e.render = (dt) => {
      draw(dt);
      draw(0);
    };
    keys(k.split(' ').filter(Boolean));
    buttons(b);
    await C.step(null, () => {
      u = e.canvas.toDataURL('image/jpeg', 0.9);
    });
    e.render = () => {};
    return u;
  };
  const P1 = {
    /* name: list of [title, pictures to let pass, keys, buttons] */
    draw: [
      'new',
      [
        ['behind him', 2, '', ''],
        ['V + 0.07 s', 3, 'KeyV', ''],
        ['+ 0.13 s', 3, '', ''],
        ['+ 0.2 s', 3, '', ''],
        ['+ 0.27 s', 3, '', ''],
        ['+ 0.4 s', 7, '', ''],
        ['+ 0.7 s', 17, '', ''],
        ['+ 1.6 s', 50, '', ''],
      ],
    ],
    shots: [
      'new',
      [
        ['', 80, 'KeyV', ''],
        ['hip shot', 0, '', 'l'],
        ['next picture', 0, '', ''],
        ['sights half way', 7, '', 'r'],
        ['sights', 40, '', 'r'],
        ['aimed shot 1', 0, '', 'rl'],
        ['next picture', 0, '', 'r'],
        ['+ 0.08 s', 3, '', 'r'],
        ['aimed shot 2', 30, '', 'r', 'l'],
        ['aimed shot 3', 30, '', 'r', 'l'],
      ],
    ],
    load: [
      'new',
      [
        ['', 80, 'KeyV', ''],
        ['', 6, '', 'l'],
        ['R + 0.3 s', 18, 'KeyR', ''],
        ['+ 0.6 s', 17, '', ''],
        ['+ 0.9 s', 17, '', ''],
        ['+ 1.2 s', 17, '', ''],
        ['+ 1.5 s', 17, '', ''],
        ['+ 1.9 s', 23, '', ''],
      ],
    ],
    sprint: [
      'new',
      [
        ['', 80, 'KeyV', ''],
        ['run', 40, 'KeyW', ''],
        ['run, other foot', 9, 'KeyW', ''],
        ['sprint', 60, 'KeyW ShiftLeft', ''],
        ['sprint, other foot', 8, 'KeyW ShiftLeft', ''],
        ['sideways', 40, 'KeyD', ''],
        ['crouched', 60, 'KeyC', ''],
      ],
    ],
    bolt: [
      'new',
      [
        ['', 80, 'KeyV', ''],
        ['sights', 40, '', 'r'],
        ['shot', 0, '', 'rl'],
        ['+ 0.2 s', 10, '', 'r'],
        ['+ 0.3 s', 5, '', 'r'],
        ['+ 0.4 s', 5, '', 'r'],
        ['+ 0.55 s', 8, '', 'r'],
        ['+ 0.7 s', 8, '', 'r'],
        ['+ 1 s', 17, '', 'r'],
        ['second shot', 0, '', 'rl'],
      ],
    ],
    away: [
      'new',
      [
        ['', 80, 'KeyV', ''],
        ['V + 0.1 s', 5, 'KeyV', ''],
        ['+ 0.2 s', 5, '', ''],
        ['+ 0.3 s', 5, '', ''],
        ['+ 0.45 s', 8, '', ''],
        ['+ 1 s', 33, '', ''],
      ],
    ],
    /* the last round of a gun without more: what the mission does with it */ last: [
      'last',
      [
        ['', 80, 'KeyV', ''],
        ['', 40, '', 'r'],
        ['last shot', 0, '', 'rl'],
        ['+ 0.2 s', 11, '', ''],
        ['+ 0.4 s', 11, '', ''],
        ['+ 0.55 s', 8, '', ''],
        ['+ 0.65 s', 5, '', ''],
        ['+ 0.75 s', 5, '', ''],
        ['+ 0.9 s', 8, '', ''],
        ['+ 1.1 s', 11, '', ''],
        ['+ 1.6 s', 29, '', ''],
      ],
    ],
    aim: [
      'aim',
      [
        ['', 70, 'KeyV', ''],
        ['gun low', 2, '', ''],
        ['fires from there', 0, '', 'l'],
        ['right button + 0.1 s', 40, '', '', 'r5'],
        ['+ 0.2 s', 5, '', 'r'],
        ['+ 0.27 s', 3, '', 'r'],
        ['+ 0.4 s', 7, '', 'r'],
        ['aimed', 30, '', 'r'],
        ['let go + 0.1 s', 5, '', ''],
        ['+ 0.3 s', 11, '', ''],
      ],
    ],
  };
  window.__gg = {
    names: Object.keys(N),
    async run(n) {
      const o = {};
      await N[n](o);
      return o;
    },
    async hud(n) {
      if (!n) {
        await begin();
        await step('KeyV');
        await run(80);
      } else if (n === 3) await run(40, '', 'r');
      if (n === 1) S.hit('hurt');
      if (n === 2) S.hit('down', true);
      if (n === 3) S.hitT = 9;
      await shot('', n === 3 ? 'r' : '');
    },
    async sheet(n) {
      const [v, list] = P1[n];
      await begin(v);
      const r = [];
      for (const [t, wait, k, b, then] of list) {
        if (wait) {
          await step(k, b);
          await run(wait - 1, k.replace(/Key[VRC]/, ''), b);
        }
        if (/^r/.test(then ?? '')) await run(+then.slice(1), '', 'r');
        if (window.__fresh) window.__fresh.on = `${n}, ${t || 'before'}`;
        if (t) r.push([t, await shot(wait ? k.replace(/Key[VRC]/, '') : k, then === 'l' ? b + 'l' : then ? 'r' : b)]);
      }
      return r;
    },
  };
}
const server = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  logLevel: 'error',
  cacheDir: process.env.VITE_CACHE,
  server: { port: 5700 + Math.floor(Math.random() * 90), host: 'localhost', hmr: false, watch: null },
});
await server.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }),
    t0 = Date.now(),
    sec = () => Math.round((Date.now() - t0) / 1000);
  p.on('pageerror', (x) => console.log('ERROR', x.message, x.stack?.slice(0, 500)));
  p.on('console', (m) => {
    if (m.type() === 'error') console.log('error:', m.text().slice(0, 300));
  });
  await p.addInitScript(clock);
  if (av.includes('--fresh'))
    await p.addInitScript(() => {
      const G = WebGL2RenderingContext.prototype,
        F = (window.__fresh = { on: '', list: [] }),
        at = () =>
          new Error().stack
            .split('\n')
            .slice(3)
            .map((x) => x.match(/at (\S+) .*\/(\w+)\.[jt]s/))
            .filter((x) => x && !/three/.test(x[2]))
            .map((x) => `${x[2]}:${x[1]}`)
            .slice(0, 5)
            .join(' < ');
      for (const [k, f] of [
        ['linkProgram', () => 'shader ' + (window.__names?.get(1) ?? '')],
        [
          'bufferData',
          (a) => {
            const n = a[1]?.byteLength ?? a[1];
            return n > 2e4 ? `shape ${Math.round(n / 1e3)} kB` : '';
          },
        ],
        ['texImage2D', () => 'picture'],
        ['texStorage2D', (a) => `picture ${a[3]} x ${a[4]}`],
      ]) {
        const was = G[k];
        G[k] = function (...a) {
          const t = F.on && f(a);
          if (t) F.list.push(`${F.on} | ${t} | ${F.draws ?? ''} | ${at()}`);
          return was.apply(this, a);
        };
      }
      const src = G.shaderSource;
      G.shaderSource = function (o, t) {
        const n = t.match(/#define SHADER_NAME (\S+)/)?.[1] ?? t.match(/#define SHADER_TYPE (\S+)/)?.[1];
        if (n) (window.__names ??= new Map()).set(1, n);
        return src.call(this, o, t);
      };
    });
  await p.goto(
    `${server.resolvedUrls.local[0]}?qa&${opt('--mission', '') ? `mission=${opt('--mission')}&step=${opt('--step', 0)}` : `try=post&v=new&t=${opt('--hour', '21.6')}`}&crowd=0&quality=${opt('--quality', PICS ? 'high' : 'low')}${PICS && !av.includes('--lean') ? '' : '&off=nature,heritage,animals,air,tracks,audio'}${opt('--more', '')}`,
  );
  await p.waitForFunction('window.__ready', null, { timeout: 900000 });
  console.log('ready after', sec(), 's');
  await p.waitForTimeout(3000);
  await p.evaluate(() => __clock.take());
  await p.evaluate(stage, [opt('--gun', 'ak'), opt('--mission', '')]);
  if (!PICS)
    for (const n of opt('--only', '') ? opt('--only').split(',') : await p.evaluate(() => __gg.names)) {
      try {
        console.log(n, JSON.stringify(await p.evaluate((n) => __gg.run(n), n), null, 1), sec(), 's');
      } catch (x) {
        console.log(n, 'BROKEN', x.message.split('\n').slice(0, 4).join(' '));
      }
    }
  for (const n of PICS.split(',').filter(Boolean)) {
    if (n === 'hud') {
      for (let i = 0; i < 4; i++) {
        await p.evaluate((i) => __gg.hud(i), i);
        await p.screenshot({ path: `${OUT}/hud_${i}.jpg`, type: 'jpeg', quality: 92, timeout: 120000 });
      }
      console.log('wrote hud', sec(), 's');
      continue;
    }
    const l = await p.evaluate((n) => __gg.sheet(n), n);
    if (av.includes('--fresh')) {
      console.log(
        (
          await p.evaluate(() => {
            const l = __fresh.list;
            __fresh.list = [];
            __fresh.on = '';
            return l;
          })
        ).join('\n'),
      );
    }
    const u = await p.evaluate(async (l) => {
      const w = 640,
        h = 360,
        cols = 3,
        c = document.createElement('canvas');
      c.width = w * cols;
      c.height = h * Math.ceil(l.length / cols);
      const x = c.getContext('2d');
      for (const [i, [t, s]] of l.entries()) {
        const m = new Image();
        m.src = s;
        await m.decode();
        x.drawImage(m, (i % cols) * w, Math.floor(i / cols) * h, w, h);
        x.fillStyle = '#fff';
        x.font = '16px sans-serif';
        x.fillText(t, (i % cols) * w + 8, Math.floor(i / cols) * h + 20);
      }
      return c.toDataURL('image/jpeg', 0.9);
    }, l);
    fs.writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
    if (av.includes('--full')) l.forEach(([t, s], i) => fs.writeFileSync(`${OUT}/${n}_${i}.jpg`, Buffer.from(s.split(',')[1], 'base64')));
    console.log('wrote', n, sec(), 's');
  }
} finally {
  await b.close();
  await server.close();
}
process.exit(0);
