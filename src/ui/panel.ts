import type { Pair } from '../core/read';
import { el } from './index';
import { key, keyed } from './keys';
/** What an activity shows: one main key, a row of other keys, a gauge, a price list or a score. */
export interface Panel {
  title: Pair;
  main?: [string, Pair];
  keys: [string, Pair][];
  note?: Pair;
  rows?: { t: string; fa?: string; r: string; off?: boolean }[];
  sel?: number;
  /** `best`: the small stretch in the green that is worth more; `hit`: he has just met it */ gauge?: { t: Pair; lo: number; hi: number; best?: [number, number]; hit?: boolean };
  score?: [string, number, number, string];
}
/** The shape is redrawn only when it changes; `v` moves the gauge every frame. */
export class ActPanel {
  private side: HTMLElement;
  private top: HTMLElement;
  private mid: HTMLElement;
  private last = '';
  private pad = false;
  private pin: HTMLElement | null = null;
  constructor(
    root: HTMLElement,
    private dari: () => boolean,
  ) {
    this.side = el('div', 'b-act', root);
    this.mid = el('div', 'b-main', root);
    this.top = el('div', 'b-score', root);
    this.side.hidden = this.mid.hidden = this.top.hidden = true;
  }
  set(p: Panel | null, v = 0, pad = false) {
    const k = p ? JSON.stringify(p) + pad : '';
    this.pad = pad;
    if (k !== this.last) {
      this.last = k;
      this.side.textContent = this.mid.textContent = '';
      this.pin = null;
      this.side.hidden = !p;
      this.top.hidden = !p?.score;
      this.top.textContent = '';
      this.mid.hidden = !p || !(p.main || p.gauge);
      if (p) this.draw(p);
    }
    if (this.pin) this.pin.style.left = `${Math.max(0, Math.min(1, v)) * 100}%`;
  }
  private draw(p: Panel) {
    const s = this.side;
    const fa = this.dari(),
      two = (tag: 'p' | 'span', to: HTMLElement, [e, f]: Pair) => {
        if (e) keyed(el(tag, '', to), e, this.pad);
        if (fa && f) keyed(el(tag, 'fa', to), f, this.pad);
      };
    {
      const h = el('h4', '', s, p.title[0]);
      if (fa) el('span', 'fa', h, p.title[1]);
    }
    if (p.note) two('p', s, p.note);
    if (p.rows) {
      const l = el('div', 'rows', s);
      p.rows.forEach((r, i) => {
        const d = el('div', (i === p.sel ? 'on' : '') + (r.off ? ' off' : ''), l);
        const n = el('span', '', d, r.t);
        if (r.fa) el('span', 'fa', n, r.fa);
        el('b', '', d, r.r);
      });
    }
    const ks = el('div', 'keys', s);
    for (const [k, t] of p.keys) {
      const d = el('div', '', ks);
      for (const q of this.pad && /^(W S|A D|W A S D)$/.test(k) ? ['Stick'] : k.split(' ')) el('span', 'b-key', d, key(q, this.pad));
      two('span', d, t);
    }
    if (p.score) {
      const d = this.top;
      el('span', '', d, p.score[0]);
      el('b', '', d, `${p.score[1]} : ${p.score[2]}`);
      el('span', '', d, p.score[3]);
    }
    if (p.gauge) {
      const g = el('div', p.gauge.hit ? 'b-gauge hit' : 'b-gauge', this.mid);
      two('span', g, p.gauge.t);
      const b = el('div', '', g),
        z = el('u', '', b);
      z.style.left = p.gauge.lo * 100 + '%';
      z.style.width = (p.gauge.hi - p.gauge.lo) * 100 + '%';
      if (p.gauge.best) {
        const q = el('u', 'best', b);
        q.style.left = p.gauge.best[0] * 100 + '%';
        q.style.width = (p.gauge.best[1] - p.gauge.best[0]) * 100 + '%';
      }
      this.pin = el('i', '', b);
    }
    if (p.main) {
      const no = /not enough money/i.test(p.main[1][0]) /* no key is shown for what cannot be done */,
        m = el('div', no ? 'go no' : 'go', this.mid);
      if (!no) el('span', 'b-key', m, key(p.main[0], this.pad));
      two('span', m, p.main[1]);
    }
  }
}
export const ACT_CSS = /* css */ `
.b-act{position:absolute;right:2.2rem;bottom:1.9rem;width:21rem;background:var(--wt) 0 0/.55rem auto repeat-y,rgba(18,34,63,.92);padding:.9rem 1.1rem 1rem 1.6rem;animation:b-in .28s cubic-bezier(.2,.8,.2,1)}
.b-speed:not([hidden])~.b-act{bottom:7.4rem}.b-act h4{font:500 1.3rem/1.2 Kufi;margin:0;word-spacing:.14em}.b-act p{margin:.3rem 0 0;font-size:1.06rem;line-height:1.3;color:#d8cdb5}
.b-act .rows{margin:.7rem -.45rem 0;display:grid;gap:.1rem}.b-act .rows div{display:flex;justify-content:space-between;align-items:baseline;padding:.3rem .45rem;font-size:1.14rem}.b-act .rows .fa{color:#c5b999;font-size:.98rem;margin-left:.6rem;display:inline-block}.b-act .rows .on{background:#eadfc9;color:#1a1411}.b-act .rows .on .fa{color:#5a3420}.b-act .rows .off{opacity:.55}.b-act .rows b{white-space:nowrap}
.b-act .rows:has(div:nth-child(9)) div{padding-block:.14rem}
.b-act .keys{display:grid;gap:.42rem;margin-top:.8rem;font-size:1.06rem}.b-act .keys div{display:flex;align-items:center;gap:.35rem}.b-act .keys div>span:last-child{margin-left:.35rem}.b-act .b-key{height:1.65rem;min-width:1.65rem;font-size:.92rem;box-shadow:0 .14rem 0 #8d7650}
.b-main{position:absolute;left:50%;bottom:23%;transform:translateX(-50%);display:grid;justify-items:center;gap:.8rem;text-shadow:var(--sh)}.b-main::before{content:'';position:absolute;inset:-1.6rem -5rem;z-index:-1;background:radial-gradient(closest-side,rgba(20,13,8,.6),rgba(20,13,8,.42) 50%,rgba(20,13,8,0))}.b-main .go.no{color:#f0b59a}#ui:has(.b-act:not([hidden])) .b-place{opacity:0}.b-main .go{display:flex;align-items:center;gap:.7rem;font:500 1.25rem Kufi;word-spacing:.14em;white-space:nowrap}
.b-gauge{display:grid;justify-items:center;gap:.4rem;font-weight:700}.b-gauge>div{position:relative;width:19rem;height:.85rem;background:rgba(26,20,17,.78);outline:.12rem solid rgba(234,223,201,.8)}.b-gauge u{position:absolute;top:0;bottom:0;background:#3fa396}.b-gauge u.best{background:#ffd76a}.b-gauge.hit>span{color:#ffd76a}.b-gauge.hit u.best{animation:b-best .5s ease-out}@keyframes b-best{0%{box-shadow:0 0 0 0 #fff6d8;background:#fff}100%{box-shadow:0 0 0 1.4rem rgba(255,215,106,0)}}.b-gauge i{position:absolute;top:-.4rem;bottom:-.4rem;width:.3rem;margin-left:-.15rem;background:#f2bd6b;box-shadow:0 0 0 .08rem #1a1411}
.b-score[hidden]{display:none}.b-score{text-shadow:var(--sh);position:absolute;left:50%;top:1.6rem;transform:translateX(-50%);display:flex;gap:1.2rem;align-items:baseline;font:500 1.15rem Kufi;white-space:nowrap}.b-score b{font:500 2.4rem/1 Kufi;font-variant-numeric:tabular-nums}
/* bag and journal */
.b-book{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(76rem,92vw);height:min(47rem,88vh);background:var(--ww) 0 0/1.25rem auto repeat-y,#12223f;box-shadow:0 1.4rem 3.4rem rgba(12,8,4,.55);padding:2.1rem 2.6rem 1.6rem 3.7rem;display:flex;flex-direction:column;gap:1.3rem}
.b-book .top{display:flex;gap:2rem;align-items:baseline}#ui .b-book .tab{font:500 1.9rem/1.1 Kufi;opacity:.55;padding-bottom:.25rem;border-bottom:.2rem solid transparent}#ui .b-book .tab[aria-selected=true]{opacity:1;border-color:#dc9a35}.b-book .top .r{margin-left:auto;font-size:1.15rem;color:#d8cdb5}
.b-book .body{overflow:auto;flex:1;scrollbar-color:#dc9a35 transparent;padding-right:.6rem}
.b-book .things{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(27rem,100%),1fr));gap:.15rem 2.4rem}#ui .b-book .act{display:grid;grid-template-columns:3rem minmax(0,1fr) auto;gap:0 .9rem;align-items:center;width:100%;padding:.55rem .5rem;border-bottom:.08rem solid rgba(234,223,201,.16)}#ui .b-book .act:hover,#ui .b-book .act:focus-visible{background:rgba(234,223,201,.1);outline:none}
.b-book .things>*{min-width:0}.b-book .act canvas{width:3rem;height:3rem}.b-book .act b{font:500 1.18rem/1.25 Kufi;word-spacing:.14em}.b-book .act b .fa{color:#c5b999;font-size:1.02rem;margin-left:.6rem;font-weight:400;display:inline-block}.b-book .act small{display:block;font-size:1.02rem;line-height:1.3;color:#d8cdb5}.b-book .act em{font-style:normal;text-align:right;max-width:8.5rem;color:#f2bd6b;font-size:1.02rem;line-height:1.3}
.b-book .act em i{font-style:normal;color:#c5b999}.b-book .act em i.new{color:#1a1411;background:#f2bd6b;padding:0 .4rem;font-weight:700;font-size:.92rem}#ui .b-book .act.shut{opacity:.6}#ui .b-book .act.tale{background:rgba(220,154,53,.16);border:0;margin-bottom:.4rem;padding:.7rem .8rem}.b-book h3 .n{float:right;font:400 1.02rem 'Alegreya Sans';color:#c5b999;word-spacing:0}
.b-book h3{font:500 1.3rem Kufi;color:#f2bd6b;margin:1.5rem 0 .5rem}.b-book h3.apart{margin-top:2.2rem;padding-top:1.1rem;border-top:.08rem solid rgba(234,223,201,.3);font-size:1.5rem}.b-book p{margin:.3rem 0;font-size:1.12rem}
.b-book .en{display:flex;align-items:center;gap:1rem;font-size:1.12rem;margin-bottom:1rem}.b-book .en div{height:.6rem;width:16rem;background:rgba(26,20,17,.7);outline:.1rem solid rgba(234,223,201,.6)}.b-book .en i{display:block;height:100%;background:#dc9a35}
.b-book .body.gd{display:grid;grid-template-columns:23rem 1fr;gap:2.4rem;overflow:hidden;padding:0}.b-book .li,.b-book .pg{overflow:auto;min-height:0;scrollbar-color:#dc9a35 transparent;padding-right:.6rem}.b-book .li .n{color:#d8cdb5;margin:0 0 .6rem}
#ui .b-book .pl{display:grid;grid-template-columns:1.9rem 1fr auto;gap:0 .7rem;align-items:center;width:100%;padding:.36rem .5rem;font-size:1.1rem;line-height:1.2}#ui .b-book .pl canvas{width:1.9rem;height:1.9rem}#ui .b-book .pl em{font-style:normal;color:#f2bd6b;font-size:.98rem}#ui .b-book .pl.off,#ui .b-book .pl.off em{color:#b9ae95}#ui .b-book .pl:hover{background:rgba(234,223,201,.08)}#ui .b-book .pl[aria-current=true]{background:#eadfc9;color:#1a1411;outline:none}#ui .b-book .pl[aria-current=true] em{color:#6a4326}
.b-book .pg canvas{width:100%;display:block}.b-book .pg h3{font-size:1.6rem;margin:1.2rem 0 .5rem;color:#fff6e2}.b-book .pg h3 .fa{margin-left:.9rem;font-size:1.25rem;color:#e5d6b6;font-weight:400}.b-book .pg .tx{font-size:1.24rem;line-height:1.5;max-width:38rem;margin:0}.b-book .pg .tip{color:#f2bd6b;max-width:38rem;margin-top:.7rem}.b-book .pg .tx.fa{font-size:1.1rem;line-height:1.75;margin-top:.55rem;color:#e5d6b6}.b-book .pg .tip.fa{font-size:1rem;line-height:1.6;margin-top:.2rem}.b-book .pg .src,.b-book .pg .ok{color:#c5b999;font-size:1.02rem;margin-top:.7rem}#ui .b-book .bt{display:flex;gap:1.6rem;margin:1rem 0 .4rem}#ui .b-book .bt button{color:#f2bd6b;border-bottom:.1rem solid rgba(242,189,107,.6);font-size:1.12rem}#ui .b-book .bt button:hover,#ui .b-book .bt button:focus-visible{color:#ffe0ae}
.b-book .prints{display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:1.4rem;padding:.4rem}#ui .b-book .prints button{background:#f3e8d0;color:#2c1d14;padding:.55rem .55rem .5rem;font:500 1.02rem/1.3 'Alegreya Sans';text-align:center;box-shadow:0 .4rem 1rem rgba(8,5,3,.4);transition:transform .15s}#ui .b-book .prints button:hover,#ui .b-book .prints button:focus-visible{transform:translateY(-.2rem);outline:.2rem solid #dc9a35;outline-offset:0}.b-book .prints img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover;margin-bottom:.45rem}
.b-book figure{margin:0}.b-book figure img{display:block;width:100%}.b-book figure.big img{height:calc(min(47rem,88vh) - 16.5rem);object-fit:contain}.b-book figcaption{margin-top:.5rem;font-size:1.1rem;color:#e5d6b6}.b-book figcaption span{margin-left:1rem;color:#b9ae95}.b-book figure.own{margin-top:1.1rem;max-width:30rem;border:.5rem solid #f3e8d0;border-bottom-width:.3rem;background:#f3e8d0}.b-book figure.own img{aspect-ratio:3/2;object-fit:cover}.b-book figure.own figcaption{color:#2c1d14;text-align:center;margin:.3rem 0 0}
.b-book .foot{color:#d8cdb5;font-size:1.05rem}
`;
