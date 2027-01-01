/** The one material of the mosque: a stack of pictures, joints that catch the light, rain marks, light behind the windows at night. */
import * as THREE from 'three';
import { noise } from '../../../../core/noise';
import { ART } from './mesh';
/** How rough each picture is, in the order of ART. */
const ROUGH = [0.62, 0.3, 0.3, 0.32, 0.3, 0.3, 0.42, 0.42, 0.5, 0.85, 0.5, 0.3, 0.35];
/** What another building with pictures of its own changes: its name, how rough they are, which one is glass, which is lit at night (one or two each) and which is smooth. */
export interface Kit {
  name: string;
  rough: number[];
  glass: [number, number];
  smooth: number;
  /** wall and columns, up to 17 m from the middle, on a plinth 0.75 m high: splashes and dust above it, rain marks under the ledge at 5.3 m */ grime?: [number, number];
}
const KHISHTI: Kit = { name: 'khishti', rough: ROUGH, glass: [ART.WINDOW, ART.PANE], smooth: ART.DOME };
export function look(art: THREE.DataArrayTexture, { name, rough, glass, smooth, grime }: Kit = KHISHTI) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, name });
  m.userData.snow = true;
  m.shadowSide = THREE.DoubleSide;
  m.customProgramCacheKey = () => name;
  m.onBeforeCompile = (s) => {
    s.uniforms.tArt = { value: art };
    s.uniforms.uRough = { value: rough };
    s.uniforms.gNight ??= { value: 0 };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aK; attribute vec4 aT; varying vec2 vU, vK; varying vec3 vT, vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU=uv; vK=vec2(aK.x,aK.y/255.); vT=aT.rgb*aT.rgb; vAt=position;');
    const put = (a: string, b: string) => {
      if (!s.fragmentShader.includes(a)) console.error(name + ': missing', a);
      s.fragmentShader = s.fragmentShader.replace(a, () => b);
    };
    put(
      '#include <common>',
      /* glsl */ `#include <common>
      varying vec2 vU,vK; varying vec3 vT,vAt; uniform mediump sampler2DArray tArt; uniform float uRough[${rough.length}],gNight; ${noise('kn')}
      const vec3 LUM=vec3(.3,.6,.1); int kL; vec3 kC;`,
    );
    put(
      '#include <map_fragment>',
      /* glsl */ `kL=int(vK.x+.5); kC=texture(tArt,vec3(vU,float(kL))).rgb; diffuseColor.rgb=kC*vT; gWearK.w=kL==${glass[0]}||kL==${glass[1]}?1.:0.; /* glass takes only a film of the city's wear (core/wear.ts) */
      { vec2 kp=abs(normalize(cross(dFdx(vAt),dFdy(vAt))).y)>.6?vAt.xz:vec2(vAt.x+vAt.z,vAt.y);
        float big=kn(kp*.23), run=kn(vec2(kp.x*1.7,kp.y*.16)), fine=mix(kn(kp*5.),.5,smoothstep(30.,90.,length(vViewPosition)));
        float worn=kL==${smooth}?.5:1.; diffuseColor.rgb*=1.+worn*(.16*(big-.5)+.1*(fine-.5)-.16*smoothstep(.62,.9,run));
        ${grime === undefined ? '' : `if((kL==${grime[0]}||kL==${grime[1]})&&vAt.y>.74&&vAt.y<6.2&&length(vAt.xz)<17.){ float foot=1.-smoothstep(.1,1.5,vAt.y-.7-.9*(kn(kp*vec2(1.1,.4))-.35)), drip=smoothstep(.45,.8,kn(vec2(kp.x*3.1,kp.y*.22)))*smoothstep(3.2,5.2,vAt.y); diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.54,.42),clamp(.85*foot*(.55+.6*fine)+.4*drip,0.,.9)); gWearK.z=.4; /* its own grime: little of the city's wear on top */ }`} }`,
    );
    put('#include <roughnessmap_fragment>', `float roughnessFactor=uRough[kL]; if(kL==${glass[0]}||kL==${glass[1]}) roughnessFactor=mix(.12,.55,smoothstep(.1,.5,dot(kC,LUM)));`);
    put(
      '#include <normal_fragment_maps>',
      /* glsl */ `#include <normal_fragment_maps>
      { float far=length(vViewPosition); if(far<45.&&kL!=${smooth}){ const float e=1./512.; vec3 at=vec3(vU,float(kL)); vec2 ux=dFdx(vU), uy=dFdy(vU);
        float h=dot(kC,LUM); vec2 d=vec2(dot(textureGrad(tArt,at+vec3(e,0,0),ux,uy).rgb,LUM)-h,dot(textureGrad(tArt,at+vec3(0,e,0),ux,uy).rgb,LUM)-h)*.9*(1.-smoothstep(20.,45.,far));
        vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), a=cross(py,normal), b=cross(normal,px), T=a*ux.x+b*uy.x, B=a*ux.y+b*uy.y; float k=max(dot(T,T),dot(B,B)); if(k>0.){ k=inversesqrt(k); normal=normalize(normal-T*k*d.x-B*k*d.y); } } }`,
    );
    put('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=vK.y; reflectedLight.indirectSpecular*=vK.y;');
    put(
      '#include <emissivemap_fragment>',
      `if(kL==${glass[0]}||kL==${glass[1]}) totalEmissiveRadiance+=vec3(1.,.72,.4)*gNight*.55*(1.-smoothstep(.1,.4,dot(kC,LUM)))*(kL==${glass[1]}?.35:.5+.5*step(.4,fract(floor(vAt.y/6.)*.37+floor((vAt.x+vAt.z)/4.9)*.61)));`,
    );
  };
  return m;
}
