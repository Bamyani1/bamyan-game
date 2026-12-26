// The listening van's head and lanes without the game: how long a careful and a careless man at the telephone last in Bamyan's lanes. node tools/qa/van.mjs   (about 10 s, no browser)
// The van in the game itself: tools/qa/van_game.mjs.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
const ROOT = path.resolve(import.meta.dirname, '../..'),
  P = '/src/game/sangar/pieces/',
  { hypot, abs, atan2, sin, cos } = Math;
let bad = 0;
const ok = (n, v, d) => {
  if (!v) bad++;
  console.log(v ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? ''));
};
const vite = await createServer({
  root: ROOT,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const { Ear, EAR } = await vite.ssrLoadModule(P + 'van_ear.ts'),
    { Lanes } = await vite.ssrLoadModule(P + 'van_lanes.ts'),
    roads = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/world.json'), 'utf8')).roads,
    DT = 0.05,
    CENTRE = { x: 260, z: -255 },
    R = 230;
  const L = new Lanes(roads, CENTRE, R);
  ok(
    'a net of lanes without dead ends',
    L.list.length >= 8 && L.list.every((l) => [l.a, l.b].every((n) => L.list.filter((q) => q.a === n || q.b === n).length > 1)),
    L.list.map((l) => Math.round(l.len)),
  );
  const at = (d) => {
      const e = new Ear();
      const w = { id: 'a', x: d, z: 0, live: true };
      let t = 0;
      while (!e.found && t < 90) {
        e.step(DT, { x: 0, z: 0 }, [w]);
        t += DT;
      }
      return e.found ? +t.toFixed(1) : null;
    },
    times = [10, 20, 40, 60, 100, 140, 160].map((d) => [d, at(d)]);
  ok(
    'nearer means quicker, and beyond its reach it hears nothing',
    times.every(([, t], i) => !i || t === null || t >= times[i - 1][1]) && times.at(-1)[1] === null,
    times,
  );
  {
    const e = new Ear(),
      w = { id: 'a', x: 60, z: 0, live: true },
      turn = [];
    let was = 0,
      dir = 0,
      lo = 9,
      hi = -9;
    for (let t = 0; t < 30 && e.lock < 1; t += DT) {
      e.step(DT, { x: 0, z: 0 }, [w]);
      const o = atan2(sin(e.yaw - Math.PI / 2), cos(e.yaw - Math.PI / 2));
      lo = Math.min(lo, o);
      hi = Math.max(hi, o);
      const s = Math.sign(o - was);
      if (s && s !== dir) {
        dir = s;
        turn.push(+(hi - lo).toFixed(2));
        lo = hi = o;
      }
      was = o;
    }
    for (let t = 0; t < 1; t += DT) e.step(DT, { x: 0, z: 0 }, [w]);
    ok('the arrow swings narrower, then stands on the wire', turn.at(-1) < turn[2] * 0.4 && abs(e.yaw - Math.PI / 2) < 0.02, turn);
  }
  {
    const e = new Ear(),
      a = { id: 'a', x: 40, z: 0, live: true },
      b = { id: 'b', x: -70, z: 0, live: false, loud: 3 };
    for (let t = 0; t < 6; t += DT) e.step(DT, { x: 0, z: 0 }, [a, b]);
    const l = e.lock;
    b.live = true;
    for (let t = 0; t < 0.5; t += DT) e.step(DT, { x: 0, z: 0 }, [a, b]);
    ok('a second, louder telephone takes the arrow away', e.wire === b && e.lock < l * 0.4, { was: l, now: e.lock });
  }
  {
    const e = new Ear(),
      a = { id: 'a', x: 20, z: 0, live: true, own: true };
    for (let t = 0; t < 60; t += DT) e.step(DT, { x: 0, z: 0 }, [a]);
    ok('its own house is never found', !e.found && e.state === 'still', e.still);
  }
  /** One evening: 13 towns of 15 s from one house or two. `skill`: 0 never hangs up, 1 hangs up late and calls again at once, 2 hangs up in time and waits until the van is calm. */
  const evening = (seed, skill, homes) => {
      let q = seed;
      const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647,
        N = new Lanes(roads, CENTRE, R),
        e = new Ear();
      let leg = { k: Math.floor(rnd() * N.list.length), fwd: rnd() < 0.5 },
        pts = N.points(leg),
        s = 0,
        t = 0,
        done = 0,
        p = 0,
        home = 0,
        dial = 2,
        cuts = 0;
      const w = { id: 'a', ...homes[0], live: false },
        place = (d) => {
          for (let i = 1; i < pts.length; i++) {
            const l = hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
            if (d <= l) return { x: pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * d) / l, z: pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * d) / l };
            d -= l;
          }
          return null;
        };
      const quiet = [];
      let me = place(0);
      N.enter(leg);
      while (done < 13 && t < 1800) {
        t += DT;
        const v = e.wire ? (e.lock > 0.75 ? 0 : 2.4) : 5.2;
        s += v * DT;
        let n = place(s);
        if (!n) {
          leg = N.next(leg, e.last);
          N.enter(leg);
          pts = N.points(leg);
          s = 0;
          n = place(0);
        }
        me = n;
        if (w.live) {
          p += DT;
          if (p >= 15) {
            p = 0;
            done++;
            w.live = false;
            dial = 2.5;
            w.id === 'a' && done === 7 && homes[1] && ((home = 1), Object.assign(w, homes[1]), (dial = 25));
          } else if (skill && e.lock > (skill === 2 ? 0.86 : 0.999) && 15 - p > e.left) {
            w.live = false;
            p = 0;
            cuts++;
            dial = skill === 2 ? 99 : 2.5;
            quiet.push(0);
          }
        } else if ((dial -= DT) <= 0 || (dial > 40 && e.lock < 0.12 && hypot(me.x - w.x, me.z - w.z) > 55)) {
          w.live = true;
          p = 0;
        }
        e.step(DT, me, [w]);
        if (e.found) return { t, done, cuts, found: true };
      }
      return { t, done, cuts, found: false };
    },
    H = [
      { x: 150, z: -262 },
      { x: 290, z: -262 },
    ],
    sum = (skill, homes) => {
      const l = Array.from({ length: 200 }, (_, i) => evening(i * 7919 + 11, skill, homes)),
        win = l.filter((r) => !r.found && r.done === 13);
      return {
        won: win.length / 2 + '%',
        minutes: +(win.reduce((a, r) => a + r.t, 0) / (win.length || 1) / 60).toFixed(1),
        cuts: +(l.reduce((a, r) => a + r.cuts, 0) / 200).toFixed(1),
        towns: +(l.reduce((a, r) => a + r.done, 0) / 200).toFixed(1),
      };
    };
  const never = sum(0, H),
    late = sum(1, H),
    good = sum(2, H),
    one = sum(2, H.slice(0, 1));
  console.log({ never, late, good, one });
  ok('who never hangs up is found', parseFloat(never.won) < 5 && never.towns >= 1, never);
  ok('who watches the arrow gets through, in good time', parseFloat(good.won) > 97 && good.minutes > 4 && good.minutes < 9 && good.cuts >= 2, good);
} finally {
  await vite.close();
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
