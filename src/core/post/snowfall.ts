import * as THREE from 'three';
import { PROBE_GLSL } from './probes';
/** Falling snow round the camera: one draw call, all motion on the GPU, none under a roof. Two thirds are single flakes close by, the rest a deeper, softer curtain. */
export class Snowfall {
  mesh: THREE.Mesh;
  private u: Record<string, THREE.IUniform>;
  constructor(shared: Record<string, THREE.IUniform>) {
    const n = 9000,
      ps = new Float32Array(n * 12),
      id = new Float32Array(n * 16),
      ix = new Uint32Array(n * 6);
    let s = 23;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const a = R(),
        b = R(),
        c = R(),
        d = R();
      for (let k = 0; k < 4; k++) {
        ps.set([k & 1 ? 1 : -1, k >> 1 ? 1 : -1, 0], (i * 4 + k) * 3);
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
      drift: { value: new THREE.Vector3() },
      gTime: shared.gTime,
      gWind: shared.gWind,
      tProbe: shared.tProbe,
      gProbe: shared.gProbe,
      tGroundH: shared.tGroundH,
      gGround: shared.gGround,
      fall: { value: 0 },
      px: { value: 0.001 },
      col: { value: new THREE.Color() },
    };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        vertexShader: /* glsl */ `precision highp sampler3D; attribute vec4 id4; uniform float gTime,fall,px; uniform vec3 drift; uniform vec2 gGround,gWind; uniform sampler2D tGroundH; varying vec2 vU; varying float vA; ${PROBE_GLSL}
      void main(){ vU=position.xy; float deep=step(.62,id4.w), B=mix(16.,46.,deep); vec3 c=cameraPosition; float k=id4.w*61.; float sp=.75+.5*id4.z; vec3 p=vec3(id4.x,id4.y,id4.z)*B+drift*vec3(1.,sp,1.); /* each flake sways on a way of its own */ float w=1./(1.+length(gWind)); p.x+=sin(gTime*(1.1+id4.y)+k)*.32*w+sin(gTime*2.7+k*3.)*.07; p.z+=cos(gTime*(.9+id4.x)+k*1.7)*.32*w; p=c+mod(p-c,vec3(B))-B*.5; vec3 e=p-c; float d=length(e);
        float h=texture2D(tGroundH,p.xz/max(gGround.x,1.)+.5).r; float r=mix(.007,.016,fract(id4.x*37.))*mix(1.,2.1,deep), q=max(r,px*d*1.); vA=min(1.,r*r/(q*q)*3.)*mix(1.,.8,deep)*smoothstep(.35,1.4,d)*smoothstep(B*.5,B*.36,d)*step(fract(id4.y*91.),fall)*step(h-.05,p.y); if(vA>.01) vA*=smoothstep(.12,.55,uGOpen(p,vec3(0.,.5,0.)))*uGFall(p);
        vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*q; gl_Position=vA<.01?vec4(2.,2.,2.,1.):projectionMatrix*m; }`,
        fragmentShader: `varying vec2 vU; varying float vA; uniform vec3 col; void main(){ float a=smoothstep(1.,.25,length(vU)); gl_FragColor=vec4(col,a*vA); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.name = 'snowfall';
    this.mesh.castShadow = false;
  }
  /** light: colour of the air. fov in degrees, h: lines of the picture. */
  update(snow: number, dt: number, light: THREE.Color, fov: number, h: number) {
    this.mesh.visible = snow > 0.02;
    if (!this.mesh.visible) return;
    const w = this.u.gWind.value as THREE.Vector2,
      d = this.u.drift.value as THREE.Vector3,
      W = 7360;
    /* a whole number of both boxes, so the wrap is not seen; the way fallen is summed up, or a change of wind would throw every flake about */ d.x =
      (d.x + w.x * 2.4 * dt) % W;
    d.z = (d.z + w.y * 2.4 * dt) % W;
    d.y -= dt * (1.15 + 0.35 * w.length());
    this.u.fall.value = Math.min(1, snow * 1.05);
    this.u.px.value = (Math.tan((fov * Math.PI) / 360) * 2) / h;
    (this.u.col.value as THREE.Color).copy(light).multiplyScalar(2.1);
  }
}
