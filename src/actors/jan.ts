import * as THREE from 'three';
// @ts-expect-error three ships this file without types
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

/** The new Jan of the test version: head, clothes, gear and hair on one drawing program and its variants. His pictures hold what the others get painted on by look/shade.ts (sunburn, stubble, seams), so none of that is added here.
 *  Made by tools/characters/jan. Red of the roughness picture is the shade from around; `aFlow` of the hair holds the way of the strands and their shade. */
/** Laila (tools/characters/laila) is drawn by the same program: her files have the same parts. */
export const isJan = (name: string) => /^(jan|laila)_/.test(name);
/** The hero of the game is the new Jan; ?hero=old shows him as he was, for comparing. The line-up pages have no such address: there `hero` is the old one and `jan` the new one. */
export const heroFile = (q?: URLSearchParams) => (q && q.get('hero') !== 'old' ? 'jan' : 'hero');
/** How badly he has been hurt lately, 0 to 1: dust, then a grazed cheek, then a cut in his brow. The hero of the game sets it. */
export const HURT = { value: 0 };
/** 0..1: his clothes and hair are wet, he has been in a lake: swim.ts */ export const SOAKED = { value: 0 };
/** Snow that lies on him, 0 to 1. */
export const SNOWY = { value: 0 };
/** 1: without his backpack */ const BARE = { value: 0 };
/** Other colours of jacket, trousers, shirt and scarf: the colour, and how bright that cloth is in his pictures; 0 leaves it as it is. */
export const DYES = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) };
const BRIGHT = [0.0223, 0.0211, 0.0094, 0.0730], GEAR = 5;
/** Which piece a point belongs to is what its mark has behind the point, in twentieths: 1 to 4 as in DYES, 5 his backpack. */
const worn = (w: number) => Math.round((w - Math.floor(w)) * 20);
export function dye(c: (number | undefined)[]) {
  const k = new THREE.Color();
  c.forEach((h, i) => (h == null ? DYES.value[i].set(0, 0, 0, 0) : (k.set(h), DYES.value[i].set(k.r, k.g, k.b, BRIGHT[i]))));
}
/** metres that his backpack stands out behind his chest */ export const PACK = 0.33;
/** The hair is cut out where its picture is this dense, */ const CORE = 0.45;
/** and what is thinner there is drawn over it once more, half clear, by this material: soft ends without stairs. */ export const fringes = new WeakMap<THREE.Material, THREE.Material>();
/** Kinds of surface besides those of look/shade.ts: the upper roll of the scarf, and the scarf pulled over the nose. Only one of the two is drawn. */
const ROLL = 5,
  MASK = 6;

const HAIR = /* glsl */`
      #ifdef J_HAIR
      { /* the sun runs over the strands as two bands across them, the second one brown (Kajiya and Kay) */
        #if NUM_DIR_LIGHTS > 0
        vec3 T = normalize( vFlow ), H = normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) ); float id = mix( dot( diffuseColor.rgb, vec3( 0.33 ) ) * SPARK, HUSH, pBlur * STILL ), a = dot( normalize( T + normal * ( 0.06 + 0.16 * id ) ), H ), c = dot( normalize( T + normal * ( - 0.14 + 0.22 * id ) ), H );
        vec3 sun = reflectedLight.directDiffuse / max( diffuseColor.rgb, vec3( 0.004 ) ); outgoingLight += sun * ( vec3( 0.040, 0.040, 0.042 ) * mix( 1.0, 0.6, pBlur ) * pow( max( 0.0, 1.0 - a * a ), mix( 60.0, 22.0, pBlur ) ) + vec3( 0.017, 0.014, 0.012 ) * pow( max( 0.0, 1.0 - c * c ), 14.0 ) ) * ( 0.4 + id ) * pOcc;
        vec3 S = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz * 0.4 + normalize( vViewPosition ) ); float e = dot( normalize( T + normal * ( 0.30 * id - 0.06 ) ), S ); outgoingLight += reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 0.004 ) ) * vec3( 0.040, 0.040, 0.042 ) * pow( max( 0.0, 1.0 - e * e ), 6.0 ) * ( 0.1 + 2.0 * id ) * pOcc * smoothstep( 0.35, 0.9, vShade ) * SKY; /* and the sky */
        #endif
        outgoingLight -= totalSpecular;
      }
      #endif`;

