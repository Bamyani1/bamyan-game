// Pictures of shots and bursts in the light of the game, without the game: node tools/qa/fx.mjs <outdir> [names] [--night] [--high]
//   back    over the shoulder, five moments of one shot       burstfire  the same in a long burst       front   seen from the target
//   walls   what a bullet does to each stuff, four moments    holes      the marks from close by        cases   cases on the ground
//   pole, edge  a burst beside something narrow, on an edge     corner  cases in a corner, counted     beside   his own shot with a wall 0.6, 1 and 4 m to the right, and how bright it gets
//   near    dust close before his eyes                     across  the stuffs from 15 m
//   aim, sight  past the gun and through the sights        buggy     the heavy gun on the buggy   floor   shots into the ground
//   blast   a grenade, eight moments                          rocket     the same, bigger and further   car     holes that go along    cost  time for the script
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';
const args = process.argv.slice(2),
  flags = args.filter((a) => a.startsWith('--')),
  [out = 'work/fx', want = 'back,walls,holes,blast'] = args.filter((a) => !a.startsWith('--')),
  night = flags.includes('--night'),
  tag = night ? '_night' : '';
fs.mkdirSync(out, { recursive: true });
const srv = await createServer({
  root: path.resolve(import.meta.dirname, '../..'),
  logLevel: 'error',
  server: { port: 5400 + Math.floor(Math.random() * 90), hmr: false },
});
await srv.listen();
const b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/ReadPixels|404|GPU stall/.test(m.text())) console.log(m.text().slice(0, 900));
  });
  await p.goto(`${srv.resolvedUrls.local[0]}tools/qa/fx.html?qa${flags.includes('--high') ? '&q=high' : ''}`);
  await Promise.race([p.waitForFunction('document.title === "ready"', null, { timeout: 60000 }), new Promise((_, no) => p.once('pageerror', no))]);
  await p.evaluate((n) => __set(n), night);
  /** Runs `first`, then goes on to each moment (seconds) and puts the pictures on one sheet. */
  const strip = async (name, first, times, cam, w = 960, h = 540, cols = 2, each = null) => {
    const t0 = Date.now(),
      d = await p.evaluate(
        async ({ first, times, cam, w, h, cols, each }) => {
          const c = document.createElement('canvas'),
            cams = Array.isArray(cam[0]) ? cam : times.map(() => cam);
          c.width = w * Math.min(cols, times.length);
          c.height = h * Math.ceil(times.length / cols);
          const x = c.getContext('2d'),
            go = each && new Function('t', each);
          new Function(first)();
          let t = 0;
          for (const [i, till] of times.entries()) {
            while (t < till - 1e-6) {
              const d = Math.min(1 / 60, till - t);
              go?.(t);
              __step(d);
              t += d;
            }
            const im = new Image();
            im.src = __pic(cams[i], w, h);
            await im.decode();
            x.drawImage(im, (i % cols) * w, Math.floor(i / cols) * h);
          }
          return c.toDataURL('image/jpeg', 0.9);
        },
        { first, times, cam, w, h, cols, each },
      );
    fs.writeFileSync(`${out}/${name}${tag}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    console.log('wrote', name + tag, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  };
  const BACK = [-0.62, 1.78, -1.75, -0.3, 1.45, 9, 55],
    F = 1 / 60;
  for (const q of want.split(',')) {
    if (q === 'back') await strip(q, '__shoot(-0.9,1.45,9)', [0, F, 2 * F, 0.1, 0.35, 0.9], BACK);
    else if (q === 'aim') await strip(q, '__shoot(-2.6,1.45,9)', [0, F, 0.1, 0.4], [-0.42, 1.68, -0.75, -2.6, 1.45, 9, 40]);
    else if (q === 'sight') await strip(q, '__hero(true);__shoot(-2.6,1.45,9)', [0, F, 0.1, 0.4], await p.evaluate(() => __eye(0.8, 0.07)));
    else if (q === 'buggy')
      await strip(
        q,
        '__hero(false);fx.flash(new THREE.Vector3(0,2,1),new THREE.Vector3(-.1,0,1).normalize(),{loud:200,kick:{push:1.6}});fx.trace(new THREE.Vector3(0,2,1),new THREE.Vector3(-3,2,40),800)',
        [0, F, 2 * F, 0.12],
        [0.6, 3.2, -5.5, -0.6, 1.8, 9, 60],
      );
    else if (q === 'burstfire')
      await strip(q, 'window.__k=0', [0.31, 0.62, 1.02, 1.6, 2.4, 3.4], BACK, 960, 540, 2, 'if(t<1.05&&t>=__k*0.1){__k++;__shoot(-0.9,1.5,9,0.05)}');
    else if (q === 'front') await strip(q, '__hero(true);__shoot(-0.3,1.45,9)', [0, F, 0.12, 0.4], [-1.2, 1.5, 4.2, -0.1, 1.4, 0, 40]);
    else if (q === 'walls')
      for (const [n, x, y] of [
        ['mud', -3.5, 1.4],
        ['brick', 2.2, 1.4],
        ['stone', 4.6, 1.2],
        ['wood', -1.4, 1.2],
        ['metal', 6.4, 1.1],
        ['glass', 8, 1.2],
      ])
        await strip(
          'wall_' + n,
          `__hero(false);__hit(${x},${y},8.8,1,undefined,[${x * 0.6},1.5,2])`,
          [F, 0.08, 0.25, 0.8],
          [x - 0.9, y + 0.25, 7, x, y, 8.8, 45],
          640,
          400,
          4,
        );
    else if (q === 'floor')
      for (const n of ['earth', 'water', 'leaves', 'body', 'cloth'])
        await strip(
          'floor_' + n,
          `__hero(false);__hit(${n === 'water' ? -2.6 : 1},0,5,1,'${n}')`,
          [F, 0.08, 0.25, 0.8],
          n === 'water' ? [-3, 0.75, 3.4, -2.6, 0.25, 5, 45] : [0.4, 0.75, 3.6, 1, 0.25, 5, 45],
          640,
          400,
          4,
        );
    else if (q === 'holes')
      await strip(
        q,
        `__hero(false);for(let i=0;i<34;i++){const r=()=>Math.random()-.5;__hit(-3.9+r()*1.6,1.4+r()*.9,8.8);if(i<12)__hit(-1.4+r()*.8,1.3+r()*.9,8.8);if(i<14)__hit(2.2+r()*1.3,1.4+r()*.9,8.8);if(i<12)__hit(4.6+r()*1.2,1.2+r()*.8,8.8);if(i<16)__hit(6.4+r(),1.1+r()*.8,8.8);if(i<4)__hit(8+r(),1.2+r()*.9,8.8);if(i<10)__hit(1+r()*1.4,0,5+r()*1.4)}`,
        [4, 4, 4, 4, 4, 4, 4],
        [
          [-4.3, 1.6, 7.5, -3.9, 1.4, 8.8, 50],
          [-1.6, 1.4, 7.7, -1.4, 1.25, 8.8, 50],
          [2.6, 1.5, 7.6, 2.2, 1.4, 8.8, 50],
          [4.9, 1.3, 7.6, 4.6, 1.2, 8.8, 50],
          [6.2, 1.2, 8, 6.4, 1.1, 8.95, 50],
          [7.7, 1.3, 7.5, 8, 1.2, 9, 50],
          [0.6, 1.1, 3.6, 1, 0, 5, 50],
        ],
        800,
        500,
        3,
      );
    else if (q === 'cases')
      await strip(
        q,
        'for(let i=0;i<14;i++)fx.shell(new THREE.Vector3(-.2,1.4,.2),new THREE.Vector3(-2.2,1.4,.2),["rifle","rifle","rifle","shotgun","pistol"][i%5])',
        [0.08, 0.25, 0.6, 3],
        [-1.7, 1.2, -0.9, -2.2, 0.1, 0.45, 45],
        800,
        500,
        2,
      );
    else if (q === 'pole')
      await strip(
        q,
        '__hero(false);__burst(20,.1,3.3,6.5);__burst(26,.1,3.2,6.5)',
        [0.12, 9, 9, 9],
        [
          [23, 2, -4, 23, 1, 4, 60],
          [23, 2, -4, 23, 1, 4, 60],
          [19, 1.6, 0.4, 20, 0.8, 4, 55],
          [25, 1.6, 0.4, 26, 0.8, 4, 55],
        ],
        800,
        500,
        2,
      );
    else if (q === 'edge')
      await strip(
        q,
        '__hero(false);__burst(31,.7,2.9,6.5);__burst(38,.2,3.9,6.5)',
        [9, 9],
        [
          [31.5, 2.6, -1.2, 32, 0.2, 3.5, 55],
          [38.6, 2.4, 0.4, 37.8, 0.2, 4.4, 55],
        ],
        800,
        500,
        2,
      );
    else if (q === 'corner') {
      console.log(
        'cases:',
        JSON.stringify(
          await p.evaluate(() => {
            __hero(false);
            return __cases(600);
          }),
        ),
      );
      await strip(q, '__step(0)', [0.02], [22.6, 1.5, -9.6, 20.9, 0.1, -7.2, 55], 1200, 700, 1);
    } else if (q === 'beside') {
      const own = [0, 1.66, 0.05, -0.25, 1.5, 6, 62];
      for (const d of [0.6, 1, 4]) {
        const r = await p.evaluate(
          async ({ d, own }) => {
            __beside(d);
            __hero(false);
            __pose(0, 0);
            for (let i = 0; i < 90; i++) __step(1 / 60);
            const box = d > 3 ? [0.62, 0.35, 0.1, 0.2] : [0.72, 0.1, 0.27, 0.6],
              a = await __bright(__pic(own, 960, 540), box);
            let b = [0, 0];
            for (let i = 0; i < 6; i++) {
              __own();
              const c = await __bright(__pic(own, 960, 540), box);
              b = b.map((v, k) => Math.max(v, c[k]));
              for (let i = 0; i < 90; i++) __step(1 / 60);
            }
            return { before: a, shot: b };
          },
          { d, own },
        );
        console.log(`wall at ${d} m${tag}: middle and brightest hundredth, before`, r.before.join(' '), 'in the shot', r.shot.join(' '));
      }
      let k = 0;
      for (const d of [0.6, 1, 4]) await strip(`beside_${k++}`, `__beside(${d});for(let i=0;i<90;i++)__step(1/60);__own()`, [0, F, 0.1], own, 800, 450, 3);
      await p.evaluate(() => __beside(0));
    } else if (q === 'near') {
      await strip(q, `__hero(false);__hit(-3.5,1.5,8.8,1,undefined,[-3.5,1.6,8.2])`, [0.05, 0.15, 0.4, 0.9], [-3.5, 1.62, 8.25, -3.5, 1.5, 9, 62], 800, 450, 2);
      await strip(q + '_burst', 'window.__k=0', [0.3, 0.6, 1, 1.6], [0, 1.66, 0.05, -0.25, 1.5, 6, 62], 800, 450, 2, 'if(t<1.05&&t>=__k*0.1){__k++;__own()}');
    } else if (q === 'across')
      for (const [n, x, y] of [
        ['mud', -3.5, 1.4],
        ['stone', 4.6, 1.2],
        ['wood', -1.4, 1.2],
        ['metal', 6.4, 1.1],
      ])
        await strip('across_' + n, `__hero(false);__hit(${x},${y},8.8)`, [0.05, 0.2, 0.45, 0.9], [x, 1.65, -6.2, x, y, 8.8, 40], 640, 400, 4);
    else if (q === 'blast') await strip(q, '__burst(-.4,.1,7,6.5)', [0, 2 * F, 0.12, 0.25, 0.5, 1, 2, 4.5], BACK, 960, 540, 2);
    else if (q === 'rocket') await strip(q, '__burst(-1,.3,26,10)', [F, 0.1, 0.25, 0.6, 1.4, 4], [-0.62, 1.78, 9.5, -1, 3, 26, 55], 960, 540, 2);
    else if (q === 'car')
      await strip(
        q,
        '__hero(false);for(let i=0;i<8;i++){__step(.02);__car(.6+(i%3)*.18,6.2+i*.22)}',
        [0.02, 0.5, 0.6],
        [-4.6, 1.5, 6.4, -7.4, 0.7, 7, 45],
        800,
        500,
        3,
        'if(t>.3)__drive(-7.6+(t-.3)*2,7,(t-.3)*2)',
      );
    else if (q === 'cost')
      console.log(
        await p.evaluate(() => {
          const one = (n) => {
            const t0 = performance.now();
            for (let i = 0; i < 120; i++) {
              if (i % 6 === 0) for (let k = 0; k < n; k++) __hit(-3.5 + Math.random(), 1.4, 8.8);
              fx.update(1 / 60);
            }
            return { hits: n, pieces: fx.count, msPerFrame: +((performance.now() - t0) / 120).toFixed(3) };
          };
          __pic([0, 1.6, 0, 0, 1.4, 9, 55], 320, 180);
          one(4);
          const a = [one(1), one(4), one(9)];
          for (let i = 0; i < 4; i++) __burst(i * 3 - 5, 0, 14, 6.5);
          const t0 = performance.now();
          for (let i = 0; i < 60; i++) fx.update(1 / 60);
          a.push({ programs: E.renderer.info.programs.length, bursts: 4, pieces: fx.count, msPerFrame: +((performance.now() - t0) / 60).toFixed(3) });
          return a;
        }),
      );
  }
} finally {
  await b.close();
  await srv.close();
}
