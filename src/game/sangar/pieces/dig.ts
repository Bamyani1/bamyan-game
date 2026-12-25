import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Rig } from '../../../actors/rig';
import { digits, type Pair } from '../../../core/read';
import type { Game, V3 } from '../../../core/types';
import { Hands, along } from '../../life/hands';
import { Puffs, share, std } from '../../life/things';
import type { Run } from '../../run';
import { Source, type Plan } from '../noise';
import { DEEP, type Cellars } from './cellar';
/** Digging where nobody may hear it: the sign that says when noise is safe, the wall of earth, and the pick. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Something loud. `now` stands on the sign while it sounds, `start` makes the sound. */
export interface Cover {
  id: string;
  now: Pair;
  /** one round in seconds, and when it is loud in it */ round: number;
  spans: [number, number][];
  start?: (secs: number) => void;
}
export const SIGN = {
  quiet: ['Quiet. Stop digging', 'خاموشی است، کندن را بس کن'] as Pair,
  above: ['He stands right above you. Stop digging', 'درست بالای سرت ایستاده، کندن را بس کن'] as Pair,
  heard: (n: number, of: number): Pair => [`They heard you ${n} of ${of} times`, `${digits(n)} بار از ${digits(of)} بار شنیدند`],
  none: ['Nobody has heard you', 'هیچ‌کس نشنیده'] as Pair,
};
const CSS = `
.d-ear{position:absolute;left:53%;top:15%;transform:translateX(-50%);display:flex;align-items:center;gap:1.1rem;padding:.75rem 1.5rem .8rem 1.1rem;border-radius:.5rem;background:rgba(18,12,6,.72);border:.16rem solid var(--c);min-width:24rem;transition:border-color .15s,opacity .3s}
.d-ear.off{opacity:0}.d-ear svg{width:3.1rem;height:3.1rem;flex:none;fill:none;stroke:var(--c);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}.d-ear div{flex:1}.d-ear p{margin:0;font:500 1.45rem/1.25 Kufi;color:var(--c);white-space:nowrap}.d-ear p.fa{direction:rtl;text-align:left;font-size:1.35rem}
.d-ear u{display:block;height:.34rem;margin:.45rem 0 .4rem;border-radius:.2rem;background:rgba(234,223,201,.2);overflow:hidden;text-decoration:none}.d-ear u i{display:block;height:100%;width:100%;transform-origin:left;background:var(--c)}
.d-ear small{display:flex;gap:.8rem;align-items:center;font:400 1.02rem Kufi;color:#e8dcc4;white-space:nowrap}.d-ear small b{display:flex;gap:.3rem}.d-ear small b i{width:.72rem;height:.72rem;border-radius:50%;border:.13rem solid #e8dcc4}.d-ear small b i.on{background:#ff7a5c;border-color:#ff7a5c}
.d-ear.go{--c:#8fe3c5}.d-ear.no{--c:#ff9a7c}.d-ear.bump{animation:d-bump .35s}@keyframes d-bump{30%{transform:translateX(-50%) scale(1.07)}}`;
const BOLT = '<svg viewBox="0 0 24 24"><path d="M13 2 5 14h6l-1 8 9-13h-6z"/></svg>',
  HAND = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M5.6 5.6 18.4 18.4"/></svg>';
