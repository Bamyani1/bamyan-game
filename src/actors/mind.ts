import * as THREE from 'three';
import type { Game } from '../core/types';
import type { Rig } from './rig';
import { Mien } from './alive';
import { Hide, lay, type Around } from './hide';
import { shared, vehicles } from './shared';

/** The mind of the hero: what he notices and what his body has been through, and how both show. It writes on top of the pose only: head and eyes, face, breath, and hands that are free. Numbers and their sources: docs/alive.md. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  smooth = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  R = Math.random;
type At = { position: THREE.Vector3 };

// ---- the words on the screen as shapes of the mouth ----
type Key = [open: number, spread: number, round: number, press: number, bite: number, secs: number, beat: number];
const vow = (o: number, s: number, r: number, d = 0.11): Key => [o, s, r, 0, 0, d, 1],
  rest = (d: number): Key => [0, 0, 0, 0, 0, d, 0];
const CON: Key = [0.16, 0.14, 0, 0, 0, 0.065, 0],
  LIP: Key = [0, 0, 0, 1, 0, 0.075, 0],
  LAB: Key = [0.1, 0, 0, 0, 1, 0.075, 0],
  HUSH: Key = [0.2, 0, 0.6, 0, 0, 0.07, 0],
  HALF: Key = [0.36, 0.18, 0.04, 0, 0, 0.07, 1],
  HE: Key = [0.42, 0.4, 0, 0, 0, 0.09, 1];
const A = vow(0.8, 0.1, 0, 0.12),
  I = vow(0.22, 0.85, 0),
  U = vow(0.28, 0, 0.92),
  LETTER: Record<string, Key> = {
    a: A,
    e: vow(0.45, 0.55, 0),
    i: I,
    y: vow(0.22, 0.8, 0, 0.08),
    o: vow(0.6, 0, 0.7),
    u: U,
    w: [0.2, 0, 0.8, 0, 0, 0.07, 0],
    b: LIP,
    p: LIP,
    m: LIP,
    f: LAB,
    v: LAB,
    ا: A,
    آ: vow(0.85, 0, 0.22, 0.15),
    أ: A,
    إ: A,
    ع: vow(0.5, 0.1, 0, 0.08),
    و: U,
    ؤ: U,
    ی: I,
    ي: I,
    ئ: I,
    ى: I,
    ے: I,
    ب: LIP,
    پ: LIP,
    م: LIP,
    ف: LAB,
    ش: HUSH,
    چ: HUSH,
    ج: HUSH,
    ژ: HUSH,
  };
const LONG = 'اآأإوؤیيئىے',
  DARI = /[\u0600-\u06ff]/,
  MARKS = /[\u064b-\u0652\u0640\u200c\u200d]/g;
/** Letter by letter: Dari is written without its short vowels, so one stands between two consonants. */
function keys(text: string): Key[] {
  const out: Key[] = [],
    s = text.toLowerCase().replace(MARKS, '');
  let first = true;
  for (let i = 0; i < s.length; i++) {
    const c = s[i],
      n = s[i + 1] ?? ' ',
      dari = DARI.test(c);
    let k = LETTER[c];
    if (/[,;:،؛]/.test(c)) {
      out.push(rest(0.2));
      first = true;
      continue;
    }
    if (/[.!?؟…—–]/.test(c)) {
      out.push(rest(0.34));
      first = true;
      continue;
    }
    if (c === ' ' || c === '\n') {
      out.push(rest(0.025));
      first = true;
      continue;
    }
    if (!k) {
      if (dari) k = c === 'ه' && !DARI.test(n) ? HE : CON;
      else if (c >= 'a' && c <= 'z') k = CON;
      else if (c >= '0' && c <= '9') k = HALF;
      else continue;
    }
    if (k[6]) {
      out.push(first ? k : ([k[0], k[1], k[2], 0, 0, k[5], 0.3] as Key));
      first = false;
    } else out.push(k);
    if (dari && !k[6] && DARI.test(n) && !LONG.includes(n) && !LONG.includes(c)) {
      out.push(first ? HALF : ([HALF[0], HALF[1], HALF[2], 0, 0, HALF[5], 0.3] as Key));
      first = false;
    }
  }
  return out;
}
/** The mouth of whoever has the line on the screen, in time with how long it shows. */
export class Words {
  readonly mouth = new Mien();
  /** jumps to 1 on the first vowel of a word and fades */ beat = 0;
  /** words are left */ on = false;
  /** it is a question, it is called out */ ask = false;
  loud = false;
  private id = '';
  private k: Key[] = [];
  private i = 0;
  private left = 0;
  /** how long all shapes of the line take */ private whole = 0;
  private cur: Key = rest(0);
  /** `show`: seconds the line stays. Returns true while he speaks. */
  step(l: { text: string; dari: string; t: number } | null, show: number, dt: number, /** how loud his voice is now */ level = -1) {
    const M = this.mouth;
    this.beat *= Math.exp(-dt * 7);
    if (!l || l.t <= 0) {
      this.id = '';
      this.on = false;
      this.cur = rest(0);
    } else {
      const id = l.dari + '|' + l.text;
      if (id !== this.id) {
        this.id = id;
        const said = l.dari || l.text;
        this.k = keys(said);
        this.whole = 0;
        for (const k of this.k) this.whole += k[5];
        this.i = 0;
        this.left = 0.12;
        this.cur = rest(0);
        this.ask = /[?؟]/.test(said);
        this.loud = said.includes('!');
      }
      /* a recorded voice may be slower than the words are read */ const pace = clamp((show - 0.45) / Math.max(0.3, this.whole), 0.62, level < 0 ? 1.15 : 2.6);
      this.left -= dt;
      while (this.left <= 0 && this.i < this.k.length) {
        const k = (this.cur = this.k[this.i++]);
        this.left += k[5] * pace;
        if (k[6] >= 1) this.beat = 1;
      }
      this.on = this.i < this.k.length || this.left > 0;
      if (!this.on) this.cur = rest(0);
    }
    const c = this.cur,
      e = 1 - Math.exp(-dt * 26),
      q = 1 - Math.exp(-dt * 42),
      big = this.loud ? 1.2 : 1,
      /* a voice opens the mouth by itself, the letters only shape it */ open = level < 0 ? c[0] : Math.min(1, level * 1.6) ** 0.7 * (0.95 + 0.85 * c[0]);
    M.open += (open * big - M.open) * e;
    M.spread += (c[1] - M.spread) * e;
    M.round += (c[2] - M.round) * e;
    M.press += (c[3] - M.press) * q;
    M.bite += (c[4] - M.bite) * q;
    M.up = this.on ? (this.ask ? 0.3 : 0) + this.beat * (this.loud ? 0.35 : 0.2) : 0;
    return this.on;
  }
}