/** The light of skin: red goes round the edge of the shade and forgets the pores. */
const BENT = /* glsl */ `
vec3 pBent( vec3 n, vec3 l ) { vec3 b = vec3( dot( normalize( mix( n, pGeo, 0.85 ) ), l ), dot( normalize( mix( n, pGeo, 0.5 ) ), l ), dot( normalize( mix( n, pGeo, 0.3 ) ), l ) ); return mix( vec3( dot( n, l ) ), b.g + clamp( b - b.g, -0.035, 0.035 ), pSkin ); } /* only a little apart: in the deep fold under the eye it would turn orange */
#ifdef J_HAIR
#define GLOSS 0.0
#ifdef J_HER
#define SPARK 9.0
#define HUSH 0.12
#define SKY mix( 3.0, 1.0, smoothstep( 0.0, 1.5, dot( reflectedLight.directDiffuse, vec3( 0.33 ) ) / max( 0.0005, dot( reflectedLight.indirectDiffuse, vec3( 0.33 ) ) ) ) ) /* where the sun does not reach, else her head is one black spot */
#define STILL 0.45 /* long combed locks: seen from far too */
#define FLAT false
#else
#define SPARK 5.6
#define HUSH 0.17 * vShade
#define STILL 1.0
/* with the sun behind him only the sky shows the locks; beard, brows and lashes lie flat on the skin and take none of it */
#define FLAT ( vMapUv.y > 0.667 )
#define SKY ( FLAT ? 0.0 : 1.0 + mix( 0.7, 0.3, pBlur ) * ( 1.0 - smoothstep( 0.2, 2.0, dot( reflectedLight.directDiffuse, vec3( 1.0 ) ) / max( 0.0001, dot( reflectedLight.indirectDiffuse, vec3( 1.0 ) ) ) ) ) )
#endif
#else
#define GLOSS 1.0
#ifdef J_HER
#define DARK mix( 0.060, 0.018, smoothstep( 0.69, 0.73, vMapUv.y ) ) /* her brows, not the roots of her hair */
#else
#define DARK 0.060
#endif
uniform float pApart; vec2 pLook = vec2( 9.0, 0.0 ); /* millimetres from the middle of the pupil, and the angle round it */
float pRay( float t, float n, float seed ) { float x = t / 6.2831853 * n, i = floor( x ), f = smoothstep( 0.0, 1.0, x - i ); vec2 k = fract( sin( mod( vec2( i, i + 1.0 ), n ) * 12.9898 + seed ) * 43758.5453 ); return mix( k.x, k.y, f ); }
#endif
`;
/** An eye has a clear front that bends the view, and an iris that lies behind it, fine veins towards the corners; the colour of the points is the shade of the lids. */
const EYE = /* glsl */ `
        if ( pEyeK > 0.5 ) {
          vec2 g = ( vBd.xy - vec2( pEye.x + sign( vBd.x ) * pApart, pEye.y ) ) / 0.0121; float r0 = 12.0 * length( g ), t0 = atan( g.y, g.x ); vec3 lids = diffuseColor.rgb, n = normalize( vNormal );
          float r = r0 * 0.94, t = t0 + 0.02 * sin( r * 1.9 ), ray = 0.5 * pRay( t + 0.015 * sin( r * 2.3 ), 118.0, 1.0 ) + 0.3 * pRay( t - 0.01 * r, 53.0, 2.0 ) + 0.2 * pRay( t, 13.0, 3.0 ), cloud = pRay( t + 0.1 * sin( r * 1.7 ), 7.0, 5.0 );
          vec3 iris = mix( vec3( 0.062, 0.0315, 0.0155 ), vec3( 0.080, 0.0415, 0.0195 ), ( 1.0 - smoothstep( 2.3, 4.1, r ) ) * ( 0.55 + 0.45 * cloud ) ) * mix( 0.84, 1.16, ray ) * mix( 0.92, 1.08, cloud ); iris = mix( iris, vec3( 0.031, 0.0150, 0.0070 ) * mix( 0.85, 1.15, ray ), smoothstep( 3.9, 5.35, r ) * 0.72 ); iris = mix( iris, vec3( 0.012, 0.0080, 0.0056 ), 0.80 * smoothstep( 4.75, 5.5, r ) );
          iris *= smoothstep( 1.89, 2.25, r ); iris += 0.0085 * ( 1.0 - smoothstep( 1.95, 2.35, r ) ) + 0.002;
          float a = t0 * 13.0 + 1.1 * sin( r0 * 1.3 + t0 * 3.0 ) + 0.5 * sin( r0 * 3.1 ), b = t0 * 21.0 + 1.3 * sin( r0 * 0.9 - t0 * 4.0 ), vein = max( smoothstep( 0.965, 1.0, cos( a ) ), 0.7 * smoothstep( 0.975, 1.0, cos( b ) ) ) * smoothstep( 0.45, 0.95, abs( cos( t0 ) ) ) * smoothstep( 7.6, 10.8, r0 );
          vec3 white = vec3( 0.325, 0.292, 0.286 ) * mix( vec3( 1.0 ), vec3( 1.0, 0.90, 0.88 ), smoothstep( 7.0, 11.0, r0 ) ) * mix( vec3( 1.0 ), vec3( 1.0, 0.62, 0.56 ), 0.22 * vein ); pLook = vec2( r0, t0 ); 
          #ifndef J_HER
          iris *= vec3( 0.58, 0.46, 0.39 ) * mix( 0.5, 1.5, ray ); white *= vec3( 0.86, 0.80, 0.75 ); /* his are nearly black */
          #endif
          diffuseColor.rgb = mix( iris, white, smoothstep( 5.30, 6.12, r0 ) ) * lids;
        }`;
