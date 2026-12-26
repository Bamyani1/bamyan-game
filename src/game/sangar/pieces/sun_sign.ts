import type { Pair } from '../../../core/read';
import type { Game } from '../../../core/types';
import { C } from '../../../ui/kilim';
import type { Run } from '../../run';
import type { Gust } from './gust';
import type { Seen } from './shade';
import { SIGN } from './wind_words';
/**
 * What the street tells him, once more on the screen: a strip of cloth that flies or hangs like those in the street, and whether he stands in the sun or in the shade.
 * In the sun the edge of the picture glares; in the sun while the wind is still, both signs and the glare turn red and beat. A line under it says in plain words what just happened.
 */
const CSS = `
.w-sign{position:absolute;left:50%;top:1.45rem;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.5rem;text-shadow:var(--sh);transition:opacity .3s}.w-sign.off{opacity:0}
.w-sign::before{content:'';position:absolute;inset:-1rem -3.2rem -.8rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.6),rgba(18,12,6,.3) 60%,rgba(18,12,6,0))}
.w-row{display:flex;gap:1.9rem;white-space:nowrap}.w-row div{display:flex;align-items:center;gap:.6rem;font:500 1.12rem Kufi;color:${C.plaster};transition:color .25s}.w-row svg{width:2rem;height:2rem;overflow:visible;flex:none}
.w-row .ok{color:#8fe3c5}.w-row .warm{color:#ffd592}.w-sign.bad .w-row div{color:#ff9d84;animation:w-beat .5s ease-in-out infinite}
.w-row .sun .roof,.w-row .shade .rays{opacity:0}.w-row .roof,.w-row .rays{transition:opacity .2s}
.w-note{font:500 1.2rem Kufi;max-width:44rem;text-align:center;opacity:0;transition:opacity .35s}.w-note.on{opacity:1}
@keyframes w-beat{50%{transform:scale(1.08);filter:brightness(1.25)}}
.w-glare{position:absolute;inset:0;opacity:0;box-shadow:inset 0 0 13vh 0 rgba(255,214,150,.5)}.w-glare.bad{box-shadow:inset 0 0 15vh .5vh rgba(255,104,64,.7)}
`;
const NS = 'http://www.w3.org/2000/svg',
  el = (tag: string, cls = '', parent?: Element | null) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    parent?.appendChild(e);
    return e;
  };
const svg = (parent: Element, inner: string) => {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.innerHTML = inner;
  parent.appendChild(s);
  return s;
};
export class SunSign {
  private root = el('div', 'w-sign');
  private css = el('style');
  private glare = el('div', 'w-glare');
  private wind: HTMLElement;
  private sun: HTMLElement;
  private wt: HTMLElement;
  private st: HTMLElement;
  private cloth: SVGPathElement;
  private line: HTMLElement;
  private t = 0;
  private draw = 0;
  private noteT = 0;
  private g: Game;
  /** false: nothing of it is shown, as in a scene */ on = true;
  constructor(
    m: Run,
    private gust: Gust,
    private hero: Seen,
  ) {
    const g = (this.g = m.g),
      hud = document.querySelector('.b-hud')!;
    this.css.textContent = CSS;
    document.head.appendChild(this.css);
    hud.appendChild(this.glare);
    hud.appendChild(this.root);
    const row = el('div', 'w-row', this.root);
    this.wind = el('div', '', row);
    this.sun = el('div', '', row);
    this.line = el('div', 'w-note', this.root);
    this.cloth = svg(
      this.wind,
      '<path d="M5 2v21" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path class="c" d="" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
    ).querySelector('.c')!;
    this.wt = el('span', '', this.wind);
    svg(
      this.sun,
      '<circle cx="12" cy="13" r="4.6" fill="currentColor"/><g class="rays" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 3.2v2.4M12 20.4v2.4M2.2 13h2.4M19.4 13h2.4M5.1 6.1l1.7 1.7M17.2 18.2l1.7 1.7M18.9 6.1l-1.7 1.7M6.8 18.2l-1.7 1.7"/></g><path class="roof" d="M1.5 9.5 22.5 4.5v3.2L1.5 12.7z" fill="currentColor" stroke="#1a1411" stroke-width=".8"/>',
    );
    this.st = el('span', '', this.sun);
    m.each((dt) => this.update(dt), true);
    m.after(() => {
      this.root.remove();
      this.glare.remove();
      this.css.remove();
    });
    void g;
  }
  /** One plain sentence under the signs, for so many seconds. */
  note(text: Pair | null, secs = 5) {
    this.line.classList.toggle('on', !!text);
    this.noteT = text ? secs : 0;
    if (text) this.both(this.line, text, true);
  }
  private both(e: HTMLElement, [t, fa]: Pair, lines = false) {
    if (e.dataset.t === t) return;
    e.dataset.t = t;
    e.textContent = t;
    if (this.g.settings.dari) {
      if (lines) el('br', '', e);
      el('span', lines ? 'fa' : 'fa two', e).textContent = fa ?? '';
    }
  }
  private update(dt: number) {
    const s = this.gust.s,
      still = this.gust.still,
      sun = this.hero.sun,
      bad = sun && still,
      k = this.hero.k;
    this.t += dt;
    this.root.classList.toggle('off', !this.on);
    this.root.classList.toggle('bad', bad && this.on);
    this.wind.className = still ? 'warm' : 'ok';
    this.both(this.wt, still ? SIGN.still : SIGN.wind);
    this.sun.className = sun ? 'sun warm' : 'shade ok';
    this.both(this.st, sun ? SIGN.sun : SIGN.shade);
    /* the glare of the sun on the eyes: soft while the wind hides him, hard and red while nothing does */ this.glare.classList.toggle('bad', bad);
    this.glare.style.opacity = this.on ? (k * (bad ? 0.72 + 0.28 * Math.sin(this.t * 11) : 0.3)).toFixed(3) : '0';
    if ((this.draw -= dt) <= 0) {
      this.draw = 0.05;
      let x = 5,
        y = 4.5,
        d = `M${x} ${y}`;
      for (let i = 1; i <= 4; i++) {
        const a = s * (1.36 + 0.3 * Math.sin(this.t * 11 - i * 1.3)) + (1 - s) * 0.05 * Math.sin(this.t * 1.7 + i);
        x += Math.sin(a) * 4.3;
        y += Math.cos(a) * 4.3;
        d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      this.cloth.setAttribute('d', d);
    }
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.line.classList.remove('on');
  }
}