/** What others tell his senses. */
export const senses = {
  /** somebody greets him: with the hand on the heart (1) or with a nod (less) */ hail: null as ((who: At, warm: number) => void) | null,
  /** whoever speaks the line on the screen, when it is not him */ speaker: null as At | null,
  /** worth a look now and then: his wolf, a friend at his side */ sights: new Set<At>(),
  /** the mouth of the line now spoken */ words: new Words(),
  /** how cold it is out of doors now, 0..1: the people of the street feel it too */ chill: 0,
};

/** What the hero tells his mind each frame. */
export interface Self {
  yaw: number;
  speed: number;
  stamina: number;
  tired: boolean;
  /** 0..1 */ health: number;
  /** seconds since he was hurt */ hurtT: number;
  /** dead, or in an action that owns the whole body */ off: boolean;
  riding: boolean;
  /** how fast what he drives goes, back below 0, and how fast it turns to the left, radians */ drives: number;
  turns: number;
  /** a scene has the camera */ cine: boolean;
  /** the opponent he has locked on, the thing he can use */ lock: THREE.Vector3 | null;
  use: THREE.Vector3 | null;
  /** fists up, aiming a gun */ fight: boolean;
  aim: boolean;
  /** both hands are his own: nothing held, carried, climbed or steered */ free: boolean;
  /** lifts, climbs or strikes, 0..1 */ strain: number;
  /** how far the head may turn, radians */ reach: number;
  /** where he wants to go, a direction in the world */ way: number;
  /** crouched, on his own feet */ low: boolean;
  voice: string;
}
const UP = new THREE.Vector3(0, 1, 0),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3();
/** Hands that say something. 1 hand on the heart, 2 a raised hand, 3 hands on the hips, 4 a hand on the hurt side, 5 rubs his hands and blows into them. `u`: seconds into it. */
export type Sign = 0 | 1 | 2 | 3 | 4 | 5;
export function sign(r: Rig, k: Sign, w: number, u: number) {
  const L = r.palms[0],
    Rt = r.palms[1],
    put = (o: typeof L, x: number, y: number, z: number, fx: number, fy: number, fz: number, nx: number, ny: number, nz: number, grip: number, ww = w) => {
      o.p.set(x, y, z);
      o.f.set(fx, fy, fz).normalize();
      o.n.set(nx, ny, nz).normalize();
      o.dir = 1;
      o.grip = grip;
      o.w = ww;
    };
  // the hand comes up past the belly and goes back the same way, so the elbow never swings out
  if (k === 1) {
    const c = r.local('Spine2', _a),
      a = smooth(w),
      b = 1 - a;
    put(
      Rt,
      c.x + 0.03 - 0.2 * b,
      c.y + 0.03 - 0.26 * b,
      c.z + 0.17 + 0.03 * b,
      0.9,
      0.42 - 0.3 * b,
      0.05 + 0.4 * b,
      -0.3 * b,
      0,
      -1,
      0.12,
      Math.min(1, w * 1.7),
    );
  } else if (k === 2) {
    const c = r.local('Spine2', _a),
      a = smooth(w),
      b = 1 - a;
    put(Rt, c.x - 0.25 + 0.03 * b, c.y + 0.3 - 0.4 * b, c.z + 0.2, 0.08, 1, 0.12 + 0.5 * b, 0.25, 0, 1, 0.08, Math.min(1, w * 1.7));
  } else if (k === 3)
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1,
        c = r.local('Pelvis', _a);
      put(i ? Rt : L, c.x + s * 0.165, c.y + 0.075, c.z + 0.035, -s * 0.15, -0.75, 0.65, -s, 0.1, -0.25, 0.3);
    }
  else if (k === 4) {
    const c = r.local('Spine1', _a);
    put(Rt, c.x + 0.1, c.y - 0.03, c.z + 0.135, 0.85, -0.15, 0.35, -0.25, 0.1, -1, 0.28);
  } else if (k === 5) {
    const blow = smooth((u - 1.7) / 0.5) * (1 - smooth((u - 3.1) / 0.4)),
      c = r.local('Spine2', _a),
      h = r.local('Head', _b),
      rub = Math.sin(u * 19) * 0.028 * (1 - blow),
      y = c.y - 0.06 + (h.y - 0.09 - c.y + 0.06) * blow,
      z = c.z + 0.26 + (h.z + 0.15 - c.z - 0.26) * blow;
    put(L, c.x + 0.032, y + rub, z + rub * 0.6, -0.2, 0.75, 0.6, -1, 0, 0.1, 0.2 + 0.3 * blow);
    put(Rt, c.x - 0.032, y - rub, z - rub * 0.6, 0.2, 0.75, 0.6, 1, 0, 0.1, 0.2 + 0.3 * blow);
  }
}

