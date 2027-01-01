/** Lamps of the shops and the street: when they go out, their colour, and the light they throw on the ground. */
import * as THREE from 'three';
import type { V3 } from '../../core/types';
/** Odd seeds belong to shops and houses, whose lights go out one by one; everything else has an even one and stays lit. */
/** A shop puts its lamp out when it closes (see hours.ts). Its seed holds the hour, in steps of three minutes. */
const FIRST = 17,
  SPAN = 6;
export const shopSeed = (closes: number, s: number) => Math.max(0, Math.min(254, Math.round(((closes - FIRST) / SPAN) * 255 + s))) | 1;
export const closing = (sd: string) => `(${FIRST}.+${SPAN}.*${sd}/255.)`;
export const closes = (seed: number) => FIRST + (SPAN * seed) / 255;
/** People go to bed between BED[0] and BED[0] + BED[1]. */
export const BED = [20, 2.8];
/** Share of the shops with a white tube; the others have a yellow bulb. */
export const COOL = 0.65;
export const cool = (seed: number) => (seed * 0.618) % 1 < COOL;
export const BULB = 0xffc68a,
  TUBE = 0xd9e8ff,
  LED = 0xfff1de;
/** Sellers at their tables in a city of tiles pack up in four groups, between 20:50 and 22:00. */
export const GROUPS = 4,
  groupOf = (x: number, z: number) => Math.floor(Math.abs(Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233) * 43758.5453) % GROUPS),
  packs = (group: number) => 20.8 + group * 0.38,
  packed = (x: number, z: number) => packs(groupOf(x, z)),
  /** the number of a group's goods among the stalls of takenIn (town/material.ts) */ goodsNo = (group: number) => 1023 - group;
/** Hours after midnight count on, so that a lamp that is out stays out until morning. */
export const evening = (h: number) => (h < 12 ? h + 24 : h);
/** How strongly the nearest of these lamps shines on somebody at `p`, 0..1, and where it hangs; `than`: what shines on him already, `not`: those that hang in rooms. */
export function lampShine(l: Float32Array, p: V3, from: V3, reach: number, than = 0, not?: Set<number>) {
  let k = than;
  for (let i = 0; i < l.length; i += 3) {
    const x = l[i] - p.x,
      z = l[i + 2] - p.z;
    if (Math.abs(x) > reach || Math.abs(z) > reach || not?.has(i)) continue;
    const q = Math.min(1, 1.3 * (1 - Math.hypot(x, z) / reach));
    if (q > k) {
      k = q;
      from.set(l[i], l[i + 1] - 0.3, l[i + 2]);
    }
  }
  return k;
}
/** Corners, colours, hours and triangles of the light that lamps throw on the ground. */
export type Spill = { p: Float32Array; c: Float32Array; h: Float32Array; ix: Uint32Array };
/** Light on the ground before every open shop and under every street lamp, one mesh for the whole town. It brightens what is already drawn, so asphalt, dust and puddles keep their own look. */
export function lampSpills(...a: Parameters<typeof spillShape>) {
  return spillMesh(spillShape(...a));
}
export function spillShape(
  shops: Float32Array,
  street: Float32Array,
  /** y: the lamp that shines there, for one on a flyover */ height: (x: number, z: number, y: number) => number,
  /** strength and reach in metres of a street lamp */ lit = 0.36,
  R = 9,
  /** bulbs over sellers' tables: x, y, z */ tables: ArrayLike<number> = [],
  /** squares along each side of the light before a shop, rings and corners of the one under a lamp */ [N, K, M] = [6, 5, 18],
): Spill {
  const p: number[] = [],
    c: number[] = [],
    h: number[] = [],
    ix: number[] = [],
    col = new THREE.Color(),
    UP = 0.05;
  for (let i = 0; i < shops.length; i += 7) {
    const [x, ly, z, ax, az, w, s] = shops.subarray(i, i + 7),
      o = p.length / 3;
    col.setHex(cool(s) ? TUBE : BULB);
    const off = closes(s);
    for (let k = 0; k <= N; k++)
      for (let j = 0; j <= N; j++) {
        const u = (j / N) * 2 - 1,
          v = k / N,
          a = w / 2 + u * (w * 0.5 + 0.5 + v * 1.4),
          b = 2.1 + v * 5.2,
          X = x + ax * a - az * b,
          Z = z + az * a + ax * b,
          g = (1 - v) ** 1.5 * (1 - u * u) ** 0.8;
        p.push(X, height(X, Z, ly) + UP, Z);
        c.push(col.r * g, col.g * g, col.b * g);
        h.push(off);
      }
    for (let k = 0; k < N; k++)
      for (let j = 0; j < N; j++) {
        const a = o + k * (N + 1) + j,
          b = a + N + 1;
        ix.push(a, b, a + 1, a + 1, b, b + 1);
      }
  }
  const disc = (x: number, y: number, z: number, R: number, lit: number, K: number, M: number, off: number) => {
    const o = p.length / 3;
    for (let k = 0; k <= K; k++)
      for (let j = 0; j <= M; j++) {
        const r = (k / K) * R,
          t = (j / M) * 6.2832,
          X = x + Math.cos(t) * r,
          Z = z + Math.sin(t) * r,
          g = lit * (1 - k / K) ** 1.5;
        p.push(X, height(X, Z, y) + UP, Z);
        c.push(col.r * g, col.g * g, col.b * g);
        h.push(off);
      }
    for (let k = 0; k < K; k++)
      for (let j = 0; j < M; j++) {
        const a = o + k * (M + 1) + j,
          b = a + M + 1;
        ix.push(a, a + 1, b, a + 1, b + 1, b);
      }
  };
  col.setHex(LED);
  for (let i = 0; i < street.length; i += 3) disc(street[i], street[i + 1], street[i + 2], R, lit, K, M, 99);
  col.setHex(BULB);
  for (let i = 0; i < tables.length; i += 3) disc(tables[i], tables[i + 1], tables[i + 2], 3.6, 0.9, 2, 8, packed(tables[i], tables[i + 2]));
  return { p: new Float32Array(p), c: new Float32Array(c), h: new Float32Array(h), ix: new Uint32Array(ix) };
}
/** real: a city where real lights (valley/night.ts) hang at the nearest lamps, so this one holds back near by and takes over further off. */
export function spillMesh({ p, c, h, ix }: Spill, real = false) {
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.BufferAttribute(p, 3));
  q.setAttribute('aLit', new THREE.BufferAttribute(c, 3));
  q.setAttribute('aOff', new THREE.BufferAttribute(h, 1));
  q.setIndex(new THREE.BufferAttribute(ix, 1));
  q.computeBoundingSphere();
  const m = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  });
  m.customProgramCacheKey = () => (real ? 'cityspill' : 'townspill');
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aLit; attribute float aOff; uniform float gNight,gShop; varying vec3 vLit;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\nvLit=aLit*smoothstep(.05,.7,gNight)*smoothstep(0.,.03,aOff-gShop)*(1.-smoothstep(260.,420.,-mvPosition.z))${real ? '*mix(.45,1.,smoothstep(25.,70.,-mvPosition.z))' : ''}; if(gNight<.05) gl_Position=vec4(2.,2.,2.,1.);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLit;')
      .replace('#include <color_fragment>', 'diffuseColor=vec4(vLit*4.8,1.);');
  };
  const o = new THREE.Mesh(q, m);
  o.name = 'lampspill';
  o.renderOrder = 3;
  o.matrixAutoUpdate = false;
  o.castShadow = o.receiveShadow = false;
  return o;
}
