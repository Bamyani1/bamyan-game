import * as THREE from 'three';
import { SHADE } from '../core/shade';
import type { Game } from '../core/types';
import { standinDef, standinClips } from './standin';

/** One clip resampled to 30 fps. q: frames x bones x 4 (local), p: frames x 3 (offset of the hip bone from rest). */
export interface Clip { name: string; dur: number; n: number; loop: boolean; q: Float32Array; p: Float32Array; /** natural ground speed, m/s */ speed: number; /** gait cycles in the clip */ cycles: number; /** cycle phase where the left foot is furthest forward */ phase: number }
export interface BoneDef { name: string; parent: number; pos: THREE.Vector3; quat: THREE.Quaternion }
export interface MeshDef { geo: THREE.BufferGeometry; mat: THREE.Material | THREE.Material[]; joints: number[]; inv: THREE.Matrix4[] }
/** Everything needed to make copies of a character without cloning a scene graph. */
export interface CharDef { bones: BoneDef[]; meshes: MeshDef[]; low: MeshDef[]; /** one body that casts the shadow of all solid parts, full and low */ shade?: [THREE.BufferGeometry | null, THREE.BufferGeometry | null]; base: THREE.Matrix4; height: number }

const FPS = 30;
export const CLIPS = 'idle idle_look walk run sprint jump_start fall land crouch_idle crouch_walk punch_l punch_r kick block hit knockdown getup drive ride sit_ground sit_chair talk_a talk_b wave point carry_idle carry_walk pickup photo cheer scared_run work_dig'.split(' ');
const LOOPS = new Set('idle idle_look walk run sprint fall crouch_idle crouch_walk block drive ride sit_ground sit_chair talk_a talk_b carry_idle carry_walk photo scared_run work_dig'.split(' '));
const NEAREST: Record<string, string> = { idle_look: 'idle', sprint: 'run', run: 'walk', scared_run: 'sprint', crouch_walk: 'walk', crouch_idle: 'idle', carry_walk: 'walk', carry_idle: 'idle', punch_r: 'punch_l', kick: 'punch_r', ride: 'drive', drive: 'sit_chair', sit_chair: 'sit_ground', talk_b: 'talk_a', talk_a: 'idle', point: 'wave', wave: 'talk_a', cheer: 'wave', pickup: 'land', work_dig: 'pickup', getup: 'land', knockdown: 'hit', hit: 'land', land: 'idle', fall: 'jump_start', jump_start: 'idle', block: 'idle', photo: 'idle' };
const GAIT: Record<string, number> = { walk: 1.45, run: 3.4, sprint: 5.6, crouch_walk: 1.1, carry_walk: 1.2, scared_run: 4.6 };

