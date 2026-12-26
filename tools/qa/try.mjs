// A trial for tonight only, not to be joined: what each way of painting tree shadows costs where Jan hides.
import { mkdirSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
import { launch } from './browser.mjs';
process.env.DIST && (await preview({ logLevel: 'error', build: { outDir: process.env.DIST }, preview: { port: 5361, host: 'localhost' } }));
const b = await launch(),
  p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
mkdirSync('out', { recursive: true });
p.on('pageerror', (e) => console.log('ERR', e.message));
p.on('console', (m) => /error|shader/i.test(m.text()) && console.log(m.text().slice(0, 600)));
await p.goto(`http://localhost:${process.env.DIST ? 5361 : 5199}/?qa&mission=s01_night&step=1&quality=high`);
await p.waitForFunction('window.__ready', null, { timeout: 400000 });
await p.waitForFunction(
  () => window.__game.missions.run && !window.__game.ui.blocking && +(document.querySelector('.b-fade')?.style.opacity || 0) === 0,
  null,
  { timeout: 200000 },
);
await p.waitForTimeout(8000);
for (const yaw of [0, 1.57]) {
  for (let i = 0; i < 10; i++) {
    await p.evaluate((yaw) => {
      const g = window.__game;
      if (Math.hypot(g.player.position.x + 318, g.player.position.z + 163) > 3) g.player.teleport(-318, -163, yaw);
      g.player.camera.yaw = yaw;
    }, yaw);
    await p.waitForTimeout(700);
  }
  await p.screenshot({ path: `out/yaw${yaw}.jpg`, type: 'jpeg' });
  const r = await p.evaluate(
    ([N, K]) => {
      const g = window.__game,
        e = g.engine,
        gl = e.renderer.getContext(),
        px = new Uint8Array(4),
        top = g.scene.children.find((o) => o.name === 'trees'),
        all = top.children.filter((o) => o.isInstancedMesh),
        cast = all.filter((o) => o.castShadow),
        cards = cast.filter((o) => o.geometry.index.count <= 6),
        shade = cast.filter((o) => o.geometry.index.count > 6),
        view = all.filter((o) => !o.castShadow),
        first = view.filter((o) => o.material.isMeshBasicMaterial),
        lit = view.filter((o) => !o.material.isMeshBasicMaterial);
      g.paused = true;
      e.dynamic = false;
      e.scale = 1;
      e.resize();
      const time = (k = K) => {
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const a = performance.now();
        for (let i = 0; i < k; i++) e.render(0.0167);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return (performance.now() - a) / k;
      };
      const d = shade[0].customDepthMaterial,
        recipe = (by, soft = true) => {
          const m = d.clone(),
            f = d.onBeforeCompile,
            k = 'try' + Math.random();
          m.onBeforeCompile = (s) => {
            const bare = s.fragmentShader;
            f(s);
            const t = s.fragmentShader,
              head = t.slice(t.indexOf('#include <common>'), t.indexOf('#include <packing>'));
            s.fragmentShader = bare.replace('#include <common>', () => head).replace('#include <map_fragment>', () => by);
            if (!soft) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '');
          };
          m.customProgramCacheKey = () => k;
          return m;
        };
      const old =
          recipe(`float leafy = 1.; diffuseColor *= texture2D(map, vMapUv, -1.); bool fruit = vC.y > 4. && vC.y < 6.; if (vMapUv.x >= .25) leafy = seas(vIn.xyz, bareOf(vH0, fruit), vDist * .0011) - 1.; if (leafy < 0.) discard;
        { vec2 tx = vMapUv * vec2(textureSize(map, 0)); vec2 a = dFdx(tx), b = dFdy(tx); float lod = max(0., .5 * log2(max(dot(a, a), dot(b, b)))); float am = vMapUv.x < .25 ? 1. : 0., cut = mix(.45, .24 + .44 * ign(gl_FragCoord.xy + 17.), smoothstep(1.2, 3.2, lod) * .85); if (leafy < .5) diffuseColor.a = textureLod(map, vMapUv, 4.5).a > .16 ? 1. : 0.; else diffuseColor.a = am > .5 ? 1. : clamp((diffuseColor.a - cut) * max(2.5, 7. - 1.5 * lod) + .5, 0., 1.);
          if (diffuseColor.a < .5) discard; diffuseColor.a = 1.; }
        { float n = ign(gl_FragCoord.xy); if (n >= smoothstep(-2., -1., vDist) || n < smoothstep(1e8, 1e9, vDist)) discard; }`),
        plain = recipe('if (texture2D(map, vMapUv).a < .45) discard;'),
        solid = recipe('', false);
      solid.alphaTest = 0;
      const wear = (m) => [() => shade.forEach((o) => (o.customDepthMaterial = m)), () => shade.forEach((o) => (o.customDepthMaterial = d))];
      const off = (l) => {
        const o = l.filter((x) => x.visible);
        return [() => o.forEach((x) => (x.visible = false)), () => o.forEach((x) => (x.visible = true))];
      };
      const map = (l, k) => {
        const was = l.map((o) => o.intersectsFrustum);
        return [
          () =>
            l.forEach(
              (o, i) =>
                (o.intersectsFrustum = (f) => {
                  const n = e.view.pass(f);
                  return n === k ? false : was[i].call(o, f);
                }),
            ),
          () => l.forEach((o, i) => (o.intersectsFrustum = was[i])),
        ];
      };
      const T = {
        'all shadow maps': [() => (e.renderer.shadowMap.autoUpdate = false), () => (e.renderer.shadowMap.autoUpdate = true)],
        'no tree shadows': off(cast),
        'no leaf shadows (13 near trees)': off(shade),
        'no flat-picture shadows': off(cards),
        'leaf shadows not in map 0': map(shade, 0),
        'leaf shadows not in map 1': map(shade, 1),
        'leaf shadows not in map 2': map(shade, 2),
        'flat pictures not in map 0': map(cards, 0),
        'leaf shadows, the recipe until now': wear(old),
        'leaf shadows, plainest shader': wear(plain),
        'leaf shadows, solid cards without holes': wear(solid),
        'no trees in the picture': off(view),
        'no early depth': off(first),
        'no lit trees, early depth stays': off(lit),
      };
      time(20);
      for (const k of ['leaf shadows, the recipe until now', 'leaf shadows, plainest shader', 'leaf shadows, solid cards without holes']) {
        T[k][0]();
        time(3);
        T[k][1]();
      }
      const sum = {},
        base = [];
      for (let round = 0; round < N; round++)
        for (const [k, [on, back]] of Object.entries(T)) {
          const a = time();
          on();
          time(3);
          const v = time();
          back();
          time(3);
          const c = time();
          base.push(a, c);
          (sum[k] ??= []).push((a + c) / 2 - v);
        }
      base.sort((x, y) => x - y);
      e.dynamic = true;
      g.paused = false;
      return {
        at: [g.player.position.x, g.player.position.z],
        whole: base[base.length >> 1],
        saved: Object.fromEntries(Object.entries(sum).map(([k, l]) => [k, l.map((x) => Math.round(x * 10) / 10).join(' / ')])),
      };
    },
    [+(process.env.ROUNDS ?? 4), +(process.env.K ?? 8)],
  );
  console.log(yaw, JSON.stringify(r, null, 1));
  writeFileSync(`out/yaw${yaw}.json`, JSON.stringify(r, null, 1));
}
await b.close();
process.exit(0);
