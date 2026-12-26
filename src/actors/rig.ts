import * as THREE from 'three';
// @ts-expect-error three ships this file without types
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { SHADE } from '../core/shade';
import type { Game } from '../core/types';
import { Jolt } from './jolt';
import { HEM, LONG, jacket } from './winter';
import { drape, unskirted, WAIST, waist, worn, type Limb } from './skirt';
import { standinDef, standinClips } from './standin';
import { frames } from './frames';
import { Hang, hang, outward } from './hang';
import { pack, throng, type Far } from './throng';
import { even } from './even';
import type { Steps } from './steps';
import { blank, level } from '../core/plain';
import { Vital, type Mien } from './alive';
import { jumper } from './knit';

// ---- skin and cloth ----
/** Kinds of surface on one person, stored per vertex. */
export const CLOTH = 0,
  SKIN = 1,
  SHOE = 2,
  TROUSER = 3,
  EYE = 4;
/** Colours and age of one person. Hex colours multiply what is painted on the texture. */
export interface Dye {
  cloth?: number;
  skin?: number;
  trouser?: number;
  /** 0..1 */ age?: number;
  stubble?: number;
  dust?: number;
  /** printed cloth: 1 small flowers, 2 stripes, 3 large flowers, 4 checks */ pattern?: number;
  /** colour of a knitted sweater over the shirt */ knit?: number;
  /** the shirt ends at the hip */ short?: boolean;
  /** no shoes, for the carpets of a room */ sock?: boolean;
  /** a woman's hair shows under the front of the scarf */ fringe?: boolean;
  /** in a long dress, 1 cross-legged or 2 on the heels: the trousers lie behind the cloth */ sat?: 1 | 2;
  /** the skirt of a winter coat lies over it: all of the dress has the colour `knit` */ lap?: boolean;
}
interface Part {
  kind: 'head' | 'body' | 'cloth' | 'hair';
  far: boolean;
  eye: THREE.Vector3;
  sway: number;
}
/** The lower edge of a jumper over the ground, in metres. */
const hemOf = (p: Part) => (p.eye.y > 0.5 ? p.eye.y : 1.64) * 0.585;

let detail: THREE.DataTexture | null = null;
/** One tiling picture: r weave, g pores, b soft folds, a grain. */
function detailMap() {
  if (detail) return detail;
  const n = 512,
    d = new Uint8Array(n * n * 4),
    rnd = (s: number) => () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    },
    R = rnd(7);
  const layer = (k: number) => {
    const g = new Float32Array(k * k);
    for (let i = 0; i < g.length; i++) g[i] = R();
    return (x: number, y: number) => {
      const u = (x / n) * k,
        v = (y / n) * k,
        i = u | 0,
        j = v | 0,
        a = u - i,
        b = v - j,
        s = a * a * (3 - 2 * a),
        t = b * b * (3 - 2 * b),
        p = g[j * k + i],
        q = g[j * k + ((i + 1) % k)],
        c = g[((j + 1) % k) * k + i],
        e = g[((j + 1) % k) * k + ((i + 1) % k)];
      return p + (q - p) * s + (c - p) * t + (p - q - c + e) * s * t;
    };
  };
  const L = [4, 8, 16, 32].map(layer),
    pore = new Float32Array(n * n).fill(1);
  for (let i = 0; i < 2600; i++) {
    const x = R() * n,
      y = R() * n,
      r = 2.2 + R() * 3.2,
      w = 0.45 + R() * 0.55;
    for (let a = -6; a <= 6; a++)
      for (let b = -6; b <= 6; b++) {
        const q = (a * a + b * b) / (r * r);
        if (q > 3) continue;
        const k = ((((y + b) | 0) + n) % n) * n + ((((x + a) | 0) + n) % n);
        pore[k] = Math.min(pore[k], 1 - w * Math.exp(-q * 1.6));
      }
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4,
        tx = (x / 8) * Math.PI,
        ty = (y / 8) * Math.PI,
        over = ((x >> 3) + (y >> 3)) & 1;
      const w = over ? Math.abs(Math.sin(tx)) * (0.75 + 0.25 * Math.abs(Math.sin(ty))) : Math.abs(Math.sin(ty)) * (0.75 + 0.25 * Math.abs(Math.sin(tx))) * 0.86;
      d[o] = 255 * w * (0.86 + 0.14 * R());
      d[o + 1] = 255 * pore[y * n + x] * (0.93 + 0.07 * R());
      let f = 0,
        a = 0.5;
      for (const l of L) {
        f += a * (1 - Math.abs(l(x, y) * 2 - 1));
        a *= 0.5;
      }
      d[o + 2] = 255 * Math.min(1, f);
      d[o + 3] = 255 * R();
    }
  detail = new THREE.DataTexture(d, n, n);
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.magFilter = THREE.LinearFilter;
  detail.minFilter = THREE.LinearMipmapLinearFilter;
  detail.generateMipmaps = true;
  detail.anisotropy = 4;
  detail.needsUpdate = true;
  return detail;
}

const PHYS = THREE.ShaderChunk.lights_physical_pars_fragment
  .replace(
    'vec3 irradiance = dotNL * directLight.color;',
    'vec3 wrapN = pWrap * pSkin; vec3 irradiance = saturate( ( vec3( dot( geometryNormal, directLight.direction ) ) + wrapN ) / ( ( 1.0 + wrapN ) * ( 1.0 + wrapN * 0.6 ) ) ) * mix( smoothstep( -0.04, 0.26, dot( pGeo, directLight.direction ) ), 1.0, max( pSkin, pEyeK ) ) * directLight.color; /* no bright flecks on folds of cloth that the sun only just touches */',
  )
  .replace('reflectedLight.directSpecular += irradiance * specularBRDF', 'reflectedLight.directSpecular += dotNL * directLight.color * specularBRDF');