/** Clips baked for one skeleton layout. */
export class Library {
  idx = new Map<string, number>(); clips = new Map<string, Clip>(); upper: Float32Array; private said = new Set<string>();
  constructor(public names: string[], public hip: number) {
    names.forEach((n, i) => this.idx.set(n, i));
    this.upper = Float32Array.from(names, (n) => /Clavicle|Arm|Forearm|Hand|Finger/.test(n) ? 1 : /Neck|Head/.test(n) ? 0.7 : /Spine2/.test(n) ? 0.85 : /Spine1/.test(n) ? 0.55 : 0);
  }
  get(name: string): Clip {
    let n = name; for (let i = 0; i < 8; i++) { const c = this.clips.get(n); if (c) return c; n = NEAREST[n] ?? 'idle'; if (!this.said.has(name)) { this.said.add(name); console.info('clip missing', name, '->', n); } }
    return this.clips.values().next().value!;
  }
}

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
/** Draws the shirt near the armholes a few centimetres further away, so it cannot show through the waistcoat over it. Clones need this again. */
export function under(m: THREE.Material) {
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBack;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 bq = projectionMatrix * vec4(mvPosition.xyz * (1.0 + aBack * 0.05 / max(0.4, -mvPosition.z)), 1.0); gl_Position.z = bq.z / bq.w * gl_Position.w; }'); }; return m;
}
/** The shirt under the waistcoat follows the waistcoat. With its own arm weights it was dragged out through the armhole when an arm reached forward. */
function tuck(meshes: MeshDef[]) {
  const by = (k: RegExp) => meshes.find((m) => k.test(((Array.isArray(m.mat) ? m.mat[0] : m.mat) as THREE.Material).name)), body = by(/_body$/), vest = by(/_vest$/); if (!body || !vest || body.joints.length !== vest.joints.length) return;
  const bp = body.geo.attributes.position, vp = vest.geo.attributes.position, vn = vest.geo.attributes.normal, bi = body.geo.attributes.skinIndex, bw = body.geo.attributes.skinWeight, vi = vest.geo.attributes.skinIndex, vw = vest.geo.attributes.skinWeight; if (!vn || !bi || !vi) return; let y0 = 1e9, y1 = -1e9; for (const m of meshes) { const q = m.geo.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } const u = (y1 - y0) / 1.764;
  const ni = new Uint16Array(bi.count * 4), nw = new Float32Array(bi.count * 4), mix = new Map<number, number>(); let v0 = 1e9, v1 = -1e9; for (let i = 0; i < vp.count; i++) { v0 = Math.min(v0, vp.getY(i)); v1 = Math.max(v1, vp.getY(i)); }
  // Weld the seams, then find how firmly each point follows the waistcoat and smooth that over the cloth, so no single point is left behind as a spike.
  const n = bp.count, near = new Int32Array(n).fill(-1), at = new Map<string, number>(), id = new Int32Array(n); for (let i = 0; i < n; i++) { const q = `${Math.round((bp.getX(i) / u) * 4000)},${Math.round((bp.getY(i) / u) * 4000)},${Math.round((bp.getZ(i) / u) * 4000)}`; if (!at.has(q)) at.set(q, i); id[i] = at.get(q)!; }
  const bn = body.geo.attributes.normal, back = new Float32Array(n), np = new Float32Array(n * 3); for (let i = 0; i < n; i++) { np[i * 3] = bp.getX(i); np[i * 3 + 1] = bp.getY(i); np[i * 3 + 2] = bp.getZ(i); }
  let K = new Float32Array(n); const ix = body.geo.index, links: number[] = []; if (ix) for (let i = 0; i < ix.count; i += 3) for (let c = 0; c < 3; c++) links.push(id[ix.getX(i + c)], id[ix.getX(i + ((c + 1) % 3))]);
  for (let i = 0; i < n; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i); let b = -1, bd = (0.14 * u) ** 2; if (y > v0 - 0.02 * u && y < v1 + 0.02 * u) for (let k = 0; k < vp.count; k++) { const d = (vp.getX(k) - x) ** 2 + (vp.getY(k) - y) ** 2 + (vp.getZ(k) - z) ** 2; if (d < bd) { bd = d; b = k; } }
    let k = 0; if (b >= 0) { const d = Math.sqrt(bd) / u, out = ((vp.getX(b) - x) * vn.getX(b) + (vp.getY(b) - y) * vn.getY(b) + (vp.getZ(b) - z) * vn.getZ(b)) / u, inside = out > -0.002, f = inside ? 1 - (d - 0.045) / 0.03 : 1 - d / 0.03; k = Math.min(1, Math.max(0, f)); }
    near[i] = b; const hem = Math.min(1, Math.max(0, ((y - v0) / (v1 - v0) - 0.4) / 0.2)); /* only chest and shoulders */ K[i] = k * hem; if (b >= 0) back[i] = hem * Math.min(1, Math.max(0, (0.13 - Math.sqrt(bd) / u) / 0.05)) * Math.min(1, Math.max(0, (Math.abs(x) / u - 0.06) / 0.04));
  }
  for (let t = 0; t < 5; t++) { const a = new Float32Array(n), c = new Float32Array(n); for (let e = 0; e < links.length; e += 2) { const p = links[e], q = links[e + 1]; a[p] += K[q]; c[p]++; a[q] += K[p]; c[q]++; } const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = c[id[i]] ? 0.4 * K[id[i]] + (0.6 * a[id[i]]) / c[id[i]] : K[id[i]]; K = o; }
  for (let i = 0; i < n; i++) {
    const b = near[i], k = b < 0 ? 0 : K[i];
    mix.clear(); for (let c = 0; c < 4; c++) { const q = bw.getComponent(i, c) * (1 - k); if (q > 0) mix.set(bi.getComponent(i, c), (mix.get(bi.getComponent(i, c)) ?? 0) + q); if (k > 0) { const w = vw.getComponent(b, c) * k; if (w > 0) mix.set(vi.getComponent(b, c), (mix.get(vi.getComponent(b, c)) ?? 0) + w); } }
    const top = [...mix].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((p, q) => p + q[1], 0) || 1; top.forEach(([j, w], c) => { ni[i * 4 + c] = j; nw[i * 4 + c] = w / sum; }); if (k > 0.2 && bn) { const d = 0.012 * u * Math.min(1, (k - 0.2) / 0.5); np[i * 3] -= bn.getX(i) * d; np[i * 3 + 1] -= bn.getY(i) * d; np[i * 3 + 2] -= bn.getZ(i) * d; }
  }
  // Trousers under the tunic: the inner of two layers of cloth at the hips is drawn a little further away too.
  if (bn) { let y0 = 1e9; for (let i = 0; i < n; i++) y0 = Math.min(y0, bp.getY(i)); const H = 1.764 * u, sel: number[] = []; for (let i = 0; i < n; i++) { const h = (bp.getY(i) - y0) / H; if (h > 0.36 && h < 0.66 && Math.abs(bp.getX(i)) < 0.24 * u) sel.push(i); } for (const i of sel) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), a = bn.getX(i), b = bn.getY(i), c = bn.getZ(i); for (const j of sel) { const dx = bp.getX(j) - x, dy = bp.getY(j) - y, dz = bp.getZ(j) - z, o = (dx * a + dy * b + dz * c) / u; if (o < 0.004 || o > 0.07) continue; if (dx * dx + dy * dy + dz * dz - (o * u) ** 2 < (0.022 * u) ** 2 && a * bn.getX(j) + b * bn.getY(j) + c * bn.getZ(j) > 0.4) { back[i] = Math.max(back[i], 0.8); break; } } } }
  for (const m of [body.mat].flat() as THREE.Material[]) under(m); body.geo.setAttribute('aBack', new THREE.BufferAttribute(back, 1)); body.geo.setAttribute('position', new THREE.BufferAttribute(np, 3)); body.geo.setAttribute('skinIndex', new THREE.BufferAttribute(ni, 4)); body.geo.setAttribute('skinWeight', new THREE.BufferAttribute(nw, 4));
}
const cutout = (m: MeshDef) => [m.mat].flat().some((t) => t.alphaTest > 0);
/** Joins the solid parts, in the space of the first one. Null when they do not share one skin. */
function joinShade(d: MeshDef[]): THREE.BufferGeometry | null {
  const L = d.filter((m) => !cutout(m)); if (L.length < 2 || L[0] !== d[0]) return null; const at = new Map(L[0].joints.map((j, i) => [j, i])), v = new THREE.Vector3(), M = new THREE.Matrix4(), T = new THREE.Matrix4(); const P: number[] = [], J: number[] = [], W: number[] = [], I: number[] = [];
  for (const m of L) {
    if (m.joints.some((j) => !at.has(j))) return null; const rel = (k: number, o: THREE.Matrix4) => o.copy(L[0].inv[at.get(m.joints[k])!]).invert().multiply(m.inv[k]); rel(0, M); for (const k of [m.joints.length >> 1, m.joints.length - 1]) { rel(k, T); if (T.elements.some((e, i) => Math.abs(e - M.elements[i]) > 1e-3 * (1 + Math.abs(e)))) return null; }
    const g = m.geo.attributes, p = g.position, si = g.skinIndex, sw = g.skinWeight, o = P.length / 3; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P.push(v.x, v.y, v.z); for (let c = 0; c < 4; c++) { J.push(at.get(m.joints[si.getComponent(i, c)]) ?? 0); W.push(sw.getComponent(i, c)); } }
    const x = m.geo.index, n = x ? x.count : p.count; for (let i = 0; i < n; i++) I.push(o + (x ? x.getX(i) : i));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I); return g;
}
/** Reads bones and meshes out of a loaded glb. */
function readDef(scene: THREE.Object3D, low?: THREE.Object3D | null): CharDef | null {
  // a file with clips only has no skin, so its joints load as plain nodes
  let skinned = false; scene.traverse((o) => { if ((o as THREE.Bone).isBone) skinned = true; }); const joint = (o: THREE.Object3D) => (skinned ? (o as THREE.Bone).isBone : /^Bip01/.test(o.name));
  scene.updateMatrixWorld(true); const bones: BoneDef[] = [], ids = new Map<THREE.Object3D, number>(); let base = new THREE.Matrix4(), first = true;
  scene.traverse((o) => { if (!joint(o)) return; const p = o.parent && ids.has(o.parent) ? ids.get(o.parent)! : -1; if (p < 0 && first && o.parent) { base = o.parent.matrixWorld.clone(); first = false; } ids.set(o, bones.length); bones.push({ name: o.name, parent: p, pos: o.position.clone(), quat: o.quaternion.clone() }); });
  if (!bones.length) return null; const by = new Map(bones.map((b, i) => [b.name, i]));
  const read = (root: THREE.Object3D) => { const r: MeshDef[] = []; root.updateMatrixWorld(true); root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isMesh) return;
    if (m.isSkinnedMesh) { const j = m.skeleton.bones.map((b) => by.get(b.name) ?? 0); r.push({ geo: m.geometry, mat: m.material, joints: j, inv: m.skeleton.boneInverses }); return; }
    // rigid part under a bone: give it a one-bone skin
    let p: THREE.Object3D | null = m.parent; while (p && !by.has(p.name)) p = p.parent; if (!p) return; const n = m.geometry.attributes.position.count, w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1;
    const geo = m.geometry.clone(); geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); r.push({ geo, mat: m.material, joints: [by.get(p.name)!], inv: [p.matrixWorld.clone().invert().multiply(m.matrixWorld)] });
  }); return r; };
  const meshes = read(scene), far = low ? read(low) : []; tuck(meshes); tuck(far); const box = new THREE.Box3().setFromObject(scene); return { bones, meshes, low: far, base, height: Math.min(2, Math.max(1.1, box.max.y || 1.75)) };
}