/** What covers him, and who has heard him. */
export class Ears {
  covers: { c: Cover; s: Source }[] = [];
  /** blows that somebody heard */ heard = 0;
  most = 3;
  /** somebody stands so near that nothing covers him */ above = false;
  /** how much of that is left, 1 to 0 */ rest = 0;
  private calm = 0;
  private e: HTMLElement | null = null;
  private css = document.createElement('style');
  private last = '';
  private late = 9;
  constructor(
    private m: Run,
    list: Cover[],
    lead = 1.5,
  ) {
    this.css.textContent = CSS;
    for (const c of list) this.add(c, lead);
    m.each((dt) => this.tick(dt), true);
    m.after(() => this.remove());
  }
  add(c: Cover, lead = 1.5) {
    const plan: Plan = {
        id: c.id,
        name: c.now,
        at: this.m.g.player.position,
        r: 1e9,
        round: c.round,
        spans: c.spans,
        on: (k, s) => {
          if (k === 'begin') c.start?.(s.left);
        },
      },
      s = new Source(plan);
    s.begin(lead);
    this.covers.push({ c, s });
    return s;
  }
  private get loud() {
    let b: { c: Cover; s: Source } | null = null;
    for (const q of this.covers) if (q.s.sounding && (!b || q.s.left > b.s.left)) b = q;
    return b;
  }
  /** Noise is safe now; the very end of a thunder still counts. */ get safe() {
    return !this.above && (!!this.loud || this.late < 0.35);
  }
  /** Seconds until the next loud moment. */ get wait() {
    return Math.min(...this.covers.map((q) => q.s.wait));
  }
  /** Seconds this one still lasts. */ get left() {
    return this.above ? 0 : (this.loud?.s.left ?? 0);
  }
  /** A blow falls. True if nobody could hear it. */
  blow() {
    if (this.safe) {
      if (this.heard && ++this.calm >= 8) {
        this.calm = 0;
        this.heard--;
      }
      return true;
    }
    this.calm = 0;
    this.heard++;
    const e = this.e;
    if (e) {
      e.classList.remove('bump');
      void e.offsetWidth;
      e.classList.add('bump');
    }
    return false;
  }
  show(on: boolean) {
    if (!on) {
      this.e?.classList.add('off');
      return;
    }
    if (!this.e) {
      document.head.appendChild(this.css);
      this.e = document.createElement('div');
      this.e.className = 'd-ear';
      this.e.innerHTML = '<span></span><div><p></p><p class="fa"></p><u><i></i></u><small><b></b><span></span><span class="fa"></span></small></div>';
      document.querySelector('.b-hud')?.appendChild(this.e);
      this.last = '';
    }
    this.e.classList.remove('off');
  }
  private tick(dt: number) {
    for (const q of this.covers) q.s.update(dt);
    const l = this.loud;
    this.late = l ? 0 : this.late + dt;
    const e = this.e;
    if (!e || e.classList.contains('off')) return;
    const go = this.safe,
      now = this.above ? SIGN.above : l ? l.c.now : go ? null : SIGN.quiet;
    const key = `${now?.[0] ?? this.last.split('|')[0]}|${go}|${this.heard}|${this.most}`;
    if (key !== this.last) {
      this.last = key;
      e.classList.toggle('go', go);
      e.classList.toggle('no', !go);
      const [a, b] = e.querySelectorAll('p'),
        fa = this.m.g.settings.dari;
      if (now) {
        a.textContent = now[0];
        b.textContent = now[1] ?? '';
      }
      b.hidden = !fa;
      e.firstElementChild!.innerHTML = go ? BOLT : HAND;
      const s = e.querySelector('small')!,
        t = this.heard ? SIGN.heard(this.heard, this.most) : SIGN.none;
      s.children[0].innerHTML = Array.from({ length: this.most }, (_, i) => `<i class="${i < this.heard ? 'on' : ''}"></i>`).join('');
      s.children[1].textContent = t[0];
      s.children[2].textContent = fa ? (t[1] ?? '') : '';
    }
    const all = l ? l.c.spans.reduce((q, [a, b]) => Math.max(q, b - a), 0) : 8;
    (e.querySelector('u i') as HTMLElement).style.transform = `scaleX(${clamp(this.above ? this.rest : l ? l.s.left / all : 1 - this.wait / all).toFixed(3)})`;
  }
  remove() {
    this.covers = [];
    this.e?.remove();
    this.e = null;
    this.css.remove();
  }
}
/** Thunder that rolls as long as the sign says. */
export const thunder = (g: Game, now: Pair, round: number, spans: [number, number][]): Cover => ({
  id: 'thunder',
  now,
  round,
  spans,
  start: (secs) => {
    const n = Math.max(1, Math.round(secs / 4));
    for (let i = 0; i < n; i++) window.setTimeout(() => g.audio.play('thunder', { vol: 0.85 - 0.12 * i, rate: 0.86 + 0.09 * ((i * 7) % 3) }), i * 3600);
  },
});

