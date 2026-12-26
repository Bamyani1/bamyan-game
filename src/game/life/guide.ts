import { digits } from '../../core/read';
import type { V3 } from '../../core/types';
import { GUIDE, type Place } from '../../ui/places';
import type { Life } from './index';
/** The guide book: a page opens when you visit the place, and a picture of it marks the page. */
export class Guide {
  got: Set<string>;
  shots: Set<string>;
  /** page that opened last, for the corner sign */ fresh = '';
  private t = 0;
  private age = 0;
  constructor(private L: Life) {
    this.got = new Set(L.save.places ?? []);
    this.shots = new Set(L.save.shots ?? []);
    L.g.on('photo', (e: { pos: V3; dir: V3 }) => {
      if (L.on) this.shot(e.pos, e.dir);
    });
  }
  /** A new game starts with an empty book. */
  reload() {
    this.got = new Set(this.L.save.places ?? []);
    this.shots = new Set(this.L.save.shots ?? []);
    this.fresh = '';
  }
  update(dt: number) {
    this.age += dt;
    if (this.age > 9) this.fresh = '';
    if ((this.t -= dt) > 0) return;
    this.t = 0.7;
    const p = this.L.g.player.position,
      v = this.L.g.player.vehicle;
    /* riding past is not a visit */ if (v && Math.abs(v.speed) > 6) return;
    for (const q of GUIDE)
      if (!this.got.has(q.id) && Math.hypot(q.x - p.x, q.z - p.z) < q.r) {
        this.visit(q);
        break;
      }
  }
  private visit(q: Place) {
    this.got.add(q.id);
    this.L.save.places = [...this.got];
    this.fresh = q.id;
    this.age = 0;
    this.L.store();
    this.L.g.audio.play('cloth');
    const n = this.got.size;
    if (n === 1)
      this.L.g.ui.later(
        ['Guide book', 'کتاب راهنما'],
        ['Every real place you visit opens a page. G opens the book.', 'هر جای واقعی که بروی، یک صفحه باز می‌شود. {G} کتاب را باز می‌کند.'],
      );
    if (n === GUIDE.length)
      this.L.pay(1000, ['Every page of the guide book. The hotel wants a copy.', 'تمام صفحه‌های کتاب راهنما. هوتل یک کاپی‌اش را می‌خواهد.']);
    else if (n % 10 === 0)
      this.L.pay(150, [
        `${n} of ${GUIDE.length} pages. The hotel pays for your notes.`,
        `${digits(n)} از ${digits(GUIDE.length)} صفحه. هوتل برای یادداشت‌هایت پیسه می‌دهد.`,
      ]);
  }
  /** Where to stand and what to look at. */
  view(q: Place): [number, number, number, number] {
    if (q.v) return q.v;
    const r = this.L.g.world.nearestRoad(q.x, q.z, 70, 3),
      p = r?.road.p;
    return p ? [p[r!.k], p[r!.k + 2], q.x, q.z] : [q.x, q.z + q.r * 0.7, q.x, q.z];
  }
  /** The place in the last picture, if any. */ aimed: Place | null = null;
  private shot(p: V3, d: V3) {
    this.aimed = null;
    for (const q of GUIDE) {
      const v = this.view(q);
      if (Math.hypot(v[0] - p.x, v[1] - p.z) > 30 && Math.hypot(q.x - p.x, q.z - p.z) > q.r) continue;
      const a = Math.atan2(v[2] - p.x, v[3] - p.z) - Math.atan2(d.x, d.z);
      if (Math.hypot(v[2] - p.x, v[3] - p.z) > 8 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.55) continue;
      if (this.shots.has(q.id)) {
        this.aimed ??= q;
        continue;
      }
      this.aimed = q;
      this.shots.add(q.id);
      this.L.save.shots = [...this.shots];
      if (!this.got.has(q.id)) this.visit(q);
      this.L.store();
      this.L.g.ui.toast(
        [q.en, q.fa],
        [`Picture ${this.shots.size} of ${GUIDE.length} for the guide book.`, `عکس ${digits(this.shots.size)} از ${digits(GUIDE.length)} برای کتاب راهنما.`],
      );
      return;
    }
  }
}
