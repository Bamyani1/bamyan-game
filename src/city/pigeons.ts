/** Pigeons round a sight: they walk and peck on the ground, sit on ledges, circle overhead, and go up when somebody walks into them. All motion on the graphics chip, two draw calls. */
import * as THREE from 'three';
import type { Game } from '../core/types';
import { birdShape } from '../world/bird';
export type V3 = [number, number, number];
/** walk: r metres round the middle on the ground; sit: on the given spots; fly: in a circle of r metres. */
export interface Flock {
  kind: 'walk' | 'sit' | 'fly';
  at: V3;
  r: number;
  n: number;
  spots?: V3[];
  /** the height they walk on, if not the plain ground */ ground?: (x: number, z: number) => number;
}
const SIZE = 0.33,
  /** seconds until a flock that went up may go up again */ BACK = 26,
  /** metres from which on they are not drawn */ SEEN = 420,
  /** metres from the eye up to which a bird is a fine one */ CLOSE = 14,
  KIND = { walk: 0, sit: 1, fly: 2 };
const VERT = /* glsl */ `attribute vec3 stand; attribute float wing,tone; attribute vec4 home; attribute float flock; uniform vec4 uF[FLOCKS], uC[FLOCKS]; uniform float uT; varying float vTone,vHue;
  float bh(float a){ return fract(sin(a*127.1)*43758.5453); }
  /* where a walking bird stands: a new spot every few seconds, a few steps between */
  vec3 walk(float t,float s,out float go,out float yaw){ float p=t*.21+s*13., i=floor(p), f=fract(p); vec2 a=vec2(bh(i+s*97.),bh(i*1.7+s*31.)), b=vec2(bh(i+1.+s*97.),bh((i+1.)*1.7+s*31.)); float g=smoothstep(.55,.95,f); vec2 q=(mix(a,b,g)-.5)*1.5, d=b-a; go=g>0.&&g<1.?1.:0.; yaw=atan(d.x,d.y)+(go>0.?0.:(bh(i+s*7.)-.5)*step(f,.5)*1.2); return vec3(q.x,0.,q.y); }
  vec3 fly(float t,vec4 F,vec4 C,float s){
    if(C.w>1.5){ float a=t*(.36+.04*sin(s*40.))+s*.9, R=F.w*(1.+.22*sin(t*.11+s*3.)); return F.xyz+vec3(cos(a)*R,sin(a*.7+s*2.)*4.+s*7.-3.,sin(a)*R*.72)+vec3(sin(t*.5+s*60.),.6*sin(t*.8+s*90.),cos(t*.43+s*70.))*2.4; }
    float q=clamp((t-C.x-s*.8)/(15.+s*7.),0.,1.), a=q*6.2831, d=C.y+(s-.5)*.7, R=17.+s*7.; vec2 l=vec2(sin(a),1.-cos(a)), k=vec2(cos(d),sin(d));
    return home.xyz+vec3(k.x*l.x-k.y*l.y,0.,k.y*l.x+k.x*l.y)*R+vec3(0.,pow(max(sin(a*.5),0.),.8)*(10.+s*8.),0.); }
  vec3 bird(){ int i=int(flock+.5); vec4 F=uF[i], C=uC[i]; float s=home.w, sr=s*6.2831; vec3 o=fly(uT,F,C,s), n=fly(uT+.12,F,C,s), d=n-o; float sp=length(d)/.12; bool sit=C.w<1.5&&sp<.4; float yaw=atan(d.x,d.z), pitch=asin(clamp(d.y/max(length(d),.001),-.8,.8)); vec3 v=position; vTone=tone; vHue=bh(s*17.);
    if(sit){ v=stand; pitch=0.; float st=0.; if(C.w<.5) o+=walk(uT,s,st,yaw); else yaw=sr+floor(uT*.13+s*9.)*1.7;
      float k=C.w<.5?smoothstep(.35,.8,sin(uT*1.9+sr*5.))*step(.35,fract(uT*.09+s))*(1.-st):0., an=k*(.95+.12*sin(uT*15.+sr))+st*.12*sin(uT*17.+sr);
      if(v.y>.2){ vec2 q=v.yz-vec2(.22,-.05); float ca=cos(an),sa=sin(an); v.yz=vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca)+vec2(.22,-.05); }
      if(st>0.&&tone>1.2) v.z+=.05*sin(uT*17.+sr+(v.x>0.?0.:3.14)); }
    else { float gl=smoothstep(.75,-.1,sin(uT*.7+sr*2.)), w=sin(uT*48.+sr*7.), an=w*mix(.3,1.,gl)*.95+.18, bend=wing*wing; v.y+=abs(v.x)*sin(an)*(.75+.5*bend); v.x*=mix(1.,cos(an),wing); v.z+=wing*w*-.06; v.xy=mat2(.955,.295,-.295,.955)*v.xy; }
    /* none flies into the eye */ if(!sit){ vec3 e=o-cameraPosition; float m=length(e); o+=e/max(m,.01)*max(0.,2.6-m); }
    float dist=distance(o,cameraPosition); v*=${SIZE.toFixed(2)}*(.92+.16*bh(s*9.))*(1.+.9*smoothstep(150.,600.,dist)); v.yz=mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch))*v.yz; float cy=cos(yaw),sy=sin(yaw); return o+vec3(v.x*cy+v.z*sy,v.y,-v.x*sy+v.z*cy); }`;
