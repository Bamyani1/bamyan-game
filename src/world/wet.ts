/** Damp and moss on stones that stand in water or beside it. Bamyan is dry: nothing else gets any. */
import { fine } from './fine';
/** The water height goes along in the blue of the stone's own colour: 1 for a dry stone, else 3 + metres of water over its foot. */
export const blue = (over: number) => 3 + Math.max(-1.5, Math.min(3, over));
interface Text {
  vertexShader: string;
  fragmentShader: string;
  uniforms: Record<string, { value: unknown }>;
}
/** Adds damp and moss to the shader of an instanced stone. `when`: which of the things that share the shader are stones. */
export function mossy(s: Text, when = 'true') {
  s.uniforms.uMoss = fine.moss;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vWl;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
    #if defined(USE_INSTANCING)&&defined(USE_INSTANCING_COLOR)
    { /* its foot is a flat cut: under water it draws in to a round one */ float H=instanceColor.b/max(instanceColor.r,1e-3)-3.; if(${when}&&H>.15){ float u=clamp(1.-(mat3(instanceMatrix)*position).y/H,0.,1.); transformed.xz*=mix(1.,mix(.4,1.,sqrt(1.-u*u)),smoothstep(.15,.4,H)); } }
    #endif`,
    )
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
    vWl=99.;
    #if defined(USE_INSTANCING)&&defined(USE_INSTANCING_COLOR)
    { float bl=instanceColor.b/max(instanceColor.r,1e-3); if(${when}&&bl>1.2){ vWl=(mat3(instanceMatrix)*position).y-(bl-3.); vColor.b/=bl; } }
    #endif`,
    );
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
    varying float vWl; uniform float uMoss; float gMs=0.,gWt=0.,gUw=0.;
    float mh(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
    float mv(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z); }`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      /* glsl */ `#include <roughnessmap_fragment>
    if(vWl<.7){ /* a stone in the river: dark and wet up to a hand above the water; moss above that, on top and on the side away from the sun, in patches */
      float md=length(vViewPosition); vec3 mw=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition, mn=normalize((vec4(vNormal,0.)*viewMatrix).xyz);
      float mk=uMoss*smoothstep(34.,22.,md), a=mv(mw*7.), f=md<9.?mv(mw*61.):.5; gWt=uMoss*smoothstep(.1,.0,vWl+(a-.5)*.09); gUw=uMoss*smoothstep(.0,-.3,vWl);
      float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); gMs=mk*smoothstep(.5,.62,a*.62+f*.16+mn.y*.2-mn.z*.14-smoothstep(.12,.55,vWl)*.42+.06)*smoothstep(-.12,.02,vWl);
      vec3 mc=mix(vec3(.052,.062,.016),vec3(.115,.102,.036),smoothstep(.3,.75,mv(mw*3.1+5.)+vWl*.5))*(.55+.9*f)*(.6+l*2.2);
      diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),vec3(.46,.45,.4),gWt),mc,gMs*.92); /* further down it is as light as the bed round it, and lit from above like that, or one would see a dark block stand in the water */ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.30,.235)*(.6+.8*a),gUw*.75); roughnessFactor=mix(mix(roughnessFactor,.38,gWt),1.,gMs); }`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\nif(gUw>0.) normal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,gUw*.75));',
    );
}
