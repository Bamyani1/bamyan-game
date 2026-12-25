/** People in the rooms one can walk into: families at home, guests and the man of the tea house, a helper in the bakery, a tinsmith at work. Who is there depends on the hour. Also says in which room the player is, for the sound. */
import * as THREE from 'three';
import type { Game, NpcModel } from '../core/types';
import type { Ambient, Soul } from './ambient';
import type { Person } from './person';
import type { Hall, Seat } from '../world/town/rooms/halls';
import type { ShopAt } from '../world/town/rooms/plan';
import type { RoomSound } from '../world/world';
import { twoFaced, white } from '../core/plain';
import { Hands, V, ease } from '../game/life/hands';
import { quilt } from '../game/life/quiet';
import { bite } from './folk';
import type { Pair } from '../core/read';
/** The house for sale and the hero's own: nobody else lives there. */
const EMPTY = /^walk(4_|0_-329_-299)/,
  _v = new THREE.Vector3(),
  _w = new THREE.Vector3();
const curve = (c: [number, number][], h: number) => {
  for (let i = 1; i < c.length; i++)
    if (h <= c[i][0]) {
      const [a, x] = c[i - 1],
        [b, y] = c[i];
      return x + ((y - x) * (h - a)) / (b - a);
    }
  return 0;
};
/** Share of the places taken in a tea house. */
const TEA: [number, number][] = [
  [5.5, 0],
  [6.5, 0.25],
  [8, 0.5],
  [10, 0.35],
  [12, 0.8],
  [13.5, 0.75],
  [15, 0.4],
  [17.5, 0.65],
  [20, 0.7],
  [21.3, 0.25],
  [21.8, 0],
  [24, 0],
];
const hash = (s: string, k: number) => {
  let h = 7 + k * 131;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003;
  return (((h * 0.6180339887) % 1) + 1) % 1;
};
type Way = 'sleep' | 'weave' | 'sew' | 'tea' | 'cook' | 'knead' | 'tin' | 'stand';
export interface Place {
  s: Seat;
  model: NpcModel | 'girl';
  look: string;
  way: Way;
  /** is he here at this hour */ here: (h: number) => boolean;
  soul: Soul | null;
  wait: number;
  /** kept for somebody on his way, see free() */ held: boolean;
  /** puts away what he holds */ off: (() => void) | null;
}
interface Group {
  name: string;
  x: number;
  z: number;
  see: number;
  list: Place[];
}
const inn = (h: number, a: number, b: number) => h >= a && h < b;
export class Indoors {
  private groups: Group[] = [];
  private t = 0;
  private rt = 0;
  private glass: THREE.Mesh;
  private tool: THREE.Mesh;
  private hour = -1;
  private word = 0;
  /** just come here by a jump: the rooms fill at once, seen or not */ private fill = 2;
  private lx = 0;
  private lz = 0;
  private room: RoomSound = { kind: '', w: 0, d: 0, h: 0, soft: 0, door: 1, dx: 0, dy: 0, dz: 0, fire: null, people: 0 };
  private fire: [number, number, number] = [0, 0, 0];
  /** the room he is in */ private hall: Hall | null = null;
  private made = false;
  private quilt: THREE.BufferGeometry;
  private pillow: THREE.BufferGeometry;
  private covers: THREE.MeshStandardMaterial[];
  constructor(
    private g: Game,
    private amb: Ambient,
  ) {
    const p = [
        [0, 0],
        [0.017, 0],
        [0.019, 0.004],
        [0.0215, 0.05],
        [0.0235, 0.051],
        [0.025, 0.07],
        [0.0235, 0.07],
        [0.0215, 0.052],
        [0, 0.05],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      lg = new THREE.LatheGeometry(p, 14),
      U = lg.attributes.uv,
      px = new Uint8Array(p.length * 4),
      C = new THREE.Color();
    /* tea below, clear glass above, as a strip of colours */ p.forEach(({ y }, i) => {
      y > 0.0505 ? C.setRGB(0.62, 0.66, 0.64) : C.setRGB(0.3 - y * 1.5, 0.13 - y * 0.4, 0.02);
      px.set(
        [...C.convertLinearToSRGB().toArray(), 1].map((v) => Math.round(v * 255)),
        i * 4,
      );
    });
    for (let i = 0; i < U.count; i++) U.setXY(i, 0.5, (Math.round(U.getY(i) * (p.length - 1)) + 0.5) / p.length);
    const strip = new THREE.DataTexture(px, 1, p.length);
    strip.colorSpace = THREE.SRGBColorSpace;
    strip.minFilter = strip.magFilter = THREE.LinearFilter;
    strip.needsUpdate = true;
    this.glass = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: strip, roughness: 0.1 }));
    const a = new THREE.CylinderGeometry(0.012, 0.014, 0.3, 8).toNonIndexed(),
      b = new THREE.CylinderGeometry(0.026, 0.026, 0.1, 10)
        .rotateZ(Math.PI / 2)
        .translate(0, 0.14, 0)
        .toNonIndexed(),
      q = new THREE.BufferGeometry();
    for (const k of ['position', 'normal']) {
      const u = a.attributes[k].array as Float32Array,
        v = b.attributes[k].array as Float32Array,
        o = new Float32Array(u.length + v.length);
      o.set(u);
      o.set(v, u.length);
      q.setAttribute(k, new THREE.BufferAttribute(o, 3));
    }
    q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
    this.tool = new THREE.Mesh(q, new THREE.MeshStandardMaterial({ color: 0x6d5a45, roughness: 0.7, map: white() }));
    for (const m of [this.glass, this.tool]) m.castShadow = false;
    // for the night: a thick quilt that falls over the body to the mattress on both sides, and a pillow
    {
      const g = new THREE.PlaneGeometry(0.98, 1.5, 18, 26),
        P = g.attributes.position,
        U = g.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        const u = P.getX(i) / 0.49,
          v = (P.getY(i) + 0.75) / 1.5,
          A = Math.abs(u),
          top = ease(THREE.MathUtils.clamp((v - 0.72) / 0.2, 0, 1)),
          side = 1 - ease(THREE.MathUtils.clamp((A - 0.16 + 0.02 * top) / (0.74 - 0.24 * top), 0, 1)) ** 1.2,
          /* lies close to the body and closer still round the shoulders */ body =
            0.17 +
            0.035 * v -
            0.05 * Math.sin(Math.PI * v) * (1 - v) +
            0.045 * Math.exp(-(((v - 0.07) / 0.06) ** 2)) -
            0.02 * Math.exp(-((u / 0.12) ** 2)) * (1 - v),
          fold = 0.012 * Math.sin(u * 7 + v * 5) * Math.sin(v * 11 + u * 2) + 0.008 * Math.sin(v * 23 - u * 6);
        P.setXYZ(
          i,
          P.getX(i) * (1 - 0.06 * v),
          P.getY(i) + 0.69,
          -0.118 + (body + 0.118 + fold) * side * (0.25 + 0.75 * ease(Math.min(1, v / 0.11))) * (v > 0.86 ? 1 - 0.34 * ease((v - 0.86) / 0.14) : 1),
        );
        U.setXY(i, (u + 1) * 0.5, v * 0.94);
      }
      g.computeVertexNormals();
      this.quilt = twoFaced(g);
    }
    {
      const g = new THREE.SphereGeometry(1, 18, 12),
        P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const f = (t: number, k: number) => Math.sign(t) * Math.abs(t) ** k;
        P.setXYZ(i, f(P.getX(i), 0.6) * 0.27, f(P.getY(i), 0.6) * 0.17, P.getZ(i) * 0.055);
      }
      g.computeVertexNormals();
      this.pillow = g;
    }
    const m0 = quilt();
    this.covers = [
      m0,
      ...[0x7fa0c8, 0xd8c890].map((c) => {
        const m = m0.clone();
        m.color.set(c);
        return m;
      }),
      new THREE.MeshStandardMaterial({ color: 0xcfc4ae, roughness: 1, map: white() }),
    ];
    g.world.roomSound = this.room;
  }
  kit() {
    return [this.glass.clone(), this.tool.clone()];
  }
  /** Who belongs where: the same people in the same rooms in every game. */
  private make() {
    this.made = true;
    const by = new Map<string, Seat[]>();
    for (const s of this.g.world.seats ?? []) {
      let l = by.get(s[0]);
      if (!l) by.set(s[0], (l = []));
      l.push(s);
    }
    for (const [name, l] of by) {
      if (EMPTY.test(name)) {
        const s = l.find((v) => v[1] === 'living');
        if (s) this.chairs.set(name, s);
        continue;
      }
      const G: Group = { name, x: 0, z: 0, see: /^(walk|back)/.test(name) ? 24 : 62, list: [] };
      for (const s of l) {
        G.x += s[2] / l.length;
        G.z += s[4] / l.length;
      }
      const worn = new Set<string>(),
        dress = (model: string, k: number) => {
          let n = Math.floor(hash(name, k + 40) * 5);
          for (let i = 0; i < 4 && worn.has(model + n); i++) n = (n + 1) % 5;
          worn.add(model + n);
          return '#' + n;
        };
      /* nobody meets his double in one room */ const put = (s: Seat | undefined, model: Place['model'], way: Way, here: Place['here'], k: number) => {
        if (s) G.list.push({ s, model, look: dress(model, k), way, here, soul: null, wait: 0, held: false, off: null });
      };
      if (name.startsWith('walk')) {
        // seats a metre apart, nearest to each other first, so that a family sits together
        const free = l.filter((s) => s[1] === 'living'),
          take: Seat[] = [];
        for (const s of free) if (!take.some((q) => Math.hypot(q[2] - s[2], q[4] - s[4]) < 0.85)) take.push(s);
        const o = Math.floor(hash(name, 1) * take.length),
          at = (i: number) => (i < take.length - 1 ? take[(i + o) % take.length] : undefined),
          cook = l.find((s) => s[1] === 'cook');
        if (take.length > 1) this.chairs.set(name, take[(take.length - 1 + o) % take.length]);
        const r = (k: number) => hash(name, k),
          cooks = (h: number) => inn(h, 10.6, 12) || inn(h, 16.6, 18.1);
        const W = (['woman_a', 'woman_b'] as NpcModel[])[Math.floor(r(2) * 2)];
        put(at(0), W, 'tea', (h) => inn(h, 6, 21.6) && !(cook && cooks(h)), 2);
        put(cook, W, 'cook', cooks, 2);
        if (r(3) < 0.7) put(at(1), 'elder_man', 'tea', (h) => inn(h, 6.3, 21.3), 3);
        if (r(4) < 0.75) put(at(2), 'boy', 'tea', (h) => inn(h, 12.4, 14) || inn(h, 17.2, 20.8), 4);
        put(at(3), (['man_a', 'man_b', 'man_c'] as NpcModel[])[Math.floor(r(5) * 3)], 'tea', (h) => inn(h, 5.6, 7) || inn(h, 18.2, 22), 5);
        if (r(6) < 0.6) put(at(4), 'girl', 'tea', (h) => inn(h, 12.4, 15) || inn(h, 16.5, 20.6), 6);
        // at night everybody has a mattress, the parents by the stove, the children further along
        const beds = l.filter((s) => s[1] === 'bed'),
          who: Place['model'][] = [];
        for (const p of G.list) if (p.way === 'tea') who.push(p.model);
        const n0 = G.list.length;
        who.slice(0, beds.length).forEach((m, i) => {
          put(beds[i], m, 'sleep', m === 'boy' || m === 'girl' ? (h) => h >= 21 || h < 6.3 : (h) => h >= 22 || h < 5.4, i);
          const at = G.list[n0 + i];
          at.look = G.list.filter((p) => p.way === 'tea')[i].look;
        });
      } else {
        // guests of the tea house share a cloth: one cloth fills up before the next begins, so that they sit in groups
        const cloths: Seat[][] = [],
          due = new Map<Seat, number>();
        for (const s of l)
          if (s[1] === 'guest') {
            const c = cloths[cloths.length - 1];
            if (c && Math.hypot(c[0][2] - s[2], c[0][4] - s[4]) < 2.8) c.push(s);
            else cloths.push([s]);
          }
        cloths
          .map((c, i) => ({ c, o: hash(name, i + 70) }))
          .sort((a, b) => a.o - b.o)
          .forEach(({ c }, n) => c.forEach((s, j) => due.set(s, (n + (j + 0.5) / c.length) / cloths.length)));
        l.forEach((s, i) => {
          if (name.startsWith('back_')) {
            // behind a shop: at work until the shops close, a rest at noon
            const work = (h: number) => inn(h, 8, 12.1 + (i % 3) * 0.2) || inn(h, 13.2, 17.2);
            if (s[1] === 'weave') put(s, i % 2 ? 'woman_b' : 'woman_a', 'weave', work, i);
            else if (s[1] === 'sew') put(s, i ? 'elder_man' : 'man_a', 'sew', work, i);
            else if (s[1] === 'tin') put(s, 'man_c', 'tin', work, i);
            else
              put(
                s,
                (['man_a', 'man_b', 'man_c', 'elder_man'] as NpcModel[])[Math.floor(hash(name, i + 3) * 4)],
                'tea',
                (h) => inn(h, 12, 13.6) || (!i && inn(h, 15, 16.4)),
                i,
              );
            return;
          }
          if (s[1] === 'bed') {
            put(s, (['man_a', 'man_c', 'elder_man'] as NpcModel[])[i % 3], 'sleep', (h) => hash(name, i + 90) < 0.75 && (h >= 22.3 || h < 5.6), i);
            return;
          }
          if (s[1] === 'guest' && i === 2) {
            this.chairs.set(name, s);
            return;
          }
          const k = due.get(s) ?? hash(name, i * 7 + 3),
            M = (['man_a', 'man_b', 'man_c', 'elder_man', 'man_a', 'man_c', 'elder_man'] as NpcModel[])[Math.floor(hash(name, i * 5 + 1) * 7)];
          if (s[1] === 'guest' || s[1] === 'bench') put(s, M, 'tea', (h) => k < curve(TEA, h) * (s[1] === 'bench' ? 0.6 : 0.85), i);
          else if (s[1] === 'teaman') put(s, 'man_b', 'stand', (h) => inn(h, 5.3, 22), i);
          else if (s[1] === 'knead') put(s, 'man_a', 'knead', (h) => inn(h, 4.5, 11.5) || inn(h, 13, 17.5), i);
          else if (s[1] === 'keeper') put(s, 'man_c', 'stand', (h) => inn(h, 7.2, 19.3), i);
          else if (s[1] === 'tin') put(s, 'elder_man', 'tin', (h) => inn(h, 8, 12) || inn(h, 13, 17.4), i);
          else if (s[1] === 'host') put(s, 'man_b', 'stand', (h) => inn(h, 6, 22.5), i);
          else if (s[1] === 'sleeper') put(s, M, 'tea', (h) => k < 0.75 && (inn(h, 6, 8.2) || inn(h, 18.4 + k, 22)), i);
        });
      }
      G.list.sort((a, b) => +(a.way === 'tea') - +(b.way === 'tea'));
      /* who works here is there before the guests */ this.groups.push(G);
    }
  }
  /** The cushion that is kept free for the player. */ private chairs = new Map<string, Seat>();
  chair(group: string) {
    if (!this.made && this.g.world.seats) this.make();
    return this.chairs.get(group);
  }
  /** Is somebody grown up in this room now? */
  home(group: string) {
    return this.groups.some((G) => G.name === group && G.list.some((p) => p.soul && p.way !== 'sleep' && p.model !== 'boy' && p.model !== 'girl'));
  }
  /** Do people sleep in this room now? */
  abed(group: string) {
    return this.groups.some((G) => G.name === group && G.list.some((p) => p.soul && p.way === 'sleep'));
  }
  clear() {
    for (const G of this.groups)
      for (const p of G.list)
        if (p.soul) {
          this.amb.drop(p.soul);
          p.soul = null;
        }
  }
  /** How many of the people around are in rooms: the street does not get fewer because of them. */
  get n() {
    let n = 0;
    for (const G of this.groups) for (const p of G.list) if (p.soul) n++;
    return n;
  }
  /** Somebody else sits or stands here already: a figure of an activity, or the player. */
  private taken(s: Seat) {
    for (const q of this.g.npcs.list) if (q.position && Math.abs(q.position.x - s[2]) < 0.75 && Math.abs(q.position.z - s[4]) < 0.75) return true;
    const P = this.g.player.position;
    return Math.hypot(P.x - s[2], P.z - s[4]) < 0.9;
  }
  update(dt: number) {
    const g = this.g,
      P = g.player.position;
    if ((this.rt -= dt) <= 0) {
      this.rt = 0.15;
      this.where(P);
    }
    if (!this.amb.day.on) return;
    if (!this.made) {
      if (!g.world.seats) return;
      this.make();
    }
    this.word -= dt;
    this.fill -= dt;
    if (Math.hypot(P.x - this.lx, P.z - this.lz) > 25) this.fill = 2;
    this.lx = P.x;
    this.lz = P.z;
    if ((this.t -= dt) > 0) return;
    this.t = this.fill > 0 ? 0.05 : 0.2;
    const h = g.sky.time,
      by = Math.abs(h - this.hour);
    if (this.hour >= 0 && Math.min(by, 24 - by) > 0.4) {
      this.clear();
      this.fill = 2;
    }
    this.hour = h;
    let born = 0;
    for (const G of this.groups) {
      const d = Math.hypot(G.x - P.x, G.z - P.z);
      for (const p of G.list) {
        const s = p.soul;
        if (s && (s.p.gone || !this.amb.souls.includes(s))) {
          p.soul = null;
          p.wait = 20;
          continue;
        }
        if (s) {
          if (d > G.see + 14 || (!p.here(h) && this.amb.unseen(p.s[2], p.s[3], p.s[4]))) {
            this.amb.drop(s);
            p.soul = null;
          }
          continue;
        }
        if (d > G.see || born || !p.here(h) || p.held || (p.wait -= 0.2) > 0 || g.player.state === 'dead') continue;
        if (d < 40 && this.fill <= 0 && !this.amb.unseen(p.s[2], p.s[3], p.s[4])) continue;
        if (this.taken(p.s)) {
          p.wait = 3;
          continue;
        }
        this.put(p);
        born++;
      }
    }
  }
  private put(p: Place) {
    if (p.way === 'sleep') {
      this.lay(p);
      return;
    }
    const [, , x, , z, yaw] = p.s;
    this.take(p, this.amb.add('inside', p.model, x, z, yaw, { hx: x, hz: z }, p.model === 'girl' ? '' : p.look));
  }
  /** An empty place in this room that is due at this hour, kept for somebody who comes in from the street. */
  free(group: string): Place | null {
    if (!this.made && this.g.world.seats) this.make();
    const h = this.g.sky.time,
      p = this.groups.find((G) => G.name === group)?.list.find((v) => !v.soul && !v.held && v.way !== 'sleep' && v.here(h) && !this.taken(v.s));
    if (p) p.held = true;
    return p ?? null;
  }
  /** All places of a room. */
  places(group: string): Place[] {
    return this.groups.find((G) => G.name === group)?.list ?? [];
  }
  /** Nobody comes after all. */
  release(p: Place) {
    p.held = false;
  }
  /** He gets up: his work and his glass are gone and he stands where he sat. The place stays empty for a while. */
  leave(p: Place): Soul | null {
    const s = p.soul;
    if (!s) return null;
    p.soul = null;
    p.held = false;
    p.wait = 60;
    p.off?.();
    p.off = null;
    s.p.act = null;
    void s.p.play(null);
    return s;
  }
  /** Somebody who stands at this place sits down or starts to work. */
  take(p: Place, s: Soul) {
    const [, kind, x, y, z, yaw] = p.s,
      q = s.p;
    p.soul = s;
    p.held = false;
    s.job = 'inside';
    q.socks(kind === 'guest' || kind === 'sleeper' || p.s[0].startsWith('walk'));
    q.yaw = yaw;
    q.position.x = x;
    q.position.z = z;
    q.position.y = q.floor = y;
    q.root.position.y = y;
    const low = kind === 'bench' ? 0.45 : p.way === 'weave' ? 0.42 : p.way === 'sew' ? 0.45 : 0;
    void q.play(p.way === 'tea' || low ? (low > 0 ? 'sit_chair' : 'sit_ground') : p.way === 'cook' ? 'squat' : p.way === 'tin' ? 'sit_ground' : 'idle', {
      loop: true,
      from: Math.random() * 3,
    });
    if (low) {
      q.position.y = q.floor = y - low;
    }
    const near = () => q.camD < 26,
      H = new Hands();
    H.upright = p.way === 'tea' || p.way === 'tin' || p.way === 'weave';
    let t = Math.random() * 9,
      o: THREE.Mesh | null = null;
    const hold = (m: THREE.Mesh) => {
      if (!o) {
        o = m.clone();
        q.root.add(o);
      }
      return o;
    };
    p.off = () => o?.removeFromParent();
    const talk = () => {
      const l = this.amb.souls.filter((v) => v.job === 'inside' && !v.p.rig?.asleep && v.p.position.distanceToSquared(q.position) < 7);
      if (l.length < 2 || q.camD > 16) return;
      const now = this.g.time,
        who = l[Math.floor(now / 4.3) % l.length];
      if (who === s) {
        if (now % 4.3 > 0.5 && now % 4.3 < 3.6 && Math.floor(now / 4.3) % 3) q.talkT = Math.max(q.talkT, now + 0.1);
        q.look = l[(l.indexOf(s) + 1) % l.length].p.position;
      } else q.look = who.p.position;
    };
    if (p.way === 'tea') {
      const sips = p.model !== 'boy' && p.model !== 'girl' && kind !== 'bench';
      q.act = (r, d) => {
        t += d;
        if (!near()) return;
        const h = this.g.sky.time;
        if (kind !== 'bench' && (inn(h, 12.2, 13.1) || inn(h, 18.6, 19.5)) && t % 19 < 13) {
          if (o) o.visible = false;
          bite(r, H, t, null, true);
        } else if (sips) sip(r, H, t, hold(this.glass));
        H.apply(r, d);
        if (Math.random() < d * 3) talk();
      };
    } else if (p.way === 'cook')
      q.act = (r, d) => {
        t += d;
        if (!near()) return;
        const a = t * 2.6,
          e = r.local('Pelvis', _v),
          y0 = 0.52;
        H.body(1, V(-0.08 + 0.06 * Math.cos(a), y0, e.z + 0.52 + 0.05 * Math.sin(a)), { f: V(0.2, -0.75, 0.6), n: V(0.6, -0.2, 0.3), grip: 0.8 });
        H.body(0, V(0.2, y0 - 0.02, e.z + 0.44), { f: V(-0.1, -0.3, 1), n: V(0, -1, 0), grip: 0.4 });
        H.apply(r, d);
      };
    else if (p.way === 'knead')
      q.act = (r, d) => {
        t += d;
        if (!near()) return;
        const u = Math.sin(t * 3.1),
          k = t % 26 > 20 ? 0 : 1,
          y0 = 1.0 + 0.03 * Math.max(0, u) * k;
        H.bend(0.24 + 0.1 * u * k);
        for (const i of [0, 1])
          H.body(i, V((i ? -1 : 1) * 0.09, y0, 0.44 + 0.07 * u * k), { f: V((i ? 1 : -1) * 0.25, -0.3, 1), n: V(0, -1, 0.15), grip: 0.35 });
        H.look = -0.45;
        H.apply(r, d);
      };
    else if (p.way === 'weave') {
      // knots along the edge of the carpet, a pull down with the knife hand after each, now and then a few blows with the comb
      const off = Math.random() * 0.3;
      q.act = (r, d) => {
        t += d;
        if (!near()) return;
        const comb = t % 23 > 19,
          k = (t % 1.7) / 1.7,
          x = 0.26 * Math.sin(t * 0.23 + off * 9),
          pull = ease(Math.max(0, (k - 0.55) / 0.45)) * (k < 0.98 ? 1 : 0),
          y = 1.0,
          z = 0.56;
        if (comb) H.body(1, V(x - 0.05, y + 0.1 * Math.max(0, Math.sin(t * 11)), z - 0.02), { f: V(0.1, 0.15, 1), n: V(0.9, 0, 0), grip: 0.9, quick: 30 });
        else
          H.body(1, V(x - 0.045 - 0.02 * pull, y + 0.05 - 0.17 * pull, z - 0.09 * pull), {
            f: V(0.25, 0.35 - 0.6 * pull, 1),
            n: V(0.75, -0.2, 0.2),
            grip: 0.75,
          });
        H.body(0, V(x + 0.055, y + 0.05 + 0.015 * Math.sin(k * 12), z), { f: V(-0.25, 0.35, 1), n: V(-0.75, -0.2, 0.2), grip: 0.7 });
        H.look = -0.2;
        H.apply(r, d);
        if (Math.random() < d * 2) talk();
      };
    } else if (p.way === 'sew')
      q.act = (r, d) => {
        // the right hand turns the wheel, the left one guides the cloth
        t += d;
        if (!near()) return;
        const run = t % 13 < 9,
          a = -t * (run ? 9 : 0),
          c = Math.cos(a),
          s0 = Math.sin(a);
        H.bend(0.2);
        if (run) H.body(1, V(-0.285, 0.97 + 0.055 * s0, 0.555 + 0.055 * c), { f: V(0.3, -0.1, 1), n: V(0.4, -0.8, 0), grip: 0.85, quick: 26 });
        else H.body(1, V(-0.05, 0.85, 0.5), { f: V(0.35, -0.2, 1), n: V(0, -1, 0.1), grip: 0.3 });
        H.body(0, V(0.17, 0.85, 0.5 + 0.03 * Math.sin(t * 1.3)), { f: V(-0.3, -0.2, 1), n: V(0, -1, 0.1), grip: 0.25 });
        H.look = -0.5;
        H.apply(r, d);
      };
    else if (p.way === 'tin')
      q.act = (r, d) => {
        t += d;
        if (!near()) return;
        const e = r.local('Pelvis', _v),
          rest = t % 15 > 9,
          u = rest ? 0.25 : Math.max(0, Math.sin(t * 7)) ** 0.7,
          a = V(-0.06, e.y + 0.36 + 0.24 * u, e.z + 0.36 - 0.05 * u);
        H.bend(0.16);
        H.body(1, a, { f: V(0.15, 0.1 + 0.5 * u, 1), n: V(1, 0, 0), grip: 0.95, quick: 34 });
        H.body(0, V(0.17, e.y + 0.33, e.z + 0.54), { f: V(-0.5, -0.2, 0.8), n: V(0, -1, 0), grip: 0.6 });
        r.palms[0].elbow = LEFT;
        r.palms[1].elbow = RIGHT;
        H.look = -0.45;
        H.apply(r, d);
        const m = hold(this.tool);
        m.position.set(a.x + 0.01, a.y + 0.06, a.z + 0.06);
        m.rotation.set(1.25 - 0.9 * u, 0, 0);
      };
    else q.act = null;
    this.g.engine.adopt(q.root);
  }
  /** Somebody asleep on his back or half turned, a quilt over him up to the chest. The seat is the middle of the mattress and yaw the way from head to feet. */
  private lay(p: Place) {
    const [, , x, y, z, yaw] = p.s,
      k = hash(p.s[0], Math.round(x * 7 + z * 3)),
      flip = k > 0.5 ? Math.PI : 0,
      a = yaw + flip,
      small = p.model === 'boy' || p.model === 'girl',
      long = small ? 0.62 : 0.8,
      X = x + Math.sin(a) * long,
      Z = z + Math.cos(a) * long,
      s = this.amb.add('inside', p.model, X, Z, a, { hx: X, hz: Z }, p.model === 'girl' ? '' : p.look),
      q = s.p;
    p.soul = s;
    q.position.y = q.floor = y + 0.13;
    q.socks(true);
    q.root.position.y = y + 0.13;
    q.root.rotation.order = 'YXZ';
    q.root.rotation.x = -Math.PI / 2;
    q.sat = true;
    void q.play('idle', { loop: true, from: k * 3 });
    q.sat = true;
    const H = new Hands();
    H.upright = true;
    let t = k * 9,
      o: THREE.Mesh | null = null;
    const turn = (k - 0.5) * 1.1,
      skirt = p.model === 'girl' || p.model.startsWith('woman'),
      high = skirt ? 1.45 : 1.18,
      wide = skirt ? 1.3 : 1.14;
    /* room for the clothes under it */ q.act = (r, d) => {
      t += d;
      q.sat = true;
      r.asleep = true;
      r.lookYaw = turn;
      r.lookPitch = -0.12;
      r.eyeYaw = r.eyePitch = 0;
      r.talk = r.smile = 0;
      if (!o) {
        const e = r.local('Head', _v),
          m = this.covers[Math.floor(k * 97) % 3];
        o = new THREE.Mesh(this.quilt, m);
        o.scale.set(wide, (e.y - 0.2) / 1.35, 1);
        o.receiveShadow = o.castShadow = true;
        const w = new THREE.Mesh(this.pillow, this.covers[3]);
        w.position.set(e.x, e.y + 0.05, -0.1);
        w.receiveShadow = true;
        q.root.add(o, w);
        this.g.engine.adopt(q.root);
      }
      /* slow breath */ o.scale.z = high * (1 + 0.03 * Math.sin(t * 1.5));
      o.position.z = 0.118 * (o.scale.z - 1);
      if (q.camD < 26) {
        const e = r.local('Pelvis', _v),
          y1 = e.y - 0.02,
          z1 = e.z;
        for (const i of [0, 1]) H.body(i, V((i ? -1 : 1) * 0.21, y1, z1), { f: V(0, -1, 0), n: V(i ? 1 : -1, 0, 0), grip: 0.3 });
        H.apply(r, d);
      } /* arms along the body, under the quilt */
    };
    this.g.engine.adopt(q.root);
  }
  /** Which room he is in, and what it is like in there. */
  private where(P: THREE.Vector3) {
    const R = this.room,
      w = this.g.world,
      h = this.g.sky.time;
    let b: Hall | null = null,
      m: Hall | null = null,
      md = 900;
    for (const H of w.halls ?? []) {
      const dx = P.x - H.x,
        dz = P.z - H.z,
        d2 = dx * dx + dz * dz;
      if (d2 < md && Math.abs(P.y - H.y) < 6) {
        md = d2;
        m = H;
      }
      if (Math.abs(dx) > 14 || Math.abs(dz) > 14 || P.y < H.y - 0.6 || P.y > H.y + H.h) continue;
      if (Math.abs(dx * H.ax + dz * H.az) < H.w / 2 + 0.2 && Math.abs(-dx * H.az + dz * H.ax) < H.d / 2 + 0.2) {
        b = H;
        break;
      }
    }
    {
      const U = this.g.engine.uniforms;
      if (b) m = b;
      if (m) {
        U.gRoomA.value.set(m.x, m.y, m.z, m.kind === 'home' ? 0.06 : 0.2);
        U.gRoomB.value.set(m.ax, m.az, m.w / 2 + 0.1, m.d / 2 + 0.1);
      }
    }
    const was = this.hall;
    this.hall = b;
    if (b) {
      const open = b.leaf ? (w.leaves?.far(b.door[0], b.door[2]) ?? 1) : 1;
      R.kind = b.kind;
      R.w = b.w;
      R.d = b.d;
      R.h = b.h;
      R.soft = b.kind === 'home' ? 0.8 : b.kind === 'teahouse' ? 0.6 : b.kind === 'bakery' ? 0.2 : 0.3;
      R.door = open;
      R.dx = b.door[0];
      R.dy = b.door[1];
      R.dz = b.door[2];
      const on =
        b.fire && (b.kind === 'teahouse' ? inn(h, 5, 22) : b.kind === 'bakery' ? inn(h, 4, 18.5) : this.g.sky.look.cold > 0.25 && !EMPTY.test(b.group));
      if (on) {
        this.fire[0] = b.fire![0];
        this.fire[1] = b.fire![1];
        this.fire[2] = b.fire![2];
      }
      R.fire = on ? this.fire : null;
      let n = 0;
      for (const q of this.g.npcs.list)
        if (q.position && Math.abs(q.position.y - b.y) < 2 && Math.hypot(q.position.x - b.x, q.position.z - b.z) < Math.max(b.w, b.d) / 2 + 0.5) n++;
      R.people = n;
      if (was?.group !== b.group) this.welcome(b);
      return;
    }
    for (const u of (w as unknown as { shops?: ShopAt[] }).shops ?? []) {
      const dx = P.x - u.x,
        dz = P.z - u.z;
      if (Math.abs(dx) > 7 || Math.abs(dz) > 7 || u.lite) continue;
      const a = dx * u.ax + dz * u.az,
        c = dz * u.ax - dx * u.az;
      if (a < 0 || a > u.w || c > -0.1 || c < -u.d) continue;
      R.kind = 'shop';
      R.w = u.w - 0.4;
      R.d = Math.min(u.d - 0.4, 4);
      R.h = 2.7;
      R.soft = /cloth|carpet|tailor|handicraft/.test(u.trade) ? 0.85 : /flour|driedfruit|shoes|books/.test(u.trade) ? 0.55 : 0.3;
      R.door = 1;
      R.dx = u.x + (u.ax * u.w) / 2;
      R.dy = u.fy + 1.2;
      R.dz = u.z + (u.az * u.w) / 2;
      R.fire = null;
      R.people = 1;
      return;
    }
    R.kind = '';
    R.fire = null;
    R.people = 0;
  }
  /** Whoever comes in is asked to sit down. */
  private welcome(b: Hall) {
    if (this.word > 0 || !this.amb.day.on || this.g.ui.blocking) return;
    let who: Person | null = null;
    for (const G of this.groups)
      if (G.name === b.group) for (const p of G.list) if (p.soul && p.way !== 'sleep' && (!who || /elder|^man/.test(p.model))) who = p.soul.p;
    if (!who) return;
    this.word = 50;
    const p = who;
    p.look = this.g.player.position;
    p.smile(4);
    const home = b.kind === 'home' && b.group !== 'guest',
      l: Pair[] = home
        ? [
            ['Come in, come in. Sit by the stove.', 'بیا داخل، بیا. پهلوی بخاری بشین.'],
            ['You are our guest. The tea is hot.', 'مهمان ما استی. چای گرم است.'],
            ['Peace be upon you. Sit down and eat something.', 'سلام علیکم. بشین، چیزی بخور.'],
          ]
        : b.kind === 'teahouse'
          ? [
              ['Welcome. Sit wherever there is room.', 'خوش آمدی. هر جای خالی که بود، بشین.'],
              ['Come in, brother. The tea is ready.', 'بیا داخل، برادر. چای تیار است.'],
            ]
          : [['Welcome. Come in.', 'خوش آمدی. بفرمایین داخل.']];
    const n = this.amb.day.name(p);
    p.said = n;
    void this.g.ui.say(n, l[Math.floor(Math.random() * l.length)], undefined, 3);
    void ease;
  }
}
const LEFT = new THREE.Vector3(0.3, -0.9, -0.35),
  RIGHT = new THREE.Vector3(-0.3, -0.9, -0.3);
