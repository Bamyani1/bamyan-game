import * as THREE from 'three';
import { combat, mounted } from '../../combat';
import type { Game, V3, Vehicle } from '../../core/types';
import { later } from '../../core/later';
import { button } from '../../ui/keys';
import { C } from '../../ui/kilim';
import { GUNS, Turret, type Shots, type Struck } from './turret';
import { V } from './noise';
import { ARMS } from './words';
const MODEL = 'vehicles/buggy_gun.glb',
  MOST = 260,
  /** metres at which a shot tells the friend at the gun that the fight has begun */ HEARS = 170;
/** In Sangar every buggy near the player carries its two guns; in the old story none does. */
export class Arms {
  list: Turret[] = [];
  private made: THREE.Object3D[] = [];
  private busy = false;
  private sight: Sight | null = null;
  private t = 0;
  private told = false;
  private met = false;
  constructor(
    private g: Game,
    private shots: Shots = mounted(g),
  ) {
    combat(g).onNoise((at, _loud, by) => {
      if (by && (by.side === 'them' || by === combat(g).me)) for (const t of this.list) if (t.car.position.distanceTo(at) < HEARS) t.mate.calm = 0;
    });
  }
  /** One pair, as soon as the title stands. */
  prepare() {
    void later(async () => {
      const o = await this.g.assets.instance(MODEL);
      if (!o) return;
      this.made.push(o);
      this.g.engine.gate.early(o);
    }, true);
  }
  of(v: Vehicle | null) {
    return this.list.find((t) => t.car === v) ?? null;
  }
  update(dt: number, on: boolean) {
    const g = this.g;
    if (!on) {
      if (this.list.length) this.clear();
      return;
    }
    if ((this.t -= dt) <= 0) {
      this.t = 0.4;
      this.find();
    }
    const v = g.player.vehicle,
      mine = this.of(v),
      keys = !!mine && g.player.state === 'vehicle' && !g.ui.blocking;
    g.input.armed = !!mine;
    if (mine && mine.low && Math.abs(v!.speed) < 1 && v!.position.distanceTo(mine.home) < 9) {
      mine.fill();
      g.audio.play('belt_in', { pos: v!.position });
      g.ui.toast(ARMS.full);
    }
    if (dt > 0) {
      for (const t of this.list) t.update(dt, keys && t === mine);
    }
    if (keys && !this.told) {
      this.told = true;
      g.ui.toast(ARMS.title, g.input.usingPad ? (ARMS.pad.map((s) => s.replace(/\w+(?=\})/g, button)) as [string, string]) : ARMS.keys);
    }
    if (keys && mine!.mate.man && !this.met) {
      this.met = true;
      g.ui.toast(ARMS.mate, g.input.usingPad ? (ARMS.matePad.map((s) => s.replace(/\w+(?=\})/g, button)) as [string, string]) : ARMS.mateKeys);
    }
    if (mine) (this.sight ??= new Sight(g)).draw(dt, mine, !keys || g.player.camera.mode !== 'follow');
    else if (this.sight) {
      this.sight.remove();
      this.sight = null;
    }
  }
  private find() {
    const g = this.g;
    for (const t of [...this.list]) if (!g.vehicles.list.includes(t.car)) this.drop(t);
    const P = g.player,
      bare = (q: Vehicle | null) => !!q && q.look === 'buggy' && !q.dead && !this.of(q),
      v = bare(P.vehicle) ? P.vehicle : g.vehicles.list.find((q) => bare(q) && q.position.distanceTo(P.position) < MOST);
    if (!v || this.busy) return;
    const o = this.made.pop();
    if (o) return void this.list.push(new Turret(g, v, o, this.shots));
    this.busy = true;
    void g.assets.instance(MODEL).then((m) => {
      this.busy = false;
      if (m) this.made.push(m);
    });
  }
  private drop(t: Turret) {
    t.remove();
    const body = t.root.children[0];
    if (body) {
      body.removeFromParent();
      this.made.push(body);
    }
    this.list.splice(this.list.indexOf(t), 1);
  }
  clear() {
    for (const t of [...this.list]) this.drop(t);
    this.g.input.armed = false;
    this.sight?.remove();
    this.sight = null;
  }
}
const CSS = `.t-arms{position:absolute;inset:0}.t-arms.off{opacity:0}.t-arms canvas{position:absolute;left:0;top:0;width:100%;height:100%}
.t-belt{position:absolute;right:2.2rem;bottom:7.6rem;text-align:right;text-shadow:var(--sh);font:500 1.15rem/1.25 Kufi;word-spacing:.14em}.t-belt b{display:block;font:500 2.3rem/1 Kufi;font-variant-numeric:tabular-nums}.t-belt b.no{color:#ff8f73}.t-belt span+span{margin-left:.6rem;opacity:.8}.t-belt div{height:.3rem;width:9rem;margin:.45rem 0 0 auto;background:rgba(26,20,17,.65)}.t-belt i{display:block;height:100%;background:${C.ochre};transform-origin:right}.t-belt i.hot{background:#ff6a4d}`;
/** What stands on the screen while he drives the armed buggy. The cross is where he looks (none while a friend has the gun); the ring is where the barrel looks, and it lies on the cross when a shot will land there. */
class Sight {
  private root = document.createElement('div');
  private css = document.createElement('style');
  private eye = document.createElement('canvas');
  private x = this.eye.getContext('2d')!;
  private n = document.createElement('b');
  private bar = document.createElement('i');
  private names = [document.createElement('span'), document.createElement('span')];
  private last = '';
  private gap = 0.5;
  constructor(private g: Game) {
    this.root.className = 't-arms';
    this.css.textContent = CSS;
    document.head.append(this.css);
    const low = document.createElement('div'),
      rail = document.createElement('div');
    low.className = 't-belt';
    this.names[1].dir = 'rtl';
    this.names[1].className = 'fa';
    rail.append(this.bar);
    low.append(this.n, ...this.names, rail);
    this.root.append(this.eye, low);
    document.querySelector('.b-hud')!.append(this.root);
  }
  remove() {
    this.root.remove();
    this.css.remove();
  }
  draw(dt: number, t: Turret, off: boolean) {
    this.root.classList.toggle('off', off);
    if (off) return;
    const q = t.gun,
      left = t.ammo[t.sel],
      k = `${q.id}${left}`;
    if (k !== this.last) {
      this.last = k;
      this.n.textContent = String(left);
      this.n.className = left ? '' : 'no';
      this.names[0].textContent = ARMS[q.id][0];
      this.names[1].textContent = ARMS[q.id][1];
    }
    this.bar.style.transform = `scaleX(${t.heat.toFixed(2)})`;
    this.bar.className = t.hot ? 'hot' : '';
    const e = this.eye,
      x = this.x,
      s = Math.min(2, devicePixelRatio || 1),
      W = Math.round(innerWidth * s),
      H = Math.round(innerHeight * s);
    if (e.width !== W || e.height !== H) {
      e.width = W;
      e.height = H;
    }
    x.clearRect(0, 0, W, H);
    const r = s * parseFloat(getComputedStyle(document.documentElement).fontSize),
      mx = W / 2,
      my = H / 2,
      col = t.hot || t.blocked || !left ? '#ff8f73' : '#f3e9d4';
    const line = (f: () => void, w: number, c: string) => {
      for (const [d, o] of [
        [r * w + r * 0.14, 'rgba(18,12,6,.6)'],
        [r * w, c],
      ] as const) {
        x.lineWidth = d;
        x.strokeStyle = o;
        x.beginPath();
        f();
        x.stroke();
      }
    };
    x.lineCap = 'round';
    x.globalAlpha = 0.95;
    const ring = () => {
      const p = V().copy(t.points).project(this.g.camera);
      if (p.z < 1) {
        const X = (p.x * 0.5 + 0.5) * W,
          Y = (0.5 - p.y * 0.5) * H;
        line(() => x.arc(X, Y, r * 0.42, 0, 7), 0.11, col);
      }
    };
    if (t.mate.on) {
      if (t.mate.foe) ring();
      return;
    }
    this.gap += ((t.ready ? 0.42 : 0.62) + t.heat * 0.5 - this.gap) * (1 - Math.exp(-14 * dt));
    const a = r * this.gap,
      b = a + r * 0.6;
    line(
      () => {
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], ...(q.speed ? [] : [[0, -1]])]) {
          x.moveTo(mx + i * a, my + j * a);
          x.lineTo(mx + i * b, my + j * b);
        }
        if (q.speed)
          for (const h of [1.1, 1.75]) {
            x.moveTo(mx - r * 0.28, my + h * r);
            x.lineTo(mx + r * 0.28, my + h * r);
          }
      },
      0.14,
      col,
    );
    x.fillStyle = col;
    x.beginPath();
    x.arc(mx, my, r * 0.09, 0, 7);
    x.fill();
    if (!t.ready) ring();
    if (t.hitT < 0.28) {
      x.globalAlpha = 1 - t.hitT / 0.28;
      const u = r * (0.5 + t.hitT * 1.6);
      line(
        () => {
          for (const [i, j] of [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ]) {
            x.moveTo(mx + i * u * 0.7, my + j * u * 0.7);
            x.lineTo(mx + i * (u * 0.7 + r * 0.32), my + j * (u * 0.7 + r * 0.32));
          }
        },
        0.13,
        t.downed ? '#ff6a4d' : '#fff',
      );
    }
  }
}
