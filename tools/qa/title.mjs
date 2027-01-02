// The start of the game: the menu stands before the game does (src/ui/front.ts), and what is chosen on it begins when the world is there.
// node tools/qa/title.mjs <part> [--out dir]   needs a running game (URL_BASE, default http://localhost:5199). BLIND=1 works: the rules, never the looks.
// new    somebody new: the lines of the early menu are the lines of the game, nothing moves when the game takes over, Play waits for the world and begins free play
// free   Free play asks the city, then whom; Back at every step; nothing begins after Back; the choice is on the Play line next time
// kabul  the other city has the same title; Play there is remembered; another city is another page that asks whom while it loads; a story line there goes home to Bamyan
// fail   a file that does not come: the screen says that it tries again, then that it stopped, and Try again loads the game
// guns   free play stands without guns and arms; a start that needs them waits and then begins, gun in hand
// cars   free play stands without the five rarer car bodies; the common ones drive and stand; who needs one by name waits and gets it; nothing that stands changes
// mission  a mission chosen on the title waits for those five on the waiting panel, with a way back, not on a black screen; it begins when they are there
// only   the version people see, Kabul alone (src/core/edition.ts): Play, a line for each job that is built (each starts its mission) and what comes next, nobody is asked where or as whom, an address of Bamyan opens Kabul, no way home from there
import fs from 'fs';
import { launch } from './browser.mjs';
const [, , what = 'new'] = process.argv,
  o = process.argv.indexOf('--out'),
  out = o > 0 ? process.argv[o + 1] : '',
  BASE = process.env.URL_BASE ?? 'http://localhost:5199',
  t0 = Date.now();
if (out) fs.mkdirSync(out, { recursive: true });
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.routeWebSocket(/.*/, () => {});
let bad = 0,
  ran = 0,
  pics = 0;
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), ...a),
  ok = (n, v, d = '') => (ran++, log(v ? 'PASS' : 'FAIL', n, v ? '' : d), (bad += v ? 0 : 1), !!v),
  ev = (f, a) => p.evaluate(f, a),
  nap = (s) => p.waitForTimeout(s * 1000),
  until = (f, a, s = 60) => p.waitForFunction(f, a, { timeout: s * 1000, polling: 100 }).then(() => true, () => false),
  has = (sel, s) => until((q) => !!document.querySelector(q), sel, s),
  tap = (id) => ev((id) => document.querySelector(`[data-id=${id}]`)?.click(), id),
  shot = async (n) => {
    if (!out) return;
    /* without a graphics chip a picture has to be asked for, and before the game draws nobody answers */ if (process.env.BLIND) await Promise.race([ev(() => (window.__ready ? window.__look?.() : null)).catch(() => {}), new Promise((f) => setTimeout(f, 5000))]);
    await p.screenshot({ path: `${out}/${String(++pics).padStart(2, '0')}-${n}.png`, timeout: 10000 }).catch(() => {});
  },
  /** The game itself waits at the door until the early menu has been tried: so nothing here depends on how fast this computer loads, and the menu is proven to work with no line of the game in the page. */ MAIN = /\/(src\/main\.ts|assets\/main-[\w-]+\.js)(\?|$)/,
  door = async () => {
    let letIn = () => {};
    const held = new Promise((f) => (letIn = f));
    await p.route(MAIN, async (r) => {
      await held;
      await r.continue().catch(() => {});
    });
    return letIn;
  },
  /** the page from its first byte: nothing waits for the game here. All parts but `only` ask for the whole game (`all`, src/core/edition.ts) */ open = (q = '') => p.goto(`${BASE}/${what === 'only' ? q : q ? q + '&all' : '?all'}`, { waitUntil: 'commit', timeout: 60000 }),
  ready = () => until(() => !!window.__ready, null, 420),
  /** the lines of the title as they are read: name, words, and the line below */ lines = () =>
    ev(() => [...document.querySelectorAll('.b-items [data-id]')].filter((e) => !e.closest('#hold')).map((e) => [e.dataset.id, e.firstChild?.textContent ?? '', e.querySelector('small')?.firstChild?.textContent ?? ''].join('|'))),
  box = (id) =>
    ev((id) => {
      const r = document.querySelector(`[data-id=${id}]`)?.getBoundingClientRect();
      return r ? [r.left, r.top, r.width, r.height].map(Math.round) : null;
    }, id),
  state = () =>
    ev(() => {
      /* before the game stands its parts are only stand-ins */ const g = window.__ready ? window.__game : null,
        key = (k) => localStorage.getItem(Object.keys(localStorage).find((n) => n.endsWith(k)) ?? k);
      return { city: new URLSearchParams(location.search).get('city') ?? 'bamyan', front: !!document.getElementById('front'), hold: !!document.getElementById('hold'), started: g?.started === true, me: g ? String(g.missions.me) : null, active: g?.missions.active ? String(g.missions.active) : null, kept: key('bamyan.city'), last: key('bamyan.last') };
    }),
  /** the world stands: a start that waited begins by itself, however long it waited */ begins = async () => {
    await ready();
    const on = await until(() => window.__game.started && !document.getElementById('hold'), null, 90);
    await nap(2);
    return on;
  };
