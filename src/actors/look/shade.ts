// Skin, cloth and hair of a person: what is painted on top of the pictures, and in which colours.
import * as THREE from 'three';
import { blank, level } from '../../core/plain';
import { RUFFLE } from './ruffle';
import { jan } from '../jan';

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
  /** he has gloves, see GLOVES */ glove?: boolean;
  /** the skirt of a winter coat lies over it: all of the dress has the colour `knit` */ lap?: boolean;
}
export interface Part {
  kind: 'head' | 'body' | 'cloth' | 'hair' | 'jan';
  far: boolean;
  eye: THREE.Vector3;
  sway: number;
  /** from the middle of the face to an eye, metres */ apart?: number;
}
/** The lower edge of a jumper over the ground, in metres. */
export const hemOf = (p: Part) => (p.eye.y > 0.5 ? p.eye.y : 1.64) * 0.585;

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
    'vec3 wrapN = pWrap * pSkin; vec3 irradiance = saturate( ( vec3( dot( geometryNormal, directLight.direction ) ) + wrapN ) / ( ( 1.0 + wrapN ) * ( 1.0 + wrapN * 0.6 ) ) ) * mix( smoothstep( -0.04, 0.26, dot( pGeo, directLight.direction ) ), 1.0, max( pSkin, pEyeK ) ) * directLight.color; /* no bright flecks on folds of cloth that the sun only just touches */ float pLV = dot( directLight.direction, geometryViewDir ), pNV = saturate( dot( geometryNormal, geometryViewDir ) ), pS = pLV - dotNL * pNV; if ( pEar > 0.0 ) { float bk = saturate( - pLV ); pThru += directLight.color * bk * bk * pEar; } if ( pMouth > 0.5 ) pThru += directLight.color * saturate( pLV ); /* light that falls in between the lips from the front */ irradiance *= mix( 1.0, 0.86 + 0.40 * pS / ( pS > 0.0 ? max( max( dotNL, pNV ), 0.05 ) : 1.0 ), pMatt ); /* threads shade each other: cloth is flatter than a smooth ball and does not darken so much to its edge (Oren and Nayar) */',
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
attribute float aBack; varying float vGlove; uniform float pGlove;
#endif
`;
const FRAG = /* glsl */ `
#ifndef USE_MAP
#define vMapUv vec2( 0.0 )
#endif
varying vec4 vBd; varying float vGlove; uniform float pGlove; uniform sampler2D pMap; uniform float pCold, pSock; uniform vec3 pCloth, pTone, pTrou, pEye; uniform vec4 pAge; uniform float pPrint, pHem, pCut, pFringe, pLady, pWear, pStuff; uniform vec3 pKnit; /* age, stubble, dust, seed */
float pOcc = 1.0, pSkin = 0.0, pEyeK = 0.0, pHairK = 0.0, pStrand = 0.0, pMouth = 0.0, pUp = 0.0, pWool = 0.0, pHide = 0.0, pMatt = 0.0, pEar = 0.0; vec3 pThru = vec3( 0.0 ); vec3 pGeo = vec3( 0.0 ); float pNeck( vec3 p, float hem ) { float a = 0.09 * ( 1.0 - length( vec2( p.x / 0.088, ( p.z + 0.005 ) / 0.11 ) ) ), b = p.y - hem * 1.523 + 0.28 * p.z, h = clamp( 0.5 + ( b - a ) / 0.07, 0.0, 1.0 ); return mix( b, a, h ) - 0.035 * h * ( 1.0 - h ); } /* over 0 inside the round neck of a jumper */ const vec3 pWrap = vec3( 0.20, 0.13, 0.105 ); /* more red than this turns a face orange when the sun comes from the side */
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
/** 1 in Sangar: the hero of before (?hero=old) wears fingerless leather gloves. */
export const GLOVES = { value: 0 };
/** In a long dress (body) or a scarf (head). */
const lady = (n: string, kind: Part['kind']) => (kind === 'body' ? /^(woman_[ab]|w_|c_dress|girl)/ : /^(woman|w_|girl)/).test(n);
/** What a piece of cloth is: 1 a hat with the loose end of a turban, 2 the sewn hem of a scarf, 3 a shawl, 4 a winter coat, 5 a coat that belongs to the figure. */
const wear = (n: string) => (n === 'winter_jacket' ? 4 : /_hat/.test(n) ? 1 : /_shawl$/.test(n) ? 3 : /_coat(\.\d+)?$/.test(n) ? 5 : /^(woman|w_).*_opacity/.test(n) ? 2 : 0);
/** What it is made of: 1 wool, 0 cotton, -1 glass or metal, which shines as its file says. A new piece is known by the end of its name. */
export const stuff = (m: THREE.MeshStandardMaterial) =>
  /_(ring|equipment)|^g_/.test(m.name) ? -1 : /_(vest|coat|shawl|cowl)|^winter_jacket/.test(m.name) || PAKOL.test(m.name) ? 1 : 0;
