import * as THREE from 'three';
import type { Game, System } from '../core/types';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RAPIER, G, groups } from '../core/physics';
import { here } from '../city';
import { swept } from './avenue';
import { createTrees, undergrowth } from './trees';
import { breath } from '../core/steps';
import { KIND, plots } from './plots';
import { laid as pavedAt } from './valley/yard';
import { within } from './valley/byhand';
import { ditchCells, ditchKey } from './ground';
import { Field, LEVEL, type Cell } from './field';
import { harvest } from './harvest';
import { girth } from './stream';
import { blue, mossy } from './wet';
/** Trees from the map data, plus crops, grass, shrubs and stones grown around the camera. */
const rnd = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Leaves are thin and lit from both sides: no flipped normals on back faces. */
const SOFT = THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : ?- ?1\.0/, '1.0');
const WIND =
  (amp: number, tree: boolean, leaf = true) =>
  (s: THREE.WebGLProgramParametersWithUniforms) => {
    if (leaf) {
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', SOFT);
      if (tree)
        s.vertexShader = s.vertexShader.replace(
          '#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\n objectNormal = normalize(mix(objectNormal * sign(objectNormal.y + .001), normalize(vec3(position.x, 1.6, position.z)), .72));',
        );
    }
    s.uniforms.uAmp = { value: amp };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float gTime, uAmp; uniform vec2 gWind; uniform float uR; varying float vH;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
    vec3 io=vec3(instanceMatrix[3]); float ph=io.x*.13+io.z*.17; vH=position.y; float gu=sin(gTime*.7+io.x*.021+io.z*.017)*.5+.5; float sw=sin(gTime*${tree ? '1.1' : '2.3'}+ph)*.6+sin(gTime*${tree ? '2.7' : '5.1'}+ph*2.3+position.x*2.)*.25; vec2 wd=gWind*(.35+.9*gu)*(.4+sw)*uAmp;
    ${tree ? 'float hh=max(0.,position.y-1.); wd*=hh*hh*.0042; float fl=sin(gTime*6.+position.x*5.+position.y*4.+ph)*.022*min(1.,length(position.xz)); transformed.xz+=fl;' : 'wd*=position.y*position.y; { /* a tall shoot bends to a point and gets no longer */ float bl=length(wd),to=bl/(1.+bl/max(.01,.55*position.y)); wd*=to/max(bl,1e-4); transformed.y-=.5*to*to/max(.05,position.y); } float dd=distance(cameraPosition.xz,io.xz); float gr=1.-smoothstep(uR*.72,uR,dd); transformed*=gr;'}
    mat3 iM=mat3(instanceMatrix); transformed+=vec3(wd.x,0.,wd.y)*iM/max(1e-4,dot(iM[0],iM[0]));`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vH; uniform vec4 gSeason;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    { /* green dries to straw in autumn and is bright in spring */ float gn=smoothstep(1.,1.12,diffuseColor.g/max(diffuseColor.r,1e-3)), l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=mix(diffuseColor.rgb,l*vec3(1.75,1.3,.72)+vec3(.03,.022,.01),gn*max(gSeason.x*.75,gSeason.y*.95)); diffuseColor.rgb=mix(diffuseColor.rgb,l*vec3(.95,1.75,.35),gn*gSeason.z*.6); gSnowK.w=.62; }`,
      )
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=.45; material.specularF90=.2;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
    #ifdef USE_FOG
    { vec3 vd=normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz); float bk=pow(max(dot(vd,gSunDir),0.),3.); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.95,.5)*bk*${tree ? '.55' : '.7'}*smoothstep(0.,.2,gSunDir.y); }
    #endif`,
      );
  };
class B {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  tri(a: number[], b: number[], c: number[], ca: THREE.Color, cb: THREE.Color, cc: THREE.Color, up = 0.8) {
    const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      v = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const n = u.cross(v).normalize();
    if (n.y < 0) n.negate();
    n.lerp(new THREE.Vector3(0, 1, 0), up).normalize();
    this.p.push(...a, ...b, ...c);
    for (const q of [ca, cb, cc]) {
      this.n.push(n.x, n.y, n.z);
      this.c.push(q.r, q.g, q.b);
    }
  }
  blade(x: number, z: number, h: number, w: number, dir: number, bend: number, lo: THREE.Color, hi: THREE.Color, y0 = 0) {
    const dx = Math.cos(dir),
      dz = Math.sin(dir),
      px = -dz * w,
      pz = dx * w;
    const at = (t: number, s: number) => [
      x + dx * bend * t * t * h + px * s * (1 - t * 0.85),
      y0 + h * t * (1 - bend * 0.25 * t),
      z + dz * bend * t * t * h + pz * s * (1 - t * 0.85),
    ];
    const mid = lo.clone().lerp(hi, 0.55);
    this.tri(at(0, -1), at(0, 1), at(0.5, 1), lo, lo, mid);
    this.tri(at(0, -1), at(0.5, 1), at(0.5, -1), lo, mid, mid);
    this.tri(at(0.5, -1), at(0.5, 1), at(1, 0), mid, mid, hi);
  }
  /** Oval leaf: widest before the middle, blunt tip hanging a little. */
  oval(o: number[], dir: number, len: number, w: number, tilt: number, c: THREE.Color, d: THREE.Color) {
    const f = [Math.cos(dir) * Math.cos(tilt), Math.sin(tilt), Math.sin(dir) * Math.cos(tilt)],
      s = [-Math.sin(dir), 0, Math.cos(dir)];
    const a = (t: number, k: number, y: number) => [
        o[0] + f[0] * len * t + s[0] * w * k,
        o[1] + f[1] * len * t + y * len,
        o[2] + f[2] * len * t + s[2] * w * k,
      ],
      e = c.clone().lerp(d, 0.35);
    for (const q of [1, -1]) {
      this.tri(a(0, 0, 0), a(0.28, 0.92 * q, 0.05), a(0.72, 0.82 * q, 0), d, c, c, 0.55);
      this.tri(a(0, 0, 0), a(0.72, 0.82 * q, 0), a(0.76, 0, -0.03), d, c, e, 0.55);
      this.tri(a(0.76, 0, -0.03), a(0.72, 0.82 * q, 0), a(1, 0, -0.12), e, c, c, 0.55);
    }
  }
  /** The four petals of a wild flower, in the colour the shader knows it by. */
  cup(o: number[], r: number, h: number) {
    const c = new THREE.Color(1, 0, 1),
      at = (a: number, k: number, y: number) => [o[0] + Math.cos(a) * r * k, o[1] + h * y, o[2] + Math.sin(a) * r * k];
    for (let a = 0; a < 6.2; a += Math.PI / 2) {
      this.tri(o, at(a - 0.75, 1, 0.55), at(a, 0.95, 1), c, c, c, 0.4);
      this.tri(o, at(a, 0.95, 1), at(a + 0.75, 1, 0.55), c, c, c, 0.4);
    }
  }
  leaf(o: number[], dir: number, len: number, w: number, tilt: number, c: THREE.Color, d: THREE.Color) {
    const f = [Math.cos(dir) * Math.cos(tilt), Math.sin(tilt), Math.sin(dir) * Math.cos(tilt)],
      s = [-Math.sin(dir), 0, Math.cos(dir)];
    const a = (t: number, k: number, dr: number) => [o[0] + f[0] * len * t + s[0] * w * k, o[1] + f[1] * len * t - dr, o[2] + f[2] * len * t + s[2] * w * k];
    this.tri(a(0, 0, 0), a(0.45, 1, 0), a(0.5, 0, -0.012), d, c, c, 0.55);
    this.tri(a(0, 0, 0), a(0.5, 0, -0.012), a(0.45, -1, 0), d, c, c, 0.55);
    this.tri(a(0.45, 1, 0), a(1, 0, 0.03), a(0.5, 0, -0.012), c, c, c, 0.55);
    this.tri(a(0.5, 0, -0.012), a(1, 0, 0.03), a(0.45, -1, 0), c, c, c, 0.55);
  }
  /** A grain ear: two slim diamonds, one lying and one standing, so it has a body from every side. */
  ear(o: number[], t: number[], dir: number, w: number, c: THREE.Color, d: THREE.Color) {
    const sx = -Math.sin(dir) * w,
      sz = Math.cos(dir) * w,
      m = [0, 1, 2].map((k) => o[k] + (t[k] - o[k]) * 0.4);
    for (const [x, y, z, q] of [
      [sx, 0, sz, c],
      [0, w, 0, d],
    ] as [number, number, number, THREE.Color][]) {
      const a = [m[0] + x, m[1] + y, m[2] + z],
        b = [m[0] - x, m[1] - y, m[2] - z];
      this.tri(o, a, b, d, q, q, 0.4);
      this.tri(a, t, b, q, c, q, 0.4);
    }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const col = (h: number) => new THREE.Color(h);
function grass(n: number, h: number, lo: number, hi: number, spread: number, seed: number, w = 0.011) {
  const b = new B();
  for (let i = 0; i < n; i++) {
    const a = rnd(i, seed) * 6.283,
      r = Math.sqrt(rnd(i, seed, 1)) * spread,
      k = 0.6 + rnd(i, seed, 2) * 0.7;
    b.blade(
      Math.cos(a) * r,
      Math.sin(a) * r,
      h * k,
      w,
      rnd(i, seed, 3) * 6.283,
      0.2 + rnd(i, seed, 4) * 0.55,
      col(lo),
      col(hi).offsetHSL((rnd(i, seed, 5) - 0.5) * 0.03, 0, (rnd(i, seed, 6) - 0.5) * 0.07),
    );
  }
  for (let i = 0; i < 2; i++) {
    /* a flower on its stem; out of its time the shader folds it away */ const d = 0.8 + i * 2.7 + seed,
      l = h * (1 + 0.2 * i),
      x = Math.cos(d) * 0.05,
      z = Math.sin(d) * 0.05;
    b.blade(x, z, l, 0.004, d, 0.2, col(lo), col(lo));
    b.cup([x + Math.cos(d) * 0.2 * l, l * 0.94, z + Math.sin(d) * 0.2 * l], 0.027, 0.05);
  }
  return b.geo();
}
function wheat(seed: number) {
  const b = new B();
  const lo = col(0x8a8a45),
    hi = col(0xc6b27a),
    ear = col(0xd2bd84),
    ed = col(0xa39058);
  for (let i = 0; i < 11; i++) {
    const x = (rnd(i, seed) - 0.5) * 0.42,
      z = (rnd(i, seed, 1) - 0.5) * 0.42,
      h = 0.62 + rnd(i, seed, 2) * 0.24,
      d = rnd(i, seed, 3) * 6.283;
    const cx = Math.cos(d),
      cz = Math.sin(d),
      t = [x + cx * 0.14 * h, h * 0.95, z + cz * 0.14 * h];
    b.tri([x - cz * 0.004, 0, z + cx * 0.004], [x + cz * 0.004, 0, z - cx * 0.004], t, lo, lo, hi);
    const len = 0.075 + rnd(i, seed, 6) * 0.03,
      le = 0.5 + rnd(i, seed, 7) * 0.8,
      lx = Math.cos(le) * len,
      tip = [t[0] + cx * lx, t[1] + Math.sin(le) * len, t[2] + cz * lx];
    b.ear(t, tip, d, 0.0052, ear, ed);
    for (const f of [-1, 1]) {
      const at = (k: number, o = 0) => [t[0] + (tip[0] - t[0]) * k - cz * o * f, t[1] + (tip[1] - t[1]) * k, t[2] + (tip[2] - t[2]) * k + cx * o * f];
      b.tri(at(0.62), at(0.7), at(1.7, 0.016), ear, ear, ear);
    }
    if (i % 3 === 0) b.blade(x, z, h * 0.6, 0.01, d + 2, 0.8, lo, hi);
  }
  for (let i = 0; i < 8; i++) {
    const x = (rnd(i, seed, 11) - 0.5) * 0.46,
      z = (rnd(i, seed, 12) - 0.5) * 0.46,
      d = rnd(i, seed, 13) * 6.283,
      k = 0.55 + rnd(i, seed, 14) * 0.24;
    b.tri(
      [x - Math.sin(d) * 0.013, 0, z + Math.cos(d) * 0.013],
      [x + Math.sin(d) * 0.013, 0, z - Math.cos(d) * 0.013],
      [x + Math.cos(d) * 0.1, k, z + Math.sin(d) * 0.1],
      lo,
      lo,
      hi,
    );
  }
  return b.geo();
}
function potato(seed: number) {
  const b = new B();
  const c1 = col(0x3c5a1e),
    c2 = col(0x263d12);
  const st = 6;
  for (let i = 0; i < st; i++) {
    const a = (i / st) * 6.283 + rnd(i, seed) * 0.7,
      r = 0.05 + rnd(i, seed, 1) * 0.13,
      h = 0.2 + rnd(i, seed, 2) * 0.24;
    for (let k = 0; k < 4; k++) {
      const t = 0.35 + k * 0.2,
        o = [Math.cos(a) * r * (0.4 + t * 1.2), h * t, Math.sin(a) * r * (0.4 + t * 1.2)];
      b.oval(
        o,
        a + (k % 2 ? 1 : -1) * (0.55 + 0.4 * rnd(i, seed, k + 9)),
        0.1 + rnd(i, k, seed) * 0.05,
        0.034,
        0.25 - 0.1 * k,
        c1.clone().offsetHSL((rnd(i, k, 3) - 0.5) * 0.03, 0, (rnd(i, k, 4) - 0.4) * 0.07),
        c2,
      );
    }
  }
  if (seed % 2)
    for (let i = 0; i < 4; i++) {
      const a = rnd(i, seed, 30) * 6.283,
        w = col(seed % 4 === 1 ? 0xe9e4ee : 0xb9a3d6);
      for (let k = 0; k < 4; k++)
        b.leaf([Math.cos(a) * 0.12, 0.44 + rnd(i, seed, 31) * 0.05, Math.sin(a) * 0.12], a + k * 1.57, 0.017, 0.009, 0.25, w, col(0xe0b83c));
    }
  return b.geo();
}
function shrub(seed: number) {
  const b = new B();
  const lo = col(0x6b5a3e),
    hi = col(0x8f9468);
  for (let i = 0; i < 54; i++) {
    const a = rnd(i, seed) * 6.283,
      e = 0.25 + rnd(i, seed, 1) * 0.9;
    b.blade(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.22 + rnd(i, seed, 2) * 0.22, 0.007, a, e, lo, hi.clone().offsetHSL(0, 0, (rnd(i, seed, 3) - 0.5) * 0.12));
  }
  return b.geo();
}
function stone(seed: number, detail = 2) {
  const g = new THREE.IcosahedronGeometry(0.5, detail);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    let r = 1;
    for (let k = 0; k < 7; k++) {
      const d = new THREE.Vector3(rnd(k, seed) - 0.5, rnd(k, seed, 1) - 0.5, rnd(k, seed, 2) - 0.5).normalize();
      r = Math.min(r, (0.62 + rnd(k, seed, 3) * 0.3) / Math.max(0.2, n.dot(d)));
    }
    v.copy(n).multiplyScalar(0.5 * r);
    p.setXYZ(i, v.x * 1.25, v.y * 0.72, v.z);
  }
  g.computeVertexNormals();
  {
    /* worn edges: halfway between flat faces and a round shape */ const q = mergeVertices(new THREE.BufferGeometry().setAttribute('position', p.clone())),
      N = g.attributes.normal;
    q.computeVertexNormals();
    const s = q.toNonIndexed().attributes.normal;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(s, i).multiplyScalar(1.3).add(new THREE.Vector3().fromBufferAttribute(N, i)).normalize();
      N.setXYZ(i, v.x, v.y, v.z);
    }
  }
  const c = new Float32Array(p.count * 3).fill(1);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}
