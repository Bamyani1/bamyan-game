/** Wear that a whole city shares: dust, grime, rain runs and dirt from the ground on every wall and floor, whoever built it.
 *  One picture of photographed stains (tools/props/wear.py) is laid over the world by place, not by building, so a stain goes on across the border between two materials and nothing has to be painted by hand.
 *  The engine adds it to every lit material that also takes snow. A city turns it on with `wear` in its record (engine.worn); elsewhere it is not compiled, for it costs every material one of its 16 pictures. */
import * as THREE from 'three';
import { picture } from './picture';
/** gWearK, set by a material before the light is worked out: metres above the foot of its wall and below its top (less than 0: not known, the height above the ground is taken and no curtain hangs from the top), how much wear it takes (0: none, as lit signs and rooms), 1 for glass. */
export const WEAR_PARS = '\n#ifdef WEAR\nuniform sampler2D tWear; uniform vec4 uGWear;\n#endif\nvec4 gWearK = vec4(-1.0, -1.0, 1.0, 0.0);';
/** Needs gWp and the engine's ground heights. uGWear: how much, and the colour of the dust there. */
export const WEAR = /* glsl */ `
#if defined(STANDARD) && defined(WEAR) && !defined(PLANT) && !defined(TRACKS)
 if (uGWear.x > 0.0) {
   vec3 wN = normalize((vec4(nonPerturbedNormal, 0.0) * viewMatrix).xyz), wX = dFdx(gWp), wY = dFdy(gWp), wC = material.diffuseColor, wDust = uGWear.yzw;
   float wK = uGWear.x * gWearK.z * step(0.001, gSnowK.w) * (1.0 - 0.8 * smoothstep(1.08, 1.3, wC.g / max(max(wC.r, wC.b), 0.004))) /* leaves and lawns keep their green */, wUp = smoothstep(0.6, 0.85, wN.y), wWall = 1.0 - smoothstep(0.6, 0.85, abs(wN.y)), wGlass = gWearK.w, wNear = 1.0 - smoothstep(180.0, 260.0, vViewPosition.z);
   bool wAx = abs(wN.x) > abs(wN.z), wLies = abs(wN.y) > 0.72;
   /* along a wall and up it, or over a floor */ vec2 wU = wLies ? gWp.xz : wAx ? gWp.zy : gWp.xy, wUx = wLies ? wX.xz : wAx ? wX.zy : wX.xy, wUy = wLies ? wY.xz : wAx ? wY.zy : wY.xy;
   /* the same picture twice: fine, and wide and soft */ vec4 wA = textureGrad(tWear, wU / 9.0, wUx / 9.0, wUy / 9.0); vec2 wQ = vec2(41.0, 27.0);
   float wS = textureGrad(tWear, wU / wQ + 0.31, max(abs(wUx / wQ), vec2(0.012)), max(abs(wUy / wQ), vec2(0.012))).r, wM = smoothstep(0.34, 0.58, wS);
   float wH = gWearK.x >= 0.0 ? gWearK.x : gGround.x > 0.0 ? max(gWp.y - texture2D(tGroundH, (gWp.xz + wN.xz * 0.7) / gGround.x + 0.5).r, 0.0) : 9.0;
   /* lighter and darker stretches, a film of grime where it is dark, a grain of spots in it */
   wC *= 1.0 + wK * (0.34 * (wS - 0.46) + 0.1 * (wA.r - 0.44) * (1.0 - wGlass));
   wC = mix(wC, wC * vec3(0.7, 0.66, 0.6) + wDust * 0.02, wK * 0.5 * wM * (0.35 + 0.65 * wA.r) * (1.0 - 0.5 * wGlass));
   float wDu = 0.0;
   if (!wLies) {
     /* rain runs, few on a clean stretch and many on a grimy one */
     float wT = mix(0.7, 0.25, wM), wRun = smoothstep(wT, wT + 0.5, wA.g) * wWall;
     wC *= 1.0 - wK * 0.3 * wRun;
     /* what the ground throws up: a ragged skirt of dust, damp at the very foot */
     float wSk = mix(0.5, 1.5, wS), wV = wH / wSk;
     float wFt = textureGrad(tWear, vec2(wU.x / 4.3 + 0.21, clamp(wV * 0.82, 0.004, 0.9)), wUx / 4.3, vec2(wUy.x / 4.3, wUy.y * 0.82 / wSk)).b * (1.0 - smoothstep(0.85, 1.05, wV));
     wFt = max(wFt, 1.0 - smoothstep(0.0, 0.32, wH + (wA.r - 0.5) * 0.2)) * wWall * wNear;
     wDu = 0.6 * wFt;
     wC *= 1.0 - wK * 0.3 * (1.0 - smoothstep(0.0, 0.18, wH)) * wWall * wNear;
     if (gWearK.y >= 0.0) { /* a curtain of streaks below the top of a wall */
       float wTp = mix(1.3, 3.4, wS), wW = gWearK.y / wTp;
       float wCu = textureGrad(tWear, vec2(wU.x / 5.1 + 0.57, clamp(wW * 0.8, 0.004, 0.9)), wUx / 5.1, vec2(wUy.x / 5.1, wUy.y * 0.8 / wTp)).b * (1.0 - smoothstep(0.85, 1.05, wW));
       wC *= 1.0 - wK * 0.46 * wCu * wWall * (1.0 - 0.5 * wGlass);
     }
     /* dust lies on what slopes */ wDu = max(wDu, 0.5 * smoothstep(0.25, 0.7, wN.y) * (0.5 + wA.r));
   } else if (wN.y > 0.0) {
     /* floors: dust in drifts, stains and spots */
     wDu = 0.55 * smoothstep(0.36, 0.6, wS * 0.8 + wA.r * 0.2) * wUp;
     wC *= 1.0 - wK * 0.36 * wA.a * wUp * (1.0 - smoothstep(60.0, 140.0, vViewPosition.z));
   }
   wDu *= wK * (1.0 - 0.6 * wGlass);
   wC = mix(wC, wDust * (0.8 + 0.36 * wA.r), wDu);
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
