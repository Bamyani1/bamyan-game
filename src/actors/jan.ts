import * as THREE from 'three';

/** The new Jan of the test version: head, clothes, gear and hair on one drawing program and its variants. His pictures hold what the others get painted on by rig.ts (sunburn, stubble, seams), so none of that is added here.
 *  Made by tools/characters/jan. Red of the roughness picture is the shade from around; `aFlow` of the hair holds the way of the strands and their shade. */
export const isJan = (name: string) => /^jan_/.test(name);
/** The hero of the game is the new Jan; ?hero=old shows him as he was, for comparing. The line-up pages have no such address: there `hero` is the old one and `jan` the new one. */
export const heroFile = (q?: URLSearchParams) => (q && q.get('hero') !== 'old' ? 'jan' : 'hero');

const HAIR = /* glsl */`
      #ifdef J_HAIR
      { /* the sun runs over the strands as two bands across them, the second one brown (Kajiya and Kay) */
        #if NUM_DIR_LIGHTS > 0
        vec3 T = normalize( vFlow ), H = normalize( directionalLights[ 0 ].direction + normalize( vViewPosition ) ); float id = dot( diffuseColor.rgb, vec3( 0.33 ) ) * 9.0, a = dot( normalize( T + normal * ( 0.06 + 0.16 * id ) ), H ), c = dot( normalize( T + normal * ( - 0.14 + 0.22 * id ) ), H );
        vec3 sun = reflectedLight.directDiffuse / max( diffuseColor.rgb, vec3( 0.004 ) ); outgoingLight += sun * ( vec3( 0.062, 0.061, 0.062 ) * pow( max( 0.0, 1.0 - a * a ), 60.0 ) + vec3( 0.026, 0.020, 0.017 ) * pow( max( 0.0, 1.0 - c * c ), 14.0 ) ) * ( 0.4 + id ) * pOcc;
        vec3 S = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz * 0.4 + normalize( vViewPosition ) ); float e = dot( normalize( T + normal * ( 0.30 * id - 0.06 ) ), S ); outgoingLight += reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( 0.004 ) ) * vec3( 0.050, 0.053, 0.060 ) * pow( max( 0.0, 1.0 - e * e ), 6.0 ) * ( 0.1 + 2.0 * id ) * pOcc; /* and the sky */
        #endif
        outgoingLight -= totalSpecular * 0.8;
      }
      #endif`;

