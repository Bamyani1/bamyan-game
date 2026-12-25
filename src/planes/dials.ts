/** What the pilot reads on the screen: speed, height over the ground, power, and a word when the wing is about to give up. */
import type { Flight } from './flight';
const el = (t: string, c: string, to: HTMLElement) => { const e = document.createElement(t); if (c) e.className = c; to.append(e); return e; };
const CSS = `.b-speed.b-fly div{width:11rem}.b-fly p{margin:.5rem 0 0;font-size:1.25rem;font-variant-numeric:tabular-nums}.b-fly p small{margin-left:.35rem}.b-fly em{display:block;font:500 1.5rem/1.2 Kufi;color:#ff8a5c;margin-bottom:.4rem;visibility:hidden}.b-fly em.on{visibility:visible}
.b-ring{position:absolute;left:50%;top:50%;width:1.5rem;height:1.5rem;margin:-.75rem 0 0 -.75rem;border:2px solid rgba(255,250,235,.75);border-radius:50%;box-shadow:0 0 3px rgba(0,0,0,.6),inset 0 0 3px rgba(0,0,0,.4)}.b-nose{position:absolute;left:0;top:0;width:.5rem;height:.5rem;margin:-.25rem 0 0 -.25rem;border-radius:50%;background:rgba(255,250,235,.85);box-shadow:0 0 3px rgba(0,0,0,.7)}`;
export class Dials {
  private box: HTMLElement; private warn: HTMLElement; private speed: HTMLElement; private high: HTMLElement; private bar: HTMLElement; private ring: HTMLElement; private nose: HTMLElement; private last = ['', '', ''];
  constructor(hud: HTMLElement) {
    if (!document.getElementById('fly-css')) { const s = el('style', '', document.head); s.id = 'fly-css'; s.textContent = CSS; } this.box = el('div', 'b-speed b-fly', hud); hud.insertBefore(this.box, hud.querySelector('.b-act')); this.warn = el('em', '', this.box); this.speed = el('b', '', this.box); el('small', '', this.box).textContent = 'km/h'; const p = el('p', '', this.box); this.high = el('span', '', p); el('small', '', p).textContent = 'm above ground'; this.bar = el('i', '', el('div', '', this.box)); this.ring = el('div', 'b-ring', hud); this.nose = el('div', 'b-nose', hud); this.show(false);
  }
  show(on: boolean) { this.box.hidden = !on; if (!on) this.ring.hidden = this.nose.hidden = true; }
  /** aim: the plane follows the middle of the view; nose: where it points now, in shares of the screen. */
  set(f: Flight, word: string, aim: boolean, nose: { x: number; y: number } | null) {
    const v = [String(Math.round(f.v.length() * 3.6)), String(Math.max(0, Math.round(f.high))), word]; [this.speed, this.high].forEach((e, i) => { if (v[i] !== this.last[i]) e.textContent = v[i]; }); if (v[2] !== this.last[2]) { this.warn.classList.toggle('on', !!word); if (word) this.warn.textContent = word; } this.last = v;
    this.bar.style.transform = `scaleX(${f.throttle.toFixed(3)})`; this.ring.hidden = !aim; this.nose.hidden = !aim || !nose; if (nose) this.nose.style.transform = `translate(${(nose.x * innerWidth).toFixed(1)}px,${(nose.y * innerHeight).toFixed(1)}px)`;
  }
}
