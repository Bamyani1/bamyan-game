import * as THREE from 'three';
import type { Person } from '../../../../actors/person';
import type { Rig } from '../../../../actors/rig';
import { Hands } from '../../../life/hands';
import { box, canvasTex, lathe, mats, mesh, once, rod, std } from '../../../life/things';
import type { Run } from '../../../run';
import { TONES, type Glow } from '../../glow';
import { V } from '../../noise';
import { radio } from '../../props';
import { glasses } from '../01_night/door_place';
type V3 = THREE.Vector3;
/** Half the width of the way in, its height, and where the inner side of the front wall is. */
const HALF = 1.5,
  HIGH = 2.75,
  IN = -0.44;
/** What stands on the box at the counter, metres in the frame of the room, from its right wall. The samovar and the plan side by side. */
const TOP = 0.955,
  BOX = { x: -1.6, z: -3.24, w: 0.56, d: 0.88 };
export const PLAN = {
  lamps: [-3.44, -3.26, -3.08].map((z) => V(-1.74, TOP + 0.04, z)),
  /** where the soldier puts the middle one down */ wrong: V(-1.5, TOP + 0.04, -3.04),
  post: V(-1.68, TOP, -2.91),
  /** before the plan is laid */ shelf: [-3.34, -3.24, -3.14].map((z) => V(-1.38, TOP + 0.04, z)),
  pot: V(-1.42, TOP, -2.92),
  candle: V(-1.52, TOP, -3.26),
  radio: V(-1.43, TOP, -3.62),
  cosy: V(-1.74, TOP, -3.6),
};
/** Where each of them stands, and the place between two of them where the soldier drinks. */
export const STAND = { hero: [-2.4, -4.2], mate: [-2.35, -2.35], kaka: [-1.42, -2.48], guest: [-2.32, -3.2] } as Record<
  'hero' | 'mate' | 'kaka' | 'guest',
  [number, number]
>;
const planks = once(() => {
    const t = canvasTex(512, 512, (x) => {
      for (let i = 0; i < 6; i++) {
        const l = 34 + ((i * 7) % 5) * 2;
        x.fillStyle = `hsl(${186 + (i % 3) * 4},24%,${l}%)`;
        x.fillRect(i * 85.4, 0, 85.4, 512);
        x.fillStyle = 'rgba(12,8,5,.85)';
        x.fillRect(i * 85.4, 0, 4, 512);
      }
      for (let i = 0; i < 900; i++) {
        const a = (i * 73.7) % 512,
          b = (i * 191.3) % 512;
        x.fillStyle = i % 3 ? 'rgba(96,70,44,.35)' : 'rgba(20,16,12,.22)';
        x.fillRect(a, b, 1 + (i % 3), 8 + ((i * 13) % 60));
      }
    });
    return std(0xffffff, 0.9, { map: t });
  }),
  wool = once(() =>
    std(0xffffff, 1, {
      side: THREE.DoubleSide,
      map: canvasTex(256, 256, (x) => {
        x.fillStyle = '#4a382a';
        x.fillRect(0, 0, 256, 256);
        for (const [y, h, c] of [
          [30, 10, '#7a2f22'],
          [46, 4, '#b89a6a'],
          [204, 10, '#7a2f22'],
          [220, 4, '#b89a6a'],
        ] as [number, number, string][]) {
          x.fillStyle = c;
          x.fillRect(0, y, 256, h);
        }
        x.fillStyle = 'rgba(0,0,0,.14)';
        for (let i = 0; i < 256; i += 3) x.fillRect(0, i, 256, 1);
      }),
    }),
  ),
  soot = once(() =>
    std(0x080706, 1, {
      transparent: true,
      depthWrite: false,
      map: null,
      alphaMap: canvasTex(256, 256, (x) => {
        x.fillStyle = '#000';
        x.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 150; i++) {
          const a = 128 + Math.sin(i * 12.9) * 104 * (0.35 + 0.65 * ((i * 0.618) % 1)),
            b = 250 - ((i * 37) % 238),
            r = 24 + ((i * 17) % 34),
            g = x.createRadialGradient(a, b, 0, a, b, r),
            k = 0.5 * Math.min(1, (128 - Math.abs(a - 128)) / 50);
          g.addColorStop(0, `rgba(255,255,255,${k})`);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = g;
          x.fillRect(0, 0, 256, 256);
        }
      }),
    }),
  ),
  ray = once(() => {
    const m = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      map: canvasTex(256, 256, (x) => {
        const im = x.createImageData(256, 256);
        for (let j = 0; j < 256; j++)
          for (let i = 0; i < 256; i++) {
            const v = j / 255,
              w = 0.22 + v * 0.26,
              u = Math.abs(i / 255 - 0.5) / w,
              k = Math.max(0, 1 - u * u) ** 1.5 * (1 - v) ** 1.6;
            im.data.set([255 * k, 236 * k, 200 * k, 255], (j * 256 + i) * 4);
          }
        x.putImageData(im, 0, 0);
      }),
    });
    return m;
  }),
  lit = once(() => std(0xffe2b0, 0.1, { transparent: true, opacity: 0.45, emissive: 0xffa445, emissiveIntensity: 0.5, name: 'glass_lit' })),
  flame = once(() => new THREE.MeshBasicMaterial({ color: 0xffc46a, fog: false })),
  wax = once(() => std(0xe8dcc0, 0.6, { emissive: 0xff9a40, emissiveIntensity: 0.25 }));