const GLOSS = /* glsl */ `
      #if ( defined( P_HAIR ) || defined( P_HEAD ) ) && !defined( P_FAR )
      /* Strands lie from the crown down: the sun runs over them as a band (Kajiya and Kay). A round spot would make a helmet of it. */
      vec3 pGloss( vec3 N, vec3 V, vec3 sun ) {
        #if NUM_DIR_LIGHTS > 0
          vec3 T = normalize( ( viewMatrix * vec4( 0.12, -1.0, 0.09, 0.0 ) ).xyz ); T = normalize( T - N * dot( N, T ) ); vec3 H = normalize( directionalLights[ 0 ].direction + V ); float k = clamp( pStrand, 0.0, 1.6 ) - 0.6, a = dot( normalize( T + N * ( 0.10 + 0.35 * k ) ), H ), c = dot( normalize( T + N * ( -0.12 + 0.5 * k ) ), H );
          return sun * ( vec3( 0.050, 0.043, 0.037 ) * pow( max( 0.0, 1.0 - a * a ), 34.0 ) + vec3( 0.040, 0.022, 0.012 ) * pow( max( 0.0, 1.0 - c * c ), 9.0 ) ) * ( 0.35 + 0.8 * clamp( pStrand, 0.0, 1.4 ) );
        #else
          return vec3( 0.0 );
        #endif
      }
      #else
      vec3 pGloss( vec3 N, vec3 V, vec3 sun ) { return vec3( 0.0 ); }
      #endif
`;
if (!PHYS.includes('pWrap')) console.warn('skin light not patched');
const VERT = /* glsl */ `
attribute vec4 aBd; varying vec4 vBd;
#ifdef P_BODY
attribute float aBack;
#endif
`;
const FRAG = /* glsl */ `
#ifndef USE_MAP
#define vMapUv vec2( 0.0 )
#endif
varying vec4 vBd; uniform sampler2D pMap; uniform float pCold, pSock; uniform vec3 pCloth, pTone, pTrou, pEye; uniform vec4 pAge; uniform float pPrint, pHem, pCut, pFringe, pLady, pWear; uniform vec3 pKnit; /* age, stubble, dust, seed */
float pOcc = 1.0, pSkin = 0.0, pEyeK = 0.0, pHairK = 0.0, pStrand = 0.0, pMouth = 0.0, pUp = 0.0; vec3 pGeo = vec3( 0.0 ); float pNeck( vec3 p, float hem ) { float a = 0.09 * ( 1.0 - length( vec2( p.x / 0.088, ( p.z + 0.005 ) / 0.11 ) ) ), b = p.y - hem * 1.523 + 0.28 * p.z, h = clamp( 0.5 + ( b - a ) / 0.07, 0.0, 1.0 ); return mix( b, a, h ) - 0.035 * h * ( 1.0 - h ); } /* over 0 inside the round neck of a jumper */ const vec3 pWrap = vec3( 0.20, 0.13, 0.105 ); /* more red than this turns a face orange when the sun comes from the side */
float pSeg( vec2 p, vec2 a, vec2 b, float w ) { vec2 d = b - a, e = p - a; float t = clamp( dot( e, d ) / dot( d, d ), 0.0, 1.0 ), l = length( e - d * t ) / w; return exp( - l * l ) * ( 0.35 + 0.65 * sin( 3.1416 * clamp( t * 0.8 + 0.1, 0.0, 1.0 ) ) ); }
/* folds of an old face, 0..1 deep; q is metres from the middle between the eyes */
float pFold( vec3 q, float n ) {
  vec2 p = vec2( abs( q.x ), q.y + ( n - 0.5 ) * 0.004 ); float f = 0.0;
  f += pSeg( p, vec2( 0.0175, -0.038 ), vec2( 0.0285, -0.058 ), 0.0022 ) + pSeg( p, vec2( 0.0285, -0.058 ), vec2( 0.0325, -0.074 ), 0.0022 ) * 0.9 + pSeg( p, vec2( 0.0275, -0.076 ), vec2( 0.0300, -0.096 ), 0.0019 ) * 0.8;
  f += 0.55 * ( pSeg( p, vec2( 0.049, 0.004 ), vec2( 0.063, 0.013 ), 0.0011 ) + pSeg( p, vec2( 0.050, 0.000 ), vec2( 0.066, 0.002 ), 0.0011 ) + pSeg( p, vec2( 0.049, -0.005 ), vec2( 0.063, -0.011 ), 0.0011 ) );
  f += 0.6 * ( pSeg( p, vec2( 0.018, -0.013 ), vec2( 0.040, -0.0165 ), 0.0014 ) + pSeg( p, vec2( 0.022, -0.020 ), vec2( 0.045, -0.021 ), 0.0014 ) );
  f += 0.5 * ( pSeg( p, vec2( 0.040, -0.036 ), vec2( 0.052, -0.066 ), 0.0015 ) + pSeg( p, vec2( 0.047, -0.030 ), vec2( 0.060, -0.060 ), 0.0015 ) );
  f += 0.5 * pSeg( p, vec2( 0.0045, 0.010 ), vec2( 0.0055, 0.026 ), 0.0011 );
  f += 0.42 * smoothstep( 0.2 + 0.7 * fract( n * 5.0 + q.x * 9.0 ) * n, 1.0, sin( ( q.y + q.x * q.x * 2.2 + ( n - 0.5 ) * 0.011 + 0.0012 * sin( q.x * 130.0 ) ) * 640.0 ) ) * smoothstep( 0.028, 0.036, p.y ) * ( 1.0 - smoothstep( 0.03, 0.055, p.x ) ) * ( 0.5 + n );
  f += 0.22 * smoothstep( 0.4, 1.0, sin( q.x * 1300.0 + n * 9.0 ) ) * exp( - pow( ( q.y + 0.055 ) / 0.004, 2.0 ) ) * ( 1.0 - smoothstep( 0.014, 0.022, p.x ) );
  return min( f, 1.0 ) * step( 0.0, q.z + 0.045 );
}
float pHash( vec2 q ) { return fract( sin( dot( q, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
/* printed cotton: x how much of the print, y which of its two colours; q counts motifs */
vec2 pMotif( vec2 q, float kind ) {
  float fw = max( fwidth( q.x ), fwidth( q.y ) ), far = 1.0 - smoothstep( 0.35, 0.9, fw );
  if ( kind > 1.5 && kind < 2.5 ) { float s = abs( fract( q.x ) - 0.5 ); return vec2( smoothstep( 0.30 - fw, 0.30 + fw, s ) * 0.7 * far + 0.28 * ( 1.0 - far ), 0.0 ); }
  if ( kind > 3.5 ) { vec2 s = abs( fract( q ) - 0.5 ), l = smoothstep( vec2( 0.36 - fw ), vec2( 0.36 + fw ), s ); return vec2( ( l.x + l.y ) * 0.4 * far + 0.22 * ( 1.0 - far ), 0.0 ); }
  float row = floor( q.y ); q.x += mod( row, 2.0 ) * 0.5; vec2 id = floor( q ), r = fract( q ) - 0.5; float h = pHash( id ), a = h * 6.283; r -= ( vec2( h, pHash( id + 7.0 ) ) - 0.5 ) * 0.22; r = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * r;
  float d = length( r ), t = atan( r.y, r.x ), R = 0.21 + 0.035 * cos( 5.0 * t ), fl = 1.0 - smoothstep( R - 0.03 - fw, R + fw, d ), eye = 1.0 - smoothstep( 0.06, 0.09 + fw, d ); vec2 lf = ( r - vec2( 0.34, 0.12 ) ) * vec2( 1.0, 2.4 ); float leaf = 1.0 - smoothstep( 0.11, 0.14 + fw, length( lf ) );
  return vec2( max( fl, leaf ) * 0.85 * far + 0.2 * ( 1.0 - far ), clamp( leaf - fl + eye, 0.0, 1.0 ) * far );
}
#ifdef P_CLOTH
/* how a coat is sewn. x: 1 on the cloth, 0 in a seam (front edge, two pockets, shoulder and cuff); y: a button */
vec2 pSew( vec3 B ) { float w = max( 0.0016, fwidth( vBd.x ) ), fr = step( 0.0, B.z ) * step( abs( B.x ), 0.2 ), top = step( B.y, 1.36 );
  float k = smoothstep( w * 0.4, w * 1.6, abs( B.x - 0.035 ) ); vec2 q = abs( vec2( abs( B.x ) - 0.115, B.y - 0.93 ) ); float po = 1.0 - ( 1.0 - smoothstep( w * 0.4, w * 1.6, q.y ) ) * step( q.x, 0.055 );
  float cu = smoothstep( w * 0.4, w * 1.6, abs( abs( B.x ) - 0.215 + 0.12 * ( B.y - 1.3 ) ) ), m = mix( 1.0, k * po, fr * top ); m *= mix( 1.0, cu, step( 1.12, B.y ) );
  float by = ( fract( ( B.y - 0.02 ) / 0.115 ) - 0.5 ) * 0.115; float bt = ( 1.0 - smoothstep( 0.008, 0.011, length( vec2( B.x - 0.012, by ) ) ) ) * fr * step( 0.72, B.y ) * step( B.y, 1.34 ); return vec2( m, bt ); }
#endif
float pSoft( vec2 u, int l ) { /* a coarse picture, rounded over 4 by 4 points: read plainly, its square points show as bars in low sun */
  vec2 z = vec2( textureSize( pMap, l ) ), q = u * z - 0.5, f = fract( q ), g = f * f, h = g * f; q -= f; vec2 w0 = ( 1.0 - 3.0 * f + 3.0 * g - h ) / 6.0, w1 = ( 4.0 - 6.0 * g + 3.0 * h ) / 6.0, w3 = h / 6.0, a = w0 + w1, b = 1.0 - a, p0 = ( q - 0.5 + w1 / a ) / z, p1 = ( q + 1.5 + w3 / b ) / z; float e = float( l );
  return a.y * ( a.x * textureLod( pMap, p0, e ).b + b.x * textureLod( pMap, vec2( p1.x, p0.y ), e ).b ) + b.y * ( a.x * textureLod( pMap, vec2( p0.x, p1.y ), e ).b + b.x * textureLod( pMap, p1, e ).b ); }
vec3 pBump( vec3 N, vec3 P, vec2 d ) { vec3 X = dFdx( P ), Y = dFdy( P ), A = cross( Y, N ), B = cross( N, X ); float D = dot( X, A ); return normalize( abs( D ) * N - sign( D ) * ( d.x * A + d.y * B ) ); }
`;
/** 1 in the cold months, for everybody at once. */
export const COLD = { value: 0 };
/** In a long dress (body) or a scarf (head). */
const lady = (n: string, kind: Part['kind']) => (kind === 'body' ? /^(woman_[ab]|w_|c_dress|girl)/ : /^(woman|w_|girl)/).test(n);
/** What a piece of cloth is: 1 a hat with the loose end of a turban, 2 the sewn hem of a scarf, 3 a shawl, 4 a winter coat. */
const wear = (n: string) => (n === 'winter_jacket' ? 4 : /_hat/.test(n) ? 1 : /_shawl$/.test(n) ? 3 : /^(woman|w_).*_opacity/.test(n) ? 2 : 0);
/** Skin, cloth and hair of a person on top of the painted textures. Clones need this again. */
export function dress(m: THREE.MeshStandardMaterial, p: Part, dye: Dye = {}) {
  const lin = (h?: number) => {
    const c = new THREE.Color(1, 1, 1);
    if (h !== undefined) c.set(h);
    return c;
  };
  const u = {
    pCold: COLD,
    pSock: { value: dye.sock ? 1 : 0 },
    pMap: { value: detailMap() },
    pCloth: { value: lin(dye.cloth) },
    pTone: { value: lin(dye.skin) },
    pTrou: { value: lin(dye.trouser ?? dye.cloth) },
    pEye: { value: p.eye },
    pAge: { value: new THREE.Vector4(dye.age ?? 0.2, dye.stubble ?? 0, dye.dust ?? 0.35, Math.random()) },
    pSat: { value: dye.sat ?? 0 },
    pPrint: { value: dye.pattern ?? 0 },
    pFringe: { value: dye.fringe ? 1 : 0 },
    pLady: { value: lady(m.name, p.kind) ? 1 : 0 },
    pWear: { value: wear(m.name) },
    pKnit: { value: lin(dye.knit) },
    pCut: { value: dye.short ? (p.eye.y > 0.5 ? p.eye.y : 1.64) * 0.525 : -1 },
    pHem: { value: dye.lap ? -1 : dye.knit === undefined ? 9 : hemOf(p) },
  };
  if (/_(hat|cap)/.test(m.name) || (p.kind === 'cloth' && !p.far)) m.side = THREE.DoubleSide;
  /* the lining shows where a cap stands off the forehead */ if (p.kind === 'cloth' && !p.far && !m.alphaTest) {
    m.map ??= blank();
    m.normalMap ??= level();
  }
  m.userData.part = p;
  m.userData.dye = dye;
  parts.set(m.name, p);
  const D = (m.defines ??= {}) as Record<string, string>;
  D['P_' + p.kind.toUpperCase()] = '';
  if (p.far) D.P_FAR = '';
  if (p.sway) D.P_SWAY = p.sway.toFixed(3); /* everything else that differs is a number, not another program: see even() */
  if (p.kind === 'head' && !p.far) m.normalScale.setScalar(1.25);
  if (p.kind === 'hair') {
    m.roughness = 0.9;
    m.normalScale?.multiplyScalar(0.35);
    m.alphaToCoverage = true;
    if (/_hair$/.test(m.name)) m.alphaTest = 0.4; /* thin strips: soft edges without mixing, so no sky shows through them */
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\n' +
          VERT +
          (p.sway ? 'uniform float gTime; uniform vec2 gWind;' : '') +
          (p.kind === 'body'
            ? 'uniform float pSat, pCold, pLady, pSock; attribute vec3 aShoe, aShoeN;'
            : p.kind === 'cloth'
              ? 'uniform float pCold, pWear;'
              : p.kind === 'head'
                ? 'uniform float pLady;'
                : ''),
      )
      .replace(
        '#include <skinning_vertex>',
        /* glsl */ `#include <skinning_vertex>
      vBd = aBd;
      #if defined( P_BODY ) && defined( USE_SKINNING )
        if ( pCold + pSock > 0.5 && aBd.w > 1.5 && aBd.w < 2.5 ) transformed += aShoe; /* closed shoes over the toes */
      #endif
      #if defined( P_CLOTH ) && defined( USE_SKINNING )
        if ( pWear == 3.0 && aBd.z < 0.0 ) transformed += vec3( 0.0, - 0.5, 0.85 ) * ( pCold > 0.5 ? 0.015 : 0.04 ) * ( 1.0 - smoothstep( 0.98, 1.30, aBd.y ) ) * smoothstep( 0.15, 0.40, aBd.y - transformed.y ); /* on the ground or bent low: it lies on the back */
      #endif
      #if defined( P_BODY ) && defined( USE_SKINNING )
        if ( pLady > 0.5 && pSat > 0.5 && abs( aBd.w ) < 0.2 && aBd.y < 0.66 && abs( aBd.x ) < 0.42 ) { /* on the ground: the skirt falls over the knees and lies around the feet */
          bool heels = pSat > 1.5; float turn = atan( aBd.x, aBd.z + 0.02 ), edge = mix( 1.34, 1.57, clamp( ( aBd.y - 0.27 ) / 0.33, 0.0, 1.0 ) ); if ( abs( turn ) < edge + 0.05 ) turn *= 1.74 / edge; /* the slits at the sides close */
          float hang = 1.0 - smoothstep( heels ? 0.20 : 0.36, heels ? mix( 0.52, 0.64, smoothstep( 0.90, 0.99, abs( sin( turn ) ) ) ) : 0.66, aBd.y ), own = fract( dot( modelMatrix[ 3 ].xz, vec2( 0.731, 0.417 ) ) ) * 6.283, bend = turn * 9.0 + 1.6 * sin( turn * 2.0 + own ), fold = sin( bend + own ) * ( 0.75 + 0.45 * sin( turn * 3.0 + own * 2.0 ) ) + 0.35 * sin( turn * 19.0 + 1.3 ); /* no two folds are alike, no two women sit alike */
          vec2 dir = vec2( sin( turn ), cos( turn ) ), ring = heels ? vec2( 0.0, 0.08 ) + dir * vec2( 0.31, 0.37 ) : vec2( 0.0, 0.14 ) + dir * vec2( 0.52, 0.37 ); /* the hem lies around the feet in the order in which it hangs on somebody who stands */
          ring += dir * ( 0.020 * sin( turn * 2.0 + own ) + 0.018 * sin( turn * 5.0 - own ) ); /* the cloth stays close to the body */
          float up = max( 0.0, aBd.y - 0.20 ); vec3 lay = vec3( ring + dir * ( 0.030 * fold - up * ( heels ? - 0.10 : 0.10 ) ), 0.0 ).xzy; lay.y = min( max( transformed.y, 0.02 ), 0.02 + 0.010 * fold + up * 0.9 );
          float lap = exp( - turn * turn * 5.0 ); if ( heels ) lay.z -= 0.09 * lap * smoothstep( 0.05, 0.22, up ); /* it sags between the knees */
          if ( ! heels ) { float in1 = clamp( up / 0.42, 0.0, 1.0 ); lay.xz = vec2( 0.0, 0.14 ) + ( ring - vec2( 0.0, 0.14 ) ) * ( 1.0 - 0.62 * in1 ) + dir * 0.022 * fold * ( 1.0 - in1 ); lay.y = 0.02 + 0.010 * fold * ( 1.0 - in1 ) + ( 0.23 - 0.02 * lap ) * sin( 1.5708 * in1 ); } /* over the knees and inwards across the lap, not up like a bowl */
          transformed = mix( transformed, lay, hang );
          vec2 side = vec2( dir.y, - dir.x ) * ( cos( bend + own ) * 0.55 ); vNormal = normalize( mix( vNormal, normalMatrix * normalize( vec3( dir.x - side.x, 0.45, dir.y - side.y ) ), hang * 0.85 ) );
        }
      #endif
      #if defined( P_SWAY ) && defined( USE_SKINNING )
        { float hem = P_SWAY < 0.5 ? ( 1.0 - smoothstep( 0.5, 0.95, aBd.y ) ) * step( 0.42, aBd.y ) * step( aBd.w, 0.5 ) * step( abs( aBd.x ), 0.3 ) : 0.0; vec3 at = ( modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz; float t = gTime * 2.3 + at.x * 1.7 + at.z * 2.1; vec2 w = vec2( sin( t + aBd.y * 9.0 + aBd.x * 6.0 ), cos( t * 0.83 + aBd.y * 7.0 + aBd.z * 5.0 ) ) * ( 0.003 + 0.0035 * min( 2.5, length( gWind ) ) ); transformed.xz += w * hem; }
      #endif`,
      );
    if (p.kind === 'head')
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n#ifdef USE_SKINNING\n/* the hem of the scarf lies on the sleeves, it does not sink into them */\nif (pLady > 0.5) { vec4 bh = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.08 * (1.0 - smoothstep(1.16, 1.32, aBd.y)) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bh.z / bh.w * gl_Position.w; }\n#endif',
      );
    if (p.kind === 'cloth')
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n#ifdef USE_SKINNING\n/* the end of a turban lies on the back, it does not sink into shirt or jacket */\nif (pWear == 1.0 && aBd.z < 0.0 && aBd.y > 0.9) { vec4 bt = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.05 * (1.0 - smoothstep(1.38, 1.46, aBd.y)) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bt.z / bt.w * gl_Position.w; }\n/* the sewn hem goes with its scarf */\nif (pWear == 2.0) { vec4 bh = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.07 * (1.0 - smoothstep(1.16, 1.32, aBd.y)) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bh.z / bh.w * gl_Position.w; }\nif (pWear == 3.0) { vec4 bw = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.06 * smoothstep(0.15, 0.40, aBd.y - transformed.y) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bw.z / bw.w * gl_Position.w; }\n/* a fold of the dress that comes through the skirt of the coat in a long step stays behind it */\nif (pWear == 4.0) { vec4 bc = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.07 * (1.0 - smoothstep(0.66, 0.8, aBd.y)) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bc.z / bc.w * gl_Position.w; }\n#endif',
      );
    if (p.kind === 'body')
      s.vertexShader = s.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (pCold + pSock > 0.5 && dot(aShoeN, aShoeN) > 0.5) objectNormal = aShoeN;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n#ifdef USE_SKINNING\n{ vec4 bq = projectionMatrix * vec4(mvPosition.xyz * (1.0 + aBack * 0.05 / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bq.z / bq.w * gl_Position.w; }\n#endif\n#ifdef USE_SKINNING\n/* in the cold a jacket lies over the shirt: what is under it stays behind the wool, also when the back bends */\nif (pCold > 0.5 && (aBd.w < 0.5 || aBd.w > 2.5 && aBd.w < 3.5) && aBd.y > 0.75) { float mid = 1.0 - smoothstep(0.13, 0.20, abs(aBd.x)); vec4 bj = projectionMatrix * vec4(mvPosition.xyz * (1.0 + 0.05 * (1.0 - mid * (1.0 - smoothstep(0.82, 0.90, aBd.y) * (1.0 - smoothstep(1.30, 1.36, aBd.y)))) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bj.z / bj.w * gl_Position.w; }\n#endif\n/* a knee that comes through the skirt in a long step stays behind the cloth */\nif (pLady > 0.5 && pSat < 0.5 && aBd.w > 2.5 && aBd.w < 3.5) { vec4 bt = projectionMatrix * vec4(mvPosition.xyz * (1.0 + 0.11 * smoothstep(0.20, 0.34, aBd.y) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bt.z / bt.w * gl_Position.w; }\n/* on the ground: of a woman shoes and ankles too, but never behind the ground */\nif (pSat > 0.5 && aBd.w < 3.5 && (aBd.w > 2.5 || pLady > 0.5 && (aBd.w > 1.5 || (aBd.w > 0.5 && aBd.y < 0.4)))) { vec4 bs = projectionMatrix * vec4(mvPosition.xyz * (1.0 + (pLady > 0.5 ? min(0.34, 1.6 * max(0.0, transformed.y)) : 0.16) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bs.z / bs.w * gl_Position.w; }',
        );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float gDay, gPlain;\n' +
          (p.kind === 'body'
            ? 'uniform float pSat;\n/* the body that throws the shadow has the skirt of somebody who stands: look above it */\n#define SHADOW_SHIFT vec3( 0.0, pLady > 0.5 && pSat > 0.5 && vBd.w < 0.5 ? 0.42 * ( 1.0 - smoothstep( 0.62, 0.80, vBd.y ) ) : 0.0, 0.0 )\n'
            : '') +
          FRAG,
      )
      .replace('#include <lights_physical_pars_fragment>', PHYS + GLOSS)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
      vec3 fp = vBd.xyz - pEye; fp.x = vBd.x; /* metres from the middle between the eyes */
      vec4 dA = texture2D( pMap, vMapUv * 3.0 );
      #ifdef P_HAIR
        { float lock = texture2D( pMap, vMapUv * vec2( 9.0, 1.0 ) ).a; pStrand = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) * 26.0; diffuseColor.rgb = diffuseColor.rgb * mix( vec3( 0.55 ), vec3( 1.25 ), lock ) + vec3( 0.0045, 0.0031, 0.0023 ) * ( 0.4 + lock ); } /* dark brown in the sun, not a black hole */
      #else
        pEyeK = step( 3.5, vBd.w ); float k1 = step( 0.5, vBd.w ) * step( vBd.w, 1.5 ), k2 = step( 1.5, vBd.w ) * step( vBd.w, 2.5 ), k3 = step( 2.5, vBd.w ) * step( vBd.w, 3.5 );
        #ifdef P_BODY
        if ( pSock > 0.5 && k2 > 0.5 ) diffuseColor.rgb = vec3( 0.17, 0.145, 0.115 ) * ( 0.75 + 0.5 * dA.r ) * ( 0.92 + 0.08 * sin( vBd.y * 900.0 ) * ( 1.0 - smoothstep( 0.2, 0.8, fwidth( vBd.y ) * 140.0 ) ) ); /* knitted socks */
        else if ( pCold > 0.5 && k2 > 0.5 ) { float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = vec3( 0.034, 0.028, 0.025 ) * ( 0.7 + 0.4 * dA.r + 1.2 * min( g, 0.25 ) ); } /* dark wool socks in dark shoes: no bare feet in the snow */
        #endif
        pSkin = k1;
        #ifdef P_HEAD
          /* painted hair is not skin: dull, with strands */
          { float hr = k1 * ( 1.0 - smoothstep( 0.02, 0.075, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) ) * ( 1.0 - step( vMapUv.x, 0.36 ) * step( max( 0.58, 0.48 + 0.55 * vMapUv.x ), vMapUv.y ) ); pSkin *= 1.0 - hr; pHairK = hr; float lock = texture2D( pMap, vMapUv * vec2( 34.0, 5.0 ) ).a; pStrand = lock * 0.8 + dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) * 14.0; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * ( 0.5 + 0.9 * lock ) + vec3( 0.0130, 0.0092, 0.0070 ) * ( 0.4 + lock ), hr ); }
          { float br = k1 * exp( -pow( ( fp.y - 0.0165 ) / 0.0075, 2.0 ) ) * ( 1.0 - smoothstep( 0.045, 0.055, abs( fp.x ) ) ) * step( 0.0, fp.z ) * ( 1.0 - smoothstep( 0.03, 0.10, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.12, 0.06, 0.036 ), br * ( 0.05 + 0.20 * texture2D( pMap, vMapUv * vec2( 40.0, 14.0 ) ).a ) ); } /* skin shows between the hairs of the brows */
          float mouth = pMouth = k1 * step( vMapUv.x, 0.36 ) * step( max( 0.58, 0.48 + 0.55 * vMapUv.x ), vMapUv.y );
          pSkin = k1 * ( 1.0 - mouth );
          diffuseColor.rgb *= 1.0 - 0.45 * mouth;
        #endif
        #ifdef P_HEAD
          if ( pFringe > 0.5 && k1 > 0.5 ) { /* parted hair under the edge of the scarf */
            float line = fp.y - ( 0.047 - 0.42 * abs( fp.x ) + 5.0 * fp.x * fp.x + 0.004 * ( texture2D( pMap, vMapUv * 31.0 ).g - 0.5 ) ), hr = smoothstep( 0.0, 0.005, line ) * step( 0.028, fp.y ); float lock = texture2D( pMap, vec2( ( abs( fp.x ) + 0.35 * fp.y ) * 42.0, fp.y * 3.0 ) ).a, part = 1.0 - smoothstep( 0.0006, 0.0018, abs( fp.x + 0.002 ) );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.020, 0.014, 0.011 ) * ( 0.5 + 1.6 * lock ) + 0.035 * part, hr ); pSkin *= 1.0 - hr; pHairK = max( pHairK, hr );
          }
        #endif
        diffuseColor.rgb *= mix( vec3( 1.0 ), pTone, pSkin ) * mix( vec3( 1.0 ), pCloth, ( 1.0 - k1 ) * ( 1.0 - k2 ) * ( 1.0 - k3 ) * ( 1.0 - pEyeK ) ) * mix( vec3( 1.0 ), pTrou, k3 );
        { float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( g ) * vec3( 1.06, 0.99, 0.93 ), 0.28 * pSkin ); diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.69, 0.615, 0.585 ), pSkin ); /* a life in mountain sun at 2500 m: browner, less pink */ }
        #ifdef P_BODY
        diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.86, 0.80, 0.70 ), pSkin ); /* the hands were painted pinker than the faces */
        {
          float cl = ( 1.0 - k1 ) * ( 1.0 - k2 ) * ( 1.0 - k3 );
          if ( pCut > 0.0 && cl > 0.5 ) { if ( vBd.y < pCut ) discard; diffuseColor.rgb *= 1.0 - 0.35 * exp( - pow( ( vBd.y - pCut - 0.02 ) / 0.0018, 2.0 ) ); }
          if ( pCut > 0.0 && k3 > 0.5 ) { diffuseColor.rgb *= 0.92 + 0.16 * step( 0.5, fract( ( vMapUv.x + vMapUv.y ) * 420.0 ) ) * ( 1.0 - smoothstep( 1.0, 3.0, vViewPosition.z ) ); diffuseColor.rgb *= 1.0 + 0.22 * exp( - pow( ( vBd.y - pCut * 0.62 ) / 0.13, 2.0 ) ) * smoothstep( 0.0, 0.06, vBd.z ); diffuseColor.rgb *= 1.0 - 0.45 * smoothstep( pCut - 0.045, pCut, vBd.y ); } /* twill, worn thighs, shade under the shirt */
          if ( pCut <= 0.0 && pLady < 0.5 ) diffuseColor.rgb *= 1.0 - 0.5 * k3 * smoothstep( 0.44, 0.60, vBd.y ); /* in the shade of the long shirt */
          if ( pPrint > 0.5 && cl > 0.5 ) { vec2 pq = vMapUv * ( pPrint > 3.5 ? 26.0 : pPrint > 2.5 ? 23.0 : pPrint > 1.5 ? 34.0 : 46.0 );
          if ( pLady > 0.5 ) { float pn = pPrint > 3.5 ? 20.0 : pPrint > 2.5 ? 17.0 : pPrint > 1.5 ? 40.0 : 28.0; pq = mix( pq, vec2( atan( vBd.z, vBd.x ) * pn / 6.28318, vBd.y * pn / 1.2 ), step( vBd.y, 1.02 ) * step( abs( vBd.x ), 0.34 ) ); /* round the skirt the print is measured in metres, joined at the side slit: the painted layout is stretched there */ }
          vec2 m = pMotif( pq, pPrint );
          if ( vViewPosition.z < 9.0 && ( pPrint < 1.5 || ( pPrint > 2.5 && pPrint < 3.5 ) ) ) { vec2 sp = pMotif( pq * 2.0 + 0.37, pPrint ); m = mix( vec2( mix( sp.x * 0.5, 0.1, smoothstep( 7.0, 9.0, vViewPosition.z ) ), 1.0 - sp.y ), m, step( 0.3, m.x ) ); } else if ( pPrint < 1.5 || ( pPrint > 2.5 && pPrint < 3.5 ) ) m.x = max( m.x, 0.1 ); /* small sprigs between the flowers; from 9 m on only their mean colour */ float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); vec3 ink = g > 0.16 ? diffuseColor.rgb * vec3( 0.32, 0.26, 0.30 ) : diffuseColor.rgb * 1.8 + vec3( 0.16, 0.13, 0.10 ); vec3 two = mix( ink.gbr, ink, 0.35 ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( ink, two, m.y ), m.x ); }
            if ( pLady > 0.5 && pSat > 0.5 ) diffuseColor.rgb = mix( diffuseColor.rgb, pTrou * 0.6, 0.75 * k3 * step( min( pTrou.r, min( pTrou.g, pTrou.b ) ), 0.98 ) ); /* what shows between the folds has the colour of the skirt, without the black cuffs */
          float up = ( pHem < 0.0 ? max( cl, k3 ) : cl ) * smoothstep( pHem - 0.003, pHem + 0.003, vBd.y ); float neck = pHem < 0.0 || pLady > 0.5 ? -1.0 : vBd.y < pHem * 1.4 ? -1.0 : pNeck( vBd.xyz, pHem ); up *= 1.0 - smoothstep( -0.0015, 0.0015, neck ); /* the collar of the shirt looks out at the neck */ pUp = up; if ( up > 0.0 ) { float g = dot( diffuseColor.rgb / max( pCloth, vec3( 0.02 ) ), vec3( 0.333 ) ); g = pHem < 0.0 ? 0.65 + 0.5 * g : mix( g, 0.82, 0.55 ); float rib = neck > -0.022 && neck < 0.0 && abs( vBd.x ) < 0.12 ? 0.5 + 0.5 * sin( atan( vBd.x, vBd.z ) * 90.0 ) : vBd.y < pHem + 0.055 ? 0.5 + 0.5 * sin( ( vBd.x + vBd.z ) * 700.0 ) : 0.5 + 0.5 * sin( vMapUv.x * 1500.0 ) * sin( vMapUv.y * 1100.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, pKnit * g * mix( 0.86, 0.7 + 0.4 * rib, 1.0 - smoothstep( 2.0, 6.0, vViewPosition.z ) ), up ); }
          diffuseColor.rgb *= 1.0 - 0.6 * cl * smoothstep( pHem - 0.03, pHem - 0.003, vBd.y ) * ( 1.0 - smoothstep( pHem - 0.003, pHem, vBd.y ) ); if ( neck > -0.024 ) diffuseColor.rgb *= 1.0 - cl * ( 0.5 * exp( - pow( ( neck - 0.002 ) / 0.004, 2.0 ) ) + 0.3 * exp( - pow( ( neck + 0.022 ) / 0.002, 2.0 ) ) ); /* the shirt lies in the shade of the hem and of the neckband */
        }
        #endif
        #ifdef P_HEAD
        if ( pLady > 0.5 ) {
          float cl = ( 1.0 - k1 ) * ( 1.0 - k2 ) * ( 1.0 - k3 ) * ( 1.0 - pEyeK );
          if ( pPrint > 0.5 && cl > 0.5 ) { vec2 m = pMotif( vMapUv * 1.7 * ( pPrint > 3.5 ? 26.0 : pPrint > 2.5 ? 23.0 : pPrint > 1.5 ? 34.0 : 46.0 ), pPrint ); float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); vec3 ink = g > 0.16 ? diffuseColor.rgb * vec3( 0.32, 0.26, 0.30 ) : diffuseColor.rgb * 1.8 + vec3( 0.16, 0.13, 0.10 ); vec3 two = mix( ink.gbr, ink, 0.35 ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( ink, two, m.y ), m.x ); }
          { float near = 1.0 - smoothstep( 3.0, 9.0, vViewPosition.z ), c1 = texture2D( pMap, vMapUv * vec2( 21.0, 6.0 ) ).b, c2 = texture2D( pMap, vMapUv * vec2( 9.0, 33.0 ) ).g; diffuseColor.rgb *= 1.0 + cl * near * ( 0.34 * ( c1 - 0.5 ) + 0.22 * ( c2 - 0.5 ) ); } /* thin crinkled cotton */
        }
        #endif
        #ifdef P_CLOTH
          if ( pWear == 2.0 ) diffuseColor.rgb *= vec3( 1.20, 1.17, 1.13 ); /* the same cloth as the scarf, painted greyer */
        #endif
        #ifndef P_FAR
        #ifdef P_HEAD
        {
          float L = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ), bare = pSkin * smoothstep( 0.03, 0.10, L );
          /* sun on nose and cheeks, uneven tone, tired skin round the eyes */
          float sun = exp( -dot( ( fp - vec3( 0.0, -0.034, 0.045 ) ) * vec3( 1.0, 0.8, 0.5 ), ( fp - vec3( 0.0, -0.034, 0.045 ) ) * vec3( 1.0, 0.8, 0.5 ) ) / 0.0003 ) + 0.8 * exp( -pow( ( abs( fp.x ) - 0.043 ) / 0.02, 2.0 ) - pow( ( fp.y + 0.038 ) / 0.017, 2.0 ) );
          diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.04, 0.86, 0.81 ), min( 1.0, sun ) * bare * ( 0.50 + 0.35 * pAge.x ) * ( 0.45 + 1.0 * texture2D( pMap, vMapUv * 3.1 + pAge.w * 1.7 ).b ) * ( 0.75 + 0.5 * fract( pAge.w * 7.0 ) ) ); /* cheeks burnt by wind and sun, patchy, more in some */
          float blot = texture2D( pMap, vMapUv * 2.3 + pAge.w ).b; diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.05, 0.99, 0.95 ) * ( 0.76 + 0.44 * blot ), bare * ( 0.55 + 0.45 * pAge.x ) ); { float fr = smoothstep( 0.70, 0.92, 1.0 - texture2D( pMap, vMapUv * 5.3 + pAge.w * 2.3 ).g ); diffuseColor.rgb *= 1.0 - vec3( 0.16, 0.24, 0.28 ) * fr * bare * min( 1.0, sun + 0.25 ); }
          float bag = exp( -pow( ( abs( fp.x ) - 0.030 ) / 0.017, 2.0 ) - pow( ( fp.y + 0.013 ) / 0.007, 2.0 ) ); diffuseColor.rgb *= 1.0 - bag * bare * ( 0.10 + 0.22 * pAge.x ) * vec3( 0.8, 1.0, 1.0 );
          float spot = smoothstep( 0.80, 0.95, 1.0 - texture2D( pMap, vMapUv * 1.7 + pAge.w * 3.1 ).g ); diffuseColor.rgb *= 1.0 - spot * bare * 0.30 * pAge.x;
          { float old = smoothstep( 0.8, 1.0, pAge.x ) * ( 1.0 - step( 0.001, pAge.y ) ); if ( old > 0.0 ) { float n = texture2D( pMap, vMapUv * 4.0 ).b, fo = pFold( fp, n ); diffuseColor.rgb *= 1.0 - bare * old * ( fo * vec3( 0.34, 0.42, 0.46 ) ); float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( g ) * vec3( 1.10, 0.97, 0.86 ), 0.22 * old * bare ); float brow = exp( -pow( ( fp.y - 0.0165 ) / 0.0085, 2.0 ) ) * step( 0.0, fp.z + 0.03 ) * ( 1.0 - smoothstep( 0.05, 0.06, abs( fp.x ) ) ) * ( 1.0 - smoothstep( 0.10, 0.26, g ) ) * pSkin; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.26, 0.24, 0.22 ), 0.6 * brow * old ); } }
          /* short stubble along jaw, chin and upper lip */
          float jaw = ( 1.0 - smoothstep( -0.092, -0.076, fp.y - 1.2 * max( 0.0, abs( fp.x ) - 0.028 ) ) ) * smoothstep( -0.150, -0.118, fp.y ) + 0.8 * exp( -pow( fp.x / 0.022, 2.0 ) - pow( ( fp.y + 0.056 ) / 0.006, 2.0 ) ); float st = texture2D( pMap, vMapUv * 26.0 ).g; diffuseColor.rgb *= 1.0 - pAge.y * clamp( jaw, 0.0, 1.0 ) * bare * vec3( 0.36, 0.33, 0.30 ) * ( 0.55 + 0.9 * ( 1.0 - st ) );
          /* a full beard keeps the lips in shade: bright ones between black hair look like bared teeth */
          if ( pAge.y > 1.05 ) { float lip = exp( -pow( fp.x / 0.034, 4.0 ) - pow( ( fp.y + 0.071 ) / 0.016, 4.0 ) ) * k1; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.34, 0.27, 0.25 ), lip ); }
          /* the ball lies in the shade of the lids */
          if ( pEyeK > 0.5 ) { float l = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ), iris = max( 1.0 - smoothstep( 0.16, 0.34, l ), smoothstep( - 0.01, 0.02, diffuseColor.b - diffuseColor.r ) * ( 1.0 - smoothstep( 0.42, 0.6, l ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.010, 0.005, 0.003 ) + min( l, 0.24 ) * l * 5.0 * vec3( 0.95, 0.42, 0.17 ), iris * 0.94 ); } /* brown eyes, no grey or blue ones */
          { float m1 = texture2D( pMap, vMapUv * 7.0 ).b - 0.5, m2 = texture2D( pMap, vMapUv * 23.0 ).g - 0.5; diffuseColor.rgb *= 1.0 + pSkin * ( vec3( 0.16, 0.26, 0.28 ) * m1 + 0.22 * m2 * ( 1.0 - smoothstep( 1.5, 6.0, vViewPosition.z ) ) ); } /* uneven skin of people who live outside */
          float lid = mix( 1.0, ( 1.0 - smoothstep( 0.0005, 0.0085, fp.y ) ) * 0.72 + 0.28, pEyeK ) * mix( 1.0, ( 1.0 - smoothstep( 0.008, 0.017, abs( abs( fp.x ) - 0.031 ) ) ) * 0.5 + 0.5, pEyeK ); diffuseColor.rgb *= lid * mix( 1.0, 0.86, pEyeK );
        }
        #endif
        #if defined( P_BODY ) || defined( P_CLOTH )
        {
          float c = 1.0 - pSkin, f = texture2D( pMap, vBd.xy * 1.6 + vBd.z ).b, hem = ( 1.0 - smoothstep( 0.05, 0.62, vBd.y ) ), kn = exp( -pow( ( vBd.y - 0.50 ) / 0.09, 2.0 ) ) * 0.5;
          float dust = clamp( ( hem + kn * k3 + 0.12 ) * ( 0.35 + 0.95 * f ), 0.0, 1.0 ) * pAge.z * c * ( 1.0 - max( 0.55, 0.75 * pCold ) * k2 ); /* leather is wiped, wool in the snow stays dark */ diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.32, 0.22 ) * ( 0.55 + 0.5 * f ), dust * 0.75 );
          #ifdef P_CLOTH
          if ( pWear == 4.0 ) { vec2 s = pSew( vBd.xyz ); diffuseColor.rgb *= ( 0.68 + 0.32 * s.x ) * ( 0.85 + 0.3 * f ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.03, 0.025, 0.02 ), s.y ); }
          #endif
          diffuseColor.rgb *= mix( 1.0, 0.86 + 0.24 * texture2D( pMap, vMapUv * 40.0 ).r, c * ( 1.0 - k2 ) );
        }
        #endif
        #endif
      #endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
      #ifdef P_HEAD
        roughnessFactor = mix( roughnessFactor, clamp( roughnessFactor * 0.94 + 0.10 * ( 1.0 - texture2D( pMap, vMapUv * 13.0 ).g ), 0.38, 0.95 ), pSkin );
        #ifdef USE_ROUGHNESSMAP
        pOcc = mix( 1.0, texelRoughness.r, min( 1.0, pSkin + pHairK ) ); pOcc = max( pOcc, 0.7 * pHairK ); /* the back of a head in the shade is dark brown, not a hole */
        #endif
        { float oil = exp( - pow( fp.x / 0.034, 2.0 ) ) * smoothstep( - 0.05, - 0.02, fp.y ) + 0.6 * exp( - pow( ( abs( fp.x ) - 0.047 ) / 0.015, 2.0 ) - pow( ( fp.y + 0.036 ) / 0.010, 2.0 ) ) + 0.9 * exp( - pow( fp.x / 0.028, 2.0 ) - pow( ( fp.y + 0.071 ) / 0.008, 2.0 ) ); roughnessFactor -= pSkin * ( 0.05 + 0.15 * min( oil, 1.0 ) ) * ( 0.6 + 0.6 * texture2D( pMap, vMapUv * 13.0 ).g ); } /* nose, forehead and lips shine a little */
        roughnessFactor = mix( roughnessFactor, 0.07, pEyeK ); roughnessFactor = mix( 0.93, roughnessFactor, min( 1.0, pSkin + pEyeK + pHairK ) ); /* a scarf painted on the head is cotton, not leather */
      #elif !defined( P_HAIR )
        roughnessFactor = mix( mix( roughnessFactor, 0.58, pSkin ), 0.9, pHairK );
      #endif`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        /* glsl */ `#include <normal_fragment_begin>
      pGeo = normal;
      #ifdef P_HAIR
        normal = nonPerturbedNormal = normalize( vNormal ); /* cards are lit like the round head, front and back alike */
      #endif
      #ifdef P_BODY
        if ( pLady > 0.5 && pSat > 0.5 && vBd.w < 0.5 && vBd.y < 0.80 ) { normal = normalize( vNormal ); vec3 see = normalize( vViewPosition ); normal = normalize( ( dot( normal, see ) < 0.0 ? - normal : normal ) + see * 0.5 ); nonPerturbedNormal = normal;
          #if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
            tbn[ 2 ] = normal;
          #endif
        } /* a skirt in folds is lit from the side one sees */
      #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
      #if !defined( P_FAR ) && !defined( P_HAIR )
      {
        vec2 q = vMapUv, qx = dFdx( q ), qy = dFdy( q ); vec2 b = vec2( 0.0 ); float near = ( 1.0 - smoothstep( 1.5, 7.0, vViewPosition.z ) );
        if ( pUp > 0.5 && pHem > 0.0 ) normal = normalize( mix( normal, nonPerturbedNormal, 0.6 ) ); /* wool hides the buttons and small creases of the shirt */
        #ifdef P_HEAD
          if ( pLady > 0.5 && vBd.w < 0.5 ) { /* the painted folds do not meet at the seams of the texture and broke the cloth into plates: soft folds of our own */
            normal = nonPerturbedNormal; vec3 B = vBd.xyz, Bx = dFdx( B ), By = dFdy( B ); vec2 k = vec2( 0.55, 0.30 ); float r = pSoft( vec2( B.x + 0.5 * B.z + 0.35 * B.y, B.y - 0.45 * B.x ) * k, 2 );
            b += ( vec2( pSoft( vec2( B.x + Bx.x + 0.5 * ( B.z + Bx.z ) + 0.35 * ( B.y + Bx.y ), B.y + Bx.y - 0.45 * ( B.x + Bx.x ) ) * k, 2 ), pSoft( vec2( B.x + By.x + 0.5 * ( B.z + By.z ) + 0.35 * ( B.y + By.y ), B.y + By.y - 0.45 * ( B.x + By.x ) ) * k, 2 ) ) - r ) * 0.02;
          }
        #endif
        #ifdef P_HEAD
          if ( near > 0.0 && pEyeK < 0.5 ) { float h = texture2D( pMap, q * 13.0 ).g; b += ( vec2( texture2D( pMap, ( q + qx ) * 13.0 ).g, texture2D( pMap, ( q + qy ) * 13.0 ).g ) - h ) * 0.00018 * pSkin * near; float h2 = texture2D( pMap, q * 5.0 ).b; b += ( vec2( texture2D( pMap, ( q + qx ) * 5.0 ).b, texture2D( pMap, ( q + qy ) * 5.0 ).b ) - h2 ) * 0.00028 * pSkin * ( 0.3 + pAge.x ) * near; }
          if ( near > 0.0 && pEyeK < 0.5 && pAge.x > 0.8 && pAge.y < 0.001 ) { vec3 fx = dFdx( fp ), fy = dFdy( fp ); float n = texture2D( pMap, q * 4.0 ).b, h = pFold( fp, n ); b -= ( vec2( pFold( fp + fx, n ), pFold( fp + fy, n ) ) - h ) * 0.0011 * smoothstep( 0.8, 1.0, pAge.x ) * pSkin * near; }
          if ( pEyeK > 0.5 ) normal = normalize( mix( normal, nonPerturbedNormal, 0.8 ) );
        #else
          float c = 1.0 - pSkin; if ( near > 0.0 && c > 0.5 ) { float h = texture2D( pMap, q * 40.0 ).r; b += ( vec2( texture2D( pMap, ( q + qx ) * 40.0 ).r, texture2D( pMap, ( q + qy ) * 40.0 ).r ) - h ) * 0.0005 * near * ( 1.0 - smoothstep( 0.25, 0.6, 40.0 * float( textureSize( pMap, 0 ).x ) * max( length( qx ), length( qy ) ) ) ); /* threads finer than a pixel would break up into dots */ }
          #ifdef P_BODY
          if ( pLady > 0.5 ) { /* the men's cloth has its own folds; round the inner leg these became stripes */ vec3 B = vBd.xyz, Bx = dFdx( B ), By = dFdy( B ); float low = ( 1.0 - smoothstep( 0.85, 1.12, B.y ) ); vec2 f0 = vec2( atan( B.x, B.z + 0.02 ) * 0.62 + pAge.w, B.y * 0.16 ), fx = vec2( atan( B.x + Bx.x, B.z + Bx.z + 0.02 ) * 0.62 + pAge.w, ( B.y + Bx.y ) * 0.16 ), fy = vec2( atan( B.x + By.x, B.z + By.z + 0.02 ) * 0.62 + pAge.w, ( B.y + By.y ) * 0.16 ); if ( abs( fx.x - f0.x ) > 1.0 || abs( fy.x - f0.x ) > 1.0 ) { fx = f0; fy = f0; }
            float g = pSoft( f0, 4 ); b += ( vec2( pSoft( fx, 4 ), pSoft( fy, 4 ) ) - g ) * 0.022 * low * c * ( 1.0 - k2 );
            vec2 w0 = vec2( B.x * 1.3 + B.z * 0.7, B.y * 2.1 - B.x * 0.8 ), wx = vec2( ( B.x + Bx.x ) * 1.3 + ( B.z + Bx.z ) * 0.7, ( B.y + Bx.y ) * 2.1 - ( B.x + Bx.x ) * 0.8 ), wy = vec2( ( B.x + By.x ) * 1.3 + ( B.z + By.z ) * 0.7, ( B.y + By.y ) * 2.1 - ( B.x + By.x ) * 0.8 ); float r = pSoft( w0, 3 ); b += ( vec2( pSoft( wx, 3 ), pSoft( wy, 3 ) ) - r ) * 0.010 * c * ( 1.0 - k2 ); }
          #endif
        #endif
        #ifdef P_CLOTH
          if ( pWear == 0.0 && near > 0.0 ) { /* soft folds: a waistcoat is worn wool, not a board */ vec3 B = vBd.xyz, Bx = dFdx( B ), By = dFdy( B ); vec2 k0 = vec2( B.x * 0.9 + B.z * 0.7, B.y * 1.5 - B.x * 0.6 ), kx = vec2( ( B.x + Bx.x ) * 0.9 + ( B.z + Bx.z ) * 0.7, ( B.y + Bx.y ) * 1.5 - ( B.x + Bx.x ) * 0.6 ), ky = vec2( ( B.x + By.x ) * 0.9 + ( B.z + By.z ) * 0.7, ( B.y + By.y ) * 1.5 - ( B.x + By.x ) * 0.6 ); float r = pSoft( k0, 3 ); b += ( vec2( pSoft( kx, 3 ), pSoft( ky, 3 ) ) - r ) * 0.02 * near; }
          if ( pWear == 4.0 ) { vec3 B = vBd.xyz, Bx = dFdx( B ), By = dFdy( B ); float r = pSoft( vec2( B.x * 1.1 + B.z * 0.6, B.y * 1.7 - B.x * 0.7 ), 3 ); b += ( vec2( pSoft( vec2( ( B.x + Bx.x ) * 1.1 + ( B.z + Bx.z ) * 0.6, ( B.y + Bx.y ) * 1.7 - ( B.x + Bx.x ) * 0.7 ), 3 ), pSoft( vec2( ( B.x + By.x ) * 1.1 + ( B.z + By.z ) * 0.6, ( B.y + By.y ) * 1.7 - ( B.x + By.x ) * 0.7 ), 3 ) ) - r ) * 0.02; /* heavy cloth hangs in soft folds */
            vec2 h = pSew( B ); b += ( vec2( pSew( B + Bx ).x, pSew( B + By ).x ) - h.x ) * 0.0035; }
        #endif
        normal = pBump( normal, - vViewPosition, b );
      }
      #endif`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
      #ifdef P_HAIR
      outgoingLight += pGloss( normal, normalize( vViewPosition ), reflectedLight.directDiffuse / max( diffuseColor.rgb, vec3( 0.004 ) ) ) - totalSpecular * 0.8;
      #else
      
        #ifdef P_HEAD
      if ( pHairK > 0.0 ) outgoingLight += pHairK * ( pGloss( normal, normalize( vViewPosition ), reflectedLight.directDiffuse / max( diffuseColor.rgb, vec3( 0.004 ) ) ) - totalSpecular * 0.85 + irradiance * vec3( 0.0085, 0.0072, 0.0062 ) * ( 0.25 + clamp( pStrand, 0.0, 1.5 ) ) ); /* the sky on the strands, so that hair in the shade is no black hole */
        #else
      outgoingLight -= totalSpecular * 0.75 * pHairK;
        #endif
        #if defined( P_HEAD ) && !defined( P_FAR )
      { vec3 oc = pow( vec3( pOcc ), vec3( 0.96, 1.0, 1.02 ) ); outgoingLight -= totalSpecular * 0.5 * pSkin + reflectedLight.indirectDiffuse * ( 1.0 - oc ) + reflectedLight.directDiffuse * 0.4 * ( 1.0 - oc ) + reflectedLight.indirectSpecular * ( 1.0 - pOcc * pOcc ) * ( 1.0 - pHairK ); } /* no sky light in the corners of eyes and nose, under the chin and under the hair; what is left there is red */
      #ifdef P_HEAD
        if ( pEyeK > 0.5 ) { vec3 see = reflect( - normalize( vViewPosition ), normalize( vNormal ) ); outgoingLight += irradiance * 0.6 * smoothstep( 0.982, 0.992, dot( see, vec3( - 0.24, 0.29, 0.927 ) ) ); } /* the sky in a wet eye: without it a look is dead */
      #endif
        #endif
      { float rim = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 ) * ( 1.0 - pSkin ) * ( 1.0 - pEyeK ); outgoingLight += totalDiffuse * rim * 0.55 * ( 1.0 - gPlain ); }
        #ifdef P_HEAD
      if ( pMouth > 0.5 ) outgoingLight = ( totalDiffuse + diffuseColor.rgb * irradiance * 0.22 + totalSpecular * 0.05 ) * vec3( 1.25, 0.95, 0.85 ); /* no sky inside an open mouth */
        #endif
      #endif
      #ifdef USE_CSM
      outgoingLight += reflectedLight.indirectDiffuse * 1.6 * ( 1.0 - gF ); /* light walls close by: no black figures in rooms */
      #endif
      { /* by night the sky draws the edge of a man, so that he stands out from a dark wall */ float dk = pow( 1.0 - gDay, 6.0 ), e = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), up = 0.4 + 0.6 * saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
        outgoingLight += dk * vec3( 0.62, 0.78, 1.0 ) * ( diffuseColor.rgb * 0.085 * up + 0.06 * e * e * e * up ); }
      #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'person';
  m.needsUpdate = true;
  return m;
}
const parts = new Map<string, Part>();
/** For a clone made elsewhere: puts skin and cloth back on, by the name of the material. */
export function under(m: THREE.Material) {
  const p = parts.get(m.name);
  return p ? dress(m as THREE.MeshStandardMaterial, p) : m;
}
const made = new Map<string, THREE.Material>();
/** The same clothes for sitting in a long dress, and back. */
export function seated(m: THREE.Material, on: 0 | 1 | 2, coat: number | null = null) {
  const u = m.userData as { part?: Part; dye?: Dye; up?: THREE.Material };
  if (!on) return u.up ?? m;
  if (u.up || u.part?.kind !== 'body') return m;
  const wool = coat === null ? {} : { knit: coat, pattern: 0, lap: true };
  /* the coat lies over the lap */ const v = dyed(m, ':sat' + on + (coat ?? ''), { ...u.dye, trouser: coat ?? u.dye?.cloth, ...wool, dust: 0.12, sat: on });
  v.userData.up = m;
  return v;
}
/** The same clothes without shoes, and back. Before seated(). */
export function socks(m: THREE.Material, on: boolean) {
  const u = m.userData as { part?: Part; dye?: Dye; shod?: THREE.Material };
  if (!on) return u.shod ?? m;
  if (u.shod || u.part?.kind !== 'body') return m;
  const v = dyed(m, ':sock', { ...u.dye, sock: true });
  v.userData.shod = m;
  return v;
}
/** The same material in other colours; shared by everybody who wears them. */
export function dyed(m: THREE.Material, key: string, d: Dye) {
  const p = m.userData.part as Part | undefined;
  if (!p) return m;
  const id = m.uuid + key;
  let v = made.get(id);
  if (v) return v;
  const c = m.clone() as THREE.MeshStandardMaterial;
  c.userData = {};
  dress(c, p, d);
  made.set(id, (v = c));
  return v;
}

