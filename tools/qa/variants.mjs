// What the parts of a surface's shader cost: node tools/qa/variants.mjs [terrain in:trees ...] [--t 1] [--rounds 6] [--places yard,road] [--only words]   needs a graphics chip and a computer that does nothing else
// Draws the same place with the surface as it is and with one part of its shader left out, in turn, so a warm chip changes nothing.
import fs from 'fs';
import path from 'path';
import { build, preview } from 'vite';
process.env.QUIET_OK = '1';
const { launch, alone } = await import('./browser.mjs'),
  ROOT = path.resolve(import.meta.dirname, '../..'),
  dist = path.resolve(ROOT, 'work/variants-dist'),
  opt = (k, d) => {
    const i = process.argv.indexOf(k);
    return i > 0 ? process.argv.splice(i, 2)[1] : d;
  },
  hour = opt('--t', '1'),
  rounds = +opt('--rounds', '6'),
  only = opt('--only', ''),
  where = opt('--places', 'yard,path,road,river,bazaar').split(','),
  names = process.argv.slice(2).length ? process.argv.slice(2) : ['terrain'];
/** where mission one goes: x, height over the ground, z, then what the eye looks at */
const PLACES = {
  yard: [-640, 1.9, -587, -600, 1.2, -540],
  path: [-626, 1.9, -564, -600, 1.2, -500],
  road: [-321, 1.9, -164, -270, 1.2, -164],
  river: [-245, 1.9, -130, -215, 1.2, -112],
  bazaar: [-154, 1.9, -132, -125, 1.2, -154],
  /* on the road from Bamyan to the Foladi valley: he stands there too, because the ground is loaded round him */
  west: [-2600, 1600],
  fields: [-3100, 1900],
  foladi: [-3560, 2180],
  /* the gunfight at the police post in mission two, towards each fire */
  posteast: ['s02_latif', 6, 249, 1.9, -235, 299, 1.6, -237.8],
  postwest: ['s02_latif', 6, 256, 1.9, -236.5, 205, 1.6, -227.1],
};
await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: dist }, preview: { port: 5312, host: 'localhost' } }),
  url = server.resolvedUrls.local[0].replace(/\/$/, ''),
  free = await alone('variants.mjs');
let b;
try {
  b = await launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 812 }, deviceScaleFactor: 2 }),
    p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  p.on(
    'console',
    (m) =>
      (m.type() === 'error' || /^shaders in/.test(m.text())) &&
      console.log(m.type() === 'error' ? 'ERROR' : '', m.text().slice(0, m.type() === 'error' ? 600 : 4000)),
  );
  /* which shaders may leave out points: the chip can't rely on them to hide what is behind */
  await p.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype,
      drop = P.deleteShader;
    P.deleteShader = function (s) {
      if (s) s.cuts = /discard/.test(this.getExtension('WEBGL_debug_shaders')?.getTranslatedShaderSource(s) ?? '');
      return drop.call(this, s);
    };
  });
  await p.goto(`${url}/?qa&t=${hour}&cam=${PLACES.yard}`);
  await p.waitForFunction('window.__ready', null, { timeout: 300000 });
  for (const [place, cam] of Object.entries(PLACES).filter(([k]) => where.includes(k))) {
    const far = cam.length < 3,
      fight = typeof cam[0] === 'string';
    if (fight) {
      await p.evaluate(([id, step]) => {
        const g = window.__game;
        g.paused = false;
        g.engine.dynamic = false;
        if (g.missions.active !== id) g.missions.start(id, step);
      }, cam);
      await p.waitForTimeout(70000);
      await p.evaluate(() => (window.__game.player.camera.mode = 'free'));
    }
    await p.evaluate(
      (c) => {
        const g = window.__game;
        if (c.length < 3) {
          const r = g.world.nearestRoad(c[0], c[1], 512),
            q = r.road.p,
            k = Math.min(r.k, q.length - 6),
            a = [q[k], q[k + 2]],
            l = Math.hypot(q[k + 3] - a[0], q[k + 5] - a[1]),
            [x, z] = [(q[k + 3] - a[0]) / l, (q[k + 5] - a[1]) / l];
          g.player.teleport(a[0], a[1], Math.atan2(x, z));
          c = [a[0] - 5 * x, 2.2, a[1] - 5 * z, a[0] + 20 * x, 1.2, a[1] + 20 * z];
        }
        g.paused = false;
        g.engine.dynamic = false;
        g.sky.frozen = true;
        window.__cam.splice(0, 6, ...c);
      },
      fight ? cam.slice(2) : cam,
    );
    await p.waitForTimeout(far ? 60000 : 6000);
    fs.mkdirSync('out', { recursive: true });
    await p.screenshot({ path: `out/${place}.jpg`, type: 'jpeg', quality: 80 });
    for (const name of names) {
      const r = await p.evaluate(measure, [name, rounds, only]);
      console.log(`\n${place}, ${name}: ${r.full.toFixed(1)} ms a whole picture, ${r.lamps} lamps. Saved`);
      for (const [k, v] of Object.entries(r.out).sort((a, b) => b[1] - a[1])) console.log(`  ${v.toFixed(2).padStart(6)} ms  ${k}`);
    }
  }
} finally {
  await b?.close();
  await server.close();
  free();
}
process.exit(0);

