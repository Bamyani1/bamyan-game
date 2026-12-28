// The front of the hero's home: no Bugatti until "motarlux" is typed, then one, parked; the letters of the word do nothing else; M alone still opens the map; the horse comes to a whistle.
// Usage: BLIND=1 node tools/qa/house.mjs [outdir for pictures, needs no BLIND]   (URL_BASE: a running server)
import fs from 'fs';
import { launch } from './browser.mjs';
const out = process.argv[2],
  url = process.env.URL_BASE ?? 'http://localhost:5199',
  b = await launch();
let bad = 0;
const say = (name, ok, more = '') => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'BAD ', name, more);
};
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }),
    ev = (f, a) => p.evaluate(f, a),
    nap = (s) => p.waitForTimeout(s * 1000);
  p.on('pageerror', (e) => say('page error', false, e.message));
  await p.goto(`${url}/?qa&t=10&quality=${out ? 'medium' : 'low'}`);
  await p.waitForFunction('window.__ready && __horses.list[4]', null, { timeout: 400000, polling: 500 });
  await ev(() => {
    window.__draw = __game.engine.render;
    __game.engine.render = () => {};
  });
  const still = (on) => ev((on) => (__game.engine.render = on ? () => {} : window.__draw), on),
    shot = async (n) => {
      if (!out) return;
      fs.mkdirSync(out, { recursive: true });
      await still(false);
      await nap(5);
      await p.screenshot({ path: `${out}/${n}.png` });
      await still(true);
    },
    look = (x, z, tx, tz, d = 0) =>
      ev(
        ([x, z, tx, tz, d]) => {
          const g = __game;
          g.player.teleport(x, z, Math.atan2(tx - x, tz - z));
          g.player.camera.yaw = Math.atan2(tx - x, tz - z) + d;
        },
        [x, z, tx, tz, d],
      ),
    cars = () => ev(() => __game.vehicles.list.filter((v) => v.look === 'bugatti').map((v) => [+v.position.x.toFixed(1), +v.position.z.toFixed(1), v.parked])),
    type = async (w, gap) => {
      for (const c of w) {
        await p.keyboard.press(c, { delay: 40 });
        await nap(gap);
      }
    };
  await look(-648, -590, -653, -584);
  await nap(3);
  say('no Bugatti by itself', !(await cars()).length);
  await shot('before');
  await type('motarlu', 0.08);
  const mid = await ev(() => ({ map: __game.ui.blocking, trial: !!document.querySelector('.b-map') }));
  say('the letters open nothing', !mid.map && !mid.trial, JSON.stringify(mid));
  await p.keyboard.press('x');
  await p.waitForFunction(() => __game.vehicles.list.some((v) => v.look === 'bugatti'), null, { timeout: 60000 }).catch(() => {});
  await nap(2);
  const at = await cars();
  say('the word parks one', at.length === 1 && at[0][2], JSON.stringify(at));
  const toast = await ev(() => document.querySelector('.b-toasts')?.textContent);
  say('it is said', /Bugatti/.test(toast ?? ''), toast);
  await shot('after');
  await p.keyboard.press('m');
  await nap(1);
  say('M alone opens the map', await ev(() => !!document.querySelector('.b-map')));
  await p.keyboard.press('m');
  await nap(0.6);
  say('and shuts it', await ev(() => !document.querySelector('.b-map')));
  await type('motarlux', 0.45);
  await nap(1);
  say('typed slowly: the map is shut again', await ev(() => !__game.ui.blocking));
  say('still one', (await cars()).length === 1, JSON.stringify(await cars()));
  const horse = () => ev(() => { const s = __horses.mine, P = __game.player.position; return s && { x: +s.p.x.toFixed(1), z: +s.p.z.toFixed(1), d: +Math.hypot(s.p.x - P.x, s.p.z - P.z).toFixed(1), clear: __game.world.isClear(s.p.x, s.p.z, 1.2) }; });
  say('a horse at the gate', (await horse())?.x === -634 && (await horse()).clear, JSON.stringify(await horse()));
  if (out)
    for (const [n, q] of Object.entries({ house: [-650, -604, -645, -582], car: [-648, -592, -653.4, -584], rear: [-660, -590, -653.4, -584], horse: [-640, -593, -633, -586] })) {
      await look(...q);
      await nap(1);
      await shot(n);
    }
  await look(-655, -592, -640, -592);
  await p.keyboard.press('h');
  await nap(9);
  say('the horse comes to a whistle', (await horse()).d < 4.5, JSON.stringify(await horse()));
} finally {
  await b.close();
}
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
