import * as THREE from 'three';
import { DYES } from '../../actors/jan';
import type { GunView } from './gun';
/** Arms and gun have a lens of their own and lie in the front 2 % of the depth, in the same scene and the same drawing as everything else: so lamps light them like people, and no wall ever cuts into them. */
const SLICE = 0.02,
  NEAR = 0.01,
  FAR = 4;
/** Dark things throw back a little light everywhere, so that they are never a black hole at night; the paler a thing is the less, or it glows. */
const LIFT = `
 vec3 lift = diffuseColor.rgb * 0.018 / (0.018 + dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)));`;
/** Bare steel is not white, and the wood is brown, not red. */
const STEEL = `
 float top = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), pure = 1.0 - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / max(top, 1e-4);
 diffuseColor.rgb *= 1.0 - 0.62 * uTip.w * smoothstep(0.05, 0.2, top) * (1.0 - smoothstep(0.12, 0.3, pure)) * (1.0 - vTip);
 diffuseColor.g += uWood * smoothstep(0.55, 0.8, pure) * max(0.0, diffuseColor.r - diffuseColor.g);`;
/** The lower third of the picture of his arms is the wool of the jacket, up to the leather of the cuff: it has the colour that he bought. For Laila all of it is her black denim. */
const WOOL = `
 if (pSleeve.a > 0.0 && vMapUv.y > 0.667 && vMapUv.x < pCuff) diffuseColor.rgb = pSleeve.rgb * min(2.6, pow(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / pSleeve.a, 0.7));`;
const DENIM = new THREE.Vector4(0.024, 0.022, 0.022, 0.0363),
  SLEEVE = { value: DYES.value[0] },
  CUFF = { value: 0.895 };
/** Whose arms they are. */
export function wears(who: string) {
  const her = who === 'roya';
  SLEEVE.value = her ? DENIM : DYES.value[0];
  CUFF.value = her ? 2 : 0.895;
}
export class Layer {
  private u = {
    uLens: { value: new THREE.Vector4(1, 0, 0, 0) },
    uSpot: { value: new THREE.Vector3() },
    uTip: { value: new THREE.Vector4() },
    uWood: { value: 0 },
  };
  constructor({ tip, dull, wood }: GunView) {
    this.u.uTip.value.set(tip.z, tip.half, tip.y, dull);
    this.u.uWood.value = wood;
  }
  /** how much bigger the world's lens draws than theirs */ private k = 1;
  /** where the sun's shadow is read for all of it */ get spot() {
    return this.u.uSpot.value;
  }
  /** `worn`: the arms, not the gun. */
  dress(m: THREE.MeshStandardMaterial, worn = false) {
    m.defines = { ...(m.defines ?? {}), SHADOW_SHIFT: '(uSpot - gSp)' };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, { pSleeve: SLEEVE, pCuff: CUFF });
      s.vertexShader =
        'uniform vec4 uLens, uTip; varying float vTip;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n gl_Position.xy *= uLens.x; gl_Position.z = uLens.w * (uLens.y * mvPosition.z + uLens.z) - (1.0 - uLens.w) * gl_Position.w;\n vTip = ' +
            (worn ? '0.0;' : 'step(uTip.x, position.z) * step(abs(position.x), uTip.y) * smoothstep(uTip.z - 0.1, uTip.z + 0.1, position.y);'),
        );
      s.fragmentShader =
        'uniform vec4 pSleeve; uniform float pCuff; uniform vec3 uSpot; uniform vec4 uTip; uniform float uWood; varying float vTip;\n' +
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.68, 0.55), vTip);' + (worn ? WOOL : STEEL) + LIFT,
          )
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += lift + diffuseColor.rgb * 0.035 * vTip;');
    };
    m.customProgramCacheKey = () => (worn ? 'own_arms_skin' : 'own_arms');
  }
  /** Both lenses, degrees high. */
  set(world: number, own: number) {
    const t = Math.PI / 360;
    this.k = Math.tan(world * t) / Math.tan(own * t);
    this.u.uLens.value.set(this.k, -(FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR), SLICE);
  }
  /** A place on the gun, in the space of the camera, becomes the place where the world's lens shows the same spot of the picture. */
  seen(p: THREE.Vector3) {
    p.x *= this.k;
    p.y *= this.k;
    return p;
  }
}
