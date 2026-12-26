// Drives every vehicle from the bazaar to the mission places and back, and lists the drives that get stuck. Usage: node tools/qa/drive-reach.mjs [corolla,truck ...] [--dry]   (needs URL_BASE=http://localhost:PORT of a running dev server; snow on the ground unless --dry)
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
const args = process.argv.slice(2),
  lie = args.includes('--dry') ? 0 : 1,
  kinds = (
    args.find((a) => !a.startsWith('--')) ?? 'corolla,wagon,hilux,jeep,surf,buggy,van,minibus,truck,jingle,motorbike,zarang,cargo,tractor,bicycle'
  ).split(',');
// The anchors of the game, copied: the test loads only the vehicles.
const TO = {
  home: [-644, -568],
  teahouse: [-36, -196],
  'potato field': [630, 512],
  depot: [420, -260],
  garage: [752, -281],
  'big Buddha': [-1002, -715],
  'small Buddha': [-216, -949],
  'Shahr-e Gholghola': [741, 742],
};
const b = await launch(),
  p = await b.newPage({ viewport: { width: 320, height: 200 } });
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&only=vehicles&notraffic&quality=low&t=12`);
await p.waitForFunction('window.__ready', null, { timeout: 150000 });
const stuck = await p.evaluate(
  async ([kinds, TO, lie]) => {
    const g = window.__game,
      T = window.THREE,
      P = g.physics,
      step = P.step.bind(P);
    let fixed;
    await new Promise((f) => {
      P.step = (d, a, x) => {
        fixed = x;
        P.step = step;
        f();
      };
    });
    g.setPaused(true);
    g.sky.air.lie = lie;
    g.player = {
      position: new T.Vector3(),
      velocity: new T.Vector3(),
      root: new T.Object3D(),
      yaw: 0,
      health: 100,
      maxHealth: 100,
      state: 'scripted',
      vehicle: null,
      camera: { shake() {} },
      teleport() {},
      damage() {},
    };
    const x = g.vehicles.ctx,
      M = g.player.position,
      out = [],
      HUB = [300, -235],
      BASE = {
        wagon: 'corolla',
        jeep: 'hilux',
        surf: 'hilux',
        buggy: 'hilux',
        minibus: 'van',
        jingle: 'truck',
        cargo: 'zarang',
        tractor: 'truck',
        bicycle: 'motorbike',
      },
      turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
      clamp = (v) => Math.max(-1, Math.min(1, v));
    for (const k of kinds)
      for (const back of [false, true])
        for (const [name, at] of Object.entries(TO)) {
          const r = back ? x.roads.route(...at, ...HUB) : x.roads.route(...HUB, ...at),
            L = [0];
          for (let i = 1; i < r.length; i++) L.push(L[i - 1] + Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]));
          const end = L[L.length - 1];
          const on = (d) => {
            let i = 1;
            while (i < r.length - 1 && L[i] < d) i++;
            const q = Math.max(0, Math.min(1, (d - L[i - 1]) / (L[i] - L[i - 1] || 1)));
            return [r[i - 1][0] + (r[i][0] - r[i - 1][0]) * q, r[i - 1][1] + (r[i][1] - r[i - 1][1]) * q];
          };
          for (const c of [...x.list]) c.remove();
          const p1 = on(4),
            c = g.vehicles.spawn(BASE[k] ?? k, { x: r[0][0], z: r[0][1], yaw: Math.atan2(p1[0] - r[0][0], p1[1] - r[0][1]), look: k });
          c.driver = 'player';
          let d = 0,
            best = 0,
            since = 0,
            t = 0,
            rev = 0,
            tries = 0,
            wet = false;
          while (d < end - 8 && t < 700) {
            g.time += 1 / 60;
            t += 1 / 60;
            const q = c.body.translation();
            M.set(q.x, q.y, q.z);
            let near = 1e9,
              nd = d;
            for (let e = Math.max(0, d - 3); e < d + 9; e++) {
              const z = on(e),
                h = Math.hypot(z[0] - q.x, z[1] - q.z);
              if (h < near) {
                near = h;
                nd = e;
              }
            }
            d = nd;
            if (d > best + 2) {
              best = d;
              since = t;
              tries = 0;
            }
            // the test loads no bridge decks: a bicycle in the ditch below one is put on the far side
            if (t - since > 9) {
              if (x.roads.deck(q.x, q.z, 6) !== null && !wet) {
                const f = on(d + 16),
                  h = on(d + 20);
                c.place(f[0], f[1], Math.atan2(h[0] - f[0], h[1] - f[1]));
                wet = true;
                d += 16;
                since = t;
                continue;
              }
              if (tries++ < 2) {
                rev = 2.2;
                since = t;
              } else {
                out.push(
                  `${k} ${back ? 'from' : 'to'} ${name}: at ${Math.round(q.x)}, ${Math.round(q.z)} on ${c.surface}, ${Math.round(best)} of ${Math.round(end)} m`,
                );
                break;
              }
            }
            const V = Math.abs(c.speed),
              a = on(d + 4 + V * 0.6),
              f = on(d + 8 + V * 1.8),
              e = turn(Math.atan2(a[0] - q.x, a[1] - q.z) - c.yaw),
              bend = Math.abs(turn(Math.atan2(f[0] - q.x, f[1] - q.z) - c.yaw)),
              want = Math.max(2.5, 9 * (1 - bend * 1.3)),
              C = c.ctl;
            if (rev > 0) {
              rev -= 1 / 60;
              C.gas = -1;
              C.brake = 0;
              C.steer = -clamp(e * 3);
            } else {
              C.steer = clamp(e * 3);
              C.gas = c.speed < want ? 1 : 0;
              C.brake = c.speed > want + 1.5 ? 1 : 0;
            }
            P.step(1 / 60, M, fixed);
          }
        }
    return out;
  },
  [kinds, TO, lie],
);
console.log(`${kinds.length * 16 - stuck.length} of ${kinds.length * 16} drives arrive, ${lie ? 'in snow' : 'dry'}`);
for (const s of stuck) console.log(`  stuck: ${s}`);
await b.close();
process.exit(stuck.length ? 1 : 0);
