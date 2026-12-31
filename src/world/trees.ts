/** The valley's trees: near and middle meshes, far pictures, whole rows and groves past 900 m, and light shapes for shadows. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { picture } from '../core/picture';
import type { Game } from '../core/types';
import type { Parts } from '../core/parts';
import { cutLeaves } from './leafcut';
import { form } from './leaftrial';
import { plots } from './plots';
import { atLakes } from './amir/data';
import { BareAtlas, speck, thinner, twigMaterial, twigs, type Sitter } from './bare';
import { get } from '../core/get';
import { here } from '../city';
type Shader = THREE.WebGLProgramParametersWithUniforms;
type Shared = Record<string, THREE.IUniform>;
type Mats = { material: THREE.Material; depth: THREE.Material };
interface Table {
  name: string;
  colour: string;
  normalDepth: string;
  columns: number;
  picture: [number, number];
  trees: { radius: number; height: number; block: [number, number] }[];
}
interface Manifest {
  meshes: string;
  atlases: Table[];
  /** of the leaf pictures, by number of corners */ outlines: Record<6 | 8, number[][]>;
  kinds: Record<string, { name: string; mid: string | null; atlas: string; index: number }[]>;
}
interface Group {
  type: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  sx: number;
  sy: number;
  n: number;
  dense: number;
}

/** A kind of tree beside the map's four, for hand-laid gardens: a broad dark crown without blossom. */
export const MULBERRY = 5;
const NO_BLOSSOM = (dye: string) => `${dye}.g > 1.37 * ${dye}.r`;
const AZ = 12; // pictures around the tree
const EL = [0, 18, 45].map((d) => (d * Math.PI) / 180); // camera heights the pictures were taken from
const MAXV = 18;
/** Past this many metres the trees of the valleys are smaller than a point of the picture and lost in the haze. */
const SEEN = 7000;
/** Far pictures, and meshes past the reach of leaf shadows, get no shadow from their own leaves. So the sun's way through the crown is worked out instead, with the same lumps of light and shade in both.
 *  First number: sunlight left on leaves in shade, second: on leaves in the sun, third: sky light on the pictures. Fitted to meshes with real leaf shadows. */
const SELF_SHADE = [0.02, 1, 0.72];
/** p: spot in the tree, l: way to the light, both in the tree's own space; c: crown radius and tree height. The crown is an egg; lumps of about a metre break its edge. */
const CROWN = /* glsl */ `float sunIn(vec3 p, vec3 l, vec2 c){ vec3 k = 1. / vec3(c.x, .52 * c.y, c.x), q = (p - vec3(0., .54 * c.y, 0.)) * k; l *= k; float a = dot(l, l), b = dot(q, l); float t = max(0., (sqrt(max(0., b * b - a * (dot(q, q) - 1.))) - b) / a);
    vec3 w = p * 1.9 + sin(p.yzx * 1.3) * 1.2; float n = sin(w.x) * sin(w.y + 1.) * sin(w.z + 2.) + .5 * sin(w.x * 2.3 + w.y) * sin(w.y * 2.1 + w.z) ; return smoothstep(.3, .64, exp(-t * .7) + .42 * n); }`;

/** The year in the leaves. seas(): 2 the leaf is there, 1 a bare twig shows in its place, 0 nothing. p: spot in the tree in metres, bare: share of leaves that have fallen, px: metres in one pixel. */
const SEASON = /* glsl */ `uniform vec4 uSeas; float sh3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float seas(vec3 p, float bare, float px){ if (bare < .01) return 2.; if (sh3(floor(p * 7.) + 50.) > bare * 1.01) return 2.; float sp = .13 * exp2(ceil(log2(max(1., px * 5. / .13)))), wd = max(.0055, px * .5);
    for (int i = 0; i < 2; i++) { vec2 d = i < 1 ? vec2(.83, .56) : vec2(-.51, .86); float a = (dot(p.xz, d) + (i < 1 ? .3 : -.38) * p.y + .07 * sin(p.y * 2.9 + p.x * 2.) + .03 * sin(p.y * 7.3 + p.z * 3.)) / sp, k = floor(a); if (abs(a - k - .5) * sp < wd && sh3(vec3(k + 90., floor(p.y / .55 + k * .37) + 40., float(i))) > .42) return 1.; } return 0.; }
  /* yellow does not come to all trees in the same week; h: a number of the tree's own */
  float bareOf(float h, bool fruit){ float b = smoothstep(h * .35, .65 + h * .35, uSeas.y); return fruit ? b * (1. - .85 * uSeas.w) : b; }
  vec3 tint(vec3 c, float h, bool fruit){ float l = dot(c, vec3(.3, .6, .1)); float t = smoothstep(h * .55, h * .55 + .45, uSeas.x); c = mix(c, l * (fruit ? mix(vec3(3.5, 1.6, .3), vec3(3.2, .95, .24), fract(h * 5.7)) : mix(vec3(3.75, 2.65, .28), vec3(3.1, 1.75, .24), h * h)), t * .93); c = mix(c, (l * .8 + .035) * mix(vec3(1.75, 3.15, .62), vec3(2.75, 3.2, .85), h), uSeas.z * .88); /* new leaves: thin, light, yellow-green, some with a breath of copper */ return fruit ? mix(c, mix(vec3(.93, .52, .62), vec3(.92, .84, .84), smoothstep(.2, .75, fract(h * 5.7))) * (.55 + 1.6 * l), smoothstep(.1, .6, uSeas.w)) : c; }`;
const FRUIT = (h: string) => `(${h} > 4. && ${h} < 6.)`;

/** Light through thin leaves, added after the normal lights. Same in all three versions so the swaps do not flash. */
const GLOW = (mask: string) => /* glsl */ `
  #if NUM_DIR_LIGHTS > 0
  { vec3 sL = directionalLights[0].direction; float thru = max(dot(-normal, sL), 0.) * .22 + pow(max(dot(-normalize(vViewPosition), sL), 0.), 4.) * .30;
    reflectedLight.directDiffuse += ${mask} * thru * directionalLights[0].color * RECIPROCAL_PI * diffuseColor.rgb * vec3(1.1, 1.1, .6); }
  #endif
  reflectedLight.indirectDiffuse *= mix(1., 1.35, ${mask}); /* sky light that finds its way between the leaves */`;
const LOWSPEC = '#include <lights_physical_fragment>\n material.specularColor *= .45; material.specularF90 = .2;';
/** Screen noise used to mix frames and to cross-fade the versions without real transparency. */
const IGN = 'float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }';
const WIND = /* glsl */ `uniform float uTime; uniform vec2 uWind;
  vec2 sway(vec3 root, float y){ float ph = root.x * .13 + root.z * .17, gust = sin(uTime * .7 + root.x * .021 + root.z * .017) * .5 + .5; float h = max(0., y - 1.); return uWind * (.35 + .9 * gust) * (.4 + sin(uTime * 1.1 + ph) * .6) * h * h * .0042; }`;

/** Shade of a tree on itself, before the light through the leaves is added. */
const SELF = (when: string, sun: string, sky: string) => /* glsl */ `#include <lights_fragment_end>
  ${when} { reflectedLight.directDiffuse *= ${sun}; reflectedLight.indirectDiffuse *= ${sky}; }\n`;
const uSelf = { value: new THREE.Vector3(...SELF_SHADE) };
/** Shadow maps: only whether this dot is a hole. The leaf is read plainly, not from a sharper copy as in the lit picture: with ten leaves behind each other that alone took 4 of 30 ms in a grove, and nobody sees it in a shadow. */
const HOLES = /* glsl */ `if (vMapUv.x >= .25) {
    float there = uSeas.y > 0. ? seas(vIn.xyz, bareOf(vH0, ${FRUIT('vC.y')}), vDist * .0011) : 2.;
    vec2 tx = vMapUv * vec2(textureSize(map, 0)), a = dFdx(tx), b = dFdy(tx); float lod = max(0., .5 * log2(max(dot(a, a), dot(b, b))));
    if (there < .5 || (there < 1.5 ? textureLod(map, vMapUv, 4.5).a <= .16 : texture2D(map, vMapUv).a < mix(.45, .24 + .44 * ign(gl_FragCoord.xy + 17.), smoothstep(1.2, 3.2, lod) * .85))) discard;
  }`;
/** One material for the near and middle meshes. fade = Vector4(in start, in end, out start, out end), metres. */
/** Poplar bark: pale cream above, darker and furrowed near the ground. low = 0 at the foot, 1 from 2.5 m up. */
const BARK = (on: string, low: string) =>
  `#include <color_fragment>\n { vec3 bk = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .3); bk = bk * mix(vec3(.46, .43, .38), vec3(.86, .85, .78), ${low}); diffuseColor.rgb = mix(diffuseColor.rgb, bk, ${on}); }`;