function bake(anims: THREE.AnimationClip[], def: CharDef, speeds: (n: string) => number | undefined): Library {
  // the hip is the bone whose position moves the most
  const move = new Map<string, number>(); for (const a of anims) for (const t of a.tracks) if (t.name.endsWith('.position')) { let lo = 1e9, hi = -1e9; for (let i = 1; i < t.values.length; i += 3) { lo = Math.min(lo, t.values[i]); hi = Math.max(hi, t.values[i]); } for (let k = 0; k < 3; k++) for (let i = k; i < t.values.length; i += 3) move.set(t.name, Math.max(move.get(t.name) ?? 0, Math.abs(t.values[i] - t.values[k]))); }
  let hip = def.bones.findIndex((b) => b.parent < 0), best = 1e-3; for (const [k, v] of move) if (v > best) { const i = def.bones.findIndex((b) => b.name + '.position' === k); if (i >= 0) { best = v; hip = i; } }
  const lib = new Library(def.bones.map((b) => b.name), hip), B = def.bones.length;
  for (const a of anims) {
    const n = Math.max(2, Math.round(a.duration * FPS) + 1), q = new Float32Array(n * B * 4), p = new Float32Array(n * 3); const tr = new Map(a.tracks.map((t) => [t.name, (t as any).createInterpolant()]));
    def.bones.forEach((b, i) => { const it = tr.get(b.name + '.quaternion'); for (let f = 0; f < n; f++) { const r = it ? it.evaluate(Math.min(a.duration, f / FPS)) : null, o = (f * B + i) * 4; if (r) { const l = 1 / Math.hypot(r[0], r[1], r[2], r[3]); for (let k = 0; k < 4; k++) q[o + k] = r[k] * l; } else b.quat.toArray(q, o); } });
    const pi = tr.get(def.bones[hip].name + '.position'), r0 = def.bones[hip].pos; for (let f = 0; f < n; f++) { const r = pi ? pi.evaluate(Math.min(a.duration, f / FPS)) : [r0.x, r0.y, r0.z]; p[f * 3] = r[0] - r0.x; p[f * 3 + 1] = r[1] - r0.y; p[f * 3 + 2] = r[2] - r0.z; }
    lib.clips.set(a.name, { name: a.name, dur: (n - 1) / FPS, n, loop: LOOPS.has(a.name), q, p, speed: speeds(a.name) ?? 0, cycles: 1, phase: 0 });
  }
  measureGaits(lib, def); return lib;
}

/** Finds cycle count, phase offset and natural speed of the walking clips from the feet themselves. */
export function measureGaits(lib: Library, def: CharDef) {
  const r = new Rig(def, lib), L = r.key.L_Foot, R = r.key.R_Foot; if (L < 0 || R < 0) return;
  for (const n of Object.keys(GAIT)) { const c = lib.clips.get(n); if (!c) continue; const d: number[] = [], lz: number[] = [], rz: number[] = [], ly: number[] = [], ry: number[] = [];
    for (let f = 0; f < c.n - 1; f++) { r.poseAt(c, f / FPS); lz.push(r.mp[L * 3 + 2]); rz.push(r.mp[R * 3 + 2]); ly.push(r.mp[L * 3 + 1]); ry.push(r.mp[R * 3 + 1]); d.push(lz[f] - rz[f]); }
    const amp = Math.max(...d.map(Math.abs)) * 0.4; let cyc = 0, up = d[d.length - 1] > 0; for (let k = 0; k < 2; k++) { cyc = 0; for (const x of d) { if (!up && x > amp) { up = true; cyc++; } else if (up && x < -amp) up = false; } }
    c.cycles = Math.max(1, cyc); const per = d.length / c.cycles; let bi = 0, bv = -1e9; for (let f = 0; f < per; f++) if (d[f] > bv) { bv = d[f]; bi = f; } c.phase = bi / per;
    const v: number[] = []; for (let f = 0; f < d.length - 1; f++) { const s = ly[f] < ry[f] ? lz : rz; v.push((s[f] - s[f + 1]) * FPS); } v.sort((a, b) => a - b); const med = v[Math.floor(v.length * 0.55)]; c.speed ||= med > 0.4 ? med : GAIT[n];
  }
}

