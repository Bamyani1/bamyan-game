// Drawing recipes in one picture: node tools/qa/recipes.mjs <built game>... [--walk | --list] [--valley | --city=kabul]   about 1.5 minutes for each; needs a graphics chip, but not a quiet computer
// The graphics chip needs a recipe (Metal pipeline) for each pair of drawing program and form of the points. Chrome on a Mac keeps 96 of them. A picture that needs more throws the oldest away and makes them anew, in every picture: that cost the bazaar a third of its frame rate.
// So keep every place under 90. `--walk` counts along the bazaar street, `--list` writes who needs which recipe to work/recipes-*.txt, `--valley` looks at six places in the valleys instead of the town.
import { preview } from 'vite';
import path from 'path';
import { launch } from './browser.mjs';
import fs from 'fs';
const HOOK = () => {
  const P = WebGL2RenderingContext.prototype,
    L = (window.__rec = { keys: [], on: false, who: 'other', frame: 0 });
  const fmt = new WeakMap(),
    fb = new WeakMap(),
    va = new WeakMap(),
    bound = {};
  let vao = { a: {} },
    zero = vao,
    prog = null,
    FB = null,
    rb = null,
    blend = false,
    bf = '',
    be = '',
    mask = '1111',
    a2c = false;
  const pid = new WeakMap();
  let np = 0;
  const wrap = (k, f) => {
    const o = P[k];
    if (o)
      P[k] = function (...a) {
        f.call(this, a);
        return o.apply(this, a);
      };
  };
  wrap('useProgram', ([p]) => (prog = p));
  wrap('bindVertexArray', ([v]) => {
    if (!v) vao = zero;
    else {
      vao = va.get(v);
      if (!vao) va.set(v, (vao = { a: {} }));
    }
    vao.sig = null;
  });
  const at = (i) => (vao.a[i] ??= { on: 0, s: '', d: 0 }),
    touch = () => (vao.sig = null);
  wrap('enableVertexAttribArray', ([i]) => {
    at(i).on = 1;
    touch();
  });
  wrap('disableVertexAttribArray', ([i]) => {
    at(i).on = 0;
    touch();
  });
  wrap('vertexAttribPointer', ([i, n, t, z, st]) => {
    at(i).s = `${n},${t},${+z},${st}`;
    touch();
  });
  wrap('vertexAttribIPointer', ([i, n, t, st]) => {
    at(i).s = `I${n},${t},${st}`;
    touch();
  });
  wrap('vertexAttribDivisor', ([i, d]) => {
    at(i).d = d;
    touch();
  });
  wrap('bindTexture', ([t, x]) => (bound[t] = x));
  const cube = (t) => (t >= 0x8515 && t <= 0x851a ? 0x8513 : t);
  for (const [k, i] of [
    ['texStorage2D', 2],
    ['texStorage3D', 2],
    ['texImage2D', 2],
    ['texImage3D', 2],
  ])
    wrap(k, (a) => {
      const x = bound[cube(a[0])];
      if (x) fmt.set(x, a[i]);
    });
  wrap('bindRenderbuffer', ([, r]) => (rb = r));
  wrap('renderbufferStorage', ([, f]) => rb && fmt.set(rb, f));
  wrap('renderbufferStorageMultisample', ([, n, f]) => rb && fmt.set(rb, f + 'x' + n));
  const F = () => {
    if (!FB) return null;
    let f = fb.get(FB);
    if (!f) fb.set(FB, (f = {}));
    return f;
  };
  wrap('bindFramebuffer', ([t, f]) => {
    if (t !== 0x8ca8) FB = f;
  });
  wrap('framebufferTexture2D', ([, a, , x]) => {
    const f = F();
    if (f) f[a] = x ? fmt.get(x) : '';
  });
  wrap('framebufferTextureLayer', ([, a, x]) => {
    const f = F();
    if (f) f[a] = x ? fmt.get(x) : '';
  });
  wrap('framebufferRenderbuffer', ([, a, , x]) => {
    const f = F();
    if (f) f[a] = x ? fmt.get(x) : '';
  });
  wrap('enable', ([c]) => {
    if (c === 3042) blend = true;
    if (c === 0x809e) a2c = true;
  });
  wrap('disable', ([c]) => {
    if (c === 3042) blend = false;
    if (c === 0x809e) a2c = false;
  });
  wrap('blendFunc', (a) => (bf = a.join()));
  wrap('blendFuncSeparate', (a) => (bf = a.join()));
  wrap('blendEquation', (a) => (be = a.join()));
  wrap('blendEquationSeparate', (a) => (be = a.join()));
  wrap('colorMask', (a) => (mask = a.map(Number).join('')));
  const draw = (mode) => {
    if (!L.on) return;
    if (!prog) return;
    if (!pid.has(prog)) {
      pid.set(prog, ++np);
      (L.progs ??= {})[np] = prog;
    }
    vao.sig ??= Object.entries(vao.a)
      .filter(([, q]) => q.on)
      .map(([i, q]) => `${i}:${q.s}/${q.d ? 1 : 0}`)
      .join(' ');
    const f = FB ? JSON.stringify(fb.get(FB)) : 'canvas';
    L.keys.push([L.frame, [pid.get(prog), vao.sig, f, blend ? bf + be : '', mask, mode > 3 ? 't' : mode ? 'l' : 'p', a2c].join('|'), L.who]);
  };
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) wrap(k, (a) => draw(a[0]));
  const ge = P.getExtension;
  P.getExtension = function (n) {
    const x = ge.call(this, n);
    if (n === 'WEBGL_multi_draw' && x && !x.__h) {
      x.__h = 1;
      for (const k of ['multiDrawElementsWEBGL', 'multiDrawElementsInstancedWEBGL', 'multiDrawArraysWEBGL']) {
        const o = x[k].bind(x);
        x[k] = (...a) => {
          draw(a[0]);
          return o(...a);
        };
      }
    }
    return x;
  };
};
const ds = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!ds.length) ds.push('dist');
fs.mkdirSync('work', { recursive: true });
const CITY = process.argv.find((a) => a.startsWith('--city='))?.slice(7);
/* the grey city, with what ?fit= takes: --city=kabul or --city=kabul&fit=tall,far,mid */ const at = CITY
  ? {
      lane: [12890, 5037, 1.55],
      avenue: [12908, 5234, 1.55],
      hill: [11800, 4700, 1.55],
      drive: [9010, 5476, 1.55, 10, 1],
      'night drive': [9010, 5476, 1.55, 20.5, 1],
    }
  : process.argv.includes('--valley')
    ? {
        foladi: [-7781, 4927, -0.95],
        'foladi night': [-7781, 4927, -0.95, 19.6],
        'foladi drive': [-4508, 2811, -0.95, 20.5, 1],
        kakrak: [1502, 4454, 0],
        'red city': [14250, -699, 0.76],
        plateau: [13990, -500, -0.42],
      }
    : { bazaar: [63, -213, 1.55], drive: [336, -242, 1.6], road: [-232, -77, 1.6], night: [63, -213, 1.55, 19.6], 'night drive': [250, -232, 1.6, 20.5, 1] };
