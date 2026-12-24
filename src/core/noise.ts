import * as THREE from 'three';
/** Size of the picture below: the hash of the shaders, fract(p * vec2(123.34, 456.21)) and so on, repeats after so many whole numbers. */
export const NW = 50, NH = 100;
/** One texel for every corner of a grid: rgba = the hash there, one to the right, one down, and both. A shader then reads soft noise with one look instead of working out four hashes. */
export function corners() {
  const fr = (v: number) => v - Math.floor(v), h = (x: number, y: number) => { let a = fr(x * 123.34), b = fr(y * 456.21); const d = a * (a + 45.32) + b * (b + 45.32); a += d; b += d; return fr(a * b); };
  const d = new Uint8Array(NW * NH * 4); for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) [h(x, y), h(x + 1, y), h(x, y + 1), h(x + 1, y + 1)].forEach((v, i) => (d[(y * NW + x) * 4 + i] = Math.round(v * 255))); return d;
}
export function noisePicture() { const t = new THREE.DataTexture(corners(), NW, NH); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }
/** Soft noise from 0 to 1 as a shader function. The engine hands tNoise to every material. */
export const noise = (name: string) => `uniform sampler2D tNoise; float ${name}(vec2 p){ vec2 i=floor(p),f=p-i; f*=f*(3.-2.*f); vec4 v=texture2D(tNoise,(i+.5)*vec2(${1 / NW},${1 / NH})); vec2 m=mix(v.xz,v.yw,f.x); return mix(m.x,m.y,f.y); }`;