/** The bright sky in the wet front of the eye. */
const WET = /* glsl */ `
        if ( pEyeK > 0.5 ) {
          vec3 n = normalize( vNormal ), v = normalize( vViewPosition ), s = reflect( - v, n ), up = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz; float h = dot( s, up ), w = dot( s, normalize( cross( up, v ) ) );
          float sky = smoothstep( 0.20, 0.34, h ) * ( 1.0 - smoothstep( 0.62, 0.80, h ) ) * smoothstep( -0.62, -0.42, w ) * ( 1.0 - smoothstep( 0.10, 0.34, w ) ) * ( 0.82 + 0.18 * sin( w * 40.0 ) );
          outgoingLight += irradiance * vec3( 0.36, 0.43, 0.52 ) * ( 0.34 * sky * ( 1.0 - smoothstep( 6.0, 7.5, pLook.x ) ) + 0.05 * smoothstep( 0.1, 0.6, h ) ) * mix( 0.55, 1.0, pOcc );
        }`;

/** Dust and blood on his face, by the distance from the middle between his eyes, metres. */
const WOUND = /* glsl */ `
        if ( pHurt > 0.01 && pEyeK < 0.5 ) {
          vec2 q = ( vBd.xy - vec2( 0.0, pEye.y ) ) * 1.054, c = mat2( 0.88, 0.47, -0.47, 0.88 ) * ( q - vec2( 0.047, -0.031 ) ), b = q - vec2( -0.0455, 0.0195 ), r = q - vec2( -0.0525, 0.0135 ); float skin = pSkin * smoothstep( -0.045, -0.015, vBd.z - pEye.z );
          float n = texture2D( pMap, vBd.xy * 9.0 + vBd.z * 3.0 ).g, w = 0.6 * texture2D( pMap, vBd.xy * 2.1 + vBd.z ).b + 0.4 * texture2D( pMap, vBd.xy * 7.0 ).b, lines = 0.65 * texture2D( pMap, vec2( c.x * 2.2 + 0.3, c.y * 22.0 ) ).b + 0.35 * texture2D( pMap, vec2( c.x * 5.0, c.y * 40.0 ) ).b;
          float dirt = smoothstep( 0.46, 0.60, w + 0.06 * smoothstep( 0.02, -0.07, q.y ) ) * smoothstep( 0.0, 0.4, pHurt ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.42 + vec3( 0.040, 0.031, 0.022 ), 0.72 * dirt * pSkin );
          float in1 = length( c / vec2( 0.023, 0.013 ) ), raw = smoothstep( 0.25, 0.6, pHurt ) * skin, soft = smoothstep( 1.0, 0.2, in1 + 0.35 * ( n - 0.5 ) ), torn = smoothstep( 1.05, 0.6, in1 + 0.35 * ( n - 0.5 ) ) * smoothstep( 0.46, 0.60, lines );
          diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.80, 0.42, 0.38 ), 0.85 * soft * raw ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.060, 0.010, 0.008 ), 0.85 * torn * raw );
          float along = dot( b, vec2( 0.62, 0.78 ) ), off = abs( dot( b, vec2( -0.78, 0.62 ) ) - 6.0 * along * along ), cut = smoothstep( 0.0021, 0.0006, off + 0.0008 * ( n - 0.5 ) + 0.10 * max( 0.0, abs( along ) - 0.004 ) ) * smoothstep( 0.0115, 0.0085, abs( along ) );
          float x = r.x + 0.0022 * sin( r.y * 80.0 ) + 0.14 * r.y, run = smoothstep( 0.0019, 0.0007, abs( x ) + 0.0008 * ( n - 0.5 ) - 0.022 * min( 0.0, r.y + 0.028 ) ) * smoothstep( 0.003, -0.001, r.y ) * smoothstep( -0.056, -0.050, r.y );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.050, 0.0055, 0.0045 ), 0.94 * max( cut, run ) * smoothstep( 0.55, 0.8, pHurt ) * skin );
        }`;

