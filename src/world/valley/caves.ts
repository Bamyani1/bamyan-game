/** Mouths of the old cave monasteries of the side valleys, dug into the slopes in rows above each other: Qoul-i Akram and Kalai Ghamai in Foladi, and Kakrak round its cliff (heritage/kakrak.ts). All are parts of the World Heritage site 208.
 * Where the two places are is known (OpenStreetMap nodes 12136298871, 12136298872 and 7474029286), that the first two have rooms in up to five storeys and Kakrak about 100 caves on the east side of its valley too; how many rooms, and which slope holds which mouth, is a guess. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { tileAt, tileKey } from './format';
/** west: only slopes that look down into the valley there, not above `top`, close to the middle; `free` ground (x, z, radius) belongs to something else. */
interface Site {
  x: number;
  z: number;
  n: number;
  seed: number;
  west?: { top: number; free: [number, number, number][] };
}
const SITES: Site[] = [
    { x: -2777, z: -91, n: 26, seed: 11 },
    { x: -3808, z: 299, n: 26, seed: 29 },
    {
      x: 2112,
      z: 1705,
      n: 46,
      seed: 47,
      west: {
        top: 88,
        free: [
          [2072, 1690, 24],
          [2072, 1720, 26],
          [2072, 1750, 24],
          [2134, 1713, 13],
        ],
      },
    },
  ],
  REACH = 190;
