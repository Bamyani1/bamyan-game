// What the hands and eyes get while driving, which drive.mjs does not measure: how soon the car answers a key and a stick, how calm it is at speed,
// what the camera does, and whether a stuck car gets free. Usage: node tools/qa/drive-feel.mjs [corolla buggy ...] [--only answer,calm,tail,crash,pad,camera,stuck] [--json out.json] [--against old.json]
// Same test ground and physics as drive.mjs: nothing is drawn, half a minute, the same numbers every time. The ranges are what finished driving games do; they are in docs/feel/driving.md.
import fs from 'fs';
import { launch } from './browser.mjs';
const argv = process.argv.slice(2),
  opt = (k) => {
    const i = argv.indexOf(k);
    return i < 0 ? null : argv.splice(i, 2)[1];
  };
const json = opt('--json'),
  against = opt('--against'),
  only = opt('--only')?.split(','),
  kinds = argv.length ? argv : ['corolla', 'hilux', 'van', 'truck', 'motorbike', 'zarang', 'buggy'];
let base = process.env.URL_BASE,
  server = null;
/** [least, most] for every vehicle; a vehicle's own row overrides it. */
const GOOD = {
  'gas answers after, s': [0.03, 0.3],
  'brake answers after, s': [0.02, 0.15],
  'tap at speed: turns, deg': [0.4, 4],
  'tap at speed: straight again, s': [0, 0.8],
  'held at speed: slide, deg': [0, 9],
  'stick half: share of full turn': [0.3, 0.55],
  'stick a tenth past the dead middle: share': [0, 0.08],
  'trigger half: share of full pull': [0.35, 0.65],
  'camera behind in a bend, deg': [3, 14],
  'camera turns at most, deg/s': [0, 75],
  'camera straight again after, s': [0.4, 1.8],
  'camera tilts up on a 10 deg climb, deg': [2.5, 6],
  'dirt, after gas in a bend: straight again, s': [0, 1.5],
  'dirt, after the lock: straight again, s': [0, 1.5],
  'dirt, tail out: spins': [0, 0],
  'wall ahead: thrown back, m': [0.2, 2.2],
  'wall ahead: turned by, deg': [0, 8],
  'wall ahead: on its wheels': [1, 1],
  'wall ahead: 3 m back from it after, s': [0, 2],
  'half the nose on a wall: his again after, s': [0, 1.5],
  'camera pumps when braking, m': [0, 2],
  'wedged: backs out, m': [2, 99],
  'on a block: R frees, m': [1.5, 99],
  'on its side: R rights it': [1, 1],
  'between walls: R frees, m': [1.5, 99],
};
const OWN = {
  truck: { 'gas answers after, s': [0.1, 0.6], 'tap at speed: turns, deg': [0.2, 4] },
  motorbike: {
    'held at speed: slide, deg': [0, 12],
    'dirt, gas in a bend: tail out, deg': [8, 20],
    'dirt, rear locked 0.7 s: tail out, deg': [15, 30],
    'dirt, in a bend: leans, deg': [20, 40],
    'wall ahead: 3 m back from it after, s': [0, 3.5] /* no reverse gear: he pushes it back with his feet */,
  },
};
if (!base) {
  const { createServer } = await import('vite');
  server = await createServer({ logLevel: 'error', server: { port: 5292, hmr: false } });
  await server.listen();
  base = server.resolvedUrls.local[0].replace(/\/$/, '');
}
process.env.BLIND = '1';
const b = await launch();
let bad = 0;
const all = {};
try {
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on('pageerror', (e) => {
    bad++;
    console.log('PAGEERROR', e.message);
  });
  await p.routeWebSocket(/.*/, () => {});
  await p.goto(`${base}/?qa&only=vehicles&notraffic&quality=low&t=12`);
  await p.waitForFunction('window.__ready', null, { timeout: 150000 });
  await p.evaluate(async () => {
    window.__RAPIER = (await import('/src/core/physics.ts')).RAPIER;
    window.__Camera = (await import('/src/actors/camera.ts')).Camera;
    const P = window.__game.physics,
      s = P.step.bind(P);
    await new Promise((f) => {
      P.step = (dt, at, fixed) => {
        window.__fixed = fixed;
        P.step = s;
        f();
      };
    });
    window.__game.setPaused(true);
  });
  await p.evaluate(lab);
  for (const k of kinds) {
    const r = (all[k] = await p.evaluate(([k, o]) => window.__feel(k, o), [k, only]));
    console.log(`\n${k}`);
    for (const [n, v] of Object.entries(r)) {
      const w = OWN[k]?.[n] ?? GOOD[n],
        miss = w && (v === null || v < w[0] || v > w[1]);
      if (miss) bad++;
      console.log(`  ${miss ? 'OFF ' : w ? 'ok  ' : '    '} ${n.padEnd(40)} ${String(v).padStart(7)}${w ? `   good ${w[0]} to ${w[1]}` : ''}`);
    }
  }
} finally {
  await b.close();
  await server?.close();
}
if (json) fs.writeFileSync(json, JSON.stringify(all, null, 1) + '\n');
if (against) {
  const old = JSON.parse(fs.readFileSync(against, 'utf8'));
  console.log('\nChanged:');
  for (const k in all)
    for (const n in all[k]) if (old[k] && old[k][n] !== all[k][n]) console.log(`  ${k.padEnd(10)} ${n.padEnd(40)} ${old[k][n]} -> ${all[k][n]}`);
}
console.log(bad ? `\n${bad} FIGURES OFF` : '\nALL PASS');
process.exit(bad ? 1 : 0);