export class Mind {
  readonly self: Self = {
    yaw: 0,
    speed: 0,
    stamina: 100,
    tired: false,
    health: 1,
    hurtT: 9,
    off: false,
    riding: false,
    drives: 0,
    turns: 0,
    cine: false,
    lock: null,
    use: null,
    fight: false,
    aim: false,
    free: true,
    strain: 0,
    reach: 1.15,
    way: 0,
    low: false,
    voice: '',
  };
  /** breath he owes, 0..1; pain that stays; what the weather does to him */ air = 0;
  ache = 0;
  cold = 0;
  private t = 0;
  private fast = 0;
  private slow = 0;
  private fear = 0;
  private glare = 0;
  private wet = 0;
  private open = 1;
  private hurtWas = 9;
  private spent = 0;
  private stood = 0;
  private calm = 1;
  // where he looks
  private hy = 0;
  private hv = 0;
  private hp = 0;
  private hpv = 0;
  private at = new THREE.Vector3();
  private alarmP = new THREE.Vector3();
  private alarmT = -1;
  private due: { x: number; z: number; y: number; power: number; t: number } | null = null;
  private partner: At | null = null;
  private partnerT = -1;
  private hailer: At | null = null;
  private hailT = -1;
  private car: At | null = null;
  private carT = -1;
  private seen: At | null = null;
  private seenT = -1;
  private last: At | null = null;
  private againT = 0;
  private nextSee = 0;
  private avertT = 0;
  private avert = false;
  private ay = 0;
  private ap = 0;
  private idleT = 2;
  private iy = 0;
  private ip = 0;
  private scanT = 0;
  private readonly hide = new Hide();
  private foe: At | null = null;
  private camYaw = 0;
  private skyT = 0;
  private carScan = 0;
  // head and hands
  private chest = 0;
  private nodT = 9;
  private nodA = 0;
  private nodD = 0.4;
  private nods = 0;
  private smiles = 0;
  private heard = false;
  private mine = '';
  private said = false;
  private sg: Sign = 0;
  private next: Sign = 0;
  private nextEnd = 0;
  private hips = 0;
  private su = 0;
  private sw = 0;
  private sEnd = 0;
  private held = false;
  private taken = false;
  private w0 = 0;
  private w1 = 0;
  private p0 = new THREE.Vector3();
  private p1 = new THREE.Vector3();
  private habit = 12 + R() * 10;
  private heartT = -9;
  private heartAt = -1;
  constructor(private g: Game) {
    senses.hail = (who, warm) => this.hailed(who, warm);
    void import('../combat/index')
      .then(({ combat }) => {
        const w = combat(g);
        w.onNoise((p, loud, by) => {
          if (by !== w.me) this.hear(p, loud);
        });
      })
      .catch(() => undefined);
  }