p.on('pageerror', (e) => ok('no error in the page', false, e.message));
try {
  if (what === 'new') {
    const letIn = await door();
    await open();
    ok('the menu is there', await has('#front [data-id=play]', 30));
    ok('before any of the game is', await ev(() => !window.__ready && !window.__game));
    const early = await lines(),
      at = await box('play');
    await shot('early');
    await tap('play');
    ok('Play waits for the world, with a way back', (await has('#hold [data-id=back]', 20)) && !(await state()).started);
    ok('and the menu does not look through behind it', await ev(() => [...document.querySelectorAll('#ui .b-menu')].every((m) => m.id === 'hold' || getComputedStyle(m).visibility === 'hidden')));
    letIn();
    ok('the game takes the menu over', await until(() => !document.getElementById('front') && !!document.querySelector('.b-items [data-id=play]'), null, 240));
    const late = await lines(),
      now = await box('play');
    ok('with the same lines', early.join() === late.join(), `\n      early ${early.join('  ')}\n      game  ${late.join('  ')}`);
    ok('in the same place', JSON.stringify(at) === JSON.stringify(now), `${at} / ${now}`);
    ok('and the start still waits', await ev(() => !!document.getElementById('hold') && !window.__game.started));
    await shot('waits');
    ok('it begins when the world stands', await begins());
    const s = await state();
    ok('free play in Bamyan as Arman, no mission', s.started && !s.active && s.me === 'jan' && s.kept === 'bamyan' && s.last === 'free', JSON.stringify(s));
    await shot('plays');
  }
  if (what === 'only') {
    const jobs = [...fs.readFileSync('src/core/edition.ts', 'utf8').matchAll(/\{ id: '(\w+)', t: '[^']+'(?:, mission: '(\w+)')? \}/g)],
      built = jobs.filter((j) => j[2]),
      rows = ['play', ...built.map((j) => 'job-' + j[1]), ...(built.length < jobs.length ? ['next'] : []), 'settings', 'controls', 'credits'];
    const letIn = await door();
    await open('?city=bamyan');
    ok('the menu is there', await has('#front [data-id=play]', 30));
    ok('asked for Bamyan, the page is Kabul', (await state()).city === 'kabul');
    const early = await lines();
    ok('Play, the jobs that are built, what comes next, and the three last lines: no city, nobody to pick, no story', early.map((l) => l.split('|')[0]).join() === rows.join() && early[0] === 'play|Play|Kabul', early.join('  '));
    ok(`what comes next names the other ${jobs.length - built.length} of five jobs and cannot be chosen; none left, no such line`, jobs.length === 5 && await ev((n5) => ((n) => !n5 ? !n : n?.disabled && n.querySelector('small').textContent.split('\n').length === n5)(document.querySelector('#front [data-id=next]')), jobs.length - built.length));
    await shot('early');
    await tap('next');
    await nap(0.5);
    ok('a click on it does nothing', !(await state()).hold);
    await tap('play');
    ok('Play waits for the world at once, with a way back', (await has('#hold [data-id=back]', 5)) && !(await state()).started);
    letIn();
    ok('the game takes the menu over', await until(() => !document.getElementById('front') && !!document.querySelector('.b-items [data-id=play]'), null, 240));
    const late = await lines();
    ok('with the same lines', early.join() === late.join(), `\n      early ${early.join('  ')}\n      game  ${late.join('  ')}`);
    await shot('waits');
    ok('it begins when the world stands', await begins());
    const s = await state();
    ok('Kabul as Arezu, no mission', s.started && !s.active && s.me === 'roya' && s.city === 'kabul', JSON.stringify(s));
    await shot('plays');
    await ev(() => ((g, o) => g.player.teleport(o.x, o.z, o.yaw))(window.__game, window.__game.missions.journey.stop.foot));
    await nap(3);
    ok('the minivan stop offers no way to Bamyan', await ev(() => window.__game.interact.current?.id !== 'trip-home'));
    await p.keyboard.press('Escape');
    await nap(2);
    const pause = await lines();
    ok('the pause menu has no city and no story either', pause.length > 3 && !pause.some((l) => /bamyan|story|mission|free play/i.test(l)), pause.join('  '));
    await shot('pause');
    for (const [, id, mission] of built) {
      await open();
      await has(`#front [data-id=job-${id}]`, 30);
      await tap('job-' + id);
      await begins();
      ok(`the line of ${id} starts ${mission}`, await until((m) => window.__game.missions.active === m && window.__game.missions.me === 'roya', mission, 60), JSON.stringify(await state()));
      await nap(4);
      await shot(id);
    }
  }
  if (what === 'guns') {
    /* in free play guns and arms come after the title; a start with guns must wait for them: here they are kept at the door until asked for */ let letIn = () => {};
    const held = new Promise((f) => (letIn = f));
    await p.route(/\/assets\/(guns\/guns|arms\/jan|arms\/demo_ak)\.glb/, async (r) => {
      await held;
      await r.continue().catch(() => {});
    });
    await open();
    await ready();
    ok('the world stands without the guns', await ev(() => !window.__got.files.some((f) => /guns\.glb|arms\/jan\.glb/.test(f))));
    await has('.b-items [data-id=range]', 30);
    await tap('range');
    ok('the shooting range waits for them, with a way back', (await has('#hold [data-id=back]', 20)) && !(await state()).started);
    await shot('waits');
    letIn();
    ok('and they come', await until(() => !document.getElementById('hold'), null, 90));
    ok('then it begins, gun in hand', await until(() => window.__game?.started === true && window.__got.files.some((f) => /guns\.glb/.test(f)), null, 90), JSON.stringify(await state()));
  }
  if (what === 'cars') {
    /* five rarer vehicle bodies come after the title; until then the common ones drive and stand, and who asks for one by its name gets that one: here they are kept at the door */ let letIn = () => {};
    const held = new Promise((f) => (letIn = f)),
      LATE = /vehicles\/(wagon|jeep|jingle|hatch|canter)\.glb/,
      rare = (l) => l.filter((k) => /^(wagon|jeep|jingle|hatch|canter)$/.test(k)),
      warns = [];
    p.on('console', (m) => /is not loaded/.test(m.text()) && warns.push(m.text()));
    await p.route(LATE, async (r) => {
      await held;
      await r.continue().catch(() => {});
    });
    await open();
    await ready();
    ok('the world stands without the rarer cars', await ev((s) => !window.__got.files.some((f) => new RegExp(s).test(f)), LATE.source));
    await has('.b-items [data-id=play]', 30);
    await tap('play');
    ok('free play begins', await until(() => window.__game.started === true, null, 90));
    await until(() => window.__game.vehicles.list.length > 2, null, 60);
    const first = await ev(() => window.__game.vehicles.list.map((v) => String(v.look)));
    ok('cars are there, all of the common kinds', first.length > 0 && !rare(first).length, first.join(' '));
    await shot('common');
    const asked = await ev(() => {
      const w = window.__game.vehicles.need(['jingle']);
      window.__asked = false;
      void w?.then(() => (window.__asked = true));
      return !!w;
    });
    await nap(3);
    ok('who needs one by its name has to wait for it', asked && !(await ev(() => window.__asked)));
    letIn();
    ok('and gets it', await until(() => window.__asked === true, null, 180));
    ok('then all of them come', await until(() => window.__game.vehicles.need() === null, null, 300));
    const made = await ev(() => {
      const g = window.__game,
        P = g.player.position,
        v = g.vehicles.spawn('truck', { x: P.x + 14, z: P.z + 14, look: 'jingle' }),
        look = String(v.look);
      v.remove();
      return look;
    });
    ok('a painted truck asked for by name is a painted truck', made === 'jingle', made);
    const then = await ev(() => window.__game.vehicles.list.map((v) => String(v.look)));
    ok('no car that stood there has changed its body', first.every((l, i) => then[i] === l) || then.length < first.length, `${first.join(' ')} / ${then.join(' ')}`);
    ok('and nobody got a stand-in for a name', !warns.length, warns.join(' | '));
    await shot('all');
  }
  if (what === 'mission') {
    /* a mission may put any of the five rarer cars somewhere by its name, so its start waits for them: on the panel, where he is told and can go back. Here they are kept at the door */ let letIn = () => {};
    const held = new Promise((f) => (letIn = f));
    await p.route(/vehicles\/(wagon|jeep|jingle|hatch|canter)\.glb/, async (r) => {
      await held;
      await r.continue().catch(() => {});
    });
    await open();
    await ready();
    await has('.b-items [data-id=new]', 30);
    await tap('new');
    ok('the first story waits on the panel, with a way back', (await has('#hold [data-id=back]', 20)) && !(await state()).started);
    await nap(8);
    const s = await state();
    ok('and stays there while the cars are missing: nothing has begun', s.hold && !s.started && !s.active, JSON.stringify(s));
    ok('the panel says what it waits for', /here/.test(await ev(() => document.querySelector('#hold p')?.textContent ?? '')));
    await shot('waits');
    letIn();
    ok('they come', await until(() => !document.getElementById('hold'), null, 180));
    ok('then the mission begins, all five there', await until(() => window.__game?.started === true && !!window.__game.missions.active && window.__game.vehicles.has(), null, 120), JSON.stringify(await state()));
    await nap(4);
    await shot('begins');
  }
  if (what === 'free') {
    const letIn = await door();
    await open();
    await has('#front [data-id=free]', 30);
    await tap('free');
    ok('Free play asks the city', (await has('[data-id=city-bamyan]', 20)) && (await has('[data-id=city-kabul]', 5)));
    await shot('cities');
    await tap('back');
    ok('Back: the lines again', await has('.b-items [data-id=free]', 20));
    await tap('free');
    await has('[data-id=city-bamyan]', 20);
    await tap('city-bamyan');
    ok('then whom', (await has('[data-id=lead-jan]', 20)) && (await has('[data-id=lead-roya]', 5)));
    await shot('who');
    await tap('back');
    ok('Back: the cities again', await has('[data-id=city-kabul]', 20));
    await tap('city-bamyan');
    await has('[data-id=lead-roya]', 20);
    const twice = await ev(() => {
      document.querySelector('[data-id=lead-roya]').click();
      document.querySelector('#hold [data-id=back]')?.click();
      return [!!document.getElementById('hold'), !document.activeElement?.closest?.('button')];
    });
    ok('Arezu waits for the world', await has('#hold [data-id=back]', 20));
    ok('a second click at once does not lead back, and no button has the focus', twice[0] && twice[1], JSON.stringify(twice));
    await nap(1);
    await tap('back');
    ok('Back: no start is waiting', await until(() => !document.getElementById('hold') && !!document.querySelector('.b-items [data-id=free]'), null, 20));
    letIn();
    await ready();
    await nap(3);
    ok('and none begins when the world stands', !(await state()).started);
    await tap('free');
    await has('[data-id=city-bamyan]', 30);
    await tap('city-bamyan');
    await has('[data-id=lead-roya]', 30);
    await tap('lead-roya');
    ok('chosen again, it begins at once', await until(() => window.__game.started && !document.getElementById('hold'), null, 90));
    await nap(2);
    let s = await state();
    ok('as Arezu', s.me === 'roya' && !s.active, JSON.stringify(s));
    await ev(() => window.__game.ui.menus.quit());
    await until(() => !window.__game.started && !!document.querySelector('.b-items [data-id=play]'), null, 60);
    const line = (await lines())[0];
    ok('Play names the city and her', /^play\|Play\|Bamyan, Arezu/.test(line), line);
    await open();
    await has('#front [data-id=play]', 30);
    ok('and on the next visit from the first moment', (await lines())[0] === line, (await lines())[0]);
    ok('with Play ready under the hand', (await ev(() => document.activeElement?.dataset.id)) === 'play');
  }
  if (what === 'kabul') {
    await open('?city=kabul');
    ok('Kabul has the menu too', await has('#front [data-id=play]', 30));
    const early = await lines();
    ok('Play names Kabul', /^play\|Play\|Kabul, /.test(early[0]), early[0]);
    await ready();
    await nap(1);
    const late = await lines();
    ok('the game has the same lines there', early.join() === late.join(), `\n      early ${early.join('  ')}\n      game  ${late.join('  ')}`);
    await shot('kabul');
    await tap('play');
    ok('Play begins in Kabul', await until(() => window.__game.started, null, 90));
    await nap(2);
    let s = await state();
    ok('free play there, and the city is remembered', s.city === 'kabul' && !s.active && s.kept === 'kabul', JSON.stringify(s));
    await ev(() => window.__game.ui.menus.quit());
    ok('quitting leads to the title of Kabul', (await until(() => !window.__game.started && !!document.querySelector('.b-items [data-id=play]'), null, 60)) && (await state()).city === 'kabul');
    await open();
    await has('#front [data-id=play]', 30);
    s = await state();
    ok('the next visit opens Kabul', s.city === 'kabul', JSON.stringify(s));
    await tap('free');
    await has('[data-id=city-bamyan]', 30);
    await Promise.all([p.waitForNavigation({ waitUntil: 'commit', timeout: 60000 }).catch(() => {}), tap('city-bamyan')]);
    ok('another city is another page, and it asks whom while it loads', (await has('#front [data-id=lead-jan]', 30)) && (await state()).city === 'bamyan');
    await shot('who');
    await tap('lead-jan');
    ok('the choice waits there', await has('#hold [data-id=back]', 240));
    ok('and begins in Bamyan', await begins());
    s = await state();
    ok('free play in Bamyan, remembered', s.city === 'bamyan' && !s.active && s.kept === 'bamyan', JSON.stringify(s));
    await open('?city=kabul');
    await has('#front [data-id=sangar]', 30);
    await Promise.all([p.waitForNavigation({ waitUntil: 'commit', timeout: 60000 }).catch(() => {}), tap('sangar')]);
    await has('#front', 30);
    ok('a story line in Kabul goes home to Bamyan', (await state()).city === 'bamyan');
    ok('and opens there as soon as the game has its menu', await until(() => !document.getElementById('front') && !!document.querySelector('[data-id^=lead-], #hold'), null, 240));
    await shot('story');
  }
  if (what === 'fail') {
    /* the heights of the valley never come: without them there is no world. (A file the game can do without only costs its part: the stars, say.) */ const cut = /\/height\.bin/;
    await p.route(cut, (r) => r.abort('connectionreset'));
    await open();
    await has('#front [data-id=play]', 30);
    ok('a file that does not come: it says that it tries again', await until(() => document.getElementById('load').classList.contains('slow') && /Trying again/.test(document.getElementById('load-msg').textContent), null, 120));
    await shot('again');
    ok('then that the download stopped', await until(() => document.getElementById('load').classList.contains('bad') && /download stopped/.test(document.getElementById('load-msg').textContent), null, 120));
    ok('over the menu, with one button', await ev(() => getComputedStyle(document.getElementById('load')).zIndex === '90' && document.activeElement?.textContent === 'Try again'));
    await shot('stopped');
    await p.unroute(cut);
    await Promise.all([p.waitForNavigation({ waitUntil: 'commit', timeout: 60000 }).catch(() => {}), ev(() => document.querySelector('#load button').click())]);
    ok('Try again: the menu, then the game', (await has('#front [data-id=play]', 30)) && (await ready()));
  }
} catch (e) {
  ok('the test ran to its end', false, e.stack ?? e.message);
}
if (!ran) ok('something was played: no part is called ' + what, false);
log(bad ? `FAILED: ${bad}` : 'ALL PASS');
await b.close();
process.exit(bad ? 1 : 0);