/** Runs in the page. */
function lab() {
  const g = window.__game,
    x = g.vehicles.ctx,
    W = g.physics.world,
    T = window.THREE,
    RA = window.__RAPIER,
    dt = 1 / 60,
    Y = 400,
    DEG = 180 / Math.PI,
    R2 = (n, d = 2) => (n === null || !Number.isFinite(n) ? null : +n.toFixed(d));
  const cam = new window.__Camera(g);
  g.started = true;
  g.player = {
    position: new T.Vector3(0, Y, 0),
    velocity: new T.Vector3(),
    root: new T.Object3D(),
    yaw: 0,
    health: 100,
    maxHealth: 100,
    state: 'foot',
    vehicle: null,
    camera: cam,
    teleport() {},
    damage() {},
    tumble() {},
  };
  let ground = 'asphalt',
    slope = 0,
    floor = null;
  const at = (z) => Y + z * Math.tan(slope),
    lay = (deg = 0) => {
      if (floor) W.removeCollider(floor, false);
      slope = (deg * Math.PI) / 180;
      floor = W.createCollider(
        RA.ColliderDesc.cuboid(6000, 5, 6000)
          .setRotation({ x: Math.sin(-slope / 2), y: 0, z: 0, w: Math.cos(slope / 2) })
          .setTranslation(0, Y - 5 / Math.cos(slope), 0)
          .setFriction(1)
          .setCollisionGroups(((1 << 16) | 0xffff) >>> 0),
      );
    };
  const world = g.world;
  world.heightAt = (_x, z) => at(z);
  world.floorAt = (_x, z) => at(z);
  world.surfaceAt = () => ground;
  world.nearestRoad = () => null;
  world.roads = [];
  x.roads.ground = (_x, z) => at(z);
  x.roads.deck = () => null;
  const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  let padOn = false;
  navigator.getGamepads = () => (padOn ? [pad] : []);
  const stick = (lx, gas = 0) => {
      padOn = true;
      pad.axes[0] = lx;
      pad.buttons[7].value = gas;
      pad.buttons[7].pressed = gas > 0.05;
    },
    keys = () => {
      padOn = false;
      pad.axes[0] = 0;
      pad.buttons[7].value = 0;
      pad.buttons[7].pressed = false;
      g.input.usingPad = false;
    };
  const far = new T.Vector3(),
    sb = { pos: null, yaw: 0, speed: 0, crouch: 0, aim: 0, vehicle: true, bike: false, top: 0, len: 0, head: new T.Vector3(), eyeYaw: 0 };
  let v = null,
    t = 0,
    seen = null;
  const step = () => {
    g.time += dt;
    t += dt;
    g.input.poll();
    g.physics.step(dt, far, window.__fixed);
    if (!v) return;
    v.sync(1);
    sb.pos = v.position;
    sb.yaw = v.yaw;
    sb.speed = v.speed;
    cam.update(dt, sb);
    seen?.();
    g.input.flush();
  };
  const key = (...on) => {
    for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) g.input.sim(c, on.includes(c));
  };
  const run = (s, f) => {
    const n = Math.round(s / dt);
    for (let i = 0; i < n; i++) {
      if (f && f(i * dt) === false) return i * dt;
      step();
    }
    return null;
  };
  const solid = [];
  const wall = (px, pz, hx, hy, hz, yaw = 0, y = hy) => {
    const c = W.createCollider(
      RA.ColliderDesc.cuboid(hx, hy, hz)
        .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
        .setTranslation(px, Y + y, pz)
        .setFriction(0.8)
        .setCollisionGroups(((2 << 16) | 0xffff) >>> 0),
    );
    solid.push(c);
    return c;
  };
  const fresh = (kind, on = 'asphalt', deg = 0) => {
    key();
    keys();
    seen = null;
    g.vehicles.exit();
    for (const c of [...x.list]) c.remove();
    for (const c of solid.splice(0)) W.removeCollider(c, false);
    ground = on;
    lay(deg);
    const own =
      {
        wagon: 'corolla',
        jeep: 'hilux',
        surf: 'hilux',
        buggy: 'hilux',
        minibus: 'van',
        jingle: 'truck',
        cargo: 'zarang',
        tractor: 'truck',
        bicycle: 'motorbike',
      }[kind] ?? kind;
    v = g.vehicles.spawn(own, { x: 0, z: 0, yaw: 0, y: Y, look: kind });
    g.vehicles.enter(v);
    sb.bike = v.kind === 'motorbike' || v.kind === 'zarang';
    sb.top = v.model.box.max.y;
    sb.len = v.model.box.max.z - v.model.box.min.z;
    cam.reset(0);
    run(1.2);
    return v;
  };
  const straight = (...k) => {
    const e = -v.yaw - v.position.x * 0.03;
    key(...k, ...(e > 0.02 ? ['KeyA'] : e < -0.02 ? ['KeyD'] : []));
  };
  const reach = (kmh, s = 60) =>
    run(s, () => {
      straight('KeyW');
      return v.speed * 3.6 < kmh;
    });
  const hold = (kmh, ...k) => key(...k, ...(v.speed * 3.6 < kmh ? ['KeyW'] : []));
  const TOP = {
    corolla: 100,
    wagon: 100,
    hilux: 90,
    jeep: 90,
    surf: 90,
    buggy: 90,
    van: 80,
    minibus: 60,
    truck: 55,
    jingle: 55,
    motorbike: 70,
    zarang: 40,
    cargo: 40,
    tractor: 20,
    bicycle: 15,
  };
  const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  /** Seconds until the change of speed has half of its best strength. */ const half = (secs, each) => {
    const a = [];
    let pv = v.speed;
    run(secs, () => {
      each();
      a.push(Math.abs(v.speed - pv) / dt);
      pv = v.speed;
    });
    const sm = a.map((_, i) => (a[i] + (a[i - 1] ?? a[i]) + (a[i - 2] ?? a[i])) / 3),
      top = Math.max(...sm);
    return sm.findIndex((q) => q > top * 0.5) * dt;
  };
  const S = {
    answer(k, r) {
      fresh(k);
      r['gas answers after, s'] = R2(half(2, () => key('KeyW')));
      fresh(k);
      if (reach(Math.min(50, TOP[k] * 0.8)) === null) return;
      r['brake answers after, s'] = R2(half(1, () => key('KeyS')));
    },
    calm(k, r) {
      // near its top speed: a short tap on a steering key, then the key held
      const V = TOP[k];
      fresh(k);
      if (reach(V) === null) return;
      const y0 = v.yaw;
      let peak = 0;
      run(0.12, () => hold(V, 'KeyA'));
      let n = 0,
        done = null;
      run(3, (s) => {
        hold(V);
        peak = Math.max(peak, Math.abs(v.yawRate));
        if (Math.abs(v.yawRate) < 0.02 && Math.abs(v.slip) < 0.01) {
          if (++n > 6 && done === null) done = s;
        } else n = 0;
      });
      r['tap at speed: turns, deg'] = R2(Math.abs(turn(v.yaw, y0)) * DEG, 1);
      r['tap at speed: straight again, s'] = R2(done ?? 3);
      r['tap at speed: yaw rate, deg/s'] = R2(peak * DEG, 1);
      fresh(k);
      if (reach(V) === null) return;
      let slip = 0,
        gl = 0;
      run(2.5, () => {
        hold(V, 'KeyA');
        slip = Math.max(slip, Math.abs(v.slip));
        gl = Math.max(gl, Math.abs(v.yawRate * v.speed) / 9.81);
      });
      r['held at speed: slide, deg'] = R2(slip * DEG, 1);
      r['held at speed: g'] = R2(gl);
      fresh(k, 'dirt');
      if (reach(Math.min(60, V)) === null) return;
      slip = 0;
      let spun = 0;
      run(4, () => {
        key('KeyW', 'KeyA');
        slip = Math.max(slip, Math.abs(v.slip));
        if (Math.abs(v.slip) > 1.2) spun = 1;
      });
      r['dirt, gas and full lock: slide, deg'] = R2(slip * DEG, 0);
      r['dirt, gas and full lock: spins'] = spun;
    },
    tail(k, r) {
      // dry dirt: the tail out under power and with the rear wheels locked, and how it comes back
      const out = (V, secs, ...keys) => {
        fresh(k, 'dirt');
        if (reach(V) === null) return null;
        let most = 0,
          spun = 0,
          lean = 0;
        run(secs, () => {
          key(...keys);
          most = Math.max(most, Math.abs(v.slip));
          lean = Math.max(lean, Math.abs(v.lean ?? 0));
          if (Math.abs(v.slip) > 1.2) spun = 1;
        });
        let n = 0;
        const back = run(4, () => {
          key('KeyW');
          if (Math.abs(v.slip) > 1.2) spun = 1;
          if (Math.abs(v.slip) < 0.035 && Math.abs(v.yawRate) < 0.12) n++;
          else n = 0;
          return n < 6;
        });
        return [most * DEG, back ?? 4, spun, lean * DEG];
      };
      const a = out(Math.min(28, TOP[k] * 0.6), 3, 'KeyW', 'KeyA'),
        b = out(Math.min(45, TOP[k] * 0.8), 0.7, 'Space', 'KeyA');
      if (!a || !b) return;
      r['dirt, gas in a bend: tail out, deg'] = R2(a[0], 0);
      r['dirt, after gas in a bend: straight again, s'] = R2(a[1]);
      r['dirt, rear locked 0.7 s: tail out, deg'] = R2(b[0], 0);
      r['dirt, after the lock: straight again, s'] = R2(b[1]);
      r['dirt, tail out: spins'] = a[2] + b[2];
      if (v.spec.bike) r['dirt, in a bend: leans, deg'] = R2(a[3], 0);
    },
    crash(k, r) {
      // a wall straight ahead, and a wall met with half the nose: how hard it is, and how soon the car is his again
      const V = Math.min(50, TOP[k] * 0.8),
        into = (half) => {
          fresh(k);
          if (reach(V) === null) return false;
          const z = v.position.z + 22;
          wall(half ? -30.25 : 0, z, 30, 3, 0.5);
          const v0 = v.speed;
          return (
            run(5, () => {
              straight('KeyW');
              return v.speed > v0 * 0.7;
            }) !== null
          );
        };
      if (!into(false)) return;
      let z0 = v.position.z,
        y0 = v.yaw,
        back = 0;
      run(1, () => {
        key();
        back = Math.max(back, z0 - v.position.z);
      });
      const hp = v.health;
      r['wall ahead: thrown back, m'] = R2(back);
      r['wall ahead: turned by, deg'] = R2(Math.abs(turn(v.yaw, y0)) * DEG, 0);
      r['wall ahead: on its wheels'] = v.up.y > 0.85 ? 1 : 0;
      r['wall ahead: health left, share'] = R2(hp / v.maxHealth);
      if (!into(false)) return;
      z0 = v.position.z;
      r['wall ahead: 3 m back from it after, s'] = R2(
        run(5, () => {
          key('KeyS');
          return z0 - v.position.z < 3;
        }) ?? 5,
      );
      if (!into(true)) return;
      y0 = v.yaw;
      let n = 0,
        most = 0;
      const t = run(4, () => {
        key('KeyW');
        most = Math.max(most, Math.abs(turn(v.yaw, y0)));
        if (Math.abs(v.yawRate) < 0.35 && Math.abs(v.slip) < 0.12 && v.speed > 1 && v.up.y > 0.85) n++;
        else n = 0;
        return n < 6;
      });
      r['half the nose on a wall: turned by, deg'] = R2(most * DEG, 0);
      r['half the nose on a wall: his again after, s'] = R2(t ?? 4);
    },
    pad(k, r) {
      // the left stick and the right trigger
      const V = Math.min(50, TOP[k] * 0.8),
        rate = (lx) => {
          fresh(k);
          if (reach(V) === null) return null;
          let a = 0,
            n = 0;
          run(3, (s) => {
            key(...(v.speed * 3.6 < V ? ['KeyW'] : []));
            stick(lx);
            if (s > 1.5) {
              a += Math.abs(v.yawRate);
              n++;
            }
          });
          keys();
          return a / n;
        };
      const full = rate(1);
      r['stick half: share of full turn'] = R2(rate(0.5) / full);
      r['stick a tenth past the dead middle: share'] = R2(rate(0.26) / full);
      const pull = (gas) => {
        fresh(k);
        let a = 0;
        run(1.5, () => stick(0, gas));
        a = v.speed;
        keys();
        return a;
      };
      r['trigger half: share of full pull'] = R2(pull(0.5) / pull(1));
    },
    camera(k, r) {
      const V = Math.min(50, TOP[k] * 0.8);
      fresh(k);
      if (reach(V) === null) return;
      let py = cam.lookYaw,
        fast = 0,
        lag = 0,
        n = 0;
      seen = () => {
        const w = Math.abs(turn(cam.lookYaw, py)) / dt;
        py = cam.lookYaw;
        fast = Math.max(fast, w);
      };
      run(4, (s) => {
        hold(V, 'KeyA');
        if (s > 2.5) {
          lag += Math.abs(turn(v.yaw, cam.lookYaw));
          n++;
        }
      });
      r['camera behind in a bend, deg'] = R2((lag / n) * DEG, 1);
      const back = run(4, () => {
        hold(V);
        return Math.abs(turn(v.yaw, cam.lookYaw)) > 0.035;
      });
      r['camera turns at most, deg/s'] = R2(fast * DEG, 0);
      r['camera straight again after, s'] = R2(back ?? 4);
      // a climb of 10 degrees: how far the view tilts up from where it looks on the flat
      const flat = cam.lookPitch;
      fresh(k, 'asphalt', 10);
      run(6, () => straight('KeyW'));
      if (v.speed > 2) r['camera tilts up on a 10 deg climb, deg'] = R2((cam.lookPitch - flat) * DEG, 1);
      // a handbrake turn on dirt: the view turns from the nose towards the way the car goes, by this share of the slide
      fresh(k, 'dirt');
      if (reach(Math.min(45, TOP[k] * 0.8)) !== null) {
        let a = 0,
          m = 0;
        run(1, () => key('Space', 'KeyA'));
        run(1.2, () => {
          key('KeyW');
          if (Math.abs(v.slip) > 0.15 && v.speed > 4) {
            a += turn(cam.lookYaw, v.yaw) / v.slip;
            m++;
          }
        });
        if (m > 10) r['camera in a slide: share towards the way it goes'] = R2(a / m);
      }
      const c = g.camera;
      fresh(k);
      if (reach(V) === null) return;
      const dist = () => Math.hypot(c.position.x - v.position.x, c.position.z - v.position.z);
      let d0 = 1e9,
        d1 = 0;
      seen = () => {
        const q = dist();
        d0 = Math.min(d0, q);
        d1 = Math.max(d1, q);
      };
      run(3, () => straight('KeyS', ...(v.speed < 0.5 ? ['KeyW'] : [])));
      r['camera pumps when braking, m'] = R2(d1 - d0);
      r['angle of view at rest, deg'] = R2(c.fov, 0);
      seen = null;
      if (reach(TOP[k]) !== null) r['angle of view at speed, deg'] = R2(c.fov, 0);
    },
    stuck(k, r) {
      // into a gap that narrows: both sides of the body jam
      fresh(k);
      const hw = v.model.hw,
        hl = v.model.hl,
        a = 0.09;
      for (const s of [1, -1]) wall(s * (hw + 0.3 + 0.15), 46, 0.15, 1.2, 6, -s * a);
      reach(40, 8);
      run(2.5, () => key('KeyW'));
      const z0 = v.body.translation().z;
      run(4, () => key('KeyS'));
      r['wedged: backs out, m'] = R2(z0 - v.body.translation().z, 1);
      // belly on a block, the wheels in the air
      fresh(k);
      reach(30, 6);
      run(3, () => key('Space'));
      const cl = v.spec.clear,
        b0 = v.body.translation();
      wall(b0.x, b0.z, hw * 0.45, cl * 0.5 + 0.09, hl * 0.5, v.yaw, cl * 0.5 + 0.09);
      v.body.setTranslation({ x: b0.x, y: b0.y + 0.3, z: b0.z }, true);
      run(2, () => key());
      const p0 = v.body.translation();
      run(3, () => key('KeyW'));
      r['on a block: drives off, m'] = R2(Math.hypot(v.body.translation().x - p0.x, v.body.translation().z - p0.z), 1);
      /* what the R key does */ const free = () => {
        key();
        const p = v.body.translation();
        if (v.free) v.free();
        else if (v.flipped) v.recover();
        else if (Math.abs(v.speed) < 2) v.recover(true);
        run(1.5);
        const q = v.body.translation();
        return Math.hypot(q.x - p.x, q.z - p.z);
      };
      r['on a block: R frees, m'] = R2(free(), 1);
      run(2, () => key('KeyW'));
      r['on a block: then drives, km/h'] = R2(v.speed * 3.6, 0);
      // on its side
      fresh(k);
      if (!v.spec.bike) {
        const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), 1.5);
        v.body.setRotation(q, true);
        v.body.setTranslation({ x: 0, y: Y + hw + 0.3, z: 0 }, true);
        run(2.5);
        free();
        r['on its side: R rights it'] = v.up.y > 0.9 ? 1 : 0;
      }
      // across a lane narrower than the car is long, after a crash
      fresh(k);
      reach(30, 8);
      const Lh = hl * 0.9;
      let ya = 0;
      while (ya < 1.5 && hl * Math.sin(ya) + hw * Math.cos(ya) < Lh - 0.04) ya += 0.01;
      for (const s of [1, -1]) wall(s * (Lh + 0.15), v.body.translation().z, 0.15, 1.2, 14);
      v.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ya), true);
      v.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      v.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      run(1.5);
      const w0 = v.body.translation();
      run(3, () => key('KeyW'));
      run(3, () => key('KeyS'));
      r['between walls: drives out, m'] = R2(Math.hypot(v.body.translation().x - w0.x, v.body.translation().z - w0.z), 1);
      r['between walls: R frees, m'] = R2(free(), 1);
      run(2.5, () => key('KeyW'));
      r['between walls: then drives, km/h'] = R2(Math.abs(v.speed) * 3.6, 0);
    },
  };
  window.__feel = (k, only) => {
    const r = {};
    for (const n of Object.keys(S)) if (!only || only.includes(n)) S[n](k, r);
    return r;
  };
}