  /** A shot or a blast, heard at once and shown a moment later: a start takes a tenth of a second to reach the shoulders. */
  hear(p: THREE.Vector3, loud = 150) {
    const o = this.g.player.position,
      d = Math.hypot(p.x - o.x, p.z - o.z);
    if (d > Math.min(loud, 70)) return;
    const power = clamp(1.15 - d / 45, 0.15, 1) * this.calm;
    if (!this.due || power > this.due.power) this.due = { x: p.x, z: p.z, y: p.y, power, t: this.t + 0.08 };
  }
  private hailed(who: At, warm: number) {
    const s = this.self;
    if (s.off || s.fight || s.aim || s.riding || who.position.distanceToSquared(this.g.player.position) > 90) return;
    this.hailer = who;
    this.hailT = this.t + 2.3;
    this.smiles = this.t + 3;
    if (warm >= 1 && this.t > this.heartT + 5) {
      this.heartT = this.t;
      this.heartAt = this.t + (s.speed > 2.4 ? 0.15 : 0.45);
    } else this.nod(0.11, 0.42, 0.5);
  }
  /** each breath can be heard once he pants */ private puff = (out: boolean, hard: number) => this.g.emit('body:breath', { out, hard });
  private nod(a: number, d = 0.4, wait = 0) {
    this.nodA = a;
    this.nodD = d;
    this.nodT = -wait;
  }
  private begin(k: Sign, secs: number) {
    if (this.sg === k) {
      this.sEnd = this.su + secs;
      return;
    }
    if (this.sg !== 0 && this.sw > 0.02) {
      this.next = k;
      this.nextEnd = secs;
      this.sEnd = 0;
    } else {
      this.sg = k;
      this.su = 0;
      this.sEnd = secs;
      this.next = 0;
    }
  }

