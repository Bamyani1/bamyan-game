// Rides a horse in the whole game and says what went wrong: node tools/qa/riding.mjs <outdir> [board,ride,jump,shot,off,call,wall; the wall stays, so it comes last] (URL_BASE: a running server)
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/riding', want = 'board,ride,jump,shot,off,call,wall'] = process.argv,
  ROOT = path.resolve(import.meta.dirname, '../..');
fs.mkdirSync(out, { recursive: true });
let srv = null,
  url = process.env.URL_BASE;
if (!url) {
  srv = await createServer({
    root: ROOT,
    cacheDir: 'node_modules/.vite-riding',
    logLevel: 'error',
    server: { port: 5380 + Math.floor(Math.random() * 90), hmr: false },
  });
  await srv.listen();
  url = srv.resolvedUrls.local[0];
}
const b = await launch();
let bad = 0;
const say = (name, ok, more = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'BAD ', name, more);
};
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => say('page error', false, e.message));
  await p.goto(`${url.replace(/\/$/, '')}/?qa=1&quality=low`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000, polling: 1000 });
  await p.evaluate(() => {
    window.__game.engine.gate.on = false;
  }); /* pictures come after two frames, new things would still be missing */
  /** Lets the game run without drawing: seconds of game time with these keys held. */
  const run = (secs, keys = []) =>
    p.evaluate(
      async ([secs, keys]) => {
        const g = window.__game,
          E = g.engine,
          draw = E.render,
          t0 = g.time,
          T = performance.now();
        E.render = () => {};
        for (const k of keys) g.input.sim(k, true);
        while (g.time - t0 < secs && performance.now() - T < 40000) await new Promise((r) => requestAnimationFrame(r));
        for (const k of keys) g.input.sim(k, false);
        E.render = draw;
      },
      [secs, keys],
    );
  const st = () =>
    p.evaluate(() => {
      const R = window.__horses,
        s = R.cur ?? R.mine ?? R.list[0],
        P = window.__game.player.position;
      return {
        state: R.state,
        u: R.u,
        v: s.speed,
        gait: s.body.gait,
        mind: s.mind,
        x: s.p.x,
        y: s.p.y,
        z: s.p.z,
        px: P.x,
        pz: P.z,
        bar: s.bar?.d ?? null,
        fly: s.flying,
        hero: window.__game.player.state,
      };
    });
  const shot = async (name) => {
    await p.evaluate(async () => {
      window.__game.setPaused(true);
      for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
    });
    await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88 });
    await p.evaluate(() => window.__game.setPaused(false));
  };
  const beside = () =>
      p.evaluate(() => {
        const s = window.__horses.list[0],
          y = s.body.yaw;
        window.__game.player.place(s.p.x + Math.cos(y) * 1.7, s.p.y, s.p.z - Math.sin(y) * 1.7, y - 1.57);
      }),
    up = () =>
      p.evaluate(() => {
        const R = window.__horses;
        if (R.state === 'none') void R.board(R.list[0], true);
        const s = R.cur;
        s.put(56, -125, 0);
        window.__game.player.camera.yaw = 0; /* 40 m of open ground lie before him */
      });
  /** A ditch that is not on the map, in the way the horses read the ground. */
  const ditch = (d, w) =>
    p.evaluate(
      ([d, w]) => {
        const W = window.__game.world,
          s = window.__horses.cur,
          z0 = s.p.z,
          f = W.constructor.prototype.floorAt ?? W.floorAt;
        W.floorAt = function (x, z, h) {
          return f.call(W, x, z, h) - (z - z0 > d && z - z0 < d + w ? 1.4 : 0);
        };
        window.__fill = () => {
          W.floorAt = f;
        };
      },
      [d, w],
    );
  const T = {
    board: async () => {
      await beside();
      await run(0.4);
      await shot('stand');
      await run(0.1, ['KeyE']);
      for (let i = 0; i < 40 && (await st()).u < 0.45; i++) await run(0.1);
      await shot('mount');
      await run(3);
      const s = await st();
      say('gets on', s.state === 'ride', JSON.stringify(s));
      await shot('saddle');
    },
    ride: async () => {
      await up();
      await run(2.5, ['KeyW']);
      let s = await st();
      say('trots', s.v > 2.8 && s.v < 4.4, s.v.toFixed(1));
      await run(4, ['KeyW', 'ShiftLeft']);
      s = await st();
      say('gallops', s.v > 7, s.v.toFixed(1));
      await shot('gallop');
      await run(0.8, ['KeyD', 'ShiftLeft']);
      await shot('turn');
      await run(3);
      s = await st();
      say('stops', Math.abs(s.v) < 0.3, s.v.toFixed(1));
    },
    jump: async () => {
      await up();
      await run(1.6, ['KeyW']);
      await run(0.05, ['Space', 'KeyW']);
      await run(0.3, ['KeyW']);
      let s = await st();
      say('jumps', s.fly, s.v.toFixed(1));
      await shot('jump');
      await run(2.5);
      for (const [w, over] of [
        [2.8, true],
        [4.6, false],
      ]) {
        await up();
        await ditch(16, w);
        await run(4, ['KeyW', 'ShiftLeft']);
        s = await st();
        say(over ? 'over a ditch of 2.8 m' : 'stops before 4.6 m', over ? s.z + 125 > 19 : s.z + 125 < 16, (s.z + 125).toFixed(1));
        await run(1);
        await p.evaluate(() => window.__fill());
      }
    },
    wall: async () => {
      await up();
      const d = await p.evaluate(() => {
        const g = window.__game,
          s = window.__horses.cur,
          y = s.body.yaw;
        g.physics.staticBox(s.p.x + Math.sin(y) * 14, s.p.y + 1.5, s.p.z + Math.cos(y) * 14, 6, 3, 0.3, y);
        return [s.p.x, s.p.z];
      });
      await run(4, ['KeyW', 'ShiftLeft']);
      const s = await st(),
        l = Math.hypot(s.x - d[0], s.z - d[1]);
      say('stops before a wall', l < 12.9 && Math.abs(s.v) < 1, `${l.toFixed(1)} of 13.7 m`);
    },
    shot: async () => {
      await up();
      await p.evaluate(() => {
        const s = window.__horses.cur;
        s.scare({ x: s.p.x + 6, y: s.p.y, z: s.p.z }, 200);
      });
      await run(1);
      const s = await st();
      say('shies, rider stays on', s.state === 'ride' && s.hero !== 'dead' && s.v > 0.5, s.v.toFixed(1));
      await run(3);
    },
    off: async () => {
      await up();
      await run(1);
      await run(0.1, ['KeyE']);
      await run(1);
      await shot('off');
      await run(3);
      const s = await st();
      say('gets off', s.state === 'none' && s.hero === 'foot' && Math.hypot(s.x - s.px, s.z - s.pz) < 1.6, JSON.stringify(s));
    },
    call: async () => {
      await p.evaluate(() => {
        const P = window.__game.player,
          s = window.__horses.mine ?? (window.__horses.mine = window.__horses.list[0]);
        s.put(56, -125, 0);
        P.place(57, window.__game.world.floorAt(57, -106), -106, 0);
      });
      await run(0.5);
      await run(0.1, ['KeyH']);
      await run(9);
      const s = await st();
      say('comes when called', Math.hypot(s.x - s.px, s.z - s.pz) < 3.6, Math.hypot(s.x - s.px, s.z - s.pz).toFixed(1));
      await shot('come');
    },
  };
  for (const k of want.split(',')) await T[k]();
} finally {
  await b.close();
  await srv?.close();
}
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
