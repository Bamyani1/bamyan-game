import { digits, type Pair } from '../../../core/read';
import * as THREE from 'three';
import type { Rig } from '../../../actors/rig';
import type { Spot } from '../../kit';
import type { Info } from '../act';
import { Hands, V, ease } from '../hands';
import { Meet } from './meet';
/** Metres of sound in a second, in the thin cool air of 2,600 metres. */
const SOUND = 335,
  WANT = 3;
/** The old caves of Qal'ah-ye Ghamay answer. Clap, listen how long it takes, walk and clap again: an old man measures his valley that way. */
export class Echo extends Meet {
  info: Info = {
    id: 'echo',
    title: 'The caves answer',
    dari: 'مغاره‌ها جواب می‌دهند',
    icon: 'cave',
    note: ["The caves at Qal'ah-ye Ghamay give every sound back.", 'مغاره‌های قلعه غمی هر صدا را پس می‌دهد.'],
    hours: [6.5, 19],
  };
  locks = false;
  r = 2.6;
  room: [number, number] = [1.8, 0.8];
  /** metres to the caves for each clap that counted */ marks: number[] = [];
  private wait: { t: number; at: number; call: boolean }[] = [];
  private last: Pair | null = null;
  private hand = -1;
  private wall = V(0, 0, 0);
  private rest = 0;
  private place: Spot | null = null;
  private far = 0;
  /** The steep slope with the caves, and a level place some way in front of it that sees it. */
  find(): Spot {
    const w = this.g.world,
      x = -3808,
      z = 299,
      here = { x, z, y: w.heightAt(x, z), yaw: 0 };
    if (this.place) return this.place;
    if (!w.known(x, z)) return here;
    let bs = -1e9;
    for (let a = -150; a <= 150; a += 6)
      for (let b = -150; b <= 150; b += 6) {
        const s = w.slopeAt(x + a, z + b),
          v = Math.min(s, 1.5) * 60 - Math.hypot(a, b) * 0.35;
        if (v > bs) {
          bs = v;
          this.wall.set(x + a, w.heightAt(x + a, z + b) + 3, z + b);
        }
      }
    let best: Spot | null = null;
    bs = 1e9;
    const W = this.wall;
    for (let i = 0; i < 48; i++)
      for (let d = 45; d < 130; d += 6) {
        const X = W.x + Math.sin(i * 0.131) * d,
          Z = W.z + Math.cos(i * 0.131) * d;
        if (!w.known(X, Z) || w.slopeAt(X, Z) > 0.22 || w.wetAt(X, Z) > 0.1 || w.fieldAt(X, Z) > 0.4 || w.roadAt(X, Z) > 0.2) continue;
        const y = w.heightAt(X, Z) + 1.6;
        let sees = true;
        for (let k = 1; k < 9 && sees; k++) {
          const f = k / 10;
          if (w.heightAt(X + (W.x - X) * f, Z + (W.z - Z) * f) > y + (W.y - y) * f) sees = false;
        }
        if (!sees || y > W.y + 4) continue;
        const sc = Math.abs(d - 75) * 0.2 + w.slopeAt(X, Z) * 40;
        if (sc < bs) {
          bs = sc;
          best = { x: X, z: Z, y: y - 1.6, yaw: Math.atan2(W.x - X, W.z - Z) };
        }
      }
    if (!best) return here;
    const s = this.L.clearing('echo_man', best.x, best.z);
    return (this.place = { ...s, yaw: Math.atan2(W.x - s.x, W.z - s.z) });
  }
  label(): Pair {
    return this.mem.n ? ['Sit with the old man and listen', 'پیش پیرمرد بشین و گوش بگیر'] : ['Ask what he is listening to', 'پرسان کن که چی را گوش می‌گیرد'];
  }
  build() {
    const m = this.person('elder_man', 'The man who listens', -1.3, 0.5, 0.25, 'sit_ground', 103);
    m.brain = () => {
      m.ts = 0;
    };
    void this.prop('carpet_flat', -1.3, 0.015, 0.5, 0.2, 0.62);
  }
  private away() {
    const p = this.g.player.position;
    return Math.hypot(p.x - this.wall.x, p.z - this.wall.z);
  }
  begin() {
    this.marks = [];
    this.wait = [];
    this.last = null;
    this.hand = -1;
    this.rest = 0;
    this.far = 0;
    void this.g.ui.say(
      'The man who listens',
      this.mem.n
        ? ['It is you again! Clap your hands, the caves will answer.', 'باز تو استی! چک‌چک کن، مغاره‌ها جواب می‌دهند.']
        : [
            'I am listening to the caves. Clap once and count. The further away you are, the later they answer.',
            'مغاره‌ها را گوش می‌کنم. یک بار چک‌چک کن و حساب کن. هر قدر دورتر باشی، دیرتر جواب می‌دهند.',
          ],
      undefined,
      4.6,
    );
  }
  tick(dt: number) {
    const g = this.g,
      i = g.input,
      p = g.player.position,
      d = this.away();
    if (this.hand >= 0 && (this.hand += dt / 0.5) > 1) this.hand = -1;
    this.rest -= dt;
    if (this.rest <= 0 && (i.pressed('KeyE') || i.pressed('KeyQ'))) {
      const call = i.pressed('KeyQ');
      this.rest = 1.5;
      this.wait.push({ t: (2 * d) / SOUND, at: d, call });
      if (call) void g.ui.say('Jan Mohsen', 'Salaam!', 'سلام!', 0.9);
      else {
        this.hand = 0;
        g.audio.play('clap', { pos: p, vol: 1 });
      }
    }
    for (const o of this.wait) if ((o.t -= dt) <= 0) this.answer(o);
    this.wait = this.wait.filter((o) => o.t > 0);
    this.far = Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > 120 ? this.far + dt : 0;
    if (this.far > 2) {
      this.L.stop();
      return;
    }
    if (this.marks.length >= WANT && !this.wait.length && this.rest < -0.6) {
      this.finish();
      return;
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note: this.last ?? ['Clap and listen', 'کف بزن و گوش بگیر'],
      rows: this.marks.map((m) => ({ t: `${Math.round(m)} m away`, r: `${((2 * m) / SOUND).toFixed(2)} seconds` })),
      main: ['E', ['Clap', 'کف بزن']],
      keys: [
        ['Q', ['Call', 'صدا کن']],
        ['X', ['Leave', 'برو']],
      ],
    });
  }
  private answer(o: { at: number; call: boolean }) {
    const v = Math.min(0.8, 30 / o.at);
    if (o.call) {
      void this.g.ui.say('The caves', o.at > 60 ? ['... laam! ... aam ...', '... لام! ... ام ...'] : ['laam!', 'لام!'], undefined, 1.3);
      this.last = ['The caves answer. Clap, then you can measure the time', 'مغاره‌ها جواب می‌دهند. کف بزن، باز وقت را اندازه کرده می‌توانی'];
    } else {
      this.g.audio.play('clap', { pos: this.wall, vol: 1, ref: 30, rate: 0.93 } as never);
      void v;
    }
    if (o.call) return;
    if (this.marks.some((m) => Math.abs(m - o.at) < 14)) {
      this.last = ['The same answer. Walk twenty steps nearer or further away', 'همان جواب. بیست قدم نزدیک‌تر یا دورتر برو'];
      return;
    }
    this.marks.push(o.at);
    this.last =
      this.marks.length < WANT
        ? [`${((2 * o.at) / SOUND).toFixed(2)} seconds. Now from another place`, `${digits(((2 * o.at) / SOUND).toFixed(2))} ثانیه. حالا از یک جای دیگر`]
        : ['Three places, three answers', 'سه جای، سه جواب'];
  }
  private finish() {
    const n = this.mem.n;
    this.remember();
    this.L.friend('The man who listens', 1);
    this.L.rest(5);
    if (!n) {
      this.L.put('naan', 1);
      this.g.ui.toast(['Naan', 'نان'], ['A present from the man who listens. It is in your bag.', 'تحفه همان مردی که گوش می‌گیرد. در خریطه‌ات است.']);
    }
    void this.g.ui.say(
      'The man who listens',
      n
        ? ['My eyes are weak now. But my ears still know how wide this valley is.', 'چشم‌هایم حالا ضعیف است. مگر گوش‌هایم هنوز می‌فهمد این دره چقدر پهن است.']
        : [
            'See, you have measured the valley with your hands. My father taught me that.',
            'دیدی، دره را با دست‌هایت اندازه کردی. این را پدرم به مه یاد داده بود.',
          ],
      undefined,
      5,
    );
    this.L.stop();
  }
  pose(_r: Rig, h: Hands) {
    if (this.hand < 0) return;
    const k = this.hand < 0.3 ? 1 - ease(this.hand / 0.3) : ease((this.hand - 0.3) / 0.7);
    for (const s of [0, 1]) {
      const q = s ? -1 : 1;
      h.body(s, V(q * (0.02 + 0.2 * k), 1.3, 0.34), { f: V(-q * 0.2, 0.7, 0.6), n: V(-q, 0, 0), grip: 0.05, quick: 34 });
    }
  }
}
