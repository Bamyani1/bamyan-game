// Does any roller shutter in Kabul start again and again? Counts, by shop, how often one is heard to start while the shops open. With npm run dev running: node tools/qa/shutters.mjs "x,z,hour;x,z,hour,old;..." [seconds]. "old": as if a keeper's early opening did not count, for comparison. On a free Mac: npm run cloud -- --mac <branch> "shutters.mjs '-1270,1252,8'"
import { launch } from './browser.mjs';
const L = (process.argv[2] ?? '-1270,1252,8,old;-1270,1252,8').split(';').map((s) => s.split(',')),
  secs = +(process.argv[3] ?? 40),
  b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on('pageerror', (e) => (bad++, console.log('PAGEERROR', e.message)));
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&city=kabul&quality=low&t=8`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  for (const [x, z, hour, old] of L) {
    const r = await p.evaluate(
      async ([x, z, hour, old, secs]) => {
        const g = window.__game,
          wait = (ms) => new Promise((f) => setTimeout(f, ms)),
          q = g.world.nearestRoad(x, z, 60),
          [X, Z] = q ? [q.road.p[q.k], q.road.p[q.k + 2]] : [x, z],
          go = () => g.player.teleport(X, Z, 0, g.world.heightAt(X, Z));
        g.sky.set(hour);
        go();
        for (let i = 0; i < 300 && !g.world.there(X, Z); i++) await wait(200);
        go();
        await wait(6000);
        g.sky.set(hour);
        const rows = () => g.world.evening.rows,
          F = Object.getPrototypeOf(rows()[0]),
          { shut, open } = F,
          n = new Map();
        F.shut = function (f, on, now) {
          if (!now && f.k !== (on ? 1 : 0)) n.set(f, (n.get(f) ?? 0) + 1);
          return shut.call(this, f, on, now);
        };
        if (old)
          F.open = function (f, t = g.sky.time) {
            return t >= f.hours[0] && t < f.hours[1];
          };
        g.sky.frozen = false;
        const t0 = g.sky.time;
        await wait(secs * 1000);
        g.sky.frozen = true;
        F.shut = shut;
        F.open = open;
        const l = [...n].sort((a, b) => b[1] - a[1]);
        return {
          fps: Math.round(g.engine.fps),
          clock: [t0, g.sky.time].map((t) => t.toFixed(2)).join(' to '),
          fronts: rows().reduce((s, r) => s + r.list.length, 0),
          moved: l.length,
          most: l.slice(0, 4).map(([f, c]) => `${c}x ${f.u.trade} ${Math.round(Math.hypot(f.u.x - X, f.u.z - Z))} m off, opens ${f.hours[0].toFixed(2)}${f.way === null ? ', shallow' : ''}`),
          again: l.filter(([, c]) => c > 2).length,
        };
      },
      [+x, +z, +hour, !!old, secs],
    );
    console.log(`${x},${z} at ${hour}${old ? ' OLD' : ''}: ${JSON.stringify(r)}`);
    if (!old && r.again) bad++;
  }
} finally {
  await b.close();
}
console.log(bad ? 'FAIL' : 'PASS');
process.exit(bad ? 1 : 0);
