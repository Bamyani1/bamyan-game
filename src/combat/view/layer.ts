import * as THREE from 'three';
/** Arms and gun have a lens of their own and lie in the front 2 % of the depth, in the same scene and the same drawing as everything else: so lamps light them like people, and no wall ever cuts into them. */
const SLICE = 0.02,
  NEAR = 0.01,
  FAR = 4;
/** Only light and dark are kept from the picture of the arms. `dim`: pale cloth needs far less of the lift that dark things get, or it glows at night. */
const SHIRT = `
 float dim = vMapUv.y > 0.465 ? 0.06 : 1.0, lit = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
 if (vMapUv.y > 0.465) diffuseColor.rgb = vec3(0.43, 0.39, 0.3) * clamp(0.45 + lit * 26.0, 0.4, 1.25);`;
/** Bare steel is not white, and the wood is brown, not red. */
const STEEL = `
 float top = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), pure = 1.0 - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / max(top, 1e-4);
 diffuseColor.rgb *= 1.0 - 0.62 * smoothstep(0.05, 0.2, top) * (1.0 - smoothstep(0.12, 0.3, pure)) * (1.0 - vTip);
 diffuseColor.g += 0.24 * smoothstep(0.55, 0.8, pure) * max(0.0, diffuseColor.r - diffuseColor.g);`;
export class Layer {
  private u = { uLens: { value: new THREE.Vector4(1, 0, 0, 0) }, uSpot: { value: new THREE.Vector3() }, uLift: { value: new THREE.Color() } };
  /** how much bigger the world's lens draws than theirs */ private k = 1;
  /** where the sun's shadow is read for all of it */ get spot() {
    return this.u.uSpot.value;
  }
  /** a little light that dark cloth throws back everywhere, so that it is never a black hole at night */ get lift() {
    return this.u.uLift.value;
  }
  /** `worn`: the arms. The sleeves (lower half of their picture) get the cloth of his shirt, the hands his skin. */
  dress(m: THREE.MeshStandardMaterial, worn = false) {
    m.defines = { ...(m.defines ?? {}), SHADOW_SHIFT: '(uSpot - gSp)' };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        'uniform vec4 uLens; varying float vTip;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n gl_Position.xy *= uLens.x; gl_Position.z = uLens.w * (uLens.y * mvPosition.z + uLens.z) - (1.0 - uLens.w) * gl_Position.w;\n vTip = step(63.0, position.z) * step(abs(position.x), 0.3) * smoothstep(13.9, 14.1, position.y);',
        );
      s.fragmentShader =
        'uniform vec3 uSpot, uLift; varying float vTip;\n' +
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.68, 0.55), vTip);' + (worn ? SHIRT : ''),
          )
          .replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (uLift' + (worn ? ' * dim' : '') + ' + 0.035 * vTip);',
          );
    };
    m.customProgramCacheKey = () => (worn ? 'own_arms_shirt' : 'own_arms');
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
