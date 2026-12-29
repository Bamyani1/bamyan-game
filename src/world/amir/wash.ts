/** What a swimmer does to the water: rings that run out over it, foam and drops. Two drawings for all of it. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
const RINGS = 40,
  DROPS = 120;
type P = { x: number; y: number; z: number };
/** Pieces that are born, live for a while and make room for the newest. */
class Pieces {
  readonly mesh: THREE.Mesh;
  private at: THREE.InstancedBufferAttribute;
  private how: THREE.InstancedBufferAttribute;
  private more: THREE.InstancedBufferAttribute;
  private i = 0;
  constructor(
    private n: number,
    m: THREE.Material,
    order: number,
  ) {
    const q = new THREE.PlaneGeometry(1, 1),
      geo = new THREE.InstancedBufferGeometry(),
      a = () => new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    geo.index = q.index;
    geo.setAttribute('position', q.attributes.position);
    geo.setAttribute('uv', q.attributes.uv);
    geo.setAttribute('aP', (this.at = a()));
    geo.setAttribute('aH', (this.how = a()));
    geo.setAttribute('aM', (this.more = a()));
    this.at.array.fill(-1e4);
    geo.instanceCount = 1;
    this.mesh = new THREE.Mesh(geo, m);
    this.mesh.name = m.name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }
  add(p: number[], how: number[], more: number[]) {
    const i = this.i;
    this.at.set(p, i * 4);
    this.how.set(how, i * 4);
    this.more.set(more, i * 4);
    for (const a of [this.at, this.how, this.more]) a.needsUpdate = true;
    const g = this.mesh.geometry as THREE.InstancedBufferGeometry;
    g.instanceCount = Math.max(g.instanceCount, i + 1);
    this.i = (i + 1) % this.n;
  }
}
export class Wash {
  readonly root = new THREE.Group();
  private t = { value: 0 };
  private rings: Pieces;
  private air: Pieces;
  constructor(private g: Game) {
    this.root.name = 'wash';
    const flat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false, name: 'rings' });
    /* aP: place and birth. aH: size, growth in m/s, life, strength. aM.x: 1 foam, .y: its own chance */ flat.onBeforeCompile = (s) => {
      s.uniforms.uT = this.t;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aP,aH,aM; uniform float uT; varying vec4 vR; varying vec3 vK,vG;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
        .replace(
          '#include <begin_vertex>',
          'float a=uT-aP.w, u=clamp(a/max(aH.z,.01),0.,1.), size=(aH.x+aH.y*a*(1.-.35*u))*step(u,.999); vR=vec4((uv-.5)*2.,u,aH.w); vK=vec3(aM.xy,size); vec3 transformed=aP.xyz+vec3(position.x,.004+.004*aM.y,-position.y)*2.*size; vG=transformed;',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uT; varying vec4 vR; varying vec3 vK,vG; float wh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1.,0.)),f.x),mix(wh(i+vec2(0.,1.)),wh(i+1.),f.x),f.y); }',
        )
        .replace(
          '#include <map_fragment>',
          /* glsl */ `float r=length(vR.xy), gone=(1.-vR.z)*(1.-vR.z)*smoothstep(0.,.08,vR.z);
          if(vK.x>.5){ vec2 q=vR.xy*vK.z+vK.y*37.; q+=.05*vec2(wn(q*9.+uT*.7),wn(q*9.+5.-uT*.6)); float n=wn(q*7.)*.5+wn(q*19.)*.3+wn(q*47.)*.2, cell=abs(wn(q*26.)-.5)*2.; /* bubbles that hold together in threads and tear apart */
            diffuseColor.a=smoothstep(.50+.22*vR.z,.80,n+.30*(1.-r))*(1.-.75*smoothstep(.15,.6,cell)*vR.z)*smoothstep(1.,.45,r)*gone*vR.w*.38; }
          else { /* three waves run out behind each other; only the sides turned to the eye or away from it mirror something else than the flat water does */
            float d=(.86-r)*vK.z, l=.07+.03*vK.z, w=6.283*d/l, h=cos(w)*smoothstep(-.3*l,.1*l,d)*exp(-max(d,0.)/(l*1.1))*smoothstep(1.,.95,r); vec2 to=normalize(cameraPosition.xz-vG.xz); float side=dot(normalize(vec2(vR.x,-vR.y)+1e-4),to); h*=side*(.45+1.1*wn(vG.xz*3.+vK.y*9.));
            diffuseColor.rgb=mix(vec3(.0,.05,.09),vec3(.62,.76,.86),step(0.,h)); diffuseColor.a=min(.5,abs(h)*(h>0.?.38:.5))*gone*vR.w; }`,
        );
    };
    const drop = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false, name: 'drops' });
    /* aP: place and birth. aH: speed and size. aM.x: life */ drop.onBeforeCompile = (s) => {
      s.uniforms.uT = this.t;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aP,aH,aM; uniform float uT; varying vec3 vR;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `float a=uT-aP.w, on=step(0.,a)*step(a,aM.x); vec3 v=aH.xyz-vec3(0.,9.8*a,0.), mid=aP.xyz+aH.xyz*a-vec3(0.,4.9*a*a,0.); vR=vec3(uv-.5,on);
          vec3 eye=normalize(cameraPosition-mid), up=normalize(v+vec3(0.,.001,0.)), side=normalize(cross(up,eye)); vec3 transformed=mid+(side*position.x+up*position.y*(1.+.22*length(v)))*aH.w*on;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vR;')
        .replace('#include <map_fragment>', 'float r=length(vR.xy)*2.; diffuseColor.a=.7*smoothstep(1.,.35,r)*vR.z; diffuseColor.rgb*=vec3(.8,.9,.95)*(.75+.5*smoothstep(0.,.4,vR.y));');
    };
    this.rings = new Pieces(RINGS, flat, 6);
    this.air = new Pieces(DROPS, drop, 8);
    this.root.add(this.rings.mesh, this.air.mesh);
  }
  update() {
    this.t.value = this.g.time;
  }
  ring(p: P, y: number, size: number, grow: number, k: number) {
    this.rings.add([p.x, y, p.z, this.t.value], [size, grow, 1.7, k], [0, Math.random(), 0, 0]);
  }
  foam(p: P, y: number, size: number) {
    this.rings.add([p.x, y, p.z, this.t.value], [size * 0.6, size * 0.35, 1.8, 1], [1, Math.random(), 0, 0]);
  }
  /** Thrown up from there with about this speed, m/s. */
  drops(p: P, n: number, v: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        out = v * (0.15 + 0.45 * Math.random()),
        up = v * (0.5 + 0.7 * Math.random()),
        s = n > 1 ? 0.25 * v ** 0.5 * Math.random() : 0.05;
      this.air.add(
        [p.x + Math.sin(a) * s, p.y, p.z + Math.cos(a) * s, this.t.value],
        [Math.sin(a) * out, n > 1 ? up : 0, Math.cos(a) * out, 0.012 + 0.025 * Math.random() * Math.min(1.4, v)],
        [n > 1 ? up / 4.9 : 0.42, 0, 0, 0],
      );
    }
  }
}
