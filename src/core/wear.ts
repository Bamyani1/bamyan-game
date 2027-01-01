/** Wear that a whole city shares: dust, grime, rain runs and dirt from the ground on every wall and floor, whoever built it.
 *  One picture of photographed stains (tools/props/wear.py) is laid over the world by place, not by building, so a stain goes on across the border between two materials and nothing has to be painted by hand.
 *  The engine adds it to every lit material that also takes snow. A city turns it on with `wear` in its record (engine.worn); elsewhere it is not compiled, for it costs every material one of its 16 pictures. */
import * as THREE from 'three';
import { picture } from './picture';
/** gLitter: how many scraps of paper and plastic lie on a floor (0: none, the rule for all that is not street). gWearK, set by a material before the light is worked out: metres above the foot of its wall and below its top (less than 0: not known, the height above the ground is taken and no curtain hangs from the top), how much wear it takes (0: none, as lit signs and rooms), 1 for glass. gWearRun: how much of the rain runs, so that one house shows many and the next hardly any. */
export const WEAR_PARS = '\nuniform float uGTidy;\n#ifdef WEAR\nuniform sampler2D tWear; uniform vec4 uGWear;\n#endif\nvec4 gWearK = vec4(-1.0, -1.0, 1.0, 0.0); float gLitter = 0.0, gWearRun = 1.0;';
/** Needs gWp and the engine's ground heights. uGWear: how much, and the colour of the dust there. */
export const WEAR = /* glsl */ `
#if defined(STANDARD) && defined(WEAR) && !defined(PLANT)
 if (uGWear.x > 0.0 && uGTidy < 0.5) {
   vec3 wN = normalize((vec4(nonPerturbedNormal, 0.0) * viewMatrix).xyz), wX = dFdx(gWp), wY = dFdy(gWp), wC = material.diffuseColor, wDust = uGWear.yzw;
   float wK = uGWear.x * gWearK.z * step(0.001, gSnowK.w) * (1.0 - 0.8 * smoothstep(1.08, 1.3, wC.g / max(max(wC.r, wC.b), 0.004))) /* leaves and lawns keep their green */, wUp = smoothstep(0.6, 0.85, wN.y), wWall = 1.0 - smoothstep(0.6, 0.85, abs(wN.y)), wGlass = gWearK.w, wNear = 1.0 - smoothstep(180.0, 260.0, vViewPosition.z);
   bool wAx = abs(wN.x) > abs(wN.z), wLies = abs(wN.y) > 0.72;
   /* along a wall and up it, or over a floor */ vec2 wU = wLies ? gWp.xz : wAx ? gWp.zy : gWp.xy, wUx = wLies ? wX.xz : wAx ? wX.zy : wX.xy, wUy = wLies ? wY.xz : wAx ? wY.zy : wY.xy;
   /* the same picture twice: fine, and wide and soft */ vec4 wA = textureGrad(tWear, wU / 9.0, wUx / 9.0, wUy / 9.0); vec2 wQ = vec2(41.0, 27.0);
   float wS = textureGrad(tWear, wU / wQ + 0.31, max(abs(wUx / wQ), vec2(0.012)), max(abs(wUy / wQ), vec2(0.012))).r, wM = smoothstep(0.34, 0.58, wS);
   /* lighter and darker stretches, a film of grime where it is dark, a grain of spots in it */
   wC *= 1.0 + wK * (0.34 * (wS - 0.46) + 0.1 * (wA.r - 0.44) * (1.0 - wGlass));
   wC = mix(wC, wC * vec3(0.7, 0.66, 0.6) + wDust * 0.02, wK * 0.5 * wM * (0.35 + 0.65 * wA.r) * (1.0 - 0.5 * wGlass));
   float wDu = 0.0;
   if (!wLies) {
     float wH = gWearK.x >= 0.0 ? gWearK.x : gGround.x > 0.0 ? max(gWp.y - texture2D(tGroundH, (gWp.xz + wN.xz * 0.7) / gGround.x + 0.5).r, 0.0) : 9.0;
     /* rain runs, few on a clean stretch and many on a grimy one */
     float wT = mix(0.7, 0.25, wM), wRun = smoothstep(wT, wT + 0.5, wA.g) * wWall;
     wC *= 1.0 - wK * 0.26 * gWearRun * wRun;
     /* what the ground throws up: a ragged skirt of dust, damp at the very foot */
     float wSk = mix(0.5, 1.5, wS), wV = wH / wSk;
     float wFt = textureGrad(tWear, vec2(wU.x / 4.3 + 0.21, clamp(wV * 0.82, 0.004, 0.9)), wUx / 4.3, vec2(wUy.x / 4.3, wUy.y * 0.82 / wSk)).b * (1.0 - smoothstep(0.85, 1.05, wV));
     wFt = max(wFt, 1.0 - smoothstep(0.0, 0.32, wH + (wA.r - 0.5) * 0.2)) * wWall * wNear;
     wDu = 0.6 * wFt;
     wC *= 1.0 - wK * 0.3 * (1.0 - smoothstep(0.0, 0.18, wH)) * wWall * wNear;
     if (gWearK.y >= 0.0) { /* a curtain of streaks below the top of a wall */
       float wTp = mix(1.3, 3.4, wS), wW = gWearK.y / wTp;
       float wCu = textureGrad(tWear, vec2(wU.x / 5.1 + 0.57, clamp(wW * 0.8, 0.004, 0.9)), wUx / 5.1, vec2(wUy.x / 5.1, wUy.y * 0.8 / wTp)).b * (1.0 - smoothstep(0.85, 1.05, wW));
       wC *= 1.0 - wK * 0.4 * gWearRun * (0.3 + 0.7 * smoothstep(0.36, 0.56, wS)) * wCu * wWall * (1.0 - 0.5 * wGlass);
     }
     /* dust lies on what slopes */ wDu = max(wDu, 0.5 * smoothstep(0.25, 0.7, wN.y) * (0.5 + wA.r));
   } else if (wN.y > 0.0) {
     /* floors: dust in drifts, stains and spots */
     wDu = 0.55 * smoothstep(0.36, 0.6, wS * 0.8 + wA.r * 0.2) * wUp;
     wC *= 1.0 - wK * 0.36 * wA.a * wUp * (1.0 - smoothstep(60.0, 140.0, vViewPosition.z));
   }
   wDu *= wK * (1.0 - 0.6 * wGlass);
   wC = mix(wC, wDust * (0.8 + 0.36 * wA.r), wDu);
   if (gLitter > 0.0 && wLies && wN.y > 0.0 && vViewPosition.z < 45.0) { /* scraps of paper and plastic, gathered where the dirt is; never on a roof */
     vec2 wP = gWp.xz * 1.6, wI = floor(wP);
     /* whole numbers: a sine of a place 6 km from the middle gives the same number for many squares, and another on each chip */ uvec2 wJ = uvec2(ivec2(wI)); wJ = 1103515245u * ((wJ >> 1u) ^ wJ.yx); uint wH = 1103515245u * (wJ.x ^ (wJ.y >> 3u));
     float wR = float(wH >> 8) / 16777216.0, wE = float((wH * 747796405u + 2891336453u) >> 8) / 16777216.0, wO = float((wH * 2654435761u + 1013904223u) >> 8) / 16777216.0, wPx = sqrt(length(wX.xz) * length(wY.xz)) * 1.6; /* a point's size on the floor; the mean, since seen flat it is long one way only */
     if (wR < 0.4 * uGWear.x * gLitter * (0.06 + 0.94 * smoothstep(0.42, 0.62, wS)) * (0.5 + wA.r)) {
       float wAn = wE * 6.283, wZ = 0.05 + 0.26 * wO * wO; /* most are small, a few as large as a bag */
       vec2 wF = wP - wI - 0.5 - (vec2(fract(wO * 13.7), fract(wO * 7.3)) - 0.5) * (0.8 - 2.3 * wZ);
       wF = vec2(wF.x * cos(wAn) + wF.y * sin(wAn), (wF.y * cos(wAn) - wF.x * sin(wAn)) / (0.62 + 0.3 * wE));
       /* crumpled: a shape of four to seven uneven corners, each fold with a light of its own */ float wTh = atan(wF.y, wF.x) + wE * 6.283, wSg = 6.283 / (4.0 + floor(wO * 3.99)), wHs = fract(sin(floor(wTh / wSg) * 12.9898 + wE * 78.233) * 43758.5453);
       float wRd = wE < 0.2 ? max(abs(wF.x), abs(wF.y)) / wZ /* a sheet */ : length(wF) * cos(mod(wTh, wSg) - wSg * 0.5) / (wZ * cos(wSg * 0.5) * (0.62 + 0.5 * wHs));
       float wAa = clamp(wPx / wZ, 0.02, 1.0), wFar = 1.0 - smoothstep(25.0, 45.0, vViewPosition.z), wIn = (1.0 - smoothstep(1.0 - wAa, 1.0 + wAa, wRd)) * wFar;
       if (wRd < 1.5 + wAa && (gGround.x <= 0.0 || gWp.y - texture2D(tGroundH, gWp.xz / gGround.x + 0.5).r < 1.5)) {
         wC *= 1.0 - 0.3 * wFar * (1.0 - smoothstep(1.0, 1.4, wRd)) * (1.0 - wIn); /* it lies on the ground: a rim of shade */
         vec3 wL = wE < 0.38 ? vec3(0.46, 0.44, 0.4) : wE < 0.6 ? vec3(0.3, 0.4, 0.55) : wE < 0.78 ? vec3(0.035, 0.035, 0.04) : wE < 0.92 ? vec3(0.45, 0.33, 0.19) : vec3(0.5, 0.18, 0.2);
         wC = mix(wC, mix(wL, uGWear.yzw, 0.35) * (0.8 + 0.3 * wO) * (wE < 0.2 ? 1.0 : mix(0.62 + 0.6 * wHs, 0.92, wAa)), 0.94 * wIn);
       }
     }
   }
   material.diffuseColor = wC; material.diffuseContribution = wC * (1.0 - material.metalness);
   material.roughness = mix(material.roughness, 0.95, max(wDu, wK * 0.4 * wM) * (1.0 - 0.5 * wGlass));
 }
#endif`;
/** The picture and the amount for a city. dust: its colour in linear light. */
export async function wear(u: { tWear: THREE.IUniform; gWear: { value: THREE.Vector4 } }, amount: number, dust: [number, number, number] = [0.4, 0.32, 0.22]) {
  if (!(amount > 0)) return;
  const t = await picture(import.meta.env.BASE_URL + 'assets/textures/wear.webp', false).catch(() => null);
  if (!t) return; /* without the picture the city stays clean */
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  u.tWear.value = t;
  u.gWear.value.set(amount, ...dust);
}
/** The clean look of a worn city (uGTidy is 1): the wear is not drawn, and what the streets draw broken or dirty reads it too, shaders at once and the kerbs and lumps of the tiles as they are built again (valley/village.ts). A city without wear never changes. */
export const tidy = (e: { worn: boolean; uniforms: { gTidy: { value: number } } }, clean: boolean | undefined) => (e.uniforms.gTidy.value = clean && e.worn ? 1 : 0);
