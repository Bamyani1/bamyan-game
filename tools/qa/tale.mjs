// Films a mission from one of its steps to a later one as its own robot plays it, no scene skipped, the clock moved by hand: every line with the face of whoever says it.
// node tools/qa/tale.mjs s01_night [--from 0] [--to 3] [--every 1: seconds between two pictures] [--most 400: seconds] [--size 960x540] [--hz 60: pictures a second the game runs at] [--bent: every scene finds him crouching] [--out out/tale]   needs a running game: URL_BASE, else port 5199
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { clock } from './clock.mjs';
process.env.LONG ??= '38';
const { launch } = await import('./browser.mjs'),
  av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  id = av[0],
  [from, to, every, most] = [+opt('--from', 0), +opt('--to', 99), +opt('--every', 1), +opt('--most', 400)],
  hz = +opt('--hz', 60),
  [width, height] = opt('--size', '960x540').split('x').map(Number),
  OUT = path.resolve(opt('--out', 'out/tale')),
  here = import.meta.dirname,
  robot = fs.readFileSync(path.join(here, 'missions.mjs'), 'utf8'),
  cut = (n) => robot.match(new RegExp(`^(?:async )?function ${n}\\(\\) \\{[\\s\\S]*?^\\}`, 'm'))[0],
  home = fs
    .readdirSync(path.join(here, '../../src/game'), { recursive: true })
    .map(String)
    .find((f) => f.endsWith(`${id.replace(/^s/, '')}/bot.mjs`)),
  { bots } = await import(pathToFileURL(path.join(here, '../../src/game', home)).href),
  { bots: all } = await import('./chapter2.mjs');
function early() {
  let ready = false;
  Object.defineProperty(window, '__ready', { get: () => ready, set: (v) => ((ready = v), v && void window.__clock.take()) });
}
function stage(bent) {
  const g = window.__game,
    e = g.engine,
    draw = e.render.bind(e);
  let late = 0,
    on = false;
  e.dynamic = false;
  e.render = (dt) => {
    late += dt;
    if (!on) return;
    draw(late);
    draw(0);
    late = 0;
  };
  const said = (window.__said = []),
    scene = Object.getPrototypeOf(g.missions.run)?.scene;
  if (bent)
    Object.getPrototypeOf(g.missions.run).scene = function (...a) {
      const P = g.player;
      if (P.state === 'foot' && !P.pose) P.crouching = true;
      return scene.apply(this, a);
    };
  /* where his head is in the picture, -1..1, and how high over his feet */ const head = () => {
    const h = g.player.rig?.bone('Head', g.player.position.clone());
    if (!h) return null;
    const up = h.y - g.player.position.y,
      q = h.project(e.camera ?? g.camera);
    return [q.x, q.y, up].map((v) => +v.toFixed(2)).concat(q.z < 1 ? 1 : 0);
  };
  let offered = 0;
  /* whoever has a hand's turn before him for three seconds does it, if the robot doesn't know it */ const hand = () => {
    const on = g.interact.current && !__bot.scene() && g.player.state === 'foot';
    const offered0 = offered;
    offered = on ? offered + 1 : 0;
    if (offered === 180) g.input.sim('KeyE', true);
    /* only his own press: the robot may be holding the key */ if (offered === 184 || (!on && offered0 >= 180 && offered0 < 184)) g.input.sim('KeyE', false);
    if (offered > 240) offered = 0;
  };
  window.__run = async (n, hz) => {
    for (let i = 0; i < n; i++) {
      on = i === n - 1;
      await __clock.step(null, null, 1000 / hz);
      hand();
      const l = g.ui.talk.q[0];
      if (l?.t > 0 && said.at(-1)?.text !== l.text) said.push({ at: +g.time.toFixed(1), step: __bot.step(), who: l.who, text: l.text });
    }
    on = false;
    return {
      step: __bot.step(),
      n: g.missions.run?.step ?? -1,
      obj: __bot.obj(),
      scene: !!__bot.scene(),
      line: g.ui.talk.q[0]?.text ?? '',
      head: head(),
      at: g.player.position.toArray().map((x) => +x.toFixed(1)),
      state: g.player.state,
      err: __bot.auto?.err,
    };
  };
}
const b = await launch(),
  p = await b.newPage({ viewport: { width, height } }),
  errors = [],
  t0 = Date.now(),
  told = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(5), ...a);
p.on('pageerror', (e) => errors.push(e.stack ?? e.message));
p.on('console', (m) => (m.type() === 'error' || /^(clean-up|\[mission )/.test(m.text())) && errors.push(m.text().slice(0, 500)));
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(clock);
await p.addInitScript(early);
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&mission=${id}&step=${from}`, { timeout: 200000 });
await p.waitForFunction('window.__ready', null, { timeout: 600000, polling: 500 });
told('ready');
await p.evaluate(`(${cut('inject')})()`);
await p.evaluate(stage, av.includes('--bent'));
for (const f of [all, bots]) if (f) await p.evaluate(`(${f})()`);
/* it waits for pictures of its own */ await p.evaluate(`void (${cut('autopilot')})().catch((e) => (window.__late = String(e)))`);
let last = '',
  still = 0;
const log = [];
for (let i = 0; i * every < most; i++) {
  const s = await p.evaluate(([n, hz]) => __run(n, hz), [Math.round(every * hz), hz]);
  const k = `${s.step} | ${s.obj}`;
  if (k !== last) told(i, (last = k), JSON.stringify(s.at), s.state);
  log.push({ i, ...s });
  await p.screenshot({ path: path.join(OUT, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 82, timeout: 90000 });
  if (s.err) errors.push(s.err);
  still = s.n < 0 || s.step === 'free' ? still + 1 : 0;
  if (s.n > to || still > 3) break;
}
const said = await p.evaluate(() => __said);
fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify({ log, said, errors }));
for (const l of said) console.log(`  ${l.at} ${l.step} ${l.who}: ${l.text}`);
told('end', await p.evaluate(() => window.__late ?? ''));
for (const e of new Set(errors)) console.log('  ', e);
await b.close();
process.exit(0);