/** A glass of tea held before the chest, and now and then a sip. */
function sip(r: import('./rig').Rig, h: Hands, t: number, o: THREE.Mesh) {
  const T = 11,
    u = t % T,
    k = ease(u < 1.1 ? u / 1.1 : u < 2.3 ? 1 : 1 - (u - 2.3) / 1.1),
    hip = r.local('Pelvis', _w),
    e = r.local('Head', _v),
    /* at rest the glass keeps its place over the knee, whatever the head does */ a = V(-0.17, hip.y + 0.27, hip.z + 0.3).lerp(
      V(-0.025, e.y - 0.035, e.z + 0.17),
      k,
    );
  h.body(1, a, { f: V(0.75, 0.1, 0.65 - 0.4 * k), n: V(0.45, 0.05, -0.85), grip: 0.62 });
  h.body(0, V(0.2, hip.y + 0.17, hip.z + 0.28), { f: V(-0.35, -0.2, 0.9), n: V(0, -1, -0.1), grip: 0.4 });
  /* elbows hang at his sides */ r.palms[0].elbow = LEFT;
  r.palms[1].elbow = RIGHT;
  o.visible = true;
  r.palm(1, o.position);
  o.position.x += 0.025;
  o.position.y -= 0.02;
  o.position.z += 0.035;
  o.rotation.set(-0.75 * k, 0, 0);
}
