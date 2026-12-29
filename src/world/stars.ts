/** The night sky of the real place: every star stands where it does, and the glow of the Milky Way is a photograph (ESO/S. Brunier, docs/credits/v3_stars.json), put in place by tools/geo/stars.py. */
import * as THREE from 'three';
import { get } from '../core/get';
/** Shared by the dome and by the lakes, which mirror it. stary: how far the stars are out, how much the moon drowns them, how thin and still the air is over this place. */
export const starry = {
  tStars: { value: null as THREE.Texture | null },
  tMilky: { value: null as THREE.Texture | null },
  cel: { value: new THREE.Matrix3() },
  stary: { value: new THREE.Vector3() },
};
const FACE = 64;
{
  const nothing = (n: number) => {
    const t = new THREE.DataTexture(new Uint8Array(4 * n * n * 6), n, n * 6);
    t.needsUpdate = true;
    return t;
  };
  starry.tStars.value = nothing(FACE);
  starry.tMilky.value = nothing(1);
}
export async function loadStars() {
  const base = `${import.meta.env.BASE_URL}assets/sky/`,
    [b, m] = await Promise.all([
      get(base + 'stars.bin').then((r) => {
        if (!r.ok) throw new Error('stars.bin ' + r.status);
        return r.arrayBuffer();
      }),
      new THREE.TextureLoader().loadAsync(base + 'milkyway.webp'),
    ]);
  const t = starry.tStars.value as THREE.DataTexture;
  (t.image.data as Uint8Array).set(new Uint8Array(b));
  t.needsUpdate = true;
  m.colorSpace = THREE.SRGBColorSpace;
  m.flipY = false;
  m.generateMipmaps = false;
  m.minFilter = m.magFilter = THREE.LinearFilter;
  m.wrapS = THREE.RepeatWrapping;
  starry.tMilky.value = m;
}
/** vec3 starlight(vec3 r, float px, float t): what stands in direction r; px is the size of a dot of the picture in radians, t the time. */
export const STARS = /* glsl */ `uniform sampler2D tStars,tMilky; uniform mat3 cel; uniform vec3 stary;
  float sh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
  vec3 starlight(vec3 r,float px,float t){ if(stary.x<.003) return vec3(0.); vec3 q=cel*r, a=abs(q); float low=smoothstep(.0,.16,r.y);
    /* the Milky Way: its middle in Sagittarius, its pole */
    float b=asin(clamp(dot(q,vec3(-.867666,-.198076,.455984)),-1.,1.)), l=atan(dot(q,vec3(.494109,-.444830,.746982)),dot(q,vec3(-.054876,-.873437,-.483835)));
    vec3 milk=textureLod(tMilky,vec2(.5-l/6.2831853,clamp(.5-b/1.5707963,.002,.998)),0.).rgb; float lm=dot(milk,vec3(.3,.5,.2)), near=exp(-l*l*.9), belt=exp(-b*b*30.); milk=mix(vec3(lm)*vec3(.88,.97,1.2),milk,.7)/(1.+3.2*lm); /* the photograph stood open for minutes: to the eye its bright parts are closer to the rest */
    milk=milk*mix(vec3(.46,.52,.66),vec3(.64,.53,.44),near)+belt*(.35+.65*smoothstep(.0,.3,lm))*mix(vec3(.020,.029,.062),vec3(.070,.050,.040),near)+exp(-b*b*7.)*vec3(.008,.012,.030)*(.5+near); /* the glow of stars too small to see fills the lanes and runs out softly */
    vec3 c=milk*(.42+.30*stary.z)*(1.-.74*stary.y)*low*low;
    /* the stars one sees: one in each field of a cube around the earth */
    int k=a.x>=a.y&&a.x>=a.z?0:(a.y>=a.z?1:2); vec3 s=k==0?q.xyz:(k==1?q.yzx:q.zxy); vec2 e=(s.yz/abs(s.x)*.5+.5)*${FACE}.; ivec2 j=clamp(ivec2(e),ivec2(0),ivec2(${FACE - 1})); vec4 v=texelFetch(tStars,ivec2(j.x,(2*k+(s.x>0.?0:1))*${FACE}+j.y),0);
    if(v.z>0.){ vec2 f=(vec2(j)+v.xy*.99609)/${FACE}.*2.-1.; float d=length(normalize(vec3(sign(s.x),f))-s), w=max(.00062,px*.62), m=6.5-v.z*8.; float lit=exp2(1.75-m*1.12), tw=1.-(.12+.4*exp(-r.y*5.))*(.5+.5*sin(t*(3.+4.*v.x)+v.y*60.)); vec2 g=min(fract(e),1.-fract(e)); float rim=smoothstep(0.,.07,min(g.x,g.y));
      c+=mix(vec3(1.,.80,.58),vec3(.70,.84,1.),smoothstep(.30,.62,v.w))*(exp(-d*d/(2.*w*w))*min(lit,6.)*.95+lit*.0042/(1.+d*d*9e5)*rim)*tw*low*(1.-.5*stary.y); }
    /* those that are only just seen, thickest along the Milky Way */
    vec3 p=q*330., i=floor(p), o=p-i-.5; float h=sh(i); float th=.968-.42*smoothstep(.02,.4,lm); if(h>th){ o-=(vec3(sh(i+7.1),sh(i+3.7),sh(i+9.2))-.5)*.5; float z=1./max(.17,px*330.*.62); c+=vec3(.86,.93,1.)*exp(-dot(o,o)*z*z*.5)*(.018+.17*pow(fract(h*911.),6.))*low*(1.-.88*stary.y); }
    return c*stary.x; }`;
