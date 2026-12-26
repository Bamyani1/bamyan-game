// Films one moment of a mission through the player's own camera, with real keys and a real mouse, the clock moved by hand: a slow computer shows the same film.
// node tools/qa/moment.mjs <file with the moments> <name of one> [--fps 12] [--size 960x540] [--out out/name] [--skip 0: seconds that are played but not filmed]   needs a running game: URL_BASE, else port 5199
// The file exports  moments = { name: { query: 'qa&god&mission=s01_night&step=3', secs: 20, set(g) {..}, play(g, s, hands) {..}, note(g) {..} } }
//   play runs before every step of 1/60 s:  hands.keys('KeyW')  hands.tap('KeyE')  hands.mouse(dx, dy)  hands.turn(yaw, pitch) turns the view as a hand on the mouse would
//   note's answer is written to log.json for every step, to be measured
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { clock } from './clock.mjs';
process.env.LONG ??= '38';
const { launch } = await import('./browser.mjs'),
  av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av[av.indexOf(k) + 1] : d),
  { moments } = await import(pathToFileURL(path.resolve(av[0])).href),
  M = moments[av[1]],
  OUT = path.resolve(opt('--out', 'out/' + av[1])),
  [width, height] = opt('--size', '960x540').split('x').map(Number),
  EVERY = Math.round(60 / +opt('--fps', 12)),
  SKIP = +opt('--skip', 0);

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
function stage() {
  const g = window.__game,
    I = g.input,
    e = g.engine,
    draw = e.render.bind(e),
    held = new Set(),
    taps = new Map();
  let late = 0,
    on = false,
    s = 0;
  e.dynamic = false;
  e.render = (dt) => {
    late += dt;
    if (!on) return;
    draw(late);
    draw(0);
    late = 0;
  };
  const hands = {
    keys(l) {
      const want = l.split(' ').filter(Boolean);
      for (const k of [...held]) if (!want.includes(k)) (held.delete(k), I.sim(k, false));
      for (const k of want) if (!held.has(k)) (held.add(k), I.sim(k, true));
    },
    tap(k, secs = 0.1) {
      if (taps.has(k)) return;
      I.sim(k, true);
      taps.set(k, s + secs);
    },
    mouse(dx, dy = 0) {
      I.mouse.dx += dx;
      I.mouse.dy += dy;
    },
    turn(yaw, pitch) {
      const c = g.player.camera,
        d = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)),
        move = (x) => Math.max(-22, Math.min(22, x / 0.0021 / 9));
      hands.mouse(-move(d(yaw, c.yaw)), pitch === undefined ? 0 : -move(d(pitch, c.pitch)));
    },
  };
  window.__moment = {
    s: () => s,
    async run(n, pic, play, note) {
      const notes = [];
      for (let i = 0; i < n; i++) {
        on = pic && i === n - 1;
        for (const [k, t] of taps) if (s >= t) (taps.delete(k), I.sim(k, false));
        play?.(g, s, hands);
        await __clock.step();
        s += 1 / 60;
        if (note) notes.push([+s.toFixed(3), note(g)]);
      }
      on = false;
      return notes;
    },
  };
}
const b = await launch(),
  p = await b.newPage({ viewport: { width, height } }),
  errors = [],
  t0 = Date.now(),
  told = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(5), ...a);
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
await p.routeWebSocket(/.*/, () => {});
await p.addInitScript(clock);
await p.addInitScript(early);
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${M.query}`, { timeout: 200000 });
await p.waitForFunction('window.__ready', null, { timeout: 600000, polling: 500 });
told('ready');
await p.evaluate(stage);
const method = (f) => (f ? `(({ ${String(f)} }).${f.name})` : 'null');
await p.evaluate(`window.__play = ${method(M.play)}; window.__note = ${method(M.note)}; ${method(M.set)}?.(__game)`);
if (M.wait)
  await p.evaluate(
    `(async () => { const w = ${method(M.wait)}; for (let i = 0; i < 3600 && !w(__game); i++) { await __clock.step(); await new Promise((r) => __clock.real.st(r, i % 30 ? 0 : 20)); } })()`,
  );
const log = [];
for (let i = 0, k = 0; i * EVERY < M.secs * 60; i++) {
  const pic = (i * EVERY) / 60 >= SKIP;
  log.push(...(await p.evaluate(([n, pic]) => __moment.run(n, pic, __play, __note), [EVERY, pic])));
  if (pic) await p.screenshot({ path: path.join(OUT, String(k++).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 86, timeout: 90000 });
}
fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify({ log, errors }));
told('end');
for (const e of new Set(errors)) console.log('  ', e);
await b.close();
process.exit(0);
