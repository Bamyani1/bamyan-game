/** Shutters and night covers of the bazaar: two draws for the whole street, and nothing to do while no shop opens or closes. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import type RAPIER from '@dimforge/rapier3d-compat';
import { stepOf, type ShopAt } from './rooms/plan';
import { takenIn } from './material';
import { GOODS } from './faces';
import { here } from '../../city';
import { townTex } from './index';
import { L, TILE } from './mb';
import { hoursOf, inHours, isClothes } from './hours';
export interface Front {
  i: number;
  /** among all shops people keep: i in the town, else counted on from tile to tile */ id: number;
  row: Fronts;
  /** its place in g.world.shops; in a tile its number in takenIn, -1: none */ no: number;
  /** what hangs before it: 0 outside, 1 taken in */ n: number;
  u: ShopAt;
  hours: [number, number];
  /** when its keeper came to open it, a little before its hours */ early: number;
  goods: number[][];
  /** x of the free way in, null: nobody walks through */ way: number | null;
  /** 0 open, 1 shut */ k: number;
  to: number;
  /** the cover over the goods, 0..1 */ c: number;
  cto: number;
  /** a keeper moves it, so it does not move by itself */ held: boolean;
  /** seconds past its time */ late: number;
  /** near enough to say where its goods are, see wide */ by: boolean;
  col: RAPIER.Collider | null;
  yaw: number;
}
/** A keeper opens up to this many hours before his time. */ export const EARLY = 0.35;
const SPEED = 1 / 3.2,
  SOLID_AT = 45,
  COVER_AT = 120,
  MAX_COVER = 260;
