import { type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import type { Game, Npc, PlayerApi, V3 } from '../../core/types';
import { lamp } from '../kit';
import { canvasTex, mesh, once, std } from '../life/things';
import type { Run } from '../run';
/** What a dark slope needs: a lantern in the hand, wind that comes in gusts, and an ear that says from where. */
type Posed = {
  root: THREE.Object3D;
  pose?: ((r: Rig, dt: number) => void) | null;
  posed?: ((r: Rig) => void) | null;
  act?: ((r: Rig, dt: number) => void) | null;
};
const _s = new THREE.Vector3();
/** Storm lantern in the left hand. The hero's one lights the ground; the ones of other people only glow. */
export class Lantern {
  /** the flame, 0 out .. 1 */ k = 1;
  o = lamp(true);
  private hero: boolean;
  private flame: THREE.MeshStandardMaterial;
  private halo: THREE.SpriteMaterial;
  private a = 0;
  private av = 0;
  private last = 0;
  /** seconds the right hand stays at the mouth */ shout = 0;
  private sh = 0;
  private steer: (r: Rig, dt: number) => void;
  private lay: (r: Rig) => void;
  private beam: { pos: V3; k: number } | null = null;
  constructor(
    private g: Game,
    private who: Posed,
    private high = 0,
  ) {
    this.hero = 'posed' in who;
    const glass = this.o.children[1] as THREE.Mesh,
      s = this.o.children.at(-1) as THREE.Sprite;
    this.flame = (glass.material as THREE.MeshStandardMaterial).clone();
    glass.material = this.flame;
    this.halo = s.material;
    s.scale.setScalar(this.hero ? 1.15 : 2.1);
    who.root.add(this.o);
    if (this.hero) this.beam = g.heritage.lantern(true);
    this.steer = (r, dt) => {
      this.arm(r, dt);
      if (!this.hero) {
        this.o.position.copy(r.palms[0].p);
        this.hang();
      }
    };
    this.lay = (r) => {
      r.palm(0, this.o.position);
      this.hang();
      if (this.beam) {
        this.beam.k = this.k * (this.g.player.camera.mode === 'cinematic' ? 0.36 : 1);
        /* a face is nearer to it than the ground */ this.who.root.localToWorld(this.beam.pos.copy(this.o.position).add(_s.set(0.04, 0.16, 0.1)));
      }
    };
    this.grab();
  }
  /** Takes the hands; again after a scene that used them for something else. */
  grab() {
    if (this.hero) {
      this.who.pose = this.steer;
      this.who.posed = this.lay;
    } else this.who.act = this.steer;
  }
  private arm(r: Rig, dt: number) {
    const p = r.palms[0],
      low = r.crouch * 0.12;
    r.local('Spine2', _s);
    p.dir = 1;
    p.w = 1;
    p.grip = 1;
    p.p.set(_s.x + 0.27, _s.y - 0.17 + this.high - low, _s.z + 0.31);
    p.f.set(-0.35, -0.45, 0.82).normalize();
    p.n.set(-0.9, -0.3, -0.3).normalize();
    /* the lantern swings after every step and in the wind */ const v = r.speed,
      acc = (v - this.last) / Math.max(dt, 0.004);
    this.last = v;
    this.av += (-this.a * 46 - this.av * 3.2 + Math.max(-30, Math.min(30, acc)) * 0.6 + Math.sin(this.g.time * 9.1) * v * 1.5) * Math.min(dt, 0.04);
    this.a = Math.max(-0.7, Math.min(0.7, this.a + this.av * Math.min(dt, 0.04)));
    this.flame.emissiveIntensity = 6 * this.k;
    this.halo.opacity = this.k * (0.9 + 0.1 * Math.sin(this.g.time * 11));
    if (!this.hero) return;
    this.shout -= dt;
    this.sh = Math.max(0, Math.min(1, this.sh + (this.shout > 0 ? dt : -dt) * 4));
    const e = this.sh * this.sh * (3 - 2 * this.sh),
      q = r.palms[1];
    r.local('Head', _s);
    q.w = e;
    q.dir = 1;
    q.grip = 0.25;
    q.p.set(_s.x - 0.085, _s.y - 0.03, _s.z + 0.15);
    q.f.set(0.25, 0.75, 0.55).normalize();
    q.n.set(0.85, -0.1, -0.5).normalize();
  }
  private hang() {
    const o = this.o;
    o.rotation.set(this.a, 0, this.a * 0.35);
    o.position.add(_s.set(0, -0.33, 0).applyEuler(o.rotation));
  }
  end() {
    this.o.removeFromParent();
    this.flame.dispose();
    this.halo.dispose();
    const w = this.who;
    if (this.hero) {
      this.g.heritage.lantern(false);
      if (w.pose === this.steer) {
        w.pose = w.posed = null;
        const r = (w as unknown as { rig: Rig | null }).rig;
        if (r) r.palms[0].w = r.palms[1].w = 0;
      }
    } else if (w.act === this.steer) w.act = null;
  }
}
export const lantern = (m: Run, who: PlayerApi | Npc, high = 0) => {
  const l = new Lantern(m.g, who as unknown as Posed, high);
  m.after(() => l.end());
  return l;
};
const puffs = once(() =>
  canvasTex(128, 32, (x) => {
    for (let i = 0; i < 26; i++) {
      const a = 8 + Math.random() * 112,
        b = 8 + Math.random() * 16,
        r = 5 + Math.random() * 13,
        q = x.createRadialGradient(a, b, 0, a, b, r);
      q.addColorStop(0, 'rgba(255,255,255,.13)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = q;
      x.fillRect(0, 0, 128, 32);
    }
  }),
);
/** Wind that comes and goes. `s` 0 calm .. 1 full; you hear it coming before it is there. */
export class Gusts {
  s = 0;
  private want = 0;
  private t: number;
  private loop;
  private bits: { o: THREE.Sprite; f: number; side: number; h: number; v: number }[] = [];
  /** how much light falls on the dust */ lit = 1;
  /** where it blows to */ dir = new THREE.Vector2(0.8, 0.6);
  /** asked before every gust: the heading it takes this time */ turns: (() => number) | null = null;
  constructor(
    private m: Run,
    public calm: [number, number],
    public blow: [number, number] = [3.8, 5.6],
  ) {
    const g = m.g;
    this.t = calm[0];
    this.loop = g.audio.loop('gust', { vol: 0 });
    const w = g.engine.uniforms.gWind.value as THREE.Vector2;
    if (w.length() > 0.05) this.dir.copy(w).normalize();
    for (let i = 0; i < 12; i++) {
      const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), color: 0xa9875f, transparent: true, depthWrite: false, opacity: 0 }));
      o.scale.set(3.2 + (i % 3) * 0.9, 0.34 + (i % 4) * 0.12, 1);
      o.visible = false;
      g.scene.add(o);
      this.bits.push({ o, f: i / 12, side: (((i * 7) % 12) - 5.5) * 0.8, h: 0.08 + ((i * 5) % 12) ** 1.4 * 0.045, v: 9 + (i % 4) * 1.6 });
    }
    m.each((dt) => this.tick(dt), true);
    m.after(() => this.end());
  }
  get blowing() {
    return this.want > 0;
  }
  private tick(dt: number) {
    this.t -= dt;
    if (this.t <= 0) {
      const [a, b] = this.want ? this.calm : this.blow;
      this.want = this.want ? 0 : 1;
      this.t = a + Math.random() * (b - a) + (this.want ? 1.2 : 0);
      if (this.want && this.turns) {
        const y = this.turns();
        this.dir.set(Math.sin(y), Math.cos(y));
      }
    }
    this.s = Math.max(0, Math.min(1, this.s + (this.want ? dt / 1.5 : -dt / 1.1)));
    this.loop.set({ vol: this.s ** 1.5 * 1.5, rate: 0.9 + 0.2 * this.s });
    const P = this.m.g.player.position;
    for (const b of this.bits) {
      b.o.visible = this.s > 0.03;
      b.f += (dt * b.v) / 16;
      if (b.f > 1) {
        b.f -= 1;
        b.side = (Math.random() - 0.5) * 9;
      }
      const d = (b.f - 0.5) * 16,
        x = P.x + this.dir.x * d - this.dir.y * b.side,
        z = P.z + this.dir.y * d + this.dir.x * b.side;
      b.o.position.set(x, this.m.g.world.heightAt(x, z) + b.h + 0.12, z);
      /* only what the lantern reaches */ b.o.material.opacity = 0.3 * this.s * this.lit * Math.max(0.12, 1 - Math.hypot(d, b.side) / 7);
    }
  }
  private end() {
    this.loop.stop(0.6);
    for (const b of this.bits) {
      b.o.removeFromParent();
      b.o.material.dispose();
    }
  }
}
/** A ring on the ground round him. Its bright part says where a sound came from; the wider, the less sure. */
export class Ear {
  private el = document.createElement('div');
  private t = 9;
  private yaw = 0;
  private secs = 3;
  constructor(m: Run) {
    this.el.className = 'b-ear';
    m.g.ui.over(this.el);
    m.each((dt) => {
      this.t += dt;
      const k = this.t < 0.25 ? this.t / 0.25 : Math.max(0, 1 - (this.t - 0.25) / this.secs);
      this.el.style.opacity = String(k);
      if (k > 0) {
        const g = m.g;
        _s.copy(g.player.position).project(g.camera);
        this.el.style.left = `${(_s.x * 50 + 50).toFixed(2)}%`;
        this.el.style.top = `${(50 - _s.y * 50).toFixed(2)}%`;
      }
      if (k > 0) this.el.style.setProperty('--a', `${((m.g.player.camera.yaw - this.yaw) * 180) / Math.PI}deg`);
    }, true);
    m.after(() => m.g.ui.over(null));
  }
  show(yaw: number, half: number, secs = 3) {
    this.yaw = yaw;
    this.secs = secs;
    this.t = 0;
    this.el.style.setProperty('--w', `${(half * 180) / Math.PI}deg`);
  }
}
/** "Behind you, on the right": the same in words. */
export function where(from: number, to: number): Pair {
  const a = ((((from - to) * 180) / Math.PI + 540) % 360) - 180,
    b = Math.abs(a),
    s = a > 0 ? ['right', 'راست'] : ['left', 'چپ'];
  return b < 22
    ? ['straight ahead', 'پیش رویت']
    : b < 65
      ? [`ahead, a little ${s[0]}`, `پیش رو، کمی به ${s[1]}`]
      : b < 115
        ? [`on the ${s[0]}`, `طرف ${s[1]}`]
        : b < 158
          ? [`behind you, on the ${s[0]}`, `پشت سرت، طرف ${s[1]}`]
          : ['behind you', 'پشت سرت'];
}
const wool = once(() => std(0x35518a, 1)),
  bark = once(() => std(0x8a6a45, 0.9));