function meshMaterial(src: THREE.MeshStandardMaterial, shared: Shared, fade: THREE.Vector4, coverage: boolean): Mats & { first: THREE.Material } {
  const m = new THREE.MeshStandardMaterial({
    name: 'tree_leaf_bark',
    map: src.map,
    normalMap: src.normalMap ?? null,
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.8,
    metalness: 0,
    alphaTest: 0.45,
    envMapIntensity: 0.9,
  });
  m.userData.leaves = m.userData.snow = true;
  m.color.setScalar(1.25); // COLOR_0 is stored divided by 1.25
  m.normalScale.setScalar(0.7);
  m.alphaToCoverage = coverage;
  const patch = (/** null: for the shadow maps */ lit: boolean | null) => (s: Shader) => {
    Object.assign(s.uniforms, shared, { uFade: { value: fade }, uSelf });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${WIND}\nuniform vec2 uCast; uniform vec3 uLight; uniform vec4 uFade; attribute vec2 aCrown; varying float vDist; varying vec2 vTree; varying vec4 vIn; flat varying vec3 vL; flat varying vec2 vC; flat varying float vH0;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
      vTree = vec2(position.y, 0.); vIn = vec4(position, 0.); vC = aCrown;
      #ifdef USE_INSTANCING_COLOR
      if (${NO_BLOSSOM('instanceColor')}) vC.x = -vC.x; /* a sign that sunIn does not see */
      #endif
      vL = vec3(0., 1., 0.); vH0 = 0.;
      #ifdef USE_INSTANCING
      { vec3 root = (modelMatrix * instanceMatrix[3]).xyz; vH0 = fract(sin(dot(floor(root.xz * 4.), vec2(12.9898, 78.233))) * 43758.5453); vDist = distance(uEye.xz, root.xz); mat3 iM = mat3(instanceMatrix); vL = uLight * iM / vec3(dot(iM[0], iM[0]), dot(iM[1], iM[1]), dot(iM[2], iM[2])); { float h = .5 + .42 * sin(position.x * 2.3 + position.y * 1.9 + 1.5 * sin(position.z * 2.1)); vIn.w = smoothstep(h - .08, h + .08, (vDist - uCast.x) / (uCast.y - uCast.x)); } /* lump by lump: half of each kind of shade would be no shade */ vec2 w = sway(root, position.y); w += sin(uTime * 6. + position.x * 5. + position.y * 4. + root.x) * .012 * min(1., length(position.xz)); transformed += vec3(w.x, 0., w.y) * iM / dot(iM[0], iM[0]); float tq = dot(position, vec3(23., 17., 29.)); vTree.y = sin(uTime * (6. + 3. * fract(tq)) + tq * 3. + root.x) * min(.3, .09 + .14 * length(uWind)); }
      if (vDist < uFade.x || vDist > uFade.w) transformed = vec3(0.); /* another version stands here: no dots */
      #else
      vDist = 0.;
      #endif`,
      )
      .replace('uniform float uTime;', 'uniform float uTime; uniform vec3 uEye;');
    if (lit === null) {
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${IGN}\n${SEASON}\nflat varying float vH0; varying float vDist; varying vec4 vIn; flat varying vec2 vC;`,
        )
        .replace('#include <map_fragment>', HOLES);
      return;
    }
    // where the drawn shade takes over, shadow is asked for from outside the crown, on the sunny side: hills and houses still count, own leaves do not
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n#define SHADOW_SHIFT (uLight * vIn.w * abs(vC.x) * 1.5 / (length(vL) * max(.35, length(uLight.xz))))\nuniform vec3 uLight;\n${IGN}\n${CROWN}\n${SEASON}\nflat varying float vH0; float leafy = 1.; varying float vDist; varying vec2 vTree; uniform vec4 uFade; uniform vec3 uSelf; varying vec4 vIn; flat varying vec3 vL; flat varying vec2 vC;`,
      )
      // Small mips turn a twig into a solid blob. Read a sharper mip, and past it let noise decide, so leaves stay leaves and sky shows through.
      .replace(
        '#include <map_fragment>',
        /* glsl */ `diffuseColor *= texture2D(map, vMapUv, -1.); bool fruit = vC.x > 0. && ${FRUIT('vC.y')}; if (vMapUv.x >= .25) leafy = seas(vIn.xyz, bareOf(vH0, fruit), vDist * .0011) - 1.; if (leafy < .5) discard;
        { vec2 tx = vMapUv * vec2(textureSize(map, 0)); vec2 a = dFdx(tx), b = dFdy(tx); float lod = max(0., .5 * log2(max(dot(a, a), dot(b, b)))); float am = vMapUv.x < .25 ? 1. : 0., cut = mix(.45, .24 + .44 * ign(gl_FragCoord.xy + 17.), smoothstep(1.2, 3.2, lod) * .85); if (leafy < .5) diffuseColor.a = textureLod(map, vMapUv, 4.5).a > .16 ? 1. : 0.; else diffuseColor.a = am > .5 ? 1. : clamp((diffuseColor.a - cut) * max(2.5, 7. - 1.5 * lod) + .5, 0., 1.);
          #ifdef ALPHA_TO_COVERAGE
          if (diffuseColor.a < .05) discard;
          #else
          if (diffuseColor.a < .5) discard; diffuseColor.a = 1.;
          #endif
        }
        { float n = ign(gl_FragCoord.xy); if (n >= smoothstep(uFade.x, uFade.y, vDist) || n < smoothstep(uFade.z, uFade.w, vDist)) discard; }`,
      );
    if (lit)
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <color_fragment>',
          BARK('1. - step(.25, vMapUv.x)', 'smoothstep(.1, 2.6, vTree.x)') +
            `\n if (vMapUv.x >= .25) diffuseColor.rgb = tint(diffuseColor.rgb, vH0, fruit); gSnowK.w = .5;\n` +
            'diffuseColor.rgb *= mix(1., 1. + vTree.y, step(.25, vMapUv.x) * leafy); /* leaves turn over in the wind and show their pale side */\n if (ign(gl_FragCoord.xy + 5.) >= smoothstep(.3, .75, length(vViewPosition))) discard; /* only the middle stem is solid: the camera may pass through the others */',
        )
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
        .replace('#include <alphatest_fragment>', '')
        .replace('#include <lights_physical_fragment>', LOWSPEC)
        .replace(
          '#include <lights_fragment_end>',
          SELF('if (vIn.w > 0.)', 'mix(1., uSelf.x + (uSelf.y - uSelf.x) * mix(.26, sunIn(vIn.xyz, vL, vC), step(.25, vMapUv.x)), vIn.w)', '1.') +
            GLOW('(step(.25, vMapUv.x) * leafy)'),
        );
  };
  m.onBeforeCompile = patch(true);
  m.customProgramCacheKey = () => 'treeMesh';
  const depth = new THREE.MeshDepthMaterial({ map: src.map, alphaTest: 0.45, side: THREE.DoubleSide });
  depth.onBeforeCompile = (s) => {
    patch(null)(s);
    s.uniforms.uFade = { value: new THREE.Vector4(-2, -1, 1e8, 1e9) };
  };
  depth.customProgramCacheKey = () => 'treeMeshDepth';
  // Drawn first, depth only: of all the leaves behind each other just the front one is then lit. Halves the cost of a grove.
  const first = new THREE.MeshBasicMaterial({
    map: src.map,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    colorWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: 0.5,
    polygonOffsetUnits: 1,
  });
  first.onBeforeCompile = (s) => {
    patch(false)(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vAt = mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <color_fragment>', 'if (ign(gl_FragCoord.xy + 5.) >= smoothstep(.3, .75, length(vAt))) discard;')
      .replace('#include <alphatest_fragment>', '');
  };
  first.customProgramCacheKey = () => 'treeMeshFirst';
  return { material: m, depth, first };
}

