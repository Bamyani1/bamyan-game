import * as THREE from 'three';
import { give, samples } from './loads';
import type { Game, NpcModel } from '../core/types';
import type { Nav } from './nav';
import { Person, low, type Ctx } from './person';
import { WHO, pickLine } from './lines';
import { shared } from './shared';
import { Day } from './day';
import { Folk, type Step } from './folk';
import type { Stall } from '../world/town/stalls';
import { Indoors } from './indoors';
import { Guests } from './guests';
import { Talks } from './talks';
import { Visitors } from './visitors';
import { Commons } from './commons';
import { Overways, type Over } from './overway';
import { Crossing } from './crossing';
import type { Front } from '../world/town/fronts';
import { ditchCells, ditchKey } from '../world/ground';
import { life, stripAt } from '../city/life';
import { here } from '../city';
import { Pave } from './pave';
import { aj } from '../ajian/aj';
import { piled, solids, type ShopAt } from '../world/town/rooms/plan';

type Job = 'walk' | 'chat' | 'shop' | 'sit' | 'farm' | 'kid' | 'carry' | 'stand' | 'wait' | 'task' | 'inside' | 'over';
/** People standing together: one has the word, the others listen. */
interface Talk {
  all: Person[];
  who: Person | null;
  t: number;
  gap: number;
  /** a joke went round: who laughs, and when */ fun?: [Person, number, boolean][];
}
export interface Soul {
  /** what he does one after another, see folk.ts */ steps?: Step[];
  st?: number;
  /** a place he is on his way to: within r metres, with a clear way, go() takes over */ dest?: {
    x: number;
    z: number;
    r: number;
    go: () => void;
    lost?: () => void;
    t?: number;
    best?: number;
  };
  /** a keeper on his way keeps name and memory */ key?: string;
  title?: string;
  /** the cart or cloth he sells from */ stall?: Stall;
  /** his place under an awning while it rains */ dry?: { x: number; z: number; yaw: number };
  /** he looks for a roof again only after this moment */ wait?: number;
  /** a pupil: how the satchel hangs on the back */ bag?: Person['act'];
  /** he gathers potatoes: 1 at work, 2 at his bread */ gathers?: number;
  /** he pushes the snow away before his shop */ sweeps?: boolean;
  ate?: boolean;
  talk?: Talk;
  /** time to the next check for solid things */ look2?: number;
  goal?: { x: number; z: number };
  /** on a footbridge or a flyover */ over?: Over;
  p: Person;
  job: Job;
  t: number;
  road: number;
  k: number;
  dir: number;
  off: number;
  sp: number;
  mate: Person | null;
  hx: number;
  hz: number;
  b: number;
  rest: number;
}
const MEN: NpcModel[] = ['man_a', 'man_b', 'man_c', 'elder_man'],
  WOMEN: NpcModel[] = ['woman_a', 'woman_b', 'woman_c'];
const R = Math.random,
  pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
/** An irrigation ditch or its bank within r metres. */
export const ditch = (x: number, z: number, r = 0.8) => {
  for (const a of [-r, 0, r]) for (const b of [-r, 0, r]) if (ditchCells.has(ditchKey(x + a, z + b))) return true;
  return false;
};
/** Those who stay in their place and return to it. */
const STAY = new Set<Job>(['chat', 'shop', 'sit', 'farm', 'stand', 'wait', 'inside']);
const NEAR = 34,
  FAR = 95,
  DROP = 130;

