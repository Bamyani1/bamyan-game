// Is every kind of surface prepared under the loading screen? One that is not halts the game for 0.1 to 0.24 s when it first comes into view on a computer that is new to the game, and a second visit hides that, so no speed test shows it.
// Goes round the map, through the day, the seasons and all weather, drives and fights, and names each surface the gate had not prepared. Also looks whether the hero and the sky are really there after loading.
// Usage: node tools/qa/first.mjs [pictures dir] [--learn]. To cure a finding: --learn writes surfaces of the usual materials into src/core/kinds.json, and one triangle of each is prepared from then on.
// A surface with a shader of its own (marked "by hand") has to be handed over in `warm()` of its system, see System in src/core/types.ts.
import { mkdirSync } from 'fs';
import { launch } from './browser.mjs';
import { learn } from './kinds.mjs';
const av = process.argv.slice(2),
  LEARN = av.includes('--learn'),
  out = av.find((a) => !a.startsWith('--')),
  all = [],
  b = await launch();
let bad = 0;
const ok = (v, t) => {
  console.log(v ? 'PASS' : 'FAIL', t);
  if (!v) bad++;
};
if (out) mkdirSync(out, { recursive: true });
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }),
    errs = new Set();
  p.on('pageerror', (e) => errs.add(e.message));
  p.on('console', (m) => {
    if (/GL_INVALID|first draw|warm-up/.test(m.text())) errs.add(m.text().slice(0, 300));
  });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=10&off=audio`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  await p.waitForTimeout(1500);
  // parts of the picture that change when a thing is hidden: none if it was not drawn
  const share = await p.evaluate(() => {
    const g = __game,
      e = g.engine,
      c = document.createElement('canvas'),
      x = c.getContext('2d', { willReadFrequently: true });
    c.width = 320;
    c.height = 180;
    const look = () => {
        e.render(0);
        x.drawImage(e.canvas, 0, 0, 320, 180);
        return x.getImageData(0, 0, 320, 180).data;
      },
      off = (f) => {
        const a = look().slice();
        f(false);
        const q = look();
        f(true);
        let n = 0;
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - q[i]) + Math.abs(a[i + 1] - q[i + 1]) + Math.abs(a[i + 2] - q[i + 2]) > 40) n++;
        return n / 57600;
      };
    const up = look();
    let day = 0;
    for (let i = 0; i < 320 * 12 * 4; i += 4) if (up[i + 2] > 60) day++;
    return {
      hero: off((v) => {
        g.player.root.visible = v;
      }),
      sky: day / 3840,
    };
  });
  ok(share.hero > 0.004, `the hero is drawn: ${(share.hero * 100).toFixed(1)} % of the picture`);
  ok(share.sky > 0.2, `the sky is drawn: ${(share.sky * 100).toFixed(0)} % of the top of the picture is bright`);
  const seen = new Set(),
    report = async (what) => {
      for (const n of await p.evaluate(() => __game.engine.gate.raw.splice(0)))
        if (!seen.has(n.name)) {
          seen.add(n.name);
          all.push(n);
          ok(false, `${what}: not prepared: ${n.name}${n.kind ? '' : ' (by hand)'}`);
        }
    };
  await report('after loading');
  const wait = (s) => p.waitForTimeout(s * 1000),
    shot = async (n) => {
      if (out) await p.screenshot({ path: `${out}/${n}.png` });
    };
  await p.evaluate(() => {
    __game.sky.frozen = true;
    const s = __game.player;
    setInterval(() => {
      s.health = 100;
    }, 200);
    window.__turn = setInterval(() => {
      if (!s.vehicle) s.camera.yaw += 0.12;
    }, 50);
  });
  const PLACES = {
    bazaar: [250, -232],
    'east bazaar': [520, -262],
    'big niche': [-975, -678],
    'small niche': [-560, -700],
    fields: [600, 495],
    home: [-654, -552],
    garage: [736, -276],
    football: [5, -300],
    bakery: [88, -209],
    'cliff road': [-668, -584],
    'Shahr-e Gholghola': [1190, 560],
    river: [0, 60],
    airfield: [900, 900],
    'south hills': [-300, 1200],
    west: [-1700, -300],
  };
  for (const [n, [x, z]] of Object.entries(PLACES)) {
    await p.evaluate(([x, z]) => __game.player.teleport(x, z, 0), [x, z]);
    await wait(3.2);
    await report(n);
    await shot(n.replace(/ /g, '_'));
  }
  await p.evaluate(() => __game.player.teleport(250, -232, 0));
  for (const h of [5.6, 8, 12, 18.8, 20, 23.5]) {
    await p.evaluate((h) => __game.sky.set(h), h);
    await wait(3);
    await report(`${h} o'clock`);
  }
  await p.evaluate(() => __game.sky.set(11));
  for (const s of ['spring', 'autumn', 'winter', 'summer']) {
    await p.evaluate((s) => {
      __game.sky.force = s;
    }, s);
    await wait(3);
    await report(s);
    for (const [x, z] of [
      [600, 495],
      [-654, -552],
      [250, -232],
    ]) {
      await p.evaluate(([x, z]) => __game.player.teleport(x, z, 0), [x, z]);
      await wait(2.2);
      await report(s);
    }
    await shot(s);
  }
  for (const k of ['clear', 'fair', 'windy', 'shower', 'fresh', 'storm', 'fog', 'dust', 'snow', 'blizzard', 'fair']) {
    await p.evaluate((k) => __game.sky.setWeather(k, 0), k);
    await wait(2.5);
    await report(k);
    await shot(k);
  }
  await p.evaluate(() => {
    const g = __game,
      q = g.player.position;
    ['man_a', 'man_b', 'man_c', 'elder_man', 'woman_a', 'woman_b', 'woman_c', 'boy', 'police'].forEach((model, i) => {
      for (let look = 0; look < 6; look++) g.npcs.spawn({ model, look, x: q.x + 3 + look, z: q.z + i - 4, id: `first_${model}_${look}` });
    });
  });
  await wait(6);
  await report('people of every kind');
  await shot('people');
  await p.evaluate(() => {
    const g = __game,
      q = g.player.position;
    for (let i = 0; i < 4; i++)
      g.npcs
        .spawn({
          model: i % 2 ? 'looter_a' : 'looter_b',
          x: q.x + Math.sin(i * 1.57) * 5,
          z: q.z + Math.cos(i * 1.57) * 5,
          yaw: 0,
          id: 'foe' + i,
          story: true,
          health: 60,
        })
        .setHostile(true, { aggro: 40 });
    clearInterval(__turn);
    window.__hit = setInterval(() => {
      const f = g.npcs.list
        .filter((c) => c.hostile && !c.down)
        .sort((a, b) => a.position.distanceTo(g.player.position) - b.position.distanceTo(g.player.position))[0];
      if (!f) return;
      g.player.camera.yaw = Math.atan2(f.position.x - g.player.position.x, f.position.z - g.player.position.z);
      if (Math.random() < 0.5) g.input.mouse.leftHit = true;
      else g.input.mouse.rightHit = true;
    }, 350);
  });
  await wait(14);
  await report('a fight');
  await shot('fight');
  await p.evaluate(() => clearInterval(__hit));
  await p.evaluate(() => {
    const g = __game;
    g.player.teleport(-30, -201, 1.5);
    g.sky.set(20);
    const v = g.vehicles.spawn('corolla', { x: -30, z: -201, yaw: 1.5, look: 'corolla', id: 'first' });
    g.vehicles.enter(v);
    g.input.sim('KeyW', true);
  });
  await wait(8);
  await p.evaluate(() => {
    __game.input.sim('KeyW', false);
    __game.input.sim('Space', true);
  });
  await wait(3);
  await report('driving at night');
  await shot('drive');
  // the valleys come in while the player moves; the lakes are fetched behind the black card of the road trip, which may halt as long as it likes
  await p.evaluate(() => {
    const g = __game;
    g.vehicles.exit();
    g.sky.set(10);
    clearInterval(window.__turn);
    window.__turn = setInterval(() => {
      if (!g.player.vehicle) g.player.camera.yaw += 0.12;
    }, 50);
  });
  const there = () => p.waitForFunction(() => !window.__valley?.busy, null, { timeout: 40000, polling: 200 }).catch(() => ok(false, 'the ground did not come')),
    look = async (n) => {
      await wait(1.5);
      await there();
      await wait(3);
      await report(n);
      await shot(n.replace(/ /g, '_'));
    };
  for (const [n, [x, z]] of Object.entries({
    'Foladi valley': [-4606, 2867],
    'upper Foladi': [-8372, 5378],
    'Kakrak valley': [2100, 1760],
    'east valley': [7798, 1194],
    'Red City from below': [14060, -860],
    'Red City': [14040, -440],
  })) {
    await p.evaluate(([x, z]) => __game.player.teleport(x, z, 0), [x, z]);
    await look(n);
  }
  const trip = async (out) => {
    await p.evaluate((o) => void window.__amir.trip.go(o), out);
    await wait(0.5);
    await p.waitForFunction(() => !window.__amir.trip.busy, null, { timeout: 120000, polling: 100 });
    await p.evaluate(() => {
      __game.engine.gate.raw.length = 0;
    });
  };
  await trip(true);
  await look('Band-e Amir');
  for (const [n, [x, z]] of Object.entries({ camp: [300, 18700], 'road to the dam': [1300, 18980], 'pass above the lakes': [5900, 20060] })) {
    await p.evaluate(
      ([x, z]) => {
        const r = __game.world.nearestRoad(x, z, 400),
          q = r?.road.p;
        __game.player.teleport(q ? q[r.k] : x, q ? q[r.k + 2] : z, 0);
      },
      [x, z],
    );
    await look(n);
  }
  await trip(false);
  await look('back in town');
  ok(seen.size === 0, `${seen.size} kinds of surface were not prepared`);
  for (const e of [...errs].slice(0, 8)) ok(false, e);
} catch (e) {
  ok(false, 'script: ' + e.message.slice(0, 400));
} finally {
  await b.close();
}
if (LEARN) learn(all);
console.log(bad ? 'FAILED: first look at things' : 'ALL PASS');
process.exit(bad ? 1 : 0);
