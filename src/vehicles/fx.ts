import * as THREE from 'three';
import { press } from '../world/tracks';
import { lamps } from './beam';
import { SEAT } from './model';
import { Under } from './under';
import type { Game } from '../core/types';
/** GPU particles in a ring buffer: position and size are functions of age, so the CPU only writes a particle once. */
const MAX = 3600;
export type Puff = 'dust' | 'smoke' | 'exhaust' | 'fire' | 'water' | 'spark' | 'clod' | 'tyre' | 'snow' | 'crumb';
const KIND: Record<Puff, { c: [number, number, number]; grow: number; life: number; drag: number; rise: number; a: number; glow: number; wind: number }> = {
  dust: { c: [0.66, 0.53, 0.385], grow: 1.9, life: 3.8, drag: 1.6, rise: 0.4, a: 0.5, glow: 0, wind: 0.8 },
  smoke: { c: [0.045, 0.042, 0.04], grow: 1.3, life: 3.2, drag: 0.9, rise: 1.9, a: 0.5, glow: 0, wind: 0.9 },
  tyre: { c: [0.78, 0.78, 0.8], grow: 2.6, life: 3, drag: 1.5, rise: 0.7, a: 0.62, glow: 0, wind: 0.8 },
  exhaust: { c: [0.2, 0.2, 0.21], grow: 0.8, life: 0.9, drag: 2.5, rise: 0.5, a: 0.14, glow: 0, wind: 0.6 },
  fire: { c: [1, 0.27, 0.04], grow: -0.5, life: 0.6, drag: 1, rise: 2.9, a: 0.42, glow: 1, wind: 0.5 },
  water: { c: [0.8, 0.85, 0.88], grow: 0.9, life: 0.75, drag: 0.6, rise: -6.5, a: 0.4, glow: 0, wind: 0 },
  spark: { c: [1, 0.6, 0.2], grow: -0.05, life: 0.4, drag: 0.6, rise: -7, a: 1, glow: 1, wind: 0 },
  clod: { c: [0.2, 0.15, 0.1], grow: 0, life: 0.8, drag: 0.3, rise: -9, a: 0.95, glow: 0, wind: 0 },
  snow: { c: [0.9, 0.94, 1], grow: 1.1, life: 1.1, drag: 2.4, rise: -1.5, a: 0.5, glow: 0, wind: 0.6 },
  crumb: { c: [0.92, 0.95, 1], grow: 0, life: 0.7, drag: 0.4, rise: -9, a: 0.95, glow: 0, wind: 0 },
};
export class Fx {
  private p0 = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private v0 = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private c0 = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private q0 = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private r0 = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private i = 0;
  private lo = MAX;
  private hi = -1;
  private mat: THREE.ShaderMaterial;
  private t = 0;
  private skid: THREE.Mesh;
  private sp: THREE.BufferAttribute;
  private sc: THREE.BufferAttribute;
  private si = 0;
  private sk = 2400;
  private sdirty = false;
  private flare: THREE.InstancedMesh;
  private fn = 0;
  spot: THREE.SpotLight;
  under: Under;
  private fm = new THREE.Matrix4();
  private fc = new THREE.Color();
  private amb = new THREE.Color();
  constructor(private g: Game) {
    const geo = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    geo.setAttribute('position', q.attributes.position);
    geo.setIndex(q.index);
    const at: [string, THREE.InstancedBufferAttribute][] = [
      ['p0', this.p0],
      ['v0', this.v0],
      ['c0', this.c0],
      ['q0', this.q0],
      ['r0', this.r0],
    ];
    for (const [n, a] of at) {
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(n, a);
    }
    geo.instanceCount = MAX;
    this.v0.array.fill(-1);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquation: THREE.AddEquation,
      uniforms: {
        puffs: { value: puffs() },
        now: { value: 0 },
        wind: g.engine.uniforms.gWind,
        sunDir: g.engine.uniforms.gSunDir,
        sun: { value: new THREE.Color() },
        amb: { value: this.amb },
        cab: SEAT,
      },
      vertexShader: /* glsl */ `attribute vec4 p0,v0,c0,q0,r0; uniform float now,cab; uniform vec2 wind; varying vec2 vU; varying vec4 vC; varying float vG,vY,vS,vR; varying vec3 vW; 
      void main(){ float age=now-p0.w, life=v0.w, t=age/life; if(life<=0.||t<0.||t>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float dr=r0.x; vec3 p=p0.xyz+v0.xyz*(1.-exp(-dr*age))/dr; p.y+=r0.y>0.?r0.y*age*(.4+.6*t):.5*r0.y*age*age; p.xz+=wind*r0.z*age*min(1.,age*.7); p.y=max(p.y,q0.w+.02);
        float sz=max(.02,q0.x+q0.y*sqrt(max(age,0.))); float an=q0.z+age*(fract(q0.z*7.)-.5)*.9; vec2 u=position.xy; vec2 r=vec2(u.x*cos(an)-u.y*sin(an),u.x*sin(an)+u.y*cos(an)); vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=r*sz; gl_Position=projectionMatrix*mv; vW=(vec4(mv.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz;
        vU=u*2.; vC=vec4(c0.rgb,c0.a*smoothstep(0.,min(.22,.15*life),age)*pow(1.-t,1.4)*smoothstep(.3+.3*sz,1.2+1.3*sz,-mv.z)*smoothstep(1.6*cab,2.4*cab+.001,-mv.z)); /* a cloud fades before it fills the whole view */ vG=r0.w; vY=q0.w; vS=sz; vR=q0.z; }`,
      fragmentShader: /* glsl */ `uniform sampler2D puffs; uniform vec3 sunDir,sun,amb; varying vec2 vU; varying vec4 vC; varying float vG,vY,vS,vR; varying vec3 vW;
      void main(){ float d=dot(vU,vU); if(d>1.) discard; float ns=texture2D(puffs,vU*.125+vec2(vR*1.37,vR*.73)).r; float a=vC.a*smoothstep(1.,.1,d+(.5-ns)*.75)*smoothstep(-.02,min(.7,.35*vS),vW.y-vY); a*=mix(1.,(1.-d)*(.35+ns),vG); if(a<.003) discard;
        vec3 nn=normalize(vec3(vU,sqrt(max(0.,1.-d))+.25)); vec3 s=(viewMatrix*vec4(sunDir,0.)).xyz; float df=clamp(dot(nn,s)*.5+.5,0.,1.); vec3 vd=normalize(vW-cameraPosition); float fw=pow(max(dot(vd,sunDir),0.),6.); vec3 c=vC.rgb*(sun*(df*df*.62+.12+fw*.9)*.3183+amb*.8); c=mix(c,vC.rgb*(3.+5.*ns),vG); gl_FragColor=vec4(c*a,a*(1.-.75*vG)); }`,
    });
    const m = new THREE.Mesh(geo, this.mat);
    m.frustumCulled = false;
    m.renderOrder = 5;
    m.name = 'veh_fx';
    g.scene.add(m);
    const sg = new THREE.BufferGeometry();
    this.sp = new THREE.BufferAttribute(new Float32Array(this.sk * 12), 3);
    this.sc = new THREE.BufferAttribute(new Float32Array(this.sk * 16), 4);
    const nr = new Float32Array(this.sk * 12);
    for (let i = 1; i < nr.length; i += 3) nr[i] = 1;
    sg.setAttribute('position', this.sp);
    sg.setAttribute('color', this.sc);
    sg.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
    const ix = new Uint32Array(this.sk * 6);
    for (let i = 0; i < this.sk; i++) ix.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1], i * 6);
    sg.setIndex(new THREE.BufferAttribute(ix, 1));
    this.skid = new THREE.Mesh(
      sg,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
      }),
    );
    this.skid.frustumCulled = false;
    this.skid.receiveShadow = true;
    this.skid.renderOrder = 1;
    this.skid.name = 'veh_skid';
    g.scene.add(this.skid);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const cx = cv.getContext('2d')!;
    const gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff');
    for (const [s, v] of [
      [0.1, 0.5],
      [0.25, 0.2],
      [0.45, 0.07],
      [0.7, 0.018],
    ])
      gr.addColorStop(s, `rgba(255,255,255,${v})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr;
    cx.fillRect(0, 0, 64, 64);
    this.flare = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      160,
    );
    this.flare.frustumCulled = false;
    this.flare.count = 0;
    this.flare.renderOrder = 6;
    this.flare.castShadow = false;
    this.flare.setColorAt(0, new THREE.Color(1, 1, 1));
    g.scene.add(this.flare);
    this.under = new Under(g.scene);
    this.spot = lamps();
    g.scene.add(this.spot, this.spot.target);
  }
  /** `sunny` 0..1: direct light at the source. */
  puff(k: Puff, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, alpha = 1, sunny = 1, ground = -1e4, life = 1) {
    const d = KIND[k],
      i = this.i;
    this.i = (i + 1) % MAX;
    const j = 0.85 + Math.random() * 0.3,
      s = d.glow ? 1 : 0.35 + 0.65 * sunny;
    this.p0.setXYZW(i, x, y, z, this.t);
    this.v0.setXYZW(i, vx, vy, vz, d.life * life * (0.75 + Math.random() * 0.5));
    this.c0.setXYZW(i, d.c[0] * j * s, d.c[1] * j * s, d.c[2] * j * s, d.a * alpha);
    this.q0.setXYZW(i, size * j, d.grow * (0.7 + Math.random() * 0.6) * Math.min(1.4, 0.5 + size), Math.random() * 6.28, ground);
    this.r0.setXYZW(i, d.drag, d.rise, d.wind, d.glow);
    this.lo = Math.min(this.lo, i);
    this.hi = Math.max(this.hi, i);
  }
  /** One piece of tyre track between two wheel positions. */
  track(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, r: number, gr: number, b: number, a: number) {
    if (this.g.sky.lie > 0.15) return press(ax, az, bx, bz, w * 2.4, Math.min(1, 0.7 + a));
    const dx = bx - ax,
      dz = bz - az,
      l = Math.hypot(dx, dz) || 1,
      nx = (-dz / l) * w,
      nz = (dx / l) * w,
      o = this.si * 4;
    this.si = (this.si + 1) % this.sk;
    const hy = (x: number, z: number, y: number) => {
      const h = this.g.world.heightAt(x, z);
      return (Math.abs(h - y) < 0.3 ? h : y) + 0.025;
    };
    this.sp.setXYZ(o, ax + nx, hy(ax + nx, az + nz, ay), az + nz);
    this.sp.setXYZ(o + 1, ax - nx, hy(ax - nx, az - nz, ay), az - nz);
    this.sp.setXYZ(o + 2, bx + nx, hy(bx + nx, bz + nz, by), bz + nz);
    this.sp.setXYZ(o + 3, bx - nx, hy(bx - nx, bz - nz, by), bz - nz);
    for (let i = 0; i < 4; i++) this.sc.setXYZW(o + i, r, gr, b, a);
    this.sp.addUpdateRange(o * 3, 12);
    this.sc.addUpdateRange(o * 4, 16);
    this.sdirty = true;
  }
  /** Light of the lamps on the road ahead of a car, for all cars the one real lamp cannot serve. */
  addPool(root: THREE.Matrix4, z: number, w: number, k: number) {
    if (this.fn >= 160) return;
    this.fm.copy(root).multiply(POOL.compose(_p1.set(0, 0.07, z + 5.2), FLAT, _s.set(w * 3.4, 11, 1)));
    this.flare.setMatrixAt(this.fn, this.fm);
    this.flare.setColorAt(this.fn++, this.fc.setRGB(0.34 * k, 0.28 * k, 0.19 * k));
  }
  addFlare(p: THREE.Vector3, size: number, r: number, g: number, b: number) {
    if (this.fn >= 160) return;
    const c = this.g.camera;
    this.fm.makeRotationFromQuaternion(c.quaternion).scale(_s.set(size, size, size));
    /* a little nearer, so the car body does not cut the glow */ const dx = c.position.x - p.x,
      dy = c.position.y - p.y,
      dz = c.position.z - p.z,
      k = Math.min(0.45, 0.4 / Math.max(0.1, Math.hypot(dx, dy, dz)));
    this.fm.setPosition(p.x + dx * k, p.y + dy * k, p.z + dz * k);
    this.flare.setMatrixAt(this.fn, this.fm);
    this.flare.setColorAt(this.fn++, this.fc.setRGB(r, g, b));
  }
  begin() {
    this.fn = 0;
    this.under.begin();
  }
  end(dt: number) {
    this.t += dt;
    this.under.end();
    const u = this.mat.uniforms;
    u.now.value = this.t;
    const l = this.g.engine.csm.lights[0];
    u.sun.value.copy(l.color).multiplyScalar(l.intensity);
    const sy = this.g.engine.uniforms.gSunDir.value.y;
    this.amb.setRGB(0.5, 0.56, 0.66).multiplyScalar(Math.max(0.03, Math.min(1, 0.25 + sy * 2) * THREE.MathUtils.smoothstep(sy, -0.1, 0.06)));
    if (this.hi >= 0) {
      for (const a of [this.p0, this.v0, this.c0, this.q0, this.r0]) {
        a.clearUpdateRanges();
        a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4);
        a.needsUpdate = true;
      }
      this.lo = MAX;
      this.hi = -1;
    }
    if (this.sdirty) {
      this.sp.needsUpdate = this.sc.needsUpdate = true;
      this.sdirty = false;
    } else {
      this.sp.clearUpdateRanges();
      this.sc.clearUpdateRanges();
    }
    this.flare.count = this.fn;
    if (this.fn) {
      this.flare.instanceMatrix.needsUpdate = true;
      this.flare.instanceColor!.needsUpdate = true;
    }
  }
  /** 1 when the sun reaches this point over the terrain. */
  sunAt(x: number, y: number, z: number) {
    const d = this.g.engine.uniforms.gSunDir.value;
    if (d.y < 0.01) return 0;
    for (let t = 6; t < 700; t *= 1.28) if (this.g.world.heightAt(x + d.x * t, z + d.z * t) > y + 1 + d.y * t) return 0;
    return 1;
  }
}
const _s = new THREE.Vector3();
/** Soft lumps of two sizes in a tile, 8 x 8 units: working them out for every pixel of every cloud was too dear. */
function puffs() {
  const n = 256,
    d = new Uint8Array(n * n),
    layer = (k: number) => {
      const g = Float32Array.from({ length: k * k }, Math.random);
      return (x: number, y: number) => {
        const u = (x * k) / n,
          v = (y * k) / n,
          i = u | 0,
          j = v | 0,
          a = u - i,
          b = v - j,
          s = a * a * (3 - 2 * a),
          t = b * b * (3 - 2 * b),
          i1 = (i + 1) % k,
          j1 = (j + 1) % k;
        return (g[j * k + i] * (1 - s) + g[j * k + i1] * s) * (1 - t) + (g[j1 * k + i] * (1 - s) + g[j1 * k + i1] * s) * t;
      };
    },
    big = layer(17),
    small = layer(40);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[y * n + x] = 255 * (big(x, y) * 0.6 + small(x, y) * 0.4);
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const POOL = new THREE.Matrix4(),
  FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2),
  _p1 = new THREE.Vector3();
