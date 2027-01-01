import { digits, type Pair } from '../../core/read';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { twoFaced } from '../../core/plain';
import type { NpcModel } from '../../core/types';
import type { Person } from '../../actors/person';
import type { Rig } from '../../actors/rig';
import type { Panel } from '../../ui/panel';
import { Act, shop, type Info, type Shop } from './act';
import type { Life } from './index';
import { Hands, V, clamp, ease, palmAt } from './hands';
import { Puffs, box, crustMat, lathe, mats, mesh, money, naanGeo, naanMat, note, rod, std, wallGeo } from './things';
/** Mouth of the oven and the board, stage space. */
/** The bakers sit on a low platform of clay round the mouth of the oven, which is sunk into it: seat of the player SX, SZ; the pile of bread PX, PZ. */
const MX = -0.22,
  MZ = 1.26,
  TOP = 0.46,
  LIP = 0.525,
  BX = 0.56,
  BZ = 1.08,
  SLOTS = [-0.3, 0.4, 1.1, -1.0],
  BAKE = 15,
  SX = 0.24,
  SZ = 0.6,
  PX = -0.84,
  PZ = 0.66,
  F0 = 0.3,
  F1 = 2.2,
  _v = new THREE.Vector3(),
  _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  UP = V(0, 1, 0);
const RAW = new THREE.Color(0xeadcc0),
  GOLD = new THREE.Color(0xdca35c),
  BROWN = new THREE.Color(0xa0632c),
  BLACK = new THREE.Color(0x2c1d14);
interface Loaf {
  m: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  slot: number;
  b: number;
  good: number;
}
const wall = (s: number, y = 0.35, r = 0.315) => V(MX + Math.sin(SLOTS[s]) * r, y, MZ + Math.cos(SLOTS[s]) * r);
const pic = (w: number, h: number, f: (x: CanvasRenderingContext2D) => void, rep?: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (rep) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
  }
  return t;
};
/** Rubbed clay with flour and soot trodden into it. */
let clayT: THREE.Texture | null = null,
  rugT: THREE.Texture | null = null;
const clay = () =>
  (clayT ??= pic(
    256,
    256,
    (x) => {
      x.fillStyle = '#a58a68';
      x.fillRect(0, 0, 256, 256);
      let s = 7;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 900; i++) {
        const a = r() * 256,
          b = r() * 256,
          q = 2 + r() * 16,
          c = i % 3 ? (i % 3 === 1 ? '70,52,36' : '222,206,176') : '150,122,88';
        for (const [dx, dy] of [
          [0, 0],
          [a < 128 ? 256 : -256, 0],
          [0, b < 128 ? 256 : -256],
        ]) {
          x.fillStyle = `rgba(${c},.05)`;
          x.beginPath();
          x.ellipse(a + dx, b + dy, q * 1.6, q, r() * 3, 0, 7);
          x.fill();
        }
      }
      x.strokeStyle = 'rgba(60,42,28,.4)';
      x.lineWidth = 0.8;
      for (let i = 0; i < 9; i++) {
        let a = 20 + r() * 210,
          b = 20 + r() * 210;
        x.beginPath();
        x.moveTo(a, b);
        for (let k = 0; k < 6; k++) {
          a += (r() - 0.5) * 26;
          b += (r() - 0.3) * 14;
          x.lineTo(a, b);
        }
        x.stroke();
      }
    },
    1.1,
  ));
const rugMap = () =>
  (rugT ??= pic(256, 128, (x) => {
    const C = ['#5b2024', '#7a2d28', '#2b2f3c', '#8a5a34', '#5b2024', '#a08a66'];
    for (let i = 0; i < 16; i++) {
      x.fillStyle = C[(i * 5) % 6];
      x.fillRect(i * 16, 0, 16, 128);
      x.fillStyle = C[(i * 5 + 2) % 6];
      if (i % 4 === 1)
        for (let j = 0; j < 8; j++) {
          x.beginPath();
          x.moveTo(i * 16 + 8, j * 16);
          x.lineTo(i * 16 + 15, j * 16 + 8);
          x.lineTo(i * 16 + 8, j * 16 + 16);
          x.lineTo(i * 16 + 1, j * 16 + 8);
          x.fill();
        }
    }
    x.fillStyle = 'rgba(214,200,172,.16)';
    for (let i = 0; i < 60; i++) x.fillRect((i * 73) % 256, (i * 41) % 128, 14, 5);
  }));
