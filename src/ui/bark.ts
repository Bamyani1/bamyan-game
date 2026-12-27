import * as THREE from 'three';
import type { Person } from '../actors/person';
import type { Game, Spoken, V3 } from '../core/types';
import { link } from '../combat/view/link';
/** Short shouts over the heads. They stand in a lane of their own: story talk never holds them back, and they never break it off. */
const CSS = `
.b-bark{position:absolute;inset:0;pointer-events:none;color:#fff4dc;font:700 1.3rem/1.2 'Alegreya Sans',sans-serif;text-shadow:0 0 .12em #120c06,0 .06em .2em rgba(12,8,4,.95),0 0 .5em rgba(12,8,4,.85),0 0 1em rgba(12,8,4,.6)}
.b-bark>div{position:absolute;left:0;top:0;white-space:nowrap;will-change:transform}
.b-bark i{display:none;width:0;height:0;margin:0 .45em .08em 0;border:.3em solid transparent;border-right:.5em solid #fff4dc;border-left:0;vertical-align:middle;filter:drop-shadow(0 0 .15em #120c06)}
.b-bark .r i{margin:0 0 .08em .45em;border-left:.5em solid #fff4dc;border-right:0}
.b-bark .l i,.b-bark .r i{display:inline-block}
.b-bark .r{display:flex;flex-direction:row-reverse;align-items:center}
.b-bark b{margin-right:.5em;color:#ffd592;font-weight:700}`;
const FAR = 45,
  /** s it stands */ LONG = 1.5,
  /** s its voice may come later */ LATE = 0.4,
  /** s until the same man calls the same words again */ SAME = 6,
  /** px to the edge of the picture and to what else stands on it */ EDGE = 28,
  GAP = 8,
  /** round the cross while he aims: half its width and height, × the height of the picture */ CROSS = [0.2, 0.13];
