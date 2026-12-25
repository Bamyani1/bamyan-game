import * as THREE from 'three';
import type { Rig } from '../../actors/rig';
import { Act, type Info } from './act';
import { Hands, V, ease } from './hands';
import { Sit } from './quiet';
import type { Life } from './index';
import { Puffs, box, fuse, lathe, mats, mesh, rod, std } from './things';
import type { Pair } from '../../core/read';
/** Little things along the way: a seat with a view, a hand pump, a viewer, somebody's door. */
const DOWN = V(0, -1, 0);
/** A rope bed by the road. Sitting there is resting. */
export class Seat extends Sit {
  small = true;
  r = 1.7;
  room: [number, number] = [1.6, 0.3];
  sight = 70;
  constructor(
    L: Life,
    id: string,
    private at0: [number, number],
    private face: number | null = null,
  ) {
    super(L);
    this.root = null;
    this.info = { id, title: 'Sit down', dari: '', icon: 'seat', note: ['A seat with a view.', 'جای نشستن با منظره.'] };
  }
  find() {
    const s = this.L.stand(this.info.id, this.at0[0], this.at0[1], true);
    return this.face === null ? { ...s, yaw: s.yaw + Math.PI } : { ...s, yaw: this.face };
  }
  label(): Pair {
    return ['Sit down here', 'اینجا بشین'];
  }
  build(root: THREE.Group): Promise<void> {
    const p = this.prop('charpai', 0, 0, -0.38, Math.PI / 2);
    this.solid(0, 0.22, -0.42, 0.9, 0.2, 0.36);
    void root;
    return p.then(() => {});
  }
  begin() {
    void this.g.player.play('sit_chair', { loop: true });
  }
  end() {
    super.end();
    const q = this.w(0, 0, 0.35),
      P = this.g.player as unknown as { place(x: number, y: number, z: number, yaw: number, soft?: boolean): void };
    P.place(q.x, this.g.world.floorAt(q.x, q.z, this.spot.y + 0.4), q.z, this.spot.yaw, true);
  }
}
/** Hand pump: a few strokes, then drink from the hand. */
export class Pump extends Act {
  small = true;
  info: Info;
  room: [number, number] = [1.6, 0.6];
  u = 0;
  water = 0;
  private drink = -1;
  private lever: THREE.Object3D | null = null;
  private jet: THREE.Mesh | null = null;
  private drops: Puffs | null = null;
  n = 0;
  constructor(
    L: Life,
    id: string,
    private at0: [number, number],
  ) {
    super(L);
    this.info = { id, title: 'Hand pump', dari: 'بمبه آب', icon: 'fountain', note: ['Cold water from below.', 'آب یخ از پایین.'] };
  }
  find() {
    return this.L.stand(this.info.id, this.at0[0], this.at0[1], true);
  }
  label(): Pair {
    return ['Drink from the pump', 'از بمبه آب بنوش'];
  }
  build(root: THREE.Group) {
    const iron = std(0x35606b, 0.6, { metalness: 0.35 }),
      con = std(0x9b9588, 1);
    let up = 0;
    /* the slab lies on the highest ground under it */ for (let k = 0; k < 8; k++) {
      const q = this.w(Math.sin(k * 0.785) * 0.75, 0, 0.72 + Math.cos(k * 0.785) * 0.75);
      up = Math.max(up, Math.min(0.22, this.g.world.floorAt(q.x, q.z, q.y + 0.4) - q.y));
    }
    mesh(
      lathe(
        [
          [0.76, -0.35],
          [0.72, 0.09],
          [0.66, 0.09],
          [0.62, 0.05],
          [0, 0.05],
        ],
        36,
      ),
      con,
      0,
      up,
      0.72,
      root,
    );
    mesh(rod(0.055, 0.86, 16), iron, 0, 0.48, 0.86, root);
    mesh(rod(0.085, 0.2, 16), iron, 0, 0.93, 0.86, root);
    const sp = mesh(rod(0.028, 0.26, 12), iron, 0, 0.8, 0.72, root);
    sp.rotation.x = Math.PI / 2 - 0.25;
    const L = (this.lever = new THREE.Group());
    L.position.set(-0.06, 1.0, 0.86);
    L.rotation.y = -0.75;
    /* the handle comes towards the user */ mesh(box(0.62, 0.035, 0.022), iron, -0.25, 0, 0, L);
    mesh(rod(0.017, 0.12, 10).rotateX(Math.PI / 2), mats().wood, -0.54, 0, -0.03, L);
    root.add(L);
    const j = (this.jet = mesh(
      new THREE.CylinderGeometry(0.013, 0.02, 0.66, 10),
      std(0xb9d6de, 0.05, { transparent: true, opacity: 0.6 }),
      0,
      0.43,
      0.585,
      root,
    ));
    j.castShadow = false;
    j.visible = false;
    fuse(root, j);
    fuse(L);
    this.drops = new Puffs(6, 0xdcecf0, 0.12, 0.09, 0.4, 0.5);
    this.drops.o.position.set(0, 0.1, 0.585);
    root.add(this.drops.o);
    this.solid(0, 0.5, 0.86, 0.1, 0.5, 0.1);
  }
  begin() {
    this.u = this.water = 0;
    this.drink = -1;
    this.n = 0;
    this.look(
      [
        [1.25, 1.5, -0.75],
        [-1.25, 1.5, -0.75],
        [1.5, 1.6, 0.6],
      ],
      [0, 0.85, 0.6],
      48,
    );
  }
  tick(dt: number) {
    const i = this.g.input;
    if (this.drink >= 0) {
      const o = this.drink;
      this.drink += dt / 1.7;
      if (o < 0.6 && this.drink >= 0.6) {
        this.g.audio.play('sip', { pos: this.g.player.position });
        this.L.rest(3);
        this.g.player.heal(6);
        this.n++;
      }
      if (this.drink >= 1) this.drink = -1;
    } else if (i.pressed('KeyQ') && this.water > 0.6) this.drink = 0;
    else if (i.down('KeyE')) {
      const a = Math.sin(this.u);
      this.u += dt * 6.2;
      if (a > 0 && Math.sin(this.u) <= 0) {
        this.g.audio.play('gear', { pos: this.w(0, 1, 0.8), vol: 0.35 });
        if (this.water < 0.1) this.g.audio.play('sluice', { pos: this.w(0, 0.4, 0.6), vol: 0.5 });
      }
      this.water = Math.min(2.4, this.water + dt * 1.3);
    }
    this.at = this.drink >= 0 ? { x: 0, z: 0.2, yaw: 0 } : { x: -0.12, z: 0.03, yaw: 0 };
    this.water = Math.max(0, this.water - dt * 0.5);
    const on = this.water > 0.6;
    this.jet!.visible = on;
    if (on) this.jet!.scale.x = this.jet!.scale.z = 0.75 + 0.25 * Math.abs(Math.sin(this.u));
    this.drops!.update(dt, on, 0.12);
    this.lever!.rotation.z = 0.32 * Math.sin(this.u);
    this.L.ui.panel({
      title: ['Hand pump', 'بمبه دستی'],
      note: this.n ? ['Cold, and it tastes of iron.', 'یخ است، و مزه آهن می‌دهد.'] : ['A few strokes, then the water comes.', 'چند بار بزن، باز آب می‌آید.'],
      main: on && this.drink < 0 ? ['Q', ['Drink', 'بنوش']] : ['E', ['Hold to pump', 'بگیر و بمبه بزن']],
      keys: on
        ? [
            ['E', ['Pump', 'بمبه بزن']],
            ['X', ['Leave', 'برو']],
          ]
        : [['X', ['Leave', 'برو']]],
    });
  }
  pose(_r: Rig, h: Hands) {
    if (this.drink >= 0) {
      const k = this.drink < 0.45 ? 0 : ease(Math.min(1, (this.drink - 0.45) / 0.2)) * (this.drink > 0.85 ? 1 - ease((this.drink - 0.85) / 0.15) : 1);
      h.bend(0.75 - 0.3 * k);
      h.look = -0.3;
      const down = ease(Math.min(1, this.drink / 0.3));
      for (const s of [0, 1]) {
        const q = s ? -1 : 1;
        h.world(s, this.w(q * 0.045, 0.98 - 0.3 * down + 0.54 * k, 0.56 - 0.2 * k), { f: V(-q * 0.35, 0.1, 1), n: V(-q * 0.35, 1, 0), grip: 0.35, quick: 16 });
      }
      return;
    }
    const a = this.lever!.rotation.z,
      l = Math.cos(a) * 0.54,
      x = -0.06 - l * 0.73,
      y = 1.0 - Math.sin(a) * 0.54;
    h.bend(0.16 + 0.1 * Math.max(0, Math.sin(this.u)));
    h.look = -0.3;
    h.world(1, this.w(x, y + 0.03, 0.83 - l * 0.68), { f: V(-0.1, -0.1, 1), n: DOWN, grip: 0.85, quick: 30 });
  }
  hide() {
    this.lever = null;
    this.jet = null;
    this.drops = null;
    super.hide();
  }
}
/** A coinless viewer on a post, turned to the cliff. */
export class Scope extends Act {
  small = true;
  info: Info;
  room: [number, number] = [1.4, 0.4];
  sight = 80;
  private a = 0;
  private b = 0;
  private fov = 16;
  private tube: THREE.Object3D | null = null;
  private aim = { yaw: 0, pitch: 0 };
  constructor(
    L: Life,
    id: string,
    private at0: [number, number],
    private to: [number, number, number],
  ) {
    super(L);
    this.info = { id, title: 'Viewer', dari: 'دوربین', icon: 'view', note: ['Look closely at the cliff.', 'صخره را از نزدیک سیل کن.'] };
  }
  find() {
    const s = this.L.stand(this.info.id, this.at0[0], this.at0[1], true);
    return { ...s, yaw: Math.atan2(this.to[0] - s.x, this.to[1] - s.z) };
  }
  label(): Pair {
    return ['Look through the viewer', 'در دوربین سیل کن'];
  }
  build(root: THREE.Group) {
    const iron = std(0x4a5a52, 0.55, { metalness: 0.4 });
    mesh(rod(0.045, 1.35, 14), iron, 0, 0.67, 0.55, root);
    mesh(rod(0.16, 0.03, 24), iron, 0, 0.015, 0.55, root);
    const t = (this.tube = new THREE.Group());
    t.position.set(0, 1.5, 0.55);
    mesh(box(0.22, 0.14, 0.3), iron, 0, 0, 0, t);
    for (const x of [-0.06, 0.06]) {
      mesh(rod(0.045, 0.12, 18).rotateX(Math.PI / 2), iron, x, 0, 0.19, t);
      mesh(rod(0.028, 0.07, 14).rotateX(Math.PI / 2), mats().iron, x, 0, -0.18, t);
    }
    mesh(rod(0.012, 0.34, 8).rotateZ(Math.PI / 2), iron, 0, -0.06, -0.08, t);
    fuse(root);
    fuse(t);
    root.add(t);
    this.solid(0, 0.8, 0.55, 0.12, 0.8, 0.12);
  }
  begin() {
    this.a = this.b = 0;
    this.fov = 16;
    const e = this.w(0, 1.5, 0.95),
      y = this.g.world.heightAt(this.to[0], this.to[1]) + this.to[2];
    this.aim.yaw = Math.atan2(this.to[0] - e.x, this.to[1] - e.z);
    this.aim.pitch = Math.atan2(y - e.y, Math.hypot(this.to[0] - e.x, this.to[1] - e.z));
    this.show2(0.9);
  }
  private show2(dur: number) {
    const e = this.w(0, 1.5, 0.95),
      y = this.aim.yaw + this.a,
      p = this.aim.pitch + this.b;
    this.L.view(
      e,
      _t
        .set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p))
        .multiplyScalar(60)
        .add(e)
        .clone(),
      this.fov,
      dur,
    );
  }
  private t = 0;
  tick(dt: number) {
    const i = this.g.input,
      x = (i.down('KeyA') || i.down('ArrowLeft') ? 1 : 0) - (i.down('KeyD') || i.down('ArrowRight') ? 1 : 0),
      y = (i.down('KeyW') || i.down('ArrowUp') ? 1 : 0) - (i.down('KeyS') || i.down('ArrowDown') ? 1 : 0),
      mx = -i.mouse.dx * 0.00004 * this.fov,
      my = -i.mouse.dy * 0.00004 * this.fov,
      f = this.fov;
    this.t += dt;
    if (i.pressed('KeyE')) this.fov = this.fov > 12 ? 7 : this.fov > 5 ? 4 : 16;
    const A = Math.max(-0.7, Math.min(0.7, this.a + x * dt * this.fov * 0.012 + mx)),
      B = Math.max(-0.2, Math.min(0.35, this.b + y * dt * this.fov * 0.012 + my));
    if (this.t > 0.9 && (A !== this.a || B !== this.b || f !== this.fov)) {
      this.a = A;
      this.b = B;
      this.show2(0.02);
    }
    if (this.tube) this.tube.rotation.set(-this.b - this.aim.pitch, this.a, 0, 'YXZ');
    this.L.ui.panel({
      title: ['Viewer', 'دوربین'],
      note: ['Find the holes of the wooden pegs in the back wall.', 'سوراخ میخ‌های چوبی را در دیوار پشت پیدا کن.'],
      main: ['E', this.fov > 5 ? ['Closer', 'نزدیک‌تر'] : ['Wide again', 'پس دورتر']],
      keys: [
        ['W A S D', ['Turn', 'دور بده']],
        ['X', ['Step back', 'پس بیا']],
      ],
    });
  }
  pose(_r: Rig, h: Hands) {
    h.bend(0.12);
    for (const s of [0, 1]) h.world(s, this.w(s ? -0.17 : 0.17, 1.44, 0.47), { f: V(0, 0.3, 1), n: V(s ? 1 : -1, 0, 0), grip: 0.85 });
  }
  hide() {
    this.tube = null;
    super.hide();
  }
}
const _t = new THREE.Vector3(),
  _d = new THREE.Vector3();
