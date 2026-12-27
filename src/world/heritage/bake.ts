/** Draws the relief of the cliff face on the GPU once: displacement (read back for the meshes), then slope, cavity and tone maps for the shader. */
import * as THREE from 'three';
import { DU, HHI, HLO, type FieldData, type Path } from './lib';
import type { Cave } from './caves';
const NOISE = /* glsl */ `precision highp float; float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float h1(float x){ return hh(vec2(x,x*.37+7.)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.62,1.18,-1.18,1.62)*p+3.7; a*=.5; } return s/.97; }`;
const FACE = /* glsl */ `${NOISE} varying vec2 v; uniform sampler2D tL,tG; uniform vec2 dim; uniform float U;
float bed(float y,float t,out float id){ y/=t; float i=floor(y),f=fract(y); id=h1(i+3.); return mix(id,h1(i+4.),smoothstep(.72,1.,f)); }
vec2 vor(vec2 p){ vec2 n=floor(p),f=fract(p); float d=9.,e=9.,k=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 o=g+vec2(hh(n+g),hh(n+g+71.))-f; float r=dot(o,o); if(r<d){e=d;d=r;k=hh(n+g+13.);} else if(r<e)e=r; } return vec2(k,sqrt(e)-sqrt(d)); }
vec2 ledge(float y,float t){ y/=t; float i=floor(y),f=fract(y), a=h1(i+3.), b=h1(i+4.); float k=smoothstep(.8,.97,f); return vec2(mix(a,b,k)+(f-.45)*.42*(1.-k),mix(a,b,k)); } /* a bed: its own reach, leaning out a little towards its top, so it throws a line of shadow */
/* upright slabs of uneven width between joints: own number, number of the neighbour across the nearest joint, distance to that joint, number of the joint */
vec4 slabs(float x,float s,float k){ x/=s; float i=floor(x); float e=i+.5+(h1(i+k)-.5)*.86; float L=x<e?i-1.:i; float a=L+.5+(h1(L+k)-.5)*.86, b=L+1.5+(h1(L+1.+k)-.5)*.86; bool l=x-a<b-x; return vec4(h1(L+k+91.),h1((l?L-1.:L+1.)+k+91.),(l?x-a:b-x)*s,h1((l?L:L+1.)+k+37.)); }
float step2(vec4 q,float soft){ return mix(.5*(q.x+q.y),q.x,smoothstep(0.,soft,q.z))-.5; }
void main(){ float g_keep=0.; float u=v.x*dim.x*${DU}; float h=v.y*dim.y*${DU}+${HLO}.; vec4 c=texture2D(tL,vec2((u+.5)/(U+1.),.5)); float H=max(c.x,.5), foot=c.w, calm=c.z; float t=clamp(h/H,0.,1.); vec2 p=vec2(u,h); calm*=1.-.75*smoothstep(58.,74.,h)*step(24.,H);
  float w=fbm(p*vec2(.05,.03))-.5; float Y=h+foot+u*.012+(fbm(vec2(u*.018,1.))-.5)*4.+(vn(p*vec2(.35,.5))-.5)*.35;
  /* below: thin beds of siltstone and conglomerate. above: massive conglomerate, cut by deep upright gullies */
  float Zb=mix(24.,42.,vn(vec2(u/52.,3.)))*clamp(H/85.,.35,1.15); float hi=smoothstep(Zb-1.2,Zb+1.2,h+(vn(p*.45)-.5)*3.); float top=smoothstep(.78,1.,t);
  float butt=(vn(vec2(u/47.,h*.003))-.5)*12.+(vn(vec2(u/19.+7.,h*.006+w*.5))-.5)*4.5; // big buttresses
  float x=u+(fbm(vec2(u*.07,h*.014))-.5)*7.+(vn(vec2(u*.3,h*.2))-.5)*.5; float f1=abs(vn(vec2(x/13.,h/170.))*2.-1.), f2=abs(vn(vec2(x/4.8+9.,h/70.))*2.-1.), f3=abs(vn(vec2(x/1.7+30.,h/22.))*2.-1.);
  float deep=smoothstep(.2,.02,f1); float ribs=(sqrt(f1+.02)*5.6-3.2)*mix(.22,1.1,hi)-deep*mix(.4,3.4,hi)*smoothstep(1.,.55,t*.6+.2)+(sqrt(f2+.02)*2.4-1.4)*mix(.16,1.,hi)+(sqrt(f3+.03)*.8-.45)*mix(.12,.75,hi);
  float keep=.35+.9*smoothstep(.3,.65,fbm(p*vec2(.035,.09)+5.)); vec2 a=ledge(Y,5.7),b=ledge(Y+.3*w,1.75),d=ledge(Y+w*.6,.58); float beds=((a.x-.5)*1.7+(b.x-.5)*1.35+(d.x-.5)*.42)*keep*mix(1.,.22,hi);
  /* rounded lumps of the harder beds, blocks fallen out of them */
  vec2 q=vor((p+vec2(fbm(p*.2),fbm(p*.2+9.))*3.)/vec2(6.5,3.4)); float slab=((q.x-.5)*.95-.22*smoothstep(.06,.0,q.y))*mix(1.,.3,hi); vec2 q2=vor((p+fbm(p*.6)*1.4)/vec2(2.1,1.3)); slab+=(q2.x-.5)*.26*mix(1.,.5,hi);
  float rill=(fbm(vec2(u*1.5,h*.09))-.5)*mix(.35,1.1,hi); float rg=(fbm(p*vec2(.16,.24))-.5)*2.2+(fbm(p*.8+4.)-.5)*.6+(fbm(p*2.6)-.5)*.24+rill; float D=(butt+ribs)*mix(1.,.2,calm)+beds*mix(1.,.8,calm)+slab*mix(1.,.45,calm)+rg*mix(1.,.6,calm);
  { /* the wall as photographs show it: plain slabs behind each other, split by narrow black joints; torn gullies between them; scars where blocks fell; a knobbly foot */
    float xw=u+(fbm(vec2(u*.02,h*.009))-.5)*8.+(vn(p*vec2(.5,.22))-.5)*.35; vec4 g=texture2D(tG,vec2((xw+.5)/(U+1.),.5)), g0=texture2D(tG,vec2((u+.5)/(U+1.),.5)); float wild=g0.y; float hi=smoothstep(Zb-9.,Zb+6.,h+(vn(p*vec2(.09,.14))-.5)*16.), up=mix(.25,1.,hi);
    float xs=xw+(vn(vec2(u/58.,3.))-.5)*50.+(vn(vec2(u/21.,8.))-.5)*11.; /* here a broad blank wall, there a bundle of thin pillars */ vec4 s1=slabs(xs,19.,0.), s2=slabs(xs+(vn(p*vec2(.1,.02))-.5)*2.,6.4,200.); float n=step2(s1,.9)*mix(3.4,7.,wild)*up+step2(s2,.6)*mix(.7,2.,wild)*up;
    float reach=smoothstep(0.,6.,h-H*mix(-.1,.62,fract(s1.w*7.3))); float jw=mix(.12,.6,s1.w*s1.w*s1.w)*(.4+.9*t)*(.6+.8*vn(vec2(u*.05,h*.09))); n-=step(.55,s1.w)*reach*mix(.9,9.,s1.w*s1.w)*smoothstep(jw*1.7,jw*.35,s1.z)*up;
    float r2=smoothstep(0.,3.,h-H*fract(s2.w*5.1)*.8)*smoothstep(0.,4.,H*(.45+.75*fract(s2.w*11.7))-h); n-=step(.62,s2.w)*r2*1.5*smoothstep(.5,.12,s2.z)*up;
    { /* rounded pillars side by side with narrow gullies between them */ float c0=abs(vn(vec2(xw/16.,h/150.+3.))*2.-1.), c3=abs(vn(vec2(xw/6.3+11.,h/80.))*2.-1.); n+=((sqrt(c0+.015)-.62)*7.+(sqrt(c3+.02)-.6)*1.9)*up*(.45+.55*t); } n-=g.x*mix(1.6,8.5,hi)*(.35+.75*t)*(1.+.5*wild); n+=(vn(vec2(u/47.,h*.003))-.5)*9.+(vn(vec2(u/21.+7.,h*.012+w*.8))-.5)*3.2;
    vec2 qs=p+vec2(vn(p*.07),vn(p*.07+9.))*9.; vec2 c1=vor(qs/vec2(13.,27.)); n-=step(.74,c1.x)*(.4+1.7*fract(c1.x*17.))*smoothstep(.0,.42,c1.y)*smoothstep(1.,.86,t)*mix(.5,1.,hi); vec2 c2=vor((p+fbm(p*.4)*2.2)/vec2(4.2,3.1)); n-=step(.78,c2.x)*.6*smoothstep(.0,.34,c2.y)*mix(1.,.45,hi);
    vec2 l1=ledge(Y,11.3), l2=ledge(Y+.8*w,3.9); float brk=smoothstep(.42,.62,fbm(p*vec2(.045,.11)+15.)); n+=(l1.x-.5)*mix(1.5,.5,hi)+(l2.x-.5)*mix(.9,.3,hi)*brk+(b.x-.5)*.45*brk*(1.-.6*hi);
    float crown=smoothstep(.8,.9,t+(vn(p*vec2(.12,.3))-.5)*.08); n+=crown*((a.x-.5)*1.6+(b.x-.5)*1.1); /* broken beds under the rim */
    float knob=abs(vn(p*vec2(.16,.2)+31.)*2.-1.)*1.9+abs(vn(p*vec2(.42,.5)+3.)*2.-1.)*.8; n+=(knob-1.2)*mix(1.25,.12,hi); float rills=(fbm(vec2(u*1.1+w*3.,h*.05))-.5); n+=rills*mix(.9,.7,hi)+(fbm(p*vec2(.5,.62)+4.)-.5)*.8+(fbm(p*2.4)-.5)*.5-.22*smoothstep(.62,.8,vn(p*1.7+60.));
    D=mix(n*mix(1.,.3,calm),D,g0.z); g_keep=g0.z; }
  { /* towards both ends the wall breaks up into slanting ridges and small crags */ float e=min(u,U-u), cr=smoothstep(150.,70.,e)*(1.-calm)*(1.-g_keep); float a1=abs(vn(vec2((u+h*.55)/9.5,h/31.))*2.-1.), a2=abs(vn(vec2((u-h*.35)/4.1+40.,h/13.))*2.-1.); vec2 cg=vor((p+vec2(h*.4,0.)+fbm(p*.3)*2.)/vec2(5.2,6.8)); D+=cr*((1.-sqrt(a1))*4.2-1.1+(1.-sqrt(a2))*1.8-.5+(cg.x-.4)*1.7*smoothstep(0.,.25,cg.y)); }
  D-=h*mix(.07,.012,calm); D-=hi*(1.+2.6*vn(vec2(u/24.,8.)))*mix(1.,.35,calm); /* the upper wall stands back behind a ledge */ D-=pow(top,1.8)*mix(1.5,4.5,1.-f1)*min(1.,H/40.); D+=.6*smoothstep(3.,-1.,h);
  float ends=smoothstep(0.,24.,min(u,U-u)); D*=mix(.25,1.,ends);
  { /* side ravines: open at the top, narrow at the foot, with torn sides */ float cut=texture2D(tG,vec2((u+(fbm(p*vec2(.05,.03)+21.)-.5)*13.+(vn(p*vec2(.4,.13))-.5)*2.4+.5)/(U+1.),.5)).w; D-=max(0.,cut-8.*(1.-t)); }
  float ht=c.y*mix((.72+.5*vn(vec2(u/15.,2.)))*(.86+.28*vn(vec2(u/4.,8.))),1.,smoothstep(7.,12.,c.y)); float tl=(ht-h)*1.35+(fbm(p*vec2(.12,.16))-.5)*3.2+(fbm(p*vec2(.5,.6))-.5)*.9; float base=D; float k=clamp(.5+.5*(tl-.4-(D-0.))/1.2,0.,1.); float T=ht<.05?0.:smoothstep(-.6,.5,tl-D); if(ht>.05) D=mix(D,max(tl,D),1.)+k*(1.-k)*.9;
  gl_FragColor=vec4(D,.62*hi+.26*b.y+.12*d.y,T,q.y); }`;
