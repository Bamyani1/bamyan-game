// The listening van in Bamyan's lanes: a robot at the telephone. BLIND=1 FAST=4 LONG=15 node tools/qa/van_game.mjs <outdir> [lanes,careless,careful,trick,own,sent,cord,corner]
// The rules without drawing; pictures are whole screens. Its sound, its feel and its cost only show on a real computer. NOPICS=1: no pictures.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/van', want = 'lanes,careless,careful,trick,own,sent,cord,corner'] = process.argv;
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
    if (m.type() === 'error' || /no such sound|sounds of/.test(m.text())) {
      bad++;
      log('ERROR', m.text().slice(0, 300));
    }
  });
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&t=19.6&quality=${process.env.QUALITY ?? 'high'}`, { timeout: 90000 });
  await p.waitForFunction('window.__ready', null, { timeout: 500000 });
  log('ready');
  await p.evaluate(async () => (await import('/tools/qa/van_page.js')).setup());
  const pic = async (n) => {
    if (process.env.NOPICS) return;
    await p.evaluate(async () => {
      window.__was = window.__speed;
      window.__speed = 1;
      for (let i = 0; i < 2; i++) await window.__look?.();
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
    /** three minutes without a call: it goes through all lanes and never stands or leaves them */
    async lanes() {
      const r = await ev(async () => {
        await V.start();
        await V.wait(180);
        return { lanes: V.seen.size, of: V.van.lanes.list.length, still: V.still, off: V.off, where: V.where, jumps: V.step, top: V.top };
      });
      ok(
        'it drives through its lanes',
        r.lanes >= 6 && r.still < 6 && r.off < 6.5 /* it rounds the sharp corner at x 451, see `corner` */ && r.jumps < 2 && r.top < 8,
        r,
      );
    },
    /** he never hangs up: found, and the mission is lost with its reason */
    async careless() {
      const r = await ev(async () => {
        await V.start();
        const l = [];
        let lost = false,
          run = V.g.missions.run;
        run.onFail = () => {
          lost = true;
        };
        const t = await V.wait(240, () => {
          if (lost) return true;
          if (V.calls && !V.calls.busy) V.calls.call(V.d.phones[0]);
          return false;
        });
        return { lost, t, l };
      });
      ok('who never hangs up is found', r.lost, r);
    },
    /** he watches the arrow: ten towns, some calls cut, and he walks to the second telephone */
    async careful() {
      const r = await ev(async () => {
        await V.start();
        const C = V.calls;
        let lost = false,
          won = false;
        V.g.missions.run.onFail = () => {
          lost = true;
        };
        C.onDone = ((f) => () => {
          won = true;
          f();
        })(C.onDone);
        const E = V.van.ear,
          heard = [];
        let was = 'silent';
        const t = await V.wait(900, () => {
          if (lost || won) return true;
          if (E.state !== was) {
            was = E.state;
            heard.push(was[0]);
          }
          const i = C.n < 5 ? 0 : 1,
            f = V.d.phones[i];
          if (flatTo(f.pos) > 2) {
            V.P.teleport(f.pos.x, f.pos.z + 1.2, Math.PI);
            return false;
          }
          if (C.busy) {
            if (E.wire === f.wire && E.lock > 0.86 && C.secs - C.t > E.left) C.hang();
          } else if (E.lock < 0.12 && V.van.far(f.pos) > 50) C.call(f);
          return false;
        });
        function flatTo(q) {
          return Math.hypot(q.x - V.P.position.x, q.z - V.P.position.z);
        }
        return { won, lost, minutes: +(t / 60).toFixed(1), towns: C.n, cuts: C.cuts, heard: heard.join('') };
      });
      ok('who listens gets through', r.won && !r.lost && r.minutes < 14, r);
    },
    /** the friend's telephone takes the arrow away */
    async trick() {
      const r = await ev(async () => {
        await V.start();
        const w = V.d.phones[0];
        await V.wait(60, () => {
          if (!V.calls.busy) V.calls.call(w);
          return V.van.ear.wire === w.wire && V.van.ear.lock > 0.5;
        });
        const a = V.info();
        V.g.input.sim('Digit2', true);
        await V.wait(1);
        V.g.input.sim('Digit2', false);
        const c = V.info();
        return { a, c };
      });
      ok('the second telephone takes the arrow away', r.a.wire === 'house0' && r.c.wire === 'friend' && r.c.lock < r.a.lock, r);
    },
    /** its own people's house: the arrow stands still, nobody believes it */
    async own() {
      const r = await ev(async () => {
        await V.start();
        const w = { id: 'office', x: V.van.car.position.x + 20, z: V.van.car.position.z + 4, live: true, own: true };
        let own = 0,
          found = 0;
        V.van.wires.push(w);
        V.van.onOwn = () => own++;
        V.van.onFound = () => found++;
        await V.wait(60);
        return { own, found, i: V.info() };
      });
      ok('its own house is pointed at once and never found', r.own >= 1 && !r.found, r);
    },
    /** Roya names a wrong street: it goes there, stands there, and drives on */
    async sent() {
      const r = await ev(async () => {
        await V.start();
        let there = null;
        V.van.onThere = () => {
          there = V.info();
        };
        V.van.send({ x: 400, z: -250 }, 8);
        const t = await V.wait(120, () => there);
        const a = [V.van.car.position.x, V.van.car.position.z];
        await V.wait(7);
        const stood = Math.hypot(V.van.car.position.x - a[0], V.van.car.position.z - a[1]);
        await V.wait(10);
        return { t, there, stood, on: V.info() };
      });
      ok('sent to a wrong street it goes there, waits and drives on', r.there && r.stood < 8 && abs(r.on.v) > 1, r);
      function abs(x) {
        return Math.abs(x);
      }
    },
    /** too far from the telephone the call is cut and the town has to be called again */
    async cord() {
      const r = await ev(async () => {
        await V.start();
        V.calls.call(V.d.phones[0]);
        await V.wait(6);
        const a = V.calls.state;
        V.P.teleport(V.P.position.x + 6, V.P.position.z, 0);
        await V.wait(0.5);
        return { a, state: V.calls.state, n: V.calls.n, cuts: V.calls.cuts, live: V.d.phones[0].wire.live };
      });
      ok('the cord cuts the call', r.a === 'talks' && r.state === 'down' && r.cuts === 1 && !r.n && !r.live, r);
    },
    /** the sharpest corner of the quarter with him beside it, so that the van drives with its wheels against real walls */
    async corner() {
      const r = await ev(async () => {
        await V.start();
        V.P.teleport(452, -249, Math.PI);
        await V.wait(3);
        V.put(448, -271);
        const v = V.van;
        Object.assign(V, { still: 0, now: 0, step: 0 });
        let body = false;
        const t = await V.wait(60, () => {
          body ||= !v.car.kin;
          return v.car.position.x < 425 && v.car.position.z > -262;
        });
        return { t, body, still: +V.still.toFixed(1), jumps: V.step, i: V.info() };
      });
      ok('it gets round the sharpest corner by itself', r.t < 35 && r.body && r.still < 4 && !r.jumps, r);
    },
  };
  for (const k of want.split(',')) await J[k]();
  if (!process.env.NOPICS) {
    await ev(async () => {
      await V.start();
      await V.wait(2);
    });
    await pic('start');
  }
} catch (e) {
  bad++;
  log('ERROR', e.stack.slice(0, 600));
} finally {
  await b.close();
  await srv.close();
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
