// What the picture costs, part by part: node tools/qa/cost.mjs [place ...] [--build dir] [--only ground,shadow]   (only the parts with one of these words) about two minutes; needs a graphics chip and a computer that does nothing else
// Draws the same view many times with one thing switched off and compares it with the full picture drawn just before and just after, so a warm computer changes nothing.
import path from 'path';
import { build, preview } from 'vite';
process.env.QUIET_OK = '1';
const { launch, alone } = await import('./browser.mjs'),
  ROOT = path.resolve(import.meta.dirname, '../..'),
  at = process.argv.indexOf('--build'),
  made = at > 0 && process.argv[at + 1],
  dist = path.resolve(ROOT, made || 'work/cost-dist');
// name: hour:camera x,y,z, looks at x,y,z (y above the ground)
const PLACES = {
  bazaar: '10:180,2.2,-226,60,1.5,-212',
  grove: '10:-300,2.6,-110,-306,2,-220',
  cliffroad: '10:-350,2.6,-668,-560,8,-640',
  niche: '15:-985,2.2,-650,-1004,22,-718',
  gholghola: '17:740,2.4,690,886,30,560',
  fields: '10:560,2.2,300,700,1,480',
  /* behind a car on the valley roads */ foladi: '10:-2875,2.9,1725,-2944,1.5,1764',
  kakrak: '10:1612,2.6,2496,1552,4,2770',
  riverroad: '10:1519,2.9,2893,1519,1.5,2960',
  zohak: '10:2940,2.9,200,3000,1.5,216',
};
const o = process.argv.indexOf('--only'),
  only = o < 0 ? null : process.argv[o + 1].split(','),
  pick = process.argv.slice(2).filter((a) => PLACES[a]),
  places = pick.length ? pick : Object.keys(PLACES);
if (!made) await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: dist }, preview: { port: 5311, host: 'localhost' } }),
  url = server.resolvedUrls.local[0].replace(/\/$/, '');
const free = await alone('cost.mjs');
let b;
try {
  b = await launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 812 }, deviceScaleFactor: 2 }),
    p = await ctx.newPage();
  await p.goto(`${url}/?qa&t=10&cam=${PLACES[places[0]].split(':')[1]}`);
  await p.waitForFunction('window.__ready', null, { timeout: 60000 });
  for (const n of places) {
    const [t, c] = PLACES[n].split(':'),
      cam = c.split(',').map(Number);
    await p.evaluate(
      ([t, c]) => {
        const g = window.__game;
        g.engine.dynamic = false;
        g.sky.set(t);
        g.sky.frozen = true;
        window.__cam.splice(0, 6, ...c);
        g.player.teleport(c[0] - 3, c[2] - 3);
      },
      [+t, cam],
    );
    await p.waitForTimeout(3500);
    await p.waitForFunction(() => !window.__valley?.busy, null, { timeout: 60000 });
    await p.waitForTimeout(2000);
    const r = await p.evaluate((only) => {
      const g = window.__game,
        e = g.engine,
        gl = e.renderer.getContext(),
        px = new Uint8Array(4),
        S = g.scene,
        by = (f) => S.children.filter(f);
      g.paused = true;
      const time = (k = 8) => {
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const a = performance.now();
        for (let i = 0; i < k; i++) e.render(0.0167);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return (performance.now() - a) / k;
      };
      const hide = (l) => {
          const o = l.filter((x) => x.visible);
          return [() => o.forEach((x) => (x.visible = false)), () => o.forEach((x) => (x.visible = true))];
        },
        pass = (f) => {
          const l = e.composer.passes.filter(f);
          return [() => l.forEach((x) => (x.enabled = false)), () => l.forEach((x) => (x.enabled = true))];
        };
      const P = e.composer.passes,
        last = P[P.length - 1],
        sm = e.renderer.shadowMap,
        plain = new window.THREE.MeshBasicMaterial({ color: 0x8a7a66 }),
        size = (k) => () => {
          e.scale = k;
          e.resize();
        };
      const T = {
        'contact shade': pass((x) => x === e.ao),
        'edge smoothing': pass((x) => x === P[P.length - 2]),
        'surfaces in one colour': [() => (S.overrideMaterial = plain), () => (S.overrideMaterial = null)],
        'size and sharpness': [
          () => {
            last.enabled = false;
            P[P.length - 2].renderToScreen = true;
          },
          () => {
            P[P.length - 2].renderToScreen = false;
            last.enabled = true;
          },
        ],
        'shadow maps': [() => (sm.autoUpdate = false), () => (sm.autoUpdate = true)],
        'picture at 85 %': [size(0.85), size(1)],
        'picture at 76 %': [size(0.76), size(1)],
      };
      const kind = (o) => o.name.replace(/( -?\d+)+$/, '');
      for (const o of S.children) if (o.visible && o.name && !o.isLight) T['without ' + kind(o)] ??= hide(by((x) => kind(x) === kind(o)));
      const all = [];
      S.traverse((o) => {
        if (o.isMesh) all.push(o);
      });
      T['without far trees'] = hide(all.filter((o) => o.name.startsWith('far_') && o.name !== 'far_houses'));
      {
        /* the same shapes with a plain grey surface: what is left is the cost of the shader */ const std = all.find((o) => o.name === 'terrain').material
            .constructor,
          grey = new std({ color: 0x9a8a72, roughness: 1 });
        for (const n of ['terrain', 'far']) {
          const l = all.filter((o) => o.name === n),
            m = l.map((o) => o.material);
          T[(n === 'far' ? 'mountains' : 'ground') + ' in plain grey'] = [
            () => l.forEach((o) => (o.material = grey)),
            () => l.forEach((o, i) => (o.material = m[i])),
          ];
        }
      }
      {
        /* the ground's pictures without the filter for slanted views */ const at = all.find((o) => o.name === 'terrain').material.userData.maps,
          x = gl.getExtension('EXT_texture_filter_anisotropic'),
          set = (k) => () => {
            for (const t of [at.tCol, at.tNor]) {
              const q = e.renderer.properties.get(t.value).__webglTexture;
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D_ARRAY, q);
              gl.texParameterf(gl.TEXTURE_2D_ARRAY, x.TEXTURE_MAX_ANISOTROPY_EXT, k);
            }
            e.renderer.resetState();
          };
        for (const k of [1, 2, 4]) T[`slant filter ${k} instead of 8`] = [set(k), set(8)];
      }
      time(12);
      const out = {},
        base = [];
      for (const [k, [on, off]] of Object.entries(T)) {
        if (only && !only.some((w) => k.includes(w))) continue;
        const a = time();
        on();
        time(2);
        const v = time();
        off();
        time(2);
        const c = time();
        base.push(a, c);
        out[k] = (a + c) / 2 - v;
      }
      g.paused = false;
      base.sort((x, y) => x - y);
      const i = e.renderer.info.render;
      return { full: base[base.length >> 1], out, calls: i.calls, tris: i.triangles, px: gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight };
    }, only);
    console.log(`\n${n}: ${r.full.toFixed(1)} ms a frame, ${r.calls} draw calls, ${(r.tris / 1e6).toFixed(2)} M triangles, ${r.px}`);
    for (const [k, v] of Object.entries(r.out).sort((a, b) => b[1] - a[1])) if (Math.abs(v) > 0.25) console.log(`  ${v.toFixed(1).padStart(5)} ms  ${k}`);
    await p.screenshot({ path: path.join(ROOT, 'work', `cost-${n}.jpg`), type: 'jpeg', quality: 70 });
  }
} finally {
  await b?.close();
  await server.close();
  free();
}
process.exit(0);
