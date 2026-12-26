import * as THREE from 'three';
import type { NpcModel } from '../../../core/types';
import type { Person } from '../../../actors/person';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import { Act, type Info } from '../act';
import { Hands, V, clamp } from '../hands';
import { gap, housesBy, inside, treesBy } from './land';
import { digits, type Pair } from '../../../core/read';
/** Who stands in the picture: place across, and how long they keep still. */
const FOLK: { m: NpcModel; n: string; x: number; tall: number; still: [number, number]; runs?: boolean }[] = [
  { m: 'boy', n: 'The son', x: 1.5, tall: 1.2, still: [2.2, 4], runs: true },
  { m: 'man_c', n: 'The father', x: 0.8, tall: 1.68, still: [6, 12] },
  { m: 'woman_c', n: 'The grandmother', x: 0.05, tall: 1.5, still: [4, 8] },
  { m: 'woman_a', n: 'The mother', x: -0.7, tall: 1.6, still: [5, 9] },
  { m: 'boy', n: 'The nephew', x: -1.4, tall: 1.2, still: [2.6, 5], runs: true },
];
const SHOTS = 3,
  AWAY = 6.2;
interface Sitter {
  p: Person;
  f: (typeof FOLK)[0];
  t: number;
  at: 'still' | 'away' | 'out';
  turn: number;
  x: number;
  z: number;
  home: THREE.Vector3;
}
/** A family on its day out at the lake wants to be in one picture, all five of them, with their eyes on the camera. */
export class Family extends Act {
  info: Info = {
    id: 'family',
    title: 'A picture for the family',
    dari: 'عکس خانوادگی',
    icon: 'camera',
    note: [
      'A family at the viewpoint of Band-e Amir wants one picture with everybody in it. Call them, wait for the boys, and take it at the right moment. Up to 30 afghani a picture.',
      'یک فامیل در جای تماشای بند امیر یک عکس می‌خواهد که همه در آن باشند. صدایشان کن، منتظر بچه‌ها باش و سر وقت بزن. هر عکس تا ۳۰ افغانی.',
    ],
    hours: [7, 18],
  };
  r = 2.6;
  room: [number, number] = [3.5, 5];
  sight = 130;
  folk: Sitter[] = [];
  n = 0;
  best = 0;
  private earned = 0;
  private cx = 0;
  private cz = 0;
  private fov = 44;
  private t = 0;
  private call = 0;
  private flash: HTMLDivElement | null = null;
  private wait = 0;
  /** what the last look through the camera showed */ seen = { inn: 0, eyes: 0, size: 0 };
  protected spent: Pair = ['The family has its pictures', 'فامیل عکس‌هایش را دارد'];
  label(): Pair {
    return ['Take a family picture', 'از فامیل عکس بگیر'];
  }
  /** Near the view point of the open map, where the ground is even, no house, tent or tree stands between them or close by, and most of the lake lies behind the family. */
  find(): Spot {
    const w = this.g.world,
      x = 601,
      z = 18636,
      here = { x, z, y: w.heightAt(x, z), yaw: 0 };
    if (this.place) return this.place;
    if (!w.known(x, z)) return here;
    const tents = (w.amir?.points ?? [])
        .filter((p) => p.k === 'yurt')
        .map((p) => ({ p: [p.x - 3, p.z - 3, p.x + 3, p.z - 3, p.x + 3, p.z + 3, p.x - 3, p.z + 3] })),
      homes = [...housesBy(w, x, z, 170), ...tents],
      trunks = treesBy(w, x, z, 90);
    let bs = -1e9,
      best: Spot | null = null;
    for (let q = 0; q < 60; q += 5)
      for (let i = 0; i < 12; i++) {
        const X = x + Math.sin(i * 0.5236) * q,
          Z = z + Math.cos(i * 0.5236) * q,
          y = w.heightAt(X, Z);
        if (w.wetAt(X, Z) > 0.2) continue;
        for (let k = 0; k < 16; k++) {
          const a = k * 0.3927,
            s = Math.sin(a),
            c = Math.cos(a);
          let ok = true;
          for (const d of [1, 3, 5, 6.2, 8])
            for (const o of [-1.8, 0, 1.8]) {
              const px = X + s * d + c * o,
                pz = Z + c * d - s * o;
              if (w.wetAt(px, pz) > 0.2 || Math.abs(w.heightAt(px, pz) - y) > 0.12 * d + 0.25 || w.roadAt(px, pz) > 0.3) ok = false;
            }
          /* from where he can step back to where the boys run */ for (let d = -2; ok && d <= 9; d++) {
            const px = X + s * d,
              pz = Z + c * d;
            if (gap(homes, { x: px, z: pz }) < 4 || trunks.some((t) => Math.hypot(t[0] - px, t[1] - pz) < 3)) ok = false;
          }
          if (!ok) continue;
          let sc = -q * 0.12;
          /* no wall behind them either */ for (let d = 12; d < 60; d += 4)
            for (const o of [-0.3, 0, 0.3]) if (inside(homes, { x: X + s * d + c * o * d, z: Z + c * d - s * o * d })) sc -= 2;
          for (let d = 14; d < 260; d += 8) {
            const px = X + s * d,
              pz = Z + c * d;
            if (w.wetAt(px, pz) > 0.5) sc += 1;
            else if (w.heightAt(px, pz) > y + 1 + d * 0.02) sc -= 1.5;
          }
          if (sc > bs) {
            bs = sc;
            best = { x: X, z: Z, y, yaw: a };
          }
        }
      }
    if (!best) return here;
    this.g.world.clear.push([best.x + Math.sin(best.yaw) * AWAY, best.z + Math.cos(best.yaw) * AWAY, 3]);
    return (this.place = best);
  }
  private place: Spot | null = null;
  build() {
    this.n = this.best = 0;
    this.folk = FOLK.map((f, i) => {
      const p = this.person(f.m, f.n, f.x, AWAY + (i % 2) * 0.12, Math.PI, undefined, i === 4 ? 102 : 0),
        s: Sitter = { p, f, t: 1 + i, at: 'still', turn: 0, x: f.x, z: AWAY, home: p.position.clone() };
      p.brain = (dt) => this.mind(s, dt);
      return s;
    });
  }
  /** Everybody has something else to look at after a while; the boys run off. */
  private mind(s: Sitter, dt: number) {
    const p = s.p;
    p.ts = 0;
    s.t -= dt;
    if (!this.on) return;
    const near = Math.hypot(p.position.x - s.home.x, p.position.z - s.home.z);
    if (s.t < 0) {
      if (s.at === 'still') {
        s.at = s.f.runs && Math.random() < 0.55 ? 'out' : 'away';
        s.t = 1.6 + Math.random() * 2.2;
        s.turn = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.2);
        if (s.at === 'out') {
          const a = this.w(s.f.x + Math.sign(s.f.x) * (1.4 + Math.random() * 1.6), 0, AWAY + Math.random() * 1.5, _v);
          s.x = a.x;
          s.z = a.z;
        }
      } else {
        s.at = 'still';
        s.t = this.hold(s);
      }
    }
    if (s.at === 'out') {
      p.tx = s.x;
      p.tz = s.z;
      p.ts = Math.hypot(p.position.x - s.x, p.position.z - s.z) > 0.4 ? 2.6 : 0;
    } else if (near > 0.3) {
      p.tx = s.home.x;
      p.tz = s.home.z;
      p.ts = near > 1 ? 2.8 : 1.2;
    } else {
      const want = this.spot.yaw + Math.PI + (s.at === 'away' ? s.turn : 0),
        d = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw));
      p.yaw += d * (1 - Math.exp(-6 * dt));
    }
  }
  private hold(s: Sitter) {
    const [a, b] = s.f.still;
    return a + Math.random() * (b - a);
  }
  /** Looks at the camera now. */ private eyes(s: Sitter) {
    const d = this.spot.yaw + Math.PI - s.p.yaw;
    return s.at === 'still' && Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < 0.35;
  }
  begin() {
    this.cx = 1.6;
    this.cz = -0.6;
    this.t = this.wait = this.call = 0;
    this.earned = 0;
    this.frame(0.9);
    void this.g.ui.say(
      'The father',
      ['Please take a picture of us. All five of us, with the waterfall behind us.', 'لطفاً یک عکس ما را بگیر. هر پنج نفر ما، با آبشار پشت سر ما.'],
      undefined,
      4.2,
    );
  }
  private frame(dur: number) {
    /* seen from his own place he is not in his own picture */ this.L.hero.camera.eyes = Math.hypot(this.cx, this.cz + 0.4) < 0.9;
    const e = this.w(this.cx, 1.56, 0.45 + this.cz, _a),
      t = this.w(this.cx * 0.55, 1.12, AWAY, _b);
    t.y = this.folk.reduce((a, s) => a + s.home.y, 0) / this.folk.length + 1.12;
    this.L.view(e.clone(), t.clone(), this.fov, dur);
  }
  /** How the picture would be now. */
  private judge() {
    const c = this.g.camera;
    c.updateMatrixWorld();
    let inn = 0,
      eyes = 0,
      lo = 9,
      hi = -9;
    for (const s of this.folk) {
      _v.copy(s.p.position)
        .setY(s.p.position.y + s.f.tall)
        .project(c);
      const f = _b
        .copy(s.p.position)
        .setY(s.p.position.y + 0.1)
        .project(c);
      if (Math.abs(_v.x) < 0.9 && Math.abs(_v.y) < 0.9 && f.y > -1.02 && _v.z < 1) {
        inn++;
        if (this.eyes(s)) eyes++;
      }
      lo = Math.min(lo, _v.x);
      hi = Math.max(hi, _v.x);
    }
    this.seen = { inn, eyes, size: (hi - lo) / 2 };
  }
  tick(dt: number) {
    const i = this.g.input,
      g = this.g;
    this.t += dt;
    this.call -= dt;
    this.wait -= dt;
    const x = (i.down('KeyA') ? 1 : 0) - (i.down('KeyD') ? 1 : 0),
      z = (i.down('KeyW') ? 1 : 0) - (i.down('KeyS') ? 1 : 0);
    if (this.t > 0.95 && (x || z)) {
      this.cx = clamp(this.cx + x * dt * 1.1, -2.2, 2.2);
      this.cz = clamp(this.cz + z * dt * 1.1, -1.6, 2.4);
      this.frame(0.02);
    }
    if (i.pressed('KeyQ') && this.call <= 0) {
      this.call = 6.5;
      void g.ui.say(
        'Jan Mohsen',
        (
          [
            ['Everybody, look here!', 'همه اینجا را ببینین!'],
            ['One, two, three, look at me!', 'یک، دو، سه، طرف مه ببینین!'],
            ['Whoever looks away washes the dishes!', 'هر کس طرف دیگر دید، ظرف‌ها را می‌شوید!'],
          ] as Pair[]
        )[Math.floor(Math.random() * 3)],
        undefined,
        1.8,
      );
      for (const s of this.folk) {
        s.at = 'still';
        /* the boys come running, stand for a moment and are gone */ s.t = s.f.runs ? 1.7 + Math.random() * 0.9 : 1.6 + this.hold(s) * 0.75;
      }
    }
    this.judge();
    const S = this.seen;
    if (i.pressed('KeyE') && this.t > 1 && this.wait <= 0) {
      this.shoot();
      if (!this.on) return;
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note: [
        `Picture ${Math.min(SHOTS, this.n + 1)} of ${SHOTS}. ${S.inn < 5 ? `${S.inn} of 5 in the picture` : S.size < 0.36 ? 'All five, but too small. Go closer' : `${S.eyes} of 5 looking at you`}`,
        `عکس ${digits(Math.min(SHOTS, this.n + 1))} از ${digits(SHOTS)}. ${S.inn < 5 ? `${digits(S.inn)} از ۵ نفر در عکس است` : S.size < 0.36 ? 'هر پنج استند، مگر خرد. نزدیک‌تر برو' : `${digits(S.eyes)} از ۵ نفر طرفت سیل می‌کند`}`,
      ],
      main: ['E', ['Take the picture', 'عکس بگیر']],
      keys: [
        ['A D', ['Step aside', 'پس شو']],
        ['W S', ['Closer, back', 'نزدیک، دور']],
        ['Q', this.call > 0 ? ["They've already heard you", 'همین حالا شنیدندت'] : ['Look here!', 'اینجا سیل کنید!']],
        ['X', ['Leave', 'برو']],
      ],
    });
  }
  private shoot() {
    const g = this.g,
      { inn, eyes, size } = this.seen,
      pay = inn < 5 ? 5 : 10 + eyes * 2 + (eyes === 5 ? 5 : 0) + (size >= 0.36 ? 5 : 0);
    this.wait = 2.6;
    this.n++;
    this.best = Math.max(this.best, pay);
    this.earned += pay;
    this.blink();
    g.audio.play('ui_click', { vol: 1, rate: 0.7 });
    this.L.pay(pay);
    this.L.rest(-0.3);
    void g.ui.say(
      inn < 5 ? 'The mother' : eyes === 5 ? 'The grandmother' : 'The father',
      inn < 5
        ? ["Someone's missing from this picture!", 'در این عکس یک کس نیست!']
        : eyes === 5
          ? ["Everybody's looking, even my son! This one goes on the wall.", 'همه سیل می‌کنند، حتی بچیم! این را در دیوار می‌زنیم.']
          : eyes > 2
            ? ['Good, good. But one of us is looking away.', 'خوب، خوب است. مگر یکی ما طرف دیگر سیل می‌کند.']
            : ["Nobody's looking at the camera!", 'هیچ کس طرف کمره سیل نمی‌کند!'],
      undefined,
      3,
    );
    if (this.n < SHOTS) return;
    this.closed = true;
    this.L.done('family', this.best);
    this.L.friend('The father', 1);
    g.ui.toast(
      [this.info.title, this.info.dari],
      [`${this.earned} afghani for ${SHOTS} pictures.`, `${digits(this.earned)} افغانی برای ${digits(SHOTS)} عکس.`],
    );
    this.L.stop();
  }
  /** The shutter: the picture goes dark for a moment. */
  private blink() {
    const d = (this.flash ??= document.createElement('div'));
    d.style.cssText = 'position:fixed;inset:0;background:#000;pointer-events:none;z-index:5;opacity:.85;transition:opacity .35s';
    document.body.append(d);
    requestAnimationFrame(() => requestAnimationFrame(() => (d.style.opacity = '0')));
    setTimeout(() => d.remove(), 450);
  }
  pose(_r: Rig, h: Hands) {
    h.look = 0;
    for (const s of [0, 1]) {
      const q = s ? -1 : 1;
      h.body(s, V(q * 0.09, 1.5, 0.34), { f: V(-q * 0.2, 0.9, 0.3), n: V(-q * 0.6, 0, -0.7), grip: 0.7 });
    }
  }
  end() {
    this.flash?.remove();
    this.L.hero.camera.eyes = false;
  }
  hide() {
    this.folk = [];
    super.hide();
  }
}
const _v = new THREE.Vector3(),
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3();
