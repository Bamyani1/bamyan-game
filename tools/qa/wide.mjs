// Wide pictures and film of the bare game, without words or map on it, the clock moved by hand: 24 pictures a second however slow the computer is.
// node tools/qa/wide.mjs still|film <name> <name> ... [--size 1600x900] [--out out]   needs a running game: URL_BASE, else port 5199
// On GitHub: npm run cloud -- --mac <branch> "wide.mjs film cliff valley"
import fs from 'fs';
import { clock } from './clock.mjs';
const { launch } = await import('./browser.mjs'),
  av = process.argv.slice(2),
  opt = (k, d) => (av.includes(k) ? av.splice(av.indexOf(k), 2)[1] : d),
  OUT = opt('--out', 'out'),
  [width, height] = opt('--size', '1600x900').split('x').map(Number),
  [how, ...names] = av;

/** In the page. A view is x, height above the ground, z, the same of what it looks at, and the angle of the lens. */
function stage() {
  const g = __game,
    P = g.player,
    draw = g.engine.render.bind(g.engine),
    sky = g.sky.update.bind(g.sky),
    rest = (ms) => new Promise((f) => __clock.real.st(f, ms));
  let view = null,
    dark = false,
    wolf = null;
  g.engine.dynamic = false;
  g.sky.update = (dt) => (wolf?.update(dt), sky(dt));
  g.engine.render = (dt) => {
    if (dark) return;
    if (view) {
      const [x, y, z, a, b, c, f] = view,
        w = g.world;
      g.camera.position.set(x, w.heightAt(x, z) + y, z);
      g.camera.fov = f;
      g.camera.updateProjectionMatrix();
      g.camera.lookAt(a, w.heightAt(a, c) + b, c);
      g.camera.updateMatrixWorld();
      window.__cam?.splice(0, 6, x, y, z, a, b, c);
    }
    draw(dt);
  };
  /** lets the game go on, one picture in twenty is drawn so that the land near the view gets loaded */
  const steps = async (secs) => {
    for (let i = 0; i < secs * 60; i++) {
      dark = i % 20 > 0;
      await __clock.step();
      if (i % 20 === 0) await rest(30);
    }
    for (let i = 0; i < 300 && window.__valley?.busy; i++) (await __clock.step(), await rest(40));
    dark = false;
  };
  const hour = (h) => (g.sky.set(h), (g.sky.frozen = true)),
    keys = (l) => ['KeyW', 'ShiftLeft'].forEach((k) => g.input.sim(k, l.includes(k)));
  const pair = async (x, z, yaw, side = 1.5) => {
    const { Gorgak } = await import('/src/game/team/wolf.ts'),
      { Wolf, wolfFile } = await import('/src/world/animals/wolf.ts');
    wolf?.remove();
    P.teleport(x, z, yaw);
    P.camera.yaw = yaw;
    wolf = new Gorgak(g, new Wolf(await wolfFile(g)), { x: x + side * Math.cos(yaw), z: z - side * Math.sin(yaw), yaw }, { foes: () => [] });
  };
  /** from a to b in so many seconds, the hero kept out of the picture behind the camera */
  const glide = (h, secs, a, b) => ({
    secs,
    async set() {
      hour(h);
      view = a;
      const l = Math.hypot(a[3] - a[0], a[5] - a[2]);
      P.teleport(a[0] - ((a[3] - a[0]) / l) * 9, a[2] - ((a[5] - a[2]) / l) * 9);
      await steps(3);
    },
    at: (s) => (view = a.map((v, i) => v + ((b[i] - v) * s) / secs)),
  });
  /** the two run towards the camera, which goes ahead of them */
  const run = (h, secs, x, z, tx, tz) => {
    const yaw = Math.atan2(tx - x, tz - z),
      f = [Math.sin(yaw), Math.cos(yaw)];
    let m = null;
    return {
      secs,
      async set() {
        hour(h);
        view = null;
        await pair(x, z, yaw);
        keys(['KeyW', 'ShiftLeft']);
        await steps(2.2);
        m = null;
      },
      at() {
        const p = P.position,
          q = [p.x + f[1] * 0.7, p.z - f[0] * 0.7];
        m = m ? m.map((v, i) => v + (q[i] - v) * 0.35) : q;
        view = [m[0] + f[0] * 4.6 + f[1] * 1.9, 0.85, m[1] + f[1] * 4.6 - f[0] * 1.9, m[0], 1.05, m[1], 44];
      },
      end: () => keys([]),
    };
  };
  const cx = -925,
    cz = -618,
    cy = Math.atan2(-1004 - cx, -718 - cz),
    f = [Math.sin(cy), Math.cos(cy)];
  const S = {
    cliff: {
      secs: 6,
      async set() {
        hour(6.3);
        await pair(cx, cz, cy);
        S.cliff.at(0);
        await steps(3);
      },
      at(s) {
        const b = 6.6 - s * 0.3,
          o = 1 - s * 0.05;
        view = [cx - f[0] * b + f[1] * o, 1.75, cz - f[1] * b - f[0] * o, -1004 + f[1] * 14, 12.5, -718 - f[0] * 14, 50];
      },
    },
    valley: glide(7, 4, [-486, 13, -296, -690, 28, -760, 50], [-478, 15, -306, -690, 28, -760, 50]),
    runroad: run(7.2, 3.5, -560, -585, -640, -562),
    runcliff: run(7.2, 3.5, -950, -668, -860, -655),
    runbazaar: run(8.5, 3.5, 330, -240, 250, -231),
    bazaar: glide(9.5, 3.5, [262, 1.7, -235.5, 180, 3, -227, 50], [257, 1.7, -235, 180, 3, -227, 50]),
    bazaar2: glide(16, 3.5, [130, 1.9, -222, 60, 3, -212, 50], [126, 1.9, -221.5, 60, 3, -212, 50]),
    square: glide(9, 3.5, [-14, 1.7, -205, 80, 3, -214, 50], [-10, 1.7, -205.4, 80, 3, -214, 50]),
    harvest: glide(17.6, 4, [-560, 2, -430, -760, 30, -760, 50], [-556, 2.3, -434, -760, 30, -760, 50]),
    lake: glide(10, 4, [601, 3, 18636, 760, 0, 18900, 58], [606, 3.6, 18644, 760, 0, 18900, 58]),
    shore: glide(10, 4, [884, 1.7, 18718, 976, 3, 18680, 58], [887, 1.7, 18717, 976, 3, 18680, 58]),
    dam: glide(10, 4, [400, 5, 18990, 500, 10, 18925, 58], [404, 5.5, 18987, 500, 10, 18925, 58]),
    high: glide(10, 4, [520, 45, 18560, 860, 0, 18860, 58], [526, 45, 18566, 860, 0, 18860, 58]),
    stars: glide(23, 4, [884, 1.7, 18718, 976, 22, 18680, 62], [885, 1.7, 18717.5, 976, 24, 18680, 62]),
    fire: glide(null, 4, [-205, 1.8, -98, -140, 5, -140, 50], [-202, 1.8, -100, -140, 5, -140, 50]),
    fire2: glide(null, 4, [-186, 1.7, -112, -112, 6, -169, 50], [-183, 1.7, -114, -112, 6, -169, 50]),
  };
  S.lake.place = S.shore.place = S.dam.place = S.high.place = S.stars.place = 'lake';
  for (const k of ['fire', 'fire2']) {
    S[k].place = 'night';
    S[k].set = async () => {
      S[k].at(0);
      await steps(4);
    };
  }
  window.__wide = {
    S,
    steps,
    async lakes() {
      view = null;
      dark = true;
      wolf?.remove();
      wolf = null;
      let done = false;
      __amir.trip.go(true).then(() => (done = true));
      for (let i = 0; !done; i++) (await __clock.step(), await rest(i % 10 ? 0 : 20));
      dark = false;
    },
    async pic(n, i) {
      let jpg;
      S[n].at(i / 24);
      await __clock.step(null, () => (jpg = g.engine.canvas.toDataURL('image/jpeg', 0.92)), 1000 / 24);
      return jpg;
    },
  };
  return Object.fromEntries(Object.entries(S).map(([k, v]) => [k, { secs: v.secs, place: v.place ?? 'town' }]));
}