const CAVE_V =
  'attribute vec4 q; attribute vec4 r; varying vec2 p; varying vec4 vr; uniform vec2 ext; void main(){ p=position.xy; vr=r; vec2 half_=q.zw*vec2(.5,.5); vec2 c=q.xy+vec2(0.,q.w*.5)+p*(half_+vec2(1.2,3.5)); p=p*(half_+vec2(1.2,3.5))/half_; gl_Position=vec4(vec2(c.x,c.y-(' +
  HLO.toFixed(1) +
  '))/ext*2.-1.,0.,1.); }';
const CAVE_F = /* glsl */ `${NOISE} varying vec2 p; varying vec4 vr; void main(){ float e=p.y<0.?7.:vr.x; float k=pow(pow(abs(p.x),e)+pow(abs(p.y),e),1./e); float o=smoothstep(1.06,.94,k); /* daylight reaches the sill; a room without its front shows a shaded back wall and one dark door */ o*=1.-.38*smoothstep(-.2,-.95,p.y)*step(vr.w,.5); if(vr.w>.5){ float dr=smoothstep(.34,.27,abs(p.x-(vr.z-.5)*.7))*smoothstep(.3,.2,p.y); float wl=step(.46,fract(vr.z*7.7)); /* half of them were walled up again: pale mud bricks with a door and a small window */ float wn=smoothstep(.17,.12,abs(p.x+(vr.z-.5)*.7+(vr.z<.5?-.45:.45)))*smoothstep(.2,.15,abs(p.y-.05)); o*=max(mix(mix(.42,.86,smoothstep(-.3,.9,p.y)),.1+.25*smoothstep(.72,.95,p.y),wl),max(dr,wn*wl)); } else o*=1.-.42*smoothstep(.45,.98,abs(p.x))*smoothstep(1.,.2,p.y); /* the side walls catch the light */ float s=vr.y*smoothstep(1.9,0.,abs(p.x)*(1.1-.25*p.y))*smoothstep(4.2,.6,p.y)*step(.2,p.y)*(.6+.6*vn(p*3.+vr.z*40.)); gl_FragColor=vec4(o,s*(1.-o),0.,1.); }`;
const MAPS = /* glsl */ `${NOISE} varying vec2 v; uniform sampler2D tD,tC; uniform vec2 dim; void main(){ vec2 e=1./dim; float d=texture2D(tD,v).x; vec2 g=vec2(texture2D(tD,v+vec2(e.x,0.)).x-texture2D(tD,v-vec2(e.x,0.)).x,texture2D(tD,v+vec2(0.,e.y)).x-texture2D(tD,v-vec2(0.,e.y)).x)/(2.*${DU});
  float oc=0.,j=hh(v*dim)*6.28; for(int a=0;a<10;a++){ float an=(float(a)+.5)*.628+j*.1; vec2 dir=vec2(cos(an),sin(an)); float m=0.; for(int r=1;r<=7;r++){ float s=.35*pow(1.75,float(r)-1.); m=max(m,(texture2D(tD,v+dir*s/${DU}*e).x-d)/s); } oc+=m/sqrt(1.+m*m)*(dir.y>0.?1.25:.75); } gl_FragColor=vec4(clamp(g,-4.,4.),clamp(1.-oc/10.,0.,1.),texture2D(tC,v).x); }`;
