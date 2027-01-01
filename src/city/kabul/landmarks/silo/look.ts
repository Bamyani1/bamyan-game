/** What the silo is made of, drawn by one shader without pictures: painted walls in courses, white piers, glass, stone, sheet roofs. Dirt comes from the city's wear. */
import * as THREE from 'three';
import { noise } from '../../../../core/noise';
import { BAY, DEEP, H, OUT, PIER, WIDE } from './plan';
import { COAT, GLASS, SHEET, STONE, WHITE, YELLOW } from './shape';
const rgb = (c: number) => `vec3(${new THREE.Color(c).toArray().map((x) => x.toFixed(4))})`;
/** Along the row the eye meets fronts of piers, their sides and the wall between. Where a pixel spans more than a pier (from far, or seen flat along the wall) they would flicker into rings, so there each takes the mean colour and the mean slope of all three. */
const MEAN = /* glsl */ `vec3 mE=normalize(vEye); float mL=dot(vEye.xz,vEye.xz)/max(abs(vEye.x),.01), mT=max(length(dFdx(mE)),length(dFdy(mE)))*mL; /* metres of wall along one pixel */
      bool mRow=vP.z<${(-DEEP - PIER).toFixed(2)}&&vP.y<${(H.eaves - 0.1).toFixed(2)}&&abs(vP.y-${H.gallery.toFixed(2)})>.2&&(vP.x<.02||abs(vP.x-${(WIDE + 0.19).toFixed(2)})<.21)&&mk!=${GLASS};
      if(mRow){ float d=min(${OUT.toFixed(2)}*abs(vEye.z)/max(abs(vEye.x),.01),${(BAY - 0.76).toFixed(2)}); gMean=vec3(${BAY.toFixed(2)}-d,d,smoothstep(.5,1.4,mT)); sc=mix(sc,mix(${rgb(YELLOW.c)},${rgb(WHITE.c)},(.76+d)/${BAY.toFixed(2)}),gMean.z); }`;
export function look() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, name: 'silo', userData: { snow: true } });
  m.customProgramCacheKey = () => 'silo';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aC; varying vec4 vC; varying vec3 vP,vNo,vEye,vAx,vAz;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=vec4(aC.rgb*aC.rgb*(aC.rgb*.305+.682)+aC.rgb*.0125,aC.w*255.); vP=position; vNo=normal; vEye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-position; vAx=normalMatrix[0]; vAz=normalMatrix[2];');
    const put = (a: string, b: string) => {
      if (!s.fragmentShader.includes(a)) console.error('silo: missing', a);
      s.fragmentShader = s.fragmentShader.replace(a, () => b);
    };
    put('#include <common>', `#include <common>\nvarying vec4 vC; varying vec3 vP,vNo,vEye,vAx,vAz; float gRo=.9; vec3 gMean=vec3(0.); ${noise('sn')} float sh(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); }`);
    put(
      '#include <map_fragment>',
      /* glsl */ `int mk=int(vC.w/16.+.001); float mo=(vC.w-float(mk)*16.)/15.; vec3 an=abs(vNo), sc=vC.rgb; ${MEAN}
      vec2 sp=an.y>.7?vP.xz:an.x>an.z?vP.zy:vP.xy;
      /* metres of wall under one pixel: what is finer fades into its mean */ vec2 mw=max(abs(dFdx(sp)),abs(dFdy(sp))); float pm=max(mw.x,mw.y);
      float big=mix(sn(sp*.31+7.),.5,smoothstep(1.,3.,pm)), mid=mix(sn(sp*2.3),.5,smoothstep(.12,.4,pm)), fin=mix(sn(sp*19.),.5,smoothstep(.015,.05,pm));
      if(mk==${GLASS}){ vec2 w=floor(sp*vec2(.9,.45)); sc*=.55+1.3*sh(w); gRo=.3; gWearK.w=1.; }
      else if(mk==${STONE}){ vec2 q=sp/vec2(.74,.37); float r=floor(q.y); q.x+=sh(vec2(r,3.))*3.; vec2 f=(.5-abs(fract(q)-.5))*vec2(.74,.37); sc*=(.74+.4*sh(vec2(floor(q.x),r)))*mix(mix(.6,1.,smoothstep(.006,.03,min(f.x,f.y))),.93,smoothstep(.02,.1,pm))*(.9+.2*mid); }
      else if(mk==${SHEET}){ float f=.5-abs(fract(vP.z/1.05)-.5); sc*=(.93+.1*big+.06*mid)*mix(mix(.72,1.,smoothstep(.01,.05,f)),.97,smoothstep(.04,.25,pm)); gRo=.55; }
      else { sc*=.9+.12*big+.06*mid+.05*fin; if(mk==${COAT}){ float c=vP.y/.45, f=.5-abs(fract(c)-.5); sc*=mix(mix(.86,1.,smoothstep(.0,.05,f)),.985,smoothstep(.03,.14,pm))*(.97+.06*sh(vec2(floor(c),floor((vP.x+vP.z)/3.4)))); } }
      diffuseColor.rgb*=sc*mix(.35,1.,mo);`,
    );
    put('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(gMean.z>0.) normal=normalize(mix(normal,normalize(vAx*gMean.x*sign(vEye.x)+vAz*gMean.y*sign(vEye.z)),gMean.z));');
    put('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;');
  };
  return m;
}