// ---- faces ----
/** Bones of the face, and how the head stood when it was skinned. */
export interface FaceDef {
  head: number;
  inv: THREE.Quaternion;
  size: number;
  /** how much an eyelid bone must move for one metre of lid */ lid: number;
  eyes: number[];
  top: number[];
  low: number[];
  jaw: number;
  lip: number;
  corner: number[];
  cheek: number[];
  brow: number[];
  nose: number;
  /** lower lip middle, left, right; upper lip left, right; beside the nose left, right */ lips: number[];
  all: number[];
  mid: THREE.Vector3;
}

/** Hats that stand too high on their heads: metres down, and radians to the front. */
const LOW: [RegExp, number, number][] = [
  [/^h_(goatee|broad)_cap/, 0.024, 0.1],
  [/^h_(old|stout)_cap/, 0.016, 0.06],
  [/^man_a_hat/, 0.022, 0.04],
  [/^h_(beard|white)_hat/, 0.022, 0.05],
];
function lower(g: THREE.BufferGeometry, bind: Float32Array, M: THREE.Matrix4, down: number, tip: number) {
  const I = M.clone().invert(),
    n = bind.length / 4,
    o = new Float32Array(n * 3),
    v = new THREE.Vector3(),
    c = new THREE.Vector3(),
    q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tip);
  for (let i = 0; i < n; i++) c.add(v.fromArray(bind, i * 4));
  c.divideScalar(n);
  for (let i = 0; i < n; i++) {
    v.fromArray(bind, i * 4)
      .sub(c)
      .applyQuaternion(q)
      .add(c);
    v.y -= down;
    v.toArray(bind, i * 4);
    v.applyMatrix4(I).toArray(o, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(o, 3));
}
/** Loose scraps of a hat far below its crown, in front of the face: the cap of the boy left two at his mouth. */
function scraps(g: THREE.BufferGeometry, bind: Float32Array) {
  const x = g.index;
  if (!x) return;
  let top = -1e9;
  for (let i = 1; i < bind.length; i += 4) top = Math.max(top, bind[i]);
  const I: number[] = [];
  for (let t = 0; t < x.count; t += 3) {
    const T = [x.getX(t), x.getX(t + 1), x.getX(t + 2)];
    if (!T.every((i) => bind[i * 4 + 1] < top - 0.16 && bind[i * 4 + 2] > 0 && Math.abs(bind[i * 4]) < 0.05)) I.push(...T);
  }
  if (I.length < x.count) g.setIndex(I);
}
/** What a hat covers is pressed in under it: hair and skull came through the cloth of caps that sit low. */
function press(g: THREE.BufferGeometry, bind: Float32Array, M: THREE.Matrix4, hat: Float32Array, up: number) {
  const B = 24,
    rim = new Float32Array(B).fill(1e9);
  let cx = 0,
    cz = 0;
  const n = hat.length / 4;
  for (let i = 0; i < n; i++) {
    cx += hat[i * 4] / n;
    cz += hat[i * 4 + 2] / n;
  }
  const at = (x: number, z: number) => Math.floor((Math.atan2(x - cx, z - cz) / 6.2832 + 0.5) * B) % B;
  let top = -1e9;
  for (let i = 0; i < n; i++) {
    const k = at(hat[i * 4], hat[i * 4 + 2]);
    rim[k] = Math.min(rim[k], hat[i * 4 + 1]);
    top = Math.max(top, hat[i * 4 + 1]);
  }
  const mid = [...rim].filter((y) => y < 1e8).sort((a, b) => a - b),
    med = mid[mid.length >> 1] ?? top;
  /* the brim as one tilted ring; the loose tail of a turban does not count */ let m0 = 0,
    ms = 0,
    mc = 0,
    c = 0;
  rim.forEach((y, k) => {
    if (Math.abs(y - med) < 0.03) {
      m0 += y;
      c++;
    }
  });
  m0 /= c || 1;
  rim.forEach((y, k) => {
    const a = ((k + 0.5) / B - 0.5) * 6.2832,
      d = Math.abs(y - med) < 0.03 ? y - m0 : 0;
    ms += (2 / B) * d * Math.sin(a);
    mc += (2 / B) * d * Math.cos(a);
  });
  const p = g.attributes.position as THREE.BufferAttribute,
    o = new Float32Array(p.count * 3),
    I = M.clone().invert(),
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromArray(bind, i * 4);
    const a = Math.atan2(v.x - cx, v.z - cz),
      y0 = m0 + ms * Math.sin(a) + mc * Math.cos(a) + up,
      t = Math.min(1, Math.max(0, (v.y - y0) / 0.014));
    if (t <= 0) {
      v.fromBufferAttribute(p, i).toArray(o, i * 3);
      continue;
    }
    v.x = cx + (v.x - cx) * (1 - 0.13 * t);
    v.z = cz + (v.z - cz) * (1 - 0.13 * t);
    v.y = y0 + (v.y - y0) * (1 - 0.38 * t);
    v.applyMatrix4(I).toArray(o, i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(o, 3));
}
/** Hair cards get the normals of a round head: with their own flat ones each card mirrored sky and sun as a grey flake. */
function round(g: THREE.BufferGeometry, bind: Float32Array, M: THREE.Matrix4, mid: THREE.Vector3, size: number) {
  const n = bind.length / 4,
    o = new Float32Array(n * 3),
    v = new THREE.Vector3(),
    N = new THREE.Matrix3().setFromMatrix4(M).transpose(),
    cx = mid.x,
    cy = mid.y + 0.015 * size,
    cz = mid.z - 0.085 * size;
  for (let i = 0; i < n; i++) {
    const y = bind[i * 4 + 1] - cy;
    v.set(bind[i * 4] - cx, y < 0 ? y * 0.3 : y /* a beard is lit from the front, not from below */, bind[i * 4 + 2] - cz)
      .normalize()
      .applyMatrix3(N)
      .normalize()
      .toArray(o, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(o, 3));
}

/** Winter shoes: where each point of the front of a foot goes when a closed shoe (the smooth hull around all toes) is drawn over it, and which way it faces there. */
function shoes(g: THREE.BufferGeometry, bind: Float32Array, M: THREE.Matrix4) {
  const n = bind.length / 4,
    to = new Float32Array(n * 3),
    face = new Float32Array(n * 3),
    I = new THREE.Matrix3().setFromMatrix4(M).invert(),
    N = new THREE.Matrix3().setFromMatrix4(M).transpose(),
    old = g.attributes.normal,
    NM = new THREE.Matrix3().getNormalMatrix(M),
    v = new THREE.Vector3(),
    q = new THREE.Vector3(),
    a = new THREE.Vector3();
  let any = false;
  const dirs = Array.from({ length: 260 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 260,
      r = Math.sqrt(1 - y * y),
      t = i * 2.39996;
    return new THREE.Vector3(Math.cos(t) * r, y, Math.sin(t) * r);
  });
  for (const s of [-1, 1]) {
    const ids: number[] = [];
    let y0 = 1e9;
    for (let i = 0; i < n; i++)
      if (bind[i * 4 + 3] === SHOE && bind[i * 4] * s > 0) {
        ids.push(i);
        y0 = Math.min(y0, bind[i * 4 + 1]);
      }
    const foot = ids.filter((i) => bind[i * 4 + 1] < y0 + 0.1);
    if (foot.length < 20) continue;
    let z0 = 1e9,
      z1 = -1e9;
    for (const i of foot) {
      z0 = Math.min(z0, bind[i * 4 + 2]);
      z1 = Math.max(z1, bind[i * 4 + 2]);
    }
    const L = z1 - z0,
      front = foot.filter((i) => bind[i * 4 + 2] > z0 + L * 0.5),
      box = new THREE.Box3();
    for (const i of front) box.expandByPoint(v.set(bind[i * 4], bind[i * 4 + 1], bind[i * 4 + 2]));
    const c = box.getCenter(new THREE.Vector3());
    const h = dirs.map((d) => {
      let m = 0;
      for (const i of front)
        m = Math.max(
          m,
          v
            .set(bind[i * 4], bind[i * 4 + 1], bind[i * 4 + 2])
            .sub(c)
            .dot(d),
        );
      return m + 0.004;
    });
    any = true;
    for (const i of front) {
      const z = (bind[i * 4 + 2] - z0) / L,
        k0 = Math.min(1, Math.max(0, (z - 0.52) / 0.16)),
        k = k0 * k0 * (3 - 2 * k0);
      v.set(bind[i * 4], bind[i * 4 + 1], bind[i * 4 + 2]).sub(c);
      const l = v.length();
      if (l < 1e-4) continue;
      q.copy(v).divideScalar(l);
      let t = 1e9;
      dirs.forEach((d, j) => {
        const e = d.dot(q);
        if (e > 0.1) t = Math.min(t, h[j] / e);
      });
      a.set(0, 0, 0);
      dirs.forEach((d, j) => {
        const e = d.dot(q);
        if (e > 0.1) a.addScaledVector(d, Math.exp(-(h[j] / e - t) / 0.004));
      });
      q.multiplyScalar(t)
        .sub(v)
        .multiplyScalar(k)
        .applyMatrix3(I)
        .toArray(to, i * 3);
      v.fromBufferAttribute(old, i)
        .applyMatrix3(NM)
        .normalize()
        .lerp(a.normalize(), k)
        .applyMatrix3(N)
        .normalize()
        .toArray(face, i * 3);
    }
  }
  if (any) {
    g.setAttribute('aShoe', new THREE.BufferAttribute(to, 3));
    g.setAttribute('aShoeN', new THREE.BufferAttribute(face, 3));
  }
}

/** Works out for every vertex where it sits on the body and what it is, and dresses the materials. */
/** A long dress follows both legs softly. Without this, neighbouring points in the middle belong to different legs and the cloth folds into itself in a long step. */
function skirt(g: THREE.BufferGeometry, bind: Float32Array) {
  const ix = g.index,
    si = g.attributes.skinIndex,
    sw = g.attributes.skinWeight,
    n = bind.length / 4,
    id = new Int32Array(n).fill(-1),
    at = new Map<string, number>(),
    pts: number[][] = [];
  if (!ix) return;
  for (let i = 0; i < n; i++) {
    if (bind[i * 4 + 3] !== CLOTH || bind[i * 4 + 1] > 0.92 || Math.abs(bind[i * 4]) > 0.36) continue;
    const k = [0, 1, 2].map((c) => Math.round(bind[i * 4 + c] * 1000)).join();
    let q = at.get(k);
    if (q === undefined) {
      at.set(k, (q = pts.length));
      pts.push([]);
    }
    id[i] = q;
    pts[q].push(i);
  }
  const m = pts.length,
    near = pts.map(() => new Set<number>());
  for (let t = 0; t < ix.count; t += 3) {
    const q = [0, 1, 2].map((k) => id[ix.getX(t + k)]);
    for (const a of q) for (const b of q) if (a >= 0 && b >= 0 && a !== b) near[a].add(b);
  }
  /* two layers of one cloth stay together */
  const cell = new Map<string, number[]>(),
    key = (x: number, y: number, z: number) => `${x},${y},${z}`,
    B = (q: number, c: number) => bind[pts[q][0] * 4 + c],
    R = 0.025;
  for (let q = 0; q < m; q++) {
    const k = key(Math.floor(B(q, 0) / R), Math.floor(B(q, 1) / R), Math.floor(B(q, 2) / R));
    (cell.get(k) ?? cell.set(k, []).get(k)!).push(q);
  }
  for (let q = 0; q < m; q++)
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (let k = -1; k < 2; k++)
          for (const b of cell.get(key(Math.floor(B(q, 0) / R) + i, Math.floor(B(q, 1) / R) + j, Math.floor(B(q, 2) / R) + k)) ?? [])
            if (b !== q && Math.hypot(B(q, 0) - B(b, 0), B(q, 1) - B(b, 1), B(q, 2) - B(b, 2)) < R) near[q].add(b);
  const used: number[] = [],
    slot = new Map<number, number>();
  for (const L of pts)
    for (let c = 0; c < 4; c++) {
      const j = si.getComponent(L[0], c);
      if (sw.getComponent(L[0], c) > 0 && !slot.has(j)) {
        slot.set(j, used.length);
        used.push(j);
      }
    }
  const joints = used.length,
    list = near.map((N) => [...N]);
  if (joints < 4) return;
  let w = new Float32Array(m * joints),
    z = new Float32Array(m * joints);
  pts.forEach((L, q) => {
    for (let c = 0; c < 4; c++) {
      const j = slot.get(si.getComponent(L[0], c));
      if (j !== undefined) w[q * joints + j] += sw.getComponent(L[0], c);
    }
  });
  for (let it = 0; it < 20; it++) {
    for (let q = 0; q < m; q++) {
      const N = list[q],
        f = N.length ? 0.6 * Math.min(1, Math.max(0, (0.88 - bind[pts[q][0] * 4 + 1]) / 0.16)) : 0;
      for (let j = 0; j < joints; j++) {
        let s = 0;
        if (f) for (const b of N) s += w[b * joints + j];
        z[q * joints + j] = w[q * joints + j] * (1 - f) + (f ? (s / N.length) * f : 0);
      }
    }
    [w, z] = [z, w];
  }
  const I = new Uint16Array(n * 4),
    W = new Float32Array(n * 4);
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 4; c++) {
      I[i * 4 + c] = si.getComponent(i, c);
      W[i * 4 + c] = sw.getComponent(i, c);
    }
  pts.forEach((L, q) => {
    const top = Array.from({ length: joints }, (_, j) => j).sort((a, b) => w[q * joints + b] - w[q * joints + a]),
      fifth = joints > 4 ? w[q * joints + top[4]] : 0,
      V = top.slice(0, 4).map((j) => w[q * joints + j] - fifth),
      sum = V.reduce((s, v) => s + v, 0);
    if (sum < 1e-6) return;
    /* less the fifth weight, so that nothing jumps where the four strongest bones change */ for (const i of L)
      V.forEach((v, c) => {
        I[i * 4 + c] = used[top[c]];
        W[i * 4 + c] = v / sum;
      });
  });
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
}
export function prepare(bones: BoneDef[], full: MeshDef[], low: MeshDef[], world: Map<string, THREE.Matrix4>): FaceDef | undefined {
  const at = (n: string) => bones.findIndex((b) => b.name === 'Bip01_' + n),
    W = (i: number) => new THREE.Vector3().setFromMatrixPosition(world.get(bones[i]?.name) ?? new THREE.Matrix4());
  const head = at('Head'),
    le = at('LEye'),
    re = at('REye');
  if (head < 0 || le < 0) return undefined;
  const mid = W(le).add(W(re)).multiplyScalar(0.5),
    size = W(le).distanceTo(W(re)) / 0.062;
  const inv = new THREE.Quaternion();
  world.get(bones[head].name)!.decompose(new THREE.Vector3(), inv, new THREE.Vector3());
  inv.invert();
  let lid = 0;
  const tops = [at('LEyeBlinkTop'), at('REyeBlinkTop')];
  for (const [L, far] of [
    [full, false],
    [low, true],
  ] as [MeshDef[], boolean][]) {
    let hat: Float32Array | null = null,
      band = 0.006;
    const heads: [THREE.BufferGeometry, Float32Array, THREE.Matrix4][] = [];
    for (const m of L) {
      const g = m.geo,
        p = g.attributes.position,
        si = g.attributes.skinIndex,
        sw = g.attributes.skinWeight,
        n = p.count,
        name = ([m.mat].flat()[0] as THREE.Material).name;
      if (!si || !world.get(bones[m.joints[0]].name)) continue;
      const kind = /_head/.test(name)
        ? 'head'
        : /_body/.test(name)
          ? 'body'
          : /_(hat|cap)/.test(name)
            ? 'cloth'
            : /_opacity|_beard|_hair/.test(name) && !/^(woman_[ab]|w_)/.test(name)
              ? 'hair'
              : 'cloth';
      const M = new THREE.Matrix4().multiplyMatrices(world.get(bones[m.joints[0]].name)!, m.inv[0]),
        v = new THREE.Vector3(),
        out = new Float32Array(n * 4);
      // charts of the texture: vertices joined by triangles
      const up = Int32Array.from({ length: n }, (_, i) => i),
        root = (i: number) => {
          while (up[i] !== i) i = up[i] = up[up[i]];
          return i;
        },
        ix = g.index;
      if (ix)
        for (let i = 0; i < ix.count; i += 3) {
          const a = root(ix.getX(i));
          up[root(ix.getX(i + 1))] = a;
          up[root(ix.getX(i + 2))] = root(a);
        }
      const cls = m.joints.map((j) => {
        const b = bones[j].name;
        return /_[LR]Eye$/.test(b)
          ? 1
          : /MJaw|MNose|Tongue|Cheek/.test(b)
            ? 2
            : /Hand|Finger/.test(b)
              ? 3
              : /Foot|Toe/.test(b)
                ? 4
                : /Thigh|Calf/.test(b)
                  ? 5
                  : 0;
      });
      const sum = new Float32Array(n * 6),
        tot = new Float32Array(n),
        tongue = m.joints.findIndex((j) => /Tongue/.test(bones[j].name));
      void tongue;
      for (let i = 0; i < n; i++) {
        const r = root(i);
        tot[r]++;
        for (let c = 0; c < 4; c++) {
          const j = si.getComponent(i, c),
            w = sw.getComponent(i, c);
          sum[r * 6 + cls[j]] += w;
          if (kind === 'head' && !far && tops.includes(m.joints[j])) lid = Math.max(lid, w);
        }
      }
      const woman = /^(woman_[ab]|w_|girl)/.test(name);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(M);
        const r = root(i),
          f = (k: number) => sum[r * 6 + k] / tot[r];
        let k = CLOTH;
        if (kind === 'head') k = f(1) > 0.9 ? EYE : f(1) + f(2) > 0.02 || !woman ? SKIN : CLOTH;
        else if (kind === 'body') k = f(3) > 0.55 ? SKIN : f(4) > 0.45 ? SHOE : f(5) + f(4) > 0.75 ? TROUSER : CLOTH;
        out[i * 4] = v.x;
        out[i * 4 + 1] = v.y;
        out[i * 4 + 2] = v.z;
        out[i * 4 + 3] = k;
      }
      if (kind === 'body' && /^(woman_[ab]|w_|c_dress)/.test(name)) skirt(g, out);
      if (kind === 'body' && !far) shoes(g, out, M);
      if (kind === 'hair' && !/_hair$/.test(name)) round(g, out, M, mid, size);
      const low = LOW.find(([k]) => k.test(name));
      if (low) lower(g, out, M, low[1] * size, low[2]);
      if (/_(hat|cap)/.test(name)) scraps(g, out);
      if (/_(hat|cap)/.test(name) && !/boy/.test(name)) {
        hat = out;
        if (/^man_c/.test(name)) band = 0.036; /* its inner band sits against the forehead */
      } else if (kind === 'head' || kind === 'hair') heads.push([g, out, M]);
      g.setAttribute('aBd', new THREE.BufferAttribute(out, 4));
      for (const t of [m.mat].flat()) {
        const s = t as THREE.MeshStandardMaterial;
        dress(s, { kind, far, eye: mid, sway: kind === 'body' && !far ? 0.1 : 0 });
      }
    }
    if (hat) for (const [g, b, M] of heads) press(g, b, M, hat, band);
  }
  const all: number[] = [];
  bones.forEach((b, i) => {
    if (/Eye|Lip|lip|Mouth|Masseter|Caninus|Cheek|Nose/.test(b.name)) all.push(i);
  });
  return {
    head,
    inv,
    size,
    lid: 1 / Math.max(0.3, lid),
    eyes: [le, re],
    top: tops,
    low: [at('LEyeBlinkBottom'), at('REyeBlinkBottom')],
    jaw: at('MJaw'),
    lip: at('MUpperLip'),
    corner: [at('LMouthCorner'), at('RMouthCorner')],
    cheek: [at('LCheek'), at('RCheek')],
    brow: ['LInnerEyebrow', 'RInnerEyebrow', 'MMiddleEyebrow', 'LOuterEyebrow', 'ROuterEyebrow'].map(at),
    nose: at('MNose'),
    lips: ['MBottomLip', 'LMouthBottom', 'RMouthBottom', 'LUpperlip', 'RUpperlip', 'LCaninus', 'RCaninus'].map(at),
    all,
    mid,
  };
}

// ---- skeleton ----

/** One clip resampled to 30 fps. q: frames x bones x 4 (local), p: frames x 3 (offset of the hip bone from rest). */
export interface Clip {
  name: string;
  dur: number;
  n: number;
  loop: boolean;
  q: Float32Array;
  p: Float32Array;
  /** natural ground speed, m/s */ speed: number;
  /** gait cycles in the clip */ cycles: number;
  /** cycle phase where the left foot is furthest forward */ phase: number;
}
export interface BoneDef {
  name: string;
  parent: number;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}
interface Cloth {
  geo: THREE.BufferGeometry;
  mid?: THREE.BufferGeometry;
}
export interface MeshDef {
  geo: THREE.BufferGeometry;
  /** the same points with fewer triangles, for people a few steps away and for shadows */ mid?: THREE.BufferGeometry;
  /** a jacket: what is left to draw of the body under it */ under?: { geo: THREE.BufferGeometry; mid?: THREE.BufferGeometry };
  mat: THREE.Material | THREE.Material[];
  joints: number[];
  inv: THREE.Matrix4[];
  /** the first part with the same joints: all of these move with one skeleton */ skin?: MeshDef;
  /** first three rows of `inv` */ flat?: Float32Array;
}
/** Everything needed to make copies of a character without cloning a scene graph. */
export interface CharDef {
  bones: BoneDef[];
  /** parts of bone chains, by first and last bone */ chains?: Map<number, Int16Array>;
  meshes: MeshDef[];
  low: MeshDef[];
  /** one body that casts the shadow of all solid parts, full and low */ shade?: [THREE.BufferGeometry | null, THREE.BufferGeometry | null];
  base: THREE.Matrix4;
  height: number;
  face?: FaceDef;
  /** the skirts over crossed legs (1) and over bent knees (2) */ laps?: (THREE.BufferGeometry | undefined)[];
  /** how wide the body is along each bone, three numbers a bone */ girth?: Float32Array;
  /** the bones as plain numbers */ flat?: { parent: Int16Array; pos: Float32Array };
}

const FPS = 30;
export const CLIPS =
  'idle idle_look walk run sprint jump_start fall land crouch_idle crouch_walk punch_l punch_r kick block hit knockdown getup drive ride sit_ground sit_chair talk_a talk_b wave point carry_idle carry_walk pickup photo cheer scared_run work_dig'.split(
    ' ',
  );
const LOOPS = new Set(
  'idle idle_look walk run sprint fall crouch_idle crouch_walk block drive ride sit_ground sit_chair talk_a talk_b carry_idle carry_walk photo scared_run work_dig walk_b walk_old walk_f walk_f2 walk_fast idle_b idle_c idle_wait idle_f idle_f2 talk_c talk_d talk_e talk_f talk_f2 listen_a listen_b listen_f squat squat_talk'.split(
    ' ',
  ),
);
const NEAREST: Record<string, string> = {
  squat: 'sit_ground',
  squat_talk: 'squat',
  idle_look: 'idle',
  sprint: 'run',
  run: 'walk',
  scared_run: 'sprint',
  crouch_walk: 'walk',
  crouch_idle: 'idle',
  carry_walk: 'walk',
  carry_idle: 'idle',
  punch_r: 'punch_l',
  kick: 'punch_r',
  ride: 'drive',
  drive: 'sit_chair',
  sit_chair: 'sit_ground',
  talk_b: 'talk_a',
  talk_a: 'idle',
  point: 'wave',
  wave: 'talk_a',
  cheer: 'wave',
  pickup: 'land',
  work_dig: 'pickup',
  getup: 'land',
  knockdown: 'hit',
  hit: 'land',
  land: 'idle',
  fall: 'jump_start',
  jump_start: 'idle',
  block: 'idle',
  photo: 'idle',
  walk_b: 'walk',
  walk_old: 'walk',
  walk_f: 'walk',
  walk_f2: 'walk',
  walk_fast: 'walk',
  idle_b: 'idle',
  idle_c: 'idle',
  idle_wait: 'idle',
  idle_f: 'idle',
  idle_f2: 'idle',
  talk_c: 'talk_a',
  talk_d: 'talk_b',
  talk_e: 'talk_a',
  talk_f: 'talk_a',
  talk_f2: 'talk_b',
  listen_a: 'idle',
  listen_b: 'idle',
  listen_f: 'idle',
  nod: 'idle',
  nod_b: 'idle',
  laugh: 'talk_a',
  laugh_f: 'talk_a',
  shrug: 'idle',
  dust_off: 'idle',
  scratch: 'idle',
};
const GAIT: Record<string, number> = {
  walk: 1.45,
  run: 3.4,
  sprint: 5.6,
  crouch_walk: 1.1,
  carry_walk: 1.2,
  scared_run: 4.6,
  walk_b: 1.35,
  walk_old: 0.79,
  walk_f: 1.28,
  walk_f2: 0.86,
  walk_fast: 1.44,
};

