// Papers and the forger's table (src/game/sangar/pieces/papers.ts, forge.ts) in the real game, at the tea house. BLIND=1 LONG=20 node tools/qa/papers.mjs <outdir> [first step 0-4]
// Plays them with real keys: wrong slips are refused for the right reason, the hidden words are found, wrong parts of an order are named and only they are made again. NOPICS=1 without pictures, FA=1 with Dari, PAD=1 shows the buttons of a controller.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const [, , out = 'work/papers', first = '0'] = process.argv;
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now(),
  log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4), ...a);
const srv = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  logLevel: 'error',
  server: { port: 5480 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', (e) => {
    bad++;
    log('PAGEERROR', (e.stack ?? e.message).slice(0, 500));
  });
  p.on('console', (m) => {
    if (m.type() === 'error') {
      bad++;
      log('ERROR', m.text().slice(0, 300));
    }
  });
  if (process.env.FA) await p.addInitScript(() => localStorage.setItem('bamyan.settings', JSON.stringify({ dari: true, dariWas: false })));
  await p.goto(`${srv.resolvedUrls.local[0]}?qa&quality=high`, { timeout: 90000 });
  await p.waitForFunction('window.__ready', null, { timeout: 500000 });
  log('ready');
  await p.evaluate(async (i) => {
    await (await import('/tools/qa/papers_page.js')).setup();
    T.start(i);
  }, +first);
  const ev = (f, a) => p.evaluate(f, a),
    nap = (s) => p.waitForTimeout(s * 1000),
    ok = (n, v, d) => {
      if (!v) bad++;
      log(v ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? ''));
    },
    tap = (k) => ev((q) => T.tap(q), k);
  const pic = async (n) => {
    if (process.env.NOPICS) return;
    if (process.env.PAD)
      await ev(() => {
        T.g.input.usingPad = true;
      });
    /* new things show a few draws later */ await ev(async () => {
      const was = T.g.paused;
      T.g.paused = true;
      for (let i = 0; i < 7; i++) {
        await window.__look?.();
        if (i && !T.g.engine.gate.busy) break;
      }
      await window.__look?.();
      T.g.paused = was;
    });
    await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90, timeout: 180000 }).catch((e) => log('no picture', n, e.message.slice(0, 60)));
  };
  const until = async (n, f, s = 60, a) => {
      for (const e = Date.now() + s * 1000; Date.now() < e; await nap(0.15)) if (await ev(f, a)) return true;
      ok(n, false, await ev(() => [T.stage, T.said.at(-1)]));
      throw new Error('stuck: ' + n);
    },
    stage = (s) => until('stage ' + s, (q) => T.stage === q, 90, s);

  if (+first < 1) {
    await stage('slips');
    await until('the prompt at the nail', () => T.g.interact.current?.id.startsWith('papers-'));
    await nap(6);
    await pic('nail');
    for (const [i, want] of [
      [0, 'day'],
      [0, 'way'],
      [1, null],
    ].entries()) {
      await until('the nail', () => T.stage === 'slips' && T.g.interact.current?.id.startsWith('papers-'));
      await tap('KeyE');
      await until('the papers are open', () => T.papers.state);
      await nap(0.5);
      if (!i) {
        await tap('KeyX');
        await until('left them', () => !T.papers.busy);
        ok('leaving them takes none', await ev(() => !T.papers.mine.length));
        await tap('KeyE');
        await until('open again', () => T.papers.state);
        await nap(0.6);
        await pic('choose');
      }
      for (let k = await ev(() => T.papers.state.at); k < want[0]; k++) await tap('KeyD');
      await tap('KeyE');
      await stage('carry');
      ok('one paper in his hand', await ev(() => T.papers.mine.length === 1), await ev(() => T.papers.mine.map((q) => q.id)));
      if (i === 2) {
        await tap('KeyH');
        await until('his own paper is open', () => T.papers.busy);
        await nap(0.5);
        await pic('own');
        await tap('KeyE');
        await until('put away', () => !T.papers.busy);
      }
      await ev(() => {
        T.next = 'show';
      });
      await until('the paper is before the guard', () => document.querySelector('.pp-one'), 40);
      await nap(0.8);
      await pic('guard' + i);
      await until('he has decided', (n) => T.shows.length > n, 60, i);
      const s = await ev(() => T.shows.at(-1));
      ok(want[1] ? 'refused for ' + want[1] : 'the right slip passes', want[1] ? !s[1] && s[2] === want[1] : s[1], s);
      if (i < 2) ok('he can walk again', await ev(() => T.g.player.state === 'foot'));
    }
  }
  for (const [n, name] of ['wire', 'loads'].entries())
    if (+first <= n + 1) {
      await stage(name);
      const was = await ev(() => [T.g.player.position.x, T.g.player.position.z]);
      for (let n = 0; n < 30; n++) {
        const to = await ev(() => {
          const s = T.papers.text?.state;
          return s?.on ? s.words.findIndex((w) => !w.fa && w.bad >= 0 && !w.got) : -1;
        });
        if (to < 0) break;
        await ev((i) => T.to(() => ({ at: T.papers.text.state.at, p: T.papers.text.state.words.map((w) => w.r) }), i), to);
        await tap('KeyE');
        await nap(0.2);
      }
      await pic(name);
      ok('he stood still', await ev(([x, z]) => Math.hypot(T.g.player.position.x - x, T.g.player.position.z - z) < 0.3, was));
      const l = await ev(() => [...document.querySelectorAll('.slots')].map((q) => [...q.querySelectorAll('b')].map((c) => c.textContent).join('')));
      ok('hidden word of ' + name, l[0] === { wire: 'WIRE', loads: 'LAST' }[name] && (l.length < 2 || l[1] === { wire: 'سیم', loads: 'آخر' }[name]), l);
      await until(name + ' is over', (q) => T.done.includes(q), 30, name);
    }
  if (+first < 4) {
    await stage('table');
    await nap(5);
    await pic('table');
    await ev(() => {
      T.next = 'forge';
    });
    await stage('forge');
    /* first try: seal and reason wrong. Then only these two are asked for again. */ const asked = [];
    let tries = {};
    for (let last = ''; ;) {
      const s = await ev(() => (T.done.includes('forge') ? null : T.forge.state));
      if (!s) break;
      if (!s.part) {
        last = '';
        await nap(0.15);
        continue;
      }
      if (s.part === last) {
        await nap(0.1);
        continue;
      }
      last = s.part;
      asked.push(s.part);
      await nap(0.5);
      if (s.part === 'stamp') {
        await pic('stamp' + asked.length);
        await tap('KeyE');
        await nap(1.1);
        await pic('sealed' + asked.length);
        continue;
      }
      const n = (tries[s.part] = (tries[s.part] ?? 0) + 1),
        wrong = n === 1 && ['seal', 'reason'].includes(s.part),
        to = wrong ? (s.good + 2) % s.n : s.good,
        go = (i) =>
          ev(
            (q) =>
              T.to(() => {
                const z = T.forge.state;
                return { at: z.at, p: z.rects };
              }, q),
            i,
          );
      if (s.part === 'seal')
        for (let i = 0; i < s.n; i++) {
          await go(i);
          await tap('KeyE');
          await nap(0.2);
          if (i === 1) await pic('press');
        }
      ok(`goes to choice ${to} of ${s.part}`, await go(to));
      await pic(s.part + n);
      await tap('KeyE');
      await until('taken', (q) => T.forge.state.part !== q, 20, s.part);
    }
    ok('only the wrong parts come again', asked.join(' ') === 'paper seal number words reason stamp seal stamp reason stamp', asked);
    const r = await ev(() => T.result);
    ok('two mistakes, then right', r.misses === 2 && r.paper.number === 213 && r.paper.reason === null && r.paper.color === 'yellow', r);
  }
  if (+first < 4) {
    await stage('post');
    await until('the officer reads', () => document.querySelector('.pp-one'), 60);
    await nap(3);
    await pic('officer');
    await stage('end');
    const s = await ev(() => T.shows.at(-1));
    ok('the officer believes the order and keeps it', s[1] && s[3] === 0, s);
  }
  const left = await ev(async () => {
    T.g.missions.run.stop();
    T.g.missions.run.clean();
    await new Promise((f) => setTimeout(f, 300));
    return { over: !!document.querySelector('.xb,.pp-one'), state: T.g.player.state, use: T.g.input.use, ask: T.g.interact.current?.id ?? '' };
  });
  ok('nothing is left when the mission ends', !left.over && left.state === 'foot' && !left.use && !left.ask.startsWith('papers'), left);
} catch (e) {
  bad++;
  log('STOPPED', e.message);
} finally {
  await b.close();
  await srv.close();
}
log(bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
