import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Hero } from '../../../actors/player';
import type { Rig } from '../../../actors/rig';
import type { Pair } from '../../../core/read';
import type { Game, V3 } from '../../../core/types';
import type { Posed } from '../../chapter2/carry';
import { lamp } from '../../kit';
import { canvasTex, mats, mesh, once, std } from '../../life/things';
import type { Run, Said } from '../../run';

/**
 * The boxes of the Dark Army, as a game of numbers and nothing else: a number in chalk on the lid, a number on every cord.
 * The cords that together make the number on the lid are loosened; the others are bait. What is in a box is never shown,
 * and a mistake only rings a bell at the guard post.
 */
export interface Puzzle {
  id: string;
  /** Chalk on the lid; null when nobody wrote one. */
  lid: number | null;
  /** What the cords have to make together. */
  sum: number;
  cords: number[];
  /** Seconds the lamp is dark, and seconds it burns. */
  beat: [number, number];
}
export interface Place {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HUES = [0xb98a35, 0x35518a, 0x9c3a2c, 0xcfc6ae, 0x4d6a4a];
/** Lies on top of the crate, from the back rail to the front one. */
const TOP = 0.43,
  BACK = -0.17,
  FRONT = 0.17;
const persian = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);

/** All tags and lids in one picture, sixteen fields of tin and four of wood, so that every box shares one material. */
class Plates {
  private x!: CanvasRenderingContext2D;
  private at = new Map<string, number>();
  private map: THREE.CanvasTexture;
  mat: THREE.MeshStandardMaterial;
  private tins = 0;
  private lids = 0;
  constructor() {
    this.map = canvasTex(1024, 1024, (x) => {
      this.x = x;
      x.fillStyle = '#7a5a3a';
      x.fillRect(0, 0, 1024, 1024);
    });
    this.mat = new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.72 });
  }
  /** Points a plane at the field with this number. */
  put(q: THREE.BufferGeometry, n: number | null, lid: boolean) {
    const key = `${lid}${n}`;
    let i = this.at.get(key);
    if (i === undefined) {
      i = lid ? this.lids++ : this.tins++;
      this.at.set(key, i);
      this.draw(i, n, lid);
      this.map.needsUpdate = true;
    }
    const [u, v, w, h] = this.field(i, lid),
      a = q.attributes.uv;
    for (let k = 0; k < a.count; k++) a.setXY(k, (u + 3 + a.getX(k) * (w - 6)) / 1024, 1 - (v + 3 + (1 - a.getY(k)) * (h - 6)) / 1024);
    return q;
  }
  private field(i: number, lid: boolean): [number, number, number, number] {
    return lid ? [(i % 4) * 256, 832, 256, 192] : [(i % 6) * 170, Math.floor(i / 6) * 128, 170, 128];
  }
  private draw(i: number, n: number | null, lid: boolean) {
    const x = this.x,
      [u, v, w, h] = this.field(i, lid),
      R = (k: number) => {
        const s = Math.sin((i + 1) * 91.7 + k * 47.3) * 4375.5;
        return s - Math.floor(s);
      };
    x.save();
    x.beginPath();
    x.rect(u, v, w, h);
    x.clip();
    x.translate(u, v);
    if (lid) {
      for (let p = 0; p < 4; p++) {
        x.fillStyle = ['#86673f', '#7a5c38', '#8d6e46', '#775a35'][p];
        x.fillRect(0, p * 48, w, 47);
        x.fillStyle = '#2d1f12';
        x.fillRect(0, p * 48 + 46, w, 2);
      }
      for (let k = 0; k < 60; k++) {
        x.fillStyle = `rgba(48,30,14,${0.05 + R(k) * 0.12})`;
        x.fillRect(R(k + 70) * w, R(k + 140) * h, 30 + R(k + 210) * 90, 1.5);
      }
    } else {
      x.fillStyle = '#a7a394';
      x.fillRect(0, 0, w, h);
      for (let k = 0; k < 46; k++) {
        x.fillStyle = k % 3 ? `rgba(70,64,52,${R(k) * 0.16})` : `rgba(140,82,40,${R(k) * 0.22})`;
        x.beginPath();
        x.ellipse(R(k + 9) * w, R(k + 60) * h, 3 + R(k + 30) * 24, 2 + R(k + 90) * 12, R(k) * 3, 0, 7);
        x.fill();
      }
      x.strokeStyle = '#6b675c';
      x.lineWidth = 5;
      x.strokeRect(2, 2, w - 4, h - 4);
    }
    if (n !== null) {
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = lid ? 'rgba(240,236,224,.93)' : '#1d1a16';
      const big = lid ? 118 : 74,
        small = lid ? 54 : 38;
      x.font = `700 ${big}px Kufi, sans-serif`;
      x.fillText(persian(n), w * 0.4, h * 0.52);
      x.font = `600 ${small}px Kufi, sans-serif`;
      x.fillText(String(n), w * 0.8, h * 0.56);
      if (lid)
        for (let k = 0; k < 90; k++) {
          x.fillStyle = 'rgba(122,92,56,.5)';
          x.fillRect(R(k + 300) * w, R(k + 400) * h, 7, 2);
        }
    }
    x.restore();
  }
}
const plates = once(() => new Plates());
const cloths = once(() => HUES.map((c) => std(c, 0.95)));
const glass = once(() => std(0x5a2a12, 0.3, { emissive: 0xff7a24, emissiveIntensity: 0 }));
const halo = once(
  () =>
    new THREE.SpriteMaterial({
      map: canvasTex(64, 64, (x) => {
        const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        r.addColorStop(0, 'rgba(255,150,60,.9)');
        r.addColorStop(0.3, 'rgba(255,110,30,.25)');
        r.addColorStop(1, 'rgba(255,90,20,0)');
        x.fillStyle = r;
        x.fillRect(0, 0, 64, 64);
      }),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      fog: false,
      opacity: 0,
    }),
);
/** A thin tube through points. */
export function tube(p: V3[], r: number, k = 5) {
  const pos: number[] = [],
    nor: number[] = [],
    uv: number[] = [],
    ix: number[] = [],
    d = V(),
    a = V(),
    b = V(),
    n = V();
  p.forEach((c, i) => {
    d.copy(p[Math.min(p.length - 1, i + 1)])
      .sub(p[Math.max(0, i - 1)])
      .normalize();
    a.set(0.13, 1, 0.07);
    if (Math.abs(d.y) > 0.9) a.set(1, 0.1, 0.07);
    a.cross(d).normalize();
    b.crossVectors(d, a);
    for (let j = 0; j <= k; j++) {
      const t = (j / k) * 6.2832;
      n.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t));
      pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r);
      nor.push(n.x, n.y, n.z);
      uv.push(j / k, i);
      if (i && j) {
        const q = i * (k + 1) + j;
        ix.push(q - k - 2, q - k - 1, q - 1, q - k - 1, q, q - 1);
      }
    }
  });
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  q.setIndex(ix);
  return q;
}
/** The guards' cable along a wall, with a peg every few metres and a little slack between them. */
export function cable(g: Game, way: V3[]) {
  const p: V3[] = [],
    pegs: THREE.BufferGeometry[] = [];
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1],
      b = way[i],
      n = Math.max(1, Math.round(a.distanceTo(b) / 2.4));
    for (let k = 0; k < n; k++)
      for (const s of [0, 0.25, 0.5, 0.75])
        p.push(
          V()
            .lerpVectors(a, b, (k + s) / n)
            .add(V(0, -0.22 * s * (1 - s), 0)),
        );
    for (let k = 0; k <= n; k++) {
      const q = V().lerpVectors(a, b, k / n);
      pegs.push(new THREE.BoxGeometry(0.035, 0.07, 0.035).translate(q.x, q.y + 0.02, q.z));
    }
  }
  p.push(way[way.length - 1].clone());
  const o = new THREE.Group();
  o.add(new THREE.Mesh(tube(p, 0.013), mats().dark), new THREE.Mesh(mergeGeometries(pegs)!, mats().wood));
  o.name = 'cable';
  g.scene.add(o);
  g.engine.adopt(o);
  g.engine.still(o);
  return o;
}