/** Every mouth is one flat shape on the slope; what is seen inside is worked out for each point: a small room with a floor, a sooty ceiling and a dark back wall. */
function cavern() {
  const m = new THREE.MeshStandardMaterial({ color: 0xa5876a, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRoom; attribute vec3 aIn; attribute vec3 aAt; varying vec3 vP,vD; varying vec4 vRoom;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvRoom=aRoom; vec3 cR=normalize(vec3(-aIn.z,0.,aIn.x)); vP=aAt; vec3 cD=position-cameraPosition; vD=vec3(dot(cD,cR),cD.y,dot(cD,aIn));',
      );
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vD; varying vec4 vRoom;').replace(
      '#include <map_fragment>',
      `{ /* room: half width, height, depth, soot; vP: x across, y above the sill, z inwards */ vec3 d=normalize(vD); d.z=max(d.z,.02); vec3 a=vec3(vRoom.x*sign(d.x),d.y>0.?vRoom.y:0.,vRoom.z), t=(a-vP)/(abs(d)+1e-4)*sign(d); t=max(t,0.); float h=min(t.x,min(t.y,t.z)); vec3 q=vP+d*h; float in1=clamp((q.z-vP.z)/3.,0.,1.), up=clamp(q.y/vRoom.y,0.,1.);
        float lit=mix(.42,.03,smoothstep(0.,.45,in1)); /* no sun gets in: black a step behind the sill, as in the photos */ if(h==t.y&&d.y<0.) lit*=1.35; diffuseColor.rgb*=lit*mix(1.,.45,vRoom.w*smoothstep(.35,1.,up)); }`,
    );
  };
  m.customProgramCacheKey = () => 'valley-caves';
  return m;
}
const random = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** The mouths of one place as a single shape, or nothing when its slopes are too gentle. It stops after each line of spots: all of them at once would hold up a frame. */
function* mouths(g: Game, S: Site): Generator<void, THREE.BufferGeometry | null> {
  const w = g.world,
    R = random(S.seed * 7919),
    spots: { x: number; y: number; z: number; nx: number; nz: number; sl: number; v: number }[] = [];
  for (let x = S.x - REACH; x <= S.x + REACH; x += 3, yield)
    for (let z = S.z - REACH; z <= S.z + REACH; z += 3) {
      if (Math.hypot(x - S.x, z - S.z) > REACH || !w.known(x, z)) continue;
      const X = x + R() * 2,
        Z = z + R() * 2,
        gx = (w.heightAt(X + 1.5, Z) - w.heightAt(X - 1.5, Z)) / 3,
        gz = (w.heightAt(X, Z + 1.5) - w.heightAt(X, Z - 1.5)) / 3,
        sl = Math.hypot(gx, gz);
      const W = S.west;
      if (sl < (W ? 0.85 : 0.7)) continue;
      const y = w.heightAt(X, Z);
      if (w.roadAt(X, Z) > 0.1 || w.heightAt(X + (gx / sl) * (2.2 / sl), Z + (gz / sl) * (2.2 / sl)) - y < 1.9)
        continue; /* the slope goes on to the head of the mouth, or it would lie there like a slab */
      if (W && (gx < sl * 0.35 || y > W.top || W.free.some((f) => Math.hypot(X - f[0], Z - f[1]) < f[2]))) continue;
      const row = Math.abs(((y / 4.4) % 1) - 0.5) * 2;
      /* storeys */ spots.push({
        x: X,
        y,
        z: Z,
        nx: -gx / sl,
        nz: -gz / sl,
        sl,
        v: Math.min(sl, 1.6) + row * 0.7 + R() * 0.35 - Math.hypot(x - S.x, z - S.z) / (W ? 170 : 260),
      });
    }
  spots.sort((a, b) => b.v - a.v);
  yield;
  const put: typeof spots = [];
  let n = 0;
  for (const s of spots) {
    if (put.length >= S.n) break;
    if (++n % 150 === 0) yield;
    if (!put.some((o) => Math.hypot(o.x - s.x, (o.y - s.y) * 1.1, o.z - s.z) < (S.west ? 5.5 : 3.4))) put.push(s);
  }
  if (put.length < 6) return null;
  yield;
  const pos: number[] = [],
    nor: number[] = [],
    at: number[] = [],
    room: number[] = [],
    into: number[] = [],
    ix: number[] = [],
    N = 14;
  for (const s of put) {
    const big = R() * (S.west ? 0.8 : 1),
      W = big > 0.8 ? 1.5 + R() * 0.9 : big > 0.25 ? 0.65 + R() * 0.35 : 0.4 + R() * 0.25,
      H = big > 0.25 ? 1.7 + R() * 0.7 : 0.9 + R() * 0.5,
      dep = 2 + R() * 2.5,
      soot = R() < 0.6 ? 0.6 + R() * 0.4 : 0.2,
      l = Math.hypot(1, s.sl),
      o = pos.length / 3,
      sq = R() < 0.5 ? 2.4 : 5;
    // the frame of the slope: across it, and up along it
    const ax = s.nz,
      az = -s.nx,
      k = 1 / s.sl;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2,
        c = Math.cos(t),
        q = Math.sin(t),
        r = 1 / Math.pow(Math.pow(Math.abs(c), sq) + Math.pow(Math.abs(q), q < 0 ? 7 : sq), 1 / (q < 0 ? 6 : sq)),
        u = c * r * W * (0.94 + R() * 0.12),
        v = (q * r * 0.5 + 0.5) * H,
        back = v * k,
        y = s.y + v;
      const X = s.x + ax * u - s.nx * back,
        Z = s.z + az * u - s.nz * back;
      pos.push(X + (s.nx * s.sl * 0.1) / l, Math.max(y, w.heightAt(X, Z) + 0.03) + 0.1 / l, Z + (s.nz * s.sl * 0.1) / l);
      nor.push((s.nx * s.sl) / l, 1 / l, (s.nz * s.sl) / l);
      at.push(u, v, back);
      room.push(W * 1.06, H, dep + H * k, soot);
      into.push(-s.nx, 0, -s.nz);
      if (i > 1) ix.push(o, o + i - 1, o + i);
    }
  }
  const G = new THREE.BufferGeometry(),
    set = (n: string, a: number[], c: number) => G.setAttribute(n, new THREE.Float32BufferAttribute(a, c));
  set('position', pos, 3);
  set('normal', nor, 3);
  set('aAt', at, 3);
  set('aRoom', room, 4);
  set('aIn', into, 3);
  G.setIndex(ix);
  G.computeBoundingSphere();
  return G;
}
/** The mouths come and go with the tile they are in. step: the work for one frame, true while there is some left. */
export function caveMouths(g: Game): { step: () => boolean; warm: () => THREE.Mesh } {
  const mat = cavern(),
    live = new Map<number, THREE.Mesh>(),
    todo: { S: Site; key: number; job: ReturnType<typeof mouths> }[] = [];
  const mesh = (G: THREE.BufferGeometry) => {
    const m = new THREE.Mesh(G, mat);
    m.name = 'caves';
    m.receiveShadow = true;
    m.renderOrder = 3;
    return m;
  };
  const show = (S: Site, key: number, G: THREE.BufferGeometry | null) => {
    if (!G) {
      console.warn('caves: no steep slope at', S.x, S.z);
      return;
    }
    const m = mesh(G);
    m.matrixAutoUpdate = false;
    g.scene.add(m);
    g.engine.adopt(m);
    live.set(key, m);
  };
  g.on('valley:enter', ({ i, k }) => {
    const key = tileKey(i, k);
    for (const S of SITES) if (tileKey(tileAt(S.x), tileAt(S.z)) === key) todo.push({ S, key, job: mouths(g, S) });
  });
  g.on('valley:leave', ({ i, k }) => {
    const key = tileKey(i, k),
      at = todo.findIndex((q) => q.key === key),
      m = live.get(key);
    if (at >= 0) todo.splice(at, 1);
    if (!m) return;
    m.removeFromParent();
    m.geometry.dispose();
    live.delete(key);
  });
  return {
    step() {
      const q = todo[0];
      if (!q) return false;
      for (const t = performance.now(); performance.now() - t < 0.6;) {
        const r = q.job.next();
        if (r.done) {
          todo.shift();
          show(q.S, q.key, r.value);
          break;
        }
      }
      return true;
    },
    /** one empty mouth, to prepare under the loading screen */ warm() {
      const G = new THREE.BufferGeometry();
      for (const [n, c] of [
        ['position', 3],
        ['normal', 3],
        ['aAt', 3],
        ['aRoom', 4],
        ['aIn', 3],
      ] as const)
        G.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * c), c));
      G.setIndex([0, 1, 2]);
      return mesh(G);
    },
  };
}
