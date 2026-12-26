// Films a mission of Sangar whole, through the player's own camera and with everything on the screen, played by the good robot (missions.mjs, bot.mjs).
// node tools/qa/watch.mjs s01_night [--step 3] [--until 4 | --secs 60] [--fps 5] [--jan 2.2] [--from 20] [--out out] [--size 1280x720] [--title] [--under] [--lane fists | round | bullets] [--beat]   needs a running game: URL_BASE, else port 5199
//   f/00012.jpg   the screen; the number is the picture, log.json says at which second it was and what happened
//   j/00012.jpg   with --jan: the same moment, seen from this many metres before him, a little to the side; the side changes every 6 s
//   --until 4      the last step that is filmed
//   --stand -43,-161.4   where he waits for Latif's door to open, else before it
//   --title       as he plays it: no test address, New game from the title.   --lane: how he takes the two men in the lane (bot.mjs), else the lamp first.   --under: the first night's way under the bridge.   --beat: he is beaten once in every step
//   log.json      for every picture: second, step, place, camera, words, goal, keys, black, control; and every sound with its second
// The clock is moved by hand, 60 steps a second, so a slow computer shows the same film. On a free Mac: npm run cloud -- --mac <branch> "watch.mjs s01_night --jan 2.2"
// It proves how it looks to somebody who plays well. Not speed, not feel, not sound.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { clock } from './clock.mjs';
process.env.LONG ??= '38';
const { launch } = await import('./browser.mjs'),
  { bots } = await import('./chapter2.mjs');
const av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  id = av[0] ?? 's01_night',
  OUT = path.resolve(opt('--out', 'out')),
  [W, H] = opt('--size', '1280x720').split('x').map(Number),
  EVERY = Math.round(60 / +opt('--fps', 5)),
  JAN = +opt('--jan', 0),
  FROM = +opt('--from', 0),
  SECS = +opt('--secs', 1500),
  STEP = +opt('--step', 0),
  UNTIL = +opt('--until', 99),
  STAND = opt('--stand', ''),
  has = (k) => av.includes(k);

/** The robot out of missions.mjs, so that there is only one of it; it turns his head like a hand on a mouse, not in one picture. */
const SRC = fs.readFileSync(path.join(import.meta.dirname, 'missions.mjs'), 'utf8'),
  part = (n) => SRC.match(new RegExp(`^(?:async )?function ${n}\\(\\) \\{[\\s\\S]*?^\\}`, 'm'))[0],
  soft = (s) => s.replace(/\b(?:P\.camera|c)\.yaw = ([^;]+);/g, 'window.__turn("yaw", $1);').replace(/\bc\.pitch = ([^;]+);/g, 'window.__turn("pitch", $1);');

/** Before the game: its clock stands from the first moment of play. */
function early() {
  let ready = false;
  Object.defineProperty(window, '__ready', {
    get: () => ready,
    set: (v) => {
      ready = v;
      if (v) void window.__clock.take();
    },
  });
}

function stage({ JAN, UNTIL, BEAT, LANE }) {
  const g = window.__game,
    e = g.engine,
    P = g.player,
    B = window.__bot,
    draw = e.render.bind(e),
    V = g.player.position.constructor,
    seen = new WeakMap(),
    sounds = [];
  if (LANE) window.__lane = LANE;
  const beaten = new Set();
  let calm = 0;
  const beat = () => {
    const R = g.missions.run,
      k = B.step();
    if (!R || R.over || beaten.has(k) || B.scene() || P.state !== 'foot') calm = 0;
    else if (++calm > 360) {
      beaten.add(k);
      P.damage(1e4);
    }
  };
  let on = false,
    late = 0,
    t = 0,
    dice = 1;
  Math.random = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
  e.dynamic = false;
  e.render = (dt) => {
    late += dt;
    if (!on) return;
    const fx = g.scene.getObjectByName('veh_fx');
    if (fx)
      for (const q of Object.values(fx.geometry.attributes))
        if (q.clearUpdateRanges && q.itemSize === 4) {
          q.clearUpdateRanges();
          q.needsUpdate = true;
        }
    draw(late);
    draw(0);
    late = 0;
  };
  window.__turn = (k, to) => {
    const c = P.camera,
      d = Math.atan2(Math.sin(to - c[k]), Math.cos(to - c[k]));
    c[k] += Math.max(-0.09, Math.min(0.09, d * 0.13));
  };
  const heard = (k) => {
    const f = g.audio[k]?.bind(g.audio);
    if (f)
      g.audio[k] = (n, o, ...r) => {
        sounds.push([+t.toFixed(2), k, n, o?.vol ?? '']);
        return f(n, o, ...r);
      };
  };
  heard('play');
  heard('music');
  const css = (ms) => {
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) {
        a.pause();
        seen.set(a, a.currentTime ?? 0);
      }
      const n = seen.get(a) + ms,
        end = a.effect?.getComputedTiming().endTime ?? 0;
      seen.set(a, n);
      if (n >= end) a.finish();
      else a.currentTime = n;
    }
  };
  const text = (s) =>
    [...document.querySelectorAll(s)]
      .filter((q) => !q.hidden && q.offsetParent !== null)
      .map((q) => q.innerText.replace(/\s*\n\s*/g, ' / '))
      .join(' | ');
  const near = () => {
    const c = g.camera,
      was = [c.position.clone(), c.quaternion.clone(), c.fov],
      b = P.root.position,
      a = P.root.rotation.y + ([0.5, 2.6, -0.7, -2.5][Math.floor(t / 6) % 4] ?? 0),
      y = P.crouching ? 0.75 : 1.05;
    c.position.set(b.x + Math.sin(a) * JAN, b.y + y + 0.25, b.z + Math.cos(a) * JAN);
    c.lookAt(new V(b.x, b.y + y, b.z));
    c.fov = 46;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    draw(0);
    const s = document.createElement('canvas');
    s.width = 640;
    s.height = 360;
    s.getContext('2d').drawImage(e.canvas, 0, 0, 640, 360);
    c.position.copy(was[0]);
    c.quaternion.copy(was[1]);
    c.fov = was[2];
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    return s.toDataURL('image/jpeg', 0.85).split(',')[1];
  };
  const d = new V(),
    r = (n) => +n.toFixed(2);
  window.__watch = {
    async on(n, pic) {
      for (let i = 0; i < n; i++) {
        on = pic && i === n - 1;
        await __clock.step();
        if (BEAT) beat();
        /* nobody goes on looking into the sky he has shot at */ if (!g.input.mouse.right && !B.scene() && Math.abs(P.camera.pitch) > 0.35)
          P.camera.pitch *= 0.95;
        css(1000 / 60);
        t += 1 / 60;
      }
      on = false;
      const c = g.camera,
        R = g.missions.run;
      c.getWorldDirection(d);
      return {
        t: r(t),
        step: B.step(),
        n: R?.step ?? -1,
        at: P.position.toArray().map(r),
        yaw: r(P.root.rotation.y),
        v: r(Math.hypot(P.velocity.x, P.velocity.z)),
        state: P.state,
        low: P.crouching,
        hp: Math.round(P.health),
        cam: c.position.toArray().map(r),
        look: d.toArray().map(r),
        fov: r(c.fov),
        scene: B.scene(),
        black: +getComputedStyle(document.querySelector('.b-fade')).opacity,
        sub: text('.b-sub'),
        goal: text('.b-obj'),
        teach: text('.b-teach'),
        toast: text('.b-toast, .b-card, .b-banner'),
        key: g.interact.current?.label ?? '',
        men: g.npcs.list.filter((q) => q.position.distanceTo(P.position) < 45).length,
        over: B.ev.some((q) => q[0] === 'mission:pass') ? 'pass' : R?.step > UNTIL ? 'until' : '',
        lost: B.ev.filter((q) => q[0] === 'mission:fail').length,
        tele: B.auto?.tele.length ?? 0,
        err: B.auto?.err ?? '',
      };
    },
    near,
    end: () => ({ sounds, auto: B.auto, ev: B.ev }),
  };
}

