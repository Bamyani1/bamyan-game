// Nobody gets into a holy place (src/city/holy.ts): from many spots round each shut mosque, shrine and grave of Kabul the hero runs, climbs and jumps at its walls and gates, comes down on them from above and drives a car at them. And nothing in there comes to harm: each harm is tried outside first, so that one that harms nobody is noticed.
// Usage: BLIND=1 FAST=4 DARK=1 URL_BASE=http://localhost:PORT node tools/qa/holy.mjs [first words of ids: khishti,sakhi] [metres between two spots, 14] [--shots dir]
import fs from 'fs';
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
const at = process.argv.indexOf('--shots'),
  out = at > 0 ? process.argv.splice(at, 2)[1] : '',
  [, , only = '', apart = 14] = process.argv;
let bad = 0;
const ok = (c, n, v = '') => {
  console.log(c ? 'PASS' : 'FAIL', n, typeof v === 'string' ? v : JSON.stringify(v));
  if (!c) bad++;
};
const b = await launch(),
  p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on('pageerror', (e) => ok(false, 'page error', e.message));
p.on('console', (m) => m.text().startsWith('qa: ') && process.env.TELL && console.log(Math.round(performance.now() / 1000), m.text()));
await p.routeWebSocket(/.*/, () => {});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&quality=low&t=10&city=kabul`);
await p.waitForFunction('window.__ready', null, { timeout: 280000 });
/* the clock of the game runs fast only while the script waits: browser.mjs */ const play = async (f, a) => {
  let end = false;
  const r = p.evaluate(f, a).finally(() => (end = true));
  while (!end) await p.waitForTimeout(400);
  return r;
};
const places = await play(async () => {
  const g = window.__game;
  window.nap = (s, each) => {
    const t = g.time + s;
    return new Promise((r) => {
      const f = () => {
        each?.();
        g.time >= t ? r() : requestAnimationFrame(f);
      };
      f();
    });
  };
  const [{ combat }, { soldier }, H, { here }] = await Promise.all(['/src/combat/index.ts', '/src/combat/soldier.ts', '/src/city/holy.ts', '/src/city/index.ts'].map((f) => import(f)));
  Object.assign(window, { war: combat(g), soldier, holy: (x, z) => H.holy(g, { x, z }) });
  console.log('qa: ready');
  await nap(1);
  g.npcs.setAmbient(0);
  g.vehicles.setTraffic(0);
  window.go = async (x, z) => {
    g.player.teleport(x, z, 0);
    const P = g.player.position,
      V = P.constructor;
    for (let i = 0; i < 40 && !g.physics.raycast(new V(x, P.y + 30, z), new V(0, -1, 0), 90); i++) await nap(1);
    /* far away the exact ground comes late, and on the rough one before it he stands lower and slides */ const t = performance.now(),
      there = () => [...window.__valley.spots.values()].some((s) => s.tile && x >= s.tile.x0 && x < s.tile.x0 + 1024 && z >= s.tile.z0 && z < s.tile.z0 + 1024 && s.tile.need(x, z, 450) === 1e9);
    do await nap(1);
    while (!there() && performance.now() - t < 240000);
    await nap(1);
    g.player.teleport(x, z, 0);
    await nap(1);
  };
  return here.byhand.filter((o) => o.holy !== undefined).map((o) => [o.id, o.p]);
});
const words = new Set(places.map(([id]) => id.split(/[ _]/)[0]));
/* a new sight that calls itself holy must have a shut outline */ if (!only)
  for (const n of fs.readdirSync('src/city/kabul/landmarks')) {
    const says = /mosque|shrine|tomb|grave|holy|prayer/i.test(['index.ts', 'plan.ts'].map((f) => (fs.existsSync(`src/city/kabul/landmarks/${n}/${f}`) ? fs.readFileSync(`src/city/kabul/landmarks/${n}/${f}`, 'utf8') : '')).join());
    ok(!says || words.has(n), `${n}: ${says ? 'holy, and shut' : 'no holy place'}`);
  }
let first = true,
  hit = 0;
for (const [name, line] of places) {
  if (only && !only.split(',').some((q) => name.startsWith(q))) continue;
  hit++;
  const r = await play(
    async ([line, apart]) => {
      const g = window.__game,
        P = g.player,
        V = P.position.constructor,
        r = { spots: 0, near: 0, ways: [], cars: 0 },
        key = (k, on) => g.input.sim(k, on);
      let turn = 0;
      for (let a = 0, b = line.length - 2; a < line.length; b = a, a += 2) turn += line[b] * line[a + 1] - line[a] * line[b + 1];
      await go(line[0], line[1]);
      for (let b = 0; b < line.length; b += 2) {
        const a = (b + 2) % line.length,
          L = Math.hypot(line[a] - line[b], line[a + 1] - line[b + 1]),
          u = (line[a] - line[b]) / L,
          w = (line[a + 1] - line[b + 1]) / L,
          /* outwards */ nx = w * Math.sign(turn),
          nz = -u * Math.sign(turn),
          n = Math.max(1, Math.round(L / apart));
        for (let i = 0; i < n && L > 1; i++) {
          const t = (L * (i + 0.5)) / n,
            x = line[b] + u * t,
            z = line[b + 1] + w * t,
            yaw = Math.atan2(-nx, -nz),
            at = [x + nx * 3, z + nz * 3];
          if (holy(...at)) continue;
          r.spots++;
          for (const how of ['runs and jumps', 'from above', 'by car']) {
            let deep = false,
              gap = 99,
              car = null;
            const look = () => {
              P.camera.yaw = yaw;
              const q = car?.position ?? P.position;
              deep ||= holy(q.x, q.z);
              /* metres before the line */ gap = Math.min(gap, (q.x - x) * nx + (q.z - z) * nz);
            };
            if (how === 'by car') {
              if (i % 3) continue;
              const s = [x + nx * 14, z + nz * 14],
                q = g.world.floorAt(...s);
              if (holy(...s) || g.physics.raycast(new V(s[0], q + 1.2, s[1]), new V(-nx, 0, -nz), 11) || Math.abs(g.world.floorAt(...at) - q) > 2.5) continue;
              r.cars++;
              car = g.vehicles.spawn('corolla', { x: s[0], z: s[1], yaw, id: 'qa_car' + r.cars });
              await nap(0.4);
              car.body.setLinvel({ x: -nx * 22, y: 0.5, z: -nz * 22 }, true);
              await nap(2, look);
              car.remove();
            } else {
              const y = g.world.floorAt(...at);
              P.teleport(...at, yaw, how === 'from above' ? y + 9 : undefined);
              P.camera.yaw = yaw;
              key('ShiftLeft', true);
              key('KeyW', true);
              let k = 0;
              await nap(how === 'from above' ? 2.2 : 3, () => {
                look();
                if (k++ % 8 === 0) key('Space', true);
                else if (k % 8 === 4) key('Space', false);
              });
              key('KeyW', false);
              key('ShiftLeft', false);
              key('Space', false);
              P.health = P.maxHealth;
              if (gap < 1.6) r.near++;
            }
            console.log('qa: ' + [r.spots, how, deep, P.state, Math.round(g.time)].join(' '));
            if (deep) r.ways.push([how, Math.round(x), Math.round(z), [P.position.x, P.position.y, P.position.z].map((v) => +v.toFixed(1))]);
          }
        }
      }
      /* an old saved game that ends in there */ const X = line.filter((_, i) => !(i & 1)),
        Z = line.filter((_, i) => i & 1),
        mid = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [Math.min(...X) + ((Math.max(...X) - Math.min(...X)) * (1 + (i % 3))) / 4, Math.min(...Z) + ((Math.max(...Z) - Math.min(...Z)) * (1 + ((i / 3) | 0))) / 4]).find((q) => holy(...q));
      P.teleport(...mid, 0);
      r.was = holy(P.position.x, P.position.z);
      await nap(1.5);
      r.saved = !holy(P.position.x, P.position.z);
      r.mid = mid;
      return r;
    },
    [line, +apart],
  );
  ok(r.spots > 3 && r.near > r.spots && !r.ways.length, `${name}: no way in from ${r.spots} spots, ${r.cars} times by car; ${r.near} times of ${2 * r.spots} right at the wall`, r.ways);
  ok(r.was && r.saved, `${name}: whoever is in there stands outside at once`);
  if (first) {
    first = false;
    const h = await play(async (mid) => {
      const g = window.__game,
        P = g.player,
        w = window.war,
        V = P.position.constructor,
        dir = (a, b) => b.clone().sub(a).normalize(),
        r = {},
        put = async (x, z, foe) => {
          const n = g.npcs.spawn({ model: 'man_a', look: 1, x, z, id: 'qa_man' + Math.random() });
          for (let i = 0; i < 200 && !n.rig; i++) await nap(0.05);
          if (foe) n.setHostile(true, { damage: 5 });
          return n;
        },
        /* beside him, on the side away from there, in the open */ o = [0, 1, 2, 3, 4, 5, 6, 7]
          .map((i) => [P.position.x + 1.5 * Math.sin(i * 0.785), P.position.z + 1.5 * Math.cos(i * 0.785)])
          .filter((q) => !holy(...q))
          .sort((a, b) => Math.hypot(b[0] - mid[0], b[1] - mid[1]) - Math.hypot(a[0] - mid[0], a[1] - mid[1]))
          .find((q) => !g.physics.raycast(P.position.clone().setY(P.position.y + 1.1), new V(q[0] - P.position.x, 0, q[1] - P.position.z).normalize(), 3)),
        y = (q) => g.world.floorAt(...q),
        HARMS = {
          shot: (n, q) => {
            for (let k = 0; k < 3; k++) w.shoot({ gun: { damage: 60, range: 80, speed: 400 }, from: q, dir: dir(q, n.position.clone().setY(n.position.y + 1.1)), by: w.me });
          },
          blast: (n, q) => w.blast(q.clone().lerp(n.position, 0.4), 9, 200, w.me),
          blow: (n, q) => n.struck(26, q, true, true, 1),
          fall: (n, q) => n.fall(q, 3, true),
        };
      for (const k in HARMS)
        for (const [where, a] of [['out', o], ['in', mid]]) {
          const armed = k === 'shot' || k === 'blast',
            n = await put(...a, !armed),
            m = armed && soldier(g, n, { side: 'them', gun: 'ak', spare: 90, grenades: 0 });
          if (m) n.position.set(a[0], y(a), a[1]);
          await nap(0.2);
          if (m) n.position.set(a[0], y(a), a[1]);
          const who = m || n,
            hp = who.health,
            /* two metres off, with nothing between, and not in there itself */ q = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new V(a[0] + 2 * Math.sin(i * 0.785), y(a) + 1.5, a[1] + 2 * Math.cos(i * 0.785))).find((v) => (where === 'in' || !holy(v.x, v.z)) && !g.physics.raycast(v, dir(v, new V(a[0], y(a) + 1.1, a[1])), 2)) ?? new V(a[0], y(a) + 1.5, a[1] + 1);
          let down = false;
          HARMS[k](n, q);
          await nap(0.6, () => (down ||= n.down || n.floored));
          r[`${k} ${where}`] = [Math.round(hp - who.health), down];
          if (m) m.remove();
          n.remove();
          P.health = P.maxHealth;
        }
      const n = await put(...mid, false),
        s = soldier(g, n, { side: 'them', gun: 'ak', spare: 90, grenades: 0 });
      await nap(0.3);
      r.placed = holy(s.position.x, s.position.z);
      s.remove();
      n.remove();
      w.clear();
      return r;
    }, r.mid);
    for (const k of ['shot', 'blast', 'blow', 'fall']) ok((h[k + ' out'][0] > 0 || h[k + ' out'][1]) && !h[k + ' in'][0] && !h[k + ' in'][1], `${name}: ${k} harms nobody in there`, [h[k + ' out'], h[k + ' in']]);
    ok(!h.placed, `${name}: an enemy put there stands outside`);
  }
}
/* what everybody may enter stays open */ const open = await play(async () => {
  const g = window.__game,
    r = {};
  for (const n of ['khishti_gate', 'sakhi_gate', 'shamshira_front', 'idgah_gate', 'idgah_park', 'rahman_gate', 'rahman_street', 'timur_garden', 'timur_steps', 'babur_axis', 'babur_mosque', 'babur_tomb', 'khatam_gate', 'khatam_place', 'yaqub_front', 'wazir_gate', 'fazl_front', 'murad_lane', 'murad_court']) {
    const a = g.world.anchor(n);
    await go(a.x, a.z);
    r[n] = [+Math.hypot(g.player.position.x - a.x, g.player.position.z - a.z).toFixed(2), holy(a.x, a.z), g.player.state, ...g.npcs.list.filter((n) => Math.hypot(n.position.x - a.x, n.position.z - a.z) < 5).map((n) => n.id + ' ' + n.hostile)];
  }
  return r;
});
for (const n in open) ok(open[n][0] < 0.6 && !open[n][1], `${n} is open`, open[n]);
if (out) {
  fs.mkdirSync(out, { recursive: true });
  for (const n of Object.keys(open)) {
    await play(async (n) => {
      const g = window.__game,
        a = g.world.anchor(n);
      g.npcs.setAmbient(1);
      await go(a.x, a.z);
      g.player.teleport(a.x, a.z, a.yaw);
      g.player.camera.yaw = a.yaw;
      g.player.camera.pitch = 0;
      await nap(2);
    }, n);
    await p.screenshot({ path: `${out}/${n}.png`, timeout: 120000 });
  }
}
if (!hit) ok(false, 'something was played: no holy place is called ' + only);
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
