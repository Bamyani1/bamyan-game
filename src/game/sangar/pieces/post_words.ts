import * as THREE from 'three';
import type { Game, V3 } from '../../../core/types';
import type { Person } from '../../../actors/person';
/** The few words of the test fight: what men call over their heads, which version runs, a short word for a key, and the calm card at the end. */
const CSS = `
.pt{position:absolute;inset:0;pointer-events:none;font-family:'Alegreya Sans',sans-serif;color:#f4ead6;text-shadow:0 .06em .2em rgba(0,0,0,.85),0 0 .7em rgba(0,0,0,.6)}
.pt-edge{position:absolute;top:1.1rem;left:50%;transform:translateX(-50%);font-size:1rem;letter-spacing:.02em;opacity:.8;white-space:nowrap}
.pt-short{position:absolute;top:2.6rem;left:50%;transform:translateX(-50%);font-size:1.25rem;font-weight:500;transition:opacity .15s}
.pt-cry{position:absolute;left:0;top:0;font-size:1.3rem;font-weight:700;white-space:nowrap;will-change:transform;color:#fff4dc}
.pt-cry i{display:inline-block;width:0;height:0;margin:0 .45em .08em;border:.3em solid transparent;border-left:.5em solid #fff4dc;border-right:0;vertical-align:middle}
.pt-card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:21rem;padding:1.7rem 2.3rem 1.5rem;background:rgba(24,18,14,.82);border-top:.14rem solid #dc9a35;text-shadow:none;transition:opacity .5s}
.pt-card h2{margin:0 0 1rem;font:600 1.75rem 'Kufi','Alegreya Sans',sans-serif}
.pt-card dl{display:grid;grid-template-columns:1fr auto;gap:.35rem 2.4rem;margin:0 0 1.3rem;font-size:1.2rem}
.pt-card dt{color:#d9c9a8}.pt-card dd{margin:0;text-align:right;font-weight:600}
.pt-card p{margin:.3rem 0 0;font-size:1.1rem;color:#d9c9a8}.pt-card kbd{display:inline-block;min-width:1.5em;margin-right:.6em;padding:.05em .5em;border:.08rem solid rgba(234,223,201,.55);border-radius:.25em;font:600 1rem 'Alegreya Sans',sans-serif;text-align:center;color:#fffaf0}`;
const FAR = 45,
  LONG = 1.5,
  /** s between two voices, between two calls of one man, until he calls the same again */ GAPS = [1.3, 3, 6] as const;
const el = (k: string, c: string, up: Element, t = '') => {
  const e = document.createElement(k);
  e.className = c;
  e.textContent = t;
  up.append(e);
  return e;
};
interface Called {
  n: Person;
  text: string;
  t: number;
}
export class Words {
  private root = el('div', 'pt', document.getElementById('ui')!);
  private edge = el('div', 'pt-edge', this.root);
  private brief = el('div', 'pt-short', this.root);
  private box = el('div', 'pt-cry', this.root);
  private sheet: HTMLElement | null = null;
  private briefT = 0;
  private now: Called | null = null;
  private lastT = -99;
  private men = new Map<Person, { t: number; said: Map<string, number> }>();
  /** what was called, for the test */ readonly log: { t: number; id: string; text: string }[] = [];
  private p = new THREE.Vector3();
  constructor(private g: Game) {
    this.root.prepend(el('style', '', this.root, CSS));
    this.box.hidden = true;
  }
  at(t: string) {
    this.edge.textContent = t;
  }
  short(t: string) {
    this.brief.textContent = t;
    this.brief.style.opacity = '1';
    this.briefT = LONG;
  }
  /** One voice at a time; what comes too late is left out, not kept for later. */
  cry(n: Person, text: string) {
    const t = this.g.time,
      m = this.men.get(n) ?? { t: -99, said: new Map<string, number>() };
    if (n.position.distanceTo(this.g.player.position) > FAR || t - this.lastT < GAPS[0] || t - m.t < GAPS[1] || t - (m.said.get(text) ?? -99) < GAPS[2])
      return false;
    this.lastT = m.t = t;
    m.said.set(text, t);
    this.men.set(n, m);
    this.now = { n, text, t };
    this.log.push({ t, id: n.id, text });
    return true;
  }
  clear() {
    this.men.clear();
    this.now = null;
    this.lastT = -99;
    this.box.hidden = true;
    this.card(null);
  }
  update(dt: number) {
    if (this.briefT > 0 && (this.briefT -= dt) <= 0) this.brief.style.opacity = '0';
    const c = this.now;
    if (c && (this.g.time - c.t > LONG || c.n.down || c.n.gone)) {
      this.now = null;
      this.box.hidden = true;
    }
  }
  /** Called when the camera of this picture stands. */
  place() {
    const c = this.now;
    if (!c) return;
    const cam = this.g.camera,
      W = this.root.clientWidth,
      H = this.root.clientHeight,
      p = head(c.n, this.p);
    p.y += 0.38;
    p.applyMatrix4(cam.matrixWorldInverse);
    const back = p.z > -0.2,
      f = 1 / Math.tan((cam.fov * Math.PI) / 360);
    let x = ((p.x * f) / cam.aspect / Math.max(0.2, Math.abs(p.z))) * 0.5,
      y = ((-p.y * f) / Math.max(0.2, Math.abs(p.z))) * 0.5;
    const X = 0.5 - 90 / W,
      Y = 0.5 - 90 / H,
      out = back || Math.abs(x) > X || Math.abs(y) > Y;
    if (out) {
      if (back) y = 0.12;
      const k = back || Math.abs(x) / X > Math.abs(y) / Y ? X / Math.max(1e-3, Math.abs(x)) : Y / Math.max(1e-3, Math.abs(y));
      x *= k;
      y = Math.max(-Y, Math.min(Y, back ? y : y * k));
    }
    const left = x < 0,
      a = '<i></i>';
    const html = !out ? c.text : Math.abs(x) < X - 0.01 ? c.text : left ? `<i style="transform:scaleX(-1)"></i>${c.text}` : c.text + a;
    if (this.box.innerHTML !== html) this.box.innerHTML = html;
    this.box.style.transform = `translate(${((0.5 + x) * W).toFixed(1)}px,${((0.5 + y) * H).toFixed(1)}px) translate(${out && Math.abs(x) >= X - 0.01 ? (left ? '-2.4rem' : 'calc(-100% + 2.4rem)') : '-50%'},-100%)`;
    this.box.hidden = false;
  }
  card(q: { title: string; facts: [string, string][]; next: string } | null) {
    this.sheet?.remove();
    this.sheet = null;
    if (!q) return;
    const s = (this.sheet = el('div', 'pt-card', this.root)),
      l = (el('h2', '', s, q.title), el('dl', '', s));
    for (const [a, b] of q.facts) {
      el('dt', '', l, a);
      el('dd', '', l, b);
    }
    for (const [k, t] of [
      ['Enter', 'Again'],
      ['N', `Next version: ${q.next}`],
    ]) {
      const p = el('p', '', s);
      el('kbd', '', p, k);
      p.append(t);
    }
  }
  end() {
    this.root.remove();
  }
}
const head = (n: Person, o: V3) => (n.rig ? n.rig.bone('Head', o) : o.copy(n.position).setY(n.position.y + 1.7));
