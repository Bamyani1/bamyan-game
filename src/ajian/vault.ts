// Over a wall with Ajian's movements: at a run on one hand, on two or without, at a walk one foot after the other. He asks for it in `aj.climb`; what it cannot do our own climb does (actors/over.ts).
import * as THREE from 'three';
import type { Game } from '../core/types';
import { G, RAPIER, SOLID, groups } from '../core/physics';
import { barred } from '../city/holy';
import { Climb, build, type Edge } from '../actors/over';
import { Lead } from '../actors/lead';
import { BODY } from '../actors/ways';
import type { Clip, Library } from '../actors/look/library';
import type { Rig } from '../actors/rig';
import type { Steps } from '../actors/steps';
import { aj } from './aj';
import { pack, swap, type Move } from './clips';

/** One way over, as tools/characters/ajian/vault.py writes it: metres of a body of the usual size, measured from the near edge of the wall. */
interface Way extends Move {
  /** height of the wall in it */ top: number;
  /** for each row: how far his hips are past the edge, how high all of him is lifted, both ankles under him */ z: number[];
  up: number[];
  legs: number[];
  /** the last row in which he may begin it */ last: number;
  /** the last row on the ground, the first one down again, and on which foot */ off: number;
  land: number;
  /** the row in which his own steps take over */ go: number;
  push: 'L' | 'R';
  foot: 'L' | 'R';
  /** m/s before it */ speed: number;
  /** hand, rows from and to which it is on the wall, metres to his left */ touch_: [string, number, number, number][];
  /** feet, their speed and his own in row `go`: what a moment of the store is known by */ know: number[];
}
/** his way in the clips leads over so much wall, m */ const DEEP = 0.3,
  THINGS = SOLID | G.FACE | G.PROP | G.VEHICLE,
  FPS = 30,
  D = 27;
const V = () => new THREE.Vector3(),
  clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  ease = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  _a = V(),
  _b = V(),
  _c = V(),
  DOWN = new THREE.Vector3(0, -1, 0);