const defs = new Map<string, Promise<{ def: CharDef; lib: Library }>>(); let libP: Promise<{ lib: Library; real: boolean; manifest: any }> | null = null;
/** Real clips when the files exist, otherwise procedural ones on the stand-in skeleton. */
export function library(g: Game) {
  return (libP ??= (async () => {
    let man: any = null; try { const r = await fetch(g.assets.base + 'characters/manifest.json'); man = r.ok ? JSON.parse(await r.text()) : null; } catch { /* not delivered yet */ }
    if (man) { const gl = await g.assets.model('characters/anims.glb'); const def = gl && readDef(gl.scene); if (gl && def && gl.animations.length) { const m = man.animations?.clips ?? man.clips ?? man.anims ?? man.animations ?? man; const sp = (n: string) => { const e = Array.isArray(m) ? m.find((x: any) => x.name === n) : m[n]; const s = typeof e === 'number' ? e : e?.speed; return typeof s === 'number' && s > 0 ? s : undefined; }; return { lib: bake(gl.animations, def, sp), real: true, manifest: man }; } console.error('characters: manifest found but anims.glb could not be used, showing stand-ins'); }
    const d = standinDef('man_a'); const lib = new Library(d.bones.map((b) => b.name), 0); for (const c of standinClips(lib.names)) lib.clips.set(c.name, { ...c, loop: LOOPS.has(c.name) }); measureGaits(lib, d); return { lib, real: false, manifest: null };
  })());
}
let standLib: Library | null = null;
export function character(g: Game, model: string): Promise<{ def: CharDef; lib: Library }> {
  let p = defs.get(model);
  if (!p) defs.set(model, (p = (async () => {
    const L = await library(g);
    if (L.real) { const [a, b] = await Promise.all([g.assets.model(`characters/${model}.glb`), model === 'hero' || model === 'boy' && !JSON.stringify(L.manifest).includes('boy_lod1') ? null : g.assets.model(`characters/${model}_lod1.glb`)]); const def = a && readDef(a.scene, b?.scene); if (def) return { def, lib: L.lib }; if (model !== 'man_a') return character(g, 'man_a'); }
    const def = standinDef(model); if (!L.real) return { def, lib: L.lib };
    if (!standLib) { standLib = new Library(def.bones.map((b) => b.name), 0); for (const c of standinClips(standLib.names)) standLib.clips.set(c.name, { ...c, loop: LOOPS.has(c.name) }); measureGaits(standLib, def); } return { def, lib: standLib };
  })())); return p;
}

interface Over { c: Clip; t: number; w: number; out: boolean; fin: number; fout: number; loop: boolean; rate: number; upper: boolean; hold: boolean; end: number; done: (() => void) | null }
export interface PlayOpts { loop?: boolean; speed?: number; upper?: boolean; fade?: number; fadeOut?: number; from?: number; to?: number; hold?: boolean }
const K = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L_Clavicle', 'R_Clavicle', 'L_UpperArm', 'L_Forearm', 'L_Hand', 'R_UpperArm', 'R_Forearm', 'R_Hand', 'L_Thigh', 'L_Calf', 'L_Foot', 'L_Toe0', 'R_Thigh', 'R_Calf', 'R_Foot', 'R_Toe0'] as const;
export type KeyBone = (typeof K)[number];
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vd = new THREE.Vector3(), ve = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), I4 = new THREE.Matrix4();
const sA = new THREE.Vector3(), sB = new THREE.Vector3(), sC = new THREE.Vector3(), sD = new THREE.Vector3(), sP = new THREE.Vector3(), sN = new THREE.Vector3(), sM = new THREE.Vector3(), sT = [new THREE.Vector3(), new THREE.Vector3()];
/** Back swing until 0.35, through the ball at about 0.55, then home. */
const swing = (t: number, back: number, front: number) => (t < 0.35 ? back * smooth(t / 0.35) : t < 0.65 ? back + (front - back) * smooth((t - 0.35) / 0.3) : front * (1 - smooth((t - 0.65) / 0.35)));
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** Where a palm should be: point, finger direction and palm normal in model space. `miss` is how far off it ended. */
export interface Palm { p: THREE.Vector3; f: THREE.Vector3; n: THREE.Vector3; w: number; dir: number; grip: number; miss: number; /** how far a target is cut back while the body still turns to it */ held: number }
const palm = (): Palm => ({ p: new THREE.Vector3(), f: new THREE.Vector3(0, 0, 1), n: new THREE.Vector3(0, -1, 0), w: 0, dir: 0, grip: 0, miss: 0, held: 0 });
interface HandFrame { h: number; inv: THREE.Quaternion; palm: THREE.Vector3; joints: { j: number; ax: THREE.Vector3; bind: THREE.Quaternion }[] }
const tQ = new THREE.Quaternion(), tR = new THREE.Quaternion(), tM = new THREE.Matrix4(), tN = new THREE.Vector3(), tC = new THREE.Vector3();