/** Clips baked for one skeleton layout. */
export class Library {
  idx = new Map<string, number>();
  clips = new Map<string, Clip>();
  upper: Float32Array;
  /** arms and hands only */ arms: Float32Array;
  /** height of the ankle over a foot flat on the ground, as measured from the walk */ ankle = 0.1;
  private said = new Set<string>();
  constructor(
    public names: string[],
    public hip: number,
  ) {
    names.forEach((n, i) => this.idx.set(n, i));
    this.arms = Float32Array.from(names, (n) => (/Arm|Forearm|Hand|Finger/.test(n) ? 1 : /Clavicle/.test(n) ? 0.5 : 0));
    this.upper = Float32Array.from(names, (n) =>
      /Clavicle|Arm|Forearm|Hand|Finger/.test(n) ? 1 : /Neck|Head/.test(n) ? 0.7 : /Spine2/.test(n) ? 0.85 : /Spine1/.test(n) ? 0.55 : 0,
    );
  }
  get(name: string): Clip {
    let n = name;
    for (let i = 0; i < 8; i++) {
      const c = this.clips.get(n);
      if (c) return c;
      n = NEAREST[n] ?? 'idle';
      if (!this.said.has(name)) {
        this.said.add(name);
        console.info('clip missing', name, '->', n);
      }
    }
    return this.clips.values().next().value!;
  }
}

const _v = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _s = new THREE.Vector3();
/** Three numbers a corner, as they are read: many times faster to go through than the attribute itself, which is packed in the file. */
const flat = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
  const o = new Float64Array(a.count * 3);
  for (let i = 0; i < a.count; i++) {
    o[i * 3] = a.getX(i);
    o[i * 3 + 1] = a.getY(i);
    o[i * 3 + 2] = a.getZ(i);
  }
  return o;
};
/** A waistcoat hangs on the shoulders and the chest, not on the arms: with the weights of the shirt its side was torn into spikes behind a lifted arm. */
function sleeveless(m: MeshDef, bones: { name: string }[], u: number, y0: number) {
  const p = m.geo.attributes.position,
    si = m.geo.attributes.skinIndex,
    sw = m.geo.attributes.skinWeight,
    find = (k: RegExp) => m.joints.findIndex((j) => k.test(bones[j].name)),
    chest = find(/Spine2$/),
    side = m.joints.map((j) => /_([LR])_?(UpperArm|Clavicle)$/.exec(bones[j].name)),
    col = { L: find(/L_?Clavicle$/), R: find(/R_?Clavicle$/) };
  if (chest < 0 || col.L < 0 || col.R < 0) return;
  const ni = new Uint16Array(p.count * 4),
    nw = new Float32Array(p.count * 4),
    W = new Map<number, number>(),
    add = (j: number, w: number) => {
      if (w > 0) W.set(j, (W.get(j) ?? 0) + w);
    };
  for (let i = 0; i < p.count; i++) {
    /* 0 under the arm, 1 on the shoulder */ const h = Math.min(1, Math.max(0, ((p.getY(i) - y0) / u - 1.42) / 0.16));
    W.clear();
    for (let c = 0; c < 4; c++) {
      const j = si.getComponent(i, c),
        w = sw.getComponent(i, c),
        s = side[j];
      if (!s) add(j, w);
      else {
        const keep = s[2] === 'Clavicle' ? 0.35 + 0.65 * h : 0.35 * h,
          up = s[2] === 'Clavicle' ? 0 : (1 - keep) * 0.8 * h;
        add(j, w * keep);
        add(col[s[1] as 'L' | 'R'], w * up);
        add(chest, w * (1 - keep - up));
      }
    }
    const top = [...W].sort((a, b) => b[1] - a[1]).slice(0, 4),
      sum = top.reduce((a, b) => a + b[1], 0) || 1;
    top.forEach(([j, w], c) => {
      ni[i * 4 + c] = j;
      nw[i * 4 + c] = w / sum;
    });
  }
  m.geo.setAttribute('skinIndex', new THREE.BufferAttribute(ni, 4));
  m.geo.setAttribute('skinWeight', new THREE.BufferAttribute(nw, 4));
}
/** The shirt under the waistcoat follows the waistcoat. With its own arm weights it was dragged out through the armhole when an arm reached forward. */
function tuck(meshes: MeshDef[], bones: { name: string }[]) {
  const by = (k: RegExp) => meshes.find((m) => k.test(((Array.isArray(m.mat) ? m.mat[0] : m.mat) as THREE.Material).name)),
    body = by(/_body$/),
    vest = by(/_vest$/);
  if (!body || !vest || body.joints.length !== vest.joints.length) return;
  const bp = body.geo.attributes.position,
    vn = vest.geo.attributes.normal,
    bi = body.geo.attributes.skinIndex,
    bw = body.geo.attributes.skinWeight;
  if (!vn || !bi || !vest.geo.attributes.skinIndex) return;
  let y0 = 1e9,
    y1 = -1e9;
  for (const m of meshes) {
    const q = m.geo.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const y = q.getY(i);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  const u = (y1 - y0) / 1.764;
  sleeveless(vest, bones, u, y0);
  const vp = vest.geo.attributes.position,
    vi = vest.geo.attributes.skinIndex,
    vw = vest.geo.attributes.skinWeight;
  const ni = new Uint16Array(bi.count * 4),
    nw = new Float32Array(bi.count * 4),
    mix = new Map<number, number>();
  let v0 = 1e9,
    v1 = -1e9;
  for (let i = 0; i < vp.count; i++) {
    v0 = Math.min(v0, vp.getY(i));
    v1 = Math.max(v1, vp.getY(i));
  }
  // Weld the seams, then find how firmly each point follows the waistcoat and smooth that over the cloth, so no single point is left behind as a spike.
  const n = bp.count,
    near = new Int32Array(n).fill(-1),
    at = new Map<string, number>(),
    id = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const q = `${Math.round((bp.getX(i) / u) * 4000)},${Math.round((bp.getY(i) / u) * 4000)},${Math.round((bp.getZ(i) / u) * 4000)}`;
    if (!at.has(q)) at.set(q, i);
    id[i] = at.get(q)!;
  }
  const bn = body.geo.attributes.normal,
    back = new Float32Array(n),
    np = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    np[i * 3] = bp.getX(i);
    np[i * 3 + 1] = bp.getY(i);
    np[i * 3 + 2] = bp.getZ(i);
  }
  let K = new Float32Array(n);
  const ix = body.geo.index,
    links: number[] = [];
  if (ix) for (let i = 0; i < ix.count; i += 3) for (let c = 0; c < 3; c++) links.push(id[ix.getX(i + c)], id[ix.getX(i + ((c + 1) % 3))]);
  const VP = flat(vp),
    BP = flat(bp),
    V = VP.length;
  for (let i = 0; i < n; i++) {
    const x = BP[i * 3],
      y = BP[i * 3 + 1],
      z = BP[i * 3 + 2];
    let b = -1,
      bd = (0.14 * u) ** 2;
    if (y > v0 - 0.02 * u && y < v1 + 0.02 * u)
      for (let k = 0; k < V; k += 3) {
        const a = VP[k] - x,
          e = VP[k + 1] - y,
          f = VP[k + 2] - z,
          d = a * a + e * e + f * f;
        if (d < bd) {
          bd = d;
          b = k / 3;
        }
      }
    let k = 0;
    if (b >= 0) {
      const d = Math.sqrt(bd) / u,
        out = ((vp.getX(b) - x) * vn.getX(b) + (vp.getY(b) - y) * vn.getY(b) + (vp.getZ(b) - z) * vn.getZ(b)) / u,
        inside = out > -0.002,
        f = inside ? 1 - (d - 0.045) / 0.03 : 1 - d / 0.03;
      k = Math.min(1, Math.max(0, f));
    }
    near[i] = b;
    const hem = Math.min(1, Math.max(0, ((y - v0) / (v1 - v0) - 0.4) / 0.2));
    /* only chest and shoulders */ K[i] = k * hem;
    if (b >= 0)
      back[i] =
        hem *
        Math.min(1, Math.max(0, (0.13 - Math.sqrt(bd) / u) / 0.05)) *
        Math.min(1, Math.max(0, (Math.abs(x) / u - 0.06) / 0.04)) *
        Math.min(1, Math.max(0, 1 - (y - VP[b * 3 + 1]) / u / 0.012)); /* not the collar, which stands above it */
  }
  for (let t = 0; t < 5; t++) {
    const a = new Float32Array(n),
      c = new Float32Array(n);
    for (let e = 0; e < links.length; e += 2) {
      const p = links[e],
        q = links[e + 1];
      a[p] += K[q];
      c[p]++;
      a[q] += K[p];
      c[q]++;
    }
    const o = new Float32Array(n);
    for (let i = 0; i < n; i++) o[i] = c[id[i]] ? 0.4 * K[id[i]] + (0.6 * a[id[i]]) / c[id[i]] : K[id[i]];
    K = o;
  }
  for (let i = 0; i < n; i++) {
    const b = near[i],
      k = b < 0 ? 0 : K[i];
    mix.clear();
    for (let c = 0; c < 4; c++) {
      const q = bw.getComponent(i, c) * (1 - k);
      if (q > 0) mix.set(bi.getComponent(i, c), (mix.get(bi.getComponent(i, c)) ?? 0) + q);
      if (k > 0) {
        const w = vw.getComponent(b, c) * k;
        if (w > 0) mix.set(vi.getComponent(b, c), (mix.get(vi.getComponent(b, c)) ?? 0) + w);
      }
    }
    const top = [...mix].sort((p, q) => q[1] - p[1]).slice(0, 4),
      sum = top.reduce((p, q) => p + q[1], 0) || 1;
    top.forEach(([j, w], c) => {
      ni[i * 4 + c] = j;
      nw[i * 4 + c] = w / sum;
    });
    if (k > 0.2 && bn) {
      const byNeck =
        Math.min(1, Math.max(0, ((bp.getY(i) - v0) / (v1 - v0) - 0.72) / 0.1)) * Math.min(1, Math.max(0, (0.12 - Math.abs(bp.getX(i)) / u) / 0.04));
      /* the skin of the neck lies right behind the shirt */ const d = 0.012 * u * Math.min(1, (k - 0.2) / 0.5) * (1 - byNeck);
      np[i * 3] -= bn.getX(i) * d;
      np[i * 3 + 1] -= bn.getY(i) * d;
      np[i * 3 + 2] -= bn.getZ(i) * d;
    }
  }
  // Trousers under the tunic: the inner of two layers of cloth at the hips is drawn a little further away too.
  if (bn) {
    const own = Int32Array.from(id),
      piece = (i: number) => {
        while (own[i] !== i) i = own[i] = own[own[i]];
        return i;
      };
    for (let e = 0; e < links.length; e += 2) own[piece(links[e])] = piece(links[e + 1]);
    /* a fold of the tunic is no second layer: only another piece of cloth is */ let y0 = 1e9;
    for (let i = 0; i < n; i++) y0 = Math.min(y0, bp.getY(i));
    const H = 1.764 * u,
      sel: number[] = [];
    for (let i = 0; i < n; i++) {
      const h = (bp.getY(i) - y0) / H;
      if (h > 0.36 && h < 0.66 && Math.abs(bp.getX(i)) < 0.24 * u) sel.push(i);
    }
    const BN = flat(bn);
    for (const i of sel) {
      const x = BP[i * 3],
        y = BP[i * 3 + 1],
        z = BP[i * 3 + 2],
        a = BN[i * 3],
        b = BN[i * 3 + 1],
        c = BN[i * 3 + 2];
      for (const j of sel) {
        const dx = BP[j * 3] - x,
          dy = BP[j * 3 + 1] - y,
          dz = BP[j * 3 + 2] - z,
          o = (dx * a + dy * b + dz * c) / u;
        if (o < 0.004 || o > 0.07 || piece(i) === piece(j)) continue;
        if (dx * dx + dy * dy + dz * dz - (o * u) ** 2 < (0.022 * u) ** 2 && a * BN[j * 3] + b * BN[j * 3 + 1] + c * BN[j * 3 + 2] > 0.4) {
          back[i] = Math.max(back[i], 0.8);
          break;
        }
      }
    }
  }
  body.geo.setAttribute('aBack', new THREE.BufferAttribute(back, 1));
  body.geo.setAttribute('position', new THREE.BufferAttribute(np, 3));
  body.geo.setAttribute('skinIndex', new THREE.BufferAttribute(ni, 4));
  body.geo.setAttribute('skinWeight', new THREE.BufferAttribute(nw, 4));
}
/** Sleeves of the shirt under a coat lie closer to the arm: at a bent elbow they came out through the coat. */
function slim(meshes: MeshDef[], bones: BoneDef[]) {
  const nm = (m: MeshDef) => ([m.mat].flat()[0] as THREE.Material).name,
    body = meshes.find((m) => /_body$/.test(nm(m))),
    coat = meshes.find((m) => /^c_(coat|chapan)_(?!body)/.test(nm(m)));
  if (!body || !coat) return;
  const g = body.geo.attributes,
    p = g.position,
    n = g.normal,
    si = g.skinIndex,
    sw = g.skinWeight;
  if (!n || !si) return;
  const arm = body.joints.map((j) => (/UpperArm|Forearm/.test(bones[j].name) ? 1 : 0)),
    w = new Float32Array(p.count),
    at = new Map<string, number[]>(),
    o = new Float32Array(p.count * 3);
  let lo = 1e9,
    hi = -1e9;
  for (let i = 0; i < p.count; i++) {
    lo = Math.min(lo, p.getY(i));
    hi = Math.max(hi, p.getY(i));
    const q = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
    (at.get(q) ?? at.set(q, []).get(q)!).push(i);
    for (let c = 0; c < 4; c++) w[i] += sw.getComponent(i, c) * arm[si.getComponent(i, c)];
  }
  const u = (hi - lo) / 1.536;
  for (const L of at.values()) {
    /* seams move together */ let x = 0,
      y = 0,
      z = 0;
    for (const i of L) {
      x += n.getX(i);
      y += n.getY(i);
      z += n.getZ(i);
    }
    const l = Math.hypot(x, y, z) || 1;
    for (const i of L) {
      const d = 0.02 * u * Math.min(1, Math.max(0, (w[i] - 0.55) / 0.35));
      o[i * 3] = p.getX(i) - (x / l) * d;
      o[i * 3 + 1] = p.getY(i) - (y / l) * d;
      o[i * 3 + 2] = p.getZ(i) - (z / l) * d;
    }
  }
  body.geo.setAttribute('position', new THREE.BufferAttribute(o, 3));
}
/** The same body in straight trousers: the wide cloth of the legs is taken in. Everything else is shared with the first one. */
function straight(def: CharDef): CharDef {
  const take = (m: MeshDef): MeshDef => {
    const A = m.geo.attributes,
      p = A.position,
      n = A.normal,
      bd = A.aBd;
    if (!/_body$/.test(([m.mat].flat()[0] as THREE.Material).name) || !n || !bd) return m;
    const o = new Float32Array(p.count * 3),
      at = new Map<string, number[]>();
    let top = 0,
      a0 = -1,
      b0 = -1;
    for (let i = 0; i < p.count; i++) {
      top = Math.max(top, bd.getY(i));
      if (a0 < 0) a0 = i;
      else if (b0 < 0 && Math.abs(bd.getY(i) - bd.getY(a0)) > 0.3) b0 = i;
      o[i * 3] = p.getX(i);
      o[i * 3 + 1] = p.getY(i);
      o[i * 3 + 2] = p.getZ(i);
      if (bd.getW(i) !== TROUSER) continue;
      const q = `${Math.round(bd.getX(i) * 2000)},${Math.round(bd.getY(i) * 2000)},${Math.round(bd.getZ(i) * 2000)}`;
      (at.get(q) ?? at.set(q, []).get(q)!).push(i);
    }
    if (b0 < 0) return m;
    const V = (i: number, t: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => new THREE.Vector3(t.getX(i), t.getY(i), t.getZ(i)),
      unit = V(a0, p).distanceTo(V(b0, p)) / V(a0, bd).distanceTo(V(b0, bd)),
      tall = top / 1.54;
    const rings = new Float32Array(2 * 40 * 3),
      ring = (i: number, h: number) =>
        (bd.getX(i) > 0 ? 40 : 0) +
        Math.min(
          39,
          Math.max(0, Math.round(h * 60)),
        ); /* the middle of each leg, every 2.5 cm: below the knee the cloth goes towards it, for along its own folds it would tear */
    for (const [i] of at.values()) {
      const k = ring(i, bd.getY(i) / tall) * 3;
      rings[k] += p.getX(i);
      rings[k + 1] += p.getZ(i);
      rings[k + 2]++;
    }
    for (const L of at.values()) {
      let x = 0,
        y = 0,
        z = 0;
      for (const i of L) {
        x += n.getX(i);
        y += n.getY(i);
        z += n.getZ(i);
      }
      let l = Math.hypot(x, y, z) || 1;
      const h = bd.getY(L[0]) / tall;
      {
        const k = ring(L[0], h) * 3,
          c = rings[k + 2] || 1,
          a = p.getX(L[0]) - rings[k] / c,
          b = p.getZ(L[0]) - rings[k + 1] / c,
          e = Math.hypot(a, b) || 1,
          w = Math.min(1, Math.max(0, (0.46 - h) / 0.1));
        x = (x / l) * (1 - w) + (a / e) * w;
        y = (y / l) * (1 - w);
        z = (z / l) * (1 - w) + (b / e) * w;
        l = 1;
      }
      const d = unit * tall * (0.004 + 0.022 * Math.min(1, Math.max(0, (0.82 - h) / 0.3)) * Math.min(1, Math.max(0, (h - 0.16) / 0.12)));
      for (const i of L) {
        o[i * 3] -= (x / l) * d;
        o[i * 3 + 1] -= (y / l) * d;
        o[i * 3 + 2] -= (z / l) * d;
      }
    }
    const share = (g: THREE.BufferGeometry) => {
        const c = new THREE.BufferGeometry();
        for (const k in g.attributes) c.setAttribute(k, k === 'position' ? pos : g.attributes[k]);
        c.setIndex(g.index);
        c.boundingSphere = g.boundingSphere;
        c.boundingBox = g.boundingBox;
        return c;
      },
      pos = new THREE.BufferAttribute(o, 3);
    return { ...m, geo: share(m.geo), ...(m.mid ? { mid: share(m.mid) } : {}) };
  };
  return { ...def, meshes: def.meshes.map(take), low: def.low.map(take) };
}
const cutout = (m: MeshDef) => [m.mat].flat().some((t) => t.alphaTest > 0);
/** Joins the solid parts, in the space of the first one. Null when they do not share one skin. */
/** Fewer triangles over the same points: no second set of files or pictures. */
function thin(m: MeshDef, keep = 0) {
  const g = m.geo,
    ix = g.index,
    p = g.attributes.position;
  if (!ix || ix.count < (keep ? 300 : 1500) || cutout(m)) return;
  const P = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    P[i * 3] = p.getX(i);
    P[i * 3 + 1] = p.getY(i);
    P[i * 3 + 2] = p.getZ(i);
  }
  const head = /_head/.test(([m.mat].flat()[0] as THREE.Material).name),
    [I] = MeshoptSimplifier.simplify(
      Uint32Array.from(ix.array as ArrayLike<number>),
      P,
      3,
      Math.floor((ix.count * (keep || (head ? 0.5 : 0.27))) / 3) * 3,
      keep ? 0.05 : 0.02,
    );
  const q = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a);
  q.setIndex(new THREE.BufferAttribute(p.count > 65535 ? I : Uint16Array.from(I), 1));
  if (keep) m.geo = q;
  else m.mid = q;
}
const sameSkin = (a: MeshDef, b: MeshDef) =>
  a.joints.length === b.joints.length &&
  a.joints.every(
    (j, i) => j === b.joints[i] && (a.inv[i] === b.inv[i] || a.inv[i].elements.every((e, k) => Math.abs(e - b.inv[i].elements[k]) <= 1e-6 * (1 + Math.abs(e)))),
  );
function joinShade(d: MeshDef[]): THREE.BufferGeometry | null {
  const L = d.filter((m) => !cutout(m));
  if (L.length < 2 || L[0] !== d[0]) return null;
  const at = new Map(L[0].joints.map((j, i) => [j, i])),
    v = new THREE.Vector3(),
    M = new THREE.Matrix4(),
    T = new THREE.Matrix4();
  const P: number[] = [],
    J: number[] = [],
    W: number[] = [],
    I: number[] = [];
  for (const m of L) {
    if (m.joints.some((j) => !at.has(j))) return null;
    const rel = (k: number, o: THREE.Matrix4) => o.copy(L[0].inv[at.get(m.joints[k])!]).invert().multiply(m.inv[k]);
    rel(0, M);
    for (const k of [m.joints.length >> 1, m.joints.length - 1]) {
      rel(k, T);
      if (T.elements.some((e, i) => Math.abs(e - M.elements[i]) > 1e-3 * (1 + Math.abs(e)))) return null;
    }
    const g = m.geo.attributes,
      p = g.position,
      si = g.skinIndex,
      sw = g.skinWeight,
      o = P.length / 3;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(M);
      P.push(v.x, v.y, v.z);
      for (let c = 0; c < 4; c++) {
        J.push(at.get(m.joints[si.getComponent(i, c)]) ?? 0);
        W.push(sw.getComponent(i, c));
      }
    }
    const x = (m.mid ?? m.geo).index,
      n = x ? x.count : p.count;
    for (let i = 0; i < n; i++) I.push(o + (x ? x.getX(i) : i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  g.setIndex(I);
  return even(g);
}
/** A small readable copy of a picture, linear colours. */
const pix = new Map<string, Uint8ClampedArray | null>(),
  PX = 128;
function pixels(t: THREE.Texture | null) {
  if (!t?.image) return null;
  let v = pix.get(t.uuid);
  if (v !== undefined) return v;
  v = null;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = PX;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.drawImage(t.image as CanvasImageSource, 0, 0, PX, PX);
    v = x.getImageData(0, 0, PX, PX).data;
  } catch {
    /* stays with the pictures */
  }
  pix.set(t.uuid, v);
  return v;
}
const crowds = new Map<string, THREE.BufferGeometry | null>();
/** A person far away as one mesh: the colours of cloth and skin sit in its points, so it needs no picture and is drawn together with all the others. */
function crowdGeo(low: MeshDef[], mats: THREE.Material[], coat: { colour: number; hem: number } | null): THREE.BufferGeometry | null {
  const L = low.map((d, i) => ({ d, m: mats[i] as THREE.MeshStandardMaterial })).filter((q) => !cutout(q.d));
  if (!L.length || L[0].d !== low[0]) return null;
  const at = new Map(low[0].joints.map((j, i) => [j, i])),
    v = new THREE.Vector3(),
    M = new THREE.Matrix4(),
    N = new THREE.Matrix3(),
    c = new THREE.Color(),
    t = new THREE.Color();
  const P: number[] = [],
    Q: number[] = [],
    C: number[] = [],
    J: number[] = [],
    W: number[] = [],
    I: number[] = [];
  for (const { d, m } of L) {
    const part = m.userData.part as Part | undefined,
      hem = part ? hemOf(part) : 0.96;
    const px = pixels(m.map),
      dye = (m.userData.dye ?? {}) as Dye,
      g = d.geo.attributes,
      uv = g.uv,
      bd = g.aBd;
    if (!px || !uv || !bd || d.joints.some((j) => !at.has(j))) return null;
    M.copy(low[0].inv[at.get(d.joints[0])!]).invert().multiply(d.inv[0]);
    N.getNormalMatrix(M);
    const o = P.length / 3,
      n = g.position.count;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.position, i).applyMatrix4(M);
      P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(g.normal, i).applyMatrix3(N).normalize();
      Q.push(v.x, v.y, v.z);
      for (let k = 0; k < 4; k++) {
        J.push(at.get(d.joints[g.skinIndex.getComponent(i, k)]) ?? 0);
        W.push(g.skinWeight.getComponent(i, k));
      }
      const w = (x: number) => Math.min(PX - 1, Math.floor((x - Math.floor(x)) * PX)),
        e = (w(uv.getY(i)) * PX + w(uv.getX(i))) * 4;
      c.setRGB(px[e] / 255, px[e + 1] / 255, px[e + 2] / 255, THREE.SRGBColorSpace);
      const kind = bd.getW(i),
        h =
          kind === SKIN
            ? dye.skin
            : kind === CLOTH && dye.knit !== undefined && bd.getY(i) > hem
              ? dye.knit
              : kind === CLOTH
                ? dye.cloth
                : kind === TROUSER
                  ? (dye.trouser ?? dye.cloth)
                  : undefined;
      if (coat && kind === CLOTH && bd.getY(i) > coat.hem && !/_head|_hat|_cap|_ring|_cowl|_shawl/.test(m.name)) c.set(coat.colour);
      else if (h !== undefined) c.multiply(t.set(h));
      if (kind === SKIN) {
        /* as close by, see dress() */ const g = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
        c.lerp(t.setRGB(g * 1.06, g * 0.99, g * 0.93), 0.24);
        c.r *= 0.92;
        c.g *= 0.87;
        c.b *= 0.82;
      }
      if (kind !== SKIN && kind !== EYE) c.lerp(t.setRGB(0.34, 0.26, 0.18), 0.5 * (dye.dust ?? 0.35) * (1 - Math.min(1, Math.max(0, bd.getY(i) / 0.62))));
      C.push(c.r, c.g, c.b);
    }
    const x = d.geo.index,
      cut = dye.short && /_body/.test(m.name) ? (hem * 0.525) / 0.585 : -1,
      below = (i: number) => bd.getW(i) === CLOTH && bd.getY(i) < cut,
      edge = new Map<string, number>();
    /* the point where the edge from u down to d meets the hem */
    const snip = (u: number, d: number) => {
      const key = u + ',' + d;
      let j = edge.get(key);
      if (j !== undefined) return j;
      j = P.length / 3;
      edge.set(key, j);
      const t = Math.min(1, Math.max(0, (bd.getY(u) - cut) / Math.max(1e-4, bd.getY(u) - bd.getY(d)))),
        A = o + u,
        B = o + d;
      for (const [L, c] of [
        [P, 3],
        [Q, 3],
        [C, 3],
      ] as [number[], number][])
        for (let k = 0; k < c; k++) L.push(L[A * c + k] + (L[B * c + k] - L[A * c + k]) * t);
      const F = t < 0.5 ? A : B;
      for (let k = 0; k < 4; k++) {
        J.push(J[F * 4 + k]);
        W.push(W[F * 4 + k]);
      }
      return j;
    };
    for (let i = 0, k = x ? x.count : n; i + 2 < k; i += 3) {
      const T = [0, 1, 2].map((q) => (x ? x.getX(i + q) : i + q)),
        low3 = cut < 0 ? 0 : T.filter(below).length;
      if (!low3) {
        I.push(o + T[0], o + T[1], o + T[2]);
        continue;
      }
      if (low3 === 3) continue;
      const first = T.findIndex((q) => below(q) === (low3 === 1)),
        [a, b, e] = [T[first], T[(first + 1) % 3], T[(first + 2) % 3]]; /* a stands alone on its side of the hem */
      if (low3 === 2) I.push(o + a, snip(a, b), snip(a, e));
      else {
        const p = snip(b, a),
          q = snip(e, a);
        I.push(p, o + b, o + e, p, o + e, q);
      }
    }
  }
  return pack(P, Q, C, J, W, I);
}
/** Reads bones and meshes out of a loaded glb. */
function readDef(scene: THREE.Object3D, low?: THREE.Object3D | null): CharDef | null {
  // a file with clips only has no skin, so its joints load as plain nodes
  let skinned = false;
  scene.traverse((o) => {
    if ((o as THREE.Bone).isBone) skinned = true;
  });
  const joint = (o: THREE.Object3D) => (skinned ? (o as THREE.Bone).isBone : /^Bip01/.test(o.name));
  scene.updateMatrixWorld(true);
  const bones: BoneDef[] = [],
    ids = new Map<THREE.Object3D, number>();
  let base = new THREE.Matrix4(),
    first = true;
  scene.traverse((o) => {
    if (!joint(o)) return;
    const p = o.parent && ids.has(o.parent) ? ids.get(o.parent)! : -1;
    if (p < 0 && first && o.parent) {
      base = o.parent.matrixWorld.clone();
      first = false;
    }
    ids.set(o, bones.length);
    bones.push({ name: o.name, parent: p, pos: o.position.clone(), quat: o.quaternion.clone() });
  });
  if (!bones.length) return null;
  const by = new Map(bones.map((b, i) => [b.name, i]));
  const read = (root: THREE.Object3D) => {
    const r: MeshDef[] = [];
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      if (m.isSkinnedMesh) {
        const j = m.skeleton.bones.map((b) => by.get(b.name) ?? 0);
        r.push({ geo: m.geometry, mat: m.material, joints: j, inv: m.skeleton.boneInverses });
        return;
      }
      // rigid part under a bone: give it a one-bone skin
      let p: THREE.Object3D | null = m.parent;
      while (p && !by.has(p.name)) p = p.parent;
      if (!p) return;
      const n = m.geometry.attributes.position.count,
        w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) w[i * 4] = 1;
      const geo = m.geometry.clone();
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
      r.push({ geo, mat: m.material, joints: [by.get(p.name)!], inv: [p.matrixWorld.clone().invert().multiply(m.matrixWorld)] });
    });
    return r;
  };
  const meshes = read(scene),
    far = low ? read(low) : [];
  tuck(meshes, bones);
  tuck(far, bones);
  slim(meshes, bones);
  slim(far, bones);
  const world = new Map<string, THREE.Matrix4>();
  scene.traverse((o) => {
    if (by.has(o.name)) world.set(o.name, o.matrixWorld);
  });
  const face = prepare(bones, meshes, far, world),
    box = new THREE.Box3().setFromObject(scene);
  if (skinned) {
    for (const m of [...meshes, ...far]) if (/_cowl/.test(([m.mat].flat()[0] as THREE.Material).name)) outward(m.geo);
    hang(bones, meshes, world, CLOTH);
    meshes.forEach((m) => thin(m));
    far.forEach((m) => thin(m, 0.55));
    /* the far version: under 1500 */ for (const m of [...meshes, ...far])
      for (const g of [m.geo, m.mid]) if (g?.attributes.aBd) even(g, /_body/.test(([m.mat].flat()[0] as THREE.Material).name));
  }
  return { bones, meshes, low: far, base, height: Math.min(2, Math.max(1.1, box.max.y || 1.75)), face };
}