/** Cloth that hangs before a window: folds, and a hem that is not straight. */
const hung = () => {
  const g = new THREE.PlaneGeometry(4.7, 2.4, 48, 4),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    p.setZ(i, (Math.sin(x * 9) * 0.03 + Math.sin(x * 4.1 + 1) * 0.02) * (1 - y * 0.3));
    if (y < -1.1) p.setY(i, y + Math.sin(x * 2.3) * 0.04);
  }
  g.computeVertexNormals();
  return g;
};
export interface Room {
  root: THREE.Group;
  /** a place in the room as a place in the world, x from its right wall */ at(x: number, z: number, y?: number): V3;
  /** the way a person looks who looks along x, z of the room */ yaw(x: number, z: number): number;
  /** and back: a place of the world in the room */ in(p: V3): V3;
  middle: number;
  lamps: THREE.Object3D[];
  pot: THREE.Object3D;
  lens: THREE.Object3D;
  cosy: THREE.Object3D;
  box: THREE.Object3D;
  /** 0 shut, 1 the left leaf stands open */ door: number;
  /** the light of a torch under the door, 0..1, and how far to the side */ under: number;
  side: number;
  /** of the candle */ glow: number;
  gone: boolean;
  end(): void;
}
/** The tea house tonight: shut and dark to the street, one wall burnt, the dambura without strings, and the plan of the way on the counter. */
export async function furnish(m: Run): Promise<Room> {
  const g = m.g,
    d = g.world.anchors.get('teahouse_door')!,
    seat = g.world.anchors.get('tea_seat_player')!,
    F = d.yaw - Math.PI,
    c = Math.cos(F),
    s = Math.sin(F),
    /* the seat is 2.3 m from the left wall, the door in the middle */ W = 2 * (2.3 - ((seat.x - d.x) * c - (seat.z - d.z) * s)),
    M = mats(),
    root = new THREE.Group();
  root.position.set(d.x + (W / 2) * c - 3.1 * s, d.y, d.z - (W / 2) * s - 3.1 * c);
  root.rotation.y = F;
  root.updateMatrixWorld();
  g.scene.add(root);
  const R: Room = {
    root,
    at: (x, z, y = 0) => root.localToWorld(V(x, y, z)),
    in: (p) => root.worldToLocal(p.clone()),
    yaw: (x, z) => F + Math.atan2(x, z),
    middle: -W / 2,
    lamps: [],
    pot: new THREE.Group(),
    lens: glasses(),
    cosy: new THREE.Group(),
    box: radio(),
    door: 0,
    under: 0,
    side: 0,
    glow: 1,
    gone: false,
    end: () => {},
  };
  const leaves = [-1, 1].map((q) => {
    const o = new THREE.Group();
    o.position.set(R.middle + q * HALF, 0, IN);
    mesh(box(HALF - 0.012, HIGH - 0.06, 0.05), planks(), (-q * HALF) / 2, HIGH / 2 + 0.035, 0, o);
    for (const y of [0.45, 1.3, 2.2]) mesh(box(HALF - 0.1, 0.13, 0.035), M.wood, (-q * HALF) / 2, y, -0.04, o);
    mesh(box(0.03, 0.2, 0.05), M.iron, -q * (HALF - 0.12), 1.08, -0.06, o);
    root.add(o);
    return o;
  });
  for (const x of [-W + 2.85, -2.85]) mesh(hung(), wool(), x, 1.62, IN - 0.05, root);
  const black = mesh(new THREE.PlaneGeometry(3.1, 3.3), soot(), -0.412, 1.5, -1.75, root);
  black.rotation.y = -Math.PI / 2;
  black.castShadow = false;
  /* an upturned crate for the plan, over the small cups */ mesh(box(BOX.w, 0.085, BOX.d), M.wood, BOX.x, TOP - 0.0425, BOX.z, root);
  const cosy = R.cosy;
  mesh(
    lathe([
      [0.105, 0],
      [0.112, 0.06],
      [0.1, 0.17],
      [0.06, 0.25],
      [0.012, 0.28],
      [0, 0.28],
    ]),
    M.weave,
    0,
    0,
    0,
    cosy,
  );
  mesh(new THREE.SphereGeometry(0.02, 10, 8), M.red, 0, 0.29, 0, cosy);
  const set = R.box;
  set.scale.setScalar(1.7);
  set.position.copy(PLAN.radio).setY(TOP + 0.102);
  set.rotation.y = -Math.PI / 2 - 0.2;
  const candle = new THREE.Group(),
    fire = mesh(new THREE.SphereGeometry(0.011, 8, 8).scale(1, 2.1, 1), flame(), 0, 0.175, 0, candle);
  mesh(rod(0.017, 0.15), wax(), 0, 0.078, 0, candle);
  mesh(rod(0.045, 0.008, 18), M.iron, 0, 0.004, 0, candle);
  fire.castShadow = false;
  candle.position.copy(PLAN.candle);
  root.add(cosy, set, candle, R.pot, R.lens);
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, -1.5)
      .rotateY(0),
    ray().clone(),
  );
  beam.geometry.attributes.uv.needsUpdate = true;
  /* the picture begins at the door */ beam.scale.z = 1;
  beam.position.set(R.middle, 0.02, IN);
  root.add(beam);
  const get = async (f: string, k = 1) => {
    const o = (await g.assets.instance(`props/${f}.glb`)) ?? new THREE.Group();
    o.scale.setScalar(k);
    root.add(o);
    return o;
  };
  const [lute, pot, ...cups] = await m.guard(
    Promise.all([get('dambura'), get('teapot', 0.8), get('tea_glass', 1.2), get('tea_glass', 1.2), get('tea_glass', 1.2)]),
  );
  R.pot = pot;
  R.lamps = cups;
  cups.forEach((o) => {
    tea(o, false);
    o.traverse((q) => {
      const w = q as THREE.Mesh;
      /* the light of the candle stands in them: three lamps */ if (w.isMesh && (w.material as THREE.Material).name === 'glass_clear') w.material = lit();
    });
  });
  lute.traverse((o) => {
    const q = o as THREE.Mesh;
    if (q.isMesh && (q.material as THREE.Material).name === 'string') q.visible = false;
  });
  /* what is left of the strings curls up from the bridge */ for (const [x, a] of [
    [-0.006, -0.12],
    [0.006, 0.15],
  ])
    lute.add(
      mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([V(x, 0.13, 0.012), V(x, 0.3, 0.04), V(x + a * 0.6, 0.36, 0.1), V(x + a, 0.28, 0.12), V(x + a * 0.7, 0.21, 0.1)]),
          20,
          0.0016,
          5,
        ),
        M.steel,
      ),
    );
  lute.position.set(-0.47, 1.2, -2.35);
  lute.rotation.set(0, -Math.PI / 2, 0.16, 'YXZ');
  g.engine.adopt(root);
  const P = g.physics,
    solid = (x: number, y: number, z: number, a: number, b: number, e: number) => {
      const q = R.at(x, z, y);
      return P.staticBox(q.x, q.y, q.z, a, b, e, F);
    },
    shut = solid(R.middle, HIGH / 2, IN, HALF, HIGH / 2, 0.05),
    half = solid(R.middle + HALF / 2, HIGH / 2, IN, HALF / 2, HIGH / 2, 0.05),
    own = [shut, half, solid(-1.13, 0.45, -3.8, 0.7, 0.45, 0.82)];
  /* the town keeps people almost a metre away from this counter; tonight they stand at it */ const far = P.raycast(
    R.at(-4, -3.8, 0.5),
    R.at(-3, -3.8).sub(R.at(-4, -3.8)),
    2,
  )?.collider;
  far?.setEnabled(false);
  let t = 0;
  m.each((dt) => {
    if (R.gone) return;
    t += dt;
    leaves[0].rotation.y = 1.45 * R.door;
    shut.setEnabled(R.door < 0.1);
    fire.scale.set(1, 1 + Math.sin(t * 13) * 0.06 + Math.sin(t * 7.3) * 0.08, 1);
    const mat = beam.material as THREE.MeshBasicMaterial;
    beam.visible = R.under > 0.01;
    beam.position.x = R.middle + R.side;
    mat.color.setScalar(R.under);
  }, true);
  R.end = () => {
    if (R.gone) return;
    R.gone = true;
    root.removeFromParent();
    far?.setEnabled(true);
    for (const q of own) P.world.removeCollider(q, false);
  };
  m.after(R.end);
  return R;
}
/** With tea in it or empty. */
export const tea = (o: THREE.Object3D, full: boolean) =>
  o.traverse((q) => {
    const w = q as THREE.Mesh;
    if (w.isMesh && (w.material as THREE.Material).name === 'tea') w.visible = full;
  });
