import * as THREE from 'three';
import { combat } from '../../../combat';
import { GUNS } from '../../../combat/guns';
import type { Blow, Fighter, Gun, Hit, Landed, Struck } from '../../../combat/types';
import type { Game, Npc, V3 } from '../../../core/types';
import { Ear } from '../../chapter2/night';
import { canvasTex, lathe, mats, once, puffTex, share } from '../../life/things';
import type { Run } from '../../run';
import type { Gust } from './gust';
import type { Shade } from './shade';
import { Mind, off, type Fired, type Habits, type Kind, type Mark, type P3, type Told, type Win } from './teacher_mind';
/**
 * The Teacher in the street: teacher_mind.ts decides, this file lets it be seen and heard. He is never seen himself. Before every shot the wind falls still,
 * a glass glints where he lies, and the birds of that roof fly up; then the bullet (combat), its strike, and the bang that comes after it from where he is.
 * A kettle that stands in the sun is the thing he shoots at to be heard: it jumps.
 */
const { sin, cos, hypot, atan2, min, max, random, sqrt, PI } = Math,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  _a = V(),
  _b = V();
const BIRDS = 9,
  SOUND = 343;
const star = once(() =>
  canvasTex(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.1, 'rgba(255,246,220,.85)');
    g.addColorStop(0.32, 'rgba(255,226,170,.16)');
    g.addColorStop(1, 'rgba(255,220,160,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    x.globalCompositeOperation = 'lighter';
    for (const [w, h] of [
      [128, 3],
      [3, 128],
    ]) {
      const l = x.createLinearGradient(64 - w / 2, 64 - h / 2, 64 + w / 2, 64 + h / 2);
      l.addColorStop(0, 'rgba(255,240,200,0)');
      l.addColorStop(0.5, 'rgba(255,250,235,.95)');
      l.addColorStop(1, 'rgba(255,240,200,0)');
      x.fillStyle = l;
      x.fillRect(64 - w / 2, 64 - h / 2, w, h);
    }
  }),
);
const wing = once(() => new THREE.MeshBasicMaterial({ color: 0x2b2724, side: THREE.DoubleSide })),
  steam = once(() => new THREE.SpriteMaterial({ map: puffTex(), color: 0xe9e4da, transparent: true, depthWrite: false, opacity: 0 }));
const bowl = once(() =>
    lathe(
      [
        [0.001, 0.3],
        [0.12, 0.3],
        [0.2, 0.36],
        [0.215, 0.37],
        [0.2, 0.385],
        [0.12, 0.34],
        [0.001, 0.335],
      ],
      14,
    ),
  ),
  leg = once(() => new THREE.CylinderGeometry(0.012, 0.009, 0.36, 5)),
  coal = once(() => new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 1, emissive: 0xff5a1e, emissiveIntensity: 0.9 })),
  coals = once(() => new THREE.CylinderGeometry(0.15, 0.1, 0.03, 9));
interface Bird {
  o: THREE.Mesh;
  p: THREE.BufferAttribute;
  v: V3;
  t: number;
  life: number;
  beat: number;
  ph: number;
}
/** Things a mission shows for the first time: drawn once while the game loads. */
export function teacherKit(): THREE.Object3D[] {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star(), blending: THREE.AdditiveBlending, depthWrite: false })),
    b = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), wing()),
    m = new THREE.Mesh(bowl(), mats().iron),
    c = new THREE.Mesh(coals(), coal()),
    p = new THREE.Sprite(steam());
  return [s, b, m, c, p];
}
/**
 * Places for him on real roofs: mapped houses towards the sun from a way, from whose edge most of the way can be seen, and all of it with the sun behind him.
 * For streets that have no named windows. Herat's six are named by the story.
 */
