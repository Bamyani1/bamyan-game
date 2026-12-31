import * as THREE from 'three';
import type { Game, V3 } from '../core/types';
import { next } from '../core/next';
import type { Pair } from '../core/read';
import { C } from '../ui/kilim';
import { keyed } from '../ui/keys';
import type { War } from './index';
import { minds } from './mind';
import { SNAP } from './snap';
/** What a man with a gun sees on the screen: the cross, the sign for a hit, the glass of a scope, his ammunition, and where he was hit from. */
const CSS = `
.b-mini{transition:opacity .25s}.b-hud.c-aim .b-mini{opacity:.12}.c-hud{position:absolute;inset:0;transition:opacity .2s}.c-hud.off{opacity:0}
.c-eye{position:absolute;left:50%;top:50%;width:18rem;height:18rem;transform:translate(-50%,-50%)}
.c-glass{position:absolute;inset:0;opacity:0;background:radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 0 calc(var(--i)*.926),rgba(2,2,3,.55) calc(var(--i)*.958),#020203 var(--i),#020203 var(--o),rgba(2,2,3,0) calc(var(--o)*1.04))}
.c-glass svg{position:absolute;left:50%;top:50%;width:87vh;height:87vh;transform:translate(-50%,-50%) scale(var(--k))}
.c-air{position:absolute;left:50%;top:calc(50% + 30vh);width:9rem;height:.28rem;margin-left:-4.5rem;background:rgba(20,16,12,.5);opacity:0;transition:opacity .25s}.c-air i{display:block;height:100%;background:${C.turq};transform-origin:left}.c-air.no i{background:#ff8f73}
.c-stop{position:absolute;left:0;top:0;width:1rem;height:1rem;margin:-.5rem;opacity:0}.c-stop::before,.c-stop::after{content:'';position:absolute;left:.42rem;top:0;width:.16rem;height:1rem;background:#ff8f73;box-shadow:0 0 .12rem rgba(18,12,6,.9);transform:rotate(45deg)}.c-stop::after{transform:rotate(-45deg)}
.c-gun{position:absolute;right:2.2rem;bottom:2rem;text-align:right;text-shadow:var(--sh);font:500 1.15rem/1.25 Kufi;word-spacing:.14em}.c-gun::before{content:'';position:absolute;inset:-2rem -2.2rem -2rem -4rem;z-index:-1;background:radial-gradient(closest-side,rgba(18,12,6,.45),rgba(18,12,6,.2) 55%,rgba(18,12,6,0))}
.c-gun b{font:500 2.7rem/1 Kufi;font-variant-numeric:tabular-nums}.c-gun b.few{color:#ffd592}.c-gun b.no{color:#ff8f73}.c-gun b.sure{color:#8fe0d0}.c-gun u{text-decoration:none;font:500 1.35rem/1 Kufi;font-variant-numeric:tabular-nums;opacity:.8;margin-left:.55rem}.c-gun s{display:block;text-decoration:none;font-size:.95rem;letter-spacing:.3rem;line-height:1.1rem;margin-right:-.3rem;color:#b9c08a}.c-gun p{margin:0 0 .2rem}.c-gun p span+span{margin-left:.6rem;opacity:.8}.c-gun em{display:block;font-style:normal;height:1.6rem;color:#ffd592}
`;
/** Fine lines of the scope: thick outside, thin inside, and dots to judge how far it is. */
const GLASS = (() => {
  const l = (x: number, y: number, X: number, Y: number, w: number) => `<path d="M${x} ${y}L${X} ${Y}" stroke-width="${w}"/>`,
    dots = [6, 12, 18, 24]
      .flatMap((k) => [
        [k, 0],
        [-k, 0],
        [0, k],
        [0, -k],
      ])
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".42"/>`)
      .join('');
  return `<svg viewBox="-100 -100 200 200" fill="none" stroke="#050505" stroke-linecap="butt">${l(-94, 0, -32, 0, 2.1)}${l(94, 0, 32, 0, 2.1)}${l(0, 94, 0, 32, 2.1)}${l(-32, 0, 32, 0, 0.32)}${l(0, -94, 0, 32, 0.32)}<g fill="#050505" stroke="none">${dots}</g></svg>`;
})();
const el = (tag: string, cls = '', parent?: Element | null) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    parent?.appendChild(e);
    return e;
  },
  _p = new THREE.Vector3(),
  _q = new THREE.Vector3();
const PLUS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
  SLANT = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
/** The sign for a man who goes down: warm, but not blood. */
const WARM = '#ffa432',
  /** seconds the sign of a blow stands */ BLOW = 1.2;
const LOAD: Pair = ['{R} loads', '{R} پر می‌کند'],
  MARK: Pair = ['{R} again on the mark'],
  NONE: Pair = ['No ammunition', 'مرمی خلاص است'];
const ray = (x: CanvasRenderingContext2D, m: number, a: number, from: number, to: number) => {
  x.moveTo(m + Math.cos(a) * from, m + Math.sin(a) * from);
  x.lineTo(m + Math.cos(a) * to, m + Math.sin(a) * to);
};
export class Sign {
  private root = el('div', 'c-hud');
  private css = el('style');
  private eye = el('canvas', 'c-eye', this.root) as HTMLCanvasElement;
  private x = this.eye.getContext('2d')!;
  private glass = el('div', 'c-glass');
  private air = el('div', 'c-air');
  private bar = el('i', '', this.air);
  private stop = el('div', 'c-stop', this.root);
  private gun = el('div', 'c-gun', this.root);
  private names = el('p', '', this.gun);
  private n = el('b', '', this.gun);
  private spare = el('u', '', this.gun);
  private eggs = el('s', '', this.gun);
  private say = el('em', '', this.gun);
  private last = '';
  private px = 0;
  private gap = 1;
  private t = 0;
  /** seconds the name of a gun he has just taken still stands */ private named = 0;
  private which = '';
  private up = false;
  constructor(private war: War) {
    this.css.textContent = CSS;
    this.glass.innerHTML = GLASS;
    this.root.prepend(this.glass);
    this.root.append(this.air);
  }
  private get g(): Game {
    return this.war.g;
  }
  remove() {
    if (!this.up) return;
    this.up = false;
    this.root.parentElement?.classList.remove('c-aim');
    this.root.remove();
    this.css.remove();
    this.corner([0, 0]);
  }
  private corner(c: [number, number]) {
    (this.g.ui as unknown as { keptOff: [number, number] }).keptOff = c;
  }
  draw(dt: number) {
    const G = this.war.guns,
      g = this.g,
      w = G.now,
      home = document.querySelector('.b-hud');
    if (
      !home ||
      g.player.vehicle ||
      (g.player.state !== 'foot' && !G.saddle?.riding) ||
      (!w && !this.war.men.size && !this.war.trucks.size && !this.war.me.blows.length)
    )
      return this.remove();
    if (!this.up) {
      this.up = true;
      document.head.append(this.css);
      home.append(this.root);
      this.last = '';
    }
    const armed = !!w && G.on;
    this.root.classList.toggle('off', !!w && !G.on);
    this.gun.hidden = !armed;
    /* he stands where the small map is */ home.classList.toggle(
      'c-aim',
      armed && G.k > 0.4 && G.e < 0.5 && (g.player.camera as unknown as { shoulder: number }).shoulder > 0,
    );
    if (!armed) {
      this.last = '';
      this.stop.style.opacity = this.glass.style.opacity = '0';
      if (!w) {
        this.fresh();
        this.danger(dt);
      }
      return;
    }
    /* the scope opens from the middle: first a small ring, then its black reaches over the whole picture */ const q = G.glass,
      wide = 5 + 38.4 * q;
    this.glass.style.opacity = String(Math.min(1, q * 5));
    if (q > 0) {
      this.glass.style.setProperty('--i', `${wide.toFixed(2)}vh`);
      this.glass.style.setProperty('--o', `${(wide * 1.12 + 190 * q ** 3).toFixed(2)}vh`);
      this.glass.style.setProperty('--k', (wide / 43.4).toFixed(4));
    }
    this.air.style.opacity = G.glass > 0.5 && G.breath < 0.98 ? '1' : '0';
    this.bar.style.transform = `scaleX(${G.breath.toFixed(3)})`;
    this.air.classList.toggle('no', !G.holding && G.breath < 0.35);
    this.cross(dt);
    const show = G.blocked && G.k > 0.3 && G.e < 0.5;
    this.stop.style.opacity = show ? '1' : '0';
    if (show) {
      _p.copy(G.stop).project(g.camera);
      this.stop.style.transform = `translate(${((_p.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - _p.y * 0.5) * innerHeight).toFixed(1)}px)`;
    }
    if (w.gun.id !== this.which) {
      this.which = w.gun.id;
      this.named = 3.5;
    }
    this.names.hidden = (this.named -= dt) <= 0;
    if ((this.t -= dt) > 0) return;
    this.t = 0.06;
    const pad = g.input.usingPad,
      hint = G.snap.state === 'open' && G.snap.wins < SNAP.learn,
      k = `${w.gun.id}|${w.rounds}|${w.spare}|${G.loading > 0}|${!!w.sure}|${hint}|${G.frag.count}|${pad}|${g.settings.dari}`;
    if (k === this.last) return;
    this.last = k;
    this.corner([15, 9]);
    this.names.textContent = '';
    this.both(this.names, w.gun.name);
    this.n.textContent = String(w.rounds);
    this.n.className = !w.rounds ? 'no' : w.sure ? 'sure' : w.rounds <= Math.max(1, w.gun.mag * 0.25) ? 'few' : '';
    this.spare.textContent = String(w.spare);
    this.eggs.textContent = G.frag.count ? '●'.repeat(Math.min(6, G.frag.count)) : '';
    this.say.textContent = '';
    const tell = G.loading > 0 ? (hint ? MARK : null) : w.rounds > w.gun.mag * 0.25 ? null : w.spare ? LOAD : w.rounds ? null : NONE;
    if (tell) this.both(this.say, tell, pad);
  }
  private both(e: Element, t: Pair, pad?: boolean) {
    t.slice(0, this.g.settings.dari && t[1] ? 2 : 1).forEach((s, i) => {
      const q = el('span', i ? 'fa' : '', e);
      if (pad === undefined) q.textContent = s!;
      else keyed(q as HTMLElement, s, pad);
      if (i) (q as HTMLElement).dir = 'rtl';
      if (!i) e.append(' ');
    });
  }
  /** An empty sheet; how many of its dots are one rem. */
  private fresh() {
    const x = this.x,
      r = Math.min(2, devicePixelRatio || 1) * parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (r !== this.px) {
      this.px = r;
      this.eye.width = this.eye.height = Math.round(r * 18);
    }
    x.clearRect(0, 0, this.eye.width, this.eye.width);
    x.lineCap = 'round';
    return r;
  }
  private cross(dt: number) {
    const G = this.war.guns,
      g = this.g,
      x = this.x,
      q = G.now!.gun,
      r = this.fresh(),
      m = this.eye.width / 2,
      dpr = Math.min(2, devicePixelRatio || 1);
    /* as wide as the bullets really spread */ const half = (innerHeight * dpr) / 2 / Math.tan(THREE.MathUtils.degToRad(g.camera.fov / 2)),
      wide = Math.tan(G.wide) * half;
    this.gap += (wide - this.gap) * (1 - Math.exp(-30 * dt));
    const gap = Math.min(m * 0.8, Math.max(r * 0.16, this.gap)),
      col = G.blocked ? '#ff8f73' : G.foe ? '#ff7a62' : '#f3e9d4',
      line = (f: () => void, w: number, c: string, edge = 0.13, dark = 0.6) => {
        for (const [d, o] of [
          [r * w + r * edge, `rgba(18,12,6,${dark})`],
          [r * w, c],
        ] as const) {
          x.lineWidth = d;
          x.strokeStyle = o;
          x.beginPath();
          f();
          x.stroke();
        }
      };
    this.beat(r, m, line);
    if (next.on) this.own(r, m, line);
    /* the sights do it themselves */ const seen =
      next.on && G.e > 0.5 ? 0 : (g.player.camera as unknown as { view: number }).view === 2 ? 1 - G.k : 1 - Math.min(1, G.e * 2);
    if (seen > 0.02 && G.glass < 0.5 && G.load < 0) {
      x.globalAlpha = (0.55 + 0.4 * Math.max(G.k, G.foe ? 1 : 0)) * seen;
      const len = r * (0.5 - 0.12 * G.k);
      if (q.pellets)
        line(
          () => {
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + Math.PI / 4;
              x.moveTo(m + Math.cos(a - 0.42) * gap, m + Math.sin(a - 0.42) * gap);
              x.arc(m, m, gap, a - 0.42, a + 0.42);
            }
          },
          0.12,
          col,
        );
      else
        line(
          () => {
            for (const [i, j] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ]) {
              x.moveTo(m + i * gap, m + j * gap);
              x.lineTo(m + i * (gap + len), m + j * (gap + len));
            }
          },
          0.12,
          col,
        );
      x.fillStyle = 'rgba(18,12,6,.6)';
      x.beginPath();
      x.arc(m, m, r * 0.13, 0, 7);
      x.fill();
      x.fillStyle = col;
      x.beginPath();
      x.arc(m, m, r * 0.075, 0, 7);
      x.fill();
    }
    /* the red dot stands where the barrel points, and is seen only through the glass of its tube */ const F = G.now!.held.fine?.s;
    if (F?.dot && G.e * G.now!.held.s > 0.5) {
      const o = G.now!.held.o,
        C = g.camera,
        on = (p: THREE.Vector3) =>
          p
            .project(C)
            .setZ(0)
            .set(p.x * half * C.aspect * Math.tan(THREE.MathUtils.degToRad(C.fov / 2)), -p.y * half * Math.tan(THREE.MathUtils.degToRad(C.fov / 2)), 0),
        d = _p
          .set(...F.tip)
          .sub(_q.set(...F.at))
          .transformDirection(o.matrixWorld)
          .multiplyScalar(500)
          .add(C.position),
        t = _q.applyMatrix4(o.matrixWorld),
        wideT = (F.dot / t.distanceTo(C.position)) * half;
      on(d);
      on(t);
      const off = d.distanceTo(t);
      if (off < wideT) {
        const X = m + d.x,
          Y = m + d.y,
          R = r * 0.42,
          f = x.createRadialGradient(X, Y, 0, X, Y, R);
        for (const [at, c] of [
          [0, 'rgba(255,214,196,1)'],
          [0.12, 'rgba(255,72,44,1)'],
          [0.26, 'rgba(255,30,16,.95)'],
          [0.34, 'rgba(255,24,12,.3)'],
          [1, 'rgba(255,20,10,0)'],
        ] as const)
          f.addColorStop(at, c);
        x.globalAlpha = Math.min(1, (1 - off / wideT) * 6);
        x.fillStyle = f;
        x.fillRect(X - R, Y - R, 2 * R, 2 * R);
      }
    }
    if (G.load >= 0 && !next.on) {
      x.globalAlpha = 0.9;
      line(() => x.arc(m, m, r * 1.7, -Math.PI / 2, -Math.PI / 2 + Math.max(0.02, G.load) * Math.PI * 2), 0.14, C.ochre);
    }
    /* a hit: four short strokes that jump out and go; longer and red when he goes down, with a ring for the head */ const T = G.hitDown ? 0.42 : 0.26;
    if (G.hitT < T && !next.on) {
      const t = G.hitT / T,
        pop = 1 - (1 - t) ** 3,
        u = r * (0.34 + (G.hitDown ? 0.42 : 0.26) * pop),
        l = r * (G.hitDown ? 0.62 : 0.42);
      x.globalAlpha = 1 - t * t;
      line(
        () => {
          for (const [i, j] of [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ]) {
            x.moveTo(m + i * u * 0.7071, m + j * u * 0.7071);
            x.lineTo(m + i * (u + l) * 0.7071, m + j * (u + l) * 0.7071);
          }
        },
        G.hitDown ? 0.17 : 0.13,
        G.hitDown ? '#ff5a3c' : '#fff',
      );
      if (G.hitHead) line(() => x.arc(m, m, u + l + r * 0.12, 0, 7), 0.08, G.hitDown ? '#ff5a3c' : '#fff');
    }
    this.danger(dt);
  }
  /** While he loads a point runs round the middle to a mark and is there when the magazine clicks in; hit, the mark jumps out and goes. */
  private beat(r: number, m: number, line: (f: () => void, w: number, c: string, edge?: number, dark?: number) => void) {
    const G = this.war.guns,
      x = this.x,
      S = G.snap,
      R = r * 1.55,
      /* seconds as angles: the click is at the top */ at = (s: number) => -Math.PI / 2 - s * 5.2,
      ago = G.t - S.at,
      mark = (R: number, w: number, c: string) => line(() => x.arc(m, m, R, at(SNAP.before), at(-SNAP.after)), w, c, 0.12, 0.7);
    if (S.state === 'won' && ago < 0.4) {
      const k = 1 - (1 - ago / 0.4) ** 3;
      x.globalAlpha = 1 - (ago / 0.4) ** 2;
      line(() => x.arc(m, m, R + r * 0.75 * k, 0, 7), 0.16 * (1 - 0.6 * k), '#8fe0d0', 0.12, 0.7);
      mark(R, 0.34, '#eafff9');
    } else if (S.state === 'lost' && ago < 0.25) {
      x.globalAlpha = 0.5 * (1 - ago / 0.25);
      mark(R, 0.2, '#b9ae95');
    } else if (G.loading > 0 && S.state === 'open' && S.left < SNAP.show) {
      x.globalAlpha = Math.min(1, (SNAP.show - S.left) / 0.12);
      line(() => x.arc(m, m, R, at(SNAP.show), at(SNAP.before)), 0.045, '#fbf6ea', 0.1, 0.45);
      mark(R, 0.24, '#8fe0d0');
      const a = at(S.left);
      line(() => ray(x, m, a, R - r * 0.28, R + r * 0.28), 0.13, '#fff');
    }
    x.globalAlpha = 1;
  }
  /** The new version: a fine cross in his eyes while he aims from the hip; a hit is four thin strokes that stand still; when he goes down they are wider, warmer and stay longer. */
  private own(r: number, m: number, line: (f: () => void, w: number, c: string, edge?: number, dark?: number) => void) {
    const G = this.war.guns,
      x = this.x,
      rays = (l: number[][], a: number, b: number, k = 1) => {
        for (const [i, j] of l) {
          x.moveTo(m + i * a * k, m + j * a * k);
          x.lineTo(m + i * b * k, m + j * b * k);
        }
      };
    if (G.e > 0.5 && G.fine > 0.02) {
      const gap = Math.min(m * 0.6, Math.max(r * 0.3, this.gap * 0.8));
      x.globalAlpha = 0.8 * G.fine;
      line(() => rays(PLUS, gap, gap + r * 0.36), 0.055, G.foe ? '#ff8b76' : '#fbf6ea');
    }
    const last = G.hitDown,
      T = last ? 0.45 : 0.2;
    if (G.hitT >= T) return;
    x.globalAlpha = Math.min(1, (1 - G.hitT / T) * 2.2);
    if (last) line(() => rays(SLANT, r * 0.5, r * 1.4, 0.7071), 0.19, WARM, 0.17, 0.85);
    else line(() => rays(SLANT, r * 0.4, r * 0.95, 0.7071), 0.12, '#fff', 0.15, 0.8);
    if (G.hitHead) line(() => rays(PLUS, r * 0.65, r * 0.9), last ? 0.16 : 0.12, last ? WARM : '#fff', 0.15, 0.8);
  }
  /** Round about him, seen from above, ahead is up: who takes aim at him, a heavy gun about to shoot, a grenade beside him, and where the bullet came from that struck him. */
  private danger(dt: number) {
    const W = this.war,
      x = this.x,
      r = this.px,
      m = this.eye.width / 2,
      P = this.g.player.position,
      cy = this.g.player.camera.yaw;
    /* never more than the three strongest at once */ const arcs: [V3, number, string, number][] = [],
      M = W.me;
    for (const s of minds(this.g).signs) if (s.kind === 'aim') arcs.push([s.who.position, s.k, '#ffd592', 0.2 + s.k * 0.3]);
    for (const t of W.trucks) if (t.warn >= 0) arcs.push([t.position, t.warn, '#ff8f73', 0.2 + t.warn * 0.34]);
    for (const n of W.flying) {
      const l = n.at.distanceTo(P);
      if (l > n.radius + 3 || !n.left) continue;
      arcs.push([n.at, 2, '#ff5a3c', 0.3]);
      const a = cy - Math.atan2(n.at.x - P.x, n.at.z - P.z) - Math.PI / 2,
        X = m + Math.cos(a) * r * 6.7,
        Y = m + Math.sin(a) * r * 6.7;
      x.globalAlpha = (n.age * 5) % 1 < 0.6 ? 1 : 0.45;
      x.fillStyle = '#ff5a3c';
      x.beginPath();
      x.arc(X, Y, r * 0.3, 0, 7);
      x.fill();
      x.fillRect(X - r * 0.09, Y - r * 0.48, r * 0.18, r * 0.2);
      x.fillRect(X, Y - r * 0.5, r * 0.32, r * 0.09);
    }
    for (let i = M.blows.length - 1; i >= 0; i--) {
      const b = M.blows[i];
      b.t += dt;
      if (b.t > BLOW) M.blows.splice(i, 1);
      else arcs.push([b.from, 1.6 * (1 - b.t / BLOW), '#ff4a2c', 0.8]);
    }
    arcs.sort((a, b) => b[1] - a[1]);
    for (const [p, k, col, w] of arcs.slice(0, 3)) this.arc(p, cy, m, r, Math.min(1, k), col, w);
    x.globalAlpha = 1;
  }
  private arc(p: V3, cy: number, m: number, r: number, k: number, col: string, w: number) {
    const P = this.g.player.position,
      x = this.x,
      a = cy - Math.atan2(p.x - P.x, p.z - P.z) - Math.PI / 2,
      e = 0.16 + 0.14 * k;
    x.globalAlpha = Math.min(1, 0.2 + k * 0.9);
    x.beginPath();
    x.arc(m, m, r * 7.6, a - e, a + e);
    for (const [d, c] of [
      [r * (w + 0.12), 'rgba(18,12,6,.6)'],
      [r * w, col],
    ] as const) {
      x.lineWidth = d;
      x.strokeStyle = c;
      x.stroke();
    }
  }
}
