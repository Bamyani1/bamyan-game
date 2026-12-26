// Today's Jan and the new one side by side, in the light and colours of the game (the line-up of tools/qa/cast_page.ts). look.mjs feeds it the new one from a folder.
import * as THREE from 'three';
let scene!: THREE.Scene;
const add = THREE.Object3D.prototype.add;
THREE.Object3D.prototype.add = function (...o) { if (this instanceof THREE.Scene && o.some((x) => x instanceof THREE.HemisphereLight)) scene = this; return add.apply(this, o); };
await import('../../qa/cast_page');
type Skin = { wet?: boolean; c?: number; rough: number; map?: string; nor?: string; size?: number; bump?: number; metal?: number; clamp?: boolean; two?: boolean; shine?: number; rmap?: string; strand?: boolean; flesh?: boolean };
/** Colours are multiplied with the picture of the cloth; `size` is how many metres one picture covers. */
const LOOK: Record<string, Skin> = {
  wool: { rough: 1, map: 'jacket_col', nor: 'jacket_nor', rmap: 'jacket_rough', bump: 1, two: true, shine: 0.6 }, leather: { rough: 1, map: 'jacket_col', nor: 'jacket_nor', rmap: 'jacket_rough', bump: 1 }, horn: { c: 0x14100e, rough: 0.5 },
  trousers: { rough: 0.92, map: 'trousers_col', nor: 'trousers_nor', size: 1, bump: 1, two: true }, shirt: { rough: 0.95, map: 'shirt_col', nor: 'shirt_nor', bump: 1, two: true },
  bootleather: { rough: 0.66, map: 'boot_col', nor: 'boot_nor', bump: 1, two: true, shine: 0.7 }, dark: { rough: 0.6, map: 'boot_col', nor: 'boot_nor', shine: 0.7 }, rubber: { rough: 0.92, map: 'boot_col', nor: 'boot_nor' }, brass: { c: 0x6e6f70, rough: 0.35, metal: 0.8 }, lace: { c: 0x2a1c18, rough: 0.9 },
  canvas: { rough: 0.88, map: 'pack_col', nor: 'pack_nor', bump: 1 }, base: { rough: 0.92, map: 'pack_col', nor: 'pack_nor' }, strap: { c: 0x262b35, rough: 0.92, map: 'strap_col', nor: 'canvas_nor', size: 0.16 }, webbing: { c: 0x46453f, rough: 0.9, map: 'webbing_col', size: 0.04 }, zip: { c: 0x2a2a2a, rough: 0.5, map: 'zip_col', size: 0.05 }, cream: { rough: 0.95, map: 'pack_col', nor: 'pack_nor' }, plastic: { c: 0x16161a, rough: 0.4 }, steel: { c: 0xa4a6a8, rough: 0.34, metal: 0.45 }, rope: { c: 0xb8a88a, rough: 0.95, map: 'rope_col', size: 0.03 },
  scarf: { rough: 0.95, map: 'scarf_col', nor: 'scarf_nor', bump: 1, two: true }, scarfup: { rough: 0.95, map: 'scarfup_col', nor: 'scarfup_nor', bump: 1, two: true }, fringe: { c: 0x474643, rough: 0.95 },
  skin: { rough: 1, map: 'face_col', nor: 'face_nor', rmap: 'face_rough', bump: 1, flesh: true }, hand: { rough: 0.58, map: 'hand_col', nor: 'hand_nor', bump: 1 }, eye: { rough: 0.07, wet: true }, brow: { c: 0x17110e, rough: 1, shine: 0.15 }, hair: { c: 0x66656a, rough: 0.62, shine: 0.35, map: 'strands.png', clamp: true, two: true, strand: true },
};
const load = new THREE.TextureLoader(), pictures = new Map<string, THREE.Texture>();
const picture = async (n: string, colour: boolean, s: Skin) => { const k = n + s.size; let t = pictures.get(k); if (!t) { t = await load.loadAsync(`/newjan/tex/${n}${n.includes('.') ? '' : '.jpg'}`); t.wrapS = t.wrapT = s.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.repeat.setScalar(1 / (s.size ?? 1)); t.anisotropy = 8; t.flipY = false; if (colour) t.colorSpace = THREE.SRGBColorSpace; pictures.set(k, t); } return t; };
/** The sun runs over the strands as two bands across the hair, the second one brown (Kajiya and Kay); the colour of the points holds the way of the hairs. */
const STRAND = /* glsl */`{ vec3 T = normalize( vFlow ), V = normalize( vViewPosition ), H = normalize( directionalLights[ 0 ].direction + V ); float id = dot( diffuseColor.rgb, vec3( .33 ) ) * 9., a = dot( normalize( T + normal * ( .06 + .16 * id ) ), H ), c = dot( normalize( T + normal * ( - .14 + .22 * id ) ), H );
  vec3 sun = reflectedLight.directDiffuse / max( diffuseColor.rgb, vec3( .004 ) ); outgoingLight += sun * ( vec3( .062, .061, .062 ) * pow( max( 0., 1. - a * a ), 60. ) + vec3( .026, .020, .017 ) * pow( max( 0., 1. - c * c ), 14. ) ) * ( .4 + id ) * vAo - totalSpecular * .8;
  vec3 S = normalize( ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz * .4 + V ); float e = dot( normalize( T + normal * ( .30 * id - .06 ) ), S ); outgoingLight += reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( .004 ) ) * vec3( .050, .053, .060 ) * pow( max( 0., 1. - e * e ), 6. ) * ( .1 + 2. * id ) * vAo; }\n`;
