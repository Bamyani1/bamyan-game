import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../core/types';
import type { Ambient, Soul } from './ambient';
import type { Folk } from './folk';
import type { Front } from '../world/town/fronts';
import { piled } from '../world/town/rooms/plan';
import { press } from '../world/tracks';
import { Hands, V, ease } from '../game/life/hands';
/** What rain and snow do to the bazaar: people wait under the awnings, and keepers push the snow away before their shops. */
const R = Math.random,
  /** lines before a shop that are cleared, metres from its wall */ ROWS = [1.25, 2.15, 3.05],
  WIDE = 0.98,
  GRIP = new THREE.Vector3(0, 0.86, 0.34);
interface Spot {
  x: number;
  z: number;
  yaw: number;
}
/** A wooden snow shovel as they are made in the bazaar: a broad board with a strip of tin, two ribs and a long handle. Built in the pose of pushing, the hands at the origin. */
function shovel() {
  const top = V(0, 1.12, 0.16),
    low = V(0, 0.2, 1.0),
    dir = low.clone().sub(top),
    len = dir.length(),
    out: THREE.BufferGeometry[] = [],
    put = (g: THREE.BufferGeometry, c: number) => {
      const q = g.toNonIndexed(),
        n = q.attributes.position.count,
        k = new Float32Array(n * 3),
        a = new THREE.Color(c);
      for (let i = 0; i < n; i++) a.toArray(k, i * 3);
      q.setAttribute('color', new THREE.BufferAttribute(k, 3));
      q.deleteAttribute('uv');
      out.push(q);
    };
  const along = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()),
    mid = top.clone().add(low).multiplyScalar(0.5);
  put(new THREE.CylinderGeometry(0.018, 0.016, len, 9).applyQuaternion(along).translate(mid.x, mid.y, mid.z), 0x8a6a44);
  const board = (g: THREE.BufferGeometry, c: number) => put(g.rotateX(-0.42).translate(0, 0.195, 1.1), c);
  board(new THREE.BoxGeometry(0.62, 0.38, 0.014), 0xa98556);
  board(new THREE.BoxGeometry(0.63, 0.045, 0.018).translate(0, -0.18, 0), 0x8f9698);
  for (const x of [-0.2, 0.2]) board(new THREE.BoxGeometry(0.035, 0.34, 0.018).translate(x, 0, -0.014), 0x7a5c3a);
  board(new THREE.BoxGeometry(0.075, 0.2, 0.03).translate(0, 0.04, -0.018), 0x7a5c3a);
  return mergeGeometries(out)!.translate(-GRIP.x, -GRIP.y, -GRIP.z);
}
export class Shelter {
  /** fronts whose keeper has pushed the snow away, and whether the ground here shows it */ private clear = new Map<Front, { shown: boolean; t: number }>();
  private geo: THREE.BufferGeometry;
  private mat: THREE.MeshStandardMaterial;
  private day = -1;
  constructor(
    private g: Game,
    private amb: Ambient,
    private folk: Folk,
  ) {
    this.geo = shovel();
    this.mat = new THREE.MeshStandardMaterial({ name: 'shovel', vertexColors: true, roughness: 0.8 });
  }
  kit() {
    return [new THREE.Mesh(this.geo, this.mat)];
  }
  reset() {
    this.clear.clear();
    this.day = -1;
    for (const s of this.amb.souls) s.dry = undefined;
  }
  /** How much people want a roof, 0..1. */
  private get wet() {
    const s = this.g.sky;
    return Math.max(s.rain, s.snow * 0.55);
  }

