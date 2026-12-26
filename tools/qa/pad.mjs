// A PlayStation controller played by a script: node tools/qa/pad.mjs <menu|foot|car|ride|photo> [--shots dir]   URL_BASE picks the server
import fs from 'fs';
import { launch } from './browser.mjs';
const part = process.argv[2] ?? 'menu',
  si = process.argv.indexOf('--shots'),
  dir = si > 0 ? process.argv[si + 1] : null,
  base = process.env.URL_BASE ?? 'http://localhost:5199';
if (dir) fs.mkdirSync(dir, { recursive: true });
const B = {
  cross: 0,
  circle: 1,
  square: 2,
  triangle: 3,
  l1: 4,
  r1: 5,
  l2: 6,
  r2: 7,
  create: 8,
  options: 9,
  l3: 10,
  r3: 11,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
};
const url = {
  menu: '/',
  foot: '/?qa&mission=gholghola&step=0',
  car: '/?qa&mission=dust&step=0',
  ride: '/?qa&notraffic&crowd=0&t=10&off=nature,heritage,animals',
  photo: '/?qa&mission=niche&step=3',
}[part];
const b = await launch();
let bad = 0;
const check = (n, ok, more = '') => {
  if (!ok) bad++;
  console.log(ok ? 'PASS' : 'FAIL', n, more);
};
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', (e) => check('no page error', false, e.message));
  await p.addInitScript(() => {
    const pad = {
      id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 18 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    window.__pad = pad;
    navigator.getGamepads = () => [pad, null, null, null];
  });
  await p.goto(base + url);
  await p.waitForFunction('window.__ready', null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  const ev = (f, a) => p.evaluate(f, a),
    set = (i, v) =>
      ev(
        ([i, v]) => {
          __pad.buttons[i] = { pressed: v > 0.1, touched: v > 0, value: v };
        },
        [i, v],
      ),
    stick = (...a) =>
      ev((a) => {
        __pad.axes = a;
      }, a);
  const tap = async (i, ms = 120) => {
    await set(i, 1);
    await p.waitForTimeout(ms);
    await set(i, 0);
    await p.waitForTimeout(120);
  };
  const shot = (n) => dir && p.screenshot({ path: `${dir}/${part}-${n}.jpg`, type: 'jpeg', quality: 80 });
  const until = async (f, ms = 8000) => {
    try {
      await p.waitForFunction(f, null, { timeout: ms });
      return true;
    } catch {
      return false;
    }
  };
  const text = () => ev(() => document.body.innerText);
  if (part === 'menu') {
    const d = await ev(() => {
      const c = __game.engine.composer,
        f = (t) => (t ? `${t.width} x ${t.height}` : '');
      return [f(c.inputBuffer), f(c.depthRenderTarget)];
    });
    check('the copy of the depth is as big as the picture', !d[1] || d[0] === d[1], d.join(', '));
    await shot('title');
    /* the first touch of a controller asks once about larger words; "no" leaves everything as it was */ await tap(B.down);
    check('a controller is asked once about larger words', /Larger text\?/.test(await text()));
    await p.waitForTimeout(300);
    await shot('larger');
    await tap(B.cross);
    await p.waitForTimeout(300);
    check(
      '"No" leaves the words as they were',
      !/Larger text\?/.test(await text()) && (await ev(() => (__game.settings.text ?? 1) === 1 && document.activeElement?.dataset.id === 'sangar')),
    );
    /* the first story, which is no longer the first line */ await ev(() => document.querySelector('[data-id=new]')?.focus());
    await tap(B.down);
    await tap(B.up);
    const was = await ev(() => __game.started);
    for (let i = 0; i < 4 && !(await ev(() => __game.started)); i++) {
      await tap(B.cross);
      await p.waitForTimeout(700);
    }
    check('Cross starts the game from the title', !was && (await ev(() => __game.started)));
    await p.waitForTimeout(3000);
    await shot('start');
    const t = await text();
    check('the skip hint shows a PlayStation button', /✕\s*Next line/.test(t));
    for (let i = 0; i < 25 && (await ev(() => __game.player.state === 'scripted' || __game.player.camera.mode === 'cinematic')); i++) {
      await tap(B.cross);
      await p.waitForTimeout(350);
    }
    check('Cross skips through the first scene', await until(() => __game.player.camera.mode === 'follow'));
    await tap(B.options);
    check('Options pauses', await until(() => __game.ui.blocking === true, 2000));
    await p.waitForTimeout(400);
    await shot('pause');
    await tap(B.options);
    check('Options goes on', await until(() => !__game.ui.blocking, 2000));
    await tap(B.create);
    check('Create opens the map', await until(() => __game.ui.blocking === true, 2000));
    await p.waitForTimeout(500);
    await shot('map');
    await tap(B.create);
    check('Create closes the map', await until(() => !__game.ui.blocking, 2000));
  } else if (part === 'foot') {
    await until(() => __game.player.camera.mode === 'follow');
    await stick(0.3, 0, 0, 0);
    await p.waitForTimeout(250);
    await stick(0.01, 0.02, 0, 0);
    await ev(() => {
      window.__seen = new Set();
      setInterval(() => document.body.innerText.split('\n').forEach((l) => __seen.add(l.trim())), 150);
    });
    /* hints go away by themselves */ const a = await ev(() => __game.player.position.toArray());
    await stick(0, -1, 0, 0);
    await p.waitForTimeout(2000);
    const c = await ev(() => __game.player.position.toArray());
    await stick(0, 0, 0, 0);
    check('left stick walks', Math.hypot(c[0] - a[0], c[2] - a[2]) > 3, Math.hypot(c[0] - a[0], c[2] - a[2]).toFixed(1) + ' m');
    const y0 = await ev(() => __game.player.camera.yaw);
    await stick(0, 0, 1, 0);
    await p.waitForTimeout(1000);
    await stick(0, 0, 0, 0);
    const y1 = await ev(() => __game.player.camera.yaw);
    check(
      'right stick turns the view at a steady speed',
      Math.abs(y1 - y0) > 1.4 && Math.abs(y1 - y0) < 3.2,
      `${Math.round((Math.abs(y1 - y0) * 180) / Math.PI)} degrees a second`,
    );
    await ev(() => {
      window.__hits = [];
      const P = __game.player,
        o = P.attack.bind(P);
      P.attack = (h) => {
        __hits.push(h ? 'heavy' : 'light');
        return o(h);
      };
    });
    await tap(B.r2);
    await p.waitForTimeout(900);
    await tap(B.l2);
    await p.waitForTimeout(900);
    check('R2 punches, L2 hits hard', (await ev(() => __hits.join())) === 'light,heavy', await ev(() => __hits.join()));
    await set(B.l1, 1);
    await p.waitForTimeout(300);
    check('L1 guards', await ev(() => __game.player.guarding));
    await set(B.l1, 0);
    await tap(B.circle);
    check('Circle crouches', await until(() => __game.player.crouching, 1500));
    await shot('hints');
    const t = (await ev(() => [...__seen])).join(' | ');
    check(
      'hints name PlayStation buttons',
      /R2 to punch|○ to crouch/.test(t) && !/Left click|C to crouch/.test(t),
      (t.match(/[^|]*(to crouch|to punch|Left click)[^|]*/g) ?? ['none seen']).join(' / '),
    );
    await tap(B.circle);
  } else if (part === 'car') {
    await until(() => !!__game.player.vehicle);
    await stick(0, 0, 0, 0);
    await set(B.r2, 1);
    await p.waitForTimeout(2500);
    const v = await ev(() => __game.player.vehicle.speed);
    check('R2 drives', v > 5, `${Math.round(v * 3.6)} km/h`);
    const y0 = await ev(() => __game.player.vehicle.yaw);
    await stick(1, 0, 0, 0);
    await p.waitForTimeout(700);
    await stick(0, 0, 0, 0);
    const y1 = await ev(() => __game.player.vehicle.yaw);
    check('left stick steers', Math.abs(y1 - y0) > 0.08);
    await set(B.circle, 1);
    await p.waitForTimeout(150);
    check('Circle looks back', await ev(() => __game.input.down('KeyX')));
    await set(B.circle, 0);
    check('no punch while driving', !(await ev(() => __game.input.mouse.left)));
    await set(B.r2, 0);
    await set(B.l2, 1);
    check('L2 brakes', await until(() => __game.player.vehicle.speed < 1, 6000));
    await set(B.l2, 0);
    await shot('drive');
    await set(B.l1, 1);
    await p.waitForTimeout(100);
    check('L1 frees a stuck car', await ev(() => __game.input.down('KeyR')));
    await set(B.l1, 0);
    await p.waitForTimeout(1200);
    await tap(B.cross, 400);
    await tap(B.square);
    check('Square gets out', await until(() => !__game.player.vehicle, 5000));
    await p.waitForTimeout(800);
    await tap(B.square);
    check('Square gets in', await until(() => !!__game.player.vehicle, 5000));
  } else if (part === 'ride') {
    // in and out of everything that can be driven: Square, Square again while he still climbs out, and Triangle
    const inside = () => until(() => !!__game.player.vehicle, 6000),
      outside = () => until(() => !__game.player.vehicle, 6000);
    await ev(() => __game.vehicles.setTraffic(0));
    for (const [kind, look] of [['corolla'], ['hilux'], ['van'], ['truck'], ['motorbike'], ['hilux', 'buggy'], ['truck', 'tractor']]) {
      const n = look ?? kind;
      await ev(
        ([kind, look]) => {
          const g = __game,
            r = g.world.nearestRoad(1500, -330, 200, 8),
            q = r.road.p,
            k = r.k;
          for (const c of [...g.vehicles.list]) if (Math.hypot(c.position.x - q[k], c.position.z - q[k + 2]) < 30) c.remove();
          /* no other car within reach */ const v = g.vehicles.spawn(kind, { x: q[k], z: q[k + 2], yaw: 0, id: 'ride', look });
          window.__v = v;
          const o = v.model.hw + 1;
          g.player.teleport(v.position.x + o, v.position.z + 0.3, -Math.PI / 2);
        },
        [kind, look],
      );
      await p.waitForTimeout(1200);
      await tap(B.square);
      check(`${n}: Square gets in`, await inside());
      await p.waitForTimeout(2200);
      await tap(B.square);
      check(`${n}: Square gets out`, await outside());
      await p.waitForTimeout(800);
      await tap(B.square);
      check(`${n}: Square again at once gets in`, await inside());
      await p.waitForTimeout(2200);
      await tap(B.square);
      await outside();
      await p.waitForTimeout(2500);
      await tap(B.triangle);
      check(`${n}: Triangle gets in`, await inside());
      await p.waitForTimeout(2200);
      await tap(B.square);
      await outside();
      await p.waitForTimeout(1500);
    }
    await ev(() => {
      const g = __game,
        q = __v.position,
        v = g.vehicles.spawn('taxi', { x: q.x, z: q.z, yaw: 0, id: 'ride' });
      v.setAi({ mode: 'park' });
      window.__v = v;
      g.player.teleport(q.x + v.model.hw + 1, q.z + 0.3, -Math.PI / 2);
    });
    await p.waitForTimeout(1200);
    const ai = await ev(() => __v.driver);
    await tap(B.square);
    check('a taxi with its driver: he gets out and leaves the seat', ai === 'ai' && (await until(() => __game.player.vehicle === __v, 15000)), ai);
    await p.waitForTimeout(2200);
    await tap(B.square);
    await outside();
    await p.waitForTimeout(1500);
    for (const [name, i] of [
      ['Square', B.square],
      ['Triangle', B.triangle],
    ]) {
      await ev(() => {
        const o = __planes.pilot.planes[0],
          q = o.to(o.t.seat.stand, __v.position.clone()),
          a = o.f.yaw;
        __game.player.teleport(q.x + Math.cos(a) * 1.2, q.z - Math.sin(a) * 1.2, a - Math.PI / 2);
      });
      await p.waitForTimeout(2500);
      await tap(i);
      check(`plane: ${name} gets in`, await until(() => __planes.pilot.state === 'fly', 20000));
      await p.waitForTimeout(3500);
      await tap(i);
      check(`plane: ${name} gets out`, await until(() => __planes.pilot.state === 'none', 15000));
      await p.waitForTimeout(800);
    }
  } else {
    await until(() => __game.player.camera.mode === 'follow');
    await tap(B.right);
    check('D-pad right raises the camera', await until(() => __game.player.camera.mode === 'photo', 3000));
    await shot('raised');
    const z0 = await ev(() => __game.player.camera.zoomed);
    await set(B.r1, 1);
    await p.waitForTimeout(700);
    await set(B.r1, 0);
    const z1 = await ev(() => __game.player.camera.zoomed);
    await set(B.l1, 1);
    await p.waitForTimeout(1200);
    await set(B.l1, 0);
    const z2 = await ev(() => __game.player.camera.zoomed);
    check('R1 zooms in, L1 zooms out', z1 > z0 + 0.3 && z2 < z1 - 0.3, [z0, z1, z2].map((v) => v.toFixed(2)).join(' '));
    await ev(() => {
      window.__n = 0;
      __game.on('photo', () => __n++);
    });
    await tap(B.r2);
    await p.waitForTimeout(900);
    check('R2 takes one picture', (await ev(() => __n)) === 1, String(await ev(() => __n)));
    check('the frame names PlayStation buttons', /R2 (to )?take/.test(await text()));
    await shot('shutter');
    await tap(B.right);
    check('D-pad right lowers the camera', await until(() => __game.player.camera.mode === 'follow', 3000));
  }
} finally {
  await b.close();
}
console.log(part, bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