/** What a shout never covers: the goal, the rounds, the small map and the name over it, the lines of the story. */
const KEEP = '.b-obj,.c-gun,.b-corner,.b-place,.b-sub';
interface Shout {
  who: Person | string;
  id: string;
  text: string;
  t: number;
  at?: V3;
  radio: boolean;
  voice?: Spoken | null;
  box: HTMLElement;
  w: number;
  h: number;
  /** the side of the picture it stood on last, -1 left */ side: number;
}
export interface BarkOptions {
  /** over the radio: his name in front, high in the middle */ radio?: boolean;
  /** where it comes from, for somebody who is only a name */ at?: V3;
}
class Barks {
  private root = document.createElement('div');
  private now: Shout[] = [];
  private said = new Map<string, number>();
  private keep: DOMRect[] = [];
  private keepT = -9;
  private p = new THREE.Vector3();
  private lost = -9;
  constructor(private g: Game) {
    const ui = document.getElementById('ui')!,
      css = document.createElement('style');
    css.textContent = CSS;
    this.root.className = 'b-bark';
    this.root.append(css);
    ui.append(this.root);
    g.engine.before.push(() => this.place());
    /* he has lost: nobody shouts on into it, nor begins when the talk is broken off */ g.on('mission:fail', () => {
      this.lost = g.time;
      this.sweep(true);
    });
  }
  private sound(k: string, vol: number) {
    if (this.g.audio.has?.(k)) this.g.audio.play(k, { vol });
  }
  private over(s: Shout) {
    return this.g.time - s.t > Math.max(LONG, (s.voice?.secs ?? 0) + 0.2) || this.g.time < s.t || (typeof s.who !== 'string' && (s.who.down || s.who.gone));
  }
  private sweep(all = false) {
    this.now = this.now.filter((s) => {
      if (!all && !this.over(s)) return true;
      s.box.remove();
      s.voice?.stop();
      if (s.radio) this.sound('radio_off', 0.5);
      return false;
    });
  }
  add(who: Person | string, text: string, o: BarkOptions) {
    const g = this.g,
      t = g.time,
      man = typeof who === 'string' ? null : who,
      id = man ? man.id : (who as string),
      radio = !!o.radio,
      key = id + '|' + text;
    this.sweep();
    if (t >= this.lost && t - this.lost < 1) return false;
    if (!man && !radio && !o.at) return false;
    if (man && (man.down || man.gone)) return false;
    if (!radio && (man?.position ?? o.at!).distanceTo(g.player.position) > FAR) return false;
    if (this.now.length > 1 || this.now.some((s) => s.id === id)) return false;
    const before = this.said.get(key) ?? -99;
    if (t >= before && t - before < SAME) return false;
    if (this.said.size > 80) this.said.clear();
    this.said.set(key, t);
    const box = document.createElement('div');
    box.append(document.createElement('i'));
    if (radio) box.append(Object.assign(document.createElement('b'), { textContent: id }));
    box.append(text);
    box.style.visibility = 'hidden';
    this.root.append(box);
    const s: Shout = { who, id, text, t, at: o.at?.clone(), radio, box, w: 0, h: 0, side: 0 };
    this.now.push(s);
    this.voice(s);
    if (radio) this.sound('radio_on', 0.6);
    if (bark.log.length > 400) bark.log.splice(0, 200);
    bark.log.push({ t, id, text });
    return true;
  }
  private voice(s: Shout) {
    const m = typeof s.who === 'string' ? null : s.who;
    s.voice = this.g.audio.voices?.say(s.id, s.text, () => (m ? (m.rig?.bone('Head', new THREE.Vector3()) ?? m.position) : (s.at ?? null)));
  }
  private get hidden() {
    const ui = this.root.parentElement!;
    return this.g.paused || !!ui.querySelector('.b-lb,.b-hud.off') || this.g.player.camera.mode === 'photo';
  }
  /** Once the camera of this picture stands. */
  private place() {
    if (!this.now.length) return;
    this.sweep();
    /* somebody else was still talking */ for (const s of this.now) if (!s.voice && this.g.time - s.t < LATE) this.voice(s);
    const hide = this.hidden;
    this.root.style.visibility = hide ? 'hidden' : '';
    if (hide || !this.now.length) return;
    const W = this.root.clientWidth,
      H = this.root.clientHeight,
      t = performance.now();
    if (Math.abs(t - this.keepT) > 200) {
      this.keepT = t;
      this.keep = [...this.root.parentElement!.querySelectorAll(KEEP)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    }
    const taken = this.keep.slice();
    if (link.gun.out && (this.g.input.mouse.right || link.gun.ads > 0.1))
      taken.push(new DOMRect(W / 2 - CROSS[0] * H, H / 2 - CROSS[1] * H, 2 * CROSS[0] * H, 2 * CROSS[1] * H));
    for (const s of this.now) {
      let x = W / 2,
        y = H / 6;
      if (!s.radio) [x, y] = this.spot(s, W, H);
      s.box.className = s.side < 0 ? 'l' : s.side > 0 ? 'r' : '';
      if (!s.w) {
        s.w = s.box.offsetWidth;
        s.h = s.box.offsetHeight;
      }
      const left = s.side < 0 ? EDGE : s.side > 0 ? W - EDGE - s.w : Math.max(EDGE, Math.min(W - EDGE - s.w, x - s.w / 2));
      let top = Math.max(EDGE, Math.min(H - EDGE - s.h, y - s.h));
      const hit = (q: number) => taken.find((r) => left < r.right + GAP && left + s.w > r.left - GAP && q < r.bottom + GAP && q + s.h > r.top - GAP);
      /* up out of the way, and down where there is no room above */ for (const up of [true, false]) {
        let q = top;
        for (let i = 0, r = hit(q); r && i < 6; i++, r = hit(q)) q = up ? r.top - GAP - s.h - 1 : r.bottom + GAP + 1;
        if (q >= EDGE && q + s.h <= H - EDGE && !hit(q)) {
          top = q;
          break;
        }
      }
      s.box.style.transform = `translate(${left.toFixed(1)}px,${top.toFixed(1)}px)`;
      s.box.style.visibility = '';
      taken.push(new DOMRect(left, top, s.w, s.h));
    }
  }
  /** Over his head, or where the edge of the picture is nearest to him; `side` says at which one. */
  private spot(s: Shout, W: number, H: number): [number, number] {
    const cam = this.g.camera,
      p = this.p,
      was = s.side;
    if (typeof s.who === 'string') p.copy(s.at!);
    else if (s.who.rig) s.who.rig.bone('Head', p);
    else p.copy(s.who.position).setY(s.who.position.y + 1.7);
    p.y += 0.38;
    p.applyMatrix4(cam.matrixWorldInverse);
    const back = p.z > -0.2,
      f = 1 / Math.tan((cam.fov * Math.PI) / 360),
      far = Math.max(0.2, Math.abs(p.z)),
      x = 0.5 + ((p.x * f) / cam.aspect / far) * 0.5,
      y = 0.5 - ((p.y * f) / far) * 0.5;
    s.side = 0;
    if (back) s.side = was && Math.abs(p.x) < 1 ? was : p.x < 0 ? -1 : 1;
    else if (x < 0.02) s.side = -1;
    else if (x > 0.98) s.side = 1;
    if (!was !== !s.side) s.w = 0;
    return [x * W, (back ? 0.62 : y) * H];
  }
}
const all = new WeakMap<Game, Barks>();
/** Shows a shout over his head, or with an arrow at the edge of the picture. At most two stand at once, of two people. False: not shown, because he is too far away, he or two others shout already, or he has just called the same. */
export function bark(g: Game, who: Person | string, text: string, o: BarkOptions = {}): boolean {
  let b = all.get(g);
  if (!b) all.set(g, (b = new Barks(g)));
  return b.add(who, text, o);
}
/** what was shown, for the tests */ bark.log = [] as { t: number; id: string; text: string }[];
