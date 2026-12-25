/** One material for all of the shrine: the sheet of tile pictures, the plain colours, and which distances it is seen from. */
import * as THREE from 'three';
import { MID } from './plan'; import { CELL, IN, PAD, PAT, PLAIN, SIDE, SIZE } from './tiles';
export interface Range { lo: { value: number }; hi: { value: number } }
export interface Shared { map: THREE.Texture; mean: { value: THREE.Vector3[] }; tiles: { value: number[] }; rough: { value: number[] } }
const N = 16 + PLAIN.length;
/** Roughness by name where it is not glazed. */
const ROUGH: Record<string, number> = { bricks: 0.3, door: 0.5, marble: 0.17, paint: 0.45, plaster: 0.8, dark: 0.9, brass: 0.3, iron: 0.5, concrete: 0.9, kerb: 0.75, water: 0.08, wood: 0.6, roof: 0.85, green: 0.3, blue: 0.3, pave: 0.8, grass: 0.95, hedge: 0.9, soil: 0.95 };
export function shared(image: ImageBitmap, mean: Float32Array): Shared {
  const map = new THREE.Texture(image as unknown as HTMLImageElement); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 8; map.needsUpdate = true;
  const names = [...Object.keys(PAT), ...PLAIN.map((p) => p[0])]; return { map, mean: { value: Array.from({ length: N }, (_, i) => new THREE.Vector3(mean[i * 3], mean[i * 3 + 1], mean[i * 3 + 2])) }, tiles: { value: Object.values(SIZE).map((s) => s[1]) }, rough: { value: names.map((n) => ROUGH[n] ?? 0.22) } };
}
const HEAD = /* glsl */ `varying vec4 vK; varying vec3 vSp; uniform float zLo,zHi; uniform vec3 uMean[${N}]; uniform float uTiles[16], uRough[${N}]; float sH(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float sV(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sH(i),sH(i+vec2(1,0)),f.x),mix(sH(i+vec2(0,1)),sH(i+vec2(1,1)),f.x),f.y); } vec2 sTilt; int sId; float sFar;`;
/** Polished marble mirrors the buildings: the mirrored ray meets a few plain bodies in their place. 1 where it does, soft at the edges, softer with the way. */
const MIRROR = /* glsl */ `uniform vec3 uMid; float sBox(vec3 o,vec3 d,vec3 a,vec3 b){ vec3 i=1./d, p=(a-o)*i, q=(b-o)*i, l=min(p,q), h=max(p,q); float n=max(max(l.x,l.y),l.z), f=min(min(h.x,h.y),h.z); return f<0.?0.:smoothstep(-.02,.05,(f-max(n,0.))/max(n,2.)); } float sBall(vec3 o,vec3 d,vec3 c,float r){ vec3 q=c-o; float t=dot(q,d); return t<0.?0.:smoothstep(1.03,.97,length(q-d*t)/r); }
  float mirrored(vec3 p,vec3 d){ p-=uMid; p=vec3(.98095*p.x-.19423*p.z,p.y,.19423*p.x+.98095*p.z); d=vec3(.98095*d.x-.19423*d.z,d.y,.19423*d.x+.98095*d.z); d+=vec3(1e-5); float m=sBox(p,d,vec3(-12.7,0.,-28.6),vec3(12.6,12.,28.8)); m=max(m,sBox(p,d,vec3(-7.1,0.,26.),vec3(6.7,16.4,29.3))); m=max(m,sBox(p,d,vec3(-19.,0.,-1.),vec3(-12.,5.,29.))); m=max(m,sBox(p,d,vec3(-17.4,0.,-13.6),vec3(-12.,14.,-1.))); m=max(m,sBox(p,d,vec3(12.,0.,-13.),vec3(22.,7.8,1.3))); m=max(m,sBall(p,d,vec3(-1.9,15.,14.1),5.)); m=max(m,sBall(p,d,vec3(-1.8,16.6,-6.),6.));
    m=max(m,sBox(p,d,vec3(-12.7,0.,46.6),vec3(10.1,9.8,61.))); m=max(m,sBox(p,d,vec3(-22.,0.,-66.),vec3(22.,11.8,-56.))); m=max(m,sBox(p,d,vec3(-19.8,0.,-60.),vec3(-15.,26.,-56.))); m=max(m,sBox(p,d,vec3(15.,0.,-60.),vec3(19.8,26.,-56.))); return max(m,sBox(p,d,vec3(62.4,0.,-25.6),vec3(67.4,9.6,-7.3))); }`;
