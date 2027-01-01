import * as THREE from 'three';
import { shadePass } from './shade';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import {
  RenderPass,
  EffectPass,
  ShaderPass,
  SMAAEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
  Effect,
  Pass,
  BlendFunction,
  SMAAPreset,
} from 'postprocessing';
import { PROBE_GLSL } from './post/probes';
import { next } from './next';
import { Focus } from './post/focus';
import { Chain } from './post/chain';
import { Glow } from './post/glow';
import { Beams } from './post/beams';
import { ContactShade } from './post/shade';
import { Upscale } from './post/upscale';
import { Chip } from './chip';
import type { Settings } from './types';
import { View } from './view';
import { Gate } from './gate';
import { place } from './place';
import { noisePicture } from './noise';
import { WEAR, WEAR_PARS } from './wear';
const C = THREE.ShaderChunk as unknown as Record<string, string>;
/* Every number a corner hands on to the dots takes room in the graphics chip for each corner of each picture: what a dot can work out itself is not handed on. Lit materials know the way to the eye already. */ const LIT =
  'defined(STANDARD) || defined(LAMBERT) || defined(PHONG) || defined(TOON)';
C.fog_pars_vertex = `#if defined(USE_FOG) && !(${LIT})\n varying vec3 vFogView;\n#endif`;
C.fog_vertex = `#if defined(USE_FOG) && !(${LIT})\n vFogView = mvPosition.xyz;\n#endif`;
C.fog_pars_fragment =
  `#if ${LIT}\n #define vFogView (-vViewPosition)\n#elif defined(USE_FOG)\n varying vec3 vFogView;\n#endif\n` +
  '#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogDensity; uniform vec3 gFogSun; uniform vec3 gSunDir; uniform float gAir; uniform vec3 gMist;\n#endif';
