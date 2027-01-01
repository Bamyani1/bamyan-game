import * as THREE from 'three';
import type { Pair } from '../../core/read';
import type { Rig } from '../../actors/rig';
import type { Person } from '../../actors/person';
import { keep, pictures } from '../../ui/album';
import { Print, judge, shotOf } from '../chapter2/print';
import { here } from '../../city';
import { Act, type Info } from './act';
import { Hands, V, ease, palmAt } from './hands';
import type { Life } from './index';
import { OLD, type Old } from './old.list';
import { box, canvasTex, fuse, mats, mesh, rod, std } from './things';
/** Old pictures of the valley in free play: the photographer in the bazaar has them, the player finds each place and takes the picture again. */
const WHO = 'Baba Nasir',
  PRIZE = 2000,
  /** the picture is laid over the view from here on, m; before that it only says the way */ NEAR = 70;
const TITLE: Pair = ['Old photographs'];
const file = (id: string) => `${import.meta.env.BASE_URL}assets/old/${id}.webp`;
const image = (url: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = url;
  });
const WINDS = ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'];
/** How far and which way it is from a to b. */
export function way(ax: number, az: number, bx: number, bz: number) {
  const d = Math.hypot(bx - ax, bz - az),
    k = Math.round(Math.atan2(ax - bx, az - bz) / (Math.PI / 4)) & 7;
  return `${d < 950 ? `${Math.max(1, Math.round(d / 10)) * 10} m` : `${(d / 1000).toFixed(1)} km`} to the ${WINDS[k]}`;
}
/** The pictures he carries and the one in his hand: P holds it up, R takes out another. */
export class Envelope {
  private print: Print | null = null;
  private of = '';
  private up = false;
  /** the old picture stands over the view and fades into today */ private then: { q: Old; p: Print; t: number; k: number } | null = null;
  constructor(private L: Life) {}
  private get g() {
    return this.L.g;
  }
  private get save() {
    return this.L.save.old;
  }
  get left() {
    const s = here.core ? this.save : null;
    return s ? OLD.filter((q) => !s.got.includes(q.id)) : [];
  }
  get now() {
    const s = this.save;
    return s?.now ? (this.left.find((q) => q.id === s.now) ?? null) : null;
  }
  /** What the free camera says about its keys. */
  get keys() {
    return this.left.length && !this.g.world.atLakes ? (this.now ? 'Q looks through the old picture, R changes it. ' : 'R takes out an old picture. ') : '';
  }
  give() {
    this.L.save.old ??= { got: [] };
    /* the first in the list is the easiest */ if (!this.now) this.take(this.left[0] ?? null);
  }
  private nearest() {
    const p = this.g.player.position;
    return [...this.left].sort((a, b) => Math.hypot(a.s.x - p.x, a.s.z - p.z) - Math.hypot(b.s.x - p.x, b.s.z - p.z))[0] ?? null;
  }
  take(q: Old | null, quiet = false) {
    const g = this.g,
      s = this.save;
    if (!s) return;
    s.now = q?.id;
    this.L.store();
    if (!q) return void g.ui.toast(TITLE, ['The old pictures are back in the envelope.']);
    this.lead(q);
    if (!quiet) g.ui.toast(q.t, q.hint);
  }
  /** The way on the map goes to the nearest road, not to the spot: that he has to find. */
  private lead(q: Old) {
    const r = this.g.world.nearestRoad(q.s.x, q.s.z, 160, 3),
      p = r?.road.p;
    if (p) this.L.ui.setWaypoint(p[r!.k], p[r!.k + 2]);
    else this.L.ui.setWaypoint(q.s.x + 20, q.s.z + 20);
  }
  private load(q: Old) {
    if (this.of === q.id) return;
    this.of = q.id;
    this.print = null;
    this.g.ui.over(null);
    void image(file(q.id)).then(
      (i) => {
        if (this.of !== q.id) return;
        const c = document.createElement('canvas');
        c.width = i.naturalWidth;
        c.height = i.naturalHeight;
        c.getContext('2d')!.drawImage(i, 0, 0);
        this.print = new Print(c, q.s, `${q.t[0]}, 1973`);
        this.tall = this.print.el.style.height;
      },
      () => console.warn('no old picture', q.id),
    );
  }
  private tall = '';
  private away(q: Old) {
    const p = this.g.player.position;
    return Math.hypot(p.x - q.s.x, p.z - q.s.z);
  }
  /** The shutter of the free camera. True: the click was meant for the old picture. */
  shoot() {
    const q = this.now,
      p = this.print;
    if (this.then) return true;
    if (!this.up || !q || !p || this.of !== q.id || this.away(q) > NEAR) return false;
    if (judge(this.g, q.s).good) this.found(q, p);
    else {
      this.g.audio.play('ui_click');
      this.g.ui.toast(['Not yet'], ['The edges of the old picture must line up with the view behind it.']);
    }
    return true;
  }
  update(dt: number) {
    if (this.then) return this.fade(dt);
    const g = this.g,
      on = g.player.camera.mode === 'photo' && !!this.left.length && !g.world.atLakes;
    if (!on) return this.down();
    if (g.input.pressed('KeyR')) {
      const l = [...this.left, null],
        i = l.indexOf(this.now);
      g.audio.play('cloth', { vol: 0.5 });
      this.down();
      this.take(l[(i + 1) % l.length]);
    }
    const q = this.now;
    if (!q) return this.down();
    this.load(q);
    const p = this.print;
    if (!p) return;
    if (!this.up) {
      this.up = true;
      g.ui.over(p.el);
      if (!this.L.ui.waypoint && this.away(q) > NEAR) this.lead(q);
    }
    const far = this.away(q) > NEAR,
      j = judge(g, q.s),
      o = g.player.position;
    p.el.classList.toggle('side', far);
    p.el.style.height = far ? '46%' : this.tall;
    p.show(!far && g.input.down('KeyQ') ? 'thin' : 'full', !far && j.good);
    g.ui.photoGood(!far && j.good);
    if (far) p.tell([`Taken ${way(o.x, o.z, q.s.x, q.s.z)}`], 0, false);
    else p.tell(j.good ? ['The edges line up. Click!'] : j.hint, j.score, g.settings.dari);
  }
  private down() {
    if (!this.up) return;
    this.up = false;
    this.print?.show('gone');
    this.g.ui.over(null);
    this.g.ui.photoGood(false);
  }
  /** Then and now side by side, for the album and for the board in the bazaar. */
  private pair(q: Old, old: HTMLCanvasElement) {
    const now = this.g.engine.picture(),
      c = document.createElement('canvas'),
      x = c.getContext('2d')!,
      w = 940,
      h = Math.round(w / q.s.shape);
    c.width = w * 2 + 40;
    c.height = h + 80;
    x.fillStyle = '#efe5cd';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(old, 26, 26, old.width - 52, old.height - 52, 14, 14, w, h);
    const H = now.height * q.s.share,
      W = H * q.s.shape;
    x.drawImage(now, (now.width - W) / 2, (now.height - H) / 2, W, H, w + 26, 14, w, h);
    x.fillStyle = 'rgba(92,70,44,.9)';
    x.font = '500 30px Kufi, sans-serif';
    x.fillText(`${q.t[0]}, 1973`, 18, h + 56);
    x.fillText('Today', w + 30, h + 56);
    keep(c, `${q.t[0]}, 1973 and today`, 'old-' + q.id);
  }
  private found(q: Old, p: Print) {
    const g = this.g,
      P = g.player,
      w = p.was,
      s = this.save!;
    s.got.push(q.id);
    s.now = undefined;
    this.L.save.money += q.pay;
    this.L.done('oldphotos');
    g.audio.play('shutter');
    this.pair(q, p.el.querySelector('canvas')!);
    this.down();
    P.camera.photo(false);
    P.setControl(false);
    g.ui.hush();
    g.ui.hud(false);
    w.style.transition = 'none';
    w.style.opacity = '1';
    w.style.filter = 'sepia(1) contrast(.92) brightness(1.04)';
    g.ui.over(w);
    const b = { x: q.s.x - Math.sin(q.s.yaw) * 2.6, z: q.s.z - Math.cos(q.s.yaw) * 2.6 };
    P.teleport(b.x, b.z, q.s.yaw);
    void P.camera.cinematic([{ ...shotOf(g, q.s, 60), to: undefined }], { hold: true });
    this.then = { q, p, t: 0, k: 0 };
  }
  /** First the colours of that day come back, then the picture gives way to what stands there now. */
  private fade(dt: number) {
    const a = this.then!,
      g = this.g,
      w = a.p.was;
    a.t += dt;
    if (a.k === 0 && a.t > 0.2) {
      a.k = 1;
      w.style.transition = 'filter 1.8s ease-in .3s';
      w.style.filter = 'none';
    } else if (a.k === 1 && a.t > 3.4) {
      a.k = 2;
      w.style.transition = 'opacity 3.2s ease-in-out';
      w.style.opacity = '0';
    } else if (a.t > 7.6 || (a.t > 1.5 && (g.input.pressed('KeyE') || g.input.pressed('Space')))) {
      this.close();
      this.tell(a.q);
    }
  }
  private close() {
    const g = this.g;
    if (!this.then) return;
    this.then = null;
    this.print = null;
    this.of = '';
    g.ui.over(null);
    g.ui.hud(true);
    if (g.player.camera.mode === 'cinematic') g.player.camera.release();
    g.player.setControl(true);
  }
  private tell(q: Old) {
    const g = this.g,
      n = OLD.length - this.left.length;
    g.audio.play('ui_pay');
    g.ui.toast([`${q.pay} afghani`], [`Old picture ${n} of ${OLD.length}. Then and now are in your book, under Pictures.`]);
    void g.ui.say(WHO + ' (phone)', q.now);
    if (this.left.length) {
      const next = this.nearest()!;
      this.take(next, true);
      g.ui.later(['The next old picture'], [`${next.t[0]}. ${next.hint[0]}`]);
      return;
    }
    this.L.pay(PRIZE, ['All ten old pictures, taken again']);
    void g.ui.say(WHO + ' (phone)', ['That was the last one. My father would have been proud. Come and see them all on my board.']);
  }
  /** Free play ends. */
  off() {
    this.close();
    this.down();
  }
}
const CELL = [236, 312],
  COLS = 5;
