// Arman's body and moves with Laila's head and braid on it, to test the movement of the braid. Only a test, never part of the game.
import * as THREE from 'three';
import { cam, g, lit, r, scene, sun, toSun } from '../../tools/qa/morning';
import { character, Rig } from '../../src/actors/rig';
import { Hang } from '../../src/actors/hang';
const portrait: THREE.Vector3[] = []; const at = '/@fs/tmp/w/pageh/l/', nodes = ((await (await fetch('./nodes.json')).json()) as number[][]).map((p) => new THREE.Vector3(...(p as [number, number, number])));
const list = await (await fetch(at + 'head_plait.json')).json(), raw = await (await fetch(at + 'head_plait.bin')).arrayBuffer();
const { def, lib } = await character(g, 'jan'), M = Math.max(...def.meshes.map((m) => m.joints.length)); void M;
const bones = [...def.bones], S = new THREE.Vector3(), P0 = new THREE.Vector3(), Q0 = new THREE.Quaternion(); def.base.decompose(P0, Q0, S);
const bind = (i: number): [THREE.Vector3, THREE.Quaternion] => { if (i < 0) return [P0.clone(), Q0.clone()]; const [p, q] = bind(bones[i].parent); return [bones[i].pos.clone().multiplyScalar(S.y).applyQuaternion(q).add(p), q.multiply(bones[i].quat)]; };
const no = (n: string) => bones.findIndex((b) => b.name === 'Bip01_' + n), head = no('Head'), neck = no('Neck'), chest = no('Spine2'), [hp, hq] = bind(head), first = bones.findIndex((b) => b.name.startsWith('cloth_'));
nodes.forEach((p) => portrait.push(p.clone()));
/* the way of the braid is laid on the clothes in the bind pose: her neck is bare in the portrait, his jacket is not */
{ const cloth: [THREE.Vector3, THREE.Vector3][] = [], q = new THREE.Vector3(), HALF = 0.021; for (const m of def.meshes) { if (/_(head|hair)$/.test(([m.mat].flat()[0] as THREE.Material).name)) continue; const X = new THREE.Matrix4().compose(...bind(m.joints[0]), S).multiply(m.inv[0]), a = m.geo.attributes.position, n = m.geo.attributes.normal; for (let i = 0; i < a.count; i++) { q.fromBufferAttribute(a, i).applyMatrix4(X); if (q.y > 1.2 && q.y < 1.62 && Math.abs(q.x) < 0.22) cloth.push([q.clone(), new THREE.Vector3().fromBufferAttribute(n, i).transformDirection(X)]); } }
  const over = (p: THREE.Vector3) => { let l = 9, b = cloth[0]; for (const c of cloth) { const d = c[0].distanceToSquared(p); if (d < l) { l = d; b = c; } } return { d: q.subVectors(p, b[0]).dot(b[1]), n: b[1] }; };
  const goal = nodes.map((p) => p.clone()), LONG = 0.35, N = nodes.length;
  for (let k = 0; k < N; k++) goal[k].z += 0.075 * Math.max(0, k - 3) / (N - 4);
  for (let e = 0; e < 400; e++) { nodes.forEach((p, k) => { if (!k) return; p.lerp(goal[k], 0.01); if (k < N - 1) p.lerp(q.addVectors(nodes[k - 1], nodes[k + 1]).multiplyScalar(0.5), 0.2); }); for (let k = 1; k < N; k++) { q.subVectors(nodes[k], nodes[k - 1]); nodes[k].copy(nodes[k - 1]).addScaledVector(q, LONG / (N - 1) / q.length()); } nodes.forEach((p, k) => { if (!k) return; const o = over(p), need = HALF - (k === 1 ? 0.004 : 0); if (o.d < need) p.addScaledVector(o.n, Math.min(0.01, need - o.d)); }); }
  Object.assign(window, { __rest: nodes.map((p) => [...p.toArray().map((v) => +v.toFixed(3)), +(over(p).d * 1000).toFixed(0)]) }); }