C.fog_fragment = /* glsl */ `#ifdef USE_FOG
 { vec3 fv = (vec4(vFogView, 0.0) * viewMatrix).xyz; float fd = length(fv); vec3 fdir = fv / max(fd, 1e-3); float clearK = 1.0 - smoothstep(1e-4, 2.5e-4, fogDensity); const float hk = 1.0 / 420.0; float fy = fv.y * hk; float hf = exp(-max(cameraPosition.y, 0.0) * hk) * (abs(fy) < 1e-3 ? 1.0 : (1.0 - exp(-fy)) / fy);
   /* two airs: dust that lies in the valley and takes every colour nearly alike, and the clear air above it, which takes blue first and lets the red of the rock through */
   vec3 fa = fogDensity * (fd - gAir * max(fd - 4e3, 0.0) * clearK) * hf * mix(vec3(0.62, 0.7, 0.78), vec3(1.1), 1.0 - clearK) + vec3(3.0e-6, 7.2e-6, 17.0e-6) * fd * clearK;
   /* mist of the morning: a thin lake of it over the lowest ground, in slow wisps */
   if (gMist.z > 1e-5) { float ca = cameraPosition.y - gMist.x, ea = ca + fv.y, dm = fv.y * gMist.y; vec2 mp = cameraPosition.xz + fv.xz; float ml = exp(-max(min(ca, ea), 0.0) * gMist.y) * (abs(dm) < 1e-3 ? 1.0 : (1.0 - exp(-abs(dm))) / abs(dm)); fa += gMist.z * min(fd, 1800.0) * ml * (0.62 + 0.38 * sin(mp.x * 0.013 + 1.8 * sin(mp.y * 0.0083 + 0.4)) * sin(mp.y * 0.017)); }
   vec3 ff = 1.0 - exp(-fa); float mu = max(dot(fdir, gSunDir), 0.0); vec3 fc = fogColor + gFogSun * (0.35 * mu * mu + 0.65 * pow(mu, 10.0)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, ff); }
#endif`;
/** Shared light code: cloud shadows, light thrown back by sunlit ground, and a fixed 5-tap shadow filter that has no grain. Lit materials get it through the CSM chunk. */
function patchLight() {
  const cut = (k: string, a: string, b: string) => {
    if (!C[k].includes(a)) console.error('light patch missed', k, a.slice(0, 40));
    C[k] = C[k].replaceAll(a, b);
  };
  cut(
    'lights_pars_begin',
    'uniform vec2 CSM_cascades[CSM_CASCADES];',
    'uniform vec2 CSM_cascades[CSM_CASCADES]; uniform sampler2D tCloudSh, tGroundH; uniform vec4 gCloudSun; uniform vec3 gBounce; uniform vec2 gGround; uniform mat4 gShadowAt[3]; uniform float uGWet, uGRain, gEnvFix, gSkyK, uGTime; uniform vec4 uGSnow, uGGone[4]; uniform float uGNear;\n#if defined(BEAST) || defined(FRINGE)\n uniform mat4 modelMatrix;\n#endif\n#ifdef TRACKS\n uniform vec4 uGDrift; uniform sampler2D tTrack; uniform vec4 uGTrack;\n#endif\nvec4 gSnowK = vec4(0.0, 0.0, 0.0, 1.0); /* a material may give its true normal here, and how much snow it keeps */\n' + WEAR_PARS + '\nfloat uGHs(vec2 p){ p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }\nfloat uGVn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(uGHs(i), uGHs(i + vec2(1.0, 0.0)), f.x), mix(uGHs(i + vec2(0.0, 1.0)), uGHs(i + 1.0), f.x), f.y); }\n#ifdef PERSON\n uniform mat4 modelMatrix; uniform vec4 gRoomA, gRoomB;\n#endif\n' +
      PROBE_GLSL,
  );
  // Pictures of one thing lie the same way on it: one place for all instead of one for each. adoptMaterial() marks the materials where that is not so.
  for (const k of ['Normal', 'Metalness', 'Roughness']) {
    const v = `v${k}MapUv`,
      own = `varying vec2 ${v};`,
      one = `#if defined(USE_MAP) && !defined(OWN_UV)\n #define ${v} vMapUv\n#else\n ${own}\n#endif`;
    cut('uv_pars_vertex', own, one);
    cut('uv_pars_fragment', own, one);
    const set = `${v} = ( ${k.toLowerCase()}MapTransform * vec3( ${k.toUpperCase()}MAP_UV, 1 ) ).xy;`;
    cut('uv_vertex', set, `#ifndef ${v}\n ${set}\n#endif`);
  }
  // Where a dot lies in the three shadow maps is worked out from its place, not handed on from the corners: twelve numbers less for each. SHADOW_SHIFT: a material may ask for the shadow of a spot beside it, in metres of the world.
  cut('shadowmap_pars_vertex', 'uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];', '');
  cut('shadowmap_pars_vertex', 'varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];', '');
  cut('shadowmap_vertex', 'shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );', '');
  cut('shadowmap_vertex', 'vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;', '');
  cut(
    'shadowmap_pars_fragment',
    'varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];',
    'vec3 gSp, gSn;\n#ifndef USE_CSM\n uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];\n #define gShadowAt directionalShadowMatrix\n#endif\n#define SHADOW_AT(i) (gShadowAt[i] * vec4(gSp + gSn * directionalLightShadows[i].shadowNormalBias, 1.0))',
  );
  cut('lights_fragment_begin', 'vDirectionalShadowCoord[ i ]', 'SHADOW_AT( UNROLLED_LOOP_INDEX )');
  cut(
    'lights_fragment_begin',
    'IncidentLight directLight;',
    `IncidentLight directLight; float gCS = 1.0;
#if defined(USE_CSM) && !defined(LAKE) && (defined(PERSON) || defined(FRINGE) || defined(BEAST) || defined(PLANT))
 { /* what comes between the lens and the hero dissolves, a person as a whole (actors/view_clear.ts) */
  float nK = 0.0;
  #ifndef PLANT
   #ifdef BEAST
    float nB = 1.0;
   #else
    float nB = 0.0;
   #endif
   for (int i = 0; i < 4; i++) { vec2 nO = modelMatrix[3].xz - uGGone[i].xy; if (uGGone[i].z == nB && dot(nO, nO) < 0.06) nK = max(nK, uGGone[i].w); }
  #endif
  #if defined(BEAST) || defined(PLANT)
   #ifdef PLANT
    float nW = max(uGNear, 0.0);
   #else
    float nW = abs(uGNear);
   #endif
   if (nW > 0.0) nK = max(nK, 1.0 - smoothstep(nW * 0.55, nW, vViewPosition.z));
  #endif
  if (nK > 0.0 && 1.0 - nK <= fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
 }
#endif
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 gSp = cameraPosition + (vec4(geometryPosition, 0.0) * viewMatrix).xyz;
 #ifdef SHADOW_SHIFT
 gSp += SHADOW_SHIFT;
 #endif
 #ifdef FLAT_SHADED
 gSn = normalize((vec4(cross(dFdx(vViewPosition), dFdy(vViewPosition)), 0.0) * viewMatrix).xyz);
 #else
 gSn = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz);
 #endif
 #ifdef SEWN
 if (!gl_FrontFacing) gSn = -gSn; /* the inside of a fold does not shade itself */
 #endif
#endif
#ifdef USE_CSM
 vec3 gWp = cameraPosition + (vec4(geometryPosition, 0.0) * viewMatrix).xyz; vec3 gWn = (vec4(geometryNormal, 0.0) * viewMatrix).xyz; gCS = texture2D(tCloudSh, (gWp.xz - gCloudSun.xy * gWp.y - gCloudSun.zw) / 20000.0 + 0.5).r;
 #ifdef SUN_CUT
 gCS *= gSun; // the material knows where no sun can come
 #endif
 #ifdef NO_PROBE
 float gF = 1.0;
 #else
 float gF = uGOpen(gWp, gWn);
 #endif
 ${WEAR}
 #ifdef STANDARD
 if (uGWet > 0.01) { /* rain: bare stuff soaks and darkens, flat ground holds puddles in its hollows; under a roof it stays dry */
   vec3 gFl = normalize((vec4(cross(dFdx(vViewPosition), dFdy(vViewPosition)), 0.0) * viewMatrix).xyz); if (gFl.y < 0.0) gFl = -gFl; float wIn = uGOpen(gWp + vec3(0.0, 0.6, 0.0), vec3(0.0)); float wA = uGWet * smoothstep(0.22, 0.5, wIn) * mix(0.3, 1.0, smoothstep(-0.1, 0.7, gWn.y)); float dryN = uGVn(gWp.xz * 0.45 + 3.0) * 0.5 + uGVn(gWp.xz * 1.9) * 0.32 + uGVn(gWp.xz * 7.0) * 0.18; wA *= mix(smoothstep(-0.12, 0.12, uGWet * 1.25 - dryN), 1.0, smoothstep(0.75, 1.0, uGWet)); /* it dries in islands */ float soak = smoothstep(0.35, 0.85, material.roughness) * (1.0 - material.metalness);
   float hG = abs(gWp.y - texture2D(tGroundH, gWp.xz / max(gGround.x, 1.0) + 0.5).r); vec2 pq = gWp.xz * 0.31; vec2 pi = floor(pq), pf = fract(pq); pf = pf * pf * (3.0 - 2.0 * pf); vec4 ph = fract(sin(vec4(dot(pi, vec2(127.1, 311.7)), dot(pi + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(pi + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(pi + 1.0, vec2(127.1, 311.7)))) * 43758.5453); float pn = mix(mix(ph.x, ph.y, pf.x), mix(ph.z, ph.w, pf.x), pf.y);
   float pud = smoothstep(0.6, 0.68, pn - (1.0 - uGWet) * 0.5 + 0.035 * sin(gWp.x * 2.3 + sin(gWp.z * 3.1)) + 0.02 * sin(gWp.z * 7.7 + gWp.x * 5.0)) * smoothstep(0.982, 0.995, gFl.y) * smoothstep(0.22, 0.5, wIn) * smoothstep(0.5, 0.2, hG) * smoothstep(90.0, 45.0, vViewPosition.z) * step(0.5, soak + 0.2);
   vec3 dk = mix(vec3(1.0), mix(vec3(0.72), mix(vec3(0.42), vec3(0.155, 0.135, 0.115), smoothstep(0.05, 0.2, dot(material.diffuseColor, vec3(0.3, 0.59, 0.11)))), soak), wA) * mix(1.0, 0.4, pud); /* wet earth is dark and deep in colour */ material.diffuseColor *= dk; material.diffuseContribution *= dk; material.roughness = mix(mix(material.roughness, mix(0.2, 0.5, dryN), wA * 0.85 * smoothstep(0.2, 0.8, gWn.y)), 0.05, pud); material.specularColor = mix(mix(material.specularColor, max(material.specularColor, vec3(0.036)), wA), vec3(0.04), pud); material.specularF90 = mix(material.specularF90, 1.0, pud);
   if (pud > 0.0) { vec3 pN = vec3(0.0, 1.0, 0.0); if (uGRain > 0.02) { vec2 rp = gWp.xz * 5.0; float rt = uGTime * 1.7; vec2 rc = floor(rp), rf = fract(rp) - 0.5; float rh = fract(sin(dot(rc, vec2(12.9, 78.2))) * 43758.5), ra = fract(rt + rh), rl = length(rf); pN.xz += rf / max(rl, 0.05) * sin((rl - ra * 0.6) * 38.0) * exp(-abs(rl - ra * 0.6) * 12.0) * (1.0 - ra) * 0.16 * uGRain * smoothstep(22.0, 8.0, vViewPosition.z); } geometryNormal = normalize(mix(geometryNormal, normalize((viewMatrix * vec4(pN, 0.0)).xyz), pud)); gWn = mix(gWn, vec3(0.0, 1.0, 0.0), pud); }
 }
 #endif
 #if defined(STANDARD) && defined(TRACKS)
 if (uGDrift.w > 0.02 && vViewPosition.z < 90.0) { /* dust runs over the ground in thin streams on windy days */ vec2 dd = uGDrift.xy; float da = dot(gWp.xz, dd) - uGDrift.z, dc = dot(gWp.xz, vec2(-dd.y, dd.x)); dc += (uGVn(vec2(da * 0.11, dc * 0.2)) - 0.5) * 2.6; float ds = smoothstep(0.5, 0.86, uGVn(vec2(da * 0.16, dc * 1.7)) * 0.62 + uGVn(vec2(da * 0.55 + 9.0, dc * 4.5)) * 0.38) * smoothstep(0.35, 0.7, uGVn(gWp.xz * 0.045 - dd * uGDrift.z * 0.02)); ds *= uGDrift.w * (1.0 - smoothstep(50.0, 90.0, vViewPosition.z)) * smoothstep(0.8, 0.96, gWn.y) * (1.0 - uGWet); material.diffuseColor = mix(material.diffuseColor, vec3(0.44, 0.355, 0.255), ds * 0.6); material.diffuseContribution = mix(material.diffuseContribution, vec3(0.44, 0.355, 0.255), ds * 0.6); }
 #endif
 #if defined(STANDARD) && defined(SNOW)
 if (gSnowK.w > 0.0 && (uGSnow.x > 0.004 || gWp.y > uGSnow.y)) { /* snow: lies on what faces up, thin and patchy at first, gone early on sunny slopes, never under a roof or on a wall */
   vec3 sN = dot(gSnowK.xyz, gSnowK.xyz) > 0.5 ? gSnowK.xyz : (vec4(nonPerturbedNormal, 0.0) * viewMatrix).xyz; float sA = max(uGSnow.x, 0.96 * smoothstep(uGSnow.y, uGSnow.y + 420.0, gWp.y)); vec2 sq = gWp.xz; float sd = vViewPosition.z;
   float sn = uGVn(sq * 0.031) * 0.36 + uGVn(sq * 0.19 + 7.0) * 0.34 + (sd < 260.0 ? uGVn(sq * 1.3 + 3.0) * 0.2 + uGVn(sq * 6.1) * 0.1 : 0.15);
   float sv = sA * 1.36 - sn * 0.86 - 1.6 * (1.0 - smoothstep(0.42, 0.88, sN.y)) - uGSnow.w * 1.1 * max(sN.z, 0.0) - (1.0 - gSnowK.w) * 1.3; float pr = 0.0; vec2 pg = vec2(0.0);
   #ifdef TRACKS
   if (uGTrack.w > 0.5 && sd < 60.0) { /* trodden and driven snow: pressed down, darker, worn through where it is thin */ vec2 to = abs(gWp.xz - uGTrack.xy); float te = (1.0 - smoothstep(27.0, 30.5, max(to.x, to.y))) * (1.0 - smoothstep(35.0, 60.0, sd)); if (te > 0.0) { float tl = max(0.0, log2(sd * 0.022)); vec2 tu = sq * uGTrack.z, e = vec2(exp2(tl) / 1024.0, 0.0); pr = textureLod(tTrack, tu, tl).r * te; pg = vec2(textureLod(tTrack, tu + e.xy, tl).r - textureLod(tTrack, tu - e.xy, tl).r, textureLod(tTrack, tu + e.yx, tl).r - textureLod(tTrack, tu - e.yx, tl).r) * te; } }
   #endif
   float slush = 0.0;
   #ifdef TRACKS
   slush = step(gSnowK.w, 0.985) * mix(0.45, 1.0, smoothstep(0.05, 0.35, 1.0 - gSnowK.w)) * (1.0 - smoothstep(60.0, 140.0, sd)); if (slush > 0.0) sv += ((uGVn(sq * 9.0) - 0.5) * 0.34 + (uGVn(sq * 27.0) - 0.5) * 0.2) * slush; /* by the wheel paths it is broken and dirty */
   #endif
   sv -= pr * 0.42; float ss = smoothstep(-0.02, 0.15, sv);
   if (ss > 0.0) { ss *= smoothstep(0.14, 0.42, uGOpen(gWp + vec3(0.0, 0.6, 0.0), vec3(0.0))); float sf = 1.0 - smoothstep(18.0, 60.0, sd); vec3 sw = normalize(sN + sf * 0.085 * vec3(sin(sq.x * 1.9 + 2.0 * sin(sq.y * 0.7)), 0.0, sin(sq.y * 2.3 + 1.7 * sin(sq.x * 0.9))) + vec3(pg.x, 0.0, pg.y) * 0.8); geometryNormal = normalize(mix(geometryNormal, (viewMatrix * vec4(sw, 0.0)).xyz, ss * mix(0.55, 0.92, smoothstep(0.1, 0.5, sv)))); gWn = (vec4(geometryNormal, 0.0) * viewMatrix).xyz;
     vec3 sc = vec3(0.78, 0.87, 0.985) * (0.93 + 0.14 * sn) * mix(0.86, 1.0, smoothstep(0.0, 0.4, sv)) * (1.0 - 0.17 * pr); sc *= mix(vec3(1.0), mix(vec3(0.44, 0.40, 0.36), vec3(0.86, 0.84, 0.81), smoothstep(0.0, 0.5, sv)), slush); material.diffuseColor = mix(material.diffuseColor, sc, ss); material.diffuseContribution = mix(material.diffuseContribution, sc, ss); float gl = sf * step(0.9965, uGHs(floor(sq * 70.0) + floor(cameraPosition.xz * 6.0) * 0.37)); /* here and there a crystal catches the light */ material.roughness = mix(material.roughness, mix(0.72, 0.22, gl), ss); material.specularColor = mix(material.specularColor, vec3(0.028 + 0.3 * gl), ss); material.specularF90 = mix(material.specularF90, 0.5, ss); }
 }
 #endif
#endif`,
  );
  cut(
    'lights_fragment_begin',
    'getDirectionalLightInfo( directionalLight, directLight );',
    'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= gCS;',
  );
  // The ground reads so many pictures of its own that the reflection table would be one too many for chips that allow 16 (tools/qa/textures.mjs counts them): there it is worked out instead.
  cut(
    'lights_physical_pars_fragment',
    'uniform sampler2D dfgLUT;',
    `#ifdef TRACKS
vec2 gDfg(vec2 p) { vec4 r = p.x * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a = min(r.x * r.x, exp2(-9.28 * p.y)) * r.x + r.y; return vec2(-1.04, 1.04) * a + r.zw; }
#else
uniform sampler2D dfgLUT;
#define gDfg(p) texture2D(dfgLUT, p).rg
#endif`,
  );
  cut('lights_physical_pars_fragment', 'texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg', 'gDfg(vec2(roughness, dotNV))');
  cut('lights_fragment_begin', 'texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg', 'gDfg(vec2(material.roughness, dotNVms))');
  // lamps that are off or out of reach, and the sun in full shadow, add nothing: skip their work. A test before the lamp's own sum costs more than the sum
  cut('lights_fragment_begin', 'RE_Direct( directLight,', 'if (directLight.color != vec3(0.0)) RE_Direct( directLight,');
  cut('lights_fragment_begin', 'getPointLightInfo( pointLight, geometryPosition, directLight );', 'lampInfo( pointLight, geometryPosition, directLight );');
  cut(
    'lights_pars_begin',
    'void getPointLightInfo(',
    `void lampInfo(const in PointLight l, const in vec3 at, out IncidentLight light) { vec3 v = l.position - at; float d = dot(v, v), q = l.distance > 0.0 ? d / (l.distance * l.distance) : 0.0, w = saturate(1.0 - q * q); light.direction = v * inversesqrt(d); light.color = l.color * (w * w / max(pow(d, 0.5 * l.decay), 0.01)); light.visible = true; }
  void getPointLightInfo(`,
  );
  C.lights_fragment_begin += /* glsl */ `
#if defined(USE_CSM) && defined(USE_SHADOWMAP) && defined(RE_IndirectDiffuse) && NUM_DIR_LIGHT_SHADOWS > 2 && defined(BOUNCE)
 if (receiveShadow && gGround.x > 0.0 && vViewPosition.z < 150.0) {
   #ifdef PERSON
   // Four spots round the person, the same for the whole body and weighed by the side a pixel faces: skin and cloth are too bumpy for a test of their own.
   vec3 gL = vec3(0.0), pO = modelMatrix[3].xyz + vec3(0.0, 0.7, 0.0) - gWp; vec4 pw = 0.25 + 0.25 * vec4(gWn.x, -gWn.x, gWn.z, -gWn.z); float upf = max(gWn.y, 0.0), ld = vViewPosition.z / (shadowFar - cameraNear), s1, s2;
   #define TAP(i) { vec3 c0 = SHADOW_AT(i).xyz + mat3(gShadowAt[i]) * pO; c0.z -= 0.0002; vec3 ax = gShadowAt[i][0].xyz * 1.6, az = gShadowAt[i][2].xyz * 1.6; s1 = s2 = dot(pw, vec4(texture(directionalShadowMap[i], c0 + ax), texture(directionalShadowMap[i], c0 - ax), texture(directionalShadowMap[i], c0 + az), texture(directionalShadowMap[i], c0 - az))); }
   #else
   // two spots in the open beside this surface: if sun passes there, it lands on ground nearby
   vec3 gL = normalize(vec3(gCloudSun.x, 1.0, gCloudSun.y)); vec2 lh = normalize(gL.xz + 1e-4); float dn = max(-gWn.y, 0.0), upf = max(gWn.y, 0.0); vec3 o1 = gWn * 1.3 * (1.0 - upf) - vec3(lh.x, 0.0, lh.y) * (0.6 + 1.8 * max(upf, dn)), o2 = gWn * 2.6 * (1.0 - upf) + vec3(lh.x, 0.0, lh.y) * 2.6 * dn - vec3(lh.x, 0.0, lh.y) * 6.0 * upf; o1.y += 0.5 * upf; o2.y += 0.5 * upf; float ld = vViewPosition.z / (shadowFar - cameraNear); float s1, s2;
   #define TAP(i) { vec3 c0 = SHADOW_AT(i).xyz; c0.z -= 0.0002; s1 = texture(directionalShadowMap[i], c0 + mat3(gShadowAt[i]) * o1); s2 = texture(directionalShadowMap[i], c0 + mat3(gShadowAt[i]) * o2); }
   #endif
   if (ld < CSM_cascades[0].y) TAP(0) else if (ld < CSM_cascades[1].y) TAP(1) else TAP(2)
   vec2 gu = (gWp.xz + gWn.xz * 1.2) / gGround.x + 0.5; float hg = max(gWp.y - texture2D(tGroundH, gu).r, 0.0); float see = mix(0.5 - 0.5 * gWn.y, 0.44, upf); float near = mix(0.3, 1.0, exp(-hg * 0.36));
   irradiance += gBounce * gCS * see * near * mix(0.45 * s1 + 0.55 * s2, 1.0, 0.45 * upf) * (0.3 + 0.7 * gF) * (1.0 - smoothstep(100.0, 150.0, vViewPosition.z));
 }
 if (gGround.x > 0.0) irradiance += gBounce * gCS * (0.5 - 0.5 * gWn.y) * 0.5 * smoothstep(100.0, 150.0, vViewPosition.z); // far away: open ground is assumed sunlit
#endif
#if defined(USE_CSM) && defined(PLANT) && defined(RE_IndirectDiffuse)
 irradiance += gBounce * gCS * (0.5 - 0.5 * gWn.y) * 0.4;
#endif
`;
  // sky light by how open the spot is; what is left deep inside has bounced off mud and is warm
  C.lights_fragment_maps += /* glsl */ `
#ifdef USE_CSM
 { vec3 gDim = mix(vec3(0.085, 0.064, 0.046), vec3(1.0), gF * (0.55 + 0.45 * gF)) * mix(1.0, gEnvFix, step(gF, 0.999)) * gSkyK;
 #ifdef RE_IndirectDiffuse
  iblIrradiance *= gDim;
  #ifdef PERSON
  /* somebody in a room: the light has been thrown about by clay walls and carpets, it is warm and comes from all sides */
  { vec3 rp = modelMatrix[3].xyz - gRoomA.xyz; vec2 rl = abs(vec2(rp.x * gRoomB.x + rp.z * gRoomB.y, rp.z * gRoomB.x - rp.x * gRoomB.y)); if (rl.x < gRoomB.z && rl.y < gRoomB.w && abs(rp.y - 0.8) < 1.6) iblIrradiance = iblIrradiance * vec3(0.92, 0.82, 0.66) + gBounce * gRoomA.w; }
  #endif
 #endif
 #ifdef RE_IndirectSpecular
  radiance *= gDim;
 #endif
 }
#endif
`;
  const a = C.shadowmap_pars_fragment.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'),
    b = C.shadowmap_pars_fragment.indexOf(') * 0.2;', a);
  if (a < 0 || b < 0) console.error('shadow patch missed');
  else
    C.shadowmap_pars_fragment =
      C.shadowmap_pars_fragment.slice(0, a) +
      /* glsl */ `vec2 px = shadowRadius / shadowMapSize; shadow = 0.0;
    #define ST(x, y, w) shadow += w * texture(shadowMap, vec3(shadowCoord.xy + vec2(x, y) * px, shadowCoord.z));
    ST(-.4, -.75, .25) ST(.75, -.4, .25) ST(-.75, .4, .25) ST(.4, .75, .25)
    #ifdef SOFT_SHADOW
      if (shadowRadius > 1.45) { /* nearest map: what throws the shadow from more than 3 m away gets a wide edge, what stands on the ground a sharp one */
        #define SW(x, y) texture(shadowMap, vec3(shadowCoord.xy + vec2(x, y) * px, wz))
        float wz = shadowCoord.z - 0.002, c0 = SW(0., 0.); if (c0 < 0.5) wz = shadowCoord.z; /* already behind something far: a roof close by must keep it dark */
        /* c0 saw past what is nearer than 3 m: there it would let a thin line of sun into the shade */ float wd = (c0 < 0.5 ? shadow : c0) * .2 + (SW(1.1, 2.2) + SW(-2.2, 1.1) + SW(-1.1, -2.2) + SW(2.2, -1.1)) * .2; shadow = c0 < 0.5 ? wd : min(shadow, wd); }
    #endif` +
      C.shadowmap_pars_fragment.slice(b + 8);
}
class Grade extends Effect {
  constructor() {
    super(
      'Grade',
      /* glsl */ `uniform float sat, con, hurt, grain, desat, toe, dusk; uniform vec3 daze, side, lo, hi; float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time * 7.0) * 43758.5453); }
    void mainImage(const in vec4 i, const in vec2 uv, out vec4 o){ vec3 c = i.rgb; float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, sat * mix(.74, 1., smoothstep(.0, .12, l)) * (1.0 - desat)); c = pow(clamp(c, 0., 1.), vec3(.4545)); if (toe > 0.) c = pow(max(c, .0005), vec3(1. - .26 * toe * (1. - smoothstep(.03, .32, max(c.r, max(c.g, c.b)))))); c = mix(c, c * c * (3. - 2. * c), con); c = pow(c, vec3(2.2)); float gx = dusk * max(0., c.g - max(c.r * .8, c.b)); c.g -= gx; c += gx * .7; /* as bright as before */ c *= mix(lo, hi, smoothstep(.1,.75,l));
      float e = length(uv - .5) * 1.4; float hs = mix(1., clamp(.1 + 1.4 * dot((uv - .5) / max(length(uv - .5), .001), side.xy), 0., 1.3), side.z); c = mix(c, vec3(.45,.02,.0), min(1., hurt * hs) * smoothstep(.45,1.05,e));
      if (daze.x + daze.y > 0.) c = pow(mix(pow(max(c, 0.), vec3(.4545)), vec3(.024,.012,.008), mix(daze.x, daze.y, clamp((length((uv - vec2(.5,.48)) / vec2(.7071,.7354)) - daze.z) / (1. - daze.z), 0., 1.))), vec3(2.2));
      c += (rnd(uv) - .5) * grain * sqrt(max(dot(c, vec3(.2126,.7152,.0722)), 0.) + .0005); o = vec4(clamp(c, 0., 1.), i.a); }`,
      {
        blendFunction: BlendFunction.NORMAL,
        uniforms: new Map<string, THREE.Uniform>([
          ['sat', new THREE.Uniform(1.42)],
          ['con', new THREE.Uniform(0.74)],
          /* colour of the dark and of the bright parts, by season and hour (sky.ts) */ ['lo', new THREE.Uniform(new THREE.Vector3(0.99, 0.99, 1.015))],
          ['hi', new THREE.Uniform(new THREE.Vector3(1.035, 1, 0.955))],
          /* how much of the green the eye loses when the sun is gone */ ['dusk', new THREE.Uniform(0)],
          ['hurt', new THREE.Uniform(0)],
          ['grain', new THREE.Uniform(0.018)],
          ['desat', new THREE.Uniform(0)],
          /* 0..1 how far the dark parts of a night are opened, the bright ones stay */ ['toe', new THREE.Uniform(0)],
          ['daze', new THREE.Uniform(new THREE.Vector3())],
          /* where the last hit came from in the picture, and how much the red keeps to that side */ ['side', new THREE.Uniform(new THREE.Vector3())],
        ]),
      },
    );
  }
}
const white = (v: number) => {
  const t = new THREE.DataTexture(new Float32Array([v]), 1, 1, THREE.RedFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
};
/** px: pixels the world is drawn with, out: pixels of the canvas */ const Q = {
  low: { px: 0.9e6, out: 1.4e6, sm: 1024, far: 170, ao: 0, msaa: 0 },
  medium: { px: 1.4e6, out: 2.6e6, sm: 1536, far: 260, ao: 1, msaa: 0 },
  high: { px: 2.1e6, out: 5.2e6, sm: 2048, far: 380, ao: 1, msaa: 0 /* 2 costs 5 to 9 ms on a warm M4 for little more than SMAA gives */ },
  ultra: { px: 3.7e6, out: 8.3e6, sm: 3072, far: 520, ao: 2, msaa: 4 },
};
const aS = new THREE.Vector2(),
  aM = new THREE.Matrix4(),
  aI = new THREE.Matrix4(),
  aC = new THREE.Matrix4(),
  aO = new THREE.Vector3(),
  aU = new THREE.Vector3(0, 1, 0),
  aP = new THREE.Vector3(),
  aV = new THREE.Vector3(),
  aB = new THREE.Box3(),
  aF = { vertices: { near: [0, 1, 2, 3].map(() => new THREE.Vector3()), far: [0, 1, 2, 3].map(() => new THREE.Vector3()) } };
export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  /** as far as the corners of the far ground: a ridge at the limit would come and go while the view turns */ camera = new THREE.PerspectiveCamera(60, 1, 0.2, 60000);
  csm: CSM;
  composer!: Chain;
  grade = new Grade();
  bloom!: Glow;
  ao: any;
  /** Shared by every adopted material; declare the ones you need in your onBeforeCompile code. gSunDir and gFogSun are already declared when fog is on. */
  uniforms = {
    gTime: { value: 0 },
    gWind: { value: new THREE.Vector2(0.8, 0.35) },
    gSunDir: { value: new THREE.Vector3(0, 1, 0) },
    /** where the light comes from: the sun, at night the moon */ gLightDir: { value: new THREE.Vector3(0, 1, 0) },
    gFogSun: { value: new THREE.Color() },
    /** mist on the valley floor: height of the floor, 1 / its depth, how thick */ gMist: { value: new THREE.Vector3(0, 1 / 20, 0) },
    /** haze near the eye in which the sun draws beams, per metre; 0: none (post/beams.ts) */ gBeam: { value: 0 },
    /** 1 among houses: beams stand out there, and the haze between them stays thin */ gBeamTown: { value: 0 },
    /** how much of the haze past 4 km is missing on clear days: the dry air at 2,500 m hides little, so the ranges round Bamyan keep the colour of their rock */ gAir: { value: 0 },
    gNight: { value: 0 },
    /** hour of the evening, after midnight counted on: 25 is one o'clock */ gHour: { value: 12 },
    /** the same for the shops, 0 while a mission keeps them open */ gShop: { value: 12 },
    /** 1 in full daylight, 0 at night: scales anything that fakes daylight. */ gDay: { value: 1 },
    /** × the edge the night sky draws round people */ gEdge: { value: 1 },
    gBounce: { value: new THREE.Color() },
    /** the room nearest to the player: middle of its floor and the daylight in it; direction of its width, half width, half depth. People in it are lit by its walls (actors/indoors.ts) */ gRoomA:
      { value: new THREE.Vector4(0, -999, 0, 0) },
    gRoomB: { value: new THREE.Vector4(1, 0, 0, 0) },
    tCloudSh: { value: white(1) as THREE.Texture },
    gCloudSun: { value: new THREE.Vector4() },
    tGroundH: { value: white(0) as THREE.Texture },
    /** wear of a city, see wear.ts: the picture; how much, and the colour of its dust */ tWear: { value: white(0) as THREE.Texture },
    gWear: { value: new THREE.Vector4() },
    /** 1: a worn city is shown clean, see tidy() in wear.ts */ gTidy: { value: 0 },
    /** side of the height map in metres, 0 until it is set */ gGround: { value: new THREE.Vector2() },
    /** rain on the ground and in the air; own shaders may declare gWet and gRain */ gWet: { value: 0 },
    gRain: { value: 0 },
    /** dust running over the ground: way it goes (x, z), how far it has come, how much */ gDrift: { value: new THREE.Vector4(0.92, 0.4, 0, 0) },
    /** snow: how much lies on open flat ground, height from which it lies all the time, how much is falling, how much the sun has taken off slopes that face it. A material gets it with userData.snow = true. */ gSnow:
      { value: new THREE.Vector4(0, 9999, 0, 0) },
    /** leaves: yellow, fallen, fresh green, fruit trees in flower */ gSeason: { value: new THREE.Vector4() },
    /** how much of the crops stands, how cold it is */ gCrop: { value: new THREE.Vector2(1, 0) },
    /** prints in the snow, see tracks.ts: middle x and z, 1 / side, 1 when in use */ gTrack: { value: new THREE.Vector4() },
    /** beasts and leaves nearer to the lens than this dissolve, metres; less than 0: only beasts */ gNear: { value: 0 },
    /** who gives way to the lens: place (x, z), 1 for a beast, how far he is gone */ gGone: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
    /** the middle of the hero from his hips to his hair, and half of that height; 0: nothing opens before him */ gHim: { value: new THREE.Vector4() },
    /** pillars between him and the lens: place (x, z), radius, how far they are gone */ gPost: { value: [0, 1].map(() => new THREE.Vector4()) },
    tTrack: { value: null as THREE.Texture | null },
    tProbe: { value: null as THREE.Texture | null },
    /** see noise.ts */ tNoise: { value: noisePicture() },
    gProbe: { value: new THREE.Vector4() },
    gEnvFix: { value: 1 },
    /** brightness of the sky since its light map was made */ gSkyK: { value: 1 },
    /** world to shadow maps; the lights write straight into it */ gShadowAt: { value: new Float32Array(48) },
  };
  /** how much the eye has opened in a dark place: 1 in the open */ adapt = 1;
  private adaptTo = 1;
  private expo = 1;
  /** more light for a view into a dark room while something is bought there; 1 otherwise */ lift = 1;
  private lifted = 1;
  focus!: Focus;
  private was = [0, 1, 2].map(() => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), n: 0 }));
  /** a film is not in a hurry: every shadow map is drawn in every picture */ film = false;
  /** what can be seen this frame, and who wants to know it: called when camera and shadows have their place, just before drawing */ view: View;
  /** lets new things into the picture when they can be drawn without a halt */ gate: Gate;
  before: (() => void)[] = [];
  /** the same, but when everything already stands in its place */ placed: (() => void)[] = [];
  /** small pictures that the world's own needs, just before it */ first: (() => void)[] = [];
  /** the lakes that are shown, for steps that need to know where water lies (world/amir/mirror.ts) */ lakes: THREE.Scene | null = null;
  /** right after drawing */ drawn: (() => void)[] = [];
  /** the quality that is on the screen; settings.quality is ahead of it while shaders are made */ level: Settings['quality'];
  /** the city has wear (wear.ts); to be set before its materials are made */ worn = false;
  private turn = 0;
  private busy = false;
  fps = 60;
  /** part of the full number of pixels, each way */ scale = 1;
  private n = 0;
  private late = 0;
  private good = 0;
  private rest = 0;
  private script = 0;
  /** when the script of this frame began, ms */ began = 0;
  /** seconds from picture to picture and of script in each, over the last second or so */ private mean = [0.0167, 0.01];
  /** seconds since the resolution last went up, and how long it must run well before that */ private calm = 99;
  private hold = 10;
  /** the largest size for now, and for how many seconds */ private roof = 1;
  private shy = 0;
  /** how long the chip takes for a picture, from when on pictures come late, and for how many pictures it has been so */ readonly chip: Chip;
  private limit = 43;
  private full = 0;
  dynamic = true;
  private tone!: ToneMappingEffect;
  constructor(
    public canvas: HTMLCanvasElement,
    public settings: Settings,
  ) {
    this.level = settings.quality;
    this.scene.matrixWorldAutoUpdate = false;
    /* place() does it */ this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer;
    this.chip = new Chip(r.getContext() as WebGL2RenderingContext);
    /* numbers handed on `flat` are taken from the last corner of a triangle. Metal knows only the first one, so on a Mac the driver wrote a new list of corners for every piece of every draw, and kept the lists. All flat numbers here are alike at the three corners */ {
      const x = r.getContext().getExtension('WEBGL_provoking_vertex') as {
        FIRST_VERTEX_CONVENTION_WEBGL: number;
        provokingVertexWEBGL(mode: number): void;
      } | null;
      x?.provokingVertexWEBGL(x.FIRST_VERTEX_CONVENTION_WEBGL);
    }
    r.shadowMap.enabled = true;
    shadePass(r);
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    r.info.autoReset = false;
    r.debug.checkShaderErrors = new URLSearchParams(location.search).has('qa'); // reading compile logs halts the game while new places appear
    this.scene.fog = new THREE.FogExp2(0xffffff, 0.000062);
    const q = Q[settings.quality];
    this.csm = new CSM({
      camera: this.camera,
      parent: this.scene,
      cascades: 3,
      maxFar: q.far,
      mode: 'custom',
      customSplitsCallback: (n: number, _near: number, far: number, t: number[]) => {
        [0.07, 0.28, 1].slice(-n).forEach((v) => t.push(v));
        void far;
      },
      shadowMapSize: q.sm,
      shadowBias: -0.00012,
      lightIntensity: 7,
      lightNear: 1,
      lightFar: 1600,
      lightMargin: 420,
      lightDirection: new THREE.Vector3(-0.5, -0.7, -0.4).normalize(),
    } as any);
    const u = this.uniforms as Record<string, unknown>;
    u.uGTime = this.uniforms.gTime;
    u.uGWet = this.uniforms.gWet;
    u.uGRain = this.uniforms.gRain;
    u.uGSnow = this.uniforms.gSnow;
    u.uGWear = this.uniforms.gWear;
    u.uGTidy = this.uniforms.gTidy;
    u.uGTrack = this.uniforms.gTrack;
    u.uGNear = this.uniforms.gNear;
    u.uGGone = this.uniforms.gGone;
    u.uGDrift = this.uniforms.gDrift; // the shared light code uses its own names, so a material may declare the public ones
    this.view = new View(this.csm, this.camera, r);
    this.gate = new Gate(
      r,
      this.scene,
      this.camera,
      () => this.target,
      (m) => this.adoptMaterial(m),
    );
    this.gate.lost = (o, f) => this.view.lost(o, f);
    patchLight();
    this.csm.fade = true;
    this.csm.lights.forEach((l, i) => {
      const m = this.uniforms.gShadowAt.value.subarray(i * 16, i * 16 + 16);
      m.set(l.shadow.matrix.elements);
      (l.shadow.matrix as unknown as { elements: Float32Array }).elements = m;
      l.shadow.normalBias = [0.03, 0.09, 0.3][i];
      l.shadow.radius = [1.5, 1.35, 1.1][i];
    });
    this.build();
    this.focus.make();
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  private build() {
    const q = Q[this.settings.quality];
    this.composer?.dispose();
    this.composer = new Chain(this.renderer, q.msaa);
    const c = this.composer;
    c.addPass(new RenderPass(this.scene, this.camera));
    if (q.ao) {
      this.ao = new ContactShade(this.scene, this.camera);
      Object.assign(this.ao.configuration, {
        aoRadius: 2.2,
        distanceFalloff: 1.0,
        intensity: 2.1,
        color: new THREE.Color(0.6, 0.47, 0.37),
        colorMultiply: true,
        halfRes: q.ao < 2,
        gammaCorrection: false,
        aoSamples: 9,
        denoiseSamples: 4,
        denoiseRadius: 10,
        depthAwareUpsampling: true,
      });
      /* or it draws the whole scene twice more for smoke and water, and leaves cars without contact shade on the road */ this.ao.autoDetectTransparency = false;
      this.ao.configuration.transparencyAware = false;
      c.addPass(this.ao);
    }
    // Bloom would spread one invalid pixel over the whole screen, so drop those first: in the last step of the contact shade, or alone where there is none.
    const ok = 'float gs = c.r + c.g + c.b; if (!(gs >= 0. && gs < 60000.)) c = vec4(0., 0., 0., 1.);',
      am = (this.ao as any)?.standardCompositerMaterial as THREE.ShaderMaterial | undefined,
      end = '#include <dithering_fragment>';
    if (q.ao && am?.fragmentShader.includes(end)) {
      am.fragmentShader = am.fragmentShader.replace(end, `{ vec4 c = gl_FragColor; ${ok} gl_FragColor = c; }`);
      am.needsUpdate = true;
    } else
      c.addPass(
        new ShaderPass(
          new THREE.ShaderMaterial({
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
            uniforms: { inputBuffer: { value: null } },
            vertexShader: 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
            fragmentShader: `varying vec2 v; uniform sampler2D inputBuffer; void main(){ vec4 c = texture2D(inputBuffer, v); ${ok} gl_FragColor = c; }`,
          }),
          'inputBuffer',
        ),
      );
    this.focus = new Focus(c, this.camera, c.passes.length);
    this.bloom = new Glow({
      intensity: 0.55,
      luminanceThreshold: 1.6,
      luminanceSmoothing: 0.6,
      mipmapBlur: true,
      radius: 0.78,
      levels: 7,
      resolutionScale: 0.5,
    });
    this.tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
    const vig = new VignetteEffect({ darkness: 0.24, offset: 0.32 });
    c.addPass((c.shown = new EffectPass(this.camera, ...(q.ao ? [new Beams(this, q.ao > 1)] : []), this.bloom, this.tone, this.grade, vig)));
    c.addPass(new EffectPass(this.camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM })));
    c.addPass((this.up = new Upscale()));
  }
  /** Ground heights (square, res x res, metres), used to know how high above the ground a wall point is. */
  setGround(h: Float32Array, res: number, half: number) {
    const n = 1024,
      k = (res - 1) / n,
      d = new Uint16Array(n * n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) d[y * n + x] = THREE.DataUtils.toHalfFloat(h[Math.round((y + 0.5) * k) * res + Math.round((x + 0.5) * k)]);
    const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    /* the valley loader changes squares of it */ t.needsUpdate = true;
    this.uniforms.tGroundH.value = t;
    this.uniforms.gGround.value.set(2 * half, 1);
  }
  set exposure(v: number) {
    this.expo = v;
  }
  /** open: how much sky the camera sees, 0..1. The eye needs about a second to get used to it, a little longer into the dark. */
  setOpen(open: number) {
    this.adaptTo = 1 + 0.25 * (1 - open) ** 1.5 * (0.35 + 0.65 * this.uniforms.gDay.value);
  }
  /** Makes the shaders first, while the last picture stays on the screen, and changes everything at once when they are ready. */
  async setQuality(k: Settings['quality']) {
    this.settings.quality = k;
    const q = Q[k],
      turn = ++this.turn,
      R = this.renderer;
    this.busy = true;
    this.scene.traverse((o) => {
      const mt = (o as THREE.Mesh).material;
      if (mt)
        for (const m of Array.isArray(mt) ? mt : [mt])
          if (m.userData.adopted && m.defines && 'USE_CSM' in m.defines) {
            const d = this.defs(m),
              D = m.defines;
            if (['BOUNCE', 'PLANT', 'SOFT_SHADOW'].every((n) => n in d === n in D)) continue;
            delete D.BOUNCE;
            delete D.PLANT;
            delete D.SOFT_SHADOW;
            Object.assign(D, d);
            m.needsUpdate = true;
          }
    });
    const was = R.getRenderTarget();
    try {
      R.setRenderTarget(this.target);
      /* shaders differ between picture and screen */ const job = R.compileAsync(this.scene, this.camera);
      R.setRenderTarget(was);
      await Promise.race([job, new Promise((r) => setTimeout(r, 8000))]);
    } catch (e) {
      R.setRenderTarget(was);
      console.warn('quality', e);
    }
    if (turn !== this.turn) return;
    /* another choice came in between */ this.busy = false;
    this.level = k;
    this.csm.maxFar = q.far;
    this.csm.shadowMapSize = q.sm;
    for (const l of this.csm.lights) {
      l.shadow.mapSize.set(q.sm, q.sm);
      l.shadow.map?.dispose();
      (l.shadow as any).map = null;
    }
    this.scale = 1;
    this.build();
    this.focus.make();
    this.resize();
    this.csm.updateFrustums();
  }
  /** The canvas has the pixels of the screen and keeps them; the world is drawn with fewer and brought up in the last pass. */
  resize() {
    if (this.busy) return;
    const w = innerWidth,
      h = innerHeight,
      R = this.renderer,
      pr = Math.min(devicePixelRatio, Math.sqrt(Q[this.settings.quality].out / (w * h))),
      s = R.getSize(aS);
    if (R.getPixelRatio() !== pr) R.setPixelRatio(pr);
    if (s.x !== w || s.y !== h) R.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fit();
    this.csm.updateFrustums();
  }
  private up!: Upscale;
  /** After a blow: `blur` as a part of the picture's height, how dark it is in the middle and at the edge, and where the edge begins. */
  daze(blur: number, mid: number, edge: number, from: number) {
    this.up.blur = blur;
    (this.grade.uniforms.get('daze')!.value as THREE.Vector3).set(mid, edge, from);
  }
  /** Number of pixels the world is drawn with. With fewer of them the last step sharpens more, so that the picture looks as crisp as before: measured against one drawn with every pixel of the screen. */
  private fit() {
    this.up.sharp = 0.4 + 0.87 * (1 - this.scale);
    const w = innerWidth,
      h = innerHeight,
      c = this.composer,
      k = Math.max(0.5, Math.min(devicePixelRatio, Math.sqrt(Q[this.settings.quality].px / (w * h))) * this.scale),
      W = Math.round(w * k),
      H = Math.round(h * k);
    if (c.inputBuffer.width === W && c.inputBuffer.height === H) return;
    c.setSize(W, H);
  }
  /** the script needs most of the time between two pictures: work that can wait should take less of it */ get tight() {
    return this.mean[1] > 0.0095;
  }
  /** rows of pixels the world is drawn with */ get rows() {
    return this.target.height;
  }
  /** where the world is drawn before it goes to the screen */ get target() {
    return this.composer.inputBuffer;
  }
  setSun(dir: THREE.Vector3, col: THREE.Color, I: number) {
    this.csm.lightDirection.copy(dir).negate();
    for (const l of this.csm.lights) {
      l.color.copy(col);
      l.intensity = I;
    }
  }
  /** Gives a material shadows, fog light and shared uniforms. Runs automatically on everything in the scene; call it early to avoid a recompile. */
  adoptMaterial(m: THREE.Material) {
    if (m.userData.adopted) return;
    m.userData.adopted = true;
    if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    /* two passes rebuild the material on every draw */ if ((m as any).isShaderMaterial || (m as any).isRawShaderMaterial) return;
    const user = m.onBeforeCompile,
      key = m.customProgramCacheKey.call(m),
      src = user.toString();
    if (!m.userData.part && /gWind|uWind/.test(src)) m.userData.plant = true; /* people have wind in their clothes, but are no plants */
    const lit = (m as any).isMeshStandardMaterial || (m as any).isMeshLambertMaterial || (m as any).isMeshPhongMaterial;
    let cs: any = null;
    if (lit) {
      this.csm.setupMaterial(m);
      cs = m.onBeforeCompile;
      Object.assign((m.defines ??= {}), this.defs(m));
    }
    {
      const q = m as THREE.MeshStandardMaterial,
        map = q.map;
      if (map)
        for (const t of [q.normalMap, q.metalnessMap, q.roughnessMap])
          if (t && (t.channel !== map.channel || !t.repeat.equals(map.repeat) || !t.offset.equals(map.offset) || t.rotation !== map.rotation))
            (m.defines ??= {}).OWN_UV = '';
    }
    m.onBeforeCompile = (s, r) => {
      cs?.call(m, s, r);
      Object.assign(s.uniforms, this.uniforms);
      user.call(m, s, r);
    };
    m.customProgramCacheKey = () => key + src;
    m.needsUpdate = true;
  }
  private defs(m: THREE.Material) {
    const k = this.settings.quality,
      d: Record<string, string> = {};
    const plant = m.userData.plant || m.userData.leaves;
    /* overlap many times and stand in the open: the short way */ if (plant) d.PLANT = '';
    else if (k !== 'low') d.BOUNCE = '';
    if (plant || m.userData.noProbe || /^(heritage|rock)/.test(m.name)) d.NO_PROBE = '';
    /* the cliff works out its own darkness inside */ if ((k === 'high' && !plant) || k === 'ultra') d.SOFT_SHADOW = '';
    /* leaves overlap many times over */ if (m.userData.part) d.PERSON = '';
    if (m.userData.fringe) d.FRINGE = '';
    /* has waves of the wind like a plant, but does not make way for the lens */ if (m.name === 'lake') d.LAKE = '';
    if (m.userData.snow) d.SNOW = '';
    /* the wear of a city (wear.ts): one picture more, so only where a city has it */ if (this.worn && m.userData.snow && (m.userData.tracks ? m.userData.wear : m.userData.wear !== false)) d.WEAR = '';
    if (m.userData.tracks) d.TRACKS = '';
    return d;
  }
  /** Parts that never move: their place is worked out once, not on every frame. */
  still(root?: THREE.Object3D) {
    root?.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    root?.updateMatrixWorld(true);
  }
  adopt(root: THREE.Object3D) {
    root.traverse((o) => {
      if (o.renderOrder === 0 && (o.name === 'terrain' || o.name === 'far')) o.renderOrder = o.name === 'far' ? 3 : 2;
      /* drawn after what stands in front of them */ const mt = (o as THREE.Mesh).material;
      if (mt) for (const m of Array.isArray(mt) ? mt : [mt]) if (!m.userData.adopted) this.adoptMaterial(m);
    });
  }
  /** A row of things that only throw shadows: the picture leaves it out altogether. count: how many of them reach shadow map 0 (the nearest), 1 or 2. */
  shade(m: THREE.InstancedMesh, count: (map: number) => number) {
    m.castShadow = m.frustumCulled = true;
    m.receiveShadow = false;
    (m as unknown as { intersectsFrustum(f: THREE.Frustum): boolean }).intersectsFrustum = (f) => {
      const k = this.view.pass(f),
        n = k < 0 ? 0 : count(k);
      if (!n || !this.gate.may(m)) return false;
      m.count = n;
      return true;
    };
  }
  /** Places the shadow cameras, as CSM.update does, but the pixel grid is fixed to a spot near the camera and not to the middle of the world. There the grid would slide by whole pixels when the sun turns a little, and shadow edges would shimmer. */
  private aim() {
    const c = this.csm as unknown as {
        frustums: { toSpace(m: THREE.Matrix4, o: unknown): void }[];
        lightDirection: THREE.Vector3;
        shadowMapSize: number;
        lightMargin: number;
      },
      p = this.camera.position;
    aM.lookAt(aO, c.lightDirection, aU);
    aI.copy(aM).invert();
    aC.multiplyMatrices(aI, this.camera.matrixWorld);
    aP.set(Math.round(p.x / 32) * 32, Math.round(p.y / 32) * 32, Math.round(p.z / 32) * 32).applyMatrix4(aI);
    for (let i = 0; i < c.frustums.length; i++) {
      const l = this.csm.lights[i],
        s = l.shadow.camera,
        w = (s.right - s.left) / c.shadowMapSize,
        h = (s.top - s.bottom) / c.shadowMapSize;
      c.frustums[i].toSpace(aC, aF);
      aB.makeEmpty();
      for (let k = 0; k < 4; k++) {
        aB.expandByPoint(aF.vertices.near[k]);
        aB.expandByPoint(aF.vertices.far[k]);
      }
      aB.getCenter(aV);
      aV.set(Math.floor((aV.x - aP.x) / w) * w + aP.x, Math.floor((aV.y - aP.y) / h) * h + aP.y, aB.max.z + c.lightMargin).applyMatrix4(aM);
      l.position.copy(aV);
      l.target.position.copy(aV).add(c.lightDirection);
    }
  }
  /** Draws one picture from where the camera is now and gives a copy of it. */
  picture() {
    this.render(0);
    const s = this.canvas,
      c = document.createElement('canvas');
    c.width = s.width;
    c.height = s.height;
    c.getContext('2d')!.drawImage(s, 0, 0);
    return c;
  }
  /** When the graphics chip gets hot or a place is too much for it, the world is drawn with a few pixels less, at once, and with more again when all has gone well for a while. On a Mac the time of the chip tells it before a picture comes late: up to 44 ms hardly one in 300 does, from 48 on one in ten. Late pictures do not count when a long script caused them, or when the processor needs nearly all of the time anyway: fewer pixels would only blur the picture. */
  private pace(dt: number) {
    const m = this.mean,
      long = this.script > Math.max(0.02, m[1] * 1.5);
    m[0] += (dt - m[0]) * 0.02;
    m[1] += (this.script - m[1]) * 0.02;
    this.script = (performance.now() - this.began) / 1000;
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    const late = dt > 0.0225 && !long && m[0] > m[1] + 0.004,
      chip = this.chip.ms;
    this.late = late ? this.late + 1 : Math.max(0, this.late - 0.05);
    this.calm += dt;
    if (late) this.good = 0;
    else this.good += dt;
    this.full = chip > this.limit ? this.full + 1 : 0;
    this.limit = Math.min(43, this.limit + dt * 0.05);
    this.shy -= dt;
    if (this.shy < 0 && this.roof < 1) {
      this.roof = Math.min(1, this.roof + 0.06);
      this.shy = 60;
    }
    const bad = this.fps < 46,
      up = Math.min(this.roof, this.scale + 0.06),
      least = bad || chip > this.limit * (this.late > 2.5 ? 1 : 1.2) ? 0.6 : 0.78; /* only a slow computer or a chip that is much too full goes further down */
    if ((this.late > 2.5 || this.full > 5) && this.scale > least) {
      if (this.calm < 12) this.hold = Math.min(180, this.hold * 2); /* going up did not last: wait longer next time */
      else if (this.calm > 60) this.hold = Math.max(10, this.hold / 2);
      const to = Math.min(this.scale - (bad ? 0.12 : 0.06), chip ? Math.max(this.scale - 0.18, this.scale * Math.sqrt((0.85 * this.limit) / chip)) : 1),
        hot = bad && chip > this.limit;
      if (chip && this.late > 2.5) this.limit = Math.min(this.limit, Math.max(this.limit * 0.85, chip * 0.95)); /* other chips are full earlier */
      /* A warm Mac halves the clock of its chip for a second, again and again, when it draws much for long: from the first time on it gets less to do for minutes. Its time per picture does not tell how much room there is, for it slows down by itself when it has little to do. */
      this.roof = Math.min(this.roof, hot ? 0.72 : Math.max(0.72, this.scale - 0.06));
      this.shy = Math.max(this.shy, hot ? 300 : this.hold);
      this.size(Math.max(least, to));
      this.calm = 30;
    } else if (up > this.scale + 0.01 && (chip ? chip * (up / this.scale) ** 2 < this.limit * 0.75 && this.good > 4 : this.good > this.hold)) {
      this.size(up);
      this.calm = 0;
    }
  }
  private size(to: number) {
    this.chip.ms *= (to / this.scale) ** 2;
    this.scale = to;
    this.late = this.good = this.full = 0;
    this.rest = 8;
    this.fit();
  }
  /** No dark halo of the gun on a wall, whose depth lies in the front 2 % (combat/view). */
  private trial() {
    const m = this.ao?.effectShaderQuad?.material as THREE.ShaderMaterial | undefined,
      a = 'float(sampleDepth != depth)';
    if (!m || m.userData.gun) return;
    m.userData.gun = true;
    if (!m.fragmentShader.includes(a)) return console.warn('contact shade: gun not left out');
    m.fragmentShader = m.fragmentShader.replace(a, a + ' * step(0.0201, sampleDepth)');
    m.needsUpdate = true;
  }
  /** The screen is black: what comes next may be prepared without care for a smooth picture. */ rush = false;
  render(dt: number) {
    if (this.busy) return;
    this.n++;
    if (this.n < 4 || this.n % 20 === 0) this.adopt(this.scene);
    this.gate.step(this.rush ? 25 : this.tight ? 1.5 : 2.5);
    this.gate.spare.step(dt, this.tight);
    this.uniforms.gTime.value += dt;
    if (next.can) this.trial();
    const L = this.csm.lights;
    if (this.camera.userData.fov !== this.camera.fov) {
      this.camera.userData.fov = this.camera.fov;
      const c = this.csm as unknown as { _initCascades(): void; _updateShadowBounds(): void };
      c._initCascades();
      c._updateShadowBounds();
    } /* not updateFrustums(): it sets every material anew */
    this.camera.updateMatrixWorld();
    this.aim();
    // Far maps are drawn again when the view has moved enough to need it, otherwise now and then, for what moves in them.
    let one = false;
    /* never both far maps in one frame */ for (let i = 0; i < L.length; i++) {
      const l = L[i],
        w = this.was[i],
        c = l.shadow.camera,
        far = w.p.distanceToSquared(l.position) > ((c.right - c.left) * 0.012) ** 2;
      w.n++;
      const on: boolean = this.film || this.n < 8 || i === 0 || (w.n >= (i === 1 ? 2 : 4) && far && !(i === 2 && one)) || (w.n >= (i === 1 ? 4 : 12) && !(i === 2 && one));
      if (i === 1) one = on;
      l.shadow.autoUpdate = false;
      l.shadow.needsUpdate = on;
      if (on) {
        w.p.copy(l.position);
        w.t.copy(l.target.position);
        w.n = 0;
      } else {
        l.position.copy(w.p);
        l.target.position.copy(w.t);
      }
    }
    this.view.frame();
    for (const f of this.before) f();
    place(this.scene);
    for (const f of this.placed) f();
    if (dt > 0) this.adapt += (this.adaptTo - this.adapt) * (1 - Math.exp(-dt * (this.adaptTo > this.adapt ? 1.1 : 2.2)));
    if (dt > 0) this.lifted += (this.lift - this.lifted) * (1 - Math.exp(-dt * 3));
    this.renderer.toneMappingExposure = this.expo * this.adapt * this.lifted * (this.settings.bright ?? 1);
    this.uniforms.gEnvFix.value = 1 / Math.max(0.2, this.scene.environmentIntensity);
    this.focus.update(dt);
    this.renderer.info.reset();
    if (this.dynamic) this.chip.begin();
    for (const f of this.first) f();
    this.composer.render(dt);
    this.chip.end();
    for (const f of this.drawn) f();
    if (dt > 0) this.fps += (1 / dt - this.fps) * 0.05;
    if (this.dynamic && this.n > 240 && dt > 0) this.pace(dt);
  }
}