const bot = await import(pathToFileURL(path.resolve(import.meta.dirname, '../../src/game/sangar/missions', id.slice(1), 'bot.mjs')).href),
  b = await launch(),
  errors = [];
for (const k of ['f', ...(JAN ? ['j'] : [])]) fs.mkdirSync(path.join(OUT, k), { recursive: true });
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }),
  t0 = Date.now(),
  told = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(5), ...a);
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text().slice(0, 300)));
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(clock);
await p.addInitScript(early);
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/${has('--title') ? '' : `?qa&mission=${id}${STEP ? '&step=' + STEP : ''}`}`, {
  timeout: 200000,
});
await p.waitForFunction('window.__ready', null, { timeout: 600000, polling: 500 });
told('ready');
await p.evaluate(`(${part('inject')})()`);
await p.evaluate(`(${bots})()`);
const FRONT = 'front = { x: -41.2, y: p.y, z: -156.6 }',
  [sx, sz] = STAND.split(',').map(Number),
  play = String(bot.bots);
if (STAND && !play.includes(FRONT)) throw Error('--stand: bot.mjs has changed');
await p.evaluate(`(${soft(STAND ? play.replace(FRONT, `front = { x: ${sx}, y: p.y, z: ${sz} }`) : play)})()`);
if (has('--under')) {
  const file = path.resolve(import.meta.dirname, '../../src/game/sangar/missions/01_night/bot_river.mjs'),
    way = fs.readFileSync(file, 'utf8').match(/^const WAY = \[[\s\S]*?^\];/m)?.[0] ?? '',
    { under } = await import(pathToFileURL(file).href);
  await p.evaluate(`{ ${way} (${soft(String(under))})(); }`);
}
await p.evaluate(stage, { JAN, UNTIL, BEAT: has('--beat'), LANE: opt('--lane', '') });
await p.evaluate(`(${soft(part('autopilot'))})()`);
if (has('--title')) await p.click('[data-id=sangar]');
const log = [],
  save = async () =>
    fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify({ id, every: EVERY / 60, frames: log, errors, ...(await p.evaluate(() => __watch.end())) }));
let was = '';
for (let i = 0; i * EVERY < SECS * 60; i++) {
  const pic = (i * EVERY) / 60 >= FROM,
    s = await p.evaluate(([n, pic]) => __watch.on(n, pic), [EVERY, pic]),
    name = String(i).padStart(5, '0') + '.jpg';
  log.push({ i, ...s });
  if (pic) {
    await p.screenshot({ path: path.join(OUT, 'f', name), type: 'jpeg', quality: 82 });
    if (JAN) fs.writeFileSync(path.join(OUT, 'j', name), Buffer.from(await p.evaluate(() => __watch.near()), 'base64'));
  }
  const k = [s.step, s.goal, s.scene, s.lost, s.tele, s.err].join(' · ');
  if (k !== was) told(`${s.t} s`, (was = k), JSON.stringify(s.at));
  if (i % 100 === 0) await save();
  if (s.over && (s.over === 'until' || s.t - log.find((q) => q.over === 'pass').t > 48) /* the title and the first pictures of the next mission */) break;
}
await save();
told('end', errors.length, 'notes in the console');
for (const e of new Set(errors)) console.log('  ', e);
await b.close();
process.exit(0);
