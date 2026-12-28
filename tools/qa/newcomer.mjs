// Looks at the game as somebody who has never seen it: real clock, real keys, a picture every few seconds and what stands on the screen. node tools/qa/newcomer.mjs <first|wrong|shot|free|cliff|after|tea|testers|ending|ride|leave> [--step 1] [--out out]
import fs from 'fs';
import path from 'path';
process.env.LONG ??= '30';
const { launch } = await import('./browser.mjs'),
  av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  what = av[0],
  OUT = path.resolve(opt('--out', 'out')),
  BASE = process.env.URL_BASE ?? 'http://localhost:5199';
fs.mkdirSync(OUT, { recursive: true });
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1440, height: 810 } }),
  t0 = Date.now(),
  log = (...a) => {
    const s = [((Date.now() - t0) / 1000).toFixed(1).padStart(6), ...a].join(' ');
    console.log(s);
    fs.appendFileSync(path.join(OUT, 'story.txt'), s + '\n');
  };
p.on('pageerror', (e) => log('PAGEERROR', e.message));
await p.routeWebSocket(/.*/, () => {});
let n = 0;
const nap = (s) => p.waitForTimeout(s * 1000),
  shot = async (name) => {
    const f = `${String(n++).padStart(3, '0')}_${name}.jpg`;
    await p.screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 80 }).catch((e) => log('no picture', e.message.slice(0, 80)));
    return f;
  },
  see = () =>
    p
      .evaluate(() => {
        const g = window.__game,
          text = (s) =>
            [...document.querySelectorAll(s)]
              .filter((q) => !q.hidden && q.offsetParent !== null && +getComputedStyle(q).opacity > 0.05)
              .map((q) => q.innerText.replace(/\s*\n\s*/g, ' / '))
              .filter(Boolean)
              .join(' | '),
          P = g?.player?.position;
        const o = {
          at: P && [P.x, P.y, P.z].map((v) => +v.toFixed(0)).join(','),
          hp: g?.player && Math.round(g.player.health),
          step: g?.missions?.run ? g.missions.run.mission.id + '/' + g.missions.run.mission.steps[g.missions.run.step]?.id : '-',
          goal: text('.b-obj'),
          sub: text('.b-sub'),
          teach: text('.b-teach'),
          toast: text('.b-toast, .b-card, .b-banner'),
          place: text('.b-place'),
          prompt: g?.interact?.current?.label ?? '',
          fps: Math.round(g?.engine?.fps ?? 0),
          houses: g?.world?.housed?.() === false ? 'coming' : '',
          people: g?.missions?.free?.life?.peopled?.(15) === false ? 'coming' : '',
          black: +getComputedStyle(document.querySelector('.b-fade') ?? document.body).opacity,
        };
        return Object.entries(o)
          .filter(([, v]) => v)
          .map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`)
          .join('  ');
      })
      .catch((e) => 'cannot look: ' + e.message.slice(0, 80)),
  look = async (name) => log(await shot(name), await see()),
  idle = async (secs, every, name) => {
    for (let s = 0; s < secs; s += every) {
      await look(name);
      await nap(every);
    }
  },
  open = async (q) => {
    await p.goto(`${BASE}/${q}`, { timeout: 200000 });
    await p.waitForFunction('window.__ready', null, { timeout: 600000, polling: 500 });
    log('ready');
  },
  items = () => p.evaluate(() => [...document.querySelectorAll('[data-id]')].map((q) => q.dataset.id + ': ' + q.innerText.replace(/\s*\n\s*/g, ' / ')).join(' || ')),
  press = async (k, name) => {
    await p.keyboard.press(k);
    await nap(2);
    await look(name ?? k);
  },
  aim = (x, z) =>
    p.evaluate(
      ([x, z]) => {
        const P = __game.player;
        P.camera.yaw = Math.atan2(x - P.position.x, z - P.position.z);
      },
      [x, z],
    ),
  put = async (x, z, tx, tz) => {
    await p.evaluate(
      ([x, z, y]) => {
        const P = __game.player;
        P.teleport(x, z, y);
        P.camera.reset?.(y);
        P.camera.yaw = y;
      },
      [x, z, Math.atan2(tx - x, tz - z)],
    );
    await nap(4);
  };
const scenes = {
  async first() {
    void p.goto(BASE + '/', { timeout: 200000 });
    for (const s of [2, 6, 12, 20, 30, 45, 60, 90, 120]) {
      while (Date.now() - t0 < s * 1000) await nap(0.3);
      if (await p.evaluate('!!window.__ready').catch(() => false)) break;
      await look('loading');
    }
    await p.waitForFunction('window.__ready', null, { timeout: 600000, polling: 500 });
    log('ready');
    await nap(2);
    await look('title');
    log(await items());
    for (const id of ['controls', 'settings', 'credits']) {
      await p.click(`[data-id=${id}]`);
      await nap(2);
      await look('title_' + id);
      await p.keyboard.press('Escape');
      await nap(1);
    }
    await look('title_again');
    await p.click('[data-id=sangar]');
    await idle(75, 1.5, 'idle');
    await press('KeyM', 'map');
    await press('KeyM', 'map_closed');
    await press('KeyJ', 'journal');
    await press('Escape', 'esc');
    await press('Escape', 'esc2');
    log(await items());
    await idle(60, 6, 'later');
  },
  /** Runs away from the goal for two minutes. `--turn 40`: after so many seconds he goes where Gorgak is. */
  async wrong() {
    const step = +opt('--step', 1);
    await open(`?qa&mission=s01_night&step=${step}`);
    await idle(16, 4, 'start');
    const dir = +opt('--dir', 180);
    await p.evaluate((d) => (__game.player.camera.yaw += (d * Math.PI) / 180), dir);
    await p.keyboard.down('KeyW');
    await p.keyboard.down('ShiftLeft');
    let was = '';
    const turn = +opt('--turn', 1e9) * 1000,
      t1 = Date.now(),
      wolf = () =>
        p.evaluate(() => {
          const P = __game.player,
            D = __game.missions.run.data.s01.dog.position;
          return Math.hypot(D.x - P.position.x, D.z - P.position.z) > 3 && (P.camera.yaw = Math.atan2(D.x - P.position.x, D.z - P.position.z));
        });
    for (let i = 0; i < 36; i++) {
      if (Date.now() - t1 > turn) {
        for (let k = 0; k < 8; k++) {
          await p.keyboard[(await wolf()) ? 'down' : 'up']('KeyW');
          await nap(0.5);
        }
        await look('follows');
        continue;
      }
      await nap(4);
      await look('away');
      const at = await p.evaluate(() => __game.player.position.toArray().map((v) => v.toFixed(0)).join());
      if (at === was) await p.evaluate(() => (__game.player.camera.yaw += 0.9));
      was = at;
    }
    await p.keyboard.up('KeyW');
    await p.keyboard.up('ShiftLeft');
    await press('KeyM', 'map');
  },
  /** Stands in the open street until he is shot, and reads what stands there afterwards. */
  async shot() {
    await open(`?qa&mission=s01_night&step=${opt('--step', 4)}`);
    const [x, z] = opt('--at', '-108.5,-165').split(',').map(Number);
    await put(x, z, -97, -170);
    let n = 0,
      lost = 0;
    await p.evaluate(() => __game.on('mission:fail', () => (window.__lost = true)));
    for (let i = 0; i < 90 && n < 14; i++) {
      await look(lost ? 'after' : 'stands');
      await nap(0.6);
      lost ||= await p.evaluate(() => !!window.__lost);
      if (lost) n++;
    }
  },
  async free() {
    await open('');
    await p.click('[data-id=free]');
    await idle(30, 3, 'idle');
    await press('KeyJ', 'journal');
    await press('KeyJ', 'journal_closed');
    await press('KeyM', 'map');
    await press('KeyM', 'map_closed');
    fs.writeFileSync(
      path.join(OUT, 'list.json'),
      JSON.stringify(
        await p.evaluate(() => {
          const L = __game.missions.free?.life ?? null;
          return (L?.list ?? []).map((a) => ({ id: a.id, title: a.title, x: Math.round(a.x), z: Math.round(a.z), icon: a.icon, open: a.open, n: a.n, note: a.note, hours: a.hours ?? '' }));
        }),
        null,
        1,
      ),
    );
    const way = await p.evaluate(() => __game.vehicles.route({ x: 60, y: 0, z: -232 }, { x: 560, y: 0, z: -262 }));
    log('way', way.length);
    await p.keyboard.down('KeyW');
    for (let i = 0, k = 0; i < 220 && k < way.length; i++) {
      const d = await p.evaluate(([x, z]) => Math.hypot(__game.player.position.x - x, __game.player.position.z - z), way[k]);
      if (d < 5) k++;
      if (way[k]) await aim(...way[k]);
      if (i % 12 === 0) await look('bazaar');
      await nap(0.5);
    }
    await p.keyboard.up('KeyW');
  },
  async cliff() {
    await open('');
    await p.click('[data-id=free]');
    await nap(8);
    for (const [n, x, z, tx, tz] of [
      ['avenue', -331, -500, -500, -700],
      ['foot_small', -240, -860, -215, -955],
      ['foot_big', -975, -580, -1004, -718],
      ['below_big', -1000, -670, -1004, -718],
      ['stairs', -960, -680, -1040, -720],
      ['ride_host', -640, -575, -700, -560],
      ['tickets', -560, -600, -700, -700],
      ['between', -600, -650, -700, -800],
    ]) {
      await put(x, z, tx, tz);
      await look(n);
      await p.evaluate(() => (__game.player.camera.yaw += Math.PI));
      await nap(1.5);
      await look(n + '_back');
    }
  },
  /** What he finds when mission one is done and he comes back. */
  async after() {
    await p.addInitScript(() => localStorage.setItem('bamyan.sangar', JSON.stringify({ v: 2, done: ['s01_night'] })));
    await open('');
    await nap(2);
    await look('title');
    log(await items());
    if (await p.$('[data-id=sangar-list]')) {
      await p.click('[data-id=sangar-list]');
      await nap(2);
      await look('list');
      await p.keyboard.press('Escape');
      await nap(1);
    }
    await p.click('[data-id=free]');
    await idle(14, +opt('--every', 0.8), 'opens');
    await idle(12, 4, 'free');
    await press('Escape', 'pause');
    log(await items());
  },
  /** Tea with Kaka Rahim: from all sides, together with him, and how he gets up and sits down. */
  async tea() {
    await p.addInitScript(() => localStorage.setItem('bamyan.sangar', JSON.stringify({ v: 2, done: ['s01_night'] })));
    await open('');
    await p.click('[data-id=free]');
    await nap(8);
    const [x, z, sx, sz] = await p.evaluate(() => {
      const a = (window.__tea = __game.missions.free.life.acts.find((q) => q.info.id === 'tea')),
        k = a.people[0].position;
      return [k.x, k.z, a.spot.x, a.spot.z];
    });
    const from = (turn, dist, up) =>
      p.evaluate(
        ([w, d, h]) => {
          const k = __tea.people[0],
            P = k.position,
            a = k.yaw + w;
          void __game.player.camera.cinematic(
            [{ from: [P.x + Math.sin(a) * d, P.y + h, P.z + Math.cos(a) * d], look: [P.x, P.y + 0.45, P.z], fov: 45, dur: 99 }],
            { hold: true, cut: true },
          );
        },
        [turn, dist, up],
      );
    await put(sx, sz, x, z);
    for (let i = 0; i < 6 && !(await p.evaluate(() => !!__game.missions.free.life.cur)); i++) await press('KeyE', 'sits');
    await idle(6, 1.5, 'drinks');
    for (const [w, d, h] of [
      [0, 1.8, 1.2],
      [0.8, 1.8, 1.1],
      [1.6, 1.8, 0.9],
      [2.6, 1.8, 1.2],
      [-0.8, 1.8, 1.1],
      [-1.6, 1.8, 0.9],
    ]) {
      await from(w, d, h);
      await nap(1.5);
      await look('side');
    }
    if (av.includes('--why'))
      for (const w of [0, -0.8]) {
        await from(w, 1.3, 1.1);
        for (const [name, on, off] of [
          ['all', '', ''],
          ['no_contact', 'e.ao.enabled = false', 'e.ao.enabled = true'],
          ['no_sun', 'window.__I = e.csm.lights.map((l) => l.intensity); e.csm.lights.forEach((l) => (l.intensity = 0))', 'e.csm.lights.forEach((l, i) => (l.intensity = __I[i]))'],
          ['no_bias', 'window.__B = e.csm.lights.map((l) => l.shadow.normalBias); e.csm.lights.forEach((l) => (l.shadow.normalBias = 0))', 'e.csm.lights.forEach((l, i) => (l.shadow.normalBias = __B[i]))'],
          ['hangs', '__tea.people[0].rig.spread(false); __tea.people[0].rig.laid = true', '__tea.people[0].rig.spread(true)'],
        ]) {
          await p.evaluate((c) => new Function('e', c)(__game.engine), on);
          await nap(1.5);
          await look('why_' + name);
          await p.evaluate((c) => new Function('e', c)(__game.engine), off);
        }
      }
    await press('KeyX', 'done');
    await from(0.6, 2.6, 1.3);
    await nap(1.5);
    for (const clip of [null, 'sit_ground']) {
      await p.evaluate((c) => void __tea.people[0].play(c, { loop: true }), clip);
      await idle(3.5, 0.25, clip ? 'down' : 'up');
    }
  },
  /** The version for testers: its title, what is open in free play, and where it ends. */
  async testers() {
    await open('?testers');
    await nap(2);
    await look('title');
    log(await items());
    await p.click('[data-id=end]');
    await nap(1.5);
    await look('questions');
    await p.keyboard.press('Escape');
    await nap(1);
    await p.click('[data-id=free]');
    await idle(12, 0.5, 'begins');
    log('acts', await p.evaluate(() => __game.missions.free.life.acts.map((a) => [a.info.id, Math.round(a.spot.x), Math.round(a.spot.z)].join(' ')).join(', ')));
    log('tea', await p.evaluate(() => __game.missions.free.life.acts.find((a) => a.info.id === 'tea').label()[0]));
    await press('Escape', 'pause');
    log(await items());
    await press('Escape', 'closed');
    for (const [k, name] of [
      ['KeyM', 'map'],
      ['KeyJ', 'journal'],
      ['KeyG', 'guide'],
    ]) {
      await press(k, name);
      log(name, await p.evaluate(() => (document.querySelector('.b-menu')?.innerText ?? '').split('\n').filter(Boolean).join(' / ')));
      await press(k, name + '_closed');
    }
    await press('KeyT', 'taxi_key');
    for (const [name, x, z, tx, tz] of [
      ['east', 545, -262, 900, -262],
      ['south', 60, 60, 60, 400],
    ]) {
      await put(x, z, tx, tz);
      await p.keyboard.down('KeyW');
      await idle(16, 4, 'end_' + name);
      await p.keyboard.up('KeyW');
    }
  },
  /** The ride past the great niche, steered along its course with the keyboard. */
  async ride() {
    await open('?testers');
    await p.click('[data-id=free]');
    await nap(8);
    await put(-684, -574, -690, -566);
    await look('host');
    await p.evaluate(() => {
      const L = __game.missions.free.life;
      window.__ride = L.acts.find((a) => a.info.id === 'run_cliff');
      window.__at = 0;
      L.start(window.__ride);
    });
    const end = Date.now() + 420000;
    let k = 0;
    await p.keyboard.down('KeyW');
    await p.keyboard.down('ShiftLeft');
    while (Date.now() < end) {
      const on = await p.evaluate(() => {
        const a = window.__ride,
          l = a.course?.line,
          P = __game.player,
          p = P.position;
        if (!a.on) return false;
        if (!l) return true;
        let best = window.__at,
          d = 1e9;
        for (let s = window.__at; s < window.__at + 30; s += 1) {
          const q = l.at(s),
            e = Math.hypot(q.x - p.x, q.z - p.z);
          if (e < d) [d, best] = [e, s];
        }
        window.__at = best;
        const q = l.at(best + 9);
        P.camera.yaw = Math.atan2(q.x - p.x, q.z - p.z);
        return true;
      });
      if (!on) break;
      if (k++ % 60 === 0) await look('ride');
      await nap(0.1);
    }
    await p.keyboard.up('KeyW');
    await p.keyboard.up('ShiftLeft');
    await idle(6, 2, 'over');
    log('best', await p.evaluate(() => String(window.__ride.record)));
  },
  /** The end of mission one in the version for testers, and the page with the questions. */
  async ending() {
    await open('?testers&qa&mission=s01_night&step=1');
    await idle(12, 4, 'mission');
    await p.evaluate(() => void __game.missions.told(__game.missions.run));
    await idle(30, 1.5, 'ends');
    const seg = await p.$$('.b-sheet .b-seg button');
    for (const i of [3, 5, 8]) await seg[i]?.click();
    const say = await p.$$('.b-sheet input[type=text]');
    for (const [i, t] of ['At the bridge, for a while', 'Gorgak', 'More of the city'].entries()) {
      await say[i]?.click();
      await p.keyboard.type(t);
    }
    await look('answered');
    await p
      .context()
      .grantPermissions(['clipboard-read', 'clipboard-write'])
      .catch(() => {});
    await p.click('.b-sheet .b-btn');
    await nap(1);
    await look('copied');
    log('copied', await p.evaluate(() => navigator.clipboard.readText().then((t) => t.split('\n').join(' / '))).catch((e) => 'cannot read: ' + e.message));
    await p.click('.b-sheet .b-btn:last-of-type');
    await idle(8, 2, 'walks');
    log(await items());
  },
  /** Leaves in the middle of mission one. */
  async leave() {
    await open('?qa&mission=s01_night&step=1');
    await idle(12, 4, 'mission');
    await press('Escape', 'pause');
    log(await items());
    await p.click('[data-id=leave]');
    await nap(1.5);
    await look('ask');
    await p.click('[data-id=again]');
    await idle(24, 3, 'left');
    await press('Escape', 'pause2');
    log(await items());
    await p.click('[data-id=quit]');
    await nap(4);
    await look('title');
    log(await items());
  },
};
try {
  await scenes[what]();
} catch (e) {
  log('STOPPED', e.stack);
  await shot('stopped');
} finally {
  await b.close();
}
process.exit(0);