/** Light in skin: red goes round the edge of the shade and forgets the pores, and it shines through thin places (blue channel of the roughness picture). Same numbers as `pWrap` in src/actors/rig.ts. */
const FLESH = THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', `vec3 round = normalize( vNormal ), L = directLight.direction, wrapN = vec3( .175, .135, .120 );
  vec3 bent = vec3( dot( normalize( mix( geometryNormal, round, .85 ) ), L ), dot( normalize( mix( geometryNormal, round, .5 ) ), L ), dot( normalize( mix( geometryNormal, round, .3 ) ), L ) ); vec3 irradiance = saturate( ( bent + wrapN ) / ( ( 1. + wrapN ) * ( 1. + wrapN * .6 ) ) ) * directLight.color;`).replace('reflectedLight.directSpecular += irradiance * specularBRDF', 'reflectedLight.directSpecular += dotNL * directLight.color * specularBRDF');
const THROUGH = /* glsl */`{ vec3 L = directionalLights[ 0 ].direction; float thin = texture2D( roughnessMap, vRoughnessMapUv ).b, back = saturate( .25 - .75 * dot( normalize( vNormal ), L ) ) * ( .5 + .5 * saturate( - dot( normalize( vViewPosition ), L ) ) ); outgoingLight += directionalLights[ 0 ].color * RECIPROCAL_PI * diffuseColor.rgb * vec3( 1.15, .38, .2 ) * thin * back;
  outgoingLight -= totalSpecular * .85 * ( 1. - smoothstep( .012, .035, diffuseColor.g ) ); }\n`;
/** The eye: rays and dark ring of the iris, fine veins towards the corners, and the bright sky in the wet front. uv: angle from the middle of the pupil, angle round it. */
const FIBRE = /* glsl */`float fibre( float t, float n, float seed ) { float x = t / 6.2831853 * n, i = floor( x ), f = smoothstep( 0., 1., x - i ); vec2 k = fract( sin( mod( vec2( i, i + 1. ), n ) * 12.9898 + seed ) * 43758.5453 ); return mix( k.x, k.y, f ); }\n`;
const EYE = /* glsl */`{ float r = vEye.x * 16.6, t = vEye.y, side = smoothstep( .45, .95, abs( cos( t ) ) );
  float ray = .45 * fibre( t + .05 * sin( r * 2. ), 90., 1. ) + .35 * fibre( t - .04 * r, 47., 2. ) + .2 * fibre( t, 17., 3. ), iris = 1. - smoothstep( 5.7, 6.2, r );
  vec3 inner = diffuseColor.rgb * mix( .35, 1.75, ray * smoothstep( 1.9, 3.4, r ) ) * ( 1. + .45 * exp( - pow( ( r - 2.9 ) / .7, 2. ) ) ) * ( 1. - .8 * smoothstep( 4.7, 6., r ) ) * smoothstep( 1.75, 2.15, r );
  float a = t * 13. + 1.1 * sin( r * 1.3 + t * 3. ) + .5 * sin( r * 3.1 ), b = t * 21. + 1.3 * sin( r * .9 - t * 4. ), vein = max( smoothstep( .955, 1., cos( a ) ), .7 * smoothstep( .965, 1., cos( b ) ) ) * side * smoothstep( 6.6, 10.5, r );
  diffuseColor.rgb = mix( diffuseColor.rgb * mix( vec3( 1. ), vec3( 1.02, .50, .42 ), .55 * vein ), inner, iris ); }\n`;
const WET = /* glsl */`{ vec3 N = normalize( vNormal ), V = normalize( vViewPosition ), R = reflect( - V, N ), up = ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz; float h = dot( R, up ), w = dot( R, normalize( cross( up, V ) ) ), r = vEye.x * 16.6;
  float sky = smoothstep( .20, .34, h ) * ( 1. - smoothstep( .62, .80, h ) ) * smoothstep( - .62, - .42, w ) * ( 1. - smoothstep( .10, .34, w ) ) * ( .82 + .18 * sin( w * 40. ) );
  outgoingLight += vec3( .50, .60, .72 ) * ( .34 * sky * ( 1. - smoothstep( 6., 7.5, r ) ) + .05 * smoothstep( .1, .6, h ) ) * mix( .55, 1., vAo ); }\n`;
async function material(k: string) {
  const s = LOOK[k] ?? { rough: 0.8, c: 0xff00ff }, m = new THREE.MeshStandardMaterial({ color: s.c ?? 0xffffff, roughness: s.rough, metalness: s.metal ?? 0, vertexColors: !s.strand, side: s.two ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: s.shine ?? 1 });
  if (s.map) m.map = await picture(s.map, true, s); if (s.nor) { m.normalMap = await picture(s.nor, false, s); m.normalScale.setScalar(s.bump ?? 1); }
  if (s.rmap) m.roughnessMap = await picture(s.rmap, false, s);
  m.onBeforeCompile = (q) => { q.vertexShader = 'attribute float ao; varying float vAo;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAo = ao;'); q.fragmentShader = 'varying float vAo;\n' + q.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo * vAo; reflectedLight.directDiffuse *= mix( .62, 1., vAo ); reflectedLight.directSpecular *= vAo;'); };
  if (s.strand) { m.alphaTest = 0.35; m.alphaToCoverage = true; const was = m.onBeforeCompile; m.onBeforeCompile = (q, r) => { was(q, r); q.vertexShader = 'attribute vec3 color; varying vec3 vFlow;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = normalMatrix * ( color * 2. - 1. );'); q.fragmentShader = 'varying vec3 vFlow;\n' + q.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = nonPerturbedNormal = normalize( vNormal );').replace('#include <opaque_fragment>', STRAND + '#include <opaque_fragment>'); }; }
  if (s.flesh) { const was = m.onBeforeCompile; m.onBeforeCompile = (q, r) => { was(q, r); q.fragmentShader = q.fragmentShader.replace('#include <lights_physical_pars_fragment>', FLESH).replace('#include <opaque_fragment>', THROUGH + '#include <opaque_fragment>'); }; }
  if (s.wet) { const was = m.onBeforeCompile; m.onBeforeCompile = (q, r) => { was(q, r); q.vertexShader = 'varying vec2 vEye;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEye = uv;'); q.fragmentShader = 'varying vec2 vEye;\n' + FIBRE + q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + EYE).replace('#include <opaque_fragment>', WET + '#include <opaque_fragment>'); }; }
  m.customProgramCacheKey = () => (s.strand ? 'janhair' : s.flesh ? 'janskin' : s.wet ? 'janeye' : 'jan'); return m;
}
Object.assign(window, {
  async __jan(name: string, x: number, yaw = 0) {
    const [head, bytes] = await Promise.all([fetch(`/newjan/${name}.json`).then((r) => r.json()), fetch(`/newjan/${name}.bin`).then((r) => r.arrayBuffer())]), him = new THREE.Group();
    for (const [k, rec] of Object.entries(head) as [string, Record<string, [number, number]>][]) {
      const f = (n: string) => new Float32Array(bytes, ...rec[n]), g = new THREE.BufferGeometry(); for (const [n, d] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['ao', 1]] as const) g.setAttribute(n, new THREE.BufferAttribute(f(n), d)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes, ...rec.index), 1));
      const o = new THREE.Mesh(g, await material(k)); o.castShadow = o.receiveShadow = true; him.add(o);
    }
    him.position.x = x; him.rotation.y = yaw; scene.add(him); return Object.keys(head).length;
  },
  __gone() { for (const o of [...scene.children]) if (o instanceof THREE.Group && o.children.some((c) => (c as THREE.Mesh).geometry?.attributes.ao)) scene.remove(o); },
});
document.title = 'look ready';