const PAKOL = /^(h_beard|man_c)_hat/;
/** Skin, cloth and hair of a person on top of the painted textures. Clones need this again. */
export function dress(m: THREE.MeshStandardMaterial, p: Part, dye: Dye = {}) {
  const lin = (h?: number) => {
    const c = new THREE.Color(1, 1, 1);
    if (h !== undefined) c.set(h);
    return c;
  };
  const u = {
    pCold: COLD,
    pRuffle: RUFFLE,
    pSock: { value: dye.sock ? 1 : 0 },
    pGlove: dye.glove ? GLOVES : { value: 0 },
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
    pStuff: { value: stuff(m) },
    pKnit: { value: lin(dye.knit) },
    pCut: { value: dye.short ? (p.eye.y > 0.5 ? p.eye.y : 1.64) * 0.525 : -1 },
    pHem: { value: dye.lap ? -1 : dye.knit === undefined ? 9 : hemOf(p) },
  };
  if (p.kind === 'jan') {
    m.userData.part = p;
    m.userData.dye = dye;
    parts.set(m.name, p);
    return jan(m, u, PHYS, FRAG, p.far, p.apart);
  }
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
  if (m.userData.sewn) D.SEWN = /_cowl/.test(m.name) ? '2' : '1';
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
          (p.sway && p.kind === 'hair' ? 'uniform vec3 pRuffle, pEye;' : '') +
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
      #if defined( P_SWAY ) && defined( P_HAIR ) && defined( USE_SKINNING )
        if ( aBd.z < 0.06 || aBd.y > pEye.y + 0.03 ) { /* not the lashes; tips more than roots, no two locks alike */
          float tip = 1.0 - uv.y, own = sin( aBd.x * 190.0 + aBd.z * 140.0 ), k = tip * tip * ( 0.35 + 0.65 * smoothstep( 0.03, 0.09, aBd.y - pEye.y ) ) * ( 1.0 + 0.45 * own );
          vec3 go = pRuffle * k + length( pRuffle ) * k * 0.3 * vec3( sin( gTime * 11.0 + own * 5.0 ), 0.0, cos( gTime * 9.0 + own * 4.0 ) );
          go = go * mat3( modelMatrix ) / dot( modelMatrix[ 1 ].xyz, modelMatrix[ 1 ].xyz ); vec3 on = normalize( objectNormal ); transformed += go - on * min( 0.0, dot( go, on ) );
        }
      #elif defined( P_SWAY ) && defined( USE_SKINNING )
        { float hem = P_SWAY < 0.5 ? ( 1.0 - smoothstep( 0.5, 0.95, aBd.y ) ) * step( 0.42, aBd.y ) * step( aBd.w, 0.5 ) * step( abs( aBd.x ), 0.3 ) : 0.0; vec3 at = ( modelMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz; float t = gTime * 2.3 + at.x * 1.7 + at.z * 2.1; vec2 w = vec2( sin( t + aBd.y * 9.0 + aBd.x * 6.0 ), cos( t * 0.83 + aBd.y * 7.0 + aBd.z * 5.0 ) ) * ( 0.003 + 0.0035 * min( 2.5, length( gWind ) ) ); transformed.xz += w * hem; }
      #endif`,
      );
    if (p.kind === 'head')
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n#ifdef USE_SKINNING\n/* the hem of the scarf lies on the sleeves, it does not sink into them */\nif (pLady > 0.5) { vec4 bh = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.08 * (1.0 - smoothstep(1.16, 1.32, aBd.y)) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bh.z / bh.w * gl_Position.w; }\n#endif',
      );
    if (p.far)
      s.vertexShader = s.vertexShader.replace(
        '#include <skinnormal_vertex>',
        '#include <skinnormal_vertex>\n/* the turned-in edge of a hem looks at the ground and darkened the whole cloth above it, see crowdGeo() */ if ((aBd.w < 0.5 || abs(aBd.w - 3.0) < 0.5) && objectNormal.y < -0.15) objectNormal = normalize(vec3(objectNormal.x, -0.15, objectNormal.z));',
      );
    if (p.kind === 'cloth')
      s.vertexShader = s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n#if defined( USE_SKINNING ) && defined( SEWN )\n/* the scarf lies on the waistcoat and on the winter jacket */\nif (pCold > 0.5 || SEWN == 2) { vec4 bw = projectionMatrix * vec4(mvPosition.xyz * (1.0 - (pCold > 0.5 ? 0.07 : 0.035) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bw.z / bw.w * gl_Position.w; }\n#endif\n#ifdef USE_SKINNING\n/* the end of a turban lies on the back, it does not sink into shirt, coat or jacket, also when he leans and looks up; from the front his neck hides it */\nif (pWear == 1.0 && aBd.z < 0.0 && aBd.y > 0.9) { float bk = smoothstep(-0.2, 0.3, dot(normalize(transformedNormal), normalize(-mvPosition.xyz))); vec4 bt = projectionMatrix * vec4(mvPosition.xyz * (1.0 - mix(0.05, 0.14, bk) * (1.0 - smoothstep(1.48, 1.60, aBd.y)) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bt.z / bt.w * gl_Position.w; }\n/* the sewn hem goes with its scarf */\nif (pWear == 2.0) { vec4 bh = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.07 * (1.0 - smoothstep(1.16, 1.32, aBd.y)) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bh.z / bh.w * gl_Position.w; }\nif (pWear == 3.0) { vec4 bw = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.06 * smoothstep(0.15, 0.40, aBd.y - transformed.y) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bw.z / bw.w * gl_Position.w; }\n/* a fold of the dress that comes through the skirt of the coat in a long step stays behind it */\nif (pWear == 4.0) { vec4 bc = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.07 * (1.0 - smoothstep(0.66, 0.8, aBd.y)) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bc.z / bc.w * gl_Position.w; }\n#endif',
      );
    if (p.kind === 'body')
      s.vertexShader = s.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (pCold + pSock > 0.5 && dot(aShoeN, aShoeN) > 0.5) objectNormal = aShoeN;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n#ifdef USE_SKINNING\n{ float hand = step( 0.5, aBd.w ) * step( aBd.w, 1.5 ); vGlove = hand * aBack * pGlove; if ( vGlove > 0.0 ) { mvPosition.xyz += normalize( transformedNormal ) * 0.0014 * smoothstep( 0.44, 0.56, vGlove ); gl_Position = projectionMatrix * mvPosition; }\nvec4 bq = projectionMatrix * vec4(mvPosition.xyz * (1.0 + aBack * ( 1.0 - hand ) * 0.05 / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bq.z / bq.w * gl_Position.w; }\n#endif\n#ifdef USE_SKINNING\n/* in the cold a jacket lies over the shirt: what is under it stays behind the wool, also when the back bends */\nif (pCold > 0.5 && (aBd.w < 0.5 || aBd.w > 2.5 && aBd.w < 3.5) && aBd.y > 0.75) { float mid = 1.0 - smoothstep(0.13, 0.20, abs(aBd.x)); vec4 bj = projectionMatrix * vec4(mvPosition.xyz * (1.0 + 0.05 * (1.0 - mid * (1.0 - smoothstep(0.82, 0.90, aBd.y) * (1.0 - smoothstep(1.30, 1.36, aBd.y)))) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bj.z / bj.w * gl_Position.w; }\n#endif\n/* a knee that comes through the skirt in a long step stays behind the cloth */\nif (pLady > 0.5 && pSat < 0.5 && aBd.w > 2.5 && aBd.w < 3.5) { vec4 bt = projectionMatrix * vec4(mvPosition.xyz * (1.0 + 0.11 * smoothstep(0.20, 0.34, aBd.y) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bt.z / bt.w * gl_Position.w; }\n/* on the ground: of a woman shoes and ankles too, but never behind the ground */\nif (pSat > 0.5 && aBd.w < 3.5 && (aBd.w > 2.5 || pLady > 0.5 && (aBd.w > 1.5 || (aBd.w > 0.5 && aBd.y < 0.4)))) { vec4 bs = projectionMatrix * vec4(mvPosition.xyz * (1.0 + (pLady > 0.5 ? min(0.34, 1.6 * max(0.0, transformed.y)) : 0.16) / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bs.z / bs.w * gl_Position.w; }',
        );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float gDay, gEdge;\n' +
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
        #ifdef P_CLOTH
        pWool = max( 0.0, pStuff );
        #elif defined( P_BODY )
        pWool = pSock * k2; pHide = ( 1.0 - pSock ) * k2;
        #endif
        #ifdef P_HEAD
          /* painted hair is not skin: dull, with strands */
          { float hr = k1 * ( 1.0 - smoothstep( 0.02, 0.075, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) ) * ( 1.0 - step( vMapUv.x, 0.36 ) * step( max( 0.58, 0.48 + 0.55 * vMapUv.x ), vMapUv.y ) ); pSkin *= 1.0 - hr; pHairK = hr; float lock = texture2D( pMap, vMapUv * vec2( 34.0, 5.0 ) ).a; pStrand = lock * 0.8 + dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) * 14.0; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * ( 0.5 + 0.9 * lock ) + vec3( 0.0130, 0.0092, 0.0070 ) * ( 0.4 + lock ), hr ); }
          { float br = k1 * exp( -pow( ( fp.y - 0.0165 ) / 0.0075, 2.0 ) ) * ( 1.0 - smoothstep( 0.045, 0.055, abs( fp.x ) ) ) * step( 0.0, fp.z ) * ( 1.0 - smoothstep( 0.03, 0.10, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.12, 0.06, 0.036 ), br * ( 0.05 + 0.20 * texture2D( pMap, vMapUv * vec2( 40.0, 14.0 ) ).a ) ); } /* skin shows between the hairs of the brows */
          float mouth = pMouth = k1 * step( vMapUv.x, 0.36 ) * step( max( 0.58, 0.48 + 0.55 * vMapUv.x ), vMapUv.y );
          pSkin = k1 * ( 1.0 - mouth );
          { float ml = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, ml * mix( vec3( 2.1, 0.62, 0.55 ), vec3( 1.1, 1.05, 0.92 ), smoothstep( 0.16, 0.30, ml ) ), mouth ); diffuseColor.rgb += mouth * vec3( 0.014, 0.005, 0.004 ) * ( 1.0 - smoothstep( 0.04, 0.2, ml ) ); } /* dark red, and the teeth stay bright */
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
        if ( vGlove > 0.0 ) { /* worn brown leather, paler where it is rubbed, a hem with stitches round each finger */
          float w = max( 0.01, fwidth( vGlove ) * 0.7 ), on = smoothstep( 0.5 - w, 0.5 + w, vGlove ), t = texture2D( pMap, vMapUv * 31.0 ).r, line = exp( - pow( ( vGlove - 0.60 ) / 0.022, 2.0 ) ) * ( 1.0 - smoothstep( 1.5, 4.0, vViewPosition.z ) );
          vec3 hide = mix( vec3( 0.082, 0.038, 0.018 ), vec3( 0.216, 0.122, 0.065 ), clamp( 2.2 * dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) - 0.12, 0.0, 0.32 ) ) * ( 0.7 + 0.5 * t ) * ( 1.0 - 0.45 * line * step( 0.35, fract( ( vMapUv.x + vMapUv.y ) * 260.0 ) ) ) * ( 1.0 - 0.5 * exp( - pow( ( vGlove - 0.5 ) / 0.03, 2.0 ) ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, hide, on ); pSkin *= 1.0 - on; pHide = max( pHide, 0.6 * on );
        }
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
          float up = ( pHem < 0.0 ? max( cl, k3 ) : cl ) * smoothstep( pHem - 0.003, pHem + 0.003, vBd.y ); float neck = pHem < 0.0 || pLady > 0.5 ? -1.0 : vBd.y < pHem * 1.4 ? -1.0 : pNeck( vBd.xyz, pHem ); up *= 1.0 - smoothstep( -0.0015, 0.0015, neck ); /* the collar of the shirt looks out at the neck */ pUp = up; pWool = max( pWool, up ); if ( up > 0.0 ) { float g = dot( diffuseColor.rgb / max( pCloth, vec3( 0.02 ) ), vec3( 0.333 ) ); g = pHem < 0.0 ? 0.65 + 0.5 * g : mix( g, 0.82, 0.55 ); float rib = neck > -0.022 && neck < 0.0 && abs( vBd.x ) < 0.12 ? 0.5 + 0.5 * sin( atan( vBd.x, vBd.z ) * 90.0 ) : vBd.y < pHem + 0.055 ? 0.5 + 0.5 * sin( ( vBd.x + vBd.z ) * 700.0 ) : 0.5 + 0.5 * sin( vMapUv.x * 1500.0 ) * sin( vMapUv.y * 1100.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, pKnit * g * mix( 0.86, 0.7 + 0.4 * rib, 1.0 - smoothstep( 2.0, 6.0, vViewPosition.z ) ), up ); }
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
        #if defined( P_FAR ) && defined( P_HEAD )
        diffuseColor.rgb *= 1.0 - 0.09 * pSkin; /* close by, eye sockets, brows and stubble make a face darker */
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
        #endif
        #if defined( P_BODY ) || defined( P_CLOTH )
        {
          #ifdef P_FAR
          float f = 0.63; /* the mean of the picture: from far as dusty as close by, but without a reading */
          #else
          float f = texture2D( pMap, vBd.xy * 1.6 + vBd.z ).b;
          #endif
          float c = 1.0 - pSkin, hem = ( 1.0 - smoothstep( 0.05, 0.62, vBd.y ) ), kn = exp( -pow( ( vBd.y - 0.50 ) / 0.09, 2.0 ) ) * 0.5;
          float dust = clamp( ( hem + kn * k3 + 0.12 ) * ( 0.35 + 0.95 * f ), 0.0, 1.0 ) * pAge.z * c * ( 1.0 - max( mix( 0.35, 0.85, smoothstep( 0.02, 0.07, vBd.y ) ), 0.75 * pCold ) * k2 ); /* leather is wiped, wool in the snow stays dark */ diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.32, 0.22 ) * ( 0.55 + 0.5 * f ), dust * 0.75 );
          #ifdef P_CLOTH
          if ( pWear == 4.0 ) { vec2 s = pSew( vBd.xyz ); diffuseColor.rgb *= ( 0.68 + 0.32 * s.x ) * ( 0.85 + 0.3 * f ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.03, 0.025, 0.02 ), s.y ); }
          #endif
          #ifdef P_FAR
          diffuseColor.rgb *= mix( 1.0, 0.98, c * ( 1.0 - k2 ) );
          #else
          diffuseColor.rgb *= mix( 1.0, mix( 0.86, 0.80, pWool ) + mix( 0.24, 0.36, pWool ) * texture2D( pMap, vMapUv * ( pWool > 0.5 ? 12.0 : 40.0 ) ).r, c * ( 1.0 - k2 ) ) * ( 1.0 + c * ( 1.0 - k2 ) * mix( 0.16, 0.9, pWool ) * ( dA.a - 0.5 ) ); /* wool is spun from lighter and darker hairs */
          #endif
        }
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
        #ifndef P_FAR
        { float ax = abs( fp.x ) - 0.031, wet = exp( - pow( ( fp.y + 0.0068 - 9.0 * ax * ax ) / 0.0011, 2.0 ) ) * ( 1.0 - smoothstep( 0.010, 0.015, abs( ax ) ) ); roughnessFactor = mix( roughnessFactor, 0.45, 0.8 * pSkin * exp( - pow( fp.x / 0.025, 4.0 ) - pow( ( fp.y + 0.071 ) / 0.009, 4.0 ) ) ); roughnessFactor = mix( roughnessFactor, 0.2, pSkin * wet ); } /* lips, and the wet edge under the eye */
        pEar = pSkin * smoothstep( 0.072, 0.082, abs( fp.x ) ) * smoothstep( - 0.075, - 0.055, fp.y ) * ( 1.0 - smoothstep( 0.02, 0.035, fp.y ) );
        #endif
        roughnessFactor = mix( roughnessFactor, 0.07, pEyeK ); roughnessFactor = mix( 0.93, roughnessFactor, min( 1.0, pSkin + pEyeK + pHairK ) ); /* a scarf painted on the head is cotton, not leather */
      #elif !defined( P_HAIR )
        if ( pStuff > -0.5 ) {
          float worn = clamp( 1.0 - smoothstep( 0.01, 0.07, vBd.y ) + 0.25 * pAge.z + 0.45 * pCold, 0.0, 1.0 ); /* leather is dull near the ground, from dust and from snow */
          roughnessFactor = mix( mix( mix( 0.88, 0.97, pWool ), mix( 0.42, 0.8, worn ), pHide ), 0.58, pSkin );
        }
        roughnessFactor = mix( roughnessFactor, 0.9, pHairK );
      #endif`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        /* glsl */ `#include <normal_fragment_begin>
      #if defined( P_CLOTH ) && ! defined( P_FAR )
        if ( pWear > 3.5 ) { /* a fold in the armpit turns away from the way its points look: it takes the light of the side it shows */
          vec3 face = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ); float off = dot( normal, face );
          if ( off < 0.6 ) normal = normalize( mix( face, normal, smoothstep( - 0.2, 0.6, off ) ) );
          #ifdef USE_NORMALMAP_TANGENTSPACE
          tbn[ 2 ] = normal;
          #endif
        }
      #endif
      pGeo = normal;
      #ifndef P_HAIR
        pMatt = ( 1.0 - max( max( pSkin, pEyeK ), max( pHairK, pHide ) ) ) * step( - 0.5, pStuff );
      #endif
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
          float c = 1.0 - pSkin; if ( near > 0.0 && c > 0.5 ) { float s = pWool > 0.5 ? 12.0 : 40.0, h = texture2D( pMap, q * s ).r; b += ( vec2( texture2D( pMap, ( q + qx ) * s ).r, texture2D( pMap, ( q + qy ) * s ).r ) - h ) * mix( 0.0005, 0.0011, pWool ) * ( 1.0 - pHide ) * near * ( 1.0 - smoothstep( 0.25, 0.6, s * float( textureSize( pMap, 0 ).x ) * max( length( qx ), length( qy ) ) ) ); /* threads finer than a pixel would break up into dots */ }
          #ifdef P_BODY
          if ( pLady > 0.5 ) { /* the men's cloth has its own folds; round the inner leg these became stripes */ vec3 B = vBd.xyz, Bx = dFdx( B ), By = dFdy( B ); float low = ( 1.0 - smoothstep( 0.85, 1.12, B.y ) ); vec2 f0 = vec2( atan( B.x, B.z + 0.02 ) * 0.62 + pAge.w, B.y * 0.16 ), fx = vec2( atan( B.x + Bx.x, B.z + Bx.z + 0.02 ) * 0.62 + pAge.w, ( B.y + Bx.y ) * 0.16 ), fy = vec2( atan( B.x + By.x, B.z + By.z + 0.02 ) * 0.62 + pAge.w, ( B.y + By.y ) * 0.16 ); if ( abs( fx.x - f0.x ) > 1.0 || abs( fy.x - f0.x ) > 1.0 ) { fx = f0; fy = f0; }
            float g = pSoft( f0, 4 ); b += ( vec2( pSoft( fx, 4 ), pSoft( fy, 4 ) ) - g ) * 0.022 * low * c * ( 1.0 - k2 );
            vec2 w0 = vec2( B.x * 1.3 + B.z * 0.7, B.y * 2.1 - B.x * 0.8 ), wx = vec2( ( B.x + Bx.x ) * 1.3 + ( B.z + Bx.z ) * 0.7, ( B.y + Bx.y ) * 2.1 - ( B.x + Bx.x ) * 0.8 ), wy = vec2( ( B.x + By.x ) * 1.3 + ( B.z + By.z ) * 0.7, ( B.y + By.y ) * 2.1 - ( B.x + By.x ) * 0.8 ); float r = pSoft( w0, 3 ); b += ( vec2( pSoft( wx, 3 ), pSoft( wy, 3 ) ) - r ) * 0.010 * c * ( 1.0 - k2 ); }
          #endif
        #endif
        #ifdef P_CLOTH
          if ( ( pWear == 0.0 || pWear == 5.0 ) && near > 0.0 ) { /* soft folds: a waistcoat is worn wool, not a board */ vec3 B = vBd.xyz, Bx = dFdx( B ), By = dFdy( B ); vec2 k0 = vec2( B.x * 0.9 + B.z * 0.7, B.y * 1.5 - B.x * 0.6 ), kx = vec2( ( B.x + Bx.x ) * 0.9 + ( B.z + Bx.z ) * 0.7, ( B.y + Bx.y ) * 1.5 - ( B.x + Bx.x ) * 0.6 ), ky = vec2( ( B.x + By.x ) * 0.9 + ( B.z + By.z ) * 0.7, ( B.y + By.y ) * 1.5 - ( B.x + By.x ) * 0.6 ); float r = pSoft( k0, 3 ); b += ( vec2( pSoft( kx, 3 ), pSoft( ky, 3 ) ) - r ) * 0.02 * near; }
          if ( pWear == 4.0 ) { vec3 B = vBd.xyz, Bx = dFdx( B ), By = dFdy( B ); float r = pSoft( vec2( B.x * 1.1 + B.z * 0.6, B.y * 1.7 - B.x * 0.7 ), 3 ); b += ( vec2( pSoft( vec2( ( B.x + Bx.x ) * 1.1 + ( B.z + Bx.z ) * 0.6, ( B.y + Bx.y ) * 1.7 - ( B.x + Bx.x ) * 0.7 ), 3 ), pSoft( vec2( ( B.x + By.x ) * 1.1 + ( B.z + By.z ) * 0.6, ( B.y + By.y ) * 1.7 - ( B.x + By.x ) * 0.7 ), 3 ) ) - r ) * 0.02; /* heavy cloth hangs in soft folds */
            vec2 h = pSew( B ); b += ( vec2( pSew( B + Bx ).x, pSew( B + By ).x ) - h.x ) * 0.0035; }
        #endif
        normal = pBump( normalize( mix( normal, nonPerturbedNormal, pMatt * mix( 0.55, 0.25, pWool ) ) ), - vViewPosition, b ); /* the painted folds are as sharp as those of silk */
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
      outgoingLight += pHide * ( 1.0 - 0.7 * pCold ) * totalSpecular * 0.35; /* waxed leather throws back more than cloth */
      if ( pWool > 0.0 ) outgoingLight += pWool * ( totalDiffuse / max( diffuseColor.rgb, vec3( 0.004 ) ) * ( diffuseColor.rgb + 0.03 ) * 0.47 * pow( 1.0 - saturate( dot( pGeo, normalize( vViewPosition ) ) ), 4.0 ) - reflectedLight.directSpecular * 0.7 ); /* fine hairs on the edge of wool catch the light that falls there */
        #ifdef P_HEAD
      if ( pEar > 0.0 ) outgoingLight += pThru * diffuseColor.rgb * vec3( 0.20, 0.060, 0.030 ) * ( 0.12 + 0.88 * ( 1.0 - saturate( dot( pGeo, normalize( vViewPosition ) ) ) ) ); /* a lamp behind the ear shines through it */
      if ( pMouth > 0.5 ) outgoingLight = ( totalDiffuse + diffuseColor.rgb * irradiance * 0.22 + diffuseColor.rgb * pThru * 0.07 + totalSpecular * 0.05 ) * vec3( 1.25, 0.95, 0.85 ); /* no sky inside an open mouth */
      if ( pMouth > 0.5 ) outgoingLight = mix( outgoingLight, dot( outgoingLight, vec3( 0.3, 0.59, 0.11 ) ) * vec3( 1.08, 1.0, 0.86 ), smoothstep( 0.0, 0.25, outgoingLight.b / max( outgoingLight.r, 1e-4 ) - 0.75 ) ); /* and no blue teeth at night */
        #endif
      #endif
      #ifdef USE_CSM
      outgoingLight += reflectedLight.indirectDiffuse * 2.6 * ( 1.0 - gF ); /* light walls close by: no black figures in rooms */
      #endif
      { /* by night the sky draws the edge of a man, so that he stands out from a dark wall */ float dk = pow( 1.0 - gDay, 6.0 ) * ( 1.0 - pMouth ), e = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), up = 0.4 + 0.6 * saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
        outgoingLight += dk * vec3( 0.62, 0.78, 1.0 ) * ( diffuseColor.rgb * 0.085 * up + 0.06 * gEdge * e * e * e * up ); }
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
export const made = new Map<string, THREE.Material>();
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
  c.userData = m.userData.sewn ? { sewn: 1 } : {};
  dress(c, p, d);
  made.set(id, (v = c));
  return v;
}
