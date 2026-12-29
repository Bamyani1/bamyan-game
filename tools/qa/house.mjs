// The front of the hero's home: no Bugatti until "motarlux" is typed, then one, close to him, and the same at other places of the map; the letters of the word do nothing else; M alone still opens the map; the horse comes to a whistle.
// CAR=urus, utopia or patrol: the same with another car and its word.
// Usage: BLIND=1 node tools/qa/house.mjs [outdir for pictures, needs no BLIND]   (URL_BASE: a running server)
import fs from 'fs';
import { launch } from './browser.mjs';
const [LOOK, WORD, NAME] = { bugatti: ['bugatti', 'motarlux', 'Bugatti'], urus: ['urus', 'urus', 'Lamborghini Urus'], utopia: ['utopia', 'utopia', 'Utopia'], patrol: ['patrol', 'patrol', 'Nissan Patrol'] }[process.env.CAR ?? 'bugatti'],
  out = process.argv[2],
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
  await p.addInitScript((l) => { window.LOOK = l; }, LOOK);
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
    cars = () => ev((l) => __game.vehicles.list.filter((v) => v.look === l).map((v) => [+v.position.x.toFixed(1), +v.position.z.toFixed(1), +v.up.y.toFixed(2)]), LOOK),
    type = async (w, gap) => {
      for (const c of w) {
        await p.keyboard.press(c, { delay: 40 });
        await nap(gap);
      }
    };
  await look(-648, -590, -653, -584);
  await nap(3);
  say('no ' + NAME + ' by itself', !(await cars()).length);
  await shot('before');
  await type(WORD.slice(0, -1), 0.08);
  const mid = await ev(() => ({ map: __game.ui.blocking, trial: !!document.querySelector('.b-map'), photo: __game.player.camera.mode === 'photo' }));
  say('the letters open nothing', !mid.map && !mid.trial && !mid.photo, JSON.stringify(mid));
  await p.keyboard.press(WORD.at(-1));
  await p.waitForFunction((l) => __game.vehicles.list.some((v) => v.look === l), LOOK, { timeout: 60000 }).catch(() => {});
  await nap(2);
  const at = await cars();
  say('the word brings one close to him', at.length === 1 && Math.hypot(at[0][0] + 648, at[0][1] + 590) < 16, JSON.stringify(at));
  const toast = await ev(() => document.querySelector('.b-toasts')?.textContent);
  say('it is said', (toast ?? '').includes(NAME), toast);
  await shot('after');
  await p.keyboard.press('m');
  await nap(1);
  say('M alone opens the map', await ev(() => !!document.querySelector('.b-map')));
  await p.keyboard.press('m');
  await nap(0.6);
  say('and shuts it', await ev(() => !document.querySelector('.b-map')));
  const photo = () => ev(() => __game.player.camera.mode === 'photo');
  await p.keyboard.press('p');
  await nap(1);
  say('P alone opens the photo camera', await photo());
  await p.keyboard.press('p');
  await nap(1);
  say('and shuts it', !(await photo()));
  await p.keyboard.press(WORD[0]);
  await nap(0.45);
  const early = await ev(() => ({ map: __game.ui.blocking, photo: __game.player.camera.mode === 'photo' }));
  await type(WORD.slice(1), 0.45);
  await nap(1);
  say('typed slowly: map and camera are shut again', await ev(() => !__game.ui.blocking && __game.player.camera.mode !== 'photo'), 'after its first letter: ' + JSON.stringify(early));
  const hue = () => ev((l) => __game.vehicles.list.find((v) => v.look === l)?.vis.a.array.slice(0, 3).join(), LOOK),
    seen = [await hue()];
  await ev(() => __game.vehicles.bring('bugatti'));
  const stood = await cars();
  for (let i = 0; i < 3; i++) {
    await ev((l) => __game.vehicles.bring(l), LOOK);
    seen.push(await hue());
  }
  const q2 = await cars();
  say('a new one may stand where the last one stood', q2.length === 1 && Math.hypot(q2[0][0] - stood[0][0], q2[0][1] - stood[0][1]) < 1, JSON.stringify([stood, q2]));
  say('each time another colour', new Set(seen).size === 4, seen.join(' '));
  say('still one', (await cars()).length === 1, JSON.stringify(await cars()));
  const horse = () => ev(() => { const s = __horses.mine, P = __game.player.position; return s && { x: +s.p.x.toFixed(1), z: +s.p.z.toFixed(1), d: +Math.hypot(s.p.x - P.x, s.p.z - P.z).toFixed(1), clear: __game.world.isClear(s.p.x, s.p.z, 1.2) }; });
  say('a horse in the yard', (await horse())?.x === -648.1 && (await horse()).z === -576.8, JSON.stringify(await horse()));
  if (out)
    for (const [n, q] of Object.entries({ house: [-650, -604, -645, -582], car: [-648, -592, -653.4, -584], rear: [-660, -590, -653.4, -584], horse: [-643, -572, -649, -578] })) {
      await look(...q);
      await nap(1);
      await shot(n);
    }
  const roads = await ev(() => [40, 400, 900, 1500, 2300].map((i) => { const R = __game.world.roads.filter((r) => r.p.length > 30), r = R[i % R.length], k = Math.floor(r.p.length / 6) * 3; return [r.p[k], r.p[k + 2]]; })),
    PLACES = { 'in the yard': [-640, -575], 'in the town': [0, 0], 'in the fields': [-300, -60], 'on a slope': [-500, -900], ...Object.fromEntries(roads.map((r, i) => ['on road ' + i, r])) };
  if (process.env.ONLY) for (const k in PLACES) if (!k.includes(process.env.ONLY)) delete PLACES[k];
  for (const [n, [x, z]] of Object.entries(PLACES)) {
    await look(x, z, x + 10, z);
    await nap(2.5);
    const r = await ev((l) => __game.vehicles.bring(l), LOOK);
    await nap(1.5);
    const q = await ev((l) => { const P = __game.player.position, c = __game.vehicles.list.filter((v) => v.look === l); return c.map((v) => ({ d: +Math.hypot(v.position.x - P.x, v.position.z - P.z).toFixed(1), up: +v.up.y.toFixed(3), moved: +v.speed.toFixed(1), hp: v.health, y: +(v.position.y - P.y).toFixed(1) })); }, LOOK);
    say(n, r === 'here' && q.length === 1 && q[0].d < 75 && q[0].up > 0.92 && Math.abs(q[0].moved) < 0.4, r + ' ' + JSON.stringify(q));
    await shot(n.replace(/ /g, '-'));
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
