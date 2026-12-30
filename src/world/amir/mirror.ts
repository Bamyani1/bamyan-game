/** What stands round a lake, seen upside down in it. Before each picture the lakes are drawn alone, with a quarter of the dots: every dot follows the mirrored look through the picture before this one, and where that shows nothing over the map of the shores. The water (water.ts) only reads the result. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
/** Waves of the lake, for the water and its mirror. Wants gTime, gWind, uCalm. */
export const RIPPLE = /* glsl */ `
      const mat2 R1=mat2(.8,-.6,.6,.8), R2=mat2(.34,.94,-.94,.34);
      /* short wind waves in three sizes that run across each other; far: 1 where a wave is smaller than a dot of the picture */
      float wave(vec2 p,float far){ float t=gTime; float a=gn(R1*p*.55+vec2(t*.55,t*.2))*.5+gn(R2*p*1.3+vec2(-t*.7,t*.5))*.3; if(far<.98) a+=(gn(R1*p*3.4+vec2(t*1.3,-t*.8))*.13+gn(R2*p*7.7+vec2(t*1.6,t*1.9))*.06)*(1.-far); return a; }
      /* breaths of wind darken and roughen patches of the lake */ float gusts(vec2 p){ return gn(p*.013+vec2(gTime*.02,0.))*.6+gn(p*.041-vec2(0.,gTime*.03))*.4; }
      /* which way the water faces */
      vec3 ripple(vec2 p,float lfar,float gust,float deep,float ic){ vec2 e=vec2(.09+.5*lfar,0.); float h0=wave(p,lfar), k=(.10+.22*clamp(length(gWind)*.45,0.,1.))*(.45+.9*gust)*(1.-.62*lfar)*(1.-.82*uCalm)*(1.-ic)*smoothstep(0.,.6,deep); return normalize(vec3((h0-wave(p+e.xy,lfar))/e.x*k,1.,(h0-wave(p+e.yx,lfar))/e.x*k)); }
      /* at a flat angle the eye sees the near sides of the waves; on a calm lake there are none */ vec3 lean(vec3 n,vec3 l){ return normalize(n+vec3(l.x,0.,l.z)*.16*(1.-smoothstep(.0,.35,l.y))*(1.-.9*uCalm)); }
      vec3 flip(vec3 l,vec3 n,float lfar){ vec3 r=reflect(-l,normalize(vec3(n.x*mix(.5,.05,lfar),1.,n.z*mix(.5,.05,lfar)))); r.y=max(r.y,.004); return r; }`;
/** For the water: rgb the light of what is mirrored × w, w how much of the sky it hides. Between dots of the mirror only those count that lie on a lake too, or there would be a pale rim round boats. */
export const MIRRORED = /* glsl */ `uniform sampler2D tMirror; uniform vec2 uMir;
      vec4 mirrored(){ vec2 c=gl_FragCoord.xy*uMir-.5, f=fract(c); ivec2 i=ivec2(floor(c)), m=textureSize(tMirror,0)-1; vec4 s=vec4(0.); float k=1e-4;
        for(int q=0;q<4;q++){ ivec2 o=ivec2(q&1,q>>1); vec4 t=texelFetch(tMirror,clamp(i+o,ivec2(0),m),0); float g=(o.x>0?f.x:1.-f.x)*(o.y>0?f.y:1.-f.y)*step(.25,t.a); s+=vec4(t.rgb,t.a*2.-1.)*g; k+=g; } return s/k; }`;
/** Takes the grain out: water draws what it mirrors a little up and down. */
const SOFT = /* glsl */ `uniform sampler2D tFrom; void main(){ ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(tFrom,0)-1; vec4 s=vec4(0.); float k=0.; if(texelFetch(tFrom,p,0).a<.25) discard;
  for(int y=-2;y<3;y++) for(int x=-1;x<2;x++){ vec4 t=texelFetch(tFrom,clamp(p+ivec2(x,y),ivec2(0),m),0); float g=step(.25,t.a)*(x==0?2.:1.)*float(3-abs(y)); s+=t*g; k+=g; } gl_FragColor=s/k; }`;
const WAS = new THREE.Color(),
  FLAT = new THREE.Camera();
