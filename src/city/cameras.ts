/** The street cameras of a city (City.cameras): where the poles of the loaded tiles stand, their red lights in one draw call, and the switch with which a mission turns them off. Where they stand and what is real: world/valley/camline.ts. Their shape: s_cam in world/town/street/draw.ts. */
import * as THREE from 'three';
import type { Game } from '../core/types';
import { EYE } from '../world/valley/camline';
/** x, z: the pole, y: its foot; yaw: the way its arm points, to the road. The cameras hang 6.4 m up and look along the road both ways. */
export interface CameraPole {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
const tiles = new Map<number, Float32Array>(),
  dead = { value: 0 };
let poles: readonly CameraPole[] = [];
export const cameras = {
  /** The poles of the tiles that are here. The list is made anew only when a tile comes or goes. */
  poles: () => poles,
  /** Share of the poles without a red light, 0 to 1, in the whole city and in tiles that come later: always the same poles for the same number. */
  get dead() {
    return dead.value;
  },
  set dead(v: number) {
    dead.value = Math.min(1, Math.max(0, v));
  },
};
/** The number of a pole, 0 to under 1: it is dead when `dead` is above it. */
const luck = (x: number, z: number) => {
  const s = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(z * 4) * 78.233) * 43758.5453;
  return Math.min(0.9999, s - Math.floor(s));
};
function shape() {
  const p: number[] = [],
    a: number[] = [];
  for (const { x, y, z, yaw } of poles) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const way of [1, -1]) {
      const [u, h, v] = EYE(way);
      p.push(x + c * u + s * v, y + h, z - s * u + c * v);
      a.push(way * c, -way * s, luck(x, z));
    }
  }
  /* never empty, so that its shader is made while the game loads */ if (!p.length) for (let i = 0; i < 3; i++) (p.push(0, -900, 0), a.push(1, 0, 0));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aEye', new THREE.Float32BufferAttribute(a, 3));
  return g;
}
/** Draws the red lights. Gives back what to call in each picture. */
export function redLights(g: Game) {
  const m = new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false });
  m.customProgramCacheKey = () => 'cameraeyes';
  m.onBeforeCompile = (s) => {
    s.uniforms.uDead = dead;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aEye; varying vec4 vEye; uniform float gNight,uDead;')
      .replace(
        'gl_PointSize = size;',
        /* glsl */ `float dd=length(mvPosition.xyz), nt=smoothstep(.02,.35,gNight);
        /* seen from before the lens only, and a little nearer than it is, or its own housing would hide it far away */ float on=step(uDead,aEye.z)*smoothstep(.02,.25,dot(normalize((cameraPosition-position).xz),aEye.xy))*(1.-smoothstep(170.,220.,dd));
        gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.-(.02+dd*.002)/dd),1.); gl_PointSize=clamp(24./dd,1.6,5.)*(1.+.5*nt);
        vEye=vec4(mix(vec3(.8,.03,.02),vec3(3.2,.12,.06),nt),on*mix(.55,1.,nt)*clamp(80./dd,.3,1.)); if(on<.004) gl_Position=vec4(2.,2.,2.,1.);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vEye;')
      .replace('#include <color_fragment>', 'diffuseColor=vec4(vEye.rgb,vEye.a*smoothstep(1.,.35,length(gl_PointCoord-.5)*2.));');
  };
  const o = new THREE.Points(shape(), m);
  o.name = 'cameraeyes';
  o.renderOrder = 3;
  o.frustumCulled = o.matrixAutoUpdate = false;
  g.scene.add(o);
  g.engine.adopt(o);
  g.world.live.on('cams', (l, key, on) => {
    if (on) tiles.set(key, l);
    else tiles.delete(key);
    poles = [...tiles.values()].flatMap((a) => Array.from({ length: a.length / 4 }, (_, i) => ({ x: a[i * 4], y: a[i * 4 + 1], z: a[i * 4 + 2], yaw: a[i * 4 + 3] })));
    o.geometry.dispose();
    o.geometry = shape();
  });
  return () => void (o.visible = poles.length > 0 && !g.world.blackout);
}