/** `u` and the pieces of the program of everybody else come from dress() in look/shade.ts. `apart`: from the middle of the face to an eye, metres. */
export function jan(m: THREE.MeshStandardMaterial, u: Record<string, THREE.IUniform>, phys: string, frag: string, far: boolean, apart = 0.0335, fringe = false) {
  const hair = /_hair$/.test(m.name), D = (m.defines ??= {}) as Record<string, string>; if (hair) D.J_HAIR = ''; if (/^laila_/.test(m.name)) D.J_HER = ''; if (far) D.P_FAR = ''; else if (/_head$/.test(m.name)) { D.J_HEAD = ''; m.metalness = 0; } else if (/_cloth$/.test(m.name)) { D.J_CLOTH = ''; m.metalness = 0; /* there the blue of the picture is the shade without his backpack */ }
  if (hair) { m.alphaTest = fringe ? 0.03 : CORE; m.roughness = 0.62; m.envMapIntensity = 0.5; } else m.normalScale.set(1, 1); /* baked for the frame that the program makes from the uv */
  if (hair && !far && !fringe) {
    const own = m.userData; m.userData = {}; const f = m.clone(); m.userData = own;
    f.transparent = true; f.depthWrite = false; f.userData.fringe = true; (f.defines = { ...D }).J_FRINGE = CORE.toFixed(2); fringes.set(m, jan(f, u, phys, frag, far, apart, true));
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { pApart: { value: apart }, pHurt: HURT, pSoaked: SOAKED, pSnowy: SNOWY, pBare: BARE, pDyes: DYES });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBd; varying vec4 vBd;\n#ifdef J_HAIR\nattribute vec4 aFlow; varying vec3 vFlow; varying float vShade;\n#endif').replace('#include <skinnormal_vertex>', /* glsl */`#include <skinnormal_vertex>
      vBd = aBd;
      #ifdef J_HAIR
        vec3 flow = aFlow.xyz * 2.0 - 1.0; vShade = aFlow.w;
        #ifdef USE_SKINNING
          flow = vec4( skinMatrix * vec4( flow, 0.0 ) ).xyz;
        #endif
        vFlow = normalMatrix * flow;
      #endif`).replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
      if ( aBd.w > 3.5 && - mvPosition.z < 0.3 && length( mvPosition.xyz ) < 0.3 ) gl_Position = vec4( 0.0, 0.0, 9.0, 1.0 ); /* out of his own eyes he does not see them */`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float gDay, gEdge, pHurt, pSoaked, pSnowy, pBare; uniform vec4 pDyes[ 4 ];\n' + frag.replace('pWrap = vec3( 0.20, 0.13, 0.105 )', 'pWrap = vec3( 0.175, 0.135, 0.120 )') + BENT + '\n#ifdef J_HAIR\nvarying vec3 vFlow; varying float vShade; float pBlur = 0.0, pWhite = 0.0;\n#define SHADOW_SHIFT ( inverseTransformDirection( directionalLights[ 0 ].direction, viewMatrix ) * 0.035 ) /* hairs side by side do not shade each other, that would glitter */\n#endif').replace('#include <lights_physical_pars_fragment>', phys.replace('vec3( dot( geometryNormal, directLight.direction ) )', 'pBent( geometryNormal, directLight.direction )'))
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
      float weave = 0.0, pTeeth = 0.0;
      #ifdef J_HAIR
        #ifndef J_HER
        diffuseColor.rgb *= vec3( 1.30, 1.22, 1.18 ) * clamp( pow( dot( diffuseColor.rgb / diffuse, vec3( 0.33 ) ) / 0.085, 0.5 ), 0.5, 1.45 ); /* single hairs stand out against each other */
        #endif
        pBlur = smoothstep( 0.0005, 0.0022, length( fwidth( vViewPosition.xy ) ) ); /* a point of the screen holds many hairs: their light and colour run together, and the ragged ends go */
        #ifdef J_HER
        diffuseColor.rgb = mix( diffuseColor.rgb * 0.21, vec3( 0.0085, 0.0076, 0.0070 ), 0.25 * pBlur ); diffuseColor.a = mix( diffuseColor.a, smoothstep( 0.1, 0.55, diffuseColor.a ), pBlur ) * ( 1.0 - min( 1.0, 1.8 * pBlur ) * step( vMapUv.x, 0.5 ) * step( 0.25, vMapUv.y ) * step( vMapUv.y, 0.75 ) ); /* single loose hairs would become a row of dots */
        #else
        diffuseColor.rgb = mix( diffuseColor.rgb, diffuse * vec3( 0.150, 0.130, 0.120 ) * ( 0.1 + 1.1 * vShade ), 0.8 * pBlur ); /* from afar the locks still differ */ diffuseColor.a = vMapUv.y > 0.667 ? 0.449 * diffuseColor.a : mix( diffuseColor.a, smoothstep( 0.1, 0.55, diffuseColor.a ) - 0.8 * smoothstep( 0.533, 0.627, vMapUv.y ) - 0.8 * ( 1.0 - smoothstep( 0.010, 0.033, vMapUv.y ) ), pBlur ); /* beard, brows and lashes lie below the strands in the picture (SHEETS in export.py): fine single hairs, all of them half clear */
        #endif
        #ifdef J_FRINGE
        if ( diffuseColor.a >= J_FRINGE ) discard; diffuseColor.a = max( 0.0, diffuseColor.a ) / J_FRINGE;
        #endif
      #else
        pEyeK = step( 3.5, vBd.w ) * step( vBd.w, 4.5 ); pSkin = step( 0.5, vBd.w ) * step( vBd.w, 1.5 ); pTeeth = step( 6.5, vBd.w ); weave = ( 1.0 - step( 0.5, vBd.w ) * step( vBd.w, 4.5 ) ) * ( 1.0 - pTeeth );${EYE}
        #ifndef J_HER
        { int part = int( fract( vBd.w + 0.02 ) * 20.0 ) - 1; if ( part >= 0 && part < 4 && pDyes[ part ].a > 0.0 ) diffuseColor.rgb = pDyes[ part ].rgb * min( 2.6, pow( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) / pDyes[ part ].a, part == 3 ? 1.0 : 0.7 ) ); } /* cloth of the shop */
        #endif
        { float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( g ) * vec3( 1.06, 0.99, 0.93 ), 0.14 * pSkin ) * mix( vec3( 1.0 ), vec3( 0.90, 0.835, 0.79 ), pSkin ) * mix( vec3( 1.0 ), mix( vec3( 0.93, 0.94, 0.96 ), vec3( 0.56, 0.60, 0.65 ), smoothstep( 0.03, 0.2, g ) ), weave ); } /* sun and sky of the game are warmer and stronger than the light of his pictures */
        #ifdef J_HEAD
        pMouth = pSkin * max( step( 0.83, vMapUv.x ) * step( vMapUv.y, 0.135 ), smoothstep( 1.1, 0.8, length( ( vMapUv - vec2( 0.498, 0.340 ) ) / vec2( 0.058, 0.040 ) ) ) ); /* the inside of his mouth, where it lies in his picture */
        { float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = mix( vec3( g ) * vec3( 0.78, 0.75, 0.74 ), diffuseColor.rgb, max( max( pEyeK, pMouth ), smoothstep( 0.014, DARK, g ) ) ); } /* painted hair is black like the strips over it */
        #endif
        #ifndef J_HER
        diffuseColor.rgb *= 1.0 - 0.9 * pSkin * smoothstep( 1.555, 1.525, vBd.y ) * step( abs( vBd.x ), 0.24 ); /* no light falls under the collar */
        #endif
        #ifdef J_HEAD${WOUND}
        #endif
        #ifndef P_FAR
        { float f = texture2D( pMap, vBd.xy * 1.6 + vBd.z ).b, low = 1.0 - smoothstep( 0.03, 0.42, vBd.y ), dust = clamp( ( low * low + 0.06 ) * smoothstep( 0.15, 0.75, f + 0.35 * low ), 0.0, 1.0 ) * ( pAge.z + 0.5 * pHurt ) * ( 1.0 - pSkin ) * ( 1.0 - pEyeK ) * ( 1.0 - pTeeth ) * ( 1.0 - 0.5 * ( 1.0 - weave ) ) * ( 1.0 - 0.6 * pCold ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.32, 0.22 ) * ( 0.55 + 0.5 * f ), dust * 0.26 ); }
        diffuseColor.rgb *= mix( 1.0, 0.84 + 0.28 * texture2D( pMap, vMapUv * 38.0 ).r, weave );
        #endif
      #endif`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
      #ifdef J_HAIR
        #ifdef J_HER
        pOcc = mix( vShade, 0.6, 0.6 * pBlur );
        #else
        pOcc = mix( vShade, 0.8, 0.4 * pBlur );
        #endif
      #elif defined( USE_ROUGHNESSMAP )
        pOcc = texelRoughness.r;
        #ifdef J_CLOTH
        pOcc = mix( pOcc, texelRoughness.b, pBare );
        #endif
        pOcc = mix( pOcc, 1.0, 0.3 * weave );
        #ifdef J_HEAD
        pOcc = max( pOcc, 0.5 * step( 0.83, vMapUv.x ) * step( 0.048, vMapUv.y ) * step( vMapUv.y, 0.135 ) ); /* dark red, not black, at the back of his mouth */
        #endif
      #endif`)
      .replace('#include <normal_fragment_begin>', /* glsl */`#include <normal_fragment_begin>
      #ifndef J_HAIR
      { /* cloth pulled far out of shape, as under a raised arm: its smooth direction turns away from the eye there, the surface itself does not */
        vec3 to = normalize( vViewPosition ), face = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ); normal = normalize( mix( normal, face, smoothstep( 0.2, 0.45, dot( face, to ) - dot( normal, to ) ) ) );
        #ifdef USE_NORMALMAP_TANGENTSPACE
        tbn[ 2 ] = normal;
        #endif
      }
      #endif
      pGeo = normal;
      #ifdef J_HAIR
        normal = nonPerturbedNormal = normalize( vNormal ); /* strips are lit like the round head, front and back alike */
      #endif`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      #if !defined( P_FAR ) && !defined( J_HAIR )
      { /* threads and pores finer than the pictures can hold */
        float near = 1.0 - smoothstep( 1.5, 6.0, vViewPosition.z ); vec2 q = vMapUv, qx = dFdx( q ), qy = dFdy( q ), b = vec2( 0.0 );
        if ( near > 0.0 && weave > 0.5 ) { float h = texture2D( pMap, q * 38.0 ).r; b = ( vec2( texture2D( pMap, ( q + qx ) * 38.0 ).r, texture2D( pMap, ( q + qy ) * 38.0 ).r ) - h ) * 0.0005 * near * ( 1.0 - smoothstep( 0.25, 0.6, 38.0 * float( textureSize( pMap, 0 ).x ) * max( length( qx ), length( qy ) ) ) ); }
        if ( near > 0.0 && pSkin > 0.5 ) { float h = texture2D( pMap, q * 13.0 ).g; b = ( vec2( texture2D( pMap, ( q + qx ) * 13.0 ).g, texture2D( pMap, ( q + qy ) * 13.0 ).g ) - h ) * 0.00010 * near; }
        normal = pBump( normal, - vViewPosition, b );
      }
      #endif`)
      .replace('#include <lights_physical_fragment>', /* glsl */`
      if ( pSoaked > 0.01 ) { /* wet cloth is darker and shines a little, wet skin shines */
        #ifdef J_HAIR
        diffuseColor.rgb *= 1.0 - 0.35 * pSoaked; roughnessFactor = mix( roughnessFactor, 0.34, 0.8 * pSoaked );
        #else
        float left = pSoaked * mix( 1.0, smoothstep( 1.9, 0.0, vBd.y ) + 0.25, 1.0 - pSoaked ); /* it dries from the shoulders down */
        diffuseColor.rgb *= 1.0 - 0.45 * min( 1.0, left ) * weave; roughnessFactor = mix( roughnessFactor, mix( 0.32, 0.46, weave ), 0.75 * min( 1.0, left ) * ( 1.0 - pEyeK ) );
        #endif
      }
      if ( pSnowy > 0.01 ) { /* snow lies on hair, shoulders and backpack, and sticks to the boots */
        float up = dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ), n = texture2D( pMap, vBd.xz * 2.3 + vBd.y ).b, f = texture2D( pMap, vBd.xz * 9.0 + vBd.yx * vec2( 4.0, 3.0 ) ).b;
        float lie = smoothstep( 0.95 - 0.75 * pSnowy, 1.25 - 0.55 * pSnowy, up * mix( 0.4, 1.0, smoothstep( 1.05, 1.38, vBd.y ) ) + 0.8 * ( n - 0.5 ) + 0.9 * ( f - 0.5 ) ) * smoothstep( 0.3, 0.7, vBd.y ), foot = smoothstep( 0.22, 0.02, vBd.y + 0.2 * ( n - 0.5 ) ) * smoothstep( 0.46, 0.62, f );
        #ifdef J_HAIR
        lie *= 0.8; pWhite = min( 1.0, lie * pSnowy * 1.5 );
        #else
        lie *= 1.0 - max( pSkin, pEyeK ); foot *= 1.0 - max( pSkin, pEyeK );
        #endif
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.70, 0.74, 0.80 ), min( 0.92, max( lie, 0.75 * foot ) * pSnowy * 1.5 ) );
      }
      #include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      float thighs = 0.0;
      #ifdef J_CLOTH
      { float g = fract( vBd.w + 0.02 ) * 20.0; thighs = step( 1.5, g ) * step( g, 2.99 ) * smoothstep( 0.080, 0.045, abs( vBd.x ) ) * smoothstep( 0.10, 0.07, vBd.z ) * smoothstep( - 0.09, - 0.065, vBd.z ) * smoothstep( 0.87, 0.81, vBd.y ) * smoothstep( 0.49, 0.62, vBd.y ); reflectedLight.directDiffuse *= 1.0 - 0.9 * thighs; reflectedLight.directSpecular *= 1.0 - 0.9 * thighs; reflectedLight.indirectDiffuse *= 1.0 - 0.45 * thighs * smoothstep( 0.045, 0.020, abs( vBd.x ) ); } /* a fire throws no shadow: it would shine between his legs, where the sky does not reach either */
      #endif`)
      .replace('#include <opaque_fragment>', /* glsl */`${HAIR}
      #ifdef J_HEAD
        outgoingLight -= totalSpecular * 0.85 * ( 1.0 - smoothstep( 0.012, 0.035, diffuseColor.g ) ); /* brows and beard do not shine like skin */
      #endif
      #ifdef J_HAIR
      outgoingLight += dot( reflectedLight.indirectDiffuse, vec3( 0.33 ) ) * mix( vec3( 1.62, 1.50, 1.38 ), vec3( 0.96, 1.02, 1.10 ), pWhite ) * pOcc - reflectedLight.indirectDiffuse * pOcc; /* the sky does not turn black hair blue */
      #else
      outgoingLight -= totalSpecular * 0.55 * weave; /* cotton and wool, not leather */
      outgoingLight += reflectedLight.indirectDiffuse * ( 1.5 * weave + 0.42 * pSkin ) * pOcc; /* his dark clothes keep their colour and folds in the shade */
      { /* the sun leaves no shine on skin in the shade, and sand below does not turn it orange there */
        float shade = pSkin * ( 1.0 - smoothstep( 0.2, 2.0, dot( reflectedLight.directDiffuse, vec3( 0.33 ) ) / max( 0.004, dot( reflectedLight.indirectDiffuse, vec3( 0.33 ) ) ) ) ); vec3 shine = reflectedLight.directSpecular * shade;
        outgoingLight += ( vec3( dot( reflectedLight.indirectDiffuse, vec3( 0.3, 0.59, 0.11 ) ) ) - reflectedLight.indirectDiffuse ) * 0.45 * shade * pOcc - shine; reflectedLight.directSpecular -= shine; }
      #endif
      { vec3 oc = mix( vec3( pOcc ), pow( vec3( pOcc ), vec3( 0.98, 1.0, 1.01 ) ), pSkin ); outgoingLight -= reflectedLight.indirectDiffuse * ( 1.0 - oc ) + reflectedLight.directDiffuse * 0.38 * ( 1.0 - oc ) + ( reflectedLight.indirectSpecular * ( 1.0 - pOcc * pOcc ) + reflectedLight.directSpecular * ( 1.0 - pOcc ) ) * GLOSS; } /* the shade from around, redder on skin */
      #if defined( J_HEAD ) && NUM_DIR_LIGHTS > 0
      { /* the sun shines through ears and nose: thin places are in the blue of his roughness picture */
        vec3 L = directionalLights[ 0 ].direction; float back = saturate( 0.25 - 0.75 * dot( normalize( vNormal ), L ) ) * ( 0.5 + 0.5 * saturate( - dot( normalize( vViewPosition ), L ) ) ); outgoingLight += directionalLights[ 0 ].color * RECIPROCAL_PI * diffuseColor.rgb * vec3( 1.15, 0.38, 0.2 ) * texelRoughness.b * back * mix( 0.3, 1.0, pOcc ); }
      #endif
      #ifndef J_HAIR
${WET}
        { float rim = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 ); outgoingLight += totalDiffuse * rim * 0.45 * weave; }
      #endif
      #ifdef USE_CSM
      outgoingLight += reflectedLight.indirectDiffuse * 1.6 * ( 1.0 - gF ) * pOcc; /* light walls close by: no black figures in rooms */
      #endif
      { /* by night the sky draws his edge, as for everybody, and his dark clothes keep a little colour of their own. One bright point on a seam or a strand would only flicker: left out */
        float dk = pow( 1.0 - gDay, 6.0 ), e = 1.0 - saturate( dot( normalize( mix( pGeo, normal, 0.35 ) ), normalize( vViewPosition ) ) ), up = 0.4 + 0.6 * saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) ), edge = 0.05 * gEdge * e * e * e * ( 1.0 - smoothstep( 0.05, 0.22, fwidth( e ) ) ) * mix( 1.0, smoothstep( 0.09, 0.15, length( vec3( abs( vBd.x ) - 0.185, ( vBd.y - 1.375 ) * 0.8, vBd.z + 0.04 ) ) ), weave ) /* not on the bent cloth round the armholes */;
        #ifdef J_HAIR
        edge *= FLAT ? 0.0 : 0.3; outgoingLight -= 0.5 * dk * reflectedLight.directDiffuse; /* black in the beam of a lamp too */
        #endif
        vec3 own = pow( diffuseColor.rgb, vec3( 0.7 ) ) * mix( 0.085, 0.09, weave ); outgoingLight += dk * up * ( 1.0 - 0.75 * thighs ) * ( mix( own, vec3( dot( own, vec3( 0.33 ) ) ), 0.3 * pSkin ) * mix( vec3( 0.62, 0.78, 1.0 ), vec3( 0.80, 0.78, 0.74 ), pSkin ) + vec3( 0.62, 0.78, 1.0 ) * edge ); }
      #ifdef J_HEAD
      outgoingLight = mix( outgoingLight, dot( outgoingLight, vec3( 0.3, 0.59, 0.11 ) ) * vec3( 1.75, 0.76, 0.66 ), 0.85 * pMouth ); /* no blue sky in there */
      #endif
      outgoingLight = max( outgoingLight, vec3( 0.0 ) ); /* less than nothing turns blue in the film curve */
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'jan'; m.needsUpdate = true; return m;
}
/** What the file says about each point: the kind of surface, or for the hair the way of the strand. */
export function marks(g: THREE.BufferGeometry, bind: Float32Array, hair: boolean) {
  const c = g.attributes.color_1 as THREE.BufferAttribute | undefined;
  if (!c) return;
  if (hair) {
    const o = new Uint8Array(c.count * 4);
    for (let i = 0; i < c.count; i++) for (let k = 0; k < 4; k++) o[i * 4 + k] = Math.round(c.getComponent(i, k) * 255);
    g.setAttribute('aFlow', new THREE.BufferAttribute(o, 4, true));
  }
  for (let i = 0; i < c.count; i++) bind[i * 4 + 3] = hair ? 0 : Math.round(c.getX(i) * 255) + Math.round(c.getY(i) * 255) / 20;
  g.deleteAttribute('color_1');
  if (!hair) sort(g, bind);
}
/** The three lists of triangles of his hair, one behind the other: first and how many. */
type Passes = Record<'core' | 'soft' | 'shadow', [number, number]>;
/** What is dense is drawn from outside inwards, so that the hair below is not worked out in vain; the half clear ends over it the other way round, as the file has them. Beard, brows and lashes are all half clear. The shadow does with fewer triangles. */
export function passes(g: THREE.BufferGeometry) {
  const ix = g.index!.array, uv = g.attributes.uv, p = g.attributes.position, dense: number[] = [], P = new Float32Array(p.count * 3);
  for (let i = ix.length - 3; i >= 0; i -= 3) if (uv.getY(ix[i]) < 0.667) dense.push(ix[i], ix[i + 1], ix[i + 2]);
  for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = p.getComponent(i, k);
  const [few] = MeshoptSimplifier.simplify(Uint32Array.from(dense), P, 3, Math.floor(dense.length / 12) * 3, 0.02), all = new Uint32Array(dense.length + ix.length + few.length);
  all.set(dense); all.set(ix, dense.length); all.set(few, dense.length + ix.length);
  g.setIndex(new THREE.BufferAttribute(p.count > 65535 ? all : Uint16Array.from(all), 1));
  g.userData.passes = { core: [0, dense.length], soft: [dense.length, ix.length], shadow: [dense.length + ix.length, few.length] } satisfies Passes;
  g.setDrawRange(0, dense.length);
}
/** Before and after a drawing that takes another list than the dense hair. */
export function pass(g: THREE.BufferGeometry, k: keyof Passes) {
  const r = (g.userData.passes as Passes | undefined)?.[k];
  if (r) g.setDrawRange(...r);
}
/** The list of triangles in four parts, of which not all are drawn at once: the upper roll of the scarf, the scarf over the nose, the backpack, and the rest. */
type Parts = Record<'roll' | 'mask' | 'pack' | 'rest', number[]>;
function sort(g: THREE.BufferGeometry, bind: Float32Array) {
  const ix = g.index;
  if (!ix) return;
  const o: Parts = { roll: [], mask: [], pack: [], rest: [] };
  for (let i = 0; i < ix.count; i += 3) {
    const k = bind[ix.getX(i) * 4 + 3], w = worn(k);
    o[w === GEAR ? 'pack' : Math.floor(k) === ROLL ? 'roll' : Math.floor(k) === MASK ? 'mask' : 'rest'].push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
  }
  if (!o.mask.length && !o.pack.length) return;
  g.setIndex(new THREE.BufferAttribute(bind.length / 4 > 65535 ? new Uint32Array(ix.count) : new Uint16Array(ix.count), 1));
  g.userData.parts = o;
  lay(g);
}
function lay(g: THREE.BufferGeometry) {
  const o = g.userData.parts as Parts, ix = g.index!, all = [...o.rest, ...(STATE.up ? o.mask : o.roll), ...(STATE.pack ? o.pack : [])];
  ix.array.set(all);
  ix.needsUpdate = true;
  g.setDrawRange(0, all.length);
}
const STATE = { up: false, pack: true };
/** The scarf over his nose or down to his neck, his backpack on or off. True when he has such things. */
export function wears(meshes: THREE.Mesh[], o: Partial<typeof STATE>) {
  Object.assign(STATE, o);
  BARE.value = STATE.pack ? 0 : 1;
  const L = new Set(meshes.map((m) => m.geometry).filter((g) => g.userData.parts));
  L.forEach(lay);
  return L.size > 0;
}
