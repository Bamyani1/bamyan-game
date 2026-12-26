// Back in play after a loss: seconds of game time from mission:fail to the picture and to control, at every checkpoint of a mission of Sangar.
// Usage: BLIND=1 DARK=1 FAST=4 node tools/qa/again.mjs s03_bread     on GitHub: npm run cloud -- <branch> again:s03_bread
// A step that opens with a scene gives control only after it: there only the picture counts. Real computers are slower or faster at loading; this counts the rules, not his computer.
//        npm run cloud -- --mac <branch> "again.mjs s01_night --pics out 4"   he dies at step 4: the whole screen 0.5, 1.5, 2.5, 3 and 5 s later
import { launch } from './browser.mjs';
const MOST = 3.05,
  [, , id] = process.argv,
  b = await launch(),
  p = await b.newPage({ viewport: { width: 800, height: 500 } }),
  bad = [];
await p.routeWebSocket(/.*/, () => {});
const errs = [];
p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 300)));
p.on('pageerror', (e) => errs.push(String(e.stack).slice(0, 300)));
await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&mission=${id}&step=0`, { timeout: 60000 });
await p.waitForFunction('window.__ready', null, { timeout: 300000 });
const at = process.argv.indexOf('--pics');
if (at > 0) {
  const [dir, step] = process.argv.slice(at + 1);
  await p.setViewportSize({ width: 1600, height: 900 });
  for (const t of [0.5, 1.5, 2.5, 3, 5]) {
    const said = await p.evaluate(
      async ([id, i, t]) => {
        const g = __game,
          M = g.missions,
          F = document.querySelector('.b-fade'),
          frame = () => new Promise((r) => requestAnimationFrame(r)),
          old = M.run;
        M.start(id, i);
        while (M.run === old || M.run.over || M.run.dark || +F.style.opacity) await frame();
        const s0 = g.time;
        while (g.time - s0 < 2.5) await frame();
        const t0 = g.time;
        if (t === 5) M.run.fail(['You went too far away.', ''], ['Stay close to the wall.', '']);
        else g.player.damage(9999);
        while (g.time - t0 < t) await frame();
        g.paused = true;
        return `${(g.time - t0).toFixed(2)} s, black ${getComputedStyle(F).opacity}, ${g.player.state}`;
      },
      [id, +step, t],
    );
    await p.screenshot({ path: `${dir}/loss_${t}.png` });
    await p.evaluate(() => (__game.paused = false));
    console.log(t, said);
  }
  await b.close();
  process.exit(0);
}
const steps = await p.evaluate(
  async (id) => (await import('/src/game/sangar/index.ts')).SANGAR.find((m) => m.id === id).steps.flatMap((s, i) => (s.back || !i ? [[i, s.id]] : [])),
  id,
);
for (const [i, name] of steps) {
  const r = await p
    .evaluate(
      async ([id, i]) => {
        const g = __game,
          M = g.missions,
          F = document.querySelector('.b-fade'),
          frame = () => new Promise((r) => requestAnimationFrame(r)),
          black = () => +F.style.opacity > 0,
          fast = window.__speed,
          speed = (n) => fast && (window.__speed = n),
          old = M.run,
          w0 = performance.now();
        M.start(id, i);
        while ((M.run === old || M.run.over || M.run.dark || black()) && performance.now() - w0 < 90000) await frame();
        if (M.run === old || M.run.over || M.run.dark) return { bad: 'did not begin' };
        const s0 = g.time;
        while (g.time - s0 < 1.5) await frame();
        /* what loads by the real clock must not look slower than it is */ speed(1);
        const R = M.run,
          t0 = g.time,
          now = () => +(g.time - t0).toFixed(2),
          n = R.tries;
        let put = 0,
          pic = 0,
          ctl = 0;
        R.fail(['This is a test of the way back.', ''], ['A tip.', '']);
        const w1 = performance.now();
        while (performance.now() - w1 < 40000 && !(pic && (ctl || now() > pic + 0.7))) {
          await frame();
          if (M.run === R) continue;
          if (!pic && !M.run.dark && !black()) {
            put = now();
            pic = +(put + 0.35).toFixed(2);
          }
          if (pic && now() >= pic && !['scripted', 'dead'].includes(g.player.state)) ctl ||= now();
        }
        speed(fast);
        return { step: M.run.mission.steps[M.run.check].id, pic, ctl, over: M.run.over, more: M.run.tries - n };
      },
      [id, i],
    )
    .catch((e) => ({ bad: String(e).slice(0, 200) }));
  const ok = !r.bad && !r.over && r.pic > 0 && r.pic <= MOST && !errs.length;
  if (!ok) bad.push(name);
  console.log(
    ok ? 'PASS' : 'FAIL',
    id,
    name,
    r.bad ?? `picture ${r.pic} s, control ${r.ctl ? r.ctl + ' s' : 'after its scene'}${r.over ? ', lost again at once' : ''}`,
    errs.splice(0).join(' | '),
  );
}
console.log(bad.length ? 'FAILED: ' + bad.join(', ') : 'ALL PASS');
await b.close();
