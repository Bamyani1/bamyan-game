import * as THREE from 'three';
import type { Car } from './car';
const MAX = 48;
/** The dark under a car: no sky reaches the ground there, least of all where the tyres stand. One draw for all cars near the eye; without it they seem to float. */
export class Under {
  mesh: THREE.InstancedMesh;
  private n = 0;
  private size = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private feet = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private m = new THREE.Matrix4();
  private at = new THREE.Vector3();
  constructor(scene: THREE.Object3D) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    g.setAttribute('aS', this.size);
    g.setAttribute('aF', this.feet);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
      vertexShader: /* glsl */ `attribute vec4 aS, aF; varying vec2 vP; flat varying vec4 vS, vF; varying float vFar;
      void main(){ vP=position.xz*(aS.xy+.7); vS=aS; vF=aF; vec4 p=viewMatrix*modelMatrix*instanceMatrix*vec4(vP.x,0.,vP.y,1.); vFar=-p.z; gl_Position=projectionMatrix*p; }`,
      fragmentShader: /* glsl */ `varying vec2 vP; flat varying vec4 vS, vF; varying float vFar;
      float foot(vec2 c, float w){ vec2 q=(abs(vP-c)-vec2(w*.4,.07))/vec2(w*.55+.05,.17); return smoothstep(1.,.0,length(max(q,0.))); }
      void main(){ vec2 q=abs(vP)-vS.xy+.35; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.35, soft=vS.z*.9+.12; float a=.84*smoothstep(soft,-soft*1.6,d);
        float t=max(max(foot(vec2(vF.x,vF.y),vF.w),foot(vec2(-vF.x,vF.y),vF.w)),max(foot(vec2(vF.x,vF.z),vF.w),foot(vec2(-vF.x,vF.z),vF.w))); a=1.-(1.-a)*(1.-.88*t);
        gl_FragColor=vec4(0.,0.,0.,a*vS.w*smoothstep(75.,50.,vFar)); if(gl_FragColor.a<.004) discard; }`,
    });
    this.mesh = new THREE.InstancedMesh(g, mat, MAX);
    this.mesh.name = 'veh_under';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }
  begin() {
    this.n = 0;
  }
  /** `low`: height of the floor of the car over the ground, m. */
  add(c: Car, wheels: { pos: THREE.Vector3; front: boolean }[], drop: number[], low: number) {
    if (this.n >= MAX || c.onGround < 0.4 || c.up.y < 0.6) return;
    const f = wheels.find((w) => w.front) ?? wheels[0],
      r = wheels.find((w) => !w.front) ?? wheels[0],
      i = this.n++;
    const y = drop.reduce((s, q) => s + q, 0) / Math.max(1, drop.length); /* how far the wheels hang below their rest */
    this.at.set(0, 0.014 - Math.max(-0.15, Math.min(0.15, y)), 0);
    this.m.copy(c.root.matrixWorld);
    this.at.applyMatrix4(c.root.matrixWorld);
    this.m.setPosition(this.at);
    this.mesh.setMatrixAt(i, this.m);
    this.size.setXYZW(i, c.model.hw, c.model.hl, low, 1);
    this.feet.setXYZW(i, Math.abs(f.pos.x), f.pos.z, r.pos.z, 0.26);
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = this.size.needsUpdate = this.feet.needsUpdate = this.n > 0;
  }
}
