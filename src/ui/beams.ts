import * as THREE from 'three';
import type { Game, V3 } from '../core/types';
import { KIND } from './mapdraw';
/** Ground ring with kilim teeth and a soft column of light. */
export class Beams {
  private list = new Map<string, { o: THREE.Group; pos: V3 | (() => V3) }>();
  private ring = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private tube = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0);
  private mats = new Map<string, THREE.ShaderMaterial[]>();
  constructor(private g: Game) {}
  private mat(kind: string) {
    let m = this.mats.get(kind);
    if (m) return m;
    const col = new THREE.Color(KIND[kind] ?? KIND.objective).multiplyScalar(1.5);
    const base = {
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      uniforms: { c: { value: col }, t: this.g.engine.uniforms.gTime, f: { value: 1 } },
    };
    const vs = 'varying vec2 v; varying float z; void main(){ v=uv; vec4 q=modelViewMatrix*vec4(position,1.); z=-q.z; gl_Position=projectionMatrix*q; }';
    m = [
      new THREE.ShaderMaterial({
        ...base,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        vertexShader: vs,
        fragmentShader: `varying vec2 v; varying float z; uniform vec3 c; uniform float t; void main(){ vec2 p=v*2.-1.; float r=length(p), a=atan(p.y,p.x)/6.2831853+t*.012; float s=abs(fract(a*16.)-.5)*2.; float q=floor(s*4.)/4.; float band=step(.74+.16*q,r)*step(r,.93)+step(.95,r)*step(r,.99); gl_FragColor=vec4(c,(band*.85+(1.-smoothstep(0.,1.,r))*.12)*smoothstep(.8,2.6,z)); if(gl_FragColor.a<.01) discard; }`,
      }),
      new THREE.ShaderMaterial({
        ...base,
        blending: THREE.AdditiveBlending,
        vertexShader: vs,
        fragmentShader: `varying vec2 v; varying float z; uniform vec3 c; uniform float t; void main(){ float a=pow(max(1.-v.y,0.),2.6)*(.3+.05*sin(v.y*26.-t*2.))*smoothstep(3.,9.,z); gl_FragColor=vec4(c*a,a); }`,
      }),
    ];
    this.mats.set(kind, m);
    return m;
  }
  private build(kind: string) {
    const [a, b] = this.mat(kind);
    const o = new THREE.Group(),
      r = new THREE.Mesh(this.ring, a),
      t = new THREE.Mesh(this.tube, b);
    r.scale.set(3, 1, 3);
    r.position.y = 0.06;
    t.scale.set(1.12, 7, 1.12);
    for (const m of [r, t]) {
      m.castShadow = m.receiveShadow = false;
      m.renderOrder = 20;
      o.add(m);
    }
    return o;
  }
  /** One of them, to be prepared while the game loads. */
  sample() {
    const o = this.build('objective');
    o.name = 'beam';
    return o;
  }
  add(id: string, pos: V3 | (() => V3), kind: string) {
    this.remove(id);
    const o = this.build(kind);
    this.g.scene.add(o);
    this.list.set(id, { o, pos });
  }
  remove(id: string) {
    const b = this.list.get(id);
    if (b) {
      this.g.scene.remove(b.o);
      this.list.delete(id);
    }
  }
  update(_dt: number, show: boolean) {
    const c = this.g.camera.position;
    for (const { o, pos } of this.list.values()) {
      o.visible = show;
      const p = typeof pos === 'function' ? pos() : pos;
      o.position.copy(p);
      /* the mark may hang over a car, the ring lies on the ground */ const y = this.g.world.floorAt(p.x, p.z, p.y + 0.4);
      if (y < p.y && y > p.y - 2.2) o.position.y = y;
      const d = c.distanceTo(p);
      o.children[1].scale.set(1.12 + d * 0.004, 6 + Math.min(60, d * 0.16), 1.12 + d * 0.004);
    }
  }
}
