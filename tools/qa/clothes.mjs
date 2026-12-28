// Does anything come through somebody's clothes? Films him on a plain ground and counts the spots, 100 pictures: walking, running, crouched, gun up, sitting down; half from behind, half from the side.
// node tools/qa/clothes.mjs [--who hero] [--out out/clothes] [--size 1600x900] [--only walk,run] [--n 20] [--dist 2.9] [--glb other.glb: instead of today's file] [--mid: the thinner body of 7 to 19 m] [--raw: without the depth that keeps the lower layers behind, so the counter must find spots]   starts its own server; on a free Mac: npm run cloud -- --mac <branch> "clothes.mjs"
//   <scene>_<nr>.jpg the pictures, sheet_<scene>.jpg all of a scene, counts.json; a red dot in a sheet marks a spot
// Counted: shirt drawn where the outside of the waistcoat is, trousers drawn where the outside of the shirt is. Not counted: what is seen past an edge or through a slit.
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';
import { launch } from './browser.mjs';

const opt = (k, d) => (process.argv.includes('--' + k) ? process.argv[process.argv.indexOf('--' + k) + 1] : d);
const out = path.resolve(opt('out', 'out/clothes')),
  [W, H] = opt('size', '1600x900').split('x').map(Number),
  N = +opt('n', 20),
  dist = +opt('dist', 2.9),
  most = (30 * W * H) / (1600 * 900);
const SCENES = { walk: [{ v: 1.45 }, 1.3, 1.1], run: [{ v: 4.2, run: 1 }, 1.3, 0.75], low: [{ v: 1.5, low: true }, 1.3, 1.2], aim: [{ up: true }, 0.2, 1.6], sit: [{}, 0.05, 2.2, 'sit_chair'], ground: [{}, 0.05, 2.2, 'sit_ground'] };
const names = opt('only', Object.keys(SCENES).join()).split(',');
fs.mkdirSync(out, { recursive: true });

