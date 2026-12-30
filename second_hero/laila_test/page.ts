// Laila as the game draws and moves her, to look at. Only a test, never part of the game.
import * as THREE from 'three';
import { cam, g, lit, r, scene, sun, toSun } from '../../tools/qa/morning';
import { character, Rig } from '../../src/actors/rig';
import { Hang } from '../../src/actors/hang';
const who = new URLSearchParams(location.search).get('who') ?? 'laila', { def, lib } = await character(g, who), rig = new Rig(def, lib), size = who === 'laila' ? 0.97 : 1;
lit(rig.root); rig.root.scale.setScalar(size); scene.add(rig.root); const wind = { x: 0, y: 0 }; Hang.air = wind; type Inside = { mp: Float32Array; mq: Float32Array }; const now = rig as unknown as Inside;
const names = def.bones.map((b) => b.name), braid = names.map((n, i) => (n.startsWith('braid_') ? i : -1)).filter((i) => i >= 0), S = new THREE.Vector3(); { const p = new THREE.Vector3(), q = new THREE.Quaternion(); def.base.decompose(p, q, S); }
/** All points of her clothes near the braid as they stand now: how far the middle line of the braid is over them, metres; below 0 it is inside. */
const v = new THREE.Vector3(), w = new THREE.Vector3(), nn = new THREE.Vector3(), A = new THREE.Matrix4(), X = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = /Head|Neck|Spine[12]|Clavicle|UpperArm|Forearm/;
const parts = def.meshes.filter((m) => /_(cloth|gear)$/.test(([m.mat].flat()[0] as THREE.Material).name)).map((m) => { const J = m.geo.attributes.skinIndex, keep: number[] = []; for (let i = 0; i < J.count; i++) if (UP.test(names[m.joints[J.getX(i)]])) keep.push(i); return { m, keep }; });
function depth() {
  const { mp, mq } = now, C: THREE.Vector3[] = []; for (let k = 1; k < braid.length; k++) for (const f of [0.5, 1]) C.push(new THREE.Vector3().fromArray(mp, braid[k - 1] * 3).lerp(v.fromArray(mp, braid[k] * 3), f)); const best = C.map(() => [0.07, 9]);
  for (const { m, keep } of parts) { const M = m.joints.map((i, k) => new THREE.Matrix4().compose(v.fromArray(mp, i * 3), q.fromArray(mq, i * 4), S).multiply(m.inv[k])), G = m.geo.attributes, J = G.skinIndex, W = G.skinWeight;
    for (const i of keep) { X.elements.fill(0); for (let c = 0; c < 4; c++) { const a = W.getComponent(i, c); if (a) { A.copy(M[J.getComponent(i, c)]); for (let e = 0; e < 16; e++) X.elements[e] += A.elements[e] * a; } } w.fromBufferAttribute(G.position, i).applyMatrix4(X); let on = false;
      C.forEach((p, k) => { const l = p.distanceTo(w); if (l >= best[k][0]) return; if (!on) { nn.fromBufferAttribute(G.normal, i).transformDirection(X); on = true; } best[k][0] = l; best[k][1] = v.subVectors(p, w).dot(nn); }); } }
  return best.map((b) => b[1]);
}
const aims = () => { const a = (rig as unknown as { braid: { t: Float64Array } }).braid?.t ?? []; return braid.map((_, k) => [...a.slice(k * 3, k * 3 + 3)]); };
const line = () => braid.map((i) => [...now.mp.slice(i * 3, i * 3 + 3)]); let t = 0;
Object.assign(window, {
  __rig: rig, __def: def,
  __go(sec: number, o: { v?: number; turn?: number; crouch?: number; wind?: number; clip?: string; shut?: number; every?: number; fps?: number }) {
    const dt = 1 / (o.fps ?? 60), out: { t: number; p: number[][]; q: number[][]; d?: number[] }[] = []; wind.y = -(o.wind ?? 0); if (o.clip) rig.play(o.clip as never);
    for (let i = 0; i < sec / dt; i++) { rig.speed += Math.max(-8 * dt, Math.min(6 * dt, (o.v ?? 0) - rig.speed)); rig.crouch += Math.max(-3 * dt, Math.min(3 * dt, (o.crouch ?? 0) - rig.crouch)); const yaw = (rig.heading ?? 0) + (o.turn ?? 0) * dt; rig.heading = yaw; rig.root.rotation.y = yaw; rig.root.position.x += Math.sin(yaw) * rig.speed * dt; rig.root.position.z += Math.cos(yaw) * rig.speed * dt; { const e = rig as unknown as { bt: number; bk: number }; e.bk = 9; e.bt = o.shut ? o.shut * 0.07 - dt : 9; } rig.update(dt); t += dt; out.push({ t, p: line(), q: aims(), ...(o.every && i % o.every === 0 ? { d: depth() } : {}) }); }
    return out;
  },
  __pic(a: number, dist: number, up: number, mid: number, wide = 700, high = 700, fov = 0) { const p = rig.root.position, y = rig.heading ?? 0; rig.root.updateMatrixWorld(true); r.setSize(wide, high, false); if (fov) cam.fov = fov; cam.aspect = wide / high; cam.position.set(p.x + Math.sin(a + y) * dist, up, p.z + Math.cos(a + y) * dist); cam.lookAt(p.x, mid, p.z); cam.updateProjectionMatrix(); sun.position.set(p.x + Math.sin(y + 0.7) * 6.4, 7, p.z + Math.cos(y + 0.7) * 6.4); sun.target.position.copy(p); toSun.value.subVectors(sun.position, p).normalize(); scene.updateMatrixWorld(true); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', 0.92); },
});
rig.heading = 0; for (let i = 0; i < 60; i++) rig.update(1 / 60);
await r.compileAsync(scene, cam); document.title = 'ready';