/** All lamps hang on one line, so they breathe together. */
export class Line {
  private t = 0;
  private at = 0;
  lit = false;
  /** a cord that lies was touched: the lamps hurry */ hurry = 0;
  beat: [number, number] = [2, 1.2];
  constructor(m: Run) {
    m.each((dt) => this.tick(dt), true);
    m.after(() => this.show(0));
  }
  private tick(dt: number) {
    this.hurry -= dt;
    const k = this.hurry > 0 ? 0.35 : 1,
      len = (this.lit ? this.beat[1] : this.beat[0]) * k;
    if ((this.t += dt) >= len) {
      this.t = 0;
      this.lit = !this.lit;
    }
    this.at += ((this.lit ? 1 : 0) - this.at) * (1 - Math.exp(-14 * dt));
    this.show(this.at);
  }
  /** Seconds until it lights up; 0 while it burns. */
  get left() {
    return this.lit ? 0 : Math.max(0, this.beat[0] * (this.hurry > 0 ? 0.35 : 1) - this.t);
  }
  private show(k: number) {
    glass().emissiveIntensity = 0.15 + 7 * k;
    halo().opacity = 0.9 * k;
  }
}

export class Charge {
  root = new THREE.Group();
  dead = false;
  loose = new Set<number>();
  /** a cord that lies was tried once already */ warned = false;
  private cords: { o: THREE.Group; tied: THREE.BufferGeometry; free: THREE.BufferGeometry; line: THREE.Mesh; tag: THREE.Mesh }[] = [];
  private box: ReturnType<Game['physics']['staticBox']> | null = null;
  constructor(
    private g: Game,
    public p: Puzzle,
    public at: Place,
    /** no crate under it and nothing to bump into: it hangs in the wall */ hung = false,
  ) {
    const r = this.root,
      w = mats();
    r.position.set(at.x, at.y, at.z);
    r.rotation.y = at.yaw;
    r.name = 'charge';
    const wood: THREE.BufferGeometry[] = [],
      add = (x: number, y: number, z: number, a: number, b: number, c: number, turn = 0) =>
        wood.push(new THREE.BoxGeometry(a, b, c).rotateY(turn).translate(x, y, z));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        add(0, 0.07 + i * 0.125, s * 0.215, 0.7, 0.112, 0.02);
        add(s * 0.34, 0.07 + i * 0.125, 0, 0.02, 0.112, 0.41);
      }
      for (const q of [-1, 1]) add(s * 0.32, 0.2, q * 0.19, 0.04, 0.4, 0.04);
    }
    add(0, TOP - 0.03, 0, 0.7, 0.025, 0.45);
    add(0, TOP, BACK, 0.66, 0.045, 0.035);
    add(0, TOP, FRONT, 0.66, 0.045, 0.035);
    if (hung) for (const s of [-1, 1]) add(s * 0.26, -0.02, -0.12, 0.05, 0.05, 0.75);
    mesh(mergeGeometries(wood)!, w.wood, 0, 0, 0, r);
    mesh(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.045, 0],
          [0.045, 0.02],
          [0.03, 0.03],
        ].map(([a, b]) => new THREE.Vector2(a, b)),
        14,
      ),
      w.iron,
      0.27,
      TOP - 0.015,
      BACK,
      r,
    );
    mesh(new THREE.SphereGeometry(0.03, 14, 10), glass(), 0.27, TOP + 0.03, BACK, r);
    const h = new THREE.Sprite(halo());
    h.scale.setScalar(0.62);
    h.position.set(0.27, TOP + 0.04, BACK + 0.03);
    r.add(h);
    const n = p.cords.length;
    p.cords.forEach((c, i) => {
      const x = (i - (n - 1) / 2) * (0.5 / Math.max(3, n - 1)) - 0.04,
        o = new THREE.Group();
      o.position.set(x, TOP + 0.025, 0);
      const tied = tube(
          [
            V(0, -0.03, BACK - 0.03),
            V(0, 0.008, BACK),
            V(0, 0.004, -0.06),
            V(0.004, 0.002, 0.05),
            V(0, 0.008, FRONT),
            V(0, -0.035, FRONT + 0.072),
            V(0.006, -0.16, FRONT + 0.074),
          ],
          0.0085,
          6,
        ),
        free = tube(
          [
            V(0, -0.03, BACK - 0.03),
            V(0, 0.008, BACK),
            V(0.006, 0.012, -0.1),
            V(0.03, 0.02, -0.055),
            V(0.035, 0.012, -0.02),
            V(0.012, 0.006, 0),
            V(-0.012, 0.004, -0.015),
          ],
          0.0085,
          6,
        );
      const line = mesh(tied, cloths()[(i + p.sum) % HUES.length], 0, 0, 0, o),
        tag = mesh(plates().put(new THREE.PlaneGeometry(0.104, 0.078), c, false), plates().mat, 0, 0.018, 0.055, o);
      tag.rotation.set(-Math.PI / 2 + 0.24, 0, ((i * 7) % 5) * 0.035 - 0.07);
      r.add(o);
      this.cords.push({ o, tied, free, line, tag });
    });
    const lid = mesh(plates().put(new THREE.PlaneGeometry(0.46, 0.345), p.lid, true), plates().mat, 0.6, 0.18, 0.12, r);
    lid.rotation.set(-0.24, -0.34, 0);
    const back = mesh(new THREE.BoxGeometry(0.46, 0.345, 0.018), w.wood, 0, 0, -0.011, lid);
    back.receiveShadow = true;
    if (hung) {
      lid.position.set(-0.02, 0.76, -0.2);
      lid.rotation.set(-0.12, 0, 0.06);
      for (const x of [-1, 1])
        mesh(tube([V(x * 0.34, -0.05, 0), V(x * 0.35, TOP, 0), V(x * 0.3, 1.1, -0.2), V(x * 0.05, 2.3, -0.34)], 0.011), w.red, 0, 0, 0, r);
      mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 7).rotateX(Math.PI / 2), w.iron, 0, 2.3, -0.5, r);
    }
    g.scene.add(r);
    g.engine.adopt(r);
    if (!hung) this.box = g.physics.staticBox(at.x, at.y + 0.2, at.z, 0.36, 0.22, 0.24, at.yaw);
  }
  /** A place in front of the box, in its own directions. */
  spot(x: number, y: number, z: number, o = V()) {
    return this.root.localToWorld(o.set(x, y, z));
  }
  hand(i: number, o = V()) {
    return this.spot(this.cords[i].o.position.x, TOP + 0.07, FRONT - 0.03, o);
  }
  lift(i: number, k: number) {
    this.cords.forEach((c, j) => {
      const up = j === i ? 0.022 + k * 0.02 : 0;
      c.o.position.y += (TOP + 0.025 + up - c.o.position.y) * 0.25;
      c.o.rotation.z = j === i ? Math.sin(this.g.time * 21) * 0.03 * k : 0;
    });
  }
  free(i: number) {
    const c = this.cords[i];
    this.loose.add(i);
    c.line.geometry = c.free;
    c.tag.position.set(0.02, 0.012, -0.03);
    c.tag.rotation.z += 0.7;
  }
  get sum() {
    return [...this.loose].reduce((a, i) => a + this.p.cords[i], 0);
  }
  /** Belongs to the cords that make the number. */
  right(i: number) {
    return this.p.cords[i] <= this.p.sum && answer(this.p).includes(i);
  }
  /** It was taken apart before play went on here. */
  done() {
    answer(this.p).forEach((i) => this.loose.has(i) || this.free(i));
    this.dead = true;
  }
  end() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
    });
    this.cords.forEach((c) => {
      c.tied.dispose();
      c.free.dispose();
    });
    if (this.box) this.g.physics.world.removeCollider(this.box, false);
  }
}
/** The one set of cords that makes the number. */
export function answer(p: Puzzle) {
  const n = p.cords.length,
    hits: number[][] = [];
  for (let k = 1; k < 1 << n; k++) {
    const l = p.cords.map((_, i) => i).filter((i) => k & (1 << i));
    if (l.reduce((a, i) => a + p.cords[i], 0) === p.sum) hits.push(l);
  }
  if (hits.length !== 1) throw new Error(`box ${p.id}: ${hits.length} answers`);
  return hits[0];
}

