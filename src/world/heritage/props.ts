/** Small things: steps, floors, scaffolding, rubble, room furniture, the dig. Merged buffers with one shared material. */
import * as THREE from 'three';
import type { Physics } from '../../core/physics';
import { clamp, fb, n3, rng } from './lib';
import type { RockShared } from './rock';
/** Surface kinds for the shader. */
export const K = { plain: 0, wood: 1, cloth: 2, metal: 3, stone: 4, glow: 5, carpet: 6, mud: 7, brick: 8 } as const;
type Kind = keyof typeof K;
type P3 = [number, number, number];
export class Props {
  p: number[] = [];
  n: number[] = [];
  t: number[] = [];
  c: number[] = [];
  k: number[] = [];
  i: number[] = [];
  sky = 1;
  lamp = 0;
  private col = new THREE.Color();
  private m = new THREE.Matrix4();
  private q = new THREE.Vector3();
  private e = new THREE.Vector3();
  add(g: THREE.BufferGeometry, kind: Kind, color: number, m = new THREE.Matrix4(), jit = 0) {
    const s = this.p.length / 3,
      P = g.attributes.position,
      N = g.attributes.normal,
      U = g.attributes.uv;
    this.col.set(color);
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      this.q.fromBufferAttribute(P, i);
      this.e.fromBufferAttribute(N, i);
      if (jit) {
        const w = this.q;
        w.addScaledVector(this.e, fb(w.x * 2.1 + s, w.y * 2.1, w.z * 2.1, 2) * jit);
      }
      this.q.applyMatrix4(m);
      this.e.applyMatrix3(nm).normalize();
      this.p.push(this.q.x, this.q.y, this.q.z);
      this.n.push(this.e.x, this.e.y, this.e.z);
      this.t.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      this.c.push(this.col.r, this.col.g, this.col.b);
      this.k.push(K[kind] * 20, this.sky * 255, this.lamp * 255, 0);
    }
    const I = g.index;
    if (I) for (let i = 0; i < I.count; i++) this.i.push(s + I.getX(i));
    else for (let i = 0; i < P.count; i++) this.i.push(s + i);
    g.dispose();
  }
  mat(p: P3, r: P3 = [0, 0, 0], s: P3 = [1, 1, 1]) {
    return this.m.clone().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), new THREE.Vector3(...s));
  }
  box(p: P3, s: P3, kind: Kind, c: number, r: P3 = [0, 0, 0], base?: THREE.Matrix4) {
    const m = this.mat(p, r);
    this.add(new THREE.BoxGeometry(...s), kind, c, base ? base.clone().multiply(m) : m);
  }
  rod(a: P3, b: P3, r: number, kind: Kind, c: number, seg = 6, base?: THREE.Matrix4) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      d = B.clone().sub(A),
      l = d.length();
    const m = new THREE.Matrix4().compose(
      A.add(B).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    this.add(new THREE.CylinderGeometry(r, r, l, seg, 1), kind, c, base ? base.clone().multiply(m) : m);
  }
  lathe(p: P3, pts: [number, number][], kind: Kind, c: number, base?: THREE.Matrix4, seg = 14, r: P3 = [0, 0, 0]) {
    const m = this.mat(p, r);
    this.add(
      new THREE.LatheGeometry(
        pts.map((q) => new THREE.Vector2(...q)),
        seg,
      ),
      kind,
      c,
      base ? base.clone().multiply(m) : m,
    );
  }
  blob(p: P3, s: P3, kind: Kind, c: number, jit = 0.25, base?: THREE.Matrix4, r: P3 = [0, 0, 0], d = 2) {
    const g = new THREE.SphereGeometry(1, 6 * d, 4 * d);
    const m = this.mat(p, r, s);
    this.add(g, kind, c, base ? base.clone().multiply(m) : m, jit);
  }
  /** The points that came since there were `n` numbers in `p`. */
  since(n: number) {
    return new Float32Array(this.p.slice(n));
  }
  mesh(mat: THREE.Material, name: string) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute('pc', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('k', new THREE.BufferAttribute(new Uint8Array(this.k), 4, true));
    g.setIndex(this.i);
    const o = new THREE.Mesh(g, mat);
    o.name = name;
    o.castShadow = o.receiveShadow = true;
    return o;
  }
}
/** Scanned rock for every stone, set once the textures are there. */
export const stoneTex = { col: { value: null as THREE.Texture | null }, nor: { value: null as THREE.Texture | null } };
export function propMaterial(s: RockShared) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
  m.name = 'heritage-props';
  m.userData.snow = true;
  m.customProgramCacheKey = () => 'heritage-props';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uEnv: s.env, uLamp: s.lamp, tSC: stoneTex.col, tSN: stoneTex.nor });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 pc; attribute vec4 k; varying vec3 vPc,vWp; varying vec4 vK; varying vec2 vQ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPc=pc; vK=k; vQ=uv; vWp=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
      varying vec3 vPc,vWp; varying vec4 vK; varying vec2 vQ; uniform float uEnv,uLamp; uniform sampler2D tSC,tSN; float pR,pM; vec3 pN; float ph(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float pn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(ph(i),ph(i+vec3(1,0,0)),f.x),mix(ph(i+vec3(0,1,0)),ph(i+vec3(1,1,0)),f.x),f.y),mix(mix(ph(i+vec3(0,0,1)),ph(i+vec3(1,0,1)),f.x),mix(ph(i+vec3(0,1,1)),ph(i+vec3(1,1,1)),f.x),f.y),f.z); }
      vec3 rug(vec2 u){ vec2 e=min(u,1.-u); float b=min(e.x*1.6,e.y*2.4); vec3 r=vec3(.23,.022,.02),d=vec3(.022,.02,.035),w=vec3(.5,.4,.27); vec2 g=fract(u*vec2(3.,5.))-.5; float a=abs(g.x)*1.15+abs(g.y); vec3 c=mix(r,d,smoothstep(.44,.42,a)); c=mix(c,r*1.3,smoothstep(.35,.33,a)); c=mix(c,w,smoothstep(.2,.18,a)*.8); c=mix(c,d,smoothstep(.12,.1,a)); c=mix(c,w,step(.46,max(abs(g.x),abs(g.y)))*.35); if(b<.17){ vec2 z=fract(u*vec2(18.,30.))-.5; c=mix(d,w,smoothstep(.32,.28,abs(z.x)+abs(z.y))*.7); if(b<.03||(b>.14&&b<.17)) c=r*.8; } return c; }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `int kd=int(vK.x*255./20.+.5); vec3 c=vPc; float a=pn(vWp*3.1),b=pn(vWp*17.),d=pn(vWp*61.); pR=.92; pM=0.; if(kd==1){ float g=pn(vWp*vec3(9.,34.,9.)); c*=.55+.5*g+.25*b; pR=.85; } else if(kd==2) c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.35)*(.7+.3*a+.2*d); else if(kd==3){ float r=smoothstep(.42,.7,a*.6+b*.4); c=mix(c,vec3(.22,.09,.035)*(.6+.8*b),r*.8); pM=.75*(1.-r); pR=mix(.42,.95,r); } else if(kd==4){ /* the cliff's own rock from three sides, dust where it lies flat */
        vec3 gn=inverseTransformDirection(normalize(vNormal),viewMatrix); vec3 w=pow(abs(gn),vec3(4.)); w/=w.x+w.y+w.z; vec3 q=vWp*.62; vec3 rc=texture2D(tSC,q.zy).rgb*w.x+texture2D(tSC,q.xz).rgb*w.y+texture2D(tSC,q.xy).rgb*w.z; vec3 q3=vWp*2.3; float fd=dot(texture2D(tSC,q3.zy).rgb*w.x+texture2D(tSC,q3.xz).rgb*w.y+texture2D(tSC,q3.xy).rgb*w.z,vec3(.33));
        rc=mix(vec3(dot(rc,vec3(.33))),rc,.25); c=mix(vec3(dot(c,vec3(.33))),c,.72); c=mix(c,c*rc*2.3,.8)*(.7+1.*fd)*(.8+.35*a); c=mix(c,vec3(.45,.375,.28)*(.85+.25*b),smoothstep(.45,.95,gn.y+.3*(a-.5))*.6);
        vec2 nx=texture2D(tSN,q.zy).xy*2.-1.+(texture2D(tSN,q3.zy).xy*2.-1.)*.6, ny=texture2D(tSN,q.xz).xy*2.-1.+(texture2D(tSN,q3.xz).xy*2.-1.)*.6, nz=texture2D(tSN,q.xy).xy*2.-1.+(texture2D(tSN,q3.xy).xy*2.-1.)*.6; pN=normalize(gn+1.1*(vec3(0.,nx.y,nx.x)*w.x+vec3(ny.x,0.,ny.y)*w.y+vec3(nz.x,nz.y,0.)*w.z)); } else if(kd==7){ float st=pn(vWp*vec3(40.,40.,40.)+a*9.); c*=.74+.3*a+.16*b+.18*smoothstep(.62,.8,st); } else if(kd==8){ vec2 u=vec2((vWp.x+vWp.z)*3.1,vWp.y*9.); u.x+=.5*floor(mod(u.y,2.)); vec2 f=abs(fract(u)-.5); c*=(.7+.3*a+.25*ph(vec3(floor(u),2.)))*(1.-.4*smoothstep(.4,.47,max(f.x,f.y))); } else if(kd==6){ c=rug(vQ)*(.75+.3*a+.25*d); } else c*=.75+.25*a+.2*b;
      c=mix(c,vec3(.42,.32,.21),(kd==5?0.:.34)*smoothstep(.3,.9,a*.6+b*.5)); diffuseColor.rgb=c;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pR;')
      .replace('#include <normal_fragment_maps>', 'if(kd==4) normal=normalize((viewMatrix*vec4(pN,0.)).xyz);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=pM;')
      .replace(
        '#include <aomap_fragment>',
        'float oE=mix(1.,uEnv,step(vK.y,.9)); reflectedLight.indirectDiffuse*=vK.y*oE; reflectedLight.indirectSpecular*=vK.y*oE; reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(1.,.7,.42)*vK.z*uLamp*1.5+vec3(.02,.018,.016)*(1.-vK.y)); if(kd==5) totalEmissiveRadiance+=vec3(1.,.62,.28)*7.;',
      );
  };
  return m;
}
/** Irregular stones as instances: x, y, z, size, yaw per stone. */
export function stones(list: Float32Array | number[], mat: THREE.Material, cell: number, sink = 0.25, det = 1): THREE.InstancedMesh[] {
  if (!(list instanceof Array)) {
    const a: number[] = [],
      b: number[] = [],
      big: number[] = [];
    for (let i = 0; i < list.length; i += 5) (list[i + 3] > 1.35 ? big : list[i + 3] > 0.38 ? a : b).push(...list.subarray(i, i + 5));
    return [...stones(big, mat, cell * 1.6, sink, 2), ...stones(a, mat, cell, sink), ...stones(b, mat, cell, sink, 0)];
  }
  const bases = [1, 2, 3, 4].map((sh) => {
    const base = new THREE.IcosahedronGeometry(1, det);
    const p = base.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const f = 0.72 + n3(x * 1.3 + 4 * sh, y * 1.3, z * 1.3 + sh) * 0.62 + (det > 0 ? fb(x * 2.6 + sh * 9, y * 2.6, z * 2.6, 3) * 0.32 : 0);
      p.setXYZ(i, clamp(x * f, -0.72, 0.6 + 0.09 * sh), clamp(y * f * 0.8, -0.6, 0.78 - 0.08 * sh), clamp(z * f, -0.62 - 0.07 * sh, 0.7));
    }
    base.computeVertexNormals();
    const n = p.count;
    {
      const N = base.attributes.normal,
        by = new Map<string, number[]>();
      for (let i = 0; i < n; i++) {
        const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
        const a = by.get(k);
        if (a) a.push(i);
        else by.set(k, [i]);
      }
      for (const a of by.values()) {
        const v = new THREE.Vector3(),
          f = new THREE.Vector3();
        for (const i of a) v.add(f.fromBufferAttribute(N, i));
        v.normalize();
        for (const i of a) {
          f.fromBufferAttribute(N, i)
            .lerp(v, det > 1 ? 0.25 : 0.3)
            .normalize();
          N.setXYZ(i, f.x, f.y, f.z);
        }
      }
    }
    base.setAttribute('pc', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    base.setAttribute(
      'k',
      new THREE.BufferAttribute(
        new Uint8Array(n * 4).map((_, i) => (i % 4 === 0 ? K.stone * 20 : i % 4 === 1 ? 255 : 0)),
        4,
        true,
      ),
    );
    return base;
  });
  const by = new Map<string, number[]>();
  for (let i = 0; i < list.length; i += 5) {
    const k = `${Math.floor(list[i] / cell)},${Math.floor(list[i + 2] / cell)}`;
    let a = by.get(k);
    if (!a) by.set(k, (a = []));
    a.push(i);
  }
  const R = rng(3),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    v = new THREE.Vector3(),
    s = new THREE.Vector3();
  const out: THREE.InstancedMesh[] = [];
  let nth = 0;
  for (const a of by.values()) {
    const o = new THREE.InstancedMesh(bases[nth++ % 4], mat, a.length);
    a.forEach((i, j) => {
      const z = list[i + 3];
      e.set(R() * 0.7, list[i + 4], R() * 0.7);
      q.setFromEuler(e);
      v.set(list[i], list[i + 1] + z * (0.5 - sink), list[i + 2]);
      s.set(z * (0.8 + R() * 0.7), z * (0.7 + R() * 0.5), z * (0.8 + R() * 0.7));
      o.setMatrixAt(j, m.compose(v, q, s));
    });
    o.castShadow = det > 0;
    o.receiveShadow = true;
    o.computeBoundingSphere();
    o.name = det ? 'stones' : 'pebbles';
    out.push(o);
  }
  return out;
}
/** The solids of those that are wider than `min` metres from the middle, each as it is drawn. */
export function hard(ph: Physics, l: THREE.InstancedMesh[], min: number) {
  const m = new THREE.Matrix4(),
    v = new THREE.Vector3();
  for (const o of l)
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      const r = v.setFromMatrixColumn(m, 0).length();
      if (r < min) continue;
      v.setFromMatrixPosition(m);
      ph.stream(v.x, v.z, r, () => {
        const p = o.geometry.attributes.position,
          b = new Float32Array(p.count * 3);
        o.getMatrixAt(i, m);
        for (let k = 0; k < p.count; k++)
          v.fromBufferAttribute(p, k)
            .applyMatrix4(m)
            .toArray(b, k * 3);
        return ph.hullDesc(b);
      });
    }
}
export function stoneMaterial(s: RockShared, color: number) {
  const m = propMaterial(s);
  m.name = 'heritage-stone' + color;
  m.side = THREE.FrontSide;
  const f = m.onBeforeCompile;
  const c = new THREE.Color(color);
  m.customProgramCacheKey = () => 'heritage-stone';
  m.onBeforeCompile = (sh, r) => {
    f.call(m, sh, r);
    sh.uniforms.uTint = { value: c };
    sh.vertexShader = sh.vertexShader.replace('vWp=(modelMatrix*vec4(position,1.)).xyz;', 'vWp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('uniform float uEnv,uLamp;', 'uniform float uEnv,uLamp; uniform vec3 uTint;')
      .replace('vec3 c=vPc;', 'vec3 c=vPc*uTint;');
  };
  return m;
}
