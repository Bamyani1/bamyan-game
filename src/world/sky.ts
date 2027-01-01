import * as THREE from 'three';
import type { Engine } from '../core/engine';
import type { SeasonName, Surface, Weather, WeatherKind } from '../core/types';
import { WeatherClock } from '../core/post/weather';
import { here } from '../city';
import { Calendar, PHASE, lookAt, seasonOf, type Look } from './season';
import { loadStars, STARS, starry } from './stars';
import { manyPicture, RP, scatter, SCATTER, trans } from './scatter';
const C0 = new THREE.Color(),
  C1 = new THREE.Color(); // kept, so nothing is made anew on every frame
const LUT_W = 192,
  LUT_H = 96,
  QUAD = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';

/* ---------- clouds: marched into a panorama a few tiles per frame, then only looked up by the dome ---------- */
const BASE = 1900,
  TOP = 4300,
  MID = 2500,
  SPAN = 20000,
  MAP = 80000; /* metres above the valley; side of the shadow map and of the layout map on the ground */
const VP = 0.62; /* more rows of the panorama go to low clouds */
const PANO = { low: [1536, 384, 48], medium: [2048, 512, 64], high: [3072, 768, 96], ultra: [4096, 1024, 128] } as const;
const NOISE = /* glsl */ `
vec3 hs(vec3 p,float n){ p=mod(p,n); p=fract(p*vec3(.1031,.1030,.0973)+.013); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float wor(vec3 p,float n){ vec3 i=floor(p*n),f=fract(p*n); float d=1.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z),r=g+hs(i+g,n)-f; d=min(d,dot(r,r)); } return 1.-min(1.,sqrt(d)); }
float gr(vec3 i,vec3 f,vec3 g,float n){ return dot(hs(i+g,n)*2.-1.,f-g); }
float per(vec3 p,float n){ vec3 i=floor(p*n),f=fract(p*n),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(gr(i,f,vec3(0,0,0),n),gr(i,f,vec3(1,0,0),n),u.x),mix(gr(i,f,vec3(0,1,0),n),gr(i,f,vec3(1,1,0),n),u.x),u.y),mix(mix(gr(i,f,vec3(0,0,1),n),gr(i,f,vec3(1,0,1),n),u.x),mix(gr(i,f,vec3(0,1,1),n),gr(i,f,vec3(1,1,1),n),u.x),u.y),u.z); }`;
const CLOUD = /* glsl */ `
precision highp sampler3D; uniform sampler3D tVol; uniform sampler2D tMap; uniform vec3 L; uniform vec2 off,mv; uniform float age;
/* hn: 0 at the common flat base, 1 at the highest top. The map holds each cloud's footprint (1 in the middle, 0 at the rim) and height. */
float dens(vec2 q,float hn,bool fine){
  if(hn<=0.||hn>=1.) return 0.; vec2 m=texture(tMap,(q-mv)/${MAP}.+.5).rg; if(m.r<=-.45) return 0.; float h=hn/m.g; float f=m.r*(m.r<0.?1.6:1.)-h*h*.95; if(f<=-.5) return 0.;
  vec2 w=q-off; float y=hn*${TOP - BASE}.; f+=(texture(tVol,vec3(w/5200.,y/5200.+age)).g-.52)*mix(1.1,1.35,h); if(!fine) return clamp(f*3.,0.,1.); if(f<=-.55) return 0.;
  vec3 e=texture(tVol,vec3(w/1700.,y/1700.-age*2.)).rgb; f+=(e.g-.52)*mix(.9,1.2,h); float e2=texture(tVol,vec3(w/560.+.3,y/560.-age*4.)).g; f+=(e2-.52)*.55; f-=smoothstep(.1,0.,h+(e.b-.5)*.1)*.05;
  return smoothstep(0.,.26,f)*smoothstep(0.,.016,hn+(e2-.5)*.012); }
float ht(float t,float dy){ return t*dy+t*t*(1.-dy*dy)/${(2 * RP).toFixed(1)}; }
float dist(float h,float dy){ float b=${RP.toFixed(1)}*dy, c=${(2 * RP).toFixed(1)}*h+h*h; return c/(sqrt(b*b+c)+b); }`;
/** Finds the panorama texel for a view ray, moved with the wind since it was drawn, and lights it with today's sun. */
const LOOKUP = /* glsl */ `
uniform sampler2D tOld,tNew; uniform vec3 dOld,dNew; uniform float fadeP,cirrus;
vec4 pano(sampler2D t,vec3 r,vec2 dr){ float d=${MID}./max(r.y,.02); vec3 q=normalize(vec3(r.x*d-dr.x,${MID}.,r.z*d-dr.y)); return texture2D(t,vec2(atan(q.z,q.x)/6.2831853+.5,pow(asin(clamp(q.y,0.,1.))/1.5707963,${VP}))); }
float hg(float m,float g){ return (1.-g*g)/pow(max(1.+g*g-2.*g*m,1e-3),1.5); }
vec4 clouds(vec3 r,vec3 L,vec3 lc,vec3 am){ vec4 a=mix(pano(tOld,r,dOld.xy),pano(tNew,r,dNew.xy),fadeP); float mu=dot(r,L); float ph=.3+.16*hg(mu,.86)+.1*hg(mu,.4); float hz=exp(-${MID}./max(r.y,.02)/52000.)*smoothstep(.012,.07,r.y);
  return vec4(lc*(a.r*ph*2.5+a.g*.58)+am*(.3+.36*a.b)+lc*max(L.y,0.)*vec3(.20,.165,.13)*(1.-a.b),(1.-a.a)*hz); /* bare sunny ground lights the undersides */ }`;

/** Where the clouds stand: three sizes, many small ones and few large, in loose streets along the wind; more and taller ones over the ranges north and south than over the valley. */
const LAYOUT = /* glsl */ `varying vec2 v; uniform vec2 off,way; uniform float cover,tall; vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
  float vn(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); return mix(mix(h3(i).x,h3(i+vec2(1.,0.)).x,f.x),mix(h3(i+vec2(0.,1.)).x,h3(i+1.).x,f.x),f.y); }
  void main(){ vec2 g=(v-.5)*${MAP}., w=g-off; float acc=0.,ht=0.;
    for(int s=0;s<3;s++){ float C=s==0?5600.:s==1?2900.:1500., n=float(s); vec2 c0=floor(w/C);
      for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 c=c0+vec2(x,y); vec3 k=h3(c+7.+n*57.), u=h3(c+31.+n*91.); vec2 p=(c+.5+(k.xy-.5)*.85)*C; float mt=smoothstep(2200.,8000.,abs(p.y+off.y));
        vec2 st=vec2(dot(p,way),dot(p,vec2(-way.y,way.x))); float gw=vn(st/vec2(17000.,8500.)+3.)*.62+vn(st/vec2(7000.,3300.)+40.)*.38; /* 0..1: how good the air is for clouds there */
        float on=smoothstep(0.,.3,gw-1.+cover*1.25*mix(.62,1.18,mt)+(s==0?-.12+.1*mt:s==1?0.:.05)-u.x*.16); if(on<=.12) continue;
        float R=C*mix(.2,.5,u.y*u.y*.45+on*.55)*mix(.72,1.,on); vec2 d=g-off-p; float an=u.z*6.28; d=mat2(cos(an),-sin(an),sin(an),cos(an))*d; d.x*=mix(.62,.95,k.z); float e=1.-dot(d,d)/(R*R); if(e<-4.) continue; vec2 d1=d-R*vec2(.8,k.x-.5), d2=d-R*vec2(-.7,(k.y-.5)*1.2); float e1=1.-dot(d1,d1)/(R*R*.36), e2=1.-dot(d2,d2)/(R*R*.2); /* a body and two lower heads beside it */
        float t=clamp(R/2500.*mix(.62,1.25,k.z)*mix(.6,1.15,tall)*mix(.85,1.15,mt),.09,1.); vec3 q=exp(5.*vec3(e,e1,e2)); acc+=q.x+q.y+q.z; ht+=dot(q,vec3(1.,.62,.42))*t; } }
    gl_FragColor=acc>0.?vec4(max(log(acc)/5.,-1.),max(ht/acc,.08),0.,1.):vec4(-1.,.3,0.,1.); }`;

