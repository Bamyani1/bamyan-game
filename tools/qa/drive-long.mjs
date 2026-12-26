// Drives one long road from end to end with the keys, as a player would, and writes down what the road is like. Usage: node tools/qa/drive-long.mjs <from x,z> <to x,z> [--car hilux] [--hour 10] [--traffic 1] [--trace]   (needs URL_BASE=http://localhost:PORT of a running dev server; about a minute for each kilometre)
// Per kilometre: speed, bends, how rough it is, who came the other way, people, animals, houses and trees beside the road, and the longest stretch in which nothing at all happened.
import { launch } from './browser.mjs';
process.env.BLIND ??= '1';
process.env.LONG ??= '40';
const args = process.argv.slice(2),
  opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d),
  [from, to] = args.slice(0, 2).map((s) => s.split(',').map(Number));
const b = await launch(),
  p = await b.newPage({ viewport: { width: 320, height: 200 } });
p.on('pageerror', (e) => console.log('ERR', e.message));
p.on('console', (m) => {
  if (m.text().startsWith('km ')) console.log(m.text());
});
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(() => {
  const raf = window.requestAnimationFrame.bind(window),
    now = performance.now.bind(performance);
  let q = [],
    t = 0,
    on = false;
  window.requestAnimationFrame = (f) => (on ? q.push(f) : raf(f));
  performance.now = () => (on ? t : now());
  window.__real = now;
  window.__hand = async () => {
    t = now();
    on = true;
    await new Promise((r) => setTimeout(r, 200));
    return () => {
      t += 1000 / 60;
      const l = q;
      q = [];
      for (const f of l) f(t);
    };
  };
});
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5311'}/?qa&mission=free&fulltraffic&quality=low&t=${opt('--hour', 10)}`);
await p.waitForFunction('window.__ready', null, { timeout: 170000 });
const r = await p.evaluate(
  async ([from, to, look, density, trace]) => {
    const g = window.__game,
      x = g.vehicles.ctx,
      W = g.world,
      rest = () => new Promise((r) => setTimeout(r, 0)),
      loaded = async () => {
        const e = window.__real() + 20000;
        const near = () => {
          const P = g.player.position,
            V = window.__valley;
          if (V)
            for (const q of V.spots.values()) {
              const x0 = q.i * 1024 - 2048,
                z0 = q.k * 1024 - 2048;
              if (Math.hypot(Math.max(0, x0 - P.x, P.x - x0 - 1024), Math.max(0, z0 - P.z, P.z - z0 - 1024)) < 250 && !q.tile?.shown) return true;
            }
          return false;
        };
        while (near() && window.__real() < e) {
          const o = g.vehicles.get('long')?.body,
            t = o?.translation(),
            l = o?.linvel(),
            a = o?.angvel();
          /* the car waits where it is, and then goes on as it was */ hand();
          if (o) {
            o.setTranslation(t, true);
            o.setLinvel(l, true);
            o.setAngvel(a, true);
          }
          await new Promise((r) => setTimeout(r, 5));
        }
      };
    if (g.engine.gate) g.engine.gate.on = false;
    /* nothing is drawn here, so nothing would ever pass it */ const t0 = window.__real(),
      hand = await window.__hand();
    g.vehicles.setTraffic(density);
    const way = x.roads.route(...from, ...to).filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.5),
      S = [0];
    for (let i = 1; i < way.length; i++) S.push(S[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
    const end = S[S.length - 1];
    const yaw0 = Math.atan2(way[3][0] - way[0][0], way[3][1] - way[0][1]);
    g.player.teleport(way[0][0], way[0][1], yaw0);
    for (let i = 0; i < 90; i++) {
      hand();
      await rest();
    }
    await loaded();
    const c = g.vehicles.spawn('corolla', { look, x: way[0][0], z: way[0][1], yaw: yaw0, id: 'long' });
    c.dust = 0.1;
    g.vehicles.enter(c);
    g.player.camera.yaw = yaw0;
    const held = {},
      key = (k, on) => {
        if (!!held[k] === on) return;
        held[k] = on;
        window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k, bubbles: true }));
      };
    let k = 0,
      s = 0;
    const at = (d) => {
      let i = k;
      while (i < S.length - 2 && S[i + 1] < d) i++;
      const t = Math.min(1, (d - S[i]) / (S[i + 1] - S[i]));
      return [way[i][0] + (way[i + 1][0] - way[i][0]) * t, way[i][1] + (way[i + 1][1] - way[i][1]) * t, i];
    };
    const dir = (d) => {
        const a = at(d),
          b = at(d + 4);
        return Math.atan2(b[0] - a[0], b[1] - a[1]);
      },
      turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
    const rows = [];
    const fresh = () => ({ t: 0, m: 0, bend: 0, shake: 0, jolt: 0, met: 0, over: 0, people: 0, beasts: 0, houses: 0, trees: 0, slow: 0, hits: 0, off: 0 });
    let R = fresh(),
      quiet = 0,
      qs = 0,
      worst = [0, 0],
      km = 0,
      vy0 = 0,
      stuck = 0,
      side = new Map(),
      seen = new Set(),
      resets = 0;
    let over = 0;
    const gaps = [],
      faults = [],
      homes = W.buildings.map((o) => [o.p[0], o.p[1]]);
    for (const t of W.light?.tiles.values() ?? [])
      for (let q = 0; q < t.houses.length; q += 7) homes.push([t.i * 1024 - 1536 + t.houses[q] / 16, t.k * 1024 - 1536 + t.houses[q + 1] / 16]);
    g.on('vehicle:crash', (e) => {
      if (e.v === c && e.power > 2) {
        R.hits++;
        faults.push(
          `crash ${e.power.toFixed(1)} at ${Math.round(c.position.x)},${Math.round(c.position.z)} km ${(s / 1000).toFixed(2)} with ${c.lastHitBy?.look ?? 'ground or wall'}`,
        );
      }
    });
    const event = (what) => {
      if (s - qs > 250) gaps.push([Math.round(s - qs), Math.round(qs), what]);
      if (s - qs > worst[0]) worst = [s - qs, qs];
      qs = s;
    };
    for (let n = 0; s < end - 15 && n < 60 * 3000; n++) {
      const P = c.position;
      {
        let i = k,
          bd = 1e9;
        for (let j = Math.max(0, k - 2); j < Math.min(S.length - 1, k + 14); j++) {
          const [ax, az] = way[j],
            dx = way[j + 1][0] - ax,
            dz = way[j + 1][1] - az,
            l = S[j + 1] - S[j],
            t = Math.max(0, Math.min(1, ((P.x - ax) * dx + (P.z - az) * dz) / l / l)),
            d = Math.hypot(P.x - ax - dx * t, P.z - az - dz * t);
          if (d < bd) {
            bd = d;
            i = j;
            s = S[j] + t * l;
          }
        }
        k = i;
        if (bd > 9) R.off += 1 / 60;
      }
      over = Math.max(0, over - 1 / 60);
      const V = Math.max(0, c.speed),
        ro = W.nearestRoad(P.x, P.z, 12, 3)?.road,
        lane = ro && ro.w >= 5 && !ro.oneway ? Math.min(1.9, ro.w * 0.24) * (over > 0 ? -0.75 : 1) : 0,
        ahead = 5 + V * 0.55,
        q = at(s + ahead),
        a = dir(s + ahead),
        tx = q[0] - Math.cos(a) * lane,
        tz = q[1] + Math.sin(a) * lane;
      let e = turn(c.yaw, Math.atan2(tx - P.x, tz - P.z));
      const want = Math.max(-1, Math.min(1, (e * 4.2) / (0.35 + V * 0.03)));
      const ph = (n % 6) / 6;
      key('KeyA', want > 0 && want > ph + 0.05);
      key('KeyD', want < 0 && -want > ph + 0.05);
      let vt = !ro || ro.w < 5 ? 9 : ro.paved ? 23 : 15;
      const here = dir(s);
      for (let d = 0; d < 12 + (V * V) / 8; d += 5) {
        const kap = Math.abs(turn(dir(s + d - 5), dir(s + d + 5))) / 10;
        vt = Math.min(vt, Math.sqrt((ro?.paved ? 4 : 3) / Math.max(kap, 1e-3) + 9 * Math.max(0, d - 8)));
      }
      let block = 1e9,
        front = null;
      for (const o of x.list) {
        if (o === c) continue;
        const dx = o.position.x - P.x,
          dz = o.position.z - P.z,
          f = dx * c.fwd.x + dz * c.fwd.z,
          l = Math.abs(dx * c.left.x + dz * c.left.z);
        if (f > 0 && f < 60 && l < c.model.hw + o.model.hw + 0.3)
          (f - 5 < block && ((block = f - 5), (front = o)),
            (vt = Math.min(vt, Math.max(0, o.fwd.dot(c.fwd) > 0 ? o.speed : 0) + Math.sqrt(Math.max(0, f - 6) * 6))));
      }
      {
        /* a slower one in front, the other lane free and the road straight: pass him */ const slow = x.list.find((o) => {
            if (o === c || o.fwd.dot(c.fwd) < 0.3 || o.speed > 17) return false;
            const dx = o.position.x - P.x,
              dz = o.position.z - P.z,
              f = dx * c.fwd.x + dz * c.fwd.z;
            return f > (over > 0 ? -9 : 0) && f < 28 && Math.abs(dx * c.left.x + dz * c.left.z) < 5;
          }),
          free = !x.list.some((o) => {
            const dx = o.position.x - P.x,
              dz = o.position.z - P.z,
              f = dx * c.fwd.x + dz * c.fwd.z;
            return o !== c && f > 0 && f < 190 && o.fwd.dot(c.fwd) < -0.3 && o.speed > 0.5;
          });
        if (slow && free && ro?.w >= 6 && Math.abs(turn(dir(s + 10), dir(s + 90))) < 0.35) over = 1.2;
        else if (over > 0 && !free && slow && (slow.position.x - P.x) * c.fwd.x + (slow.position.z - P.z) * c.fwd.z > 6) over = 0;
      }
      key('KeyW', V < vt - 0.3);
      key('KeyS', V > vt + 1.5);
      hand();
      if (n % 30 === 0) await rest();
      if (n % 600 === 0)
        console.log(
          `km ${(s / 1000).toFixed(2)} after ${(n / 60) | 0} s of driving, ${((window.__real() - t0) / 1000) | 0} s of waiting, ${(V * 3.6) | 0} km/h, wanted ${(vt * 3.6) | 0}, next vehicle ${block | 0} m, ${x.list.length} vehicles, ${g.npcs.list.length} people`,
        );
      if (n % 120 === 0) await loaded();
      if (trace && n % 20 === 0)
        console.log(
          `km ~ ${s | 0} m, at ${P.x.toFixed(1)},${P.z.toFixed(1)}, ${(V * 3.6) | 0} of ${(vt * 3.6) | 0} km/h, beside the line ${Math.hypot(P.x - at(s)[0], P.z - at(s)[1]).toFixed(1)}, turn ${want.toFixed(2)}, road ${ro ? ro.cls + ' ' + ro.w : 'none'}, uphill ${c.fwd.y.toFixed(2)}, gas ${c.throttle.toFixed(1)} gear ${c.gear}, tank ${c.fuel.toFixed(2)}, wheels down ${c.onGround}`,
        );
      // what it was like
      const vy = c.body.linvel().y,
        acc = (vy - vy0) * 60;
      vy0 = vy;
      if (n > 60) {
        R.shake += acc * acc;
        if (Math.abs(acc) > 14) R.jolt++;
      }
      R.t += 1 / 60;
      R.m += V / 60;
      R.bend += Math.abs(turn(here, dir(s + V / 60)));
      if (V < 2) {
        R.slow += 1 / 60;
        stuck += 1 / 60;
      } else stuck = 0;
      if (stuck > 14) {
        stuck = 0;
        resets++;
        faults.push(
          `stuck at ${Math.round(P.x)},${Math.round(P.z)} km ${(s / 1000).toFixed(2)} ${block < 20 ? `behind ${front.look} (${front.brain ? front.brain.mode + (front.brain.halt ? ', letting people out' : '') : front.parked ? 'parked' : 'nobody in it'}), ${front.fwd.dot(c.fwd) > 0 ? 'same way' : 'other way'}, its next ${(front.brain?.gap ?? 0) | 0} m ${front.brain?.blocker === c ? 'is this car' : ''}` : ''}`,
        );
        const w = at(s + 30);
        c.place(w[0], w[1], dir(s + 30));
      }
      if (n % 10 === 0) {
        for (const o of x.list) {
          if (o === c) continue;
          const dx = o.position.x - P.x,
            dz = o.position.z - P.z,
            f = dx * c.fwd.x + dz * c.fwd.z;
          if (Math.abs(f) > 60 || Math.abs(dx * c.left.x + dz * c.left.z) > 8) continue;
          const was = side.get(o);
          side.set(o, f);
          if (was > 0 && f <= 0) {
            if (o.fwd.dot(c.fwd) < 0) {
              R.met++;
            } else R.over++;
            if (o.driver) event('car');
          }
        }
        for (const w of g.npcs.list) {
          const d = Math.hypot(w.position.x - P.x, w.position.z - P.z);
          if (d < 32 && !seen.has(w)) {
            seen.add(w);
            R.people++;
            event('person');
          }
        }
        for (const w of [...g.zoo.fowl.list, ...g.zoo.tied.map((h) => h.b)]) {
          const d = Math.hypot(w.x - P.x, w.z - P.z);
          if (d < 40 && !seen.has(w)) {
            seen.add(w);
            R.beasts++;
            event('animal');
          }
        }
        let bend = 0;
        for (let d = 0; d < 40; d += 8) bend += turn(dir(s + d), dir(s + d + 8));
        if (Math.abs(bend) > 0.5) event('bend');
      }
      if (n % 60 === 0) {
        let h = 0;
        for (const o of homes)
          if (Math.hypot(o[0] - P.x, o[1] - P.z) < 60 && !seen.has(o)) {
            seen.add(o);
            h++;
          }
        R.houses += h;
        if (h) event('house');
      }
      if (s >= (km + 1) * 1000 || (s >= end - 16 && R.m > 50)) {
        const o = {
          km,
          at: `${Math.round(P.x)},${Math.round(P.z)}`,
          kmh: Math.round((R.m / R.t) * 3.6),
          'bends, deg': Math.round((R.bend * 180) / Math.PI),
          rough: +Math.sqrt(R.shake / R.t / 60).toFixed(1),
          jolts: R.jolt,
          'came towards': R.met,
          overtook: R.over,
          people: R.people,
          animals: R.beasts,
          houses: R.houses,
          'standing, s': Math.round(R.slow),
          'off the road, s': +R.off.toFixed(1),
          crashes: R.hits,
          road: ro ? `${ro.cls} ${ro.w} ${ro.s ?? ''}` : '',
        };
        console.log('km ' + JSON.stringify(o));
        rows.push(o);
        R = fresh();
        km++;
      }
    }
    event('end');
    return { km: +(end / 1000).toFixed(1), rows, gaps, faults, resets, worst: worst.map(Math.round) };
  },
  [from, to, opt('--car', 'corolla'), +opt('--traffic', 1), args.includes('--trace')],
);
console.log(`${r.km} km. Nothing for more than 250 m (length, from metre, then came):`);
for (const q of r.gaps.sort((a, b) => b[0] - a[0]).slice(0, 25)) console.log('  ', q.join(' '));
console.log(`${r.faults.length} faults, put back on the road ${r.resets} times`);
for (const f of r.faults) console.log('  ', f);
await b.close();
