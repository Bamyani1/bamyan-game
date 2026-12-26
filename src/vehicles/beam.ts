import * as THREE from 'three';
/** The only spot light of the game is the pair of headlights of the player's vehicle, so the shared spot light code is theirs: a dipped beam with a flat, soft upper edge that climbs towards the verge on the right, brightest far down the road, weaker on the ground right in front of the bumper, and a faint spill for signs and trees. The light's `coneCos` only ends the work early. */
const C = THREE.ShaderChunk as unknown as Record<string, string>,
  OLD = 'float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );';
if (C.lights_pars_begin.includes(OLD))
  C.lights_pars_begin = C.lights_pars_begin.replace(
    OLD,
    `float spotAttenuation = 0.0;
		if ( angleCos > spotLight.coneCos ) { /* sideways and upward angle of this place, seen from between the lamps */
			vec3 bF = - spotLight.direction, bR = normalize( cross( bF, viewMatrix[ 1 ].xyz ) ), bU = cross( bR, bF ); vec3 bP = - light.direction / angleCos;
			float bx = dot( bP, bR ), by = dot( bP, bU ); float edge = 0.17 * clamp( bx - 0.02, 0.0, 0.22 );
			float wide = exp( - bx * bx * 5.0 ), core = exp( - bx * bx * 34.0 ); float low = min( by - edge, 0.0 );
			spotAttenuation = smoothstep( 0.022, - 0.012, by - edge ) * ( 0.42 * wide + 0.58 * core ) / ( 1.0 + low * low * 60.0 ) + 0.012 * wide;
			spotAttenuation *= smoothstep( spotLight.coneCos, spotLight.penumbraCos, angleCos ) * ( 0.28 + 0.72 * smoothstep( 6.0, 48.0, length( lVector ) ) ); /* eyes and cameras adapt: what stands close by is not burnt white */
		}`,
  );
else console.error('headlight beam: three changed its spot light code');
/** Colour, reach and strength; the direction is set every frame by the vehicles module. */
export function lamps() {
  const s = new THREE.SpotLight(0xffe6c0, 0, 110, 0.86, 0.35, 1.1);
  s.castShadow = false;
  return s;
}
export const POWER = 1550;
