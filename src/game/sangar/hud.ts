import type { Pair } from '../../core/read';
import type { Game } from '../../core/types';
import { C } from '../../ui/kilim';
import type { Lights } from './lights';
import type { Noise, Source } from './noise';
import type { Order, Orders } from './orders';
import type { Rifle } from './rifle';
import { NOTE } from './missions/02_latif/words';
/** What stands on the screen in Sangar besides the usual and the signs of a gun (combat/hud.ts): the arm sign and the stone, the noises to come, and whether a light is on him. */
const CSS = `
.t-hud{position:absolute;inset:0;transition:opacity .3s}.t-hud.off{opacity:0}
.t-low{position:absolute;right:2rem;bottom:1.9rem;display:flex;flex-direction:column;align-items:flex-end;gap:.8rem;text-shadow:var(--sh);transition:bottom .3s}.t-low.up{bottom:9.4rem}
.t-low::before{content:'';position:absolute;inset:-2rem -2rem -1.9rem -3rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.5),rgba(18,12,6,.25) 55%,rgba(18,12,6,0))}
.t-say{display:flex;gap:.9rem}.t-say div{display:flex;align-items:center;gap:.4rem;font:500 1.05rem Kufi;position:relative;padding-bottom:.42rem;transition:opacity .2s}.t-say div.no{opacity:.42}.t-say u{position:absolute;left:0;right:0;bottom:0;height:.18rem;background:rgba(234,223,201,.22);text-decoration:none}.t-say u::after{content:'';position:absolute;inset:0;background:${C.ochre};transform:scaleX(var(--k,1));transform-origin:left}.t-say .on u::after{background:${C.turq}}
.t-near{display:flex;flex-direction:column;align-items:flex-end;gap:.32rem;font-size:1.08rem}.t-near p{margin:0;display:flex;align-items:center;gap:.6rem}.t-near p b{font:500 1.08rem Kufi;font-variant-numeric:tabular-nums;min-width:4.3rem;text-align:right}.t-near p.on{color:#8fe3c5}.t-near p.soon{color:#ffd592}
.t-cover{position:absolute;left:50%;top:4.8rem;transform:translateX(-50%);font:500 1.15rem Kufi;text-shadow:var(--sh);color:#8fe3c5;opacity:0;transition:opacity .2s;white-space:nowrap}.t-cover.on{opacity:1}.t-cover.bad{color:#ffb39e}.t-cover i{display:inline-block;font-style:normal;margin-right:.6rem}.t-cover i[hidden]{display:none}
`;
const el = (tag: string, cls = '', parent?: Element | null, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
};
const SIGN: [Order, string, Pair][] = [
    ['dark', '2', ['Lamps out', 'تاریکی']],
    ['stone', '3', ['Stone', 'سنگ']],
  ],
  PADK: Record<Order, string> = { dark: '▲', stone: '▶' };