export class Mirror {
  /** false: only cliffs and slopes from the map, to compare looks and speed (or `&mirror=0` in the address) */ on: boolean;
  /** shared with the water */ readonly out = { tMirror: { value: null as THREE.Texture | null }, uMir: { value: new THREE.Vector2(0.5, 0.5) } };
  /** as found, and smooth */ private to = [0, 1].map(
    () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
  );
  private soft: THREE.Mesh;
  private scene = new THREE.Scene();
  private mat: THREE.ShaderMaterial;
  /** 1 while the picture before this one can be used */ private seen = { value: 0 };
  private was = { value: new THREE.Matrix4() };
  /** where the last picture was drawn, and its size: with another size it is gone */ private last = { of: null as THREE.WebGLRenderTarget | null, w: 0, h: 0 };
  private lens = { value: new THREE.Vector2() };
  private sun = { value: new THREE.Color() };
  private env = { value: null as THREE.Texture | null };
  private sky = { value: 1 };
  private size = { value: new THREE.Vector2(1, 1) };
  private tex = { tWas: { value: null as THREE.Texture | null }, tDep: { value: null as THREE.Texture | null } };
  constructor(
    private g: Game,
    /** noise, waves and pictures of the lake */ glsl: string,
    shared: Record<string, THREE.IUniform>,
    /** 1: all ice, nothing is mirrored */ private ice: { value: number },
  ) {
    this.on = g.q.get('mirror') !== '0';
    this.scene.matrixWorldAutoUpdate = false;
    this.out.tMirror.value = this.to[1].texture;
    this.soft = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
      new THREE.ShaderMaterial({
        name: 'lake mirror, smooth',
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        uniforms: { tFrom: { value: this.to[0].texture } },
        vertexShader: 'void main(){ gl_Position=vec4(position.xy,1.,1.); }',
        fragmentShader: SOFT,
      }),
    );
    this.soft.frustumCulled = false;
    const U = g.engine.uniforms;
    this.mat = new THREE.ShaderMaterial({
      name: 'lake mirror',
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      defines: { STEPS: 28 },
      uniforms: {
        ...shared,
        ...this.tex,
        gTime: U.gTime,
        gWind: U.gWind,
        uLight: U.gLightDir,
        uSeen: this.seen,
        uWas: this.was,
        uLens: this.lens,
        uSun: this.sun,
        uSky: this.sky,
        uSize: this.size,
        tEnv: this.env,
      },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `varying vec3 vW; uniform mat4 uWas; uniform vec2 uLens,uSize; uniform vec3 uLight,uSun; uniform float uSeen,uSky; uniform sampler2D tWas; uniform highp sampler2D tDep; uniform samplerCube tEnv;
      ${glsl} ${RIPPLE}
      float high(vec2 p){ return 370.+408.*textureLod(tHigh,(p-uBox.xy)*uBox.zw,0.).r; }
      /* follows a mirrored ray over the land: xyz the place it meets, w 1 if it meets any */
      vec4 meet(vec3 o,vec3 r){ float f=max(length(r.xz),.05), up=r.y/f; if(up>4.) return vec4(0.); vec2 d=r.xz/f; float t=8.,a=0.,b=0.; for(int i=0;i<24;i++){ if(high(o.xz+d*t)>o.y+.8+up*t){ b=t; break; } a=t; t+=6.+t*.17; } if(b==0.) return vec4(0.); for(int i=0;i<4;i++){ t=(a+b)*.5; if(high(o.xz+d*t)>o.y+.8+up*t) b=t; else a=t; } /* how far the ray stays under the land behind the place it meets: the ridge fades instead of ending in steps */ float e=6.+b*.06, over=0.; for(int i=1;i<5;i++){ t=b+e*float(i*i)*.4; over=max(over,high(o.xz+d*t)-(o.y+up*t)); } return vec4(o.x+d.x*b,0.,o.z+d.y*b,smoothstep(0.,1.+b*.005,over)); }
      vec4 land(vec3 mr){ vec4 hit=meet(vW,mr); if(hit.w<.01) return vec4(0.); vec3 lc=texture2D(tLook,(hit.xz-uBox.xy)*uBox.zw).rgb*vec3(.50,.45,.33); vec3 hn=normalize(vec3(high(hit.xz-vec2(9.,0.))-high(hit.xz+vec2(9.,0.)),18.,high(hit.xz-vec2(0.,9.))-high(hit.xz+vec2(0.,9.)))); lc*=1.-.35*smoothstep(.75,.5,hn.y);
        return vec4(lc*(uSun*.31831*(.12+.88*max(dot(hn,uLight),0.))+textureLod(tEnv,vec3(0.,1.,0.),12.).rgb*uSky),hit.w); }
      float dep(vec2 p){ return textureLod(tDep,p,0.).r; } /* metres before the lens */ float far(float z){ return uLens.x/max(uLens.y-z,1e-9); }
      /* Follows the ray through the last picture, with steps that grow. On the picture its depth changes evenly from end to end. w: 1 found, 0 open sky, less than 0: the picture does not know */
      vec4 seen(vec3 A,vec4 a,vec3 mr){
        vec4 d=uWas*vec4(mr,0.); float T=d.w<0.?min(2e4,(a.w-.25)/-d.w):2e4; if(T<=0.) return vec4(-1.); vec4 b=a+d*T; vec3 D=b.xyz/b.w*.5+.5-A;
        vec2 lim=(step(0.,D.xy)-A.xy)/(D.xy+vec2(equal(D.xy,vec2(0.)))*1e-6); float k=min(lim.x,lim.y); bool leaves=k<1.; D*=min(k,1.)*.999;
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s0=0., w0=a.w; bool lost=leaves;
        for(int i=0;i<STEPS;i++){ float s=i==STEPS-1?1.:pow((float(i)+.3+.7*j)/float(STEPS),1.6); vec3 p=A+D*s; float z=dep(p.xy);
          if(p.z>z){ float ws=far(z), w1=far(p.z), tol=.25+.015*ws+abs(w1-w0)*.07;
            if(ws>min(w0,w1)-tol){ float lo=s0, hi=s; for(int n=0;n<5;n++){ float m=(lo+hi)*.5; vec3 u=A+D*m; if(u.z>dep(u.xy)) hi=m; else lo=m; } p=A+D*hi; z=dep(p.xy); if(far(p.z)-far(z)<tol){ vec2 rim=min(p.xy,1.-p.xy); return vec4(textureLod(tWas,p.xy,0.).rgb,smoothstep(0.,.05,rim.x)*smoothstep(0.,.07,rim.y)); } }
            lost=true; } else lost=leaves; /* only what hides the end of the way counts */
          s0=s; w0=far(p.z); }
        if(lost) return vec4(-1.); vec3 e=A+D; return dep(e.xy)<1.?vec4(textureLod(tWas,e.xy,0.).rgb,1.):vec4(0.); }
      void main(){
        float wd=length(cameraPosition-vW); if(wd>1900.) discard; vec4 a=uWas*vec4(vW,1.); vec3 A=a.xyz/a.w*.5+.5; bool in_=uSeen>.5&&a.w>.3&&min(min(A.x,A.y),min(1.-A.x,1.-A.y))>0.;
        if(in_){ /* hidden by something in front of it */ vec2 e=4./uSize; if(far(max(max(dep(A.xy+e),dep(A.xy-e)),max(dep(A.xy+vec2(e.x,-e.y)),dep(A.xy+vec2(-e.x,e.y)))))<a.w*.97-.5) discard; }
        float lfar=smoothstep(25.,220.,wd), q=texture2D(tDeep,(vW.xz-uBox.xy)*uBox.zw).r; vec3 look=(cameraPosition-vW)/wd, mr=flip(look,lean(ripple(vW.xz,lfar,gusts(vW.xz),q*q*uMost,0.),look),lfar);
        vec4 c=in_?seen(A,a,mr):vec4(-1.); if(c.w!=0.&&c.w<1.){ vec4 l=land(mr); l.rgb*=l.w; c=mix(l,vec4(c.rgb,1.),max(c.w,0.)); } gl_FragColor=vec4(min(c.rgb,vec3(200.)),.5+.5*c.w); }`,
    });
    g.engine.first.push(() => this.draw());
    g.engine.drawn.push(() => {
      const c = this.g.camera;
      this.was.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      this.seen.value = this.on ? 1 : 0;
      const t = this.g.engine.target;
      Object.assign(this.last, { of: t, w: t.width, h: t.height });
      const e = c.projectionMatrix.elements;
      /* depth 0..1 = lens.y - lens.x / metres */ this.lens.value.set(-e[14] / 2, (1 - e[10]) / 2);
    });
  }
  /** One lake, already in its place. */
  add(m: THREE.Mesh) {
    const o = new THREE.Mesh(m.geometry, this.mat);
    o.matrixAutoUpdate = false;
    o.matrixWorld = m.matrixWorld;
    this.scene.add(o);
  }
  private draw() {
    const { g, to } = this,
      E = g.engine,
      R = E.renderer,
      from = E.target,
      env = g.scene.environment;
    E.lakes = g.world.atLakes ? this.scene : null;
    if (!E.lakes || !env || this.ice.value > 0.99) return;
    const best = E.level === 'ultra',
      k = best ? 1 : 2,
      n = best ? 44 : 28,
      w = Math.ceil(from.width / k),
      h = Math.ceil(from.height / k),
      gone = this.last.of !== from || this.last.w !== from.width || this.last.h !== from.height;
    if (gone && to[1].width > 1)
      return void this.out.uMir.value.set(to[1].width / from.width, to[1].height / from.height); /* for one picture the mirror stays as it was */
    if (gone) this.seen.value = 0;
    if (to[0].width !== w || to[0].height !== h) for (const t of to) t.setSize(w, h);
    if (this.mat.defines.STEPS !== n) {
      this.mat.defines.STEPS = n;
      this.mat.needsUpdate = true;
    }
    this.out.uMir.value.set(w / from.width, h / from.height);
    this.size.value.set(from.width, from.height);
    this.tex.tWas.value = gone ? null : from.texture;
    this.tex.tDep.value = gone ? null : from.depthTexture;
    const l = E.csm.lights[0];
    this.sun.value.copy(l.color).multiplyScalar(l.intensity);
    this.sky.value = g.scene.environmentIntensity * E.uniforms.gSkyK.value;
    this.env.value = env;
    const old = R.getRenderTarget(),
      alpha = R.getClearAlpha();
    R.getClearColor(WAS);
    R.setClearColor(0, 0);
    R.setRenderTarget(to[0]);
    R.clear(true, false, false);
    R.render(this.scene, g.camera);
    R.setRenderTarget(to[1]);
    R.clear(true, false, false);
    R.render(this.soft, FLAT);
    R.setClearColor(WAS, alpha);
    R.setRenderTarget(old);
  }
}