/** Two triangles, x and y from -1 to 1. The shader turns them to the camera. */
function cardGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** The same card with eight corners; the shader looks their places up (CUT8). */
function cutGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(24).map((_, i) => +(i % 3 === 1)), 3));
  g.setIndex(FAN);
  return g;
}
const FAN = [1, 2, 3, 4, 5, 6].flatMap((e) => [0, e, e + 1]);
/** Corners by kind, height of the eye (six steps) and distance (two): eight points in a row. */
function cutTable(kinds: number[][][][]) {
  const D = new Float32Array(kinds.length * 12 * 8 * 4);
  kinds.forEach((k, i) => k.forEach((l, j) => l.forEach(([x, y], e) => D.set([x, y], ((i * 12 + j) * 8 + e) * 4))));
  const t = new THREE.DataTexture(D, 8, kinds.length * 12, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}
/** What a corner of a far tree hands on to its dots: the place on the card, the direction to the eye in the tree's own space, then which stored picture (round, up), kind and chance, then distance and row in the list. All else a dot works out itself. */
const CARD_WAY = 'varying vec2 vCard; flat varying vec3 vV; flat varying vec4 vWay; flat varying vec2 vFar;';
const CARD_VERT_PARS = /* glsl */ `
  #define AZ ${AZ}.
  uniform vec4 uTree[${MAXV}]; // radius, height, picture columns, unused
  uniform vec4 uCell[${MAXV}]; // block corner u, v; one picture's width, height (all in 0..1 of the atlas)
  uniform vec3 uEye, uLight; uniform vec4 uFade; ${WIND}
  #ifdef FAR_ROWS
  uniform highp sampler2D tRows; // see farRows()
  #else
  attribute float aKind; flat varying mat3 vRot;
  #endif
  #ifdef CUT8
  uniform highp sampler2D tCut;
  #define ROW (gl_VertexID >> 3)
  #else
  #define ROW (gl_VertexID >> 2)
  #endif
  ${CARD_WAY}
  const float ELV[3] = float[3](${EL.map((e) => e.toFixed(6)).join(',')});`;
const CARD_VERT = /* glsl */ `
  #ifdef FAR_ROWS
  ivec2 tAt = ivec2((ROW & 255) << 2, ROW >> 8); vec4 tDye = texelFetch(tRows, tAt + ivec2(3, 0), 0); int kd = int(tDye.w + .5);
  mat4 iW = transpose(mat4(texelFetch(tRows, tAt, 0), texelFetch(tRows, tAt + ivec2(1, 0), 0), texelFetch(tRows, tAt + ivec2(2, 0), 0), vec4(0., 0., 0., 1.)));
  #else
  int kd = int(aKind + .5); mat4 iW = modelMatrix * instanceMatrix;
  #endif
  vec4 tr = uTree[kd]; mat3 M = mat3(iW); vec3 sc2 = vec3(dot(M[0], M[0]), dot(M[1], M[1]), dot(M[2], M[2]));
  #ifndef FAR_ROWS
  vRot = mat3(M[0] / sc2.x, M[1] / sc2.y, M[2] / sc2.z); // inverse-transpose, for normals
  #endif
  vec3 mid = vec3(0., tr.y * .5, 0.), wMid = (iW * vec4(mid, 1.)).xyz;
  vec3 toEye = projectionMatrix[2][3] == 0. ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : cameraPosition - wMid; // shadow pass: look along the light
  vec3 v = normalize((toEye * M) / sc2); // direction to the eye, in the tree's own space
  float el = asin(clamp(v.y, -1., 1.)); vec3 r = normalize(vec3(v.z, 0., -v.x) + vec3(1e-5, 0., 0.)), u = cross(v, r); float ce0 = abs(cos(el)), se0 = abs(sin(el));
  float dist = distance(uEye.xz, wMid.xz);
  #ifdef CUT8
  int cn = gl_VertexID & 7; vec2 cp = vec2(cn > 1 && cn < 6 ? 1. : -1., cn > 3 ? 1. : -1.); float eg = degrees(el);
  if (dist < 1600. && eg > -20. && eg < 75.) cp = texelFetch(tCut, ivec2(cn, kd * 12 + (eg < 0. ? 0 : eg < 9. ? 2 : eg < 18. ? 4 : eg < 31. ? 6 : eg < 50. ? 8 : 10) + (dist < 400. ? 0 : 1)), 0).xy;
  #else
  vec2 cp = position.xy;
  #endif
  vec3 q = r * cp.x * tr.x + u * cp.y * (.5 * tr.y * ce0 + tr.x * se0); vCard = vec2(cp.x * tr.x, cp.y * (.5 * tr.y * ce0 + tr.x * se0));
  float fa = fract(atan(v.x, v.z) / 6.2831853) * AZ; float ec = clamp(el, ELV[0], ELV[2]); int ie = ec < ELV[1] ? 0 : 1; float fe = (ec - ELV[ie]) / (ELV[ie + 1] - ELV[ie]);
  vV = v; vWay = vec4(fa, min(float(ie) + fe, 1.9999), float(kd), fract(sin(dot(floor(iW[3].xz * 4.), vec2(12.9898, 78.233))) * 43758.5453));
  #ifdef FAR_ROWS
  if (${NO_BLOSSOM('tDye')}) vWay.z += .25;
  #endif
  vFar = vec2(dist, float(ROW)); vec3 transformed = mid + q; vec2 sw = sway(iW[3].xyz, max(0., transformed.y)); transformed += (vec3(sw.x, 0., sw.y) * M) / sc2;
  if (projectionMatrix[2][3] == 0.) transformed -= v * tr.x; // shadow card sits behind the crown, so a tree never shades its own picture
  if (dist < uFade.x || dist > uFade.w) transformed = vec3(0.); // not needed at this distance: no pixels
  #ifdef FAR_ROWS
  transformed = (iW * vec4(transformed, 1.)).xyz;
  #endif`;
const CARD_FRAG_PARS = /* glsl */ `
  ${IGN}
  ${CROWN}
  ${SEASON}
  #ifdef FAR_ROWS
  uniform highp sampler2D tRows;
  #else
  flat varying mat3 vRot;
  #endif
  #define AZ ${AZ}.
  ${CARD_WAY}
  uniform vec4 uTree[${MAXV}]; uniform vec4 uCell[${MAXV}]; const float ECO[3] = float[3](${EL.map((e) => Math.cos(e).toFixed(7)).join(',')}), ESI[3] = float[3](${EL.map((e) => Math.sin(e).toFixed(7)).join(',')});
  bool fruit; uniform vec2 gCrop; uniform sampler2D tBare; uniform sampler2D tCol, tNrm; uniform vec4 uFade; uniform vec2 uPic; uniform vec3 uSelf, uLight; // uPic: one picture's size in the atlas (0..1)
  mat3 cardR; /* the tree's turn and size, for normals */ vec3 cardL; /* the light, seen from the tree */ vec3 cardN, cardDye = vec3(1.); float cardWide, cardLeaf, cardSun = 1.; // 1 on leaves, 0 on pale bark (told apart by blue against green)
  vec2 inPic(vec2 s){ return vec2(s.x, -s.y) * .5 + .5; }`;
/** Pick one of the four nearest pictures per pixel with noise, slide by stored depth, read colour and normal: 4 texture reads. */
const CARD_FRAG = /* glsl */ `
  { float n = ign(gl_FragCoord.xy);
    #ifdef STANDARD
    if (n >= smoothstep(uFade.x, uFade.y, vFar.x) || n < smoothstep(uFade.z, uFade.w, vFar.x)) discard;
    #endif
    n = fract(n * 5.7 + .37);
    vec2 n2 = fract(vec2(n, n * 1.618 + .5 * fract(gl_FragCoord.y * .5))); float ia = floor(vWay.x), ie = floor(vWay.y); if (n2.x < smoothstep(.15, .85, vWay.x - ia)) ia = mod(ia + 1., AZ); if (n2.y < smoothstep(.15, .85, vWay.y - ie)) ie += 1.;
    // That stored picture: the way it was painted from (f, rr, up), where this dot lands in it (s), how far to slide per metre of stored depth (p), its corner in the atlas (c).
    int kd = int(vWay.z + .5); vec4 tr = uTree[kd], ce = uCell[kd]; cardWide = tr.x; float az = ia * 6.2831853 / AZ, ca = cos(az), sa = sin(az), cl = ECO[int(ie)], sl = ESI[int(ie)]; vec3 f = vec3(sa * cl, sl, ca * cl), rr = vec3(ca, 0., -sa), up = cross(f, rr); vec2 hs = vec2(tr.x, .5 * tr.y * cl + tr.x * sl); float dep = tr.x * cl + .5 * tr.y * sl;
    vec3 r = normalize(vec3(vV.z, 0., -vV.x) + vec3(1e-5, 0., 0.)), q = r * vCard.x + cross(vV, r) * vCard.y; float vf = dot(vV, f), id = ie * AZ + ia; q -= vV * (dot(q, f) / vf); vec2 s = vec2(dot(q, rr), dot(q, up)) / hs, p = vec2(dot(vV, rr), dot(vV, up)) / vf / hs * dep, c = ce.xy + vec2(mod(id, tr.z), floor(id / tr.z)) * ce.zw; vec2 size = vec2(textureSize(tCol, 0)) * uPic;
    vec2 g = vCard / vec2(2. * tr.x, tr.y) * size, gx = dFdx(g), gy = dFdy(g); float lod = clamp(.5 * log2(max(dot(gx, gx), dot(gy, gy))) - .6, 0., 4.); vec2 e = 1.5 / size;
    vec2 t = s; float dp = 0.; for (int i = 0; i < 2; i++) { float d = textureLod(tNrm, c + clamp(inPic(t), e, 1. - e) * uPic, lod).a * 2. - 1.; t = s + p * d; dp = d; }
    vec2 o = inPic(t); if (o.x < 0. || o.y < 0. || o.x > 1. || o.y > 1.) discard; vec2 at = c + clamp(o, e, 1. - e) * uPic; vec4 tx = textureLod(tCol, at, lod); cardN = textureLod(tNrm, at, lod).xyz * 2. - 1.;
    cardLeaf = 1. - smoothstep(.5, .68, tx.b / max(tx.g, 1e-3)); float stems = 1. - pow(1. - min(tx.a, 1.), 1.5); /* how much of this pixel the stems of a clump cover: from afar the ground shows between them */ if (tx.a > .12) tx.a = mix(min(1., tx.a * 2.2), tx.a, cardLeaf); /* thin stems stay whole */
    fruit = fract(vWay.z) < .1 && ${FRUIT('tr.y')}; bool twig = false; float haze = 1.; { float b = bareOf(vWay.w, fruit); if (b > .01 && (tx.a < .3 || sh3(floor(vec3(vCard, vWay.w * 9.) * 7. / exp2(floor(lod))) + 50.) <= b * 1.01)) { /* the bare tree behind the fallen leaves */ vec4 bt = textureLod(tBare, c + clamp(inPic(s), e, 1. - e) * uPic, max(0., lod + log2(float(textureSize(tBare, 0).x) / float(textureSize(tCol, 0).x)))); bt = vec4(bt.r * vec3(1.16, .99, .72), bt.g); float solid = smoothstep(.72, .97, bt.a); bt.rgb *= mix(mix(.95, 1.45, smoothstep(0., 1.5, lod)), 1., solid) /* close by as dark as the twigs of the near trees */; /* bt.a: how much of this pixel twigs cover. Far away that much of the crown is laid over what lies behind it, as a thin haze: drawing some pixels and leaving others out broke the crown into flecks. The shadow keeps an even pattern of pixels. */ haze = 1. - pow(1. - min(bt.a, 1.), 2.1) /* denser than one crown is: the nearest one hides those behind it, and in a belt they add up */; if (haze < .06) discard;
      #ifndef STANDARD
      if (haze < ign(gl_FragCoord.xy + vec2(37., 11.))) discard;
      #endif
      twig = true; cardLeaf = 0.; tx = vec4(mix(bt.rgb / max(bt.a, .05), vec3(.74, .79, .87), smoothstep(.65, 1., gCrop.y) * .45), 1.); } }
    float mag = max(1., 1. / max(1e-3, sqrt(max(dot(gx, gx), dot(gy, gy))))); float a = clamp((tx.a - .5) * mag + .5, 0., 1.);
    #ifdef ALPHA_TO_COVERAGE
    a = clamp(a * (1.25 + .28 * lod) - .1 + (fract(n * 7.3) - .5) * .3, 0., 1.); if (twig) a = haze; else a = min(a, mix(stems, 1., cardLeaf)); if (a < .08) discard;
    #else
    if (a * (1. + .25 * lod) < mix(.5, n2.y, .5)) discard; a = twig ? haze : mix(stems, 1., cardLeaf);
    #endif
    diffuseColor = vec4(tx.rgb * diffuseColor.rgb, a);
    #ifdef STANDARD
    #ifdef FAR_ROWS
    { int row = int(vFar.y + .5); ivec2 at0 = ivec2((row & 255) << 2, row >> 8); mat3 m = transpose(mat3(texelFetch(tRows, at0, 0).xyz, texelFetch(tRows, at0 + ivec2(1, 0), 0).xyz, texelFetch(tRows, at0 + ivec2(2, 0), 0).xyz)); cardR = mat3(m[0] / dot(m[0], m[0]), m[1] / dot(m[1], m[1]), m[2] / dot(m[2], m[2])); cardDye = texelFetch(tRows, at0 + ivec2(3, 0), 0).rgb; }
    #else
    cardR = vRot;
    #endif
    cardL = uLight * cardR; if (twig) cardN = normalize(cardL + vec3(0., .45, 0.)); /* a round twig always has a side in the sun */
    { /* back to the spot in the tree this pixel was painted from */ vec3 at3 = vec3(0., tr.y * .5, 0.) + rr * t.x * hs.x + up * t.y * hs.y + f * dp * dep;
      cardSun = tr.w > .5 ? smoothstep(-.35, .75, dot(cardN, normalize(cardL)) + .3 * sin(at3.x * 1.7) * sin(at3.y * 1.9) * sin(at3.z * 1.7)) : sunIn(at3, cardL, tr.xy); /* rows and groves: many crowns in one picture */ }
    #endif
  }`;

/** Far pictures are drawn after everything solid: bare crowns let through what stands behind them. */ const LAST = 40;
/** Far pictures for one atlas. table = manifest.atlases[i]; one mesh draws every tree in it in one call: an InstancedMesh with attribute aKind, or rows from farRows(). */
function cardMaterial(
  table: Table,
  tCol: THREE.Texture,
  tNrm: THREE.Texture,
  bare: THREE.IUniform,
  shared: Shared,
  fade: THREE.Vector4,
  coverage: boolean,
  rows?: THREE.Texture,
  cut?: THREE.Texture,
): Mats {
  const pad = (a: THREE.Vector4[], n: number) => {
    while (a.length < n) a.push(new THREE.Vector4(1, 1, 1, 1));
    return a;
  };
  const own = {
    tCol: { value: tCol },
    tNrm: { value: tNrm },
    uFade: { value: fade },
    uPic: { value: new THREE.Vector2(...table.picture) },
    uSelf,
    tBare: bare,
    uTree: {
      value: pad(
        table.trees.map((t) => new THREE.Vector4(t.radius, t.height, table.columns, table.name === 'group' ? 1 : 0)),
        MAXV,
      ),
    },
    uCell: {
      value: pad(
        table.trees.map((t) => new THREE.Vector4(t.block[0], t.block[1], table.picture[0], table.picture[1])),
        MAXV,
      ),
    },
  };
  const patch = (lit: boolean) => (s: Shader) => {
    Object.assign(s.uniforms, shared, own);
    if (cut) s.uniforms.tCut = { value: cut };
    if (rows) {
      s.uniforms.tRows = { value: rows };
      s.vertexShader = s.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
        .replace('#include <normal_pars_vertex>', '')
        .replace('#include <normal_vertex>', '');
      s.fragmentShader = s.fragmentShader.replace('#include <normal_pars_fragment>', '#define vNormal (viewMatrix * vec4(0., 1., 0., 0.)).xyz');
    }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${CARD_VERT_PARS}`).replace('#include <begin_vertex>', CARD_VERT);
    // Ask for shadow from a point on the sunny side of the crown, so the tree's own shadow does not darken its picture but a hill or house still does.
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n#define SHADOW_SHIFT (uLight * cardWide * 1.5 / (length(cardR[0]) * max(.35, length(uLight.xz))))\n${CARD_FRAG_PARS}`,
      )
      .replace('#include <map_fragment>', CARD_FRAG);
    if (lit)
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <color_fragment>',
          'diffuseColor.rgb *= cardDye;\n' +
            BARK('1. - cardLeaf', '.85') +
            '\n if (cardLeaf > .05) diffuseColor.rgb = mix(diffuseColor.rgb, tint(diffuseColor.rgb, vWay.w, fruit), smoothstep(.05, .4, cardLeaf)); gSnowK.w = .5;',
        )
        .replace(
          '#include <normal_fragment_begin>',
          'vec3 normal = normalize((viewMatrix * vec4(cardR * cardN, 0.)).xyz); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;',
        )
        .replace('#include <lights_physical_fragment>', LOWSPEC)
        .replace(
          '#include <lights_fragment_end>',
          SELF('', 'mix(.32, mix(uSelf.x, uSelf.y, cardSun), cardLeaf)', 'uSelf.z * mix(vec3(1.), vec3(1.03, 1., .62), cardLeaf)') +
            ' reflectedLight.indirectSpecular *= uSelf.z;' +
            GLOW('cardLeaf'),
        );
  };
  const m = new THREE.MeshStandardMaterial({ name: 'tree_far', roughness: 0.85, metalness: 0, envMapIntensity: 0.9 });
  m.userData.leaves = m.userData.snow = true;
  m.shadowSide = THREE.DoubleSide;
  m.alphaToCoverage = coverage;
  m.onBeforeCompile = patch(true);
  m.customProgramCacheKey = () => (rows ? 'treeCardRows' : 'treeCard') + (cut ? 'Cut' : '');
  if (rows) m.defines = { ...m.defines, FAR_ROWS: '' };
  if (cut) m.defines = { ...m.defines, CUT8: '' };
  /* bare crowns are laid over what is behind them; everything else in these pictures stays solid. They come last of all solid things, see LAST */ m.blending =
    THREE.CustomBlending;
  m.blendSrc = THREE.SrcAlphaFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = THREE.OneFactor;
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = patch(false);
  depth.customProgramCacheKey = () => 'treeCardDepth' + (cut ? 'Cut' : '');
  if (cut) depth.defines = { ...depth.defines, CUT8: '' };
  return { material: m, depth };
}

