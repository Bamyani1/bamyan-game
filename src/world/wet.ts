/** Where stones stand in water or beside it, and the damp and moss that grows on them there. Bamyan is dry: nothing else gets any. */
import type { World } from './world';
import { fine } from './fine';
const G = 16,
  key = (i: number, k: number) => i * 65536 + k;
/** Height of the water in the river or mapped channel at this point or up to pad metres beside it, or null. */
export function waterline(world: () => World, pad = 1.2) {
  const grid = new Map<number, number[]>();
  let from: World['rivers'] | null = null;
  const fill = () => {
    from = world().rivers;
    grid.clear();
    from.forEach((r, i) => {
      for (let q = 0; q + 3 < r.p.length; q += 2) {
        const n = Math.ceil(Math.hypot(r.p[q + 2] - r.p[q], r.p[q + 3] - r.p[q + 1]) / G);
        for (let a = 0; a <= n; a++) {
          const t = a / Math.max(1, n),
            c = key(Math.floor((r.p[q] + (r.p[q + 2] - r.p[q]) * t) / G), Math.floor((r.p[q + 1] + (r.p[q + 3] - r.p[q + 1]) * t) / G)),
            l = grid.get(c);
          if (!l) grid.set(c, [i, q]);
          else if (l[l.length - 2] !== i || l[l.length - 1] !== q) l.push(i, q);
        }
      }
    });
  };
  return (x: number, z: number) => {
    if (from !== world().rivers) fill();
    let best = 1e9,
      y: number | null = null;
    const a = Math.floor(x / G),
      b = Math.floor(z / G);
    for (let i = a - 1; i <= a + 1; i++)
      for (let k = b - 1; k <= b + 1; k++) {
        const l = grid.get(key(i, k));
        if (l)
          for (let e = 0; e < l.length; e += 2) {
            const r = from![l[e]],
              q = l[e + 1],
              ux = r.p[q + 2] - r.p[q],
              uz = r.p[q + 3] - r.p[q + 1],
              t = Math.max(0, Math.min(1, ((x - r.p[q]) * ux + (z - r.p[q + 1]) * uz) / (ux * ux + uz * uz || 1))),
              d = Math.hypot(r.p[q] + ux * t - x, r.p[q + 1] + uz * t - z);
            if (d < best && d < r.w / 2 + pad) {
              best = d;
              y = r.y[q / 2] + (r.y[q / 2 + 1] - r.y[q / 2]) * t;
            }
          }
      }
    return y;
  };
}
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
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWl;').replace(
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
    varying float vWl; uniform float uMoss; float gMs=0.,gWt=0.;
    float mh(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
    float mv(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z); }`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      /* glsl */ `#include <roughnessmap_fragment>
    if(vWl<.7){ /* a stone in the river: dark and wet up to a hand above the water; moss above that, on top and on the side away from the sun, in patches */
      float md=length(vViewPosition); vec3 mw=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition, mn=normalize((vec4(vNormal,0.)*viewMatrix).xyz);
      float mk=uMoss*smoothstep(34.,22.,md), a=mv(mw*7.), f=md<9.?mv(mw*61.):.5; gWt=uMoss*smoothstep(.1,.0,vWl+(a-.5)*.09);
      float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); gMs=mk*smoothstep(.5,.62,a*.62+f*.16+mn.y*.2-mn.z*.14-smoothstep(.12,.55,vWl)*.42+.06)*smoothstep(-.12,.02,vWl);
      vec3 mc=mix(vec3(.052,.062,.016),vec3(.115,.102,.036),smoothstep(.3,.75,mv(mw*3.1+5.)+vWl*.5))*(.55+.9*f)*(.6+l*2.2);
      diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),vec3(.46,.45,.4),gWt),mc,gMs*.92); roughnessFactor=mix(mix(roughnessFactor,.38,gWt),1.,gMs); }`,
    );
}
