// Where the loading time goes on this computer: cold page, second page in the same browser, and the built game. Measuring only.
import { launch } from './browser.mjs';
import { built } from './built.mjs';
const Q = '/?qa&t=10';
async function once(label, b, base, profile) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.routeWebSocket(/.*/, () => {});
  await p.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype, T = (window.__gl = {});
    for (const n of ['linkProgram', 'compileShader', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getUniformLocation', 'getActiveUniform', 'texImage2D', 'texSubImage2D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'bufferData', 'drawElements', 'drawElementsInstanced', 'drawArrays', 'readPixels', 'getBufferSubData', 'clientWaitSync', 'finish']) {
      const o = P[n];
      P[n] = function (...a) { const t = performance.now(), r = o.apply(this, a), s = (T[n] ??= [0, 0]); s[0]++; s[1] += performance.now() - t; return r; };
    }
  });
  const c = await p.context().newCDPSession(p);
  if (profile) { await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 2000 }); await c.send('Profiler.start'); }
  const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1);
  let last = ''; const watch = setInterval(() => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 90)).then((s) => { if (s !== last) console.log(label, at(), 'screen:', (last = s)); }).catch(() => {}), 3000);
  await p.goto(base + Q, { timeout: 400000 }); console.log(label, at(), 'page there');
  await p.waitForFunction('window.__game', null, { timeout: 400000 }).then(() => console.log(label, at(), 'game made'));
  await p.waitForFunction('window.__ready', null, { timeout: 400000 }); clearInterval(watch); console.log(label, at(), 'READY');
  const r = await p.evaluate(() => { const e = performance.getEntriesByType('resource'); const kind = {}; for (const x of e) { const k = (x.name.split('?')[0].match(/\.(\w+)$/)?.[1] ?? 'other'); (kind[k] ??= [0, 0]); kind[k][0]++; kind[k][1] += x.transferSize / 1e6; } return { n: e.length, end: Math.max(...e.map((x) => x.responseEnd)) / 1000, kind, gl: window.__gl, marks: performance.getEntriesByType('measure').map((m) => [m.name, Math.round(m.duration)]).slice(0, 40) }; });
  console.log(label, 'files', r.n, 'last file at', r.end.toFixed(1), 's', JSON.stringify(r.kind, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v)));
  console.log(label, 'graphics calls [count, s]', JSON.stringify(Object.fromEntries(Object.entries(r.gl).map(([k, [n, ms]]) => [k, [n, +(ms / 1000).toFixed(1)]]).sort((a, b) => b[1][1] - a[1][1]))));
  if (r.marks.length) console.log(label, 'marks', JSON.stringify(r.marks));
  if (profile) {
    const { profile: f } = await c.send('Profiler.stop'), self = new Map(), by = new Map(f.nodes.map((n) => [n.id, n]));
    f.samples.forEach((s, i) => { const n = by.get(s).callFrame, k = `${n.functionName || '(nameless)'} ${n.url.split('/').slice(-2).join('/').split('?')[0]}:${n.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + (f.timeDeltas[i] ?? 0) / 1e6); });
    console.log(label, 'where the script time went, s:'); for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 28)) console.log('   ', v.toFixed(1), k);
  }
  await p.close();
}
const dev = process.env.URL_BASE ?? 'http://localhost:5199';
let b = await launch(); await once('dev cold', b, dev, true); await once('dev second page', b, dev, false); await b.close();
const w = await built(); b = await launch(); await once('built cold', b, w.url, false); await b.close(); await w.close(); process.exit(0);