/** The painted plaster and kilims and the glow in the oven, for the loading screen. */
export function ovenware() {
  const g = lathe(
      [
        [0.3, 0.1],
        [0.2, 0],
      ],
      8,
    ),
    glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  return [...[clay(), rugMap()].map((map) => mesh(note(), std(0xffffff, 1, { map }))), mesh(g, glow), mesh(twoFaced(g), glow)];
}
/** The swing that puts a loaf on perfectly: such a loaf earns double. */
const BEST: [number, number] = [0.69, 0.81];
/** Shape the dough, slap it on the tandoor wall, hook it out when it is golden, sell it. */
export class Bakery extends Act {
  constructor(
    L: Life,
    private other?: Shop,
  ) {
    super(L);
    this.info = shop(this.info, other);
    if (other) this.who = other.who;
  }
  private who = 'The baker';
  info: Info = {
    id: 'bakery',
    title: 'Bake naan',
    dari: 'نان پختن',
    icon: 'oven',
    note: ['Shape the dough, bake it on the oven wall and sell it hot. Paid by the loaf.', 'خمیر را پهن کن، به دیوار تندور بزن و نان گرم بفروش. پیسه فی نان.'],
    hours: [5, 19.5],
  };
  private mode: 'shape' | 'aim' | 'slap' | 'pull' | 'sell' = 'shape';
  private t = 0;
  private time = 0;
  private taps = 0;
  private side = 0;
  private press = [0, 0];
  private dough: THREE.Mesh | null = null;
  private loaves: Loaf[] = [];
  private pile: THREE.Mesh[] = [];
  private good = 0;
  private earned = 0;
  private sold = 0;
  private slot = 0;
  private aim = 0;
  private luck = 1;
  private hook: THREE.Object3D | null = null;
  private now: Loaf | null = null;
  private coal: THREE.MeshBasicMaterial | null = null;
  private jar: THREE.MeshBasicMaterial | null = null;
  private heat: Puffs | null = null;
  private guest: Person | null = null;
  private guestAt = false;
  private guestT = 6;
  private cash: THREE.Object3D | null = null;
  private gh = new Hands();
  private bh = new Hands();
  private bt = 0;
  private told = false;
  find() {
    const o = this.other;
    return o ? this.L.stand(o.id, o.x, o.z, true, o.road) : this.L.stand('bakery_oven', 120, -230);
  }
  label(): Pair {
    return ['Help the baker', 'با نانوا کمک کن'];
  }
  async build(root: THREE.Group) {
    const M = mats(),
      plaster = std(0xffffff, 0.98, { map: clay() }),
      w = 2.9,
      cx = 0.02;
    const top = new THREE.Shape(
      [
        [cx - w / 2, F0],
        [cx + w / 2, F0],
        [cx + w / 2, F1],
        [cx - w / 2, F1],
      ].map(([a, b]) => new THREE.Vector2(a, -b)),
    );
    const hole = new THREE.Path();
    hole.absarc(MX, -MZ, 0.33, 0, Math.PI * 2, true);
    top.holes.push(hole);
    mesh(
      new THREE.ExtrudeGeometry(top, {
        depth: TOP - 0.03,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 4,
        curveSegments: 40,
      }).rotateX(-Math.PI / 2),
      plaster,
      0,
      0,
      0,
      root,
    );
    /* worn kilims where the men sit, an iron tray for the hot bread, the bowl of dough */ const rug = std(0xffffff, 1, { map: rugMap() });
    for (const [x, z, a, b, t] of [
      [SX + 0.1, SZ - 0.02, 1.15, 0.56, 0.02],
      [0.72, 1.82, 1.2, 0.62, -0.05],
    ]) {
      const o = mesh(box(a, 0.012, b), rug, x, TOP + 0.008, z, root);
      o.rotation.y = t;
      o.castShadow = false;
    }
    mesh(
      lathe(
        [
          [0, 0],
          [0.15, 0],
          [0.24, 0.13],
          [0.255, 0.135],
          [0.25, 0.142],
          [0.235, 0.135],
          [0.145, 0.012],
          [0, 0.012],
        ],
        32,
      ),
      M.steel,
      1.17,
      TOP,
      1.4,
      root,
    );
    mesh(new THREE.SphereGeometry(0.2, 24, 12).scale(1, 0.42, 1), M.dough, 1.17, TOP + 0.075, 1.4, root);
    mesh(
      twoFaced(
        lathe(
          [
            [0.42, TOP - 0.01],
            [0.39, TOP + 0.03],
            [0.33, TOP + 0.058],
            [0.285, LIP],
            [0.262, LIP - 0.004],
            [0.258, LIP - 0.03],
          ],
          48,
        ),
      ),
      std(0x9c7450, 0.98),
      MX,
      0,
      MZ,
      root,
    );
    const pts = [
      [0.258, LIP - 0.03],
      [0.285, 0.44],
      [0.32, 0.37],
      [0.335, 0.3],
      [0.33, 0.2],
      [0.29, 0.08],
      [0.22, 0.03],
    ];
    const jg = lathe(pts, 48),
      n = jg.attributes.position.count,
      col = new Float32Array(n * 3),
      c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const k = clamp(1 - (jg.attributes.position.getY(i) - 0.03) / 0.47);
      c.setRGB(0.1 + 1.1 * k ** 1.6, 0.052 + 0.34 * k ** 2.1, 0.028 + 0.06 * k ** 3);
      c.toArray(col, i * 3);
    }
    jg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.jar = new THREE.MeshBasicMaterial({ vertexColors: true });
    const j = mesh(twoFaced(jg), this.jar, MX, 0, MZ, root);
    j.castShadow = j.receiveShadow = false;
    const eg = new THREE.CircleGeometry(0.29, 26, 0).rotateX(-Math.PI / 2);
    eg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(eg.attributes.position.count * 3).fill(1), 3));
    this.coal = new THREE.MeshBasicMaterial({ color: 0xff7a22, vertexColors: true });
    const e = mesh(eg, this.coal, MX, 0.045, MZ, root);
    e.castShadow = e.receiveShadow = false;
    const lumps: THREE.BufferGeometry[] = [],
      o = new THREE.Object3D();
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4,
        r = 0.045 * Math.sqrt(i);
      o.position.set(MX + Math.cos(a) * r, 0.055 + (i % 3) * 0.012, MZ + Math.sin(a) * r);
      o.rotation.set(i, i * 2, 0);
      o.scale.setScalar(0.7 + (i % 5) * 0.13);
      o.updateMatrix();
      lumps.push(new THREE.IcosahedronGeometry(0.04, 0).applyMatrix4(o.matrix));
    }
    root.add(new THREE.Mesh(mergeGeometries(lumps), std(0x241a16, 1, { emissive: 0xff4a10, emissiveIntensity: 0.55 })));
    mesh(box(0.62, 0.025, 0.42), M.wood, BX + 0.02, TOP + 0.017, BZ + 0.02, root);
    const cloth = mesh(box(0.56, 0.008, 0.6), M.cloth, PX, TOP + 0.01, PZ, root);
    cloth.castShadow = false;
    for (let i = 0; i < 5; i++)
      mesh(new THREE.SphereGeometry(0.062, 16, 12).scale(1, 0.72, 1), M.dough, 0.62 + (i % 3) * 0.14, TOP + 0.057, 1.42 + Math.floor(i / 3) * 0.14, root);
    this.hum('tandoor', 0.6, this.w(MX, 0.3, MZ));
    this.balance(root);
    const hk = (this.hook = new THREE.Group());
    mesh(rod(0.006, 0.78, 8).rotateX(Math.PI / 2), M.iron, 0, 0, 0.39, hk);
    const tip = mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 14, Math.PI * 1.1), M.iron, 0, -0.02, 0, hk);
    tip.rotation.y = Math.PI / 2;
    mesh(rod(0.013, 0.42, 10).rotateX(Math.PI / 2), M.wood, 0, 0, 0.57, hk);
    root.add(hk);
    this.helper(root, hk);
    this.restHook();
    this.heat = new Puffs(6, 0xd8cdbf, 0.34, 0.9, 2.6, 0.2);
    this.heat.o.position.set(MX, LIP, MZ);
    root.add(this.heat.o);
    this.solid(cx, TOP / 2, (F0 + F1) / 2, w / 2 + 0.02, TOP / 2, (F1 - F0) / 2 + 0.02);
    const s = this.person('elder_man', this.who, 0.72, 1.9, Math.PI);
    s.position.y = s.floor = this.spot.y + TOP + 0.012;
    void s.play('sit_ground', { loop: true });
    this.bh.upright = true;
    s.brain = () => {
      s.ts = 0;
    };
    s.act = (r, dt) => {
      this.bt += dt;
      const k = Math.max(0, Math.sin(this.bt * 0.9));
      this.bh.bend(0.3 + 0.12 * k);
      this.bh.look = -0.35;
      this.bh.world(1, this.w(0.78, TOP + 0.11 + 0.03 * Math.sin(this.bt * 5) * k, 1.47), { f: V(0, -0.3, 1), n: V(0, -1, 0), grip: 0.4 });
      this.bh.world(0, this.w(0.62, TOP + 0.11 + 0.03 * Math.cos(this.bt * 5) * k, 1.47), { f: V(0, -0.3, 1), n: V(0, -1, 0), grip: 0.4 });
      this.bh.apply(r, dt);
    };
    this.dough = mesh(naanGeo(), M.dough, BX, TOP + 0.05, BZ, root);
    this.dough.rotation.y = Math.PI / 2;
    this.shape(0);
    for (let i = 0; i < 4; i++) this.stack(naanMat());
  }
  private oh = new Hands();
  private ot = 0;
  private loaf: THREE.Mesh | null = null;
  private busy = false;
  /** The baker's helper sits by the mouth of the oven. He lifts a loaf off the wall with his hook, looks at its underside and lets it go back. While the player works he keeps out of the way. */
  private helper(root: THREE.Group, hook: THREE.Group) {
    const s = this.person('man_c', 'The helper', -1.08, 1.32, Math.PI / 2, undefined, 2 /* clothes of the same kinds as the baker's */),
      h = this.oh;
    s.position.y = s.floor = this.spot.y + TOP + 0.012;
    void s.play('sit_ground', { loop: true });
    h.upright = true;
    const o = hook.clone();
    root.add(o);
    const at = V(MX + 0.29, 0.3, MZ),
      m = (this.loaf = mesh(wallGeo(), naanMat(), at.x, at.y, at.z, root));
    m.quaternion.setFromRotationMatrix(_m.makeBasis(V(-1, 0, 0).cross(UP), V(-1, 0, 0), UP));
    const rest = V(-0.66, TOP + 0.02, 1.42),
      over = V(MX - 0.02, LIP + 0.2, MZ),
      in_ = V(MX + 0.27, 0.42, MZ),
      tip = V(0, 0, 0),
      dir = V(0, 0, 0);
    s.brain = () => {
      s.ts = 0;
    };
    s.act = (r, dt) => {
      if (!this.busy || this.ot % 13 > 0.4) this.ot += dt * (this.busy ? 3 : 1); /* finishes what he does, then rests */
      const t = this.ot % 13,
        go = ease((t - 0.6) / 1.1) * (1 - ease((t - 10.4) / 1.2)),
        down = ease((t - 1.7) / 1) * (1 - ease((t - 9.2) / 1)),
        lift = ease((t - 3.4) / 1.3) * (1 - ease((t - 7) / 1.4));
      tip.copy(rest).lerp(over, go).lerp(in_, down);
      tip.x -= 0.22 * lift;
      tip.y += 0.1 * lift + 0.006 * Math.sin(t * 6) * down;
      m.position.copy(at);
      m.position.x -= 0.22 * lift;
      m.position.y += 0.1 * lift;
      dir
        .set(-0.8, TOP + 0.62, 1.46)
        .sub(tip)
        .normalize();
      o.position.copy(tip);
      o.lookAt(root.localToWorld(_v.copy(tip).add(dir)));
      h.bend(0.12 + 0.3 * go);
      h.look = -0.2 - 0.25 * go;
      _v.copy(tip).addScaledVector(dir, 0.62);
      h.world(1, this.w(_v.x, _v.y, _v.z), { f: V(0.7, -0.2, 0.5), n: V(0.3, -0.9, 0.2), grip: 1, quick: 20 });
      h.world(0, this.w(-0.84, TOP + 0.2, 1.0), { f: V(0.9, -0.3, 0.1), n: V(0, -1, 0), grip: 0.2 });
      h.apply(r, dt);
    };
  }
  /** Beam balance with stone weights. */
  private balance(root: THREE.Group) {
    const M = mats(),
      g = new THREE.Group();
    g.position.set(-0.74, TOP, 1.95);
    mesh(box(0.16, 0.02, 0.12), M.wood, 0, 0.01, 0, g);
    mesh(rod(0.009, 0.36), M.iron, 0, 0.19, 0, g);
    const b = mesh(rod(0.006, 0.42), M.iron, 0, 0.36, 0, g);
    b.rotation.z = Math.PI / 2 + 0.06;
    for (const s of [-1, 1]) {
      const y = 0.36 - s * 0.0126;
      mesh(
        lathe(
          [
            [0, 0],
            [0.07, 0.006],
            [0.085, 0.022],
          ],
          22,
        ),
        M.steel,
        s * 0.2,
        y - 0.24,
        0,
        g,
      );
      for (const q of [0, 2.1, 4.2]) {
        const a = V(s * 0.2, y, 0),
          c = V(s * 0.2 + Math.cos(q) * 0.08, y - 0.22, Math.sin(q) * 0.08);
        const r = mesh(rod(0.0015, a.distanceTo(c), 4), M.iron, 0, 0, 0, g);
        r.position.copy(a).add(c).multiplyScalar(0.5);
        r.quaternion.setFromUnitVectors(UP, a.sub(c).normalize());
      }
    }
    mesh(new THREE.IcosahedronGeometry(0.036, 1), M.stone, -0.2, 0.17, 0, g);
    root.add(g);
  }
  private restHook() {
    const h = this.hook;
    if (h) {
      h.position.set(-0.62, TOP + 0.03, 2.05);
      h.rotation.set(0, Math.PI + 0.12, 0);
    }
  }
  /** 0 a ball, 1 a long loaf. */
  private shape(k: number) {
    const d = this.dough;
    if (d) {
      d.scale.set(0.5 + 0.5 * k, 3.6 - 2.5 * k, 0.3 + 0.7 * k);
      d.position.y = TOP + 0.03 + 0.02 * d.scale.y * 0.6;
    }
  }
  private stack(mat: THREE.Material) {
    if (!this.root) return;
    const i = this.pile.length,
      m = mesh(naanGeo(), mat, PX + Math.sin(i * 5) * 0.03, TOP + 0.026 + i * 0.017, PZ + Math.cos(i * 3) * 0.02, this.root);
    m.rotation.y = 1.45 + Math.sin(i * 2.3) * 0.22;
    this.pile.push(m);
    return m;
  }
  /** He sits on the platform while he works. */
  get stand() {
    const p = this.w(SX, TOP + 0.014, SZ);
    return { x: p.x, y: p.y, z: p.z, yaw: this.spot.yaw };
  }
  begin() {
    this.busy = true;
    if (this.loaf) this.loaf.visible = false;
    /* the wall is free for his own loaves */ void this.g.player.play('sit_ground', { loop: true });
    this.mode = 'shape';
    this.t = this.time = 0;
    this.taps = this.side = 0;
    this.good = this.earned = this.sold = 0;
    this.told = false;
    this.guestT = 8;
    this.shape(0);
    if (this.dough) this.dough.visible = true;
    this.L.view(this.w(-1.75, 1.75, -0.35), this.w(0.04, 0.62, 1.0), 50);
    void this.g.ui.say(
      this.who,
      [
        'Are your hands clean? Good. Stretch the dough, then slap it on the wall of the oven.',
        'دست‌هایت پاک است؟ خوب. خمیر را دراز کن، باز در دیوار تندور بزن.',
      ],
      undefined,
      3.2,
    );
  }
  private free() {
    return SLOTS.findIndex((_, i) => !this.loaves.some((l) => l.slot === i));
  }
  private word(b: number): Pair {
    return b < 0.45
      ? ['Still pale', 'هنوز خام است']
      : b < 0.8
        ? ['Nearly', 'نزدیک است']
        : b < 1.2
          ? ['Golden, pull it', 'طلایی شد، بکشش']
          : b < 1.5
            ? ['Getting dark', 'سیاه می‌شود']
            : ['Burnt', 'سوخت'];
  }
  private tint(l: Loaf) {
    const b = l.b,
      c = l.mat.color;
    if (b < 0.9) c.copy(RAW).lerp(GOLD, ease(b / 0.9));
    else if (b < 1.4) c.copy(GOLD).lerp(BROWN, (b - 0.9) / 0.5);
    else c.copy(BROWN).lerp(BLACK, clamp((b - 1.4) / 0.6));
  }
  private bake(dt: number) {
    for (const l of this.loaves)
      if (l !== this.now) {
        l.b += dt / BAKE;
        this.tint(l);
      }
  }
  idle(dt: number, d: number) {
    if (d > 40) return;
    this.glow(dt);
    this.guests(dt, false);
  }
  private glow(dt: number) {
    this.time += dt;
    const f = 0.86 + 0.09 * Math.sin(this.time * 7.3) + 0.05 * Math.sin(this.time * 17);
    this.coal?.color.setRGB(1.6 * f, 0.55 * f, 0.13 * f);
    this.jar?.color.setScalar(0.92 * f + 0.08);
    this.heat?.update(dt, true, 0.2);
  }
  tick(dt: number) {
    const i = this.g.input;
    this.glow(dt);
    this.bake(dt);
    this.guests(dt, true);
    this.t += dt;
    for (let k = 0; k < 2; k++) this.press[k] = Math.max(0, this.press[k] - dt * 4.2);
    const top = this.loaves.filter((l) => l !== this.now).sort((a, b) => b.b - a.b)[0];
    const slot = this.free();
    if (this.mode === 'shape' || this.mode === 'aim') {
      if (i.pressed('KeyQ') && top) {
        this.now = top;
        this.go('pull');
      } else if (i.pressed('KeyR') && this.guestAt && this.pile.length > 4) {
        this.cash = money();
        this.cash.visible = false;
        this.g.scene.add(this.cash);
        this.g.engine.adopt(this.cash);
        this.go('sell');
      }
    }
    if (this.mode === 'shape') {
      const a = i.pressed('KeyA') || i.pressed('ArrowLeft'),
        d = i.pressed('KeyD') || i.pressed('ArrowRight');
      if (this.taps < 8 && ((a && this.side !== 1) || (d && this.side !== 2))) {
        this.side = a ? 1 : 2;
        this.press[a ? 0 : 1] = 1;
        this.taps++;
        this.g.audio.play('dough_pat', { pos: this.w(BX, TOP, BZ) });
      }
      this.now2 += (this.taps / 8 - this.now2) * Math.min(1, dt * 9);
      this.shape(this.now2);
      if (this.taps >= 8 && this.now2 > 0.97 && slot >= 0) this.go('aim');
    } else if (this.mode === 'aim') {
      this.aim = 0.5 + 0.5 * Math.sin(this.t * 3.1 - 1.5);
      if (i.pressed('KeyE')) {
        this.luck = this.perfect(this.aim, BEST) ? 2 : this.aim > 0.62 && this.aim < 0.88 ? 1 : 0.6;
        this.slot = slot;
        this.go('slap');
      }
    } else if (this.mode === 'slap') {
      if (this.t > 0.95 && this.dough?.visible) {
        this.dough.visible = false;
        const mat = crustMat(0xeadcc0),
          m = mesh(wallGeo(), mat, 0, 0, 0, this.root!);
        this.g.engine.adopt(m);
        const p = wall(this.slot),
          a = SLOTS[this.slot],
          n = V(-Math.sin(a), 0, -Math.cos(a));
        m.quaternion.setFromRotationMatrix(_m.makeBasis(n.clone().cross(UP), n, UP));
        if (this.luck < 1) m.rotateY(0.3);
        m.position.copy(p);
        this.loaves.push({ m, mat, slot: this.slot, b: 0, good: this.luck });
        this.g.audio.play('dough_slap', { pos: this.w(MX, 0.35, MZ) });
        if (this.luck < 1)
          void this.g.ui.say(this.who, ["That one's crooked! It'll bake, but it's not pretty.", 'این کج شد! پخته می‌شود، مگر مقبول نیست.'], undefined, 2.6);
      }
      if (this.t > 1.5) {
        this.taps = 0;
        this.side = 0;
        this.now2 = 0;
        this.shape(0);
        if (this.dough) {
          this.dough.visible = true;
          this.dough.quaternion.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
          this.dough.position.set(BX, this.dough.position.y, BZ);
        }
        this.go('shape');
      }
    } else if (this.mode === 'pull') {
      if (this.t > 2) {
        const l = this.now!;
        this.loaves.splice(this.loaves.indexOf(l), 1);
        l.m.removeFromParent();
        this.now = null;
        this.restHook();
        this.drop(l);
        this.go(this.taps >= 8 && this.free() >= 0 ? 'aim' : 'shape');
      }
    } else if (this.mode === 'sell' && this.t > 2.1) {
      this.cash?.removeFromParent();
      this.cash = null;
      this.sold++;
      this.earned += 12;
      this.L.pay(12);
      this.guestAt = false;
      const p = this.guest;
      if (p) {
        const q = this.w(-7, 0, -3);
        void p.walkTo(q.x, q.z);
        setTimeout(() => p.remove(), 7000);
        this.people = this.people.filter((x) => x !== p);
        this.guest = null;
        this.guestT = 5;
      }
      this.go(this.taps >= 8 && this.free() >= 0 ? 'aim' : 'shape');
    }
    this.show2(top);
  }
  private now2 = 0;
  private go(m: Bakery['mode']) {
    this.mode = m;
    this.t = 0;
  }
  private drop(l: Loaf) {
    const b = l.b,
      ok = b >= 0.8 && b < 1.2;
    const m = this.stack(l.mat);
    this.g.audio.play('bread_stack');
    if (b >= 1.5 || b < 0.45) {
      /* seen for a moment, but never for sale */ this.pile.pop();
      setTimeout(() => m?.removeFromParent(), 1200);
      void this.g.ui.say(
        this.who,
        b < 0.45 ? ["It's still raw. Give it time.", 'هنوز خام است. کمی صبر کن.'] : ["It's burnt! Nobody will buy that.", 'سوخت! این را هیچ کس نمی‌خرد.'],
        undefined,
        2.4,
      );
      return;
    }
    if (ok) this.good++;
    const pay = Math.round((ok ? 10 : 5) * l.good);
    this.earned += pay;
    this.L.pay(pay);
    if (ok && !this.told) {
      this.told = true;
      void this.g.ui.say(this.who, ['Look at that colour. Well done!', 'رنگش را ببین. شاباش!'], undefined, 2.4);
    }
  }
  /** Somebody comes to buy when there is bread. */
  private guests(dt: number, play: boolean) {
    if (this.guest?.gone) {
      this.guest = null;
      this.guestAt = false;
    }
    if (!play || !this.root) return;
    if (!this.guest) {
      if ((this.guestT -= dt) > 0 || this.pile.length < 5) return;
      const m = (['man_a', 'woman_a', 'boy', 'woman_b', 'elder_man'] as NpcModel[])[this.sold % 5];
      const p = (this.guest = this.person(m, 'Customer', -5.5, -2.2, 0));
      p.act = (r, d) => this.buy(r, d);
      const q = this.w(-0.78, 0, -0.06);
      void p.walkTo(q.x, q.z, { stop: 0.3 }).then(() => {
        if (this.guest !== p) return;
        this.guestAt = true;
        p.faceTo(this.w(-0.1, 0, 0.7));
        void this.g.ui.say('Customer', 'One hot naan, please.', 'یک نان گرم، لطفاً.', 2.2);
      });
    }
  }
  private buy(r: Rig, dt: number) {
    const h = this.gh;
    if (this.mode === 'sell') {
      const t = this.t;
      if (t > 0.5) h.world(1, t < 1.3 ? this.w(-0.42, 1.0, 0.4) : this.w(-0.72, 1.05, 0.22), { f: V(0.1, 0, 1), n: V(0, 1, 0), grip: t > 1.1 ? 0.4 : 0.1 });
      if (t > 0.3 && t < 1.6) h.world(0, this.w(-0.3, 1.0, 0.36), { f: V(0, 0, 1), n: V(0, -1, 0), grip: 0.6 });
    }
    h.apply(r, dt);
  }
  private show2(top?: Loaf) {
    const p: Panel = {
      title: ['Bake naan', 'نان پختن'],
      note: [
        `${this.good} good ${this.good === 1 ? 'loaf' : 'loaves'}, ${this.earned} afghani earned`,
        `${digits(this.good)} نان خوب، ${digits(this.earned)} افغانی گرفتی`,
      ],
      keys: [],
      rows: this.loaves.length ? this.loaves.map((l, i) => ({ t: `Loaf ${i + 1}`, r: this.word(l.b)[0], off: l === this.now })) : undefined,
    };
    let v = 0;
    if (top) p.keys.push(['Q', ['Hook out the darkest loaf', 'سیاه‌ترین نان را بکش']]);
    if (this.guestAt && this.pile.length > 4) p.keys.push(['R', ['Sell a loaf to the customer', 'یک نان به مشتری بفروش']]);
    p.keys.push(['X', ['Finish work', 'کار را بس کن']]);
    if (this.mode === 'shape') {
      if (this.taps < 8) p.main = ['A D', [`Press left, then right, ${8 - this.taps} more`, `چپ بزن، باز راست، ${digits(8 - this.taps)} تای دیگر`]];
      else p.note = ['The wall is full. Wait for a loaf to turn golden.', 'دیوار پر است. صبر کن تا یک نان طلایی شود.'];
      if (top) {
        p.gauge = { t: this.word(top.b), lo: 0.5, hi: 0.75 };
        v = top.b / 1.6;
      }
    } else if (this.mode === 'aim') {
      p.main = ['E', ['Press in the green to slap it on the wall, best on the gold', 'در رنگ سبز بزن تا به دیوار بچسبد']];
      p.gauge = { t: ['Swing', 'تاب'], lo: 0.62, hi: 0.88, best: BEST };
      v = this.aim;
    } else if (this.mode === 'slap' && this.luck > 1) {
      p.gauge = { t: ['Perfect, this loaf pays double'], lo: 0.62, hi: 0.88, best: BEST, hit: true };
      v = this.aim;
    }
    this.L.ui.panel(p, v);
  }
  pose(_r: Rig, h: Hands) {
    const t = this.t;
    h.look = -0.42;
    if (this.mode === 'shape' && this.taps < 8) {
      const s = 0.05 + 0.13 * this.now2;
      for (const k of [0, 1]) {
        const e = this.press[k],
          sg = k ? -1 : 1;
        h.world(k, this.w(BX + sg * (s + e * 0.06), TOP + 0.075 + (1 - e) * 0.045, BZ + 0.01), {
          f: V(sg * 0.25, -0.35, 0.9),
          n: V(0, -1, -0.2),
          grip: 0.12,
          quick: 22,
        });
      }
      h.bend(0.42);
      return;
    }
    if (this.mode === 'shape' || this.mode === 'aim') {
      h.bend(0.36);
      for (const k of [0, 1])
        h.world(k, this.w(BX + (k ? -0.13 : 0.13), TOP + 0.075, BZ + 0.01), { f: V(k ? -0.25 : 0.25, -0.3, 0.9), n: V(0, -1, 0), grip: 0.1 });
      return;
    }
    if (this.mode === 'slap') {
      const lift = ease(t / 0.4),
        into = ease((t - 0.42) / 0.5),
        out = ease((t - 1.02) / 0.4);
      const a = V(BX - 0.05, TOP + 0.09, BZ),
        b = V(0.1, 0.92, 0.98),
        c = wall(this.slot, 0.4, 0.27);
      const p = a.lerp(b, lift).lerp(c, into).lerp(b, out);
      h.bend(0.4 + 0.5 * ease((t - 0.3) / 0.35) * (1 - out));
      const an = SLOTS[this.slot];
      h.world(1, this.w(p.x, p.y, p.z), {
        f: V(0.1, lift < 1 ? -0.2 : -0.7 * into, 1),
        n: into > 0.3 ? V(Math.sin(an), 0.1, Math.cos(an)) : V(0, 1 - into, 0.4 + into),
        grip: 0.05,
        quick: 24,
      });
      if (into < 0.2) h.world(0, this.w(p.x + 0.16, p.y - 0.01, p.z), { f: V(-0.3, 0, 1), n: V(0, 1, 0), grip: 0.1, quick: 24 });
      else h.world(0, this.w(MX + 0.52, TOP + 0.09, 0.98), { f: V(0.2, -0.2, 1), n: V(0, -1, 0), grip: 0.15 });
      return;
    }
    if (this.mode === 'pull') {
      h.bend(t < 1.5 ? 0.55 : 0.4);
      this.place();
      h.world(1, this.root!.localToWorld(this.grip.clone()), { f: V(0.5, -0.5, 0.7), n: V(0.6, -0.2, -0.2), grip: 1, quick: 26 });
      h.world(0, this.w(MX + 0.52, TOP + 0.09, 0.98), { f: V(0.2, -0.2, 1), n: V(0, -1, 0), grip: 0.15 });
      return;
    }
    if (this.mode === 'sell') {
      const pick = ease(t / 0.45),
        give = ease((t - 0.5) / 0.55),
        back = ease((t - 1.3) / 0.4);
      const p = V(-0.1, 0.85, 0.85)
        .lerp(V(PX + 0.2, TOP + 0.13, PZ + 0.02), pick)
        .lerp(V(-0.32, 1.0, 0.5), give)
        .lerp(V(-0.05, 0.85, 0.85), back);
      h.bend(0.35 * pick * (1 - give));
      h.look = -0.2;
      h.world(1, this.w(p.x, p.y, p.z), { f: V(-0.75, 0, 0.6), n: give > 0.2 ? V(0, 1, 0) : V(0, -1, 0), grip: 0.3, quick: 20 });
      if (t > 0.9) h.world(0, this.w(-0.2 + 0.25 * back, 0.96, 0.46 + 0.35 * back), { f: V(-0.8, 0, 0.5), n: V(0, 1, 0), grip: 0.4 });
    }
  }
  private grip = new THREE.Vector3();
  private tipP = new THREE.Vector3();
  /** Hook tip follows the loaf from the wall out of the mouth to the cloth. */
  private place() {
    const l = this.now;
    if (!l || !this.hook || !this.root) return;
    const t = this.t,
      w = wall(l.slot),
      reach = ease(t / 0.6),
      up = ease((t - 0.65) / 0.55),
      over = ease((t - 1.2) / 0.6);
    const start = V(-0.3, 0.85, 1.0),
      end = V(PX, TOP + 0.1 + this.pile.length * 0.017, PZ + 0.02),
      mid = V(MX, 0.8, MZ);
    const p = up > 0 ? w.clone().lerp(mid, up).lerp(end, over) : w;
    if (t > 0.6) {
      l.m.position.copy(p);
      const a = SLOTS[l.slot],
        n = V(-Math.sin(a), 0, -Math.cos(a));
      _q.setFromRotationMatrix(_m.makeBasis(n.clone().cross(UP), n, UP));
      l.m.quaternion.copy(_q).slerp(_m2q, over);
    }
    const tip = this.tipP.copy(start).lerp(V(p.x, p.y + 0.13 * (1 - over), p.z - 0.01), reach);
    const dir = V(-0.02, 1.12, 0.62).sub(tip).normalize();
    this.hook.position.copy(tip);
    this.hook.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
    this.grip.copy(tip).addScaledVector(dir, 0.42);
  }
  posed(r: Rig) {
    const d = this.dough;
    if (this.mode === 'slap' && d?.visible && this.root) {
      this.root.worldToLocal(palmAt(r, 1, _v));
      const u = ease((this.t - 0.42) / 0.5),
        a = SLOTS[this.slot],
        n = V(-Math.sin(a), 0, -Math.cos(a));
      d.scale.set(1, 1, 0.86);
      d.position.copy(_v).add(V(0.08 * (1 - u), 0.03 * (1 - u), 0).addScaledVector(n, -0.03 * u));
      _q.setFromRotationMatrix(_m.makeBasis(n.clone().cross(UP), n, UP));
      d.quaternion.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)).slerp(_q, u);
    }
    if (this.mode === 'pull' && this.hook && this.root) {
      this.root.worldToLocal(palmAt(r, 1, _v));
      this.hook.position.add(_v.sub(this.grip).multiplyScalar(0.9));
    }
    if (this.mode === 'sell' && this.pile.length) {
      const m = this.pile[this.pile.length - 1],
        t = this.t,
        g = this.guest?.rig;
      if (t > 0.42 && t < 1.95) {
        if (t < 1.2) palmAt(r, 1, _v);
        else if (g) palmAt(g, 1, _v);
        this.root!.worldToLocal(_v);
        m.position.copy(_v).add(V(0, t < 0.7 ? -0.03 : 0.02, 0));
        m.rotation.y += (0.2 - m.rotation.y) * 0.1;
      } else if (t >= 1.95) {
        m.removeFromParent();
        this.pile.pop();
        this.go2();
      }
      if (this.cash) {
        this.cash.visible = t > 0.4 && t < 1.9;
        if (t < 1.25 && g) palmAt(g, 0, _v);
        else palmAt(r, 0, _v);
        this.cash.position.copy(_v);
      }
    }
  }
  /** The loaf is gone: finish the sale at once. */
  private go2() {
    this.t = 2.11;
  }
  end() {
    this.busy = false;
    if (this.loaf) this.loaf.visible = true;
    {
      const q = this.spot;
      this.L.hero.place(q.x, q.y, q.z, q.yaw);
    } // down from the platform
    if (this.now) {
      this.now.m.removeFromParent();
      this.loaves = this.loaves.filter((l) => l !== this.now);
      this.now = null;
    }
    this.cash?.removeFromParent();
    this.cash = null;
    this.restHook();
    for (const l of this.loaves) l.m.removeFromParent();
    this.loaves = [];
    while (this.pile.length > 4) this.pile.pop()!.removeFromParent();
    this.guest?.remove();
    this.guest = null;
    this.guestAt = false;
    if (this.dough) {
      this.dough.visible = true;
      this.dough.rotation.set(0, Math.PI / 2, 0);
      this.dough.position.set(BX, 0, BZ);
      this.now2 = 0;
      this.taps = 0;
      this.shape(0);
    }
    if (this.earned) {
      this.L.done(this.info.id, this.good);
      this.L.friend(this.who, this.good >= 3 ? 1 : 0);
      this.L.put('naan');
      this.L.rest(-3);
      this.g.ui.toast(
        [`${this.earned} afghani from the bakery`, `${digits(this.earned)} افغانی از نانوایی`],
        ['And one naan to take with you.', 'و یک نان هم برای خودت.'],
      );
    }
  }
  hide() {
    this.loaves = [];
    this.pile = [];
    this.dough = this.hook = this.loaf = null;
    this.guest = null;
    super.hide();
  }
}
const _m2q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1.45, 0));
