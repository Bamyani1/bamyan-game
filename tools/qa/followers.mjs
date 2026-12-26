// Two people follow the hero through Bamyan's bazaar (pieces/followers.ts), and soldiers search eight shops (pieces/sweep.ts). BLIND=1 FAST=4 LONG=15 node tools/qa/followers.mjs <outdir> [stops,look,back,lose,crowd,trap,gate,cost,sweep]
// Checks the rules without drawing; pictures are whole screens. Whether a player notices them, and what they cost, only shows on a real computer. NOPICS=1: no pictures.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/followers', want = 'stops,look,back,lose,crowd,trap,gate,cost,sweep'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(),
  log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
const srv = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  logLevel: 'error',
  server: { port: 5480 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => {
    bad++;
    log('PAGEERROR', (e.stack ?? e.message).slice(0, 500));
  });
  p.on('console', (m) => {
    if (m.type() === 'error') log('ERROR', m.text().slice(0, 300));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=${process.env.HOUR ?? 10}&quality=${process.env.QUALITY ?? 'high'}`, { timeout: 90000 });
  await p.waitForFunction('window.__ready', null, { timeout: 500000 });
  log('ready');
  await p.evaluate(async () => (await import('/tools/qa/followers_page.js')).setup());
  const pic = async (n) => {
    if (process.env.NOPICS) return;
    await p.evaluate(async () => {
      window.__was = window.__speed;
      window.__speed = 1;
      await window.__look?.();
      window.__speed = 0;
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, timeout: 180000 }).catch((e) => log('no picture', n, e.message.slice(0, 60)));
    await p.evaluate(() => {
      window.__speed = window.__was;
    });
  };
  const ok = (n, v, d) => {
      if (!v) bad++;
      log(v ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? ''));
    },
    ev = (f, a) => p.evaluate(f, a);
  const J = {
    /** he walks and stops four times: they stop a moment after him, find something to do, and come on again */
    async stops() {
      const r = await ev(async () => {
        await F.start(2);
        const l = [];
        for (const q of [[[270, -233.5]], [[240, -230]], [[205, -227.4]], [[170, -224]]]) {
          await F.walk(q);
          const go = F.info(),
            took = await F.wait(6, () => F.f.tails.every((t) => t.n.speed < 0.15 && t.there));
          await F.wait(1.5);
          l.push({ go: go.map((t) => [t.d, t.deed]), took, stand: F.info().map((t) => [t.d, t.deed, t.shop ? 'shop' : '-', t.nose]) });
          await F.wait(3);
        }
        return { l, ev: F.ev, jumps: F.jumps, wall: F.wall, crowd: F.crowd() };
      });
      ok(
        'they stop when he stops',
        r.l.every((q) => q.took < 9 && q.stand.every((t) => t[1] === 'wait' && t[0] > 5 && t[0] < 24)) &&
          !r.ev.some((e) => e[0] === 'lost') &&
          !r.jumps &&
          r.wall < 30,
        r,
      );
    },
    /** the camera swings round to them: a moment later they look elsewhere */
    async look() {
      await ev(async () => {
        await F.start(2);
        await F.walk([[262, -232.5]]);
        await F.wait(6);
        F.q = { ...F.f.tails[0].n.position };
        await F.wait(12, () => F.f.tails[0].writing);
        await F.look(F.q, 0.2);
      });
      const a = await ev(() => F.info());
      await pic('look_1_writes');
      await ev(() => F.look(F.q, 1.6));
      const c = await ev(() => F.info());
      await pic('look_2_away');
      await ev(async () => {
        const y = F.P.camera.yaw + Math.PI;
        await F.wait(3, () => {
          F.P.camera.yaw = y;
          return false;
        });
      });
      const d = await ev(() => F.info());
      ok('he looks away when he is looked at, and back afterwards', a[0].writing && c[0].away && !c[0].writing && !d[0].away, [a[0], c[0], d[0]]);
    },
    /** he turns round and walks past them: they let him go by and come after him */
    async back() {
      const r = await ev(async () => {
        await F.start(2);
        await F.walk([[255, -231.6]]);
        await F.wait(4);
        let run = 0;
        const w = await F.walk(
          [
            [270, -233.5],
            [300, -237],
            [330, -240.6],
          ],
          'walk',
          90,
          () => {
            run = Math.max(run, F.f.tails[0].n.speed);
          },
        );
        const at = F.info();
        await F.walk([[352, -243.3]]);
        return { w, at, run: +run.toFixed(1), end: F.info(), ev: F.ev };
      });
      await ev(() => F.look(F.f.tails[0].n.position, 0.6));
      await pic('back');
      ok(
        'they let him pass and follow again',
        r.end.every((t) => t.d > 6 && t.d < 36 && t.deed !== 'off'),
        r,
      );
    },
    /** round the corner at a run and through the lane: they hurry, search, and lose him */
    async lose() {
      const r = await ev(async () => {
        await F.start(5, { patience: 25 });
        await F.walk([
          [110, -219],
          [92, -217],
        ]);
        const { LANE, AWAY } = await import('/tools/qa/followers_page.js');
        let fast = 0;
        await F.walk([...LANE, ...AWAY], 'run', 90, () => {
          fast = Math.max(fast, F.f.tails[0].n.speed);
        });
        const a = F.info();
        const took = await F.wait(90, () => F.f.tails.every((t) => t.deed === 'off'));
        return { fast: +fast.toFixed(1), a, took, ev: F.ev, end: F.info(), jumps: F.jumps };
      });
      ok('he runs round corners and is lost', r.end.every((t) => t.deed === 'off') && r.ev.some((e) => e[0] === 'seek') && r.fast > 2.4 && !r.jumps, r);
    },
    /** in a knot of people they know him only from close by; alone in the street from far */
    async crowd() {
      const r = await ev(async () => {
        await F.start(3);
        await F.wait(1);
        const open = F.f.plain,
          h = F.P.position;
        for (let k = 0; k < 4; k++) F.man('knot' + k, 'man_c', k, h.x + Math.cos(k * 1.57) * 1.4, h.z + Math.sin(k * 1.57) * 1.4);
        await F.wait(1);
        return { open, knot: F.f.plain, n: F.crowd() };
      });
      ok('a crowd hides him', r.knot < 20 && r.open > 25, r);
    },
    /** into a lane with one mouth, behind the hero's back, and shut in */
    async trap() {
      const r = await ev(async () => {
        const { BLIND, DEAD } = await import('/tools/qa/followers_page.js');
        await F.start(3, { lanes: [{ way: DEAD, wide: 2.6 }] });
        await F.walk(BLIND);
        const t = F.f.tails[0];
        await F.wait(9, () => t.there && t.n.speed < 0.1);
        const deep = F.info();
        await F.walk([[182, -203.4]], 'walk', 15, () => {});
        await F.look(t.n.position, 0.8);
        await F.wait(2);
        return { deep, a: F.info(), ev: F.ev, book: !!t.dropped };
      });
      await pic('trap');
      ok('shut in where the lane has one mouth', r.a[0].deed === 'caught' && r.a[1].deed !== 'caught' && r.book, r);
    },
    /** a gate falls shut before his nose */
    async gate() {
      const r = await ev(async () => {
        await F.start(3, { patience: 12 });
        await F.walk([[215, -228]]);
        const t = F.f.tails[0];
        F.f.bar(t, { x: t.n.position.x - 2.4, z: t.n.position.z + 0.3 });
        await F.wait(2.6);
        await F.look(t.n.position, 0.7);
        return F.info();
      });
      await pic('gate');
      const q = await ev(async () => {
        await F.wait(9);
        return { a: F.info(), ev: F.ev };
      });
      ok('a gate shuts before him, then he searches', r[0].deed === 'barred' && q.ev.some((e) => e[0] === 'seek' && e[1] === 'tail0'), [r[0], q]);
    },
    /** 3000 pictures' worth of thinking by the page's real clock (FAST moves the other one) */
    async cost() {
      const r = await ev(async () => {
        await F.start(3);
        await F.walk([[225, -229]]);
        const t = Date.now();
        for (let k = 0; k < 3000; k++) F.f.update(1 / 60);
        return { ms: +((Date.now() - t) / 3000).toFixed(4), crowd: F.crowd() };
      });
      ok('they cost next to nothing', r.ms < 0.3, r);
    },
    /** eight shops, 40 seconds each */
    async sweep() {
      const r = await ev(async () => {
        const { S, g } = F;
        F.clear();
        F.P.teleport(250, -231, 0);
        await F.wait(3);
        const all = S.shopsNear(g, { x: 262, z: -232 }, 40);
        let l = [];
        for (const u of all)
          for (const d of [1, -1]) {
            const q = S.row(g, u, 8, d);
            if (q.length > l.length) l = q;
          }
        const [d] = l.map((u) => S.doorOf(g, u)),
          men = [0, 1, 2].map((k) => F.man('sweep' + k, k & 1 ? 'looter_b' : 'looter_a', 50 + k, d.out.x + 3 + k, d.out.z));
        F.l = l;
        F.at = [];
        const t = g.time;
        F.sweep = new S.Sweep(g, men, l, { secs: 40, onShop: (i) => F.at.push([i, +(g.time - t).toFixed(1)]) });
        F.in = [];
        const o = S.doorOf(g, l[1]);
        F.P.teleport(o.out.x - Math.sin(o.yaw) * 6, o.out.z - Math.cos(o.yaw) * 6, o.yaw);
        await F.wait(41.5);
        F.P.camera.yaw = o.yaw;
        await F.wait(4);
        return { shops: l.map((u) => [u.trade, u.lite ? 'lite' : 'room']), until: F.sweep.until(6) };
      });
      await pic('sweep_door');
      await ev(async () => {
        await F.wait(14);
      });
      await pic('sweep_in');
      await ev(async () => {
        await F.wait(18);
      });
      await pic('sweep_out');
      const q = await ev(async () => {
        const inside = [];
        await F.wait(330, () => {
          const s = F.sweep,
            d = s.door;
          if (d && s.t > 20 && s.t < 20.05) inside.push(d.in ? +F.D(F.men[0].position, d.in).toFixed(1) : 'front');
          return s.done;
        });
        return { at: F.at, inside, done: F.sweep.done };
      });
      ok(
        'eight shops, one after the other',
        q.done && q.at.length === r.shops.length && q.at.every(([i, t]) => Math.abs(t - i * 40) < 1.5) && q.inside.every((d) => d === 'front' || d < 0.8),
        [r, q],
      );
    },
  };
  for (const j of want.split(',')) {
    try {
      await J[j]();
    } catch (e) {
      bad++;
      log('BROKE', j, e.message.slice(0, 300));
    }
  }
} finally {
  await b.close();
  await srv.close();
}
log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
