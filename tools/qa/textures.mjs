// Counts the pictures every material reads. Many graphics chips, Apple's among them, allow 16; a material with more is not drawn at all, and a computer that allows 32 does not tell. Usage: node tools/qa/textures.mjs [query]
import { launch } from './browser.mjs';
const LIMIT = 16,
  b = await launch();
let bad = 0;
try {
  const p = await b.newPage({ viewport: { width: 480, height: 270 } });
  await p.goto(`${process.env.URL_BASE ?? 'http://localhost:5199'}/?${process.argv[2] ?? 'qa&t=10&quality=ultra&off=audio,ui,missions'}`);
  await p.waitForFunction('window.__ready', null, { timeout: 400000 });
  const n = await p.evaluate('__game.engine.renderer.info.render.frame');
  await p.waitForFunction((k) => __game.engine.renderer.info.render.frame > k + 11, n, { timeout: 300000 });
  const list = await p.evaluate(() => {
    const R = __game.engine.renderer,
      gl = R.getContext(),
      out = [];
    for (const q of R.info.programs) {
      const P = q.program;
      if (!gl.getProgramParameter(P, gl.LINK_STATUS)) {
        out.push([99, q.name, gl.getProgramInfoLog(P)]);
        continue;
      }
      let n = 0;
      const names = [];
      for (let i = 0; i < gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i++) {
        const u = gl.getActiveUniform(P, i);
        if (
          gl.getUniformLocation(P, u.name) &&
          /SAMPLER/.test(Object.keys(WebGL2RenderingContext).find((k) => WebGL2RenderingContext[k] === u.type && /SAMPLER/.test(k)) ?? '')
        ) {
          n += u.size;
          names.push(u.name);
        }
      }
      out.push([n, q.name, names.join(' ')]);
    }
    return out.sort((a, b) => b[0] - a[0]);
  });
  for (const [n, name, names] of list.slice(0, 6)) console.log(n > LIMIT ? 'FAIL' : 'ok  ', n, name || '(no name)', names);
  bad = list.filter((l) => l[0] > LIMIT).length;
} finally {
  await b.close();
}
console.log(bad ? `FAILED: ${bad} materials read more than ${LIMIT} pictures` : 'ALL PASS');
process.exit(bad ? 1 : 0);
