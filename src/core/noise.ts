import * as THREE from 'three';
/** Side of the picture below; soft noise made with it repeats after so many of its own steps. */
export const NS = 256;
/** One texel for every corner of a grid: rgba = a chance number there, one to the right, one down, and both. A shader then reads soft noise with one look instead of working out four such numbers. */
export function corners() {
  const fr = (v: number) => v - Math.floor(v),
    h = (x: number, y: number) => {
      let a = fr((x % NS) * 0.3183099),
        b = fr((y % NS) * 0.3678794);
      const d = a * (a + 45.32) + b * (b + 45.32);
      a += d;
      b += d;
      return fr(a * b);
    };
  const d = new Uint8Array(NS * NS * 4);
  for (let y = 0; y < NS; y++)
    for (let x = 0; x < NS; x++) [h(x, y), h(x + 1, y), h(x, y + 1), h(x + 1, y + 1)].forEach((v, i) => (d[(y * NS + x) * 4 + i] = Math.round(v * 255)));
  return d;
}
export function noisePicture() {
  const t = new THREE.DataTexture(corners(), NS, NS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
/** Soft noise from 0 to 1 as a shader function. The engine hands tNoise to every material. */
export const noise = (name: string) =>
  `uniform sampler2D tNoise; float ${name}(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); vec4 v=texelFetch(tNoise,ivec2(i)&${NS - 1},0); vec2 m=mix(v.xz,v.yw,f.x); return mix(m.x,m.y,f.y); }`;
/** Four soft noises at once for one look: every channel is a chance number of its own, and the graphics card blends the corners. */
export function fourPicture() {
  const d = new Uint8Array(NS * NS * 4);
  let a = 9;
  for (let i = 0; i < d.length; i++) {
    a = (Math.imul(a, 1664525) + 1013904223) | 0;
    d[i] = (a ^ (a >>> 13)) >>> 24;
  }
  const t = new THREE.DataTexture(d, NS, NS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export const four = (name: string) =>
  `uniform sampler2D tFour; vec4 ${name}(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); return textureLod(tFour,(i+f+.5)/${NS}.,0.); }`;