export type Mood = 'auto' | 'clear' | 'scattered' | 'building' | 'dramatic';
const MOODS: Record<Exclude<Mood, 'auto'>, [cover: number, tall: number, cirrus: number]> = {
  clear: [0.05, 0.3, 0.7],
  scattered: [0.42, 0.5, 0.75],
  building: [0.48, 0.95, 0.6],
  dramatic: [0.42, 0.75, 1],
};
class Clouds {
  private vol = new THREE.WebGL3DRenderTarget(96, 96, 96, {
    type: THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    depthBuffer: false,
  });
  private rt: THREE.WebGLRenderTarget[] = [];
  private born = [0, 0, 0];
  private sh: THREE.WebGLRenderTarget[] = [];
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private march: THREE.ShaderMaterial;
  private shade: THREE.ShaderMaterial;
  private lay: THREE.ShaderMaterial;
  private maps: THREE.WebGLRenderTarget[] = [];
  private tile = 0;
  private q = '';
  private fade = 1;
  private wait = 0;
  private start = 0;
  private shT = 0;
  private first = true;
  /** seconds of weather, drives drift and slow change */ t = 400;
  wind = new THREE.Vector2(11, 4.5);
  cover = 0.36;
  tall = 0.5;
  cirrus = 0.5;
  u = {
    tOld: { value: null as THREE.Texture | null },
    tNew: { value: null as THREE.Texture | null },
    dOld: { value: new THREE.Vector3() },
    dNew: { value: new THREE.Vector3() },
    fadeP: { value: 1 },
    cirrus: { value: 0.5 },
    tFbm: { value: null as THREE.Texture | null },
  };
  constructor(private e: Engine) {
    this.vol.texture.wrapR = THREE.RepeatWrapping;
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const U = () => ({
      tVol: { value: this.vol.texture },
      tMap: { value: null as THREE.Texture | null },
      mv: { value: new THREE.Vector2() },
      L: { value: new THREE.Vector3(0, 1, 0) },
      off: { value: new THREE.Vector2() },
      age: { value: 0 },
    });
    const mk = (uniforms: any, fragmentShader: string) =>
      new THREE.ShaderMaterial({ uniforms, vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
    const z = { value: 0 },
      nm = mk(
        { z },
        `varying vec2 v; uniform float z; ${NOISE} void main(){ vec3 p=vec3(v,z); float pf=per(p,4.)*.55+per(p,8.)*.3+per(p,16.)*.15; float w1=wor(p,6.)*.625+wor(p,12.)*.25+wor(p,24.)*.125, w2=wor(p,10.)*.625+wor(p,20.)*.25+wor(p,40.)*.125; float a=clamp(pf*1.25+.5,0.,1.); gl_FragColor=vec4(clamp((a-(1.-w1)*.62)/(1.-(1.-w1)*.62),0.,1.),w1,w2,wor(p,24.)); }`,
      );
    this.pass(() => {
      this.quad.material = nm;
      for (let i = 0; i < 96; i++) {
        z.value = (i + 0.5) / 96;
        e.renderer.setRenderTarget(this.vol, i);
        e.renderer.render(this.scene, this.cam);
      }
    });
    nm.dispose();
    // tiling 5-octave noise for the ice cloud, drawn once
    const f = new THREE.WebGLRenderTarget(1024, 1024, {
        type: THREE.HalfFloatType,
        format: THREE.RedFormat,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      }),
      fm = mk(
        {},
        `varying vec2 v; float h2(vec2 p,float n){ p=mod(p,n)+n*1.37; p=fract(p*vec2(.12334,.45621)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i,n),h2(i+vec2(1,0),n),f.x),mix(h2(i+vec2(0,1),n),h2(i+1.,n),f.x),f.y); } void main(){ float a=.5,s=0.,n=8.; for(int i=0;i<5;i++){ s+=a*n2(v*n+float(i)*.37,n); n*=2.; a*=.5; } gl_FragColor=vec4(s); }`,
      );
    this.pass(() => {
      this.quad.material = fm;
      e.renderer.setRenderTarget(f);
      e.renderer.render(this.scene, this.cam);
    });
    fm.dispose();
    this.u.tFbm.value = f.texture;
    this.lay = mk({ off: { value: new THREE.Vector2() }, way: { value: this.wind.clone().normalize() }, cover: { value: 0 }, tall: { value: 0 } }, LAYOUT);
    for (let i = 0; i < 2; i++)
      this.maps.push(
        new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }),
      );
    this.march = mk(
      { ...U(), steps: { value: 48 } },
      /* glsl */ `varying vec2 v; uniform float steps; ${CLOUD}
      void main(){ float el=pow(v.y,${(1 / VP).toFixed(5)})*1.5707963, az=(v.x-.5)*6.2831853; vec3 d=vec3(cos(az)*cos(el),max(sin(el),.012),sin(az)*cos(el)); float t0=dist(${BASE}.,d.y), t1=min(dist(${TOP}.,d.y),t0+26000.); float n=steps*mix(2.,1.,smoothstep(.05,.45,d.y)), ds=(t1-t0)/n; float T=1.,S=0.,M=0.,A=0.,near=smoothstep(.8,.97,dot(d,L)); 
        ds*=.34; bool in_=false; float t=t0; int idle=0; for(int i=0;i<420;i++){ if(!in_){ t+=ds*3.; if(t>t1) break; if(dens(d.xz*t,(ht(t,d.y)-${BASE}.)/${TOP - BASE}.,false)<=0.) continue; in_=true; idle=0; t-=ds*3.; } t+=ds; if(t>t1) break; vec2 q=d.xz*t; float hn=(ht(t,d.y)-${BASE}.)/${TOP - BASE}.; float r=dens(q,hn,true); if(r<=0.){ if(++idle>7) in_=false; continue; } idle=0;
          float od=0.,s0=0.; for(int j=0;j<6;j++){ float st=45.*pow(1.75,float(j)); float s=s0+st*.5; s0+=st; od+=dens(q+L.xz*s,hn+L.y*s/${TOP - BASE}.,j<3)*st; }
          float k=r*.04, a=1.-exp(-k*ds), g=T*a; od*=.04; S+=g*exp(-od)*mix(1.-.35*exp(-r*4.-od),1.,near); M+=g*(.6*exp(-od*.22)+.4*exp(-od*.05)); A+=g*smoothstep(-.1,.5,hn); T*=1.-a; if(T<.015){ T=0.; break; } }
        float al=max(1.-T,1e-4); gl_FragColor=vec4(S/al,M/al,A/al,T); }`,
    );
    // sunlight that gets through, for each spot on the ground, blended over time so it never jumps
    this.shade = mk(
      { ...U(), tPrev: { value: null }, move: { value: new THREE.Vector2() }, mixN: { value: 1 } },
      /* glsl */ `varying vec2 v; uniform sampler2D tPrev; uniform vec2 move; uniform float mixN; ${CLOUD}
      void main(){ vec2 g=(v-.5)*${SPAN}.; vec2 sl=L.xz/max(L.y,.12); float od=dens(g+sl*${BASE + 200}.,.08,true)+dens(g+sl*${BASE + 450}.,.18,false); float s=1.-.55*smoothstep(.15,1.3,od); vec2 e=abs(v-.5)*2.; s=mix(s,1.,smoothstep(.85,.98,max(e.x,e.y))); s=mix(1.,s,smoothstep(.1,.28,L.y)); gl_FragColor=vec4(mix(texture2D(tPrev,v-move/${SPAN}.).r,s,mixN)); }`,
    );
    for (let i = 0; i < 2; i++)
      this.sh.push(
        new THREE.WebGLRenderTarget(512, 512, {
          type: THREE.HalfFloatType,
          format: THREE.RedFormat,
          depthBuffer: false,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
        }),
      );
  }
  private pass(f: () => void) {
    const r = this.e.renderer,
      old = r.getRenderTarget(),
      ac = r.autoClear,
      sa = r.shadowMap.autoUpdate;
    r.autoClear = false;
    r.shadowMap.autoUpdate = false;
    f();
    r.autoClear = ac;
    r.shadowMap.autoUpdate = sa;
    r.setRenderTarget(old);
  }
  private feed(m: THREE.ShaderMaterial, L: THREE.Vector3, t: number) {
    const u = m.uniforms;
    u.L.value.copy(L);
    u.off.value.copy(this.wind).multiplyScalar(t);
    u.age.value = t * 0.00035;
    const k = m === this.march ? 0 : 1,
      l = this.lay.uniforms;
    l.off.value.copy(this.wind).multiplyScalar(t);
    l.cover.value = this.cover;
    l.tall.value = this.tall;
    this.quad.material = this.lay;
    this.e.renderer.setRenderTarget(this.maps[k]);
    this.e.renderer.render(this.scene, this.cam);
    u.tMap.value = this.maps[k].texture;
  }
  private size() {
    const k = this.e.settings.quality;
    if (k === this.q) return;
    this.q = k;
    const [w, h, s] = PANO[k];
    this.rt.forEach((x) => x.dispose());
    this.rt = [0, 1, 2].map(
      () =>
        new THREE.WebGLRenderTarget(w, h, {
          type: THREE.HalfFloatType,
          wrapS: THREE.RepeatWrapping,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          depthBuffer: false,
        }),
    );
    this.march.uniforms.steps.value = s;
    this.first = true;
  }
  private tiles(n: number) {
    const NX = 32,
      NY = 16,
      rt = this.rt[2],
      w = rt.width / NX,
      h = rt.height / NY;
    this.quad.material = this.march;
    rt.scissorTest = true;
    for (; n > 0 && this.tile < NX * NY; n--, this.tile++) {
      const x = (this.tile % NX) * w,
        y = ((this.tile / NX) | 0) * h;
      rt.viewport.set(0, 0, rt.width, rt.height);
      rt.scissor.set(x, y, w, h);
      this.e.renderer.setRenderTarget(rt);
      this.e.renderer.render(this.scene, this.cam);
    }
    return this.tile >= NX * NY;
  }
  private turn() {
    const [a, b, c] = this.rt;
    this.rt = [b, c, a];
    this.born = [this.born[1], this.start, 0];
    this.u.tOld.value = b.texture;
    this.u.tNew.value = c.texture;
    this.tile = 0;
    this.fade = 0;
  }
  private shadow(L: THREE.Vector3, k: number, dt: number) {
    const [a, b] = this.sh,
      u = this.shade.uniforms;
    this.feed(this.shade, L, this.t);
    u.tPrev.value = a.texture;
    u.move.value.copy(this.wind).multiplyScalar(dt);
    u.mixN.value = k;
    this.quad.material = this.shade;
    this.e.renderer.setRenderTarget(b);
    this.e.renderer.render(this.scene, this.cam);
    this.sh = [b, a];
    this.e.uniforms.tCloudSh.value = b.texture;
    this.shT = 0;
  }
  /** After a jump in time. While the game loads everything is drawn at once. Later that would halt the game, so the clouds that stand there stay until the new ones are drawn, a few tiles per frame, and then blend over in about half a second. */
  jump(L: THREE.Vector3) {
    this.size();
    if (this.first || !this.live) return this.reset(L);
    this.hop = true;
    this.tile = 0;
    this.wait = 0;
    this.fade = 1;
    this.rush = false;
    this.pass(() => this.shadow(L, 1, 0));
    this.sync(L);
  }
  /** The clouds have drifted on by this many seconds; those on the screen stay where they are until the new ones come. */ skip(s: number) {
    this.t += s;
    this.start += s;
    this.born[0] += s;
    this.born[1] += s;
  }
  /** no frame has been played yet */ private live = false;
  private hop = false;
  /** the new clouds after a jump are all in: the light map wants to know */ fresh = false;
  /** Redraw everything at once. */
  reset(L: THREE.Vector3) {
    this.size();
    this.pass(() => {
      this.start = this.t;
      this.tile = 0;
      this.feed(this.march, L, this.t);
      this.tiles(999);
      this.turn();
      this.born[0] = this.start;
      this.u.tOld.value = this.u.tNew.value;
      this.fade = 1;
      this.shadow(L, 1, 0);
    });
    this.first = this.rush = this.fast = this.hop = false;
    this.tile = -1;
    this.sync(L);
  }
  /** the light has moved faster than the clock: draw the clouds again soon, a few tiles per frame */ rush = false;
  private fast = false;
  /** the last picture drew the shadow on the ground, so this one draws clouds */ private shaded = false;
  update(dt: number, speed: number, L: THREE.Vector3) {
    this.live = true;
    if (this.rush) this.fast = true;
    this.size();
    if (this.first) return this.reset(L);
    if (dt <= 0) return;
    this.t += dt;
    this.shT += dt;
    const per = this.hop ? 4 : this.fast ? 3 : Math.min(16, Math.ceil(speed)),
      was = this.fade;
    this.fade = Math.min(1, was + (per > 1 ? (dt / 2.4) * per : dt / 4.5));
    if (this.hop && was < 1 && this.fade >= 1) {
      this.hop = false;
      this.fresh = true;
    }
    this.wait += dt;
    /* a small piece of the next sky in every picture, about nine seconds for all of it: the chip then has the same little work all the time instead of two seconds of plenty */
    const hurry = this.hop || this.fast,
      n = per > 1 ? per * 4 : THREE.MathUtils.clamp(Math.round(dt * 60), 1, 4);
    this.pass(() => {
      if (this.tile < 0 && (this.fade >= 1 || !hurry) && (this.rush || this.wait * per > 3)) {
        this.tile = 0;
        this.wait = 0;
      }
      if (this.shT > 0.3 / per && (this.tile < 0 || !this.shaded)) {
        this.shadow(L, 0.16, this.shT);
        this.shaded = true;
        return;
      }
      this.shaded = false;
      if (this.tile < 0) return;
      if (this.tile === 0) {
        this.fast = this.rush;
        this.rush = false;
        this.start = this.t;
        this.feed(this.march, L, this.t);
      }
      if (this.tiles(n) && this.fade >= 1) {
        this.turn();
        this.tile = -1;
      }
    });
    this.sync(L);
  }
  private sync(L: THREE.Vector3) {
    const u = this.u;
    u.dOld.value.set(this.wind.x, this.wind.y, 0).multiplyScalar(this.t - this.born[0]);
    u.dNew.value.set(this.wind.x, this.wind.y, 0).multiplyScalar(this.t - this.born[1]);
    u.fadeP.value = this.fade * this.fade * (3 - 2 * this.fade);
    u.cirrus.value = this.cirrus;
    const y = Math.max(L.y, 0.12);
    this.e.uniforms.gCloudSun.value.set(L.x / y, L.z / y, this.wind.x * this.shT, this.wind.y * this.shT);
  }
}