/** The old photographer beside his wooden box camera, and the board that fills with pairs of pictures. */
export class Photographer extends Act {
  info: Info = {
    id: 'oldphotos',
    title: TITLE[0],
    icon: 'camera',
    note: ['Baba Nasir has ten pictures of the valley from 1973. Find where each was taken and take it again.'],
    hours: [7, 19],
  };
  r = 2.6;
  sight = 90;
  room: [number, number] = [2.6, 1.6];
  private board: THREE.Mesh | null = null;
  private letter: THREE.Mesh | null = null;
  private u = -1;
  private sel = 0;
  private hh = new Hands();
  constructor(
    L: Life,
    private e: Envelope,
  ) {
    super(L);
  }
  find() {
    return this.L.stand('old_photographer', 40, -220);
  }
  label(): Pair {
    return this.L.save.old ? ['Look at the old pictures'] : ['Talk to the photographer'];
  }
  get news(): Pair {
    const s = this.L.save.old;
    return s ? [`${s.got.length} of ${OLD.length} found. `] : ['', ''];
  }
  build(root: THREE.Group) {
    this.camera(root);
    const wood = mats().wood;
    for (const x of [0.42, 1.98]) mesh(box(0.05, 1.72, 0.05), wood, x, 0.86, 1.72, root);
    mesh(box(1.62, 0.05, 0.05), wood, 1.2, 0.74, 1.72, root);
    mesh(box(1.72, 0.05, 0.07), wood, 1.2, 1.72, 1.72, root);
    this.board = mesh(new THREE.PlaneGeometry(1.52, 0.93).rotateY(Math.PI), std(0xffffff, 0.8), 1.2, 1.235, 1.69, root);
    mesh(box(1.54, 0.95, 0.02), wood, 1.2, 1.235, 1.705, root);
    this.letter = mesh(box(0.17, 0.12, 0.012), std(0xc9ad82, 0.9), 0, 0, 0, root);
    this.letter.visible = false;
    fuse(root, this.board, this.letter);
    this.solid(1.2, 0.86, 1.72, 0.82, 0.86, 0.05);
    this.solid(-0.15, 0.7, 1.62, 0.22, 0.7, 0.28);
    void this.hang();
    const m = this.person('elder_man', WHO, -1.05, 1.35, Math.PI + 0.3, undefined, 5);
    m.act = (r, dt) => this.his(r, dt, m);
  }
  /** The wooden box on three legs in which Afghan street photographers took and developed a picture on the spot. */
  private camera(root: THREE.Group) {
    const o = new THREE.Group(),
      { wood, dark, iron, cloth } = mats(),
      red = std(0x7a3a26, 0.7),
      Y = 1.18;
    mesh(box(0.3, 0.32, 0.46), red, 0, Y, 0, o);
    for (const y of [-0.165, 0.165]) mesh(box(0.33, 0.02, 0.49), wood, 0, Y + y, 0, o);
    for (const x of [-0.152, 0.152]) for (const z of [-0.215, 0.215]) mesh(box(0.022, 0.32, 0.03), wood, x, Y, z, o);
    mesh(box(0.18, 0.18, 0.03), wood, 0, Y + 0.02, -0.245, o);
    mesh(rod(0.045, 0.08, 20).rotateX(Math.PI / 2), dark, 0, Y + 0.02, -0.29, o);
    mesh(rod(0.034, 0.004, 20).rotateX(Math.PI / 2), std(0x1b2a33, 0.08, { metalness: 0.4 }), 0, Y + 0.02, -0.332, o);
    /* the sleeve for his arm */ mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.3, 14, 4).rotateZ(1.25), cloth, 0.27, Y - 0.05, 0.08, o);
    mesh(box(0.05, 0.05, 0.02), iron, 0, Y + 0.02, 0.24, o);
    mesh(box(0.24, 0.025, 0.36), wood, 0, Y - 0.19, 0, o);
    for (const a of [0.5, Math.PI - 0.5, -Math.PI / 2]) {
      const g = rod(0.017, 1.05, 8),
        l = mesh(g, wood, Math.cos(a) * 0.2, 0.49, -Math.sin(a) * 0.2, o);
      l.rotation.set(-Math.sin(a) * -0.25, 0, Math.cos(a) * 0.25);
    }
    for (const c of [...o.children]) {
      c.updateMatrix();
      root.add(c);
      c.position.add(V(-0.15, 0, 1.62));
    }
  }
  /** Above the old picture, below it the new one, or an empty card. */
  private async hang() {
    const s = this.L.save.old,
      got = OLD.map((q) => !!s?.got.includes(q.id)),
      [small, mine] = await Promise.all([image(file('cards')).catch(() => null), got.some(Boolean) ? pictures() : []]),
      today = await Promise.all(
        OLD.map((q, i) => {
          const b = got[i] ? mine.find((p) => p.place === 'old-' + q.id)?.blob : null;
          return b ? createImageBitmap(b).catch(() => null) : null;
        }),
      );
    if (!this.board) return;
    const [W, H] = CELL,
      t = canvasTex(W * COLS + 20, H * 2 + 20, (x) => {
        x.fillStyle = '#5b4630';
        x.fillRect(0, 0, 1e4, 1e4);
        OLD.forEach((q, i) => {
          const X = 10 + (i % COLS) * W,
            Y = 10 + Math.floor(i / COLS) * H,
            w = W - 20,
            h = 132;
          for (const [k, y] of [Y + 8, Y + 156].entries()) {
            x.save();
            x.translate(X + W / 2, y + h / 2);
            x.rotate(Math.sin(i * 5.3 + k * 2.1) * 0.02);
            x.fillStyle = k && !today[i] ? '#cbb994' : '#efe5cd';
            x.fillRect(-w / 2, -h / 2, w, h);
            const b = today[i];
            if (!k && small) x.drawImage(small, (i % COLS) * 416, Math.floor(i / COLS) * 248, 416, 248, 6 - w / 2, 6 - h / 2, w - 12, h - 12);
            else if (k && b) {
              const sw = (b.width * 940) / 1920,
                sh = b.height * (1 - 80 / (940 / q.s.shape + 80)),
                f = Math.min(sw, (sh * (w - 12)) / (h - 12));
              const v = (f * (h - 12)) / (w - 12);
              x.drawImage(b, (b.width * 966) / 1920 + (sw - f) / 2, (b.height * 14) / (940 / q.s.shape + 80) + (sh - v) / 2, f, v, 6 - w / 2, 6 - h / 2, w - 12, h - 12);
            }
            x.restore();
          }
        });
      });
    t.userData.own = true;
    const m = this.board.material as THREE.MeshStandardMaterial;
    m.map = t;
    m.needsUpdate = true;
  }
  hide() {
    super.hide();
    this.board = this.letter = null;
  }
  begin() {
    this.u = -1;
    this.sel = Math.max(0, this.e.left.findIndex((q) => q.id === this.e.now?.id));
    this.look(
      [
        [-2.3, 1.8, -0.9],
        [-1.9, 2, -1.6],
        [1.6, 2.1, -1.9],
      ],
      [0.45, 1.12, 1.4],
      48,
    );
    const g = this.g;
    if (!this.L.save.old) {
      void g.ui.say(WHO, ['My father carried this camera all over the valley in 1973. These ten pictures are his.']);
      void g.ui.say(WHO, ['I want to see the same places today, but my legs are too old. Stand where he stood and take each picture again. I will pay you.']);
    } else if (!this.e.left.length) void g.ui.say(WHO, ['Then and now, side by side. I look at them every morning.']);
    void this.hang();
  }
  tick(dt: number) {
    const i = this.g.input,
      l = this.e.left,
      first = !this.L.save.old;
    if (this.u >= 0) {
      this.u += dt;
      if (this.u > 1.9) {
        this.e.give();
        this.g.ui.later(['The old picture'], ['P holds it up. Go where it was taken and walk until its edges line up with the view.']);
        this.L.finish();
      }
      return;
    }
    if (first) {
      if (i.pressed('KeyE')) {
        this.u = 0;
        this.g.audio.play('cloth');
        return;
      }
      return this.L.ui.panel({
        title: TITLE,
        note: ['Ten pictures from 1973. Find each place and take the picture again.'],
        main: ['E', ['Take the envelope']],
        keys: [['X', ['Not now']]],
      });
    }
    if (!l.length) return this.L.ui.panel({ title: TITLE, note: ['All ten found and taken again.'], keys: [['X', ['Leave']]] });
    const d = (i.pressed('KeyS') || i.pressed('ArrowDown') ? 1 : 0) - (i.pressed('KeyW') || i.pressed('ArrowUp') ? 1 : 0);
    if (d) {
      this.sel = (this.sel + d + l.length) % l.length;
      this.g.audio.play('ui_move', { vol: 0.4 });
    }
    if (i.pressed('KeyE')) {
      this.g.audio.play('cloth');
      this.e.take(l[this.sel]);
      return this.L.finish();
    }
    const at = Math.max(0, Math.min(this.sel - 2, l.length - 5));
    this.L.ui.panel({
      title: TITLE,
      note: [`${OLD.length - l.length} of ${OLD.length} found. Which one next?`],
      rows: l.slice(at, at + 5).map((q) => ({ t: q.t[0], r: `${q.pay} afghani` })),
      sel: this.sel - at,
      main: ['E', ['Look for this one']],
      keys: [
        ['W S', ['Choose']],
        ['X', ['Leave']],
      ],
    });
  }
  /** He holds the envelope out until the player has it. */
  private his(r: Rig, dt: number, m: Person) {
    const on = this.on && !this.L.save.old,
      o = this.letter;
    if (on && this.u < 0.9) {
      this.hh.body(1, V(-0.1, 1.12, 0.42), { f: V(0.2, 0.15, 1), n: V(0.1, 1, 0), grip: 0.45, quick: 8 });
      this.hh.look = -0.1;
      if (o && this.root) {
        o.visible = true;
        this.lay(o, palmAt(m.rig!, 1, _p), m.yaw);
      }
    }
    this.hh.apply(r, dt);
  }
  private lay(o: THREE.Object3D, at: THREE.Vector3, yaw: number) {
    this.root!.worldToLocal(at);
    o.position.copy(at).y += 0.03;
    o.rotation.set(-0.6, yaw - this.spot.yaw, 0);
  }
  pose(_r: Rig, h: Hands) {
    if (this.u < 0) return;
    const m = this.people[0],
      k = ease(Math.min(1, this.u / 0.8, (1.9 - this.u) * 2.5)),
      t = m ? palmAt(m.rig!, 1, _p) : this.w(-0.6, 1.1, 0.9, _p);
    this.L.hero.rig!.root.worldToLocal(t);
    t.set(Math.max(-0.4, Math.min(0.25, t.x)), 1.12, Math.min(0.55, t.z));
    if (this.u > 0.9) t.lerp(V(-0.12, 1.15, 0.3), ease((this.u - 0.9) * 1.6));
    h.body(1, V(-0.2, 1, 0.2).lerp(t, k), { f: V(0.1, 0.2, 1), n: V(0.3, 0.9, 0), grip: 0.45, quick: 12 });
    h.look = -0.15;
  }
  posed(r: Rig) {
    const o = this.letter;
    if (o && this.root && this.u >= 0.9) this.lay(o, palmAt(r, 1, _p), this.L.hero.yaw);
  }
  end() {
    if (this.letter) this.letter.visible = false;
    this.u = -1;
  }
}
const _p = new THREE.Vector3();
