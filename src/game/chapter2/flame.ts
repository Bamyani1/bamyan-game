import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { Npc, V3 } from '../../core/types';
import { canvasTex, lathe, mesh, once, rod, std } from '../life/things';
import type { Run } from '../run';
import type { Posed } from './carry';
import type { Line } from './line';
/** An open flame on its way through a windy night: the clay lamp in his hands, and the lamps it lights. */
const V = () => new THREE.Vector3(),
  _s = V(),
  _p = V(),
  _c = V(),
  _r = V();
const clay = once(() => std(0x9c6640, 0.94, { side: THREE.DoubleSide })),
  oil = once(() => std(0x2f2110, 0.2)),
  wick = once(() => std(0x16120e, 1));
/** A small bowl with a pinched lip, as they come out of the ground here. The wick lies in the lip. */
const bowl = once(() => {
  const g = lathe(
      [
        [0, 0],
        [0.03, 0],
        [0.046, 0.01],
        [0.056, 0.03],
        [0.052, 0.034],
        [0.042, 0.016],
        [0, 0.012],
      ],
      40,
    ),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = Math.max(0, Math.cos(Math.atan2(x, z))) ** 8 * Math.min(1, y / 0.02);
    p.setXYZ(i, x * (1 - 0.45 * k), y + 0.007 * k, z * (1 + 0.38 * k));
  }
  g.computeVertexNormals();
  return g;
});
const tongue = once(() =>
  canvasTex(64, 128, (x) => {
    const drop = (w: number, h: number, y: number, stops: [number, string][]) => {
      x.save();
      x.translate(32, y);
      x.scale(w, h);
      const g = x.createRadialGradient(0, 0.25, 0, 0, 0, 1);
      for (const [a, c] of stops) g.addColorStop(a, c);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, -1);
      x.bezierCurveTo(0.25, -0.5, 0.95, 0, 0.8, 0.5);
      x.bezierCurveTo(0.6, 1.02, -0.6, 1.02, -0.8, 0.5);
      x.bezierCurveTo(-0.95, 0, -0.25, -0.5, 0, -1);
      x.fill();
      x.restore();
    };
    drop(28, 60, 64, [
      [0, 'rgba(255,190,90,.95)'],
      [0.55, 'rgba(255,130,35,.6)'],
      [1, 'rgba(255,80,10,0)'],
    ]);
    drop(17, 42, 80, [
      [0, 'rgba(255,250,225,1)'],
      [0.6, 'rgba(255,214,130,.9)'],
      [1, 'rgba(255,170,60,0)'],
    ]);
  }),
);
const round = once(() =>
  canvasTex(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,214,150,.75)');
    g.addColorStop(0.18, 'rgba(255,170,80,.28)');
    g.addColorStop(0.5, 'rgba(255,130,45,.08)');
    g.addColorStop(1, 'rgba(255,110,30,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }),
);
/** The lamp as a thing: stands on the ground or in a hand. `burn` moves the flame. */
export class Clay {
  o = new THREE.Group();
  private f: THREE.Sprite;
  private h: THREE.Sprite;
  private seed = Math.random() * 9;
  constructor(private m: Run) {
    mesh(bowl(), clay(), 0, 0, 0, this.o);
    mesh(new THREE.CircleGeometry(0.043, 24).rotateX(-Math.PI / 2), oil(), 0, 0.022, 0, this.o);
    mesh(new THREE.CapsuleGeometry(0.004, 0.035, 3, 6).rotateX(1.15), wick(), 0, 0.036, 0.055, this.o);
    const s = (map: THREE.Texture, y: number) => {
      const q = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      q.position.set(0, y, 0.068);
      this.o.add(q);
      return q;
    };
    this.h = s(round(), 0.07);
    this.f = s(tongue(), 0.04);
    this.f.center.set(0.5, 0.06);
    this.burn(0);
    m.g.engine.adopt(this.o);
    m.after(() => this.end());
  }
  /** k: how strong it burns. `wind`: where it is blown to, in m/s or so. */
  burn(k: number, wind?: { x: number; y: number }) {
    const t = this.m.g.time * 1.0 + this.seed,
      on = k > 0.015,
      w = 0.62 + 0.38 * k,
      j = Math.sin(t * 23) * 0.05 + Math.sin(t * 11.3) * 0.06;
    this.f.visible = this.h.visible = on;
    if (!on) return;
    _r.setFromMatrixColumn(this.m.g.camera.matrixWorld, 0);
    const lean = wind ? Math.atan(1.5 * (_r.x * wind.x + _r.z * wind.y)) : 0;
    this.f.material.rotation = -lean + j * 0.5;
    this.f.scale.set(0.046 * w, 0.105 * w * (1 + j) * (1 - Math.abs(lean) * 0.28), 1);
    this.f.material.opacity = Math.min(1, 0.45 + k);
    this.h.scale.setScalar((0.55 + 0.75 * k) * (1 + j * 0.5));
    this.h.material.opacity = 0.35 + 0.6 * k;
  }
  end() {
    this.o.removeFromParent();
    this.f.material.dispose();
    this.h.material.dispose();
  }
}
/** The lamp in his hands. The left one carries it, the right one goes between it and the wind. */
export class Flame {
  /** 0 out .. 1 */ k = 1;
  /** the hand before the flame, 0..1 */ hand = 0;
  /** what the flame feels, for the eye */ wind = { x: 0, y: 0 };
  lamp: Clay;
  private P: Posed;
  private beam: { pos: V3; k: number } | null;
  private hx = -0.1;
  private hz = 0.08;
  private steer: (r: Rig, dt: number) => void;
  private lay: (r: Rig) => void;
  private up = true;
  constructor(private m: Run) {
    const g = m.g,
      P = (this.P = g.player as unknown as Posed);
    this.lamp = new Clay(m);
    P.root.add(this.lamp.o);
    this.beam = g.heritage.lantern(true);
    this.steer = (r, dt) => this.arms(r, dt);
    this.lay = (r) => {
      r.palm(0, _p);
      this.lamp.o.position.copy(_p).add(_s.set(0, 0.03, 0.015));
      this.lamp.burn(this.k, this.wind);
      if (this.beam) {
        this.beam.k = this.k * (0.93 + 0.07 * Math.sin(g.time * 13)) * (g.player.camera.mode === 'cinematic' ? 0.36 : 1);
        P.root.localToWorld(this.beam.pos.copy(this.lamp.o.position).add(_s.set(0, 0.16, 0.12)));
      }
    };
    this.grab();
    m.after(() => this.end());
  }
  /** Takes the hands; again after a scene that used them for something else. */
  grab() {
    this.P.pose = this.steer;
    this.P.posed = this.lay;
  }
  private arms(r: Rig, dt: number) {
    const a = r.palms[0],
      b = r.palms[1];
    r.local('Spine2', _s);
    _c.set(_s.x + 0.05, _s.y - 0.13 - r.crouch * 0.1, _s.z + 0.35);
    a.w = a.dir = 1;
    a.grip = 0.35;
    a.p.copy(_c);
    a.f.set(-0.62, 0.12, 0.78).normalize();
    a.n.set(0.1, 0.98, -0.15).normalize();
    /* the hand stands where the wind comes from, as far as an arm goes */ const y = this.P.root.rotation.y,
      c = Math.cos(y),
      s = Math.sin(y),
      l = Math.hypot(this.wind.x, this.wind.y);
    if (l > 0.05) {
      const x = -(this.wind.x * c - this.wind.y * s) / l,
        z = -(this.wind.x * s + this.wind.y * c) / l,
        e = 1 - Math.exp(-dt * 6);
      this.hx += (Math.max(-0.14, Math.min(0.03, x * 0.13)) - this.hx) * e;
      this.hz += (Math.max(0.03, Math.min(0.13, z * 0.13)) - this.hz) * e;
    }
    const e = this.hand * this.hand * (3 - 2 * this.hand);
    b.w = e;
    b.dir = 1;
    b.grip = 0.22;
    b.p.set(_c.x + this.hx, _c.y + 0.085, _c.z + 0.07 + this.hz);
    b.f.set(0.72, 0.66, 0.2).normalize();
    b.n.set(-this.hx, -0.05, -this.hz).normalize();
  }
  /** Out of his hands, for a scene or for good. */
  end() {
    if (!this.up) return;
    this.up = false;
    const P = this.P;
    this.lamp.end();
    this.m.g.heritage.lantern(false);
    if (P.pose === this.steer) {
      P.pose = P.posed = null;
      if (P.rig) P.rig.palms[0].w = P.rig.palms[1].w = 0;
    }
  }
}
/** Every house that has a lamp again. `t` of a light says after how many of his lamps it burns. One draw call. */
export class Valley {
  /** how many burn now, and how many should */ private n = { value: 0 };
  want = 0;
  private o: THREE.Points;
  constructor(m: Run, L: Line, row: V3[]) {
    const g = m.g,
      P: number[] = [],
      T: number[] = [],
      W = g.world;
    let q = 11;
    const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const put = (x: number, y: number, z: number, t: number) => {
      P.push(x, y, z);
      T.push(t);
    };
    for (const b of W.buildings) {
      if (b.s < 0.6) continue;
      const i = Math.floor(R() * (b.p.length / 2 - 1)) * 2,
        x = (b.p[i] + b.p[i + 2]) / 2,
        z = (b.p[i + 1] + b.p[i + 3]) / 2,
        d = Math.hypot(x + 600, z + 500);
      if (d > 2300) continue;
      const e = Math.hypot(b.p[i + 2] - b.p[i], b.p[i + 3] - b.p[i + 1]) || 1,
        near = L.near(x, z);
      let nx = (b.p[i + 3] - b.p[i + 1]) / e,
        nz = -(b.p[i + 2] - b.p[i]) / e;
      const cx = b.p.reduce((a, v, k) => (k % 2 ? a : a + v), 0) / (b.p.length / 2),
        cz = b.p.reduce((a, v, k) => (k % 2 ? a + v : a), 0) / (b.p.length / 2);
      if ((x - cx) * nx + (z - cz) * nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      put(
        x + nx * 0.35,
        Math.max(b.lo, W.heightAt(x, z)) + 1.5 + R() * 0.6,
        z + nz * 0.35,
        0.3 + (near.s / L.len) * row.length * 0.62 + near.off / 700 + R() * 1.7,
      );
    }
    row.forEach((p, i) => put(p.x, p.y + 1.25, p.z, i + 0.05));
    /* the finale: everybody walks behind him */ for (let s = 6; s < L.len - 8; s += 5 + R() * 5) {
      const a = L.at(s, (R() - 0.5) * 3);
      put(a.x, W.floorAt(a.x, a.z) + 1.2, a.z, row.length + 1 + R() * 2.5);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
    const mat = new THREE.PointsMaterial({
        color: 0xff9440,
        size: 1,
        sizeAttenuation: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      n = this.n;
    mat.customProgramCacheKey = () => 'valleylamps';
    mat.onBeforeCompile = (s) => {
      s.uniforms.uN = n;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aT; varying float vN; uniform float uN,gTime;')
        .replace(
          'gl_PointSize = size;',
          'float dd=-mvPosition.z; gl_PointSize=clamp(2100./dd,1.8,9.); vN=smoothstep(0.,.3,uN-aT)*smoothstep(70.,170.,dd)*clamp(1000./dd,.42,1.)*(.84+.16*sin(gTime*(4.+fract(aT*7.)*5.)+aT*40.));',
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vN;')
        .replace(
          '#include <color_fragment>',
          'float rr=length(gl_PointCoord-.5)*2.; diffuseColor.rgb*=mix(1.5,3.2,smoothstep(.5,.0,rr)); diffuseColor.a*=vN*smoothstep(1.,.15,rr);',
        );
    };
    this.o = new THREE.Points(geo, mat);
    this.o.frustumCulled = false;
    this.o.renderOrder = 3;
    this.o.name = 'valley-lamps';
    g.engine.adoptMaterial(mat);
    g.scene.add(this.o);
    m.each((dt) => {
      this.n.value += Math.max(-1, Math.min(1, this.want - this.n.value)) * (1 - Math.exp(-dt * 0.7));
    }, true);
    m.after(() => {
      this.o.removeFromParent();
      geo.dispose();
      mat.dispose();
    });
  }
  now(n: number) {
    this.want = this.n.value = n;
  }
}
/** Warm light on the back of a niche, from many lamps at its foot. */
export function glow(m: Run, x: number, y: number, z: number, size: number) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: round(), color: 0xffa860, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
  );
  s.position.set(x, y, z);
  s.scale.setScalar(size);
  s.renderOrder = 4;
  m.g.engine.adopt(s);
  m.g.scene.add(s);
  m.after(() => {
    s.removeFromParent();
    s.material.dispose();
  });
  return s.material;
}
/** A crutch under the right arm of somebody who already holds a lamp in the left hand. */
export function crutch(m: Run, n: Npc) {
  const w = n as unknown as { root: THREE.Object3D; act: ((r: Rig, dt: number) => void) | null },
    o = new THREE.Group(),
    wood = std(0x9b7444, 0.85),
    lamp = w.act;
  for (const s of [-1, 1]) {
    const l = mesh(rod(0.012, 0.86), wood, 0, 0.83, s * 0.045, o);
    l.rotation.x = s * 0.055;
  }
  mesh(rod(0.014, 0.44), wood, 0, 0.22, 0, o);
  mesh(new THREE.CapsuleGeometry(0.02, 0.15, 4, 10).rotateX(Math.PI / 2), std(0x3b3530, 1), 0, 1.27, 0, o);
  mesh(rod(0.013, 0.1).rotateX(Math.PI / 2), wood, 0, 0.88, 0, o);
  o.position.set(-0.25, 0, 0.06);
  o.rotation.z = -0.05;
  w.root.add(o);
  m.g.engine.adopt(o);
  const act = (r: Rig, dt: number) => {
    lamp?.(r, dt);
    const p = r.palms[1];
    p.w = p.dir = p.grip = 1;
    p.p.set(-0.285, 0.89, 0.07);
    p.f.set(0.1, -0.25, 1).normalize();
    p.n.set(0.95, -0.1, -0.1).normalize();
  };
  w.act = act;
  m.after(() => {
    o.removeFromParent();
    if (w.act === act) w.act = null;
  });
}
/** A snowball. */
export function snowball() {
  const g = new THREE.IcosahedronGeometry(0.05, 3),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 1 + 0.05 * Math.sin(x * 160 + y * 90) + 0.05 * Math.sin(z * 130 - y * 70);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return mesh(g, std(0xe9eef4, 0.8), 0, 0, 0);
}
