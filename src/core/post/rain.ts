import * as THREE from 'three';
import { PROBE_GLSL } from './probes';
/** Falling rain and small splashes round the camera: one draw call, all motion on the GPU, none under a roof. */
export class Rain {
  mesh: THREE.Mesh;
  private u: Record<string, THREE.IUniform>;
  constructor(shared: Record<string, THREE.IUniform>) {
    const n = 11000,
      ps = new Float32Array(n * 12),
      id = new Float32Array(n * 16),
      ix = new Uint32Array(n * 6);
    let s = 11;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const a = R(),
        b = R(),
        c = R(),
        d = i % 6 === 5 ? 1 : 0;
      for (let k = 0; k < 4; k++) {
        ps.set([k & 1 ? 0.5 : -0.5, k >> 1, 0], (i * 4 + k) * 3);
        id.set([a, b, c, d], (i * 4 + k) * 4);
      }
      ix.set(
        [0, 1, 2, 1, 3, 2].map((v) => v + i * 4),
        i * 6,
      );
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(ps, 3));
    g.setAttribute('id4', new THREE.BufferAttribute(id, 4));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    this.u = {
      gTime: shared.gTime,
      gWind: shared.gWind,
      gRain: shared.gRain,
      tProbe: shared.tProbe,
      gProbe: shared.gProbe,
      tGroundH: shared.tGroundH,
      gGround: shared.gGround,
      col: { value: new THREE.Color() },
    };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        toneMapped: false,
        vertexShader: /* glsl */ `precision highp sampler3D; attribute vec4 id4; uniform float gTime,gRain; uniform vec2 gWind,gGround; uniform sampler2D tGroundH; varying vec2 vU; varying float vA,vS; ${PROBE_GLSL}
      void main(){ vS=id4.w; vU=position.xy; const float B=24.; vec3 c=cameraPosition; vec3 v=vec3(gWind.x*2.6,-9.5-id4.z*2.,gWind.y*2.6); vec4 m;
        if(id4.w<.5){ vec3 p=vec3(id4.x*B,id4.y*B,id4.z*61.7)+v*gTime; p.y+=id4.z*7.; p=c+mod(p-c,vec3(B))-B*.5; vec3 e=p-c; float d=length(e); vec3 dir=normalize(v), s=normalize(cross(dir,e/max(d,.01))); vec3 q=p+dir*(position.y-.5)*.38+s*position.x*(.0021+.0006*d); vA=(.15+.1*id4.y)*smoothstep(.6,2.,d)*smoothstep(11.5,8.,d)*smoothstep(.12,.55,uGOpen(p,vec3(0.,.5,0.)))*uGFall(p)*step(id4.x*.999,gRain*1.15); m=viewMatrix*vec4(q,1.); }
        else { float t=gTime*2.6+id4.z*7.,k=floor(t); vU.x=vU.x*2.; vec2 r=fract(sin(vec2(k*12.9+id4.x*311.,k*78.2+id4.y*127.))*43758.5)*18.; vec2 xz=c.xz+mod(r-c.xz,vec2(18.))-9.; float h=texture2D(tGroundH,xz/max(gGround.x,1.)+.5).r+.03; float f=fract(t); vec3 p=vec3(xz.x,h,xz.y); float d=distance(p,c); vA=(1.-f)*.3*smoothstep(9.,5.,d)*smoothstep(.12,.55,uGOpen(p+vec3(0.,.4,0.),vec3(0.,.5,0.)))*uGFall(p+vec3(0.,.4,0.))*step(id4.x,gRain)*step(abs(c.y-h),5.); m=viewMatrix*vec4(p,1.); m.xy+=position.xy*vec2(.012+.03*f,.008+.022*sin(f*3.14)); }
        gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*m; }`,
        fragmentShader: `varying vec2 vU; varying float vA,vS; uniform vec3 col; void main(){ float a=vS<.5?smoothstep(0.,.3,vU.y)*smoothstep(1.,.7,vU.y):smoothstep(1.,.2,length(vec2(vU.x,vU.y*2.-1.)));  gl_FragColor=vec4(col,a*vA); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.name = 'rain';
    this.mesh.castShadow = false;
  }
  update(rain: number, light: THREE.Color) {
    this.mesh.visible = rain > 0.02;
    if (this.mesh.visible) this.u.col.value.copy(light).multiplyScalar(1.5);
  }
}
