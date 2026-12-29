/** The water of rivers, channels and ditches. The strips it lies on come from strips.ts. */
import * as THREE from 'three';
import { noise } from '../core/noise';
import { ROCKS, STILL, type Stream } from './stream';
const NOISE = noise('gn');
/** ditch: earthy and nearly still. on: what stands in it and parts it. */
export const waterMat = (ditch: boolean, on: Pick<Stream, 'rock' | 'way'> = STILL) => {
  const m = new THREE.MeshStandardMaterial({ color: 0x5f7a6c, roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.8 });
  m.name = 'water';
  m.customProgramCacheKey = () => 'water';
  m.onBeforeCompile = (s) => {
    s.uniforms.uDitch = { value: ditch ? 1 : 0 };
    s.uniforms.uRock = { value: on.rock };
    s.uniforms.uWay = { value: on.way };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aEdge; varying vec2 vE; varying vec2 vU; varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aEdge; vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vE; varying vec2 vU; varying vec3 vW; uniform float gTime, uDitch; uniform vec4 uRock[${ROCKS}]; uniform vec3 uWay[${ROCKS}]; ${NOISE} float wv(vec2 p){ return gn(p)*.5+gn(p*2.3+7.)*.3+gn(p*5.1)*.2; }
      // Two offset copies fade into each other, so slow edges and fast middle never tear apart.
      float fl(vec2 p,float v){ float a=fract(gTime*.22),b=fract(gTime*.22+.5); return mix(wv(p-vec2(0.,v*a*4.5)),wv(p+vec2(5.2,1.3)-vec2(0.,v*b*4.5)),abs(a*2.-1.)); }
      /* the same in two sizes instead of three, for streaks that get their fine grain elsewhere */ float w2(vec2 p){ return gn(p)*.6+gn(p*2.3+7.)*.4; } float fs(vec2 p,float v){ float a=fract(gTime*.22),b=fract(gTime*.22+.5); return mix(w2(p-vec2(0.,v*a*4.5)),w2(p+vec2(5.2,1.3)-vec2(0.,v*b*4.5)),abs(a*2.-1.)); }
      float froth(vec2 p){ p+=.5*(vec2(gn(p*2.9),gn(p*2.9+17.3))-.5)+.16*(vec2(gn(p*8.3+3.),gn(p*8.3+29.))-.5); vec2 a=mat2(.8,-.6,.6,.8)*p,b=mat2(.42,.91,-.91,.42)*p; return smoothstep(.4,.72,gn(a*6.)*.42+gn(b*15.)*.33+gn(a.yx*31.)*.25+.4*(gn(b*2.3)-.5)); }
      /* n: 0 far away, where nobody sees the small waves */ float wh(vec2 p,float v,float n){ return fl(p*1.1,v)+(n>0.?.16*wv(p*4.2-vec2(0.,gTime*1.9)):0.); }`,
      )
      .replace(
        '#include <map_fragment>',
        `float dp=vE.x, wd=length(cameraPosition-vW), near=1.-smoothstep(15.,90.,wd); vec2 U=vU, sw=vec2(0.); float pile=0., torn=0., lee=0., wob=0.;
        /* The stream round what stands in it (stream.ts), as round a post in smooth water: lines part before it and close behind it, and what drifts there comes late. s, a: along and across from its middle, e: past its end, in metres; l: from its skin's middle line, in radii */
        if(uRock[0].z>0.&&wd<45.){ wob=gn(vec2(vU.x*1.3,vU.y*.8-gTime*.8))-.5; for(int i=0;i<${ROCKS};i++){ vec4 o=uRock[i]; if(o.z<=0.) break; vec3 w=uWay[i]; vec2 q=vW.xz-o.xy; float R=o.z, s=dot(q,w.xy), a=q.y*w.x-q.x*w.y; if(abs(a)>R*6.||s<-o.w-R*6.||s>o.w+R*18.) continue;
          float e=s-clamp(s,-o.w,o.w), l=max(length(vec2(e,a)),1e-3)/R; U-=vec2(.8*a,.5*e)*w.z*(1.-smoothstep(2.5,6.,l))/max(l*l,1.);
          /* water heaped up before it, with a few standing ripples */ float up=smoothstep(.1,.95,-e/(l*R)), d=abs(l-1.)*R, h=up*w.z*exp(-d*6.); pile=max(pile,h); vec2 to=(q-w.xy*(s-e))/(l*R); sw+=to*h*(.35+.5*sin(d*26.));
          /* a V of torn water behind it, and slack water between its arms */ float x=(s-o.w)/R, b=.9+.17*max(x,0.), A=abs(a)/R+wob*min(max(x,0.),4.)*.3, k=w.z*(1.-smoothstep(9.,18.,x)), g=(A-b)/(.2+.05*max(x,0.)), arm=exp(-g*g)*smoothstep(-1.1,.2,x)*exp(-max(x,0.)*.17)*k; torn=max(torn,arm); sw+=vec2(-w.y,w.x)*sign(a)*arm*g*.3; lee=max(lee,(1.-smoothstep(b-.55,b,A))*smoothstep(.2,1.,x)*exp(-x*.14)*k); } }
        vec2 fp=vec2(U.x+(gn(U*.35)-.5)*1.5,U.y*.6), fr=fp-.65*(U-vU)*vec2(1.,.6); /* the grain of the foam bends less, or it would be drawn out like glass */ float v=mix(.4,1.,smoothstep(.03,.35,dp)); float h0=wh(fp,v,near);
        float rf=smoothstep(.56,.78,gn(vW.xz*.06+3.))*(1.-.6*smoothstep(.25,.6,dp)); float br=gn(mat2(.8,-.6,.6,.8)*(fr*vec2(8.,11.)-vec2(0.,gTime*4.))); float ty=gTime*.9; float str=fs(vec2(fp.x*1.9+.4*gn(fp*vec2(1.3,.7)),fp.y*.6),v)*.55+gn(vec2(fp.x*5.5,fp.y*1.7-ty*1.7))*.3+gn(vec2(fp.x*11.,fp.y*4.-ty*4.))*.15; /* short torn streaks along the current, broken into froth close up */ float bub=near>0.?mix(.4,froth(vec2(fr.x,fr.y-ty)*1.6)*(.5+.5*br),near):.4; float foam=smoothstep(.56,.78,str+.1*rf)*rf*bub*.9*(1.-.9*lee)+.2*exp(-dp*18.)*smoothstep(.5,.8,br); foam=max(foam,smoothstep(.62,1.1,str+max(.68*pile,.55*torn))*mix(.12,1.6,bub)); foam*=smoothstep(0.,.05,dp)*mix(.3,.85,near);
        if(uDitch>.5){ foam*=.12; wd*=2.2; dp*=2.2; } float deep=smoothstep(.02,.42,dp); diffuseColor.rgb=uDitch>.5?mix(vec3(.05,.045,.03),vec3(.022,.026,.02),deep):mix(vec3(.10,.10,.07),vec3(.05,.072,.058),deep); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.65,.64),foam*.75); diffuseColor.a=clamp(smoothstep(-.01,.05,dp)*mix(.42,.93,deep)+foam*.4,0.,.95)*(1.-smoothstep(.86,1.,vE.y)); if(vW.z>12000.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.43,.36),.8); /* milky with lime below the lakes */`,
      )
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=max(mix(.05,.7,foam),mix(uDitch>.5?.42:.2,.05,near));`)
      .replace(
        '#include <normal_fragment_maps>',
        `vec2 e=vec2(.05,0.); float k=(uDitch>.5?.35:1.)*mix(.03,.26,near)*mix(.4,1.,deep)*(1.-.6*lee)/(1.+wd*.035); vec3 wn=normalize(vec3((h0-wh(fp+e.xy,v,near))*k/.05*.35+sw.x,1.,(h0-wh(fp+e.yx,v,near))*k/.05*.35+sw.y)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`,
      );
  };
  return m;
};
