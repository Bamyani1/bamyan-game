import type { Pair } from '../../core/read';
import type { Game, V3 } from '../../core/types';
import { C } from '../../ui/kilim';
import { key as keyName } from '../../ui/keys';
import type { Man, Squad } from './guards';
import type { Lights } from './lights';
import type { Noise, Source } from './noise';
import type { Order, Orders } from './orders';
import type { Rifle } from './rifle';
import { NOTE } from './missions/02_latif/words';
/** What stands on the screen in Sangar besides the usual: the cross hair, cartridges, the three arm signs, the noises to come, whether a light is on him, and where shots come from. */
const CSS = `
.t-hud{position:absolute;inset:0;transition:opacity .3s}.t-hud.off{opacity:0}
.t-eye{position:absolute;left:50%;top:50%;width:15rem;height:15rem;transform:translate(-50%,-50%)}
.t-low{position:absolute;right:2rem;bottom:1.9rem;display:flex;flex-direction:column;align-items:flex-end;gap:.8rem;text-shadow:var(--sh)}
.t-low::before{content:'';position:absolute;inset:-2rem -2rem -1.9rem -3rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.5),rgba(18,12,6,.25) 55%,rgba(18,12,6,0))}
.t-gun{display:flex;align-items:center;gap:.55rem;font:500 1.5rem/1 Kufi;font-variant-numeric:tabular-nums}.t-gun i{display:block;width:.36rem;height:1.5rem;border-radius:.18rem .18rem .05rem .05rem;background:linear-gradient(#e8b877 0 34%,#b98a35 34%);box-shadow:0 0 .2rem rgba(18,12,6,.8);transition:opacity .15s,transform .15s}.t-gun i.no{opacity:.22;transform:translateY(.16rem)}.t-gun span{margin-left:.5rem;opacity:.85}
.t-say{display:flex;gap:.9rem}.t-say div{display:flex;align-items:center;gap:.4rem;font:500 1.05rem Kufi;position:relative;padding-bottom:.42rem;transition:opacity .2s}.t-say div.no{opacity:.42}.t-say u{position:absolute;left:0;right:0;bottom:0;height:.18rem;background:rgba(234,223,201,.22);text-decoration:none}.t-say u::after{content:'';position:absolute;inset:0;background:${C.ochre};transform:scaleX(var(--k,1));transform-origin:left}.t-say .on u::after{background:${C.turq}}
.t-near{display:flex;flex-direction:column;align-items:flex-end;gap:.32rem;font-size:1.08rem}.t-near p{margin:0;display:flex;align-items:center;gap:.6rem}.t-near p b{font:500 1.08rem Kufi;font-variant-numeric:tabular-nums;min-width:4.3rem;text-align:right}.t-near p.on{color:#8fe3c5}.t-near p.soon{color:#ffd592}
.t-cover{position:absolute;left:50%;bottom:21%;transform:translateX(-50%);font:500 1.15rem Kufi;text-shadow:var(--sh);color:#8fe3c5;opacity:0;transition:opacity .2s;white-space:nowrap}.t-cover.on{opacity:1}.t-cover.bad{color:#ffb39e}
`;
const el = (tag: string, cls = '', parent?: Element | null, text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e; };
const SIGN: [Order, string, Pair][] = [['noise', '1', ['Noise', 'صدا']], ['dark', '2', ['Dark', 'تاریکی']], ['stone', '3', ['Stone', 'سنگ']]], PADK: Record<Order, string> = { noise: '◀', dark: '▲', stone: '▶' };
export class Hud {
  private root = el('div', 't-hud'); private css = el('style'); private eye: HTMLCanvasElement; private x: CanvasRenderingContext2D; private gun: HTMLElement; private shells: HTMLElement[] = []; private spare: HTMLElement; private say: Record<string, HTMLElement> = {}; private near: HTMLElement; private cover: HTMLElement; private last = ''; private rows: HTMLElement[] = []; private t = 0; private px = 0; private pad = false; /** shown only after they were explained */ orders = false;
  constructor(private g: Game) {
    this.css.textContent = CSS; document.head.appendChild(this.css); document.querySelector('.b-hud')!.appendChild(this.root); this.eye = el('canvas', 't-eye', this.root) as HTMLCanvasElement; this.x = this.eye.getContext('2d')!; this.cover = el('div', 't-cover', this.root); const low = el('div', 't-low', this.root); this.near = el('div', 't-near', low); this.gun = el('div', 't-gun', low) as HTMLElement; for (let i = 0; i < 5; i++) this.shells.push(el('i', '', this.gun)); this.spare = el('span', '', this.gun); const row = el('div', 't-say', low); for (const [id, k, t] of SIGN) { const d = (this.say[id] = el('div', '', row)); const c = el('span', 'b-key sm', d, k); c.dataset.k = k; c.dataset.p = PADK[id]; this.both(el('span', '', d), t); el('u', '', d); }
    this.gun.hidden = true; for (let i = 0; i < 3; i++) { const p = el('p', '', this.near); el('span', '', p); el('b', '', p); p.hidden = true; this.rows.push(p); }
  }
  remove() { this.root.remove(); this.css.remove(); this.clearCorner([0, 0]); }
  private clearCorner(c: [number, number]) { (this.g.ui as unknown as { keptOff: [number, number] }).keptOff = c; }
  /** `clear`: his friend sees this place and counts for him. */
  update(dt: number, s: { rifle: Rifle; orders: Orders; noise: Noise; lights: Lights; squad: Squad; clear: boolean; busy: boolean; fight: boolean; truck: { warn: number; pos: V3 } | null }) {
    const g = this.g; this.root.classList.toggle('off', s.busy); if (s.busy) return; const pad = g.input.usingPad; if (pad !== this.pad) { this.pad = pad; for (const d of Object.values(this.say)) { const k = d.firstElementChild as HTMLElement; k.textContent = pad ? k.dataset.p! : k.dataset.k!; } }
    this.scope(s); if ((this.t -= dt) > 0) return; this.t = 0.08; const R = s.rifle; this.clearCorner(this.orders ? [21, R.out ? 14 : 11] : [0, 0]); this.gun.hidden = !R.out; if (R.out) { const k = `${R.clip}|${R.spare}|${R.loading >= 0}`; if (k !== this.last) { this.last = k; this.shells.forEach((e, i) => e.classList.toggle('no', i >= R.clip)); this.spare.textContent = R.loading >= 0 ? 'loading' : R.clip ? `${R.spare}` : R.spare ? `${keyName('R', pad)} to load` : 'empty'; } }
    for (const [id] of SIGN) { const e = this.say[id]; /* in the fight only the lamps matter */ e.hidden = !this.orders || (s.fight && id !== 'dark'); const no = s.orders.no(id); e.classList.toggle('no', !!no); e.classList.toggle('on', id === 'dark' && s.orders.darkT > 0); e.style.setProperty('--k', String(id === 'dark' && s.orders.darkT > 0 ? s.orders.darkT / 14 : 1 - s.orders.rest(id))); }
    /* the noises whose reach he stands in, the nearest in time first */ const P = g.player.position, l: Source[] = s.clear && !s.fight ? s.noise.sources.filter((q) => Math.hypot(q.plan.at.x - P.x, q.plan.at.z - P.z) < q.plan.r + 14 && !q.quiet).sort((a, b) => a.wait - b.wait).slice(0, 3) : []; this.rows.forEach((e, i) => { const q = l[i]; e.hidden = !q; if (!q) return; const on = q.sounding, far = Math.hypot(q.plan.at.x - P.x, q.plan.at.z - P.z) > q.plan.r; e.classList.toggle('on', on && !far); e.classList.toggle('soon', !on && q.wait < 3 && !far); this.both(e.firstElementChild as HTMLElement, far ? [`${q.plan.name[0]} (come nearer)`, `${q.plan.name[1]} (نزدیک بیا)`] : q.plan.name); (e.lastElementChild as HTMLElement).textContent = on ? `now, ${Math.ceil(q.left)} s` : `in ${Math.ceil(q.wait)} s`; });
    const c = s.fight ? null : s.noise.cover, move = s.noise.ring > 1, lit = s.lights.lit; this.cover.classList.toggle('on', lit || s.lights.covered || (!!c && move)); this.cover.classList.toggle('bad', lit); const say = lit ? NOTE.onYou : s.lights.covered ? NOTE.behind : c ? NOTE.unheard : null; if (say) this.both(this.cover, say);
  }
  /** English, and the Dari after it in the same row. */
  private both(e: HTMLElement, [t, fa]: Pair) { if (e.dataset.t === t) return; e.dataset.t = t; e.textContent = t; if (this.g.settings.dari) el('span', 'fa two', e, fa); }
  private scope(s: { rifle: Rifle; squad: Squad; truck: { warn: number; pos: V3 } | null }) {
    const g = this.g, x = this.x, r = Math.min(2, devicePixelRatio || 1) * parseFloat(getComputedStyle(document.documentElement).fontSize); if (r !== this.px) { this.px = r; this.eye.width = this.eye.height = Math.round(r * 15); } const W = this.eye.width, m = W / 2; x.clearRect(0, 0, W, W); const R = s.rifle; x.lineCap = 'round';
    if (R.out && !g.player.vehicle) {
      const gap = r * (0.32 + R.spread * 1.1), c = R.on ? '#ff8f73' : '#f3e9d4'; x.globalAlpha = R.aiming ? 0.95 : 0.4; const tick = (a: number) => { x.beginPath(); x.moveTo(m + Math.cos(a) * gap, m + Math.sin(a) * gap); x.lineTo(m + Math.cos(a) * (gap + r * 0.55), m + Math.sin(a) * (gap + r * 0.55)); x.stroke(); }; for (const [w, k] of [[r * 0.3, 'rgba(18,12,6,.75)'], [r * 0.15, c]] as const) { x.lineWidth = w; x.strokeStyle = k; for (let i = 0; i < 4; i++) tick((i * Math.PI) / 2); } x.beginPath(); x.arc(m, m, r * 0.09, 0, 7); x.fillStyle = c; x.fill();
      if (R.loading >= 0) { x.globalAlpha = 0.9; x.lineWidth = r * 0.16; x.strokeStyle = C.ochre; x.beginPath(); x.arc(m, m, r * 1.25, -Math.PI / 2, -Math.PI / 2 + R.loading * Math.PI * 2); x.stroke(); }
      if (R.hitT < 0.28) { x.globalAlpha = 1 - R.hitT / 0.28; x.lineWidth = r * 0.14; x.strokeStyle = R.downed ? '#ff6a4d' : '#fff'; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, u = r * (0.5 + R.hitT * 1.6); x.beginPath(); x.moveTo(m + Math.cos(a) * u, m + Math.sin(a) * u); x.lineTo(m + Math.cos(a) * (u + r * 0.45), m + Math.sin(a) * (u + r * 0.45)); x.stroke(); } }
    }
    /* who takes aim at him, and where the last bullet came from: seen from above, ahead is up */ const cy = g.player.camera.yaw, P = g.player.position, arc = (p: V3, k: number, col: string, w: number) => { const a = cy - Math.atan2(p.x - P.x, p.z - P.z) - Math.PI / 2, q = r * 6.6, e = 0.14 + 0.16 * k; x.globalAlpha = Math.min(1, 0.25 + k * 0.75); x.lineWidth = r * w; x.strokeStyle = col; x.beginPath(); x.arc(m, m, q, a - e, a + e); x.stroke(); }; for (const q of s.squad.men as Man[]) if (!q.down && q.aimT >= 0) arc(q.pos, q.aimT, '#ffd592', 0.12 + q.aimT * 0.22); if (s.truck && s.truck.warn >= 0) arc(s.truck.pos, s.truck.warn, '#ff8f73', 0.2 + s.truck.warn * 0.35); if (s.squad.from && s.squad.fromT > 0) arc(s.squad.from, Math.min(1, s.squad.fromT), '#ff5a3c', 0.42); x.globalAlpha = 1;
  }
}