/** a list of rows at a place between two of them */ const at = (l: number[], row: number, n = 1, k = 0) => {
  const last = l.length / n - 1,
    i = Math.min(Math.max(0, last - 1), Math.max(0, row | 0)),
    f = clamp(row - i);
  return l[i * n + k] * (1 - f) + l[Math.min(last, i + 1) * n + k] * f;
};
/** he steps over it at a walk, one foot after the other */ const steps = (w: Way) => w.last < w.off;
const other = (b: string) => b.replace(/^[LR]_/, (s) => (s === 'L_' ? 'R_' : 'L_'));
/** Left and right changed over, as the store of steps does it. */
function mirrored(lib: Library, c: Clip): Clip {
  const B = lib.names.length,
    q = c.q.slice(),
    p = c.p.slice(),
    at = (k: string) => lib.names.findIndex((x) => x.replace(/^Bip01[_ ]/, '') === k);
  for (const k of BODY) {
    const to = at(k),
      from = at(other(k));
    for (let f = 0; f < c.n; f++) {
      const [x, y, z, w] = c.q.subarray((f * B + from) * 4);
      q.set(k === 'Pelvis' ? [z, w, x, y] : [-x, -y, z, w], (f * B + to) * 4);
    }
  }
  for (let f = 0; f < c.n; f++) p[f * 3] *= -1;
  return { ...c, name: c.name + '_m', q, p };
}
/** The same for the numbers a moment is known by. */
function turned(q: number[]) {
  const o = [...q];
  for (const a of [0, 6])
    for (let k = 0; k < 3; k++) {
      const s = k ? 1 : -1;
      o[a + k] = q[a + 3 + k] * s;
      o[a + 3 + k] = q[a + k] * s;
    }
  o[12] = -q[12];
  return o;
}
/** His recorded steps go on from `ahead` pictures before the moment that is most like this one. */
function runsOn(T: Steps, know: number[], v: number, left: boolean, ahead: number) {
  const { f, mean, std, sp, c, parts, tag } = T.s,
    guns = T.s.only('gun', 'gunrun', 'gunaim', 'gunlow'),
    allow = T instanceof Lead && T.can ? T.s.only('man') : T.allow,
    q = [know, turned(know)].map((l) => l.map((x, d) => (x - mean[d]) / std[d]));
  let least = 1e9,
    to = -1,
    mir = false;
  for (const p of parts) {
    if (!(tag[p.from] & allow)) continue;
    for (let i = p.from + ahead; i < p.to - 20; i++) {
      if (Math.abs(sp[i] - v) > 1.2) continue;
      for (let m = 0; m < (tag[p.from] & guns ? 1 : 2); m++) {
        let e = (sp[i] - v) ** 2 * 2 + ((c[i] >> (left !== !!m ? 0 : 1)) & 1 ? 0 : 3);
        for (let d = 0; d < 15 && e < least; d++) e += (f[i * D + d] / 28 - q[m][d]) ** 2;
        if (e < least) {
          least = e;
          to = i;
          mir = !!m;
        }
      }
    }
  }
  if (to < 0) return;
  const S = T as unknown as { fresh: boolean; wait: number; leap(to: number, mir: boolean): void };
  /* nothing of the step before the wall is carried over */ S.fresh = true;
  S.leap(to - ahead, mir);
  S.wait = ahead / FPS + 0.15;
}
interface Plan {
  w: Way;
  mir: boolean;
  /** the row he begins in, metres he is then behind his place in the clip */ row: number;
  off: number;
  /** the ground where he lands, from the edge: metres on, metres over where he starts */ to: number;
  y: number;
}
/** Looks like our climb to the rest of the game. */
class Vault extends Climb {
  /** row of the clip at each moment */ private rows: number[] = [];
  private S: number;
  /** what the wall is higher than in the clip */ private more: number;
  private near: number;
  private hold = [false, false, true, true];
  private across: THREE.Vector3;
  /** the foot he pushes off with stands where it stood */ private stand: THREE.Vector3 | null = null;
  /** where each hand was before it reached out, as he sees it */ private rest: (THREE.Vector3 | null)[] = [null, null];
  private elbow = [V(), V()];
  private lift = [1e9, 1e9];
  private limb: number;
  private arm: number;
  private down: THREE.Vector3 | null = null;
  private begun = false;
  private over = false;
  /** rows since he is down */ private past = 0;
  /** how fast the clip goes on then */ private beat: number;
  /** the row from which a hand can hold no longer */ private gone = [1e9, 1e9];
  private ends = false;
  private name: string;
  constructor(
    e: Edge,
    private r: Rig,
    private p: Plan,
    thick: number,
    private v: number,
  ) {
    super(e, build(r));
    const S = (this.S = r.bs * r.root.scale.y * r.tall),
      { w, row } = p,
      h = e.top - e.from.y;
    this.near = (DEEP * S - Math.min(DEEP * S, thick)) / 2;
    this.more = h - w.top * S;
    this.across = new THREE.Vector3(e.dir.z, 0, -e.dir.x);
    if (steps(w)) this.goes = v;
    this.beat = clamp((this.goes ?? v * 0.9) / (((w.z[w.go] - w.z[w.land]) / (w.go - w.land)) * FPS * S), 0.8, 1.6);
    this.arm = build(r).arm / r.root.scale.y + 0.055 * S;
    this.limb = (build(r).leg * 1.012) / r.root.scale.y;
    this.name = `aj_${w.name}${p.mir ? '_m' : ''}`;
    /* he comes with the speed he has, and the clip takes it over */ const own = Math.max(0.5, (at(w.z, row + 1) - at(w.z, row)) * FPS * S),
      from = clamp(v / own, 0.8, 1.5),
      most = clamp(v / (w.speed * S), 0.9, 1.22),
      pace = (k: number) => from + (most - from) * ease((k - row) / 8);
    let t = 0;
    const T = [0],
      R = [row];
    for (let k = row; k < w.land + 1; ) {
      const d = Math.min(0.5, w.land + 1 - k);
      t += d / FPS / pace(k);
      k += d;
      T.push(t);
      R.push(k);
    }
    /* hardly longer than our own way over it */ this.dur = steps(w) ? t : Math.max(Math.min(t, this.dur + 0.1), t / 1.25);
    for (let n = 0, i = 0; n <= 60; n++) {
      while (i < T.length - 2 && T[i + 1] < (t * n) / 60) i++;
      this.rows.push(R[i] + (R[i + 1] - R[i]) * clamp(((t * n) / 60 - T[i]) / (T[i + 1] - T[i])));
    }
  }
  private row(u: number) {
    return at(this.rows, clamp(u) * 60);
  }
  override at(u: number, out: THREE.Vector3) {
    const { w, off, row, y } = this.p,
      { e, S } = this,
      k = this.row(u),
      on = Math.max(row + 5, w.touch_[0]?.[1] ?? (steps(w) ? w.off - 4 : (w.off + w.land) / 2)),
      mid = w.z.findIndex((z) => z > DEEP / 2),
      late = Math.max(0, row - w.off) /* begun in the middle of the push: he still has to come up */,
      up = at(w.up, k) * S - w.up[Math.floor(row)] * S * (1 - ease((k - row) / 6)) * +!!late,
      high = ease((k - Math.min(row, w.off)) / (on - Math.min(row, w.off)));
    out
      .copy(e.edge)
      .addScaledVector(e.dir, at(w.z, k) * S - this.near - off * (1 - ease((k - row) / (on - row))))
      .setY(e.from.y + up + this.more * high + (y - this.more) * ease((k - mid) / (w.land - mid)));
    if (u >= 1 && !this.ends) {
      this.ends = true;
      if (this.r.steps) runsOn(this.r.steps, this.p.mir ? turned(w.know) : w.know, (this.goes ?? Math.max(2, this.v * 0.9)) / S, (w.foot === 'L') !== this.p.mir, Math.round((w.go - w.land) / this.beat));
    }
    return out;
  }
  override pose(r: Rig, root: THREE.Object3D, u: number, dt: number) {
    const { w } = this.p;
    if (!this.begun) {
      this.begun = true;
      void r.play(this.name, { hold: true, fade: 0.13, fadeOut: 0.16, speed: 0 });
    }
    /* he is down and his steps lead him again; the clip still shows the first of them */ if (u >= 1) this.past += dt * FPS * this.beat;
    const k = u < 1 ? this.row(u) : w.land + this.past;
    /* his steps go on unseen under it */ r.stepping = true;
    if (u < 1) r.speed = this.at(Math.min(1, u + 0.01), _a).sub(this.at(u, _b)).setY(0).length() / (0.01 * this.dur);
    if (k < w.go) r.seek(this.name, k / FPS);
    else if (!this.over) {
      this.over = true;
      r.let(this.name, 0.16);
    }
    if (k > w.go + 3) {
      this.free(r);
      return false;
    }
    root.updateMatrixWorld();
    for (let i = 0; i < 2; i++) {
      this.palm(r, root, i, k);
      this.plant(r, root, i, k, u);
    }
    return true;
  }
  /** The palm lies on the real edge for as long as it does in the clip. */
  private palm(r: Rig, root: THREE.Object3D, i: number, k: number) {
    const { w, mir } = this.p,
      { e, S } = this,
      t = w.touch_.find(([s]) => (s === 'R') !== (i === 0) !== mir),
      o = r.palms[i];
    this.hold[i] = false;
    if (!t) return;
    const [, first, b, x] = t,
      /* never faster than an arm is */ a = Math.max(first, this.p.row + 6),
      end = Math.min(b - 0.5, this.gone[i]),
      from = Math.max(this.p.row, a - 6),
      near = ease((k - from) / (a - from)),
      n = ease((k - from) / (a - from) / 0.7) * (1 - ease((k - end) / 4)),
      far = clamp(0.24 * S - this.near, 0.05, Math.max(0.05, DEEP * S - 2 * this.near - 0.06));
    /* the arm is at its end, or will be in the next picture: he lets go */ const long = root.worldToLocal(_a.copy(e.edge).addScaledVector(e.dir, far).addScaledVector(this.across, x * S * (mir ? -1 : 1)).setY(e.top)).distanceTo(r.local(i ? 'R_UpperArm' : 'L_UpperArm', _c));
    if (k > a + 2 && o.w > 0.95 && (o.miss > 0.012 || long + r.speed / 60 > this.arm)) this.gone[i] = Math.min(k, this.gone[i]);
    this.hold[i] = k >= a && k <= Math.min(end, this.gone[i]);
    o.p
      .copy(e.edge)
      .addScaledVector(e.dir, far)
      .addScaledVector(this.across, x * S * (mir ? -1 : 1))
      .setY(e.top + 0.015);
    root.worldToLocal(o.p);
    /* it comes down on it from above, never through the edge */ if (k < from || !this.rest[i]) this.rest[i] = root.worldToLocal(r.bone(i ? 'R_Hand' : 'L_Hand', V()));
    if (near < 1) o.p.lerp(this.rest[i]!, 1 - near).y += 0.16 * Math.sin(Math.PI * Math.sqrt(near));
    /* and not past his own shoulder */ if (near < 1) {
      const d = o.p.distanceTo(r.local(i ? 'R_UpperArm' : 'L_UpperArm', _c)),
        least = 0.4 * this.S;
      if (d < least) o.p.addScaledVector(_b.set(i ? -0.25 : 0.25, 0.1, 1).normalize(), least - d);
    }
    o.f.set(i ? -0.5 : 0.5, -0.1, 1).normalize();
    o.n.set(0, -1, -0.07).normalize();
    o.dir = 1;
    o.grip = 0.14;
    /* out to the side: the forearm stands over the wall */ o.elbow = this.elbow[i].set((i ? -1 : 1) * (0.6 + 0.33 * near), -0.4 + 0.72 * near, -0.7 + 0.52 * near).normalize();
    o.w = n;
  }
  /** The foot that carries him before the wall does not slide while the clip takes him over. */
  private plant(r: Rig, root: THREE.Object3D, i: number, k: number, u: number) {
    const { w, mir, row } = this.p,
      { e, S } = this;
    this.hold[2 + i] = false;
    /* and the one he lands on stays where it came down */ if (k >= w.land && (w.foot === 'L') !== (i === 0) === mir) {
      if (!this.down) {
        this.down = r.bone(i ? 'R_Foot' : 'L_Foot', V());
        this.lift[i] = 1e9;
      }
      root.worldToLocal(r.footT[i].copy(this.down));
      r.footK = 1;
      r.footW[i] = this.keeps(r, root, i, k, w.go);
      return;
    }
    if ((w.push === 'L') !== (i === 0) !== mir || row >= w.off) return;
    const j = mir ? 1 - i : i,
      q = (a: number, c: number) => at(w.legs, a, 6, j * 3 + c),
      /* where the clip has it on the ground, as the clip lies on the wall */ x = q(k, 0) * (mir ? -1 : 1) * S,
      to = (out: THREE.Vector3) =>
        out
          .copy(e.edge)
          .addScaledVector(e.dir, (at(w.z, k) + q(k, 2)) * S - this.near)
          .addScaledVector(this.across, x)
          .setY(e.from.y + at(w.up, k) * S + q(k, 1) * S);
    if (!this.stand) {
      r.bone(i ? 'R_Foot' : 'L_Foot', _c);
      this.stand = _c.sub(to(_a)).clone();
      const low = _c.y < 0.06;
      if (!low || Math.hypot(this.stand.x, this.stand.z) > 0.3) this.stand.set(0, 0, 0);
      this.stand.y = 0;
    }
    r.footK = 1;
    root.worldToLocal(r.footT[i].copy(to(_b).add(this.stand)));
    r.footW[i] = ease(u * 14 + 0.3) * this.keeps(r, root, i, k, w.off - 0.5);
    this.hold[2 + i] = k < Math.min(w.off, this.lift[i]);
  }
  /** How far a foot still holds on to its place: up to this row, or until the leg is at its end. */
  private keeps(r: Rig, root: THREE.Object3D, i: number, k: number, till: number) {
    const far = root.worldToLocal(r.bone(i ? 'R_Thigh' : 'L_Thigh', _c)).distanceTo(r.footT[i]);
    if (far > this.limb && k > (this.down ? this.p.w.land + 2.5 : till - 4)) this.lift[i] = Math.min(this.lift[i], k);
    return 1 - ease((k - Math.min(till, this.lift[i])) / 3.5);
  }
  override holds() {
    return this.hold;
  }
  override free(r: Rig) {
    r.let(this.name, 0.16);
    r.footK = 0;
    for (let i = 0; i < 2; i++) {
      r.footW[i] = 0;
      r.palms[i].w = 0;
      r.palms[i].elbow = undefined;
    }
  }
}
const long = new WeakMap<object, boolean>();
/** A skirt to the ground allows no such step. */
const skirted = (r: Rig) => {
  const { def } = r;
  if (!long.has(def)) long.set(def, def.meshes.some((m) => [m.mat].flat().some((q) => /woman_[ab]|(^|_)w_|dress|chadari/.test(q.name))));
  return long.get(def)!;
};
export async function start(g: Game) {
  const p = await pack(g, 'vault'),
    ways = [...p.moves.values()].filter((m) => m.z) as Way[],
    had = new Set<Library>();
  for (const w of ways) w.touch_ = (w.touch as unknown as Way['touch_']) ?? [];
  const ready = (lib: Library) => {
    if (had.has(lib)) return;
    had.add(lib);
    for (const w of ways) {
      const c = { ...p.clip(lib, w.name)!, name: `aj_${w.name}` };
      for (const q of [c, mirrored(lib, c)]) lib.clips.set(q.name, q);
    }
  };
  const P = g.physics,
    down = (e: Edge, x: number, side = 0) => {
      const y = e.top + 0.25,
        h = P.raycast(_a.copy(e.edge).addScaledVector(e.dir, x).add(_b.set(e.dir.z * side, 0, -e.dir.x * side)).setY(y), DOWN, 2.6, THINGS);
      return h && h.dist > 0.01 ? { y: y - h.dist, n: h.normal.y } : null;
    };
  const plan = (e: Edge, r: Rig, v: number, armed: boolean): Climb | null => {
    const S = r.bs * r.root.scale.y * r.tall,
      h = (e.top - e.from.y) / S,
      d = Math.hypot(e.edge.x - e.from.x, e.edge.z - e.from.z);
    let thick = Math.max(0.04, e.thick - 0.12);
    while (thick < 0.45 && (down(e, thick + 0.02)?.y ?? -9) > e.top - 0.15) thick += 0.03;
    if (thick > 0.38) return null;
    const near = (DEEP * S - Math.min(DEEP * S, thick)) / 2,
      /* nothing over the wall that his head would meet */ head = P.raycast(_a.copy(e.from).setY(e.top + 0.95), e.dir, d + 1, THINGS);
    if (head) return null;
    const firm = [0.24, -0.24].map((s) => Math.abs((down(e, Math.min(0.17, thick / 2), s)?.y ?? -9) - e.top) < 0.04),
      busy = armed || r.palms[1].w > 0.3 || r.handW[1] > 0.3,
      left = busy && (r.palms[0].w > 0.3 && !armed),
      feet = (['L_Foot', 'R_Foot'] as const).map((b) => r.local(b, V()).multiplyScalar(r.root.scale.y / S)),
      spots = new Map<number, { y: number } | null>();
    /** the ground he would land on so far behind the edge, with room for him there, nobody in it, and for one more step */
    const lands = (x: number) => {
      const key = Math.round(x * 20);
      if (!spots.has(key)) {
        const a = down(e, x),
          b = down(e, x + 0.3 * S);
        let ok = !!a && !!b && a.n > 0.8 && b.n > 0.8 && Math.abs(a.y - b.y) < 0.15;
        if (ok) {
          const o = _c.copy(e.edge).addScaledVector(e.dir, x + 0.1);
          ok =
            !barred(o) &&
            ![0.35, 0.9, 1.35].some((y) => P.raycast(_a.copy(e.edge).addScaledVector(e.dir, thick + 0.06).setY(Math.max(a!.y + y, e.top + 0.02)), e.dir, x + 0.5 - thick, THINGS)) &&
            !P.world.intersectionWithShape({ x: o.x, y: a!.y + 0.96, z: o.z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.52, 0.24), undefined, groups(0xffff, THINGS | G.NPC));
        }
        spots.set(key, ok ? { y: a!.y - e.from.y } : null);
      }
      return spots.get(key)!;
    };
    let least = 1e9,
      best: Plan | null = null;
    for (const w of ways) {
      const off = h - w.top,
        slow = steps(w);
      if (Math.abs(off) > 0.056 || slow !== v < 2.2) continue;
      if (w.touch_.length ? left : !slow && (h > 0.66 || v < 2.8)) continue;
      if (w.touch_.length > 1 && (busy || h < 0.82)) continue;
      const to = w.z[w.land] * S - near,
        g = lands(to);
      if (!g || g.y < (slow ? -0.1 : -0.4) || (slow && g.y > 0.1) || g.y > e.top - e.from.y - 0.3) continue;
      for (let m = 0; m < 2; m++) {
        const mir = !!m;
        if (w.touch_.length === 1 && ((busy && !mir) || !firm[mir ? 0 : 1])) continue;
        if (w.touch_.length > 1 && !(firm[0] && firm[1])) continue;
        for (let row = 1; row <= w.last; row++) {
          const back = at(w.z, row) * S - near + d;
          if (Math.abs(back) > 0.3) continue;
          let c = back * back * 14 + off * off * 120 + (v / S / w.speed - 1.05) ** 2 * 5 + Math.max(0, row - w.off) * 0.35;
          for (let i = 0; i < 2; i++) {
            const j = (mir ? 1 - i : i) * 3;
            c += (w.legs[row * 6 + j + 2] - feet[i].z) ** 2 * 5 + (w.legs[row * 6 + j + 1] - feet[i].y) ** 2 * 5;
          }
          /* two hands for what is high, none for what is low and fast */ c += w.touch_.length > 1 ? 0.3 - clamp((h - 0.82) * 9) * 0.8 : w.touch_.length ? 0 : slow ? 0 : 0.35 - clamp((v - 4) / 1.5) * 0.5;
          /* time for the hands to get there */ if (w.touch_.length) c += Math.max(0, 6 - w.touch_[0][1] + row) ** 2 * 0.06;
          if (c < least) {
            least = c;
            best = { w, mir, row, off: back, to, y: g.y };
          }
        }
      }
    }
    if (!best) return null;
    ready(r.lib);
    const to = _a.copy(e.edge).addScaledVector(e.dir, best.to).setY(e.from.y + best.y).clone();
    return new Vault({ ...e, to }, r, best, thick, v);
  };
  aj.climb = (e, { speed, armed, rig, child }) => {
    const h = e.top - e.from.y;
    if (child || !e.over || speed < 0.8 || h < (speed < 2.2 ? 0.34 : 0.5) || h > (speed < 2.2 ? 0.58 : 1) || e.thick > 0.4 || skirted(rig) || !rig.steps) return null;
    return plan(e, rig, speed, armed);
  };
  /* the jump on the spot, and the landings that no recording leads: a fall goes deeper into the knees */ const soft = { jump_start: 'jump_start', land: 'land' },
    off = swap(p, soft),
    deaf = g.on('player:land', ({ speed }) => {
      if (speed <= 6.6) return;
      swap(p, { land: 'land_hard' });
      queueMicrotask(() => aj.climb && swap(p, soft));
    });
  return () => {
    delete aj.climb;
    for (const lib of had) for (const w of ways) for (const m of ['', '_m']) lib.clips.delete(`aj_${w.name}${m}`);
    deaf();
    off();
  };
}
