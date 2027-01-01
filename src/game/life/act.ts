import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { Game, LoopHandle, NpcModel, NpcSpawn, V3 } from '../../core/types';
import { G, RAPIER, groups } from '../../core/physics';
import type { Ambient } from '../../actors/ambient';
import type { Person } from '../../actors/person';
import type { Rig } from '../../actors/rig';
import type { Spot } from '../kit';
import type { Life } from './index';
import { Hands } from './hands';
import { here } from '../../city';
import { StallLamp } from './lamp';
import { drop, share } from './things';
export interface Info {
  id: string;
  title: string;
  dari?: string;
  icon: string;
  /** one line for the journal */ note: Pair;
  /** opening hours, for the journal and the prompt */ hours?: [number, number];
}
/** The same trade at another place, with its own name, people and hours. */
export interface Shop {
  id: string;
  title: string;
  who: string;
  at: [number, number];
  /** narrowest road to stand at */ road?: number;
  model?: NpcModel;
  note?: string;
  hours?: [number, number];
}
/** What the journal says of it. */
export const shop = (i: Info, s?: Shop): Info => (s ? { ...i, id: s.id, title: s.title, dari: '', note: s.note ? [s.note] : [i.note[0]], hours: s.hours ?? i.hours } : i);
export const hour = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
/** One thing to do. `show` builds it when the player is near, `hide` removes it; `begin` to `end` is the time the player is busy with it. */
export abstract class Act {
  abstract info: Info;
  spot!: Spot;
  root: THREE.Group | null = null;
  people: Person[] = [];
  r = 2.2;
  /** the player is held in place */ locks = true;
  /** he goes there on his own feet before it begins */ walks = false;
  /** a small thing along the way, not in the journal */ small = false;
  /** a counter with food: B opens the bag there, Escape walks away */ food = false;
  protected cols: RAPIER.Collider[] = [];
  constructor(public L: Life) {}
  get g() {
    return this.L.g;
  }
  get on() {
    return this.L.cur === this;
  }
  abstract find(): Spot;
  abstract build(root: THREE.Group): void | Promise<void>;
  abstract label(): Pair;
  /** Where the player's feet go. */
  get stand(): Spot {
    return this.spot;
  }
  /** Months for this work, from the look of the year; null: any time. */ season: { when: (y: Game['sky']['look']) => boolean; not: Pair } | null = null;
  get inSeason() {
    return !this.season || this.season.when(this.g.sky.look);
  }
  get inHours() {
    const h = this.info.hours,
      t = this.g.sky.time;
    return !h || (h[0] <= t && t < h[1]);
  }
  can() {
    return this.inHours && this.inSeason && !this.closed;
  }
  /** Why it cannot start now, or null. A place that is still being built says nothing. */
  why(): Pair | null {
    const h = this.info.hours;
    return !this.inSeason
      ? this.season!.not
      : h && !this.inHours
        ? [`Closed, open ${hour(h[0])} to ${hour(h[1])}`, `بسته است، از ${digits(hour(h[0]))} تا ${digits(hour(h[1]))} باز است`]
        : this.root && this.ready && !this.can()
          ? this.spent
          : null;
  }
  /** Said when there is nothing left to do here. */ protected spent: Pair = ['Finished for now, come back later', 'حالا خلاص است، پسان بیا'];
  /** Left half way and the player is gone: the place is cleared and set up again. */
  stale(_p: V3) {
    return false;
  }
  /** What is new here today, for the journal. */ get news(): Pair {
    return ['', ''];
  }
  /** Not there at all: no place on the map, nothing to do. */ get absent() {
    return false;
  }
  /** Runs now and then, also when the place is not built. */ onClock(_t: number) {
    const d = this.g.sky.day;
    if (d === this.day) return;
    this.day = d;
    this.newDay();
  }
  private day = -1;
  /** Done for today: a night has to go by first. */ closed = false;
  protected newDay() {
    if (!this.closed) return;
    if (this.root && !this.on) this.hide();
    this.closed = false;
  }
  /** Small steps and turns during the work, from the spot: x left, z forward. */ at: { x: number; z: number; yaw: number } | null = null;
  /** Seen from this far; small places need not be drawn across the town. */ sight = 60;
  /** Built when the player is nearer than this. */ within = 105;
  private cast: THREE.Mesh[] | null = null;
  private lit = true;
  /** Hides the place far off, and lets only its larger parts throw a shadow, and only near by. */
  detail(d: number) {
    const r = this.root;
    if (!r) return;
    this.bulb?.light(this.inHours && this.g.engine.uniforms.gNight.value > 0.05 && !this.g.world.blackout);
    r.visible = d < this.sight || this.on;
    const near = d < 20 || this.on;
    if (!this.cast) {
      if (!this.ready) return;
      const b = new THREE.Box3(),
        s = new THREE.Vector3();
      this.cast = [];
      r.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !m.castShadow) return;
        m.geometry.computeBoundingBox();
        b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld).getSize(s);
        if (!(m as unknown as THREE.InstancedMesh).isInstancedMesh && Math.max(s.x, s.y, s.z) < 0.3) m.castShadow = false;
        else this.cast!.push(m);
      });
      this.lit = true;
    }
    if (near !== this.lit) {
      this.lit = near;
      for (const m of this.cast) m.castShadow = near;
    }
  }
  /** Where a bulb hangs over this place, in cities that are lit at night, and on which side its pole stands. */ protected hangs: readonly [number, number, number, number] | null = null;
  private bulb: StallLamp | null = null;
  private ready = false;
  /** Built, and everybody who belongs to it is there. */
  get manned() {
    return this.ready && this.people.every((p) => p.whole);
  }
  /** Runs while the place is shown and the player is not taking part. */
  idle(_dt: number, _d: number) {}
  /** Something of it is still close to the player, so it must not vanish yet. */
  keep(_p: V3) {
    return false;
  }
  /** A car or a stumble has knocked him over. True: he gets up and goes on. */
  knocked() {
    return false;
  }
  /** Goes on while the player drives. */ rides = false;
  /** A race: falls belong to it, he gets on again with E, and nobody comes along. */ races = false;
  /** While it runs E does nothing else, even in a race. */ sole = false;
  /** X was pressed. True: it ends by itself in a moment. */ quits() {
    return false;
  }
  /** The best so far in words, when a number does not say it. */ get record(): string | undefined {
    return undefined;
  }
  /** The middle of the green, about a tenth of a second wide: a stroke there earns extra. */
  protected heart(lo: number, hi: number, wide = 0.08): [number, number] {
    const m = (lo + hi) / 2;
    return [m - wide / 2, m + wide / 2];
  }
  /** Did he let go there? The words on the screen say it; a voice for it only disturbed. */
  protected perfect(v: number, [a, b]: [number, number]) {
    return v >= a && v <= b;
  }
  begin() {}
  tick(_dt: number) {}
  end() {}
  pose(_r: Rig, _h: Hands, _dt: number) {}
  posed(_r: Rig) {}
  show() {
    const root = (this.root = new THREE.Group());
    root.position.set(this.spot.x, this.spot.y, this.spot.z);
    root.rotation.y = this.spot.yaw;
    root.name = 'life:' + this.info.id;
    this.g.scene.add(root);
    root.updateMatrixWorld(true);
    this.clear(true);
    if (this.hangs && here.night) this.bulb = new StallLamp(this.g.world, root, [this.hangs[0], this.hangs[1], this.hangs[2]], this.hangs[3], this.info.hours?.[1] ?? 24);
    void Promise.resolve(this.build(root)).then(() => {
      if (this.root) {
        this.g.engine.adopt(this.root);
        this.ready = true;
      }
    });
  }
  /** Keeps passers-by off this place. */
  clear(on: boolean) {
    const a = (this.g.npcs as unknown as { ambient?: Ambient }).ambient;
    if (!a) return;
    if (on) {
      const c = this.w(0, 0, this.room[1]);
      a.keepOff(this.info.id, { x: c.x, z: c.z, r: this.room[0] });
    } else a.keepOff(this.info.id, null);
  }
  /** Radius kept free, and how far in front of the spot its centre is. */ room: [number, number] = [2.4, 0.8];
  private hums = new Map<string, LoopHandle>();
  /** A sound that keeps going while this place needs it. Volume 0 ends it. */
  protected hum(name: string, vol: number, pos?: V3, rate = 1, ref = 3) {
    const h = this.hums.get(name);
    if (vol < 0.01) {
      h?.stop(0.25);
      this.hums.delete(name);
      return;
    }
    if (h) h.set({ vol, rate, pos });
    else this.hums.set(name, this.g.audio.loop(name, { vol, rate, pos, ref }));
  }
  protected hush() {
    for (const h of this.hums.values()) h.stop(0.3);
    this.hums.clear();
  }
  hide() {
    this.hush();
    this.bulb?.remove();
    this.bulb = null;
    this.clear(false);
    for (const p of this.people) p.remove();
    this.people = [];
    for (const c of this.cols) this.g.physics.world.removeCollider(c, false);
    this.cols = [];
    if (this.root) {
      this.root.removeFromParent();
      drop(this.root);
    }
    this.root = null;
    this.cast = null;
    this.ready = false;
  }
  /** The first of these camera places, stage space, that no wall hides from the work. */
  look(from: [number, number, number][], to: [number, number, number], fov = 48) {
    const T = this.w(...to),
      P = this.g.physics;
    let F = this.w(...from[0]);
    for (const q of from) {
      const p = this.w(...q),
        d = p.clone().sub(T),
        l = d.length();
      if (!P.raycast(T, d.normalize(), l + 0.4)) {
        F = p;
        break;
      }
    }
    this.L.view(F, T, fov);
  }
  /** Stage to world. */
  w(x: number, y: number, z: number, out = new THREE.Vector3()): V3 {
    const s = Math.sin(this.spot.yaw),
      c = Math.cos(this.spot.yaw);
    return out.set(this.spot.x + x * c + z * s, this.spot.y + y, this.spot.z - x * s + z * c);
  }
  person(
    model: NpcModel,
    name: string,
    x: number,
    z: number,
    yaw = Math.PI,
    anim?: string,
    /** which of his looks: another face and other clothes */ look = 0,
  ) {
    const p = this.w(x, 0, z);
    const n = this.g.npcs.spawn({ model, name, x: p.x, z: p.z, yaw: this.spot.yaw + yaw, story: true, anim, look } as NpcSpawn) as unknown as Person;
    this.people.push(n);
    return n;
  }
  /** Solid box, centre and half sizes in stage space. */
  solid(x: number, y: number, z: number, a: number, b: number, c: number) {
    const p = this.w(x, y, z),
      h = this.spot.yaw / 2;
    this.cols.push(
      this.g.physics.world.createCollider(
        RAPIER.ColliderDesc.cuboid(a, b, c)
          .setTranslation(p.x, p.y, p.z)
          .setRotation({ x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) })
          .setCollisionGroups(groups(G.PROP, 0xffff)),
      ),
    );
  }
  async prop(path: string, x: number, y: number, z: number, yaw = 0, scale = 1) {
    const o = share(await this.g.assets.instance(`props/${path}.glb`));
    if (!o || !this.root) return null;
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    o.scale.setScalar(scale);
    this.root.add(o);
    return o;
  }
}