/** In the page. */
async function measure([name, rounds, only]) {
  const g = window.__game,
    e = g.engine,
    S = g.scene,
    gl = e.renderer.getContext(),
    px = new Uint8Array(4),
    list = [];
  const all = name === 'everything' ? S : name.startsWith('in:') && S.children.find((o) => (o.name || o.children[0]?.name) === name.slice(3));
  (all || S).traverse((o) => o.isMesh && (all || o.name === name) && !Array.isArray(o.material) && list.push([o, o.material]));
  const mats = [...new Set(list.map(([, m]) => m))].filter((m) => m.isMeshStandardMaterial || (all && m.isMeshBasicMaterial)),
    nap = (ms) => new Promise((r) => setTimeout(r, ms)),
    time = (k = 8) => {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const a = performance.now();
      for (let i = 0; i < k; i++) e.render(0.0167);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return (performance.now() - a) / k;
    },
    from = new Map(),
    other = (key, edit, less = []) => {
      const made = new Map(
        mats.map((m) => {
          const notes = m.userData;
          m.userData = {};
          const c = m.clone();
          m.userData = notes;
          c.defines = { ...m.defines };
          for (const d of less) d[0] === '+' ? (c.defines[d.slice(1)] = '') : delete c.defines[d];
          c.userData = m.userData;
          c.onBeforeCompile = (s, r) => {
            m.onBeforeCompile(s, r);
            const was = s.fragmentShader;
            s.fragmentShader = edit(was, s);
            if (!less.length && was === s.fragmentShader && name === 'terrain') console.error('nothing changed:', key);
          };
          c.customProgramCacheKey = () => m.customProgramCacheKey() + key;
          from.set(c, m);
          return [m, c];
        }),
      );
      return [() => list.forEach(([o, m]) => (o.material = made.get(m) ?? m)), () => list.forEach(([o, m]) => (o.material = m))];
    },
    same = (s) => s,
    off = (cond) => (s) => s.replace(cond, 'if(false)'),
    light = { probes: ['+NO_PROBE'], 'light thrown back': ['BOUNCE'], 'soft shadow edges': ['SOFT_SHADOW'], 'snow and tracks': ['SNOW', 'TRACKS'] },
    T = { 'all of it': [() => list.forEach(([o]) => (o.visible = false)), () => list.forEach(([o]) => (o.visible = true))] };
  const seen = new Map(list.map(([o]) => [o, o.visible]));
  T['all of it'][1] = () => list.forEach(([o]) => (o.visible = seen.get(o)));
  for (const [k, d] of Object.entries(light)) T[k] = other(k, same, d);
  const lamps = [];
  S.traverseVisible((o) => (o.isPointLight || o.isSpotLight) && o.intensity > 0 && lamps.push([o, o.intensity]));
  T['lamps, on everything'] = [() => lamps.forEach(([o]) => (o.intensity = 0)), () => lamps.forEach(([o, i]) => (o.intensity = i))];
  const fires = list.map(([o]) => o).filter((o) => o.name === 'fire' && o.geometry.attributes.aQ);
  ['flames', 'smoke', 'sparks', 'halos'].forEach((word, kind) => {
    const q = fires.map((o) => [o.geometry.attributes.aQ, o.geometry.attributes.aQ.array.slice()]),
      put = (f) => () =>
        q.forEach(([a, was]) => {
          for (let i = 0; i < was.length; i += 4) a.array[i + 3] = f && was[i] === kind ? 0 : was[i + 3];
          a.clearUpdateRanges();
          a.needsUpdate = true;
        });
    if (fires.length) T[`fire: ${word}`] = [put(true), put(false)];
  });
  if (all) {
    const by = {};
    for (const [o, m] of list) (by[`${o.name || 'no name'} (${m.name}${m.transparent ? ', see-through' : ''})`] ??= []).push([o, o.visible]);
    for (const [k, l] of Object.entries(by)) T['only ' + k] = [() => l.forEach(([o]) => (o.visible = false)), () => l.forEach(([o, v]) => (o.visible = v))];
  }
  if (name !== 'terrain') {
    const lit = '#include <lights_fragment_begin>';
    T['all light on it'] = other('dark', (s) =>
      s
        .replace(
          lit,
          'IncidentLight directLight; vec3 iblIrradiance=vec3(0.), radiance=vec3(0.), irradiance=vec3(.2), clearcoatRadiance=vec3(0.), geometryClearcoatNormal=normal, geometryPosition=-vViewPosition, geometryNormal=normal, geometryViewDir=normalize(vViewPosition);',
        )
        .replace('#include <lights_fragment_maps>', ''),
    );
  }
  if (name === 'terrain') {
    const cut = (s) => {
      const a = s.indexOf('vec2 uvw=(vWp.xz-uAt.xy)'),
        z = s.indexOf('gN=normalize(tn*max', a),
        end = s.indexOf(';', z);
      return a < 0 || z < 0 ? s : s.slice(0, a) + 'vec3 tn=vec3(0.,1.,0.); diffuseColor.rgb*=vec3(.3,.25,.2); gR=.9; gAO=1.; gN=tn;' + s.slice(end + 1);
    };
    T['its own look, only light and fog stay'] = other('look', cut);
    const swap = (a, b) => (s) => s.replace(a, b),
      fn = (head, body) => (s) => {
        const i = s.indexOf(head);
        return i < 0 ? s : s.slice(0, i + head.length) + body + s.slice(i + head.length);
      };
    T.rock = other('rock', off('if(rock>.02)'));
    T.fields = other('fields', off('if(f1>.02)'));
    T['stones, mud and tracks of open ground'] = other('open', off('if(open_>.05)'));
    T['no look under the roads'] = other('under', swap('if(((b>>k)&1)==1)', 'if(false)'));
    T['pictures of all layers'] = other(
      'lay',
      fn(
        'void lay(int i, vec2 p, float far, float w, inout vec4 c, inout vec4 n, inout float tw){',
        ' if(w<.02) return; c+=vec4(uAvg[i],.8)*w; n+=vec4(.5,.5,1.,1.)*w; tw+=w; return;',
      ),
    );
    T['every layer once, not at two sizes'] = other('once', (s) =>
      s.replace(
        'vec4 b=texture(tCol,vec3(q.yx*.137+.3,i)), a=vec4(uAvg[i],b.a), mb=texture(tNor,vec3(q*.137+.3,i)), ma=vec4(.5,.5,1.,mb.a);',
        'vec4 b=vec4(uAvg[i],.8), a=b, mb=vec4(.5,.5,1.,1.), ma=mb;',
      ),
    );
    T['all noise'] = other('ns', fn('float ns(vec2 p){', ' return .5;'));
    T['all pebbles'] = other('pebble', fn('vec4 pebble(vec2 p, float dens){', ' return vec4(0.);'));
    T.gullies = other('hill', off('if(hill>.01)'));
    T['edges of the plots'] = other('edge', off('if(A.r>.29)'));
    const at = mats[0].userData.maps,
      x = gl.getExtension('EXT_texture_filter_anisotropic'),
      slant = (k) => () => {
        for (const t of [at.tCol, at.tNor]) {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D_ARRAY, e.renderer.properties.get(t.value).__webglTexture);
          gl.texParameterf(gl.TEXTURE_2D_ARRAY, x.TEXTURE_MAX_ANISOTROPY_EXT, k);
        }
        e.renderer.resetState();
      };
    for (const k of [1, 2, 4]) T[`slant filter ${k} instead of 8`] = [slant(k), slant(8)];
  }
  const x = gl.getExtension('EXT_texture_filter_anisotropic'),
    slanted = new Set();
  g.scene.traverse((o) => {
    for (const m of [o.material].flat())
      for (const u of Object.values((m && e.renderer.properties.get(m).uniforms) || {}))
        for (const t of [u?.value].flat()) if (t?.isTexture && t.anisotropy > 1) slanted.add(t);
  });
  const filter = (k) => () => {
    for (const t of slanted) {
      const q = e.renderer.properties.get(t).__webglTexture,
        to = t.isDataArrayTexture || t.isCompressedArrayTexture ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
      if (!q) continue;
      gl.bindTexture(to, q);
      gl.texParameterf(to, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(k, t.anisotropy));
    }
    e.renderer.resetState();
  };
  for (const k of [2, 4]) T[`slant filter ${k} on every surface`] = [filter(k), filter(16)];
  {
    /* the order in which solid things are drawn: the same shaders one after the other, as in core/gate.ts, or others */
    const R = e.renderer,
      prog = (m) => R.properties.get(m).currentProgram,
      id = (a) => prog(a.material)?.id ?? 0,
      cuts = (a) => +!!(prog(a.material)?.fragmentShader?.cuts || a.material.alphaTest > 0);
    let was = new Map(),
      now = new Map(),
      frame = -1;
    /** how near the nearest thing with this shader is: from the picture before */
    const near = (a) => {
      if (R.info.render.frame !== frame) [was, now, frame] = [now, new Map(), R.info.render.frame];
      const k = id(a);
      now.set(k, Math.min(now.get(k) ?? Infinity, a.z));
      return was.get(k) ?? 0;
    };
    const sort =
        (...keys) =>
        (a, b) => {
          let d = a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder;
          for (const k of keys) d ||= k(a) - k(b);
          return d || a.material.id - b.material.id || a.materialVariant - b.materialVariant || a.z - b.z || a.id - b.id;
        },
      z = (a) => a.z,
      back = () => R.setOpaqueSort(sort(id));
    back();
    const first = new Map();
    list.forEach(([o]) => prog(o.material) && first.set(prog(o.material).id, first.get(prog(o.material).id) ?? first.size));
    const scene = (a) => first.get(id(a)) ?? 999,
      O = {
        'order: the same, made anew': [id],
        'order: the nearest shader first': [near, id],
        'order: what leaves out points first': [(a) => -cuts(a), id],
        'order: as the things lie in the scene': [scene],
      };
    const [on, off] = other('same2', same, ['+SAME']),
      old = (a) => prog(from.get(a.material) ?? a.material)?.id ?? 0;
    T['nothing changed, new materials in the old order'] = [() => (on(), R.setOpaqueSort(sort(old))), () => (off(), back())];
    const says = new Map();
    for (const [o] of list)
      if (o.visible && prog(o.material))
        says.set(id(o), `${says.get(id(o)) ? '' : (o.name || o.parent?.name || '?') + '/' + o.material.name}${says.get(id(o)) ?? ''}`);
    const show = (f) =>
        [...says]
          .sort((a, b) => f(a[0]) - f(b[0]))
          .map(([k, n]) => `${n}${[...l0].some(([o]) => id(o) === k && cuts(o)) ? '*' : ''}`)
          .join(', '),
      l0 = list;
    console.log(
      'shaders in the game order:',
      show((k) => k),
    );
    console.log(
      'shaders in the scene order:',
      show((k) => first.get(k)),
    );
    for (const [k, l] of Object.entries(O)) T[k] = [() => R.setOpaqueSort(sort(...l)), back];
    const l = list.filter(([o]) => o.visible && prog(o.material));
    console.log(
      'shaders in the scene that leave out points:',
      new Set(l.filter(([o]) => cuts({ material: o.material })).map(([o]) => prog(o.material).id)).size,
      'of',
      new Set(l.map(([o]) => prog(o.material).id)).size,
    );
  }
  T['nothing changed, to see how sure these numbers are'] = other('same', same, ['+SAME']);
  /* asked by the camera thread: the test that lets people and leaves dissolve in front of the lens, while nobody dissolves */
  const dissolve = (who) => (s) =>
    s.replace('void main() {', 'uniform vec4 uTGone[4]; uniform float uTNear;\nvoid main() {').replace(
      '#include <lights_fragment_begin>',
      `#if defined(USE_CSM) && (${who.map((w) => `defined(${w})`).join(' || ')})
 { float nK = 0.0;
  #ifdef PERSON
   for (int i = 0; i < 4; i++) { vec2 nO = modelMatrix[3].xz - uTGone[i].xy; if (dot(nO, nO) < 0.06) nK = max(nK, uTGone[i].w); }
  #else
   float nW = abs(uTNear); if (nW > 0.0) nK = 1.0 - smoothstep(nW * 0.55, nW, vViewPosition.z);
  #endif
  if (nK > 0.0 && 1.0 - nK <= fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
 }
#endif
#include <lights_fragment_begin>`,
    );
  if (all) T['the ground under roads is worked out too'] = other('under', (s) => s.replace('if(((b>>k)&1)==1)', 'if(false)'));
  /* the same for pillars and hanging cloth in the shader of all houses */
  T['test for pillars on the houses'] = other('post', (t, s) => {
    if (!t.includes('diffuseColor.rgb*=tcol;')) return t;
    const c = g.camera ?? e.camera,
      at = c.position;
    s.uniforms.uTHim = { value: [at.x, at.y - 0.6, at.z, 0.45] };
    s.uniforms.uTPost = { value: [at.x + 900, at.z, 0.4, 1, at.x - 900, at.z, 0.4, 1] };
    return t.replace('void main() {', 'uniform vec4 uTHim, uTPost[2];\nvoid main() {').replace(
      'diffuseColor.rgb*=tcol;',
      `if(uTHim.w>0.){ float nK=0.,fl=uTHim.y-1.675*uTHim.w;
        if(dot(normalize(vNormal),viewMatrix[1].xyz)<.7) for(int i=0;i<2;i++) nK=max(nK,uTPost[i].w*(1.-smoothstep(uTPost[i].z-.12,uTPost[i].z,distance(vWp.xz,uTPost[i].xy)))*smoothstep(fl+.02,fl+.1,vWp.y)*(1.-smoothstep(fl+2.4,fl+2.9,vWp.y)));
        if(nK>0.&&1.-nK<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; }
      diffuseColor.rgb*=tcol;`,
    );
  });
  T['dissolve test on people'] = other('gone1', dissolve(['PERSON']));
  T['dissolve test on leaves'] = other('gone2', dissolve(['PLANT']));
  T['dissolve test on people and leaves'] = other('gone3', dissolve(['PERSON', 'PLANT']));
  if (name === 'in:trees') T['the nearest far trees first'] = [() => (e.view.anyOrder = true), () => (e.view.anyOrder = false)];
  for (const k in T) if (!k.match(only)) delete T[k];
  g.paused = true;
  /* every shader is made before the clock runs */ for (const [k, [on, back]] of Object.entries(T)) {
    if (/^(only|slant|all of)/.test(k)) continue;
    on();
    const late = () => list.filter(([o]) => o.visible && o.gateAsked && o.gateOk !== o.material).length;
    for (let i = 0; i < 400 && (i < 5 || late()); i++) {
      e.render(0.0167);
      await nap(100);
    }
    if (late()) console.error(`${k}: ${late()} of ${list.length} have no shader yet`);
    back();
  }
  time(12);
  /* hundreds of things: only those that cost something at a first look are timed properly */ for (const [k, [on, back]] of Object.entries(T)) {
    if (!k.startsWith('only ')) continue;
    const a = time(4);
    on();
    time(1);
    const v = time(4);
    back();
    if (a - v < 0.5) delete T[k];
  }
  const out = {},
    base = [];
  for (const [k, [on, back]] of Object.entries(T)) {
    const all = [];
    for (let i = 0; i < rounds; i++) {
      const a = time();
      on();
      time(2);
      const v = time();
      back();
      time(2);
      const c = time();
      base.push(a, c);
      all.push((a + c) / 2 - v);
    }
    all.sort((x, y) => x - y);
    out[k] = (all[(rounds - 1) >> 1] + all[rounds >> 1]) / 2;
  }
  g.paused = false;
  base.sort((x, y) => x - y);
  return { full: base[base.length >> 1], out, lamps: lamps.length };
}