/** Knocking. Doors come from the town as x, y, z, yaw; without them nothing is offered. */
export class Knock {
  private i = -1;
  private t = 0;
  private busy = 0;
  private last = new Map<number, number>();
  private hh = new Hands();
  constructor(private L: Life) {
    const g = L.g;
    g.interact.add({
      id: 'knock',
      pos: () => {
        const D = this.D;
        return this.i < 0 || !D ? _d.set(0, -1e4, 0) : _d.set(D[this.i], D[this.i + 1] + 1, D[this.i + 2]);
      },
      r: 1.5,
      label: ['Knock at the door', 'دروازه را تک‌تک کن'],
      priority: 0.04,
      enabled: () => L.on && this.i >= 0 && !L.cur && this.busy <= 0 && !g.player.vehicle,
      run: () => this.knock(),
    });
  }
  private get D() {
    return (this.L.g.world as unknown as { doors?: Float32Array }).doors;
  }
  update(dt: number) {
    this.busy -= dt;
    this.t -= dt;
    const D = this.D;
    if (!D || this.t > 0) return;
    this.t = 0.35;
    const p = this.L.g.player.position;
    let b = 1.6 * 1.6;
    this.i = -1;
    for (let k = 0; k < D.length; k += 4) {
      const d = (D[k] - p.x) ** 2 + (D[k + 2] - p.z) ** 2;
      if (d < b && Math.abs(D[k + 1] - p.y) < 1.6) {
        b = d;
        this.i = k;
      }
    }
  }
  private knock() {
    const g = this.L.g,
      D = this.D!,
      k = this.i,
      h = g.sky.time,
      n = this.last.get(k) ?? 0,
      at = V(D[k], D[k + 1] + 1.3, D[k + 2]);
    this.busy = 4;
    this.last.set(k, n + 1);
    for (const s of [0, 280, 560]) setTimeout(() => g.audio.play('knock', { pos: at }), s);
    const pick = (a: Pair[]) => a[((k / 4 + n * 3) % a.length) | 0];
    const said: Pair | null =
      n > 2 || (h >= 5 && h <= 21.5 && (k / 4) % 5 === 0)
        ? null
        : pick(
            h < 5 || h > 21.5
              ? [
                  ['It is night. Go home.', 'شب است. خانه‌ات برو.'],
                  ['Who is it? Come back in the morning.', 'کیست؟ صبح بیا.'],
                ]
              : h < 10
                ? [
                    ['We are having breakfast. Come later, please.', 'صبحانه می‌خوریم. پسان بیا، لطفاً.'],
                    ['My husband has gone to the field already.', 'شوهرم وقت طرف زمین رفته.'],
                    ['The children are at school.', 'اولادها مکتب رفته‌اند.'],
                  ]
                : h < 16
                  ? [
                      ['He is in the bazaar until evening.', 'تا شام در بازار است.'],
                      ['Who is it? He is not at home now.', 'کیست؟ حالا خانه نیست.'],
                      ['We do not need anything today, thank you.', 'امروز چیزی کار نداریم، تشکر.'],
                    ]
                  : [
                      ['We are busy now. Come for tea another day.', 'حالا مصروف استیم. یک روز دیگر چای بیا.'],
                      ['Is something wrong? No? Then good evening.', 'خیریت است؟ خیر باشد، شب خوش.'],
                      ['Peace to you too. Greet your aunt from us.', 'سلامت باشی. به خاله‌ات سلام بگو.'],
                    ],
          );
    setTimeout(() => {
      if (this.L.on && !this.L.cur)
        said
          ? void g.ui.say('A voice inside', said, undefined, 3)
          : g.ui.toast(['Nobody answers', 'کسی جواب نمی‌دهد'], ['Try another time.', 'یک وقت دیگر بیا.']);
    }, 1100);
  }
}