export interface Work {
  line: Line;
  /** Words on the screen: what to do, and what the hands feel. */
  words: Record<'goal' | 'keys' | 'dark' | 'lit' | 'wait' | 'lies' | 'done', Pair>;
  /** For somebody's first box: one button at a time, until he has used it. */
  teach?: Record<'cord' | 'pull', Pair>;
  /** A friend, when no cord has come loose for a while. */ nudge?: Said;
  /** The first touch of a cord that lies. */
  lies?: () => void;
  /** Nothing can go wrong here: a mistake only brings this advice. */
  learn?: (what: 'cord' | 'lamp') => void;
  /** The bell at the guard post. */
  bell: () => void;
  /** 0..1, how badly the hands shake; on a rope in the wind. */
  shake?: () => number;
  /** Where he kneels, in the directions of the box. Without it he stays where he is, on his rope. */
  kneel?: [number, number];
  /** Steers the right hand to a place in the world; for somebody whose body another piece moves. */
  reach?: (p: V3 | null) => void;
  eye?: { from: [number, number, number]; look: [number, number, number]; fov?: number };
}
/** Hands on the box until it is dead (true) or he steps back (false). Hold only while the lamp is dark. */
export async function work(m: Run, c: Charge, o: Work) {
  const g = m.g,
    P = g.player as unknown as Hero,
    I = g.input as typeof g.input & { use: string },
    B = P as unknown as Posed,
    n = c.p.cords.length,
    need = answer(c.p).length;
  let i = Math.floor(n / 2),
    k = 0,
    strain = 0,
    held = 0,
    turn = 0,
    back = 0,
    over: 'done' | 'left' | null = null;
  while (c.loose.has(i)) i = (i + 1) % n;
  o.line.beat = c.p.beat;
  /* on one knee he stays by himself, on the rope he is held */ if (!o.kneel) P.setControl(false);
  g.ui.hud(true);
  const e = o.eye ?? { from: [0.2, 1.3, 0.62], look: [0.11, 0.25, 0], fov: 50 },
    a = c.spot(...e.from),
    b = c.spot(...e.look),
    hold = V();
  const own = lamp(true),
    light = g.heritage.lantern(true);
  own.position.copy(c.spot(-0.52, o.kneel ? 0 : 0.05, 0.42));
  if (o.kneel) {
    g.scene.add(own);
    g.engine.adopt(own);
  }
  if (light) {
    light.k = 0.42;
    light.pos.copy(c.spot(-0.35, 0.85, 0.6));
  }
  if (o.kneel) {
    const p = c.spot(o.kneel[0], 0, o.kneel[1]),
      y = Math.atan2(c.at.x - p.x, c.at.z - p.z);
    P.teleport(p.x, p.z, y, c.at.y);
    void P.kneel(true);
    B.pose = (r: Rig) => {
      r.bend = 0.3;
      for (const s of [0, 1]) {
        const q = r.palms[s];
        c.hand(s ? i : Math.max(0, Math.min(n - 1, i - 1)), q.p);
        if (!s) c.spot(-0.3, TOP + 0.03, 0.12, q.p);
        B.root.worldToLocal(q.p);
        q.p.y += s ? 0.03 : 0;
        q.w = q.dir = 1;
        q.grip = s ? 0.55 + 0.3 * Math.min(1, held * 4) : 0.15;
        q.f.set(0, -0.35, 0.94).normalize();
        q.n.set(0, -0.94, -0.35).normalize();
      }
    };
  }
  void P.camera.cinematic([{ from: [a.x, a.y, a.z], look: [b.x, b.y, b.z], fov: e.fov ?? 44, dur: 1 }], { hold: true });
  I.use = 'hands';
  g.audio.play('cloth', { vol: 0.5 });
  m.goal(o.words.goal, o.words.keys, { way: false, left: () => need - c.loose.size, nudge: o.nudge });
  let lesson = 0;
  const teach = (k: number) => {
    if (!o.teach || k <= lesson) return;
    const more = k < 3;
    if (lesson) g.ui.teach(null, true);
    lesson = k;
    if (more) g.ui.teach(k === 1 ? o.teach.cord : o.teach.pull);
  };
  teach(1);
  const stop = () => {
    I.use = '';
    if (o.teach) g.ui.teach(null);
    g.ui.meter(null);
    own.removeFromParent();
    g.heritage.lantern(false);
    o.reach?.(null);
    if (o.kneel) {
      B.pose = null;
      const r = B.rig;
      if (r) r.palms[0].w = r.palms[1].w = r.bend = 0;
      void P.kneel(false);
    }
    P.camera.release();
    P.setControl(true);
    c.lift(-1, 0);
  };
  let on = true;
  const off = () => {
    if (on) {
      on = false;
      stop();
    }
  };
  m.after(off, true);
  let ready = 0.35;
  await m.until((dt) => {
    if (g.ui.blocking) return false;
    ready -= dt;
    turn -= dt;
    const x = I.move.x;
    if (Math.abs(x) < 0.3) turn = 0;
    if (Math.abs(x) > 0.5 && turn <= 0 && !held) {
      turn = 0.32;
      const d = Math.sign(x);
      let j = i;
      do j += d;
      while (j >= 0 && j < n && c.loose.has(j));
      if (j >= 0 && j < n) {
        i = j;
        k = 0;
        teach(2);
        g.audio.play('cloth', { vol: 0.3, rate: 1.4 });
      }
    }
    back = I.move.y < -0.6 || I.down('KeyX') ? back + dt : 0;
    if (back > 0.45 && ready < 0) {
      over = 'left';
      return true;
    }
    const press = I.down('KeyE') && ready < 0,
      lit = o.line.lit,
      sh = o.shake?.() ?? 0;
    held = press ? held + dt : 0;
    if (!press) strain = Math.max(0, strain - dt * 0.35);
    else if (lit) strain += dt / (0.85 - 0.3 * sh);
    if (press && !lit) {
      if (c.right(i)) k += dt / (2.1 + sh);
      else {
        if (!c.warned || o.learn) {
          if (held > 0.3) {
            c.warned = true;
            o.line.hurry = 2.4;
            k = 0;
            ready = 0.9;
            g.audio.play('string_snap', { vol: 0.35, rate: 0.7 });
            if (o.learn) o.learn('cord');
            else o.lies?.();
          }
        } else k += dt / 1.5;
      }
    } else if (!press) k = Math.max(0, k - dt * 0.12);
    c.lift(i, press ? 1 : 0);
    if (o.reach) o.reach(c.hand(i, hold));
    if (press && Math.floor(held * 3) !== Math.floor((held - dt) * 3)) g.audio.play('gear', { vol: 0.22, rate: 1.7 });
    if (o.learn && strain >= 0.9) {
      strain = 0;
      k = 0;
      ready = 0.9;
      o.learn('lamp');
    }
    if (strain >= 1 || (k >= 1 && !c.right(i))) {
      o.bell();
      return true;
    }
    if (k >= 1) {
      c.free(i);
      k = 0;
      ready = 0.45;
      teach(3);
      g.audio.play('buckle', { vol: 0.7, rate: 1.2 });
      if (c.loose.size >= need) {
        over = 'done';
        return true;
      }
      while (c.loose.has(i)) i = (i + 1) % n;
    }
    g.ui.meter(
      c.warned && !c.right(i) && k > 0 ? o.words.lies : lit ? (press ? o.words.lit : o.words.wait) : o.words.dark,
      strain > 0.25 && lit ? 1 - strain : k,
    );
    return false;
  });
  if (over === 'done') {
    c.dead = true;
    m.did();
    g.ui.meter(o.words.done, 1);
    g.audio.play('chime', { vol: 0.5 });
    await m.wait(1.1);
  }
  off();
  return over === 'done';
}
/** For the loading screen: one box, one lamp, one piece of cable. */
export function samples() {
  const w = mats(),
    o = new THREE.Group();
  mesh(plates().put(new THREE.PlaneGeometry(0.1, 0.1), 55, true), plates().mat, 0, 0, 0, o);
  mesh(new THREE.SphereGeometry(0.03, 8, 6), glass(), 0, 0, 0, o);
  mesh(tube([V(), V(0, 0.1, 0)], 0.01), cloths()[0], 0, 0, 0, o);
  mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), w.wood, 0, 0, 0, o);
  o.add(new THREE.Sprite(halo()));
  return [o];
}
