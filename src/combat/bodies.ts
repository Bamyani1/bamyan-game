import * as THREE from 'three';
import { Hero } from '../actors/player';
import { Person } from '../actors/person';
import type { Library, Limp, Rig } from '../actors/rig';
import type { Game, V3 } from '../core/types';
import { Fall, ground, type Blown, type FallOpts } from './fall';
import { Flinch } from './flinch';
import { Doll, type Near } from './doll';
/** What becomes of a body that is hit, for everybody: he flinches, falls over his feet, is thrown, dies, is let down from behind, and gets up again. */
const V = () => new THREE.Vector3(),
  a = V(),
  BODY = [
    'Pelvis',
    'Spine',
    'Spine1',
    'Spine2',
    'Neck',
    'Head',
    ...['L', 'R'].flatMap((s) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0'].map((b) => `${s}_${b}`)),
  ];
/** More than these at once fall from the recording. */ const MOST = 6;

/** The recording of getting up from the belly: tools/characters/getup.py. */
export function readGetup(lib: Library, data: ArrayBuffer) {
  const D = new Int16Array(data),
    n = D[0],
    m = D[1],
    B = lib.names.length,
    q = new Float32Array(n * B * 4),
    p = new Float32Array(n * 3),
    idle = lib.get('idle').q,
    to = BODY.map((k) => lib.names.findIndex((x) => x.replace(/^Bip01[_ ]/, '') === k));
  if (m !== BODY.length || to.includes(-1)) return;
  for (let f = 0; f < n; f++) {
    q.set(idle.subarray(0, B * 4), f * B * 4);
    const o = 2 + f * (m * 4 + 3);
    to.forEach((b, i) => {
      for (let k = 0; k < 4; k++) q[(f * B + b) * 4 + k] = D[o + i * 4 + k] / 32767;
    });
    for (let k = 0; k < 3; k++) p[f * 3 + k] = D[o + m * 4 + k] / 1e4;
  }
  lib.clips.set('getup_front', { name: 'getup_front', dur: (n - 1) / 30, n, loop: false, q, p, speed: 0, cycles: 1, phase: 0 });
}

/** One who is off his feet. */
export class Down implements Limp {
  private n = 0;
  /** stays where he is until `bodies.rise`: a friend who waits for help */ waits = false;
  private told = false;
  constructor(
    private b: Bodies,
    readonly fall: Fall,
    private who: Person | Hero,
    private good: boolean,
    private pos: THREE.Vector3,
  ) {}
  get dead() {
    return this.good;
  }
  set dead(on: boolean) {
    this.good = on;
  }
  step(dt: number): boolean {
    const f = this.fall,
      w = this.who,
      g = this.b.g;
    f.step(dt);
    const up = f.stage === 3;
    if (w instanceof Person) {
      if (!this.good || w.ambient) {
        w.downT -= dt;
        if (w.downT <= 0 && !this.waits && f.ready) f.rise();
      }
      if (up) {
        const y = w.yaw;
        w.stood(this.pos, y);
        return false;
      }
      if (this.n++ % 12 === 0 && w.rig) {
        const D = w.position.distanceTo(g.camera.position),
          r = w.rig,
          l = r.lod;
        r.setLod(D > 165 ? 2 : D > 19 && r.low.length > 0 ? 1 : 0);
        r.setNear(D < 7);
        r.cast(D < 32);
        if (r.lod < l) r.update(0);
      }
    } else {
      if (!this.good && !this.waits && f.t > 0.9 && f.ready) f.rise();
      w.lies(f.who.position, f.who.yaw, up);
      if (up) {
        w.rig?.stop(undefined, 0.3);
        return false;
      }
    }
    return true;
  }
  thud(v: number) {
    if (this.told && v < 3) return;
    const first = !this.told;
    this.told = true;
    if (first) this.b.g.emit('body:fall', { pos: this.pos.clone() });
    if (this.who instanceof Hero) this.who.camera.shake(Math.min(0.5, v * 0.12), 0.2);
  }
  end() {
    this.fall.end();
  }
}

export class Bodies {
  private near: Near | null = null;
  private down: Down[] = [];
  private flinches = new WeakMap<Rig, Flinch>();
  private shaky = new Set<Flinch>();
  /** the bullet that is just being counted in */ private blow: Blown | null = null;
  constructor(readonly g: Game) {
    Person.falls = (p, from, v, good) => this.person(p, from, v, good);
    Hero.falls = (h, from, dead) => this.hero(h, from, dead);
  }
  async warm(lib?: Library) {
    const L = lib ?? (this.g.player as unknown as Hero).rig?.lib;
    if (!L || L.clips.has('getup_front')) return;
    const r = await fetch(`${import.meta.env.BASE_URL}assets/characters/getup.bin`);
    if (r.ok) readGetup(L, await r.arrayBuffer());
    /* the reckoning is run once, so that the first man who falls does not halt the picture */ const at = new Float64Array(48),
      turns = new Float64Array(64);
    for (let i = 0; i < 16; i++) {
      at[i * 3 + 1] = 1 + i * 0.05;
      turns[i * 4 + 3] = 1;
    }
    const d = new Doll(at, turns, 1),
      near: Near = (k, x, y, z, w, o) => {
        if (k || y > w) return false;
        o.fill(0);
        o[0] = x;
        o[2] = z;
        o[3] = +(y < 0);
        return true;
      };
    d.stiff.fill(9);
    for (let i = 0; i < 40; i++) d.step(1 / 60, near);
  }
  /** Whatever `f` does to him comes from this bullet or burst: then he falls by his own weight and not from the recording. */
  by<T>(b: Blown, f: () => T): T {
    const was = this.blow;
    this.blow = b;
    try {
      return f();
    } finally {
      this.blow = was;
    }
  }
  /** Down with him, for good or until he gets up by himself. */
  fell(p: Person, b: Blown, good: boolean, o: { waits?: boolean } = {}) {
    const from = a
      .copy(p.position)
      .addScaledVector((b.dir ?? a.set(0, 0, 1)) as THREE.Vector3, -3)
      .clone();
    this.by(b, () => p.fall(from, 2.4, good));
    if (p.limp instanceof Down) p.limp.waits = !!o.waits;
  }
  /** Helped up, or he comes round. */ rise(p: Person) {
    if (!(p.limp instanceof Down)) return;
    p.limp.waits = false;
    p.limp.dead = false;
    p.down = false;
    p.downT = 0;
  }
  /** Hit, but not out of the fight. `fell`: a leg shot away under a running man, or a burst close by. */
  hurt(p: Person, b: Blown): 'fell' | 'hurt' {
    const fast = p.speed > 2.6;
    if (p.limp instanceof Down) {
      p.limp.fall.again(b, false);
      return 'fell';
    }
    if ((b.power ?? 1) > 2.2 || (fast && Math.random() < { leg: 0.75, belly: 0.3, chest: 0.12, head: 0.3, arm: 0 }[b.zone ?? 'chest'])) {
      this.fell(p, b, false);
      return 'fell';
    }
    if (p.rig) this.flinch(p.rig).hit(b);
    return 'hurt';
  }
  flinch(r: Rig): Flinch {
    let f = this.flinches.get(r);
    if (!f) this.flinches.set(r, (f = new Flinch(r)));
    this.shaky.add(f);
    return f;
  }
  /** Aim and leg come back to him. */ update(dt: number) {
    for (const f of this.shaky) {
      f.calm(dt);
      if (!f.shaken && !f.lame) this.shaky.delete(f);
    }
  }

  private open(who: Fall['who'], b: Blown, o: FallOpts, old: Limp | null) {
    this.near ??= ground(this.g.physics);
    this.flinches.get(who.rig!)?.off();
    this.down = this.down.filter((d) => d.fall.stage < 3 && d.fall.who.root.parent);
    return new Fall(this.g.physics, this.near, who, b, { ...o, after: old instanceof Down ? old.fall : undefined });
  }
  private get busy() {
    return this.down.reduce((n, d) => n + +(d.fall.stage === 0), 0);
  }
  /** Bodies lie on each other. */
  private meet(d: Down) {
    const p = d.fall.who.position;
    d.fall.doll.others = this.down.filter((o) => o !== d && o.fall.stage < 2 && o.fall.who.position.distanceTo(p) < 1.9).map((o) => o.fall.doll);
    this.down.push(d);
  }
  private person(p: Person, from: V3 | null, v: number, good: boolean): Limp | null {
    let b = this.blow;
    const r = p.rig;
    if (!r || p.ride || p.aboard || p.model === 'boy' || (!b && from && !p.foe)) return null;
    if (p.limp instanceof Down && p.limp.fall.stage < 2) {
      p.limp.dead ||= good;
      p.limp.fall.again(b ?? {}, good);
      return p.limp;
    }
    if (this.busy >= MOST) return null;
    if (!b) {
      a.copy(p.position);
      if (from)
        a.sub(from as THREE.Vector3)
          .setY(0)
          .normalize();
      b = from ? { dir: a.clone(), zone: 'head', bone: 'Head', power: v * 0.35 } : { power: 0 };
    }
    const s = p.speed,
      y = p.yaw,
      pos = p.position;
    let d: Down;
    const f = this.open(
      p as Fall['who'],
      b,
      { dead: good, vel: { x: Math.sin(y) * s, y: 0, z: Math.cos(y) * s }, slack: !from, lower: from ? 0 : 1, onThud: (n) => d.thud(n) },
      p.limp,
    );
    d = new Down(this, f, p, good, pos);
    this.meet(d);
    return d;
  }
  private hero(h: Hero, _from: V3, dead: boolean): Limp | null {
    const b = this.blow,
      r = h.rig;
    if (!b || !r || h.boarding || h.vehicle) return null;
    if (h.limp instanceof Down && h.limp.fall.stage < 2) {
      h.limp.dead ||= dead;
      h.limp.fall.again(b, dead);
      return h.limp;
    }
    const pos = h.position.clone(),
      v = h.velocity;
    let d: Down;
    const f = this.open(
      { rig: r, root: h.root, position: pos, yaw: h.yaw },
      b,
      { dead, drawn: true, quick: 1.35, vel: { x: v.x, y: v.y, z: v.z }, onThud: (n) => d.thud(n) },
      h.limp,
    );
    d = new Down(this, f, h, dead, pos);
    this.meet(d);
    return d;
  }
}
const all = new WeakMap<Game, Bodies>();
export const bodies = (g: Game): Bodies => {
  let b = all.get(g);
  if (!b) all.set(g, (b = new Bodies(g)));
  return b;
};