function bake(anims: THREE.AnimationClip[], def: CharDef, speeds: (n: string) => number | undefined): Library {
  // the hip is the bone whose position moves the most
  const move = new Map<string, number>();
  for (const a of anims)
    for (const t of a.tracks)
      if (t.name.endsWith('.position')) {
        let lo = 1e9,
          hi = -1e9;
        for (let i = 1; i < t.values.length; i += 3) {
          lo = Math.min(lo, t.values[i]);
          hi = Math.max(hi, t.values[i]);
        }
        for (let k = 0; k < 3; k++)
          for (let i = k; i < t.values.length; i += 3) move.set(t.name, Math.max(move.get(t.name) ?? 0, Math.abs(t.values[i] - t.values[k])));
      }
  let hip = def.bones.findIndex((b) => b.parent < 0),
    best = 1e-3;
  for (const [k, v] of move)
    if (v > best) {
      const i = def.bones.findIndex((b) => b.name + '.position' === k);
      if (i >= 0) {
        best = v;
        hip = i;
      }
    }
  const lib = new Library(
    def.bones.map((b) => b.name),
    hip,
  );
  for (const a of anims) bakeClip(lib, def, a, speeds);
  measureGaits(lib, def);
  return lib;
}
function bakeClip(lib: Library, def: CharDef, a: THREE.AnimationClip, speeds: (n: string) => number | undefined) {
  const hip = lib.hip,
    B = def.bones.length;
  const n = Math.max(2, Math.round(a.duration * FPS) + 1),
    q = new Float32Array(n * B * 4),
    p = new Float32Array(n * 3);
  const tr = new Map(a.tracks.map((t) => [t.name, (t as any).createInterpolant()]));
  def.bones.forEach((b, i) => {
    const it = tr.get(b.name + '.quaternion');
    for (let f = 0; f < n; f++) {
      const r = it ? it.evaluate(Math.min(a.duration, f / FPS)) : null,
        o = (f * B + i) * 4;
      if (r) {
        const l = 1 / Math.hypot(r[0], r[1], r[2], r[3]);
        for (let k = 0; k < 4; k++) q[o + k] = r[k] * l;
      } else b.quat.toArray(q, o);
    }
  });
  const pi = tr.get(def.bones[hip].name + '.position'),
    r0 = def.bones[hip].pos;
  for (let f = 0; f < n; f++) {
    const r = pi ? pi.evaluate(Math.min(a.duration, f / FPS)) : [r0.x, r0.y, r0.z];
    p[f * 3] = r[0] - r0.x;
    p[f * 3 + 1] = r[1] - r0.y;
    p[f * 3 + 2] = r[2] - r0.z;
  }
  lib.clips.set(a.name, { name: a.name, dur: (n - 1) / FPS, n, loop: LOOPS.has(a.name), q, p, speed: speeds(a.name) ?? 0, cycles: 1, phase: 0 });
}
/** The second file of clips: it loads while the world is built and is unpacked one clip at a time, so nothing waits for it. Until then the nearest clip of the first file stands in. */
async function more(g: Game, lib: Library, def: CharDef, speeds: (n: string) => number | undefined) {
  const gl = await g.assets.model('characters/anims2.glb');
  if (!gl) return;
  for (const a of gl.animations) {
    await new Promise((r) => setTimeout(r, 12));
    bakeClip(lib, def, a, speeds);
    if (a.name in GAIT) measureGaits(lib, def, [a.name]);
  }
}

/** Finds cycle count, phase offset and natural speed of the walking clips from the feet themselves. */
export function measureGaits(lib: Library, def: CharDef, names = Object.keys(GAIT)) {
  const r = new Rig(def, lib),
    L = r.key.L_Foot,
    R = r.key.R_Foot;
  if (L < 0 || R < 0) return;
  for (const n of names) {
    const c = lib.clips.get(n);
    if (!c) continue;
    const d: number[] = [],
      lz: number[] = [],
      rz: number[] = [],
      ly: number[] = [],
      ry: number[] = [];
    for (let f = 0; f < c.n - 1; f++) {
      r.poseAt(c, f / FPS);
      lz.push(r.mp[L * 3 + 2]);
      rz.push(r.mp[R * 3 + 2]);
      ly.push(r.mp[L * 3 + 1]);
      ry.push(r.mp[R * 3 + 1]);
      d.push(lz[f] - rz[f]);
    }
    if (n === 'walk') lib.ankle = Math.min(...ly, ...ry) / r.bs;
    const amp = Math.max(...d.map(Math.abs)) * 0.4;
    let cyc = 0,
      up = d[d.length - 1] > 0;
    for (let k = 0; k < 2; k++) {
      cyc = 0;
      for (const x of d) {
        if (!up && x > amp) {
          up = true;
          cyc++;
        } else if (up && x < -amp) up = false;
      }
    }
    c.cycles = Math.max(1, cyc);
    const per = d.length / c.cycles;
    let bi = 0,
      bv = -1e9;
    for (let f = 0; f < per; f++)
      if (d[f] > bv) {
        bv = d[f];
        bi = f;
      }
    c.phase = bi / per;
    const v: number[] = [];
    for (let f = 0; f < d.length - 1; f++) {
      const s = ly[f] < ry[f] ? lz : rz;
      v.push((s[f] - s[f + 1]) * FPS);
    }
    v.sort((a, b) => a - b);
    const med = v[Math.floor(v.length * 0.55)];
    c.speed ||= med > 0.4 ? med : GAIT[n];
  }
}

const defs = new Map<string, Promise<{ def: CharDef; lib: Library }>>();
let libP: Promise<{ lib: Library; real: boolean; manifest: any }> | null = null;
const TOP = /_(head|hat|cap|opacity|hair|beard)/;
/** The head of one file on the clothes of another. Both must stand on the same bones. */
function join(h: CharDef, w: CharDef): CharDef {
  const at = new Map(w.bones.map((b, i) => [b.name, i]));
  for (const b of h.bones) {
    const i = at.get(b.name),
      c = i === undefined ? null : w.bones[i];
    if (!c || (!/Eye|Lip|lip|Mouth|Masseter|Caninus|Cheek|Nose|Jaw|Tongue|cloth_/.test(b.name) && c.pos.distanceTo(b.pos) > 0.012)) {
      console.info('people: skeletons differ, kept whole', b.name);
      return h;
    }
  }
  const name = (m: MeshDef) => ([m.mat].flat()[0] as THREE.Material).name,
    go = (m: MeshDef): MeshDef => ({ ...m, joints: m.joints.map((j) => at.get(h.bones[j].name)!), skin: undefined, flat: undefined });
  const mix = (a: MeshDef[], b: MeshDef[]) => [...b.filter((m) => !TOP.test(name(m))), ...a.filter((m) => TOP.test(name(m))).map(go)];
  // the face keeps the bones of its own head
  const bones = w.bones.map((b) => ({ ...b }));
  for (const b of h.bones)
    if (/Eye|Lip|lip|Mouth|Masseter|Caninus|Cheek|Nose|Jaw|Tongue/.test(b.name)) {
      const c = bones[at.get(b.name)!];
      c.pos = b.pos;
      c.quat = b.quat;
    }
  const f = h.face,
    k = (i: number) => (i < 0 ? i : at.get(h.bones[i].name)!);
  const face = f && {
    ...f,
    head: k(f.head),
    eyes: f.eyes.map(k),
    top: f.top.map(k),
    low: f.low.map(k),
    jaw: k(f.jaw),
    lip: k(f.lip),
    corner: f.corner.map(k),
    cheek: f.cheek.map(k),
    brow: f.brow.map(k),
    nose: k(f.nose),
    lips: f.lips.map(k),
    all: f.all.map(k),
  };
  return { bones, meshes: mix(h.meshes, w.meshes), low: mix(h.low, w.low), base: w.base, height: h.height, face, girth: w.girth };
}
/** One more thing on him, such as glasses: a file of its own on the same bones. */
function extra(d: CharDef, x: CharDef): CharDef {
  const at = new Map(d.bones.map((b, i) => [b.name, i])),
    on = (l: MeshDef[]) => l.map((m) => ({ ...m, joints: m.joints.map((j) => at.get(x.bones[j].name) ?? 0), skin: undefined, flat: undefined }));
  return { ...d, meshes: [...d.meshes, ...on(x.meshes)], low: [...d.low, ...on(x.low)] };
}
/** Across the bones: trousers like barrels, thick sleeves and a large head made a child of every man. */
const WIDTH: [RegExp, number][] = [
    [/Thigh$/, 0.89],
    [/Calf$/, 0.85],
    [/Spine$/, 0.95],
    [/Spine1$/, 0.98],
    [/Spine2$/, 1.025],
    [/Forearm$/, 0.9],
    [/UpperArm$/, 0.98],
  ],
  HEAD = 0.94,
  COLLAR = 1.08;
function grown(d: CharDef) {
  const B = d.bones,
    g = (d.girth = new Float32Array(B.length * 3).fill(1)),
    top = B.findIndex((b) => b.name === 'Bip01_Head');
  B.forEach((b, i) => {
    const w = WIDTH.find(([k]) => k.test(b.name));
    if (w) g[i * 3 + 1] = g[i * 3 + 2] = w[1];
    if (/UpperArm$/.test(b.name)) b.pos.multiplyScalar(COLLAR);
    let k = i;
    while (k > top) k = B[k].parent;
    if (k !== top || b.name.startsWith('cloth_')) return;
    g.fill(HEAD, i * 3, i * 3 + 3);
    if (i > top) b.pos.multiplyScalar(HEAD);
  });
}
/** Real clips when the files exist, otherwise procedural ones on the stand-in skeleton. */
export function library(g: Game) {
  return (libP ??= (async () => {
    let man: any = null;
    try {
      const r = await fetch(g.assets.base + 'characters/manifest.json');
      man = r.ok ? JSON.parse(await r.text()) : null;
    } catch {
      /* not delivered yet */
    }
    if (man) {
      const gl = await g.assets.model('characters/anims.glb');
      const def = gl && readDef(gl.scene);
      if (gl && def && gl.animations.length) {
        const m = man.animations?.clips ?? man.clips ?? man.anims ?? man.animations ?? man;
        const sp = (n: string) => {
          const e = Array.isArray(m) ? m.find((x: any) => x.name === n) : m[n];
          const s = typeof e === 'number' ? e : e?.speed;
          return typeof s === 'number' && s > 0 ? s : undefined;
        };
        const lib = bake(gl.animations, def, sp);
        if (man.animations?.extra) void more(g, lib, def, sp);
        return { lib, real: true, manifest: man };
      }
      console.error('characters: manifest found but anims.glb could not be used, showing stand-ins');
    }
    const d = standinDef('man_a');
    const lib = new Library(
      d.bones.map((b) => b.name),
      0,
    );
    for (const c of standinClips(lib.names)) lib.clips.set(c.name, { ...c, loop: LOOPS.has(c.name) });
    measureGaits(lib, d);
    return { lib, real: false, manifest: null };
  })());
}
let standLib: Library | null = null;
export function character(g: Game, model: string): Promise<{ def: CharDef; lib: Library }> {
  let p = defs.get(model);
  Hang.air ??= (g.engine.uniforms?.gWind?.value as THREE.Vector2 | undefined) ?? null;
  if (!p && model.includes('+')) {
    defs.set(
      model,
      (p = Promise.all(model.split('+').map((f) => character(g, f))).then(([h, w, ...more]) => ({
        def: more.reduce((d, m) => extra(d, m.def), join(h.def, w.def)),
        lib: h.lib,
      }))),
    );
  }
  if (!p && model.endsWith('~')) defs.set(model, (p = character(g, model.slice(0, -1)).then(({ def, lib }) => ({ def: straight(def), lib }))));
  if (!p)
    defs.set(
      model,
      (p = (async () => {
        const L = await library(g);
        if (L.real) {
          const [a, b] = await Promise.all([
            g.assets.model(`characters/${model}.glb`),
            model === 'hero' || (model === 'boy' && !JSON.stringify(L.manifest).includes('boy_lod1')) ? null : g.assets.model(`characters/${model}_lod1.glb`),
          ]);
          await MeshoptSimplifier.ready;
          const def = a && readDef(a.scene, b?.scene);
          if (def && /^(hero|man_|elder|h_|c_(coat|chapan|plain)|looter|police)/.test(model)) grown(def);
          if (def) return { def, lib: L.lib };
          if (model !== 'man_a') return character(g, 'man_a');
        }
        const def = standinDef(model);
        if (!L.real) return { def, lib: L.lib };
        if (!standLib) {
          standLib = new Library(
            def.bones.map((b) => b.name),
            0,
          );
          for (const c of standinClips(standLib.names)) standLib.clips.set(c.name, { ...c, loop: LOOPS.has(c.name) });
          measureGaits(standLib, def);
        }
        return { def, lib: standLib };
      })()),
    );
  return p;
}

const LEAPS = new Set(['jump_start', 'fall']);
interface Over {
  c: Clip;
  t: number;
  w: number;
  out: boolean;
  fin: number;
  fout: number;
  loop: boolean;
  rate: number;
  upper: boolean;
  hold: boolean;
  end: number;
  done: (() => void) | null;
}
/** What moves a body that falls by its own weight; false once he stands again. */
export interface Limp {
  step(dt: number): boolean;
  end(): void;
}
export interface PlayOpts {
  loop?: boolean;
  speed?: number;
  upper?: boolean;
  fade?: number;
  fadeOut?: number;
  from?: number;
  to?: number;
  hold?: boolean;
}
const SHOULDERS = ['L_Clavicle', 'R_Clavicle', 'L_UpperArm', 'R_UpperArm'] as const,
  DEEP = 1;
const K = [
  'Pelvis',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'L_Clavicle',
  'R_Clavicle',
  'L_UpperArm',
  'L_Forearm',
  'L_Hand',
  'R_UpperArm',
  'R_Forearm',
  'R_Hand',
  'L_Thigh',
  'L_Calf',
  'L_Foot',
  'L_Toe0',
  'R_Thigh',
  'R_Calf',
  'R_Foot',
  'R_Toe0',
] as const;
export type KeyBone = (typeof K)[number];
const qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion(),
  qc = new THREE.Quaternion(),
  va = new THREE.Vector3(),
  vb = new THREE.Vector3(),
  vc = new THREE.Vector3(),
  vd = new THREE.Vector3(),
  ve = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  X = new THREE.Vector3(1, 0, 0),
  Z = new THREE.Vector3(0, 0, 1),
  I4 = new THREE.Matrix4();
const sA = new THREE.Vector3(),
  sB = new THREE.Vector3(),
  sC = new THREE.Vector3(),
  sD = new THREE.Vector3(),
  sP = new THREE.Vector3(),
  sN = new THREE.Vector3(),
  sM = new THREE.Vector3(),
  sT = [new THREE.Vector3(), new THREE.Vector3()];
/** Back swing until 0.35, through the ball at about 0.55, then home. */
const swing = (t: number, back: number, front: number) =>
  t < 0.35 ? back * smooth(t / 0.35) : t < 0.65 ? back + (front - back) * smooth((t - 0.35) / 0.3) : front * (1 - smooth((t - 0.65) / 0.35));
const smooth = (x: number) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};

/** Where a palm should be: point, finger direction and palm normal in model space. `miss` is how far off it ended. */
export interface Palm {
  p: THREE.Vector3;
  f: THREE.Vector3;
  n: THREE.Vector3;
  w: number;
  dir: number;
  grip: number;
  /** the first finger by itself: beside the trigger */ index?: number;
  miss: number;
  /** how far a target is cut back while the body still turns to it */ held: number;
  /** where the elbow points, when it must not find its own way */ elbow?: THREE.Vector3;
}
const REST = [new THREE.Vector3(0.62, -0.25, -0.74), new THREE.Vector3(-0.62, -0.25, -0.74), new THREE.Vector3(0.4, -0.75, -0.5)];
/** The elbow is a hinge about this axis of the upper arm. */
const HINGE = new THREE.Vector3(0, 0, -1),
  /** how much of the turn of a hand lies in the forearm; how far a hand turns outwards, radians */ WRING = 0.5,
  /** and how much the upper arm rolls: all of it would pull the sleeve out of the armhole */ ROLL = 0.4,
  TURN = 1.9;
const palm = (): Palm => ({ p: new THREE.Vector3(), f: new THREE.Vector3(0, 0, 1), n: new THREE.Vector3(0, -1, 0), w: 0, dir: 0, grip: 0, miss: 0, held: 0 });
interface HandFrame {
  h: number;
  inv: THREE.Quaternion;
  palm: THREE.Vector3;
  /** the turns `to` are for this grip */ grip: number;
  index: number;
  joints: { j: number; ax: THREE.Vector3; bind: THREE.Quaternion; to: THREE.Quaternion }[];
}
const SPINE = ['Spine1', 'Spine2'] as const,
  UPRIGHT = 0.13,
  GIRDLE = ['L_Clavicle', 'R_Clavicle'] as const;
const tQ = new THREE.Quaternion(),
  tR = new THREE.Quaternion(),
  tM = new THREE.Matrix4(),
  tN = new THREE.Vector3(),
  tC = new THREE.Vector3();

