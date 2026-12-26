// The graphics chip drops the game: it loads again by itself, and Continue leads back to the same spot, in the town, at the lakes and in a mission. node tools/qa/lost.mjs [town|lakes|mission|twice]   Needs a server (URL_BASE, default http://localhost:5199). BLIND=1 works without a graphics chip.
import { launch } from './browser.mjs';
const how = process.argv[2] ?? 'town',
  b = await launch(),
  t0 = Date.now();
let bad = 0;
const ok = (n, v, d = '') => {
  if (!v) bad++;
  console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), v ? 'PASS' : 'FAIL', n, d);
};
const URL0 = `${process.env.URL_BASE ?? 'http://localhost:5199'}/`,
  done = how === 'mission' ? [] : ['chai', 'kachalu', 'niche', 'dust', 'gholghola', 'light'];
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 750 } });
  p.on('pageerror', (e) => ok('no errors', false, e.message));
  await p.addInitScript((d) => {
    if (!localStorage.getItem('bamyan.save'))
      localStorage.setItem(
        'bamyan.save',
        JSON.stringify({ v: 1, done: d, money: 700, sherds: [3], fares: 0, ...(d.length ? {} : { at: { id: 'chai', step: 'home' } }) }),
      );
  }, done);
  const up = async () => {
    await p.waitForFunction('window.__ready', null, { timeout: 200000 });
    if (process.env.BLIND)
      await p.evaluate(() => {
        window.__game.engine.gate.on = false;
      });
    await p.waitForTimeout(1500);
  };
  const now = () =>
    p.evaluate(() => {
      const g = window.__game,
        P = g.player.position;
      return {
        x: +P.x.toFixed(1),
        z: +P.z.toFixed(1),
        off: +(P.y - g.world.floorAt(P.x, P.z, P.y + 1)).toFixed(2),
        lakes: g.world.atLakes,
        state: g.player.state,
        t: +g.sky.time.toFixed(2),
        money: g.missions.money,
        sherds: g.missions.sherds,
        mission: g.missions.active,
        paused: g.paused,
      };
    });
  const goOn = async () => {
    await p.click('[data-id=continue]');
    await p.waitForFunction(() => window.__game.started && !window.__amir.trip.busy, null, { timeout: 60000 });
    await p.waitForTimeout(6000);
    await p.waitForFunction(() => !window.__amir.trip.busy, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
  };
  const drop = () =>
    p.evaluate(() => {
      window.__old = true;
      window.__game.engine.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
    });
  await p.goto(URL0);
  await up();
  await goOn();
  if (how === 'lakes') {
    await p.evaluate(() => void window.__amir.trip.go(true));
    await p.waitForTimeout(500);
    await p.waitForFunction(() => !window.__amir.trip.busy, null, { timeout: 120000 });
  }
  if (how === 'town')
    await p.evaluate(() => {
      const g = window.__game;
      g.player.teleport(300, -236, 1);
      g.sky.set(16.5);
    });
  if (how === 'lakes') await p.evaluate(() => window.__game.player.teleport(430, 18640, 1));
  await p.waitForTimeout(4000);
  const a = await now();
  console.log('before', JSON.stringify(a));
  await drop();
  await p.waitForTimeout(800);
  ok('says what happened', /picture was lost/.test(await p.evaluate(() => document.getElementById('lost')?.innerText ?? '')));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.waitForFunction(() => !window.__old, null, { timeout: 20000, polling: 300 });
  ok('loads by itself', true);
  await up();
  if (how === 'twice') {
    await drop();
    await p.waitForTimeout(6000);
    ok('does not go round in circles', await p.evaluate(() => window.__old && !!document.querySelector('#lost button')));
    await p.click('#lost button');
    await p.waitForFunction(() => !window.__old, null, { timeout: 20000, polling: 300 });
    await up();
  }
  await goOn();
  const c = await now();
  console.log('after ', JSON.stringify(c));
  ok('money and sherds are kept', c.money === a.money && c.sherds === a.sherds);
  ok('the player can move', !c.paused && (how === 'mission' || c.state === 'foot'));
  if (how === 'mission') ok('back in the mission', c.mission === 'chai', c.mission);
  else {
    ok('the same spot', Math.hypot(a.x - c.x, a.z - c.z) < 3 && Math.abs(c.off) < 0.5, `${Math.hypot(a.x - c.x, a.z - c.z).toFixed(1)} m`);
    ok('the same place and hour', a.lakes === c.lakes && Math.abs(a.t - c.t) < 0.3);
  }
} catch (e) {
  ok('ran to the end', false, e.message.slice(0, 300));
} finally {
  await b.close();
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
