// Free play asks whom one plays, Arman or Arezu, and remembers it; a saved game from before her opens with Arman. Then she stands, walks, runs and crouches in the bazaar, seen as the player sees her (_a) and from near by (_b).
// node tools/qa/whom.mjs [--out out]   needs a running game on port 5199, or URL_BASE. BLIND=1: only the rules, no pictures. Looks: npm run cloud -- --mac <branch> whom.mjs
import fs from 'fs';
import path from 'path';
process.env.LONG ??= '20';
const { launch } = await import('./browser.mjs'),
  av = process.argv.slice(2),
  OUT = path.resolve(av.includes('--out') ? av[av.indexOf('--out') + 1] : 'out'),
  BLIND = !!process.env.BLIND,
  BASE = process.env.URL_BASE ?? 'http://localhost:5199',
  t0 = Date.now();
fs.mkdirSync(OUT, { recursive: true });
const b = await launch(),
  p = await (await b.newContext({ viewport: { width: 1440, height: 810 } })).newPage();
let bad = 0;
const say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a),
  ok = (what, is, more = '') => (say(is ? 'ok  ' : 'BAD ', what, more), (bad += is ? 0 : 1)),
  nap = (s) => p.waitForTimeout(s * 1000);
p.on('pageerror', (e) => ok('no error in the page', false, e.message));
await p.routeWebSocket(/.*/, () => {});
const open = async () => {
    /* the whole game: the version of Kabul alone asks nobody (src/core/edition.ts) */ await p.goto(BASE + '/?all');
    await p.waitForFunction(() => window.__ready, null, { timeout: 420000 });
    await p.click('[data-id=free]');
    await p.click('[data-id=city-bamyan]');
    await p.waitForSelector('[data-id=lead-roya]');
    await nap(0.5);
    return p.evaluate(() => document.activeElement?.dataset.id);
  },
  choose = async (id) => {
    await p.click(`[data-id=lead-${id}]`);
    await p.waitForFunction((id) => __game.started && __game.player.who === id, id, { timeout: 120000 }).catch(() => {});
    return p.evaluate(() => ({ who: __game.player.who, size: __game.player.root.scale.y, me: JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('bamyan.save'))) ?? '{}').me ?? null }));
  },
  see = async (name) => {
    if (BLIND) return;
    await p.screenshot({ path: `${OUT}/${name}_a.jpg`, type: 'jpeg', quality: 88 });
    const near = await p.evaluate(() => {
      const g = __game, P = g.player, e = g.engine, c = e.camera, at = c.position.clone(), turn = c.quaternion.clone(), r = [];
      for (const [a, d, up, mid] of [[0.5, 2.6, 1.3, 0.9], [2.6, 2.6, 1.5, 0.95], [0.35, 0.95, 1.6, 1.5]]) {
        const q = P.position;
        c.position.set(q.x + Math.sin(P.yaw + a) * d, q.y + up, q.z + Math.cos(P.yaw + a) * d);
        c.lookAt(q.x, q.y + mid, q.z);
        c.updateMatrixWorld();
        e.render(0);
        r.push(e.renderer.domElement.toDataURL('image/jpeg', 0.9));
      }
      c.position.copy(at);
      c.quaternion.copy(turn);
      return r;
    });
    near.forEach((d, i) => fs.writeFileSync(`${OUT}/${name}_b${i}.jpg`, Buffer.from(d.split(',')[1], 'base64')));
  };
await p.addInitScript(() => {
  if (sessionStorage.old) return;
  sessionStorage.old = '1';
  localStorage.setItem('bamyan.save', JSON.stringify({ v: 1, done: [], money: 340, sherds: [2], fares: 1 }));
});
ok('an old saved game: Arman stands in front', (await open()) === 'lead-jan');
if (!BLIND) await p.screenshot({ path: `${OUT}/0_page.jpg`, type: 'jpeg', quality: 88 });
let r = await choose('roya');
ok('chosen Arezu: she walks there', r.who === 'roya' && r.size < 1, JSON.stringify(r));
ok('and it is saved', r.me === 'roya');
await p.evaluate(() => __game.ui.menus.pause());
ok('the pause menu is the pause menu, not the question again', await p.evaluate(() => !document.querySelector('[data-id^=lead-]') && !!document.querySelector('[data-id=resume]')));
await p.evaluate(() => __game.ui.menus.close());
ok('the money of the old game is still there', (await p.evaluate(() => __game.missions.money)) === 340);
await nap(BLIND ? 2 : 14);
if (!BLIND) await p.waitForFunction(() => getComputedStyle(document.querySelector('.b-fade')).opacity < 0.02, null, { timeout: 60000 });
await see('1_stands');
await p.keyboard.down('KeyW');
await nap(2);
await see('2_walks');
await p.keyboard.down('ShiftLeft');
await nap(1.5);
await see('3_runs');
await p.keyboard.up('ShiftLeft');
await p.keyboard.up('KeyW');
await nap(1);
await p.keyboard.press('KeyC');
await nap(1.5);
await see('4_crouches');
ok('after a new start Arezu stands in front', (await open()) === 'lead-roya');
r = await choose('jan');
ok('chosen Arman: he walks there', r.who === 'jan' && r.size === 1 && r.me === null, JSON.stringify(r));
await nap(BLIND ? 1 : 12);
await see('5_arman');
say(bad ? `${bad} BAD` : 'all good');
await b.close();
process.exit(bad ? 1 : 0);
