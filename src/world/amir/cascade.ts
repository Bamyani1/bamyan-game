/** Beside the quay the lake of Haibat does not fall from a wall: it froths down a slope of round boulders, 5 m high and about as wide as a road with two lanes. The photographs of 2026 show it so; where each boulder lies is a guess. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { G, groups, RAPIER } from '../../core/physics';
import { ice } from './water';
import type { Flow } from './dam';
import { ROCK, SPAN, type Rock } from './rock';
/** The one of the mapped falls that is a cascade. */ export const isCascade = (f: { dam: number; at: number }) => f.dam === 2 && f.at === 15;
const WIDE = 11,
  LONG = 19,
  STEP = 0.32;
const h2 = (x: number, y: number, k: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
    return s - Math.floor(s);
  },
  ss = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
/** Domes of stone in cells of c metres: 0 between them, 1 on top. */
function stones(x: number, y: number, c: number, k: number) {
  const i = Math.floor(x / c),
    j = Math.floor(y / c);
  let b = 0;
  for (let p = i - 1; p <= i + 1; p++)
    for (let q = j - 1; q <= j + 1; q++) {
      const r = c * (0.42 + 0.38 * h2(p, q, k)),
        dx = x - (p + 0.15 + 0.7 * h2(p, q, k + 1)) * c,
        dy = (y - (q + 0.15 + 0.7 * h2(p, q, k + 2)) * c) * (0.8 + 0.5 * h2(p, q, k + 3)),
        d = (dx * dx + dy * dy) / (r * r);
      if (d < 1) b = Math.max(b, (1 - d) ** 0.42 * (0.45 + 0.55 * h2(p, q, k + 4)));
    }
  return b;
}
export function cascade(g: Game, f: Flow, rock: Rock) {
  const mid = f.rims.find((r) => r.at >= f.at)!,
    n = Math.round((2 * WIDE) / STEP) + 1,
    m = Math.round((LONG + 1.6) / STEP) + 1,
    tx = mid.oz,
    tz = -mid.ox,
    crest = mid.y + 0.02,
    p = new Float32Array(n * m * 3),
    a = new Float32Array(n * m * 3),
    ix: number[] = [];
  for (let k = 0; k < m; k++)
    for (let i = 0; i < n; i++) {
      const u = -WIDE + i * STEP,
        e = -1.6 + k * STEP,
        q = Math.min(1, Math.max(0, e / LONG)),
        x = mid.x + tx * u + mid.ox * e,
        z = mid.z + tz * u + mid.oz * e,
        o = k * n + i,
        ground = Math.min(crest - 0.3, g.world.heightAt(x, z)),
        side = 1 - ss(WIDE - 4.5, WIDE, Math.abs(u) + 1.6 * (h2(Math.floor(e / 1.7), u > 0 ? 1 : 0, 5) - 0.5)),
        big = stones(u + 0.5 * Math.sin(e * 0.7), e, 3.1, 1),
        small = stones(u, e + 9, 1.15, 7),
        b = Math.max(big, small * 0.55),
        out = 1 - ss(0.72, 1, q),
        slope = (1 - q) ** 1.45;
      p[o * 3] = x;
      p[o * 3 + 2] = z;
      p[o * 3 + 1] = (e < 0.4 ? crest : ground + (crest - ground) * slope) * side + (ground - 0.5) * (1 - side) + side * ss(-0.6, 1.6, e) * ((1.55 * big + 0.42 * small) * (0.35 + 0.65 * out) - 0.35 * (1 - out) - 0.25);
      a[o * 3] = b;
      a[o * 3 + 1] = side * (1 - ss(0.82, 1, q));
      a[o * 3 + 2] = e;
      if (i && k) ix.push(o - n - 1, o - 1, o - n, o - n, o - 1, o);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('aB', new THREE.BufferAttribute(a, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  if (geo.getAttribute('normal').getY(n * (m >> 1) + (n >> 1)) < 0) {
    for (let t = 0; t < ix.length; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]];
    geo.setIndex(ix);
    geo.computeVertexNormals();
  }
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  mat.name = 'cascade';
  mat.userData.snow = true;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uIce: ice, tRc: { value: rock.c }, tRn: { value: rock.n } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aB; varying vec3 vB,vW,vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=aB; vW=(modelMatrix*vec4(position,1.)).xyz; vN=normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
      varying vec3 vB,vW,vN; uniform float uIce,gTime; float white=0.,damp=0.; vec3 gSl=vec3(0.); ${ROCK}
      float ch(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float cn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+1.),f.x),f.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
      { vec2 al=vec2(${(-tx).toFixed(4)},${(-tz).toFixed(4)}); float u=dot(vW.xz,al), e=vB.z, t=gTime*(1.-uIce); vec3 w=abs(vN); w/=w.x+w.y+w.z; vec2 pc=vec2(u,mix(e,vW.y,step(w.y,.5)))/vec2(${SPAN.toFixed(2)},6.61)*2.4; gSl=rockSlope(pc); vec3 tint=rockTint(pc);
      float n=cn(vec2(u*1.3,e*1.1)), f1=cn(vec2(u*3.6+n*1.5,e*.9-t*2.2)), f2=cn(vec2(u*9.+n*2.,e*1.7-t*4.1)), f3=cn(vec2(u*21.,e*4.5-t*8.));
      float low=1.-smoothstep(.18,.62,vB.x+(n-.5)*.35), way=low*vB.y*smoothstep(-1.4,.2,e); white=way*smoothstep(.43,.57,f1*.45+f2*.35+f3*.2+.22*smoothstep(.9,.5,vN.y)); damp=clamp(vB.y*(low*1.2+.9*n+.3)+.1,0.,1.);
      vec3 dry=mix(vec3(.21,.140,.082),vec3(.35,.26,.165),n), soak=mix(vec3(.060,.042,.024),vec3(.20,.125,.050),cn(vec2(u*2.3,e*2.1))); vec3 c=mix(dry,soak,damp*.85); c=mix(c,mix(vec3(.070,.068,.012),vec3(.21,.19,.04),n),smoothstep(.5,.75,cn(vec2(u*.7+4.,e*.7)))*vB.y*.6); c*=mix(vec3(1.),tint,.8)*(.35+.9*gSl.z);
      c=mix(c,vec3(.075,.115,.105),way*.75); c=mix(c,mix(vec3(.74,.82,.84),vec3(1.05),f2),white*mix(1.,.8,uIce)); diffuseColor.rgb=c; }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.92,.34,damp),.5,white);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `{ vec3 dn=normalize(vN+vec3(${tx.toFixed(4)},0.,${tz.toFixed(4)})*gSl.x*.6*(1.-white)-vec3(0.,1.,0.)*gSl.y*.35*(1.-white)); normal=normalize((viewMatrix*vec4(dn,0.)).xyz); }`);
  };
  const me = new THREE.Mesh(geo, mat);
  me.name = 'cascade';
  me.castShadow = me.receiveShadow = true;
  /* solid underfoot, every third point is enough */ const c = 3,
    N = Math.floor((n - 1) / c) + 1,
    M = Math.floor((m - 1) / c) + 1;
  g.physics.stream(mid.x + (mid.ox * LONG) / 2, mid.z + (mid.oz * LONG) / 2, LONG, () => {
    const v = new Float32Array(N * M * 3),
      t: number[] = [];
    for (let k = 0; k < M; k++)
      for (let i = 0; i < N; i++) {
        const o = k * N + i;
        v.set(p.subarray((k * c * n + i * c) * 3, (k * c * n + i * c) * 3 + 3), o * 3);
        if (i && k) t.push(o - N - 1, o - 1, o - N, o - N, o - 1, o);
      }
    return RAPIER.ColliderDesc.trimesh(v, new Uint32Array(t), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
      .setFriction(0.9)
      .setCollisionGroups(groups(G.STATIC, 0xffff));
  });
  return me;
}
