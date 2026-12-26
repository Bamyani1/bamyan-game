// Faces in the running game, line by line, with a clock of our own: node tools/characters/moods/lamp.mjs <outdir> [mission:step] [most lines] [pictures a line] (needs the dev server, URL_BASE names it).
// Every picture is taken twice at the same moment, `new` with the feelings and `old` with the everyday face. TEXT=1 leaves the words in the picture.
// Default is the talk in the tea house of mission two, where this script itself says who feels what; other missions call mood() themselves.
import { mkdirSync } from 'fs';
import { launch } from '../../qa/browser.mjs';
const [, , out = 'refs/lamp', where = 's02_latif:0', most = 12, stills = 1] = process.argv,
  [id, at] = where.split(':');
/** key of the line: who feels what, how much */
const LAMP = {
  came: [['kaka', 'grief', 0.6]],
  took: [['latif', 'grief', 1]],
  where: [['latif', 'cold_anger', 0.6]],
  tonight: [
    ['jan', 'ask', 0.5],
    ['latif', 'closed', 1],
  ],
  teapot: [
    ['kaka', 'complain', 0.7],
    ['jan', 'finally', 0.4],
  ],
};
mkdirSync(out, { recursive: true });
process.env.LONG ??= '15';
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.routeWebSocket(/.*/, () => {});
  await p.addInitScript(
    ([lamp, words]) => {
      let now = 0,
        q = [],
        id = 0;
      const real = performance.now.bind(performance),
        raf = window.requestAnimationFrame.bind(window),
        text = (t) => (typeof t === 'string' ? t : t?.[0]) ?? '',
        L = (window.__lines = []);
      window.__take = () => window.__own || ((now = real()), (window.__own = true));
      window.__own = false;
      performance.now = () => (window.__own ? now : real());
      window.requestAnimationFrame = (f) => (window.__own ? (q.push(f), ++id) : raf((t) => (window.__own ? q.push(f) : f(t))));
      /** the game `ms` further, drawn or not */
      window.__tick = (draw, ms = 1000 / 30) => {
        const e = __game.engine,
          r = (window.__render ??= e.render.bind(e));
        e.render = draw ? r : () => {};
        now += ms;
        const l = q;
        q = [];
        for (const f of l) f(now);
      };
      /* once the game is loaded the clock is ours */
      let ours = null; /* the screen texts are made anew while the game loads */
      setInterval(() => {
        const g = window.__game;
        if (!g?.ui?.say || !g.missions || g.ui.say === ours) return;
        const key = {},
          say = g.ui.say.bind(g.ui),
          walk = (o, d = 0) => {
            for (const [k, v] of Object.entries(o ?? {}))
              if (Array.isArray(v) && typeof v[1] === 'string') key[v[1]] ??= k;
              else if (v && typeof v === 'object' && d < 3) walk(v, d + 1);
          };
        void import('/src/actors/moods.ts').then((m) => (window.__moods = m));
        void import('/src/actors/face.ts').then((m) => (window.__face = m));
        if (words) void import(words).then(walk);
        g.ui.say = ours = (who, t, ...r) => {
          if (window.__ready) window.__take();
          const k = key[text(t)];
          L.push({ who: text(who), text: text(t), key: k });
          for (const [n, what, power] of (words && lamp[k]) || []) {
            const m = n === 'jan' ? g.player : g.npcs.list.find((o) => text(o.name).toLowerCase().includes(n));
            if (m) window.__moods.mood(m, what, power);
            else console.log('nobody called', n);
          }
          return say(who, t, ...r);
        };
      }, 50);
    },
    [LAMP, id === 's02_latif' ? '/src/game/sangar/missions/02_latif/words.ts' : ''],
  );
  const t0 = Date.now();
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&mission=${id}&step=${at}&quality=${process.env.Q ?? 'medium'}`, { timeout: 120000 });
  await p.waitForFunction('window.__ready && window.__moods', null, { timeout: 600000 });
  console.log('ready after', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(() => (__take(), 0));
  if (!process.env.TEXT) await p.addStyleTag({ content: '[class*="b-"], [class*="b-"] * { visibility: hidden !important }' });
  const run = (n) =>
      p.evaluate(async (n) => {
        for (let k = 0; k < n; k++) {
          __tick(false);
          await new Promise((r) => setTimeout(r));
        }
        return __lines.length;
      }, n),
    shot = (name) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88, timeout: 180000 });
  let seen = 0;
  const about = () => p.evaluate(() => `${__game.time.toFixed(1)} s, step ${__game.missions?.run?.step?.id ?? '?'}, own words ${__lines.length}`);
  for (let i = 0; i < 600 && seen < +most; i++) {
    if ((await p.evaluate(() => __lines.length)) === seen) {
      if (i % 40 === 0) console.log('waiting:', await about());
      await run(10);
      continue;
    }
    const l = await p.evaluate((n) => __lines[n], seen++),
      name = `${String(seen).padStart(2, '0')}_${l.key ?? 'line'}`;
    console.log(seen, l.key ?? '', l.who, '|', l.text);
    for (let k = 0; k < +stills; k++) {
      await run(+stills > 1 ? 16 : 36);
      await p.evaluate(() => (__tick(true), 0));
      await shot(`${name}_${k}_new`);
      await p.evaluate(() => {
        const f = __face.feeling,
          was = f.of;
        f.of = null;
        __tick(false, 0.01);
        __tick(true, 0.01);
        f.of = was;
      });
      await shot(`${name}_${k}_old`);
    }
  }
} finally {
  await b.close();
}
