import * as THREE from 'three';
import { nicheAt } from '../../../world/heritage/kakrak.shape';
import type { Spot } from '../../kit';
import type { Info } from '../act';
import { housesBy, middle, treesBy } from '../far/land';
import { V } from '../hands';
import { Meet } from './meet';
import { readTime, digits, type Pair } from '../../../core/read';
/** What he tells, one story for a visit. Facts: Encyclopaedia Iranica, "Kakrak (site)" (a standing Buddha of about six metres, paintings of one cave taken down in 1930 and brought to Kabul and Paris, painted from the end of the seventh to the middle of the eighth century, the figure destroyed in 2001). */
const TALES: Pair[][] = [
  [
    [
      'Up there in the niche stood a statue, like the two big ones in the town, only smaller. As tall as four men.',
      'آن بالا در طاق یک مجسمه ایستاده بود، مثل آن دو مجسمه کلان شهر، مگر خردتر. به بلندی چار آدم.',
    ],
    ['It looked over our fields for thirteen hundred years. In 2001 it was destroyed.', 'هزار و سه صد سال کشت‌های ما را سیل می‌کرد. در سال ۲۰۰۱ ویرانش کردند.'],
    ['Now the niche is empty. But everybody who passes still looks up.', 'حالا طاق خالی است. مگر هر کس که تیر می‌شود، هنوز بالا را سیل می‌کند.'],
  ],
  [
    [
      'You came back. Good, then I will tell you the rest. One cave up there was painted. The whole ceiling was full of circles.',
      'پس آمدی. خوب شد، باقی‌اش را هم می‌گویم. یک مغاره آن بالا نقاشی داشت. تمام سقفش پر از دایره بود.',
    ],
    [
      'In 1930 people came from France and took the paintings down, piece by piece. Some went to Kabul, some to Paris.',
      'در سال ۱۹۳۰ مردم از فرانسه آمدند و نقاشی‌ها را توته توته کندند. بعضی به کابل رفت، بعضی به پاریس.',
    ],
    ['So a part of Kakrak is in Paris now. I have never been there.', 'حالا یک توته ککرک در پاریس است. مه خودم هیچ آنجا نرفته‌ام.'],
  ],
  [
    ['I have told you everything I know. Today we only sit.', 'هر چی می‌فهمیدم برایت گفتم. امروز فقط می‌شینیم.'],
    ['Do you hear the water? It was here before the statue, and before us.', 'صدای آب را می‌شنوی؟ پیش از مجسمه هم بود، پیش از ما هم بود.'],
  ],
];
/** The old man opposite the empty niche of Kakrak: sit down beside him and look where he looks. */
export class Niche extends Meet {
  info: Info = {
    id: 'niche',
    title: 'The man opposite the niche',
    dari: 'مرد روبه‌روی طاق',
    icon: 'view',
    note: ['An old man in Kakrak looks at an empty niche.', 'یک پیرمرد در ککرک طرف یک طاق خالی سیل می‌کند.'],
    hours: [7, 18.5],
  };
  r = 2.4;
  room: [number, number] = [2, 0.4];
  i = 0;
  private t = 0;
  private to = V(2065, 46, 1746);
  sight = 460;
  within = 460;
  private place: Spot | null = null;
  private end_ = false;
  /** A level place in front of the cliff that sees the niche between the trees. */
  find(): Spot {
    const w = this.g.world,
      x = 2064,
      z = 1746,
      here = { x, z, y: w.heightAt(x, z), yaw: 0 };
    if (this.place) return this.place;
    if (!w.known(x, z)) return here;
    const c = nicheAt((X, Z) => w.heightAt(X, Z));
    this.to.set(c.x, c.y, c.z);
    const T = treesBy(w, c.x, c.z, 120),
      H = housesBy(w, c.x, c.z, 140).map((b) => middle(b.p)),
      a0 = Math.atan2(c.nx, c.nz);
    let best = here,
      bs = 1e9;
    for (let k = -16; k <= 16; k++)
      for (let d = 34; d < 100; d += 4) {
        const a = a0 + k * 0.055,
          sx = Math.sin(a),
          sz = Math.cos(a),
          X = c.x + sx * d,
          Z = c.z + sz * d;
        if (!w.known(X, Z) || w.slopeAt(X, Z) > 0.3 || w.wetAt(X, Z) > 0.1 || w.roadAt(X, Z) > 0.2) continue;
        let n = 0;
        for (const t of T) {
          const u = (t[0] - c.x) * sx + (t[1] - c.z) * sz,
            v = Math.abs((t[0] - c.x) * sz - (t[1] - c.z) * sx);
          if (u > 2 && u < d + 4 && v < 5) n += 1 - v / 6;
        }
        for (const h of H) if (Math.hypot(h.x - X, h.z - Z) < 13) n += 4;
        const y = w.heightAt(X, Z) + 1.3;
        for (let f = 0.1; f < 0.95; f += 0.1) if (w.heightAt(X - sx * d * f, Z - sz * d * f) > y + (this.to.y - y) * f - 0.4) n += 3;
        const sc = n * 10 + Math.abs(k) * 0.3 + Math.abs(d - 48) * 0.12 + w.fieldAt(X, Z) * 4 + w.slopeAt(X, Z) * 12;
        if (sc < bs) {
          bs = sc;
          best = { x: X, z: Z, y: w.heightAt(X, Z), yaw: a + Math.PI };
        }
      }
    w.clear.push([best.x, best.z, 3.2]);
    return (this.place = best);
  }
  label(): Pair {
    return this.mem.n ? ['Sit down with him again', 'باز پیشش بشین'] : ['Sit down beside the old man', 'پهلوی پیرمرد بشین'];
  }
  build() {
    const m = this.person('elder_man', 'The old man of Kakrak', 1.15, 0.05, 0, 'sit_ground', 105);
    m.brain = () => {
      m.ts = 0;
    };
    void this.prop('carpet_flat', 0.55, 0.014, 0.05, 1.57, 1.25);
  }
  private get tale() {
    return TALES[Math.min(this.mem.n, TALES.length - 1)];
  }
  begin() {
    this.i = 0;
    this.end_ = false;
    this.at = { x: 0, z: 0, yaw: 0 };
    void this.g.player.play('sit_ground', { loop: true });
    this.g.audio.music(null);
    this.tell();
  }
  private tell() {
    const s = this.tale[this.i];
    this.t = Math.max(4, 0.8 + readTime(...s));
    this.g.ui.hush();
    void this.g.ui.say('The old man of Kakrak', s);
    const q = this.to,
      e = this.w(0.5, 1.9, -2.6);
    if (this.i === 0) {
      const d = _v.subVectors(q, e),
        k = 12 / d.length();
      this.L.view(
        e,
        e
          .clone()
          .addScaledVector(d, k)
          .setY(e.y + d.y * k * 0.72 - 0.1),
        50,
        1.6,
      );
    } else if (this.i === 1) {
      const d = _v.subVectors(q, e),
        l = d.length();
      this.L.view(
        e
          .clone()
          .addScaledVector(d, Math.max(0, 1 - 21 / l))
          .setY(q.y - 2),
        q.clone(),
        34,
        this.t - 0.6,
      );
    } else this.L.view(this.w(-1.9, 1.35, 2.2), this.w(0.55, 0.75, 0), 40, 1.8);
  }
  tick(dt: number) {
    this.t -= dt;
    this.L.rest(dt * 0.5);
    this.g.player.heal(dt * 2);
    if (this.t < 0 || (this.g.input.pressed('KeyE') && this.t < 100)) {
      if (++this.i >= this.tale.length) {
        this.finish();
        return;
      }
      this.tell();
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note: [`Energy ${Math.round(this.L.energy)} of 100`, `زور ${digits(Math.round(this.L.energy))} از ۱۰۰`],
      main: ['E', this.i + 1 < this.tale.length ? ['Go on', 'پیش برو'] : ['Thank him', 'تشکر کن']],
      keys: [['X', ['Get up', 'بخیز']]],
    });
  }
  private finish() {
    this.end_ = true;
    this.remember();
    this.L.friend('The old man of Kakrak', 1);
    this.L.stop();
  }
  end() {
    this.g.audio.music('explore');
    if (this.end_)
      void this.g.ui.say(
        'The old man of Kakrak',
        this.mem.n < TALES.length
          ? ['Come back another day and I will tell you more. Go with God.', 'یک روز دیگر بیا، باز هم قصه می‌کنم. خدا نگهدارت.']
          : ['Go with God. There is always a place for you here.', 'خدا نگهدارت. جایت همیشه اینجا خالی است.'],
        undefined,
        4,
      );
  }
}
const _v = new THREE.Vector3();