/** One far tree. m: its matrix, sixteen numbers from `at` on; r, h: how far it reaches to the sides and up, in metres; from, to: the distances between which it is seen */
interface FarTree {
  m: ArrayLike<number>;
  at: number;
  dye: ArrayLike<number>;
  dyeAt: number;
  kind: number;
  r: number;
  h: number;
  from: number;
  to: number;
}
/** Far trees that are drawn in one call, and of them only those in view. Their places lie in a data picture, 256 trees in a row and four points for each: three rows of the matrix, then colour and kind. They are sorted by squares, and the view (core/view.ts) picks the squares. */
function farRows(g: Game, n: number, get: (i: number) => FarTree) {
  const S = 256,
    half = g.world.half,
    by = new Map<string, FarTree[]>();
  for (let i = 0; i < n; i++) {
    const t = get(i),
      x = t.m[t.at + 12],
      z = t.m[t.at + 14],
      s = Math.max(Math.abs(x), Math.abs(z)) < half ? S : S * 2,
      k = `${s} ${Math.floor(x / s)} ${Math.floor(z / s)} ${t.to}`,
      l = by.get(k);
    if (l) l.push(t);
    else by.set(k, [t]);
  }
  const N = Math.max(1, n),
    high = Math.ceil(N / 256),
    D = new Float32Array(1024 * high * 4),
    P = new Int8Array(N * 16),
    I = new Uint32Array(N * 6),
    q = by.size,
    parts: Parts = { start: new Uint32Array(q), count: new Uint32Array(q), box: new Float32Array(q * 6), key: new Uint16Array(q), group: new Uint8Array(q) },
    reach: [number, number][] = [];
  let o = 0,
    c = 0;
  for (const l of by.values()) {
    const B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    parts.start[c] = o * 6;
    parts.count[c] = l.length * 6;
    parts.key[c] = c;
    reach.push([l[0].from, l[0].to]);
    for (const t of l) {
      const e = o * 16;
      for (let r = 0; r < 3; r++) {
        const v = t.m[t.at + 12 + r],
          [a, b] = r === 1 ? [2, t.h] : [t.r, t.r];
        for (let k = 0; k < 4; k++) D[e + r * 4 + k] = t.m[t.at + k * 4 + r];
        B[r] = Math.min(B[r], v - a);
        B[r + 3] = Math.max(B[r + 3], v + b);
      }
      for (let k = 0; k < 3; k++) D[e + 12 + k] = t.dye[t.dyeAt + k];
      D[e + 15] = t.kind;
      P.set([-1, -1, 0, 1, 1, -1, 0, 1, 1, 1, 0, 1, -1, 1, 0, 1], e);
      I.set(
        [0, 1, 2, 0, 2, 3].map((v) => o * 4 + v),
        o * 6,
      );
      o++;
    }
    parts.box.set(B, c++ * 6);
  }
  const rows = new THREE.DataTexture(D, 1024, high, THREE.RGBAFormat, THREE.FloatType);
  rows.needsUpdate = true;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 4));
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.userData.parts = parts;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const geo8 = new THREE.BufferGeometry();
  {
    const I8 = new Uint32Array(N * 18);
    for (let i = 0; i < n; i++) for (let e = 0; e < 18; e++) I8[i * 18 + e] = i * 8 + FAN[e];
    geo8.setAttribute('position', new THREE.BufferAttribute(new Int8Array(N * 32), 4));
    geo8.setIndex(new THREE.BufferAttribute(I8, 1));
    geo8.userData.parts = { ...parts, start: parts.start.map((v) => v * 3), count: parts.count.map((v) => v * 3) };
    geo8.boundingSphere = geo.boundingSphere;
  }
  const cam = g.camera.position,
    box = parts.box,
    near = (k: number) => {
      const b = k * 6,
        x = Math.max(box[b] - cam.x, cam.x - box[b + 3]),
        z = Math.max(box[b + 2] - cam.z, cam.z - box[b + 5]),
        [from, to] = reach[k];
      if (Math.max(x, 0) ** 2 + Math.max(z, 0) ** 2 > to * to) return false;
      return !from || Math.max(cam.x - box[b], box[b + 3] - cam.x) ** 2 + Math.max(cam.z - box[b + 2], box[b + 5] - cam.z) ** 2 > from * from;
    };
  return {
    rows,
    mesh(mt: THREE.Material, name: string, mt8: THREE.Material) {
      const m = new THREE.Mesh(geo, mt);
      form('far', (on) => {
        m.geometry = on ? geo8 : geo;
        m.material = on ? mt8 : mt;
      });
      m.name = name;
      m.renderOrder = LAST;
      m.receiveShadow = true;
      m.visible = n > 0;
      g.engine.view.divide(m, near, false, () => g.engine.uniforms.gSeason.value.y < 0.01); /* bare crowns let through what is behind them */
      return m;
    },
  };
}

