import * as THREE from 'three';
import type { Game, System } from '../core/types';
import { Probes } from '../core/post/probes';
import { Rain } from '../core/post/rain';
import { Snowfall } from '../core/post/snowfall';
/** What moves in the air: hearth smoke over the houses, doves and raptors, dust blown off bare ground. Three draw calls, all motion on the GPU. */
/** Colour and strength of the sun and of the sky on thin things in the air; also used by loose.ts. */
export const light = { sun: { value: new THREE.Color() }, amb: { value: new THREE.Color() } };
const PLUMES = 150,
  GUSTS = 46,
  FLOCKS = 12;
const NOISE = /* glsl */ `float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }`;
const LIT = /* glsl */ `uniform vec3 sun,amb,gSunDir; vec3 lit(vec3 c,vec3 w,float up){ vec3 v=normalize(w-cameraPosition); float f=pow(max(dot(v,gSunDir),0.),5.); return c*(sun*(.2+.25*up+.7*f)*.3183+amb*.85); }`;
type Flock = {
  n: number;
  r: number;
  x: number;
  y: number;
  z: number;
  sp: number;
  size: number;
  ground: boolean;
  home: [number, number];
  t0: number;
  sat: boolean;
  way: number;
};

class Air implements System {
  name = 'air';
  private U: Record<string, THREE.IUniform>;
  private smoke!: THREE.InstancedMesh;
  private sA!: THREE.InstancedBufferAttribute;
  private sB!: THREE.InstancedBufferAttribute;
  private dust!: THREE.InstancedMesh;
  private dA!: THREE.InstancedBufferAttribute;
  private dB!: THREE.InstancedBufferAttribute;
  private dG!: THREE.InstancedBufferAttribute;
  private di = 0;
  private dT = 0;
  private birds!: THREE.InstancedMesh;
  private bR!: THREE.InstancedBufferAttribute;
  private bF!: THREE.InstancedBufferAttribute;
  private rest!: Float32Array;
  private shown = -1;
  private flocks: Flock[] = [];
  private first: number[] = [];
  private scan = 0;
  private t = 0;
  private devil = { x: 0, z: 0, y: 0, t: -1, life: 0 };
  private probes: Probes;
  private rain: Rain;
  private flakes: Snowfall;
  private look = new THREE.Vector3();
  private wet = new THREE.Color();
  private near = 0;
  private look0 = 0;
  private low = 0;
  private houses = 0;
  private eye = new THREE.Vector3();
  constructor(private g: Game) {
    const e = g.engine.uniforms;
    this.U = {
      gTime: e.gTime,
      gWind: e.gWind,
      gSunDir: e.gSunDir,
      sun: light.sun,
      amb: light.amb,
      fl: { value: Array.from({ length: FLOCKS }, () => new THREE.Vector4()) },
      fp: { value: Array.from({ length: FLOCKS }, () => new THREE.Vector4()) },
      awake: { value: 1 },
    };
    this.probes = new Probes(g.physics, (x, z) => g.world.heightAt(x, z));
    e.tProbe.value = this.probes.tex;
    e.gProbe.value = this.probes.centre;
    this.rain = new Rain(e as never);
    g.scene.add(this.rain.mesh);
    this.flakes = new Snowfall(e as never);
    g.scene.add(this.flakes.mesh);
    /* the year stands still in summer until the first story is told */ g.on('game:start', () => {
      if (g.missions?.index === 0) g.sky.cal.reset();
    });
  }
  init() {
    this.makeSmoke();
    this.makeDust();
    this.makeBirds();
  }
  private mat(vs: string, fs: string, o: Partial<THREE.ShaderMaterialParameters> = {}) {
    return new THREE.ShaderMaterial({
      uniforms: this.U,
      vertexShader: vs,
      fragmentShader: fs,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquation: THREE.AddEquation,
      side: THREE.DoubleSide,
      ...o,
    });
  }
  private mesh(geo: THREE.BufferGeometry, m: THREE.Material, n: number, name: string) {
    const o = new THREE.InstancedMesh(geo, m, n);
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = false;
    o.renderOrder = 4;
    o.name = name;
    const I = new THREE.Matrix4();
    for (let i = 0; i < n; i++) o.setMatrixAt(i, I);
    this.g.scene.add(o);
    return o;
  }

