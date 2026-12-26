// Measures how each vehicle drives and compares it with the real one. Usage: node tools/qa/drive.mjs [corolla motorbike ...] [--only accel,brake] [--json out.json] [--against old.json]
// The cars drive with the game's own physics on a flat test ground high above the map. Nothing is drawn and no time is waited for, so it runs in seconds, also without a graphics chip, and gives the same numbers every time.
// The real figures and where they come from: docs/feel/driving.md
import fs from 'fs';
import { launch } from './browser.mjs';
import { REAL } from './drive-real.mjs';
const argv = process.argv.slice(2),
  opt = (k) => {
    const i = argv.indexOf(k);
    return i < 0 ? null : argv.splice(i, 2)[1];
  };
const json = opt('--json'),
  against = opt('--against'),
  only = opt('--only')?.split(','),
  kinds = argv.length ? argv : Object.keys(REAL);
let base = process.env.URL_BASE,
  server = null;
if (!base) {
  const { createServer } = await import('vite');
  server = await createServer({ logLevel: 'error', server: { port: 5291, hmr: false } });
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
    const r = (all[k] = await p.evaluate(([k, o]) => window.__lab(k, o), [k, only]));
    console.log(`\n${k}`);
    for (const [n, v] of Object.entries(r)) {
      const w = REAL[k]?.[n],
        miss = w && (v === null || v < w[0] || v > w[1]);
      if (miss) bad++;
      console.log(`  ${miss ? 'OFF ' : w ? 'ok  ' : '    '} ${n.padEnd(26)} ${String(v).padStart(7)}${w ? `   real ${w[0]} to ${w[1]}` : ''}`);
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
    for (const n in all[k]) if (old[k] && old[k][n] !== all[k][n]) console.log(`  ${k.padEnd(10)} ${n.padEnd(26)} ${old[k][n]} -> ${all[k][n]}`);
}
console.log(bad ? `\n${bad} FIGURES OFF` : '\nALL PASS');
process.exit(bad ? 1 : 0);

/** Runs in the page. */
function lab() {
  const g = window.__game,
    x = g.vehicles.ctx,
    W = g.physics.world,
    T = window.THREE,
    dt = 1 / 60,
    Y = 400,
    R2 = (n, d = 2) => (n === null || !Number.isFinite(n) ? null : +n.toFixed(d));
  g.player = {
    position: new T.Vector3(0, Y, 0),
    velocity: new T.Vector3(),
    root: new T.Object3D(),
    yaw: 0,
    health: 100,
    maxHealth: 100,
    state: 'foot',
    vehicle: null,
    camera: { shake() {} },
    teleport() {},
    damage() {},
  };
  let ground = 'asphalt',
    slope = 0;
  const at = (z) => Y + z * Math.tan(slope);
  // the test ground: flat, or a slope along z
  let floor = null;
  const lay = (deg = 0) => {
    if (floor) W.removeCollider(floor, false);
    slope = (deg * Math.PI) / 180;
    const D = window.__RAPIER.ColliderDesc.cuboid(6000, 5, 6000)
      .setRotation({ x: Math.sin(-slope / 2), y: 0, z: 0, w: Math.cos(slope / 2) })
      .setTranslation(0, Y - 5 / Math.cos(slope), 0)
      .setFriction(1)
      .setCollisionGroups(((1 << 16) | 0xffff) >>> 0);
    floor = W.createCollider(D);
  };
  const world = g.world;
  world.heightAt = (_x, z) => at(z);
  world.floorAt = (_x, z) => at(z);
  world.surfaceAt = () => ground;
  x.roads.ground = (_x, z) => at(z);
  x.roads.deck = () => null;
  const sky = (wet, lie) => {
    g.sky.air.wet = wet;
    g.sky.air.lie = lie;
  };
  const far = new T.Vector3();
  let crash = [];
  g.on('vehicle:crash', (e) => crash.push(e.power));
  let t = 0;
  const step = (each) => {
    g.time += dt;
    t += dt;
    each?.();
    g.input.poll();
    g.physics.step(dt, far, window.__fixed);
  };
  const key = (...on) => {
    for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) g.input.sim(c, on.includes(c));
  };
  const run = (s, f) => {
    const n = Math.round(s / dt);
    for (let i = 0; i < n; i++) {
      step();
      if (f && f(i * dt) === false) return i * dt;
    }
    return null;
  };
  let v = null;
  const fresh = (kind, o = {}) => {
    key();
    g.vehicles.exit();
    for (const c of [...x.list]) c.remove();
    ground = o.on ?? 'asphalt';
    lay(o.deg ?? 0);
    sky(o.wet ?? 0, o.lie ?? 0);
    const base = x.models.has(kind) || kind === 'taxi' || kind === 'police' ? kind : 'corolla';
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
      }[base] ?? base;
    v = g.vehicles.spawn(own, { x: 0, z: o.z ?? 0, yaw: 0, y: at(o.z ?? 0), look: base });
    g.vehicles.enter(v);
    run(1.2);
    crash = [];
    return v;
  };
  /** Keeps it straight with the keys, as a player does. */ const straight = (...k) => {
    const e = -v.yaw - v.position.x * 0.03;
    key(...k, ...(e > 0.02 ? ['KeyA'] : e < -0.02 ? ['KeyD'] : []));
  };
  const place = () => {
    const p = v.body.translation();
    return [p.x, p.z];
  };
  const reach = (kmh, s = 60) => {
    const r = run(s, () => {
      straight('KeyW');
      return v.speed * 3.6 < kmh;
    });
    return r;
  };
  const stop = (...k) => {
    let a = place(),
      d = 0;
    const s = run(20, () => {
      straight(...k);
      const p = place();
      d += Math.hypot(p[0] - a[0], p[1] - a[1]);
      a = p;
      return Math.abs(v.speed) > 0.25;
    });
    return [d, s];
  };
  const TOP = {
    corolla: 100,
    wagon: 100,
    hilux: 80,
    jeep: 80,
    surf: 80,
    buggy: 80,
    van: 80,
    minibus: 60,
    truck: 50,
    jingle: 50,
    motorbike: 60,
    zarang: 40,
    cargo: 40,
    tractor: 20,
    bicycle: 15,
  };
  const S = {
    accel(k, r) {
      fresh(k);
      let nose = 0;
      const m = [[20], [50], [80], [100]];
      run(45, () => {
        straight('KeyW');
        nose = Math.max(nose, Math.asin(v.fwd.y));
        for (const q of m) if (q[1] === undefined && v.speed * 3.6 >= q[0]) q[1] = t0();
        return m.some((q) => q[1] === undefined);
      });
      function t0() {
        return t - S.t;
      }
      for (const [s, a] of m) if (a !== undefined) r[`0 to ${s} km/h, s`] = R2(a);
      r['nose up, deg'] = R2((nose * 180) / Math.PI, 1);
    },
    top(k, r) {
      fresh(k, { z: -1950 });
      let a = 0;
      run(70, () => {
        straight('KeyW');
        a = v.speed;
      });
      r['top speed, km/h'] = R2(a * 3.6, 0);
    },
    brake(k, r) {
      const V = Math.min(60, TOP[k]);
      for (const [n, o] of [
        ['tar', {}],
        ['wet tar', { wet: 1 }],
        ['dirt', { on: 'dirt' }],
        ['snow', { on: 'dirt', lie: 1 }],
      ]) {
        fresh(k, o);
        if (reach(V) === null) continue;
        let dive = 0;
        const [d] = (() => {
          let a = place(),
            d = 0;
          run(25, () => {
            straight('KeyS');
            dive = Math.max(dive, -Math.asin(v.fwd.y));
            const p = place();
            d += Math.hypot(p[0] - a[0], p[1] - a[1]);
            a = p;
            return v.speed > 0.25;
          });
          return [d];
        })();
        r[`stop from ${V}, ${n}, m`] = R2(d, 1);
        if (n === 'tar') r['nose down, deg'] = R2((dive * 180) / Math.PI, 1);
      }
    },
    coast(k, r) {
      const V = Math.min(50, TOP[k]);
      fresh(k);
      if (reach(V) === null) return;
      const s = run(60, () => {
        straight();
        return v.speed * 3.6 > V * 0.6;
      });
      r[`rolls ${V} to ${R2(V * 0.6, 0)}, s`] = R2(s, 1);
    },
    circle(k, r) {
      fresh(k);
      let y = 0,
        py = v.yaw,
        x0 = 1e9,
        x1 = -1e9,
        z0 = 1e9,
        z1 = -1e9,
        turned = 0;
      run(60, () => {
        key('KeyA', ...(v.speed < 2 ? ['KeyW'] : []));
        y = v.yaw;
        const d = Math.atan2(Math.sin(y - py), Math.cos(y - py));
        py = y;
        turned += d;
        if (turned > 0.8) {
          const h = v.hubs?.find((q) => q.front && q.x <= 0) ?? { x: 0, z: v.zf };
          const p = place(),
            X = p[0] + v.fwd.x * h.z + v.left.x * h.x,
            Z = p[1] + v.fwd.z * h.z + v.left.z * h.x;
          x0 = Math.min(x0, X);
          x1 = Math.max(x1, X);
          z0 = Math.min(z0, Z);
          z1 = Math.max(z1, Z);
        }
        return turned < 7.4;
      });
      r['turning circle, m'] = R2(Math.max(x1 - x0, z1 - z0), 1);
    },
    corner(k, r) {
      // hold a speed and full steering: grip, lean of the body, slide
      const V = Math.min(50, TOP[k] * 0.8);
      for (const [n, o] of [
        ['tar', {}],
        ['dirt', { on: 'dirt' }],
        ['snow', { on: 'dirt', lie: 1 }],
      ]) {
        fresh(k, o);
        if (reach(V) === null) continue;
        let g0 = 0,
          gN = 0,
          roll = 0,
          slip = 0,
          tip = 1;
        run(5, (s) => {
          key('KeyA', ...(v.speed * 3.6 < V ? ['KeyW'] : []));
          if (s > 2) {
            g0 += Math.abs(v.yawRate * v.speed) / 9.81;
            gN++;
            roll = Math.max(roll, Math.abs(Math.asin(v.left.y)));
          }
          slip = Math.max(slip, Math.abs(v.slip));
          tip = Math.min(tip, v.up.y);
        });
        r[`cornering, ${n}, g`] = R2(g0 / gN);
        if (n === 'tar') {
          r['body lean, deg'] = R2((roll * 180) / Math.PI, 1);
          r['lean per g, deg'] = R2((roll * 180) / Math.PI / (g0 / gN), 1);
        }
        r[`slide, ${n}, deg`] = R2((slip * 180) / Math.PI, 0);
        if (tip < 0.8) r[`tips over, ${n}`] = R2(tip);
      }
    },
    answer(k, r) {
      const V = Math.min(50, TOP[k] * 0.8);
      fresh(k);
      if (reach(V) === null) return;
      let top = 0;
      const hist = [];
      run(1.6, () => {
        key('KeyA', ...(v.speed * 3.6 < V ? ['KeyW'] : []));
        hist.push(Math.abs(v.yawRate));
        top = Math.max(top, Math.abs(v.yawRate));
      });
      r['steering answers after, s'] = R2(hist.findIndex((q) => q > hist[hist.length - 1] * 0.63) * dt);
      r['overshoot'] = R2(top / hist[hist.length - 1]);
      let n = 0;
      run(3, () => {
        key();
        n++;
        return Math.abs(v.yawRate) > 0.06 || Math.abs(v.slip) > 0.03;
      });
      r['straight again after, s'] = R2(n * dt);
    },
    lane(k, r) {
      const V = Math.min(80, TOP[k] * 0.9);
      fresh(k);
      if (reach(V) === null) return;
      let slip = 0,
        tip = 1;
      const swing = (s, ...q) =>
        run(s, () => {
          key('KeyW', ...q);
          slip = Math.max(slip, Math.abs(v.slip));
          tip = Math.min(tip, v.up.y);
        });
      swing(0.45, 'KeyA');
      swing(0.9, 'KeyD');
      swing(0.45, 'KeyA');
      swing(2.5);
      r[`swerve at ${R2(V, 0)}: slide, deg`] = R2((slip * 180) / Math.PI, 0);
      r['swerve: spins'] = Math.abs(v.yaw) > 1.2 || tip < 0.6 ? 1 : 0;
    },
    hand(k, r) {
      const V = Math.min(45, TOP[k] * 0.8);
      fresh(k, { on: 'dirt' });
      if (reach(V) === null) return;
      const y = v.yaw;
      run(1, () => key('Space', 'KeyA'));
      r['handbrake turn, 1 s, deg'] = R2((Math.abs(Math.atan2(Math.sin(v.yaw - y), Math.cos(v.yaw - y))) * 180) / Math.PI, 0);
      run(2.5, () => straight('KeyW'));
      r['caught again, deg'] = R2((Math.abs(v.slip) * 180) / Math.PI, 0);
    },
    hill(k, r) {
      for (const [n, o] of [
        ['tar', {}],
        ['dirt', { on: 'dirt' }],
        ['snow', { on: 'dirt', lie: 1 }],
      ]) {
        let best = 0;
        for (const deg of [4, 8, 12, 16, 20, 24, 28, 32]) {
          fresh(k, { ...o, deg });
          run(5, () => straight('KeyW'));
          if (v.speed < 0.5) break;
          best = deg;
        }
        r[`climbs, ${n}, deg`] = best;
      }
      fresh(k, { deg: 10 });
      g.vehicles.exit();
      const a = place();
      v.ctl.gas = v.ctl.steer = 0;
      run(4);
      const b = place();
      r['creeps when parked, m'] = R2(Math.hypot(a[0] - b[0], a[1] - b[1]));
      fresh(k, { deg: 10 });
      const c = place()[1];
      run(3);
      r['rolls back on 10 deg, m'] = R2(Math.abs(place()[1] - c), 1);
    },
    down(k, r) {
      fresh(k, { deg: -8, on: 'dirt' });
      if (reach(Math.min(40, TOP[k])) === null) return;
      const [d] = stop('KeyS');
      r['stop, 8 deg downhill dirt, m'] = R2(d, 1);
    },
    reverse(k, r) {
      fresh(k);
      let m = 0;
      run(8, () => {
        key('KeyS');
        m = Math.min(m, v.speed);
      });
      r['reverse, km/h'] = R2(-m * 3.6, 0);
    },
    wall(k, r) {
      const V = Math.min(50, TOP[k] * 0.8);
      for (const [n, yaw] of [
        ['head on', 0],
        ['at 20 deg', (70 * Math.PI) / 180],
      ]) {
        fresh(k);
        if (reach(V) === null) continue;
        const q = v.body.translation(),
          box = window.__RAPIER.ColliderDesc.cuboid(30, 6, 0.5)
            .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
            .setTranslation(q.x, Y, q.z + 14)
            .setFriction(0.8)
            .setCollisionGroups(((2 << 16) | 0xffff) >>> 0),
          w = W.createCollider(box);
        const s = v.speed;
        crash = [];
        let up = 0,
          y0 = q.y,
          back = 0,
          tip = 1,
          hit = 0,
          kept = null;
        run(3, (e) => {
          if (hit || crash.length || v.speed < s * 0.9) {
            hit += dt;
            key();
            if (hit > 0.4) kept ??= Math.hypot(v.vel.x, v.vel.z) / s;
          } else straight(...(e < 1 ? ['KeyW'] : []));
          up = Math.max(up, v.body.translation().y - y0);
          back = Math.min(back, v.speed);
          tip = Math.min(tip, v.up.y);
        });
        r[`wall ${n}: knock, m/s`] = R2(Math.max(0, ...crash), 1);
        r[`wall ${n}: health left`] = R2((v.health / v.maxHealth) * 100, 0);
        if (!yaw) {
          r['bounce, share of speed'] = R2(-back / s);
        } else r['speed kept along the wall'] = R2(kept);
        r[`wall ${n}: thrown up, m`] = R2(up);
        if (tip < 0.7) r[`wall ${n}: tips`] = R2(tip);
        W.removeCollider(w, false);
      }
    },
    bump(k, r) {
      // standing car hit from behind at 36 km/h by the same kind of car
      fresh(k);
      const o = g.vehicles.spawn(v.kind, { x: 0, z: 40, yaw: 0, y: Y, look: v.look });
      run(0.5);
      v.body.setLinvel({ x: 0, y: 0, z: 10 }, true);
      let m = 0;
      run(6, () => {
        straight();
        m = Math.max(m, o.speed);
      });
      r['shunt: other car gets, m/s'] = R2(m, 1);
      r['shunt: pushed, m'] = R2(o.body.translation().z - 40, 1);
    },
    noise(k, r) {
      if (TOP[k] < 40) return;
      fresh(k, { on: 'dirt' });
      if (reach(40) === null) return;
      let a = 0,
        n = 0,
        py = null,
        pv = 0;
      run(4, () => {
        straight(...(v.speed * 3.6 < 40 ? ['KeyW'] : []));
        const y = v.body.linvel().y;
        if (py !== null) {
          a += ((y - pv) / dt) ** 2;
          n++;
        }
        py = 1;
        pv = y;
      });
      r['shaking on dirt at 40, m/s2'] = R2(Math.sqrt(a / n), 1);
    },
    revs(k, r) {
      if (v?.mute) return;
      fresh(k);
      let n = 0,
        pg = v.gear,
        lo = 1e9;
      run(12, () => {
        straight('KeyW');
        if (v.gear !== pg) {
          n += Math.sign(v.gear - pg) > 0 ? 1 : 10;
          pg = v.gear;
        }
        if (t - S.t > 1) lo = Math.min(lo, v.rpm);
      });
      r['gears in 12 s'] = v.gear;
      r['hunting'] = n >= 10 ? 1 : 0;
    },
  };
  window.__lab = (k, only) => {
    const r = {};
    for (const n of Object.keys(S)) {
      if (typeof S[n] !== 'function' || (only && !only.includes(n))) continue;
      S.t = t + 1.2;
      /* after the car has settled */ S[n](k, r);
    }
    return r;
  };
}
