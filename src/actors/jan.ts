import * as THREE from 'three';

/** The new Jan of the test version: head, clothes, gear and hair on one drawing program and its variants. His pictures hold what the others get painted on by look/shade.ts (sunburn, stubble, seams), so none of that is added here.
 *  Made by tools/characters/jan. Red of the roughness picture is the shade from around; `aFlow` of the hair holds the way of the strands and their shade. */
export const isJan = (name: string) => /^jan_/.test(name);
/** The hero of the game is the new Jan; ?hero=old shows him as he was, for comparing. The line-up pages have no such address: there `hero` is the old one and `jan` the new one. */
export const heroFile = (q?: URLSearchParams) => (q && q.get('hero') !== 'old' ? 'jan' : 'hero');
/** Kinds of surface besides those of look/shade.ts: the upper roll of the scarf, and the scarf pulled over the nose. Only one of the two is drawn. */
const ROLL = 5,
  MASK = 6;

const HAIR = /* glsl */`
      #ifdef J_HAIR
      { /* the sun runs over the strands as two bands across them, the second one brown (Kajiya and Kay) */
        #if NUM_DIR_LIGHTS > 0
        vec3 T = normalize( vFlow ), H = normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) ); float id = mix( dot( diffuseColor.rgb, vec3( 0.33 ) ) * 5.6, 0.12, pBlur ), a = dot( normalize( T + normal * ( 0.06 + 0.16 * id ) ), H ), c = dot( normalize( T + normal * ( - 0.14 + 0.22 * id ) ), H );
        vec3 sun = reflectedLight.directDiffuse / max( diffuseColor.rgb, vec3( 0.004 ) ); outgoingLight += sun * ( vec3( 0.062, 0.061, 0.062 ) * mix( 1.0, 0.6, pBlur ) * pow( max( 0.0, 1.0 - a * a ), mix( 60.0, 22.0, pBlur ) ) + vec3( 0.026, 0.020, 0.017 ) * pow( max( 0.0, 1.0 - c * c ), 14.0 ) ) * ( 0.4 + id ) * pOcc;
        vec3 S = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz * 0.4 + normalize( vViewPosition ) ); float e = dot( normalize( T + normal * ( 0.30 * id - 0.06 ) ), S ); outgoingLight += reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 0.004 ) ) * vec3( 0.088, 0.082, 0.080 ) * pow( max( 0.0, 1.0 - e * e ), 6.0 ) * ( 0.1 + 2.0 * id ) * pOcc * smoothstep( 0.35, 0.9, vShade ); /* and the sky */
        #endif
        outgoingLight -= totalSpecular;
      }
      #endif`;

/** The light of skin: red goes round the edge of the shade and forgets the pores. */
const BENT = /* glsl */ `
vec3 pBent( vec3 n, vec3 l ) { return mix( vec3( dot( n, l ) ), vec3( dot( normalize( mix( n, pGeo, 0.85 ) ), l ), dot( normalize( mix( n, pGeo, 0.5 ) ), l ), dot( normalize( mix( n, pGeo, 0.3 ) ), l ) ), pSkin ); }
#ifdef J_HAIR
#define GLOSS 0.0
#else
#define GLOSS 1.0
uniform float pApart; vec2 pLook = vec2( 9.0, 0.0 ); /* millimetres from the middle of the pupil, and the angle round it */
float pRay( float t, float n, float seed ) { float x = t / 6.2831853 * n, i = floor( x ), f = smoothstep( 0.0, 1.0, x - i ); vec2 k = fract( sin( mod( vec2( i, i + 1.0 ), n ) * 12.9898 + seed ) * 43758.5453 ); return mix( k.x, k.y, f ); }
#endif
`;
/** Rays and dark ring of the iris, fine veins towards the corners. */
const EYE = /* glsl */ `
        if ( pEyeK > 0.5 ) {
          vec3 e = normalize( vBd.xyz - vec3( pEye.x + sign( vBd.x ) * pApart, pEye.yz ) ); float r = acos( clamp( e.z, -1.0, 1.0 ) ) * 16.6, t = atan( e.y, e.x ), side = smoothstep( 0.45, 0.95, abs( cos( t ) ) ); pLook = vec2( r, t );
          float ray = 0.45 * pRay( t + 0.05 * sin( r * 2.0 ), 90.0, 1.0 ) + 0.35 * pRay( t - 0.04 * r, 47.0, 2.0 ) + 0.2 * pRay( t, 17.0, 3.0 );
          vec3 inner = diffuseColor.rgb * mix( 0.35, 1.75, ray * smoothstep( 1.9, 3.4, r ) ) * ( 1.0 + 0.45 * exp( - pow( ( r - 2.9 ) / 0.7, 2.0 ) ) ) * ( 1.0 - 0.8 * smoothstep( 4.7, 6.0, r ) ) * smoothstep( 1.75, 2.15, r );
          float a = t * 13.0 + 1.1 * sin( r * 1.3 + t * 3.0 ) + 0.5 * sin( r * 3.1 ), b = t * 21.0 + 1.3 * sin( r * 0.9 - t * 4.0 ), vein = max( smoothstep( 0.955, 1.0, cos( a ) ), 0.7 * smoothstep( 0.965, 1.0, cos( b ) ) ) * side * smoothstep( 6.6, 10.5, r );
          diffuseColor.rgb = mix( diffuseColor.rgb * mix( vec3( 1.0 ), vec3( 1.02, 0.50, 0.42 ), 0.55 * vein ), inner, 1.0 - smoothstep( 5.7, 6.2, r ) );
        }`;
