import * as THREE from 'three';
import type { Rig } from '../../../../actors/rig';
import type { V3 } from '../../../../core/types';
import type { Hands } from '../../../life/hands';
import { canvasTex, once } from '../../../life/things';
import type { Run } from '../../../run';
import type { Gorgak } from '../../../team/wolf';
import { V } from '../../noise';
import type { Offer } from './offer';
/** Gorgak's hurt leg: the wound, the shepherd's cloth that Arman winds round it, and the winding. */
const { sin, cos, min, max, PI } = Math,
  clamp = (x: number, a = 0, b = 1) => max(a, min(b, x)),
  ease = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
const TURNS = 4.25,
  STEPS = 120,
  ACROSS = 5,
  /** metres: the cloth, how thick the leg is with its hair */ WIDE = 0.042,
  THICK = 0.041,
  /** along the leg, elbow 0 to wrist 1: here it begins and ends */ FROM = 0.88,
  TO = 0.42,
  TAIL = 12;
/** An old cloth from a bread basket: undyed, a red and a dark stripe near its edge. */
const weave = once(() =>
  canvasTex(64, 256, (x) => {
    x.fillStyle = '#cdbf9f';
    x.fillRect(0, 0, 64, 256);
    x.fillStyle = '#8c3b2e';
    x.fillRect(10, 0, 7, 256);
    x.fillStyle = '#3b4a5c';
    x.fillRect(20, 0, 3, 256);
    for (let i = 0; i < 256; i += 2)
      for (let k = i % 4 ? 0 : 2; k < 64; k += 4) ((x.fillStyle = `rgba(60,44,24,${0.1 + 0.12 * Math.abs(sin(i * 3.7 + k))})`), x.fillRect(k, i, 2, 2));
  }),
);
export const cloth = once(() => new THREE.MeshStandardMaterial({ map: weave(), roughness: 1, side: THREE.DoubleSide }));
const blood = once(
  () =>
    new THREE.MeshStandardMaterial({
      map: canvasTex(128, 128, (x) => {
        x.clearRect(0, 0, 128, 128);
        for (let i = 0; i < 60; i++) {
          const a = i * 2.4,
            r = 46 * Math.sqrt(i / 60) * (0.7 + 0.3 * sin(i * 5)),
            q = 5 + 9 * (1 - i / 60);
          x.fillStyle = `rgba(${74 + (i % 5) * 7},10,8,.5)`;
          x.beginPath();
          x.ellipse(64 + cos(a) * r, 64 + sin(a) * r * 0.8, q, q * 0.5, a, 0, 7);
          x.fill();
        }
      }),
      transparent: true,
      depthWrite: false,
      roughness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
);
const a = V(0, 0, 0),
  b = V(0, 0, 0),
  c = V(0, 0, 0),
  M = new THREE.Matrix4();
/** What is on his left fore leg. It goes with the leg, whatever he does; `wound` 0..1 of the cloth lies round it. */
export class Band {
  readonly on = new THREE.Group();
  readonly loose: THREE.Mesh;
  private turns: THREE.Mesh;
  private hurt: THREE.Mesh;
  private long = 0.26;
  constructor(
    private m: Run,
    private D: Gorgak,
    k = 0,
  ) {
    const g = m.g,
      P: number[] = [],
      U: number[] = [],
      I: number[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const s = i / STEPS,
        w = s * TURNS * PI * 2,
        end = ease(min(s, 1 - s) * 22);
      for (let j = 0; j < ACROSS; j++) {
        const q = j / (ACROSS - 1) - 0.5,
          fold = 0.5 * sin(q * 15 + sin(w * 1.3) * 1.6) + 0.5 * sin(q * 8 - w * 0.8),
          at = FROM + (TO - FROM) * s,
          /* the leg is thinner towards the paw */ t = THICK * (1.12 - 0.22 * at) + 0.002 * s * TURNS + 0.0014 * fold - 0.003 * (q * 2) ** 4;
        P.push(at * this.long + q * WIDE * (0.45 + 0.55 * end) + 0.003 * sin(w * 1.1), cos(w) * t, sin(w) * t);
        U.push(q + 0.5, s * TURNS * 1.4);
        if (i && j) {
          const n = i * ACROSS + j;
          I.push(n - ACROSS - 1, n - ACROSS, n - 1, n - 1, n - ACROSS, n);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    geo.setIndex(I);
    geo.computeVertexNormals();
    this.turns = new THREE.Mesh(geo, cloth());
    const tail = new THREE.BufferGeometry(),
      J: number[] = [];
    tail.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((TAIL + 1) * 6), 3));
    tail.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        Array.from({ length: (TAIL + 1) * 4 }, (_, i) => (i % 2 ? (i >> 2) / 6 : (i >> 1) % 2)),
        2,
      ),
    );
    for (let i = 1; i <= TAIL; i++) J.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    tail.setIndex(J);
    this.loose = new THREE.Mesh(tail, cloth());
    this.loose.visible = false;
    const patch = new THREE.CylinderGeometry(THICK * 1.02, THICK * 1.04, 0.11, 12, 1, true, -1, 2.6).rotateZ(-PI / 2);
    this.hurt = new THREE.Mesh(patch, blood().clone());
    this.hurt.position.x = this.long * 0.64;
    this.on.add(this.turns, this.hurt);
    for (const o of [this.turns, this.hurt, this.loose]) {
      o.castShadow = o !== this.hurt;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
    g.scene.add(this.on, this.loose);
    g.engine.adopt(this.on);
    g.engine.adopt(this.loose);
    this.wound(k);
    g.engine.before.push(this.frame);
    m.after(() => this.off());
  }
  /** 1: fresh, 0: washed off */
  set red(k: number) {
    (this.hurt.material as THREE.MeshStandardMaterial).opacity = k;
  }
  wound(k: number) {
    this.turns.geometry.setDrawRange(0, Math.round(clamp(k) * STEPS) * (ACROSS - 1) * 6);
    this.hurt.visible = k < 0.55;
  }
  /** Goes with the bones of the leg. */
  private frame = () => {
    const B = this.D.body,
      { on } = this;
    on.visible = !this.D.gone && B.root.visible;
    B.joint('FL_fore', a);
    B.joint('FL_past', b).sub(a).normalize();
    c.set(cos(B.yaw), 0.35, -sin(B.yaw));
    c.addScaledVector(b, -c.dot(b)).normalize();
    M.makeBasis(b, c, on.position.crossVectors(b, c));
    on.quaternion.setFromRotationMatrix(M);
    on.position.copy(a);
  };
  /** A place on the leg in the world: 0 elbow .. 1 wrist, and so far off it at an angle. */
  spot(at: number, turn: number, off: number, out: V3) {
    this.frame();
    return out
      .set(at * this.long, cos(turn) * off, sin(turn) * off)
      .applyQuaternion(this.on.quaternion)
      .add(this.on.position);
  }
  /** The loose end, from the last turn to the hand and hanging out of it. */
  hang(k: number, hand: V3, floor: number, t: number) {
    const P = this.loose.geometry.getAttribute('position') as THREE.BufferAttribute,
      end = this.spot(FROM + (TO - FROM) * clamp(k), clamp(k) * TURNS * PI * 2, THICK * 1.05, V(0, 0, 0)),
      along = V(1, 0, 0).applyQuaternion(this.on.quaternion),
      half = TAIL / 2,
      free = 0.42 * (1 - 0.8 * clamp(k));
    for (let i = 0; i <= TAIL; i++) {
      const s = i / half;
      if (s <= 1) a.lerpVectors(end, hand, s).setY(end.y + (hand.y - end.y) * s - 0.02 * sin(PI * s));
      else {
        const q = (s - 1) * free;
        a.copy(hand).add(b.set(0.04 * sin(t * 2 + s * 2) * (s - 1), -q, 0.03 * (s - 1)));
        if (a.y < floor + 0.012) a.addScaledVector(along, floor - a.y).setY(floor + 0.012 + 0.004 * sin(i * 2));
      }
      b.copy(along).multiplyScalar(WIDE * 0.5 * (0.35 + 0.65 * min(1, Math.abs(s - 1) * 1.6)));
      P.setXYZ(i * 2, a.x - b.x, a.y - b.y, a.z - b.z);
      P.setXYZ(i * 2 + 1, a.x + b.x, a.y + b.y, a.z + b.z);
    }
    P.needsUpdate = true;
    this.loose.geometry.computeVertexNormals();
  }
  off() {
    const E = this.m.g.engine;
    E.before = E.before.filter((f) => f !== this.frame);
    this.on.removeFromParent();
    this.loose.removeFromParent();
    this.turns.geometry.dispose();
    this.loose.geometry.dispose();
  }
}
/** seconds to clean it and to wind the cloth round it, while he holds the key */ const CLEAN = 2.4,
  WIND = 4.6,
  KEY = 'KeyH',
  /** so many mouse steps in a tenth of a second are a jerk */ JERK = 190,
  ROUND = 0.085;
const CSS = `.b-leg{position:absolute;left:50%;bottom:21%;width:11rem;height:.3rem;margin-left:-5.5rem;background:rgba(20,16,12,.6);transition:opacity .3s}.b-leg::before{content:'';position:absolute;inset:0;background:#d8a24a;transform:scaleX(var(--k));transform-origin:left}`;
export interface Tended {
  on?(k: 'clean' | 'wind' | 'jerk'): void;
}
/** He holds the key and tends the leg: clean, then the cloth. Resolves when it is tied. */
export async function tend(m: Run, D: Gorgak, O: Offer, band: Band, o: Tended = {}) {
  const g = m.g,
    B = D.body,
    bar = document.createElement('div'),
    css = document.createElement('style'),
    home = { x: B.position.x, z: B.position.z },
    l = V(0, 0, 0),
    r = V(0, 0, 0),
    q = V(0, 0, 0),
    hand = V(0, 0, 0);
  let t = 0,
    done = 0,
    busy = 0,
    pain = 0,
    jerked = false,
    fast = 0,
    said = '',
    /** s until one hears the cloth go round again */ rolls = 1e9;
  css.textContent = CSS;
  bar.className = 'b-leg';
  document.head.append(css);
  document.getElementById('ui')!.append(bar);
  const off = () => {
    bar.remove();
    css.remove();
  };
  m.after(off, true);
  const tell = (k: 'clean' | 'wind') => {
      if (said === k) return;
      said = k;
      o.on?.(k);
      if (k === 'clean') g.audio.play('cloth', { pos: B.position, vol: 0.7 });
      else {
        g.audio.play('cloth_tear', { pos: B.position, vol: 0.9 });
        rolls = 0.9;
      }
    },
    local = (v: V3, rig: Rig) => rig.root.worldToLocal(v);
  O.work = (H: Hands, rig: Rig, dt: number) => {
    const clean = clamp(done / CLEAN),
      k = clamp((done - CLEAN) / WIND),
      at = clean < 1 ? 0.64 : FROM + (TO - FROM) * k,
      near = ease(busy),
      turn = clean < 1 ? 0.5 + 0.5 * sin(done * 5.2) : 0.6 + k * TURNS * PI * 2 * 0.72;
    void dt;
    /* the left hand holds the paw, the right one wipes, then goes round and round */ band.spot(1.08, 0.4, 0.045, l);
    band.spot(at + (clean < 1 ? 0.1 * sin(done * 7) : 0), turn, clean < 1 ? 0.055 : ROUND, r);
    const floor = g.world.floorAt(r.x, r.z, r.y + 0.5) + 0.035;
    r.y = max(r.y, floor);
    /* waiting, both rest over it */ l.y += 0.1 * (1 - near);
    r.y += 0.13 * (1 - near) + 0.25 * pain;
    l.y += 0.2 * pain;
    H.body(0, local(l, rig), { f: V(-0.45, -0.35, 0.8), n: V(-0.35, -0.9, 0), grip: 0.45 * near, quick: 9 });
    H.body(1, local(r, rig), { f: V(0.55, -0.45, 0.7), n: V(0.45, -0.85, 0.1), grip: clean < 1 ? 0.3 : 0.7, quick: clean < 1 ? 12 : 16 });
    return 0.72 + 0.08 * near;
  };
  await m.until((dt) => {
    t += dt;
    const I = g.input,
      dx = Math.hypot(I.mouse.dx, I.mouse.dy),
      holds = I.down(KEY) && pain <= 0;
    fast += dx - fast * (1 - Math.exp(-dt / 0.1));
    if (holds && !jerked && done > 0.8 && fast > JERK) {
      jerked = true;
      pain = 1;
      done = max(done < CLEAN ? 0.3 : CLEAN, done - 1.2);
      D.act('yelp');
      o.on?.('jerk');
    }
    pain = max(0, pain - dt / 1.5);
    busy = clamp(busy + (holds ? dt : -dt) / 0.5);
    if (holds && busy >= 1) {
      done += dt;
      if ((rolls -= dt) < 0) {
        rolls = 2.4;
        g.audio.play('bandage', { pos: B.position });
      }
    }
    /* he draws the leg back, and gives it again */ const back = 0.16 * sin(PI * ease(pain));
    B.position.x = home.x - sin(B.yaw) * back;
    B.position.z = home.z - cos(B.yaw) * back;
    const k = clamp((done - CLEAN) / WIND);
    if (busy >= 1) tell(done < CLEAN ? 'clean' : 'wind');
    band.red = 0.95 - 0.7 * clamp(done / CLEAN);
    band.wound(k);
    /* first he wipes with the cloth, then he winds it */ O.wrapIn = done > CLEAN ? null : busy > 0.4 || done > 0 ? 1 : 0;
    band.loose.visible = done > CLEAN && k < 1;
    const rig = O.rig;
    if (band.loose.visible && rig) band.hang(k, rig.root.localToWorld(rig.palm(1, hand)), g.world.floorAt(hand.x, hand.z), t);
    B.meek += (0.35 * busy + 0.6 * pain - B.meek) * (1 - Math.exp(-6 * dt));
    D.look(B.joint('FL_past', q).setY(q.y + 0.25 * (1 - ease(busy))), 0.3);
    bar.style.setProperty('--k', String(clamp(done / (CLEAN + WIND))));
    bar.style.opacity = holds || done > 0 ? '1' : '0';
    return done >= CLEAN + WIND;
  });
  g.audio.play('cloth', { pos: B.position, vol: 1 });
  off();
}
/** With the cloth round his leg already, for whoever begins later. */
export const bound = (m: Run, D: Gorgak) => {
  const b = (m.data.band ??= new Band(m, D)) as Band;
  b.wound(1);
  return b;
};