  // ---- under the awnings ----
  /** A free place under the nearest awning. */
  private spot(x: number, z: number, r: number, see?: (x: number, z: number) => boolean): Spot | null {
    const F = this.folk.fronts,
      A = this.amb;
    if (!F) return null;
    const near = F.list
      .filter((f) => f.u.roof && Math.hypot(f.u.x - x, f.u.z - z) < r)
      .sort((p, q) => Math.hypot(p.u.x - x, p.u.z - z) - Math.hypot(q.u.x - x, q.u.z - z))
      .slice(0, 5);
    for (const f of near)
      for (let a = 0.55 + R() * 0.3; a < f.u.w - 0.4; a += 0.8) {
        if (f.way !== null && Math.abs(a - f.way) < 0.45) continue;
        /* the way in stays free */ if (piled(f.u, a)) continue;
        const [X, Z] = F.at(f.u, a, Math.min(1.5, f.u.roof - 0.25));
        if (
          A.solid(X, Z) ||
          A.parked(X, Z, 0.25) ||
          A.kept(X, Z) ||
          A.nav.inBuilding(X, Z, 0.25) ||
          A.souls.some((s) => Math.hypot(s.p.position.x - X, s.p.position.z - Z) < 0.65 || (s.dry && Math.hypot(s.dry.x - X, s.dry.z - Z) < 0.65)) ||
          (see && !see(X, Z))
        )
          continue;
        return { x: X, z: Z, yaw: f.yaw + (R() - 0.5) * 0.5 };
      }
    return null;
  }
  /** He stands dry and looks out. */
  private stay(s: Soul, q: Spot) {
    s.dry = q;
    s.job = 'stand';
    s.st = 0;
    s.p.stays = true;
    s.hx = q.x;
    s.hz = q.z;
    s.t = 50 + R() * 90;
  }
  /** Somebody who is there already when the player comes. */
  born(x: number, z: number, see: (x: number, z: number) => boolean) {
    if (this.wet < 0.3 || R() > 0.45) return false;
    const q = this.spot(x, z, 16, see);
    if (!q) return false;
    const s = this.amb.add(
      'stand',
      this.amb.model(R() < 0.3 && !this.amb.day.late() ? ['woman_a', 'woman_b', 'woman_c'] : ['man_a', 'man_b', 'man_c', 'elder_man']),
      q.x,
      q.z,
      q.yaw,
    );
    this.stay(s, q);
    return true;
  }
  private rainy() {
    const wet = this.wet,
      A = this.amb,
      now = this.g.time;
    let n = 0;
    for (const s of A.souls) if (s.dry) n++;
    for (const s of [...A.souls]) {
      if (!s.dry) continue;
      if (s.job !== 'stand') {
        if (!s.dest && !s.steps) s.dry = undefined;
        else if (wet < 0.12) {
          /* over before he got there */ s.dest?.lost?.();
          s.dest = undefined;
          s.dry = undefined;
          if (s.steps) {
            s.steps = undefined;
            this.folk.stroll(s);
          }
        }
        continue;
      }
      const p = s.p;
      /* pushed aside by passers-by, or not quite there yet: back under the roof */ if (Math.hypot(s.dry.x - p.position.x, s.dry.z - p.position.z) > 0.35) {
        s.st = (s.st ?? 0) + 0.5;
        if (s.st > 6) {
          /* somebody else has it: he looks for another roof */ s.st = 0;
          s.dry = undefined;
          s.wait = now + 1;
          p.look = null;
          void p.play(null);
          this.folk.stroll(s);
          continue;
        }
        p.goBack(s.dry.x, s.dry.z);
      } else s.st = 0;
      if (wet < 0.12 || (s.t -= 0.5) < 0) {
        if (R() < 0.12) {
          s.dry = undefined;
          s.wait = now + 90;
          p.look = null;
          void p.play(null);
          this.folk.stroll(s);
        }
        continue;
      }
      if (R() < 0.05) {
        p.look = p.look ? null : p.position.clone().add(V(Math.sin(p.yaw) * 5 + R() * 2 - 1, 5.5, Math.cos(p.yaw) * 5 + R() * 2 - 1)); /* is it over? */
      }
    }
    if (wet < 0.3 || n > 14) return;
    let c = 0;
    for (const s of A.souls) {
      if (c > 1) break;
      if (
        s.job !== 'walk' ||
        s.dest ||
        s.steps ||
        s.goal ||
        s.b >= 0 ||
        s.dry ||
        s.rest > 0 ||
        (s.wait ?? 0) > now ||
        s.p.fleeing ||
        s.p.down ||
        s.p.camD > 70 ||
        R() > 0.3
      )
        continue;
      const q = this.spot(s.p.position.x, s.p.position.z, 20);
      s.wait = now + 25;
      if (!q) continue;
      c++;
      s.dry = q;
      const sp = s.sp;
      if (s.p.model !== 'elder_man') s.sp = Math.max(sp, 1.75);
      s.dest = {
        x: q.x,
        z: q.z,
        r: 14,
        go: () => {
          s.sp = sp;
          this.folk.plan(s, [this.folk.walk(s, q.x, q.z, 0.2), this.folk.turn(s, q.yaw), this.folk.run(() => this.stay(s, q))]);
        },
        lost: () => {
          s.sp = sp;
          s.dry = undefined;
        },
      };
    }
  }

