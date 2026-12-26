// Faces in the running game, line by line, with a clock of our own: node tools/characters/moods/lamp.mjs <outdir> [new|old] [mission:step] [most lines] [pictures a line, without any text] (needs the dev server, URL_BASE names it).
// Default is the talk in the tea house of mission two, where this script itself says who feels what; other missions call mood() themselves. `old`: the same without any feeling.
import { mkdirSync } from 'fs';
import { launch } from '../../qa/browser.mjs';
const [, , out = 'refs/lamp', how = 'new', where = 's02_latif:0', most = 12, stills = 0] = process.argv,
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
  await p.addInitScript(() => {
    let now = 1000,
      q = [],
      id = 0;
    const real = performance.now.bind(performance),
      raf = window.requestAnimationFrame.bind(window);
    window.__own = false;
    performance.now = () => (window.__own ? now : real());
    window.requestAnimationFrame = (f) => (window.__own ? (q.push(f), ++id) : raf((t) => (window.__own ? q.push(f) : f(t))));
    /** one picture of the game further, drawn or not */
    window.__tick = (draw) => {
      const e = __game.engine,
        r = (window.__render ??= e.render.bind(e));
      e.render = draw ? r : () => {};
      now += 1000 / 30;
      const l = q;
      q = [];
      for (const f of l) f(now);
    };
    window.__take = () => ((now = real()), (window.__own = true));
  });
  const t0 = Date.now();
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&mission=${id}&step=${at}&quality=${process.env.Q ?? 'medium'}`, { timeout: 120000 });
  await p.waitForFunction('window.__ready', null, { timeout: 600000 });
  console.log('ready after', Math.round((Date.now() - t0) / 1000), 's');
  await p.evaluate(
    async ([old, lamp, id]) => {
      const { feeling } = await import('/src/actors/face.ts'),
        { mood } = await import('/src/actors/moods.ts'),
        g = __game;
      if (old) Object.defineProperty(feeling, 'of', { get: () => null, set() {} });
      const words = id === 's02_latif' ? await import('/src/game/sangar/missions/02_latif/words.ts') : {};
      const text = (q) => (typeof q === 'string' ? q : q?.[0]),
        key = {};
      const walk = (o, d = 0) => {
        for (const [k, v] of Object.entries(o ?? {}))
          if (Array.isArray(v) && typeof v[1] === 'string') key[v[1]] ??= k;
          else if (v && typeof v === 'object' && d < 3) walk(v, d + 1);
      };
      walk(words);
      const L = (window.__lines = []),
        say = g.ui.say.bind(g.ui);
      g.ui.say = (who, t, ...r) => {
        const k = key[text(t)];
        L.push({ who: text(who), text: text(t), key: k });
        for (const [n, what, power] of lamp[k] ?? []) {
          const m = n === 'jan' ? g.player : g.npcs.list.find((q) => (q.name?.[0] ?? q.name ?? '').toLowerCase().includes(n));
          if (m) mood(m, what, power);
          else console.log('nobody called', n);
        }
        return say(who, t, ...r);
      };
      __take();
    },
    [how === 'old', LAMP, id],
  );
  if (+stills)
    await p.addStyleTag({
      content: 'body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important } [class*="b-"] { visibility: hidden !important }',
    });
  let seen = 0;
  for (let i = 0; i < 400 && seen < +most; i++) {
    const n = await p.evaluate(async (seen) => {
      for (let k = 0; k < 15; k++) {
        __tick(false);
        await new Promise((r) => setTimeout(r));
        if (__lines.length > seen) return __lines.length;
      }
      return seen;
    }, seen);
    if (n === seen) continue;
    seen = n;
    const l = await p.evaluate(() => __lines.at(-1)),
      n0 = +stills || 1;
    for (let k = 0; k < n0; k++) {
      await p.evaluate(
        async (n) => {
          for (let k = 0; k < n; k++) {
            __tick(false);
            await new Promise((r) => setTimeout(r));
          }
          __tick(true);
        },
        +stills ? 15 : 36,
      );
      await p.screenshot({
        path: `${out}/${String(seen).padStart(2, '0')}_${l.key ?? 'line'}_${how}${+stills ? '_' + k : ''}.jpg`,
        type: 'jpeg',
        quality: 88,
        timeout: 180000,
      });
    }
    console.log(seen, l.key ?? '', l.who, '|', l.text);
  }
} finally {
  await b.close();
}