/** An animated person. Bones are kept in model space outside the scene graph, so moving the root is free and posing can run at a lower rate. */
export class Rig {
  full: THREE.SkinnedMesh[] = []; low: THREE.SkinnedMesh[] = []; key = {} as Record<KeyBone, number>;
  /** model-space positions and rotations after the last pose */ mp: Float32Array; mq: Float32Array;
  private lq: Float32Array; private pose: Float32Array; private px = 0; private py = 0; private pz = 0; private li: Int16Array; private hip: number; private bones: THREE.Bone[]; private sk: THREE.Skeleton[] = []; private dirty: boolean[] = []; private kids: Int16Array[] = []; private skip: Uint8Array;
  private bp = new THREE.Vector3(); private bq = new THREE.Quaternion(); private bs = 1; private mods = new Map<number, THREE.Quaternion>(); private over: Over[] = [];
  // locomotion inputs
  speed = 0; crouch = 0; carry = 0; scared = 0; back = false; idle = 'idle'; phase = Math.random(); private idleT = Math.random() * 5; lod = -1;
  /** radians: roll into turns, forward lean, walking direction relative to the facing */ roll = 0; pitch = 0; legYaw = 0; lookYaw = 0; lookPitch = 0; aimPitch = 0;
  /** feet: ground height under each foot relative to the root, and its normal in model space */
  ikOn = 0; footY = [0, 0]; footN = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)]; private fy = [0, 0]; private drop = 0;
  /** model-space hand targets, weight 0..1 */ handT = [new THREE.Vector3(), new THREE.Vector3()]; handW = [0, 0];
  /** palms on things (activities), and a bend of the back in radians */ palms: [Palm, Palm] = [palm(), palm()]; bend = 0; /** working stance 0..1: left foot forward under the chest, hips back and low */ step = 0; /** leg swing for a kick, 0..1 through the motion, per leg */ kick = [0, 0]; private hf: (HandFrame | null)[] = [null, null];
  onStep: ((left: boolean) => void) | null = null; freeze = 0;
  constructor(public def: CharDef, public lib: Library, public root: THREE.Group = new THREE.Group()) {
    const n = def.bones.length; this.mp = new Float32Array(n * 3); this.mq = new Float32Array(n * 4); this.lq = new Float32Array(n * 4); this.li = Int16Array.from(def.bones, (b) => lib.idx.get(b.name) ?? -1); this.pose = new Float32Array(lib.names.length * 4);
    def.bones.forEach((b, i) => b.quat.toArray(this.lq, i * 4)); this.hip = Math.max(0, def.bones.findIndex((b) => b.name === lib.names[lib.hip])); this.bones = def.bones.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    for (const k of K) this.key[k] = def.bones.findIndex((b) => b.name === 'Bip01_' + k || b.name === k); const s = new THREE.Vector3(); def.base.decompose(this.bp, this.bq, s); this.bs = s.y || 1;
    for (let i = 0; i < n; i++) { const r: number[] = []; for (let j = i + 1; j < n; j++) { let p = def.bones[j].parent; while (p > i) p = def.bones[p].parent; if (p === i) r.push(j); } this.kids.push(Int16Array.from(r)); }
    this.skip = Uint8Array.from(lib.names, (x) => (/Finger|Eye|Jaw|Lip|lip|Tongue|Mouth|Masseter|Caninus|Cheek|Nose|Toe/.test(x) ? 1 : 0));
    const mk = (d: MeshDef[], out: THREE.SkinnedMesh[]) => { for (const m of d) { const me = new THREE.SkinnedMesh(m.geo, m.mat as THREE.Material); me.bindMode = 'detached'; const sk = new THREE.Skeleton(m.joints.map((j) => this.bones[j]), m.inv), i = this.sk.length; this.sk.push(sk); this.dirty.push(true); const up = sk.update.bind(sk); sk.update = () => { if (this.dirty[i]) { this.dirty[i] = false; up(); } }; me.bind(sk, I4); me.matrixAutoUpdate = false; me.castShadow = me.receiveShadow = true; me.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7); me.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2, -0.6, -1.2), new THREE.Vector3(1.2, 2.2, 1.2)); out.push(me); this.root.add(me); } };
    mk(def.meshes, this.full); mk(def.low, this.low); def.shade ??= [joinShade(def.meshes), joinShade(def.low)];
    def.shade.forEach((g, i) => { const L = i ? this.low : this.full; if (!g) return; const me = new THREE.SkinnedMesh(g, SHADE); me.name = 'shade'; me.bindMode = 'detached'; me.bind(L[0].skeleton, I4); me.matrixAutoUpdate = false; me.castShadow = true; me.boundingSphere = L[0].boundingSphere; me.boundingBox = L[0].boundingBox; me.raycast = () => {}; this.shade[i] = me; this.root.add(me); });
    this.setLod(0);
  }
  private shade: (THREE.SkinnedMesh | null)[] = [null, null];
  /** Hair made of cards is cut out by its picture, so it casts its own shadow. */
  private hair(m: THREE.SkinnedMesh) { return [m.material].flat().some((t) => t.alphaTest > 0) && (m.geometry.index?.count ?? 0) > 3000; }
  /** Shadow on or off. */
  cast(on: boolean) { [this.full, this.low].forEach((L, i) => { const s = this.shade[i]; for (const m of L) m.castShadow = on && (!s || this.hair(m)); if (s) s.visible = on && !!L[0]?.visible; }); }
  /** 0 full, 1 reduced, 2 hidden. */
  setLod(l: number, shadow = true) { if (l === this.lod) { return; } this.lod = l; const low = l === 1 && this.low.length > 0; for (const m of this.full) m.visible = l < 2 && !low; for (const m of this.low) m.visible = low; this.cast(shadow); this.root.visible = l < 2; }
  setMaterial(f: (m: THREE.Material) => THREE.Material) { for (const m of [...this.full, ...this.low]) m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material); }
  dispose() { for (const s of this.sk) s.dispose(); this.root.removeFromParent(); }

  play(name: string, o: PlayOpts = {}): Promise<void> {
    const c = this.lib.get(name), loop = o.loop ?? c.loop, upper = !!o.upper; for (const x of this.over) if (x.upper === upper) { x.done?.(); x.done = null; }
    return new Promise((res) => { this.over.push({ c, t: o.from ?? 0, w: 0, out: false, fin: o.fade ?? 0.16, fout: o.fadeOut ?? 0.22, loop, rate: o.speed ?? 1, upper, hold: !!o.hold, end: Math.min(o.to ?? c.dur, c.dur), done: loop ? null : res }); if (loop) res(); });
  }
  stop(upper?: boolean, fade?: number) { for (const x of this.over) if (upper === undefined || x.upper === upper) { x.out = true; if (fade) x.fout = fade; x.done?.(); x.done = null; } }
  playing(name?: string) { return this.over.some((x) => !x.out && (!name || x.c.name === name)); }
  /** Seconds into the newest clip on a layer. */
  time(upper = false) { for (let i = this.over.length - 1; i >= 0; i--) if (this.over[i].upper === upper && !this.over[i].out) return this.over[i].t; return -1; }

  private sample(c: Clip, t: number, w: number, mask: Float32Array | null, coarse: boolean) {
    if (w <= 0.001) return; const B = this.lib.names.length, P = this.pose, q = c.q; let f = t * FPS; const last = c.n - 1; if (c.loop) f = ((f % last) + last) % last; else f = Math.min(last, Math.max(0, f)); const i0 = Math.min(last, f | 0), i1 = Math.min(last, i0 + 1), a = f - i0, a1 = 1 - a;
    for (let b = 0; b < B; b++) {
      const wb = mask ? w * mask[b] : w; if (wb <= 0.001 || (coarse && this.skip[b])) continue; const o = (i0 * B + b) * 4, e = (i1 * B + b) * 4; const s = q[o] * q[e] + q[o + 1] * q[e + 1] + q[o + 2] * q[e + 2] + q[o + 3] * q[e + 3] < 0 ? -a : a;
      let x = q[o] * a1 + q[e] * s, y = q[o + 1] * a1 + q[e + 1] * s, z = q[o + 2] * a1 + q[e + 2] * s, u = q[o + 3] * a1 + q[e + 3] * s; const k = b * 4;
      if (wb < 0.999) { const v = 1 - wb, g = P[k] * x + P[k + 1] * y + P[k + 2] * z + P[k + 3] * u < 0 ? -wb : wb; x = P[k] * v + x * g; y = P[k + 1] * v + y * g; z = P[k + 2] * v + z * g; u = P[k + 3] * v + u * g; }
      const l = 1 / Math.sqrt(x * x + y * y + z * z + u * u || 1); P[k] = x * l; P[k + 1] = y * l; P[k + 2] = z * l; P[k + 3] = u * l;
    }
    if (!mask) { const p = c.p, o = i0 * 3, e = i1 * 3; this.px += (p[o] * a1 + p[e] * a - this.px) * w; this.py += (p[o + 1] * a1 + p[e + 1] * a - this.py) * w; this.pz += (p[o + 2] * a1 + p[e + 2] * a - this.pz) * w; }
  }
  /** Bare pose of one clip, used for measuring. */
  poseAt(c: Clip, t: number) { this.sample(c, t, 1, null, false); this.fk(); }

  /** Advances clocks and rebuilds the pose. `coarse` skips fingers, toes and face. */
  update(dt: number, coarse = false) {
    if (this.freeze > 0) { this.freeze -= dt; dt *= 0.04; } const L = this.lib; this.idleT += dt;
    const v = Math.max(0, this.speed); const cw = this.crouch;
    // gait: blend the two clips around the current speed, and advance the cycle by distance so that feet stay planted
    const walk = this.scared > 0.5 ? L.get('scared_run') : L.get('walk'), run = this.scared > 0.5 ? walk : L.get('run'), spr = this.scared > 0.5 ? walk : L.get('sprint'), cr = L.get('crouch_walk');
    const st = (c: Clip) => (c.speed * c.dur) / c.cycles; const mv = smooth(v / (walk.speed * 0.5)); let lo = walk, hi = walk, h = 0;
    if (v > walk.speed && run !== walk) { if (v < run.speed) { hi = run; h = smooth((v - walk.speed) / (run.speed - walk.speed)); } else { lo = run; hi = spr; h = Math.min(1, (v - run.speed) / Math.max(0.1, spr.speed - run.speed)); } }
    const stride = (st(lo) * (1 - h) + st(hi) * h) * (1 - cw) + st(cr) * cw; const len = Math.max(0.25, stride * Math.max(0.45, mv)); const p0 = this.phase; this.phase += (v * dt / len) * (this.back ? -1 : 1);
    if (this.onStep && v > 0.35 && !this.over.some((x) => !x.upper && x.w > 0.6)) { const a = Math.floor(p0 * 2 - 0.12), b = Math.floor(this.phase * 2 - 0.12); if (a !== b) this.onStep((b & 1) === 0); } if (this.phase > 5040) this.phase -= 5040; if (this.phase < 0) this.phase += 5040;
    const at = (c: Clip) => ((this.phase + c.phase) / c.cycles) * c.dur;
    if (cw < 0.999) { this.sample(L.get(this.idle), this.idleT, 1, null, coarse); if (mv > 0) { this.sample(lo, at(lo), mv, null, coarse); if (h > 0) this.sample(hi, at(hi), h * mv, null, coarse); } }
    if (cw > 0.001) { const ci = L.get('crouch_idle'), m = smooth(v / (cr.speed * 0.5)); this.sample(ci, this.idleT, cw, null, coarse); this.sample(cr, at(cr), cw * m, null, coarse); }
    if (this.carry > 0.001) { this.sample(L.get('carry_idle'), this.idleT, this.carry, L.upper, coarse); this.sample(L.get('carry_walk'), at(L.get('carry_walk')), this.carry * mv, L.upper, coarse); }
    // overrides, oldest first; a newer one at full weight retires those below
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < this.over.length; i++) {
      const x = this.over[i]; if (x.upper !== (pass === 1)) continue; x.t += dt * x.rate; if (!x.loop && x.t >= x.end - (x.hold ? 0 : x.fout) && !x.out) { if (x.t >= x.end) x.t = x.end; if (!x.hold) { x.out = true; } if (x.done && (x.t >= x.end || !x.hold)) { const d = x.done; x.done = null; d(); } }
      if (x.hold && x.t > x.end) x.t = x.end; x.w = x.out ? x.w - dt / Math.max(0.01, x.fout) : Math.min(1, x.w + dt / Math.max(0.01, x.fin)); if (x.w <= 0 && x.out) { this.over.splice(i--, 1); continue; }
      this.sample(x.c, x.loop && !x.c.loop ? x.t % x.c.dur : x.t, smooth(x.w), x.upper ? L.upper : null, coarse);
      if (x.w >= 1 && !x.out) for (let j = i - 1; j >= 0; j--) if (this.over[j].upper === x.upper) { this.over[j].done?.(); this.over.splice(j, 1); i--; }
    }
    this.fk(); if (this.ikOn > 0.01) this.feet(dt); if (this.step > 0.01) this.brace(); if (this.handW[0] > 0.01) this.limb('L', this.handT[0], this.handW[0]); if (this.handW[1] > 0.01) this.limb('R', this.handT[1], this.handW[1]); for (let i = 0; i < 2; i++) if (this.palms[i].w > 0.01) this.touch(i); this.write();
  }
  private mod(k: KeyBone, q: THREE.Quaternion) { const i = this.key[k]; if (i < 0) return; let m = this.mods.get(i); if (!m) this.mods.set(i, (m = new THREE.Quaternion())); m.copy(q); }
  private fk() {
    const { mp, mq, lq, li, pose } = this, bn = this.def.bones;
    const yaw = (w: number) => qa.setFromAxisAngle(UP, this.lookYaw * w); const side = va.set(Math.cos(this.lookYaw), 0, -Math.sin(this.lookYaw));
    this.mod('Spine', qa.setFromAxisAngle(X, this.bend * 0.45)); this.mod('Spine1', qa.setFromAxisAngle(UP, -this.legYaw * 0.55 + this.lookYaw * 0.1).premultiply(qb.setFromAxisAngle(X, this.bend * 0.35))); this.mod('Spine2', qa.setFromAxisAngle(UP, -this.legYaw * 0.45 + this.lookYaw * 0.12).premultiply(qb.setFromAxisAngle(X, this.aimPitch + this.bend * 0.2)));
    this.mod('Neck', yaw(0.33).premultiply(qb.setFromAxisAngle(side, -this.lookPitch * 0.35))); this.mod('Head', yaw(0.45).premultiply(qb.setFromAxisAngle(side, -this.lookPitch * 0.65)));
    for (let i = 0; i < 2; i++) { const t = this.kick[i], s = i ? 'R' : 'L', on = t > 0 && t < 1; this.mod(`${s}_Thigh` as KeyBone, on ? qa.setFromAxisAngle(X, swing(t, 0.55, -0.95)) : qa.identity()); this.mod(`${s}_Calf` as KeyBone, on ? qa.setFromAxisAngle(X, swing(t, 0.75, 0.1)) : qa.identity()); }
    // whole body: walking direction, then lean about the feet
    qc.setFromAxisAngle(Z, this.roll).multiply(qb.setFromAxisAngle(X, this.pitch * (1 - this.step))).multiply(qa.setFromAxisAngle(UP, this.legYaw)); const bp = vb.copy(this.bp).applyQuaternion(qc), bq = qc.multiply(this.bq), s = this.bs;
    for (let i = 0; i < bn.length; i++) {
      const b = bn[i], o = i * 4, l = li[i]; if (l >= 0) { const k = l * 4; lq[o] = pose[k]; lq[o + 1] = pose[k + 1]; lq[o + 2] = pose[k + 2]; lq[o + 3] = pose[k + 3]; }
      const p = b.parent; if (p < 0) { qa.copy(bq); vc.copy(bp); } else { qa.fromArray(mq, p * 4); vc.fromArray(mp, p * 3); }
      va.copy(b.pos); if (i === this.hip) { va.x += this.px; va.y += this.py; va.z += this.pz; } vc.add(va.multiplyScalar(s).applyQuaternion(qa)); vc.toArray(mp, i * 3); qa.multiply(qb.fromArray(lq, o)); const m = this.mods.get(i); if (m) qa.premultiply(m); qa.normalize().toArray(mq, o);
    }
  }
  /** Re-runs the chain below a bone; `keep` holds its own rotation. */
  private refk(i: number, keep: number) {
    const { mp, mq, lq } = this, bn = this.def.bones; for (const j of this.kids[i]) { const p = bn[j].parent; qa.fromArray(mq, p * 4); va.copy(bn[j].pos).multiplyScalar(this.bs).applyQuaternion(qa); va.x += mp[p * 3]; va.y += mp[p * 3 + 1]; va.z += mp[p * 3 + 2]; va.toArray(mp, j * 3); if (j !== keep) qa.multiply(qb.fromArray(lq, j * 4)).toArray(mq, j * 4); }
  }
  /** Two-bone reach: root a, middle b, end c go to target t. The end keeps its own rotation. */
  private solve(a: number, b: number, c: number, t: THREE.Vector3, knee = false) {
    const { mp, mq, lq } = this; const A = sA.fromArray(mp, a * 3), Bm = sB.fromArray(mp, b * 3), C = sC.fromArray(mp, c * 3); const l1 = A.distanceTo(Bm), l2 = Bm.distanceTo(C); const d = sD.copy(t).sub(A); const dl = Math.min(d.length(), (l1 + l2) * 0.998); if (dl < 0.05) return; d.normalize();
    const ca = Math.min(1, Math.max(-1, (l1 * l1 + dl * dl - l2 * l2) / (2 * l1 * dl))); const pole = sP.copy(Bm).sub(A); if (knee) pole.set(0, 0, 1); pole.addScaledVector(d, -pole.dot(d)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1).addScaledVector(d, -d.z); pole.normalize();
    const nb = sN.copy(A).addScaledVector(d, l1 * ca).addScaledVector(pole, l1 * Math.sqrt(1 - ca * ca)), nc = sM.copy(A).addScaledVector(d, dl);
    qc.setFromUnitVectors(vd.copy(Bm).sub(A).normalize(), ve.copy(nb).sub(A).normalize()); const e = C.sub(Bm).applyQuaternion(qc).normalize(); const pa = this.def.bones[a].parent;
    qa.fromArray(mq, a * 4).premultiply(qc).normalize().toArray(mq, a * 4); if (pa >= 0) qb.fromArray(mq, pa * 4).invert().multiply(qa).toArray(lq, a * 4); this.refk(a, c);
    qc.setFromUnitVectors(e, ve.copy(nc).sub(nb).normalize()); qa.fromArray(mq, b * 4).premultiply(qc).normalize().toArray(mq, b * 4); this.refk(b, c);
  }
  private feet(dt: number) {
    const k = this.key, F = [k.L_Foot, k.R_Foot]; if (F[0] < 0 || k.L_Thigh < 0) return; const e = 1 - Math.exp(-14 * dt), w = this.ikOn; for (let i = 0; i < 2; i++) this.fy[i] += (Math.max(-0.45, Math.min(0.45, this.footY[i])) * w - this.fy[i]) * e;
    const want = Math.max(-0.4, Math.min(0, this.fy[0], this.fy[1])); this.drop += (want - this.drop) * e; if (Math.abs(this.fy[0]) + Math.abs(this.fy[1]) + Math.abs(this.drop) < 0.004) return;
    const mp = this.mp; const T = sT; T[0].fromArray(mp, F[0] * 3); T[1].fromArray(mp, F[1] * 3); for (let i = 1; i < mp.length; i += 3) mp[i] += this.drop;
    for (let i = 0; i < 2; i++) { const t = T[i], low = 1 - smooth((t.y - 0.12) / 0.25); t.y += this.fy[i]; const s = i ? 'R' : 'L'; this.solve(k[`${s}_Thigh`], k[`${s}_Calf`], F[i], t); qc.setFromUnitVectors(UP, vd.copy(UP).lerp(this.footN[i], 0.85 * low * w).normalize()); qa.fromArray(this.mq, F[i] * 4).premultiply(qc).toArray(this.mq, F[i] * 4); this.refk(F[i], -1); }
  }
  private brace() {
    const k = this.key, F = [k.L_Foot, k.R_Foot], w = this.step, s = this.bs, mp = this.mp; if (F[0] < 0 || k.L_Thigh < 0) return; const y = Math.min(mp[F[0] * 3 + 1], mp[F[1] * 3 + 1]), hip = this.hip * 3, hx = mp[hip], hz = mp[hip + 2]; for (let i = 0; i < 2; i++) sT[i].fromArray(mp, F[i] * 3).lerp(ve.set(hx + (i ? -0.14 : 0.13) * s, y + (i ? 0.02 : 0) * s, hz + (i ? -0.2 : 0.36) * s), w);
    for (let i = 1; i < mp.length; i += 3) mp[i] -= 0.12 * s * w; for (let i = 0; i < 2; i++) { const n = i ? 'R' : 'L'; this.solve(k[`${n}_Thigh`], k[`${n}_Calf`], F[i], sT[i].clone(), true);
      // Sole flat on the ground: the foot turns back to how it stands in the bind pose.
      qb.identity(); for (let b = F[i]; b >= 0; b = this.def.bones[b].parent) qb.premultiply(this.def.bones[b].quat); qa.fromArray(this.mq, F[i] * 4).slerp(qb, w).normalize().toArray(this.mq, F[i] * 4); this.refk(F[i], -1); }
  }
  private limb(s: 'L' | 'R', t: THREE.Vector3, w: number) { const k = this.key, h = k[`${s}_Hand`]; if (h < 0) return; this.solve(k[`${s}_UpperArm`], k[`${s}_Forearm`], h, sT[0].fromArray(this.mp, h * 3).lerp(t, w)); this.refk(h, -1); }
  /** Finger direction, palm normal and finger joints of a hand, from the bind pose. */
  private frameOf(i: number): HandFrame | null {
    if (this.hf[i]) return this.hf[i]; const s = i ? 'R' : 'L', bn = this.def.bones, at = (n: string) => bn.findIndex((b) => b.name === `Bip01_${s}_${n}` || b.name === `${s}_${n}`); const h = this.key[`${s}_Hand`], f1 = at('Finger1'), f2 = at('Finger2'), f4 = at('Finger4'); if (h < 0 || f1 < 0 || f2 < 0 || f4 < 0) return null;
    const f = bn[f2].pos.clone().normalize(), a = bn[f1].pos.clone().sub(bn[f4].pos); a.addScaledVector(f, -a.dot(f)).normalize(); const n = i ? a.clone().cross(f) : f.clone().cross(a); const inv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, n, f.clone().cross(n))).invert(); const joints: HandFrame['joints'] = []; const curl = f.clone().cross(n);
    for (const k of [1, 2, 3, 4]) { const ax = curl.clone(); for (const t of ['', '1', '2']) { const j = at('Finger' + k + t); if (j < 0) break; joints.push({ j, ax: ax.clone(), bind: bn[j].quat.clone() }); ax.applyQuaternion(qa.copy(bn[j].quat).invert()); } }
    return (this.hf[i] = { h, inv, palm: bn[f2].pos.clone().multiplyScalar(0.9).addScaledVector(n, 0.025), joints });
  }
  /** How far the collar bone follows a reach; without it the sleeve is pulled out of the waistcoat. */ shrug = 1; private clav = [-2, -2];
  private collar(i: number, t: THREE.Vector3, w: number) {
    if (this.clav[i] === -2) this.clav[i] = this.def.bones.findIndex((b) => b.name.endsWith(i ? 'R_Clavicle' : 'L_Clavicle')); const c = this.clav[i], a = this.key[i ? 'R_UpperArm' : 'L_UpperArm']; if (c < 0 || a < 0 || !this.shrug) return; const { mp, mq } = this;
    const C = sA.fromArray(mp, c * 3), u = sB.fromArray(mp, a * 3).sub(C).normalize(), d = sC.copy(t).sub(C).normalize(), an = u.angleTo(d); if (an < 0.35) return; qc.setFromUnitVectors(u, d); qb.identity().slerp(qc, (Math.min(0.5, (an - 0.35) * 0.45) / an) * w * this.shrug); qa.fromArray(mq, c * 4).premultiply(qb).normalize().toArray(mq, c * 4); this.refk(c, -1);
  }
  /** Puts a palm on its target, turns it and curls the fingers. */
  private touch(i: number) {
    const F = this.frameOf(i), o = this.palms[i]; if (!F) return; this.collar(i, o.p, o.w); const { mq, mp, lq } = this, s = i ? 'R' : 'L', q = tQ.fromArray(mq, F.h * 4); if (o.dir > 0.01) { tN.copy(o.n).addScaledVector(o.f, -o.n.dot(o.f)).normalize(); tR.setFromRotationMatrix(tM.makeBasis(o.f, tN, tC.copy(o.f).cross(tN))).multiply(F.inv); q.slerp(tR, o.dir * o.w).toArray(mq, F.h * 4); }
    for (const k of F.joints) { tR.setFromAxisAngle(k.ax, 0.12 + o.grip * 1.05).multiply(k.bind); qb.fromArray(lq, k.j * 4).slerp(tR, o.w).toArray(lq, k.j * 4); }
    // A hand close to the belly: the elbow goes out to the side, not into the ribs.
    const ua = this.key[`${s}_UpperArm`], near = Math.max(0, Math.min(1, (0.5 - tC.fromArray(mp, ua * 3).distanceTo(o.p)) / 0.2)) * o.w; if (near > 0.01) { qc.setFromAxisAngle(Z, (i ? -0.85 : 0.85) * near); qa.fromArray(mq, ua * 4).premultiply(qc).normalize().toArray(mq, ua * 4); this.refk(ua, F.h); }
    tC.copy(F.palm).multiplyScalar(this.bs).applyQuaternion(q); tN.copy(o.p).sub(tC); this.solve(this.key[`${s}_UpperArm`], this.key[`${s}_Forearm`], F.h, sT[0].fromArray(mp, F.h * 3).lerp(tN, o.w)); this.refk(F.h, -1); o.miss = tC.add(tN.fromArray(mp, F.h * 3)).distanceTo(o.p);
  }
  /** Model-space centre of a palm. */
  palm(i: number, out: THREE.Vector3) { const F = this.frameOf(i); if (!F) return this.local(i ? 'R_Hand' : 'L_Hand', out); return out.copy(F.palm).multiplyScalar(this.bs).applyQuaternion(tR.fromArray(this.mq, F.h * 4)).add(tN.fromArray(this.mp, F.h * 3)); }
  private write() { _s.setScalar(this.bs); for (let i = 0; i < this.bones.length; i++) this.bones[i].matrixWorld.compose(_v.fromArray(this.mp, i * 3), _q.fromArray(this.mq, i * 4), _s); this.dirty.fill(true); }
  /** World position of a bone. */
  bone(k: KeyBone, out: THREE.Vector3) { const i = this.key[k]; if (i < 0) return this.root.localToWorld(out.set(0, 1.4, 0)); return out.fromArray(this.mp, i * 3).applyQuaternion(this.root.quaternion).multiplyScalar(this.root.scale.y).add(this.root.position); }
  /** Model-space bone position. */
  local(k: KeyBone, out: THREE.Vector3) { const i = this.key[k]; return i < 0 ? out.set(0, 1, 0) : out.fromArray(this.mp, i * 3); }
  /** Puts an object that is a child of the root between the hands. */
  hold(o: THREE.Object3D, dy = 0, dz = 0) { this.local('L_Hand', va); this.local('R_Hand', vb); o.position.copy(va).add(vb).multiplyScalar(0.5); o.position.y += dy; o.position.z += dz; }
  /** Attaches to one hand (model-space rotation follows the bone). */
  inHand(o: THREE.Object3D, k: KeyBone, off: THREE.Matrix4) { const i = this.key[k]; if (i < 0) return; _s.setScalar(1); o.matrixAutoUpdate = false; o.matrix.compose(_v.fromArray(this.mp, i * 3), _q.fromArray(this.mq, i * 4), _s).multiply(off); o.matrixWorldNeedsUpdate = true; }
}
