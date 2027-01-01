import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import type { LoopHandle, NpcModel } from '../../core/types';
import { shape, type Shape } from '../../actors/animals';
import type { Rig } from '../../actors/rig';
import type { Spot } from '../kit';
import type { Life } from './index';
import { Act, type Info } from './act';
import { Hands, V, clamp } from './hands';
import { drop, std, mesh, share } from './things';
const _v = new THREE.Vector3(),
  _w = new THREE.Vector3(),
  _m = new THREE.Matrix4();
const hour = (h: number) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
/** Sitting down; time can run faster while the player rests. */
export abstract class Pause extends Act {
  walks = true;
  protected until = -1;
  protected speed = 0;
  private was = 0.5;
  protected last = 0;
  protected passed = 0;
  private get sky() {
    return this.g.sky as unknown as { rate: number; time: number; frozen: boolean };
  }
  /** Lets `hours` go by at `rate` game minutes a second. */
  protected pass(hours: number, rate: number) {
    if (this.until >= 0) return;
    this.was = 0.5;
    this.passed = 0;
    this.until = hours;
    this.last = this.g.sky.time;
    this.sky.rate = rate;
  }
  protected flow() {
    if (this.until < 0) return false;
    const t = this.g.sky.time;
    let d = t - this.last;
    if (d < -12) d += 24;
    this.last = t;
    this.passed += Math.max(0, d);
    this.L.rest(d * 9);
    this.g.player.heal(d * 14);
    if (this.passed >= this.until || this.sky.frozen) {
      this.until = -1;
      this.sky.rate = this.was;
      return false;
    }
    return true;
  }
  begin() {
    this.passed = 0;
    void this.g.player.play('sit_ground', { loop: true });
  }
  end() {
    this.until = -1;
    this.sky.rate = this.was;
  }
}
/** Z sits down anywhere the ground is level. */
export class Sit extends Pause {
  info: Info = { id: 'sit', title: 'Sit down', dari: '', icon: 'seat', note: ['Press Z to sit down anywhere.', 'با {Z} هر جا نشسته می‌توانی.'] };
  constructor(L: Life) {
    super(L);
    this.root = new THREE.Group();
  }
  find(): Spot {
    const p = this.g.player.position;
    return { x: p.x, y: p.y, z: p.z, yaw: (this.g.player as unknown as { yaw: number }).yaw };
  }
  label(): Pair {
    return ['Sit', 'بشین'];
  }
  build(_root: THREE.Group): void | Promise<void> {}
  tick(dt: number) {
    const busy = this.flow();
    if (!busy) {
      this.L.rest(dt * 0.35);
      this.g.player.heal(dt * 2);
      if (this.g.input.pressed('KeyE')) this.pass(1, 20);
    }
    this.L.ui.panel({
      title: ['Resting', 'دم گرفتن'],
      note: [
        `${hour(this.g.sky.time)}, energy ${Math.round(this.L.energy)} of 100`,
        `${digits(hour(this.g.sky.time))}، زور ${digits(Math.round(this.L.energy))} از ۱۰۰`,
      ],
      main: busy ? undefined : ['E', ['Rest for an hour', 'یک ساعت دم بگیر']],
      keys: [['X', ['Get up', 'بخیز']]],
    });
  }
}
/** When he wakes up: the first shops, the workshop and the day's work are open. */ export const MORNING = 7;
/** A mattress for the night. */
let quiltMat: THREE.MeshStandardMaterial | null = null;
/** Red cotton with small flowers, sewn through in diamonds. One for all beds. */
export function quilt() {
  if (quiltMat) return quiltMat;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#8a2a30';
  x.fillRect(0, 0, 128, 256);
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 5; i++) {
      const u = i * 32 + (j % 2) * 16 - 8,
        v = j * 32;
      for (let k = 0; k < 5; k++) {
        x.fillStyle = k % 2 ? '#d9a65a' : '#e4cfae';
        x.beginPath();
        x.arc(u + Math.cos(k * 1.257) * 4, v + Math.sin(k * 1.257) * 4, 2.6, 0, 7);
        x.fill();
      }
      x.fillStyle = '#4d6b45';
      x.fillRect(u - 1.5, v - 1.5, 3, 3);
    }
  x.strokeStyle = 'rgba(40,6,10,.55)';
  x.lineWidth = 1.5;
  for (let k = -8; k < 9; k++) {
    x.beginPath();
    x.moveTo(k * 32, 0);
    x.lineTo(k * 32 + 256, 256);
    x.moveTo(k * 32 + 128, 0);
    x.lineTo(k * 32 - 128, 256);
    x.stroke();
  }
  x.fillStyle = '#d8c7a0';
  x.fillRect(0, 0, 128, 40);
  x.fillStyle = 'rgba(60,40,20,.35)';
  x.fillRect(0, 40, 128, 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (quiltMat = new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
}
export class Bed extends Pause {
  private paid = false;
  r = 2;
  room: [number, number] = [1.2, 0];
  constructor(
    L: Life,
    public info: Info,
    private place: string,
    private fall: [number, number],
    private price: number,
  ) {
    super(L);
  }
  find() {
    return this.L.stand(this.place, this.fall[0], this.fall[1]);
  }
  label(): Pair {
    return this.price
      ? [`Rest here, ${this.price} afghani a night`, `اینجا دم بگیر، یک شب ${digits(this.price)} افغانی`]
      : ['Rest or sleep at home', 'در خانه دم بگیر یا خو شو'];
  }
  build(root: THREE.Group) {
    const g = new THREE.BoxGeometry(0.8, 0.1, 1.9, 8, 1, 14),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, 0.05 + 0.012 * Math.sin(p.getZ(i) * 13) + 0.008 * Math.cos(p.getX(i) * 11));
    g.computeVertexNormals();
    mesh(g, quilt(), 0.15, 0, -0.5, root);
    mesh(new THREE.CapsuleGeometry(0.11, 0.5, 6, 14).rotateZ(Math.PI / 2), std(0xd9c9a4, 1), 0.15, 0.13, -1.28, root);
  }
  begin() {
    super.begin();
    this.paid = false;
  }
  tick() {
    const busy = this.flow(),
      i = this.g.input,
      t = this.g.sky.time;
    if (!busy) {
      if (i.pressed('KeyE')) this.pass(1, 20);
      else if (i.pressed('KeyQ')) {
        if (!this.price || this.paid || this.L.spend(this.price)) {
          this.paid = true;
          this.pass((MORNING - t + 24) % 24 || 24, 75);
          this.L.done(this.info.id);
        } else void this.g.ui.say('Host', ["You don't have enough money. Come back another time.", 'پیسه‌ات کم است. یک وقت دیگر بیا.'], undefined, 2.4);
      }
    }
    this.L.ui.panel({
      title: [this.info.title, this.info.dari],
      note: [`${hour(t)}, energy ${Math.round(this.L.energy)} of 100`, `${digits(hour(t))}، زور ${digits(Math.round(this.L.energy))} از ۱۰۰`],
      main: busy ? undefined : ['E', ['Rest for an hour', 'یک ساعت دم بگیر']],
      keys: busy
        ? [['X', ['Wake up', 'بیدار شو']]]
        : [
            ['Q', ['Sleep until morning', 'تا صبح خو شو']],
            ['X', ['Get up', 'بخیز']],
          ],
    });
  }
}
/** The player's place: on the platform between the listeners, beside the tea things. */ const DX = 0.45,
  DZ = 1.35;
