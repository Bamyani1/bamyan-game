import * as THREE from 'three';
import type { Game } from '../../../core/types';
import { G, groups, RAPIER } from '../../../core/physics';
import type { World } from '../../../world/world';
import { clamp, fb, smooth } from '../../../world/heritage/lib';
import { housesBy, middle, treesBy } from '../far/land';
/** Half the length of the cliff, its height, and the niche: half width, foot and height in metres. The figure was about six metres tall, and more than a hundred caves lie around it (Encyclopaedia Iranica, "Kakrak (site)"). Which cave lies where is a guess. */
const HALF = 22, TALL = 13.5, W = 1.75, FOOT = 2.2, HIGH = 7.2;
const CAVES = [[-4.6, 2.6, 0.75, 1.9], [-7.4, 3.1, 0.7, 1.8], [-6.1, 6.3, 0.6, 1.5], [-11, 2.2, 0.8, 1.9], [-10.2, 5.4, 0.65, 1.6], [-14.4, 3.2, 0.7, 1.7], [4.3, 2.4, 0.8, 2], [6.9, 5.2, 0.65, 1.7], [7.8, 2.1, 0.7, 1.8], [10.9, 3.6, 0.75, 1.8], [4.9, 6.9, 0.55, 1.4], [13.8, 2.3, 0.65, 1.6]];
/** Middle of the foot of the cliff; n points out of it. */
export interface Cliff { x: number; z: number; nx: number; nz: number }
/** The steepest bare piece of the slope at the mapped caves. */
export function cliffAt(w: World): Cliff | null {
  const X = 2010, Z = 666, L = housesBy(w, X, Z, 160).map((b) => middle(b.p)), T = treesBy(w, X, Z, 130); let best: Cliff | null = null, bs = -1e9;
  for (let a = -75; a <= 75; a += 5) for (let b = -75; b <= 75; b += 5) { const x = X + a, z = Z + b, e = 12, gx = (w.heightAt(x + e, z) - w.heightAt(x - e, z)) / (2 * e), gz = (w.heightAt(x, z + e) - w.heightAt(x, z - e)) / (2 * e), g = Math.hypot(gx, gz); if (g < 0.2) continue; const nx = -gx / g, nz = -gz / g, near = (p: { x: number; z: number }) => { const u = (p.x - x) * -nz + (p.z - z) * nx, v = (p.x - x) * nx + (p.z - z) * nz; return Math.abs(u) < HALF + 6 && v < 12 && v > -40; }; if (L.some(near)) continue; let green = 0; for (const u of [-16, -8, 0, 8, 16]) for (const v of [-20, -10, -2, 4]) green += w.fieldAt(x - nz * u + nx * v, z + nx * u + nz * v); const s = Math.min(g, 0.6) * 60 - green * 1.6 - Math.hypot(a, b) * 0.08 - T.filter((t) => near({ x: t[0], z: t[1] })).length * 1.5; if (s > bs) { bs = s; best = { x, z, nx, nz }; } }
  return best;
}
/** Distance to the edge of an opening with a round top; negative inside. */
const hole = (a: number, y: number, w: number, foot: number, h: number) => { const top = foot + h - w; return y > top ? Math.hypot(a, y - top) - w : Math.max(Math.abs(a) - w, foot - y); };
/** The next picture. */
const next = () => new Promise<number>((r) => requestAnimationFrame(r));
/** A cut in the slope with the empty niche and the caves beside it, as one mesh that runs back into the hill. Made in small pieces over about a second, so that the player who comes near feels no halt; `gone` says that he has left again. */
export async function cliff(g: Game, c: Cliff, gone: () => boolean): Promise<{ o: THREE.Mesh; col: RAPIER.Collider[] } | null> {
  const w = g.world as unknown as World, us: number[] = [], vs: number[] = []; for (let a = -HALF; a <= HALF; a += 0.17) us.push(a); for (const s of [-1, 1]) for (const d of [-0.14, -0.07, 0, 0.07]) us.push(s * (W + d)); us.sort((a, b) => a - b); for (let v = 0; v < 1; v += 0.0115) vs.push(v); for (let v = 1; v <= 2.0001; v += 0.05) vs.push(v);
  const n = us.length, pos: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = [], base = w.heightAt(c.x, c.z), C = new THREE.Color(); let t = performance.now();
  for (const v of vs) { if (performance.now() - t > 3) { await next(); if (gone()) return null; t = performance.now(); } for (const a of us) {
    const fx = c.x - c.nz * a, fz = c.z + c.nx * a, foot = w.heightAt(fx, fz) - 1.2, k = Math.pow(1 - (a / HALF) ** 2, 1.1), H = TALL * k * (0.9 + 0.22 * fb(a * 0.16, 3, 1, 3)), s = Math.min(v, 1), y0 = foot + s * (H + 1.2), y = y0 - base, gully = Math.max(0, fb(a * 0.55, y * 0.05, 7, 3)) * 1.4 * smooth(2.6, 4.5, Math.abs(a));
    /* earth that has slid down lies at the foot */ let b = -0.16 * s * H + (1 - s) ** 4 * (2.6 + 2.2 * fb(a * 0.35, 4, 6, 3)) * smooth(1.6, 3.4, Math.abs(a)) * k + fb(a * 0.3, y * 0.35, 2, 4) * 1.1 * k + fb(a * 1.6, y * 1.6, 5, 3) * 0.22 * k - gully * k, q = 1; { const e = hole(a, y, W, FOOT, HIGH), m = smooth(0.1, -0.1, e); b -= m * 2.5 * (1 - 0.35 * (a / W) ** 2); q = 1 - m * (0.35 + 0.25 * smooth(2, 7, y)); b = m > 0.5 ? b * 0.75 - 0.6 : b; }
    for (const [ca, cy, cw, ch] of CAVES) { const e = hole(a - ca, y, cw, cy, ch), m = smooth(0.12, -0.14, e); if (m > 0) { b -= m * 2.4; q = Math.min(q, 1 - 0.93 * m); } }
    let X = fx + c.nx * b, Z = fz + c.nz * b, Y = y0; if (v > 1) { const d = (v - 1) * 34; X -= c.nx * d; Z -= c.nz * d; const to = w.heightAt(X, Z); Y = Math.max(to - 0.8, y0 + (to - 0.8 - y0) * smooth(0.25, 1, v - 1)) + fb(X * 0.2, 1, Z * 0.2, 3) * 0.5 * (2 - v); if (v > 1.95) Y = to - 1; }
    pos.push(X, Y, Z); uv.push(a / 5, (v > 1 ? y0 + (v - 1) * 34 : y0) / 5); const band = 0.9 + 0.12 * Math.sin(y * 1.7 + fb(a * 0.2, y * 0.3, 9, 2) * 4) + 0.1 * fb(a * 0.8, y * 0.8, 3, 2); C.setRGB(band * 1.32, band * 1.38, band * 1.55).multiplyScalar(q); col.push(C.r, C.g, C.b);
  } }
  await next();
  for (let r = 0; r < vs.length - 1; r++) for (let i = 0; i < n - 1; i++) { const p = r * n + i; ix.push(p, p + n, p + 1, p + 1, p + n, p + n + 1); }
  const G3 = new THREE.BufferGeometry(); G3.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G3.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G3.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G3.setIndex(ix); G3.computeVertexNormals();
  { /* the face has to look outwards, whichever way the slope runs */ const N = G3.attributes.normal, i = Math.floor(vs.length * 0.3) * n + 12; if (N.getX(i) * c.nx + N.getZ(i) * c.nz < 0) { for (let k = 0; k < ix.length; k += 3) [ix[k], ix[k + 1]] = [ix[k + 1], ix[k]]; G3.setIndex(ix); G3.computeVertexNormals(); } }
  await next(); const e = await g.assets.ext('cliff_rock_b'), [map, normalMap] = await Promise.all([g.assets.texture(`textures/cliff_rock_b_col.${e}`, true), g.assets.texture(`textures/cliff_rock_b_nor.${e}`)]);
  const o = new THREE.Mesh(G3, new THREE.MeshStandardMaterial({ map, normalMap, color: 0xf6ecdf, roughness: 0.96, vertexColors: true })); o.receiveShadow = true; o.name = 'kakrak-niche';
  // solid in strips, one for each picture
  const cd: RAPIER.Collider[] = [], rows = 8; for (let r = 0; r < vs.length - 1; r += rows) { await next(); if (gone()) { for (const q of cd) g.physics.world.removeCollider(q, false); G3.dispose(); return null; } const k = Math.min(rows, vs.length - 1 - r), from = r * n; cd.push(g.physics.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(pos.slice(from * 3, (from + (k + 1) * n) * 3)), Uint32Array.from(ix.slice(r * (n - 1) * 6, (r + k) * (n - 1) * 6), (i) => i - from)).setCollisionGroups(groups(G.STATIC, 0xffff)))); }
  void clamp; return { o, col: cd };
}