/* braid bones come before those of the cloth would, here simply last: only the first of both counts */ const b0 = bones.length, inv = hq.clone().invert();
nodes.forEach((p, k) => bones.push({ name: `braid_${k}`, parent: head, pos: p.clone().sub(hp).applyQuaternion(inv).divideScalar(S.y), quat: inv.clone() }));
const tex = new THREE.TextureLoader(), map = (f: string) => { const t = tex.load(`${at}tex/${f}`); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; return t; };
const MATS: Record<string, THREE.Material> = { skin: new THREE.MeshStandardMaterial({ map: map('face_col.jpg'), roughness: 0.6 }), mass: new THREE.MeshStandardMaterial({ map: map('mass_col.png'), alphaTest: 0.4, roughness: 0.6, side: 2, color: 0xaaaaaa }), hair: new THREE.MeshStandardMaterial({ color: 0x0b0908, roughness: 0.6, side: 2 }), braid: new THREE.MeshStandardMaterial({ map: map('braid_col.png'), color: 0xffffff, roughness: 0.55, side: 2 }), eye: new THREE.MeshStandardMaterial({ color: 0x443322, roughness: 0.2 }), brow: new THREE.MeshStandardMaterial({ color: 0x0b0908, side: 2 }) };
const joints = [head, neck, chest, ...nodes.map((_, k) => b0 + k)], back = joints.map((i) => { if (i < b0) return new THREE.Matrix4().compose(...bind(i), S).invert(); const k = Math.min(i - b0, nodes.length - 2), a = portrait[k + 1].clone().sub(portrait[k]), b = nodes[k + 1].clone().sub(nodes[k]), turn = new THREE.Quaternion().setFromUnitVectors(b.clone().normalize(), a.clone().normalize()); return new THREE.Matrix4().compose(portrait[i - b0], turn, S).invert(); });
const extra = Object.entries(MATS).filter(([k]) => list[k]).map(([k, mat]) => {
  const get = (n: string, T: Float32ArrayConstructor | Uint32ArrayConstructor, c: number) => new THREE.BufferAttribute(new T(raw, list[k][n][0], list[k][n][1]), c), geo = new THREE.BufferGeometry(), pos = get('position', Float32Array, 3);
  geo.setAttribute('position', pos); geo.setAttribute('normal', get('normal', Float32Array, 3)); geo.setAttribute('uv', get('uv', Float32Array, 2)); geo.setIndex(get('index', Uint32Array, 1));
  const J = new Uint16Array(pos.count * 4), W = new Float32Array(pos.count * 4), p = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i); let u = 0, near = 1;
    for (let s = 0; s < nodes.length - 1; s++) { d.subVectors(portrait[s + 1], portrait[s]); const t = Math.min(1, Math.max(0, q.subVectors(p, portrait[s]).dot(d) / d.lengthSq())), l = q.addScaledVector(d, -t).length(); if (l < near) { near = l; u = s + t; } }
    if (k === 'braid' || (k === 'hair' && near < 0.034 && p.y < 1.56 && u > 0.3)) { const a = Math.max(0, Math.min(nodes.length - 2, u - 0.5)), f = a - Math.floor(a); J.set([3 + Math.floor(a), 3 + Math.ceil(a), 0, 0], i * 4); W.set([1 - f, f, 0, 0], i * 4); }
    else if (k === 'skin') { const n = Math.min(1, Math.max(0, (1.585 - p.y) / 0.06)), c = Math.min(1, Math.max(0, (1.5 - p.y) / 0.06)); J.set([0, 1, 2, 0], i * 4); W.set([1 - n, n * (1 - c), n * c, 0], i * 4); }
    else W[i * 4] = 1;
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); mat.name = 'part_' + { skin: "a", mass: "b", hair: "c", braid: "d", eye: "e", brow: "f" }[k]; return { geo, mat, joints, inv: back };
});
const body = def.meshes.filter((m) => !/_(head|hair)$/.test(([m.mat].flat()[0] as THREE.Material).name)), rig = new Rig({ ...def, bones, meshes: [...body, ...extra], low: [], flat: undefined, chains: undefined, girth: undefined, shade: undefined, face: undefined }, lib);
lit(rig.root); scene.add(rig.root); void first;
type Inside = { mp: Float32Array; mq: Float32Array }; const now = rig as unknown as Inside;
/** The jacket and the bag as they stand now: points and normals in the space of the body, only round the braid. */
const parts = body.map((m) => ({ m, n: m.geo.attributes.position.count })), v = new THREE.Vector3(), w = new THREE.Vector3(), nn = new THREE.Vector3(), A = new THREE.Matrix4(), X = new THREE.Matrix4(), q = new THREE.Quaternion();
const near = parts.map(({ m, n }) => { const J = m.geo.attributes.skinIndex, W = m.geo.attributes.skinWeight, keep: number[] = [], ok = new Set([head, neck, chest, no('Spine1'), no('L_Clavicle'), no('R_Clavicle'), no('L_UpperArm'), no('R_UpperArm'), no('L_Forearm')]); for (let i = 0; i < n; i++) if (ok.has(m.joints[J.getX(i)]) || (W.getY(i) > 0.3 && ok.has(m.joints[J.getY(i)]))) keep.push(i); return keep; });
function depth() {
  const { mp, mq } = now, C: THREE.Vector3[] = []; for (let k = 1; k < nodes.length; k++) for (const f of [0.5, 1]) C.push(new THREE.Vector3().fromArray(mp, (b0 + k - 1) * 3).lerp(v.fromArray(mp, (b0 + k) * 3), f));
  const best = C.map(() => [0.07, 9]);
  parts.forEach(({ m }, j) => { const mats = m.joints.map((i, k) => new THREE.Matrix4().compose(v.fromArray(mp, i * 3), q.fromArray(mq, i * 4), S).multiply(m.inv[k])), g = m.geo, J = g.attributes.skinIndex, W = g.attributes.skinWeight;
    for (const i of near[j]) { X.elements.fill(0); for (let c = 0; c < 4; c++) { const a = W.getComponent(i, c); if (a) { A.copy(mats[J.getComponent(i, c)]); for (let e = 0; e < 16; e++) X.elements[e] += A.elements[e] * a; } }
      w.fromBufferAttribute(g.attributes.position, i).applyMatrix4(X); let normal = false;
      C.forEach((p, k) => { const l = p.distanceTo(w); if (l >= best[k][0]) return; if (!normal) { nn.fromBufferAttribute(g.attributes.normal, i).transformDirection(X); normal = true; } best[k][0] = l; best[k][1] = v.subVectors(p, w).dot(nn); }); } });
  return best.map((b) => b[1]);
}
let t = 0; const wind = { x: 0, y: 0 }; Hang.air = wind;
const line = () => Array.from({ length: nodes.length }, (_, k) => [...now.mp.slice((b0 + k) * 3, (b0 + k) * 3 + 3)]);
Object.assign(window, {
  /** Moves for so many seconds: speed, turning in radians a second, crouch, wind, a clip on top; gives the way of each point and how far the middle line is over the cloth. */
  __go(sec: number, o: { v?: number; turn?: number; crouch?: number; wind?: number; clip?: string; every?: number; fps?: number }) {
    const dt = 1 / (o.fps ?? 60), out: { t: number; p: number[][]; d?: number[] }[] = []; wind.y = -(o.wind ?? 0);
    if (o.clip) rig.play(o.clip as never);
    for (let i = 0; i < sec / dt; i++) { rig.speed += Math.max(-8 * dt, Math.min(6 * dt, (o.v ?? 0) - rig.speed)); rig.crouch += Math.max(-3 * dt, Math.min(3 * dt, (o.crouch ?? 0) - rig.crouch)); const yaw = (rig.heading ?? 0) + (o.turn ?? 0) * dt; rig.heading = yaw; rig.root.rotation.y = yaw; rig.root.position.x += Math.sin(yaw) * rig.speed * dt; rig.root.position.z += Math.cos(yaw) * rig.speed * dt; rig.update(dt); t += dt; out.push({ t, p: line(), ...(o.every && i % o.every === 0 ? { d: depth() } : {}) }); }
    return out;
  },
  __pic(a: number, dist: number, up: number, mid: number, wide = 500, high = 500, x = 0.03) { const p = rig.root.position, y = rig.heading ?? 0; rig.root.updateMatrixWorld(true); r.setSize(wide, high, false); cam.aspect = wide / high; cam.position.set(p.x + Math.sin(a + y) * dist, up, p.z + Math.cos(a + y) * dist); cam.lookAt(p.x + Math.cos(y) * x, mid, p.z - Math.sin(y) * x); cam.updateProjectionMatrix(); sun.position.set(p.x + Math.sin(y + 0.7) * 6.4, 7, p.z + Math.cos(y + 0.7) * 6.4); sun.target.position.copy(p); toSun.value.subVectors(sun.position, p).normalize(); scene.updateMatrixWorld(true); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.9); },
  __time(n: number) { const b = (rig as unknown as { braid: { step(...a: unknown[]): void } }).braid, a = performance.now(); for (let i = 0; i < n; i++) b.step(1 / 60, now.mp, now.mq, rig.root, rig.heading); return (performance.now() - a) / n; },
  __rig: rig,
});
rig.heading = 0; for (let i = 0; i < 60; i++) rig.update(1 / 60);
await r.compileAsync(scene, cam); document.title = 'ready';
