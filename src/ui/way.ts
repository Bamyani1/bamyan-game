import * as THREE from 'three';
import type { Game } from '../core/types';
import { calm } from './index';
type P2 = [number, number];
const MOST = 14;
/** What is left of a way from where somebody stands: from the nearest point on it to its end, and how far he is beside it. */
export function ahead(way: P2[], x: number, z: number): { rest: P2[]; off: number } {
  let off = Infinity,
    at = 0,
    p: P2 = way[0];
  for (let i = 0; i + 1 < Math.min(way.length, 60); i++) {
    const [ax, az] = way[i],
      ux = way[i + 1][0] - ax,
      uz = way[i + 1][1] - az,
      k = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))),
      q: P2 = [ax + ux * k, az + uz * k],
      d = Math.hypot(q[0] - x, q[1] - z);
    if (d < off - 0.5) {
      off = d;
      at = i;
      p = q;
    }
  }
  return { rest: way.length > 1 ? [p, ...way.slice(at + 1)] : way, off };
}
export const long = (w: P2[]) => {
  let d = 0;
  for (let i = 1; i < w.length; i++) d += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]);
  return d;
};
/** The way to a far goal, as arrows on the ground in front of the player. They stand still: he passes them. */
export class Way {
  private mesh: THREE.InstancedMesh;
  private a = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);
  private o = new THREE.Object3D();
  constructor(private g: Game) {
    /* a dark edge below, the colour on top: it has to be seen on pale dust and on black asphalt */ const chevron = (e: number) =>
      new THREE.Shape(
        [
          [-0.8 - e, -0.34 - e],
          [0, 0.36 - e * 1.3],
          [0.8 + e, -0.34 - e],
          [0.8 + e, 0.02 + e],
          [0, 0.72 + e * 1.4],
          [-0.8 - e, 0.02 + e],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
      );
    const geo = new THREE.ShapeGeometry([chevron(0.1), chevron(0)]).rotateX(Math.PI / 2);
    geo.setAttribute('top', new THREE.BufferAttribute(new Float32Array(12).fill(1, 6), 1));
    geo.setAttribute('a', this.a);
    this.a.setUsage(THREE.DynamicDrawUsage);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      uniforms: { c: { value: new THREE.Color('#ffa81c').multiplyScalar(1.5) } },
      vertexShader:
        'attribute float a, top; varying vec2 v; void main(){ v=vec2(a,top); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform vec3 c; void main(){ gl_FragColor=vec4(mix(vec3(.05,.03,.02),c,v.y),v.x*mix(.6,1.,v.y)); }',
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, MOST);
    this.mesh.name = 'goal-way';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.visible = false;
  }
  /** Prepared while the game loads. */
  sample() {
    const m = this.mesh.clone();
    m.name = 'way-sample';
    m.visible = true;
    m.count = 1;
    return m;
  }
  update(way: P2[], on: boolean) {
    const g = this.g,
      m = this.mesh,
      P = g.player,
      car = P.vehicle;
    if (!m.parent) g.scene.add(m);
    m.visible = on && way.length > 1;
    if (!m.visible) return;
    const { rest, off } = ahead(way, P.position.x, P.position.z);
    if (off > 45) {
      m.visible = false;
      return;
    }
    if (off > 2) rest.unshift([P.position.x, P.position.z]); /* first to the road */
    const all = long(rest),
      gap = car ? 8 : 4,
      near = car ? 5 + Math.min(14, Math.abs(car.speed) * 0.7) : 2.5,
      far = car ? 90 : 40,
      beat = calm() ? 0 : 0.3;
    let n = 0;
    let i = 1,
      d = 0;
    for (let r = Math.floor((all - near) / gap) * gap; r > 1 && n < MOST; r -= gap) {
      const want = all - r;
      if (want > far) break;
      let l = Math.hypot(rest[i][0] - rest[i - 1][0], rest[i][1] - rest[i - 1][1]);
      while (d + l < want && i < rest.length - 1) {
        d += l;
        i++;
        l = Math.hypot(rest[i][0] - rest[i - 1][0], rest[i][1] - rest[i - 1][1]);
      }
      const k = Math.min(1, (want - d) / (l || 1)),
        ux = (rest[i][0] - rest[i - 1][0]) / (l || 1),
        uz = (rest[i][1] - rest[i - 1][1]) / (l || 1),
        x = rest[i - 1][0] + ux * l * k,
        z = rest[i - 1][1] + uz * l * k,
        y0 = g.world.heightAt(x - ux * 0.5, z - uz * 0.5),
        y1 = g.world.heightAt(x + ux * 0.5, z + uz * 0.5);
      this.o.position.set(x, (y0 + y1) / 2 + 0.07, z);
      this.o.rotation.set(-Math.atan2(y1 - y0, 1), Math.atan2(ux, uz), 0, 'YXZ');
      /* long, because he sees them from low down */ this.o.scale.set(car ? 1.9 : 0.9, 1, car ? 4 : 1.5);
      this.o.updateMatrix();
      m.setMatrixAt(n, this.o.matrix);
      this.a.array[n++] =
        (0.95 - beat + beat * Math.cos(want * 0.16 - g.time * 5)) * Math.min(1, (want - near + 1) / 2) * Math.min(1, (far - want) / (far * 0.35));
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = this.a.needsUpdate = true;
  }
}
