import * as THREE from 'three';
import type { Engine } from '../core/engine';
/** Single-scattering atmosphere for 2,500 m altitude. The same maths runs in GLSL (sky table) and JS (fog and light colours). */
const RP = 6371e3, RA = 6471e3, ALT = 2550, KR = [5.5e-6, 13e-6, 22.4e-6], KM = 7e-6, HR = 8e3, HM = 1.25e3, GM = 0.78, SUN = 20;
const GLSL = /* glsl */ `
float sph(vec3 o, vec3 d, float r){ float b=dot(o,d), c=dot(o,o)-r*r; float h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
vec3 scatter(vec3 d, vec3 s){
  vec3 o=vec3(0.,${RP + ALT}.,0.); d.y=max(d.y,-.02); d=normalize(d); float tm=sph(o,d,${RA}.); float ds=tm/20.; float dr=0.,dm=0.; vec3 R=vec3(0.),M=vec3(0.);
  float mu=dot(d,s); float pr=.0596831*(1.+mu*mu); float g=${GM}; float pm=.1193662*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(max(1.+g*g-2.*g*mu,1e-4),1.5));
  for(int i=0;i<20;i++){ vec3 p=o+d*ds*(float(i)+.5); float h=length(p)-${RP}.; float a=exp(-h/${HR}.)*ds, b=exp(-h/${HM}.)*ds; dr+=a; dm+=b;
    float js=sph(p,s,${RA}.)/8.; float jr=0.,jm=0.; for(int j=0;j<8;j++){ vec3 q=p+s*js*(float(j)+.5); float hh=length(q)-${RP}.; if(hh<0.){jr=1e9;break;} jr+=exp(-hh/${HR}.)*js; jm+=exp(-hh/${HM}.)*js; }
    vec3 at=exp(-(${KM}*1.1*(dm+jm)+vec3(${KR.map((k) => k.toExponential()).join(',')})*(dr+jr))); R+=a*at; M+=b*at; }
  return ${SUN}.*(pr*vec3(${KR.map((k) => k.toExponential()).join(',')})*R + pm*${KM}*M);
}`;
function trans(sy: number) { // sunlight colour after the atmosphere, for elevation sine sy
  const o = RP + ALT, b = o * sy, L = -b + Math.sqrt(b * b - o * o + RA * RA), n = 40, ds = L / n; let r = 0, m = 0;
  for (let i = 0; i < n; i++) { const t = ds * (i + 0.5); const h = Math.sqrt(o * o + t * t + 2 * o * t * sy) - RP; if (h < 0) return [0, 0, 0]; r += Math.exp(-h / HR) * ds; m += Math.exp(-h / HM) * ds; }
  return KR.map((k) => Math.exp(-(k * r + KM * 1.1 * m)));
}
const LUT_W = 192, LUT_H = 96;
export class Sky {
  /** Hours, 0..24. */
  time = 16.2; /** in-game minutes per real second */ rate = 0.5; frozen = false;
  sunDir = new THREE.Vector3(); lightDir = new THREE.Vector3(); sunColor = new THREE.Color(); /** 0 day .. 1 night */ night = 0;
  private lut: THREE.WebGLRenderTarget; private lutScene = new THREE.Scene(); private lutCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private lutMat: THREE.ShaderMaterial;
  dome: THREE.Mesh; mat: THREE.ShaderMaterial; private envScene = new THREE.Scene(); private envMat: THREE.ShaderMaterial; private pmrem: THREE.PMREMGenerator; private env: THREE.WebGLRenderTarget | null = null; private last = -99; private px = new Float32Array(4);
  cloud = 0.36;
  constructor(private e: Engine) {
    this.lut = new THREE.WebGLRenderTarget(LUT_W, LUT_H, { type: THREE.FloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, depthBuffer: false });
    this.lutMat = new THREE.ShaderMaterial({ uniforms: { s: { value: this.sunDir } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 v; uniform vec3 s; ${GLSL} void main(){ float t=v.y*2.-1.; float y=sign(t)*t*t; float a=(v.x-.5)*6.2831853; float r=sqrt(max(0.,1.-y*y)); gl_FragColor=vec4(scatter(vec3(cos(a)*r,y,sin(a)*r),s),1.); }` });
    this.lutScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lutMat));
    const mk = (env: boolean) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: !env, fog: false, toneMapped: false,
      uniforms: { tLut: { value: this.lut.texture }, sun: { value: this.sunDir }, moon: { value: new THREE.Vector3() }, sunCol: { value: this.sunColor }, time: e.uniforms.gTime, night: { value: 0 }, cloud: { value: 0.36 }, ground: { value: new THREE.Color() } },
      vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=${env ? 'p' : 'p.xyww'}; }`,
      fragmentShader: /* glsl */ `varying vec3 d; uniform sampler2D tLut; uniform vec3 sun,moon,sunCol,ground; uniform float time,night,cloud;
      float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
      void main(){ vec3 r=normalize(d); float a=atan(r.z,r.x)/6.2831853+.5; vec3 c=texture2D(tLut,vec2(a,.5+.5*sign(r.y)*sqrt(abs(r.y)))).rgb;
        c+=vec3(.0075,.0115,.022)*night*(1.+.6*(1.-abs(r.y)));
        if(r.y>0.){
          vec3 sq=r*230., sg=floor(sq), sf=fract(sq)-.5; float st=h2(sg.xy+sg.z*17.3); sf-=(vec3(h2(sg.yz+3.1),h2(sg.zx+5.7),h2(sg.xy+7.9))-.5)*.5; float tw=.75+.25*sin(time*2.+st*900.); float mag=fract(st*571.); c+=step(.982,st)*exp(-dot(sf,sf)*34.)*(.25+2.2*mag*mag*mag)*tw*night*mix(vec3(1.,.86,.7),vec3(.72,.84,1.),fract(st*133.))*smoothstep(0.,.2,r.y);
          float mw=fbm(r.xz*3.+r.y); c+=vec3(.012,.013,.02)*night*smoothstep(.45,.8,mw)*smoothstep(.55,.0,abs(dot(r,normalize(vec3(.5,.25,-.8)))));
          vec2 p=r.xz/(r.y+.09); float big=fbm(p*.55+time*.0016); float den=smoothstep(1.-cloud-.06,1.-cloud+.2,big*.84+.3*fbm(p*2.6-time*.003)+.06*fbm(p*9.)); float lit=smoothstep(1.-cloud-.2,1.-cloud+.35,fbm((p+sun.xz*.12)*.55+time*.0016)*.9+.13);
          float cir=smoothstep(.5,.95,fbm(p*vec2(.35,1.5)+7.+time*.0008))*.22; float mu=max(dot(r,sun),0.); float k=max(den*.95,cir)*smoothstep(.015,.17,r.y);
          vec3 amb=texture2D(tLut,vec2(a,.93)).rgb*1.15+vec3(.004,.006,.012)*night; float shd=clamp(lit*.75+den*.45-.15,0.,1.); vec3 cl=amb*1.05+sunCol*(mix(1.35,.3,shd)+.9*pow(mu,10.)*(1.-den*.7)); c=mix(c,cl,k);
          ${env ? '' : 'float sm=max(dot(r,sun),0.); float sd=smoothstep(.99993,.99998,sm); c+=sunCol*(40.*sd+5.*pow(sm,5000.)+.9*pow(sm,350.)+.16*pow(sm,30.))*(1.-k*.85); float md=dot(r,moon); c+=vec3(.8,.86,1.)*(smoothstep(.99994,.99997,md)*1.3+pow(max(md,0.),900.)*.05)*night*(1.-k);'}
        } ${env ? 'else c=mix(c,ground,smoothstep(0.,-.06,r.y)); c=mix(c,dot(c,vec3(.2126,.7152,.0722))*vec3(1.13,.98,.86),.5*(1.-.6*night));' : ''}
        gl_FragColor=vec4(max(c,0.),1.); }` });
    this.mat = mk(false); this.envMat = mk(true);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -1000; this.dome.castShadow = this.dome.receiveShadow = false; e.scene.add(this.dome);
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), this.envMat)); this.pmrem = new THREE.PMREMGenerator(e.renderer);
    this.apply(true);
  }
  set(hours: number) { this.time = ((hours % 24) + 24) % 24; this.apply(true); }
  update(dt: number) { if (!this.frozen) this.time = (this.time + (dt * this.rate) / 60) % 24; this.apply(false); }
  private apply(force: boolean) {
    const ha = ((this.time - 12.3) / 24) * Math.PI * 2, dec = 0.36, lat = 0.6077;
    const sy = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha), east = -Math.cos(dec) * Math.sin(ha), north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(ha);
    this.sunDir.set(east, sy, -north).normalize(); if (!force && Math.abs(this.time - this.last) < 0.035) return; this.last = this.time;
    const E = this.e; const el = this.sunDir.y; this.night = THREE.MathUtils.smoothstep(-el, 0.02, 0.2);
    const tr = trans(Math.max(el, -0.005)); const fade = THREE.MathUtils.smoothstep(el, -0.03, 0.035); this.sunColor.setRGB(tr[0] * fade, tr[1] * fade, tr[2] * fade);
    const moon = this.mat.uniforms.moon.value.set(-0.45, 0.62, 0.55).normalize(); const useMoon = el < -0.03; this.lightDir.copy(useMoon ? moon : this.sunDir); if (!useMoon && this.lightDir.y < 0.045) { this.lightDir.y = 0.045; this.lightDir.normalize(); }
    const c = useMoon ? new THREE.Color(0.55, 0.68, 1) : this.sunColor.clone(); const I = useMoon ? 0.6 * THREE.MathUtils.smoothstep(-el, 0.03, 0.14) : 7.2; E.setSun(this.lightDir, c, I);
    const r = E.renderer, old = r.getRenderTarget(); r.setRenderTarget(this.lut); r.render(this.lutScene, this.lutCam);
    const read = (a: number, y: number) => { const u = (((a / (Math.PI * 2) + 0.5) % 1) + 1) % 1, v = 0.5 + 0.5 * Math.sign(y) * Math.sqrt(Math.abs(y)); r.readRenderTargetPixels(this.lut, Math.min(LUT_W - 1, (u * LUT_W) | 0), Math.min(LUT_H - 1, (v * LUT_H) | 0), 1, 1, this.px); return new THREE.Color(this.px[0], this.px[1], this.px[2]); };
    const sa = Math.atan2(this.sunDir.z, this.sunDir.x); const side = read(sa + 1.7, 0.06).lerp(read(sa + 3.1, 0.06), 0.5), to = read(sa, 0.07), up = read(sa + 2, 0.7); r.setRenderTarget(old);
    side.r += 0.004 * this.night; side.g += 0.006 * this.night; side.b += 0.012 * this.night;
    (E.scene.fog as THREE.FogExp2).color.copy(side); E.uniforms.gFogSun.value.copy(to).sub(side).multiplyScalar(0.75); E.uniforms.gSunDir.value.copy(this.sunDir); E.uniforms.gNight.value = this.night; const dusk = THREE.MathUtils.smoothstep(0.1 - el, 0, 0.13) * (1 - 0.6 * this.night); E.scene.environmentIntensity = 1 + 1.2 * dusk; E.exposure = 1 + 0.3 * dusk;
    for (const m of [this.mat, this.envMat]) { m.uniforms.night.value = this.night; m.uniforms.cloud.value = this.cloud; }
    this.envMat.uniforms.ground.value.setRGB(0.4, 0.31, 0.22).multiply(c.clone().multiplyScalar((I * Math.max(this.lightDir.y, 0.05)) / Math.PI).add(up.multiplyScalar(1.4)));
    this.env?.dispose(); this.env = this.pmrem.fromScene(this.envScene, 0, 0.1, 100); E.scene.environment = this.env.texture;
  }
}