/** `u` and the pieces of the program of everybody else come from dress() in rig.ts. */
export function jan(m: THREE.MeshStandardMaterial, u: Record<string, THREE.IUniform>, phys: string, frag: string, far: boolean) {
  const hair = /_hair$/.test(m.name), D = (m.defines ??= {}) as Record<string, string>; if (hair) D.J_HAIR = ''; if (far) D.P_FAR = ''; else if (/_head$/.test(m.name)) { D.J_HEAD = ''; m.metalness = 0; }
  if (hair) { m.alphaTest = 0.4; m.alphaToCoverage = true; m.roughness = 0.62; m.envMapIntensity = 0.5; } else m.normalScale.set(1, 1); /* baked for the frame that the program makes from the uv */
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float gDay;\n' + frag + '\n#ifdef J_HAIR\nvarying vec3 vFlow; varying float vShade;\n#endif').replace('#include <lights_physical_pars_fragment>', phys)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
      float weave = 0.0;
      #ifndef J_HAIR
        pEyeK = step( 3.5, vBd.w ); pSkin = step( 0.5, vBd.w ) * step( vBd.w, 1.5 ); weave = 1.0 - step( 0.5, vBd.w );
        { float g = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( g ) * vec3( 1.06, 0.99, 0.93 ), 0.24 * pSkin ) * mix( vec3( 1.0 ), vec3( 0.86, 0.805, 0.775 ), pSkin ) * mix( vec3( 1.0 ), mix( vec3( 1.85, 1.66, 1.46 ), vec3( 1.0 ), smoothstep( 0.02, 0.3, g ) ), weave ); } /* sun and sky of the game are warmer and stronger than the light of his pictures */
        #ifndef P_FAR
        { float f = texture2D( pMap, vBd.xy * 1.6 + vBd.z ).b, low = 1.0 - smoothstep( 0.03, 0.55, vBd.y ), dust = clamp( ( low + 0.08 ) * ( 0.35 + 0.95 * f ), 0.0, 1.0 ) * pAge.z * ( 1.0 - pSkin ) * ( 1.0 - pEyeK ) * ( 1.0 - 0.5 * ( 1.0 - weave ) ) * ( 1.0 - 0.6 * pCold ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.32, 0.22 ) * ( 0.55 + 0.5 * f ), dust * 0.4 ); }
        diffuseColor.rgb *= mix( 1.0, 0.84 + 0.28 * texture2D( pMap, vMapUv * 38.0 ).r, weave );
        #endif
      #endif`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
      #ifdef J_HAIR
        pOcc = vShade;
      #elif defined( USE_ROUGHNESSMAP )
        pOcc = texelRoughness.r;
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
      { vec3 oc = mix( vec3( pOcc ), pow( vec3( pOcc ), vec3( 0.93, 1.0, 1.02 ) ), pSkin ); outgoingLight -= reflectedLight.indirectDiffuse * ( 1.0 - oc ) + reflectedLight.directDiffuse * 0.38 * ( 1.0 - oc ) + reflectedLight.indirectSpecular * ( 1.0 - pOcc * pOcc ) + reflectedLight.directSpecular * ( 1.0 - pOcc ); } /* the shade from around, redder on skin */
      #if defined( J_HEAD ) && NUM_DIR_LIGHTS > 0
      { /* the sun shines through ears and nose: thin places are in the blue of his roughness picture */
        vec3 L = directionalLights[ 0 ].direction; float back = saturate( 0.25 - 0.75 * dot( normalize( vNormal ), L ) ) * ( 0.5 + 0.5 * saturate( - dot( normalize( vViewPosition ), L ) ) ); outgoingLight += directionalLights[ 0 ].color * RECIPROCAL_PI * diffuseColor.rgb * vec3( 1.5, 0.42, 0.2 ) * texelRoughness.b * back * mix( 0.3, 1.0, pOcc ); }
      #endif
      #ifndef J_HAIR
        if ( pEyeK > 0.5 ) { vec3 see = reflect( - normalize( vViewPosition ), normalize( vNormal ) ); outgoingLight += irradiance * 0.6 * smoothstep( 0.982, 0.992, dot( see, vec3( - 0.24, 0.29, 0.927 ) ) ); } /* the sky in a wet eye */
        { float rim = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 ); outgoingLight += totalDiffuse * rim * 0.45 * weave; }
      #endif
      #ifdef USE_CSM
      outgoingLight += reflectedLight.indirectDiffuse * 1.6 * ( 1.0 - gF ) * pOcc; /* light walls close by: no black figures in rooms */
      #endif
      { float dk = pow( 1.0 - gDay, 6.0 ), e = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), up = 0.4 + 0.6 * saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) ); outgoingLight += dk * vec3( 0.62, 0.78, 1.0 ) * ( diffuseColor.rgb * 0.085 * up + 0.06 * e * e * e * up ); } /* by night the sky draws his edge, as for everybody */
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'jan'; m.needsUpdate = true; return m;
}
/** What the file says about each point: the kind of surface, or for the hair the way of the strand. */
export function marks(g: THREE.BufferGeometry, bind: Float32Array, hair: boolean) {
  const c = g.attributes.color_1 as THREE.BufferAttribute | undefined; if (!c) return; if (hair) { const o = new Uint8Array(c.count * 4); for (let i = 0; i < c.count; i++) for (let k = 0; k < 4; k++) o[i * 4 + k] = Math.round(c.getComponent(i, k) * 255); g.setAttribute('aFlow', new THREE.BufferAttribute(o, 4, true)); }
  for (let i = 0; i < c.count; i++) bind[i * 4 + 3] = hair ? 0 : Math.round(c.getX(i) * 255); g.deleteAttribute('color_1');
}
