// The light of the sky must be made anew when the hour changes; without it everything in shadow turns black, and the bots don't notice. A normal start, because pages with &cam= leave the gate off. Usage: node tools/qa/light.mjs
import { launch } from './browser.mjs';
const b = await launch();
let bad = 0;
const ok = (v, t) => {
  console.log(v ? 'PASS' : 'FAIL', t);
  if (!v) bad++;
};
try {
  const p = await b.newPage({ viewport: { width: 480, height: 270 } });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?qa&t=10&off=audio,missions`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  ok(await p.evaluate(() => __game.engine.gate.on), 'the gate for new things is on, as in the real game');
  await p.evaluate(() => {
    const s = __game.sky,
      P = s.pmrem,
      f = P.fromScene;
    window.__sky = { made: 0, drawn: 0 };
    P.fromScene = function (...a) {
      __sky.made++;
      return f.apply(this, a);
    };
    s.envScene.traverse((o) => {
      if (o.isMesh) {
        const was = o.onBeforeRender;
        o.onBeforeRender = function (...a) {
          __sky.drawn++;
          return was.apply(this, a);
        };
      }
    });
  });
  for (const h of [17, 10]) {
    await p.evaluate((h) => {
      __sky.made = __sky.drawn = 0;
      __game.sky.set(h);
    }, h);
    await p.waitForFunction(() => __sky.made > 0, null, { timeout: 60000 }).catch(() => {});
    const n = await p.evaluate(() => ({ ...__sky }));
    ok(n.made > 0 && n.drawn >= 6 * n.made, `${h} o'clock: light map made ${n.made} times, sky drawn into it ${n.drawn} times (6 sides each)`);
  }
} finally {
  await b.close();
}
console.log(bad ? 'FAILED: light of the sky' : 'ALL PASS');
process.exit(bad ? 1 : 0);