type Cut = 'long' | 'short';
const cutOf = (long: boolean): Cut => (long ? 'long' : 'short');
type Dressed = MeshDef & { coats?: Partial<Record<Cut, MeshDef | null>>; sewing?: Partial<Record<Cut, Promise<void>>> };
const bodyOf = (def: CharDef, far: boolean): [number, Dressed | undefined] => {
  const D = far ? def.low : def.meshes,
    i = D.findIndex((d) => /_body/.test(([d.mat].flat()[0] as THREE.Material).name));
  return [i, D[i]];
};
/** Has the jacket for this body sewn, for a woman also the long coat (she wears the short one when she sits). Call it and wait before Rig.warm(). */
export async function coats(def: CharDef, lady = false) {
  await Promise.all(
    [false, true].flatMap((far) => {
      const own = bodyOf(def, far)[1],
        shawl = (far ? def.low : def.meshes).some((q) => /_shawl/.test(([q.mat].flat()[0] as THREE.Material).name));
      return own
        ? (lady ? [true, false] : [false]).map(
            (long) =>
              ((own.sewing ??= {})[cutOf(long)] ??= jacket(own, CLOTH, long, shawl).then((d) => {
                if (d && !far) thin(d);
                (own.coats ??= {})[cutOf(long)] = d;
              })),
          )
        : [];
    }),
  );
}
function woolen(colour: number, far: boolean, eye = new THREE.Vector3(0, 1.6, 0)) {
  const key = 'jacket' + colour + +far;
  let v = made.get(key);
  if (!v) {
    const s = new THREE.MeshStandardMaterial({ name: 'winter_jacket', color: colour, roughness: 0.95, side: THREE.DoubleSide });
    dress(s, { kind: 'cloth', far, eye, sway: 0 }, { dust: 0.3 });
    made.set(key, (v = s));
  }
  return v;
}
/** A jacket near and far, to be prepared while loading. */
export async function coatSamples(def: CharDef) {
  await coats(def);
  return [false, true].flatMap((far) => {
    const d = bodyOf(def, far)[1]?.coats?.short;
    if (!d) return [];
    const m = new THREE.SkinnedMesh(d.geo, woolen(0x3a3f49, far, def.face?.mid));
    m.bind(new THREE.Skeleton([new THREE.Bone()]), I4);
    m.boundingSphere = new THREE.Sphere();
    /* it cannot be drawn without bones, nor measured with one */ m.receiveShadow = true;
    return [m];
  });
}
/** An animated person. Bones are kept in model space outside the scene graph, so moving the root is free and posing can run at a lower rate. */
export class Rig {
  full: THREE.SkinnedMesh[] = [];
  low: THREE.SkinnedMesh[] = [];
  key = {} as Record<KeyBone, number>;
  /** model-space positions and rotations after the last pose */ mp: Float32Array;
  mq: Float32Array;
  private lq: Float32Array;
  private pose: Float32Array;
  private px = 0;
  private py = 0;
  private pz = 0;
  private li: Int16Array;
  private hip: number;
  private bones: THREE.Bone[];
  private sk: THREE.Skeleton[] = [];
  private dirty: boolean[] = [];
  private kids: Int16Array[] = [];
  private skip: Uint8Array;
  private bp = new THREE.Vector3();
  private bq = new THREE.Quaternion();
  bs = 1;
  private mods: (THREE.Quaternion | undefined)[] = [];
  private over: Over[] = [];
  // locomotion inputs
  speed = 0;
  crouch = 0;
  carry = 0;
  scared = 0;
  back = false;
  idle = 'idle';
  phase = Math.random();
  private idleT = Math.random() * 5;
  lod = -1;
  /** radians: roll into turns, forward lean, walking direction relative to the facing */ roll = 0;
  pitch = 0;
  legYaw = 0;
  lookYaw = 0;
  lookPitch = 0;
  aimPitch = 0;
  /** the chest leans to his right, radians */ tilt = 0;
  /** feet: ground height under each foot relative to the root, and its normal in model space */
  ikOn = 0;
  footY = [0, 0];
  footN = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)];
  private fy = [0, 0];
  private drop = 0;
  /** model-space hand targets, weight 0..1 */ handT = [new THREE.Vector3(), new THREE.Vector3()];
  handW = [0, 0];
  /** model-space ankle targets with the sole level, for pedals and footrests */ footT = [new THREE.Vector3(), new THREE.Vector3()];
  footW = [0, 0];
  /** palms on things (activities), and a bend of the back in radians */ palms: [Palm, Palm] = [palm(), palm()];
  bend = 0;
  /** working stance 0..1: left foot forward under the chest, hips back and low */ step = 0;
  /** leg swing for a kick, 0..1 through the motion, per leg */ kick = [0, 0];
  private hf: (HandFrame | null)[] = [null, null];
  /** skirt and scarf, on bones after the last one of the body */ private cloth: Hang | null;
  private body: number;
  /** Takes over the finished pose, before face and skirt: a body that falls (combat/fall.ts). */ limp: ((dt: number) => void) | null = null;
  /** breath, cold, a start and what the face shows: actors/alive.ts */ vital = new Vital();
  private fine = false;
  /** mouth shapes of the words he speaks, handed in anew each frame */ words: Mien | null = null;
  onStep: ((left: boolean) => void) | null = null;
  freeze = 0;
  /** blows taken and given */ jolt = new Jolt();
  /** ready to fight, 0..1: one foot forward, knees soft */ fight = 0;
  /** the hips this far down while the feet stay, metres */ squat = 0;
  /** an action of the whole body runs (jump, landing, climb, door, picking up, sitting down, getting in, a blow), 0..1: whatever is added on top of the pose fades out with it */ busy = 0;
  /** the body goes down by so many metres while the feet stay on their targets */ sink = 0;
  /** down on the right knee, 0..1; the hands stay free */ kneel = 0;
  /** how this person walks: the clip, how far beyond its own speed it may go before he runs, how much the arms swing 0..1, a bent back in radians */ walk =
    'walk';
  pace = 1;
  swing = 1;
  stoop = 0;
  /** 0..1: stands and swings the arms like this near the camera too */ manner = 0;
  /** where the hands are while there is nothing to do: one on the strap of the bag, or both behind the back */ atEase: '' | 'strap' | 'back' = '';
  private easeW = 0;
  private eased: Palm[] | null = null;
  /** direction of the root in the world, so that the feet can keep their place on the ground; null: they don't */ heading: number | null = null;
  /** in the air or in a move of the whole body: the feet go with the clip */ loose = false;
  /** something else moves his body, into a car: with recorded steps he just stands */ still = false;
  private was: number | null = null;
  private wasX = 0;
  private wasZ = 0;
  private spin = 0;
  /** for each foot, all in the world: how far from its place in the clip (x, z, turn a), held to a spot (px, pz, pa), and a step from (sx, sz, sa), t 0..1 */ private held =
    [0, 1].map(() => ({ x: 0, z: 0, a: 0, on: false, t: 1, px: 0, pz: 0, pa: 0, wx: 0, wz: 0, sx: 0, sz: 0, sa: 0 }));
  constructor(
    public def: CharDef,
    public lib: Library,
    public root: THREE.Group = new THREE.Group(),
  ) {
    const n = def.bones.length,
      first = def.bones.findIndex((b) => b.name.startsWith('cloth_'));
    this.cloth = Hang.of(def);
    this.body = first < 0 ? n : first;
    this.mp = new Float32Array(n * 3);
    this.mq = new Float32Array(n * 4);
    this.lq = new Float32Array(n * 4);
    this.li = Int16Array.from(def.bones, (b) => lib.idx.get(b.name) ?? -1);
    this.pose = new Float32Array(lib.names.length * 4);
    def.bones.forEach((b, i) => b.quat.toArray(this.lq, i * 4));
    this.hip = Math.max(
      0,
      def.bones.findIndex((b) => b.name === lib.names[lib.hip]),
    );
    this.bones = def.bones.map(() => new THREE.Bone());
    /* only to count them: matrices() works them out */ def.flat ??= {
      parent: Int16Array.from(def.bones, (b) => b.parent),
      pos: Float32Array.from(def.bones.flatMap((b) => b.pos.toArray())),
    };
    for (const k of K) this.key[k] = def.bones.findIndex((b) => b.name === 'Bip01_' + k || b.name === k);
    const s = new THREE.Vector3();
    def.base.decompose(this.bp, this.bq, s);
    this.bs = s.y || 1;
    for (let i = 0; i < this.body; i++) {
      const r: number[] = [];
      for (let j = i + 1; j < this.body; j++) {
        let p = def.bones[j].parent;
        while (p > i) p = def.bones[p].parent;
        if (p === i) r.push(j);
      }
      this.kids.push(Int16Array.from(r));
    }
    this.skip = Uint8Array.from(lib.names, (x) => (/Finger|Eye|Jaw|Lip|lip|Tongue|Mouth|Masseter|Caninus|Cheek|Nose|Toe/.test(x) ? 1 : 0));
    // one skeleton for all parts with the same joints, else every garment would send the same bones to the graphics chip again
    const parts = [...def.meshes, ...def.low],
      made = new Map<MeshDef, THREE.Skeleton>(),
      skeleton = (m: MeshDef) => {
        const d = (m.skin ??= parts.find((o) => o === m || sameSkin(o, m))!);
        let sk = made.get(d);
        if (sk) return sk;
        made.set(
          d,
          (sk = new THREE.Skeleton(
            d.joints.map((j) => this.bones[j]),
            d.inv,
          )),
        );
        const i = this.sk.length,
          one = sk;
        this.sk.push(sk);
        this.dirty.push(true);
        frames.join(
          () => this.root,
          sk,
          () => {
            if (!this.dirty[i]) return false;
            this.dirty[i] = false;
            this.matrices(d, one.boneMatrices!);
            return true;
          },
        );
        return sk;
      };
    const mk = (d: MeshDef[], out: THREE.SkinnedMesh[]) => {
      for (const m of d) {
        const me = new THREE.SkinnedMesh(m.geo, m.mat as THREE.Material);
        frames.bind(me, skeleton(m));
        me.matrixAutoUpdate = false;
        me.castShadow = me.receiveShadow = true;
        me.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);
        me.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2, -0.6, -1.2), new THREE.Vector3(1.2, 2.2, 1.2));
        out.push(me);
        this.root.add(me);
      }
    };
    mk(def.meshes, this.full);
    mk(def.low, this.low);
    def.shade ??= [joinShade(def.meshes), joinShade(def.low)];
    def.shade.forEach((g, i) => {
      const L = i ? this.low : this.full;
      if (!g) return;
      const me = new THREE.SkinnedMesh(g, SHADE);
      me.name = 'shade';
      frames.bind(me, L[0].skeleton);
      me.matrixAutoUpdate = false;
      me.castShadow = true;
      me.boundingSphere = L[0].boundingSphere;
      me.boundingBox = L[0].boundingBox;
      me.raycast = () => {};
      this.shade[i] = me;
      this.root.add(me);
    });
    if (def.girth) this.girth = def.girth.slice();
    this.setLod(0);
  }
  private shade: (THREE.SkinnedMesh | null)[] = [null, null];
  /** Hair made of cards is cut out by its picture, so it casts its own shadow. */
  private hair(m: THREE.SkinnedMesh) {
    return [m.material].flat().some((t) => t.alphaTest > 0) && (m.geometry.index?.count ?? 0) > 25000;
  }
  /** Shadow on or off. */
  cast(on: boolean) {
    const [a, b] = this.shade,
      full = !!this.full[0]?.visible,
      light = !this.near && !!b;
    /* a few steps away the light body throws the shadow */ [this.full, this.low].forEach((L, i) => {
      const s = this.shade[i];
      for (const m of L) m.castShadow = on && (!s || (this.hair(m) && this.near));
    });
    if (a) a.visible = on && full && !light;
    const far = this.crowd;
    if (b) b.visible = !far && on && (full ? light : !!this.low[0]?.visible);
    if (far) far.cast = on && (!full || light);
  }
  /** 0 full, 1 reduced, 2 hidden. */
  setLod(l: number, shadow = true) {
    if (l === this.lod) {
      return;
    }
    this.lod = l;
    const low = l === 1 && this.low.length > 0;
    for (const m of this.full) m.visible = l < 2 && !low;
    for (const m of this.low) m.visible = low && !this.crowd;
    if (this.crowd) this.crowd.on = low;
    this.cast(shadow);
    this.root.visible = l < 2;
  }
  private crowd: Far | null = null;
  /** From now on drawn with everybody else when far away. Call it when the clothes are on; `id` names file and colours. */
  asCrowd(id: string) {
    const L = this.low;
    if (!L.length || this.crowd) return;
    let g: THREE.BufferGeometry | null | undefined;
    if (this.wool) id += ':' + this.wool.colour;
    g = crowds.get(id);
    if (g === undefined)
      crowds.set(
        id,
        (g = crowdGeo(
          this.def.low.map((d, i) => ({ ...d, geo: this.clothOf(i, 1).geo })),
          L.map((m) => [m.material].flat()[0]),
          this.wool,
        )),
      );
    if (!g) return;
    const d = this.def.low[0].skin!;
    this.crowd = throng()?.join(id, g, this.root, (out, at) => this.matrices(d, out, at)) ?? null;
    if (!this.crowd) return;
    const l = this.lod;
    this.lod = -1;
    this.setLod(l);
  }
  /** Drawn on his own again when far away: for clothes that nobody else wears. */
  apart() {
    if (!this.crowd) return;
    this.crowd.leave();
    this.crowd = null;
    const l = this.lod;
    this.lod = -1;
    this.setLod(l);
  }
  private near = true;
  /** Every triangle for a person close by, the thinner body a few steps away. */
  setNear(on: boolean) {
    if (on === this.near) return;
    this.near = on;
    this.def.meshes.forEach((_, i) => {
      const m = this.full[i],
        d = this.clothOf(i);
      if (d.mid && (m.geometry === (on ? d.mid : d.geo) || (this.lap && i === this.lapBody))) m.geometry = on ? d.geo : d.mid;
    });
    for (const w of this.worn) w.m.geometry = on ? w.geo : (w.mid ?? w.geo);
    this.bareLap();
  }
  /** the jacket and the body under it, which has lost what nobody can see */ private worn: {
    m: THREE.SkinnedMesh;
    geo: THREE.BufferGeometry;
    mid?: THREE.BufferGeometry;
  }[] = [];
  private wool: { colour: number; hem: number } | null = null;
  private coat: THREE.SkinnedMesh[] = [];
  private bare: THREE.SkinnedMesh[] = [];
  /** Puts a thick jacket on over the shirt, or a long coat over a dress, or takes it off (null). Before asCrowd() it also shows far away. The jacket has to be there already: see coats(). */
  warm(colour: number | null, long = false) {
    this.wool = colour === null ? null : { colour, hem: long ? LONG : HEM };
    for (const m of this.coat) frames.strip(m);
    this.coat.length = 0;
    for (const { m } of this.worn) {
      const i = this.full.indexOf(m),
        d = i < 0 ? null : this.clothOf(i);
      if (d) m.geometry = this.near ? d.geo : (d.mid ?? d.geo);
    }
    this.worn.length = 0;
    for (const m of this.bare) m.layers.set(0);
    this.bare.length = 0;
    if (colour === null) return;
    [this.full, this.low].forEach((L, far) => {
      const [i, own] = bodyOf(this.def, !!far),
        d = own?.coats?.[cutOf(long)];
      if (!d) return;
      const v = woolen(colour, !!far, this.def.face?.mid);
      const m = new THREE.SkinnedMesh(d.geo, v);
      m.name = 'jacket';
      frames.bind(m, L[i].skeleton);
      m.matrixAutoUpdate = false;
      m.receiveShadow = true;
      /* the body under it throws the shadow */ m.boundingSphere = L[i].boundingSphere;
      m.boundingBox = L[i].boundingBox;
      L[i].add(m);
      this.coat.push(m);
      if (!far) {
        this.worn.push({ m, geo: d.geo, mid: d.mid });
        if (d.under) this.worn.push({ m: L[i], ...d.under });
        for (const w of this.worn) w.m.geometry = this.near ? w.geo : (w.mid ?? w.geo);
        this.bareLap();
      }
    });
    for (const m of this.full)
      if (/_vest/.test([m.material].flat()[0].name)) {
        m.layers.disableAll();
        this.bare.push(m);
      }
  }
  private lap: THREE.SkinnedMesh | null = null;
  private lapBody = -1;
  /** The body without its standing skirt, while the lap is covered by its own cloth. */
  private bareLap() {
    const m = this.full[this.lapBody];
    if (!this.lap || !m) return;
    m.geometry = unskirted(m.geometry);
    for (const w of this.worn) if (w.m !== m) w.m.geometry = unskirted(w.m.geometry, WAIST - 0.12); /* the skirt of her coat came through too */
  }
  /** Lays the skirt over crossed legs (1) or the knees of somebody on her heels (2), or takes it away (0). After setMaterial(): it wears the cloth of the body. False while the cloth is not ready. */
  cover(on: 0 | 1 | 2): boolean {
    if (!on) {
      const m = this.full[this.lapBody];
      if (this.lap) {
        frames.strip(this.lap);
        this.lap = null;
        const d = this.clothOf(this.lapBody),
          w = this.worn.find((q) => q.m === m) ?? { geo: d.geo, mid: d.mid };
        m.geometry = this.near ? w.geo : (w.mid ?? w.geo);
        for (const q of this.worn) q.m.geometry = this.near ? q.geo : (q.mid ?? q.geo);
      }
      return true;
    }
    if (this.lap) return true;
    const i = (this.lapBody = this.def.meshes.findIndex((d) => /_body$/.test(([d.mat].flat()[0] as THREE.Material).name))),
      m = this.full[i],
      d = this.def;
    if (!m) return true;
    const g = d.laps?.[on];
    if (!g) return false;
    const me = (this.lap = new THREE.SkinnedMesh(g, m.material));
    me.name = 'lap';
    frames.bind(me, m.skeleton);
    me.matrixAutoUpdate = false;
    me.boundingSphere = m.boundingSphere;
    me.boundingBox = m.boundingBox;
    me.receiveShadow = true;
    me.castShadow = false;
    m.add(me);
    this.bareLap();
    return true;
  }
  private static sewn = 0;
  /** by body: other heads on it change nothing */ private static laps = new Map<
    string,
    { g?: THREE.BufferGeometry; work: Generator<void, THREE.BufferGeometry> }
  >();
  /** Works on the cloth of this body, a little in each frame; true when it is ready. */
  sewLap(on: 1 | 2): boolean {
    const d = this.def,
      i = d.meshes.findIndex((q) => /_body$/.test(([q.mat].flat()[0] as THREE.Material).name));
    if (d.laps?.[on] || i < 0) return true;
    const k = ([d.meshes[i].mat].flat()[0] as THREE.Material).name + d.height.toFixed(2) + ':' + on;
    let q = Rig.laps.get(k);
    if (!q) Rig.laps.set(k, (q = { work: Rig.sew(d, this.lib, i, on) }));
    if (!q.g) {
      const now = performance.now();
      if (now - Rig.sewn < 10) return false;
      Rig.sewn = now;
      const r = q.work.next();
      if (r.done) q.g = r.value;
    }
    if (q.g) (d.laps ??= [])[on] = q.g;
    return !!q.g;
  }
  /** The skirt of this body, dropped over its own legs. Once for each body. */
  private static *sew(def: CharDef, lib: Library, body: number, on: 1 | 2): Generator<void, THREE.BufferGeometry> {
    const r = new Rig(def, lib);
    void r.play(on === 2 ? 'squat' : 'sit_ground', { loop: true, fade: 0 });
    for (let i = 0; i < 8; i++) r.update(1 / 10);
    const me = r.full[body],
      g = def.meshes[body].geo.attributes;
    me.skeleton.update();
    me.bindMatrix.identity(); /* it is measured here, not drawn */
    const ring = waist(g.aBd as THREE.BufferAttribute, (i, v) => {
        v.fromBufferAttribute(g.position as THREE.BufferAttribute, i);
        me.applyBoneTransform(i, v);
      }),
      at = (k: KeyBone) => r.bone(k, new THREE.Vector3()),
      L: Limb[] = [];
    for (const s of ['L', 'R'] as const) {
      const a = at(`${s}_Thigh`),
        b = at(`${s}_Calf`),
        c = at(`${s}_Foot`);
      L.push({ a, b, r: 0.125 }, { a: b, b: c, r: 0.11 }, { a: c, b: at(`${s}_Toe0`), r: 0.08 });
    }
    const j = def.meshes[body].joints.findIndex((b) => def.bones[b].name === 'Bip01_Pelvis' || def.bones[b].name === 'Pelvis'),
      hip = new THREE.Matrix4().fromArray(me.skeleton.boneMatrices!, Math.max(0, j) * 16).invert();
    r.dispose();
    return worn(yield* drape(ring, L, on === 2), g, Math.max(0, j), hip);
  }
  setMaterial(f: (m: THREE.Material) => THREE.Material) {
    for (const m of [...this.full, ...this.low]) m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material);
    this.wear();
  }
  /** Bodies in a jumper that is cloth of its own, by their place in `full` and `low`. */ private knits: [Cloth[], Cloth[]] = [[], []];
  private clothOf(i: number, far = 0): Cloth {
    return this.knits[far][i] ?? (far ? this.def.low : this.def.meshes)[i];
  }
  /** Puts the jumper on, or takes it off, as the colours of the body say. */
  private wear() {
    [this.full, this.low].forEach((L, far) =>
      L.forEach((m, i) => {
        const u = [m.material].flat()[0].userData as { part?: Part; dye?: Dye },
          on = u.part?.kind === 'body' && u.dye?.knit !== undefined && !u.dye.lap;
        if (!on && !this.knits[far][i]) return;
        const d = (far ? this.def.low : this.def.meshes)[i],
          h = hemOf(u.part!);
        if (on) this.knits[far][i] = { geo: jumper(d.geo, h), mid: d.mid && jumper(d.mid, h) };
        else delete this.knits[far][i];
        if (!far && ((this.lap && i === this.lapBody) || this.worn.some((w) => w.m === m))) return;
        const b = this.clothOf(i, far);
        m.geometry = far || this.near ? b.geo : (b.mid ?? b.geo);
      }),
    );
  }
  dispose() {
    this.crowd?.leave();
    for (const s of this.sk) s.dispose();
    this.root.removeFromParent();
  }

  play(name: string, o: PlayOpts = {}): Promise<void> {
    const c = this.lib.get(name),
      loop = o.loop ?? c.loop,
      upper = !!o.upper;
    for (const x of this.over)
      if (x.upper === upper) {
        x.done?.();
        x.done = null;
      }
    return new Promise((res) => {
      this.over.push({
        c,
        t: o.from ?? 0,
        w: 0,
        out: false,
        fin: o.fade ?? 0.16,
        fout: o.fadeOut ?? 0.22,
        loop,
        rate: o.speed ?? 1,
        upper,
        hold: !!o.hold,
        end: Math.min(o.to ?? c.dur, c.dur),
        done: loop ? null : res,
      });
      if (loop) res();
    });
  }
  stop(upper?: boolean, fade?: number) {
    for (const x of this.over)
      if (upper === undefined || x.upper === upper) {
        x.out = true;
        if (fade) x.fout = fade;
        x.done?.();
        x.done = null;
      }
  }
  /** Speed of the whole-body clip that plays now, from here on. */
  tempo(name: string, rate: number) {
    for (let i = this.over.length - 1; i >= 0; i--) {
      const x = this.over[i];
      if (!x.upper && x.c.name === name) {
        x.rate = rate;
        return;
      }
    }
  }
  playing(name?: string) {
    return this.over.some((x) => !x.out && (!name || x.c.name === name));
  }
  /** Seconds into the newest clip on a layer. */
  time(upper = false) {
    for (let i = this.over.length - 1; i >= 0; i--) if (this.over[i].upper === upper && !this.over[i].out) return this.over[i].t;
    return -1;
  }

  private sample(c: Clip, t: number, w: number, mask: Float32Array | null, coarse: boolean) {
    if (w <= 0.001) return;
    const B = this.lib.names.length,
      P = this.pose,
      q = c.q;
    let f = t * FPS;
    const last = c.n - 1;
    if (c.loop) f = ((f % last) + last) % last;
    else f = Math.min(last, Math.max(0, f));
    const i0 = Math.min(last, f | 0),
      i1 = Math.min(last, i0 + 1),
      a = f - i0,
      a1 = 1 - a;
    for (let b = 0; b < B; b++) {
      const wb = mask ? w * mask[b] : w;
      if (wb <= 0.001 || (coarse && this.skip[b])) continue;
      const o = (i0 * B + b) * 4,
        e = (i1 * B + b) * 4;
      const s = q[o] * q[e] + q[o + 1] * q[e + 1] + q[o + 2] * q[e + 2] + q[o + 3] * q[e + 3] < 0 ? -a : a;
      let x = q[o] * a1 + q[e] * s,
        y = q[o + 1] * a1 + q[e + 1] * s,
        z = q[o + 2] * a1 + q[e + 2] * s,
        u = q[o + 3] * a1 + q[e + 3] * s;
      const k = b * 4;
      if (wb < 0.999) {
        const v = 1 - wb,
          g = P[k] * x + P[k + 1] * y + P[k + 2] * z + P[k + 3] * u < 0 ? -wb : wb;
        x = P[k] * v + x * g;
        y = P[k + 1] * v + y * g;
        z = P[k + 2] * v + z * g;
        u = P[k + 3] * v + u * g;
      }
      const l = 1 / Math.sqrt(x * x + y * y + z * z + u * u || 1);
      P[k] = x * l;
      P[k + 1] = y * l;
      P[k + 2] = z * l;
      P[k + 3] = u * l;
    }
    if (!mask) {
      const p = c.p,
        o = i0 * 3,
        e = i1 * 3;
      this.px += (p[o] * a1 + p[e] * a - this.px) * w;
      this.py += (p[o + 1] * a1 + p[e + 1] * a - this.py) * w;
      this.pz += (p[o + 2] * a1 + p[e + 2] * a - this.pz) * w;
    }
  }
  /** Speaking 0..1, and where the eyes look beyond the head, in radians. */ talk = 0;
  /** chewing 0..1 */ chew = 0;
  /** eyes shut */ asleep = false;
  eyeYaw = 0;
  eyePitch = 0;
  /** a calm smile, 0..1 */ smile = 0;
  /** small offsets of the face bones that make this face different, and widths of the body */ shape: Float32Array | null = null;
  girth: Float32Array | null = null;
  private off: Float32Array | null = null;
  private bk = 1 + Math.random() * 4;
  private bt = 9;
  private ft = Math.random() * 99;
  private gz = [0, 0, 0, 0, 1];
  private open = 0;
  private eyed = 0;
  /** Shuts the eyes once, now. */ blink() {
    if (this.bt > 0.3) this.bt = 0;
  }
  /** Eyelids, eyes, jaw, lips and brows on top of the pose. What he feels comes from `vital.face`. */
  private live(dt: number) {
    const F = this.def.face;
    if (!F) return;
    const { mp, mq } = this,
      o = (this.off ??= new Float32Array(mp.length)),
      V = this.vital,
      M = V.face;
    o.fill(0);
    const s = F.size;
    this.ft += dt;
    const H = tQ.fromArray(mq, F.head * 4).multiply(F.inv); // bind pose to now, for everything in the head
    // blinks: about 17 a minute at rest, more while he speaks, few while he watches something closely; one with every large move of the eyes and at a start
    const aim = this.lookYaw + this.eyeYaw,
      far = Math.abs(aim - this.eyed) > 0.3;
    if (far || this.bt > 0.6) this.eyed = aim;
    if ((far && this.bt > 0.5 && Math.random() < 0.7) || (V.started > 0.5 && this.bt > 0.4)) this.bt = 0;
    if ((this.bk -= dt) < 0) {
      this.bt = 0;
      this.bk = Math.random() < 0.12 ? 0.3 : (1.1 - 2.4 * Math.log(1 - Math.random() * 0.93)) * (this.talk > 0.3 ? 0.65 : 1) * (1 + 2.5 * V.heed);
    }
    this.bt += dt;
    const b = this.asleep ? 1 : this.bt < 0.07 ? this.bt / 0.07 : this.bt < 0.11 ? 1 : Math.max(0, 1 - (this.bt - 0.11) / 0.13);
    if ((this.gz[4] -= dt) < 0) {
      this.gz[4] = 0.5 + Math.random() * 2.4;
      const wide = Math.random() < 0.3 ? 2.2 : 1;
      this.gz[2] = (Math.random() - 0.5) * 0.16 * wide;
      this.gz[3] = (Math.random() - 0.5) * 0.09 * wide;
    }
    const e = 1 - Math.exp(-38 * dt);
    this.gz[0] += (this.gz[2] - this.gz[0]) * e;
    this.gz[1] += (this.gz[3] - this.gz[1]) * e;
    const ey = Math.max(-0.42, Math.min(0.42, this.eyeYaw + this.gz[0])),
      ep = Math.max(-0.2, Math.min(0.2, this.eyePitch + this.gz[1]));
    const q = tR.setFromAxisAngle(UP, ey).multiply(qb.setFromAxisAngle(X, -ep));
    q.premultiply(H).multiply(qc.copy(H).invert());
    for (const i of F.eyes)
      qa.fromArray(mq, i * 4)
        .premultiply(q)
        .toArray(mq, i * 4);
    const put = (i: number, x: number, y: number, z: number) => {
        if (i < 0) return;
        o[i * 3] += x * s;
        o[i * 3 + 1] += y * s;
        o[i * 3 + 2] += z * s;
      },
      sm = this.smile * (1 - 0.7 * Math.max(M.sad, M.sneer)),
      sq = Math.min(1, M.squint + 0.35 * sm);
    const shut = b * (s < 0.88 ? 0.0115 : 0.0085) /* further down a grown man's lid lies on his cheek */ + (0.0022 + 0.0034 * sq - 0.0024 * M.wide - ep * 0.01) * (1 - b);
    for (const i of F.top) put(i, 0, -shut * F.lid, b * (s < 0.76 ? 0.014 : 0.0035));
    /* a girl has rounder eyes: her lids must come further out */ for (const i of F.low)
      put(i, 0, (b * 0.0016 + (sq * 0.002 + sm * 0.0011) * (1 - b)) * F.lid, 0);
    // speech without words: syllables of uneven length and strength. With words, whoever owns him hands in their shapes each frame.
    const W = this.words,
      tk = W ? Math.min(1, this.talk * 1.6) : 0;
    this.words = null;
    const t = this.ft,
      w = W
        ? 0
        : this.talk > 0.01
          ? this.talk *
            Math.max(0, 0.42 + 0.5 * Math.sin(t * 15.1 + 2 * Math.sin(t * 3.7)) + 0.35 * Math.sin(t * 9.3 + 1)) *
            (Math.sin(t * 1.9 + Math.sin(t * 0.7) * 2) > -0.75 ? 1 : 0.08)
          : this.chew > 0.01
            ? this.chew * (0.2 + 0.2 * Math.sin(t * 9.4))
            : 0;
    this.open += (w - this.open) * (1 - Math.exp(-26 * dt));
    const m = Math.min(1, this.open + M.open + (W ? W.open * tk * 0.7 : 0) + 0.22 * Math.max(0, sm - 0.55)),
      n = Math.sin(t * 6.1) * this.open * 0.0022,
      ch = M.chatter * Math.max(0, Math.sin(t * 69)) * 0.02,
      L = F.lips,
      sp = Math.min(1, M.spread + (W ? W.spread * tk : 0)),
      ro = Math.min(1, M.round + (W ? W.round * tk : 0)),
      pr = Math.min(1, M.press + (W ? W.press * tk : 0)) * (1 - m),
      sn = M.sneer,
      bi = Math.min(1, M.bite + (W ? W.bite * tk : 0));
    {
      q.setFromAxisAngle(X, m * 0.115 - 0.016 - 0.006 * pr + ch)
        .premultiply(H)
        .multiply(qc.copy(H).invert());
      qa.fromArray(mq, F.jaw * 4)
        .premultiply(q)
        .toArray(mq, F.jaw * 4);
      this.refk(F.jaw, -1);
    }
    put(F.lip, 0, m * 0.0012 + sn * 0.0026 - pr * 0.0007, m * 0.001 + ro * 0.003);
    put(L[3], 0, sn * 0.003, ro * 0.002);
    put(L[4], 0, sn * 0.003, ro * 0.002);
    put(L[5], sp * 0.001, sn * 0.003, 0);
    put(L[6], -sp * 0.001, sn * 0.003, 0);
    put(L[0], 0, pr * 0.0016 + bi * 0.003 - m * 0.0008 + M.sad * 0.0014, ro * 0.003 - bi * 0.002 + M.sad * 0.001);
    put(L[1], 0, pr * 0.0012 + bi * 0.002, ro * 0.002);
    put(L[2], 0, pr * 0.0012 + bi * 0.002, ro * 0.002);
    for (let i = 0; i < 2; i++) {
      const x = i ? -1 : 1;
      put(
        F.corner[i],
        x * (0.0075 * sm + 0.0045 * sp - 0.004 * ro - 0.0012 * M.sad) - x * n,
        0.0085 * sm - m * 0.001 - 0.0052 * M.sad,
        -0.002 * sm + 0.0025 * ro,
      );
      put(F.cheek[i], x * 0.0015 * sm, 0.0062 * sm + 0.0022 * M.squint + 0.0015 * sn - 0.001 * M.sad, 0.0035 * sm);
      put(L[3 + i], 0, 0.0018 * sm, 0);
    }
    put(F.nose, 0, sn * 0.0012, 0);
    // brows: a small lift now and then, more so while he speaks; never more than 6 mm, or the skin above the eye folds
    const br = Math.max(0, Math.sin(t * 0.37 + Math.sin(t * 0.21) * 3) - 0.6) * (0.4 + this.talk) * 0.006,
      B = F.brow,
      lim = (v: number) => Math.max(-0.0058, Math.min(0.0058, v)),
      up = Math.min(1, M.up + (W ? W.up * tk : 0)),
      kn = M.knit,
      dn = M.down;
    {
      const sd = M.sad,
        inn = br + 0.003 * sm + 0.0045 * up - 0.002 * kn - 0.0042 * dn + 0.0042 * sd,
        mid = br + 0.003 * sm + 0.004 * up - 0.002 * kn - 0.0036 * dn + 0.001 * sd,
        out = br + 0.0038 * up - 0.002 * dn - 0.0012 * sd;
      put(B[0], -0.0036 * kn - 0.001 * sd, lim(inn), 0);
      put(B[1], 0.0036 * kn + 0.001 * sd, lim(inn), 0);
      put(B[2], 0, lim(mid), 0);
      put(B[3], 0, lim(out), 0);
      put(B[4], 0, lim(out), 0);
    }
    for (const i of F.all) {
      const k = i * 3;
      va.set(o[k], o[k + 1], o[k + 2]).applyQuaternion(H);
      mp[k] += va.x;
      mp[k + 1] += va.y;
      mp[k + 2] += va.z;
    }
  }
  /** Lasting differences of a face; cheap enough for everybody. */
  private mould() {
    const F = this.def.face,
      o = this.shape;
    if (!F || !o) return;
    const H = tQ.fromArray(this.mq, F.head * 4).multiply(F.inv),
      mp = this.mp;
    for (const i of F.all) {
      const k = i * 3;
      va.set(o[k], o[k + 1], o[k + 2])
        .multiplyScalar(F.size)
        .applyQuaternion(H);
      mp[k] += va.x;
      mp[k + 1] += va.y;
      mp[k + 2] += va.z;
    }
  }
  /** From a clip over to the recorded steps, or back. */
  private blend(T: Steps, w: number) {
    const P = this.pose,
      K = (this.kept ??= new Float32Array(P.length)),
      to = (this.stepBone ??= Int16Array.from(T.s.bones, (n) => this.lib.idx.get(n) ?? -1));
    K.set(P);
    T.write(P, to);
    this.px += (T.hx - this.px) * w;
    this.py += (T.hy - this.py) * w;
    this.pz += (T.hz - this.pz) * w;
    for (const j of to) {
      if (j < 0) continue;
      const k = j * 4,
        f = K[k] * P[k] + K[k + 1] * P[k + 1] + K[k + 2] * P[k + 2] + K[k + 3] * P[k + 3] < 0 ? w - 1 : 1 - w;
      let l = 0;
      for (let c = k; c < k + 4; c++) {
        P[c] = P[c] * w + K[c] * f;
        l += P[c] * P[c];
      }
      l = 1 / Math.sqrt(l || 1);
      for (let c = k; c < k + 4; c++) P[c] *= l;
    }
  }
  /** Bare pose of one clip, used for measuring. */
  poseAt(c: Clip, t: number) {
    this.sample(c, t, 1, null, false);
    this.fk();
  }

  /** Advances clocks and rebuilds the pose. `coarse` skips fingers, toes and face. */
  update(dt: number, coarse = false) {
    this.jolt.step(dt);
    if (this.freeze > 0) {
      this.freeze -= dt;
      dt *= 0.04;
    }
    const L = this.lib;
    this.idleT += dt;
    this.breathe(dt, !coarse && this.lod < 1);
    const size = this.bs * this.root.scale.y,
      v = Math.max(0, this.speed) / size;
    /* short legs take more steps */ const cw = this.crouch;
    // gait: blend the two clips around the current speed, and advance the cycle by distance so that feet stay planted
    const walk = this.scared > 0.5 ? L.get('scared_run') : L.get(this.walk),
      run = this.scared > 0.5 ? walk : L.get('run'),
      spr = this.scared > 0.5 ? walk : L.get('sprint'),
      cr = L.get('crouch_walk');
    if (this.heading === null || !this.steps) this.stepW = this.stepping ? 1 : 0;
    else {
      if (this.stepW <= 0 && this.stepping) {
        const k = this.bs * this.root.scale.y,
          p = this.root.position;
        this.steps.reset(p.x / k, p.z / k, this.heading);
        this.lastX = p.x;
        this.lastZ = p.z;
        this.vx = this.vz = 0;
      }
      this.stepW = Math.min(1, Math.max(0, this.stepW + (this.stepping ? 3 : -3) * dt));
    }
    const sw = this.stepW,
      T = this.heading === null || sw <= 0 ? null : this.steps;
    if (!T) this.own = 0;
    const st = (c: Clip) => (c.speed * c.dur) / c.cycles;
    const mv = smooth(v / (walk.speed * 0.5));
    let lo = walk,
      hi = walk,
      h = 0;
    const top = walk.speed * this.pace,
      brisk = L.get('walk');
    if (top < 1.3 && v > top && brisk !== walk && this.scared <= 0.5) {
      /* a slow walker in a hurry walks briskly before he runs */ lo = walk;
      hi = brisk;
      h = smooth((v - top) / 0.4);
      if (v > brisk.speed * 1.25) {
        lo = brisk;
        hi = run;
        h = smooth((v - brisk.speed * 1.25) / (run.speed - brisk.speed * 1.25));
      }
    } else if (v > top && run !== walk) {
      if (v < run.speed) {
        hi = run;
        h = smooth((v - top) / (run.speed - top));
      } else {
        lo = run;
        hi = spr;
        h = Math.min(1, (v - run.speed) / Math.max(0.1, spr.speed - run.speed));
      }
    }
    const stride = (st(lo) * (1 - h) + st(hi) * h) * (1 - cw) + st(cr) * cw;
    const len = Math.max(0.25, stride * Math.max(0.45, mv));
    const p0 = this.phase,
      leap = this.over.some((x) => !x.out && LEAPS.has(x.c.name)),
      p1 = (v * dt) / len;
    this.phase += this.back
      ? (leap ? -0.35 : -1) * p1
      : leap
        ? Math.min(p1 * 1.2, (Math.ceil(this.phase * 2 - 0.1) / 2 - this.phase) * dt * 8)
        : p1; /* in the air he takes one long step: the legs open and stay open until he lands on the front foot */
    if (this.onStep && (!T || cw > 0.5) && v > 0.35 && !this.over.some((x) => !x.upper && x.w > 0.6)) {
      const a = Math.floor(p0 * 2 - 0.12),
        b = Math.floor(this.phase * 2 - 0.12);
      if (a !== b) this.onStep((b & 1) === 0);
    }
    if (this.phase > 5040) this.phase -= 5040;
    if (this.phase < 0) this.phase += 5040;
    const at = (c: Clip) => ((this.phase + c.phase) / c.cycles) * c.dur;
    if (T) {
      T.glide += ((leap ? 1 : 0) - T.glide) * (1 - Math.exp(-18 * dt));
      this.follow(T, dt);
      let o = 1 - cw;
      for (const x of this.over) if (!x.upper) o *= 1 - smooth(x.w);
      this.own = o * sw;
    }
    if (T && sw >= 1 && cw < 0.999) {
      this.sample(L.get('idle'), this.idleT, 1, null, coarse);
      T.write(this.pose, (this.stepBone ??= Int16Array.from(T.s.bones, (n) => L.idx.get(n) ?? -1)));
      if (this.manner > 0) {
        /* own arms and shoulders over the recorded steps */ this.sample(L.get(this.idle), this.idleT, this.manner * (1 - mv), L.upper, coarse);
        this.sample(L.get(this.idle), this.idleT, this.manner * (1 - this.swing) * mv, L.arms, coarse);
      }
      this.px = T.hx;
      this.py = T.hy;
      this.pz = T.hz;
    } else if (cw < 0.999) {
      this.sample(L.get(this.idle), this.idleT, 1, null, coarse);
      if (mv > 0) {
        this.sample(lo, at(lo), mv, null, coarse);
        if (h > 0) this.sample(hi, at(hi), h * mv, null, coarse);
        if (this.swing < 1) this.sample(L.get(this.idle), this.idleT, (1 - this.swing) * mv * (1 - h), L.arms, coarse);
      }
      if (T) this.blend(T, smooth(sw));
    }
    if (cw > 0.001) {
      const ci = L.get('crouch_idle'),
        m = smooth(v / (cr.speed * 0.5));
      this.sample(ci, this.idleT, cw, null, coarse);
      this.sample(cr, at(cr), cw * m, null, coarse);
    }
    if (this.fight > 0.001) {
      const w = this.fight * (1 - mv) * (1 - cw) * 0.94;
      this.sample(L.get('punch_l'), 0, w, null, coarse);
      this.py += (Math.sin(this.idleT * 5.3) * 0.007 - 0.012) * w;
    }
    if (this.carry > 0.001) {
      this.sample(L.get('carry_idle'), this.idleT, this.carry, L.upper, coarse);
      this.sample(L.get('carry_walk'), at(L.get('carry_walk')), this.carry * mv, L.upper, coarse);
    }
    // overrides, oldest first; a newer one at full weight retires those below
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < this.over.length; i++) {
        const x = this.over[i];
        if (x.upper !== (pass === 1)) continue;
        x.t += dt * x.rate;
        if (!x.loop && x.t >= x.end - (x.hold ? 0 : x.fout) && !x.out) {
          if (x.t >= x.end) x.t = x.end;
          if (!x.hold) {
            x.out = true;
          }
          if (x.done && (x.t >= x.end || !x.hold)) {
            const d = x.done;
            x.done = null;
            d();
          }
        }
        if (x.hold && x.t > x.end) x.t = x.end;
        x.w = x.out ? x.w - dt / Math.max(0.01, x.fout) : Math.min(1, x.w + dt / Math.max(0.01, x.fin));
        if (x.w <= 0 && x.out) {
          this.over.splice(i--, 1);
          continue;
        }
        this.sample(x.c, x.loop && !x.c.loop ? x.t % x.c.dur : x.t, smooth(x.w), x.upper ? L.upper : null, coarse);
        if (LEAPS.has(x.c.name)) {
          /* these clips fling out both arms and tuck in both legs: here the arms stay near the body, until a fall gets long, and a jump out of a run keeps the stride: his own recorded step, played slowly, or the run clip */ const w =
            smooth(x.w) * (x.c.name === 'fall' ? 1 - smooth((x.t - 0.35) / 0.6) : 1);
          this.sample(L.get(this.idle), this.idleT, 0.62 * w, L.arms, coarse);
          if (mv > 0) {
            if (T && sw >= 1) this.blend(T, 0.7 * mv * w);
            else this.sample(run, at(run), 0.7 * mv * w, null, coarse);
          }
        }
        if (x.w >= 1 && !x.out)
          for (let j = i - 1; j >= 0; j--)
            if (this.over[j].upper === x.upper) {
              this.over[j].done?.();
              this.over.splice(j, 1);
              i--;
            }
      }
    let whole = 1;
    if (this.steady > 0) for (const x of this.over) whole *= 1 - smooth(x.w);
    this.lapse = dt;
    this.calm += (this.steady * whole - this.calm) * (1 - Math.exp(-9 * dt));
    if (this.calm < 0.003 && this.steady <= 0) {
      this.calm = 0;
      this.fresh = true;
    }
    this.fk();
    if (T && sw > 0.5) this.tread(T, dt);
    else if (this.heading !== null) this.plant(dt, v);
    else this.was = null;
    if (this.stance > 0 || this.set > 0.001) this.stand(dt, v);
    if (this.ikOn > 0.01 || this.squat > 0.002) this.feet(dt);
    if (this.step > 0.01) this.brace();
    if (this.kneel > 0.001) this.genuflect();
    if (this.sink > 0.001) for (let i = 1; i < this.mp.length; i += 3) this.mp[i] -= this.sink * this.bs;
    for (let i = 0; i < 2; i++) if (this.footW[i] > 0.01) this.rest(i);
    if (this.handW[0] > 0.01) this.limb('L', this.handT[0], this.handW[0]);
    if (this.handW[1] > 0.01) this.limb('R', this.handT[1], this.handW[1]);
    if (T && !coarse && this.own > 0.01) this.loosely(v);
    if (this.atEase) this.rests(dt, v);
    for (let i = 0; i < 2; i++) if (this.palms[i].w > 0.01) this.touch(i);
    this.limp?.(dt);
    if (!coarse && this.lod < 1) this.live(dt);
    this.mould();
    if (this.lod < 1) this.cloth?.step(dt, this.mp, this.mq, this.root, this.heading);
    else this.cloth?.rest();
    this.write();
  }
  private give = (k: KeyBone, q: THREE.Quaternion) => {
    const i = this.key[k];
    if (i >= 0) (this.mods[i] ??= new THREE.Quaternion()).premultiply(q);
  };
  private mod(k: KeyBone, q: THREE.Quaternion) {
    const i = this.key[k];
    if (i < 0) return;
    (this.mods[i] ??= new THREE.Quaternion()).copy(q);
  }
  private lay = (k: KeyBone, q: THREE.Quaternion) => this.mod(k, q);
  /** Near enough to see him breathe: the chest gets deeper, and the shoulders are let go again when he is far. */
  private breathe(dt: number, on: boolean) {
    if (on) this.vital.step(dt, this.speed);
    else if (this.fine) for (const k of SHOULDERS) this.mod(k, qa.identity());
    const g = this.girth,
      b = this.def.girth;
    if (g && b && (on || this.fine)) {
      const i = this.key.Spine2 * 3 + DEEP,
        j = this.key.Spine1 * 3 + DEEP,
        w = on ? this.vital.swell : 1;
      g[i] = b[i] * w;
      g[j] = b[j] * (1 + (w - 1) * 0.6);
    }
    this.fine = on;
  }
  /** How far the back leans forward with the chest turned like this, radians. */
  private leans(chest: THREE.Quaternion) {
    const d = va.fromArray(this.def.flat!.pos, this.key.Neck * 3).applyQuaternion(chest);
    return Math.atan2(d.z, d.y);
  }
  /** The swing of the chest about its average is taken back above the waist (the thighs hang on Spine), that of the collar bones where they are; the head keeps its own way. */
  private settle(root: THREE.Quaternion) {
    const { li, pose, mean } = this,
      is = tQ.copy(root);
    for (const j of [this.hip, this.key.Spine, this.key.Spine1, this.key.Spine2]) if (li[j] >= 0) is.multiply(qa.fromArray(pose, li[j] * 4));
    const f = this.fresh ? 1 : 1 - Math.exp(-this.lapse / 0.7);
    mean.slerp(is, f);
    GIRDLE.forEach((k, i) => {
      const j = li[this.key[k]] * 4;
      if (j < 0) return;
      qa.fromArray(pose, j);
      this.girdle[i].slerp(qa, f);
      qa.slerp(this.girdle[i], this.calm).toArray(pose, j);
    });
    this.fresh = false;
    const low = Math.min(1, this.crouch + this.squat * 8) /* bent knees need a bent back */,
      upright = Math.max(-0.4, Math.min(0.3, UPRIGHT - this.leans(mean))) * this.calm * (1 - low),
      back = is.invert().premultiply(mean).premultiply(qa.setFromAxisAngle(X, upright));
    if (back.w < 0) back.set(-back.x, -back.y, -back.z, -back.w);
    const far = 2 * Math.acos(Math.min(1, back.w)),
      w = this.calm * Math.min(1, 0.6 / Math.max(far, 1e-4)); /* never more than he can turn in the waist */
    qa.identity().slerp(back, w / 2);
    for (const k of SPINE) this.give(k, qa);
    qa.identity().slerp(back.invert(), w / 2);
    this.give('Neck', qa);
    this.give('Head', qa);
  }
  private fk() {
    const { mp, mq, lq, li, pose } = this;
    const yaw = (w: number) => qa.setFromAxisAngle(UP, this.lookYaw * w);
    const side = va.set(Math.cos(this.lookYaw), 0, -Math.sin(this.lookYaw)),
      up = this.lookPitch + 0.12 * this.stepW; /* the recorded men look at the ground before them */
    this.mod('Spine', qa.setFromAxisAngle(X, this.bend * 0.45));
    this.mod(
      'Spine1',
      qa
        .setFromAxisAngle(UP, -this.legYaw * 0.55 + this.lookYaw * 0.1 + this.twist * 0.5)
        .premultiply(qb.setFromAxisAngle(X, this.bend * 0.35 + this.stoop * 0.6)),
    );
    this.mod(
      'Spine2',
      qa
        .setFromAxisAngle(UP, -this.legYaw * 0.45 + this.lookYaw * 0.12 + this.twist * 0.5)
        .premultiply(qb.setFromAxisAngle(X, this.aimPitch + this.bend * 0.2 + this.stoop * 0.4)),
    );
    this.mod('Neck', yaw(0.33).premultiply(qb.setFromAxisAngle(side, -up * 0.35 - this.stoop * 0.5)));
    this.mod('Head', yaw(0.45).premultiply(qb.setFromAxisAngle(side, -up * 0.65)));
    for (let i = 0; i < 2; i++) {
      const t = this.kick[i],
        s = i ? 'R' : 'L',
        on = t > 0 && t < 1;
      this.mod(`${s}_Thigh` as KeyBone, on ? qa.setFromAxisAngle(X, swing(t, 0.55, -0.95)) : qa.identity());
      this.mod(`${s}_Calf` as KeyBone, on ? qa.setFromAxisAngle(X, swing(t, 0.75, 0.1)) : qa.identity());
    }
    if (Math.abs(this.tilt) > 1e-4) {
      for (const [k, w] of [
        ['Spine', 0.45],
        ['Spine1', 0.35],
        ['Spine2', 0.2],
        ['Neck', -0.25],
        ['Head', -0.25],
      ] as const)
        this.give(k, qb.setFromAxisAngle(Z, this.tilt * w));
    }
    this.jolt.bend(this.give);
    if (this.fine) this.vital.bend(this.give, this.lay);
    // whole body: walking direction, then lean about the feet
    qc.setFromAxisAngle(Z, this.roll)
      .multiply(qb.setFromAxisAngle(X, this.pitch * (1 - this.step)))
      .multiply(qa.setFromAxisAngle(UP, this.legYaw));
    const T = this.steps,
      own = this.own;
    if (T && own > 0) qc.multiply(qa.setFromAxisAngle(UP, T.turn * own));
    const bp = vb.copy(this.bp).applyQuaternion(qc),
      bq = qc.multiply(this.bq),
      s = this.bs;
    if (T) {
      bp.x += T.ox * s * own;
      bp.z += T.oz * s * own;
    }
    if (this.calm > 0) this.settle(bq);
    // place and turn of every bone from its parent, in plain numbers: this runs for 80 bones of everybody in sight
    const { parent, pos } = this.def.flat!,
      hip = this.hip,
      mods = this.mods,
      n = this.body;
    for (let i = 0, o = 0, h = 0; i < n; i++, o += 4, h += 3) {
      const l = li[i] * 4;
      if (l >= 0) {
        lq[o] = pose[l];
        lq[o + 1] = pose[l + 1];
        lq[o + 2] = pose[l + 2];
        lq[o + 3] = pose[l + 3];
      }
      const p = parent[i],
        k = p * 4,
        r = p * 3,
        top = p < 0,
        ax = top ? bq.x : mq[k],
        ay = top ? bq.y : mq[k + 1],
        az = top ? bq.z : mq[k + 2],
        aw = top ? bq.w : mq[k + 3];
      let x = pos[h],
        y = pos[h + 1],
        z = pos[h + 2];
      if (i === hip) {
        x += this.px;
        y += this.py;
        z += this.pz;
      }
      x *= s;
      y *= s;
      z *= s;
      const tx = 2 * (ay * z - az * y),
        ty = 2 * (az * x - ax * z),
        tz = 2 * (ax * y - ay * x);
      mp[h] = (top ? bp.x : mp[r]) + x + aw * tx + ay * tz - az * ty;
      mp[h + 1] = (top ? bp.y : mp[r + 1]) + y + aw * ty + az * tx - ax * tz;
      mp[h + 2] = (top ? bp.z : mp[r + 2]) + z + aw * tz + ax * ty - ay * tx;
      const bx = lq[o],
        by = lq[o + 1],
        bz = lq[o + 2],
        bw = lq[o + 3],
        m = mods[i];
      let u = ax * bw + aw * bx + ay * bz - az * by,
        v = ay * bw + aw * by + az * bx - ax * bz,
        w = az * bw + aw * bz + ax * by - ay * bx,
        e = aw * bw - ax * bx - ay * by - az * bz;
      if (m) {
        const a = m.x,
          b = m.y,
          c = m.z,
          d = m.w,
          u0 = u,
          v0 = v,
          w0 = w;
        u = a * e + d * u0 + b * w0 - c * v0;
        v = b * e + d * v0 + c * u0 - a * w0;
        w = c * e + d * w0 + a * v0 - b * u0;
        e = d * e - a * u0 - b * v0 - c * w0;
      }
      const f = 1 / Math.sqrt(u * u + v * v + w * w + e * e || 1);
      mq[o] = u * f;
      mq[o + 1] = v * f;
      mq[o + 2] = w * f;
      mq[o + 3] = e * f;
    }
  }
  /** Bones below i, without those below `end`. */
  private chain(i: number, end: number) {
    const k = i * 256 + end,
      c = (this.def.chains ??= new Map<number, Int16Array>());
    let l = c.get(k);
    if (!l) {
      const cut = new Set(this.kids[end]);
      c.set(k, (l = this.kids[i].filter((j) => !cut.has(j))));
    }
    return l;
  }
  /** Re-runs the chain below a bone; `keep` holds its own rotation. With `end` it stops there: the fingers and toes come last, once, when the hand or the foot has its place. */
  private refk(i: number, keep: number, end = -1) {
    const { mp, mq, lq, bs: s } = this,
      { parent, pos } = this.def.flat!;
    for (const j of end < 0 ? this.kids[i] : this.chain(i, end)) {
      const p = parent[j],
        k = p * 4,
        r = p * 3,
        h = j * 3,
        ax = mq[k],
        ay = mq[k + 1],
        az = mq[k + 2],
        aw = mq[k + 3],
        x = pos[h] * s,
        y = pos[h + 1] * s,
        z = pos[h + 2] * s,
        tx = 2 * (ay * z - az * y),
        ty = 2 * (az * x - ax * z),
        tz = 2 * (ax * y - ay * x);
      mp[h] = mp[r] + x + aw * tx + ay * tz - az * ty;
      mp[h + 1] = mp[r + 1] + y + aw * ty + az * tx - ax * tz;
      mp[h + 2] = mp[r + 2] + z + aw * tz + ax * ty - ay * tx;
      if (j === keep) continue;
      const o = j * 4,
        bx = lq[o],
        by = lq[o + 1],
        bz = lq[o + 2],
        bw = lq[o + 3];
      mq[o] = ax * bw + aw * bx + ay * bz - az * by;
      mq[o + 1] = ay * bw + aw * by + az * bx - ax * bz;
      mq[o + 2] = az * bw + aw * bz + ax * by - ay * bx;
      mq[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
    }
  }
  /** Two-bone reach: root a, middle b, end c go to target t. The end keeps its own rotation; what hangs on it (fingers, toes) is left to the caller: refk(c, -1). */
  /** where the elbows point when the hands hold handlebars, 0 = as in the clip */ elbows = 0;
  /** the shoulders follow the handlebars, radians */ twist = 0;
  /** 0..1: the chest no longer turns and rocks with his steps, as when both hands carry something heavy; set by `Held` */ steady = 0;
  /** the same, eased, and where the chest points on average */ private calm = 0;
  private mean = new THREE.Quaternion();
  private girdle = [new THREE.Quaternion(), new THREE.Quaternion()];
  private fresh = true;
  private lapse = 0;
  private solve(a: number, b: number, c: number, t: THREE.Vector3, knee = false, side = 0, out: THREE.Vector3 | null = null) {
    const { mp, mq, lq } = this;
    const A = sA.fromArray(mp, a * 3),
      Bm = sB.fromArray(mp, b * 3),
      C = sC.fromArray(mp, c * 3);
    const l1 = A.distanceTo(Bm),
      l2 = Bm.distanceTo(C);
    const d = sD.copy(t).sub(A);
    const dl = Math.min(d.length(), (l1 + l2) * 0.998);
    if (dl < 0.05) return;
    d.normalize();
    const ca = Math.min(1, Math.max(-1, (l1 * l1 + dl * dl - l2 * l2) / (2 * l1 * dl)));
    const pole = sP.copy(Bm).sub(A);
    if (knee) pole.set(0, d.z, -d.y); /* forward under him, up when the leg goes ahead: never a flip */
    else if (a === this.key.L_Thigh || a === this.key.R_Thigh) {
      /* the knee bends the way it does in the clip, seen from the old line to the foot: measured from the new one it could bend backwards */ ve.copy(C)
        .sub(A)
        .normalize();
      pole.addScaledVector(ve, -pole.dot(ve));
      pole.z += 0.03 * this.bs;
    } else if (out) pole.copy(out);
    else if (side) pole.normalize().lerp(ve.set(side * 0.75, -0.8, -0.35), this.elbows);
    pole.addScaledVector(d, -pole.dot(d));
    if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1).addScaledVector(d, -d.z);
    pole.normalize();
    const nb = sN
        .copy(A)
        .addScaledVector(d, l1 * ca)
        .addScaledVector(pole, l1 * Math.sqrt(1 - ca * ca)),
      nc = sM.copy(A).addScaledVector(d, dl);
    qc.setFromUnitVectors(vd.copy(Bm).sub(A).normalize(), ve.copy(nb).sub(A).normalize());
    const e = C.sub(Bm).applyQuaternion(qc).normalize();
    const pa = this.def.bones[a].parent;
    qa.fromArray(mq, a * 4)
      .premultiply(qc)
      .normalize()
      .toArray(mq, a * 4);
    if (pa >= 0)
      qb.fromArray(mq, pa * 4)
        .invert()
        .multiply(qa)
        .toArray(lq, a * 4);
    this.refk(a, c, c);
    qc.setFromUnitVectors(e, ve.copy(nc).sub(nb).normalize());
    qa.fromArray(mq, b * 4)
      .premultiply(qc)
      .normalize()
      .toArray(mq, b * 4);
    /* a second reach in the same frame starts from here */ qb.fromArray(mq, this.def.bones[b].parent * 4)
      .invert()
      .multiply(qa)
      .toArray(lq, b * 4);
    this.refk(b, c, c);
  }
  /** Feet stay where they were set down. While he walks, a foot on the ground is held to its spot until the step lifts it. When he stands or turns, a foot too far from its place under the body is lifted and set down there, one after the other. */
  private plant(dt: number, v: number) {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      h = this.heading!,
      H = this.held,
      mp = this.mp;
    if (F[0] < 0 || k.L_Thigh < 0 || dt <= 0) return;
    const P = this.root.position,
      S = this.root.scale.y || 1,
      c = Math.cos(h),
      s = Math.sin(h),
      wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
      turn = this.was === null ? 0 : wrap(h - this.was);
    this.spin += (turn / dt - this.spin) * (1 - Math.exp(-12 * dt));
    const fresh = this.was === null || Math.hypot(P.x - this.wasX, P.z - this.wasZ) > 0.6;
    this.was = h;
    this.wasX = P.x;
    this.wasZ = P.z;
    const loose = this.loose || this.over.some((x) => !x.upper && !x.out && !/^(talk|listen|idle)/.test(x.c.name)),
      go = v > 0.35,
      base = this.lib.ankle * this.bs;
    let sink = 0,
      any = false;
    for (let i = 0; i < 2; i++) {
      const f = F[i] * 3,
        x = mp[f],
        z = mp[f + 2],
        wx = P.x + (x * c + z * s) * S,
        wz = P.z + (z * c - x * s) * S,
        o = H[i];
      if (fresh) {
        o.x = o.z = o.a = 0;
        o.on = false;
        o.t = 1;
      }
      if (o.on && o.t >= 1) {
        o.x = o.px - wx;
        o.z = o.pz - wz;
        o.a = wrap(o.pa - h);
      }
      if (loose || (go && mp[f + 1] > base + 0.03 * this.bs)) {
        const e = Math.exp(-(loose ? 14 : 10) * dt);
        o.x *= e;
        o.z *= e;
        o.a *= e;
        o.on = false;
        o.t = 1;
      } else {
        const d = Math.hypot(o.x, o.z),
          lim = go ? Math.max(0.05, 0.34 - 0.1 * v) : 0.42;
        if (d > lim) {
          o.x *= lim / d;
          o.z *= lim / d;
        }
        o.a = Math.max(-0.9, Math.min(0.9, o.a));
      }
      o.wx = wx;
      o.wz = wz;
    }
    if (!go && !loose && H[0].t >= 1 && H[1].t >= 1) {
      const need = H.map((o) => Math.hypot(o.x, o.z) + Math.abs(o.a) * 0.2),
        i = need[0] > need[1] ? 0 : 1,
        o = H[i],
        far = Math.hypot(o.x, o.z),
        a = Math.abs(o.a);
      if (far > 0.05 || a > 0.38 || (a > 0.1 && Math.abs(this.spin) < 0.25)) {
        o.t = 0;
        o.sx = o.x;
        o.sz = o.z;
        o.sa = o.a;
      }
    }
    for (const o of H) {
      if (o.t < 1) {
        o.t = Math.min(1, o.t + dt / (0.24 + 0.2 * Math.hypot(o.sx, o.sz)));
        const e = 1 - smooth(o.t);
        o.x = o.sx * e;
        o.z = o.sz * e;
        o.a = o.sa + (Math.max(-0.3, Math.min(0.3, this.spin * 0.12)) - o.sa) * (1 - e);
        if (o.t >= 1 && (Math.abs(this.spin) > 0.6 || Math.hypot(o.sx, o.sz) > 0.12)) this.onStep?.(o === H[0]);
      }
      if (!loose && o.t >= 1) {
        if (!go || mp[F[o === H[0] ? 0 : 1] * 3 + 1] <= base + 0.03 * this.bs) {
          o.on = true;
          o.px = o.wx + o.x;
          o.pz = o.wz + o.z;
          o.pa = h + o.a;
        }
      }
      const d = Math.hypot(o.x, o.z);
      sink = Math.max(sink, d * d * 0.6);
      if (d > 0.002 || Math.abs(o.a) > 0.004 || o.t < 1) any = true;
    }
    if (!any) return;
    for (let i = 0; i < 2; i++) sT[i].fromArray(mp, F[i] * 3);
    if (sink > 0.001) for (let i = 1; i < mp.length; i += 3) mp[i] -= sink / S;
    for (let i = 0; i < 2; i++) {
      const o = H[i],
        t = sT[i],
        n = i ? 'R' : 'L';
      t.x += (o.x * c - o.z * s) / S;
      t.z += (o.x * s + o.z * c) / S;
      if (o.t < 1) t.y += Math.sin(Math.PI * o.t) * (0.045 + 0.08 * Math.hypot(o.sx, o.sz)) * this.bs;
      this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], t);
      qa.fromArray(this.mq, F[i] * 4)
        .premultiply(tR.setFromAxisAngle(UP, o.a))
        .toArray(this.mq, F[i] * 4);
      this.refk(F[i], -1);
    }
  }
  /** Walks with recorded steps instead of the few walking clips. */ steps: Steps | null = null;
  private stepBone: Int16Array | null = null;
  /** off: back to the clips, for people who only stand there; it takes a third of a second either way */ stepping = true;
  private stepW = 1;
  private kept: Float32Array | null = null;
  /** how much of the pose is theirs: less while a clip moves the whole body */ private own = 0;
  /** where the way leads: place (x, z) and direction in the world at each of Steps.times; without it he goes on as he does now */ foresee:
    ((ahead: Float32Array) => void) | null = null;
  private lastX = 0;
  private lastZ = 0;
  private vx = 0;
  private vz = 0;
  /** how much longer his steps are than the recorded ones, eased */ private warp = 0;
  private lock = [0, 1].map(() => ({ on: false, lost: false, px: 0, pz: 0, x: 0, z: 0, was: false }));
  private follow(T: Steps, dt: number) {
    const P = this.root.position,
      h = this.heading ?? this.root.rotation.y,
      S = this.bs * this.root.scale.y,
      k = 1 - Math.exp(-20 * dt);
    if (this.still) {
      const f = Math.exp(-8 * dt),
        c = Math.cos(h),
        s = Math.sin(h),
        x = P.x / S,
        z = P.z / S;
      T.x = x + (T.ox * c + T.oz * s) * f;
      T.z = z + (T.oz * c - T.ox * s) * f;
      T.yaw = h + T.turn * f;
      for (let i = 0; i < T.ahead.length; i += 3) {
        T.ahead[i] = x;
        T.ahead[i + 1] = z;
        T.ahead[i + 2] = h;
      }
      this.vx = this.vz = 0;
      this.lastX = P.x;
      this.lastZ = P.z;
      T.update(dt, x, z, h, 0);
      return;
    }
    if (dt > 0) {
      const x = (P.x - this.lastX) / dt,
        z = (P.z - this.lastZ) / dt;
      if (Math.hypot(x, z) < 20) {
        this.vx += (x - this.vx) * k;
        this.vz += (z - this.vz) * k;
      }
    }
    this.lastX = P.x;
    this.lastZ = P.z;
    if (this.foresee) this.foresee(T.ahead);
    else T.drift(P.x, P.z, h, this.vx, this.vz, this.spin);
    const A = T.ahead;
    for (let i = 0; i < A.length; i += 3) {
      A[i] /= S;
      A[i + 1] /= S;
    }
    T.update(dt, P.x / S, P.z / S, h, Math.hypot(this.vx, this.vz) / S);
  }
  /** A foot that stands stays where it came down; the ball of the foot is what holds it, so the heel can lift. */
  private tread(T: Steps, dt: number) {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      O = [k.L_Toe0, k.R_Toe0],
      h = this.heading!,
      mp = this.mp;
    if (F[0] < 0 || O[0] < 0 || k.L_Thigh < 0 || dt <= 0) return;
    const P = this.root.position,
      S = this.root.scale.y || 1,
      c = Math.cos(h),
      s = Math.sin(h),
      busy = this.loose || this.still || this.kneel > 0.05 || this.crouch > 0.5 || this.over.some((x) => !x.upper && !x.out);
    // longer or shorter steps than recorded: both feet move along his way, seen from the hips, and the hips come down a little so that the legs reach
    this.warp += ((busy ? 0 : T.stride - 1) - this.warp) * (1 - Math.exp(-14 * dt));
    const st = this.warp;
    if (Math.abs(st) > 0.004) {
      const ct = Math.cos(T.turn),
        sn = Math.sin(T.turn),
        dx = T.dx * ct + T.dz * sn,
        dz = T.dz * ct - T.dx * sn,
        hp = this.hip * 3,
        hx = mp[hp],
        hz = mp[hp + 2],
        down = Math.max(0, st) * 0.14 * this.bs;
      for (let i = 0; i < 2; i++) {
        const f = F[i] * 3,
          far = ((mp[f] - hx) * dx + (mp[f + 2] - hz) * dz) * st;
        sT[i].set(mp[f] + dx * far, mp[f + 1], mp[f + 2] + dz * far);
      }
      if (down > 0) for (let i = 1; i < mp.length; i += 3) mp[i] -= down;
      for (let i = 0; i < 2; i++) {
        const n = i ? 'R' : 'L';
        this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], sT[i]);
        this.refk(F[i], -1);
      }
    }
    for (let i = 0; i < 2; i++) {
      const o = this.lock[i],
        t = O[i] * 3,
        x = mp[t],
        z = mp[t + 2],
        wx = P.x + (x * c + z * s) * S,
        wz = P.z + (z * c - x * s) * S,
        on = T.down[i] && !busy;
      if (on && !o.was) {
        this.onStep?.(i === 0);
        o.lost = false;
      }
      o.was = on;
      if (on && !o.on && !o.lost) {
        o.on = true;
        o.px = wx + o.x;
        o.pz = wz + o.z;
      }
      if (!on) o.on = false;
      if (o.on) {
        o.x = o.px - wx;
        o.z = o.pz - wz;
        const d = Math.hypot(o.x, o.z);
        if (d > 0.2) {
          o.on = false;
          o.lost = true;
          if (d > 0.6) o.x = o.z = 0;
        }
      } else {
        const e = Math.exp(-(busy ? 20 : 13) * dt);
        o.x *= e;
        o.z *= e;
      }
    }
    for (let i = 0; i < 2; i++) {
      const o = this.lock[i];
      if (Math.hypot(o.x, o.z) < 0.001) continue;
      const n = i ? 'R' : 'L',
        t = sT[i].fromArray(mp, F[i] * 3);
      t.x += (o.x * c - o.z * s) / S;
      t.z += (o.x * s + o.z * c) / S;
      this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], t);
      this.refk(F[i], -1);
    }
  }
  private feet(dt: number) {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot];
    if (F[0] < 0 || k.L_Thigh < 0) return;
    const e = 1 - Math.exp(-14 * dt),
      w = this.ikOn;
    for (let i = 0; i < 2; i++) {
      const to = Math.max(-0.45, Math.min(0.45, this.footY[i])) * w;
      this.fy[i] += (to - this.fy[i]) * (to > this.fy[i] ? 1 - Math.exp(-22 * dt) : e); /* up onto a stair quicker than down from it */
    }
    const want = Math.max(-0.4, Math.min(0, this.fy[0], this.fy[1]));
    this.drop += (want - this.drop) * e;
    if (Math.abs(this.fy[0]) + Math.abs(this.fy[1]) + Math.abs(this.drop) + this.squat < 0.004) return;
    const mp = this.mp;
    const T = sT;
    T[0].fromArray(mp, F[0] * 3);
    T[1].fromArray(mp, F[1] * 3);
    for (let i = 1; i < mp.length; i += 3) mp[i] += this.drop - this.squat;
    for (let i = 0; i < 2; i++) {
      const t = T[i],
        low = 1 - smooth((t.y - 0.12) / 0.25);
      t.y += this.fy[i];
      const s = i ? 'R' : 'L';
      this.solve(k[`${s}_Thigh`], k[`${s}_Calf`], F[i], t);
      qc.setFromUnitVectors(
        UP,
        vd
          .copy(UP)
          .lerp(this.footN[i], 0.85 * low * w)
          .normalize(),
      );
      qa.fromArray(this.mq, F[i] * 4)
        .premultiply(qc)
        .toArray(this.mq, F[i] * 4);
      this.refk(F[i], -1);
    }
  }
  /** he stands behind a gun: the left foot ahead, the right one back and turned out, the knees soft. 1 while he aims, about half with the gun low */ stance = 0;
  private wide = 0;
  private set = 0;
  /** how much the feet are held */ private firm = 0;
  private stood = [0, 1].map(() => ({ x: 0, z: 0, a: 0, fx: 0, fz: 0, fa: 0, t: 1 }));
  /** Both feet are held in the world and go to their places in steps, one after the other, also when he turns; none of them slides there. */
  private stand(dt: number, v: number) {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      O = [k.L_Toe0, k.R_Toe0],
      mp = this.mp,
      h = this.heading;
    if (F[0] < 0 || O[0] < 0 || k.L_Thigh < 0) return;
    const on =
      this.stance > 0 &&
      h !== null &&
      v < 0.15 &&
      !this.loose &&
      !this.still &&
      this.crouch < 0.3 &&
      this.squat < 0.09 &&
      this.kneel < 0.05 &&
      !this.over.some((x) => !x.upper && !x.out);
    if (!on && this.set <= 0.001) {
      this.set = 0;
      return;
    }
    const s = this.bs,
      S = this.root.scale.y || 1,
      P = this.root.position,
      y = h ?? this.root.rotation.y,
      c = Math.cos(y),
      n = Math.sin(y),
      hip = this.hip * 3,
      toe = (i: number) => Math.atan2(mp[O[i] * 3] - mp[F[i] * 3], mp[O[i] * 3 + 2] - mp[F[i] * 3 + 2]),
      H = this.stood,
      wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
      held = this.firm;
    this.set = on ? Math.min(1, this.set + dt / 0.4) : this.set * Math.exp(-11 * dt);
    this.firm = on ? 1 : held * Math.exp(-11 * dt);
    if (this.stance > 0) this.wide = this.stance;
    const g = this.wide;
    let far = -1,
      worst = 0;
    for (let i = 0; i < 2; i++) {
      const o = H[i],
        x = (mp[hip] + (i ? -0.125 : 0.1 - 0.015 * g) * s) * S,
        z = (mp[hip + 2] + (i ? -0.17 : 0.2) * g * s) * S;
      if (on && held < 1) {
        /* from where the feet are in the picture */ const fx = mp[F[i] * 3] * S,
          fz = mp[F[i] * 3 + 2] * S,
          a = y + toe(i);
        o.x = P.x + fx * c + fz * n + (o.x - P.x - fx * c - fz * n) * held;
        o.z = P.z + fz * c - fx * n + (o.z - P.z - fz * c + fx * n) * held;
        o.a = a + wrap(o.a - a) * held;
        o.t = 1;
      }
      va.set(P.x + x * c + z * n, y + (i ? -0.25 - 0.37 * g : 0.1), P.z + z * c - x * n);
      const d = Math.hypot(va.x - o.x, va.z - o.z),
        a = Math.abs(wrap(va.y - o.a)),
        off = Math.max(d / 0.07, a / 0.4);
      if (o.t < 1) {
        far = -2;
        o.t = Math.min(1, o.t + dt / 0.24);
        const e = smooth(o.t);
        o.x = o.fx + (va.x - o.fx) * e;
        o.z = o.fz + (va.z - o.fz) * e;
        o.a = o.fa + wrap(va.y - o.fa) * e;
        if (o.t >= 1) this.onStep?.(i === 0);
      } else if (on && far > -2 && off > Math.max(1, worst)) {
        far = i;
        worst = off;
      }
    }
    if (far >= 0) {
      const o = H[far];
      o.fx = o.x;
      o.fz = o.z;
      o.fa = o.a;
      o.t = 0;
    }
    const w = this.firm;
    for (let i = 0; i < 2; i++) {
      const o = H[i],
        x = (o.x - P.x) / S,
        z = (o.z - P.z) / S;
      sT[i].fromArray(mp, F[i] * 3).lerp(va.set(x * c - z * n, this.lib.ankle * s + Math.sin(Math.PI * o.t) * 0.05 * s, x * n + z * c), w);
    }
    for (let i = 1; i < mp.length; i += 3) mp[i] -= 0.035 * s * g * smooth(this.set);
    for (let i = 0; i < 2; i++) {
      const m = i ? 'R' : 'L',
        a = wrap(H[i].a - y - toe(i)) * w;
      this.solve(k[`${m}_Thigh`], k[`${m}_Calf`], F[i], sT[i].clone());
      qa.fromArray(this.mq, F[i] * 4)
        .premultiply(tR.setFromAxisAngle(UP, a))
        .toArray(this.mq, F[i] * 4);
      this.refk(F[i], -1);
    }
  }
  private brace() {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      w = this.step,
      s = this.bs,
      mp = this.mp;
    if (F[0] < 0 || k.L_Thigh < 0) return;
    const y = Math.min(mp[F[0] * 3 + 1], mp[F[1] * 3 + 1]),
      hip = this.hip * 3,
      hx = mp[hip],
      hz = mp[hip + 2];
    for (let i = 0; i < 2; i++) sT[i].fromArray(mp, F[i] * 3).lerp(ve.set(hx + (i ? -0.14 : 0.13) * s, y + (i ? 0.02 : 0) * s, hz + (i ? -0.2 : 0.36) * s), w);
    for (let i = 1; i < mp.length; i += 3) mp[i] -= 0.12 * s * w;
    for (let i = 0; i < 2; i++) {
      const n = i ? 'R' : 'L';
      this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], sT[i].clone(), true);
      // Sole flat on the ground: the foot turns back to how it stands in the bind pose.
      qb.identity();
      for (let b = F[i]; b >= 0; b = this.def.bones[b].parent) qb.premultiply(this.def.bones[b].quat);
      qa.fromArray(this.mq, F[i] * 4)
        .slerp(qb, w)
        .normalize()
        .toArray(this.mq, F[i] * 4);
      this.refk(F[i], -1);
    }
  }
  /** The left foot goes ahead, the right one back onto its toes, and the hips come down between them. */
  private genuflect() {
    const k = this.key,
      F = [k.L_Foot, k.R_Foot],
      O = [k.L_Toe0, k.R_Toe0],
      w = Math.min(1, this.kneel),
      s = this.bs,
      mp = this.mp,
      hip = this.hip * 3;
    if (F[0] < 0 || k.L_Thigh < 0) return;
    const y = this.lib.ankle * s,
      hx = mp[hip],
      hz = mp[hip + 2],
      a = smooth(w / 0.55),
      b = smooth((w - 0.22) / 0.6),
      down = 0.425 * s * smooth((w - 0.08) / 0.92);
    sT[0].fromArray(mp, F[0] * 3).lerp(va.set(hx + 0.13 * s, y, hz + 0.37 * s), a).y += 0.07 * Math.sin(Math.PI * a) * s;
    sT[1].fromArray(mp, F[1] * 3).lerp(va.set(hx - 0.1 * s, y + 0.05 * s, hz - 0.37 * s), b).y += 0.05 * Math.sin(Math.PI * b) * s;
    for (let i = 1; i < mp.length; i += 3) mp[i] -= down;
    for (let i = 0; i < 2; i++) {
      const n = i ? 'R' : 'L';
      this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], sT[i].clone(), true);
      this.level(F[i], i ? b : a);
      if (!i || b < 0.01) continue;
      const tip = (f: number, x: number) => {
        qa.fromArray(this.mq, f * 4)
          .premultiply(qb.setFromAxisAngle(X, x * b))
          .toArray(this.mq, f * 4);
        this.refk(f, -1);
      };
      tip(F[1], 1.05);
      if (O[1] >= 0) tip(O[1], -1.05);
    }
  }
  /** A foot on a pedal, a peg or the ground beside the bike. */
  private rest(i: number) {
    const k = this.key,
      s = i ? 'R' : 'L',
      f = k[`${s}_Foot`],
      w = this.footW[i];
    if (f < 0 || k.L_Thigh < 0) return;
    this.solve(k[`${s}_Thigh`], k[`${s}_Calf`], f, sT[0].fromArray(this.mp, f * 3).lerp(this.footT[i], w), true);
    this.level(f, w);
  }
  /** Sole flat: the foot turns back to how it stands in the bind pose. */
  private level(f: number, w: number) {
    qb.identity();
    for (let b = f; b >= 0; b = this.def.bones[b].parent) qb.premultiply(this.def.bones[b].quat);
    qa.fromArray(this.mq, f * 4)
      .slerp(qb, w)
      .normalize()
      .toArray(this.mq, f * 4);
    this.refk(f, -1);
  }
  private limb(s: 'L' | 'R', t: THREE.Vector3, w: number) {
    const k = this.key,
      h = k[`${s}_Hand`];
    if (h < 0) return;
    this.solve(k[`${s}_UpperArm`], k[`${s}_Forearm`], h, sT[0].fromArray(this.mp, h * 3).lerp(t, w));
    this.refk(h, -1);
  }
  /** Finger direction, palm normal and finger joints of a hand, from the bind pose. */
  private frameOf(i: number): HandFrame | null {
    if (this.hf[i]) return this.hf[i];
    const s = i ? 'R' : 'L',
      bn = this.def.bones,
      at = (n: string) => bn.findIndex((b) => b.name === `Bip01_${s}_${n}` || b.name === `${s}_${n}`);
    const h = this.key[`${s}_Hand`],
      f1 = at('Finger1'),
      f2 = at('Finger2'),
      f4 = at('Finger4');
    if (h < 0 || f1 < 0 || f2 < 0 || f4 < 0) return null;
    const f = bn[f2].pos.clone().normalize(),
      a = bn[f1].pos.clone().sub(bn[f4].pos);
    a.addScaledVector(f, -a.dot(f)).normalize();
    const n = i ? a.clone().cross(f) : f.clone().cross(a);
    const inv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, n, f.clone().cross(n))).invert();
    const joints: HandFrame['joints'] = [];
    const curl = f.clone().cross(n);
    for (const k of [1, 2, 3, 4]) {
      const ax = curl.clone();
      for (const t of ['', '1', '2']) {
        const j = at('Finger' + k + t);
        if (j < 0) break;
        joints.push({ j, ax: ax.clone(), bind: bn[j].quat.clone(), to: new THREE.Quaternion() });
        ax.applyQuaternion(qa.copy(bn[j].quat).invert());
      }
    }
    return (this.hf[i] = { h, inv, palm: bn[f2].pos.clone().multiplyScalar(0.9).addScaledVector(n, 0.025), grip: NaN, index: NaN, joints });
  }
  /** How far the collar bone follows a reach; without it the sleeve is pulled out of the waistcoat. */ shrug = 1;
  private clav = [-2, -2];
  private collar(i: number, t: THREE.Vector3, w: number) {
    if (this.clav[i] === -2) this.clav[i] = this.def.bones.findIndex((b) => b.name.endsWith(i ? 'R_Clavicle' : 'L_Clavicle'));
    const c = this.clav[i],
      a = this.key[i ? 'R_UpperArm' : 'L_UpperArm'];
    if (c < 0 || a < 0 || !this.shrug) return;
    const { mp, mq } = this;
    const C = sA.fromArray(mp, c * 3),
      u = sB
        .fromArray(mp, a * 3)
        .sub(C)
        .normalize(),
      d = sC.copy(t).sub(C).normalize(),
      an = u.angleTo(d);
    if (an < 0.35) return;
    qc.setFromUnitVectors(u, d);
    qb.identity().slerp(qc, (Math.min(0.5, (an - 0.35) * 0.45) / an) * w * this.shrug);
    qa.fromArray(mq, c * 4)
      .premultiply(qb)
      .normalize()
      .toArray(mq, c * 4);
    this.refk(c, -1, this.hf[i]!.h);
  }
  /** Empty hands of somebody who walks: fingers a little bent, half a fist in a run. The recorded steps have none. */
  private loosely(v: number) {
    let w = this.own * (1 - this.carry);
    for (const x of this.over) if (x.upper) w *= 1 - smooth(x.w);
    if (w < 0.01) return;
    const c = 0.2 + 0.55 * smooth((v - 1.7) / 1.7);
    for (let i = 0; i < 2; i++) {
      const F = this.frameOf(i);
      if (!F || this.palms[i].w > 0.999) continue;
      /* no two fingers alike, no two hands alike, and never quite still */ const side = i ? 1.1 : 0.92,
        t = this.ft;
      F.joints.forEach((k, n) => {
        const f = (n / 3) | 0;
        qa.setFromAxisAngle(
          k.ax,
          c * side * (f ? 0.72 + 0.17 * f : 0.6) * (n % 3 === 1 ? 1.25 : 0.9) * (1 + 0.14 * Math.sin(t * 0.43 + i * 2.1 + f * 1.3)),
        ).multiply(k.bind);
        qb.fromArray(this.lq, k.j * 4)
          .slerp(qa, w)
          .toArray(this.lq, k.j * 4);
      });
      this.refk(F.h, -1);
    }
  }
  /** Puts a palm on its target, turns it and curls the fingers. */
  private touch(i: number) {
    const F = this.frameOf(i),
      o = this.palms[i];
    if (!F) return;
    this.collar(i, o.p, o.w);
    const { mq, mp, lq } = this,
      s = i ? 'R' : 'L',
      q = tQ.fromArray(mq, F.h * 4);
    if (o.dir > 0.01) {
      tN.copy(o.n).addScaledVector(o.f, -o.n.dot(o.f)).normalize();
      tR.setFromRotationMatrix(tM.makeBasis(o.f, tN, tC.copy(o.f).cross(tN))).multiply(F.inv);
      q.slerp(tR, o.dir * o.w).toArray(mq, F.h * 4);
    }
    const first = o.index ?? o.grip;
    if (F.grip !== o.grip || F.index !== first) {
      F.grip = o.grip;
      F.index = first;
      F.joints.forEach((k, n) => k.to.setFromAxisAngle(k.ax, 0.12 + (n < 3 ? first : o.grip) * 1.05).multiply(k.bind));
    }
    for (const k of F.joints)
      if (o.w > 0.999) k.to.toArray(lq, k.j * 4);
      else
        qb.fromArray(lq, k.j * 4)
          .slerp(k.to, o.w)
          .toArray(lq, k.j * 4);
    // A hand close to the belly: the elbow goes out to the side, not into the ribs.
    const ua = this.key[`${s}_UpperArm`],
      near = Math.max(0, Math.min(1, (0.5 - tC.fromArray(mp, ua * 3).distanceTo(o.p)) / 0.2)) * o.w;
    if (near > 0.01 && !o.elbow) {
      qc.setFromAxisAngle(Z, (i ? -0.85 : 0.85) * near);
      qa.fromArray(mq, ua * 4)
        .premultiply(qc)
        .normalize()
        .toArray(mq, ua * 4);
      this.refk(ua, F.h, F.h);
    }
    tC.copy(F.palm).multiplyScalar(this.bs).applyQuaternion(q);
    tN.copy(o.p).sub(tC);
    this.solve(
      this.key[`${s}_UpperArm`],
      this.key[`${s}_Forearm`],
      F.h,
      sT[0].fromArray(mp, F.h * 3).lerp(tN, o.w),
      false,
      i ? -1 : 1,
      o.elbow && o.w > 0.02
        ? tC
            .copy(sB.fromArray(mp, this.key[`${s}_Forearm`] * 3))
            .sub(sA.fromArray(mp, ua * 3))
            .normalize()
            .lerp(o.elbow, o.w)
        : null,
    );
    this.wring(i, F.h, o.w);
    this.refk(F.h, -1);
    o.miss = tC
      .copy(F.palm)
      .multiplyScalar(this.bs)
      .applyQuaternion(tR.fromArray(mq, F.h * 4))
      .add(tN.fromArray(mp, F.h * 3))
      .distanceTo(o.p); /* the elbow has used tC */
  }
  /** The hand has its turn; here the arm above it gets its share. The upper arm rolls until its hinge fits the bend of the elbow, the forearm takes most of the
   *  turn of the hand, the wrist the rest: without this the whole turn sat in the wrist and wrung the sleeve like a cloth, and it changed with the step below it. */
  private wring(i: number, h: number, w: number) {
    const { mp, mq, lq } = this,
      B = this.def.bones,
      a = this.key[i ? 'R_UpperArm' : 'L_UpperArm'],
      f = this.key[i ? 'R_Forearm' : 'L_Forearm'],
      U = sA
        .fromArray(mp, f * 3)
        .sub(sB.fromArray(mp, a * 3))
        .normalize(),
      V = sB
        .fromArray(mp, h * 3)
        .sub(sC.fromArray(mp, f * 3))
        .normalize(),
      H = sC.copy(U).cross(V),
      bent = H.length(),
      A = qa.fromArray(mq, a * 4);
    if (bent > 0.15) {
      const now = sD.copy(HINGE).applyQuaternion(A);
      now.addScaledVector(U, -now.dot(U)).normalize();
      H.divideScalar(bent);
      const r = Math.atan2(sP.copy(now).cross(H).dot(U), now.dot(H));
      A.premultiply(qb.setFromAxisAngle(U, Math.max(-1.2, Math.min(1.2, r)) * smooth((bent - 0.15) / 0.55) * ROLL * w)).normalize();
      A.toArray(mq, a * 4);
      qb.fromArray(mq, B[a].parent * 4)
        .invert()
        .multiply(A)
        .toArray(lq, a * 4);
    }
    const F = qb.copy(A).multiply(B[f].quat);
    F.premultiply(qc.setFromUnitVectors(sD.copy(B[h].pos).normalize().applyQuaternion(F), V));
    const d = qc
        .copy(F)
        .multiply(B[h].quat)
        .invert()
        .premultiply(tR.fromArray(mq, h * 4)),
      side = i ? 1 : -1;
    let t = 2 * Math.atan2(d.x * V.x + d.y * V.y + d.z * V.z, d.w) * side;
    t -= 2 * Math.PI * Math.floor((t + TURN) / (2 * Math.PI));
    F.premultiply(d.setFromAxisAngle(V, t * side * WRING)).normalize();
    d.fromArray(mq, f * 4)
      .slerp(F, w)
      .toArray(mq, f * 4);
    F.copy(A)
      .invert()
      .multiply(d)
      .toArray(lq, f * 4);
    d.invert()
      .multiply(tR)
      .toArray(lq, h * 4);
  }
  /** Hands at rest, given up at once for anything else that needs them. */
  private rests(dt: number, v: number) {
    const busy =
      v > 0.12 ||
      this.over.length > 0 ||
      this.crouch > 0.05 ||
      this.fight > 0.01 ||
      this.carry > 0.01 ||
      this.step > 0.01 ||
      this.kneel > 0.01 ||
      this.scared > 0.2 ||
      this.handW[0] + this.handW[1] + this.palms[0].w + this.palms[1].w > 0.01;
    this.easeW = Math.max(-0.6, Math.min(1, this.easeW + (busy ? -4 : 1.5) * dt));
    if (busy && this.easeW < 0) this.easeW = -0.6;
    if (this.easeW <= 0) return;
    const w = smooth(this.easeW),
      E = (this.eased ??= [palm(), palm()]),
      back = this.atEase === 'back';
    this.local('Pelvis', sT[1]);
    for (let i = 0; i < (back ? 2 : 1); i++) {
      const o = E[i],
        x = i ? -1 : 1,
        c = sT[1];
      o.dir = 1;
      o.w = w;
      if (back) {
        o.p.set(c.x + x * 0.025, c.y + 0.02 + i * 0.03, c.z - 0.2 - i * 0.03);
        o.f.set(-x * 0.86, -0.5, 0).normalize();
        o.n.set(0, 0, i ? 1 : -1);
        o.grip = 0.35;
        o.elbow = REST[i];
      } else {
        o.p.set(c.x + 0.125, c.y + 0.07, c.z + 0.125);
        o.f.set(-0.72, -0.38, 0.3).normalize();
        o.n.set(-0.25, -0.1, -0.96).normalize();
        o.grip = 0.6;
        o.elbow = REST[2];
      }
      const keep = this.palms[i];
      this.palms[i] = o;
      this.touch(i);
      this.palms[i] = keep;
    }
  }
  /** Model-space centre of a palm. */
  palm(i: number, out: THREE.Vector3) {
    const F = this.frameOf(i);
    if (!F) return this.local(i ? 'R_Hand' : 'L_Hand', out);
    return out
      .copy(F.palm)
      .multiplyScalar(this.bs)
      .applyQuaternion(tR.fromArray(this.mq, F.h * 4))
      .add(tN.fromArray(this.mp, F.h * 3));
  }
  private write() {
    this.dirty.fill(true);
    if (this.crowd) this.crowd.stale = true;
  }
  /** The matrices of one skeleton, only when a part of it is drawn: turn, width and place of each bone times the way back from the bind pose. */
  private matrices(d: MeshDef, O: Float32Array, o = 0) {
    const { mp, mq, girth: g, bs } = this,
      J = d.joints,
      I = (d.flat ??= Float32Array.from(d.inv.flatMap((m) => m.elements.filter((_, i) => i % 4 < 3))));
    for (let j = 0, i = 0; j < J.length; j++, i += 12, o += 16) {
      const b = J[j] * 3,
        q = J[j] * 4,
        x = mq[q],
        y = mq[q + 1],
        z = mq[q + 2],
        w = mq[q + 3],
        sx = g ? g[b] * bs : bs,
        sy = g ? g[b + 1] * bs : bs,
        sz = g ? g[b + 2] * bs : bs;
      const a = (1 - 2 * (y * y + z * z)) * sx,
        e = 2 * (x * y + z * w) * sx,
        c = 2 * (x * z - y * w) * sx,
        l = 2 * (x * y - z * w) * sy,
        m = (1 - 2 * (x * x + z * z)) * sy,
        n = 2 * (y * z + x * w) * sy,
        r = 2 * (x * z + y * w) * sz,
        s = 2 * (y * z - x * w) * sz,
        t = (1 - 2 * (x * x + y * y)) * sz;
      for (let k = 0; k < 4; k++) {
        const u = I[i + k * 3],
          v = I[i + k * 3 + 1],
          f = I[i + k * 3 + 2],
          p = o + k * 4;
        O[p] = a * u + l * v + r * f;
        O[p + 1] = e * u + m * v + s * f;
        O[p + 2] = c * u + n * v + t * f;
      }
      O[o + 12] += mp[b];
      O[o + 13] += mp[b + 1];
      O[o + 14] += mp[b + 2];
      O[o + 15] = 1;
    }
  }
  /** World position of a bone. */
  bone(k: KeyBone, out: THREE.Vector3) {
    const i = this.key[k];
    if (i < 0) return this.root.localToWorld(out.set(0, 1.4, 0));
    return out
      .fromArray(this.mp, i * 3)
      .applyQuaternion(this.root.quaternion)
      .multiplyScalar(this.root.scale.y)
      .add(this.root.position);
  }
  /** Model-space bone position. */
  local(k: KeyBone, out: THREE.Vector3) {
    const i = this.key[k];
    return i < 0 ? out.set(0, 1, 0) : out.fromArray(this.mp, i * 3);
  }
  /** Puts an object that is a child of the root between the hands. */
  hold(o: THREE.Object3D, dy = 0, dz = 0) {
    this.local('L_Hand', va);
    this.local('R_Hand', vb);
    o.position.copy(va).add(vb).multiplyScalar(0.5);
    o.position.y += dy;
    o.position.z += dz;
  }
  /** A long handle (its own y axis, working end down) through both fists, or level in the right hand while walking. */
  shaft(o: THREE.Object3D, both: boolean) {
    this.palm(1, vb);
    if (both) this.palm(0, va).sub(vb).negate().normalize();
    else va.set(0, 0.12, -1).normalize();
    vc.set(0, 1, 0).addScaledVector(va, -va.y).normalize();
    o.quaternion.setFromRotationMatrix(tM.makeBasis(vd.copy(va).cross(vc), va, vc));
    o.position.copy(vb).addScaledVector(va, both ? -0.5 : 0);
  }
  /** Attaches to one hand (model-space rotation follows the bone). */
  inHand(o: THREE.Object3D, k: KeyBone, off: THREE.Matrix4) {
    const i = this.key[k];
    if (i < 0) return;
    _s.setScalar(1);
    o.matrixAutoUpdate = false;
    o.matrix.compose(_v.fromArray(this.mp, i * 3), _q.fromArray(this.mq, i * 4), _s).multiply(off);
    o.matrixWorldNeedsUpdate = true;
  }
}
