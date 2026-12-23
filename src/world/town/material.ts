/** One material for the whole town: texture arrays, per-vertex layer, tint, weathering and night glow. */
import * as THREE from 'three';
import type { Geo } from './mb';
import { L } from './mb';
export interface TownTex { col: THREE.DataArrayTexture; nor: THREE.DataArrayTexture; sign: THREE.Texture; mask: THREE.DataTexture }
export function arrayTex(d: Uint8Array, s: number, n: number, srgb: boolean) { const t = new THREE.DataArrayTexture(d as Uint8Array<ArrayBuffer>, s, s, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
const COLLAPSE = (lv: number) => (lv ? /* glsl */ `if(texelFetch(tMask,ivec2(aE.xy*255.+.5),0).r*255.>${(3 - lv - 0.5).toFixed(1)}) transformed=vec3(0.,-9000.,0.);` : '');
/** level 0 full, 1 medium, 2 far. The mask holds 2 where full detail is shown, 1 where medium is. */
export function townMaterial(t: TownTex, lv: number) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.name = 'town' + lv; m.customProgramCacheKey = () => 'town' + lv;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tCol: { value: t.col }, tNor: { value: t.nor }, tSign: { value: t.sign }, tMask: { value: t.mask } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aUv; attribute vec4 aC,aD; ${lv ? 'attribute vec4 aE; uniform sampler2D tMask;' : ''} varying vec2 vU; varying vec4 vC,vD; varying vec3 vWp;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvU=aUv; vC=aC; vD=aD*255.; vWp=position; ${COLLAPSE(lv)}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec2 vU; varying vec4 vC,vD; varying vec3 vWp; uniform mediump sampler2DArray tCol,tNor; uniform sampler2D tSign; uniform float gNight; vec4 tk,tn; float tL;
      float th(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float tns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+1.),f.x),f.y); }`)
      .replace('#include <map_fragment>', /* glsl */ `
      tL=floor(vD.x+.5); vec3 tint=pow(vC.rgb,vec3(2.2)); vec3 tcol;
      if(tL>99.){ tk=vec4(texture2D(tSign,vU).rgb,0.); tn=vec4(.5,.5,.6,1.); tcol=tk.rgb*max(tint.r,max(tint.g,tint.b)); }
      else { vec2 tu=vU; vec2 gx=dFdx(vU),gy=dFdy(vU);
        // sheets: shift every panel by whole ridges so rust never repeats side by side
        if(tL==${L.CORR}.){ float q=floor(vU.x)+vD.w*7.; tu+=vec2(floor(th(vec2(q,3.))*12.)/12.,th(vec2(q,9.))); }
        else if(tL==${L.SHUTTER}.){ float q=floor(vU.y)+vD.w*5.; tu+=vec2(th(vec2(q,5.)),floor(th(vec2(q,2.))*16.)/16.); }
        tk=textureGrad(tCol,vec3(tu,tL),gx,gy); tn=textureGrad(tNor,vec3(tu,tL),gx,gy);
        if(tL==${L.SHUTTER}.){ // rust taken across the slats at another scale, so it does not repeat with them
          float ru=1.-texture(tCol,vec3(vU.yx*.41+vec2(vD.w*.37,vD.w*.11),tL)).a; ru*=smoothstep(.4,.75,tns(vec2(dot(vWp.xz,vec2(.31,.27)),vWp.y*.35)+vD.w)); tk=vec4(mix(vec3(.6),vec3(.2,.08,.035),ru),1.-ru); }
        if(tL==${L.CORR}.){ float big=tns(vec2(dot(vWp.xz,vec2(.31,.27)),vWp.y*.35)+vD.w); float keep=smoothstep(.45,.8,big); float ru=1.-tk.a; vec3 clean=vec3(.56)*mix(1.,.8,ru); tk=vec4(mix(clean,tk.rgb,max(keep,1.-smoothstep(.0,.25,ru))),1.-ru*keep); }
        tcol=tk.rgb*mix(vec3(max(tint.r,max(tint.g,tint.b))),tint,tk.a); }
      float along=dot(vWp.xz,vec2(.7,.71)); float mac=tns(vec2(along*.45,vWp.y*.6)+vWp.xz*.13); 
      if(vD.y<251.){ float hb=vD.y/40.; float nz=tns(vec2(along*1.7,vWp.y*2.)); float spl=smoothstep(.95,.05,hb+(nz-.5)*.7); vec3 dirt=vec3(.30,.225,.145); tcol=mix(tcol,tcol*.55+dirt*.32,spl*.75); tcol*=.84+.3*mac; }
      if(vD.z<251.){ float ht=vD.z/40.; float st=tns(vec2(along*5.,vWp.y*.25+7.))*tns(vec2(along*1.3,3.)); float run=smoothstep(.22,.62,st)*smoothstep(2.3,.0,ht); tcol*=1.-.42*run; tcol*=mix(.86,1.,smoothstep(0.,.35,ht)); }
      diffuseColor.rgb*=tcol;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(tn.z,.06,1.);').replace('#include <metalnessmap_fragment>', `float metalnessFactor=(tL==${L.METAL}.||tL==${L.CORR}.)?.35*tk.a*smoothstep(.75,.35,tn.z):0.;`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `if(tL<99.){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vU),s1=dFdy(vU); vec3 q1p=cross(q1,normal),q0p=cross(normal,q0); vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y; float dt=max(dot(T,T),dot(B,B)); float sc=dt==0.?0.:inversesqrt(dt); vec2 nn=(tn.xy*2.-1.)*1.15; float nzz=sqrt(max(.15,1.-dot(nn,nn))); normal=normalize(T*(nn.x*sc)+B*(nn.y*sc)+normal*nzz); }`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `{ float g=vC.a; vec3 warm=vec3(1.,.72,.44); float nt=smoothstep(.05,.7,gNight);
        if(tL==${L.WINWOOD}.||tL==${L.WINALU}.){ float gl=1.-tk.a; float cur=.55+.45*tns(vU*vec2(5.,2.)+g*40.); totalEmissiveRadiance+=mix(vec3(1.,.55,.22),vec3(.95,.78,.5),step(.82,g))*gl*g*nt*cur*.6; }
        else if(tL==${L.EMIT}.) totalEmissiveRadiance+=pow(vC.rgb,vec3(2.2))*mix(vec3(1.),vec3(1.,.74,.44),step(.95,g))*g*(.12+5.5*nt);
        else totalEmissiveRadiance+=diffuseColor.rgb*g*(warm*nt*1.15+vec3(.8,.75,.66)*(1.-nt)*1.5*step(.58,g)); }`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=tn.w; reflectedLight.indirectSpecular*=tn.w;');
  }; return m;
}
export function townDepth(t: TownTex, lv: number) { const m = new THREE.MeshDepthMaterial(); m.customProgramCacheKey = () => 'towndepth' + lv; m.onBeforeCompile = (s) => { s.uniforms.tMask = { value: t.mask }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aE; uniform sampler2D tMask;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${COLLAPSE(lv)}`); }; return m; }
export function toGeometry(g: Geo, cell: boolean) { const b = new THREE.BufferGeometry(); const A = (a: Float32Array | Int8Array | Uint8Array, n: number, norm = false) => { const q = new THREE.BufferAttribute(a, n, norm); q.onUpload(function (this: { array: unknown }) { this.array = null; } as never); return q; }; b.setAttribute('position', A(g.p, 3)); b.setAttribute('normal', A(g.n, 4, true)); b.setAttribute('aUv', A(g.uv, 2)); b.setAttribute('aC', A(g.c, 4, true)); b.setAttribute('aD', A(g.d, 4, true)); if (cell) b.setAttribute('aE', A(g.e, 4, true)); const ix = g.p.length / 3 < 65536 ? new Uint16Array(g.i) : g.i; b.setIndex(new THREE.BufferAttribute(ix, 1)); b.boundingBox = new THREE.Box3(new THREE.Vector3(g.box[0], g.box[1], g.box[2]), new THREE.Vector3(g.box[3], g.box[4], g.box[5])); b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere()); return b; }
/** Sagging wires drawn as ribbons that never get thinner than a pixel. seg: x0,y0,z0,x1,y1,z1,drop */
export function wireMesh(seg: number[], N = 8) {
  const n = seg.length / 7, p = new Float32Array(n * (N + 1) * 6), d = new Float32Array(n * (N + 1) * 6), s = new Float32Array(n * (N + 1) * 2), ix: number[] = []; let o = 0; const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate();
  for (let i = 0; i < n; i++) { const q = i * 7, dx = seg[q + 3] - seg[q], dy = seg[q + 4] - seg[q + 1], dz = seg[q + 5] - seg[q + 2], drop = seg[q + 6]; for (let k = 0; k <= N; k++) { const t = k / N, x = seg[q] + dx * t, y = seg[q + 1] + dy * t - 4 * drop * t * (1 - t), z = seg[q + 2] + dz * t, ty = dy - 4 * drop * (1 - 2 * t); for (const e of [-1, 1]) { p.set([x, y, z], o * 3); d.set([dx, ty, dz], o * 3); s[o] = e; o++; } lo.min(_v.set(x, y, z)); hi.max(_v); if (k < N) { const a = o - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aT', new THREE.BufferAttribute(d, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1)); g.setIndex(ix); g.boundingBox = new THREE.Box3(lo, hi); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g;
}
const _v = new THREE.Vector3();
export function wireMaterial() { const m = new THREE.MeshBasicMaterial({ color: 0x0c0b0b, transparent: true, side: THREE.DoubleSide, depthWrite: false }); m.customProgramCacheKey = () => 'townwire'; m.onBeforeCompile = (s) => { s.uniforms.uPx = m.userData.px = { value: 0.001 }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aT; attribute float aS; uniform float uPx; varying float vA;').replace('#include <project_vertex>', 'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.); vec3 tv=mat3(modelViewMatrix)*aT; vec3 sd=normalize(cross(tv,mvPosition.xyz)); float px=-mvPosition.z*uPx; float hw=max(.011,px*.55); vA=min(1.,.011/hw)*(1.-smoothstep(260.,420.,-mvPosition.z)); mvPosition.xyz+=sd*aS*hw; gl_Position=projectionMatrix*mvPosition;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <color_fragment>', 'diffuseColor.a*=vA;'); }; return m; }
/** Far window lights: one point each. */
export function nightPoints(a: Float32Array) { const n = a.length / 4, p = new Float32Array(n * 3), w = new Float32Array(n); for (let i = 0; i < n; i++) { p.set(a.subarray(i * 4, i * 4 + 3), i * 3); w[i] = a[i * 4 + 3]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aW', new THREE.BufferAttribute(w, 1)); const m = new THREE.PointsMaterial({ color: 0xffa050, size: 1, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); m.customProgramCacheKey = () => 'townnight'; m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aW; varying float vN; uniform float gNight;').replace('gl_PointSize = size;', 'float dd=-mvPosition.z; gl_PointSize=clamp(1500./dd,1.6,7.)*(.7+aW*.6); vN=aW*smoothstep(.1,.8,gNight)*smoothstep(160.,420.,dd)*clamp(900./dd,.35,1.);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vN;').replace('#include <color_fragment>', 'float rr=length(gl_PointCoord-.5)*2.; diffuseColor.rgb*=mix(vec3(1.,.75,.5),vec3(1.25,1.2,1.1),step(.9,vN)); diffuseColor.rgb*=2.4; diffuseColor.a*=vN*smoothstep(1.,.2,rr);'); }; const o = new THREE.Points(g, m); o.frustumCulled = false; return o; }