const PAINT = /* glsl */ `float zd0=length(cameraPosition-vSp); { float zd=zd0, zn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(zd<zLo*(.88+.12*zn)||zd>=zHi*(.88+.12*zn)) discard; }
  sId=int(vK.x*255.+.5); vec2 sp=vMapUv, sx=dFdx(sp), sy=dFdy(sp); float fw=max(length(sx),length(sy)); sFar=smoothstep(.07,.2,fw); vec3 sc=uMean[sId]; sTilt=vec2(0.);
  if(sId<16){ if(sFar<1.){ float g=min(1.,.083/max(fw,1e-6))*${(IN / (CELL * SIDE)).toFixed(6)}; vec2 at=(vec2(float(sId%${SIDE}),float(sId/${SIDE}))+(fract(sp)*${IN}.+${PAD}.)/${CELL}.)/${SIDE}.; sc=mix(textureGrad(map,at,sx*g,sy*g).rgb,sc,sFar); }
    vec2 q=sp*uTiles[sId], c=floor(q); float r=sH(c+float(sId)*17.), n=1.-smoothstep(.15,.5,fw*uTiles[sId]); sc*=1.+(r-.5)*.16*n; sTilt=(vec2(sH(c+3.7),sH(c+9.1))-.5)*.05*n; }
  if(sId!=14&&sId!=12&&sId<24){ /* sun, dust and age on the glaze */ float l=dot(sc,vec3(.25,.6,.15)); sc=mix(vec3(l),sc,.84)*vec3(.8,.78,.7); }
  if(sId>=28){ /* winter grass, leaves, earth */ float n1=sV(vSp.xz*3.1+vSp.y*2.), n2=sV(vSp.xz*17.+vSp.y*11.), n3=sV(vSp.xz*61.+vSp.y*37.), f=1.-smoothstep(20.,70.,zd0); sc=mix(sc,vec3(.23,.19,.105),(sId==28?.62:.2)*smoothstep(.3,.8,n1*.6+sV(vSp.xz*.4)*.5)); sc*=mix(1.,.45+.55*n2+.55*n3,f); }
  sc*=.9+.2*sV(vSp.xz*.45+vSp.y*.31)*(.6+.8*sV(vSp.xz*1.7-vSp.y*2.3)); diffuseColor.rgb=sc;`;
export function tileMaterial(s: Shared, r: Range): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: s.map, roughness: 1, metalness: 0 }); m.name = 'shrine'; m.userData.snow = true;
  m.onBeforeCompile = (c) => {
    Object.assign(c.uniforms, { zLo: r.lo, zHi: r.hi, uMean: s.mean, uTiles: s.tiles, uRough: s.rough, uMid: { value: new THREE.Vector3(MID.x, MID.y, MID.z) } }); const put = (k: 'vertexShader' | 'fragmentShader', a: string, b: string) => { if (!c[k].includes(a)) console.error('shrine shader: missing', a); c[k] = c[k].replace(a, () => b); };
    put('vertexShader', '#include <common>', '#include <common>\nattribute vec4 k; varying vec4 vK; varying vec3 vSp;'); put('vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\n vK=k; vSp=(modelMatrix*vec4(position,1.)).xyz;');
    put('fragmentShader', '#include <common>', '#include <common>\n' + HEAD + MIRROR); put('fragmentShader', '#include <map_fragment>', PAINT);
    put('fragmentShader', '#include <roughnessmap_fragment>', 'float roughnessFactor=mix(uRough[sId],max(uRough[sId],.34),sFar);'); put('fragmentShader', '#include <metalnessmap_fragment>', `float metalnessFactor=sId==${16 + PLAIN.findIndex((p) => p[0] === 'brass')}?.9:0.;`);
    put('fragmentShader', '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+vec3(sTilt,0.));'); put('fragmentShader', '#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vK.y; reflectedLight.indirectSpecular*=vK.y*vK.y; reflectedLight.directDiffuse*=.35+.65*vK.y; if(sId==14&&vK.y>.99){ vec3 wn=inverseTransformDirection(normal,viewMatrix); if(wn.y>.9){ vec3 eye=normalize(vSp-cameraPosition); float F=(.04+.6*pow(1.-clamp(-dot(eye,wn),0.,1.),4.))*(.7+.3*sV(vSp.xz*.7)), h=mirrored(vSp,reflect(eye,wn)); vec3 L=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)/max(diffuseColor.rgb,vec3(.05)); reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,L*vec3(.15,.25,.23)*F,h); reflectedLight.directDiffuse*=1.-F*h; reflectedLight.indirectDiffuse*=1.-F*h; } }');
  };
  m.customProgramCacheKey = () => 'mazar-shrine'; return m;
}