export class Hud {
  private root = el('div', 't-hud');
  private css = el('style');
  private low: HTMLElement;
  private say: Record<string, HTMLElement> = {};
  private near: HTMLElement;
  private cover: HTMLElement;
  private way: HTMLElement;
  private rows: HTMLElement[] = [];
  private t = 0;
  private pad = false;
  orders = false;
  /** shown only after they were explained */ readonly known = new Set<Order>();
  constructor(private g: Game) {
    this.css.textContent = CSS;
    document.head.appendChild(this.css);
    document.querySelector('.b-hud')!.appendChild(this.root);
    const top = el('div', 't-cover', this.root);
    this.way = el('i', '', top, '▲');
    this.cover = el('span', '', top);
    const low = (this.low = el('div', 't-low', this.root));
    this.near = el('div', 't-near', low);
    const row = el('div', 't-say', low);
    for (const [id, k, t] of SIGN) {
      const d = (this.say[id] = el('div', '', row));
      const c = el('span', 'b-key sm', d, k);
      c.dataset.k = k;
      c.dataset.p = PADK[id];
      this.both(el('span', '', d), t);
      el('u', '', d);
    }
    for (let i = 0; i < 3; i++) {
      const p = el('p', '', this.near);
      el('span', '', p);
      el('b', '', p);
      p.hidden = true;
      this.rows.push(p);
    }
  }
  remove() {
    this.root.remove();
    this.css.remove();
    this.clearCorner([0, 0]);
  }
  private clearCorner(c: [number, number]) {
    (this.g.ui as unknown as { keptOff: [number, number] }).keptOff = c;
  }
  /** `heard`: somebody is near enough to hear his steps, so the noises that hide them matter. */
  update(dt: number, s: { rifle: Rifle; orders: Orders; noise: Noise; lights: Lights; heard: boolean; busy: boolean; fight: boolean }) {
    const g = this.g;
    this.root.classList.toggle('off', s.busy);
    if (s.busy) return;
    const pad = g.input.usingPad;
    if (pad !== this.pad) {
      this.pad = pad;
      for (const d of Object.values(this.say)) {
        const k = d.firstElementChild as HTMLElement;
        k.textContent = pad ? k.dataset.p! : k.dataset.k!;
      }
    }
    if ((this.t -= dt) > 0) return;
    this.t = 0.08;
    const gun = s.rifle.out;
    this.low.classList.toggle('up', gun);
    this.clearCorner(this.orders ? [21, gun ? 17 : 11] : gun ? [15, 9] : [0, 0]);
    for (const [id] of SIGN) {
      const e = this.say[id];
      /* in the fight only the lamps matter */ e.hidden = !this.orders || !this.known.has(id) || (s.fight ? id !== 'dark' : !s.heard && s.orders.darkT <= 0);
      const no = s.orders.no(id);
      e.classList.toggle('no', !!no);
      e.classList.toggle('on', id === 'dark' && s.orders.darkT > 0);
      e.style.setProperty('--k', String(id === 'dark' && s.orders.darkT > 0 ? s.orders.darkT / 14 : 1 - s.orders.rest(id)));
    }
    /* the noises whose reach he stands in, the nearest in time first */ const P = g.player.position,
      l: Source[] =
        s.heard && !s.fight
          ? s.noise.sources
              .filter((q) => Math.hypot(q.plan.at.x - P.x, q.plan.at.z - P.z) < q.plan.r && !q.quiet && (q.sounding || q.wait < 3))
              .sort((a, b) => a.wait - b.wait)
              .slice(0, 1)
          : [];
    this.rows.forEach((e, i) => {
      const q = l[i];
      e.hidden = !q;
      if (!q) return;
      const on = q.sounding,
        [name, fa] = q.plan.name;
      e.classList.toggle('on', on);
      e.classList.toggle('soon', !on);
      this.both(e.firstElementChild as HTMLElement, on ? [`${name} hides your steps`, fa] : [name, fa]);
      (e.lastElementChild as HTMLElement).textContent = `${on ? '' : 'in '}${Math.ceil(on ? q.left : q.wait)} s`;
    });
    const lit = !s.fight && s.lights.lit,
      covered = !s.fight && s.lights.covered;
    const top = this.cover.parentElement!;
    top.classList.toggle('on', lit || covered);
    top.classList.toggle('bad', lit);
    /* and from where: up is ahead */ const from = lit && s.lights.list.find((q) => q.lit);
    this.way.hidden = !from;
    if (from) this.way.style.transform = `rotate(${(g.player.camera.yaw - Math.atan2(from.pos.x - P.x, from.pos.z - P.z)).toFixed(2)}rad)`;
    const say = lit ? NOTE.onYou : covered ? NOTE.behind : null;
    if (say) this.both(this.cover, say);
  }
  /** English, and the Dari after it in the same row. */
  private both(e: HTMLElement, [t, fa]: Pair) {
    if (e.dataset.t === t) return;
    e.dataset.t = t;
    e.textContent = t;
    if (this.g.settings.dari) el('span', 'fa two', e, fa);
  }
}