const canvas = (w: number, h: number, f: (x: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};
/** Same dirt every time. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
/** Slats, tarpaulin and their materials are the same for every row of shops: the first row makes them. */
let look: { sg: THREE.BufferGeometry; sm: THREE.MeshStandardMaterial; cg: THREE.BufferGeometry; cm: THREE.MeshStandardMaterial } | null = null;
function make() {
  // the photographed slats of the town walls (layer SHUTTER), measured from the lower edge, so that they move with it
  const sm = new THREE.MeshStandardMaterial({ name: 'town_shutter', roughness: 1, metalness: 0.2, side: THREE.DoubleSide }),
    pic = { tCol: { value: null as THREE.Texture | null }, tNor: { value: null as THREE.Texture | null } };
  void townTex.then((t) => {
    pic.tCol.value = t.col;
    pic.tNor.value = t.nor;
  });
  sm.customProgramCacheKey = () => 'town_shutter';
  sm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, pic);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSh; varying float vId;')
      .replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\n#ifdef USE_INSTANCING\n vId=fract(sin(dot(instanceMatrix[3].xz,vec2(1.271,3.117)))*437.58); vSh=vec4(length(instanceMatrix[0].xyz)*(position.x+.5),length(instanceMatrix[1].xyz)*(position.y+1.),length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));\n#endif',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vSh; varying float vId; uniform mediump sampler2DArray tCol,tNor; vec4 shN; float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y); }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
{ float w=vSh.z,x=vSh.x,y=vSh.y,o=vId*61.,age=fract(vId*7.3); vec3 su=vec3(vSh.xy*${(0.6 / TILE[L.SHUTTER]).toFixed(3)}+vec2(o,0.),${L.SHUTTER}.); vec4 st=texture(tCol,su); shN=texture(tNor,su); vec3 q=diffuseColor.rgb*mix(1.,clamp(st.g/textureLod(tCol,su,9.).g,.45,1.4),smoothstep(.75,1.,st.a))*.9; float lu=dot(q,vec3(.3,.55,.15));
  q=mix(q,vec3(lu)*vec3(1.08,1.,.9),.25+.45*age); q*=.72+.35*fract(vId*13.7); // sun and years
  float big=ns(vec2(x*1.1,y*.7)+o),run=ns(vec2(x*7.,y*.5)+o); float ru=smoothstep(.7,.88,big*.6+run*.5+.12*age+.22*(ns(vec2(x*31.,y*13.)+o)-.5)+.3*(1.-shN.w)); shN.z=mix(shN.z,.95,ru); q=mix(q,vec3(.17,.075,.035)*(.6+.8*run),ru*(.35+.5*age)); // rust in runs
  float du=exp(-y*2.6)*(.55+.45*ns(vec2(x*2.5,y*3.)+o)); q=mix(q,vec3(.3,.245,.175),du*.75); q*=.82+.3*ns(vec2(x*.9,y*1.3)+o*2.); // dust from the street
  float ed=min(x,w-x); q=mix(q,vec3(.115,.108,.1),1.-smoothstep(.045,.055,ed)); q*=1.-.45*smoothstep(.12,.05,ed)*step(.055,ed); // rails and their shadow
  float bar=1.-smoothstep(.065,.075,y); q=mix(q,vec3(.13,.122,.11),bar); vec2 l=vec2(abs(abs(x-w*.5)-w*.27),y); float hasp=step(l.x,.045)*step(l.y,.15); q=mix(q,vec3(.05),hasp); float lock=step(length((l-vec2(0.,.075))*vec2(1.,.8)),.03); q=mix(q,vec3(.32,.27,.13),lock); // bar, hasps and padlocks
  q*=1.-.5*smoothstep(.16,.0,vSh.w-y); if(min(ed-.05,y-.07)<0.) shN=vec4(.5,.5,.55,1.); diffuseColor.rgb=q; }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(shN.z,.3,1.);')
      .replace(
        '#include <normal_fragment_maps>',
        'vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vSh.xy),s1=dFdy(vSh.xy); vec3 q1p=cross(q1,normal),q0p=cross(normal,q0),T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y; float dt=max(dot(T,T),dot(B,B)),sc=dt==0.?0.:inversesqrt(dt); vec2 nn=(shN.xy*2.-1.)*1.15; normal=normalize(T*(nn.x*sc)+B*(nn.y*sc)+normal*sqrt(max(.15,1.-dot(nn,nn))));',
      )
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=shN.w; reflectedLight.indirectSpecular*=shN.w;');
  };
  // a tarpaulin over the goods: flat on top, falling in folds
  const cg = new THREE.PlaneGeometry(1, 1, 28, 14).rotateX(-Math.PI / 2),
    p = cg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2,
      z = p.getZ(i) * 2,
      ex = Math.max(0, (Math.abs(x) - 0.84) / 0.16),
      ez = Math.max(0, (Math.abs(z) - 0.72) / 0.28),
      e = Math.min(1, Math.max(ex, ez)),
      fold = 0.014 * Math.sin(x * 11 + z * 7) + 0.012 * Math.sin(z * 13 - x * 9),
      rope = Math.exp(-(((Math.abs(x) - 0.36) / 0.05) ** 2)),
      y = (1 - e) * (0.95 + 0.03 * Math.sin(x * 7.3 + 1) * Math.cos(z * 3.1) - 0.05 * rope + fold);
    p.setXYZ(
      i,
      (Math.min(0.86, Math.abs(x)) + 0.14 * ex + fold * e) * Math.sign(x) * 0.5,
      y,
      (Math.min(0.78, Math.abs(z)) + 0.2 * ez + fold * e) * Math.sign(z) * 0.5,
    );
  }
  cg.computeVertexNormals();
  const cloth = canvas(256, 256, (x) => {
    x.fillStyle = '#d6d6d6';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 3) {
      x.fillStyle = `rgba(0,0,0,${0.05 + noise(i) * 0.1})`;
      x.fillRect(i, 0, 1, 256);
      x.fillRect(0, i, 256, 1);
    }
    for (let i = 0; i < 40; i++) {
      const a = noise(i + 1) * 256,
        b = noise(i + 60) * 256,
        r = 10 + noise(i + 9) * 46,
        q = x.createRadialGradient(a, b, 0, a, b, r);
      q.addColorStop(0, `rgba(150,124,92,${0.1 + noise(i + 5) * 0.28})`);
      q.addColorStop(1, 'rgba(150,124,92,0)');
      x.fillStyle = q;
      x.fillRect(0, 0, 256, 256);
    }
    for (let i = 0; i < 26; i++) {
      /* creases where it was folded away */ const a = noise(i + 301) * 256,
        b = noise(i + 333) * 256,
        d = (noise(i + 351) - 0.5) * 130,
        e = (noise(i + 377) - 0.5) * 130;
      x.lineWidth = 1.5;
      x.strokeStyle = 'rgba(40,34,26,0.28)';
      x.beginPath();
      x.moveTo(a, b);
      x.lineTo(a + d, b + e);
      x.stroke();
      x.strokeStyle = 'rgba(255,250,240,0.3)';
      x.beginPath();
      x.moveTo(a + 1.5, b + 1.5);
      x.lineTo(a + d + 1.5, b + e + 1.5);
      x.stroke();
    }
    for (const u of [0.32, 0.68]) {
      /* ropes over it */ x.fillStyle = 'rgba(30,24,16,0.45)';
      x.fillRect(u * 256 - 3, 0, 7, 256);
      for (let i = 0; i < 256; i += 5) {
        x.fillStyle = i % 10 ? '#a08a5c' : '#c9b384';
        x.fillRect(u * 256 - 1.5, i, 3, 5);
      }
    }
  });
  cloth.colorSpace = THREE.SRGBColorSpace;
  return {
    sg: new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0),
    sm,
    cg,
    cm: new THREE.MeshStandardMaterial({ name: 'town_cover', map: cloth, bumpMap: cloth, bumpScale: 1, roughness: 0.88, side: THREE.DoubleSide }),
  };
}
export class Fronts {
  list: Front[];
  /** follows the clock; in missions every shop stands open */ free = false;
  private shutters: THREE.InstancedMesh;
  private covers: THREE.InstancedMesh;
  private moving = new Set<Front>();
  private t = 0;
  private hour = -1;
  private covered = '';
  private dirty = false;
  /** Its numbers come back in every tile, so a shop far away may not write them. */ private wide = !!here?.commerce;
  /** base: the shops of a valley tile, which follow the clock and have no keeper; their numbers in takenIn begin there, -1: no room in it. Null: the town. */
  constructor(
    private g: Game,
    shops: ShopAt[],
    private base: number | null = null,
    ids = 0,
  ) {
    if (base === null) g.world.shopDark = (x, z) => this.dark(x, z);
    else this.free = true;
    this.list = shops
      .map((u, no) => ({ u, no }))
      .filter((q) => !isClothes(q.u))
      .map(({ u, no }, i) => ({
        i,
        id: ids + i,
        row: this,
        no: u.no ?? (base === null ? no : base < 0 ? -1 : base + no),
        by: !this.wide,
        n: 0,
        u,
        hours: hoursOf(u),
        early: 99,
        ...stepOf(u),
        k: 0,
        to: 0,
        c: 0,
        cto: 0,
        held: false,
        late: 0,
        col: null,
        yaw: Math.atan2(-u.az, u.ax),
      }));
    const { sg, sm, cg, cm } = (look ??= make());
    const n = Math.max(1, this.list.length);
    this.shutters = new THREE.InstancedMesh(sg, sm, n);
    this.shutters.name = 'shutters';
    const c = new THREE.Color();
    this.list.forEach((f, i) => {
      this.shutters.setColorAt(i, c.setHex(f.u.col));
      this.place(f);
    });
    this.covers = new THREE.InstancedMesh(cg, cm, MAX_COVER);
    this.covers.name = 'covers';
    this.covers.castShadow = true;
    this.covers.setColorAt(0, c.set(1, 1, 1));
    for (const m of [this.shutters, this.covers]) {
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.count = 0;
      m.visible = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      g.scene.add(m);
    }
  }
  /** One of each, drawn once while loading. */
  kit() {
    const l = [this.shutters, this.covers].map((m) => {
      const o = new THREE.InstancedMesh(m.geometry, m.material, 1);
      o.setMatrixAt(0, _m.identity());
      o.setColorAt(0, _c.set(1, 1, 1));
      o.castShadow = m.castShadow;
      o.receiveShadow = true;
      return o;
    });
    return l;
  }
  of(id: number): Front | null {
    return this.list[id] ?? null;
  }
  /** Shop frame to world. */
  at(u: ShopAt, x: number, z: number): [number, number] {
    return [u.x + u.ax * x - u.az * z, u.z + u.az * x + u.ax * z];
  }
  /** Another day of the week: `h` gives the hours of today from the usual ones. */
  today(h: (usual: [number, number], trade: string, s: number) => [number, number]) {
    for (const f of this.list) f.hours = h(hoursOf(f.u), f.u.trade, f.u.s);
  }
  open(f: Front, t = this.g.sky.time) {
    return !this.free || inHours(f.hours, t) || (t >= f.early && t < f.hours[0] && f.hours[0] - t < EARLY);
  }
  /** Somebody stands in the shop or in its door. */
  private inside(f: Front) {
    const P = this.g.player.position;
    if (typeof P?.x !== 'number') return false;
    const u = f.u,
      dx = P.x - u.x,
      dz = P.z - u.z,
      a = dx * u.ax + dz * u.az,
      c = dz * u.ax - dx * u.az;
    return a > -0.4 && a < u.w + 0.4 && c > -u.d - 0.3 && c < 0.75;
  }
  /** Moves a front; `now` without being seen to move. */
  shut(f: Front, on: boolean, now = false) {
    f.to = on ? 1 : 0;
    if (now) {
      f.k = f.n = f.to;
      this.hung(f);
      this.cover(f, on, true);
      this.moving.delete(f);
      this.place(f);
      this.solid(f);
    } else {
      if (f.k !== f.to) this.g.audio?.play('shutter_roll', { pos: _p.set(f.u.x + (f.u.ax * f.u.w) / 2, f.u.fy + 1.8, f.u.z + (f.u.az * f.u.w) / 2), vol: 0.5 });
      this.moving.add(f);
    }
  }
  cover(f: Front, on: boolean, now = false) {
    f.cto = on ? 1 : 0;
    if (now) f.c = f.cto;
    else this.moving.add(f);
    this.dirty = true;
  }
  /** What hangs in the opening goes in before the shutter comes down, and out again when it is up. */
  private hung(f: Front) {
    if (this.base === null) this.g.world.leaf?.(f.no, f.n >= 1);
    if (f.no < 0 || !f.by) return;
    const o = f.no * 4,
      e = f.n * f.n * (3 - 2 * f.n),
      d = takenIn.image.data as Float32Array;
    d[o] = f.u.az * e;
    d[o + 1] = -f.u.ax * e;
    takenIn.needsUpdate = true;
    this.g.world.faces.show(GOODS + f.no, f.n < 0.5);
  }
  /** Is the shop at this lamp shut? Its light is out then. */
  dark(x: number, z: number) {
    if (!this.shutters.visible) return false;
    for (const f of this.list)
      if (f.k > 0.5 && Math.abs(x - f.u.x) < 6 && Math.abs(z - f.u.z) < 6) {
        const [X, Z] = this.at(f.u, f.u.w / 2, 1.1);
        if (Math.hypot(X - x, Z - z) < 0.3) return true;
      }
    return false;
  }
  private place(f: Front) {
    const u = f.u,
      h = Math.max(0.001, u.oh * (0.04 + 0.96 * f.k));
    _q.setFromAxisAngle(_u, f.yaw);
    const [x, z] = this.at(u, u.w / 2, 0.022);
    this.shutters.setMatrixAt(f.i, f.k < 0.004 ? _m.makeScale(0, 0, 0) : _m.compose(_p.set(x, u.fy + u.oh, z), _q, _s.set(u.w - 0.4, h, 1)));
    this.shutters.instanceMatrix.needsUpdate = true;
  }
  /** Solid only near the player, and only once it is most of the way down. */
  private solid(f: Front) {
    const P = this.g.player.position,
      want = f.k > 0.55 && typeof P?.x === 'number' && Math.hypot(P.x - f.u.x, P.z - f.u.z) < SOLID_AT;
    if (want === !!f.col) return;
    const w = this.g.physics;
    if (!want) {
      w.world.removeCollider(f.col!, false);
      f.col = null;
      return;
    }
    const [x, z] = this.at(f.u, f.u.w / 2, -0.02);
    f.col = w.staticBox(x, f.u.fy + f.u.oh / 2, z, f.u.w / 2 - 0.2, f.u.oh / 2, 0.06, f.yaw);
  }
  private drape() {
    const P = this.g.camera.position;
    let n = 0,
      key = '';
    const c = _c;
    const l = this.list.filter((f) => f.c > 0.01 && f.goods.length && Math.hypot(f.u.x - P.x, f.u.z - P.z) < COVER_AT);
    for (const f of l) key += f.i + ':' + f.c.toFixed(2) + ' ';
    if (key === this.covered) return;
    this.covered = key;
    for (const f of l)
      for (const [k, b] of f.goods.entries()) {
        if (n >= MAX_COVER) break;
        const [x, z] = this.at(f.u, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2),
          r = (f.u.s * (31 + k * 7)) % 1;
        _q.setFromAxisAngle(_u, f.yaw);
        this.covers.setMatrixAt(
          n,
          _m.compose(_p.set(x, f.u.fy + 0.01, z), _q, _s.set(b[2] - b[0] + 0.24, (b[4] + 0.34) * (0.25 + 0.75 * f.c), b[3] - b[1] + 0.26)),
        );
        this.covers.setColorAt(n, c.setHex(TARP[Math.floor(r * TARP.length)]).multiplyScalar(0.85 + r * 0.25));
        n++;
      }
    this.covers.count = n;
    this.covers.visible = n > 0;
    this.covers.instanceMatrix.needsUpdate = true;
    if (this.covers.instanceColor) this.covers.instanceColor.needsUpdate = true;
  }
  /** Out of sight, or too far to notice. */
  private unseen(f: Front) {
    const c = this.g.camera,
      x = f.u.x + (f.u.ax * f.u.w) / 2 - c.position.x,
      z = f.u.z + (f.u.az * f.u.w) / 2 - c.position.z,
      d = Math.hypot(x, z);
    if (d > 70) return true;
    if (d < 9) return false;
    const e = c.matrixWorld.elements,
      l = Math.hypot(e[8], e[10]) || 1;
    return (-e[8] * x - e[10] * z) / (l * d) < 0.2;
  }
  /** The clock was turned on: every front is where it belongs, at once. */
  now() {
    this.t = 0;
    this.hour = -1;
  }
  update(dt: number) {
    if (this.base === null) this.g.world.shopsFree = this.free;
    for (const f of this.moving) {
      const a = f.k,
        s = dt * SPEED,
        n = f.n;
      if (f.to < f.k || f.n >= 1) f.k += Math.max(-s, Math.min(s, f.to - f.k));
      const m = f.to >= 1 || f.k > 0.02 ? 1 : 0;
      f.n += Math.max(-dt, Math.min(dt, m - f.n));
      if (f.n !== n) this.hung(f);
      f.c += Math.max(-dt, Math.min(dt, f.cto - f.c));
      if (f.k !== a) {
        this.place(f);
        this.solid(f);
      }
      this.dirty = true;
      if (f.k === f.to && f.c === f.cto && (f.n === f.to || (f.to > 0 && f.to < 1))) this.moving.delete(f);
    }
    if (this.dirty) {
      this.dirty = false;
      this.drape();
    }
    if ((this.t -= dt) > 0) return;
    const step = 0.4 - this.t;
    this.t = 0.4;
    const h = this.g.sky.time,
      jump = this.hour < 0 || Math.abs(h - this.hour) > 0.2;
    this.hour = h;
    let any = false;
    const P = this.g.camera.position;
    for (const f of this.list) {
      if (this.wide) {
        const by = Math.abs(f.u.x - P.x) < 250 && Math.abs(f.u.z - P.z) < 250;
        if (by !== f.by) {
          f.by = by;
          if (by) this.hung(f);
        }
      }
      this.solid(f);
      const shut = !this.open(f, h);
      if (f.k > 0 || f.to > 0) any = true;
      if (f.held && !jump) continue;
      if (shut === (f.to === 1)) {
        f.late = 0;
        continue;
      }
      if (shut && this.inside(f)) continue;
      any = true;
      // with nobody there to do it, it happens where nobody looks, or after a while by the hand of somebody inside
      if (jump || this.unseen(f)) this.shut(f, shut, true);
      else if ((f.late += step) > 6 + ((f.u.s * 57) % 1) * 30) {
        this.shut(f, shut);
        this.cover(f, shut);
        f.late = 0;
      }
    }
    this.shutters.visible = any;
    this.shutters.count = any ? this.list.length : 0;
    this.drape();
  }
  /** Its tile went. */
  dispose() {
    const d = takenIn.image.data as Float32Array;
    for (const f of this.list) {
      if (f.col) this.g.physics.world.removeCollider(f.col, false);
      f.col = null;
      if (f.no < 0 || this.wide) continue;
      d[f.no * 4] = d[f.no * 4 + 1] = 0;
      this.g.world.faces.show(GOODS + f.no, true);
    }
    takenIn.needsUpdate = true;
    for (const m of [this.shutters, this.covers]) {
      this.g.scene.remove(m);
      m.dispose();
    }
    this.list = [];
    this.moving.clear();
  }
  /** All open, at once: a mission begins. */
  reset() {
    this.free = false;
    for (const f of this.list) {
      f.held = false;
      f.late = 0;
      if (f.k || f.to || f.c || f.n) this.shut(f, false, true);
    }
    this.hour = -1;
  }
}
const TARP = [0x3f6a92, 0xb4ac98, 0xc6c2b6, 0x8e8b80, 0x6f7f8c, 0x9a8f74],
  _m = new THREE.Matrix4(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _u = new THREE.Vector3(0, 1, 0),
  _c = new THREE.Color();