  step(dt: number, r: Rig, pos: THREE.Vector3, cam: { yaw: number; pitch: number }) {
    dt = Math.min(dt, 0.05);
    const s = this.self,
      g = this.g,
      V = r.vital,
      t = (this.t += dt),
      e = (k: number) => 1 - Math.exp(-k * dt),
      still = s.speed < 0.3 && !s.riding;
    this.stood = still ? this.stood + dt : 0;
    const taken = this.taken;
    // ---- what the body has been through ----
    const sprint = !s.riding && s.speed > 5.2,
      run = !s.riding && s.speed > 3,
      debt = 1 - s.stamina / 100;
    this.fast += sprint ? (1 - this.fast) * e(0.2) : ((run ? 0.22 : 0) - this.fast) * e(run ? 0.07 : 0.12);
    this.slow += sprint ? (1 - this.slow) * e(0.04) : ((run ? 0.6 : 0) - this.slow) * e(0.033);
    this.air = clamp(Math.max(0.75 * this.fast + 0.35 * this.slow, debt * 0.85) + s.strain * 0.1);
    if (s.hurtT < this.hurtWas) {
      V.startle(0, 1, 0.75);
      r.blink();
    }
    this.hurtWas = s.hurtT;
    const sharp = Math.exp(-s.hurtT / 1.1);
    this.ache += (smooth((0.62 - s.health) / 0.45) - this.ache) * e(1.5);
    this.calm = Math.min(1, this.calm + dt * 0.12);
    this.fear *= Math.exp(-dt / 2.6);
    if ((this.skyT -= dt) < 0) this.weather(pos, s);
    const out = this.open,
      sky = g.sky,
      chill = senses.chill * out + this.wet * 0.25;
    this.cold += (clamp(chill * (1 - this.air) * (s.riding ? 0.4 : 1)) - this.cold) * e(0.5);
    // out of breath he stands bent with his hands on his hips, then upright
    const bent = (s.tired || this.air > (this.spent > 0.3 ? 0.52 : 0.62)) && still && !s.off && !s.fight && !taken;
    this.spent += ((bent ? 1 : 0) - this.spent) * e(bent ? 3 : 4.5);
    V.auto = false;
    V.air = this.air;
    V.cold = this.cold;
    V.pain = clamp(sharp * 0.9 + this.ache * 0.5);
    V.effort = clamp(s.strain * 0.8 + (sprint ? 0.22 : 0));
    V.fear = clamp(this.fear);
    V.squint = clamp(this.glare * out);
    V.spent = this.spent;
    V.bow = this.ache * 0.13 * (1 - this.spent);
    V.onBreath = this.puff;

    // ---- where he looks ----
    const D = this.due;
    if (D && t >= D.t) {
      this.due = null;
      const dx = D.x - pos.x,
        dz = D.z - pos.z,
        sn = Math.sin(s.yaw),
        cs = Math.cos(s.yaw),
        k = s.fight || s.aim || taken ? 0.4 : 1;
      V.startle(dx * cs - dz * sn, dx * sn + dz * cs, D.power * k);
      r.blink();
      this.fear = Math.min(1, this.fear + D.power * 0.6 * k);
      this.calm *= 0.55;
      this.alarmP.set(D.x, D.y, D.z);
      this.alarmT = t + 1.1 + D.power * 1.6;
    }
    if ((this.carScan -= dt) < 0) {
      this.carScan = 0.1;
      this.cars(pos, s, V);
    }
    if ((this.scanT -= dt) < 0) {
      this.scanT = 0.4;
      this.scan(pos, s);
    }
    const H = this.hide,
      turns = Math.abs(wrap(cam.yaw - this.camYaw)) / Math.max(dt, 1e-3);
    this.camYaw = cam.yaw;
    H.step(dt, this.about(s, pos, still, turns));
    const talk = shared.says === s.voice && senses.words.on,
      sp = senses.speaker,
      hears = !!shared.says && !talk && !!sp && sp.position.distanceToSquared(pos) < 200;
    if (hears) {
      this.partner = sp;
      this.partnerT = t + 9;
    }
    let ty = 0,
      tp = 0,
      eyeY = 0,
      eyeP = 0,
      brisk = false,
      share = 1,
      o_ = false;
    if (!s.off) {
      let o = this.pick(s, pos, talk, hears);
      brisk = t < this.alarmT || !!s.lock;
      /* what is behind him he lets go, he does not walk on with his head turned back */ if (
        o &&
        !brisk &&
        Math.abs(wrap(Math.atan2(o.x - pos.x, o.z - pos.z) - s.yaw)) > s.reach + (still ? 1.2 : 0.35)
      )
        o = null;
      if (o) {
        o_ = true;
        const dx = o.x - pos.x,
          dz = o.z - pos.z;
        ty = wrap(Math.atan2(dx, dz) - s.yaw);
        tp = Math.atan2(o.y - pos.y - 1.55, Math.max(0.6, Math.hypot(dx, dz)));
        if (talk || hears) {
          if (t > this.avertT) {
            this.avert = !this.avert;
            const m = this.avert ? (talk ? 0.93 : 0.43) : talk ? 3.1 : 7.9;
            this.avertT = t + m * (0.5 + R());
            if (this.avert) {
              this.ay = (R() < 0.5 ? -1 : 1) * (0.2 + R() * 0.2);
              this.ap = -0.05 - R() * 0.14;
            }
          }
          if (this.avert) {
            eyeY = this.ay;
            eyeP = this.ap;
          }
        } else this.avert = false;
      } else if (!s.cine) {
        ty = wrap(cam.yaw - s.yaw);
        tp = cam.pitch * 0.6;
        if (Math.abs(ty) > 1.9) ty = 0;
        share = 0.9;
        /* who stands looks where the camera looks, who runs looks where he goes, and into a bend before the body turns */ const go =
            s.riding || s.aim || s.fight ? 0 : clamp((s.speed - 0.6) / 1.8),
          to = wrap(s.way - s.yaw);
        ty += ((Math.abs(to) > 2.4 ? 0 : clamp(to, -0.4, 0.4)) - ty) * go;
        tp *= 1 - 0.6 * go;
        if (s.riding && !s.aim) {
          /* at the wheel he looks where he will be in a second; backwards over his shoulder */ const back = s.drives < -0.6,
            on = back ? 1 : 0.75 * clamp(Math.abs(s.drives) / 5);
          ty += ((back ? -s.reach : clamp(s.turns * 0.9, -0.7, 0.7)) - ty) * on;
          tp *= 1 - 0.7 * on;
        }
        // nothing to look at: the eyes wander, more when he stands
        if (!s.aim && (this.idleT -= dt) < 0) {
          const away = this.iy === 0 && this.ip === 0;
          this.idleT = away ? 1.4 + R() * 2.2 : still ? 4 + R() * 6 : 7 + R() * 8;
          const wide = still ? 0.5 : 0.14;
          this.iy = away ? (R() < 0.5 ? -1 : 1) * (0.12 + R() * wide) : 0;
          this.ip = away ? (R() - 0.6) * 0.14 : 0;
        }
        if (s.aim) this.iy = this.ip = 0;
        ty += H.yaw || this.iy * (1 - 0.7 * go);
        tp += H.pitch || this.ip * (1 - 0.7 * go);
      }
      ty = clamp(ty, -s.reach, s.reach);
      /* crouched his chin comes up, or he would look at his feet */ if (s.low && !s.aim) tp += 0.2 * (1 - H.duck);
      tp = clamp(tp, -0.5, 0.45);
    }
    // the eyes are there at once, the head follows like a weight on a spring
    if (s.low && !brisk) share *= 1 - 0.8 * H.hush;
    const w = brisk ? 11 : o_ ? 7 : 4.5,
      gy = ty * share,
      gp = tp * share;
    this.hv += (w * w * (gy - this.hy) - 2 * w * this.hv) * dt;
    this.hy += this.hv * dt;
    this.hpv += (w * w * (gp - this.hp) - 2 * w * this.hpv) * dt;
    this.hp += this.hpv * dt;
    // to somebody who greets him he turns his chest as well: that shows from behind
    {
      const a =
        !s.off && !s.riding && t < this.hailT && this.hailer ? wrap(Math.atan2(this.hailer.position.x - pos.x, this.hailer.position.z - pos.z) - s.yaw) : 0;
      const side = s.low && still && !s.aim ? 0 : a * 0.55;
      this.chest += ((Math.abs(a) > (still ? 2.4 : 1.5) ? 0 : clamp(side, -0.45, 0.45)) - this.chest) * e(s.low ? 2 : 4);
      V.turn = this.chest;
    }
    r.lookYaw = this.hy - this.chest * 0.8 - (s.riding ? r.twist : 0);
    r.lookPitch = this.hp + (s.riding ? r.bend * 0.8 : 0);
    r.eyeYaw = clamp(ty - this.hy + eyeY, -0.45, 0.45);
    r.eyePitch = clamp(tp - this.hp + eyeP, -0.35, 0.3);

    // ---- speech: his own words move his mouth, head and hands; the words of others get a nod ----
    const W = senses.words;
    r.talk += ((shared.says === s.voice ? 1 : 0) - r.talk) * e(8);
    if (talk) r.words = W.mouth;
    if (talk && !this.said && s.free && !taken && s.speed < 2.6 && r.crouch + r.kneel < 0.3 && !r.playing() && this.sg === 0) {
      const n = ['talk_a', 'talk_b', 'talk_c', 'talk_d', 'talk_e'].filter((x) => r.lib.clips.has(x));
      if (n.length && R() < 0.5) {
        this.mine = n[Math.floor(R() * n.length)];
        void r.play(this.mine, { upper: true, loop: false, fade: 0.35, fadeOut: 0.5, speed: 0.9 });
      }
    }
    /* bent low a talking hand would point at the ground */ if ((r.crouch + r.kneel > 0.3 || (!talk && this.said)) && this.mine && r.playing(this.mine)) {
      r.stop(true, 0.45);
      this.mine = '';
    }
    if (!talk && !r.playing(this.mine)) this.mine = '';
    this.said = talk;
    if (talk && W.beat > 0.96 && this.nodT > 0.9 && R() < 0.16) this.nod(W.loud ? 0.06 : 0.04, 0.36);
    if (hears) {
      if (!this.heard) this.nods = t + 2 + R() * 3;
      if (t > this.nods) {
        this.nods = t + 4 + R() * 5;
        this.nod(0.08, 0.5);
      }
    } else if (this.heard && !talk && this.partner && this.partner.position.distanceToSquared(pos) < 40 && R() < 0.7) this.nod(0.12, 0.5, 0.15);
    this.heard = hears;
    this.nodT += dt;
    const nu = clamp(this.nodT / this.nodD),
      bump = this.nodT > 0 && nu < 1 ? Math.sin(nu * Math.PI) ** 2 * this.nodA : 0;
    V.nod = bump + (this.wet + sky.dust * out) * 0.1 + this.ache * 0.08;
    V.tilt = talk && W.ask ? 0.05 : 0;
    V.heed = clamp((s.aim ? 0.7 : s.fight ? 0.6 : 0) + (hears ? 0.18 : 0) + (t < this.alarmT ? 0.45 : 0));
    const glad = t < this.smiles ? 0.75 : s.fight || s.hurtT < 6 || this.fear > 0.2 || s.aim ? 0 : this.air > 0.5 || this.cold > 0.5 ? 0.14 : 0.32;
    r.smile += (glad - r.smile) * e(2);

    // ---- hands that are free say something ----
    const can = s.free && !taken && !s.off && !s.riding && !s.fight,
      posture = this.sg === 3 || this.sg === 4;
    if (this.heartAt > 0 && t >= this.heartAt) {
      this.heartAt = -1;
      const near = !!this.hailer && this.hailer.position.distanceToSquared(pos) < 6.2;
      if (can && near && s.speed < 2.4) {
        this.begin(1, 1.5);
        this.nod(0.16, 0.6, 0.3);
      } else {
        if (can && s.speed < 6) this.begin(2, 1);
        this.nod(0.12, 0.45);
      }
    }
    if (this.spent > 0.25) this.hips = 2.6;
    this.hips = still && this.air > 0.4 ? this.hips - dt : 0;
    const want: Sign = !can ? 0 : this.spent > 0.25 || this.hips > 0 ? 3 : this.ache > (this.sg === 4 ? 0.28 : 0.45) && s.speed < 2.6 ? 4 : 0;
    if (want !== this.sg && (this.sg === 0 || posture)) {
      if (!want) this.sEnd = 0;
      else if (this.next !== want) this.begin(want, 1e9);
    }
    // in the cold he rubs his hands now and then; without a reason they stay still
    /* nor while somebody speaks: a hand at his face would be an answer */ if (shared.says) this.habit = Math.max(this.habit, 6);
    if (
      this.sg === 0 &&
      can &&
      still &&
      !s.low &&
      r.crouch + r.kneel < 0.05 &&
      this.cold > 0.4 &&
      this.stood > 3 &&
      !talk &&
      !r.playing() &&
      (this.habit -= dt) < 0
    ) {
      this.habit = 30 + R() * 30;
      this.begin(5, 3.5);
    }
    if (((!still || s.low) && this.sg >= 5) || (this.sg === 1 && s.speed > 3.2)) this.sEnd = 0;
    if (!can && this.sg !== 0) {
      this.next = 0;
      this.sEnd = 0;
      if (this.taken || this.sw < 0.02) this.sg = this.sw = 0;
    } /* something else has his hands now; empty ones sink first, a jump must not snap them down */
    const live = this.sg !== 0 && this.su < this.sEnd;
    this.su += dt;
    this.sw += ((live ? 1 : 0) - this.sw) * e(live ? (this.sg === 1 ? 7 : 5) : can ? 6 : 13);
    if (this.sg !== 0 && !live && this.sw < 0.02) {
      this.sg = this.next;
      this.su = 0;
      this.sEnd = this.nextEnd;
      this.next = 0;
      this.sw = 0;
    }
    const blow = this.sg === 5 ? smooth((this.su - 1.7) / 0.5) * (1 - smooth((this.su - 3.1) / 0.4)) * this.sw : 0;
    V.say.round = blow * 0.85;
    V.say.open = blow * 0.2;
    V.nod += blow * 0.12;
    if (this.sg === 1) V.bow += 0.14 * this.sw;
    V.duck = H.duck;
    r.shiftX = H.x;
    r.shiftY = H.y - 0.05 * H.duck;
  }
  /** His own hands, after everything else that poses him: a gun, a load or a door has them when the palms are not as he left them. Daily life lets idle palms sink, which is not taking them. */
  hands(r: Rig) {
    const P0 = r.palms[0],
      P1 = r.palms[1],
      m0 = this.held && P0.w <= this.w0 + 1e-6 && P0.p.distanceToSquared(this.p0) < 1e-10,
      m1 = this.held && P1.w <= this.w1 + 1e-6 && P1.p.distanceToSquared(this.p1) < 1e-10;
    this.taken = (P0.w > 0.02 && !m0) || (P1.w > 0.02 && !m1);
    if ((this.sg !== 0 || this.hide.w > 0.02) && !this.taken) {
      if (m0) P0.w = 0;
      if (m1) P1.w = 0;
      if (this.sg !== 0) sign(r, this.sg, smooth(this.sw), this.su);
      else lay(r, this.hide);
      this.held = true;
    } else if (this.held) {
      this.held = false;
      if (m0) {
        P0.w = 0;
        P0.elbow = undefined;
      }
      if (m1) {
        P1.w = 0;
        P1.elbow = undefined;
      }
    }
    this.w0 = P0.w;
    this.w1 = P1.w;
    this.p0.copy(P0.p);
    this.p1.copy(P1.p);
  }

