import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Meals } from '../../../../actors/meals';
import type { Vehicle } from '../../../../core/types';
import type { Run } from '../../../run';
import { mats, mesh, once, std } from '../../../life/things';
import { Glow, type Tone } from '../../glow';
import { Gear } from '../../pieces/van_look';
import { barrier, generator, rack, sandbags } from '../../props';
import { DEEP, GATE, HOLE, inYard, STANDS, WIDE } from './place';
import { block, carAt, later, put, yard } from './stage';
/** Tonight's yard: sheet iron round an open piece of ground, a bar across its gate, one sheet loose at the back, and inside it the van that flies the drone. All of it is invented and goes when she leaves. */
const SHEET = 2.4,
  HIGH = 2.1,
  WARM: Tone = [1.05, 0.78, 0.44],
  iron = once(() => std(0xffffff, 0.62, { metalness: 0.35, vertexColors: true, side: THREE.DoubleSide })),
  /** grey, grey, blue paint that has gone pale, rust */ SKIN = [0x8d9092, 0x7d8082, 0x5f7480, 0x86624a].map((c) => new THREE.Color(c));
/** One corrugated sheet, its middle at the foot of it. */
function sheet(w: number, i: number) {
  const n = Math.max(4, Math.round(w / 0.04)),
    g = new THREE.PlaneGeometry(w, HIGH, n, 1).translate(0, HIGH / 2, 0),
    p = g.attributes.position,
    c = new Float32Array(p.count * 3),
    t = SKIN[(i * 7 + 3) % 11 % 4];
  for (let k = 0; k < p.count; k++) {
    p.setZ(k, 0.018 * Math.sin((p.getX(k) / 0.16) * Math.PI * 2));
    const d = p.getY(k) < 0.1 ? 0.55 : 0.9 + 0.1 * Math.sin(i * 3.1);
    c.set([t.r * d, t.g * d, t.b * d], k * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}
function fence(m: Run) {
  const y = yard(m),
    g = m.g,
    out: THREE.BufferGeometry[] = [],
    post: THREE.BufferGeometry[] = [];
  let i = 0;
  const side = (a: [number, number], b: [number, number]) => {
    const p = inYard(y, ...a),
      q = inYard(y, ...b),
      l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = Math.max(1, Math.round(l / SHEET)),
      yaw = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
    for (let k = 0; k <= n; k++) {
      const x = p[0] + ((q[0] - p[0]) * k) / n,
        z = p[1] + ((q[1] - p[1]) * k) / n;
      post.push(new THREE.CylinderGeometry(0.035, 0.035, HIGH + 0.3, 7).translate(x, g.world.floorAt(x, z) + HIGH / 2, z));
      if (k === n) break;
      const u = (k + 0.5) / n,
        cx = p[0] + (q[0] - p[0]) * u,
        cz = p[1] + (q[1] - p[1]) * u,
        h = g.world.floorAt(cx, cz);
      out.push(
        sheet(l / n + 0.06, i++)
          .rotateY(yaw)
          .translate(cx, h - 0.06, cz),
      );
      block(m, cx, h + HIGH / 2, cz, l / n / 2, HIGH / 2, 0.05, yaw, 'metal');
    }
  };
  side([DEEP, WIDE], [DEEP, GATE.w / 2]);
  side([DEEP, -GATE.w / 2], [DEEP, -WIDE]);
  side([DEEP, -WIDE], [-DEEP, -WIDE]);
  side([-DEEP, WIDE], [DEEP, WIDE]);
  side([-DEEP, -WIDE], [-DEEP, HOLE.l - HOLE.w / 2]);
  side([-DEEP, HOLE.l + HOLE.w / 2], [-DEEP, WIDE]);
  /* the loose one leans beside its gap */ const [x, z] = inYard(y, -DEEP - 0.45, HOLE.l - 1.9);
  out.push(
    sheet(SHEET, 5)
      .rotateX(-0.17)
      .rotateZ(0.09)
      .rotateY(y.yaw)
      .translate(x, g.world.floorAt(x, z), z),
  );
  const all = mergeGeometries(out)!,
    o = new THREE.Mesh(all, iron()),
    f = new THREE.Mesh(mergeGeometries(post)!, mats().iron);
  for (const q of [o, f]) {
    q.castShadow = q.receiveShadow = true;
    g.scene.add(q);
    g.engine.adopt(q);
    later(m, () => {
      q.removeFromParent();
      q.geometry.dispose();
    });
  }
}
/** The bowl that talks to the drone, on a tripod, looking up to the sky. */
function dish() {
  const o = new THREE.Group(),
    M = mats(),
    bowl = new THREE.LatheGeometry(
      Array.from({ length: 9 }, (_, i) => new THREE.Vector2((i / 8) * 0.72, (i / 8) ** 2 * 0.2)),
      28,
    ),
    head = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const l = new THREE.CylinderGeometry(0.022, 0.022, 1.35, 8)
      .translate(0, -0.66, 0)
      .rotateX(0.38)
      .rotateY((i * Math.PI * 2) / 3);
    mesh(l, M.dark, 0, 1.28, 0, o);
  }
  head.position.y = 1.36;
  head.rotation.x = 0.85;
  mesh(bowl, std(0xc9ccc6, 0.5, { side: THREE.DoubleSide }), 0, 0, 0, head);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6).translate(0, 0.25, 0), M.dark, 0, 0, 0, head);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12).translate(0, 0.5, 0), M.dark, 0, 0, 0, head);
  o.add(head);
  return o;
}
function mast() {
  const o = new THREE.Group(),
    M = mats();
  mesh(new THREE.CylinderGeometry(0.045, 0.06, 7.5, 10).translate(0, 3.75, 0), M.steel, 0, 0, 0, o);
  for (const h of [5.2, 6.1, 7]) mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5 - (h - 5) * 0.35, 6).rotateZ(Math.PI / 2), M.dark, 0, h, 0, o);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3,
      b = new THREE.Vector3(Math.sin(a) * 2.2, 0, Math.cos(a) * 2.2),
      t = new THREE.Vector3(0, 5, 0),
      w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, b.distanceTo(t), 4), M.dark);
    w.position.copy(b).add(t).multiplyScalar(0.5);
    w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t.sub(b).normalize());
    o.add(w);
  }
  return o;
}
function lampPost() {
  const o = new THREE.Group(),
    M = mats();
  mesh(new THREE.CylinderGeometry(0.03, 0.04, 3, 8).translate(0, 1.5, 0), M.iron, 0, 0, 0, o);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6).rotateX(Math.PI / 2).translate(0, 2.95, 0.35), M.iron, 0, 0, 0, o);
  const b = mesh(new THREE.SphereGeometry(0.075, 12, 10).translate(0, 2.84, 0.72), std(0x3a2a14, 0.6, { emissive: 0xffc178, emissiveIntensity: 9 }), 0, 0, 0, o);
  b.castShadow = false;
  return o;
}
export interface Base {
  van: Vehicle;
  /** the bar across the gate: gone with a bang */ burst(): void;
  broken: boolean;
  /** where one stands to open the van from behind */ door: { x: number; y: number; z: number };
  cloth: THREE.Vector3;
}
/** Mat, cloth and dishes on the ground, as people in this city spread them. */
function meal(m: Run, x: number, z: number, yaw: number) {
  const kit = (m.g.npcs as unknown as { ambient: { folk: { meals: Meals } } }).ambient.folk.meals.kit() as THREE.Mesh[],
    o = new THREE.Group();
  kit[1].scale.set(2.7, 0.6, 2.7);
  kit[0].scale.set(1.25, 0.6, 1.25);
  kit[0].position.y = 0.014;
  kit[2].position.y = 0.022;
  o.add(...kit);
  return put(m, o, x, z, yaw, 0.02);
}
export function build(m: Run): Base {
  const g = m.g,
    y = yard(m),
    at = (s: readonly [number, number, number]) => [...inYard(y, s[0], s[1]), y.yaw + s[2]] as [number, number, number];
  fence(m);
  const [vx, vz, vy] = at(STANDS.van),
    van = carAt(m, 'van', 'van', { x: vx, z: vz, yaw: vy }, { look: 'hiace', color: 0x4b5348, locked: true, health: 9000 }),
    gear = new Gear();
  gear.burn('red');
  put(m, gear.o, vx, vz, vy, 1.98);
  put(m, dish(), ...at(STANDS.dish));
  put(m, mast(), ...at(STANDS.mast));
  const power = at(STANDS.power),
    e = put(m, generator(), ...power);
  block(m, power[0], e.position.y + 0.35, power[1], 0.45, 0.35, 0.3, power[2], 'metal');
  const hum = g.audio.loop('generator', { pos: e.position, vol: 0.5, ref: 5 });
  later(m, () => hum.stop(0.3));
  const r = at(STANDS.rack),
    q = put(m, rack(), ...r);
  block(m, r[0], q.position.y + 0.21, r[1], 0.65, 0.21, 0.25, r[2], 'wood');
  for (const b of STANDS.bags) {
    const s = at(b),
      w = put(m, sandbags(6), ...s, -0.03);
    block(m, s[0], w.position.y + 0.44, s[1], 1.5, 0.46, 0.2, s[2], 'earth');
  }
  const c = at(STANDS.cloth),
    cloth = meal(m, ...c).position,
    l = at(STANDS.lamp),
    turn = Math.atan2(cloth.x - l[0], cloth.z - l[1]),
    post = put(m, lampPost(), l[0], l[1], turn),
    glow = new Glow(g),
    bulb = new THREE.Vector3(l[0] + Math.sin(turn) * 0.72, post.position.y + 2.84, l[1] + Math.cos(turn) * 0.72),
    up = new THREE.Vector3(0, 1, 0),
    pool = bulb.clone().setY(post.position.y + 0.05);
  g.scene.add(glow.mesh);
  later(m, () => {
    glow.mesh.removeFromParent();
    glow.mesh.geometry.dispose();
  });
  /* the bar: drum on the left of the gate, pole across it */ const [bx, bz] = inYard(y, DEEP, GATE.w / 2 - 0.35),
    bar = put(m, barrier(GATE.w - 0.6), bx, bz, y.yaw + Math.PI),
    [gx, gz] = inYard(y, DEEP, 0),
    gate = block(m, gx, bar.position.y + 0.8, gz, GATE.w / 2, 0.5, 0.08, y.yaw, 'metal');
  const B: Base = {
    van,
    broken: false,
    door: (([x, z]) => ({ x, y: g.world.floorAt(x, z) + 0.9, z }))(inYard(y, STANDS.van[0] - Math.cos(STANDS.van[2]) * 3.1, STANDS.van[1] - Math.sin(STANDS.van[2]) * 3.1)),
    cloth,
    burst() {
      if (B.broken) return;
      B.broken = true;
      gate();
      g.audio.play('crash_heavy', { pos: new THREE.Vector3(gx, bar.position.y + 1, gz) });
      t = 0;
    },
  };
  let t = -1;
  m.each((dt) => {
    glow.begin();
    glow.lamp(bulb, 0.9, WARM, 0.8);
    glow.spot(pool, up, 7, WARM, 0.34);
    glow.end();
    if (t < 0 || t > 1.2) return;
    /* it flies inwards, turns over and lies there */ t += dt;
    const k = Math.min(1, t / 0.9);
    bar.position.x = bx - Math.sin(y.yaw) * 7 * k;
    bar.position.z = bz - Math.cos(y.yaw) * 7 * k;
    bar.position.y = g.world.floorAt(bar.position.x, bar.position.z) + Math.sin(k * Math.PI) * 1.3 + k * 0.25;
    bar.rotation.set(k * 1.5, y.yaw + Math.PI + k * 1.9, k * 0.4);
  }, true);
  return B;
}
/** Made ready before the mission begins. */
export const samples = () => [sandbags(6), rack(), generator(), barrier(GATE.w - 0.6), dish(), mast(), lampPost(), new Gear().o];
