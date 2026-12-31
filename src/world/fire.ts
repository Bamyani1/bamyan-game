import * as THREE from 'three';
import type { Game, LoopHandle, V3 } from '../core/types';
/** Something that burns: `size` is how high the flames stand, `wide` how long the burning edge is, along `yaw`. */
export interface Blaze {
  x: number;
  z: number;
  y?: number;
  size: number;
  wide?: number;
  yaw?: number;
  /** 0 a clean flame, 1 a burning shop */ smoke?: number;
  /** how wide the red light over it is, seen from far away */ sky?: number;
  /** how bright the ground round it gets, 1 if left out: less on pale, open ground */ floor?: number;
}
/** What the picture of a card is, in the first number of `aQ`. The same number is asked for in the shader. */
const FLAME = 0,
  SMOKE = 1,
  EMBER = 2,
  HALO = 3,
  BURST = 4,
  MOST = 1400,
  SHEET = 'fx/fire.avif';
const vertex = /* glsl */ `
attribute vec4 aP, aQ; /* where and which seed; kind, size, life or time of the blast, strength */
uniform float gTime; uniform vec2 gWind; uniform vec3 uNight;
varying vec2 vC, vA, vB; varying vec3 vK, vW; varying vec4 vT;
void cell(float f, vec2 n, vec4 r){ float i=mod(floor(f),n.x*n.y); vec2 c=vec2(mod(i,n.x),floor(i/n.x)); vec2 u=vec2(uv.x,1.-uv.y); vec2 q=r.xy+(c+mix(vec2(.02),vec2(.98),u))/n*r.zw; vA=vec2(q.x,1.-q.y); i=mod(i+1.,n.x*n.y); c=vec2(mod(i,n.x),floor(i/n.x)); q=r.xy+(c+mix(vec2(.02),vec2(.98),u))/n*r.zw; vB=vec2(q.x,1.-q.y); }
void main(){
  float kind=aQ.x, s=aP.w, size=aQ.y, k=aQ.w, t=0.; vec3 p=aP.xyz; vec2 c=uv*2.-1.; vC=c; vK=vec3(kind,k,0.); vT=vec4(1.);
  vec3 to=normalize(cameraPosition-p), up=vec3(0.,1.,0.), rt=normalize(cross(up,to)), u2=cross(to,rt); vec3 v;
  float flick=.8+.2*sin(gTime*(9.+s*5.)+s*40.)*sin(gTime*5.3+s*17.)+.1*sin(gTime*23.+s*9.);
  if(kind<.5){ float f=gTime*(27.+s*7.)+s*64.; cell(f,vec2(16.,4.),vec4(0.,0.,1.,.5)); vK.z=fract(f); float side=c.x*(fract(s*7.)>.5?1.:-1.); float h=size*(.92+.12*sin(gTime*3.1+s*30.)); v=p+rt*side*h*.36+up*(uv.y*1.04-.05)*h; v.xz+=gWind*uv.y*uv.y*h*.2; vT=vec4(vec3(1.),flick*mix(.2,1.,smoothstep(size*.4,size*1.2,distance(cameraPosition.xz,p.xz)))); }
  else if(kind<1.5){ t=fract(gTime/aQ.z+s); float f=(gTime*9.+s*640.); cell(f,vec2(8.),vec4(0.,.5,.5,.5)); vK.z=fract(f); float a=s*6.28+(t-.5)*(fract(s*13.)-.5)*2.4, r=size*(.45+t*2.1); vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*c; p.y+=size*(.7+t*7.5); p.xz+=gWind*size*(t*1.2+t*t*4.6)+vec2(sin(s*51.+gTime*.3),cos(s*37.+gTime*.26))*size*.35*t; v=p+(rt*q.x+u2*q.y)*r; float d=distance(cameraPosition,p);
    vT=vec4(mix(vec3(.05,.05,.055)*uNight,vec3(1.5,.5,.14)*flick*.42,exp(-t*5.5)*.95), smoothstep(0.,.1,t)*pow(1.-t,1.1)*.9*k*smoothstep(r*.4,r*1.6,d)); }
  else if(kind<2.5){ t=fract(gTime/aQ.z+s*7.3); vec3 q=p; float w=s*60.; q.y+=size*(.3+t*3.6); q.xz+=gWind*size*(t*1.6+t*t*2.2)+vec2(sin(gTime*2.3+w)+.6*sin(gTime*5.1+w*2.),cos(gTime*2.7+w*1.7)+.6*cos(gTime*4.6+w))*size*.22*t+vec2(sin(w*3.),cos(w*5.))*size*.4; float d=distance(cameraPosition,q), r=max(.011+.016*fract(s*31.),d*.0011); v=q+(rt*c.x+u2*c.y)*r; vT=vec4(1.,.42-.25*t,.1-.08*t,(1.-t)*step(.02,t)*(.6+.4*sin(gTime*31.+w))*14.*min(1.,.02/r*1.2)); vA=vB=vec2(0.); }
  else if(kind<3.5){ float d=distance(cameraPosition,p); p+=to*size*.12; v=p+(rt*c.x+u2*c.y)*size; vT=vec4(1.,.4,.1,k*flick*.13*smoothstep(size*.5,size*3.,d)); vA=vB=vec2(0.); }
  else { t=(gTime-aQ.z)/1.5; float f=t*25.; cell(clamp(f,0.,23.),vec2(5.),vec4(.5,.5,.5,.5)); vK.z=fract(f); if(t<0.||t>=.98){ gl_Position=vec4(2.,2.,2.,1.); return; } p.y+=size*(.35+t*.5); v=p+(rt*c.x+u2*c.y)*size*(.75+t*.7); vT=vec4(vec3(mix(5.,.25,smoothstep(0.,.5,t))),1.-smoothstep(.7,.98,t)); }
  vW=v; vec4 mv=viewMatrix*vec4(v,1.); gl_Position=projectionMatrix*mv; float far=-mv.z; vK.y=k*(kind>2.5&&kind<3.5?1.:1.-smoothstep(700.,1400.,far)); if(k<=.001) gl_Position=vec4(2.,2.,2.,1.);
}`;
const fragment = /* glsl */ `
uniform sampler2D map; uniform float gNear; varying vec2 vC, vA, vB; varying vec3 vK, vW; varying vec4 vT;
void main(){
  vec4 a=mix(texture2D(map,vA),texture2D(map,vB),vK.z); float k=vK.x, r=length(vC);
  if(k<.5){ vec3 c=a.rgb*a.rgb; float e=smoothstep(0.,.12,1.-abs(vC.x))*a.a; gl_FragColor=vec4(c*vec3(4.,2.5,1.4)*e*vT.a*vK.y, a.a*.45*vK.y*e); }
  else if(k<1.5){ float m=a.a*vT.a*smoothstep(1.,.7,r); gl_FragColor=vec4(vT.rgb*(.35+a.r*1.5)*m,m); }
  else if(k<3.5){ float q=max(0.,1.-r); q=k<2.5?smoothstep(0.,.6,q):q*q*q; gl_FragColor=vec4(vT.rgb*vT.a*q*vK.y,0.); }
  else { float m=a.a*vT.a*vK.y; gl_FragColor=vec4(a.rgb*a.rgb*vT.rgb*m,m); }
  /* what burns between the lens and him leaves him to be seen */ float n=max(gNear,.35); gl_FragColor*=mix(.1,1.,smoothstep(n*.8,n*2.2,distance(cameraPosition,vW)));
}`;
let cards: THREE.ShaderMaterial | undefined, ground: THREE.ShaderMaterial | undefined;
/** One material for every flame, spark and cloud, so that all fires of a place are one draw. */
function cardMat(g: Game) {
  if (cards) return cards;
  const u = g.engine.uniforms;
  cards = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { gTime: u.gTime, gWind: u.gWind, gNear: u.gNear, map: { value: null }, uNight: { value: new THREE.Vector3(1, 1, 1) } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
  cards.forceSinglePass = true;
  return cards;
}
/** The light of the fires on the ground: it makes brighter what is already drawn there. */
function groundMat(g: Game) {
  if (ground) return ground;
  ground = new THREE.ShaderMaterial({
    uniforms: { gTime: g.engine.uniforms.gTime },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
    vertexShader:
      'attribute vec3 aL; uniform float gTime; varying float vL; void main(){ float s=aL.y; vL=aL.x*aL.z*(.8+.2*sin(gTime*(9.+s*5.)+s*40.)*sin(gTime*5.3+s*17.)+.1*sin(gTime*23.+s*9.)); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float vL; void main(){ gl_FragColor=vec4(vec3(1.,.64,.34)*vL*3.4,1.); }',
  });
  return ground;
}
const V = new THREE.Vector3(),
  RAYS = 20,
  RINGS = 6,
  LOOPS = 2;
/** A blaze that is lit. `k` 0..1 is how strongly it burns and may be changed while it does. */
export class Flame {
  k = 1;
  at: V3;
  /** what of its light reaches the ground: less from a roof */ glow = 1;
  seed = Math.random();
  constructor(
    public b: Blaze,
    y: number,
  ) {
    this.at = new THREE.Vector3(b.x, y, b.z);
  }
}
/** All fires of a place: flames, smoke and sparks in one draw, their light on the ground in another, the lamps of the town as light on walls and people, and the sound of the nearest. */
export class Fires {
  list: Flame[] = [];
  root = new THREE.Group();
  private mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private p = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private q = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private spill: THREE.Mesh | null = null;
  private dirty = true;
  private sortT = 0;
  private bursts: { at: V3; size: number; t: number }[] = [];
  private lamps: { l: THREE.PointLight; d: number; decay: number }[] = [];
  private loops: { h: LoopHandle; f: Flame; v: number }[] = [];
  constructor(
    private g: Game,
    /** the recording that burns, if there is one */ private sound = 'fire_big',
    /** false: the lamps of the town are in use elsewhere, the flames only shine themselves */ lends = true,
  ) {
    const c = new THREE.PlaneGeometry(1, 1);
    this.geo.index = c.index;
    this.geo.setAttribute('position', c.attributes.position);
    this.geo.setAttribute('uv', c.attributes.uv);
    for (const a of [this.p, this.q]) a.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aP', this.p);
    this.geo.setAttribute('aQ', this.q);
    this.geo.instanceCount = 0;
    const m = cardMat(g);
    void g.assets.texture(SHEET, false, false).then((t) => {
      m.uniforms.map.value = t;
    });
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.name = 'fire';
    this.root.add(this.mesh);
    g.scene.add(this.root);
    g.world.shines.add(this.shine);
    const town = g.scene.getObjectByName('town');
    if (town && lends)
      for (const o of town.children) {
        const l = o as THREE.PointLight;
        if (l.isPointLight && l.distance > 20) this.lamps.push({ l, d: l.distance, decay: l.decay });
      }
  }
  add(b: Blaze) {
    const y = this.g.world.heightAt(b.x, b.z),
      f = new Flame(b, b.y ?? y);
    f.glow = 1 / (1 + 0.6 * Math.max(0, f.at.y - y));
    this.list.push(f);
    this.dirty = true;
    return f;
  }
  /** A ball of fire that turns to smoke, 1.5 s long. */
  burst(at: V3, size: number) {
    this.bursts.push({ at: at.clone(), size, t: this.g.engine.uniforms.gTime.value as number });
    this.dirty = true;
  }
  /** How much of their light falls on somebody there, 0..1, and where the strongest of them burns. */
  shine = (p: V3, from: V3) => {
    let k = 0,
      most = 0;
    for (const f of this.list) {
      const r = 6 + 3 * f.b.size,
        l = Math.hypot(p.x - f.at.x, p.z - f.at.z);
      if (l >= r) continue;
      const q = f.k * f.glow * (1 - l / r) ** 1.5;
      k += q;
      if (q > most) {
        most = q;
        from.copy(f.at).y += 0.6 * f.b.size;
      }
    }
    return Math.min(1, k);
  };
  /** How hot it is here: 1 in the flames, 0 outside. */
  heat(p: { x: number; z: number }) {
    let h = 0;
    for (const f of this.list) {
      const w = (f.b.wide ?? 0) / 2,
        a = f.b.yaw ?? 0,
        dx = p.x - f.at.x,
        dz = p.z - f.at.z,
        u = Math.max(-w, Math.min(w, dx * Math.cos(a) - dz * Math.sin(a))),
        d = Math.hypot(dx - u * Math.cos(a), dz + u * Math.sin(a));
      h = Math.max(h, f.k * (1 - d / (0.35 + f.b.size * 0.33)));
    }
    return Math.max(0, h);
  }
  /** Each fire as cards, the farthest first, and in each the smoke behind the flames. */
  private fill() {
    const c = this.g.camera.position,
      all = [...this.list].sort((a, b) => b.at.distanceToSquared(c) - a.at.distanceToSquared(c));
    let n = 0;
    const P = this.p,
      Q = this.q,
      put = (x: number, y: number, z: number, s: number, kind: number, size: number, life: number, k: number) => {
        if (n >= MOST) return;
        P.setXYZW(n, x, y, z, s);
        Q.setXYZW(n++, kind, size, life, k);
      };
    for (const { at, b, k, seed } of all) {
      if (k <= 0.01) continue;
      const w = b.wide ?? 0,
        a = b.yaw ?? 0,
        far = at.distanceTo(c),
        r = (i: number) => {
          const q = Math.sin((i + seed * 97) * 78.233) * 43758.5453;
          return q - Math.floor(q);
        },
        on = (i: number, u: number, d: number): [number, number, number] => [
          at.x + Math.cos(a) * u * w + Math.sin(a) * (r(i) - 0.5) * d,
          at.y,
          at.z - Math.sin(a) * u * w + Math.cos(a) * (r(i) - 0.5) * d,
        ];
      const s = b.size,
        sm = b.smoke ?? 1,
        F = Math.min(12, Math.max(3, Math.round((w / s) * 3) + 3)),
        few = far > 260 ? 0.5 : 1;
      put(at.x, at.y + s * 0.6, at.z, seed, HALO, s * 2.2 + w * 0.7, 0, k);
      if (b.sky) put(at.x, at.y + b.sky * 0.12, at.z, seed, HALO, b.sky, 0, k * 1.6);
      if (sm > 0)
        for (let i = 0; i < Math.round((6 + w * 0.6) * few); i++) {
          const [x, y, z] = on(i + 40, r(i) - 0.5, s * 0.4);
          put(x, y, z, r(i + 9), SMOKE, s * (0.6 + r(i + 3) * 0.5), 6 + s * 1.3 + r(i + 5) * 3, sm * k);
        }
      for (let i = 0; i < F; i++) {
        const [x, y, z] = on(i, F > 1 ? (i + 0.5) / F - 0.5 : 0, s * 0.35);
        put(x, y, z, r(i + 20), FLAME, s * (0.72 + r(i + 30) * 0.55) * Math.sqrt(k), 0, k);
      }
      if (far < 130)
        for (let i = 0; i < 9 + w * 1.5; i++) {
          const [x, y, z] = on(i + 70, r(i + 60) - 0.5, s * 0.3);
          put(x, y, z, r(i + 50), EMBER, s, 1.7 + r(i + 8) * 2.2, k);
        }
    }
    for (const b of this.bursts) put(b.at.x, b.at.y, b.at.z, 0.5, BURST, b.size, b.t, 1);
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const x of [P, Q]) {
      x.clearUpdateRanges();
      x.addUpdateRange(0, n * 4);
      x.needsUpdate = true;
    }
  }
  /** The ground around each fire, as the land lies there. */
  private light() {
    if (this.spill) {
      this.spill.geometry.dispose();
      this.spill.removeFromParent();
      this.spill = null;
    }
    if (!this.list.length) return;
    const p: number[] = [],
      l: number[] = [],
      ix: number[] = [],
      W = this.g.world;
    for (const f of this.list) {
      const o = p.length / 3,
        w = (f.b.wide ?? 0) / 2,
        a = f.b.yaw ?? 0,
        R = 3 + f.b.size * 3.6;
      for (let i = 0; i <= RINGS; i++)
        for (let j = 0; j < RAYS; j++) {
          const q = i / RINGS,
            t = (j / RAYS) * 6.2832,
            u = Math.cos(t) * (q * R + w * Math.min(1, q * 3)),
            v = Math.sin(t) * q * R,
            x = f.at.x + Math.cos(a) * u + Math.sin(a) * v,
            z = f.at.z - Math.sin(a) * u + Math.cos(a) * v;
          p.push(x, W.heightAt(x, z) + 0.06, z);
          l.push((1 - q) ** 1.8 * f.glow * (f.b.floor ?? 1), f.seed, f.k);
        }
      for (let i = 0; i < RINGS; i++)
        for (let j = 0; j < RAYS; j++) {
          const A = o + i * RAYS + j,
            B = o + i * RAYS + ((j + 1) % RAYS);
          ix.push(A, B, A + RAYS, B, B + RAYS, A + RAYS);
        }
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    q.setAttribute('aL', new THREE.Float32BufferAttribute(l, 3));
    q.setIndex(ix);
    q.computeBoundingSphere();
    const m = (this.spill = new THREE.Mesh(q, groundMat(this.g)));
    m.renderOrder = 3;
    m.matrixAutoUpdate = false;
    m.name = 'firelight';
    this.root.add(m);
  }
  /** Say that a `k` has changed. */
  changed() {
    this.dirty = true;
  }
  update(dt: number) {
    const now = this.g.engine.uniforms.gTime.value as number;
    if (this.bursts.some((b) => now - b.t > 1.6)) {
      this.bursts = this.bursts.filter((b) => now - b.t <= 1.6);
      this.dirty = true;
    }
    this.sortT -= dt;
    if (this.dirty) this.light();
    if (this.dirty || this.sortT <= 0) {
      this.sortT = 0.35;
      this.dirty = false;
      this.fill();
    }
    /* the four wide lamps of the town stand in the four fires that matter most here */ const c = this.g.player.position,
      near = this.list
        .filter((f) => f.k > 0.05)
        .map((f) => ({ f, d: f.at.distanceTo(c) / (0.6 + f.b.size * 0.3) }))
        .sort((a, b) => a.d - b.d);
    let flash = this.bursts[this.bursts.length - 1];
    if (flash && (now - flash.t > 0.5 || flash.at.distanceTo(c) > 90)) flash = undefined as never;
    this.lamps.forEach(({ l }, i) => {
      if (i === this.lamps.length - 1 && flash) {
        l.position.copy(flash.at).y += flash.size * 0.5;
        l.color.setHex(0xffa050);
        l.distance = 60;
        l.decay = 1.3;
        l.intensity = 900 * (1 - (now - flash.t) * 2);
        return;
      }
      const n = near[i];
      if (!n) {
        l.intensity = 0;
        return;
      }
      const { f } = n,
        s = f.seed,
        fl = 0.78 + 0.16 * Math.sin(now * (9 + s * 5) + s * 40) * Math.sin(now * 5.3 + s * 17) + 0.1 * Math.sin(now * 23 + s * 9);
      l.position.set(f.at.x + Math.sin(now * 7 + s * 9) * 0.08, f.at.y + f.b.size * 0.62, f.at.z + Math.cos(now * 6 + s * 7) * 0.08);
      l.color.setHex(0xff9345);
      l.distance = 34;
      l.decay = 1.7;
      l.intensity = 36 * f.b.size * f.k * f.glow * fl;
    });
    const want = near
      .filter((n) => n.f.at.distanceTo(c) < 70)
      .slice(0, LOOPS)
      .map((n) => n.f);
    for (const o of [...this.loops])
      if (!want.includes(o.f)) {
        o.h.stop(0.6);
        this.loops.splice(this.loops.indexOf(o), 1);
      }
    for (const f of want)
      if (!this.loops.some((o) => o.f === f))
        (V.copy(f.at).setY(f.at.y + 0.8),
          this.loops.push({
            f,
            v: 0,
            h: this.g.audio.loop(this.sound, { pos: V.clone(), vol: Math.min(1, 0.35 + f.b.size * 0.22), rate: 0.94 + f.seed * 0.12, ref: 2 + f.b.size }),
          }));
  }
  clear() {
    for (const o of this.loops) o.h.stop(0.4);
    this.loops = [];
    for (const { l, d, decay } of this.lamps) {
      l.distance = d;
      l.decay = decay;
      l.intensity = 0;
    }
    this.list = [];
    this.bursts = [];
    this.g.world.shines.delete(this.shine);
    this.spill?.geometry.dispose();
    this.root.removeFromParent();
    this.geo.dispose();
  }
}
/** One of each material, to be prepared while the game loads. */
export async function fireSamples(g: Game) {
  const m = cardMat(g);
  m.uniforms.map.value ??= await g.assets.texture(SHEET, false, false);
  const q = new THREE.InstancedBufferGeometry(),
    c = new THREE.PlaneGeometry(0.1, 0.1);
  q.index = c.index;
  q.setAttribute('position', c.attributes.position);
  q.setAttribute('uv', c.attributes.uv);
  q.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
  q.setAttribute('aQ', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 1, 1]), 4));
  q.instanceCount = 1;
  const s = new THREE.PlaneGeometry(0.1, 0.1);
  s.setAttribute('aL', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  /* without normals, as the real one: with them it would be another shader */ s.deleteAttribute('normal');
  return [new THREE.Mesh(q, m), new THREE.Mesh(s, groundMat(g))];
}