/** The bright sky in the wet front of the eye. */
const WET = /* glsl */ `
        if ( pEyeK > 0.5 ) {
          vec3 n = normalize( vNormal ), v = normalize( vViewPosition ), s = reflect( - v, n ), up = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz; float h = dot( s, up ), w = dot( s, normalize( cross( up, v ) ) );
          float sky = smoothstep( 0.20, 0.34, h ) * ( 1.0 - smoothstep( 0.62, 0.80, h ) ) * smoothstep( -0.62, -0.42, w ) * ( 1.0 - smoothstep( 0.10, 0.34, w ) ) * ( 0.82 + 0.18 * sin( w * 40.0 ) );
          outgoingLight += irradiance * vec3( 0.36, 0.43, 0.52 ) * ( 0.34 * sky * ( 1.0 - smoothstep( 6.0, 7.5, pLook.x ) ) + 0.05 * smoothstep( 0.1, 0.6, h ) ) * mix( 0.55, 1.0, pOcc );
        }`;

/** `u` and the pieces of the program of everybody else come from dress() in look/shade.ts. `apart`: from the middle of the face to an eye, metres. */
export function jan(m: THREE.MeshStandardMaterial, u: Record<string, THREE.IUniform>, phys: string, frag: string, far: boolean, apart = 0.0335) {
  const hair = /_hair$/.test(m.name), D = (m.defines ??= {}) as Record<string, string>; if (hair) D.J_HAIR = ''; if (far) D.P_FAR = ''; else if (/_head$/.test(m.name)) { D.J_HEAD = ''; m.metalness = 0; }
  if (hair) { m.alphaTest = 0.4; m.roughness = 0.62; m.envMapIntensity = 0.5; } else m.normalScale.set(1, 1); /* baked for the frame that the program makes from the uv */
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { pApart: { value: apart } });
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float gDay;\n' + frag.replace('pWrap = vec3( 0.20, 0.13, 0.105 )', 'pWrap = vec3( 0.175, 0.135, 0.120 )') + BENT + '\n#ifdef J_HAIR\nvarying vec3 vFlow; varying float vShade; float pBlur = 0.0;\n#define SHADOW_SHIFT ( inverseTransformDirection( directionalLights[ 0 ].direction, viewMatrix ) * 0.035 ) /* hairs side by side do not shade each other, that would glitter */\n#endif').replace('#include <lights_physical_pars_fragment>', phys.replace('vec3( dot( geometryNormal, directLight.direction ) )', 'pBent( geometryNormal, directLight.direction )'))
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
      float weave = 0.0;
      #ifdef J_HAIR
        diffuseColor.rgb *= vec3( 1.75, 1.6, 1.5 ) * clamp( pow( dot( diffuseColor.rgb / diffuse, vec3( 0.33 ) ) / 0.085, 0.75 ), 0.35, 1.7 ); /* single hairs stand out against each other */
        pBlur = smoothstep( 0.0005, 0.0022, length( fwidth( vViewPosition.xy ) ) ); /* a point of the screen holds many hairs: their light and colour run together, and the ragged ends go */
        diffuseColor.rgb = mix( diffuseColor.rgb, diffuse * vec3( 0.15, 0.13, 0.125 ), 0.8 * pBlur ); diffuseColor.a = mix( diffuseColor.a, smoothstep( 0.1, 0.55, diffuseColor.a ) - 0.8 * smoothstep( 0.80, 0.94, vMapUv.y ) - 0.8 * ( 1.0 - smoothstep( 0.015, 0.05, vMapUv.y ) ), pBlur );
      #else
        pEyeK = step( 3.5, vBd.w ) * step( vBd.w, 4.5 ); pSkin = step( 0.5, vBd.w ) * step( vBd.w, 1.5 ); weave = 1.0 - step( 0.5, vBd.w ) * step( vBd.w, 4.5 );${EYE}
        { float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( g ) * vec3( 1.06, 0.99, 0.93 ), 0.14 * pSkin ) * mix( vec3( 1.0 ), vec3( 0.93, 0.825, 0.755 ), pSkin ) * mix( vec3( 1.0 ), mix( vec3( 0.93, 0.94, 0.96 ), vec3( 0.56, 0.60, 0.65 ), smoothstep( 0.03, 0.2, g ) ), weave ); } /* sun and sky of the game are warmer and stronger than the light of his pictures */
        #ifdef J_HEAD
        { float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = mix( vec3( g ) * vec3( 0.78, 0.75, 0.74 ), diffuseColor.rgb, max( pEyeK, smoothstep( 0.010, 0.030, g ) ) ); } /* painted hair is black like the strips over it */
        #endif
        #ifndef P_FAR
        { float f = texture2D( pMap, vBd.xy * 1.6 + vBd.z ).b, low = 1.0 - smoothstep( 0.03, 0.55, vBd.y ), dust = clamp( ( low + 0.08 ) * ( 0.35 + 0.95 * f ), 0.0, 1.0 ) * pAge.z * ( 1.0 - pSkin ) * ( 1.0 - pEyeK ) * ( 1.0 - 0.5 * ( 1.0 - weave ) ) * ( 1.0 - 0.6 * pCold ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.32, 0.22 ) * ( 0.55 + 0.5 * f ), dust * 0.4 ); }
        diffuseColor.rgb *= mix( 1.0, 0.84 + 0.28 * texture2D( pMap, vMapUv * 38.0 ).r, weave );
        #endif
      #endif`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
      #ifdef J_HAIR
        pOcc = mix( vShade, 0.6, 0.6 * pBlur );
      #elif defined( USE_ROUGHNESSMAP )
        pOcc = mix( texelRoughness.r, 1.0, 0.3 * weave );
      #endif`)
      .replace('#include <normal_fragment_begin>', /* glsl */`#include <normal_fragment_begin>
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
      .replace('#include <opaque_fragment>', /* glsl */`${HAIR}
      #ifdef J_HEAD
        outgoingLight -= totalSpecular * 0.85 * ( 1.0 - smoothstep( 0.012, 0.035, diffuseColor.g ) ); /* brows and beard do not shine like skin */
      #endif
      #ifdef J_HAIR
      outgoingLight += dot( reflectedLight.indirectDiffuse, vec3( 0.33 ) ) * vec3( 1.62, 1.50, 1.38 ) * pOcc - reflectedLight.indirectDiffuse * pOcc; /* the sky does not turn black hair blue */
      #else
      outgoingLight -= totalSpecular * 0.55 * weave; /* cotton and wool, not leather */
      outgoingLight += reflectedLight.indirectDiffuse * ( 1.5 * weave + 0.42 * pSkin ) * pOcc; /* his dark clothes keep their colour and folds in the shade */
      #endif
      { vec3 oc = mix( vec3( pOcc ), pow( vec3( pOcc ), vec3( 0.93, 1.0, 1.02 ) ), pSkin ); outgoingLight -= reflectedLight.indirectDiffuse * ( 1.0 - oc ) + reflectedLight.directDiffuse * 0.38 * ( 1.0 - oc ) + ( reflectedLight.indirectSpecular * ( 1.0 - pOcc * pOcc ) + reflectedLight.directSpecular * ( 1.0 - pOcc ) ) * GLOSS; } /* the shade from around, redder on skin */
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
      { float dk = pow( 1.0 - gDay, 6.0 ), e = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), up = 0.4 + 0.6 * saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) ); outgoingLight += dk * vec3( 0.62, 0.78, 1.0 ) * ( diffuseColor.rgb * 0.085 * up + 0.06 * e * e * e * up ); } /* by night the sky draws his edge, as for everybody */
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
  for (let i = 0; i < c.count; i++) bind[i * 4 + 3] = hair ? 0 : Math.round(c.getX(i) * 255);
  g.deleteAttribute('color_1');
  if (!hair) scarf(g, bind);
}
/** The upper roll of the scarf comes first in the list of triangles and the scarf over the nose last, so that a range of the list draws one of them and not the other. */
function scarf(g: THREE.BufferGeometry, bind: Float32Array) {
  const ix = g.index;
  if (!ix) return;
  const part: number[][] = [[], [], []];
  for (let i = 0; i < ix.count; i += 3) {
    const k = bind[ix.getX(i) * 4 + 3];
    part[k === ROLL ? 0 : k === MASK ? 2 : 1].push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
  }
  if (!part[2].length) return;
  const all = part.flat();
  g.setIndex(new THREE.BufferAttribute(bind.length / 4 > 65535 ? new Uint32Array(all) : new Uint16Array(all), 1));
  g.userData.scarf = [part[0].length, part[0].length + part[1].length, part[2].length];
  g.setDrawRange(0, g.userData.scarf[1]);
}
/** Pulls the scarf over his nose or down to his neck. True when he has such a scarf. */
export function scarfUp(meshes: THREE.Mesh[], on: boolean) {
  let has = false;
  for (const { geometry: g } of meshes) {
    const s = g.userData.scarf as number[] | undefined;
    if (!s) continue;
    has = true;
    if (on) g.setDrawRange(s[0], s[1] - s[0] + s[2]);
    else g.setDrawRange(0, s[1]);
  }
  return has;
}