/** A normal map without any bumps. */ function flat() {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}
function dataTexture(tex: THREE.Texture, colour: boolean) {
  tex.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.premultiplyAlpha = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Loads everything. base = folder of manifest.json, with a slash at the end. */
async function loadTrees(base: string) {
  const manifest: Manifest = await (await get(base + 'manifest.json')).json();
  const gl = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await (await get(base + manifest.meshes)).arrayBuffer(), base);
  const geo: Record<string, THREE.BufferGeometry> = {},
    found: THREE.MeshStandardMaterial[] = [];
  gl.scene.traverse((x) => {
    const o = x as THREE.Mesh;
    if (o.isMesh) {
      geo[o.name] = o.geometry;
      found.push(o.material as THREE.MeshStandardMaterial);
    }
  });
  const src = found[0],
    farCut: Record<string, number[][][][]> = await (await get(base + 'far_cut.json')).json();
  if (src.map) src.map.anisotropy = 8;
  const atlases = await Promise.all(
    manifest.atlases.map(async (a) => {
      const [col, nrm] = await Promise.all([picture(base + a.colour, false), picture(base + a.normalDepth, false)]),
        im = col.image as ImageBitmap;
      return {
        table: a,
        /** pixels of the pictures; the pictures themselves are let go later (core/spare.ts) */ size: [im.width, im.height] as [number, number],
        col: dataTexture(col, true),
        nrm: dataTexture(nrm, false),
        cut: cutTable(farCut[a.name]),
      };
    }),
  );
  return { manifest, geo, src, atlases };
}

/** Joins poplars into whole rows and groves for the view from 700 m and more. trees: flat [x, y, z, kind, scale, rotation]. Returns { groups: [{ type, x, y, z, yaw, sx, sy, n, dense }] (dense 0..2 picks variant a, b or c), single: tree numbers }. */
function groupTrees(trees: Float32Array): { groups: Group[]; single: number[] } {
  const CE = 24,
    cells = new Map<number, number[]>(),
    used = new Uint8Array(trees.length / 6),
    groups: Group[] = [];
  const key = (a: number, b: number) => a * 4096 + b;
  const ids: number[] = [];
  for (let i = 0; i < used.length; i++) {
    const q = i * 6;
    if (trees[q + 1] < -400 || trees[q + 3] !== 0) continue;
    ids.push(i);
    const k = key(Math.floor(trees[q] / CE) + 2048, Math.floor(trees[q + 2] / CE) + 2048);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k)!.push(i);
  }
  const near = (x: number, z: number, r: number) => {
    const o: number[] = [],
      a = Math.floor(x / CE) + 2048,
      b = Math.floor(z / CE) + 2048;
    for (let i = -1; i <= 1; i++)
      for (let k = -1; k <= 1; k++)
        for (const t of cells.get(key(a + i, b + k)) ?? []) if (!used[t] && Math.hypot(trees[t * 6] - x, trees[t * 6 + 2] - z) < r) o.push(t);
    return o;
  };
  const shape = (l: number[]) => {
    let x = 0,
      y = 0,
      z = 0,
      s = 0;
    for (const t of l) {
      x += trees[t * 6];
      y += trees[t * 6 + 1];
      z += trees[t * 6 + 2];
      s += trees[t * 6 + 4];
    }
    const n = l.length;
    x /= n;
    y /= n;
    z /= n;
    s /= n;
    let a = 0,
      b = 0,
      c = 0,
      lo = 1e9,
      hi = -1e9;
    for (const t of l) {
      const p = trees[t * 6] - x,
        q = trees[t * 6 + 2] - z;
      a += p * p;
      b += p * q;
      c += q * q;
      lo = Math.min(lo, trees[t * 6 + 1]);
      hi = Math.max(hi, trees[t * 6 + 1]);
    }
    const th = 0.5 * Math.atan2(2 * b, a - c),
      m = (a + c) / 2,
      d = Math.hypot((a - c) / 2, b);
    return { x, y, z, s, th, long: Math.sqrt((m + d) / n), thin: Math.sqrt(Math.max(0, m - d) / n), fall: hi - lo };
  };
  for (const i of ids) {
    if (used[i]) continue;
    let l = near(trees[i * 6], trees[i * 6 + 2], 13);
    if (l.length < 5) continue;
    let g = shape(l);
    l = near(g.x, g.z, 13);
    if (l.length < 5) continue;
    g = shape(l);
    if (g.fall > 5) continue;
    const row = g.thin < 2.6 && g.long > 4;
    if (!row && l.length < 6) continue;
    for (const t of l) used[t] = 1;
    groups.push({
      type: row ? 'poplar_row' : 'poplar_grove',
      x: g.x,
      y: g.y,
      z: g.z,
      yaw: -g.th,
      sx: row ? g.long / 6.9 : (g.long + g.thin) / 11.5,
      sy: g.s,
      n: l.length,
      dense: l.length < (row ? 7 : 14) ? 0 : l.length < (row ? 10 : 25) ? 1 : 2,
    });
  }
  const single: number[] = [];
  for (let i = 0; i < used.length; i++) if (!used[i] && trees[i * 6 + 1] > -400) single.push(i);
  return { groups, single };
}

