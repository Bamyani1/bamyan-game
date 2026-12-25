import { digits, type Pair } from '../../core/read';
import type { V3 } from '../../core/types';
import type { Life } from './index';
interface View {
  id: string;
  t: string;
  fa: string;
  note: Pair;
  at: [string | null, number, number];
  r: number;
  /** out of town: worth more */ far?: boolean;
  /** what must be in the picture */ look?: (L: Life) => { x: number; z: number };
}
const big = (L: Life) => L.g.world.j.cliff.big,
  small = (L: Life) => L.g.world.j.cliff.small,
  cliff = (L: Life) => {
    const a = big(L),
      b = small(L);
    return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  };
const VIEWS: View[] = [
  {
    id: 'big',
    t: 'The great niche',
    fa: 'طاق کلان',
    note: ['From the road below, looking up.', 'از سرک پایین، طرف بالا.'],
    at: [null, -975, -560],
    r: 90,
    look: big,
  },
  {
    id: 'small',
    t: 'The niche of Shahmama',
    fa: 'طاق شهمامه',
    note: ['From the foot of the cliff.', 'از پای صخره.'],
    at: ['small_base', -560, -640],
    r: 60,
    look: small,
  },
  {
    id: 'town',
    t: 'The town and the cliff',
    fa: 'شهر و صخره',
    note: ['From the slope south of the bazaar.', 'از سربالایی جنوب بازار.'],
    at: ['viewpoint_town', 0, 116],
    r: 40,
    look: cliff,
  },
  {
    id: 'ghol',
    t: 'Gholghola from below',
    fa: 'شهر غلغله از پایین',
    note: ['The whole hill in one picture.', 'تمام تپه در یک عکس.'],
    at: [null, 736, 745],
    r: 90,
    look: (L) => L.g.world.anchor('ghol_top', 736, 860),
  },
  {
    id: 'top',
    t: 'The valley from Gholghola',
    fa: 'دره از سر شهر غلغله',
    note: ['From the summit towards the cliff.', 'از سر قله طرف صخره.'],
    at: ['ghol_top', 736, 860],
    r: 30,
    look: cliff,
  },
  { id: 'bazaar', t: 'The bazaar street', fa: 'سرک بازار', note: ['When the traders are busy.', 'وقتی دکاندارها مصروف استند.'], at: [null, 330, -238], r: 60 },
  { id: 'bridge', t: 'The river', fa: 'دریا', note: ['From the west bridge.', 'از پل غربی.'], at: [null, -262, -98], r: 45 },
  { id: 'field', t: 'The potato fields', fa: 'زمین‌های کچالو', note: ['On the road to Sayedabad.', 'در سرک سیدآباد.'], at: ['potato_field', 619, 518], r: 50 },
  { id: 'shrine', t: 'The Yakhsoz shrine', fa: 'زیارت یخسوز', note: ['Quietly, please.', 'لطفاً آرام.'], at: [null, -569, -583], r: 45 },
  {
    id: 'kites',
    t: 'The kite plateau',
    fa: 'تپه گدی‌پران',
    note: ['Sky, paper and the far cliff.', 'آسمان، کاغذ و صخره دور.'],
    at: [null, 148, 388],
    r: 45,
    look: cliff,
  },
  {
    id: 'zuhak',
    far: true,
    t: 'The Red City',
    fa: 'شهر ضحاک',
    note: ['Shahr-e Zuhak from the main road below it.', 'شهر ضحاک از سرک عمومی پایینش.'],
    at: [null, 14360, -388],
    r: 140,
    look: () => ({ x: 14014, z: -306 }),
  },
  {
    id: 'foladi',
    far: true,
    t: 'The Foladi valley',
    fa: 'دره فولادی',
    note: ["Poplars, walls and the stream at Qal'ah-ye Ghamay.", 'سفیدارها، دیوارها و جوی قلعه غمی.'],
    at: [null, -3667, 2231],
    r: 110,
    look: () => ({ x: -3736, z: 2244 }),
  },
  {
    id: 'haibat',
    far: true,
    t: 'Band-e Haibat',
    fa: 'بند هیبت',
    note: ['The blue water and its cliffs, from the shore of the boats.', 'آب آبی و صخره‌هایش، از لب آب پیش قایق‌ها.'],
    at: [null, 884, 18718],
    r: 70,
    look: () => ({ x: 976, z: 18680 }),
  },
];
/** Viewpoints to photograph; a picture counts when it is taken there and shows the thing. */
export class Views {
  constructor(private L: Life) {
    L.g.on('photo', (e: { pos: V3; dir: V3 }) => {
      if (L.on) this.shot(e.pos, e.dir);
    });
  }
  private at(v: View) {
    const a = v.at[0] ? this.L.g.world.anchors.get(v.at[0]) : null;
    return a ?? { x: v.at[1], z: v.at[2] };
  }
  get got() {
    return (this.L.save.views ??= []);
  }
  get list() {
    return VIEWS.map((v) => {
      const a = this.at(v),
        n = this.got.includes(v.id) ? 1 : 0;
      return {
        id: 'view-' + v.id,
        title: v.t,
        dari: v.fa,
        icon: 'camera',
        note: v.note,
        hours: undefined,
        x: a.x,
        z: a.z,
        open: !n,
        n,
        best: undefined,
        view: true,
      };
    });
  }
  private shot(p: V3, d: V3) {
    for (const v of VIEWS) {
      if (this.got.includes(v.id)) continue;
      const a = this.at(v);
      if (Math.hypot(p.x - a.x, p.z - a.z) > v.r) continue;
      if (v.look) {
        const t = v.look(this.L),
          y = Math.atan2(t.x - p.x, t.z - p.z) - Math.atan2(d.x, d.z);
        if (Math.abs(Math.atan2(Math.sin(y), Math.cos(y))) > 0.5) continue;
      }
      this.got.push(v.id);
      const n = v.far ? 80 : 40;
      this.L.pay(n);
      this.L.g.ui.toast(
        [v.t, v.fa],
        [
          `Picture ${this.got.length} of ${VIEWS.length}. The hotel pays ${n} afghani for it.`,
          `عکس ${digits(this.got.length)} از ${digits(VIEWS.length)}. هوتل برایش ${digits(n)} افغانی می‌دهد.`,
        ],
      );
      if (this.got.length === VIEWS.length)
        this.L.pay(500, ['Every view of the valley. The hotel hangs them all.', 'تمام منظره‌های دره. هوتل همه‌اش را آویزان می‌کند.']);
      return;
    }
  }
}
