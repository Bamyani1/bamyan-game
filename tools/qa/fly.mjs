// Flying the planes at the airport, in numbers and pictures: getting in, take-off, turns, stall, controller, mouse, landing, getting out, crash, edge of the map.
// node tools/qa/fly.mjs [--url http://localhost:5199/] [--plane 0] [--out dir]   Without --url it builds first. The clock is moved by hand, so it says the same on every computer; works in the cloud.
import fs from 'fs';
import path from 'path';
import { launch } from './browser.mjs';
import { clock } from './clock.mjs';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  av = process.argv.slice(2),
  opt = (k, d) => {
    const i = av.indexOf(k);
    return i < 0 ? d : av[i + 1];
  },
  OUT = path.resolve(opt('--out', path.join(ROOT, 'work/fly')));
fs.mkdirSync(OUT, { recursive: true });
let url = opt('--url'),
  server = null;
if (!url) {
  const { build, preview } = await import('vite'),
    dist = path.join(OUT, 'dist');
  await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
  server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: dist }, preview: { port: 5329, host: 'localhost' } });
  url = server.resolvedUrls.local[0];
}
const b = await launch();
let bad = 0;
const ok = (n, v, d = '') => {
  if (!v) bad++;
  console.log(v ? 'PASS' : 'FAIL', n, d);
};
try {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on('pageerror', (e) => ok('no errors', false, e.message));
  await p.addInitScript(clock);
  await p.addInitScript(() => {
    const pad = {
      id: 'pad',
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
  await p.goto(url + '?qa&t=10&crowd=0&quality=low&off=nature,heritage,animals,air,tracks,audio');
  await p.waitForFunction('window.__ready', null, { timeout: 420000, polling: 500 });
  const r = await p.evaluate(async (which) => {
    const g = __game,
      e = g.engine,
      P = g.player,
      I = g.input,
      C = __clock,
      A = __planes,
      S = A.pilot,
      o = S.planes[which],
      f = o.f,
      R = [],
      shots = [],
      check = (n, v, d) => R.push([n, !!v, d]),
      deg = 57.2958,
      turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
      draw = e.render.bind(e);
    e.gate.on = false;
    e.dynamic = false;
    e.render = () => {};
    const step = async (n, each) => {
        for (let i = 0; i < n; i++) {
          await C.step();
          each?.(i);
        }
      },
      till = async (q, sec, each) => {
        let i = 0;
        while (!q() && i++ < sec * 60) await step(1, each);
        return q();
      },
      key = (k, on) => I.sim(k, on),
      tap = async (k) => {
        key(k, true);
        await step(3);
        key(k, false);
      };
    const shot = async (t) => {
      e.render = (dt) => {
        draw(dt);
        draw(0);
      };
      await C.step(undefined, () => {
        const c = document.createElement('canvas');
        c.width = 480;
        c.height = 270;
        const x = c.getContext('2d');
        x.drawImage(e.canvas, 0, 0, 480, 270);
        x.fillStyle = '#fff';
        x.font = '14px sans-serif';
        x.fillText(`${t}  ${Math.round(f.v.length() * 3.6)} km/h  ${f.high.toFixed(0)} m`, 6, 16);
        shots.push(c);
      });
      e.render = () => {};
    };
    const s = Math.sin(A.AXIS),
      c = Math.cos(A.AXIS),
      at = (a) => [-2040 + s * a, 1893 + c * a],
      along = () => (f.p.x + 2040) * s + (f.p.z - 1893) * c;
    const air = (a, h, v, yaw = A.AXIS) => {
      const [x, z] = at(a);
      f.put(x, g.world.heightAt(x, z) + h, z, yaw);
      f.v.set(Math.sin(yaw) * v, 0, Math.cos(yaw) * v);
      f.on = [false, false, false];
      S.yaw = yaw;
      S.mouse = false;
    };
    const board = async () => {
      const q = o.to(o.t.seat.stand, new THREE.Vector3()),
        a = f.yaw;
      P.teleport(q.x + Math.cos(a) * 1.2, q.z - Math.sin(a) * 1.2, a - Math.PI / 2);
      await step(30);
      await tap('KeyE');
      if (!shots.length)
        for (let i = 0; i < 12 && S.state !== 'fly'; i++) {
          await step(27);
          if (S.u > 0 && S.state === 'in') await shot('in ' + S.u.toFixed(2));
        }
      return till(() => S.state === 'fly', 14);
    };
    const fast = f.k.pace;
    await C.take();
    check('gets in', await board(), S.state);
    check(
      'sits on the seat',
      P.rig.bone('Pelvis', new THREE.Vector3()).distanceTo(o.to(o.t.seat.hips, new THREE.Vector3())) < 0.12,
      P.rig.bone('Pelvis', new THREE.Vector3()).distanceTo(o.to(o.t.seat.hips, new THREE.Vector3())).toFixed(2) + ' m off',
    );
    await step(100);
    await shot('ready');
    // take-off with the keyboard
    {
      const [x, z] = at(300);
      f.put(x, g.world.heightAt(x, z) + 0.05, z, A.AXIS);
    }
    key('KeyW', true);
    await step(100);
    key('KeyW', false);
    await till(() => f.v.length() > 32 * fast, 40);
    await shot('take-off');
    key('Space', true);
    await till(() => f.high > 15, 12);
    key('Space', false);
    const run = along() - 300;
    check('takes off', f.high > 14 && run < 1400, `${run.toFixed(0)} m`);
    await step(700);
    check('climbs', f.high > 50 && f.v.length() > 28, `${f.high.toFixed(0)} m at ${(f.v.length() * 3.6).toFixed(0)} km/h`);
    await shot('climb');
    air(1200, 200, 48 * fast);
    S.want.throttle = f.throttle = 0.75;
    await step(60);
    const y0 = f.p.y,
      a0 = f.yaw;
    await step(600);
    check(
      'flies level with no hand on it',
      Math.abs(f.p.y - y0) < 25 && Math.abs(turn(f.yaw - a0)) < 0.15,
      `${(f.p.y - y0).toFixed(0)} m, ${(turn(f.yaw - a0) * deg).toFixed(0)} degrees in 10 s`,
    );
    let bank = 0,
      sum = 0,
      was = f.yaw;
    key('KeyA', true);
    await step(360, () => {
      bank = Math.min(bank, f.bank);
      sum += turn(f.yaw - was);
      was = f.yaw;
    });
    await shot('left');
    key('KeyA', false);
    await step(150);
    check(
      'turns left and comes level again',
      sum > 0.8 && bank > -1.2 && Math.abs(f.bank) < 0.1,
      `${(sum * deg).toFixed(0)} degrees, bank ${(bank * deg).toFixed(0)}`,
    );
    S.want.throttle = f.throttle = 0;
    key('Space', true);
    let warn = 0,
      st = 0;
    let top = 0,
      early = 0;
    await till(
      () => f.stalled > 0.6,
      25,
      () => {
        warn = Math.max(warn, f.warn);
        top = Math.max(top, f.p.y);
        if (f.stalled > 0.3 && f.air > f.least * 1.25) early++;
      },
    );
    st = f.stalled;
    let low = 1e9;
    await step(150, () => {
      top = Math.max(top, f.p.y);
    });
    key('Space', false);
    S.want.throttle = 0.9;
    await step(420, () => {
      low = Math.min(low, f.p.y);
    });
    check(
      'stalls when pulled too slow, and recovers',
      st > 0.5 && !early && warn > 0.8 && top - low > 3 && Math.abs(f.v.y) < 6 && f.stalled < 0.05 && Math.abs(f.bank) < 0.2 && S.state === 'fly',
      `lost ${(top - low).toFixed(0)} m`,
    );
    // controller: right trigger power, left stick to the right and pulled
    air(1200, 200, 48 * fast);
    S.want.throttle = f.throttle = 0.3;
    const B = (i, v) => {
      __pad.buttons[i] = { pressed: v > 0.5, touched: v > 0, value: v };
    };
    await step(5);
    B(7, 1);
    __pad.axes = [0.9, 0.35, 0, 0];
    was = f.yaw;
    sum = 0;
    const y1 = f.p.y;
    await step(200, () => {
      sum += turn(f.yaw - was);
      was = f.yaw;
    });
    const k = document.querySelector('.b-act')?.innerText.replace(/\s+/g, ' ');
    B(7, 0);
    __pad.axes = [0, 0, 0, 0];
    check(
      'controller: power, turn right, nose up',
      S.want.throttle > 0.9 && sum < -0.4 && f.p.y > y1 + 5,
      `power ${S.want.throttle.toFixed(1)}, ${(sum * deg).toFixed(0)} degrees, ${(f.p.y - y1).toFixed(0)} m, "${k}"`,
    );
    await new Promise((r) => C.real.st(r, 60));
    await step(10);
    I.usingPad = false;
    await step(50); /* the pad is also read by a timer of its own */
    // mouse: look 60 degrees to the left and a little up
    air(1200, 200, 48 * fast);
    S.want.throttle = f.throttle = 0.8;
    const a1 = f.yaw,
      y2 = f.p.y;
    for (let i = 0; i < 20; i++) {
      I.mouse.dx = -25;
      I.mouse.dy = -2;
      await step(1);
    }
    await step(500);
    check(
      'mouse: flies where one looks',
      Math.abs(turn(f.yaw - a1) - turn(S.aim.yaw - a1)) < 0.12 && turn(f.yaw - a1) > 0.7 && f.p.y > y2 + 10,
      `${(turn(f.yaw - a1) * deg).toFixed(0)} of ${(turn(S.aim.yaw - a1) * deg).toFixed(0)} degrees`,
    );
    await shot('mouse');
    // landing with the keyboard: no power, hands off, brakes
    air(-500, 0, 40 * fast);
    {
      const [x, z] = at(100);
      f.p.y = g.world.heightAt(x, z) + 45;
    }
    S.want.throttle = f.throttle = 0.12;
    key('KeyS', true);
    let hit = 0,
      vy = 0;
    await till(() => {
      if (!f.rolling) vy = f.v.y;
      return f.rolling;
    }, 60);
    hit = -vy;
    await shot('touch');
    const a = along(),
      off = Math.abs((f.p.x + 2040) * -c + (f.p.z - 1893) * s);
    await till(() => f.v.length() < 0.5 || S.state !== 'fly', 40);
    key('KeyS', false);
    await step(30);
    check(
      'lands and stops on the runway',
      S.state === 'fly' && hit < 4 && a > 0 && along() < 2147,
      `touches at ${a.toFixed(0)} m with ${hit.toFixed(1)} m/s, stops after ${(along() - a).toFixed(0)} m, ${off.toFixed(0)} m beside the middle ${S.why}`,
    );
    await tap('KeyE');
    const out = await till(() => S.state === 'none', 10);
    await step(30);
    check(
      'gets out and stands on the ground',
      out && P.state === 'foot' && P.camera.mode === 'follow' && Math.abs(P.position.y - g.world.floorAt(P.position.x, P.position.z, P.position.y + 1)) < 0.2,
      `${P.state} ${P.position.distanceTo(f.p).toFixed(1)} m from the plane`,
    );
    await shot('out');
    {
      const q = P.position.clone();
      key('KeyW', true);
      await step(90);
      key('KeyW', false);
      check('walks on', P.position.distanceTo(q) > 0.8, P.position.distanceTo(q).toFixed(1) + ' m');
    }
    // into the ground
    await board();
    air(900, 60, 45);
    key('KeyC', true);
    await till(() => S.state !== 'fly', 20);
    key('KeyC', false);
    await till(() => S.state === 'none', 5);
    await step(60);
    check('a crash hurts nobody', S.why && P.state === 'foot' && P.health === P.maxHealth && !o.away, S.why);
    // past the last ground
    await board();
    f.put(-9000, 1200, 1500, -Math.PI / 2);
    f.v.set(-50, 0, 0);
    f.on = [false, false, false];
    S.want.throttle = 0.8;
    let far = 0;
    await till(() => S.home, 60);
    const told = S.home;
    await till(
      () => !S.home,
      120,
      () => {
        far = Math.max(far, S.air.beyond(f.p.x, f.p.z));
      },
    );
    check('turns back past the edge of the map', told && !S.home && far < 2200, `${far.toFixed(0)} m beyond`);
    // a mission takes him out of the air
    air(900, 200, 48 * fast);
    await step(20);
    const flew = S.state;
    g.missions.start('kachalu');
    let m = 0;
    while (m++ < 1500 && (S.state !== 'none' || !g.missions.active)) {
      await step(1);
      if (m % 60 === 0) await new Promise((r) => C.real.st(r, 30));
    }
    await step(120);
    check(
      'a mission ends the flight and gives everything back',
      flew === 'fly' &&
        g.missions.active === 'kachalu' &&
        S.state === 'none' &&
        !P.aboard &&
        !I.use &&
        !o.away &&
        P.position.y < g.world.heightAt(P.position.x, P.position.z) + 12,
      `${flew} -> ${S.state}, mission ${g.missions.active}, ${P.state}, camera ${P.camera.mode}`,
    );
    const n = shots.length,
      sh = document.createElement('canvas');
    sh.width = 480 * 4;
    sh.height = 270 * Math.ceil(n / 4);
    const x = sh.getContext('2d');
    shots.forEach((q, i) => x.drawImage(q, (i % 4) * 480, ((i / 4) | 0) * 270));
    return { R, sheet: sh.toDataURL('image/jpeg', 0.88) };
  }, +opt('--plane', 0));
  fs.writeFileSync(path.join(OUT, `fly${opt('--plane', 0)}.jpg`), Buffer.from(r.sheet.split(',')[1], 'base64'));
  for (const q of r.R) ok(...q);
} catch (e) {
  ok('ran to the end', false, e.message.slice(0, 400));
} finally {
  await b.close();
  await server?.close();
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