/** A heap of dug earth, one metre wide and high; scale it. */
export function mound(mat: THREE.Material) {
  const g = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    p = g.attributes.position,
    k = new Uint8Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      q = 1 + 0.12 * Math.sin(x * 7 + z * 5) + 0.09 * Math.sin(z * 13 - x * 9);
    p.setXYZ(i, x * q, y * y * q, z * q);
    k.set([255, 90, 100, 128], i * 4);
  }
  g.computeVertexNormals();
  g.setAttribute('k', new THREE.BufferAttribute(k, 4, true));
  const o = new THREE.Mesh(g, mat);
  o.receiveShadow = true;
  return o;
}

const NU = 24,
  NV = 24,
  R2 = 0.13;
/** Earth that closes a way: every blow takes a bite out of it, until light comes through. */
export class Face {
  readonly mesh: THREE.Mesh;
  done = 0;
  through = false;
  private D = new Float32Array((NU + 1) * (NV + 1));
  private inner: number[] = [];
  private col: RAPIER.Collider | null;
  private hx: number;
  private hy: number;
  private lumps: { p: V3; v: V3; r: number; s: number }[] = [];
  private stones: THREE.InstancedMesh;
  private pile: THREE.Mesh;
  private dust = new Puffs(7, 0xa8906e, 1.1, 0.5, 1.3, 0.3);
  private puff = 0;
  private bite: number;
  private nth = 0;
  readonly fwd: V3;
  readonly side: V3;
  /** `at`: middle of the floor where the earth begins, yaw into it. `blows`: how many it takes. */
  constructor(
    private m: Run,
    private c: Cellars,
    readonly at: { x: number; z: number; yaw: number },
    readonly depth: number,
    readonly blows: number,
    mat: THREE.Material,
    w = 0.86,
    h = 2.2,
  ) {
    const g = m.g;
    this.hx = w + 0.4;
    this.hy = h + 0.4;
    this.fwd = V(Math.sin(at.yaw), 0, Math.cos(at.yaw));
    this.side = V(Math.cos(at.yaw), 0, -Math.sin(at.yaw));
    const n = this.D.length,
      geo = new THREE.BufferGeometry(),
      k = new Uint8Array(n * 4),
      ix: number[] = [],
      uv = new Float32Array(n * 2);
    for (let j = 0; j <= NV; j++)
      for (let i = 0; i <= NU; i++) {
        const o = j * (NU + 1) + i,
          u = this.u(i),
          v = this.v(j);
        if (Math.abs(u) < w - 0.1 && v > 0.12 && v < h - 0.15) this.inner.push(o);
        uv[o * 2 + 1] = v;
        k[o * 4] = 255;
        k[o * 4 + 1] = 90;
        k[o * 4 + 2] = 90;
        k[o * 4 + 3] = 128;
        if (i < NU && j < NV) {
          const a = o,
            b = o + 1,
            d = o + NU + 1,
            e = d + 1;
          ix.push(a, d, b, b, d, e);
        }
        this.D[o] = 0.09 * Math.sin(u * 5.1 + at.x) * Math.sin(v * 4.3) + 0.06 * Math.sin(u * 11 + v * 7);
      }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('k', new THREE.BufferAttribute(k, 4, true));
    geo.setIndex(ix);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'dig-face';
    this.mesh.receiveShadow = this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.lay();
    this.bite = (depth * 0.92 * (2 * w) * h) / (Math.PI * R2 * blows);
    this.stones = new THREE.InstancedMesh(lump(), (clod ??= std(0xa38c6c, 1)), 48);
    this.stones.count = 0;
    this.stones.frustumCulled = false;
    this.stones.castShadow = true;
    this.pile = mound(mat);
    this.pile.visible = false;
    const b = this.point(-0.55, 0, -0.95);
    this.pile.position.copy(b);
    for (const o of [this.mesh, this.stones, this.pile, this.dust.o]) {
      g.scene.add(o);
      g.engine.adopt(o);
    }
    this.col = g.physics.staticBox(at.x, DEEP + 1.3, at.z, this.hx, 1.5, 0.5, at.yaw);
    this.wall();
    m.each((dt) => this.tick(dt), true);
    m.after(() => this.remove());
  }
  private u(i: number) {
    return (i / NU - 0.5) * 2 * this.hx;
  }
  private v(j: number) {
    return (j / NV) * this.hy - 0.12;
  }
  /** World place: metres to the left, up, and into the earth. */ point(u: number, v: number, d: number, out = V()) {
    return out
      .set(this.at.x, DEEP + v, this.at.z)
      .addScaledVector(this.side, u)
      .addScaledVector(this.fwd, d);
  }
  /** How far the front has gone back. */ get front() {
    return this.done * this.depth;
  }
  private lay() {
    const p = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j <= NV; j++)
      for (let i = 0; i <= NU; i++) {
        const o = j * (NU + 1) + i;
        this.point(this.u(i), this.v(j), this.D[o], _a);
        p.setXYZ(o, _a.x, _a.y, _a.z);
      }
    p.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
  private wall() {
    const d = this.front + 0.5;
    this.col?.setTranslation({ x: this.at.x + this.fwd.x * d, y: DEEP + 1.3, z: this.at.z + this.fwd.z * d });
  }
  /** Takes a bite. The deepest corner is left alone, so that the front goes back evenly. */
  strike(power = 1) {
    if (this.through) return;
    let bu = 0,
      bv = 1.2,
      b = 1e9;
    for (let t = 0; t < 9; t++) {
      this.nth++;
      const u = (((this.nth * 0.618) % 1) - 0.5) * (this.hx - 0.42) * 2,
        v = 0.3 + ((this.nth * 0.755) % 1) * (this.hy - 0.85),
        i = Math.round((u / this.hx / 2 + 0.5) * NU),
        j = Math.round(((v + 0.12) / this.hy) * NV),
        d = this.D[j * (NU + 1) + i] + Math.abs(v - 1.2) * 0.05;
      if (d < b) {
        b = d;
        bu = u;
        bv = v;
      }
    }
    for (let j = 0; j <= NV; j++)
      for (let i = 0; i <= NU; i++) {
        const u = this.u(i) - bu,
          v = this.v(j) - bv,
          r = u * u + v * v;
        if (r < 0.6) this.D[j * (NU + 1) + i] += this.bite * power * Math.exp(-r / R2) * (0.85 + 0.3 * Math.sin(u * 23 + v * 17));
      }
    for (let j = 1; j < NV; j++)
      for (let i = 1; i < NU; i++) {
        const o = j * (NU + 1) + i,
          a = (this.D[o - 1] + this.D[o + 1] + this.D[o - NU - 1] + this.D[o + NU + 1]) / 4;
        this.D[o] += (a - this.D[o]) * 0.22;
      }
    let s = 0;
    for (const o of this.inner) s += clamp(this.D[o] / this.depth);
    this.done = Math.min(1, s / this.inner.length / 0.9);
    this.lay();
    this.wall();
    const at = this.point(bu, bv, b + 0.05);
    this.spill(at, 7);
    this.pile.visible = true;
    const q = 0.25 + 0.5 * Math.sqrt(this.done);
    this.pile.scale.set(q * 0.75, q * 0.62, q * 1.25);
    if (this.done >= 0.999) this.open();
  }
  /** Lumps of earth that fall from a place. */
  private spill(p: V3, n: number) {
    for (let i = 0; i < n; i++) {
      if (this.lumps.length >= 48) this.lumps.shift();
      this.lumps.push({
        p: p.clone().add(V((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)),
        v: this.fwd
          .clone()
          .multiplyScalar(-0.5 - Math.random() * 1.1)
          .add(V((Math.random() - 0.5) * 0.8, Math.random() * 1.2, (Math.random() - 0.5) * 0.8)),
        r: Math.random() * 6,
        s: 0.018 + Math.random() ** 2.5 * 0.075,
      });
    }
    this.dust.o.position.copy(p).addScaledVector(this.fwd, -0.2);
    this.puff = 0.5;
  }
  /** The rest falls in: the way is open. */
  open() {
    if (this.through) return;
    this.through = true;
    this.done = 1;
    this.mesh.visible = false;
    if (this.col) {
      this.m.g.physics.world.removeCollider(this.col, false);
      this.col = null;
    }
    for (let i = 0; i < 5; i++) this.spill(this.point((i - 2) * 0.3, 0.6 + (i % 3) * 0.55, this.depth), 9);
    this.puff = 1.4;
    const a = this.m.g.audio;
    a.play('load_down', { pos: this.point(0, 0.5, 0), vol: 0.9 });
    a.play('break_open', { pos: this.point(0, 1, this.depth), vol: 0.8 });
  }
  private tick(dt: number) {
    if (this.gone) return;
    this.puff -= dt;
    this.dust.update(dt, this.puff > 0, 1.1);
    let n = 0;
    for (const l of this.lumps) {
      if (l.v.lengthSq() > 0) {
        l.v.y -= 9.8 * dt;
        l.p.addScaledVector(l.v, dt);
        l.r += dt * 6;
        if (l.p.y < DEEP + l.s * 0.6) {
          l.p.y = DEEP + l.s * 0.6;
          if (l.v.y < -1.2) {
            l.v.y *= -0.18;
            l.v.x *= 0.4;
            l.v.z *= 0.4;
          } else l.v.set(0, 0, 0);
        }
      }
      _q.setFromEuler(_e.set(l.r, l.r * 0.7, l.s * 40));
      this.stones.setMatrixAt(n++, _m.compose(l.p, _q, _a.set(l.s, l.s * 0.8, l.s * 1.1)));
    }
    this.stones.count = n;
    this.stones.instanceMatrix.needsUpdate = true;
  }
  private gone = false;
  remove() {
    if (this.gone) return;
    this.gone = true;
    for (const o of [this.mesh, this.stones, this.pile, this.dust.o]) o.removeFromParent();
    this.mesh.geometry.dispose();
    this.pile.geometry.dispose();
    this.stones.dispose();
    if (this.col) {
      this.m.g.physics.world.removeCollider(this.col, false);
      this.col = null;
    }
  }
}
let clod: THREE.MeshStandardMaterial | undefined, lumpG: THREE.BufferGeometry | undefined;
const lump = () => {
  if (!lumpG) {
    lumpG = new THREE.IcosahedronGeometry(1, 2);
    const p = lumpG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        k = 1 + 0.22 * Math.sin(x * 3.1 + 1) * Math.cos(z * 2.7) + 0.12 * Math.sin(y * 7 + x * 5) + 0.07 * Math.sin(z * 13);
      p.setXYZ(i, x * k * 1.15, y * k * 0.8, z * k);
    }
    lumpG = mergeVertices(lumpG.deleteAttribute('normal'));
    lumpG.computeVertexNormals();
    share(new THREE.Mesh(lumpG));
  }
  return lumpG;
};
const _a = V(),
  _b = V(),
  _x = V(),
  _z = V(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _m = new THREE.Matrix4();
/** Both hands and the pick for one blow, from the feet: x to his left, y up, z ahead. The upper hand is the right one. */
const LOW = [V(0.1, 1.0, 0.3), V(0.08, 1.12, 0.12), V(0.06, 1.2, 0.02), V(0.05, 1.04, 0.36), V(0.05, 1.0, 0.36), V(0.1, 1.0, 0.3)],
  HIGH = [V(-0.14, 1.18, 0.4), V(-0.24, 1.42, 0.06), V(-0.27, 1.52, -0.12), V(-0.06, 1.22, 0.62), V(-0.08, 1.14, 0.58), V(-0.14, 1.18, 0.4)],
  HIT = 0.6;
type Hero = {
  place(x: number, y: number, z: number, yaw: number): void;
  pose: ((r: Rig, dt: number) => void) | null;
  posed: ((r: Rig) => void) | null;
  root: THREE.Object3D;
  position: V3;
  yaw: number;
};
/** The pick in his hands. `u` runs 0..1 through one blow. */
export class Pick {
  u = -1;
  private h = new Hands();
  private o = new THREE.Group();
  private p: Hero;
  on = false;
  constructor(private m: Run) {
    this.p = m.g.player as unknown as Hero;
    void m.g.assets.instance('props/pickaxe.glb').then((q) => {
      if (!q || m.over) return;
      share(q);
      q.position.y = -0.1;
      this.o.add(q);
      m.g.engine.adopt(this.o);
    });
    m.after(() => this.drop());
  }
  private pose = (r: Rig, dt: number) => {
    const u = Math.max(0, this.u),
      b = along(LOW, u, _b).clone(),
      a = along(HIGH, u, _a).clone().sub(b).normalize(),
      n = V(0.55, -0.75, 0.1);
    n.addScaledVector(a, -n.dot(a)).normalize();
    const f = n.clone().cross(a),
      h = this.h;
    h.look = -0.05;
    h.stance(1);
    h.bend(u > 0.4 && u < 0.85 ? 0.34 : 0.14);
    h.body(0, b.clone().addScaledVector(a, 0.05), { f, n: n.clone().negate(), grip: 0.95, quick: 26 });
    h.body(1, b.addScaledVector(a, 0.4), { f: f.clone().negate(), n, grip: 0.95, quick: 26 });
    h.apply(r, dt);
  };
  private posed = (r: Rig) => {
    r.palm(0, _b);
    r.palm(1, _a);
    _a.sub(_b).normalize();
    _z.set(1, 0, 0).addScaledVector(_a, -_a.x).normalize();
    _x.crossVectors(_a, _z);
    this.o.position.copy(_b);
    this.o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _a, _z));
  };
  take() {
    if (this.on) return;
    this.on = true;
    this.p.root.add(this.o);
    this.p.pose = this.pose;
    this.p.posed = this.posed;
  }
  drop() {
    if (!this.on) return;
    this.on = false;
    this.u = -1;
    this.o.removeFromParent();
    if (this.p.pose === this.pose) {
      this.p.pose = this.p.posed = null;
      const r = (this.p as unknown as { rig: Rig | null }).rig;
      if (r) {
        r.palms[0].w = r.palms[1].w = 0;
      }
    }
  }
}
export interface Dig {
  face: Face;
  ears: Ears;
  label: Pair;
  /** a blow has fallen; safe: nobody heard it */ blow?: (safe: boolean) => void;
  /** he may not dig now */ held?: () => boolean;
  /** seconds for one blow */ pace?: number;
}
/** Digs until the way is open. He holds E, the pick falls again and again; when he lets go he is free at once. */
export async function dig(m: Run, d: Dig) {
  const g = m.g,
    P = g.player as unknown as Hero,
    F = d.face,
    pick = ((m.data.pick as Pick | undefined) ??= new Pick(m)),
    id = 'dig',
    T = d.pace ?? 1.15;
  let on = false,
    struck = false,
    x = 0;
  const here = () => F.point(0, 1.1, F.front - 0.55);
  const stop = () => {
    if (!on) return;
    on = false;
    pick.drop();
    if (!m.over) g.player.setControl(true);
  };
  g.interact.add({
    id,
    pos: here,
    r: 2.1,
    label: d.label,
    priority: 6,
    enabled: () => !on && !F.through && !d.held?.(),
    run: () => {
      on = true;
      pick.take();
      pick.u = 0;
      struck = false;
      x = 0;
      g.player.setControl(false);
    },
  });
  const off = () => {
    g.interact.remove(id);
    stop();
  };
  m.after(off, true);
  d.ears.show(true);
  await m.until((dt) => {
    if (on) {
      const w = F.point(0.08, 0, F.front - 1.0),
        k = 1 - Math.exp(-7 * dt),
        dy = Math.atan2(Math.sin(F.at.yaw - P.yaw), Math.cos(F.at.yaw - P.yaw));
      x += dt;
      P.place(P.position.x + (w.x - P.position.x) * k, DEEP, P.position.z + (w.z - P.position.z) * k, P.yaw + dy * k);
      if (x > 0.25) pick.u += dt / T;
      if (!struck && pick.u >= HIT) {
        struck = true;
        const safe = d.ears.blow();
        F.strike();
        g.audio.play('spade', { pos: F.point(0, 1.2, F.front), vol: 1 });
        g.audio.play('bullet_earth', { pos: F.point(0, 1.2, F.front), vol: 0.35 });
        d.blow?.(safe);
      }
      if (pick.u >= 1) {
        pick.u = 0;
        struck = false;
        if (!g.input.down('KeyE') || d.held?.()) stop();
      } else if (pick.u < HIT - 0.2 && !g.input.down('KeyE') && !struck && x > 0.35) stop();
    }
    return F.through;
  });
  off();
  d.ears.show(false);
}