const b = await launch(),
  t0 = Date.now(),
  told = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(5), ...a);
async function open(query) {
  const p = await b.newPage({ viewport: { width, height } });
  p.on('pageerror', (e) => told('PAGEERROR', e.message));
  await p.addInitScript(clock);
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?quality=high&off=audio&${query}`, { timeout: 200000 });
  await p.waitForFunction('window.__ready', null, { timeout: 600000 });
  await p.evaluate(() => __clock.take());
  told('ready', query);
  return [p, await p.evaluate(stage)];
}
let p = null,
  list = null,
  here = null;
for (const n of names) {
  const want = list?.[n].place ?? (/^fire/.test(n) ? 'night' : /^(lake|shore|dam|high|stars)$/.test(n) ? 'lake' : 'town');
  if (!p || (want === 'night') !== (here === 'night') || (here === 'lake' && want === 'town')) {
    await p?.close();
    [p, list] = await open(want === 'night' ? 'qa&god&mission=s01_night&step=3' : 'qa&t=8');
    here = want === 'night' ? 'night' : 'town';
  }
  if (want === 'lake' && here !== 'lake') {
    await p.evaluate(() => __wide.lakes());
    here = 'lake';
  }
  await p.evaluate((n) => __wide.S[n].set(), n);
  const N = how === 'film' ? Math.round(list[n].secs * 24) : 1,
    dir = how === 'film' ? `${OUT}/${n}` : OUT;
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < N; i++) {
    const jpg = await p.evaluate(([n, i]) => __wide.pic(n, i), [n, i]);
    fs.writeFileSync(how === 'film' ? `${dir}/${String(i).padStart(4, '0')}.jpg` : `${dir}/${n}.jpg`, Buffer.from(jpg.split(',')[1], 'base64'));
  }
  await p.evaluate((n) => __wide.S[n].end?.(), n);
  told(n, N);
}
await b.close();
process.exit(0);