/** Street life around the player: who is there, what they do, and when they make room for others. */
interface Slot {
  q: { road: Game['world']['j']['roads'][number]; index: number; k: number };
  x: number;
  z: number;
  side: number;
}
export class Ambient {
  density = 1;
  /** people of a mission who take the place of some of the street, so that there are never more */ apart = 0;
  /** places kept for people who are still to come to a park, out of the same number */ spare = 0;
  souls: Soul[] = [];
  private t = 0;
  private at: Map<number, [number, number][]> = new Map();
  private lx = 1e9;
  private lz = 1e9;
  private fill = 3;
  private lastModel: NpcModel | null = null;
  private frus = new THREE.Frustum();
  private m = new THREE.Matrix4();
  want = 0;
  props: {
    spade: THREE.BufferGeometry;
    bundle: THREE.BufferGeometry;
    melon: THREE.BufferGeometry;
    rind: THREE.MeshStandardMaterial;
    wood: THREE.MeshStandardMaterial;
    cloth: THREE.MeshStandardMaterial[];
  };
  private used = new Set<number>();
  private talkT = 0;
  private busyTalk = false;
  private near: Person | null = null;
  /** null in Bamyan, where the lanes are known */ pave: Pave | null;
  day: Day;
  folk: Folk;
  indoors: Indoors;
  guests: Guests;
  talks: Talks;
  visitors: Visitors;
  overways: Overways;
  commons: Commons;
  private crossing: Crossing;
  constructor(
    private g: Game,
    public nav: Nav,
    private c: Ctx,
    private spawn: (m: NpcModel, x: number, z: number, yaw: number, kind?: string) => Person,
  ) {
    this.pave = g.world.prints && new Pave(g);
    g.world.roads.forEach((r, i) => {
      if (r.dk !== undefined) return; /* nobody goes for a walk on a flyover */
      for (const [n, e] of [
        [r.a, 0],
        [r.b, 1],
      ]) {
        let q = this.at.get(n);
        if (!q) this.at.set(n, (q = []));
        q.push([i, e]);
      }
    });
    const sh = new THREE.CylinderGeometry(0.017, 0.02, 1.25, 7),
      bl = new THREE.BoxGeometry(0.19, 0.24, 0.014, 3, 3, 1).translate(0, -0.72, 0.01);
    const p = bl.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getX(i) ** 2 * 2.4 - Math.max(0, -0.8 - p.getY(i)) * 0.3);
    const spade = new THREE.BufferGeometry();
    {
      const a = sh.toNonIndexed(),
        b = bl.toNonIndexed();
      for (const k of ['position', 'normal', 'uv']) {
        const x = new Float32Array([...a.attributes[k].array, ...b.attributes[k].array]);
        spade.setAttribute(k, new THREE.BufferAttribute(x, k === 'uv' ? 2 : 3));
      }
      spade.computeVertexNormals();
      /* wood and iron in one mesh */ const w = new THREE.Color(0x6d5236),
        f = new THREE.Color(0x5d6063),
        n = a.attributes.position.count,
        q = new Float32Array(spade.attributes.position.count * 3);
      for (let i = 0; i < q.length / 3; i++) (i < n ? w : f).toArray(q, i * 3);
      spade.setAttribute('color', new THREE.BufferAttribute(q, 3));
    }
    // A cloth bundle tied on top, and a netted melon. Both smooth: one vertex per place.
    const lump = (f: (v: THREE.Vector3, a: number) => void) => {
      const q = new THREE.SphereGeometry(0.2, 40, 26),
        p = q.attributes.position,
        v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        f(v, Math.atan2(v.z, v.x));
        p.setXYZ(i, v.x, v.y, v.z);
      }
      q.computeVertexNormals();
      const n = q.attributes.normal;
      for (let r = 0; r <= 26; r++) {
        const a = r * 41,
          b = a + 40;
        v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
        n.setXYZ(a, v.x, v.y, v.z);
        n.setXYZ(b, v.x, v.y, v.z);
      }
      return q;
    };
    const bundle = lump((v, a) => {
      const h = v.y / 0.2,
        fold = 1 + 0.05 * Math.sin(a * 7 + h * 3) * (0.3 + Math.abs(h));
      v.x *= fold * 1.05;
      v.z *= fold * 0.92;
      v.y *= 0.76;
      const k = Math.max(0, (h - 0.5) / 0.5);
      v.x *= 1 - 0.55 * k * (1 - k) * 2;
      v.z *= 1 - 0.55 * k * (1 - k) * 2;
      v.y += 0.05 * k * k;
    });
    const melon = lump((v) => {
      v.x *= 0.98;
      v.y *= 0.74;
      v.z *= 0.74;
    });
    const mc = document.createElement('canvas');
    mc.width = 512;
    mc.height = 256;
    {
      const x = mc.getContext('2d')!;
      x.fillStyle = '#c9a24e';
      x.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 10; i++) {
        x.fillStyle = 'rgba(108,112,48,.35)';
        x.fillRect(i * 51.2 + 20, 0, 13, 256);
      }
      x.strokeStyle = 'rgba(232,214,168,.75)';
      for (let i = 0; i < 900; i++) {
        let a = R() * 512,
          b = R() * 256;
        x.lineWidth = 0.6 + R() * 1.1;
        x.beginPath();
        x.moveTo(a, b);
        for (let k = 0; k < 4; k++) {
          a += (R() - 0.5) * 22;
          b += (R() - 0.5) * 18;
          x.lineTo(a, b);
        }
        x.stroke();
      }
    }
    const mt = new THREE.CanvasTexture(mc);
    mt.colorSpace = THREE.SRGBColorSpace;
    mt.anisotropy = 4;
    this.props = {
      spade,
      bundle,
      melon,
      rind: new THREE.MeshStandardMaterial({ map: mt, bumpMap: mt, bumpScale: 0.8, roughness: 0.7 }),
      wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
      cloth: [0x8c3b2e, 0x3f5a63, 0x8a8372, 0x6a4a5c].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1 })),
    };
    this.folk = new Folk(g, this);
    this.indoors = new Indoors(g, this);
    this.guests = new Guests(g, this);
    this.day = new Day(g, this, spawn);
    this.talks = new Talks(g, this);
    this.visitors = new Visitors(g, this);
    this.overways = new Overways(g, this);
    this.commons = new Commons(g, this);
    this.crossing = new Crossing(g, this);
    const self = this;
    g.interact.add({
      id: 'npc_greet',
      pos: () => this.near?.position ?? new THREE.Vector3(0, -1e4, 0),
      r: 2.3,
      get label() {
        return self.day.label(self.near);
      },
      /* the nearer one wins between a person and a car; F is always the car. In a mission a passer-by never stands in the way of anything else */ get priority() {
        return g.missions?.active ? -1 : 0.06;
      },
      enabled: () => !!this.near && !shared.engaged && !this.busyTalk && g.player.state === 'foot',
      run: () => this.greet(),
    });
  }
  /** what people carry, one of each */
  kit() {
    const q = this.props;
    return [
      ...this.folk.kit(),
      ...this.indoors.kit(),
      new THREE.Mesh(q.spade, q.wood),
      new THREE.Mesh(q.melon, q.rind),
      ...samples(),
      ...q.cloth.map((m) => new THREE.Mesh(q.bundle, m)),
    ];
  }
  /** No children in the street now: a fight, or an occupied town. */ private get adults() {
    return this.g.missions?.kids === false || this.folk.week.order?.kids === false;
  }
  private shops(x: number, z: number, r: number) {
    let n = 0;
    const s = new Set<number>();
    for (let a = -r; a <= r; a += 24)
      for (let b = -r; b <= r; b += 24)
        for (const i of this.nav.buildingsAt(x + a, z + b) ?? [])
          if (!s.has(i)) {
            s.add(i);
            if (this.g.world.buildings[i].k === 'shop') n++;
          }
    return n;
  }
  /** Nobody can see this place now. */
  unseen(x: number, y: number, z: number) {
    const c = this.g.camera.position;
    return this.hidden(x, y, z, Math.max(14.1, Math.hypot(x - c.x, z - c.z)));
  }
  hidden(x: number, y: number, z: number, d: number) {
    if (d > 84) return true;
    if (d < 14) return false;
    const cam = this.g.camera;
    const s = new THREE.Sphere(new THREE.Vector3(x, y + 1, z), 1.6);
    if (!this.frus.intersectsSphere(s)) return true;
    const o = cam.position.clone(),
      v = s.center.clone().sub(o),
      l = v.length();
    return !!this.g.physics.raycast(o, v.divideScalar(l), l - 1.2, 3);
  }
  /** Rain, thick dust or heavy snow, 0..1: fewer people, quicker steps. */
  private get rain() {
    const s = this.g.sky;
    return Math.min(1, Math.max(s.rain, s.dust * 0.7, s.snow * 0.6));
  }
  private keep = new Map<string, { x: number; z: number; r: number }>();
  /** A circle where nobody stands or strolls, for a stall or a game. */
  keepOff(id: string, c: { x: number; z: number; r: number } | null) {
    if (!c) {
      this.keep.delete(id);
      return;
    }
    this.keep.set(id, c);
    for (const s of [...this.souls]) if (Math.hypot(s.p.position.x - c.x, s.p.position.z - c.z) < c.r) this.drop(s);
  }
  kept(x: number, z: number) {
    for (const c of this.keep.values()) if (Math.hypot(x - c.x, z - c.z) < Math.max(6, c.r)) return true;
    return false;
  }
  greet() {
    const p = this.near;
    if (!p) return;
    const s = this.souls.find((q) => q.p === p);
    const role = !s
      ? 'any'
      : s.job === 'shop'
        ? 'shop'
        : s.job === 'farm'
          ? 'farm'
          : p.model === 'boy'
              ? 'boy'
              : p.girl
                ? 'girl'
                : p.model.startsWith('woman')
                  ? 'woman'
                  : 'any';
    const [who, line] = this.day.on ? this.day.answer(p, role) : ([WHO[role], pickLine(role)] as [string, [string, string]]);
    this.busyTalk = true;
    p.said = who;
    p.look = this.g.player.position;
    this.talkT = 3.4;
    if (s) s.rest = Math.max(s.rest, 3.6);
    if (s?.job !== 'sit') p.faceTo(this.g.player.position);
    if (s?.job !== 'carry') p.greet(1.6);
    if (p.rig && s?.job !== 'sit' && s?.job !== 'carry' && R() < 0.5) void p.rig.play('talk_a', { upper: true, loop: false, to: 2.4, fade: 0.25 });
    this.g.emit('npc:talk', { npc: p });
    void Promise.resolve(this.g.ui.say(who, line, undefined, 2.8)).catch(() => {});
  }
  clear() {
    for (const s of [...this.souls]) this.drop(s);
  }
  /** Inside a stall, a cart or another solid thing; only known near the player, where colliders exist. */
  /** he is on a crowded street (`strips`): few keepers in the shops, the rest outside */ private outside = false;
  solid(x: number, z: number) {
    const w = this.g.world,
      h = w.floorAt(x, z, w.heightAt(x, z) + 0.6),
      P = this.g.physics;
    /* the feet and knees need room too, not only the middle of the body */ for (const [a, b] of [
      [0, 0],
      [0.24, 0],
      [-0.24, 0],
      [0, 0.24],
      [0, -0.24],
    ]) {
      const t = P.groundY(x + a, h + 0.75, z + b, 0.75);
      if (t !== null && t > h + 0.4) return true;
    }
    return false;
  }
  /** People who stand or sit inside a solid thing step to the nearest free place, before the player is close. */
  private stepOut(s: Soul) {
    const p = s.p,
      q = p.position;
    const bad = (x: number, z: number) => (p.sat ? this.heap(x, z) : this.solid(x, z));
    if (!bad(q.x, q.z)) return;
    const home = () => {
      for (const o of this.souls)
        if (o === s || (s.job === 'chat' && o.p === s.mate)) {
          o.hx = o.p.position.x;
          o.hz = o.p.position.z;
        }
    };
    const m = s.job === 'chat' ? s.mate : null;
    for (let d = 0.8; d < 4.5; d += 0.6)
      for (let k = 0; k < 8; k++) {
        const dx = Math.cos(k * 0.785) * d,
          dz = Math.sin(k * 0.785) * d,
          ok = (v: THREE.Vector3) => {
            const x = v.x + dx,
              z = v.z + dz;
            return !bad(x, z) && !this.nav.inBuilding(x, z, 0.35) && this.offRoad(x, z, s.job === 'chat' ? 0.4 : 1.6);
          };
        if (!ok(q) || (m && !ok(m.position))) continue;
        for (const o of m ? [p, m] : [p]) {
          const v = o.position;
          v.x += dx;
          v.z += dz;
          v.y = this.g.world.floorAt(v.x, v.z, v.y + 0.3);
        }
        home();
        return;
      }
    s.t = -1;
  }
  /** A parked car finds its last place only when the player comes near, and somebody may stand there already: just after a jump he gives up the place, later he walks out on the free side. */
  private carT = 0;
  private fromCar(s: Soul) {
    const p = s.p,
      q = p.position;
    if (s.steps || s.b >= 0 || s.job === 'inside' || s.job === 'over' || p.down || p.fleeing) return;
    const c = this.parked(q.x, q.z, -0.12);
    if (!c) return;
    if (this.fill > 0) {
      this.drop(s);
      return;
    }
    const l = Math.sign((q.x - c.x) * Math.cos(c.yaw) - (q.z - c.z) * Math.sin(c.yaw)) || 1;
    for (const k of [l, -l]) {
      const X = c.x + Math.cos(c.yaw) * k * 1.75 + Math.sin(c.yaw) * ((q.x - c.x) * Math.sin(c.yaw) + (q.z - c.z) * Math.cos(c.yaw)),
        Z = c.z - Math.sin(c.yaw) * k * 1.75 + Math.cos(c.yaw) * ((q.x - c.x) * Math.sin(c.yaw) + (q.z - c.z) * Math.cos(c.yaw));
      if (this.solid(X, Z) || this.nav.inBuilding(X, Z, 0.3)) continue;
      void p.play(null);
      this.folk.plan(s, [
        (_d, t) => {
          p.through = 0.3;
          p.tx = X;
          p.tz = Z;
          p.ts = 1.2;
          return !this.parked(q.x, q.z, 0.2) || t > 4;
        },
        this.folk.run(() => {
          p.through = 0;
          this.folk.stroll(s);
        }),
      ]);
      return;
    }
  }
  /** For somebody on the ground: also a low heap of earth or bricks under him or his knees. */
  private heap(x: number, z: number) {
    const w = this.g.world;
    for (const [a, b] of [
      [0, 0],
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ]) {
      const X = x + a,
        Z = z + b,
        h = w.floorAt(X, Z, w.heightAt(X, Z) + 0.6),
        t = this.g.physics.groundY(X, h + 0.75, Z, 0.75);
      if (t !== null && t > h + 0.22) return true;
    }
    return false;
  }
  /** A house, a parked car, a solid thing or another person stands here. */ busyAt(x: number, z: number, r: number) {
    return this.solid(x, z) || this.nav.inBuilding(x, z, r) || !!this.parked(x, z, r) || this.kept(x, z);
  }
  /** A shop that has its man already. */ taken(b: number) {
    return this.used.has(b);
  }
  leaveShop(b: number) {
    this.used.delete(b);
  }
  /** The street of another hour: full at once, as after a jump to another place. */
  refill() {
    this.fill = this.full = 1.5;
    this.plan = null;
  }
  drop(s: Soul) {
    if (!this.souls.includes(s)) return;
    s.p.remove();
    this.folk.gone(s);
    const i = this.souls.indexOf(s);
    if (i >= 0) this.souls.splice(i, 1);
    if (s.b >= 0) this.used.delete(s.b);
  }
  add(job: Job, who: NpcModel | 'girl', x: number, z: number, yaw: number, o: Partial<Soul> = {}, look = '') {
    if (this.adults && (who === 'girl' || who === 'boy')) who = who === 'girl' ? this.model(WOMEN) : this.model(MEN);
    const m = who === 'girl' ? 'woman_c' : who,
      p = this.spawn(m, x, z, yaw, look || (who === 'girl' ? 'girl' : o.goal && m === 'woman_c' ? 'school' : ''));
    const s: Soul = {
      p,
      job,
      t: 25 + R() * 50,
      road: -1,
      k: 0,
      dir: 1,
      off: 0,
      sp: m === 'elder_man' ? 0.72 + R() * 0.25 : m.startsWith('woman') ? 0.98 + R() * 0.32 : 1.15 + R() * 0.35,
      mate: null,
      hx: x,
      hz: z,
      b: -1,
      rest: 0,
      ...o,
    };
    p.stays = STAY.has(job);
    if (s.b >= 0) this.used.add(s.b);
    this.souls.push(s);
    return s;
  }
  model(list: NpcModel[]) {
    let m = pick(list);
    for (let i = 0; i < 4 && m === this.lastModel; i++) m = pick(list);
    this.lastModel = m;
    return m;
  }

  update(dt: number) {
    const g = this.g,
      P = g.player.position;
    if (typeof P?.x !== 'number') return;
    const mv = Math.hypot(P.x - this.lx, P.z - this.lz);
    if (mv > 60) {
      this.fill = this.full = 1.5;
      this.plan = null;
    }
    this.lx = P.x;
    this.lz = P.z;
    this.fill -= dt;
    this.t -= dt;
    if (this.talkT > 0) {
      this.talkT -= dt;
      if (this.talkT <= 0) {
        this.busyTalk = false;
        if (this.near) {
          this.near.look = null;
          this.near.faceTo(null);
        }
      }
    }
    if (this.t <= 0) {
      this.t = this.fill > 0 ? 0.03 : 0.3;
      const cam = g.camera;
      this.frus.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const L = life,
        W = this.folk.week,
        shop = L ? 14 * L.town(P.x, P.z) : this.shops(P.x, P.z, 60),
        urb = g.world.urbanAt(P.x, P.z);
      const free = this.day.on || typeof g.missions?.active !== 'string';
      /* missions keep their small crowd */ this.want = Math.round(
        (free && L
          ? (W.order?.crowd(g.sky.time) ?? 1) && L.people(P.x, P.z, g.sky.time, W.crowd(g.sky.time), W.friday)
          : free ? this.day.want(shop * 1.5, urb) : 3 + 30 * Math.min(1, shop / 14) + 3 * urb) * this.density,
      );
      this.want += this.indoors.n;
      if (this.pave) this.want += this.souls.filter((s) => s.job === 'shop').length;
      this.want = Math.min((this.busy > 1.1 ? 104 : 96) + /* a street full from end to end */ (L && stripAt(P.x, P.z, 20) ? 28 : 0), Math.round(this.want * (1 - 0.55 * this.rain)));
      this.want = g.player.vehicle && g.world.raced(P.x, P.z) ? -2 : Math.max(0, this.want - this.apart);
      const adults = this.adults,
        V = this.visitors,
        /* the rest are visitors of a market */ all = Math.max(0, this.want - V.room - V.posts - this.spare - this.commons.room);
      for (const s of [...this.souls]) {
        const d = Math.hypot(s.p.position.x - P.x, s.p.position.z - P.z);
        if (s.job === 'inside' || (d < 98 && this.talks.mine(s))) continue;
        if (
          d > DROP ||
          (adults && (s.p.model === 'boy' || s.p.girl)) ||
          ((d > 42 || (V.deep && d > 10 && !V.inner(s))) &&
            (this.souls.length > all + 2 || (this.day.on && shop > 7 && d > 98)) &&
            this.hidden(s.p.position.x, s.p.position.y, s.p.position.z, d)) ||
          /* the shops of the place have only just come: room for their keepers */ (V.near && this.open > 0 && this.souls.length > all + 2 && !V.mine(s) && !this.commons.mine(s) && !s.steps) ||
          (s.p.stuck > 6 && this.hidden(s.p.position.x, s.p.position.y, s.p.position.z, d))
        )
          this.drop(s);
      }
      if (this.fill > 0 || (this.carT = (this.carT + 1) % 3) === 0) for (const s of [...this.souls]) if (s.p.camD < 62 || this.fill > 0) this.fromCar(s);
      // The street is full at once: first everybody gets a place along the road, then the usual births keep it so. The camera needs a moment to arrive.
      if (this.pave && free && !this.day.late()) this.mind(P, dt);
      if (this.fill > 0 && free && shop > 7 && this.plan?.length !== 0) {
        if (this.fill < this.full - 0.1) {
          if (!this.plan) {
            this.plan = this.line(P);
            /* open shops have their keepers before anybody walks by */ if (!this.day.late()) for (let i = 0; i < 6 && this.souls.length < all; i++) this.keeper(P.x, P.z, () => true);
          }
          for (let i = 0; i < 24 && this.plan.length && this.souls.length < all; i++) this.birth(P, 1, this.plan.shift());
        }
      } else {
        this.plan = null;
        const n = this.fill > 0 ? 6 : 2;
        for (let i = 0; i < n && this.souls.length < all && !V.deep; i++) this.birth(P, Math.min(1, shop / 14));
      }
      this.pickNear(P);
    }
    this.folk.update(dt);
    this.day.update(dt);
    this.indoors.update(dt);
    this.guests.update(dt);
    this.talks.update(dt);
    this.visitors.update(dt, this.want, this.day.on || typeof g.missions?.active !== 'string');
    this.commons.update(dt, this.want, this.day.on || typeof g.missions?.active !== 'string');
    this.overways.update(dt, this.want, this.day.on || typeof g.missions?.active !== 'string');
    this.crossing.update(dt, this.want, this.day.on || typeof g.missions?.active !== 'string');
    aj.work?.(dt);
  }
  private rows = 0;
  private open = 0;
  /** Shops that came with their tile: each open one near by gets its keeper, on top of those who walk by. */
  private mind(P: THREE.Vector3, dt: number) {
    const n = this.folk.fronts?.list.length ?? 0;
    if (n !== this.rows) this.open = this.t + 1.5;
    this.rows = n;
    this.open -= Math.max(dt, 0.3);
    const now = this.fill > 0 || this.open > 0;
    const V = this.visitors,
      /* in a market those next to him come first, and leave room for the buyers */ strip = !!life && !!stripAt(P.x, P.z, 20),
      /* on a crowded street the people are outside, between the tables */ few = (V.near || strip) && this.souls.filter((s) => s.job === 'shop').length > (V.deep ? 46 : strip ? 14 : 40);
    this.outside = strip;
    for (let i = 0; n && !few && i < (now ? 12 : 1) && this.souls.length < 96 - V.room; i++) {
      const a = R() * 6.283,
        r = i || V.near ? R() * (V.near ? 24 : 48) : 0;
      this.keeper(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r, (x, z) => {
        const d = Math.hypot(x - P.x, z - P.z);
        return now || d > 45 || this.hidden(x, P.y, z, d);
      }, V.deep ? (f) => V.stall(f) : undefined);
    }
  }
  /** The one who answers the player just now. */ get asked() {
    return this.busyTalk ? this.near : null;
  }
  private pickNear(P: THREE.Vector3) {
    if (this.busyTalk) return;
    let b: Person | null = null,
      bd = 2.3;
    for (const s of this.souls) {
      const p = s.p,
        d = p.position.distanceTo(P);
      if (d < bd && !p.down && !p.rig?.asleep && !p.hostile && !p.fleeing) {
        bd = d;
        b = p;
      }
    }
    this.near = b;
  }
  /** How full the bazaar is today beside other days: above 1 people also walk on the edge of the road, as there is no room beside it. */ private get busy() {
    return this.day.on ? this.folk.week.crowd(this.day.hour) : 1;
  }
  /** The player has just come here by a jump: people may appear in view. */ get fresh() {
    return this.fill > 0;
  }
  /** The same, and just after the shops of a tile came. */ get arriving() {
    return this.fresh || this.open > 0;
  }
  private full = 3;
  private plan: Slot[] | null = null;
  /** Places on both sides of the main road, by distance from the player: the first 60 m of the view, then the rest. */
  private line(P: THREE.Vector3) {
    const w = this.g.world,
      e = this.g.camera.matrixWorld.elements,
      out: Slot[] = [],
      far: Slot[] = [];
    for (const go of [1, -1]) {
      let x = P.x,
        z = P.z,
        hx = 0,
        hz = 0;
      for (let s = 0; s < (go > 0 ? 88 : 50); s += 1.7) {
        const q = w.nearestRoad(x, z, 40, 7) ?? (this.pave && w.nearestRoad(x, z, 40));
        if (!q) break;
        const p = q.road.p,
          a = q.k + 3 < p.length ? q.k : q.k - 3,
          b = a + 3;
        let dx = p[b] - p[a],
          dz = p[b + 2] - p[a + 2];
        const l = Math.hypot(dx, dz) || 1;
        dx /= l;
        dz /= l;
        if (!hx && !hz) {
          const f = Math.sign(-e[8] * dx - e[10] * dz) || 1;
          hx = dx * f * go;
          hz = dz * f * go;
        }
        if (dx * hx + dz * hz < 0) {
          dx = -dx;
          dz = -dz;
        }
        // nearest point of the two pieces beside the vertex
        let best = 1e9,
          X = p[q.k],
          Z = p[q.k + 2];
        for (const i of [q.k - 3, q.k]) {
          if (i < 0 || i + 5 >= p.length) continue;
          const ax = p[i],
            az = p[i + 2],
            ex = p[i + 3] - ax,
            ez = p[i + 5] - az,
            t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))),
            d = Math.hypot(ax + ex * t - x, az + ez * t - z);
          if (d < best) {
            best = d;
            X = ax + ex * t;
            Z = az + ez * t;
          }
        }
        for (const side of [1, -1]) {
          const to = go > 0 && s > 5 && s < (this.busy > 1.1 ? 40 : 62) ? out : far,
            o = this.pave?.over(q.index, q.k, side);
          if (!o) {
            if (!this.pave || this.pave.side(q.index, q.k, side) === side) to.push({ q, x: X, z: Z, side });
          } else {
            const r = w.roads[o.road];
            to.push({ q: { road: r, index: o.road, k: o.k }, x: r.p[o.k], z: r.p[o.k + 2], side: o.side });
          }
        }
        hx = dx;
        hz = dz;
        x = X + dx * 1.7;
        z = Z + dz * 1.7;
      }
    }
    const mix = (l: Slot[]) => {
      for (let i = l.length - 1; i > 0; i--) {
        const j = Math.floor(R() * (i + 1));
        [l[i], l[j]] = [l[j], l[i]];
      }
      return l;
    };
    return [...mix(out), ...mix(far)];
  }
  /** On a crowded street most come along the street itself, not from its side lanes: its direction, one way or the other. */
  private along(P: THREE.Vector3) {
    const L = life?.strips ?? [],
      i = L.findIndex((s) => s === stripAt(P.x, P.z, 20)),
      a = L[i],
      b = L[i + 1] ?? L[i - 1];
    return a && b ? Math.atan2(b.z - a.z, b.x - a.x) + (R() < 0.5 ? Math.PI : 0) + (R() - 0.5) * 0.2 : R() * 6.283;
  }
  private birth(P: THREE.Vector3, bz: number, slot?: Slot) {
    const g = this.g,
      w = g.world;
    const wide = this.fill > 0;
    const lo = slot ? 5 : wide ? 7 : NEAR,
      a = this.outside && !slot && R() < 0.6 ? this.along(P) : R() * 6.283,
      /* half of them come from the ends of the street, where nobody sees them appear */ ends = !wide && bz > 0.5 && R() < 0.6,
      r = ends ? 85 + 9 * R() : lo + (FAR - lo) * (wide ? R() : Math.sqrt(R())) * (bz > 0.5 ? (this.day.on ? 0.58 : 0.8) : 1),
      x = P.x + Math.cos(a) * r,
      z = P.z + Math.sin(a) * r;
    const see = (x: number, z: number) => wide || this.hidden(x, w.heightAt(x, z), z, Math.hypot(x - P.x, z - P.z));
    const roll = R();
    if (!here.farmless && w.fieldAt(x, z) > 0.6 && w.urbanAt(x, z) < 0.3 && !(this.pave && bz > 0.2) && !this.nav.inBuilding(x, z, 1)) {
      const farms = this.souls.filter((s) => s.job === 'farm').length;
      if (farms < 2 && roll < 0.55 && this.day.fields() && see(x, z) && w.wetAt(x, z) < 0.3) {
        const s = this.add('farm', this.model(['man_a', 'man_b', 'man_c', 'elder_man']), x, z, R() * 6);
        void s.p.play('work_dig', { loop: true, speed: 0.85 + R() * 0.2 });
        const o = new THREE.Mesh(this.props.spade, this.props.wood);
        o.castShadow = true;
        s.p.root.add(o);
        const e = new THREE.Matrix4();
        s.p.held = { o, k: 'shaft', off: e };
        (o as THREE.Object3D).userData.spade = true;
        if (this.folk.week.digging) this.folk.harvest.crew(x, z, see);
        return;
      }
    }
    const main = (this.day.on || typeof g.missions?.active !== 'string') && bz > 0.3 && R() < (this.pave ? 0.6 : 0.88) ? w.nearestRoad(x, z, 70, 7) : null,
      q = slot?.q ?? main ?? w.nearestRoad(x, z, 45);
    if (!q) return;
    const rd = q.road,
      p = rd.p,
      k = q.k;
    const k2 = k + 3 < p.length ? k + 3 : k - 3;
    let dx = p[k2] - p[k],
      dz = p[k2 + 2] - p[k + 2];
    const l = (Math.hypot(dx, dz) || 1) * (this.pave && k2 < k ? -1 : 1);
    dx /= l;
    dz /= l;
    const side = slot ? slot.side : R() < 0.5 ? 1 : -1,
      u = slot || k + 3 >= p.length ? 0 : R() * l,
      bx = slot ? slot.x : p[k] + dx * u,
      bz0 = slot ? slot.z : p[k + 2] + dz * u;
    let off = 0;
    const kerb = !!rd.paved && rd.w >= 7;
    const edge = kerb && this.day.on && roll > 0.62 && R() < (this.busy > 1.1 ? 0.5 : 0.14);
    if (this.pave) {
      const o = this.pave.off(q.index, k, side, R());
      for (const e of [o, this.pave.off(q.index, k, side, 0)]) if (!off && !this.nav.inBuilding(bx - dz * e, bz0 + dx * e, 0.3) && !this.parked(bx - dz * e, bz0 + dx * e, 0.4)) off = e;
      const o2 = off ? w.tarAt(bx - dz * off, bz0 + dx * off, q.index) : -1;
      if (o2 >= 0 && w.roads[o2].w >= 7) return;
    } /* on the road, outside the parked cars */ else for (const e of edge
      ? [-0.25 - R() * 0.4, 0.7]
      : kerb
        ? R() < (slot ? 0.7 : 0.45)
          ? [0.35 + R() * 0.6, 0.7, 2.4] /* in front of the porches */
          : [2.2 + R() * 1.1, 2.4, 1.9, 0.7]
        : [0.9 + R() * 0.7, 0.35, -0.5])
      if (
        !this.nav.inBuilding(bx - dz * side * (rd.w / 2 + e), bz0 + dx * side * (rd.w / 2 + e), 0.4) &&
        !this.parked(bx - dz * side * (rd.w / 2 + e), bz0 + dx * side * (rd.w / 2 + e), 0.5)
      ) {
        off = side * (rd.w / 2 + e);
        break;
      }
    if (!off) return;
    const X = bx - dz * off,
      Z = bz0 + dx * off;
    if (!see(X, Z) || w.wetAt(X, Z) > 0.6 || Math.hypot(X - P.x, Z - P.z) < lo * 0.8 || this.kept(X, Z)) return;
    for (const s of this.souls) if (Math.hypot(s.p.position.x - X, s.p.position.z - Z) < 1.6) return;
    if (Math.hypot(X - P.x, Z - P.z) > FAR + 15) return;
    const along = Math.atan2(dx, dz);
    const inward = Math.atan2(dz * Math.sign(off), -dx * Math.sign(off));
    const town = bz > 0.3,
      /* who talks, sits and plays; on a pavement most walk */ [talk, sit, play] = !town ? [0.05, 0, 0] : this.pave ? [0.3, 0.33, 0.37] : [0.44, 0.48, 0.52];
    const urb = w.urbanAt(X, Z);
    const day = this.day.on ? this.day : null;
    if (day?.birth(X, Z, dx, dz, off, q.index, k, rd.w, town)) return;
    if (town && day && this.folk.shelter.born(X, Z, see)) return;
    if (town && roll < 0.14 && !(day && day.late()) && this.folk.seller(X, Z, see)) return;
    /* of the few in the bazaar most have a trade: first the shops get their keepers */ if (town && roll < 0.36 && !(day && day.late()) && !(this.outside && this.souls.filter((s) => s.job === 'shop').length > 14)) {
      if (this.keeper(X, Z, see)) return;
      if (roll > 0.22) return;
    }
    if (town && roll < 0.22 && (!day || (day.hour > 7.6 && day.hour < 18.8))) {
      const c = this.shopFront(X, Z);
      if (c) {
        const s = this.add('shop', this.model(['man_a', 'man_b', 'man_c', 'elder_man']), c.x, c.z, c.yaw, { b: c.b });
        if (R() < 0.5 && this.offRoad(c.x, c.z)) void s.p.play(low(), { loop: true });
        return;
      }
    }
    /* outside the bazaar people are on their way: few stop to talk, nobody sits or plays by an empty road */ if (roll < talk) {
      const ms = R() < 0.72 || (this.day.on && this.day.late()) ? MEN : WOMEN,
        d = 0.62 + R() * 0.15;
      if (
        this.solid(X - dx * d, Z - dz * d) ||
        this.solid(X + dx * d, Z + dz * d) ||
        this.parked(X - dx * d, Z - dz * d) ||
        this.parked(X + dx * d, Z + dz * d) ||
        !this.offRoad(X - dx * d, Z - dz * d, 0.3) ||
        !this.offRoad(X + dx * d, Z + dz * d, 0.3)
      )
        return;
      const A = this.add('chat', this.model(ms), X - dx * d, Z - dz * d, along),
        B = this.add('chat', this.model(ms), X + dx * d, Z + dz * d, along + Math.PI);
      for (const [s, o, c] of [
        [A, B, 'talk_a'],
        [B, A, 'talk_b'],
      ] as [Soul, Soul, string][]) {
        s.mate = o.p;
        s.t = 40 + R() * 60;
        s.p.look = o.p.position;
        void s.p.play(c, { loop: true, speed: 0.9 + R() * 0.2 });
      }
      // a third one listens
      const sg = Math.sign(off) || 1,
        tx = X - dz * sg * 0.85,
        tz = Z + dx * sg * 0.85;
      if (town && R() < 0.45 && !this.solid(tx, tz) && !this.parked(tx, tz) && !this.nav.inBuilding(tx, tz, 0.4)) {
        const T = this.add('chat', this.model(ms), tx, tz, inward);
        T.mate = A.p;
        T.t = A.t + 5;
        T.p.look = A.p.position;
        const ux = X + dz * sg * 0.85,
          uz = Z - dx * sg * 0.85;
        if (R() < 0.4 && !this.kept(ux, uz) && !this.solid(ux, uz) && !this.parked(ux, uz) && this.offRoad(ux, uz, 0.4)) {
          const U = this.add('chat', this.model(ms), ux, uz, inward + Math.PI);
          U.mate = B.p;
          U.t = A.t + 3;
          U.p.look = B.p.position;
        }
      }
      return;
    }
    if (roll < (town ? sit : urb > 0.4 ? 0.07 : 0.05)) {
      // With the back to a wall when there is one, never on the road.
      const sd = Math.sign(off),
        at = (e: number) => [bx - dz * sd * e, bz0 + dx * sd * e] as const;
      let spot: readonly [number, number] | null = null;
      for (let e = rd.w / 2 + 1.6; e < rd.w / 2 + 8 && !spot; e += 0.35) {
        const a = at(e),
          b = at(e + 0.4);
        if (this.nav.inBuilding(a[0], a[1], 0.3)) break;
        if (this.nav.inBuilding(b[0], b[1], 0.3) && this.offRoad(...a)) spot = a;
      }
      if (!spot) {
        const a = at(Math.max(Math.abs(off), rd.w / 2 + 2));
        if (!this.nav.inBuilding(a[0], a[1], 0.4) && this.offRoad(...a)) spot = a;
      }
      if (!spot || this.kept(...spot) || !see(...spot) || this.heap(...spot) || ditch(...spot)) return;
      const s = this.add('sit', this.model(['elder_man', 'man_a', 'man_c']), spot[0], spot[1], inward);
      void s.p.play(low(), { loop: true });
      return;
    }
    if (roll < (town ? play : urb > 0.4 ? 0.13 : 0.05)) {
      /* they play in the lanes, not by the traffic */ if ((this.pave && rd.w >= 7) || (day && !day.kids()) || this.adults || this.parked(X + dx * 1.2, Z + dz * 1.2)) return;
      const n = R() < 0.35 ? 3 : 2,
        girls = R() < 0.4;
      let first: Person | null = null;
      for (let i = 0; i < n; i++) {
        const s = this.add('kid', girls ? 'girl' : 'boy', X + dx * i * 1.2, Z + dz * i * 1.2, along, { mate: first, sp: 3 + R() * 0.5, t: 60 });
        first ??= s.p;
      }
      return;
    }
    const fem = R() < (day?.late() ? 0 : 0.34),
      load = R(),
      carry = load < (fem ? 0.16 : town ? 0.12 : 0.08);
    const s = this.add(carry ? 'carry' : 'walk', this.model(fem ? WOMEN : R() < 0.08 ? ['boy'] : MEN), X, Z, 0, {
      road: q.index,
      k,
      dir: R() < 0.5 ? 1 : -1,
      off,
      t: 90 + R() * 120,
    });
    s.p.yaw = along + (s.dir < 0 ? Math.PI : 0);
    if (carry) {
      s.p.carry = 1;
      const fruit = !fem && R() < 0.5,
        o = new THREE.Mesh(fruit ? this.props.melon : this.props.bundle, fruit ? this.props.rind : pick(this.props.cloth));
      o.castShadow = true;
      s.p.root.add(o);
      s.p.held = { o, k: 'both', off: new THREE.Matrix4() };
    } else if (load < 0.42 && s.p.model !== 'boy') give(s.p, fem ? (load < 0.26 ? 'basin' : 'bag') : load < 0.2 && s.p.model !== 'elder_man' ? 'sack' : 'bag');
    if (slot && !s.p.carry && R() < 0.12) s.off *= -1; // some are just crossing
    // friends side by side, a woman with a child
    if (town && R() < 0.5) {
      const kid = fem && R() < 0.5 && (!day || day.kids() || day.hour > 8.5),
        o2 = off + Math.sign(off) * 0.75,
        x2 = X - dz * Math.sign(off) * 0.75,
        z2 = Z + dx * Math.sign(off) * 0.75;
      if (!this.nav.inBuilding(x2, z2, 0.35) && !this.parked(x2, z2)) {
        const f = this.add('walk', kid ? (R() < 0.5 ? 'girl' : 'boy') : this.model(fem ? WOMEN : MEN), x2, z2, s.p.yaw, {
          road: q.index,
          k,
          dir: s.dir,
          off: o2,
          t: s.t,
          sp: s.sp,
        });
        void f;
      }
    }
  }
  /** The nearest spot to (x, z) in the room of a shop that is clear of counters, seats, trays and benches (rooms/trades.ts). */
  stand(u: ShopAt, x: number, z: number): [number, number] {
    const w = u.w,
      W = w - 0.2,
      D = -Math.min(u.d - 0.4, 4),
      t = u.trade,
      m = w / 2,
      S = solids({ ...u, open: true } as unknown as Parameters<typeof solids>[0]).map((b) => [b[0], b[2], b[3], b[5]]),
      dot = (...l: [number, number][]) => {
        if (!u.lite) for (const [a, b] of l) S.push([a - 0.22, b - 0.2, a + 0.22, b + 0.2]);
      };
    if (t === 'shoes' && !u.lite) S.push([m - 0.6, -1.36, m + 0.6, -1.04]);
    else if (t === 'driedfruit') dot([m, -2], [m + 0.55, -1.75]);
    else if (t === 'cloth') dot([m, D + 0.75]);
    else if (t === 'handicraft') dot([m, D + 0.8], [m + 0.55, D + 1.1]);
    else if (t === 'plastic') dot([m + 0.3, -2.1]);
    else if (t === 'pots') dot([m, -2.1], [m + 0.55, -1.6]);
    else if (t === 'greens') dot([m, -2.2]);
    else if (t === 'gas') dot([W - 0.8, -1.9]);
    else if (t === 'butcher') dot([W - 0.7, -1.9]);
    else if (t === 'grocer') dot([1.7, -2.15]);
    else if (t === 'spice') dot([1.6, -2.1]);
    else if (t === 'pharmacy') dot([1.2, -2.15]);
    else if (/mobile|photo|jewel|books|toys/.test(t)) dot([1.1, -2.15]);
    else if (t === 'tailor') dot([1.05, -2.2]);
    else if (/hardware|solar|moto|stoves|tyres/.test(t)) dot([m, -2.3], [m + 0.7, -2.3]);
    else if (t === 'flour') dot([m, -1]);
    else if (t === 'carpet') dot([m + 0.5, D + 1.1]);
    let b: [number, number] = [x, z],
      bd = 1e9;
    for (let c = -0.55; c > D + 0.5; c -= 0.15)
      for (let a = 0.55; a < W - 0.3; a += 0.15) {
        const d = Math.hypot(a - x, c - z);
        if (d < bd && !S.some((q) => a > q[0] - 0.24 && a < q[2] + 0.24 && c > q[1] - 0.24 && c < q[3] + 0.24)) {
          bd = d;
          b = [a, c];
        }
      }
    return b;
  }
  /** The keeper in his own shop, now and then with a customer at the front. */
  private keeper(x: number, z: number, see: (x: number, z: number) => boolean, ok?: (f: Front) => boolean) {
    const k = this.folk.keeper(x, z, see, ok);
    if (!k) return false;
    const u = k.f.u,
      yaw = k.f.yaw,
      at = (a: number, c: number) => [u.x + u.ax * a - u.az * c, u.z + u.az * a + u.ax * c] as const;
    if (!k.own && R() < 0.35) {
      const n = R() < 0.3 ? 2 : 1,
        fem = R() < 0.4 && !(this.day.on && this.day.late());
      for (let i = 0; i < n; i++) {
        const along = u.w / 2 + (i - (n - 1) / 2) * 0.8,
          [cx, cz] = at(along, this.visitors.stall(k.f) ? 0.62 : 1.4);
        if (
          piled(u, along) ||
          this.solid(cx, cz) ||
          this.parked(cx, cz) ||
          this.kept(cx, cz) ||
          this.souls.some((s) => Math.hypot(s.p.position.x - cx, s.p.position.z - cz) < 0.7)
        )
          continue;
        const c = this.add('stand', i && fem ? (R() < 0.5 ? 'girl' : 'boy') : this.model(fem ? WOMEN : MEN), cx, cz, yaw + Math.PI, { t: 60 });
        if (!i && R() < 0.5) void c.p.play('talk_a', { loop: true });
      }
    }
    return true;
  }
  /** A place beside the road, out of sight, from which somebody walks to (x, z): which road, which point, which way. */
  wayside(x: number, z: number, lo: number, hi: number, seen = false) {
    const w = this.g.world,
      P = this.g.player.position,
      q = w.nearestRoad(x, z, 30, 5) ?? w.nearestRoad(x, z, 30);
    if (!q) return null;
    const p = q.road.p;
    for (let n = 0; n < 14; n++) {
      const dir = R() < 0.5 ? 1 : -1;
      let k = q.k,
        l = 0;
      const want = lo + R() * (hi - lo);
      while (l < want && k - 3 * dir >= 0 && k - 3 * dir < p.length) {
        l += Math.hypot(p[k] - p[k - 3 * dir], p[k + 2] - p[k + 2 - 3 * dir]);
        k -= 3 * dir;
      }
      if (l < lo) continue;
      const e = k + 3 * dir,
        dx = (p[e] - p[k]) * dir,
        dz = (p[e + 2] - p[k + 2]) * dir,
        m = Math.hypot(dx, dz) || 1,
        side = Math.sign((x - p[q.k]) * -dz + (z - p[q.k + 2]) * dx) || 1,
        off = this.pave ? this.pave.off(q.index, k, side, R()) : side * this.lane(q.road),
        X = p[k] - (dz / m) * off,
        Z = p[k + 2] + (dx / m) * off;
      if (
        !off ||
        this.nav.inBuilding(X, Z, 0.4) ||
        this.parked(X, Z) ||
        this.kept(X, Z) ||
        (seen ? Math.hypot(X - P.x, Z - P.z) < 6 : !this.hidden(X, w.heightAt(X, Z), Z, Math.hypot(X - P.x, Z - P.z)))
      )
        continue;
      return { x: X, z: Z, yaw: Math.atan2(dx * dir, dz * dir), road: q.index, k, dir, off };
    }
    return null;
  }
  /** Doorstep of a shop near a point: middle of the wall that faces the road. */
  /** On the step of a real shop the goods stand up to 1.3 m out: he sits before them. */
  private before(r: { x: number; z: number; yaw: number; b: number }) {
    for (const u of (this.g.world as unknown as { shops?: { x: number; z: number; ax: number; az: number; w: number }[] }).shops ?? []) {
      const dx = r.x - u.x,
        dz = r.z - u.z,
        a = dx * u.ax + dz * u.az,
        c = dz * u.ax - dx * u.az;
      if (a < -0.2 || a > u.w + 0.2 || c < 0 || c > 1.55) continue;
      const e = 1.6 - c,
        x = r.x - u.az * e,
        z = r.z + u.ax * e;
      return this.parked(x, z, 0.3) || !this.offRoad(x, z, 0.2) ? null : { ...r, x, z };
    }
    return r;
  }
  private shopFront(x: number, z: number) {
    const w = this.g.world;
    for (let a = -24; a <= 24; a += 24)
      for (let b = -24; b <= 24; b += 24)
        for (const i of this.nav.buildingsAt(x + a, z + b) ?? []) {
          const q = w.buildings[i];
          if (q.k !== 'shop' || this.used.has(i)) continue;
          let bd = 1e9,
            r: { x: number; z: number; yaw: number; b: number } | null = null;
          const p = q.p;
          let A = 0;
          for (let k = 0; k < p.length; k += 2) {
            const e = (k + 2) % p.length;
            A += p[k] * p[e + 1] - p[e] * p[k + 1];
          }
          const sg = A > 0 ? 1 : -1;
          for (let k = 0; k < p.length; k += 2) {
            const e = (k + 2) % p.length,
              ex = p[e] - p[k],
              ez = p[e + 1] - p[k + 1],
              l = Math.hypot(ex, ez);
            if (l < 2) continue;
            const nx = (ez / l) * sg,
              nz = (-ex / l) * sg,
              t = 0.3 + 0.4 * q.s,
              mx = p[k] + ex * t + nx * 0.8,
              mz = p[k + 1] + ez * t + nz * 0.8;
            if (this.kept(mx, mz) || this.parked(mx, mz, 0.4)) continue;
            const rd = w.nearestRoad(mx, mz, 14);
            if (!rd || rd.dist >= bd || this.nav.inBuilding(mx, mz, 0.45)) continue;
            const j = rd.road.p;
            if ((j[rd.k] - mx) * nx + (j[rd.k + 2] - mz) * nz < 0) continue;
            bd = rd.dist;
            r = { x: mx, z: mz, yaw: Math.atan2(nx, nz), b: i };
          }
          if (r && Math.hypot(r.x - x, r.z - z) < 40) {
            const q = this.before(r);
            if (!q) continue;
            this.used.add(i);
            return q;
          }
        }
    return null;
  }
  /** A parked vehicle covers this point. */
  parked(x: number, z: number, pad = 0.35) {
    return this.g.vehicles?.parkedAt?.(x, z, pad) ?? null;
  }
  /** True when a point is `m` metres or more outside every road, and not under a parked car: a place to sit or wait. */
  offRoad(x: number, z: number, m = 1.6) {
    if (this.parked(x, z, 0.45)) return false;
    for (const min of [0, 5, 7, 9]) {
      const q = this.g.world.nearestRoad(x, z, 16, min);
      if (!q) break;
      const p = q.road.p;
      for (const k of [q.k - 3, q.k]) {
        if (k < 0 || k + 5 >= p.length) continue;
        const ax = p[k],
          az = p[k + 2],
          bx = p[k + 3] - ax,
          bz = p[k + 5] - az,
          t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1)));
        if (Math.hypot(x - ax - bx * t, z - az - bz * t) < q.road.w / 2 + m) return false;
      }
    }
    return true;
  }
  /** Walking lane from the middle of a road: behind the parked cars on wide paved roads. */
  lane(rd: { w: number; paved?: boolean }, spread = R()) {
    if (this.pave) return rd.w / 2 + 0.5 + spread * 3; /* beside() keeps it on the pavement */
    return rd.paved && rd.w >= 7 ? rd.w / 2 + 2.3 + spread * 0.8 : rd.w / 2 + 0.4 + spread * 0.8;
  }
  /** First free place beside road point `a`, from the wanted lane towards the shops, then the narrow gaps; null when all are taken. */
  private beside(road: number, a: number, nx: number, nz: number, off: number, w: number, wide: boolean) {
    const s = Math.sign(off) || 1,
      o = Math.abs(off),
      r = this.g.world.roads[road].p,
      v = this.pave?.at(road, a, s);
    for (const e of v
      ? [Math.max(v.lo, Math.min(v.hi, o)), v.lo, (v.lo + v.hi) / 2, v.hi, Math.max(0.3, w / 2 - 0.5)]
      : wide ? [o, w / 2 + 2.4, w / 2 + 3, w / 2 + 1.9, w / 2 + 0.7] : [o, Math.max(0.3, w / 2 - 0.6)]) {
      const x = r[a] + nx * e * s,
        z = r[a + 2] + nz * e * s;
      if (!this.nav.inBuilding(x, z, 0.35) && !this.parked(x, z)) return { x, z };
    }
    return null;
  }
  /** Where to step now: straight on, or round the shop side of a parked car. (sx, sz) points from the road to the shops. */
  private round(p: Person, x: number, z: number, sx: number, sz: number) {
    const P = p.position,
      dx = x - P.x,
      dz = z - P.z,
      l = Math.hypot(dx, dz) || 1;
    for (let d = 0; d <= Math.min(l, 2.6); d += 0.45) {
      const c = this.parked(P.x + (dx / l) * d, P.z + (dz / l) * d, 0.42);
      if (!c) continue;
      const out = (P.x - c.x) * sx + (P.z - c.z) * sz;
      for (const e of [1.75, 2.3, 2.9]) {
        const t = out > 1.35 ? 1.6 : 0.25,
          qx = P.x + sx * (e - out) + (dx / l) * t,
          qz = P.z + sz * (e - out) + (dz / l) * t;
        if (!this.nav.inBuilding(qx, qz, 0.3) && !this.parked(qx, qz)) return { x: qx, z: qz };
      }
      return null;
    }
    return { x, z };
  }
  /** The road that ends nearest to where somebody is going. */
  private toward(opt: [number, number][], q: { x: number; z: number }) {
    let b = opt[0],
      bd = 1e9;
    for (const o of opt) {
      const p = this.g.world.roads[o[0]].p,
        e = o[1] ? 0 : p.length - 3,
        d = Math.hypot(p[e] - q.x, p[e + 2] - q.z);
      if (d < bd) {
        bd = d;
        b = o;
      }
    }
    return b;
  }
  /** Taking turns in a talk. Whoever speaks moves hands and mouth and looks from one to the other. */
  private converse(s: Soul, dt: number) {
    const p = s.p,
      m = this.souls.find((q) => q.p === s.mate),
      T = (s.talk ??= m?.talk ?? { all: [], who: null, t: 0, gap: 0 });
    if (m && !m.talk) m.talk = T;
    if (!T.all.includes(p)) T.all.push(p);
    if (p.camD > 60) return;
    const g = this.g;
    if (T.all[0] === p || !this.c.people.includes(T.all[0])) {
      if (T.all[0] !== p) T.all = T.all.filter((q) => this.c.people.includes(q));
      T.t -= dt;
      if (T.t < 0 && T.all.length > 1) {
        if (T.who && R() < 0.12) T.fun = T.all.filter(() => R() < 0.75).map((q, i) => [q, g.time + (i ? 0.35 + R() * 1.1 : 0.05), i === 0 || R() < 0.25]);
        const o = T.all.filter((q) => q !== T.who);
        T.who = pick(o);
        T.t = 2.5 + R() * 6;
        T.gap = g.time + 0.25 + R() * 0.7;
        T.all.forEach((q) => q.speak(q === T.who));
      }
      if (T.fun) {
        for (const f of T.fun)
          if (g.time > f[1]) {
            f[0].smile(4);
            f[0].agree(f[2]);
          }
        T.fun = T.fun.filter((f) => g.time <= f[1]);
        if (!T.fun.length) T.fun = undefined;
      }
    }
    if (T.who === p) {
      if (g.time > T.gap && T.t > 0.3) p.talkT = Math.max(p.talkT, g.time + 0.1);
      const o = T.all.filter((q) => q !== p);
      if (o.length) p.look = o[Math.floor(g.time / 2.7) % o.length].position;
    } else if (T.who) {
      p.look = T.who.position;
      p.listening(dt);
    }
  }
  /** On the way to a place: picks road and direction, and goes over to it once the way is clear. True when it has taken over. */
  private bound(s: Soul, dt: number) {
    const q = s.dest!,
      p = s.p,
      d = Math.hypot(q.x - p.position.x, q.z - p.position.z),
      w = this.g.world;
    q.t = (q.t ?? 0) + dt;
    if (d < q.r && (s.look2 = (s.look2 ?? 0) - dt) < 0) {
      s.look2 = 0.8;
      if (d < 3 || this.nav.open(p.position.x, p.position.z, q.x, q.z, p.position.y)) {
        s.dest = undefined;
        q.go();
        return true;
      }
    }
    if (s.road < 0) {
      let a = w.nearestRoad(p.position.x, p.position.z, 60);
      const b = w.nearestRoad(q.x, q.z, 30);
      /* at a corner two roads begin: the one the place is on, not the side street */ if (a && b && a.index !== b.index) {
        const r = b.road.p;
        let k = 0,
          m = 1e9;
        for (let i = 0; i < r.length; i += 3) {
          const e = Math.hypot(r[i] - p.position.x, r[i + 2] - p.position.z);
          if (e < m) {
            m = e;
            k = i;
          }
        }
        if (m < Math.max(a.dist + 3, b.road.w / 2 + 6)) a = { ...b, k, dist: m };
      }
      if (a) {
        s.road = a.index;
        s.k = a.k;
        const r = a.road.p,
          e = Math.min(r.length - 3, a.k + 3),
          c = Math.max(0, a.k - 3),
          dx = r[e] - r[c],
          dz = r[e + 2] - r[c + 2];
        s.dir = b && b.index === a.index && b.k !== a.k ? Math.sign(b.k - a.k) : (q.x - p.position.x) * dx + (q.z - p.position.z) * dz > 0 ? 1 : -1;
        s.off = (Math.sign((p.position.x - r[a.k]) * -dz + (p.position.z - r[a.k + 2]) * dx) || 1) * this.lane(a.road, 0.4);
      }
    }
    q.best = Math.min(q.best ?? d, d);
    if (d > q.best + 5 || q.t > 150) {
      s.dest = undefined;
      if (d < 40 && s.b >= 0) {
        q.go();
        return true;
      }
      q.lost?.();
    }
    return false;
  }
  /** Per-person behaviour; sets the steering target. */
  think(s: Soul, dt: number) {
    const p = s.p,
      w = this.g.world;
    s.t -= dt;
    if (s.rest > 0) {
      s.rest -= dt;
      p.ts = 0;
      return;
    }
    const go = (x: number, z: number, v: number) => {
      p.tx = x;
      p.tz = z;
      p.ts = v;
    };
    switch (s.job) {
      case 'task':
        this.folk.work(s, dt);
        break;
      case 'over':
        this.overways.step(s, go);
        break;
      case 'walk':
      case 'carry': {
        if (s.dest && this.bound(s, dt)) return;
        if (s.road < 0) {
          const q = w.nearestRoad(p.position.x, p.position.z, 60);
          if (!q) return;
          s.road = q.index;
          s.k = q.k;
          s.off = (R() < 0.5 ? 1 : -1) * this.lane(q.road, 0.4);
          s.dir = R() < 0.5 ? 1 : -1;
        }
        const rd = w.roads[s.road],
          r = rd.p;
        const a = Math.max(0, Math.min(r.length - 3, s.k)),
          b = Math.max(0, Math.min(r.length - 3, s.k + 3)),
          c = b > a ? a : Math.max(0, a - 3),
          e = b > a ? b : a;
        const dx = r[e] - r[c],
          dz = r[e + 2] - r[c + 2],
          l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l,
          nz = dx / l,
          sd = Math.sign(s.off) || 1;
        /* the street parts into two carriageways here: over to the side with houses */ if (this.pave && this.pave.at(s.road, a, sd).mate >= 0) {
          const o = this.pave.side(s.road, a, sd) ? null : (this.pave.over(s.road, a, sd) ?? this.pave.over(s.road, a, -sd));
          s.off *= -1;
          if (o) {
            s.road = o.road;
            s.k = o.k;
            s.off = o.side * this.lane(w.roads[o.road]);
          } else if (!this.pave.side(s.road, a, sd)) s.k += 3 * s.dir;
          if (s.k >= 0 && s.k < w.roads[s.road].p.length) break;
          s.dir *= -1;
          s.k = Math.max(0, Math.min(w.roads[s.road].p.length - 3, s.k));
          break;
        }
        const to = this.beside(s.road, a, nx, nz, s.off, rd.w, !!rd.paved && rd.w >= 7);
        if (!to) {
          s.k += 3 * s.dir;
          if (s.k < 0 || s.k >= r.length) {
            s.dir *= -1;
            s.k = Math.max(0, Math.min(r.length - 3, s.k));
            s.off *= -1;
          }
          p.ts = 0;
          break;
        }
        const { x, z } = to;
        if (Math.hypot(x - p.position.x, z - p.position.z) < 1.3) {
          s.k += 3 * s.dir;
          if (s.k < 0 || s.k >= r.length) {
            const node = s.dir > 0 ? rd.b : rd.a,
              opt = (this.at.get(node) ?? []).filter(([i, e]) => i !== s.road && (!this.pave || this.pave.side(i, e ? w.roads[i].p.length - 3 : 0, 1)));
            if (opt.length) {
              const [i, end] = (s.goal ?? s.dest) ? this.toward(opt, (s.goal ?? s.dest)!) : pick(opt),
                /* he stays on his left or right */ hand = Math.sign(s.off) * (this.pave && s.dir > 0 === !!end ? -1 : 1);
              s.road = i;
              s.dir = end ? -1 : 1;
              s.k = end ? w.roads[i].p.length - 3 : 0;
              s.off = (this.pave?.side(i, s.k, hand) || hand) * this.lane(w.roads[i]);
            } else {
              s.dir *= -1;
              s.k = Math.max(0, Math.min(r.length - 3, s.k));
              s.off *= -1;
            }
          }
        }
        if (p.stuck > 0.8 && rd.paved && rd.w >= 7 && Math.abs(s.off) > rd.w / 2 + 1) {
          /* goods or posts before a shop: past them along the edge of the road */ p.stuck = 0;
          s.off = sd * (rd.w / 2 + (this.pave ? 0.5 : 0.7));
          break;
        }
        if (p.stuck > 2.5) {
          p.stuck = 0;
          s.dir *= -1;
          s.k += 6 * s.dir;
          s.k = Math.max(0, Math.min(r.length - 3, s.k));
          s.off *= -1;
        }
        const step = this.round(p, x, z, nx * sd, nz * sd);
        if (!step) {
          s.dir *= -1;
          s.k = Math.max(0, Math.min(r.length - 3, s.k + 3 * s.dir));
          p.ts = 0;
          break;
        }
        go(step.x, step.z, s.sp * (1 + 0.45 * this.rain));
        if (s.job === 'walk' && !s.dest && R() < dt * 0.012) {
          s.rest = 3 + R() * 6;
        }
        // now and then across the road, when no car is near
        if (
          s.job === 'walk' &&
          !s.goal &&
          !s.dest &&
          rd.paved &&
          rd.w >= 7 &&
          R() < dt * 0.012 &&
          (!this.pave || this.pave.at(s.road, a, -sd).mate < 0) &&
          !this.g.vehicles.list.some((v) => Math.abs(v.speed) > 0.5 && v.position.distanceToSquared(p.position) < 900)
        )
          s.off *= -1;
        break;
      }
      case 'chat':
        if ((s.look2 = (s.look2 ?? R()) - dt) < 0) {
          s.look2 = 1;
          this.stepOut(s);
        }
        if (s.t < 0 || !s.mate || s.mate.down || s.mate.fleeing || !this.c.people.includes(s.mate) || s.mate.position.distanceTo(p.position) > 3) {
          s.job = 'walk';
          p.stays = false;
          s.road = -1;
          s.t = 100;
          p.look = null;
          void p.play(null);
        } else {
          this.converse(s, dt);
          p.faceTo(s.mate.position);
          /* passers-by push them about: back to the first distance */ if (Math.hypot(s.hx - p.position.x, s.hz - p.position.z) > 0.3) p.goBack(s.hx, s.hz);
        }
        break;
      case 'sit':
      case 'stand':
      case 'wait':
        if (p.camD < 75 && (s.look2 = (s.look2 ?? R()) - dt) < 0) {
          s.look2 = 2;
          this.stepOut(s);
        } // falls through
      case 'shop':
        if (p.position.distanceTo(_h.set(s.hx, p.position.y, s.hz)) > 0.8) go(s.hx, s.hz, 1.2);
        break;
      case 'farm':
        if (this.day.farmer(s, dt)) break;
        if (s.t < 0) {
          s.t = 14 + R() * 25;
          s.hx += (R() - 0.5) * 5;
          s.hz += (R() - 0.5) * 5;
          if (w.fieldAt(s.hx, s.hz) < 0.6) {
            s.hx = p.position.x;
            s.hz = p.position.z;
          }
          void p.play(null);
        }
        if (Math.hypot(s.hx - p.position.x, s.hz - p.position.z) > 0.7) {
          if (!p.stuck || p.stuck < 3) go(s.hx, s.hz, 1);
          else {
            s.hx = p.position.x;
            s.hz = p.position.z;
          }
        } else if (!p.rig?.playing('work_dig')) void p.play('work_dig', { loop: true });
        break;
      case 'kid': {
        if (s.mate && this.c.people.includes(s.mate)) {
          const d = s.mate.position.distanceTo(p.position);
          if (d > 1.8) go(s.mate.position.x, s.mate.position.z, Math.min(s.sp + 0.3, 1 + d));
          else if (s.t < 0) {
            s.t = 20 + R() * 20;
            s.rest = 1.5;
          }
        } else {
          if (Math.hypot(p.tx - p.position.x, p.tz - p.position.z) < 1 || p.stuck > 1.2 || !s.k) {
            p.stuck = 0;
            s.k = 1;
            const a = R() * 6.28,
              r = 3 + R() * 9;
            s.off = s.hx + Math.cos(a) * r;
            s.dir = s.hz + Math.sin(a) * r;
            /* they play beside the road, not on it */ const out = this.offRoad(p.position.x, p.position.z, 0);
            if (
              this.nav.inBuilding(s.off, s.dir, 0.6) ||
              !this.offRoad(s.off, s.dir, 0.3) ||
              [0.25, 0.5, 0.75].some((u) => {
                const x = p.position.x + (s.off - p.position.x) * u,
                  z = p.position.z + (s.dir - p.position.z) * u;
                return out ? !this.offRoad(x, z, 0) : this.parked(x, z, 0.45);
              })
            ) {
              s.k = 0;
              return;
            }
            if (R() < 0.3) s.rest = 1 + R() * 3;
          }
          p.tx = s.off;
          p.tz = s.dir;
          go(s.off, s.dir, s.sp);
        }
        break;
      }
    }
  }
}
const _h = new THREE.Vector3();