  /** Ribbons that rise, bend with the wind and widen. a: base + seed; b: strength, height, width, dust (1), smoke of a pipe (0), smoke of an open fire (-.5) or steam (-1). */
  private makeSmoke() {
    const geo = new THREE.PlaneGeometry(1, 1, 1, 14);
    this.sA = new THREE.InstancedBufferAttribute(new Float32Array(PLUMES * 4), 4);
    this.sB = new THREE.InstancedBufferAttribute(new Float32Array(PLUMES * 4), 4);
    geo.setAttribute('a', this.sA);
    geo.setAttribute('b', this.sB);
    this.smoke = this.mesh(
      geo,
      this.mat(
        /* glsl */ `attribute vec4 a,b; uniform float gTime; uniform vec2 gWind; varying vec2 vU; varying vec3 vW; varying vec4 vB; varying float vS,vF;
      float du=0.,st=0.,fi=0.; vec3 way(float t){ float s=a.w*40.; vec2 w=(1.-.85*st)*gWind*b.y*mix(.75*pow(t,1.5),.12*t,du); float k=mix(.06,.05,du)*b.y*t; return a.xyz+vec3(w.x,0.,w.y)+vec3(sin(gTime*.33+s+t*4.)*k,b.y*t*mix(1.-.25*t,1.,du),cos(gTime*.27+s*1.7+t*3.4)*k); }
      void main(){ du=max(b.w,0.); st=step(.75,-b.w); fi=step(.25,-b.w)-st; float t=uv.y; vec3 p=way(t), d=normalize(way(t+.03)-p), v=normalize(p-cameraPosition); vec3 s=normalize(cross(d,v)); float w=b.z*mix(mix(mix(.1,.3,fi),1.,pow(t,.8)),.22+.8*t*t+.5*exp(-t*14.),du); p+=s*position.x*w*2.; vU=vec2(position.x*2.,t); vW=p; vB=b; vS=a.w; vF=1.-smoothstep(520.,900.,distance(p,cameraPosition)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        /* glsl */ `varying vec2 vU; varying vec3 vW; varying vec4 vB; varying float vS,vF; uniform float gTime; ${NOISE} ${LIT}
      void main(){ float t=vU.y, s=vS*37., du=max(vB.w,0.), st=step(.75,-vB.w), fi=step(.25,-vB.w)-st; float y=t*mix(vB.y*mix(.28,.62,fi),2.2,st)-gTime*mix(.42,1.1,max(du,st*.7)); float q=n1(vec2(vU.x*(1.2+t*1.6)+s+du*gTime*1.6,y))*.62+n1(vec2(vU.x*3.4-s+du*gTime*2.4,y*2.7))*.38; float e=1.-vU.x*vU.x; float a=vB.x*vF*smoothstep(0.,.02,t)*pow(max(1.-t,0.),mix(1.5,.8,du))*pow(max(e,0.),1.+st)*smoothstep(.16+.22*t+.16*fi,.86-.06*fi,q+.3*e)*(1.+.35*fi)*mix(.62-.3*t,.95*smoothstep(0.,.08,t),du); if(a<.003) discard;
        vec3 c=lit(mix(vec3(.42,.44,.48),vec3(.68,.54,.38),du)+st*.42,vW,q); c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(1.03,1.,.95),.85*max(fi,st)); gl_FragColor=vec4(c*a,a); }`,
      ),
      PLUMES,
      'air_smoke',
    );
    this.smoke.count = 0;
  }
  /** Soft puffs that run with the wind over bare ground. a: place + start time; b: life, size, seed, strength; gr: how the ground rises along x and z, and how much it bulges on the way. */
  private makeDust() {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.dA = new THREE.InstancedBufferAttribute(new Float32Array(GUSTS * 4).fill(-99), 4);
    this.dB = new THREE.InstancedBufferAttribute(new Float32Array(GUSTS * 4), 4);
    this.dG = new THREE.InstancedBufferAttribute(new Float32Array(GUSTS * 3), 3);
    geo.setAttribute('a', this.dA);
    geo.setAttribute('b', this.dB);
    geo.setAttribute('gr', this.dG);
    this.dust = this.mesh(
      geo,
      this.mat(
        /* glsl */ `attribute vec4 a,b; attribute vec3 gr; uniform float gTime; uniform vec2 gWind; varying vec2 vU; varying vec3 vW; varying vec3 vB; varying float vY;
      void main(){ float g=gTime-a.w,t=g/max(b.x,.01); if(t<0.||t>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 c=a.xyz; c.xz+=gWind*g*5.5; float hump=gr.z*4.*t*(1.-t); c.y+=dot(gr.xy,c.xz-a.xz)+hump; float z=b.y*(.55+.75*t); c.y+=z*.3; vec4 m=viewMatrix*vec4(c,1.); m.xy+=position.xy*vec2(z*2.1,z); vU=position.xy*2.; vW=(vec4(m.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz; vY=a.y+dot(gr.xy,vW.xz-a.xz)+hump; vB=vec3(b.w*sin(t*3.1416)*smoothstep(2.,9.,-m.z),b.z,t); m.xyz*=1.-min(z*.7/max(-m.z,1.),.3); /* a little closer, so the ground does not cut it */ gl_Position=projectionMatrix*m; }`,
        /* glsl */ `varying vec2 vU; varying vec3 vW; varying vec3 vB; varying float vY; uniform float gTime; ${NOISE} ${LIT}
      void main(){ float d=dot(vU,vU); if(d>1.) discard; float q=n1(vU*vec2(1.6,2.3)+vB.y*40.+vec2(-gTime*.35,0.))*.6+n1(vU*vec2(3.8,5.)+vB.y*17.-vec2(gTime*.7,0.))*.4; float a=vB.x*1.25*pow(max(1.-d,0.),1.6)*smoothstep(.12,.8,q+(1.-d)*.25)*smoothstep(.02,1.5,vW.y-vY); if(a<.003) discard; vec3 c=lit(vec3(.6,.455,.31),vW,q*.8); gl_FragColor=vec4(c*a,a); }`,
      ),
      GUSTS,
      'air_dust',
    );
  }

  /** One small mesh for every bird. r: offset in the flock or place on the ground + seed; f: flock. fl: centre + radius; fp: speed, size, take-off time, 1 for ground flocks. */
  private makeBirds() {
    const w = this.g.world,
      C = w.j.cliff;
    const add = (n: number, x: number, z: number, up: number, r: number, sp: number, size: number, ground = false) =>
      this.flocks.push({ n, x, z, y: w.heightAt(x, z) + up, r, sp, size, ground, home: [x, z], t0: -999, sat: false, way: ground ? this.away(x, z) : 0 });
    add(34, C.big.x + 16, C.big.z + 46, 30, 34, 10.5, 0.36);
    add(26, C.small.x, C.small.z + 42, 26, 30, 10, 0.36);
    add(24, 300, -300, 30, 52, 11, 0.33);
    add(20, 690, -240, 27, 44, 10.5, 0.33);
    add(16, 930, 430, 30, 38, 9, 0.4);
    add(1, -620, -560, 120, 95, 9, 1.25);
    add(1, 420, 120, 135, 120, 9.5, 1.3);
    add(1, -150, -780, 150, 80, 8.5, 1.2);
    for (const [x, z] of [
      [C.big.x + 34, C.big.z + 58],
      [C.small.x + 6, C.small.z + 48],
      [355, -196],
      [610, -186],
    ])
      add(15, x, z, 0, 2.6, 9, 0.34, true);
    const N = this.flocks.reduce((s, f) => s + f.n, 0),
      r = new Float32Array(N * 4),
      f = new Float32Array(N);
    let i = 0;
    let q = 7;
    const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
    this.flocks.forEach((k, a) => {
      this.first.push(i);
      for (let j = 0; j < k.n; j++, i++) {
        const s = k.n === 1 ? 0 : k.ground ? 1 : 0.2;
        r.set([(R() + R() + R() - 1.5) * k.r * s, k.ground ? 0 : (R() - 0.5) * k.r * s * 0.7, (R() + R() + R() - 1.5) * k.r * s, R()], i * 4);
        f[i] = a;
      }
    });
    // Every corner has two places: flying and standing. Rings along the body from beak to tail: y, z, half width, half height, tone.
    const FL = [
        [0, 0.57, 0.006, 0.006, 0.3],
        [0.005, 0.51, 0.028, 0.028, 0.45],
        [0.015, 0.45, 0.05, 0.052, 0.5],
        [0.015, 0.38, 0.05, 0.053, 0.42],
        [0.01, 0.3, 0.064, 0.064, 0.4],
        [0.01, 0.2, 0.1, 0.095, 0.62],
        [0, 0.06, 0.125, 0.115, 0.85],
        [0, -0.1, 0.12, 0.1, 0.9],
        [0.005, -0.25, 0.085, 0.07, 0.95],
        [0.01, -0.36, 0.055, 0.04, 0.9],
        [0.01, -0.43, 0.06, 0.014, 0.6],
        [0.005, -0.68, 0.14, 0.006, 0.35],
      ],
      ST = [
        [0.6, 0.35, 0.006, 0.006],
        [0.615, 0.29, 0.026, 0.026],
        [0.63, 0.23, 0.05, 0.05],
        [0.6, 0.165, 0.055, 0.058],
        [0.5, 0.15, 0.068, 0.072],
        [0.41, 0.13, 0.115, 0.12],
        [0.33, 0.05, 0.15, 0.15],
        [0.29, -0.08, 0.145, 0.135],
        [0.265, -0.22, 0.105, 0.095],
        [0.245, -0.33, 0.065, 0.055],
        [0.235, -0.41, 0.05, 0.022],
        [0.19, -0.68, 0.06, 0.008],
      ];
    const P: number[] = [],
      Q: number[] = [],
      W: number[] = [],
      C0: number[] = [];
    type Cn = { f: number[]; s: number[]; w?: number; c: number };
    const tri = (...v: Cn[]) => {
      for (const q of v) {
        P.push(...q.f);
        Q.push(...q.s);
        W.push(q.w ?? 0);
        C0.push(q.c);
      }
    };
    const ring = (T: number[][], k: number, h: number) => {
      const a = T[Math.max(0, k - 1)],
        b = T[Math.min(T.length - 1, k + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        ty = (b[0] - a[0]) / l,
        tz = (b[1] - a[1]) / l,
        g0 = (h / 7) * 6.2832,
        x = Math.cos(g0) * T[k][2],
        u = Math.sin(g0) * T[k][3];
      return [x, T[k][0] - tz * u, T[k][1] + ty * u];
    };
    const cn = (k: number, h: number): Cn => ({ f: ring(FL, k, h % 7), s: ring(ST, k, h % 7), c: FL[k][4] });
    for (let k = 0; k < 11; k++)
      for (let h = 0; h < 7; h++) {
        tri(cn(k, h), cn(k, h + 1), cn(k + 1, h + 1));
        tri(cn(k, h), cn(k + 1, h + 1), cn(k + 1, h));
      }
    for (const s of [-1, 1]) {
      const w = (f: number[], t: number[], q: number, c: number): Cn => ({ f: [f[0] * s, f[1], f[2]], s: [t[0] * s, t[1], t[2]], w: q, c });
      const a = w([0.07, 0.05, 0.25], [0.1, 0.42, 0.13], 0, 0.9),
        b = w([0.5, 0.05, 0.31], [0.165, 0.33, 0.08], 0.5, 0.95),
        c = w([0.48, 0.05, -0.1], [0.15, 0.24, -0.2], 0.5, 0.8),
        d = w([0.07, 0.05, -0.17], [0.07, 0.385, -0.2], 0, 0.9),
        e = w([1.05, 0.05, 0.03], [0.04, 0.225, -0.58], 1, 0.3);
      tri(a, b, c);
      tri(a, c, d);
      tri(b, e, c);
      const L = (x: number, y: number, z: number): Cn => ({ f: [0.04 * s, 0, -0.1], s: [x * s, y, z], c: 2 });
      tri(L(0.05, 0.22, -0.05), L(0.066, 0.22, -0.05), L(0.058, 0, 0));
      tri(L(0.05, 0.22, -0.05), L(0.058, 0.22, -0.066), L(0.058, 0, 0));
      tri(L(0.035, 0.004, 0.075), L(0.08, 0.004, 0.07), L(0.058, 0.02, -0.03));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('stand', new THREE.Float32BufferAttribute(Q, 3));
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('wing', new THREE.Float32BufferAttribute(W, 1));
    geo.setAttribute('tone', new THREE.Float32BufferAttribute(C0, 1));
    this.rest = r;
    this.bR = new THREE.InstancedBufferAttribute(r.slice(), 4);
    geo.setAttribute('r', this.bR);
    this.bF = new THREE.InstancedBufferAttribute(f, 1);
    geo.setAttribute('f', this.bF);
    this.g.engine.before.push(() => this.cull());
    this.birds = this.mesh(
      geo,
      this.mat(
        /* glsl */ `attribute float wing,tone,f; attribute vec3 stand; attribute vec4 r; uniform vec4 fl[${FLOCKS}],fp[${FLOCKS}]; uniform float gTime,awake; varying vec3 vN,vW; varying float vT,vA;
      vec3 fly(float t,vec4 c,vec4 p){ float s=r.w*6.2831; if(p.w<.5){ float a=t*p.x/c.w; float big=c.w*(1.+.28*sin(a*.37+f)); vec3 o=vec3(cos(a)*big,sin(a*.61+f*2.)*c.w*.14,sin(a)*big*.8); float m=.7+.5*sin(t*.23+s); return c.xyz+o+vec3(r.x*m+sin(t*.5+s)*1.5,r.y*m+sin(t*.8+s*3.)*.7,r.z*m+cos(t*.43+s*2.)*1.5); }
        float q=clamp((t-p.z-r.w*.7)/(15.+r.w*5.),0.,1.), a=q*6.2831, d=p.w-1.+(r.w-.5)*.6, R=16.+r.w*5.; vec2 l=vec2(sin(a),(1.-cos(a))); vec2 k=vec2(cos(d),sin(d)); float up=pow(sin(a*.5),.85)*(9.+r.w*5.); return vec3(r.x,r.y,r.z)+vec3(k.x*l.x-k.y*l.y,0.,k.y*l.x+k.x*l.y)*R+vec3(0.,up,0.); }
      void main(){ int i=int(f+.5); vec4 c=fl[i],p=fp[i]; float s=r.w*6.2831; vec3 o=fly(gTime,c,p), n=fly(gTime+.12,c,p), d=n-o; float sp=length(d)/.12; bool sit=p.w>.5&&sp<.4; float yaw=sit?s+floor(gTime*.23+r.w*9.)*2.4:atan(d.x,d.z); float pitch=sit?0.:asin(clamp(d.y/max(length(d),.001),-.8,.8)); vec3 v=position;
        if(sit){ v=stand; float k=smoothstep(.55,.9,sin(gTime*2.1+s*5.))*step(.4,fract(gTime*.11+r.w)); float an=k*(.95+.12*sin(gTime*15.+s)); if(v.y>.2){ vec2 q=v.yz-vec2(.22,-.05); float ca=cos(an),sa=sin(an); q=vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca); v.yz=q+vec2(.22,-.05); } }
        else { float glide=p.y>1.?smoothstep(.9,1.,sin(gTime*.31+s)):smoothstep(.72,-.1,sin(gTime*.7+s*2.)); float fr=p.y>1.?2.4:8.5; float w=sin(gTime*fr*6.2831+s*7.); float am=p.y>1.?mix(.1,.75,glide):mix(.28,1.,glide); float an=w*am*.95+(p.y>1.?.12:.18); float bend=wing*wing; v.y+=abs(v.x)*sin(an)*(.75+.5*bend); v.x*=mix(1.,cos(an),wing); v.z+=wing*w*-.06; float b=p.y>1.?.35:.3; v.xy=mat2(cos(b),sin(b),-sin(b),cos(b))*v.xy; }
        float dist=distance(o,cameraPosition); v*=p.y*(1.+.9*smoothstep(120.,600.,dist)); v.yz=mat2(cos(pitch),-sin(pitch),sin(pitch),cos(pitch))*v.yz; float cy=cos(yaw),sy=sin(yaw); vec3 u=vec3(v.x*cy+v.z*sy,v.y,-v.x*sy+v.z*cy); vW=o+u; vT=tone; vA=p.y>1.?2.:r.w; if(awake<.02+r.w*.9) { gl_Position=vec4(2.,2.,2.,1.); return; } gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
        /* glsl */ `uniform vec3 sun,amb,gSunDir; varying vec3 vW; varying float vT,vA; void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(n,cameraPosition-vW)<0.) n=-n; vec3 c=vA>1.5?mix(vec3(.07,.045,.03),vec3(.2,.135,.08),vT):vA>.8?vec3(.55,.53,.5)*vT:mix(vec3(.05,.052,.058),vec3(.25,.25,.265),vT); if(vT>1.2) c=vec3(.42,.13,.1); float l=max(dot(n,gSunDir),0.), back=max(-dot(n,gSunDir),0.)*.25; gl_FragColor=vec4(c*(sun*(l+back)*.3183+amb*(.6+.4*n.y)*1.4),1.); }`,
        { transparent: false, depthWrite: true, premultipliedAlpha: false, blending: THREE.NormalBlending },
      ),
      N,
      'air_birds',
    );
    this.birds.renderOrder = 0;
    this.flocks.forEach((_, a) => this.send(a));
  }
  /** The way a frightened flock leaves: downhill, or along the street where it is flat. */
  private away(x: number, z: number) {
    const w = this.g.world,
      gx = w.heightAt(x - 12, z) - w.heightAt(x + 12, z),
      gz = w.heightAt(x, z - 12) - w.heightAt(x, z + 12);
    return Math.hypot(gx, gz) < 1.2 ? 0 : (Math.atan2(gz, gx) + 6.2832) % 6.2832;
  }
  private send(a: number) {
    const k = this.flocks[a];
    (this.U.fl.value as THREE.Vector4[])[a].set(k.x, k.y, k.z, k.r);
    (this.U.fp.value as THREE.Vector4[])[a].set(k.sp, k.size, k.t0, k.ground ? 1 + k.way : 0);
  }
  /** Puts a ground flock down on whatever is really there. */
  private seat(a: number) {
    const k = this.flocks[a],
      g = this.g,
      i0 = this.first[a],
      v = this.rest;
    for (let i = i0; i < i0 + k.n; i++) {
      if (!k.sat) {
        v[i * 4] += k.home[0];
        v[i * 4 + 2] += k.home[1];
      }
      const x = v[i * 4],
        z = v[i * 4 + 2],
        h = g.world.heightAt(x, z);
      v[i * 4 + 1] = Math.max(h, g.physics.groundY(x, h + 2.2, z, 6) ?? h);
    }
    k.sat = true;
    this.shown = -1;
  }
  /** Only flocks that can be in the picture. The balls hold their whole way, a frightened flock's too. */
  private cull() {
    if (!this.birds.visible) return;
    const V = this.g.engine.view,
      now = this.U.gTime.value as number,
      F = this.flocks;
    V.look(-1);
    let on = 0;
    for (let a = 0; a < F.length; a++) {
      const k = F[a];
      if (k.ground ? k.sat && V.ball(k.x, k.y, k.z, now - k.t0 < 24 ? 62 : 9) : V.ball(k.x, k.y, k.z, k.r * 1.8 + 5)) on |= 1 << a;
    }
    if (on === this.shown) return;
    this.shown = on;
    const R = this.bR.array,
      f = this.bF.array;
    let n = 0;
    for (let a = 0; a < F.length; a++)
      if (on & (1 << a))
        for (let i = this.first[a], e = i + F[a].n; i < e; i++, n++) {
          f[n] = a;
          for (let q = 0; q < 4; q++) R[n * 4 + q] = this.rest[i * 4 + q];
        }
    this.birds.count = n;
    if (n) this.bR.needsUpdate = this.bF.needsUpdate = true;
  }

  /** How many hearths are lit, by the hour. */
  private lit(h: number) {
    const b = (a: number, c: number) => THREE.MathUtils.smoothstep(h, a, a + 0.8) * (1 - THREE.MathUtils.smoothstep(h, c - 1, c));
    return Math.min(1, 0.05 + 0.42 * b(4.8, 9) + 0.18 * b(11, 13.5) + 0.5 * b(16.2, 21));
  }
  private span(h: number, a: number, b: number) {
    return THREE.MathUtils.smoothstep(h, a, a + 0.7) * (1 - THREE.MathUtils.smoothstep(h, b - 0.7, b));
  }
  /** How many yard ovens burn: before breakfast, before noon, before the evening meal. */
  private baking(h: number) {
    return 0.6 * Math.max(this.span(h, 4.8, 7.6), this.span(h, 10.3, 12.2), this.span(h, 16.3, 18.7));
  }
  private hearths() {
    const g = this.g,
      P = g.camera.position,
      h = g.sky.time,
      on = this.lit(h),
      A = this.sA,
      B = this.sB;
    let n = 0;
    const put = (x: number, y: number, z: number, s: number, st: number, H: number, w: number, d: number) => {
      if (n >= PLUMES) return;
      A.setXYZW(n, x, y, z, s);
      B.setXYZW(n++, st, H, w, d);
    };
    const D = this.devil;
    if (D.t >= 0) put(D.x, D.y, D.z, 0.37, Math.sin((D.t / D.life) * Math.PI) * 0.85, 24, 2.6, 1);
    const near: { d: number; x: number; y: number; z: number; s: number }[] = [];
    for (const f of g.world.flues.values())
      for (let i = 0; i < f.length; i += 3) {
        const s = Math.abs(Math.sin(f[i] * 12.9898 + f[i + 2] * 78.233) * 43758.5453) % 1;
        if (s > on) continue;
        const d = Math.hypot(f[i] - P.x, f[i + 2] - P.z);
        if (d < 880) near.push({ d, x: f[i], y: f[i + 1], z: f[i + 2], s: (s * 7919) % 1 });
      }
    /* bread is baked in the yard ovens three times a day, meat is grilled in front of the kebab shops, and the samovar of a tea house steams, most in the cold */
    const bake = this.baking(h),
      grill = 0.35 + 0.65 * Math.max(this.span(h, 11, 14.2), this.span(h, 16.8, 20.6)),
      cold = Math.max(g.sky.look.cold, 0.5 * (1 - THREE.MathUtils.smoothstep(h, 6.5, 9))),
      low: { d: number; x: number; y: number; z: number; s: number; b: [number, number, number, number] }[] = [],
      add = (x: number, y: number, z: number, far: number, b: (s: number) => [number, number, number, number] | null) => {
        const d = Math.hypot(x - P.x, z - P.z);
        if (d > far) return;
        const s = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1,
          l = b(s);
        if (l) low.push({ d, x, y, z, s: (s * 7919) % 1, b: l });
      };
    const steam = (): [number, number, number, number] => [0.22 + 0.4 * cold, 0.5 + 0.35 * cold, 0.13 + 0.09 * cold, -1];
    for (const f of g.world.fires.values())
      for (let i = 0; i < f.length; i += 4)
        add(
          f[i],
          f[i + 1],
          f[i + 2],
          f[i + 3] ? 32 : 420,
          f[i + 3] ? () => (h > 5.4 && h < 21.4 ? steam() : null) : (s) => (s < bake ? [0.7 + 0.3 * s, 8 + 5 * s, 0.9 + 0.5 * s, -0.5] : null),
        );
    for (const L of g.world.live.all('shops'))
      for (const u of L) {
        const t = u.trade,
          on = t === 'kebab' ? h > 10 && h < 20.9 : (t === 'tea' || t === 'hotel') && h > 5.8 && h < 21.2;
        if (!on || Math.hypot(u.x - P.x, u.z - P.z) > 170) continue;
        const w = (x: number, z: number): [number, number] => [u.x + u.ax * x - u.az * z, u.z + u.az * x + u.ax * z],
          y = u.fy;
        if (t === 'kebab') {
          const [x, z] = w(1.05, 0.5);
          add(x, y + 0.93, z, 160, () => [0.55 * grill, 2.6 + 1.2 * grill, 0.95, -0.5]);
        } else {
          const [x, z] = w(u.w - 0.7, -0.7);
          add(x, y + 1.57, z, 32, steam);
        }
      }
    near.sort((a, b) => a.d - b.d);
    low.sort((a, b) => a.d - b.d);
    for (const q of low.slice(0, 40)) put(q.x, q.y, q.z, q.s, ...q.b);
    for (const q of near) put(q.x, q.y, q.z, q.s, 0.26 + 0.44 * q.s * q.s, 6 + 15 * q.s, 0.8 + 1.4 * q.s, 0);
    this.smoke.count = n;
    A.needsUpdate = B.needsUpdate = true;
  }
  /** The slope a gust runs over, from where it starts to where it ends. */
  private lay(i: number, x: number, z: number, life: number, w: THREE.Vector2) {
    const W = this.g.world,
      l = w.length() || 1,
      ux = w.x / l,
      uz = w.y / l,
      d = l * life * 5.5,
      mx = x + ux * d * 0.5,
      mz = z + uz * d * 0.5,
      a = (W.heightAt(x + ux * d, z + uz * d) - W.heightAt(x, z)) / d,
      c = (W.heightAt(mx - uz * 3, mz + ux * 3) - W.heightAt(mx + uz * 3, mz - ux * 3)) / 6;
    this.dG.setXYZ(i, ux * a - uz * c, uz * a + ux * c, W.heightAt(mx, mz) - (W.heightAt(x, z) + W.heightAt(x + ux * d, z + uz * d)) / 2);
  }
  /** No roof, wall or car there. */
  private open(x: number, z: number) {
    const h = this.g.world.heightAt(x, z);
    return (this.g.physics.groundY(x, h + 7, z, 9) ?? h) < h + 0.5;
  }
  private bare(x: number, z: number) {
    const w = this.g.world;
    return w.fieldAt(x, z) < 0.25 && w.wetAt(x, z) < 0.1 && w.slopeAt(x, z) < 0.5;
  }
  /** After the camera has its place: what it sees of the sky, the rain round it, what it looks at. */
  late(dt: number) {
    const g = this.g,
      e = g.engine,
      c = g.camera,
      m = g.player?.camera?.mode;
    c.getWorldDirection(this.look);
    this.probes.update(c.position, e.tight ? 0.35 : 0.7, dt);
    e.setOpen(this.probes.see(c.position, this.look));
    if ((this.look0 -= dt) < 0) {
      this.look0 = 0.6;
      this.low = 1e9;
      for (let i = 0; i < 18; i++)
        this.low = Math.min(this.low, g.world.heightAt(c.position.x + Math.cos(i * 1.05) * (90 + i * 45), c.position.z + Math.sin(i * 1.05) * (90 + i * 45)));
      this.houses = 0;
      g.sky.haze = g.world.atLakes ? 0.4 : 1;
      if (!g.world.atLakes)
        for (let i = 0; i < 9; i++)
          this.houses +=
            THREE.MathUtils.smoothstep(g.world.urbanAt(c.position.x + Math.cos(i * 2.1) * i * 9, c.position.z + Math.sin(i * 2.1) * i * 9), 0.25, 0.7) / 9;
      if (Math.abs(this.low - g.sky.floor) > 60) {
        g.sky.floor = this.low;
        g.sky.town = this.houses;
      }
    }
    g.sky.floor += (this.low - g.sky.floor) * Math.min(1, dt * 0.4);
    g.sky.town += (this.houses - g.sky.town) * Math.min(1, dt * 0.4);
    this.rain.update(g.sky.rain, this.wet.copy((g.scene.fog as THREE.FogExp2).color));
    this.flakes.update(g.sky.snow, dt, this.wet, c.fov, innerHeight);
    this.smoke.visible = (g.scene.fog as THREE.FogExp2).density < 0.045;
    /* in a whiteout nobody sees the smoke of a house */ const free = !g.missions?.active;
    g.sky.free = free;
    g.sky.cal.run = free && g.started && (g.missions?.index ?? 0) >= 6;
    g.sky.air.roam = g.started && g.missions?.active === null && (!g.q.has('qa') || g.q.has('weather'));
    this.thunder(dt); /* tests keep still weather unless they ask for it */
    e.focus.want = m === 'photo' || m === 'cinematic' ? 1 : 0;
    if (this.eye.distanceToSquared(c.position) > 2) {
      this.near = 0;
      e.focus.cut = true;
    }
    this.eye.copy(c.position);
    if (e.focus.want && (this.near -= dt) <= 0) {
      this.near = 0.15;
      let d = g.physics.raycast(c.position, this.look, 60)?.dist ?? 60;
      /* the camera itself stands in the body of a wall */ if (d < 0.3) d = 60;
      const list = g.npcs?.list ?? [];
      for (let i = -1; i < list.length; i++) {
        const p = i < 0 ? g.player /* the hero too */ : list[i];
        const x = p.position.x - c.position.x,
          y = p.position.y + 1.45 - c.position.y,
          z = p.position.z - c.position.z,
          l = x * this.look.x + y * this.look.y + z * this.look.z;
        if (l > 0.5 && l < d && Math.hypot(x - this.look.x * l, z - this.look.z * l) < 0.35 + l * 0.05 && Math.abs(y - this.look.y * l) < 1.5) d = l;
      }
      e.focus.dist = d;
    }
  }
  /** A thunderstorm: flashes behind the clouds, now and then a bolt, and the clap as much later as sound needs for the way. Never more than two pulses, so it does not flicker. */
  private bolt = { wait: 6, t: 9, k: 0, near: false };
  private claps: { t: number; d: number; a: number }[] = [];
  private thunder(dt: number) {
    const g = this.g,
      B = this.bolt,
      S = g.sky;
    B.t += dt;
    if (S.kind === 'storm' && S.rain > 0.45) {
      if ((B.wait -= dt) <= 0) {
        B.wait = 7 + Math.random() * 16;
        B.t = 0;
        const d = 500 + 5200 * Math.random() ** 1.4,
          a = Math.random() * 6.283;
        B.near = d < 3200;
        B.k = Math.min(1, 1500 / d + 0.25);
        S.strike(a, B.near ? 1 : 0, Math.random() * 50);
        this.claps.push({ t: d / 340, d, a });
      }
    }
    const p = (t: number) => (t < 0 ? 0 : t < 0.05 ? t / 0.05 : Math.exp(-(t - 0.05) * 7));
    S.flash = B.t < 2 ? B.k * Math.min(1, p(B.t) + 0.6 * p(B.t - 0.42)) : 0;
    for (let i = this.claps.length - 1; i >= 0; i--) {
      const c = this.claps[i];
      if ((c.t -= dt) > 0) continue;
      this.claps.splice(i, 1);
      const P = g.camera.position,
        r = Math.min(700, c.d * 0.4),
        x = P.x + Math.cos(c.a) * r,
        z = P.z + Math.sin(c.a) * r;
      g.audio.play('thunder', { pos: new THREE.Vector3(x, P.y + 120, z), vol: Math.min(1.2, 0.45 + 900 / c.d), rate: c.d < 1500 ? 1.05 : 0.9 });
    }
  }
  update(dt: number) {
    const g = this.g,
      e = g.engine,
      P = g.camera.position,
      h = g.sky.time,
      now = e.uniforms.gTime.value as number;
    this.t += dt;
    const l = e.csm.lights[0],
      n = e.uniforms.gNight.value as number,
      sy = (e.uniforms.gSunDir.value as THREE.Vector3).y;
    (this.U.sun.value as THREE.Color).copy(l.color).multiplyScalar(l.intensity);
    (this.U.amb.value as THREE.Color)
      .setRGB(0.43, 0.5, 0.81)
      .multiplyScalar(Math.max(0.02, Math.min(1, 0.25 + sy * 2) * THREE.MathUtils.smoothstep(sy, -0.1, 0.06)));
    this.U.awake.value = THREE.MathUtils.smoothstep(h, 5, 6.2) * (1 - THREE.MathUtils.smoothstep(h, 18.3, 19.4));
    this.birds.visible = this.U.awake.value > 0.02;
    if ((this.scan -= dt) <= 0) {
      this.scan = 1.5;
      this.hearths();
    }
    this.flocks.forEach((k, a) => {
      if (!k.ground) return;
      const d = Math.hypot(P.x - k.home[0], P.z - k.home[1]);
      if (d < 70 && !k.sat && this.t > 2) this.seat(a);
      const q = g.player?.position,
        m = q ? Math.hypot(q.x - k.home[0], q.z - k.home[1]) : d;
      if (k.sat && now - k.t0 > 22 && m < 7) {
        k.t0 = now;
        this.send(a);
        g.audio.play('pigeons_up', { pos: new THREE.Vector3(k.home[0], k.y + 1, k.home[1]) });
      }
    });
    // dust: most in the warm hours, in waves
    const wave = Math.max(0, Math.sin(now * 0.11) * 0.6 + Math.sin(now * 0.047 + 2) * 0.6),
      warm = THREE.MathUtils.smoothstep(h, 9, 13) * (1 - THREE.MathUtils.smoothstep(h, 18, 20));
    if ((this.dT -= dt) <= 0) {
      this.dT = g.sky.dust > 0.3 ? 0.11 : 0.22;
      const s = Math.min(1.3, wave * (0.25 + 0.75 * warm) * (1 - Math.min(1, g.sky.wet + 2 * g.sky.lie)) * (0.7 + 1.2 * g.sky.dust) + 0.8 * g.sky.dust);
      if (s > 0.12) {
        const a = Math.random() * 6.283,
          r = 14 + Math.random() * 75,
          w = e.uniforms.gWind.value as THREE.Vector2,
          wl = w.length() || 1,
          x = P.x + Math.cos(a) * r - w.x * 12,
          z = P.z + Math.sin(a) * r - w.y * 12;
        if ([0, 7, 14, 21, 28].every((d) => this.bare(x + (w.x / wl) * d, z + (w.y / wl) * d) && this.open(x + (w.x / wl) * d, z + (w.y / wl) * d))) {
          const i = this.di;
          this.di = (i + 1) % GUSTS;
          const life = 3.5 + Math.random() * 3;
          this.lay(i, x, z, life, w);
          this.dA.setXYZW(i, x, g.world.heightAt(x, z), z, now);
          this.dB.setXYZW(i, life, 2.2 + Math.random() * 3.4, Math.random(), (0.55 + 0.4 * Math.random()) * Math.min(1, s));
          this.dA.needsUpdate = this.dB.needsUpdate = this.dG.needsUpdate = true;
        }
      }
    }
    const D = this.devil;
    if (D.t >= 0) {
      D.t += dt;
      const w = e.uniforms.gWind.value as THREE.Vector2;
      D.x += (w.x * 2.2 + Math.sin(D.t * 0.4)) * dt;
      D.z += (w.y * 2.2 + Math.cos(D.t * 0.33)) * dt;
      D.y = g.world.heightAt(D.x, D.z);
      if (D.t > D.life || !this.bare(D.x, D.z)) D.t = -1;
      else {
        this.sA.setXYZW(0, D.x, D.y, D.z, 0.37);
        this.sB.setXYZW(0, Math.sin((D.t / D.life) * Math.PI) * 0.85, 24, 2.6, 1);
        this.sA.needsUpdate = this.sB.needsUpdate = true;
      }
    } else if (warm > 0.5 && g.sky.wet + g.sky.lie < 0.1 && Math.random() < dt / 70) {
      const a = Math.random() * 6.283,
        r = 160 + Math.random() * 320,
        x = P.x + Math.cos(a) * r,
        z = P.z + Math.sin(a) * r;
      if (this.bare(x, z) && g.world.urbanAt(x, z) < 0.15) {
        D.x = x;
        D.z = z;
        D.y = g.world.heightAt(x, z);
        D.t = 0;
        D.life = 24 + Math.random() * 20;
        this.hearths();
      }
    }
  }
}
export function create(g: Game): System {
  const a = new Air(g);
  if (new URLSearchParams(location.search).has('qa')) (window as never as { __air: Air }).__air = a;
  return a;
}