const b = await launch();
const lru = (keys, frames) => {
  let m = new Map(),
    miss = 0,
    from = frames >> 1;
  for (const [f, k] of keys) {
    if (m.has(k)) {
      m.delete(k);
      m.set(k, 1);
      continue;
    }
    if (f >= from) miss++;
    if (m.size >= 96) {
      const drop = m.size - 64;
      let i = 0;
      for (const q of m.keys()) {
        if (i++ >= drop) break;
        m.delete(q);
      }
    }
    m.set(k, 1);
  }
  return miss / (frames - from);
};
for (const [i, d] of ds.entries()) {
  const s = await preview({ root: process.cwd(), logLevel: 'error', build: { outDir: path.resolve(d) }, preview: { port: 5376 + i, host: 'localhost' } }),
    p = await b.newPage({
      ...(process.env.SMALL /* without a graphics chip: the same recipes, but quicker to draw */
        ? { viewport: { width: 480, height: 270 } }
        : { viewport: { width: 1440, height: 812 }, deviceScaleFactor: 2 }),
    });
  await p.addInitScript(HOOK);
  await p.goto(s.resolvedUrls.local[0] + '?qa&t=10' + (CITY ? `&off=amir,heritage&city=${CITY}` : ''));
  await p.waitForFunction('window.__ready', null, { timeout: 200000 });
  if (process.argv.includes('--walk')) {
    const keys = await p.evaluate(async () => {
      const g = __game,
        e = g.engine,
        L = __rec;
      const er = e.render;
      e.render = function (dt) {
        L.frame++;
        er.call(this, dt);
      };
      g.player.teleport(63, -213, 1.55);
      g.player.camera.yaw = 1.55;
      await new Promise((r) => setTimeout(r, 4000));
      L.keys = [];
      L.frame = 0;
      L.on = true;
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' }));
      const out = [],
        ids = new Map();
      let t = 0;
      await new Promise((r) => {
        const f = () => {
          for (const q of L.keys.splice(0)) {
            if (!ids.has(q[1])) ids.set(q[1], ids.size);
            out.push([q[0], ids.get(q[1])]);
          }
          if (++t > 400) r();
          else setTimeout(f, 50);
        };
        f();
      });
      L.on = false;
      window.__at = [g.player.position.x, L.frame];
      return out;
    });
    const F = keys[keys.length - 1][0],
      W = 40;
    let m = new Map(),
      miss = 0,
      line = [];
    const cap = 96;
    let cur = 0,
      one = new Set(),
      top = 0;
    const fl = () => {
      line.push(`${top}/${(miss / W).toFixed(0)}`);
      miss = 0;
      top = 0;
    };
    for (const [f, k] of keys) {
      if (f !== cur) {
        top = Math.max(top, one.size);
        one = new Set();
        if (((f / W) | 0) !== ((cur / W) | 0)) fl();
        cur = f;
      }
      one.add(k);
      if (m.has(k)) {
        m.delete(k);
        m.set(k, 1);
        continue;
      }
      miss++;
      if (m.size >= cap) {
        let j = m.size - 64;
        for (const q of m.keys()) {
          if (j-- <= 0) break;
          m.delete(q);
        }
      }
      m.set(k, 1);
    }
    console.log(
      path.basename(d),
      'walk to x',
      await p.evaluate('__at'),
      'most recipes in a picture / made anew in each picture, every',
      W,
      'pictures:\n  ',
      line.join('  '),
      '\n   all together',
      new Set(keys.map((q) => q[1])).size,
    );
    await p.close();
    await s.close();
    continue;
  }
  for (const [n, a] of Object.entries(at)) {
    const keys = await p.evaluate(async ([x, z, yaw, hour, car]) => {
      const g = __game,
        e = g.engine,
        R = e.renderer,
        L = __rec;
      if (!window.__hk) {
        window.__hk = 1;
        const dr = R.renderBufferDirect;
        R.renderBufferDirect = function (c, s, ge, m, o, k) {
          let q = o;
          while (q.parent && q.parent !== e.scene) q = q.parent;
          const w = L.who;
          L.who =
            (s === null ? 'S ' : 'W ') +
            (q.name || q.type).replace(/[\d_:-]+.*$/, '').replace(/^npc.*/, 'npc') +
            '/' +
            (o.name || o.type).replace(/\d+/g, '#').replace(/:.*/, '') +
            '/' +
            (m.name || m.type).replace(/Mesh|Material/g, '');
          dr.call(R, c, s, ge, m, o, k);
        };
        const er = e.render;
        e.render = function (dt) {
          L.frame++;
          er.call(this, dt);
        };
      }
      if (hour) g.sky.set(hour);
      g.player.teleport(x, z, yaw);
      g.player.camera.yaw = yaw;
      if (car) {
        const r = g.world.nearestRoad(x, z, 400),
          q = r.road.p;
        const X = q[r.k],
          Z = q[r.k + 2];
        ['corolla', 'hilux', 'police', 'van', 'jingle', 'motorbike', 'zarang', 'taxi'].forEach((k, i) => {
          try {
            g.vehicles.spawn(k, { x: x + 9 + i * 6, z: z + (i % 2 ? 2.6 : -2.6), yaw: i % 2 ? yaw : yaw + Math.PI, id: 'q' + i });
          } catch (e) {
            console.log(k, e.message);
          }
        });
        const v = g.vehicles.spawn('corolla', { x, z, yaw, id: 'mine' });
        g.vehicles.enter(v);
      }
      await new Promise((r) => setTimeout(r, 6000));
      L.keys = [];
      L.frame = 0;
      L.on = true;
      await new Promise((r) => {
        const f = () => (L.frame >= 40 ? r() : setTimeout(f, 20));
        f();
      });
      L.on = false;
      return L.keys;
    }, a);
    const F = Math.max(...keys.map((q) => q[0])),
      per = [];
    for (let f = 1; f <= F; f++) per.push(new Set(keys.filter((q) => q[0] === f).map((q) => q[1])).size);
    const all = new Set(keys.map((q) => q[1]));
    if (process.argv.includes('--list')) await p.screenshot({ path: `work/recipes-${path.basename(d)}-${n}.png` });
    console.log(
      `${path.basename(d).padEnd(12)} ${n.padEnd(8)} recipes in one picture ${Math.min(...per)} to ${Math.max(...per)}, in 40 pictures ${all.size}; made anew ${lru(keys, F).toFixed(1)} in every picture${Math.max(...per) > 90 ? '  TOO MANY' : ''}`,
    );
    if (process.argv.includes('--list')) {
      fs.writeFileSync(
        `work/progs-${path.basename(d)}-${n}.json`,
        JSON.stringify(
          await p.evaluate(() => {
            const o = {};
            for (const [i, q] of Object.entries(__rec.progs)) {
              const t = __game.engine.renderer.info.programs.find((x) => x.program === q);
              o[i] = t ? { name: t.name, key: t.cacheKey } : null;
            }
            return o;
          }),
        ),
      );
      const w = {};
      for (const [, k, o] of keys) (w[k] ??= new Set()).add(o);
      const pr = {};
      for (const [k, o] of Object.entries(w)) {
        const q = k.split('|');
        (pr[[...o].slice(0, 3).join(' + ')] ??= []).push(q[0] + ' ' + q.slice(1).join('|'));
      }
      fs.writeFileSync(
        `work/recipes-${path.basename(d)}-${n}.txt`,
        Object.entries(pr)
          .sort((a, b) => b[1].length - a[1].length)
          .map(([o, l]) => `${l.length}  ${o}\n${l.map((x) => '      ' + x).join('\n')}`)
          .join('\n'),
      );
    }
  }
  await p.close();
  await s.close();
}
await b.close();
process.exit(0);