const rnd = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** The trees of the town, then those of the valleys. */
function everyTree(g: Game) {
  const a = g.world.trees,
    b = g.world.light?.trees;
  if (!b) return a;
  const T = new Float32Array(a.length + b.length);
  T.set(a);
  T.set(b, a.length);
  return T;
}
/** Low growth under and along the stands: young stems and suckers that people cut for poles, as in every photo of the valley. It adds no new wood, only fills what grows round the mapped trees. ok: may something stand here? Returns rows like the trees, kind 3. */
export function undergrowth(T: Float32Array, ok: (x: number, z: number) => boolean) {
  const CE = 7,
    near = new Map<number, number>(),
    key = (x: number, z: number) => Math.floor(x / CE + 4096) * 8192 + Math.floor(z / CE + 4096),
    out: number[] = [],
    taken = new Set<number>();
  for (let i = 0; i < T.length; i += 6)
    if (T[i + 1] > -400) {
      const k = key(T[i], T[i + 2]);
      near.set(k, (near.get(k) ?? 0) + 1);
    }
  for (let i = 0; i < T.length; i += 6) {
    if (T[i + 1] < -400 || T[i + 3] > 1) continue;
    let n = -1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) n += near.get(key(T[i] + a * CE, T[i + 2] + b * CE)) ?? 0;
    if (n < 3) continue;
    for (let q = 0; q < 2; q++) {
      const j = i / 6 + q * 0.37;
      if (rnd(j, 21) > (q ? 0.3 : 0.85)) continue;
      const a = rnd(j, 22) * 6.283,
        d = 1.3 + rnd(j, 23) * 2.1,
        x = T[i] + Math.cos(a) * d,
        z = T[i + 2] + Math.sin(a) * d,
        k = Math.floor(x / 2.8 + 4096) * 8192 + Math.floor(z / 2.8 + 4096);
      if (taken.has(k) || !ok(x, z)) continue;
      taken.add(k);
      out.push(x, T[i + 1], z, 3, 0.62 + rnd(j, 24) * 0.7, rnd(j, 25) * 6.283);
    }
  }
  return out;
}
/** Call after trees on roads and in houses are marked with a height below -400. */
export async function createTrees(g: Game) {
  const T = everyTree(g),
    SIZE = { low: 0.6, medium: 0.8, high: 1, ultra: 1.25 },
    D = { near: 30 * SIZE[g.engine.level], mid: 85 * SIZE[g.engine.level], group: 900 },
    coverage = g.settings.quality === 'ultra';
  const shared = {
    uTime: g.engine.uniforms.gTime,
    uWind: g.engine.uniforms.gWind,
    uSeas: g.engine.uniforms.gSeason,
    uEye: { value: new THREE.Vector3() },
    uLight: g.engine.uniforms.gLightDir,
    uCast: { value: new THREE.Vector2(50, 60) },
  };
  const root = new THREE.Group();
  root.name = 'trees';
  const CELL = 64;
  type Slot = {
    mesh: THREE.InstancedMesh;
    n: number;
    /** how many of them can reach the sharpest shadow map */ close?: number;
    /** same trees, depth only */ first?: THREE.InstancedMesh;
    /** their twigs, for when the leaves have fallen */ twig?: THREE.InstancedMesh;
  };
  const slots: { near: Slot; mid: Slot; shade: Slot }[] = [];
  const farCast: { s: Slot; kind: THREE.InstancedBufferAttribute; atlas: number }[] = [];
  let dense = false,
    bareNow = 0;
  const cells = new Map<number, number[]>(),
    cellOf = (a: number, b: number) => (a + 1024) * 2048 + b + 1024;
  let M = new Float32Array(0),
    C = new Float32Array(0),
    V = new Uint8Array(0);
  const last = new THREE.Vector3(1e9, 0, 0);
  const where: { atlas: number; index: number }[] = [],
    cast: [number, number][] = [];
  const inst = (
    geo: THREE.BufferGeometry,
    mt: { material: THREE.Material; depth: THREE.Material },
    n: number,
    /** crown radius, tree height */ crown?: [number, number],
  ): Slot => {
    if (crown) {
      const a = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) a.set(crown, i * 2);
      geo.setAttribute('aCrown', new THREE.InstancedBufferAttribute(a, 2));
    }
    const m = new THREE.InstancedMesh(geo, mt.material, n);
    m.customDepthMaterial = mt.depth;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.count = 0;
    root.add(m);
    return { mesh: m, n: 0 };
  };
  const put = (s: Slot, i: number) => {
    if (s.n >= s.mesh.instanceMatrix.count) return;
    const m = s.mesh.instanceMatrix.array,
      c = s.mesh.instanceColor!.array;
    for (let e = 0, f = i * 16, h = s.n * 16; e < 16; e++) m[h++] = M[f++];
    for (let e = 0; e < 3; e++) c[s.n * 3 + e] = C[i * 3 + e];
    s.n++;
  };
  const flush = (s: Slot) => {
    s.mesh.count = s.n;
    s.mesh.visible = s.n > 0;
    if (s.first) {
      s.first.count = s.n;
      s.first.visible = s.n > 0 && dense;
    }
    if (s.twig) {
      s.twig.count = s.n;
      s.twig.visible = s.n > 0 && bareNow > 0.01;
    }
    for (const a of [s.mesh.instanceMatrix, s.mesh.instanceColor!]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, s.n * a.itemSize);
      a.needsUpdate = true;
    }
  };
  const early = (s: Slot, mat: THREE.Material) => {
    if (coverage) return s;
    const m = new THREE.InstancedMesh(s.mesh.geometry, mat, 1);
    m.instanceMatrix = s.mesh.instanceMatrix;
    m.frustumCulled = false;
    m.renderOrder = -5;
    m.visible = false;
    root.add(m);
    s.first = m;
    return s;
  };
  /** Drawn in the shadow maps only. */
  const shadowOnly = (s: Slot) => {
    g.engine.shade(s.mesh, (map) => (map ? s.n : (s.close ?? s.n)));
    return s;
  };
  const fr = new THREE.Frustum(),
    pv = new THREE.Matrix4(),
    ball = new THREE.Sphere(),
    dir = new THREE.Vector3(),
    lastDir = new THREE.Vector3(),
    lastFar = new THREE.Vector3(1e9, 0, 0);
  let lastFov = 0;
  const around = (r: number, f: (i: number, d: number) => void) => {
    const p = g.camera.position,
      c = Math.ceil(r / CELL),
      cx = Math.floor(p.x / CELL),
      cz = Math.floor(p.z / CELL);
    for (let a = -c; a <= c; a++)
      for (let b = -c; b <= c; b++)
        for (const i of cells.get(cellOf(cx + a, cz + b)) ?? []) {
          const d = Math.hypot(T[i * 6] - p.x, T[i * 6 + 2] - p.z);
          if (d < r) f(i, d);
        }
  };
  /** How far full and middle detail reach. Shorter in dense stands: about 5 full and 44 middle trees at most; low growth costs half as much and counts half. `now` glides to `want`. */
  const now = { near: D.near, mid: D.mid, cast: D.mid },
    want = { near: D.near, mid: D.mid, cast: D.mid },
    V4 = () => new THREE.Vector4(),
    fade = { near: V4(), mid: V4(), card: V4(), lone: V4() };
  const glide = (jump: boolean) => {
    for (const k of ['near', 'mid', 'cast'] as const) now[k] += jump ? want[k] - now[k] : THREE.MathUtils.clamp(want[k] - now[k], -0.08, 0.08);
    fade.near.set(-2, -1, now.near * 0.95, now.near);
    fade.mid.set(now.near * 0.95, now.near, now.mid * 0.84, now.mid);
    fade.card.set(now.mid * 0.84, now.mid, D.group * 0.96, D.group);
    fade.lone.set(now.mid * 0.84, now.mid, 9e5, 1e6);
    shared.uCast.value.set(now.cast * 0.75, now.cast);
  };
  glide(true);
  /** Metres from one picture to the next that nobody walks or drives: the view was cut. */ const CUT = 10;
  /* parks of a city are as dense as a grove, with houses and people beside them: fewer full trees, and lists made more often, so that fewer stand in them for nothing */ const [STEP, FULL] = here.core === 0 ? [1.5, 3] : [3, 5];
  /** Meshes only for trees in view (with room for STEP metres of walking and 6 degrees of turning); shadows for all trees around. */
  const place = () => {
    const cam = g.camera,
      p = cam.position;
    cam.getWorldDirection(dir);
    if (p.distanceTo(last) < STEP && dir.dot(lastDir) > 0.9945 && cam.fov === lastFov) return;
    const jump = p.distanceTo(last) > CUT;
    last.copy(p);
    lastDir.copy(dir);
    lastFov = cam.fov;
    cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const s of slots) s.near.n = s.mid.n = s.shade.n = s.shade.close = 0;
    cast.length = 0;
    around(D.mid + 4, (i, d) => {
      cast.push([d, i]);
    });
    cast.sort((a, b) => a[0] - b[0]);
    dense = cast.length > 40;
    const upTo = (n: number) => {
      for (const [d, i] of cast) if ((n -= T[i * 6 + 3] === 3 ? 0.5 : 1) < 0) return d;
      return 1e9;
    };
    want.near = THREE.MathUtils.clamp(upTo(FULL), Math.min(7, D.near), D.near);
    want.mid = THREE.MathUtils.clamp(upTo(44), Math.min(18, D.mid), D.mid);
    const cr = THREE.MathUtils.clamp(Math.ceil(upTo(13) / 6) * 6, 12, want.mid);
    /* leaf shadows beyond the first trees come from flat pictures */ if (cr !== want.cast) {
      want.cast = cr;
      lastFar.set(1e9, 0, 0);
    }
    if (jump) glide(true);
    const n1 = Math.max(now.near, want.near) + STEP + 0.2,
      m0 = Math.min(now.near, want.near) * 0.95 - STEP - 0.2,
      m1 = Math.max(now.mid, want.mid) + STEP + 0.2;
    for (const [d, i] of cast) {
      if (d > m1) break;
      const s = slots[V[i]],
        h = M[i * 16 + 5] * 9;
      ball.center.set(T[i * 6], T[i * 6 + 1] + h, T[i * 6 + 2]);
      ball.radius = h + 1 + STEP + d * 0.12;
      if (!fr.intersectsSphere(ball)) continue;
      if (d < n1) put(s.near, i);
      if (d > m0) put(s.mid, i);
    }
    const cut = Math.max(now.cast, want.cast) + STEP + 0.2,
      sun = Math.max(0.1, g.engine.uniforms.gSunDir.value.y),
      reach = g.engine.csm.maxFar * 0.07 + 8 + (20 * Math.sqrt(1 - sun * sun)) / sun;
    for (const [d, i] of cast) {
      if (d >= cut) break;
      const s = slots[V[i]].shade;
      put(s, i);
      if (d < reach) s.close = s.n;
    }
    for (const s of slots) {
      flush(s.near);
      flush(s.mid);
      flush(s.shade);
    }
    reachFar = reach;
    cutFar = cut;
  };
  /** Trees further away throw their shadows with flat pictures. Their list is long and is made every 12 m, in a frame that does nothing else for the trees. */
  let reachFar = 0,
    cutFar = 0;
  const placeFar = () => {
    const p = g.camera.position;
    if (p.distanceTo(lastFar) < 12 && farCast.length) return false;
    lastFar.copy(p);
    for (const f of farCast) f.s.n = f.s.close = 0;
    const rings: number[][] = []; /* of 16 m, the nearest first */
    around(g.engine.csm.maxFar + 12, (i, d) => {
      /* it is made every 12 m, so it starts that much sooner */ if (d >= cutFar - 12) (rings[d >> 4] ??= []).push(i);
    });
    rings.forEach((l, k) => {
      const close = k * 16 < reachFar + 12;
      for (const i of l) {
        const w = where[V[i]];
        for (const f of farCast)
          if (f.atlas === w.atlas && f.s.n < f.kind.count) {
            f.kind.array[f.s.n] = w.index;
            put(f.s, i);
            if (close) f.s.close = f.s.n;
          }
      }
    });
    for (const f of farCast) {
      flush(f.s);
      f.kind.needsUpdate = true;
    }
    return true;
  };
  const pack = await loadTrees(`${g.assets.base}nature/trees/`);
  const names: string[] = [];
  const pick: Record<string, number[]> = {};
  for (const [k, l] of Object.entries(pack.manifest.kinds))
    for (const t of l)
      if (t.mid) {
        (pick[k] ??= []).push(names.length);
        names.push(t.name);
        where.push({ atlas: pack.manifest.atlases.findIndex((a) => a.name === t.atlas), index: t.index });
      }
  const F = (a: number, b: number, c: number, d: number) => new THREE.Vector4(a, b, c, d);
  const nm = meshMaterial(pack.src, shared, fade.near, coverage),
    mm = meshMaterial(pack.src, shared, fade.mid, coverage);
  if (pack.src.normalMap)
    (mm.material as THREE.MeshStandardMaterial).normalMap =
      flat(); /* too small to see from here; an even picture in its place, so that both are drawn with one shader */
  const size = (n: string): [number, number] => {
    const w = where[names.indexOf(n)],
      t = pack.manifest.atlases[w.atlas].trees[w.index];
    return [t.radius, t.height];
  };
  const { outlines } = pack.manifest;
  for (const n of names)
    slots.push({
      near: early(inst(cutLeaves(pack.geo[n + '_near'], outlines[6]), nm, 160, size(n)), nm.first),
      mid: early(inst(cutLeaves(pack.geo[n + '_mid'], outlines[6]), mm, 700, size(n)), mm.first),
      shade: shadowOnly(inst(cutLeaves(pack.geo[n + '_shade'], outlines[8]), nm, 700, size(n))),
    });
  /* trial: the near trees as they were before their leaves were cut */ names.forEach((nm_, i) => {
    for (const [k, part] of [['near', '_near'], ['mid', '_mid'], ['shade', '_shade']] as const) {
      const s = slots[i][k], cut = s.mesh.geometry, whole = pack.geo[nm_ + part].clone();
      whole.setAttribute('aCrown', cut.attributes.aCrown);
      form(k === 'shade' ? 'treeshadow' : 'trees', (on) => {
        s.mesh.geometry = on ? cut : whole;
        if (s.first) s.first.geometry = s.mesh.geometry;
      });
    }
  });
  const n = T.length / 6;
  M = new Float32Array(n * 16);
  C = new Float32Array(n * 3);
  V = new Uint8Array(n);
  const o = new THREE.Object3D(),
    c = new THREE.Color(),
    willow = new THREE.Color(1.55, 1.32, 0.62);
  const lists: number[][] = pack.atlases.map(() => []);
  const books = pack.atlases.map(() => ({ value: null as THREE.Texture | null }));
  for (let i = 0; i < n; i++) {
    const e = i * 6;
    if (T[e + 1] < -400) continue;
    const x = T[e],
      y = T[e + 1],
      z = T[e + 2],
      s = T[e + 4];
    const r = rnd(i, 7),
      k =
        T[e + 3] === 0
          ? r < 0.3
            ? 'poplar'
            : r < 0.9
              ? 'poplar_clump'
              : 'poplar_young'
          : T[e + 3] === 1
            ? r < 0.82
              ? 'willow'
              : 'thicket'
            : T[e + 3] === 3
              ? 'thicket'
              : 'apricot';
    V[i] = pick[k][Math.floor(rnd(i, 11) * 2.999)];
    o.position.set(x, y - 0.06, z);
    o.rotation.set((rnd(i, 1) - 0.5) * 0.05, T[e + 5], (rnd(i, 2) - 0.5) * 0.05);
    const f = s * (0.9 + rnd(i, 3) * 0.2);
    const wide = T[e + 3] === 0 ? 1.06 + 0.2 * (Math.max(Math.abs(x), Math.abs(z)) < plots.half ? plots.at(x, z).wood / 255 : 0.6) : 1;
    /* crowns that touch */ o.scale.set(f * wide, f * (0.86 + rnd(i, 4) * 0.28), f * wide);
    /* the map only says fruit tree: a third stays apricot, a third becomes a low broad apple, a third a full dark mulberry */ const fr =
      T[e + 3] === 2 ? Math.floor(rnd(i, 12) * 2.999) : 0;
    if (T[e + 3] === MULBERRY) o.scale.multiply(new THREE.Vector3(1.15, 1, 1.15));
    if (fr === 1) o.scale.multiply(new THREE.Vector3(1.05, 0.78, 1.05));
    else if (fr === 2) o.scale.multiply(new THREE.Vector3(1.1, 1.18, 1.1));
    o.updateMatrix();
    o.matrix.toArray(M, i * 16);
    const v = 0.82 + rnd(i, 5) * 0.34,
      warm = Math.pow(rnd(i, 6), 4);
    c.setRGB(v * (0.97 + 0.55 * warm), v * (1 + 0.28 * warm), v * (0.95 - 0.1 * warm));
    if (T[e + 3] === 3 && atLakes(z)) c.multiply(willow); /* the willows on the dams are yellow-green */
    if (fr === 1) c.multiply(new THREE.Color(0.9, 1.04, 0.95));
    else if (fr === 2) c.multiply(new THREE.Color(0.66, 0.84, 0.62));
    if (T[e + 3] === MULBERRY) c.setRGB(0.7 * v, v, 0.66 * v); /* NO_BLOSSOM reads it off the green */
    c.toArray(C, i * 3);
    const key = cellOf(Math.floor(x / CELL), Math.floor(z / CELL)),
      have = cells.get(key);
    if (have) have.push(i);
    else cells.set(key, [i]);
    lists[where[V[i]].atlas].push(i);
  }
  const gr = groupTrees(T),
    solo = new Set<number>(gr.single);
  // Trees that belong to a row or grove hand over to it past D.group; the others keep their own card to the horizon.
  // Low growth in the town: from LOW on it is two points high and stands behind the crowns.
  const LOW = 1100,
    low = (i: number) => T[i * 6 + 3] === 3 && Math.max(Math.abs(T[i * 6]), Math.abs(T[i * 6 + 2])) < g.world.half;
  const rows = (n: number, get: (i: number) => FarTree, a: number, fd: THREE.Vector4) => {
    const at = pack.atlases[a],
      far = farRows(g, n, get);
    const mat = (cut?: THREE.Texture) => cardMaterial(at.table, at.col, at.nrm, books[a], shared, fd, coverage, far.rows, cut).material,
      mt8 = mat(at.cut);
    g.engine.adoptMaterial(mt8);
    root.add(far.mesh(mat(), 'far_' + at.table.name, mt8));
  };
  for (const [l, a, to] of [
    [lists[0].filter((i) => !solo.has(i)), 0, D.group],
    [lists[0].filter((i) => solo.has(i)), 0, SEEN],
    [lists[1], 1, SEEN],
  ] as [number[], number, number][])
    rows(
      l.length,
      (k) => {
        const i = l[k],
          e = i * 16,
          kind = where[V[i]].index,
          t = pack.atlases[a].table.trees[kind];
        return {
          m: M,
          at: e,
          dye: C,
          dyeAt: i * 3,
          kind,
          r: t.radius * Math.max(M[e], Math.hypot(M[e], M[e + 2])) * 1.4 + 1,
          h: t.height * M[e + 5] * 1.15 + 1,
          from: 0,
          to: a && low(i) ? LOW : to,
        };
      },
      a,
      to === D.group ? fade.card : fade.lone,
    );
  for (const a of [0, 1]) {
    const at = pack.atlases[a],
      geo = cardGeometry(),
      cap = Math.min(4000, Math.max(1, lists[a].length)),
      kind = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    geo.setAttribute('aKind', kind);
    const mt = cardMaterial(at.table, at.col, at.nrm, books[a], shared, F(-2, -1, 1e8, 1e9), coverage),
      mt8 = cardMaterial(at.table, at.col, at.nrm, books[a], shared, F(-2, -1, 1e8, 1e9), coverage, undefined, at.cut),
      s = shadowOnly(inst(geo, mt, cap)),
      geo8 = cutGeometry();
    geo8.setAttribute('aKind', kind);
    form('farshadow', (on) => {
      s.mesh.geometry = on ? geo8 : geo;
      s.mesh.customDepthMaterial = on ? mt8.depth : mt.depth;
    });
    farCast.push({ s, kind, atlas: a });
  }
  rows(
    gr.groups.length,
    (i) => {
      const e = gr.groups[i],
        kind = (e.type === 'poplar_row' ? 0 : 3) + e.dense,
        t = pack.atlases[2].table.trees[kind],
        v = 0.9 + rnd(i, 5) * 0.2;
      o.position.set(e.x, e.y - 0.1, e.z);
      o.rotation.set(0, e.yaw + (rnd(i, 9) < 0.5 ? Math.PI : 0), 0);
      o.scale.set(e.sx, e.sy, e.type === 'poplar_row' ? 1 : e.sx);
      o.updateMatrix();
      return {
        m: o.matrix.toArray(),
        at: 0,
        dye: [v, v, v * 0.95],
        dyeAt: 0,
        kind,
        r: t.radius * Math.max(1, e.sx) * 1.4 + 1,
        h: t.height * e.sy * 1.15 + 1,
        from: D.group * 0.96,
        to: SEEN,
      };
    },
    2,
    F(D.group * 0.96, D.group, 1e6, 2e6),
  );
  /* Bare trees: nothing of them is made before the first leaves turn. Then the twigs grow beside the game, the pictures are painted a few on every frame, and only when all is there the leaves fall. Under the loading screen or a black one it goes as fast as it can. */
  let atlases: BareAtlas[] | null = null,
    begun = false,
    loading = false;
  const L = g.sky.leaves,
    waiting: (() => void)[] = [],
    breath = () =>
      new Promise<void>((r) => {
        if (loading) setTimeout(r, 0);
        else waiting.push(r);
      });
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  none.needsUpdate = true;
  for (const b of books) b.value = none;
  const grow = async () => {
    begun = true;
    const sit: Record<string, Sitter> = {};
    for (const [i, nm_] of names.entries()) {
      const bark = pack.geo[nm_ + '_near'],
        twig = await twigs(bark, /apricot|willow|thicket/.test(nm_));
      await breath();
      sit[nm_] = { bark, twig };
      for (const [s, geo, fd] of [
        [slots[i].near, twig, fade.near],
        [slots[i].mid, thinner(twig), fade.mid],
      ] as const) {
        const m = new THREE.InstancedMesh(geo, twigMat(fd), 1);
        m.instanceMatrix = s.mesh.instanceMatrix;
        m.frustumCulled = false;
        m.receiveShadow = true;
        m.count = s.n;
        m.name = 'twigs';
        m.visible = false;
        root.add(m);
        s.twig = m;
      }
    }
    const I = new THREE.Matrix4(),
      pop = ['poplar_a', 'poplar_b', 'poplar_c', 'poplar_clump_a', 'poplar_clump_c'];
    atlases = pack.atlases.map((a, k) => {
      const who =
        k < 2
          ? a.table.trees.map((_, t) => {
              const q = names.find((_n, i) => where[i].atlas === k && where[i].index === t);
              return q ? [{ s: sit[q], m: I }] : [];
            })
          : a.table.trees.map((_, t) =>
              Array.from({ length: t < 3 ? [6, 9, 13][t] : [10, 17, 26][t - 3] }, (_e, j, N = t < 3 ? [6, 9, 13][t] : [10, 17, 26][t - 3]) => {
                const r = Math.sqrt((j + 0.5) / N) * 11.5;
                o.position.set(
                  t < 3 ? -11.8 + (23.6 * (j + 0.5)) / N + rnd(j, t) - 0.5 : Math.cos(j * 2.4) * r,
                  0,
                  t < 3 ? (rnd(t, j) - 0.5) * 1.6 : Math.sin(j * 2.4) * r,
                );
                o.rotation.set(0, rnd(j, 5) * 6.28, 0);
                o.scale.setScalar(0.9 + 0.15 * rnd(j, 6));
                o.updateMatrix();
                return { s: sit[pop[Math.floor(rnd(j, t + 3) * 4.99)]], m: o.matrix.clone() };
              }),
            );
      return new BareAtlas(g.engine.renderer, a.table, a.size, pack.src.map!, who, EL, AZ, { low: 0.75, medium: 1.5, high: 1.5, ultra: 2 }[g.engine.level]);
    });
  };
  const twigMats = new Map<THREE.Vector4, THREE.Material>(),
    twigMat = (f: THREE.Vector4) => {
      let m = twigMats.get(f);
      if (!m) twigMats.set(f, (m = twigMaterial(shared, f, WIND, SEASON, IGN)));
      return m;
    };
  /** All pictures at once, in slices, while nobody sees it. */
  const hurry = async () => {
    loading = true;
    if (!begun) await grow();
    while (!L.ready) {
      paintSome(8, 1e12);
      await breath();
    }
    L.cap = 1;
    loading = false;
  };
  const paintSome = (n: number, work: number) => {
    const a = atlases?.find((q) => !q.done);
    if (a) a.draw(n, work);
    else if (atlases) {
      atlases.forEach((q, i) => (books[i].value = q.rt.texture));
      L.ready = true;
    }
  };
  const leaves = (dt: number) => {
    for (const f of waiting.splice(0)) f();
    if (loading) return;
    if (g.sky.look.bare > 0 && !L.ready) {
      if (!begun) void grow();
      else if (atlases) paintSome(L.rush ? 40 : g.engine.tight ? 3 : 6, L.rush ? 1.2e7 : 7e5);
    }
    if (L.ready && L.cap < 1) L.cap = L.rush ? 1 : Math.min(1, L.cap + dt / 3);
    if (L.ready) L.rush = false;
    const b = Math.min(L.cap, g.sky.look.bare);
    if (b > 0.01 !== bareNow > 0.01) last.set(1e9, 0, 0);
    bareNow = b;
  };
  g.scene.add(root);
  g.engine.adopt(root);
  let lv = g.engine.level,
    t0 = 0,
    first = true;
  return {
    update: () => {
      if (lv !== g.engine.level) {
        lv = g.engine.level;
        D.near = 30 * SIZE[lv];
        D.mid = 85 * SIZE[lv];
        lastFar.set(1e9, 0, 0);
        last.set(1e9, 0, 0);
      }
      shared.uEye.value.copy(g.camera.position);
      leaves(Math.min(0.1, g.engine.uniforms.gTime.value - t0));
      t0 = g.engine.uniforms.gTime.value;
      /* after a cut everything has to stand there in the very first picture */ if (first || g.camera.position.distanceTo(last) > CUT) {
        place();
        placeFar();
        first = false;
      } else if (!placeFar()) place();
      glide(false);
    },
    /** Under the loading screen: the shaders of bare trees, and the trees themselves if it is the time of the year. */
    async warm() {
      BareAtlas.warm(g.engine.renderer);
      if (g.sky.soon().bare > 0.01) await hurry();
      return [fade.near, fade.mid].map((f) => {
        const m = new THREE.InstancedMesh(speck(), twigMat(f), 1);
        m.receiveShadow = true;
        return m;
      });
    },
  };
}