/** In the page: what is drawn instead of the clothes, with the distance in green (0 to 2 m behind the first metre of `near`). 1 the lower layers as they are seen; 2 the waistcoat alone, 3 the skirt of the shirt alone, red where one sees the outside. */
function mark(mode, near) {
  const rig = __rig();
  rig.root.traverse((o) => {
    if (!o.isMesh) return;
    o.userData.own ??= [o.material, o.visible];
    [o.material, o.visible] = o.userData.own;
    if (!mode || !o.visible || o.name === 'shade') return;
    const m = [o.material].flat()[0],
      body = /_body$/.test(m.name),
      vest = /_vest(_sewn)?$/.test(m.name);
    if ((mode === 2 && !vest) || (mode === 3 && !body)) return void (o.visible = false);
    const n = m.clone(),
      on = {
        1: body ? 'vBd.w < 0.5 && vBd.y > 0.95 && abs( vBd.x ) < 0.17 ? vec3( 1.0, far, 0.0 ) : vBd.w > 2.5 && vBd.y > 0.55 ? vec3( 0.0, far, 1.0 ) : vec3( 0.0 )' : 'vec3( 0.0 )',
        2: 'gl_FrontFacing ? vec3( 1.0, far, 0.0 ) : vec3( 0.0 )',
        3: 'gl_FrontFacing ? vec3( 1.0, far, 0.0 ) : vec3( 0.0 )',
      }[mode];
    n.defines = { ...m.defines };
    n.onBeforeCompile = (s, r) => {
      m.onBeforeCompile(s, r);
      s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${mode === 3 ? 'if ( vBd.w > 0.5 || vBd.y > 0.90 || abs( vBd.x ) > 0.36 ) discard;' : ''} float far = ( length( vViewPosition ) - ${near.toFixed(2)} ) / 2.0; gl_FragColor = vec4( ${on}, 1.0 );`);
    };
    n.customProgramCacheKey = () => `clothes${mode}${m.name}${near.toFixed(2)}`;
    o.material = n;
  });
  let s = rig.root;
  while (s.parent) s = s.parent;
  s.userData.sky ??= s.background;
  s.background = mode ? new THREE.Color(0) : s.userData.sky;
  s.children.forEach((o) => o !== rig.root && o.isMesh && (o.visible = !mode));
}
/** In the page: one scene, each picture drawn four ways. */
async function film([name, [d, from, long, clip], N, dist, W, H, most]) {
  const px = async (src) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      const c = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
      c.drawImage(im, 0, 0);
      return [im, c.getImageData(0, 0, W, H).data];
    },
    sheet = Object.assign(document.createElement('canvas'), { width: 5 * 400, height: Math.ceil(N / 5) * 400 }),
    X = sheet.getContext('2d'),
    r = [];
  const jpeg = (im) => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    c.getContext('2d').drawImage(im, 0, 0);
    return c.toDataURL('image/jpeg', 0.9);
  };
  for (let i = 0; i < N; i++) {
    const at = from + (long * i) / N,
      see = [{ from: i % 2 ? (i % 4 === 1 ? 1.57 : -1.57) + (i % 3) * 0.2 : ((i % 3) - 1) * 0.35, dist: +(dist + ((i % 5) - 2) * 0.2).toFixed(2), up: 1.5, look: 0.95, fov: 42 }];
    const rig = __rig();
    window.__layers = (draw) => [0, 1, 2, 3].map((m) => (__mark(m, see[0].dist - 1), draw()));
    rig.stop();
    if (clip) await rig.play(clip, { loop: true, fade: 0.5 });
    if (clip === 'sit_ground') {
      while (!rig.sewShirt()) await new Promise((f) => setTimeout(f, 11));
      rig.spread(true);
    }
    const P = await Promise.all(__play(d, at + 0.02, [at], see, W, H).map(px));
    __mark(0);
    const im = P[0][0],
      [, a, b, c] = P.map((q) => q[1]),
      /* the outside of the upper layer lies up to 8 cm behind what is seen of the lower one */ through = (u, k) => u[k] > 128 && u[k + 1] >= a[k + 1] && u[k + 1] - a[k + 1] < 10;
    let shirt = 0,
      legs = 0;
    const spots = [];
    const s = (k) => a[k] > 128 && through(b, k),
      l = (k) => a[k + 2] > 128 && through(c, k),
      /* a line two dots wide is the edge of a hem or slit */ wide = (f, k) => f(k) && f(k - 4) && f(k + 4) && f(k - W * 4) && f(k + W * 4);
    for (let k = W * 4; k < a.length - W * 4; k += 4) {
      if (wide(s, k)) shirt++;
      else if (wide(l, k)) legs++;
      else continue;
      if (spots.length < 4000) spots.push(k / 4);
    }
    const x = (i % 5) * 400,
      y = Math.floor(i / 5) * 400,
      q = 400 / H;
    X.drawImage(im, (W - H) / 2, 0, H, H, x, y, 400, 400);
    X.fillStyle = 'red';
    for (const k of spots) X.fillRect(x + ((k % W) - (W - H) / 2) * q, y + Math.floor(k / W) * q, 1, 1);
    X.font = '20px sans-serif';
    X.fillText(`${i} ${shirt} ${legs}`, x + 8, y + 24);
    r.push({ name: `${name}_${i}`, shirt, legs, bad: shirt + legs > most, pic: jpeg(im) });
  }
  return [r, sheet.toDataURL('image/jpeg', 0.9)];
}
const server = await createServer({ root: path.resolve(import.meta.dirname, '../..'), cacheDir: process.env.CACHE, logLevel: 'error', server: { port: +(process.env.PORT ?? 5310), hmr: false } });
await server.listen();
const b = await launch(),
  all = [];
try {
  await Promise.all(
    names.map(async (n) => {
      const p = await b.newPage({ viewport: { width: 400, height: 300 } });
      p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
      p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log(m.text().slice(0, 400)));
      if (opt('glb')) await p.route(`**/${opt('who', 'hero')}.glb*`, (r) => r.fulfill({ path: opt('glb'), contentType: 'model/gltf-binary' }));
      await p.goto(`${server.resolvedUrls.local[0]}tools/qa/arm.html`);
      await p.waitForFunction('document.title === "ready"', null, { timeout: 240000 });
      await p.evaluate((who) => __load(who, 'ak'), opt('who', 'hero'));
      if (process.argv.includes('--mid')) await p.evaluate(() => __rig().setNear(false));
      if (process.argv.includes('--raw')) await p.evaluate(() => __rig().root.traverse((o) => { const a = o.geometry?.attributes.aBack; if (a) { a.array.fill(0); a.needsUpdate = true; } }));
      await p.evaluate(`window.__mark = ${mark}`);
      const [r, sheet] = await p.evaluate(film, [n, SCENES[n], N, dist, W, H, most]),
        save = (f, u) => fs.writeFileSync(path.join(out, f), Buffer.from(u.split(',')[1], 'base64'));
      save(`sheet_${n}.jpg`, sheet);
      for (const q of r) {
        save(`${q.name}.jpg`, q.pic);
        delete q.pic;
      }
      all.push(...r);
      console.log(n, 'shirt', r.map((q) => q.shirt).join(' '), '| trousers', r.map((q) => q.legs).join(' '));
      await p.close();
    }),
  );
} finally {
  await b.close();
  await server.close();
}
fs.writeFileSync(path.join(out, 'counts.json'), JSON.stringify(all, null, 1));
const bad = all.filter((q) => q.bad);
console.log(`${bad.length} of ${all.length} pictures with more than ${most.toFixed(0)} dots:`, bad.map((q) => q.name).join(' '));
