// Shooting on foot without a graphics chip: aiming modes, where bullets go, recoil, loading, holding the breath, controller. Usage: BLIND=1 FAST=4 node tools/qa/shoot.mjs [outdir for pictures] [guns,...]   (needs URL_BASE=http://localhost:PORT of a running dev server)
import fs from 'fs';
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
const [, , out, only = 'ak,enfield,svd,makarov,double'] = process.argv;
if (out) fs.mkdirSync(out, { recursive: true });
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, v);
  if (!c) bad++;
};
const b = await launch(),
  p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('pageerror', (e) => ok(false, 'page error', e.message));
const seen = new Set();
p.on('console', (m) => {
  const t = m.text().slice(0, 300);
  if (m.type() === 'error' && !/404|ReadPixels/.test(t) && !seen.has(t)) {
    seen.add(t);
    console.log('ERROR', t);
  }
});
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(() => {
  const B = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    pad = { connected: true, id: 'xbox', axes: [0, 0, 0, 0], buttons: B };
  window.__pad = {
    on: false,
    set(i, v) {
      B[i] = { pressed: v > 0, value: v };
    },
    axes: pad.axes,
  };
  navigator.getGamepads = () => (window.__pad.on ? [pad] : []);
});
const t0 = Date.now();
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&notraffic&quality=${process.env.QUALITY ?? 'low'}&t=${process.env.HOUR ?? 10}`);
await p.waitForFunction('window.__ready', null, { timeout: 400000 });
console.log('ready after', Math.round((Date.now() - t0) / 1000), 's');
const pic = async (n) => {
  if (!out) return;
  await p.evaluate(() => window.__look());
  await p.screenshot({ path: `${out}/${n}.png`, timeout: 180000 });
  console.log('picture', n);
};
await p.evaluate(async () => {
  const g = window.__game,
    { combat } = await import('/src/combat/index.ts'),
    w = (window.w = combat(g)),
    V = g.player.position.constructor;
  window.V = V;
  window.nap = (s, each) => {
    const t = g.time + s;
    return new Promise((r) => {
      const f = () => {
        each?.();
        g.time >= t ? r() : setTimeout(f, 8);
      };
      f();
    });
  };
  g.missions.explore();
  await nap(1);
  const X = -690,
    Z = -583,
    yaw = 1.75;
  g.player.teleport(X, Z, yaw);
  g.player.camera.reset(yaw);
  g.setAmbient?.(0);
  g.npcs.setAmbient?.(0);
  /* a passing car takes the bullet */ g.vehicles.setTraffic(0);
  await nap(1);
  /* a man of straw: takes hits, does nothing */ window.dummy = (d, side = 0) => {
    const x = X + Math.sin(yaw) * d - Math.cos(yaw) * side,
      z = Z + Math.cos(yaw) * d + Math.sin(yaw) * side,
      at = new V(x, g.world.floorAt(x, z), z),
      f = {
        id: 'straw' + Math.random(),
        side: 'them',
        position: at,
        velocity: new V(),
        yaw: 0,
        alive: true,
        crouching: false,
        lit: 1,
        safe: 0,
        got: [],
        eyes: (o) => o.copy(at).setY(at.y + 1.65),
        chest: (o) => o.copy(at).setY(at.y + 1.25),
        meet: (o, u, max) => {
          for (const [y, r, zone] of [
            [1.65, 0.13, 'head'],
            [1.25, 0.24, 'chest'],
            [0.95, 0.22, 'belly'],
            [0.5, 0.2, 'leg'],
          ]) {
            const c = new V(at.x, at.y + y, at.z).sub(o),
              k = c.dot(u);
            if (k > 0 && k < max && c.addScaledVector(u, -k).length() < r) return { dist: k - r * 0.5, zone, bone: 'Spine2' };
          }
          return null;
        },
        take: (h) => {
          f.got.push(h);
          return f.got.length > 5 ? 'down' : 'hurt';
        },
      };
    f.off = w.fighters.add(f);
    return f;
  };
  window.lookAt = (q, k = 1) => {
    const c = g.player.camera,
      e = q.clone().sub(c.eye && c.eye.k > 0.5 ? c.eye.p : g.camera.position),
      y = Math.atan2(e.x, e.z),
      pt = Math.atan2(e.y, Math.hypot(e.x, e.z));
    c.yaw += (((y - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;
    c.pitch += (pt - c.pitch) * k;
  };
  window.press = async (s = 0.05) => {
    const m = g.input.mouse;
    m.left = m.leftHit = true;
    await nap(s);
    m.left = false;
  };
  /* until he has done with his gun */ window.idle = async (max = 8) => {
    const t = g.time + max;
    while (w.guns.now?.held.busy && g.time < t) await nap(0.02);
  };
});
const chest = `new V(f.position.x, f.position.y + 1.25, f.position.z)`;
for (const id of only.split(',')) {
  const r = await p.evaluate(
    async ([id, chest]) => {
      const g = window.__game,
        G = w.guns,
        m = g.input.mouse,
        c = g.player.camera,
        o = {};
      g.settings.sights = m.right = false;
      G.clear();
      await G.give(id);
      await nap(1.2);
      await idle();
      const q = G.now.gun,
        f = (window.f = dummy(25)),
        at = () => eval(chest);
      o.up = 0;
      const e0 = g.camera.position.clone().sub(g.player.position).length();
      m.right = true;
      let t = g.time;
      await nap(0.02);
      while (G.k < 1 && g.time < t + 2) await nap(0.01);
      o.up = g.time - t;
      for (let i = 0; i < 20; i++) {
        lookAt(at(), 0.6);
        await nap(0.03);
      }
      o.back = g.camera.position.clone().sub(g.player.position).length();
      o.fov = g.camera.fov;
      o.foe = G.foe;
      o.e0 = e0;
      const H = G.now.held,
        muz = H.mark('muzzle', new V()),
        dir = new V(0, 0, 1).transformDirection(H.o.matrixWorld),
        want = G.aim.clone().sub(muz).normalize();
      o.point = (dir.angleTo(want) * 180) / Math.PI;
      /* single shots, each time back on the target */ let shots = 0;
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 8; j++) {
          lookAt(at(), 0.5);
          await nap(0.02);
        }
        const n = G.now.rounds;
        await press();
        if (G.now.rounds < n) shots++;
        await nap(Math.max(0.5, q.gap + 0.15));
        if (!G.now.rounds) await nap(0.5);
        await idle();
      }
      o.hits = f.got.length;
      o.shots = shots;
      o.miss = H.o && g.player.rig.palms.map((x) => +x.miss.toFixed(3));
      /* a long burst: how far the view climbs, and how much comes back */ for (let j = 0; j < 10; j++) {
        lookAt(at(), 0.5);
        await nap(0.02);
      }
      if (!G.now.rounds) await nap(q.load.empty + 0.8);
      const p0 = c.lookPitch,
        y0 = c.lookYaw;
      let top = 0;
      m.left = m.leftHit = true;
      await nap(1, () => {
        top = Math.max(top, c.lookPitch - p0);
      });
      m.left = false;
      o.wide = G.wide;
      await nap(1);
      o.climb = (top * 180) / Math.PI;
      o.rest = ((c.lookPitch - p0) * 180) / Math.PI;
      o.side = ((c.lookYaw - y0) * 180) / Math.PI;
      f.off();
      return o;
    },
    [id, chest],
  );
  ok(
    r.hits >= 4 && r.shots === 4,
    `${id}: what lies in the middle is hit`,
    `${r.hits} hits, ${r.shots} shots at 25 m; ready after ${r.up.toFixed(2)} s; barrel ${r.point.toFixed(1)} deg off the spot; view ${r.e0.toFixed(1)} -> ${r.back.toFixed(1)} m, ${r.fov.toFixed(0)} deg; one second held: climbs ${r.climb.toFixed(1)}, stays ${r.rest.toFixed(1)}, aside ${r.side.toFixed(1)} deg; hands off by ${r.miss}`,
  );
  await p.evaluate(async (chest) => {
    window.f = dummy(18);
    const at = eval(chest);
    for (let i = 0; i < 20; i++) {
      lookAt(at, 0.6);
      await nap(0.03);
    }
  }, chest);
  await pic(`${id}_shoulder`);
  const s = await p.evaluate(async (chest) => {
    const g = window.__game,
      G = w.guns,
      m = g.input.mouse,
      at = eval(chest),
      before = G.aim.clone();
    let far = 0;
    const y0 = g.player.camera.lookYaw;
    if (!G.now.gun.aim.scope) {
      g.input.sim('KeyV', true);
      await nap(0.05);
      g.input.sim('KeyV', false);
    }
    await nap(0.5, () => {
      far = Math.max(far, G.aim.distanceTo(before));
    });
    const drift = G.aim.distanceTo(before),
      n = f.got.length;
    for (let i = 0; i < 10; i++) {
      lookAt(at, 0.5);
      await nap(0.03);
    }
    return { e: G.e, s: G.now.held.s, glass: G.glass, drift, far, near: g.camera.near, fov: g.camera.fov, n };
  }, chest);
  ok(
    s.e === 1 && s.drift < 1.2,
    `${id}: through the sights, the view stays on the spot`,
    `drifts ${s.drift.toFixed(2)} m at 18 m, ${s.fov.toFixed(0)} deg, glass ${s.glass.toFixed(1)}`,
  );
  await pic(`${id}_sights`);
  const l = await p.evaluate(async (chest) => {
    const g = window.__game,
      G = w.guns,
      q = G.now.gun,
      m = g.input.mouse,
      o = {};
    f.got = [];
    const at = eval(chest);
    if (!G.now.rounds) await nap(q.load.empty + 1);
    for (let i = 0; i < 6; i++) {
      lookAt(at, 0.6);
      await nap(0.03);
    }
    await press();
    await nap(0.1);
    o.hit = f.got.length;
    m.right = false;
    await nap(1);
    G.now.rounds = 0;
    const s0 = G.now.spare,
      t = g.time;
    g.input.sim('KeyR', true);
    await nap(0.05);
    g.input.sim('KeyR', false);
    while (G.now.rounds < Math.min(q.mag, s0) && g.time < t + 14) await nap(0.02);
    o.secs = g.time - t;
    o.rounds = G.now.rounds;
    o.spent = s0 - G.now.spare;
    await idle(3);
    o.idle = !G.now.held.busy;
    g.settings.sights = false;
    f.off();
    return o;
  }, chest);
  ok(l.hit > 0 && l.rounds > 0 && l.idle, `${id}: hits through the sights, loads`, `${l.rounds} rounds in ${l.secs.toFixed(1)} s`);
}
const z = await p.evaluate(async (chest) => {
  const g = window.__game,
    G = w.guns,
    m = g.input.mouse,
    c = g.player.camera,
    o = {};
  G.clear();
  await G.give('svd');
  await nap(1.3);
  m.right = true;
  await nap(1);
  const sway = async () => {
    let lo = 9,
      hi = -9;
    await nap(2.5, () => {
      lo = Math.min(lo, c.off.yaw);
      hi = Math.max(hi, c.off.yaw);
    });
    return hi - lo;
  };
  o.free = await sway();
  g.input.sim('ShiftLeft', true);
  await nap(0.7);
  o.held = await sway();
  o.air = G.breath;
  o.out = 1;
  o.ends = false;
  await nap(3, () => {
    o.out = Math.min(o.out, G.breath);
    o.ends ||= !G.holding;
  });
  g.input.sim('ShiftLeft', false);
  m.right = false;
  await nap(0.6);
  o.back = c.eye === null && g.camera.near > 0.1;
  /* controller */ await G.give('ak');
  await nap(1.4);
  const P = window.__pad;
  P.on = true;
  const push = async (i, f, v = 1) => {
    P.set(i, v);
    let r = false;
    await nap(0.3, () => {
      r ||= !!f();
    });
    P.set(i, 0);
    await nap(0.2);
    return r;
  };
  o.aims = await push(6, () => G.k > 0.5);
  const n = G.now.rounds;
  await push(7, () => 0);
  o.shoots = G.now.rounds < n;
  await nap(0.8);
  o.loads = await push(5, () => G.load >= 0);
  await nap(3);
  o.swaps = await push(3, () => 0);
  await nap(1.2);
  o.swaps = G.now.gun.id === 'svd';
  await push(3, () => 0);
  await nap(1.2);
  /* the stick alone finds the man */ const f = dummy(20, 1.1);
  const y0 = c.yaw;
  P.set(6, 1);
  await nap(0.6);
  o.pull = Math.abs(c.yaw - y0) > 0.01;
  P.set(6, 0);
  await nap(0.6);
  f.off();
  P.on = false;
  await nap(0.2);
  return o;
}, chest);
ok(
  z.held < z.free * 0.3 && z.air < 0.7 && z.out < 0.02 && z.ends,
  'holding the breath makes the scope still, for a while',
  `${(z.free * 57.3).toFixed(2)} -> ${(z.held * 57.3).toFixed(2)} deg, air ${z.air.toFixed(2)} -> ${z.out.toFixed(2)}`,
);
ok(z.back, 'the view is back as it was');
for (const [k, n] of Object.entries({ aims: 'LT aims', shoots: 'RT shoots', loads: 'RB loads', swaps: 'Y changes the gun' })) ok(z[k], n);
const y = await p.evaluate(async () => {
  const g = window.__game,
    G = w.guns,
    P = g.player,
    m = g.input.mouse,
    o = {};
  /* a wall close behind, then close before him */ const h = (d, k) =>
    g.physics.raycast(new V(P.position.x, P.position.y + 1.3, P.position.z), new V(Math.sin(d), 0, Math.cos(d)), k, 0xffffffff);
  void h;
  w.clear();
  o.empty = !P.gun && !G.now && P.arms === null && P.limit > 1e6 && P.aimYaw === null && P.camera.eye === null;
  await nap(0.3);
  o.palms = P.rig.palms.every((q) => q.w === 0);
  return o;
});
ok(y.empty && y.palms, 'without a gun he is as before');
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
