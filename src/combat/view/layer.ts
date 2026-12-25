import * as THREE from 'three';
/** Arms and gun have a lens of their own and lie in the front 2 % of the depth, in the same scene and the same drawing as everything else: so lamps light them like people, and no wall ever cuts into them. */
const SLICE = 0.02,
  NEAR = 0.01,
  FAR = 4;
export class Layer {
  private u = { uLens: { value: new THREE.Vector4(1, 0, 0, 0) }, uSpot: { value: new THREE.Vector3() }, uLift: { value: new THREE.Color() } };
  /** how much bigger the world's lens draws than theirs */ private k = 1;
  /** where the sun's shadow is read for all of it */ get spot() {
    return this.u.uSpot.value;
  }
  /** a little light that dark cloth throws back everywhere, so that it is never a black hole at night */ get lift() {
    return this.u.uLift.value;
  }
  dress(m: THREE.MeshStandardMaterial) {
    m.defines = { ...(m.defines ?? {}), SHADOW_SHIFT: '(uSpot - gSp)' };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        'uniform vec4 uLens;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n gl_Position.xy *= uLens.x; gl_Position.z = uLens.w * (uLens.y * mvPosition.z + uLens.z) - (1.0 - uLens.w) * gl_Position.w;',
        );
      s.fragmentShader =
        'uniform vec3 uSpot, uLift;\n' +
        s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uLift;');
    };
    m.customProgramCacheKey = () => 'own_arms';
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
