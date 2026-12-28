/** The hills around the lakes out to 25 km, from far.bin and far.webp (tools/geo/amir.py), and those one really sees, up to 5 km off, from the finer ring files (tools/geo/amir_ring.py). Loaded on the first trip. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { divide } from '../../core/parts';
import { inflate, tileAt, tileKey } from '../valley/format';
import { noise } from '../../core/noise';
import { ROW } from './data';
import { get } from '../../core/get';
/** Middle, knots per side and metres between them, as the tool writes them. */
const X0 = 2560,
  Z0 = 17408,
  N = 1025,
  GAP = 50,
  HALF = ((N - 1) * GAP) / 2;
/** heights: two f32 for lowest and highest, then low and high bytes of the differences to the knots beside and above */
function heights(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset),
    lo = v.getFloat32(0, true),
    k = (v.getFloat32(4, true) - lo) / 65535,
    S = N * N,
    q = new Uint16Array(S),
    h = new Float32Array(S);
  for (let o = 0; o < S; o++) {
    const up = o >= N ? q[o - N] : 0,
      left = o % N ? q[o - 1] : 0,
      corner = o >= N && o % N ? q[o - N - 1] : 0;
    q[o] = b[8 + o] + (b[8 + S + o] << 8) + up + left - corner;
    h[o] = lo + q[o] * k;
  }
  return h;
}
/** The square round the lakes with a dot every 8 m in its pictures and a height every 16 m (tools/geo/amir_ring.py). */
const RX = -5632,
  RZ = 9216,
  RING = 16384,
  RN = 1025,
  RGAP = 16,
  inRing = (x: number, z: number) => x > RX && z > RZ && x < RX + RING && z < RZ + RING;