const TONE = /* glsl */ `${NOISE} varying vec2 v; uniform sampler2D tD,tC; uniform vec2 dim; void main(){ vec4 d=texture2D(tD,v); vec2 p=v*dim*${DU}; float run=fbm(vec2(p.x*.55,p.y*.035))*.65+fbm(vec2(p.x*1.9,p.y*.06))*.35; gl_FragColor=vec4(d.y,d.z,texture2D(tC,v).y,run); }`;
export interface Maps {
  a: THREE.Texture;
  b: THREE.Texture;
  w: number;
  h: number;
  U: number;
}
export function bake(r: THREE.WebGLRenderer, path: Path, caves: Cave[]): { field: FieldData; maps: Maps } {
  const w = Math.min(r.capabilities.maxTextureSize, Math.ceil(path.U / DU)),
    h = (HHI - HLO) / DU,
    n = path.d.n;
  const L = new Float32Array(n * 4),
    P = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    L.set([path.d.H[i], path.d.talus[i], path.d.calm[i], path.d.foot[i]], i * 4);
    P.set([path.d.nx[i], path.d.nz[i], path.d.H[i], path.d.foot[i]], i * 4);
  }
  const G = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) G.set([path.d.gully[i], path.d.wild[i], path.d.keep[i], path.d.notch[i]], i * 4);
  const row = (d: Float32Array) => {
    const t = new THREE.DataTexture(d as Float32Array<ArrayBuffer>, n, 1, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  const tL = row(L),
    tG = row(G);
  const rt = (type: THREE.TextureDataType, mip: boolean) => {
    const t = new THREE.WebGLRenderTarget(w, h, {
      type,
      depthBuffer: false,
      generateMipmaps: mip,
      minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    t.texture.anisotropy = 8;
    return t;
  };
  const D = rt(THREE.FloatType, false),
    C = rt(THREE.UnsignedByteType, false),
    A = rt(THREE.HalfFloatType, true),
    B = rt(THREE.UnsignedByteType, true);
  const scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    geo = new THREE.PlaneGeometry(2, 2),
    dim = { value: new THREE.Vector2(w, h) };
  const old = r.getRenderTarget(),
    ac = r.autoClear;
  const pass = (t: THREE.WebGLRenderTarget, fs: string, uniforms: Record<string, THREE.IUniform>) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { dim, ...uniforms },
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: fs,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    const q = new THREE.Mesh(geo, m);
    q.frustumCulled = false;
    scene.clear();
    scene.add(q);
    r.setRenderTarget(t);
    r.render(scene, cam);
    m.dispose();
  };
  pass(D, FACE, { tL: { value: tL }, tG: { value: tG }, U: { value: path.U } });
  const buf = new Float32Array(w * h * 4);
  r.readRenderTargetPixels(D, 0, 0, w, h, buf);
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = buf[i * 4];
  {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', geo.attributes.position);
    g.setIndex(geo.index);
    const q = new Float32Array(caves.length * 4),
      s = new Float32Array(caves.length * 4);
    caves.forEach((c, i) => {
      q.set([c.u, c.h, c.w, c.H], i * 4);
      s.set([Math.max(3, c.e), c.soot, c.s, c.rec ? 1 : 0], i * 4);
      if (c.e > 0) s[i * 4] = c.e;
      if (c.seat) s[i * 4 + 1] = 0.25;
    });
    g.setAttribute('q', new THREE.InstancedBufferAttribute(q, 4));
    g.setAttribute('r', new THREE.InstancedBufferAttribute(s, 4));
    g.instanceCount = caves.length;
    const m = new THREE.ShaderMaterial({
      uniforms: { ext: { value: new THREE.Vector2(w * DU, h * DU) } },
      vertexShader: CAVE_V,
      fragmentShader: CAVE_F,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    });
    const q2 = new THREE.Mesh(g, m);
    q2.frustumCulled = false;
    scene.clear();
    scene.add(q2);
    r.setRenderTarget(C);
    r.setClearColor(0, 0);
    r.clear();
    r.render(scene, cam);
    m.dispose();
    g.dispose();
  }
  pass(A, MAPS, { tD: { value: D.texture }, tC: { value: C.texture } });
  pass(B, TONE, { tD: { value: D.texture }, tC: { value: C.texture } });
  r.setRenderTarget(old);
  r.autoClear = ac;
  D.dispose();
  C.dispose();
  geo.dispose();
  tL.dispose();
  tG.dispose();
  return { field: { w, h, d }, maps: { a: A.texture, b: B.texture, w, h, U: path.U } };
}
/** Tileable conglomerate used until (or instead of) the scanned rock set: colour, normal, and AO / roughness. */
export function stone(r: THREE.WebGLRenderer): { col: THREE.Texture; nor: THREE.Texture; arm: THREE.Texture } {
  const S = 1024,
    body = /* glsl */ `precision highp float; varying vec2 v; float hp(vec2 p,float n){ p=mod(p,n); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float nn(vec2 p,float n){ p*=n; vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hp(i,n),hp(i+vec2(1,0),n),f.x),mix(hp(i+vec2(0,1),n),hp(i+1.,n),f.x),f.y); } float fn(vec2 p,float n){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*nn(p,n); n*=2.; a*=.5; } return s; }
  vec3 cel(vec2 p,float n){ p*=n; vec2 g=floor(p),f=fract(p); float d=9.,k=0.,s=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 q=vec2(i,j); vec2 c=g+q; vec2 o=q+vec2(hp(c,n),hp(c+17.,n))-f; float r=.18+.42*hp(c+5.,n); float l=length(o*vec2(1.,1.+.8*hp(c+9.,n)))/r; if(l<d){d=l;k=hp(c+31.,n);s=r;} } return vec3(d,k,s); }
  float H(vec2 p,out float peb,out float tone){ float w=fn(p,6.); float h=w*.55+fn(p+.3,24.)*.2; peb=0.; tone=0.; vec3 a=cel(p+w*.02,9.); vec3 b=cel(p+w*.015,23.); vec3 c=cel(p,54.); float ka=step(.72,a.y),kb=step(.55,b.y),kc=step(.4,c.y); float q=sqrt(max(0.,1.-a.x*a.x))*ka; if(a.x<1.&&ka>0.){h+=q*.2;peb=smoothstep(1.,.8,a.x);tone=a.y;} else if(b.x<1.&&kb>0.){h+=sqrt(max(0.,1.-b.x*b.x))*.1;peb=smoothstep(1.,.75,b.x);tone=b.y;} else if(c.x<1.&&kc>0.){h+=sqrt(max(0.,1.-c.x*c.x))*.045;peb=.7*smoothstep(1.,.7,c.x);tone=c.y;} float cr=abs(fn(p+.7,5.)-.48); h-=.16*smoothstep(.012,.0,cr); return h; }`;
  const scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    geo = new THREE.PlaneGeometry(2, 2),
    old = r.getRenderTarget();
  const pass = (main: string, srgb: boolean) => {
    const t = new THREE.WebGLRenderTarget(S, S, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace,
    });
    t.texture.anisotropy = 8;
    const m = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: body + `void main(){ float p,t,e=1./${S}.; float h=H(v,p,t); ${main} }`,
      depthTest: false,
    });
    const q = new THREE.Mesh(geo, m);
    q.frustumCulled = false;
    scene.clear();
    scene.add(q);
    r.setRenderTarget(t);
    r.render(scene, cam);
    m.dispose();
    return t.texture;
  };
  const col = pass(
      'vec3 b=mix(vec3(.42,.31,.2),vec3(.55,.43,.29),fn(v+.2,8.)); vec3 s=mix(vec3(.3,.25,.2),vec3(.56,.48,.38),t); s=mix(s,vec3(.42,.26,.17),step(.9,fract(t*13.))); vec3 c=mix(b,s,p*.75)*(.72+.55*h); gl_FragColor=vec4(c,1.);',
      false,
    ),
    nor = pass(
      'float a,b; float hx=H(v+vec2(e,0.),a,b)-H(v-vec2(e,0.),a,b), hy=H(v+vec2(0.,e),a,b)-H(v-vec2(0.,e),a,b); vec3 n=normalize(vec3(-hx*36.,-hy*36.,1.)); gl_FragColor=vec4(n*.5+.5,1.);',
      false,
    ),
    arm = pass('gl_FragColor=vec4(clamp(.35+h*.95,0.,1.),mix(.97,.8,p),0.,1.);', false);
  r.setRenderTarget(old);
  geo.dispose();
  return { col, nor, arm };
}