type Spot = () => V3;
interface Grip {
  at: Spot;
  f?: V3;
  grip: number;
}
/** The hands of somebody in a story: they go to a thing, carry it from place to place, or keep it. Rough until the new movements are in. */
export class Busy {
  private hands = new Hands();
  private at: [Grip | null, Grip | null] = [null, null];
  private keeps: [THREE.Object3D | null, THREE.Object3D | null] = [null, null];
  constructor(
    private m: Run,
    public who: Person,
  ) {
    who.act = (r, dt) => this.act(r, dt);
  }
  private act(r: Rig, dt: number) {
    this.at.forEach((q, i) => q && this.hands.world(i, q.at(), { f: q.f, grip: q.grip, quick: 14 }));
    this.hands.apply(r, dt);
    this.keeps.forEach((o, i) => {
      if (!o?.parent) return;
      r.palm(i, o.position);
      o.parent.worldToLocal(this.who.root.localToWorld(o.position));
    });
  }
  /** A place beside his body: metres to his left, up from the floor, before him. */
  body(x: number, y: number, z: number): Spot {
    const v = V();
    return () => this.who.root.localToWorld(v.set(x, y, z));
  }
  /** A hand goes there and stays. */
  to(i: 0 | 1, at: Spot | null, grip = 0.5) {
    this.at[i] = at && { at, grip };
  }
  /** Has it in his hand from now on. Null: it stays where it is. */
  keep(i: 0 | 1, o: THREE.Object3D | null) {
    this.keeps[i] = o;
  }
  /** Takes a thing and sets it down somewhere else in the room. */
  async move(i: 0 | 1, o: THREE.Object3D, to: V3, secs = 0.6, up = 0.08, lift = 0.05) {
    const v = V(),
      from = o.position.clone();
    this.to(i, () => o.parent!.localToWorld(v.copy(o.position).setY(o.position.y + lift)), 0.6);
    await this.m.wait(0.45);
    let t = 0;
    await this.m.until((dt) => {
      const k = Math.min(1, (t += dt) / secs),
        e = k * k * (3 - 2 * k);
      o.position.lerpVectors(from, to, e);
      o.position.y += Math.sin(k * Math.PI) * up;
      return k >= 1;
    });
    this.to(i, null);
  }
}
/** The torch in the hand of the soldier: where it points, and what it lights there. */
export class Torch {
  on = false;
  readonly o = new THREE.Group();
  /** what the light rests on; it follows there */ aim = V();
  private spot = V();
  private k = 0;
  constructor(m: Run) {
    const M = mats();
    mesh(rod(0.017, 0.15).rotateX(Math.PI / 2), M.dark, 0, 0, 0, this.o);
    mesh(rod(0.027, 0.045).rotateX(Math.PI / 2), M.iron, 0, 0, 0.085, this.o);
    m.g.scene.add(this.o);
    m.g.engine.adopt(this.o);
    m.after(() => this.o.removeFromParent());
    m.each((dt) => {
      this.k += ((this.on ? 1 : 0) - this.k) * Math.min(1, dt * 22);
      this.spot.lerp(this.aim, 1 - Math.exp(-5 * dt));
      this.o.lookAt(this.spot);
    }, true);
  }
  /** At once, without the way there. */
  set(p: V3) {
    this.aim.copy(p);
    this.spot.copy(p);
  }
  get at() {
    return this.spot;
  }
  get power() {
    return this.k;
  }
  draw(l: Glow, eye: V3) {
    if (this.k < 0.02 || !this.o.visible) return;
    const p = this.o.localToWorld(V(0, 0, 0.14)),
      u = V().subVectors(this.spot, p),
      far = u.length(),
      flat = Math.hypot(u.x, u.z);
    l.cone(p, Math.atan2(u.x, u.z), Math.atan2(-u.y, flat), far + 0.4, 0.13, TONES.beam, 0.3 * this.k);
    l.lamp(p, 0.16, TONES.beam, 1.6 * this.k);
    /* the bright patch, a little before what it falls on */ const q = this.spot.clone().addScaledVector(V().subVectors(eye, this.spot).normalize(), 0.2);
    l.lamp(q, 0.42, TONES.beam, 0.34 * this.k);
  }
}