export class Sky implements Weather {
  /** Hours, 0..24. */
  time = 16.2;
  /** in-game minutes per real second */ rate = 0.5;
  frozen = false;
  /** where on the earth: latitude in radians and the hour of the highest sun. Bamyan's; main.ts sets those of another city. */ lat = 0.6077;
  noon = 12.08;
  sunDir = new THREE.Vector3();
  lightDir = new THREE.Vector3();
  sunColor = new THREE.Color();
  /** 0 day .. 1 night */ night = 0;
  private lut: THREE.WebGLRenderTarget;
  private lutScene = new THREE.Scene();
  private lutCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private lutMat: THREE.ShaderMaterial;
  dome: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  private envScene = new THREE.Scene();
  private envMat: THREE.ShaderMaterial;
  private pmrem: THREE.PMREMGenerator;
  private env: THREE.WebGLCubeRenderTarget | null = null;
  private shot = new THREE.CubeCamera(0.1, 100, new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, depthBuffer: false }));
  private last = -99;
  private clouds: Clouds;
  /** turns a direction into one among the stars: x to right ascension 0, z to the celestial pole */ private cel = starry.cel.value;
  /** ice crystals in the air */ readonly frost = { value: 0 };
  /** a shooting star: where it begins, how far it is through (0: none); the way it goes */ readonly met = { value: new THREE.Vector4() };
  readonly metD = { value: new THREE.Vector3() };
  private metIn = 6;
  /** 1: a night of the new moon, when the Milky Way is brightest (Band-e Amir). */ readonly moonless = { value: 0 };
  private lit = new THREE.Vector3();
  private tint = new THREE.Color();
  private tintH = new THREE.Color();
  /** nights gone by */ day = 0;
  private now = [0.36, 0.5, 0.5];
  /** Overall amount of cloud; the mood is scaled by it. */ cloud = 0.36;
  /** 'auto' follows the hour and changes a little from day to day. */ mood: Mood = 'auto';
  /** Weather that runs by itself in free roam; see Weather in core/types. */ readonly air = new WeatherClock();
  private seen = -1;
  private envAt = -1e9;
  private envDue = false;
  private fogBase = 0.000044;
  get kind() {
    return this.air.kind;
  }
  get rain() {
    return this.air.now.rain;
  }
  get wind() {
    return this.air.now.wind;
  }
  get dust() {
    return this.air.now.dust;
  }
  get wet() {
    return this.air.wet;
  }
  get snow() {
    return this.air.now.snow;
  }
  get lie() {
    return this.air.lie;
  }
  /** The year; see season.ts. */ readonly cal = new Calendar();
  /** what a mission plays in */ private set_: { season?: SeasonName; weather?: WeatherKind } | null = null;
  get season() {
    return seasonOf(this.cal.phase);
  }
  get look() {
    return this.cal.look;
  }
  scene(s: { season?: SeasonName; weather?: WeatherKind } | null) {
    const was = this.set_?.weather;
    this.set_ = s;
    if (s?.weather || was) this.setWeather(s?.weather ?? null, 0);
  }
  /** Snow and ice take most of the hold, wet mud and wet tar some of it. */
  grip(s: Surface) {
    const l = this.air.lie,
      snow = THREE.MathUtils.smoothstep(l, 0.12, 0.6) * (s === 'asphalt' ? 0.8 : 1);
    return (1 - 0.2 * this.air.wet) * (1 - 0.52 * snow);
  }
  private fogC = new THREE.Color();
  private fogS = new THREE.Color();
  setWeather(k: WeatherKind | null, secs = 30) {
    this.air.set(k, secs);
    if (secs <= 0) {
      this.turn();
      this.air.finish(this.look.snow);
      this.apply(true);
    }
  }
  /** Which season it has to be now. Missions play in that of their city, in Bamyan in summer, unless they say otherwise. */
  private want(): SeasonName | null {
    const f = this.force,
      own = here?.season;
    if (f) return f;
    if (this.set_) return this.set_.season ?? own ?? 'summer';
    if (!this.free) return own ?? 'summer';
    const s = this.e.settings.season;
    return s && s !== 'auto' ? s : (own ?? null);
  }
  /** no mission is running */ free = true;
  /** 0 when the power is cut: no lamp in the valley shines */ power = 1;
  /** snow or dust so thick that nobody sees his own hand: added to what the weather puts into the air (a blizzard is about 385, 130 m to see; 50000 / metres) */ dense = 0;
  /** lightning, 0..1 */ flash = 0;
  private bolt = new THREE.Vector4(0, 0, 0, 0);
  /** Where the next flash stands: angle on the ground, 1 when the bolt itself is seen. */
  strike(a: number, seen: number, seed: number) {
    this.bolt.set(Math.cos(a), Math.sin(a), seen, seed);
  }
  /** for tests and the photo mode */ force: SeasonName | null = null;
  /** Bare trees take a while to make. cap: how bare they may look already; ready: they are made; rush: nobody sees the screen, so make them fast. */ leaves = {
    cap: 0,
    ready: false,
    rush: false,
  };
  /** The look of the year that comes with the next step. */ soon() {
    const w = this.want();
    return lookAt(w ? PHASE[w] : this.cal.stored, {} as Look);
  }
  private turn(hours = 0) {
    return this.cal.step(hours, this.want());
  }
  constructor(private e: Engine) {
    this.lut = new THREE.WebGLRenderTarget(LUT_W, LUT_H, {
      type: THREE.FloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      depthBuffer: false,
    });
    this.lutMat = new THREE.ShaderMaterial({
      uniforms: { s: { value: this.sunDir }, tMany: { value: manyPicture() } },
      vertexShader: QUAD,
      fragmentShader: `varying vec2 v; uniform vec3 s; ${SCATTER} void main(){ float t=v.y*2.-1.; float y=sign(t)*t*t; float a=(v.x-.5)*6.2831853; float r=sqrt(max(0.,1.-y*y)); gl_FragColor=vec4(scatter(vec3(cos(a)*r,y,sin(a)*r),s),1.); }`,
    });
    this.lutScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lutMat));
    this.clouds = new Clouds(e);
    const moon = { value: new THREE.Vector3() };
    const mk = (env: boolean) =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: !env,
        fog: false,
        toneMapped: false,
        uniforms: {
          ...this.clouds.u,
          tint: { value: this.tint },
          tintH: { value: this.tintH },
          tLut: { value: this.lut.texture },
          sun: { value: this.sunDir },
          moon,
          lit: { value: this.lit },
          sunCol: { value: this.sunColor },
          time: e.uniforms.gTime,
          night: { value: 0 },
          glow: { value: 0 },
          urban: { value: 0 },
          storm: { value: 0 },
          bow: { value: 0 },
          dusty: { value: 0 },
          veil: { value: 0 },
          veilC: { value: this.fogC },
          veilS: { value: this.fogS },
          flash: { value: 0 },
          bolt: { value: this.bolt },
          dim: { value: 0 },
          ...starry,
          moonless: this.moonless,
          frost: this.frost,
          met: this.met,
          metD: this.metD,
          ground: { value: new THREE.Color() },
          gain: { value: 1 },
        },
        vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=${env ? 'p' : 'p.xyww'}; }`,
        fragmentShader: /* glsl */ `varying vec3 d; uniform sampler2D tLut; uniform vec3 sun,moon,lit,sunCol,ground; uniform float time,night,glow,urban,storm,bow,dusty,dim,veil; uniform float flash; uniform vec4 bolt; uniform vec3 veilC,veilS; uniform float moonless,frost; uniform vec4 met; uniform vec3 metD; ${STARS} ${LOOKUP}
      float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
      uniform sampler2D tFbm; float fbm(vec2 p){ return texture2D(tFbm,p/8.).r; }
      uniform vec3 tint,tintH; uniform float gain; vec3 tab(float a,float y){ return texture2D(tLut,vec2(a,.5+.5*sign(y)*sqrt(abs(y)))).rgb*mix(tintH,tint,clamp(y*1.7,0.,1.)); }
      /* light left in the high air after sunset: blue above, then pale, and a low yellow band where the sun went down */
      vec3 after(vec3 r){ float s=.5+.5*dot(normalize(r.xz+1e-4),normalize(sun.xz)), y=max(r.y,0.); return (mix(vec3(.03,.082,.135),vec3(.13,.2,.2),exp(-y*4.)*(.35+.65*s))+vec3(1.35,.76,.12)*s*s*s*exp(-y*9.))*glow; }
      void main(){ vec3 r=normalize(d); float a=atan(r.z,r.x)/6.2831853+.5; vec3 c=tab(a,r.y)*mix(vec3(1.),vec3(.74,.98,1.12),dim*smoothstep(-.05,.45,r.y))*mix(vec3(1.),vec3(.66,.90,1.12),moonless*smoothstep(.02,.6,r.y)*(1.-glow))+after(r); /* thin air at 2,900 m: a deeper blue */
        c+=vec3(.0062,.0142,.0325)*(1.+vec3(2.2,2.,1.6)*pow(1.-abs(r.y),3.))*(.4+.6*stary.y)*night; /* moonlit air, thicker low down */
        c+=vec3(.030,.0225,.0145)*urban*night*exp(-max(r.y,0.)*3.2); /* lamps of a city in its own dust */
        if(r.y>0.){
          vec3 stars=${env ? 'vec3(0.)' : 'starlight(r,length(fwidth(r))*.7071,time)'};
          if(met.w>0.){ /* a shooting star */ vec3 o=r-met.xyz; float u=dot(o,metD), e=(met.w*.5-u)/.17; if(e>0.&&e<1.) stars+=vec3(.72,.88,1.)*sin(met.w*3.1416)*pow(1.-e,3.)*(2.6*exp(-(dot(o,o)-u*u)*4e5)+.12*exp(-(dot(o,o)-u*u)*2.5e4)); }
          vec3 lc=mix(sunCol,dot(sunCol,vec3(.45,.4,.15))*vec3(1.26,.9,.84),.62*dim)*1.45+vec3(.020,.026,.037)*night*(1.-.7*moonless); /* salmon, not red: the blue air between here and there takes part of it back */ vec3 am=tab(a,.55)*1.5+tab(a,.08)*.35+vec3(.013,.0165,.025)*night+vec3(.05,.05,.075)*glow;
          // thin ice cloud, far above the rest
          { vec2 p=r.xz/(r.y+.13)+time*.0007; vec2 w1=vec2(fbm(p*.33+3.),fbm(p*.33+9.))-.5; p+=w1*.5; vec2 cp=vec2(dot(p,vec2(.90,.44)),dot(p,vec2(-.44,.90)));
            float where_=smoothstep(.40,.60,fbm(p*.13+vec2(5.3,1.7))), puff=fbm(cp*vec2(.7,1.1)+7.); vec2 hp=cp+w1*vec2(.5,.2); float hair=fbm(hp*vec2(.5,3.1)), fine=fbm(hp*vec2(1.3,10.)+2.), silk=fbm(hp*vec2(3.1,27.)+5.); /* combed out by the wind up there: long hairs, finer ones in them */
            float ci=smoothstep(.36,.84,puff*.5+hair*.5+(fine-.5)*.42+(silk-.5)*.3)*where_; ci=min(ci*1.2,.92)*cirrus*smoothstep(.02,.22,r.y); float cm=max(dot(r,lit),0.); c=mix(c,lc*(.50+.7*cm*cm*cm*cm)+am*.42,ci*(1.-.75*night)); }
          vec4 k=clouds(r,lit,lc,am); c+=stars*max(0.,1.-k.a*6.);
          ${env ? '' : 'float sm=max(dot(r,sun),0.); float th=sqrt(max(0.,2.-2.*sm)); c+=sunCol*(60.*smoothstep(.0052,.0042,th)+7./(1.+th*th*5000.)+.5/(1.+th*th*160.)+.12*pow(sm,30.))*(1.-k.a); if(frost>.01){ /* ice in the cold air: a ring 22 degrees round the sun and a mock sun on each side */ float ha=th-.384, hy=(r.y-sun.y)*24.; c+=sunCol*frost*(1.-k.a)*(vec3(1.,.93,.86)*exp(-ha*ha*(ha<0.?9e3:1.2e3))*(.12+.45*exp(-hy*hy))); } /* half a degree wide, lost in its glare */ float md=dot(r,moon); c+=vec3(.92,.94,1.)*(smoothstep(.0066,.0054,sqrt(max(0.,2.-2.*md)))*(1.6+4.*fbm(r.xy*160.))+.05/(1.+(1.-md)*2600.)+.011/(1.+(1.-md)*110.))*(1.-moonless)*smoothstep(-.04,.12,night)*(1.-k.a)*(1.-storm);'}
          c=mix(c,k.rgb,k.a); if(storm>.01){ vec2 q=r.xz/(r.y+.14)*.9+time*.004; float n0=fbm(q*.45+9.), n=fbm(q*.8+n0*1.6)*.5+fbm(q*2.1+n0+3.)*.32+fbm(q*5.7+n0*2.)*.18, t=smoothstep(.34,.66,n); /* a closed lid of torn cloud: dark bellies, paler between them, a light band far off where the rain ends */ vec3 dk=dot(am,vec3(.3,.59,.11))*(mix(vec3(.125,.142,.172),vec3(.40,.418,.44),t)*mix(1.,.8,smoothstep(.1,.6,r.y))+vec3(.30,.315,.33)*exp(-max(r.y,0.)*13.))+lc*.012*t; c=mix(c,dk,storm*(.96+.04*t)*smoothstep(-.02,.05,r.y)); }
        } ${env ? 'c*=mix(vec3(.99,1.03,.85),vec3(.91,.98,1.14),dim*(1.-night)); if(r.y<=0.) c=mix(c,ground,smoothstep(0.,-.06,r.y)); c=mix(c,dot(c,vec3(.2126,.7152,.0722))*vec3(1.13,.98,.86),.38*(1.-.6*night)*(1.-.7*glow)); c*=gain;' : ''}
        if(dusty>.01){ vec3 dc=dot(tab(a,.05),vec3(.3,.59,.11))*vec3(1.1,.99,.86); c=mix(c,dc,min(1.,dusty*1.25)*exp(-max(r.y,0.)*3.)); }
        ${env ? '' : 'if(bow>.01&&r.y>-.05){ float an=acos(clamp(dot(r,-sun),-1.,1.))*57.2958; vec3 bw=exp(-pow((vec3(an)-vec3(42.1,41.2,40.3))/vec3(.55,.55,.6),vec3(2.))); vec3 b2=exp(-pow((vec3(an)-vec3(50.4,51.8,53.2))/vec3(.9),vec3(2.)))*.22; float in_=smoothstep(42.5,38.,an)*.035; c+=(bw+b2+in_)*bow*(sunCol+.1)*.36*smoothstep(-.02,.05,r.y)*(.6+.4*exp(-r.y*3.)); }'}
        if(flash>.002){ vec2 fd=normalize(r.xz+1e-4); float fa=atan(fd.x*bolt.y-fd.y*bolt.x,dot(fd,bolt.xy)), fg=exp(-fa*fa*1.6)*exp(-abs(r.y-.22)*2.4); c+=vec3(.62,.68,.9)*flash*(.12+1.1*fg)*(.55+.9*fbm(r.xz/(r.y+.15)*.9)); if(bolt.z>.5&&r.y>-.01&&r.y<.34){ float bj=(n2(vec2(r.y*9.,bolt.w))-.5)*.16+(n2(vec2(r.y*42.,bolt.w+3.))-.5)*.035, bd=abs(fa-bj); float b2=abs(fa-bj-(.2-r.y)*.55*step(r.y,.2)*step(.06,r.y)-(n2(vec2(r.y*50.,bolt.w+9.))-.5)*.03); c+=vec3(.85,.9,1.)*flash*smoothstep(.34,.2,r.y)*(9.*smoothstep(.0028,.0008,bd)+3.*smoothstep(.0018,.0005,b2)*step(r.y,.2)*step(.06,r.y)+.5*exp(-bd*50.)); } }
        if(veil>.003){ /* fog, falling snow or a dust storm: the same colour as the air over the ground, thinner straight up */ float vm=max(dot(r,sun),0.); c=mix(c,(veilC+veilS*(.35*vm*vm+.65*pow(vm,10.))),1.-exp(-veil/max(r.y,.015))); }
        gl_FragColor=vec4(max(c,0.),1.); }`,
      });
    this.mat = mk(false);
    this.envMat = mk(true);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), this.mat);
    this.dome.frustumCulled = false;
    this.dome.name = 'sky';
    /* after everything solid, so that it is only worked out where it can be seen; the far crowns come later, they let it through */ this.dome.renderOrder = 39;
    this.dome.castShadow = this.dome.receiveShadow = false;
    e.scene.add(this.dome);
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), this.envMat));
    this.pmrem = new THREE.PMREMGenerator(e.renderer);
    this.apply(true);
  }
  /** A jump of more than half an hour changes the light at once (meant for behind a fade), the clouds follow within about a second. Small steps, as when the hours are turned in photo mode, blend in over about a second. */
  /** peek: only another light for a picture, no night goes by. */
  set(hours: number, peek = false) {
    const t = ((hours % 24) + 24) % 24,
      d = Math.abs(t - this.time),
      jump = Math.min(d, 24 - d) > 0.5 || this.last < 0;
    if (!peek && t < this.time - 1) this.day++;
    if (!jump) this.clouds.rush = true;
    else if (this.last >= 0 && !peek) this.clouds.skip(((t - this.time + 24) % 24) * 120);
    /* the clouds have drifted on meanwhile */ this.time = t;
    this.apply(jump);
  }
  /** height of the lowest ground round the camera, where mist gathers; air.ts keeps it */ floor = 0;
  /** 1 where houses stand close together round the camera, 0 in the open; how much haze there is for sunbeams: less in the clear air of the lakes. air.ts keeps both */ town = 0;
  /** 0..1 the light of a big city's own lamps in the air over it; 0 everywhere else (valley/night.ts) */ urban = 0;
  haze = 1;
  private held = '';
  /** The hour and the weather picked in the settings hold in free roam. The story keeps its own. */
  picked() {
    const { hour, weather } = this.e.settings,
      own = this.free && !this.set_,
      w = own && weather && weather !== 'auto' ? weather : null;
    if ((w ?? '') !== this.held) {
      this.held = w ?? '';
      if (!this.set_?.weather) this.setWeather(w, 0);
    }
    if (!own || this.frozen || !hour || hour === 'auto') return false;
    const half = (Math.acos(THREE.MathUtils.clamp(-Math.tan(this.lat) * Math.tan(this.look.dec), -1, 1)) * 12) / Math.PI,
      up = this.noon - half,
      down = this.noon + half,
      h = { dawn: up + 0.15, morning: up + 2.8, noon: this.noon, afternoon: this.noon + half * 0.55, golden: down - 0.9, sunset: down - 0.08, dusk: down + 0.35, night: 22.5 }[hour];
    if (Math.abs(h - this.time) > 0.01) this.set(h, true);
    return true;
  }
  update(dt: number) {
    const still = this.picked();
    if (this.turn(this.frozen ? 0 : (dt * this.rate) / 60)) {
      this.air.finish(this.look.snow);
      this.apply(true);
    }
    if (!this.frozen && !still) {
      const t = this.time + (dt * this.rate) / 60;
      if (t >= 24) this.day++;
      this.time = t % 24;
    }
    this.weather(dt);
    this.clouds.update(dt, this.frozen ? 1 : this.rate, this.lit);
    if (this.clouds.fresh) {
      this.clouds.fresh = false;
      this.envDue = true;
      this.envAt = -1e9;
    }
    this.apply(false, dt);
  }
  /** What the sky should hold now: clear mornings, cumulus that grows after noon, broken cloud with high ice at dusk. */
  private weather(dt: number) {
    const S = THREE.MathUtils.smoothstep,
      h = this.time,
      w = [0, 0, 0];
    const add = (m: Exclude<Mood, 'auto'>, k: number) => MOODS[m].forEach((x, i) => (w[i] += x * k));
    const A = this.air;
    if (dt >= 0) A.update(dt, h, this.season, this.look.snow);
    const a = A.now;
    if (this.mood !== 'auto') add(this.mood, 1);
    else {
      // the weather sets the amount, the hour the shape
      const noon = 0.6 + 0.4 * S(h, 8.5, 11.5),
        dusk = S(h, 17, 18.4),
        late = S(h, 20, 21.5);
      w[0] = a.cover * (1 - a.storm) * noon * (1 - 0.7 * late) * [1, 0.72, 1.1, 0.6, 0.92][this.day % 5] + a.cover * a.storm;
      w[1] = a.tall * (1 + 0.45 * S(h, 13, 15.5));
      w[2] = Math.min(1, a.cirrus * (1 + 0.8 * dusk * (1 - late)));
    }
    w[0] *= this.cloud / 0.36;
    const k = dt < 0 ? 1 : Math.min(1, dt * (this.clouds.rush ? 2 : 0.05 * Math.max(1, this.rate)));
    this.now = this.now.map((x, i) => x + (w[i] - x) * k);
    [this.clouds.cover, this.clouds.tall, this.clouds.cirrus] = this.now;
    const U = this.e.uniforms,
      g = 0.34 + 1.9 * a.wind,
      n = 1 + 0.22 * a.wind * (Math.sin(this.clouds.t * 0.9) * 0.6 + Math.sin(this.clouds.t * 0.37 + 1) * 0.8);
    (U.gWind.value as THREE.Vector2).set(0.92 * g * n, 0.4 * g * n);
    U.gWet.value = Math.max(
      A.wet * (1 - 0.8 * S(A.lie, 0.3, 0.7)),
      0.8 * S(A.lie, 0.01, 0.12) * (1 - S(A.lie, 0.45, 0.8)) * (1 - S(this.look.cold, 0.65, 0.95)) * S(this.sunDir.y, 0.05, 0.4),
    );
    /* the sun of spring turns thin snow into mud */ U.gRain.value = a.rain;
    {
      const d = U.gDrift.value;
      d.z += Math.max(dt, 0) * (1.5 + 6 * a.wind);
      d.w = S(a.dust, 0.25, 0.8) * (1 - S(A.lie, 0, 0.1));
    }
    (U.gSnow.value as THREE.Vector4).set(A.lie, this.look.line, a.snow, 0.75 * (1 - S(A.lie, 0.7, 0.95)));
    const l = this.look;
    (U.gSeason.value as THREE.Vector4).set(l.turn, Math.min(l.bare, this.leaves.cap), l.fresh, l.blossom);
    U.gCrop.value.set(l.crop, l.cold);
  }
  /** What changes with the hour. The light itself follows every frame. The dear parts (sky table, fog colours, light map) are made again now and then, more often while the sun is low, and what they set glides. */
  private apply(force: boolean, dt = 0) {
    const ha = ((this.time - this.noon) / 24) * Math.PI * 2,
      dec = this.look.dec,
      lat = this.lat; /* 34.8 N, 67.8 E, clock UTC+4:30. On 15 July: noon at 12:05, sun 76.7 degrees high, up from 5:01 to 19:08 */
    const sy = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha),
      east = -Math.cos(dec) * Math.sin(ha),
      north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(ha);
    this.sunDir.set(east, sy, -north).normalize();
    const a = this.air.now,
      now = a.storm * 3 + a.dust * 2 + a.haze + this.air.after + (a.fog + a.sand + a.snow) * 4 + this.air.lie * 3 + this.urban * THREE.MathUtils.smoothstep(-this.sunDir.y, 0.005, 0.17),
      st = a.storm,
      white = THREE.MathUtils.smoothstep(this.air.lie, 0.1, 0.8),
      veil = (this.murk() + this.dense) * this.fogBase * 1.1 * 420; /* as thick as the air over the ground, straight up */
    const E = this.e,
      U = E.uniforms,
      S = THREE.MathUtils.smoothstep;
    const el = this.sunDir.y,
      hi = S(el, 0.02, 0.5);
    this.night = S(-el, 0.005, 0.17);
    const night = this.night,
      glow = S(0.05 - el, 0, 0.09) * (1 - S(-el, 0.05, 0.22));
    const tr = trans(Math.max(el, -0.005));
    const fade = S(el, -0.075, 0.02);
    /* clouds keep the sun some minutes longer than the ground */ this.sunColor.setRGB(tr[0] * fade, tr[1] * fade, tr[2] * fade);
    const mh = ((this.time - 23.4 + (this.time < 12 ? 24 : 0)) / 24.8) * Math.PI * 2,
      md = -0.2,
      moon = (this.mat.uniforms.moon.value as THREE.Vector3)
        .set(
          -Math.cos(md) * Math.sin(mh),
          Math.sin(lat) * Math.sin(md) + Math.cos(lat) * Math.cos(md) * Math.cos(mh),
          Math.sin(lat) * Math.cos(md) * Math.cos(mh) - Math.cos(lat) * Math.sin(md),
        )
        .normalize();
    /* a bit past full: up in the south-east at dusk, highest before midnight */ const useMoon = el < -0.03,
      new_ = this.moonless.value,
      moonlit = S(moon.y, 0, 0.3) * (1 - new_);
    {
      /* the stars turn with the hour and the season */ const t = ha + ((this.cal.phase * 90 - 5) * Math.PI) / 180,
        c = Math.cos(t),
        s = Math.sin(t),
        y = Math.cos(lat),
        z = Math.sin(lat);
      this.cel.set(-s, c * y, c * z, c, s * y, s * z, 0, z, -y);
      starry.stary.value.set(S(-el, 0.085, 0.27), moonlit, new_);
    }
    /* without a moon the light comes from the whole sky, most of it from above */ if (useMoon && new_ > 0.5) this.lightDir.set(0.28, 0.9, 0.33).normalize();
    else this.lightDir.copy(useMoon ? moon : this.sunDir);
    if (!useMoon && this.lightDir.y < 0.045) {
      this.lightDir.y = 0.045;
      this.lightDir.normalize();
    }
    const snowy = S(a.snow, 0.02, 0.45);
    /* falling snow spreads the light: hardly any shadows */ const gold = 1 - S(el, 0.1, 0.75),
      c = useMoon
        ? C0.setRGB(0.44, 0.62, 1.04)
        : C0.copy(this.sunColor)
            .multiplyScalar(S(el, -0.03, 0.035) / Math.max(fade, 1e-3))
            .multiply(C1.setRGB(1 + 0.05 * gold, 1.02 + 0.03 * gold, 1 - 0.16 * gold)),
      low = S(0.13 - el, 0, 0.13),
      gy = c.r * 0.35 + c.g * 0.5 + c.b * 0.15;
    if (!useMoon) c.lerp(C1.setRGB(gy * 1.12, gy, gy * 0.82), 0.3 * low);
    const I =
      (useMoon ? 0.8 * S(-el, 0.03, 0.14) * (new_ > 0.5 ? 0.52 : S(moon.y, 0.03, 0.2)) : 7.2) *
      (1 - 0.86 * a.storm) *
      (1 - 0.3 * a.dust) *
      (1 - 0.88 * a.fog) *
      (1 - 0.8 * a.sand) *
      (1 - 0.94 * snowy);
    if (a.dust > 0.05 && !useMoon) c.lerp(C1.setRGB(gy * 1.12, gy * 0.98, gy * 0.76), 0.4 * a.dust);
    E.setSun(this.lightDir, c, I);
    {
      const l = this.look,
        gold = S(0.45 - el, 0, 0.4) * S(el, -0.06, 0.03),
        fall = l.turn * (1 - 0.5 * l.bare),
        cold = Math.min(1, l.snow * 2.3),
        early = this.time < this.noon ? S(el, -0.14, 0) * (1 - S(el, 0.2, 0.52)) : 0.3 * S(0.2 - el, 0, 0.22) * (1 - 0.4 * night),
        calm = (1 - st) * (1 - S(a.wind, 0.3, 0.7)) * (1 - a.dust);
      (U.gMist.value as THREE.Vector3).set(this.floor, 1 / 20, 0.004 * calm * Math.min(1.3, early * (0.4 + 0.6 * Math.max(fall, 0.7 * l.fresh, 0.8 * cold)) + 0.7 * this.air.after * (1 - S(el, 0.3, 0.6))));
      U.gBeamTown.value = this.town;
      /* the low sun draws beams into mist, into the dust of the evening and into the wet air after rain; less of it between houses, where a street runs open to the sun */ U.gBeam.value =
        0.0045 *
        this.haze *
        (1 - 0.35 * this.town) * (1 - st) * (1 - Math.max(a.fog, a.sand, snowy)) * (1 - S(a.wind, 0.45, 0.8)) * S(el, 0.005, 0.05) * (this.time < this.noon ? 1 - S(el, 0.3, 0.5) : Math.max(0.55 * (1 - S(el, 0.2, 0.36)), 0.8 * this.air.after * (1 - S(el, 0.3, 0.6))));
      const lo = E.grade.uniforms.get('lo')?.value as THREE.Vector3 | undefined,
        hue = E.grade.uniforms.get('hi')?.value as THREE.Vector3 | undefined;
      const dusk = E.grade.uniforms.get('dusk');
      if (dusk) dusk.value = 0.62 * S(0.1 - el, 0, 0.16);
      lo?.set(0.99 + 0.012 * fall - 0.03 * cold, 0.99 + 0.006 * l.fresh - 0.008 * fall - 0.012 * gold, 1.015 + 0.035 * cold + 0.035 * gold);
      hue?.set(1.035 + 0.006 * l.fresh + 0.03 * fall - 0.02 * cold + 0.03 * gold, 1 - 0.01 * l.fresh - 0.004 * gold, 0.955 + 0.02 * l.fresh - 0.035 * fall + 0.06 * cold - 0.02 * gold);
      this.frost.value = cold * calm * S(el, 0.02, 0.12) * (1 - S(el, 0.55, 0.8));
      const m = this.met.value;
      if (m.w > 0) m.w = m.w + dt * 1.1 < 1 ? m.w + dt * 1.1 : 0;
      else if (night > 0.8 && (this.metIn -= dt) < 0) {
        this.metIn = 9 + Math.random() * 30;
        const t = Math.random() * 6.283,
          y = 0.3 + 0.45 * Math.random(),
          o = new THREE.Vector3(Math.cos(t) * Math.sqrt(1 - y * y), y, Math.sin(t) * Math.sqrt(1 - y * y));
        m.set(o.x, o.y, o.z, 0.01);
        const w = this.metD.value.set(Math.random() - 0.5, -0.45, Math.random() - 0.5);
        w.addScaledVector(o, -w.dot(o)).normalize();
      }
      E.bloom.intensity = 0.55 + 0.4 * gold + 0.25 * night; /* a low sun and lamps bleed a little into the air */
    }
    this.lit.copy(el < -0.12 ? moon : this.sunDir);
    if (el >= -0.12) {
      this.lit.y = Math.max(this.lit.y, 0.02);
      this.lit.normalize();
    }
    this.tint.setRGB(1 - 0.28 * hi, 0.97 - 0.2 * hi, 1.04 - 0.04 * hi);
    this.tintH.setRGB(1.1 - 0.2 * hi, 0.91 - 0.05 * hi, 1.05 - 0.03 * hi);
    U.gSunDir.value.copy(this.sunDir);
    U.gLightDir.value.copy(this.lightDir);
    U.gNight.value = Math.max(night, S(0.045 - el, 0, 0.1)) * this.power;
    /* lamps: on from sunset, before it is really dark */ const eye = this.lift(el, night);
    {
      const con = E.grade.uniforms.get('con');
      if (con) con.value = 0.74 * (1 - 0.8 * S(0.1 - el, 0, 0.16)) * (1 - 0.6 * st);
      const sat = E.grade.uniforms.get('sat');
      /* the eye sees little colour by moonlight */ if (sat) sat.value = 1.42 - 0.22 * night - 0.45 * st - 0.2 * a.dust;
      const toe = E.grade.uniforms.get('toe');
      if (toe) toe.value = this.clear * night;
      U.gEdge.value = 1 + 0.7 * this.clear * night;
    }
    E.exposure = (1 - 0.07 * hi + eye) * (1 + 1.0 * st) * (1 - 0.24 * white * (1 - night)) * (1 + 0.5 * a.sand) * (1 + 0.35 * snowy * (1 - night));
    /* the eye closes a little over white ground */ this.envMat.uniforms.gain.value = this.gain; /* in the map, because heritage sets environmentIntensity */
    for (const m of [this.mat, this.envMat]) {
      m.uniforms.night.value = night;
      m.uniforms.glow.value = glow;
      m.uniforms.urban.value = m === this.envMat ? 2.4 * Math.sqrt(this.urban) : this.urban;
      m.uniforms.storm.value = st;
      m.uniforms.dim.value = S(0.1 - el, 0, 0.12);
      /* the high sky stays blue after sunset */ m.uniforms.dusty.value = a.dust;
      m.uniforms.veil.value = veil;
      m.uniforms.bow.value = this.air.after * S(el, 0.03, 0.12) * (1 - S(el, 0.55, 0.67));
    }
    if (force) {
      this.weather(-1);
      this.clouds.jump(this.lit);
    }
    const dim = Math.abs(el) < 0.22,
      moved = Math.abs(this.time - this.last),
      key = force || moved >= (dim ? 0.008 : 0.035) || Math.abs(now - this.seen) >= 0.04 || (this.envDue && performance.now() - this.envAt > 130),
      fog = E.scene.fog as THREE.FogExp2;
    if (key || (dim && Math.abs(this.time - this.drawn) >= 0.002)) {
      this.drawn = this.time;
      const r = E.renderer,
        old = r.getRenderTarget();
      r.setRenderTarget(this.lut);
      r.render(this.lutScene, this.lutCam);
      r.setRenderTarget(old);
    }
    if (key) {
      this.last = this.time;
      this.seen = now;
      this.airColours(el, glow);
    }
    const k = force ? 1 : 1 - Math.exp(-dt / 0.6),
      { side, to, up } = this.goal;
    this.fogC.lerp(side, k);
    this.fogS.lerp(to, k);
    this.upC.lerp(up, k);
    this.thick += (this.goal.thick - this.thick) * k;
    fog.density = this.thick + this.fogBase * this.dense;
    fog.color.copy(this.fogC);
    U.gFogSun.value.copy(this.fogS);
    const sun = c.multiplyScalar(I * Math.max(this.lightDir.y, 0.05));
    U.gDay.value = Math.min(1, (sun.g * 0.6 + this.upC.g * 9) / 4.6);
    U.gBounce.value
      .setRGB(0.4, 0.315, 0.225)
      .lerp(C1.setRGB(0.72, 0.76, 0.82), white)
      .multiply(sun);
    // The light map is the dear part: at most 8 times a second while the hours turn. In between its brightness follows the sky, so a new map is not seen as a step.
    if (force || (key && performance.now() - this.envAt >= 130)) {
      this.envDue = false;
      this.envAt = performance.now();
      // the part of the ground light that depends on the place is added in the shared material code
      this.envMat.uniforms.ground.value
        .setRGB(0.4, 0.31, 0.22)
        .lerp(C0.setRGB(0.72, 0.76, 0.82), white)
        .multiply(sun.multiplyScalar(0.62 / Math.PI).add(C1.copy(up).multiplyScalar(1.4 * (1 - 0.6 * st))));
      /* always into the same map: with a new one the renderer looks up the shader of every surface again */ this.shot.update(E.renderer, this.envScene);
      this.env = this.pmrem.fromCubemap(this.shot.renderTarget.texture, this.env);
      E.scene.environment = this.env.texture;
      this.shone = this.shine(up, side);
    } else if (key) this.envDue = true;
    U.gSkyK.value = THREE.MathUtils.clamp(this.shine(this.upC, this.fogC) / this.shone, 0.5, 2) * (1 + this.flash * (1.2 + 9 * this.night));
    this.mat.uniforms.flash.value = this.flash * (1 - 0.45 * this.night);
  }
  /** More light from the night sky than there is, for a fight in dark lanes: 1 is about double. */ set nightFill(v: number) {
    if (v !== this.fill) {
      this.fill = v;
      this.last = -99;
    }
  }
  /** 0..1 how far the shadows of a night are opened and people get an edge */ clear = +(new URLSearchParams(location.search).get('clear') ?? 1) || 0;
  private fill = 0;
  private gain = 1;
  private shone = 1;
  private drawn = -99;
  private goal = { side: new THREE.Color(), to: new THREE.Color(), up: new THREE.Color(), thick: 0 };
  private upC = new THREE.Color();
  private thick = 0;
  /** What fog, falling snow and a dust storm add to the thickness of the air: about 115 m to see in fog, 1 km in quiet snow, 130 m in a blizzard, about 500 m in a dust storm. */
  private murk() {
    const a = this.air.now;
    return 420 * a.fog * a.fog + 55 * a.snow + 330 * a.snow * Math.max(0, Math.min(1, (a.wind - 0.4) / 0.6)) + 75 * a.sand * a.sand;
  }
  private shine(up: THREE.Color, side: THREE.Color) {
    return (up.g * 0.7 + side.g * 0.3 + 0.035 * this.night) * this.gain;
  }
  /** Shade must stay readable while the sun is low, without the ground ever growing brighter as the sun goes down: more light from the sky (gain) and a wider eye (returned), from about 17 degrees on. Once the sun is down the land falls dark against the bright sky. */
  private lift(el: number, night: number) {
    const up = THREE.MathUtils.clamp((0.3 - el) / 0.36, 0, 1);
    this.gain = 1 + 1.75 * up * (1 - night) * (1 - 0.65 * THREE.MathUtils.smoothstep(-el, 0, 0.06)) + (this.fill - 0.2) * night;
    return 0.38 * up * (1 - 0.6 * night);
  }
  /** Colours of the air at the horizon, towards the sun and high up. */
  private airColours(el: number, glow: number) {
    const S = THREE.MathUtils.smoothstep,
      a = this.air.now,
      G = this.goal;
    const read = (a: number, y: number) => {
      const q = Math.sqrt(1 - y * y);
      return scatter(new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), this.sunDir).multiply(this.tintH.clone().lerp(this.tint, Math.min(1, y * 1.7)));
    };
    const sa = Math.atan2(this.sunDir.z, this.sunDir.x);
    const side = read(sa + 1.7, 0.06).lerp(read(sa + 3.1, 0.06), 0.5),
      to = read(sa, 0.07),
      up = read(sa + 2, 0.7);
    side.r += 0.07 * glow;
    side.g += 0.129 * glow;
    side.b += 0.161 * glow;
    to.r += 0.8 * glow;
    to.g += 0.57 * glow;
    to.b += 0.25 * glow;
    up.r += 0.036 * glow;
    up.g += 0.08 * glow;
    up.b += 0.138 * glow;
    {
      const k = this.night * (0.4 + 0.6 * starry.stary.value.y);
      side.r += 0.017 * k;
      side.g += 0.032 * k;
      side.b += 0.058 * k;
    }
    const lowSun = S(0.42 - el, 0, 0.32) * S(el, -0.05, 0.03);
    /* smoke and dust of the valley, seen against the sun */ const eve = this.time > 12 ? S(0.42 - el, 0, 0.3) * S(el, -0.03, 0.05) : 0; // the day's dust hangs gold in the evening air
    // rain greys the far hills, dust turns them the colour of the ground
    const lf = side.r * 0.3 + side.g * 0.59 + side.b * 0.11,
      st = a.storm;
    side.lerp(new THREE.Color(lf * 0.36, lf * 0.385, lf * 0.41), 0.95 * st);
    to.lerp(side, 0.9 * st);
    side.lerp(new THREE.Color(lf * 1.06, lf * 0.95, lf * 0.77), Math.min(1, 1.3 * a.dust));
    G.thick = this.fogBase * (a.haze * (1.25 - 0.1 * S(el, 0.3, 0.85) + 0.15 * eve + 0.6 * lowSun) * (1 - a.dust) + a.dust * 21 + 2.6 * a.rain + this.murk());
    if (a.fog + a.snow > 0.01) {
      const k = Math.min(1, a.fog * 1.2 + a.snow * 0.8);
      side.lerp(new THREE.Color(lf * 0.86, lf * 0.9, lf * 0.95), k);
      to.lerp(side, 0.75 * k);
    }
    if (a.sand > 0.01) {
      const k = Math.min(1, a.sand * 1.3);
      side.lerp(new THREE.Color(lf * 0.8, lf * 0.71, lf * 0.6), k);
      to.lerp(side, 0.7 * k);
    }
    G.side.copy(side);
    G.to
      .copy(to)
      .sub(side)
      .multiplyScalar(0.75 + 0.35 * eve + 0.9 * lowSun);
    G.up.copy(up);
  }
}
