import * as THREE from 'three';
/** Material of meshes that only cast shadows: the camera never draws them. */
export const SHADE = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
SHADE.visible = false;
SHADE.name = 'shade';
SHADE.userData.adopted = true;
/** The renderer lists what the camera sees first and draws shadow maps after that, so the material is on only in between. */
export function shadePass(r: THREE.WebGLRenderer) {
  const s = r.shadowMap as unknown as { render: (...a: unknown[]) => void },
    draw = s.render;
  s.render = (...a) => {
    SHADE.visible = true;
    draw.apply(s, a);
    SHADE.visible = false;
  };
}