export function roofs(
  shade: Shade,
  g: Game,
  way: [number, number][],
  o: { n?: number; near?: number; far?: number; cone?: number } = {},
): { id: string; at: P3 }[] {
  const s = shade.sun,
    sl = hypot(s.x, s.z),
    n = o.n ?? 24,
    near = o.near ?? 70,
    far = o.far ?? 330,
    cone = o.cone ?? 40;
  if (shade.none || sl < 0.05) return [];
  const pts: V3[] = [];
  for (let i = 0; i < way.length - 1; i++) {
    const [ax, az] = way[i],
      [bx, bz] = way[i + 1],
      k = max(1, Math.round(hypot(bx - ax, bz - az) / 12));
    for (let j = i ? 1 : 0; j <= k; j++) {
      const x = ax + ((bx - ax) * j) / k,
        z = az + ((bz - az) * j) / k;
      pts.push(V(x, g.world.floorAt(x, z) + 1.3, z));
    }
  }
  const mx = pts.reduce((q, p) => q + p.x, 0) / pts.length,
    mz = pts.reduce((q, p) => q + p.z, 0) / pts.length,
    mid = (near + far) / 2,
    found: { at: V3; score: number }[] = [];
  for (const B of shade.houses(mx + (s.x / sl) * mid, mz + (s.z / sl) * mid, (far - near) / 2 + 80)) {
    if (B.h < 3.2 || B.k === 'mosque') continue;
    const p = B.p,
      c = p.length / 2;
    let cx = 0,
      cz = 0,
      best = 0,
      bd = 1e9;
    for (let i = 0; i < c; i++) {
      cx += p[i * 2] / c;
      cz += p[i * 2 + 1] / c;
      const d = hypot(p[i * 2] - mx, p[i * 2 + 1] - mz);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    const vx = p[best * 2],
      vz = p[best * 2 + 1],
      l = hypot(cx - vx, cz - vz) || 1,
      at = V(vx + ((cx - vx) / l) * 0.8, B.y + B.h + 0.42, vz + ((cz - vz) / l) * 0.8);
    if (bd < near || bd > far) continue;
    let sees = 0,
      ok = true;
    for (const q of pts) {
      if (off(at, q, s) > cone) {
        ok = false;
        break;
      }
      if (shade.clear(at, q)) sees++;
    }
    if (!ok || sees < pts.length * 0.55) continue;
    found.push({ at, score: sees / pts.length - Math.abs(bd - 200) / 900 });
  }
  found.sort((a, b) => b.score - a.score);
  const out: { id: string; at: P3 }[] = [];
  for (const f of found) {
    if (out.length >= n) break;
    if (out.some((q) => hypot(q.at.x - f.at.x, q.at.z - f.at.z) < 9)) continue;
    out.push({ id: `roof${out.length + 1}`, at: { x: f.at.x, y: f.at.y, z: f.at.z } });
  }
  return out;
}
/** A kettle on a pan of coals. It can be hit by anybody's bullet, and then it jumps, rings and lies where it falls. */
export class Kettle implements Fighter {
  readonly side = 'none' as const;
  readonly velocity = V();
  readonly yaw = 0;
  readonly alive = true;
  readonly crouching = false;
  readonly lit = 1;
  safe = 0;
  readonly stuff = 'metal' as const;
  readonly position = V();
  readonly root = new THREE.Group();
  readonly pan = new THREE.Group();
  /** his mark for it */ readonly mark: Mark;
  /** times it was hit */ hits = 0;
  private spin = V();
  private fly = false;
  private puff: THREE.Sprite;
  private puffT = 9;
  private pm: THREE.SpriteMaterial;
  private bounced = 0;
  private off: () => void;
  constructor(
    private g: Game,
    readonly id: string,
    x: number,
    z: number,
  ) {
    const y = g.world.floorAt(x, z),
      M = mats();
    this.pan.position.set(x, y, z);
    const b = new THREE.Mesh(bowl(), M.iron),
      c = new THREE.Mesh(coals(), coal());
    c.position.y = 0.345;
    b.castShadow = true;
    this.pan.add(b, c);
    for (let i = 0; i < 3; i++) {
      const l = new THREE.Mesh(leg(), M.iron);
      l.position.set(sin(i * 2.1) * 0.13, 0.17, cos(i * 2.1) * 0.13);
      l.rotation.set(cos(i * 2.1) * 0.2, 0, -sin(i * 2.1) * 0.2);
      this.pan.add(l);
    }
    this.position.set(x, y + 0.385, z);
    this.root.position.copy(this.position);
    this.root.rotation.y = random() * 6;
    g.scene.add(this.pan, this.root);
    void g.assets.instance('props/kettle.glb').then((o) => {
      const k = share(o);
      if (!k) return;
      k.traverse((q) => {
        q.castShadow = true;
      });
      this.root.add(k);
      g.engine.adopt(this.root);
    });
    this.pm = steam().clone();
    this.puff = new THREE.Sprite(this.pm);
    this.puff.visible = false;
    g.scene.add(this.puff);
    g.engine.adopt(this.pan);
    this.mark = { id, kind: 'thing', at: { x, y: y + 0.52, z }, sun: true, wanted: false };
    this.off = combat(g).fighters.add(this);
  }
  eyes(o: V3) {
    return o.copy(this.position).setY(this.position.y + 0.14);
  }
  chest(o: V3) {
    return this.eyes(o);
  }
  meet(from: V3, dir: V3, far: number): Hit | null {
    const c = this.eyes(_a).sub(from),
      b = c.dot(dir),
      d = c.lengthSq() - b * b,
      r = 0.17;
    if (b < 0 || d > r * r) return null;
    const t = b - sqrt(r * r - d);
    return t > 0 && t < far ? { dist: t, zone: 'chest', bone: '' } : null;
  }
  take(b: Blow): Struck {
    const g = this.g,
      k = min(1.6, 0.7 + b.power * 0.35);
    this.hits++;
    this.fly = true;
    this.bounced = 0;
    this.velocity.set(b.dir.x * 2.6 * k + (random() - 0.5) * 1.2, 4.4 * k + random(), b.dir.z * 2.6 * k + (random() - 0.5) * 1.2);
    this.spin.set((random() - 0.5) * 22, (random() - 0.5) * 9, (random() - 0.5) * 22);
    this.mark.wanted = false;
    g.audio.play('tin_blow', { pos: this.position.clone(), vol: 1, rate: 1.25 + random() * 0.2, ref: 9 });
    this.puff.position.copy(this.position).setY(this.position.y + 0.2);
    this.puff.visible = true;
    this.puffT = 0;
    return 'hurt';
  }
  update(dt: number) {
    if (this.puffT < 1.6) {
      this.puffT += dt;
      const k = this.puffT / 1.6;
      this.puff.position.y += dt * 0.9;
      this.puff.scale.setScalar(0.35 + 1.5 * k);
      this.pm.opacity = 0.55 * (1 - k) * min(1, k * 12);
      if (k >= 1) this.puff.visible = false;
    }
    if (!this.fly) return;
    const g = this.g,
      p = this.position,
      v = this.velocity,
      r = this.root;
    v.y -= 9.8 * dt;
    p.addScaledVector(v, dt);
    r.rotation.x += this.spin.x * dt;
    r.rotation.y += this.spin.y * dt;
    r.rotation.z += this.spin.z * dt;
    const f = g.world.floorAt(p.x, p.z) + 0.09;
    if (p.y < f && v.y < 0) {
      p.y = f;
      const hard = -v.y;
      if (hard > 0.9) g.audio.play('metal_hit', { pos: p.clone(), vol: min(1, hard / 5), rate: 1.3 + random() * 0.3 });
      if (hard < 0.9 || ++this.bounced > 3) {
        this.fly = false;
        v.set(0, 0, 0);
        r.rotation.set(PI / 2 + (random() - 0.5) * 0.3, r.rotation.y, 0);
      } else {
        v.y = hard * 0.36;
        v.x *= 0.55;
        v.z *= 0.55;
        this.spin.multiplyScalar(0.5);
      }
    }
    r.position.copy(p);
    this.mark.at.x = p.x;
    this.mark.at.y = p.y + 0.14;
    this.mark.at.z = p.z;
  }
  end() {
    this.off();
    this.root.removeFromParent();
    this.pan.removeFromParent();
    this.puff.removeFromParent();
    this.pm.dispose();
  }
}
export interface TeacherOpts {
  gust: Gust;
  shade: Shade;
  /** the places he can sit */ wins: { id: string; at: P3; used?: boolean }[];
  habits?: Partial<Habits>;
  gun?: Gun;
}
export class Teacher {
  mind: Mind;
  /** each thing he does, after it has been shown */ onTold: ((t: Told) => void) | null = null;
  /** a shot of his has landed */ onShot: ((s: Fired, l: Landed) => void) | null = null;
  readonly kettles: Kettle[] = [];
  /** who the bullets come from; he stands in no list, so nobody can aim at him */ readonly fighter: Fighter;
  private g: Game;
  private gust: Gust;
  private shade: Shade;
  private gun: Gun;
  private marks: Mark[] = [];
  private feed: (() => void)[] = [];
  private kids = new Map<string, Mark>();
  private kidT = 0;
  private at = V();
  private glint: THREE.Sprite;
  private gm: THREE.SpriteMaterial;
  private up: { win: Win; t: number; look: number; open: boolean } | null = null;
  private birds: Bird[] = [];
  private later: { t: number; f: () => void }[] = [];
  private ear: Ear;
  private t = 0;
  constructor(
    private m: Run,
    o: TeacherOpts,
  ) {
    const g = (this.g = m.g);
    this.gust = o.gust;
    this.shade = o.shade;
    this.gun = o.gun ?? GUNS.svd;
    this.mind = new Mind(o.wins, o.habits);
    this.ear = new Ear(m);
    const me = this.at;
    this.fighter = {
      id: 'teacher',
      side: 'them',
      position: me,
      velocity: V(),
      yaw: 0,
      alive: true,
      crouching: true,
      lit: 0,
      safe: 0,
      eyes: (q) => q.copy(me),
      chest: (q) => q.copy(me),
      meet: () => null,
      take: () => null,
    };
    this.gm = new THREE.SpriteMaterial({
      map: star(),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      sizeAttenuation: false,
      depthTest: false,
      opacity: 0,
    });
    this.glint = new THREE.Sprite(this.gm);
    this.glint.visible = false;
    this.glint.renderOrder = 6;
    g.scene.add(this.glint);
    for (let i = 0; i < BIRDS; i++) {
      const q = new THREE.BufferGeometry(),
        p = new THREE.BufferAttribute(new Float32Array([0, 0, 0.17, 0, 0, -0.15, -0.5, 0, -0.03, 0.5, 0, -0.03]), 3);
      q.setAttribute('position', p);
      q.setIndex([0, 1, 2, 1, 0, 3]);
      const b = new THREE.Mesh(q, wing());
      b.visible = false;
      b.frustumCulled = false;
      g.scene.add(b);
      this.birds.push({ o: b, p, v: V(), t: 0, life: 0, beat: 9, ph: 0 });
    }
    m.each((dt) => this.update(dt), true);
    m.after(() => this.end());
  }
  /** The player as his mark. Crouching, in a car or just set down somewhere, he is still seen in the sun. */
  hero(): Mark {
    const W = combat(this.g),
      seen = this.shade.hero(),
      k: Mark = { id: 'hero', kind: 'grown', at: { x: 0, y: 0, z: 0 }, sun: false };
    return this.mark(k, () => {
      const c = W.me.chest(_a);
      k.at.x = c.x;
      k.at.y = c.y;
      k.at.z = c.z;
      k.sun = seen.sun && W.me.alive && this.g.time >= W.me.safe;
    });
  }
  /** Somebody else: a friend he may shoot at ('grown'), or a child or an animal, at whom and past whom he never shoots. */
  person(n: Npc, kind: Kind = 'grown'): Mark {
    const seen = kind === 'grown' ? this.shade.watch(n.id, () => (n.down ? null : n.position)) : null,
      k: Mark = { id: n.id, kind, at: { x: 0, y: 0, z: 0 }, sun: false };
    return this.mark(k, () => {
      k.at.x = n.position.x;
      k.at.y = n.position.y + (kind === 'grown' ? 1.3 : 0.7);
      k.at.z = n.position.z;
      k.sun = !!seen?.sun && !n.down;
    });
  }
  /** Anything else he should know of. `each` keeps it up to date, frame by frame. */
  mark(k: Mark, each?: () => void) {
    this.marks.push(k);
    if (each) {
      this.feed.push(each);
      each();
    }
    return k;
  }
  forget(id: string) {
    const i = this.marks.findIndex((k) => k.id === id);
    if (i >= 0) this.marks.splice(i, 1);
    this.shade.drop(id);
  }
  /** A kettle on its coals. `armed`: he may shoot at it, as soon as it stands in the sun and he sees it. */
  kettle(x: number, z: number, armed = true) {
    const k = new Kettle(this.g, `kettle${this.kettles.length + 1}`, x, z);
    (k as Kettle & { armed: boolean }).armed = armed;
    this.kettles.push(k);
    this.marks.push(k.mark);
    return k as Kettle & { armed: boolean };
  }
  private update(dt: number) {
    const g = this.g,
      P = g.camera.position;
    this.t += dt;
    for (const f of this.feed) f();
    /* children of the street: he must know where they are, to keep away from them */ if ((this.kidT -= dt) <= 0) {
      this.kidT = 0.4;
      for (const n of g.npcs.list)
        if (n.model === 'boy' && !this.kids.has(n.id)) this.kids.set(n.id, this.mark({ id: n.id, kind: 'child', at: { x: 0, y: 0, z: 0 }, sun: false }));
      for (const [id, k] of this.kids) {
        const n = g.npcs.get(id);
        if (!n) {
          this.kids.delete(id);
          this.forget(id);
        } else {
          k.at.x = n.position.x;
          k.at.y = n.position.y + 0.7;
          k.at.z = n.position.z;
        }
      }
      for (const k of this.kettles as (Kettle & { armed: boolean })[])
        k.mark.wanted = k.armed && !k.hits && this.shade.ray(_a.set(k.mark.at.x, k.mark.at.y, k.mark.at.z));
    }
    for (const k of this.kettles) k.update(dt);
    const told = this.mind.step(
      dt,
      { wind: this.gust.s, sun: this.shade.sun, sees: (a, b) => this.shade.clear(_a.set(a.x, a.y, a.z), _b.set(b.x, b.y, b.z)) },
      this.marks,
    );
    for (const e of told) {
      if (e.what === 'glint') {
        this.up = { win: e.win, t: 0, look: 0, open: false };
        this.at.set(e.win.at.x, e.win.at.y, e.win.at.z);
      } else if (e.what === 'lower') this.up = null;
      else if (e.what === 'bird') this.flush(e.win);
      else if (e.what === 'fire') {
        this.up = null;
        this.fire(e.shot);
      }
      this.onTold?.(e);
    }
    /* the glass: a spark that flares up every two thirds of a second, far brighter than the sky behind it, and the same size on the screen from any distance. It shines through hanging cloth, as the sun in a glass does, but never through a wall or a hill */ const u =
      this.up;
    if (u) {
      u.t += dt;
      if ((u.look -= dt) <= 0) {
        u.look = 0.12;
        u.open = this.shade.clear(this.at, this.g.camera.position);
      }
      const k = min(1, u.t / 0.1) * (0.3 + max(0, sin(u.t * 9.5)) ** 6 + 0.08 * sin(this.t * 31)),
        I = 5 + 70 * k,
        s = 0.011 + 0.012 * k;
      this.glint.visible = u.open;
      this.glint.position.copy(this.at);
      this.gm.opacity = 1;
      this.gm.color.setRGB(I, I * 0.93, I * 0.78);
      this.glint.scale.set(s, s, 1);
    } else if (this.glint.visible) {
      this.gm.opacity -= dt * 7;
      if (this.gm.opacity <= 0) this.glint.visible = false;
    }
    for (const b of this.birds) {
      if (!b.o.visible) continue;
      b.t += dt;
      const k = b.t / b.life,
        up = max(0, 1 - b.t / 1.1);
      b.v.y += (up * 7 - 0.9 * (1 - up)) * dt;
      b.v.y = max(b.v.y, -0.4);
      b.o.position.addScaledVector(b.v, dt);
      b.ph += dt * b.beat * (1 + up);
      const y = 0.42 * sin(b.ph);
      b.p.setY(2, y);
      b.p.setY(3, y);
      b.p.needsUpdate = true;
      b.o.rotation.y = atan2(b.v.x, b.v.z);
      b.o.scale.setScalar((1 + min(1.6, hypot(b.o.position.x - P.x, b.o.position.z - P.z) / 110)) * min(1, (1 - k) * 5));
      if (k >= 1) b.o.visible = false;
    }
    for (let i = this.later.length - 1; i >= 0; i--) if ((this.later[i].t -= dt) <= 0) this.later.splice(i, 1)[0].f();
  }
  /** The birds of his roof go up: seen at once, heard when the sound has come over. */
  private flush(w: Win) {
    const g = this.g,
      d = this.gust.dir,
      at = V(w.at.x, w.at.y, w.at.z);
    let n = 0;
    for (const b of this.birds) {
      if (b.o.visible || n >= 7) continue;
      n++;
      const a = atan2(d.x, d.y) + (random() - 0.5) * 2.2,
        sp = 5 + random() * 3.5;
      b.o.position.set(at.x + (random() - 0.5) * 3, at.y + random() * 0.5, at.z + (random() - 0.5) * 3);
      b.v.set(sin(a) * sp, 1.5 + random() * 2, cos(a) * sp);
      b.t = -random() * 0.25;
      b.life = 4 + random() * 2;
      b.beat = 15 + random() * 6;
      b.ph = random() * 6;
      b.o.visible = true;
    }
    this.later.push({ t: min(2, at.distanceTo(g.camera.position) / SOUND), f: () => g.audio.play('pigeons_up', { pos: at, vol: 1, ref: 42 }) });
  }
  private fire(s: Fired) {
    const g = this.g,
      W = combat(g),
      from = V(s.win.at.x, s.win.at.y, s.win.at.z),
      dir = V(s.aim.x, s.aim.y, s.aim.z).sub(from).normalize(),
      q = this.gun;
    this.at.copy(from);
    const mouth = from.clone().addScaledVector(dir, 0.9);
    W.flash(mouth, dir, q, this.fighter);
    g.audio.play(q.sound, { pos: mouth, rate: 0.97 + random() * 0.03 });
    const l = W.shoot({ from: mouth, dir, gun: q, by: this.fighter });
    /* the bang comes after the bullet: the ring shows where from at the moment it is heard */ const P = g.player.position,
      d = from.distanceTo(P);
    this.later.push({ t: min(3, max(0, d - 8) / SOUND), f: () => this.ear.show(atan2(from.x - g.player.position.x, from.z - g.player.position.z), 0.26, 2.8) });
    this.onShot?.(s, l);
  }
  private end() {
    this.glint.removeFromParent();
    this.gm.dispose();
    for (const b of this.birds) {
      b.o.removeFromParent();
      b.o.geometry.dispose();
    }
    for (const k of this.kettles) k.end();
  }
}