/** A boy's scarf, lost and stepped on. */
export function scarf() {
  const o = new THREE.Group(),
    q = new THREE.PlaneGeometry(0.95, 0.24, 40, 8),
    p = q.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    p.setXYZ(i, x * (1 - 0.12 * Math.sin(x * 5)), y + 0.14 * Math.sin(x * 4.2), 0.03 + 0.03 * Math.sin(x * 13 + y * 9) + 0.022 * Math.sin(y * 26 + x * 4));
  }
  q.computeVertexNormals();
  q.rotateX(-Math.PI / 2);
  mesh(q, new THREE.MeshStandardMaterial({ color: wool().color, roughness: 1, side: THREE.DoubleSide }), 0, 0, 0, o);
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++)
      mesh(new THREE.CapsuleGeometry(0.006, 0.07, 3, 5).rotateZ(Math.PI / 2), wool(), s * 0.5, 0.028, -0.11 + i * 0.027 + 0.14 * Math.sin(s * 2) * -1, o);
  return o;
}
/** A herd boy's stick. */
export function stick() {
  const o = new THREE.Group(),
    c = new THREE.CatmullRomCurve3(
      [
        [-0.62, 0.03, 0],
        [-0.2, 0.035, 0.03],
        [0.25, 0.03, -0.01],
        [0.55, 0.03, 0.03],
        [0.66, 0.03, 0.12],
        [0.58, 0.03, 0.2],
      ].map((p) => new THREE.Vector3(...(p as [number, number, number]))),
    );
  mesh(new THREE.TubeGeometry(c, 40, 0.014, 8), bark(), 0, 0, 0, o);
  return o;
}
/** One big boulder and two small ones, the same rocks that lie on the slopes. */
export async function boulder(g: Game, x: number, z: number, r = 1.2) {
  const root = new THREE.Group(),
    y0 = g.world.floorAt(x, z),
    all = await Promise.all([4, 1, 2].map((n) => g.assets.model(`nature/rock_${n}.glb`).catch(() => null)));
  for (const [i, [dx, dz, w]] of [
    [0, 0, r * 2.4],
    [r * 1.35, r * 0.5, r * 1.1],
    [-r * 1.25, r * 0.6, r * 0.8],
  ].entries()) {
    const o = all[i]?.scene.clone();
    if (!o) continue;
    o.updateMatrixWorld(true);
    const k = new THREE.Box3().setFromObject(o),
      d = k.getSize(new THREE.Vector3()),
      f = w / Math.max(d.x, d.z),
      t = new THREE.Group();
    o.position.sub(k.getCenter(new THREE.Vector3())).add(_s.set(0, d.y * 0.42, 0));
    t.add(o);
    t.scale.set(f, f * (i ? 1 : 1.15), f);
    t.rotation.y = i * 1.7 + x;
    t.position.set(dx, g.world.floorAt(x + dx, z + dz) - y0, dz);
    t.traverse((q) => {
      q.castShadow = q.receiveShadow = true;
    });
    root.add(t);
  }
  root.position.set(x, y0, z);
  root.name = 'boulder';
  g.scene.add(root);
  g.engine.adopt(root);
  const c = g.physics.staticBox(x, y0 + r * 0.6, z, r * 0.95, r * 0.8, r * 0.8, x);
  return () => {
    root.removeFromParent();
    g.physics.world.removeCollider(c, false);
  };
}
const print = once(
  () =>
    new THREE.MeshStandardMaterial({
      map: canvasTex(64, 64, (x) => {
        x.clearRect(0, 0, 64, 64);
        for (const s of [-1, 1]) {
          x.save();
          x.translate(32 + s * 8, 32);
          x.rotate(s * 0.13);
          const q = x.createRadialGradient(0, 0, 2, 0, 0, 15);
          q.addColorStop(0, 'rgba(24,15,8,.9)');
          q.addColorStop(1, 'rgba(30,19,10,0)');
          x.scale(0.55, 1.5);
          x.fillStyle = q;
          x.beginPath();
          x.arc(0, 0, 15, 0, 7);
          x.fill();
          x.restore();
        }
      }),
      transparent: true,
      depthWrite: false,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
);
/** Small cloven prints from one place to another, not quite straight: a lamb that did not know where it was going. */
export function hoofs(g: Game, a: { x: number; z: number }, b: { x: number; z: number }) {
  const W = g.world,
    d = Math.hypot(b.x - a.x, b.z - a.z),
    n = Math.min(260, Math.floor(d / 0.19)),
    o = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.085, 0.1).rotateX(-Math.PI / 2), print(), n),
    ux = (b.x - a.x) / d,
    uz = (b.z - a.z) / d,
    up = new THREE.Vector3(),
    f = new THREE.Vector3(),
    r = new THREE.Vector3(),
    M = new THREE.Matrix4();
  const at = (t: number) => {
    const w = Math.sin(t * 0.21) * 1.5 * Math.min(1, t / 5, (d - t) / 5) + Math.sin(t * 0.7) * 0.25;
    return [a.x + ux * t - uz * w, a.z + uz * t + ux * w];
  };
  for (let i = 0; i < n; i++) {
    const t = (i / n) * d,
      [x0, z0] = at(t),
      [x1, z1] = at(t + 0.3),
      s = i % 2 ? 0.06 : -0.06,
      l = Math.hypot(x1 - x0, z1 - z0) || 1,
      x = x0 - ((z1 - z0) / l) * s,
      z = z0 + ((x1 - x0) / l) * s;
    up.set(W.heightAt(x - 0.3, z) - W.heightAt(x + 0.3, z), 0.6, W.heightAt(x, z - 0.3) - W.heightAt(x, z + 0.3)).normalize();
    f.set(x1 - x0, 0, z1 - z0)
      .addScaledVector(up, -((x1 - x0) * up.x + (z1 - z0) * up.z))
      .normalize();
    r.crossVectors(up, f);
    M.makeBasis(r, up, f).setPosition(x, W.heightAt(x, z) + 0.012, z);
    o.setMatrixAt(i, M);
  }
  o.receiveShadow = true;
  o.frustumCulled = false;
  g.scene.add(o);
  g.engine.adopt(o);
  return () => {
    o.removeFromParent();
    o.geometry.dispose();
    o.dispose();
  };
}