  private pick(s: Self, pos: THREE.Vector3, talk: boolean, hears: boolean): THREE.Vector3 | null {
    const t = this.t,
      o = this.at,
      near = (a: At | null, d: number): a is At => !!a && a.position.distanceToSquared(pos) < d * d;
    if (s.lock) return o.copy(s.lock).setY(s.lock.y + 1.5);
    if (t < this.alarmT) return o.copy(this.alarmP);
    if (s.aim) return null;
    if (hears && senses.speaker) return o.copy(senses.speaker.position).setY(senses.speaker.position.y + 1.52);
    if (talk && t < this.partnerT && near(this.partner, 10)) return o.copy(this.partner.position).setY(this.partner.position.y + 1.52);
    if (t < this.hailT && near(this.hailer, 12)) return o.copy(this.hailer.position).setY(this.hailer.position.y + 1.5);
    if (this.hide.at) return o.copy(this.hide.at);
    if (s.use) return o.copy(s.use).setY(s.use.y + 1.2);
    if (t < this.carT && this.car) return o.copy(this.car.position).setY(this.car.position.y + 1);
    if (t < this.seenT && near(this.seen, 14)) return o.copy(this.seen.position).setY(this.seen.position.y + (senses.sights.has(this.seen) ? 0.6 : 1.5));
    return null;
  }
  /** A car that comes fast and close: he looks at it, and when it nearly touches him he starts away from it. */
  private cars(pos: THREE.Vector3, s: Self, V: Rig['vital']) {
    const t = this.t,
      mine = this.g.player.vehicle;
    let best: At | null = null,
      soon = 1.7;
    for (const v of vehicles(this.g)) {
      const sp = Math.abs(v.speed);
      if (sp < 5 || v === mine) continue;
      const px = v.position.x - pos.x,
        pz = v.position.z - pos.z,
        d2 = px * px + pz * pz;
      if (d2 > 400 || Math.abs(v.position.y - pos.y) > 3) continue;
      const f = v.speed < 0 ? -1 : 1,
        vx = Math.sin(v.yaw) * sp * f,
        vz = Math.cos(v.yaw) * sp * f,
        tc = -(px * vx + pz * vz) / (sp * sp);
      if (tc < -0.15 || tc > soon) continue;
      const mx = px + vx * tc,
        mz = pz + vz * tc,
        miss = Math.hypot(mx, mz);
      if (miss > 4) continue;
      soon = tc;
      best = v;
      if (miss < 2.4 && tc < 0.4 && !s.riding && t > this.carT - 0.2 && this.car !== v) {
        const sn = Math.sin(s.yaw),
          cs = Math.cos(s.yaw);
        V.startle(px * cs - pz * sn, px * sn + pz * cs, clamp(0.35 + sp / 30) * this.calm);
        this.fear = Math.min(1, this.fear + 0.3);
        this.calm *= 0.7;
        this.car = v;
        this.carT = t + 1.3;
      }
    }
    if (best && !s.riding) {
      this.car = best;
      this.carT = Math.max(this.carT, t + 0.9);
    }
  }
  /** What his hiding goes by. */
  private about(s: Self, pos: THREE.Vector3, still: boolean, turns: number): Around {
    return {
      on: s.low && !s.off && !s.aim && !s.cine && !s.lock && !s.riding,
      still,
      free: s.free && !this.taken && this.sg === 0 && !s.fight,
      yaw: s.yaw,
      turns,
      pos,
      foe: this.foe,
      wall: this.wall,
    };
  }
  private wall = (side: number, at: THREE.Vector3, out: THREE.Vector3) => {
    const p = this.g.player.position,
      yaw = this.self.yaw;
    for (const a of [0.75, 1.15]) {
      const hit = this.g.physics.raycast(_a.set(p.x, p.y + 0.74, p.z), _b.set(Math.sin(yaw + side * a), 0, Math.cos(yaw + side * a)), 0.85);
      if (!hit || Math.abs(hit.normal.y) > 0.3 || hit.dist < 0.25) continue;
      at.copy(hit.point);
      out.copy(hit.normal);
      return true;
    }
    return false;
  };
  /** Who is close in front of him gets a look, not a stare; his wolf now and then. */
  private scan(pos: THREE.Vector3, s: Self) {
    const t = this.t,
      list = this.g.npcs?.list;
    this.foe = null;
    if (s.low && Array.isArray(list)) {
      let far = 34 * 34;
      for (const n of list) {
        const d = n.hostile && !n.down ? n.position.distanceToSquared(pos) : 1e9;
        if (d < far) {
          far = d;
          this.foe = n;
        }
      }
    }
    if (t < this.nextSee || !Array.isArray(list) || s.riding) return;
    let best: At | null = null,
      bd = 12;
    for (const n of list) {
      if (n.down || (n === this.last && t < this.againT)) continue;
      const dx = n.position.x - pos.x,
        dz = n.position.z - pos.z,
        d2 = dx * dx + dz * dz;
      if (d2 > bd || d2 < 0.1 || Math.abs(wrap(Math.atan2(dx, dz) - s.yaw)) > 1.35) continue;
      bd = d2;
      best = n;
    }
    if (!best) for (const w of senses.sights) if (w.position.distanceToSquared(pos) < 100 && R() < 0.25) best = w;
    if (best) {
      this.seen = this.last = best;
      this.seenT = t + 0.9 + R() * 1.1;
      this.againT = t + 12;
      this.nextSee = this.seenT + 4 + R() * 5;
      if (!this.partner || t > this.partnerT) {
        this.partner = best;
        this.partnerT = t + 4;
      }
    }
  }
  /** Twice a second: is there a roof over him, how cold is it, does sun, dust or rain get into his eyes. */
  private weather(pos: THREE.Vector3, s: Self) {
    this.skyT = 0.5;
    const g = this.g,
      sky = g.sky,
      hit = g.physics.raycast(_a.set(pos.x, pos.y + 1.9, pos.z), UP, 14);
    this.open += ((hit || s.riding ? 0 : 1) - this.open) * 0.3;
    const L = sky.look,
      fall = Math.max(sky.rain, sky.snow);
    this.wet += (fall * this.open - this.wet) * 0.15;
    senses.chill = clamp(smooth((L.cold - 0.45) / 0.5) * 0.6 + sky.wind * L.cold * 0.35 + sky.snow * 0.25 + sky.night * L.cold * 0.15);
    const el = sky.sunDir.y,
      low = smooth((el - 0.03) / 0.1) * (1 - smooth((el - 0.3) / 0.5)),
      face = Math.max(0, Math.sin(s.yaw + this.hy) * sky.sunDir.x + Math.cos(s.yaw + this.hy) * sky.sunDir.z);
    this.glare = Math.max(low * face * 0.45 * (1 - sky.night), smooth((sky.dust - 0.2) / 0.5) * 0.7, fall * 0.35, sky.snow * sky.wind);
  }
}