/** An evening with a dambura player in the tea house. */
export class Listen extends Act {
  info: Info = {
    id: 'dambura',
    title: 'Dambura evening',
    dari: 'شب دمبوره',
    icon: 'dambura',
    note: ['An old man plays in the tea house after sunset. Sit and listen.', 'یک پیرمرد بعد از شام در چایخانه دمبوره می‌زند. بشین و گوش کن.'],
    hours: [17, 23],
  };
  r = 2.4;
  room: [number, number] = [2.6, 1.2];
  private snd: LoopHandle | null = null;
  private inst: THREE.Object3D | null = null;
  private t = 0;
  private clap = false;
  private beat = 0;
  private heard = 0;
  private hh = new Hands();
  private said = 0;
  find() {
    return this.L.stand('teahouse2_seat', 652, -260);
  }
  label(): Pair {
    return ['Sit and listen to the dambura', 'بشین و دمبوره گوش کن'];
  }
  async build(root: THREE.Group) {
    const m = this.g.npcs.spawn({
      model: 'elder_man',
      name: 'The dambura player',
      ...this.xz(DX, DZ),
      yaw: this.spot.yaw + Math.PI,
      story: true,
      anim: 'sit_ground',
    }) as unknown as import('../../actors/person').Person;
    this.people.push(m);
    m.act = (r, dt) => this.play(r, dt);
    for (const [k, x, z, y] of [
      ['man_c', -1.35, 1.2, 1.9],
      ['man_a', 1.4, 1.3, -2],
    ] as [NpcModel, number, number, number][]) {
      const n = this.g.npcs.spawn({
          model: k,
          name: 'Listener',
          ...this.xz(x, z),
          yaw: this.spot.yaw + y,
          story: true,
          anim: 'sit_ground',
        }) as unknown as import('../../actors/person').Person,
        h = new Hands();
      this.people.push(n);
      n.act = (r, dt) => {
        if (this.on && this.clap) this.clapping(r, h);
        h.apply(r, dt);
      };
    }
    this.snd = this.g.audio.loop('dambura', { pos: this.w(DX, 0.6, DZ), vol: 0.9, ref: 3.5 });
    const o = share(await this.g.assets.instance('props/dambura.glb'));
    if (!o || !this.root) return;
    this.inst = o;
    root.add(o);
  }
  private xz(x: number, z: number) {
    const p = this.w(x, 0, z);
    return { x: p.x, z: p.z, y: this.g.world.floorAt(p.x, p.z, this.spot.y + 0.3) };
  }
  /** The neck points up to his left; the right hand strums over the body. */
  private play(r: Rig, dt: number) {
    this.t += dt;
    const h = this.hh,
      s = Math.sin(this.t * 20.3),
      slide = Math.sin(this.t * 0.9) * 0.07 + Math.sin(this.t * 2.7) * 0.03,
      hip = r.local('Pelvis', _w).y,
      a = _v.set(-0.13, hip + 0.2, 0.27).clone(),
      d = V(0.86, 0.42, 0.12).normalize();
    h.bend(0.12 + 0.05 * Math.sin(this.t * 2.03));
    h.look = -0.25 + 0.08 * Math.sin(this.t * 2.03);
    h.body(1, a.clone().add(V(0.03 + 0.012 * s, 0.03 + 0.035 * s, 0.075)), { f: V(0.75, -0.55, 0.1), n: V(0.1, -0.1, -1), grip: 0.45, quick: 40 });
    h.body(
      0,
      a
        .clone()
        .addScaledVector(d, 0.52 + slide)
        .add(V(0, -0.02, -0.03)),
      { f: V(-0.2, 0.75, 0.55), n: V(-0.3, 0.3, 0.9), grip: 0.7, quick: 20 },
    );
    h.apply(r, dt);
    if (this.inst && this.root) {
      const p = r.root.localToWorld(a.clone().addScaledVector(d, -0.2)),
        q = d.transformDirection(r.root.matrixWorld),
        n = V(0, 0, 1).transformDirection(r.root.matrixWorld);
      n.addScaledVector(q, -n.dot(q)).normalize();
      this.orient(this.inst, p, q, n);
    }
  }
  private orient(o: THREE.Object3D, p: THREE.Vector3, neck: THREE.Vector3, face: THREE.Vector3) {
    const x = _w.crossVectors(neck, face).normalize();
    _m.makeBasis(x, neck, face);
    const inv = new THREE.Matrix4().copy(this.root!.matrixWorld).invert();
    _m.setPosition(p).premultiply(inv);
    o.position.setFromMatrixPosition(_m);
    o.quaternion.setFromRotationMatrix(_m);
  }
  begin() {
    this.heard = 0;
    this.clap = false;
    this.said = 0;
    void this.g.player.play('sit_ground', { loop: true });
    this.look(
      [
        [-2.3, 1.7, -0.7],
        [2.3, 1.7, -0.7],
        [-1, 1.7, -0.85],
      ],
      [0.05, 0.6, 1.05],
      52,
    );
    this.g.audio.music(null);
  }
  end() {
    this.g.audio.music('explore');
  }
  tick(dt: number) {
    this.heard += dt;
    this.beat += dt;
    this.L.rest(dt * 0.6);
    this.g.player.heal(dt * 3);
    if (this.g.input.pressed('KeyE')) this.clap = !this.clap;
    if (this.clap && this.beat > 0.93) {
      this.beat = 0;
      this.g.audio.play('clap', { pos: this.g.player.position, vol: 0.7 });
      for (const x of [-1.35, 1.4]) this.g.audio.play('clap', { pos: this.w(x, 0.7, 1.25), vol: 0.35 });
    }
    if (this.said < 1 && this.heard > 9) {
      this.said = 1;
      void this.g.ui.say(
        'The dambura player',
        ["The dambura has only two strings. It doesn't need more.", 'دمبوره فقط دو تار دارد. زیادتر کار ندارد.'],
        undefined,
        3.4,
      );
    }
    if (this.heard > 20 && this.said < 2) {
      this.said = 2;
      this.L.done('dambura');
      this.L.friend('The dambura player', 1);
      this.g.ui.toast(['Dambura evening', 'شب دمبوره'], ['You stayed until the end of the song.', 'تا آخر خواندن نشستی.']);
    }
    this.L.ui.panel({
      title: ['Dambura evening', 'شب دمبوره'],
      note: [`Energy ${Math.round(this.L.energy)} of 100`, `زور ${digits(Math.round(this.L.energy))} از ۱۰۰`],
      main: ['E', this.clap ? ['Stop clapping', 'کف زدن را بس کن'] : ['Clap along', 'همرایش کف بزن']],
      keys: [['X', ['Get up', 'بخیز']]],
    });
  }
  pose(r: Rig, h: Hands) {
    if (this.clap) this.clapping(r, h);
  }
  private clapping(r: Rig, h: Hands) {
    const y = r.local('Pelvis', _w).y + 0.42,
      o = 0.02 + 0.11 * Math.abs(Math.sin((this.beat / 0.93) * Math.PI));
    for (const k of [0, 1]) h.body(k, V((k ? -1 : 1) * o, y, 0.34), { f: V(k ? 0.25 : -0.25, 0.7, 0.6), n: V(k ? 1 : -1, 0, 0), grip: 0.05, quick: 36 });
  }
  hide() {
    this.snd?.stop(0.6);
    this.snd = null;
    this.inst = null;
    super.hide();
  }
}
interface Sheep {
  root: THREE.Group;
  s: Shape | null;
  p: THREE.Vector3;
  v: THREE.Vector3;
  yaw: number;
  clip: string;
  in: boolean;
  t: number;
  g: number;
}
/** Walk the flock home before dark. */
export class Herd extends Act {
  sight = 130;
  info: Info = {
    id: 'herd',
    title: 'Bring the sheep home',
    dari: 'بردن رمه به خانه',
    icon: 'sheep',
    note: ['Walk behind the sheep and drive them into the fold. 80 afghani when all are in.', 'پشت گوسفندها برو و به آغل ببرشان. وقتی همه داخل شد، ۸۰ افغانی.'],
    hours: [15.5, 20],
  };
  locks = false;
  r = 3;
  room: [number, number] = [9, -4];
  private flock: Sheep[] = [];
  private shout = 0;
  private far = 0;
  private paid = false;
  static N = 8;
  /** Fold: centre and half size, gate on the near side. */ private fx = 0;
  private fz = 34;
  private half = 3.6;
  find(): Spot {
    const x = -326,
      z = 232;
    return { x, z, y: this.g.world.heightAt(x, z), yaw: 0.6 };
  }
  label(): Pair {
    return ['Bring the sheep home, 80 afghani', 'گوسفندها را خانه بیار، ۸۰ افغانی'];
  }
  can() {
    return super.can() && !this.paid;
  }
  build(root: THREE.Group) {
    this.flock = [];
    this.paid = false;
    const wall = std(0xa88a64, 1),
      H = this.half,
      y = (x: number, z: number) => {
        const p = this.w(x, 0, z);
        return this.g.world.heightAt(p.x, p.z) - this.spot.y;
      };
    const seg = (x0: number, z0: number, x1: number, z1: number) => {
      const n = 10,
        L = Math.hypot(x1 - x0, z1 - z0),
        g = new THREE.BoxGeometry(0.42, 1, L, 2, 4, n),
        p = g.attributes.position;
      const a = Math.atan2(x1 - x0, z1 - z0),
        s = Math.sin(a),
        c = Math.cos(a),
        mx = (x0 + x1) / 2,
        mz = (z0 + z1) / 2;
      for (let i = 0; i < p.count; i++) {
        const h = p.getY(i) + 0.5,
          l = p.getZ(i),
          w = p.getX(i) * (1.15 - 0.45 * h) + 0.03 * Math.sin(l * 5 + h * 7),
          X = mx + l * s + w * c,
          Z = mz + l * c - w * s;
        p.setXYZ(i, X, y(X, Z) - 0.1 + h * (0.98 + 0.07 * Math.sin(l * 2.3 + x0)), Z);
      }
      g.computeVertexNormals();
      mesh(g, wall, 0, 0, 0, root);
      const c0 = this.w(mx, 0, mz);
      void c0;
      this.solid(mx, y(mx, mz) + 0.4, mz, Math.abs(x1 - x0) / 2 + 0.18, 0.5, Math.abs(z1 - z0) / 2 + 0.18);
    };
    const a = this.fx,
      b = this.fz;
    seg(a - H, b - H, a - H, b + H);
    seg(a + H, b - H, a + H, b + H);
    seg(a - H, b + H, a + H, b + H);
    seg(a - H, b - H, a - 1.3, b - H);
    seg(a + 1.3, b - H, a + H, b - H);
    const herd = this.person('elder_man', 'The shepherd', a + 5.4, b - H - 1.4, 3.6);
    herd.brain = () => {
      herd.ts = 0;
    };
    for (let i = 0; i < Herd.N; i++) {
      const o: Sheep = {
        root: new THREE.Group(),
        s: null,
        p: this.w((Math.random() - 0.5) * 11, 0, 3 + Math.random() * 9),
        v: V(0, 0, 0),
        yaw: Math.random() * 6,
        clip: '',
        in: false,
        t: Math.random() * 5,
        g: Math.random() * 6,
      };
      o.p.y = this.g.world.heightAt(o.p.x, o.p.z);
      o.root.scale.setScalar(0.88 + Math.random() * 0.2);
      this.g.scene.add(o.root);
      this.flock.push(o);
      void shape(this.g, 'sheep').then((s) => {
        if (!this.root) return;
        o.s = s;
        o.root.add(s.root);
        this.g.engine.adopt(o.root);
      });
    }
  }
  private local(p: THREE.Vector3, out: THREE.Vector3) {
    const s = Math.sin(this.spot.yaw),
      c = Math.cos(this.spot.yaw),
      x = p.x - this.spot.x,
      z = p.z - this.spot.z;
    return out.set(x * c - z * s, 0, x * s + z * c);
  }
  begin() {
    this.far = 0;
    this.g.ui.mark({
      id: 'fold',
      pos: () => {
        const p = this.w(this.fx, 0, this.fz);
        p.y = this.g.world.heightAt(p.x, p.z) + 1.5;
        return p;
      },
      kind: 'objective',
    });
    void this.g.ui.say(
      'The shepherd',
      [
        "Walk behind the sheep and they'll go home. Stand in front and they'll turn back.",
        'از پشت گوسفندها برو، خودشان خانه می‌روند. اگر پیش رویشان ایستاد شوی، پس می‌گردند.',
      ],
      undefined,
      4,
    );
  }
  idle(dt: number, d: number) {
    if (d < 110) this.run(dt);
  }
  private run(dt: number) {
    if (dt <= 0) return;
    const P = this.g.player.position,
      me = this.on;
    this.shout -= dt;
    let cx = 0,
      cz = 0,
      n = 0;
    for (const o of this.flock)
      if (!o.in) {
        cx += o.p.x;
        cz += o.p.z;
        n++;
      }
    if (n) {
      cx /= n;
      cz /= n;
    }
    const H = this.half - 0.55;
    for (const o of this.flock) {
      let x = 0,
        z = 0;
      o.t -= dt;
      const dx = o.p.x - P.x,
        dz = o.p.z - P.z,
        d = Math.hypot(dx, dz) || 1,
        R = me ? (this.shout > 0 ? 13 : 7.5) : 2.2;
      const l = this.local(o.p, _v);
      if (d < R && !o.in) {
        const f = (1 - d / R) * (this.shout > 0 ? 5 : 4.4);
        x += (dx / d) * f;
        z += (dz / d) * f;
        const e = Math.hypot(o.p.x - cx, o.p.z - cz);
        if (e > 1.6) {
          x += ((cx - o.p.x) / e) * f * 0.45;
          z += ((cz - o.p.z) / e) * f * 0.45;
        }
      }
      if (!o.in) {
        const gz = this.fz - this.half;
        if (Math.abs(l.x - this.fx) < 4.5 && l.z > gz - 7 && l.z < gz + 1 && (x || z)) {
          const g = this.w(this.fx, 0, gz + 2, _w),
            q = Math.hypot(g.x - o.p.x, g.z - o.p.z) || 1;
          x = x * 0.45 + ((g.x - o.p.x) / q) * 1.8;
          z = z * 0.45 + ((g.z - o.p.z) / q) * 1.8;
        }
      } else if (o.t < 0) {
        o.t = 3 + Math.random() * 5;
      }
      for (const q of this.flock)
        if (q !== o) {
          const ax = o.p.x - q.p.x,
            az = o.p.z - q.p.z,
            r = ax * ax + az * az;
          if (r < 0.9 && r > 1e-4) {
            x += (ax / r) * 0.7;
            z += (az / r) * 0.7;
          }
        }
      if (o.in) {
        const dd = Math.hypot(l.x - this.fx, l.z - this.fz - 0.6);
        if (dd > 1.9) {
          const g = this.w(this.fx, 0, this.fz + 0.6, _w),
            q = Math.hypot(g.x - o.p.x, g.z - o.p.z) || 1;
          x += ((g.x - o.p.x) / q) * 0.9;
          z += ((g.z - o.p.z) / q) * 0.9;
        }
      }
      let s = Math.hypot(x, z);
      if (s < 0.35) {
        x = z = s = 0;
      }
      const top = 3;
      if (s > top) {
        x *= top / s;
        z *= top / s;
      }
      const e = 1 - Math.exp(-3.5 * dt);
      o.v.x += (x - o.v.x) * e;
      o.v.z += (z - o.v.z) * e;
      const sp = Math.hypot(o.v.x, o.v.z);
      if (sp > 0.06) {
        const a = Math.atan2(o.v.x, o.v.z) - o.yaw;
        o.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-6 * dt));
        o.p.x += o.v.x * dt;
        o.p.z += o.v.z * dt;
      }
      const k = this.local(o.p, _v),
        ux = k.x - this.fx,
        uz = k.z - this.fz,
        W = this.half + 0.5;
      if (o.in) {
        const X = clamp(ux, -H, H),
          Z = clamp(uz, -H, H);
        if (X !== ux || Z !== uz) {
          this.w(X + this.fx, 0, Z + this.fz, _w);
          o.p.x = _w.x;
          o.p.z = _w.z;
        }
      } else if (Math.abs(ux) < W && Math.abs(uz) < W) {
        if (Math.abs(ux) < 1.15 || uz > -H) {
          if (uz > -this.half + 0.9 && Math.abs(ux) < H) {
            o.in = true;
            this.g.audio.play('sheep', { pos: o.p, vol: 0.7 });
          }
        } else {
          this.w(k.x, 0, this.fz - W, _w);
          o.p.x = _w.x;
          o.p.z = _w.z;
        }
      }
      const gy = this.g.world.heightAt(o.p.x, o.p.z);
      o.p.y += (gy - o.p.y) * (1 - Math.exp(-14 * dt));
      o.root.position.copy(o.p);
      o.root.rotation.y = o.yaw;
      const S = o.s;
      if (S?.mixer) {
        const c = sp > 1.9 && S.acts.run ? 'run' : sp > 0.15 && S.acts.walk ? 'walk' : 'idle';
        if (c !== o.clip) {
          const a = S.acts[c],
            b = o.clip ? S.acts[o.clip as 'idle'] : undefined;
          a?.reset().play();
          if (a && b) a.crossFadeFrom(b, 0.25, false);
          o.clip = c;
        }
        const a = S.acts[c as 'walk'];
        if (a && c !== 'idle') a.timeScale = sp / (c === 'run' ? 3.4 : 0.8);
        S.mixer.update(dt);
      } else if (S) {
        o.g += dt * sp * 8;
        S.legs.forEach((q, i) => {
          q.rotation.x = Math.sin(o.g + (i === 0 || i === 3 ? 0 : Math.PI)) * Math.min(0.5, sp * 0.5);
        });
      }
    }
  }
  tick(dt: number) {
    this.run(dt);
    const n = this.flock.filter((o) => o.in).length,
      i = this.g.input;
    if (i.pressed('KeyE') && this.shout <= 0) {
      this.shout = 0.9;
      void this.g.player.play('wave', { upper: true });
      this.g.audio.play('sheep', { pos: this.flock[0].p, vol: 0.8 });
      void this.g.ui.say('Jan Mohsen', ['Hey, hey! Go home!', 'هی، هی! خانه برین!'], undefined, 1.2);
    }
    const p = this.g.player.position;
    this.far = Math.hypot(p.x - this.spot.x, p.z - this.spot.z) > 85 ? this.far + dt : 0;
    if (this.far > 3) {
      this.L.stop();
      return;
    }
    if (n === this.flock.length) {
      this.paid = true;
      this.L.pay(80, ['All the sheep are home', 'تمام گوسفندها خانه رسید']);
      this.L.done('herd');
      this.L.friend('The shepherd', 1);
      this.L.stop();
      return;
    }
    this.L.ui.panel({
      title: ['Bring the sheep home', 'آوردن گوسفندها'],
      note: [`${n} of ${this.flock.length} in the fold`, `${digits(n)} از ${digits(this.flock.length)} در آغل`],
      main: ['E', ['Call out to move them', 'صدا کن تا بروند']],
      keys: [['X', ['Leave them', 'بمانشان']]],
    });
  }
  end() {
    this.g.ui.unmark('fold');
  }
  hide() {
    for (const o of this.flock) {
      o.root.removeFromParent();
      drop(o.root);
    }
    this.flock = [];
    super.hide();
  }
}