/** Rock picture laid on from three sides, and each stone a little warmer or greyer than the next. */
/** What a material of the fields draws: a plant, straw (sheaves and stacks) or a stone. All of them share one shader: a Mac keeps only a limited number of them at hand. */
const PLANT = 0,
  STRAW = 1,
  STONE = 2,
  /** a plant with wild flowers among it in spring */ MEADOW = 0.25,
  /** ripe corn: young and green in spring */ CORN = 0.3;
const FIELD = (map: THREE.Texture, amp: number, what: number, reach: { value: number }) => (s: THREE.WebGLProgramParametersWithUniforms) => {
  Object.assign(s.uniforms, { uRk: { value: map }, uWhat: { value: what }, uR: reach });
  WIND(amp, false)(s);
  const cut = (k: 'vertexShader' | 'fragmentShader', a: string, b: string) => {
    if (!s[k].includes(a)) console.error('field shader patch missed: ' + a.slice(0, 40));
    s[k] = s[k].replace(a, b);
  };
  /* vAt: place in the thing itself, for a stone turned as it lies; vNs.w: a number of its own for each stone */
  cut('vertexShader', '#include <common>', '#include <common>\nuniform float uWhat; uniform vec4 gSeason; varying vec3 vAt; varying vec4 vNs;');
  cut(
    'vertexShader',
    'transformed*=gr;',
    'transformed*=max(gr,step(.5,uWhat)); vAt=position; vNs=vec4(normal,0.); if(uWhat>1.5){ vNs=vec4(mat3(instanceMatrix)*normal,fract(sin(dot(floor(io.xz*20.),vec2(12.9898,78.233)))*43758.5453)); vAt=mat3(instanceMatrix)*position+vNs.w*7.; } else if(uWhat==.25){ float fh=fract(sin(dot(io.xz,vec2(12.9898,78.233)))*43758.5453); vNs=vec4(.5+.5*sin(io.x*.07+2.*sin(io.z*.05))*sin(io.z*.083+1.7*sin(io.x*.041)),.5+.5*sin(io.x*.031+1.3*sin(io.z*.023))+(fract(fh*17.)-.5)*.3,step(.9,color.r)*step(.9,color.b),fh); if(vNs.z>.5&&fh>gSeason.z*.85*smoothstep(.4,.8,vNs.x)) transformed=vec3(0.,-50.,0.); }',
  );
  cut(
    'fragmentShader',
    '#include <common>',
    '#include <common>\nuniform sampler2D uRk; uniform float uWhat; varying vec3 vAt; varying vec4 vNs; float st(vec2 p){ return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453); }',
  );
  cut('fragmentShader', 'float faceDirection = 1.0;', 'float faceDirection = uWhat==1. && !gl_FrontFacing ? -1. : 1.;');
  cut('fragmentShader', '{ /* green dries', 'if(uWhat<.5) { /* green dries');
  /* wild tulips, mustard, vetch and daisies come up in drifts in spring */ cut('fragmentShader', 'gSnowK.w=.62; }', 'gSnowK.w=.62; if(uWhat>.26) diffuseColor.rgb=mix(diffuseColor.rgb,l*vec3(.5,1.3,.2),gSeason.z*.9); if(uWhat==.25&&vNs.z>.5) diffuseColor.rgb=(vNs.y<.42?vec3(.58,.035,.02):vNs.y<.68?vec3(.74,.50,.05):vNs.y<.86?vec3(.34,.2,.58):vec3(.8,.78,.72))*(.75+.6*fract(vNs.w*31.)); }');
  cut('fragmentShader', 'material.specularColor*=.45; material.specularF90=.2;', 'if(uWhat<.5){ material.specularColor*=.45; material.specularF90=.2; }');
  cut('fragmentShader', '{ vec3 vd=normalize(', 'if(uWhat<.5) { vec3 vd=normalize(');
  cut(
    'fragmentShader',
    '#include <map_fragment>',
    `#include <map_fragment>
    if(uWhat>1.5) { vec3 w=pow(abs(normalize(vNs.xyz)),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vAt*1.15, t=texture2D(uRk,q.zy).rgb*w.x+texture2D(uRk,q.xz).rgb*w.y+texture2D(uRk,q.xy).rgb*w.z, a=textureLod(uRk,vec2(.5),12.).rgb; float l=dot(t,vec3(.333))/max(dot(a,vec3(.333)),.02);
      diffuseColor.rgb*=mix(vec3(l),t/max(a,vec3(.02)),.35)*mix(vec3(1.05,1.,.93),vec3(.86,.9,.95),vNs.w)*(.82+.36*fract(vNs.w*7.3)); }`,
  );
  cut(
    'fragmentShader',
    '#include <color_fragment>',
    `#include <color_fragment>
    if(uWhat==1.) { /* stalks: fine streaks that run up the sheaf and lie crosswise on a stack; gone where they are thinner than a pixel */ float a=atan(vAt.z,vAt.x)*length(vAt.xz), f=1.-smoothstep(.006,.03,length(fwidth(vAt))); float k=st(vec2((a+vAt.y*.12)*70.,vAt.y*5.))*.6+st(vec2((a-vAt.y*.3)*31.+7.,vAt.y*3.))*.4; diffuseColor.rgb*=mix(1.,.5+k,f); float R=smoothstep(.9,1.3,length(vAt.xz)+vAt.y*.5), g=1.-smoothstep(.03,.14,length(fwidth(vAt))); float j=st(vec2(a*7.+st(vec2(floor(vAt.y*17.),3.))*5.,vAt.y*17.))*.55+st(vec2(a*16.+vAt.y*9.,vAt.y*34.+a*5.))*.45; diffuseColor.rgb*=mix(1.,.55+.85*j,g*R); }`,
  );
  mossy(s, 'uWhat>1.5');
};
/** Cheap versions for past ~18 m: a few wide single-triangle blades. */
function far(n: number, h: number, w: number, lo: number, hi: number, spread: number, seed: number, y0 = 0) {
  const b = new B();
  for (let i = 0; i < n; i++) {
    const a = rnd(i, seed) * 6.283,
      r = Math.sqrt(rnd(i, seed, 1)) * spread,
      d = rnd(i, seed, 3) * 6.283,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      k = h * (0.7 + rnd(i, seed, 2) * 0.6),
      e = 0.25 * k;
    b.tri(
      [x - Math.sin(d) * w, y0, z + Math.cos(d) * w],
      [x + Math.sin(d) * w, y0, z - Math.cos(d) * w],
      [x + Math.cos(d) * e, y0 + k, z + Math.sin(d) * e],
      col(lo),
      col(lo),
      col(hi).offsetHSL(0, 0, (rnd(i, seed, 6) - 0.5) * 0.07),
    );
  }
  return b.geo();
}
/** Far version of a leafy plant: a few folded leaves at the heights and in the colours of the near one, with specks for its flowers. */
function leafy(
  n: number,
  y0: number,
  y1: number,
  len: number,
  w: number,
  spread: number,
  tilt: number,
  lo: number,
  hi: number,
  seed: number,
  fl = 0,
  fc = 0xffffff,
  fs = 0.02,
) {
  const b = new B(),
    d = col(lo);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rnd(i, seed) * 0.8,
      r = Math.sqrt((i + 0.4) / n) * spread,
      y = y1 + (y0 - y1) * (r / spread) ** 1.5 + (rnd(i, seed, 1) - 0.5) * 0.05,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      t = a + (rnd(i, seed, 2) - 0.5) * 1.6,
      L = len * (0.8 + rnd(i, seed, 3) * 0.4),
      e = tilt * (0.4 + rnd(i, seed, 4)),
      X = Math.cos(t),
      Z = Math.sin(t),
      c = col(hi).offsetHSL((rnd(i, seed, 5) - 0.5) * 0.03, 0, (rnd(i, seed, 6) - 0.45) * 0.07);
    const o = [x - X * L * 0.4, y, z - Z * L * 0.4],
      q = [x + X * L * 0.6, y + L * e, z + Z * L * 0.6];
    for (const s of [1, -1]) b.tri(o, [x - Z * w * s, y + L * e * 0.6 + 0.012, z + X * w * s], q, d, c, c, 0.6);
  }
  for (let i = 0; i < fl; i++) {
    const a = i * 2.9 + seed,
      r = spread * (0.25 + 0.6 * rnd(i, seed, 7)),
      y = y1 + 0.03 + rnd(i, seed, 8) * 0.04,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    b.tri([x - fs, y, z], [x + fs, y, z + fs * 0.4], [x, y + fs * 1.7, z], col(fc), col(fc), col(fc));
  }
  return b.geo();
}
/** Far version of a grain or grass tuft: slim stalks, some with an ear on top. */
function stalks(n: number, ears: number, h: number, w: number, lo: number, hi: number, ear: number, spread: number, seed: number) {
  const b = new B();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rnd(i, seed),
      r = Math.sqrt((i + 0.4) / n) * spread,
      d = rnd(i, seed, 3) * 6.283,
      k = h * (0.8 + rnd(i, seed, 2) * 0.4),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      X = Math.cos(d),
      Z = Math.sin(d),
      T = [x + X * 0.14 * k, k, z + Z * 0.14 * k],
      c = col(hi).offsetHSL(0, 0, (rnd(i, seed, 6) - 0.5) * 0.07);
    b.tri([x - Z * w, 0, z + X * w], [x + Z * w, 0, z - X * w], T, col(lo), col(lo), c);
    if (i < ears)
      b.tri(
        [T[0] - Z * 0.013 - X * 0.02, k - 0.05, T[2] + X * 0.013 - Z * 0.02],
        [T[0] + Z * 0.013 - X * 0.02, k - 0.05, T[2] - X * 0.013 - Z * 0.02],
        [T[0] + X * 0.05, k + 0.06, T[2] + Z * 0.05],
        col(ear),
        col(ear),
        col(ear),
      );
  }
  return b.geo();
}
/** Reeds of the lake shore: upright stems with long hanging leaves, most with a feathery head. */
function reed(seed: number) {
  const b = new B(),
    lo = col(0x55602f),
    hi = col(0x8f9a58),
    leaf = col(0x6f7f42),
    plume = col(0xa89272),
    pale = col(0xc9b594);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + rnd(i, seed),
      r = Math.sqrt((i + 0.4) / 9) * 0.24,
      h = 1.05 + rnd(i, seed, 1) * 0.45,
      d = rnd(i, seed, 2) * 6.283,
      X = Math.cos(d),
      Z = Math.sin(d),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      at = (q: number) => [x + X * 0.13 * h * q * q, h * q, z + Z * 0.13 * h * q * q],
      w = 0.0035,
      o = at(0),
      t = at(1);
    b.tri([o[0] - Z * w, 0, o[2] + X * w], [o[0] + Z * w, 0, o[2] - X * w], [t[0] + Z * w * 0.6, t[1], t[2] - X * w * 0.6], lo, lo, hi);
    b.tri([o[0] - Z * w, 0, o[2] + X * w], [t[0] + Z * w * 0.6, t[1], t[2] - X * w * 0.6], [t[0] - Z * w * 0.6, t[1], t[2] + X * w * 0.6], lo, hi, hi);
    for (let k = 0; k < 4; k++) b.leaf(at(0.2 + k * 0.17), d + k * 2.3 + rnd(i, seed, k + 4), 0.3 - k * 0.03, 0.011, 0.75, hi, leaf);
    if (i % 4 !== 3)
      for (let k = 0; k < 9; k++) {
        const e = d + (k - 4) * 0.32,
          y = t[1] - 0.05 + k * 0.012,
          l = 0.035 + 0.03 * rnd(k, seed, i),
          u = Math.cos(e),
          v = Math.sin(e);
        b.tri(
          [t[0] - v * 0.004, y, t[2] + u * 0.004],
          [t[0] + v * 0.004, y, t[2] - u * 0.004],
          [t[0] + u * l, y + 0.075 + 0.03 * rnd(k, i, seed), t[2] + v * l],
          plume,
          plume,
          pale,
        );
      }
  }
  return b.geo();
}
/** Alfalfa: upright leafy stems, most with a violet head. */
function alfalfa(seed: number) {
  const b = new B(),
    lo = col(0x2b421a),
    hi = col(0x476a2b);
  for (let i = 0; i < 9; i++) {
    const a = rnd(i, seed) * 6.283,
      r = Math.sqrt(rnd(i, seed, 1)) * 0.2,
      h = 0.3 + rnd(i, seed, 2) * 0.24,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      t = [x + Math.cos(a) * 0.08, h, z + Math.sin(a) * 0.08];
    b.tri([x - 0.004, 0, z], [x + 0.004, 0, z], t, lo, lo, hi);
    for (let k = 1; k < 5; k++) {
      const q = k / 5,
        d = k * 2.4 + a,
        o = [x + (t[0] - x) * q, h * q, z + (t[2] - z) * q];
      b.tri(
        o,
        [o[0] + Math.cos(d) * 0.05 - Math.sin(d) * 0.016, o[1] + 0.03, o[2] + Math.sin(d) * 0.05 + Math.cos(d) * 0.016],
        [o[0] + Math.cos(d) * 0.05 + Math.sin(d) * 0.016, o[1] + 0.02, o[2] + Math.sin(d) * 0.05 - Math.cos(d) * 0.016],
        lo,
        hi,
        hi,
      );
    }
    if (rnd(i, seed, 5) < 0.6) b.ear(t, [t[0], t[1] + 0.045, t[2]], a, 0.011, col(0x8a6fb4), col(0x65508f));
  }
  return b.geo();
}
/** Kitchen plants: 0 cabbage, 1 onions, 2 beans or carrots. */
function vegetable(t: number) {
  const b = new B();
  if (t === 0) {
    for (let i = 0; i < 13; i++) {
      const in_ = i > 8,
        a = i * 2.4;
      b.oval(
        [Math.cos(a) * 0.02, 0.03 + (in_ ? 0.05 : 0), Math.sin(a) * 0.02],
        a,
        in_ ? 0.13 : 0.2 + rnd(i, 4) * 0.05,
        in_ ? 0.075 : 0.105,
        in_ ? 1.15 : 0.35 + rnd(i, 5) * 0.3,
        col(in_ ? 0x64803f : 0x476140).offsetHSL(0, 0, (rnd(i, 3) - 0.5) * 0.07),
        col(0x7d9062),
      );
    }
  } else if (t === 1)
    for (let i = 0; i < 16; i++)
      b.blade(
        (rnd(i, 1) - 0.5) * 0.3,
        (rnd(i, 2) - 0.5) * 0.1,
        0.3 + rnd(i, 3) * 0.14,
        0.008,
        rnd(i, 4) * 6.283,
        0.25 + rnd(i, 5) * 0.4,
        col(0x4d6b45),
        col(0x7c9a62),
      );
  else
    for (let i = 0; i < 20; i++) {
      const a = rnd(i, 6) * 6.283,
        r = rnd(i, 7) * 0.12;
      b.leaf(
        [Math.cos(a) * r, 0.08 + rnd(i, 8) * 0.24, Math.sin(a) * r],
        a,
        0.12,
        0.03,
        0.4,
        col(0x47692a).offsetHSL(0, 0, (rnd(i, 9) - 0.5) * 0.08),
        col(0x3b5a22),
      );
    }
  return b.geo();
}
function sunflower(seed: number) {
  const b = new B(),
    g1 = col(0x3d5a22),
    g2 = col(0x283c14),
    h = 1.4;
  for (const d of [0, 1.57]) {
    const x = Math.cos(d) * 0.013,
      z = Math.sin(d) * 0.013;
    b.tri([-x, 0, -z], [x, 0, z], [0, h, 0.03], g2, g2, g1);
  }
  for (let i = 0; i < 12; i++) {
    const L = 0.19 - i * 0.008,
      a = i * 2.4 + seed,
      y = 0.18 + i * 0.095;
    const c = g1.clone().offsetHSL(0, 0, (rnd(i, seed) - 0.5) * 0.06),
      ca = Math.cos(a),
      sa = Math.sin(a),
      P = (t: number, k: number, e: number) => {
        const l = 0.05 + t * L;
        return [ca * l - sa * k * L, y + 0.05 * Math.sin(t * 3) + e * L - t * t * t * L * 0.6, sa * l + ca * k * L];
      };
    b.tri([0, y - 0.03, 0], [ca * 0.02, y - 0.03, sa * 0.02], P(0.1, 0, 0), g2, g2, g2); // heart shaped, folded along the rib, the tip hanging
    for (const s of [-1, 1]) {
      const r0 = P(0.1, 0, 0),
        r1 = P(0.5, 0, 0),
        tip = P(1, 0, 0),
        e0 = P(0, s * 0.24, 0.05),
        e1 = P(0.2, s * 0.42, 0.09),
        e2 = P(0.6, s * 0.3, 0.06);
      b.tri(r0, e0, e1, g2, c, c, 0.55);
      b.tri(r0, e1, r1, g2, c, g2, 0.55);
      b.tri(r1, e1, e2, g2, c, c, 0.55);
      b.tri(r1, e2, tip, g2, c, c, 0.55);
    }
  }
  // The head looks at the morning sun and nods a little: a dark seeded disc in a dense, uneven ring of petals.
  const pt = (r: number, a: number, f: number) => [Math.cos(a) * r, h + 0.02 + Math.sin(a) * r * 0.82, 0.05 + f - Math.sin(a) * r * 0.5],
    c0 = col(0x2e2013),
    c1 = col(0x4e3718),
    y0 = col(0xa8700e),
    y1 = col(0xd9a01c);
  for (let i = 0; i < 9; i++) b.tri(pt(0, 0, 0.025), pt(0.052, (i / 9) * 6.283, 0.016), pt(0.052, ((i + 1) / 9) * 6.283, 0.016), c0, c1, c1, 0.3);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 6.283,
      r = 0.084 + rnd(i, 41) * 0.022,
      q = rnd(i, 42) * 0.02;
    b.tri(pt(0.048, a - 0.17, 0.008), pt(0.048, a + 0.17, 0.008), pt(r, a + (rnd(i, 43) - 0.5) * 0.12, -q), y0, y0, y1, 0.3);
  }
  return b.geo();
}
/** Clover: low stems, each with three round leaflets with a pale mark, and pink and white heads. */
function clover(seed: number) {
  const b = new B(),
    lo = col(0x2c4a1c),
    g = col(0x3a6124),
    pale = col(0x587d3f),
    wh = col(0xe6dfe0),
    pk = col(0xb0708e);
  for (let i = 0; i < 14; i++) {
    const a = rnd(i, seed) * 6.283,
      r = Math.sqrt(rnd(i, seed, 1)) * 0.27,
      h = 0.1 + rnd(i, seed, 2) * 0.11,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      c = g.clone().offsetHSL((rnd(i, seed, 3) - 0.5) * 0.03, 0, (rnd(i, seed, 4) - 0.5) * 0.06),
      R = 0.021 + rnd(i, seed, 5) * 0.011;
    b.tri([x - 0.003, 0, z], [x + 0.003, 0, z], [x, h, z], lo, lo, g);
    for (let k = 0; k < 3; k++) {
      const d = a + k * 2.094,
        X = Math.cos(d),
        Z = Math.sin(d),
        P = (t: number, s: number, y: number) => [x + X * R * t - Z * R * s, h + y, z + Z * R * t + X * R * s];
      b.tri([x, h, z], P(1.1, 0.72, 0.012), P(1.75, 0.38, 0.002), lo, pale, c);
      b.tri([x, h, z], P(1.75, 0.38, 0.002), P(1.75, -0.38, 0.002), pale, c, c);
      b.tri([x, h, z], P(1.75, -0.38, 0.002), P(1.1, -0.72, 0.012), lo, c, pale);
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd(i, seed, 8) * 6.283,
      r = rnd(i, seed, 9) * 0.2,
      h = 0.19 + rnd(i, seed, 10) * 0.06,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    b.tri([x - 0.003, 0, z], [x + 0.003, 0, z], [x, h, z], lo, lo, g);
    for (let k = 0; k < 4; k++) {
      const d = k * 1.571,
        e = d + 1.571,
        q = (t: number, y: number, w: number) => [x + Math.cos(t) * w, h + y, z + Math.sin(t) * w],
        c = i === 0 ? wh : pk;
      b.tri(q(d, 0, 0.013), q(e, 0, 0.013), [x, h + 0.026, z], c, c, wh, 0.4);
      b.tri(q(e, 0, 0.013), q(d, 0, 0.013), [x, h - 0.01, z], c, c, g, 0.4);
    }
  }
  return b.geo();
}
/** Young poplar, planted a few years ago: a thin pale stem with leaves on short upright twigs. */
function sapling() {
  const b = new B(),
    k0 = col(0x8d8570),
    k1 = col(0xaaa48c),
    g = col(0x4d6b2c),
    d = col(0x35501f),
    H = 2.7;
  for (const a of [0, 2.094, 4.189]) {
    const p = (t: number, r: number) => [Math.cos(t) * r, 0, Math.sin(t) * r],
      u = p(a, 0.022),
      v = p(a + 2.094, 0.022);
    b.tri(u, v, [0.05, H, 0.03], k0, k0, k1, 0.2);
  }
  for (let i = 0; i < 44; i++) {
    const q = 0.28 + 0.72 * (i / 44),
      a = i * 2.4,
      l = 0.05 + 0.24 * (1.05 - q) * (0.5 + rnd(i, 70)),
      o = [0.05 * q + Math.cos(a) * l, H * q + l * 0.9, 0.03 * q + Math.sin(a) * l],
      c = g.clone().offsetHSL(0, 0, (rnd(i, 71) - 0.5) * 0.1),
      t = a + rnd(i, 72) * 2,
      w = 0.045,
      L = 0.09;
    const s = [-Math.sin(t) * w, Math.cos(t) * w],
      f = [Math.cos(t) * L, Math.sin(t) * L];
    b.tri(o, [o[0] + f[0] * 0.4 + s[0], o[1] - 0.01, o[2] + f[1] * 0.4 + s[1]], [o[0] + f[0], o[1] - 0.05, o[2] + f[1]], d, c, c, 0.55);
    b.tri(o, [o[0] + f[0], o[1] - 0.05, o[2] + f[1]], [o[0] + f[0] * 0.4 - s[0], o[1] - 0.01, o[2] + f[1] * 0.4 - s[1]], d, c, c, 0.55);
  }
  return b.geo();
}
/** Cut corn: 0 short stubble, 1 straw lying in a swath, 2 a tied sheaf standing up. */
function cut(t: number) {
  const b = new B(),
    s1 = col(0xb39a62),
    s2 = col(0xd8c188);
  if (t === 0)
    for (let i = 0; i < 15; i++) {
      const x = (rnd(i, 1) - 0.5) * 0.44,
        z = Math.round((rnd(i, 2) - 0.5) * 3) * 0.14 + (rnd(i, 4) - 0.5) * 0.04,
        h = 0.07 + rnd(i, 3) * 0.07,
        a = rnd(i, 5) * 6.283;
      b.tri(
        [x - Math.sin(a) * 0.006, 0, z + Math.cos(a) * 0.006],
        [x + Math.sin(a) * 0.006, 0, z - Math.cos(a) * 0.006],
        [x + Math.cos(a) * 0.03, h, z + Math.sin(a) * 0.03],
        s1,
        s1,
        s2,
      );
    }
  else if (t === 1)
    for (let i = 0; i < 34; i++) {
      const a = (rnd(i, 6) - 0.5) * 1.5 + (i % 2 ? 3.14 : 0),
        y = 0.03 + rnd(i, 7) * 0.13;
      b.leaf([(rnd(i, 8) - 0.5) * 0.5, y, (rnd(i, 9) - 0.5) * 0.6], a, 0.42 + rnd(i, 10) * 0.25, 0.012, (rnd(i, 11) - 0.45) * 0.35, i % 3 ? s2 : s1, s1);
    }
  else
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        r = 0.4 + rnd(i, 12) * 0.6,
        e = [Math.cos(a) * 0.17 * r, 0, Math.sin(a) * 0.17 * r],
        m = [Math.cos(a) * 0.075 * r, 0.5, Math.sin(a) * 0.075 * r],
        q = [Math.cos(a) * 0.24 * r, 0.86 + rnd(i, 13) * 0.1, Math.sin(a) * 0.24 * r],
        x = -Math.sin(a) * 0.02,
        z = Math.cos(a) * 0.02;
      b.tri([e[0] - x, 0, e[2] - z], [e[0] + x, 0, e[2] + z], m, s1, s1, s2, 0.3);
      b.tri([m[0] - x * 0.5, 0.45, m[2] - z * 0.5], [m[0] + x * 0.5, 0.45, m[2] + z * 0.5], q, s1, s1, s2, 0.3);
      b.ear(q, [q[0] * 1.2, q[1] + 0.07, q[2] * 1.2], a, 0.012, s2, s1);
    }
  return b.geo();
}
/** Dry thistle: branched stalks with prickly round heads. */
function thistle(seed: number) {
  const b = new B(),
    lo = col(0x6b5b3c),
    hi = col(0xa8966a),
    hd = col(0xb7a57c),
    hv = col(0x8d7596);
  for (let i = 0; i < 7; i++) {
    const a = rnd(i, seed) * 6.283,
      h = 0.4 + rnd(i, seed, 1) * 0.45,
      l = 0.1 + rnd(i, seed, 2) * 0.24,
      t = [Math.cos(a) * l, h, Math.sin(a) * l];
    b.tri([-0.006, 0, 0], [0.006, 0, 0.004], t, lo, lo, hi);
    for (let k = 0; k < 4; k++) {
      const q = 0.2 + k * 0.17,
        d = a + k * 2.1;
      b.leaf([t[0] * q, h * q, t[2] * q], d, 0.13, 0.018, 0.5, hi, lo);
    }
    for (let k = 0; k < 7; k++) {
      const d = k * 2.4,
        e = k / 7 - 0.3;
      b.tri(
        [t[0], h - 0.014, t[2]],
        [t[0] + Math.cos(d) * 0.012, h, t[2] + Math.sin(d) * 0.012],
        [t[0] + Math.cos(d) * 0.04, h + e * 0.055, t[2] + Math.sin(d) * 0.04],
        hd,
        hd,
        i % 3 ? hd : hv,
        0.4,
      );
    }
  }
  return b.geo();
}
/** Tall bank weeds with small white or yellow flower heads. */
function weed(seed: number) {
  const b = new B(),
    lo = col(0x43502a),
    hi = col(0x808a4e),
    f = col(seed % 2 ? 0xe8e4d6 : 0xd8b63a);
  for (let i = 0; i < 12; i++) {
    const a = rnd(i, seed) * 6.283,
      r = rnd(i, seed, 1) * 0.16,
      h = 0.35 + rnd(i, seed, 2) * 0.4;
    b.blade(Math.cos(a) * r, Math.sin(a) * r, h, 0.008, a, 0.3, lo, hi);
    if (i < 6) {
      const x = Math.cos(a) * (r + h * 0.2),
        z = Math.sin(a) * (r + h * 0.2),
        y = h * 0.95;
      for (let k = 0; k < 4; k++) {
        const d = k * 1.57 + a;
        b.tri(
          [x, y, z],
          [x + Math.cos(d) * 0.022, y + 0.004, z + Math.sin(d) * 0.022],
          [x + Math.cos(d + 1.2) * 0.022, y + 0.004, z + Math.sin(d + 1.2) * 0.022],
          f,
          f,
          f,
          1,
        );
      }
    } else b.leaf([Math.cos(a) * r, h * 0.4, Math.sin(a) * r], a, 0.12, 0.022, 0.3, hi, lo);
  }
  return b.geo();
}
/** Willow bush of the river bank: many whips with narrow grey-green leaves. */
function willow(seed: number) {
  const b = new B(),
    w1 = col(0x6e5136),
    w2 = col(0x8a7a4c),
    g1 = col(0x7f8f58),
    g2 = col(0x566a3a);
  for (let i = 0; i < 17; i++) {
    const a = rnd(i, seed) * 6.283,
      h = 0.9 + rnd(i, seed, 1) * 0.9,
      l = 0.15 + rnd(i, seed, 2) * 0.65,
      at = (q: number) => [Math.cos(a) * (0.08 + l * q * q), h * q, Math.sin(a) * (0.08 + l * q * q)];
    for (let k = 0; k < 3; k++) {
      /* the whip keeps some width to its tip and bends with the leaves */ const o = at(k / 3),
        p = at((k + 1) / 3),
        W = 0.009 - k * 0.0018,
        V = W - 0.0018,
        sx = -Math.sin(a),
        sz = Math.cos(a),
        A = [o[0] - sx * W, o[1], o[2] - sz * W],
        D = [p[0] + sx * V, p[1], p[2] + sz * V];
      b.tri(A, [o[0] + sx * W, o[1], o[2] + sz * W], D, w1, w1, w2);
      b.tri(A, D, [p[0] - sx * V, p[1], p[2] - sz * V], w1, w2, w2);
    }
    for (let k = 0; k < 15; k++) {
      const q = 0.24 + k * 0.053,
        o = at(q),
        d = a + k * 2.4,
        x = Math.cos(d),
        z = Math.sin(d),
        c = g1.clone().offsetHSL(0, 0, (rnd(i, k, seed) - 0.5) * 0.1),
        L = 0.095;
      b.tri(o, [o[0] + x * L * 0.45 - z * 0.011, o[1] + 0.03, o[2] + z * L * 0.45 + x * 0.011], [o[0] + x * L, o[1] + 0.026, o[2] + z * L], g2, c, c, 0.6);
      b.tri(o, [o[0] + x * L, o[1] + 0.026, o[2] + z * L], [o[0] + x * L * 0.45 + z * 0.011, o[1] + 0.03, o[2] + z * L * 0.45 - x * 0.011], g2, c, c, 0.6);
    }
  }
  return b.geo();
}
const paint = (g: THREE.BufferGeometry, c: THREE.Color) => {
  const a = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b);
  return g;
};
const plain = (g: THREE.BufferGeometry) => {
  const o = g.index ? g.toNonIndexed() : g;
  o.deleteAttribute('uv');
  if (!o.attributes.color) o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count * 3).fill(1), 3));
  return o;
};
/** Stones cleared off the field and thrown on a heap. */
function heap() {
  const l: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      r = Math.sqrt(i / 26) * 0.85,
      q = stone(i % 5, 1);
    const s = 0.2 + rnd(i, 21) * 0.26;
    q.rotateY(a);
    q.scale(s, s, s);
    q.translate(Math.cos(a) * r, 0.36 * (1 - r * r * 1.25) + 0.02, Math.sin(a) * r);
    const v = 0.8 + rnd(i, 22) * 0.35;
    l.push(paint(plain(q), new THREE.Color(v, v * 0.98, v * 0.95)));
  }
  return mergeGeometries(l)!;
}
function stump() {
  const c = plain(new THREE.CylinderGeometry(0.13, 0.17, 0.34, 9, 1).translate(0, 0.17, 0)),
    p = c.attributes.position,
    a = c.attributes.color;
  for (let i = 0; i < p.count; i += 3) {
    const top = [0, 1, 2].every((k) => p.getY(i + k) > 0.33),
      q = top ? col(0xb89b6c) : col(0x857a62);
    for (let k = 0; k < 3; k++) a.setXYZ(i + k, q.r, q.g, q.b);
  }
  const b = new B();
  for (let i = 0; i < 9; i++) {
    const d = i * 2.4,
      h = 0.6 + rnd(i, 31) * 0.8,
      x = Math.cos(d) * 0.13,
      z = Math.sin(d) * 0.13;
    b.blade(x, z, h, 0.007, d, 0.25, col(0x6d6a48), col(0x6f7f3c));
    for (let k = 1; k < 7; k++)
      b.leaf(
        [x + Math.cos(d) * 0.25 * h * (k / 7) ** 2, h * (0.2 + k * 0.115), z + Math.sin(d) * 0.25 * h * (k / 7) ** 2],
        d + k * 2.2,
        0.085,
        0.032,
        0.25,
        col(0x6b8c3a),
        col(0x425c22),
      );
  }
  return mergeGeometries([c, b.geo()])!;
}
/** On the deck of a bridge or on the ramps at its ends (up to 9 m long, see ramp() in town/layout.ts). */
const onBridge = (b: { x: number; z: number; yaw: number; w: number; len: number }, x: number, z: number, pad: number) => {
  const dx = x - b.x,
    dz = z - b.z,
    s = Math.sin(b.yaw),
    c = Math.cos(b.yaw);
  return Math.abs(dx * s + dz * c) < b.len / 2 + 9.4 && Math.abs(dx * c - dz * s) < b.w / 2 + pad;
};
/** Rugs lying on the grass: no plant stands through them. */
export const rugs: { x: number; z: number; r: number }[] = [];
export function create(g: Game): System {
  const root = new THREE.Group();
  root.name = 'nature';
  const w = () => g.world;
  const field = new Field(g, root),
    uR = (_r: number) => field.reach;
  const fieldMat = (what: number, amp: number, o: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.8, ...o });
    m.userData.snow = true;
    m.onBeforeCompile = FIELD(rock, amp, what, field.reach);
    m.customProgramCacheKey = () => 'field';
    return m;
  };
  /** how wide each kind of rock is at the water, by its number in the field */ const waists = new Map<number, Float32Array>();
  /** what stones are made of; white until it is loaded */ let rock: THREE.Texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  rock.needsUpdate = true;
  let Qm = LEVEL[g.engine.level].grow;
  const CELL = 8,
    kinds = field.kinds;
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, _r: number, max: number, shadow = false) => field.add(geo, mat, max, shadow);
  const two = (hi: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: THREE.Material, max: number, shadow = false) => {
    const a = add(hi, mat, R, Math.round(max * 0.35), shadow),
      b = add(lo, mat, R, max);
    field.pair(a, b);
    return a;
  };
  const cache = new Map<string, Cell>();
  /** Squares whose bare spots have changed; the old plants stand until the new ones are sown. */
  const stale = new Set<string>();
  let id!: {
    grass: number[];
    dry: number[];
    wheat: number[];
    pot: number[];
    clover: number;
    shrub: number[];
    stone: number[];
    rock: number[];
    bush: number[];
    alfalfa: number;
    veg: number[];
    sun: number;
    cut: number[];
    thistle: number[];
    weed: number[];
    heap: number;
    stump: number;
    dung: number;
    willow: number[];
    sapling: number;
    reed: number;
  };
  const o = new THREE.Object3D(),
    tc = new THREE.Color(),
    up = new THREE.Vector3(0, 1, 0),
    nv = new THREE.Vector3(),
    qa = new THREE.Quaternion();
  /** Sows one square. It stops after every row, so that the work can be spread over several frames. */
  const sow = function* (ci: number, ck: number): Generator<void, void> {
    const key = `${ci},${ck}`;
    const K: number[] = [],
      M: number[] = [],
      C: number[] = [],
      parts: number[] = [];
    const W = w(),
      x0 = ci * CELL,
      z0 = ck * CELL;
    const put = (k: number, x: number, z: number, s: number, tilt = 0.35, sy = 1, light = 1, dy = 0) => {
      for (const u of rugs) if (Math.hypot(x - u.x, z - u.z) < u.r) return;
      const y = W.heightAt(x, z) + dy;
      nv.set(W.heightAt(x - 1, z) - W.heightAt(x + 1, z), 2, W.heightAt(x, z - 1) - W.heightAt(x, z + 1))
        .normalize()
        .lerp(up, 1 - tilt)
        .normalize();
      o.quaternion.setFromUnitVectors(up, nv).multiply(qa.setFromAxisAngle(up, rnd(x, z, 5) * 6.283));
      o.position.set(x, y, z);
      o.scale.set(s, s * sy, s);
      o.updateMatrix();
      K.push(k);
      for (let i = 0; i < 16; i++) M.push(o.matrix.elements[i]);
      const l = light * (0.86 + rnd(x, z, 8) * 0.28);
      C.push(l, l, l);
      const g = waists.get(k),
        c = g && W.stream?.at(x, z);
      if (!g || !c || y > c.y) return;
      /* a rock in the river that stands out of the water parts it */ const h = (c.y - y) / (s * sy * g[48]),
        i = Math.min(11, Math.floor(h * 12)) * 4,
        a = rnd(x, z, 5) * 6.283,
        cs = Math.cos(a) * s,
        sn = Math.sin(a) * s,
        /* taken as an oval: how far it reaches along the stream and across it */ along = Math.hypot(g[i] * (c.dx * cs - c.dz * sn), g[i + 1] * (c.dx * sn + c.dz * cs)),
        across = Math.hypot(g[i] * (c.dz * cs + c.dx * sn), g[i + 1] * (c.dx * cs - c.dz * sn));
      if (h < 0.94) parts.push(x + g[i + 2] * cs + g[i + 3] * sn, z - g[i + 2] * sn + g[i + 3] * cs, across, Math.max(0, along - across), c.dx, c.dz);
    };
    // Paths, yards and built places that reach this cell: no crops there. The story's potato field keeps its plants round the sacks.
    const kept = W.clear.filter((c) => Math.hypot(c[0] - x0 - 4, c[1] - z0 - 4) < c[2] + 8 && Math.hypot(c[0] - 612, c[1] - 518) > 7),
      paving = W.valley?.yards,
      over = W.bridges.filter((b) => Math.hypot(b.x - x0 - 4, b.z - z0 - 4) < b.len / 2 + 17);
    const trod = (x: number, z: number) =>
      kept.some(
        (c) => Math.hypot(c[0] - x, c[1] - z) < c[2] + (c[2] === 3 ? 1.7 : 0) /* the citadel path is wider than its row of circles */ - rnd(x, z, 33) * 0.7,
      );
    /* squares of tar between the roads */ const tarred = here.byhand?.filter((o) => o.lay === 'tar');
    const bare = W.fieldAt(x0 + 4, z0 + 4) < 0.05 && W.wetAt(x0 + 4, z0 + 4) < 0.05;
    const lake = z0 > 12000; /* Band-e Amir: wet meadows of sedge and reeds, no hedges, whips or weeds as in the fields of the town */
    if (!bare) {
      const st = 0.42 / Math.sqrt(Qm);
      for (let a = 0; a < CELL; a += st) {
        yield;
        for (let b = 0; b < CELL; b += st) {
          const x = x0 + a + (rnd(x0 + a, z0 + b) - 0.5) * st,
            z = z0 + b + (rnd(x0 + a, z0 + b, 1) - 0.5) * st;
          if (over.some((q) => onBridge(q, x, z, 0.4)) || (paving && pavedAt(paving, x, z, 0.1))) continue;
          let f = W.fieldAt(x, z);
          const wet = W.wetAt(x, z),
            r = rnd(x, z, 2);
          if (f >= 0.45 && W.slopeAt(x, z) > 0.42 + r * 0.14) f = 0; /* bare rock: the ground shows no soil there */
          if (wet > 0.12) {
            const q = rnd(x, z, 9);
            if (
              !lake &&
              q > 0.965 &&
              q < 0.977 &&
              wet < 0.8 &&
              W.roadAt(x, z) < 0.1 &&
              W.urbanAt(x, z) < 0.45 &&
              W.isClear(x, z, 2) &&
              rnd(Math.floor(x / 14), Math.floor(z / 14), 3) < (wet < 0.5 ? 0.2 : 0.55)
            )
              put(id.willow[q < 0.971 ? 0 : 1], x, z, 0.7 + rnd(x, z, 11) * 0.8, 0.2);
            if (q < 0.2) {
              if (W.roadAt(x, z) < 0.3) put(id.stone[((q * 300) | 0) % 3], x, z, 0.06 + Math.pow(rnd(x, z, 10), 3) * 0.32, 1, 1, 1, -0.02);
            } else if (q > 0.9988 && id.rock.length && W.roadAt(x, z) < 0.05)
              put(id.rock[((q * 1e5) | 0) % id.rock.length], x, z, 0.5 + rnd(x, z, 11) * 0.7, 0.6, 1, 1, -0.12);
          } // river stones
          if (wet > 0.86) continue;
          if (lake && f > 0.2 && W.roadAt(x, z) < 0.3 && (plots.at(x, z).kind === KIND.alfalfa || plots.at(x, z).kind === KIND.clover)) {
            const tuft = rnd(Math.floor(x / 3.1 + r), Math.floor(z / 3.1 + r), 17),
              marsh = Math.sin(x * 0.061 + 1.3 * Math.sin(z * 0.047)) * Math.sin(z * 0.053 + 1.7);
            if (marsh + 0.5 * tuft > 0.85 && r < 0.16) put(id.reed, x, z, 0.75 + r * 2.4, 0.1);
            else if (r < 0.45 + 0.4 * tuft) put(id.grass[r < 0.5 ? 0 : 1], x, z, 0.45 + 0.5 * f + 0.35 * tuft, 0.25, 0.8, 0.8);
            else if (r > 0.997) put(id.weed[1], x, z, 0.6, 0.2);
            continue;
          }
          if (f < 0.45) {
            if (
              wet > 0.12 &&
              r < 0.75 &&
              W.roadAt(x, z) < 0.25 &&
              W.urbanAt(x, z) < 0.5 &&
              rnd(Math.floor(x / 2.7 + 0.4 * r), Math.floor(z / 2.7 + 0.4 * r), 17) <
                (wet > 0.37 && wet < 0.47 ? 0.1 : 0.62) /* in tufts and patches, hardly any on gravel */
            )
              /* thin sedge without wild flowers in the bed of a city's river */ W.valley?.banks
                ? r < 0.09 && put(id.reed, x, z, 0.25 + r * 3, 0.2)
                : put(id.grass[r < 0.4 ? 0 : 1], x, z, 0.7 + r);
            continue;
          }
          if (kept.length && trod(x, z)) continue;
          const e = W.plotEdgeAt(x, z),
            plot = plots.at(x, z),
            cr = plot.kind,
            pr = plot.rnd / 255;
          {
            const dc = ditchCells.get(ditchKey(x, z));
            if (dc) {
              if (dc === 1) {
                if (r < 0.1) put(id.weed[r < 0.05 ? 0 : 1], x, z, 0.8 + rnd(x, z, 21) * 0.6, 0.2, 1, 1, 0.08);
                else if (r < 0.62) put(id.grass[r < 0.3 ? 0 : 1], x, z, 0.8 + r, 0.2, 1, 1, 0.08);
                else if (r > 0.994) put(id.willow[r < 0.997 ? 0 : 1], x, z, 0.5 + rnd(x, z, 21) * 0.5, 0.2);
                else if (r > 0.97) put(id.stone[0], x, z, 0.08 + rnd(x, z, 21) * 0.14, 1, 1, 1, 0.05);
              }
              continue;
            }
          }
          if (W.roadAt(x, z) > 0.45) continue;
          if (e < 0.85 && cr) {
            /* which side of the plot: a few carry a hedge, a few a line of young poplars */ const hedge = rnd(Math.floor(x / 48), Math.floor(z / 48), 61);
            if (r < 0.07) put(id.weed[r < 0.04 ? 0 : 1], x, z, 0.7 + rnd(x, z, 21) * 0.5);
            else if (r < 0.085) put(id.thistle[r < 0.078 ? 0 : 1], x, z, 0.8 + rnd(x, z, 21) * 0.4);
            else if (r > 0.93 && e < 0.5 && hedge > 0.93) put(id.willow[r < 0.965 ? 0 : 1], x, z, 0.75 + rnd(x, z, 21) * 0.35, 0.15);
            else if (r > 0.975 && e < 0.45 && hedge < 0.14) put(id.sapling, x, z, 0.75 + rnd(x, z, 21) * 0.5, 0.15);
            else if (r > 0.9988 && e < 0.4) put(id.heap, x, z, 0.7 + rnd(x, z, 22) * 0.6, 0.6, 1, 1, -0.05);
            else if (r < 0.62) put(id.grass[r < 0.4 ? 0 : 1], x, z, 0.7 + r * 0.7);
            else if (r > 0.985 && cr === KIND.potato && pr < 0.3 && W.urbanAt(x, z) < 0.6) put(id.sun, x, z, 0.8 + rnd(x, z, 23) * 0.35, 0.1);
            continue;
          }
          // Rows run along the plot, as the ridges in the ground do.
          const th = (plot.dir / 255) * Math.PI,
            nx = -Math.sin(th),
            nz = Math.cos(th),
            rc = x * nx + z * nz,
            row = (sp: number, j: number) => {
              const d = Math.round(rc / sp) * sp - rc + (rnd(x, z, 24) - 0.5) * j;
              return [x + nx * d, z + nz * d] as const;
            };
          if (cr === KIND.potato) {
            if (r < 0.62) {
              const [X, Z] = row(0.75, 0.14);
              put(id.pot[(r * 6.4) | 0], X, Z, 1.15 + r * 0.65, 0.2, 1, 1, 0.03);
            }
          } else if (cr === KIND.wheat) put(id.wheat[r < 0.5 ? 0 : 1], x, z, 0.92 + r * 0.25, 0.2, 1, 0.86 + pr * 0.22);
          else if (cr === KIND.clover) put(id.clover, x, z, 0.8 + r * 0.5);
          else if (cr === KIND.lawn) put(id.grass[r < 0.5 ? 0 : 1], x, z, 0.2 + 0.12 * r, 0.1, 0.8, 0.9);
          else if (cr === KIND.alfalfa) put(id.alfalfa, x, z, 0.8 + r * 0.45, 0.2, 1, 0.95);
          else if (cr === KIND.orchard) {
            const tr = plot.wood / 255;
            if (tr > 0.35 && r > 0.9985) put(id.stump, x, z, 0.8 + rnd(x, z, 25) * 0.6, 0.1);
            else if (r < (tr > 0.35 ? 0.16 : 0.5)) put(id.grass[0], x, z, 0.6 + r * 0.7);
            else if (r > 0.97) put(id.weed[r < 0.985 ? 0 : 1], x, z, 0.7);
          } else if (cr === KIND.vegetables) {
            const v = Math.floor(rc / 3.6 + pr * 9),
              t = Math.abs(v * 7 + ((pr * 50) | 0)) % 3;
            if (r < (t === 0 ? 0.34 : 0.55)) {
              const [X, Z] = row(0.9, 0.12);
              put(id.veg[t], X, Z, 0.8 + rnd(x, z, 26) * 0.4, 0.2, 1, 1, 0.04);
            }
          } else if (cr === KIND.sunflower) {
            if (r < 0.3) {
              const [X, Z] = row(0.8, 0.1);
              put(id.sun, X, Z, 0.8 + rnd(x, z, 26) * 0.35, 0.1);
            }
          } else if (cr === KIND.stubble) {
            const w4 = rc / 4.6,
              off = Math.abs(w4 - Math.round(w4)) * 4.6;
            if ((pr * 31.3) % 1 > 0.3 && off < 0.5) {
              if (r < 0.03) put(id.cut[2], x, z, 0.85 + r * 5, 0.2);
              else if (r < 0.6) put(id.cut[1], x, z, 0.8 + r * 0.5, 0.8);
            } else if (r < 0.75) put(id.cut[0], x, z, 0.8 + r * 0.6);
            else if (r > 0.99) put(id.dry[0], x, z, 0.7);
          } else {
            /* bare plots: clods and stones raked aside, thistles in patches, last year's straw */ const pt = rnd(Math.floor(x / 9), Math.floor(z / 9), 28),
              q = rnd(x, z, 27);
            if (r < 0.05) put(id.stone[(r * 60) | 0], x, z, 0.025 + q * q * q * 0.13, 1, 1, 1, -0.01);
            else if (r < 0.05 + pt * 0.07) put(id.cut[0], x, z, 0.5 + q * 0.5);
            else if (pt > 0.6 && r > 0.955) put(r > 0.985 ? id.thistle[q < 0.5 ? 0 : 1] : id.dry[q < 0.5 ? 0 : 1], x, z, 0.6 + q * 0.5);
            else if (r > 0.99) put(id.weed[0], x, z, 0.55 + q * 0.4);
          }
        }
      }
    } else {
      const n = (W.atLakes ? 18 : 9) * Qm,
        /* hills round a city: dry tufts and small stones, hardly a green bush */ dry = here.farmless;
      for (let i = 0; i < n; i++) {
        if (i % 8 === 7) yield;
        const x = x0 + rnd(ci, ck, i) * CELL,
          z = z0 + rnd(ck, ci, i + 50) * CELL,
          r = rnd(x, z, 2),
          s = W.slopeAt(x, z);
        if (over.some((q) => onBridge(q, x, z, 0.4)) || W.surfaceAt(x, z) === 'asphalt' || W.urbanAt(x, z) > 0.75 || !W.isClear(x, z) || within(tarred, x, z)) continue;
        const rd = W.nearestRoad(x, z, 7);
        if (rd && rd.dist < rd.road.w / 2 + 0.6) continue;
        if (dry) {
          if (r < 0.03) put(id.shrub[r < 0.015 ? 0 : 1], x, z, 0.4 + r * 12);
          else if (r < 0.06) put(id.thistle[r < 0.045 ? 0 : 1], x, z, 0.5 + rnd(x, z, 28) * 0.5);
          else if (r < 0.34) put(id.dry[r < 0.2 ? 0 : 1], x, z, 0.35 + r);
          else if (r < 0.66) put(id.stone[((r * 90) | 0) % 3], x, z, 0.05 + Math.pow(rnd(x, z, 3), 5) * (s > 0.35 ? 0.5 : 0.1), 1, 1, 1, -0.02);
        } else if (i >= 9 * Qm) {
          /* the high plain at the lakes: small cushions and dry tufts a step or two apart */ if (r < 0.45) put(id.shrub[r < 0.22 ? 0 : 1], x, z, 0.35 + r * 0.9);
          else put(id.dry[r < 0.72 ? 0 : 1], x, z, 0.3 + r * 0.45);
        } else if (r < 0.2) {
          if (r < 0.11 && id.bush.length) put(id.bush[((r * 900) | 0) % id.bush.length], x, z, 0.45 + r * 4);
          else put(id.shrub[r < 0.1 ? 0 : 1], x, z, 0.6 + r * 4.5);
        } else if (r < 0.23) put(id.thistle[r < 0.215 ? 0 : 1], x, z, 0.6 + rnd(x, z, 28) * 0.6);
        else if (r > 0.985 && s < 0.2 && W.urbanAt(x, z) < 0.6) put(id.dung, x, z, 0.8 + rnd(x, z, 29) * 0.5, 1);
        else if (r < 0.48) put(id.dry[r < 0.34 ? 0 : 1], x, z, 0.6 + r);
        else if (r < 0.8) {
          const k = 0.06 + Math.pow(rnd(x, z, 3), 5) * (s > 0.4 ? 1.5 : 0.5);
          if (k > 0.2 && s > 0.75) continue;
          /* a boulder rolls down from there */ if (k > 0.2 && id.rock.length) put(id.rock[((r * 900) | 0) % id.rock.length], x, z, k * 1.2, 1, 1, 1, -0.05);
          else put(id.stone[((r * 90) | 0) % 3], x, z, k, 1, 1, 1, -0.02);
        }
      }
      // Loose stones and dry weeds gather along the edges of the roads.
      if (W.nearestRoad(x0 + 4, z0 + 4, 13))
        for (let i = 0; i < 26 * Qm; i++) {
          if (i % 12 === 11) yield;
          const x = x0 + rnd(ci, ck, i + 90) * CELL,
            z = z0 + rnd(ck, ci, i + 140) * CELL,
            rd = W.nearestRoad(x, z, 9);
          if (!rd) continue;
          const e = rd.dist - rd.road.w / 2,
            q = rnd(x, z, 12),
            town = W.urbanAt(x, z);
          if (e < 0.15 || e > 0.3 + 2.4 * rnd(x, z, 13) || W.roadAt(x, z) > 0.75 || !W.isClear(x, z, 1) || within(tarred, x, z)) continue;
          if (q < 0.62) put(id.stone[((q * 300) | 0) % 3], x, z, 0.03 + Math.pow(rnd(x, z, 14), 4) * (town > 0.5 ? 0.09 : 0.2), 1, 1, 0.95, -0.012);
          else if (town < 0.5 || q > 0.9) put(id.dry[q < 0.8 ? 0 : 1], x, z, 0.45 + rnd(x, z, 15) * 0.6);
        }
    }
    /* boulders in the river, a few together where it runs over rough ground and hardly any between; none where somebody crosses */
    if (id.rock.length && W.stream?.at(x0 + 4, z0 + 4, 6))
      for (let i = 0; i < 16; i++) {
        const x = x0 + ((i % 4) + rnd(ci, ck, i + 200)) * 2,
          z = z0 + ((i >> 2) + rnd(ck, ci, i + 220)) * 2,
          r = rnd(x, z, 41);
        if (r > (rnd(Math.floor(x / 26), Math.floor(z / 26), 42) < 0.4 ? 0.1 : 0.02)) continue;
        const c = W.stream.at(x, z);
        if (!c || c.dist > c.w * 0.4 || !W.isClear(x, z, 3) || W.roadAt(x, z) > 0.03 || W.urbanAt(x, z) > 0.9) continue;
        if (W.bridges.some((b) => Math.hypot(b.x - x, b.z - z) < b.len / 2 + 12 && onBridge(b, x, z, 4))) continue;
        const rd = W.nearestRoad(x, z, 12);
        if (rd && rd.dist < rd.road.w / 2 + 3) continue;
        const q = rnd(x, z, 43),
          k = id.rock[Math.floor(rnd(x, z, 44) * Math.min(3, id.rock.length)) /* the fourth is a flat slab */],
          deep = c.y - W.heightAt(x, z),
          high = Math.max(0.3, deep + 0.14 + 0.32 * q * q + 0.08) / waists.get(k)![48],
          s = Math.max(0.55 + q * 0.6, high / 1.3);
        if (s > c.w * 0.2 || (deep > 0.7 && q > 0.5)) continue; /* few lie in the deep */
        put(k, x, z, s, 0.2, high / s, 0.92, -0.08);
      }
    let y0 = 1e9,
      y1 = -1e9;
    for (let i = 13; i < M.length; i += 16) {
      y0 = Math.min(y0, M[i]);
      y1 = Math.max(y1, M[i]);
      const n = (i - 13) / 16,
        river = id.stone.includes(K[n]) || id.rock.includes(K[n]) ? W.stream?.at(M[i - 1], M[i + 1], 1.2, true) : null;
      if (river) C[n * 3 + 2] *= blue(river.y - M[i]);
    }
    const c: Cell = {
      k: Int8Array.from(K),
      m: Float32Array.from(M),
      c: Float32Array.from(C),
      x: x0 + 4,
      y: (y0 + y1) / 2,
      z: z0 + 4,
      r: K.length ? Math.hypot(8, (y1 - y0) / 2 + 3.5) : 0,
      wet: parts.length ? parts : undefined,
    };
    cache.set(key, c);
    stale.delete(key);
    if (cache.size > 900) cache.delete(cache.keys().next().value!);
  };
  /** Squares still to sow, nearest first, and the one being sown. */ let todo: [number, number][] = [],
    now: Generator<void, void> | null = null,
    fresh = 0,
    since = 0,
    was = performance.now();
  /** Sows for a little while; all: until every square is there. */
  const work = (all = false) => {
    const t0 = performance.now(),
      ms = Math.max(todo.length > 90 ? 4 : todo.length > 24 ? 2.5 : 1.2, Math.min(60, (t0 - was) * 0.08) /* a slow machine may not wait for its plants */);
    was = t0;
    while (now || todo.length) {
      if (!now) {
        const [i, k] = todo.shift()!;
        const key = `${i},${k}`;
        if (cache.has(key) && !stale.has(key)) continue;
        now = sow(i, k);
      }
      if (now.next().done) {
        now = null;
        fresh++;
      }
      if (!all && performance.now() - t0 > ms) break;
    }
    since++;
    if (fresh && ((!now && !todo.length) || since > 7)) {
      fresh = since = 0;
      dirty = true;
    }
  };
  /** What stands in the fields at this time of the year: crops come up in spring and are gone after the harvest. */
  let crop = -1,
    bareNow = -1;
  const seasons = () => {
    const l = g.sky.look;
    if (!id || (Math.abs(l.crop - crop) < 0.03 && Math.abs(l.bare - bareNow) < 0.03)) return;
    crop = l.crop;
    bareNow = l.bare;
    const S = THREE.MathUtils.smoothstep,
      set = (k: number[], v: number) =>
        k.forEach((i) => {
          kinds[i].share = v;
          if (kinds[i].low >= 0) kinds[kinds[i].low].share = v;
        });
    set(id.wheat, S(crop, 0.3, 0.75));
    set([...id.pot, ...id.veg, id.sun], S(crop, 0.5, 0.85));
    set([id.clover, id.alfalfa], S(crop, 0.1, 0.5));
    set(id.weed, 1 - 0.75 * bareNow);
    field.touch();
  };
  let trees: Awaited<ReturnType<typeof createTrees>> | null = null;
  const last = new THREE.Vector3(1e9, 0, 0);
  let dirty = false;
  const R = 46;
  const ring: [number, number][] = [];
  for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) if (Math.hypot(a, b) < 7.2) ring.push([a, b]);
  ring.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); /* nearest cells first */
  /** Which cells stand around the camera, nearest first; the field then shows what is in view. */
  let lv = g.engine.level,
    laid: typeof rugs = [];
  const plants = () => {
    seasons();
    if (lv !== g.engine.level) {
      lv = g.engine.level;
      field.level(lv);
      if (Qm !== LEVEL[lv].grow) {
        Qm = LEVEL[lv].grow;
        cache.clear();
        now = null;
      }
      dirty = true;
    }
    if (laid.length !== rugs.length) {
      const had = new Set(laid),
        has = new Set(rugs);
      now = null;
      for (const u of [...rugs.filter((q) => !had.has(q)), ...laid.filter((q) => !has.has(q))])
        for (const a of [-1, 1])
          for (const b of [-1, 1]) stale.add(`${Math.floor((u.x + a * Math.max(2, u.r)) / CELL)},${Math.floor((u.z + b * Math.max(2, u.r)) / CELL)}`);
      laid = [...rugs];
      dirty = true;
    }
    if (now || todo.length) work();
    else was = performance.now();
    const p = g.camera.position;
    if (p.distanceTo(last) >= 3 || dirty) {
      const high = p.y - w().heightAt(p.x, p.z) > 70,
        R = field.reach.value;
      dirty = false;
      const W = w();
      const first = last.x > 1e8,
        cut = !first && p.distanceTo(last) > 10,
        t0 = performance.now();
      if (cut) now = null;
      last.copy(p);
      field.clear();
      W.stream?.clear(p.x, p.z);
      todo = [];
      if (!high)
        for (const [a, b] of ring) {
          const i = Math.floor(p.x / CELL) + a,
            k = Math.floor(p.z / CELL) + b;
          if (!W.known(i * CELL + 4, k * CELL + 4)) continue;
          const d = Math.hypot(i * CELL + 4 - p.x, k * CELL + 4 - p.z);
          if (d > R + 6) continue;
          if (first && !cache.has(`${i},${k}`)) {
            todo.push([i, k]);
            work(true);
          }
          /* the view was cut: what is near stands there in the very first picture, and the short halt falls into the cut */
          if (cut && d < 30 && !cache.has(`${i},${k}`) && performance.now() - t0 < 60) for (const _ of sow(i, k));
          const c = cache.get(`${i},${k}`);
          if (c) field.near(c, d);
          if (c?.wet) for (let q = 0; q < c.wet.length; q += 6) W.stream?.take(c.wet, q);
          if (!c || stale.has(`${i},${k}`)) todo.push([i, k]);
        }
    }
    field.show();
  };
  g.on('valley:enter', () => (dirty = true));
  return {
    name: 'nature',
    warm: async () => (await trees?.warm()) ?? [],
    async init() {
      const N = 9000 * LEVEL.ultra.grow;
      rock = (await g.assets.texture('textures/cliff_rock_col.' + (await g.assets.ext('cliff_rock')), true)) ?? rock;
      const gm = fieldMat(MEADOW, 0.5),
        wm = fieldMat(CORN, 0.32),
        pm = fieldMat(PLANT, 0.12, { roughness: 0.7 }),
        sm = fieldMat(PLANT, 0.25),
        st = fieldMat(STONE, 0, { color: 0x93877a, roughness: 0.95, envMapIntensity: 1, shadowSide: THREE.BackSide });
      id = {
        reed: two(reed(1), stalks(9, 0, 1.3, 0.012, 0x4a5a2c, 0x98a062, 0, 0.24, 51), wm, 2600, true),
        grass: [
          two(grass(13, 0.34, 0x3d4722, 0x848c49, 0.2, 1), stalks(8, 0, 0.33, 0.017, 0x3f4a24, 0x7f8947, 0, 0.24, 1), gm, N),
          two(grass(10, 0.5, 0x454c28, 0x9a9a58, 0.18, 2), stalks(7, 0, 0.47, 0.016, 0x464e28, 0x96985a, 0, 0.22, 2), gm, N),
        ],
        dry: [add(grass(12, 0.26, 0x86744a, 0xc2ab72, 0.14, 3), gm, R, 2000), add(grass(9, 0.36, 0x7b6c42, 0xb8a468, 0.12, 4), gm, R, 2000)],
        wheat: [
          two(wheat(1), stalks(10, 5, 0.74, 0.013, 0x858348, 0xc6b27a, 0xd2bd84, 0.27, 7), wm, N),
          two(wheat(2), stalks(10, 5, 0.7, 0.013, 0x858348, 0xc4ae72, 0xccb67c, 0.27, 8), wm, N),
        ],
        pot: [1, 2, 3, 4].map((v) =>
          two(
            potato(v),
            leafy(8, 0.14, 0.36, 0.23, 0.062, 0.21, 0.3, 0x263d12, 0x3c5a1e, v + 20, v % 2 ? 2 : 0, v === 1 ? 0xe9e4ee : 0xd6c8e6, 0.022),
            pm,
            3200,
            true,
          ),
        ),
        clover: two(clover(5), leafy(6, 0.1, 0.19, 0.17, 0.06, 0.25, 0.1, 0x2c4a1c, 0x40682a, 9, 1, 0xc49aae, 0.014), pm, N * 2),
        shrub: [add(shrub(1), sm, R, 1200, true), add(shrub(2), sm, R, 1200, true)],
        stone: [1, 2, 3].map((v) => {
          return two(stone(v, 1), stone(v, 0), st, 1500, true);
        }),
        rock: [],
        bush: [],
        alfalfa: two(alfalfa(1), leafy(8, 0.16, 0.42, 0.19, 0.035, 0.2, 1.3, 0x2b421a, 0x476a2b, 31, 4, 0x8a6fb4, 0.014), gm, N * 2),
        veg: [
          () => leafy(8, 0.05, 0.14, 0.24, 0.085, 0.13, 0.5, 0x476140, 0x71884f, 51),
          () => stalks(7, 0, 0.37, 0.016, 0x4d6b45, 0x7c9a62, 0, 0.16, 52),
          () => leafy(9, 0.09, 0.3, 0.17, 0.045, 0.13, 0.5, 0x3b5a22, 0x47692a, 53),
        ].map((far, t) => two(vegetable(t), far(), pm, 3000, true)),
        sun: add(sunflower(1), sm, R, 700, true),
        cut: [two(cut(0), far(6, 0.12, 0.03, 0xa89058, 0xd8c188, 0.24, 32), sm, N), add(cut(1), sm, R, 1500), add(cut(2), sm, R, 160, true)],
        thistle: [add(thistle(1), sm, R, 500, true), add(thistle(2), sm, R, 500, true)],
        weed: [add(weed(1), gm, R, 900), add(weed(2), gm, R, 900)],
        heap: add(heap(), st, R, 40, true),
        stump: add(stump(), sm, R, 60, true),
        sapling: add(sapling(), sm, R, 160, true),
        willow: [1, 2].map((v) => add(willow(v), sm, R, 420, true)),
        dung: add(paint(plain(new THREE.SphereGeometry(0.11, 7, 4, 0, 6.283, 0, 1.57).scale(1, 0.3, 1)), new THREE.Color(0.34, 0.27, 0.18)), st, R, 80),
      };
      const one = async (nm: string, unit: boolean) => {
        const gl = await g.assets.model(`nature/${nm}.glb`).catch(() => null);
        if (!gl) return null;
        let out: [THREE.BufferGeometry, THREE.MeshStandardMaterial] | null = null;
        gl.scene.updateMatrixWorld(true);
        gl.scene.traverse((x) => {
          const m = x as THREE.Mesh;
          if (m.isMesh && !out) out = [m.geometry.clone().applyMatrix4(m.matrixWorld), m.material as THREE.MeshStandardMaterial];
        });
        if (out && unit) {
          const m = (out as [THREE.BufferGeometry, THREE.Material])[1];
          m.onBeforeCompile = (s) => mossy(s);
          m.customProgramCacheKey = () => 'boulder';
          m.userData.adopted = false;
          const q = (out as [THREE.BufferGeometry, THREE.Material])[0];
          q.computeBoundingBox();
          const b = q.boundingBox!;
          q.scale(1 / (b.max.x - b.min.x), 1 / (b.max.x - b.min.x), 1 / (b.max.x - b.min.x));
        }
        return out as [THREE.BufferGeometry, THREE.MeshStandardMaterial] | null;
      };
      const [rocks, bushes] = await Promise.all([
        Promise.all([1, 2, 4, 5].map((n) => one('rock_' + n, true))),
        Promise.all([2, 3].map((n) => one('shrub_' + n, false))),
      ]);
      rocks.forEach((r, i) => r?.[0].translate(0, -[0.06, 0.05, 0.22, 0.04][i], 0)); // sink the overhanging undersides
      for (const r of rocks)
        if (r) {
          id.rock.push(add(r[0], r[1], R, 260, true));
          waists.set(id.rock[id.rock.length - 1], girth(r[0]));
        }
      for (const r of bushes)
        if (r) {
          r[1].side = THREE.DoubleSide;
          r[1].alphaTest = 0.4;
          r[1].transparent = false;
          const nr = r[0].attributes.normal,
            ps = r[0].attributes.position;
          for (let i = 0; i < nr.count; i++) {
            nv.set(ps.getX(i) * 0.7, 0.8, ps.getZ(i) * 0.7).normalize();
            nr.setXYZ(i, nv.x, nv.y, nv.z);
          }
          nr.needsUpdate = true;
          const wn = WIND(0.2, false);
          r[1].onBeforeCompile = (s) => {
            s.uniforms.uR = uR(R);
            wn(s);
          };
          r[1].customProgramCacheKey = () => 'bush';
          r[1].userData.adopted = false;
          r[1].userData.snow = true;
          id.bush.push(add(r[0], r[1], R, 900, true));
        }
      await w().stands; // no tree on the way up to the old fort
      /* the menu is up meanwhile: `breath()` lets the page draw and answer between the pieces */ const wet = new Set<string>();
      for (const r of w().j.rivers)
        for (let k = 0; k + 3 < r.p.length; k += 2) {
          if (!(k & 15)) await breath();
          for (let q = 0; q < 6; q++) {
            const x = r.p[k] + ((r.p[k + 2] - r.p[k]) * q) / 6,
              z = r.p[k + 1] + ((r.p[k + 3] - r.p[k + 1]) * q) / 6,
              e = r.w / 2 + 0.4;
            for (let a = -e; a <= e; a += 0.9)
              for (let b = -e; b <= e; b += 0.9) if (Math.hypot(a, b) <= e) wet.add(`${Math.round(x + a)},${Math.round(z + b)}`);
          }
        }
      const inRiver = (x: number, z: number) => wet.has(`${Math.round(x)},${Math.round(z)}`);
      const stands = (x: number, z: number, side: number) => {
        const rd = w().nearestRoad(x, z, 9, 4);
        return !(!w().isClear(x, z, 1) || inRiver(x, z) || w().j.bridges.some((b) => onBridge(b, x, z, 1.4)) || (rd && rd.dist < rd.road.w / 2 + side));
      };
      const t = w().trees;
      for (let i = 0; i < t.length; i += 6) {
        if (!(i % 768)) await breath();
        const x = t[i],
          z = t[i + 2],
          y = (t[i + 1] = w().heightAt(x, z));
        if (!stands(x, z, 1.2)) {
          t[i + 1] = -500;
          continue;
        }
        /* none on a road or in the water */ g.physics.stream(x, z, 1, () =>
          RAPIER.ColliderDesc.cylinder(2, 0.22 * t[i + 4])
            .setTranslation(x, y + 1.9, z)
            .setCollisionGroups(groups(G.STATIC, 0xffff)),
        );
      }
      await breath();
      {
        const t = w().trees,
          bareAt = swept(w().j.roads),
          low = undergrowth(
            t,
            (x, z) =>
              !bareAt(x, z) &&
              stands(x, z, 2) &&
              ![
                [1.4, 0],
                [-1.4, 0],
                [0, 1.4],
                [0, -1.4],
              ].some(([a, b]) => inRiver(x + a, z + b)) &&
              w().urbanAt(x, z) < 0.3 &&
              Math.hypot(x + 1649, z + 583) > 36,
          );
        for (let i = 0; i < low.length; i += 6) low[i + 1] = w().heightAt(low[i], low[i + 2]);
        const all = new Float32Array(t.length + low.length);
        all.set(t);
        all.set(low, t.length);
        w().trees = all;
        if (g.q.has('qa')) console.info(`undergrowth ${low.length / 6}`);
      }
      await breath();
      trees = await createTrees(g);
      await breath();
      const placeHarvest = harvest(g, root, stands, fieldMat(STRAW, 0, { roughness: 1 }));
      g.scene.add(root);
      g.engine.before.push(() => {
        plants();
        trees?.update();
        placeHarvest();
      }); /* with the camera of this very frame */
    },
  };
}