/** white: how many of them are white, 0 to 1; the others are grey, some brown. */
export function pigeons(g: Game, flocks: Flock[], white: number) {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    N = flocks.reduce((s, f) => s + f.n, 0),
    home = new Float32Array(N * 4),
    id = new Float32Array(N),
    up = flocks.map(() => -99),
    near = { value: flocks.map(() => 0) },
    /** where the eye was when the fine birds were chosen */ from = { value: new THREE.Vector3(1e9, 0, 0) },
    uF = { value: flocks.map((f) => new THREE.Vector4(...f.at, f.r)) },
    uC = { value: flocks.map((f) => new THREE.Vector4(-99, 0, 0, KIND[f.kind])) },
    night = { value: 0 },
    mid = new THREE.Vector3(...flocks[0].at),
    group = new THREE.Group();
  let i = 0;
  flocks.forEach((f, a) => {
    for (let j = 0; j < f.n; j++, i++) {
      const q = (rnd() + rnd()) * 0.62 * f.r,
        w = rnd() * Math.PI * 2,
        x = f.at[0] + Math.cos(w) * q * 1.2,
        z = f.at[2] + Math.sin(w) * q * 0.8,
        p = f.spots?.[Math.floor((j * f.spots.length) / f.n)] ?? [x, f.kind === 'walk' ? g.world.heightAt(x, z) : f.at[1], z];
      home.set([...p, rnd()], i * 4);
      id[i] = a;
    }
  });
  const U = { uF, uC, uT: g.engine.uniforms.gTime, uNear: near, uFrom: from, uNight: night },
    head = `uniform float uNear[${flocks.length}], uNight; uniform vec3 uFrom;\n` + VERT.replaceAll('FLOCKS', String(flocks.length)),
    /* at night only those on the ledges are there */ gone = 'uNight>.5&&uC[int(flock+.5)].w!=1.';
  const hook = (m: THREE.Material, dye: boolean, skip: boolean) => {
    m.onBeforeCompile = (c) => {
      Object.assign(c.uniforms, U);
      c.vertexShader = c.vertexShader
        .replace('#include <common>', `#include <common>\n${head}`)
        .replace('#include <begin_vertex>', `vec3 transformed=${gone}${skip ? `||(uNear[int(flock+.5)]>.5&&distance(home.xyz,uFrom)<${CLOSE}.)` : ''}?vec3(0.,-9e3,0.):bird();`);
      if (dye)
        c.fragmentShader = c.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vTone,vHue;')
          .replace(
            '#include <map_fragment>',
            `diffuseColor.rgb=vTone>1.2?vec3(.42,.12,.1):vHue<${white.toFixed(2)}?vec3(.52,.51,.48)*(.72+.3*min(vTone,1.)):(vHue>.95?vec3(.15,.11,.09):vec3(.16,.175,.205))*(.35+.95*min(vTone,1.));`,
          );
    };
    m.customProgramCacheKey = () => `pigeons ${dye} ${skip} ${white} ${flocks.length}`;
  };
  /* simple birds everywhere, and for the shadows; where somebody is close, fine ones in their place */
  const make = (plain: boolean) => {
    const s = birdShape(plain),
      geo = new THREE.InstancedBufferGeometry(),
      mat = new THREE.MeshLambertMaterial({ flatShading: true, side: THREE.DoubleSide, name: 'pigeons' });
    for (const k of ['position', 'stand', 'wing', 'tone']) geo.setAttribute(k, s.getAttribute(k));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(s.getAttribute('position').count * 3).fill(0.577), 3));
    geo.setAttribute('home', new THREE.InstancedBufferAttribute(home.slice(), 4));
    geo.setAttribute('flock', new THREE.InstancedBufferAttribute(id.slice(), 1));
    geo.instanceCount = plain ? N : 0;
    geo.boundingSphere = new THREE.Sphere(mid, 90);
    hook(mat, true, plain);
    g.engine.adoptMaterial(mat);
    const m = new THREE.Mesh(geo, mat);
    m.name = plain ? 'pigeons' : 'pigeons near';
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const far = make(true),
    fine = make(false),
    shade = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  fine.visible = false;
  hook(shade, false, false);
  far.castShadow = true;
  far.customDepthMaterial = shade;
  let shown = '',
    looked = 0;
  /* the fine ground comes with its tile, later than the birds: they are set on it then */
  const settle = () => {
    let moved = false;
    for (let k = 0; k < N; k++) {
      const f = flocks[id[k]];
      if (f.kind !== 'walk') continue;
      const y = (f.ground ?? ((x, z) => g.world.heightAt(x, z)))(home[k * 4], home[k * 4 + 2]);
      if (Math.abs(y - home[k * 4 + 1]) < 0.02) continue;
      home[k * 4 + 1] = y;
      moved = true;
    }
    if (!moved) return;
    const H = far.geometry.getAttribute('home') as THREE.InstancedBufferAttribute;
    (H.array as Float32Array).set(home);
    H.needsUpdate = true;
    shown = '';
  };
  return {
    group,
    update() {
      const c = g.camera.position,
        d = Math.hypot(c.x - mid.x, c.z - mid.z);
      group.visible = d < SEEN;
      if (!group.visible) return;
      if (d < 200 && performance.now() - looked > 2000) {
        looked = performance.now();
        settle();
      }
      night.value = g.engine.uniforms.gNight.value > 0.75 ? 1 : 0;
      flocks.forEach((f, a) => {
        const l = Math.hypot(f.at[0] - c.x, f.at[1] - c.y, f.at[2] - c.z) - f.r;
        near.value[a] = f.kind === 'fly' ? 0 : l < (near.value[a] ? 20 : 17) ? 1 : 0;
      });
      const key = near.value.join();
      if (key !== shown || (fine.visible && from.value.distanceToSquared(c) > 2.25)) {
        shown = key;
        from.value.copy(c);
        const G = fine.geometry as THREE.InstancedBufferGeometry,
          H = G.getAttribute('home') as THREE.InstancedBufferAttribute,
          I = G.getAttribute('flock') as THREE.InstancedBufferAttribute;
        let n = 0;
        for (let k = 0; k < N; k++)
          if (near.value[id[k]] && Math.hypot(home[k * 4] - c.x, home[k * 4 + 1] - c.y, home[k * 4 + 2] - c.z) < CLOSE + 0.01) {
            (H.array as Float32Array).set(home.subarray(k * 4, k * 4 + 4), n * 4);
            I.array[n++] = id[k];
          }
        G.instanceCount = n;
        H.needsUpdate = I.needsUpdate = true;
        fine.visible = n > 0;
      }
      const t = g.engine.uniforms.gTime.value as number,
        p = g.player?.position;
      if (d > 160 || night.value || typeof p?.x !== 'number') return;
      flocks.forEach((f, a) => {
        if (f.kind !== 'walk' || t - up[a] < BACK) return;
        const x = f.at[0] - p.x,
          z = f.at[2] - p.z;
        if (Math.hypot(x, z) > f.r * 0.75 + 2.2) return;
        up[a] = t;
        uC.value[a].x = t;
        uC.value[a].y = Math.atan2(z, x) - 0.6;
        g.audio.play('pigeons_up', { pos: new THREE.Vector3(f.at[0], f.at[1] + 1, f.at[2]) });
      });
    },
  };
}
