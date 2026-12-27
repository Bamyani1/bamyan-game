// How long the game halts when a new colour picture goes to the graphics chip: node tools/qa/pack.mjs [--rounds 20] [--size 1024] [--dpr 2]   needs a graphics chip and a computer that does nothing else
// Sends a new picture every half second while the game runs, in several ways in turn, and times the pictures drawn after it.
import path from 'path';
import { build, preview } from 'vite';
process.env.QUIET_OK = '1';
const { launch, alone } = await import('./browser.mjs'),
  ROOT = path.resolve(import.meta.dirname, '../..'),
  dist = path.resolve(ROOT, 'work/pack-dist'),
  opt = (k, d) => (process.argv.includes(k) ? +process.argv[process.argv.indexOf(k) + 1] : d);
await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: dist }, preview: { port: 5313, host: 'localhost' } }),
  free = await alone('pack.mjs');
let b;
try {
  b = await launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 812 }, deviceScaleFactor: opt('--dpr', 2) }),
    p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto(`${server.resolvedUrls.local[0]}?qa&t=1&cam=-154,1.9,-132,-125,1.2,-154`);
  await p.waitForFunction('window.__ready', null, { timeout: 300000 });
  await p.waitForTimeout(8000);
  const r = await p.evaluate(measure, [opt('--rounds', 20), opt('--size', 1024)]);
  console.log('ms of the longest of the 10 pictures after it: middle, worst quarter, worst; script ms for sending it');
  for (const [k, v] of Object.entries(r)) console.log(`  ${v.map((x) => x.toFixed(1).padStart(6)).join(' ')}  ${k}`);
} finally {
  await b?.close();
  await server.close();
  free();
}
process.exit(0);

/** In the page. */
async function measure([rounds, size]) {
  const e = window.__game.engine,
    press = e.gate.press,
    gl = e.renderer.getContext(),
    frame = () => new Promise((r) => requestAnimationFrame(r)),
    nap = (ms) => new Promise((r) => setTimeout(r, ms));
  let Texture;
  window.__game.scene.traverse((o) => {
    for (const m of [o.material].flat()) if (m?.map?.image instanceof ImageBitmap) Texture ??= m.map.constructor;
  });
  e.dynamic = false;
  const cv = new OffscreenCanvas(size, size),
    c = cv.getContext('2d');
  const fresh = async (n) => {
    for (let i = 0; i < 400; i++) {
      c.fillStyle = `hsl(${(i * 37 + n * 11) % 360} 50% ${30 + (i % 40)}%)`;
      c.fillRect((i * 97) % size, (i * 61) % size, 90, 70);
    }
    const t = new Texture(await createImageBitmap(cv));
    Object.assign(t, { colorSpace: 'srgb', flipY: false, generateMipmaps: true, needsUpdate: true });
    return t;
  };
  /* the packed picture is put into its place some pictures later, when the chip has long finished packing */ const late = (k) => async (t) => {
    const own = gl.compressedTexSubImage2D,
      q = [];
    let buf;
    gl.compressedTexSubImage2D = (...a) => {
      buf ??= gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING);
      q.push([gl.getParameter(gl.TEXTURE_BINDING_2D), a]);
    };
    press.send(t);
    delete gl.compressedTexSubImage2D;
    if (gl.compressedTexSubImage2D !== own) gl.compressedTexSubImage2D = own;
    for (let i = 0; i < k; i++) await frame();
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buf);
    for (const [to, a] of q) {
      e.renderer.state.bindTexture(gl.TEXTURE_2D, to);
      gl.compressedTexSubImage2D(...a);
    }
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    e.renderer.state.unbindTexture();
  };
  const ways = {
    'nothing sent': () => {},
    'packed, as in the game': (t) => press.send(t),
    'packed, 5 s after the last one': (t) => press.send(t),
    'packed, put into its place 4 pictures later': late(4),
    'whole, not packed': (t) => e.renderer.initTexture(t),
  };
  const got = Object.fromEntries(Object.keys(ways).map((k) => [k, [[], []]]));
  for (let n = 0; n < rounds; n++)
    for (const [k, send] of Object.entries(ways)) {
      const t = await fresh(n);
      await nap(k.includes('5 s') ? 6500 : 500);
      let was = await frame(),
        most = 0;
      const a = performance.now(),
        done = send(t);
      got[k][1].push(performance.now() - a);
      for (let i = 0; i < 10; i++) {
        const now = await frame();
        most = Math.max(most, now - was);
        was = now;
      }
      await done;
      got[k][0].push(most);
      t.dispose();
    }
  const at = (l, q) => [...l].sort((x, y) => x - y)[Math.min(l.length - 1, Math.floor(q * l.length))];
  return Object.fromEntries(Object.entries(got).map(([k, [m, s]]) => [k, [at(m, 0.5), at(m, 0.75), at(m, 1), at(s, 0.5)]]));
}