  // ---- snow before the shops ----
  /** Is he the kind who has done it early? */
  private early(f: Front, h: number) {
    return h > 8 + ((f.u.s * 413) % 1) * 4;
  }
  /** Shows what is cleared before one shop: broad strips pressed into the snow. */
  private strips(f: Front) {
    const F = this.folk.fronts!;
    for (const c of ROWS) {
      const [ax, az] = F.at(f.u, 0.2, c),
        [bx, bz] = F.at(f.u, f.u.w - 0.2, c);
      press(ax, az, bx, bz, WIDE);
    }
  }
  private snowy(h: number, P: THREE.Vector3) {
    const F = this.folk.fronts,
      sky = this.g.sky;
    if (!F) return;
    if (sky.lie < 0.2) {
      this.clear.clear();
      return;
    }
    const day = this.folk.week.day;
    if (day !== this.day) {
      this.day = day;
      this.clear.clear();
    }
    for (const f of F.list) {
      const d = Math.hypot(f.u.x - P.x, f.u.z - P.z);
      if (d > 40) {
        const q = this.clear.get(f);
        if (q) q.shown = false;
        continue;
      }
      const open = F.open(f, h);
      if (open && !this.clear.has(f) && d > 12 && this.early(f, h) && f.way !== null) this.clear.set(f, { shown: false, t: 0 });
      const q = this.clear.get(f);
      if (q && d < 29 && (!q.shown || (q.t -= 0.5) < 0)) {
        q.shown = true;
        q.t = 14;
        this.strips(f);
      }
    }
    if (h < 6 || h > 15 || sky.snow > 0.45) return;
    let busy = 0;
    for (const s of this.amb.souls) if (s.sweeps) busy++;
    if (busy > 1) return;
    for (const s of this.amb.souls) {
      const f = this.folk.front(s);
      if (!f || s.job !== 'shop' || f.held || s.p.act || f.way === null || this.clear.has(f) || s.p.camD > 45 || R() > 0.12) continue;
      if (this.sweep(s, f)) return;
    }
  }
  /** Out with the shovel, along the front and back again, each time a little further out. */
  sweep(s: Soul, f: Front) {
    const F = this.folk.fronts!,
      A = this.amb,
      K = this.folk,
      p = s.p,
      w = f.u.w;
    const free = (a: number, c: number) => {
      const [x, z] = F.at(f.u, a, c);
      return !A.solid(x, z) && !A.parked(x, z, 0.35) && !A.nav.inBuilding(x, z, 0.3);
    };
    const rows = ROWS.slice(1).filter((c) => [0.3, w / 2, w - 0.3].every((a) => free(a, c)));
    if (!rows.length || !free(f.way!, 1.72)) return false;
    f.held = true;
    s.sweeps = true;
    void p.play(null);
    const o = new THREE.Mesh(this.geo, this.mat),
      h = new Hands();
    o.castShadow = true;
    let lift = 0,
      throwing = 0,
      step = 0;
    const steps = [
      K.run(() => {}),
      K.walk(s, ...F.at(f.u, f.way!, 1.5), 0.25),
      K.run(() => {
        p.root.add(o);
        o.position.copy(GRIP);
        p.act = (r, dt) => {
          const u = throwing > 0 ? 1 - (throwing -= dt) / 1.1 : 0,
            k = throwing > 0 ? ease(u < 0.4 ? u / 0.4 : 1 - (u - 0.4) / 0.6) : 0,
            go = Math.min(1, p.speed);
          lift += ((go > 0.2 || k > 0 ? 0 : 1) - lift) * Math.min(1, dt * 5);
          step += dt * p.speed * 4.4;
          o.position.set(-0.06, GRIP.y + 0.1 * k + 0.012 * Math.sin(step), GRIP.z + 0.06 * k + 0.03 * go * Math.sin(step));
          o.rotation.set(-0.5 * k, -0.85 * k, 0.5 * k);
          o.updateMatrix();
          const at = (t: number) => V(0, 1.12 - t * 0.92 - GRIP.y, 0.16 + t * 0.84 - GRIP.z).applyMatrix4(o.matrix);
          h.body(1, at(0.05), { f: V(0.75, -0.2, 0.6), n: V(0.2, -1, 0.1), grip: 0.85 });
          h.body(0, at(0.36), { f: V(-0.75, -0.1, 0.6), n: V(-0.1, 0.8, -0.5), grip: 0.85 });
          h.bend(0.14 + 0.08 * go + 0.1 * k);
          h.apply(r, dt);
        };
      }),
    ];
    let flip = R() < 0.5;
    for (const c of rows) {
      const a = flip ? w - 0.25 : 0.25,
        b = w - a;
      flip = !flip;
      const [ax, az] = F.at(f.u, a, c),
        [bx, bz] = F.at(f.u, b, c);
      let lx = 1e9,
        lz = 0;
      steps.push(
        K.walk(s, ax, az, 0.25),
        K.turn(s, Math.atan2(bx - ax, bz - az)),
        (_d, t) => {
          const q = p.position,
            X = q.x + Math.sin(p.yaw) * 1.1,
            Z = q.z + Math.cos(p.yaw) * 1.1;
          if (lx > 1e8) {
            lx = X;
            lz = Z;
          }
          p.tx = bx;
          p.tz = bz;
          p.ts = 0.75;
          if (Math.hypot(X - lx, Z - lz) > 0.22) {
            press(lx, lz, X, Z, WIDE);
            if (R() < 0.3) this.g.audio.play('cloth', { pos: q, vol: 0.25 });
            lx = X;
            lz = Z;
          }
          return Math.hypot(bx - q.x, bz - q.z) < 0.95 || t > 14;
        },
        K.run(() => {
          p.ts = 0;
          throwing = 1.1;
        }),
        K.wait(1.25),
      );
    }
    const [px, pz] = K.post(f);
    steps.push(
      K.run(() => {
        this.clear.set(f, { shown: true, t: 14 });
        this.strips(f);
      }),
      K.walk(s, ...F.at(f.u, f.way!, 1.5), 0.25),
      K.run(() => {
        p.act = null;
        o.removeFromParent();
      }),
      K.walk(s, px, pz, 0.3),
      K.turn(s, f.yaw),
      K.run(() => {
        s.sweeps = false;
        K.settle(s, f);
      }),
    );
    K.plan(s, steps);
    return true;
  }
  /** Is it swept before this shop? For tests. */
  swept(f: Front) {
    return this.clear.has(f);
  }
  /** Twice a second. */
  tick(h: number, P: THREE.Vector3) {
    this.rainy();
    this.snowy(h, P);
  }
}