/** Lines of the outer grid along one axis: the edges of the square, and wider and wider out to the end. */
function lines(a: number, mid: number) {
  const out: number[] = [],
    b = a + RING;
  for (let x = a; x <= b; x += 256) out.push(x);
  for (const s of [-1, 1]) {
    let x = s < 0 ? a : b,
      d = 140;
    const end = mid + s * HALF;
    while (Math.abs(end - x) > d * 1.6) {
      x += s * d;
      d = Math.min(420, d * 1.06);
      out.push(x);
    }
    out.push(end);
  }
  return out.sort((p, q) => p - q);
}
/** Heights of the square: the lowest as f32, then low and high bytes of the differences to the knots beside and above, in 2 cm. */
function ringHeights(b: Uint8Array) {
  const lo = new DataView(b.buffer, b.byteOffset).getFloat32(0, true),
    S = RN * RN,
    h = new Float32Array(S),
    row = new Uint16Array(RN);
  for (let k = 0, o = 0; k < RN; k++) {
    let left = 0,
      corner = 0;
    for (let i = 0; i < RN; i++, o++) {
      const up = row[i],
        c = (b[4 + o] + (b[4 + S + o] << 8) + left + up - corner) & 0xffff;
      corner = up;
      left = row[i] = c;
      h[o] = lo + c / 50;
    }
  }
  return h;
}
/** The ground of the square outside the tiles in pieces of 256 m. step: the knots from one corner to the next, 1 to 8, for each piece (tools/geo/amir_ring_sight.py): fine where it makes a line against the sky or the mountains behind. A skirt hides the seam to a piece of another step. */
function ringMesh(h: Float32Array, step: Uint8Array, has: (x: number, z: number) => boolean) {
  const B = 16,
    M = (RN - 1) / B,
    p: number[] = [],
    ix: number[] = [],
    key: number[] = [];
  for (let bk = 0; bk < M; bk++)
    for (let bi = 0; bi < M; bi++) {
      const x0 = RX + bi * 256,
        z0 = RZ + bk * 256,
        o0 = bk * B * RN + bi * B;
      if (has(x0 + 128, z0 + 128)) continue;
      const at = (i: number, k: number) => h[o0 + k * RN + i];
      const s = step[bk * M + bi],
        /** the same ground goes on there */ on = (a: number, b: number) =>
          a >= 0 && b >= 0 && a < M && b < M && step[b * M + a] === s && !has(RX + a * 256 + 128, RZ + b * 256 + 128),
        W = on(bi - 1, bk) ? 1 : 0,
        E = on(bi + 1, bk) ? 1 : 0,
        U = on(bi, bk - 1) ? 1 : 0,
        D = on(bi, bk + 1) ? 1 : 0,
        V = B / s + 3,
        o = p.length / 3,
        q = (bk >> 2) * 16 + (bi >> 2);
      for (let k = 0; k < V; k++)
        for (let i = 0; i < V; i++) {
          const a = Math.min(B, Math.max(0, (i - 1) * s)),
            b = Math.min(B, Math.max(0, (k - 1) * s));
          p.push(x0 + a * RGAP, at(a, b) - (i && k && i < V - 1 && k < V - 1 ? 0 : 30), z0 + b * RGAP);
        }
      for (let k = U; k < V - 1 - D; k++)
        for (let i = W; i < V - 1 - E; i++) {
          const a = o + k * V + i;
          ix.push(a, a + V, a + 1, a + 1, a + V, a + V + 1);
          key.push(q, q);
        }
    }
  const pos = Float32Array.from(p),
    geo = new THREE.BufferGeometry(),
    r = divide(pos, ix, [ix.length], Uint16Array.from(key), 256),
    up = new Int8Array((pos.length / 3) * 4);
  for (let i = 1; i < up.length; i += 4) up[i] = 127; /* the true ones come from the picture */
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(up, 4, true));
  geo.setIndex(new THREE.BufferAttribute(r.i, 1));
  geo.userData.parts = r.parts;
  return geo;
}
/** Colour and shape of the square from its two pictures; what is finer than 8 m is made here. soft: how many steps coarser the pictures are read, for ground whose corners lie far apart; only near, where the full ground is about to come. */
function ringLook(tN: THREE.Texture, tC: THREE.Texture, soft: number) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.name = 'amir_hills';
  m.userData.snow = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRN: { value: tN }, tRC: { value: tC }, uSoft: { value: soft } });
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvec3 vWp; uniform sampler2D tRN,tRC; uniform float uSoft; vec4 pic(sampler2D t,vec2 p){ if(uSoft<.5) return texture2D(t,p); vec2 a=dFdx(p)*2048., b=dFdy(p)*2048.; return textureLod(t,p,max(uSoft*smoothstep(1900.,1300.,length(vViewPosition)),.5*log2(max(dot(a,a),dot(b,b))+1e-6))); } ${noise('n3')} uniform vec4 gSeason;`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `vWp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz; vec2 fu=(vWp.xz-vec2(${RX}.,${RZ}.))/${RING}.; float wd=length(vViewPosition), dot_=wd*.0009, fine=1.-smoothstep(900.,3200.,wd), fine2=1.-smoothstep(150.,700.,wd);
        vec3 nn=pic(tRN,fu).xyz; vec3 fn=vec3(nn.x*2.-1.,0.,nn.z*2.-1.); fn.y=sqrt(max(.02,1.-dot(fn.xz,fn.xz))); float wall=smoothstep(.15,.6,nn.y); vec3 fcx=pic(tRC,fu).rgb;
        /* far off these are finer than a pixel and only their mean is left */ float a0=n3(vWp.xz*.037)*.6+n3(vWp.xz*.11+3.)*.4, b0=fine2>.01?n3(vWp.xz*.31)*.6+n3(vWp.xz*.9+5.)*.4:.5; vec2 side=normalize(vec2(-fn.z,fn.x)+1e-4); float along=abs(fn.x)>abs(fn.z)?vWp.z:vWp.x;
        /* the walls: thin flat beds that step out, crossed by upright cracks */
        float high=smoothstep(560.,700.,vWp.y), bed=(dot_<3.2?mix(.5,n3(vec2(vWp.y*.19+a0*1.2,3.)),1.-smoothstep(1.4,3.2,dot_)):.5)*.55+(dot_<1.?mix(.5,n3(vec2(vWp.y*.52+a0*2.,9.)),1.-smoothstep(.4,1.,dot_)):.5)*.45, crack=wall>0.?smoothstep(.40,.10,abs(n3(vec2(along*.045,vWp.y*.006+1.))-.5)*4.)*.6+(dot_<1.6?smoothstep(.3,.05,abs(n3(vec2(along*.13,vWp.y*.012+7.))-.5)*4.)*.4*(1.-smoothstep(.7,1.6,dot_)):0.):0.;
        fcx*=mix((.86+.28*a0)*mix(1.,.84+.32*b0,fine2),(.74+.52*mix(bed,.5,high*.65))*(1.-(.50+.14*high)*crack)*mix(1.,.72+.56*n3(vec2(along*.021,vWp.y*.004+4.)),high),wall);
        fcx*=mix(vec3(.66,.64,.565),vec3(.95,.87,.81),wall);
        fn=normalize(fn+(fine*(1.-wall)>0.?vec3(n3(vWp.xz*.05)-.5,0.,n3(vWp.xz*.05+40.)-.5)*.34*fine*(1.-wall)*smoothstep(.0,.12,1.-fn.y):vec3(0.))+vec3(side.x,0.,side.y)*(crack-.3)*(.5+.5*high)*wall+vec3(0.,(bed-.5)*.7*(1.-.7*high),0.)*wall);
        fcx=mix(fcx,mix(vec3(max(fcx.r,fcx.g*1.14),fcx.g,min(fcx.b,fcx.g*.68)),vec3(max(fcx.r,fcx.g*1.26),fcx.g*.96,min(fcx.b,fcx.g*.7)),gSeason.y),max(gSeason.x*.8,gSeason.y)*.6*(1.-wall));
        diffuseColor.rgb*=fcx; gSnowK=vec4(normalize(fn+vec3(0.,.25*(1.-wall),0.)),1.);`,
      )
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=.3; material.specularF90=.1;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(fn,0.)).xyz);');
  };
  return m;
}
export async function farHills(g: Game) {
  const base = `${import.meta.env.BASE_URL}data/amir/`,
    T = new THREE.TextureLoader(),
    [h, ct, rh, step, rn, rc] = await Promise.all([
      get(base + 'far.bin')
        .then((r) => {
          if (!r.ok) throw new Error('far.bin ' + r.status);
          return inflate(r);
        })
        .then(heights),
      T.loadAsync(base + 'far.webp'),
      get(base + 'ring_h.bin')
        .then((r) => {
          if (!r.ok) throw new Error('ring_h.bin ' + r.status);
          return inflate(r);
        })
        .then(ringHeights),
      get(base + 'ring_s.bin').then(async (r) => {
        if (!r.ok) throw new Error('ring_s.bin ' + r.status);
        return new Uint8Array(await r.arrayBuffer());
      }),
      T.loadAsync(base + 'ring_n.webp'),
      T.loadAsync(base + 'ring_c.webp'),
    ]);
  const at = (x: number, z: number) => {
    const a = Math.min(N - 1.001, Math.max(0, (x - X0 + HALF) / GAP)),
      b = Math.min(N - 1.001, Math.max(0, (z - Z0 + HALF) / GAP)),
      i = a | 0,
      k = b | 0,
      u = a - i,
      w = b - k,
      o = k * N + i;
    return (h[o] * (1 - u) + h[o + 1] * u) * (1 - w) + (h[o + N] * (1 - u) + h[o + N + 1] * u) * w;
  };
  const mine = g.world.valley!.tiles.filter((t) => t[1] >= ROW),
    tiles = new Set(mine.map(([i, k]) => tileKey(i, k))),
    has = (x: number, z: number) => tiles.has(tileKey(tileAt(x), tileAt(z)));
  const xs = lines(RX, X0),
    zs = lines(RZ, Z0),
    W = xs.length,
    H = zs.length,
    p = new Float32Array(W * H * 3);
  for (let k = 0; k < H; k++)
    for (let i = 0; i < W; i++) {
      const o = (k * W + i) * 3;
      p[o] = xs[i];
      p[o + 1] = at(xs[i], zs[k]);
      p[o + 2] = zs[k];
    }
  const ix: number[] = [],
    key: number[] = [];
  for (let k = 0; k < H - 1; k++)
    for (let i = 0; i < W - 1; i++) {
      const x = (xs[i] + xs[i + 1]) / 2,
        z = (zs[k] + zs[k + 1]) / 2;
      if (inRing(x, z)) continue;
      const a = k * W + i,
        q = Math.min(7, Math.floor((z - Z0 + HALF) / (HALF / 4))) * 8 + Math.min(7, Math.floor((x - X0 + HALF) / (HALF / 4)));
      ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
      key.push(q, q);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  {
    const r = divide(p, ix, [ix.length], Uint16Array.from(key), 64);
    geo.setIndex(new THREE.BufferAttribute(r.i, 1));
    geo.userData.parts = r.parts;
  }
  /* where a slope comes near the top of its hill: there the photos show a wall of rock, which 50 m knots smooth away */
  const cap = new Uint8Array(N * N);
  {
    const R = 7,
      pass = (a: Float32Array, step: number, s: number) => {
        const o = new Float32Array(N * N);
        for (let k = 0; k < N; k++)
          for (let i = 0; i < N; i++) {
            const p = step === 1 ? i : k,
              q = k * N + i;
            let b = a[q];
            for (let e = Math.max(-R, -p); e <= Math.min(R, N - 1 - p); e++) {
              const v = a[q + e * step];
              if (s * v > s * b) b = v;
            }
            o[q] = b;
          }
        return o;
      };
    const hi = pass(pass(h, 1, 1), N, 1),
      lo = pass(pass(h, 1, -1), N, -1);
    for (let o = 0; o < N * N; o++) {
      const r = hi[o] - lo[o],
        t = (h[o] - lo[o]) / (r || 1),
        s = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
      cap[o] = 255 * s(70, 150, r) * s(0.55, 0.68, t) * (1 - s(0.86, 0.97, t));
    }
  }
  const nd = new Uint8Array(N * N * 4);
  for (let k = 0, o = 0; k < N; k++)
    for (let i = 0; i < N; i++, o++) {
      const x = (h[i ? o - 1 : o] - h[i < N - 1 ? o + 1 : o]) / (2 * GAP),
        z = (h[k ? o - N : o] - h[k < N - 1 ? o + N : o]) / (2 * GAP),
        q = 1 / Math.hypot(x, 1, z);
      nd[o * 4] = x * q * 127.5 + 127.5;
      nd[o * 4 + 1] = q * 255;
      nd[o * 4 + 2] = z * q * 127.5 + 127.5;
      nd[o * 4 + 3] = cap[o];
    }
  const nt = new THREE.DataTexture(nd, N, N);
  nt.minFilter = nt.magFilter = THREE.LinearFilter;
  nt.needsUpdate = true;
  ct.colorSpace = THREE.SRGBColorSpace;
  ct.flipY = false;
  ct.anisotropy = 8;
  ct.needsUpdate = true;
  /* the card that works out the gullies does one picture at a time */ while (g.terrain.gullies.busy) await new Promise((r) => setTimeout(r, 30));
  const mat = g.terrain.farLook(nt, ct, HALF, [X0, Z0], 0.25),
    m = new THREE.Mesh(geo, mat);
  m.name = 'far';
  m.frustumCulled = false;
  g.engine.view.divide(m);
  for (const t of [rn, rc]) {
    t.flipY = false;
    t.anisotropy = 8;
    t.needsUpdate = true;
  }
  rc.colorSpace = THREE.SRGBColorSpace;
  const r = new THREE.Mesh(ringMesh(rh, step, has), ringLook(rn, rc, 0));
  r.name = 'far';
  r.frustumCulled = false;
  g.engine.view.divide(r);
  return { meshes: [m, r], mat: ringLook(rn, rc, 2.6), own: [nt, ct, rn, rc] };
}
