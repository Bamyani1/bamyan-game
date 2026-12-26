import * as THREE from 'three';
import type { Game, LoopHandle } from '../core/types';
import type { Mixer } from './mixer';
/** What the room around the player tells about itself (world/town); changed in place. kind is '' outside. */
interface RoomSound {
  kind: '' | 'home' | 'teahouse' | 'bakery' | 'shop';
  w: number;
  d: number;
  h: number;
  /** carpets and cushions */ soft: number;
  /** how open the door or the front is */ door: number;
  dx: number;
  dy: number;
  dz: number;
  fire: [number, number, number] | null;
  people: number;
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Fire, samovar, talk and glasses of the room the player is in, and how much the room rings and shuts out. */
export class Rooms {
  /** 0..1 echo of the room: bare and big rings, carpets and cushions swallow it. */ ring = 0.6;
  /** 0..1 how open it is to the street */ door = 0;
  private fire: LoopHandle | null = null;
  private kettle: LoopHandle | null = null;
  private talk: LoopHandle | null = null;
  private kind = '';
  private p = new THREE.Vector3();
  private clink = 6;
  private vol = 0;
  private q = { vol: 0 };
  constructor(
    private g: Game,
    private m: Mixer,
  ) {}
  private get it() {
    return (this.g.world as unknown as { roomSound?: RoomSound | null }).roomSound ?? null;
  }
  private hush() {
    for (const h of [this.fire, this.kettle, this.talk]) h?.stop(0.8);
    this.fire = this.kettle = this.talk = null;
    this.vol = 0;
  }
  /** Five times a second. `guests` and `oven`: the talk of a tea house or a baker's oven already sounds here from its own place. */
  update(e: number, H: number, guests: boolean, oven: boolean) {
    const r = this.it,
      m = this.m,
      k = Math.min(1, e * 4);
    if (!r || !r.kind) {
      if (this.kind) {
        this.hush();
        this.kind = '';
      }
      this.ring += (0.6 - this.ring) * k;
      this.door += (0 - this.door) * k;
      return;
    }
    if (r.kind !== this.kind) {
      this.hush();
      this.kind = r.kind;
      m.want('dishes');
    }
    const size = clamp((r.w * r.d * r.h) / 160, 0.25, 1);
    this.ring += (clamp((1 - 0.75 * r.soft) * (0.55 + 0.6 * size)) - this.ring) * k;
    this.door += (clamp(r.door) - this.door) * k;
    const f = r.kind === 'bakery' && oven ? null : r.fire;
    if (f && !this.fire) {
      this.p.set(f[0], f[1], f[2]);
      this.fire = m.loop('stove', { pos: this.p, vol: 0, ref: 1.6 });
      if (r.kind === 'teahouse' || r.kind === 'home') this.kettle = m.loop('samovar', { pos: this.p, vol: 0, ref: 1.2 });
    } else if (!f && this.fire) {
      this.fire.stop(1.5);
      this.kettle?.stop(1.5);
      this.fire = this.kettle = null;
    }
    this.vol += (1 - this.vol) * k;
    this.q.vol = this.vol * (r.kind === 'bakery' ? 1.2 : 0.8);
    this.fire?.set(this.q);
    this.q.vol = this.vol * 0.6;
    this.kettle?.set(this.q);
    const n = r.people,
      awake = H > 6 && H < 22;
    if (r.kind === 'teahouse' && n > 1 && awake && !guests) {
      this.talk ??= m.loop('guests', { vol: 0 });
      this.q.vol = this.vol * clamp(0.2 + n * 0.07, 0, 0.8);
      this.talk.set(this.q);
    } else if (this.talk) {
      this.talk.stop(1.5);
      this.talk = null;
    }
    // a glass is set down, a plate is put away
    if (n > 0 && awake && r.kind !== 'shop' && r.kind !== 'bakery' && (this.clink -= e) < 0) {
      this.clink = (r.kind === 'teahouse' ? 7 : 22) * (0.5 + Math.random());
      const a = Math.random() * 6.2832;
      m.shot(
        'dishes',
        0.5 + Math.random() * 0.4,
        0.95 + Math.random() * 0.1,
        true,
        m.lx + Math.cos(a) * r.w * 0.35,
        m.ly - 0.8,
        m.lz + Math.sin(a) * r.d * 0.35,
      );
    }
  }
}
