/** The walls of travertine that hold the lakes: lime from the water built them. Hanging curtains, dark where water seeps, moss at the lip, pale flats at the foot; and the falls that run over them. */
import * as THREE from 'three';
import type { Game } from '../../core/types';
import { divide } from '../../core/parts';
import { G, RAPIER, groups } from '../../core/physics';
import { ice } from './water';
import type { AmirJson, Dam } from './data';
import { ROCK, type Rock } from './rock';
import { isCascade } from './cascade';
const hash = (n: number) => {
    const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return s - Math.floor(s);
  },
  smooth = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const n1 = (x: number) => {
    const i = Math.floor(x),
      f = x - i,
      u = f * f * (3 - 2 * f);
    return hash(i) * (1 - u) + hash(i + 1) * u;
  },
  n2 = (x: number, y: number) => {
    const k = Math.floor(y),
      f = y - k,
      u = f * f * (3 - 2 * f);
    return n1(x + k * 57.3) * (1 - u) + n1(x + (k + 1) * 57.3) * u;
  };
/** Crest of one dam as a smooth line with even steps. o: outwards, away from the lake. */
export interface Rim {
  x: number;
  z: number;
  ox: number;
  oz: number;
  /** metres from its start */ s: number;
  /** foot */ t: number;
  /** crest */ y: number;
  /** point of the file */ at: number;
  /** reach of the ground behind the wall, from the foot up */ o: number[];
}
export function rimOf(d: Dam, lake: number[], step: number): Rim[] {
  const n = d.p.length / 2,
    X = (i: number) => d.p[Math.max(0, Math.min(n - 1, i)) * 2],
    Z = (i: number) => d.p[Math.max(0, Math.min(n - 1, i)) * 2 + 1],
    soft = (f: (i: number) => number, i: number) => (f(i - 2) + 2 * f(i - 1) + 3 * f(i) + 2 * f(i + 1) + f(i + 2)) / 9;
  const len = [0];
  for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(X(i) - X(i - 1), Z(i) - Z(i - 1)));
  const inside = (x: number, z: number) => {
    let c = false;
    for (let a = 0, b = lake.length - 2; a < lake.length; b = a, a += 2)
      if (lake[a + 1] > z !== lake[b + 1] > z && x < ((lake[b] - lake[a]) * (z - lake[a + 1])) / (lake[b + 1] - lake[a + 1]) + lake[a]) c = !c;
    return c;
  };
  let vote = 0;
  for (let i = 3; i < n - 3; i += 5) {
    const dx = X(i + 2) - X(i - 2),
      dz = Z(i + 2) - Z(i - 2),
      l = Math.hypot(dx, dz) || 1;
    for (const e of [8, 14, 22])
      vote += (inside(X(i) + (dz / l) * e, Z(i) - (dx / l) * e) ? -1 : 0) + (inside(X(i) - (dz / l) * e, Z(i) + (dx / l) * e) ? 1 : 0);
  }
  const sg = vote >= 0 ? 1 : -1,
    out: Rim[] = [];
  for (let s = 0, i = 0; s <= len[n - 1]; s += step) {
    while (i < n - 2 && len[i + 1] < s) i++;
    const f = Math.min(1, (s - len[i]) / (len[i + 1] - len[i] || 1)),
      mix = (q: (i: number) => number) => soft(q, i) * (1 - f) + soft(q, i + 1) * f,
      dx = soft(X, i + 3) - soft(X, i - 2),
      dz = soft(Z, i + 3) - soft(Z, i - 2),
      l = Math.hypot(dx, dz) || 1;
    out.push({
      x: mix(X),
      z: mix(Z),
      ox: (dz / l) * sg,
      oz: (-dx / l) * sg,
      s,
      t: mix((k) => d.t[Math.max(0, Math.min(n - 1, k))]),
      y: d.y,
      at: i + f,
      o: [0, 1, 2, 3, 4].map((k) => (d.o[i * 5 + k] * (1 - f) + d.o[(i + 1) * 5 + k] * f) / 10),
    });
  }
  return out;
}
const ROWS = 26,
  /** thin runs of water between the mapped falls of the Haibat dam; where each one lies is a guess after photos */ THIN = [
    [42, 4],
    [104, 5],
    [138, 3],
    [208, 5],
  ].map(([at, w]) => ({ dam: 2, at, w }));
/** Pictures of the scan along one metre of wall; upwards it is seen once from foot to crest. */ const ALONG = 1 / 38;
/** Set by walls() before anything asks how far a wall stands out. */ let scan: Rock['at'] = () => 0;
/** How far the wall stands out at a height (1 lip, 0 foot): the scanned rock on broad noses with hollows between them, a lip that hangs over where water runs, and a skirt of flowstone below. */
function reach(r: Rim, v: number, h: number, seed: number, s = r.s) {
  const lv = Math.max(0, Math.min(3.999, v * 5 - 0.5)),
    li = Math.floor(lv),
    back = r.o[li] * (1 - lv + li) + r.o[li + 1] * (lv - li);
  const tall = Math.min(1, h / 6),
    up = v * h,
    sway = 1.6 * n2(s * 0.12 + seed * 3, up * 0.22),
    nose = smooth(0.25, 0.75, n1(s / 9.5 + seed * 31 + 0.2 * sway)) /* 8 to 25 m apart */,
    cone = smooth(0.6, 0.85, n1(s / 6.2 + seed * 13)) * (1 - v) ** 2.4 * Math.min(4.6, 0.5 * h),
    cave = smooth(0.62, 0.86, n2(s / 7.5 + seed * 5, up / 4.2 + 9)) * smooth(0.02, 0.16, v) * smooth(0.95, 0.7, v),
    skirt = (1 - v) * (1 - v) * (1.4 + 0.07 * h) + (1 - v) * 0.7,
    lip = 0.55 * smooth(0.62, 0.9, v) * (1 - 0.8 * smooth(0.94, 1, v)),
    rough = (n2(s * 1.9 + seed * 9, up * 1.1) - 0.5) * 0.35,
    stone = scan(s * ALONG + seed * 0.37, v * 0.97 + 0.015) * 1.35 * (1 - 0.45 * smooth(0.93, 1, v)) + 0.9;
  /* never less than the ground behind */ return Math.max(
    back + 0.15 + 0.3 * n1(s / 1.7 + seed),
    0.25 + (1 - v) * 1.2,
    0.6 + skirt + cone + lip + (nose * (2.4 + 0.1 * Math.min(15, h)) + stone - cave * 2.6) * tall + rough,
  );
}
export function walls(g: Game, J: AmirJson, rock: Rock) {
  scan = rock.at;
  const p: number[] = [],
    uv: number[] = [],
    tg: number[] = [],
    a: number[] = [],
    pic: number[] = [],
    ix: number[] = [],
    key: number[] = [];
  let part = 0;
  const flows: Flow[] = [];
  J.dams.forEach((d, n) => {
    const R = rimOf(d, J.lakes[d.lake].p, 0.5),
      end = R[R.length - 1].s,
      falls = [...J.falls, ...THIN].filter((f) => f.dam === n);
    /** 0..1: water runs here, from the falls and from seeps between them */ const wet = (r: Rim) => {
      let q = 0.55 * smooth(0.55, 0.85, n1(r.s / 5.3 + n * 7));
      for (const f of falls) q = Math.max(q, 1 - smooth(f.w * 0.45, f.w * 0.9, Math.abs(r.at - f.at) * 2));
      return q;
    };
    R.forEach((r, i) => {
      const o = p.length / 3,
        h = Math.max(0.3, r.y + 0.3 - r.t),
        fade = smooth(0, 5, Math.min(r.s, end - r.s)),
        w = wet(r),
        rim = 0.42 * (1 - smooth(0.15, 0.4, w)) * smooth(0.45, 0.6, n1(r.s / 1.9 + n * 3)) * (0.5 + n1(r.s / 0.7)) * fade;
      for (let k = -2; k < ROWS; k++) {
        const v = k < 0 ? 1 : 1 - k / (ROWS - 1),
          e = k === -2 ? -1.1 : k === -1 ? 0.1 : reach(r, v, h, n + 1) * fade,
          y = k === -2 ? r.y - 0.1 : k === -1 ? r.y + 0.26 + rim : r.t - 0.5 + v * (h + 0.38) + (k === 0 ? rim : 0);
        p.push(r.x + r.ox * e, y, r.z + r.oz * e);
        uv.push(r.s, v * h);
        a.push(v, w, fade);
        pic.push(r.s * ALONG + (n + 1) * 0.37, v * 0.97 + 0.015 + (k < 0 ? (k * -0.12 * 0.9) : 0));
        tg.push(R[Math.min(R.length - 1, i + 1)].x - R[Math.max(0, i - 1)].x, R[Math.min(R.length - 1, i + 1)].z - R[Math.max(0, i - 1)].z);
      }
      if (i) {
        const S = ROWS + 2,
          b = o - S,
          q = part + Math.floor(i / 64);
        for (let k = 0; k < S - 1; k++) {
          ix.push(b + k, b + k + 1, o + k, o + k, b + k + 1, o + k + 1);
          key.push(q, q);
        }
      }
    });
    // solid to walk and drive against: every fourth rib and fifth row is enough, in pieces of 16 m
    for (let q = 0; q < R.length - 1; q += 32) {
      const ribs = Math.min(9, Math.floor((R.length - 1 - q) / 4) + 1),
        rows = 6;
      if (ribs < 2) continue;
      const m = R[Math.min(R.length - 1, q + 16)];
      g.physics.stream(m.x, m.z, 12, () => {
        const v = new Float32Array(ribs * rows * 3),
          t: number[] = [];
        for (let i = 0; i < ribs; i++) {
          const c = R[q + i * 4],
            h = Math.max(0.3, c.y + 0.3 - c.t),
            f = smooth(0, 5, Math.min(c.s, end - c.s));
          for (let k = 0; k < rows; k++) {
            const u = 1 - k / (rows - 1),
              e = reach(c, u, h, n + 1) * f;
            v.set([c.x + c.ox * e, c.t - 0.5 + u * (h + 0.38), c.z + c.oz * e], (i * rows + k) * 3);
            if (i && k) {
              const o = i * rows + k;
              t.push(o - rows - 1, o - rows, o - 1, o - 1, o - rows, o);
            }
          }
        }
        return RAPIER.ColliderDesc.trimesh(v, new Uint32Array(t), RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
          .setFriction(0.9)
          .setCollisionGroups(groups(G.STATIC, 0xffff));
      });
    }
    part += Math.floor(R.length / 64) + 1;
    for (const f of falls) flows.push({ rims: R, at: f.at, w: f.w, seed: n * 40 + f.at, dam: n });
  });
  // the winding must face away from the lake, whichever way the crest was mapped
  {
    const A = new THREE.Vector3(),
      B = new THREE.Vector3(),
      C = new THREE.Vector3();
    let o = 0;
    for (const d of J.dams) {
      const R = rimOf(d, J.lakes[d.lake].p, 0.5),
        S = ROWS + 2,
        m = (R.length - 1) * (S - 1) * 6,
        i = R.length >> 1,
        q = o + (i - 1) * (S - 1) * 6 + 10 * 6;
      A.fromArray(p, ix[q] * 3);
      B.fromArray(p, ix[q + 1] * 3).sub(A);
      C.fromArray(p, ix[q + 2] * 3).sub(A);
      B.cross(C);
      if (B.x * R[i].ox + B.z * R[i].oz < 0) for (let t = o; t < o + m; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]];
      o += m;
    }
  }
  const pos = Float32Array.from(p),
    geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aP', new THREE.Float32BufferAttribute(pic, 2));
  geo.setAttribute('aD', new THREE.Float32BufferAttribute(a, 3));
  geo.setAttribute('aT', new THREE.Float32BufferAttribute(tg, 2));
  /* the way along the wall */ geo.setIndex(ix);
  geo.computeVertexNormals();
  {
    const r = divide(pos, ix, [ix.length], Uint16Array.from(key), part + 1);
    geo.setIndex(new THREE.BufferAttribute(r.i, 1));
    geo.userData.parts = r.parts;
  }
  geo.computeBoundingSphere();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.name = 'travertine';
  m.userData.snow = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uIce: ice, tRc: { value: rock.c }, tRn: { value: rock.n } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aD; attribute vec2 aT,aP; varying vec3 vD; varying vec2 vS,vT,vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aD; vS=uv; vT=aT; vP=aP;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
      varying vec3 vD; varying vec2 vS,vT,vP; uniform float uIce,gTime; ${ROCK} float th(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float tn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+1.),f.x),f.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
      float near_=1.-smoothstep(8.,45.,length(vViewPosition)); vec3 sl=rockSlope(vP), tint=rockTint(vP); if(near_>.01){ /* close by the same rock again, a fifth as wide */ vec3 q=rockSlope(vP*4.7+.31); sl.xy+=q.xy*.55*near_; sl.z*=mix(1.,.45+q.z,near_); tint*=mix(vec3(1.),rockTint(vP*4.7+.31),.55*near_); }
      float lit=dot(tint,vec3(.36)), run=.34*tn(vec2((vS.x+.9*tn(vS*.6))*2.6,vS.y*.3))+.16*tn(vec2(vS.x*8.5,vS.y*.8))+.32*tn(vS*vec2(1.3,1.1)+9.)+.18*clamp(lit*.6,0.,1.); /* water and what it leaves run downwards */
      float seep=smoothstep(.50,.74,tn(vec2(vS.x*.16,3.+vS.y*.05))*.65+run*.45), damp=clamp(max(vD.y,seep*.75)*1.1+(run-.5)*1.3,0.,1.)*smoothstep(-.05,.2,vD.x);
      vec3 dry=mix(vec3(.300,.205,.130),vec3(.430,.325,.215),smoothstep(.3,.7,tn(vS*vec2(.10,.22)+2.))); dry=mix(dry,vec3(.52,.455,.35),smoothstep(.62,.85,tn(vS*vec2(.21,.13)+30.))*.6); dry*=mix(1.,.45,smoothstep(.55,.78,tn(vec2(vS.x*.55+8.,vS.y*.09))*.7+run*.4)*smoothstep(.15,.5,vD.x)); /* dark tongues of old seeps from the crest */
      vec3 soak=mix(vec3(.050,.036,.022),vec3(.200,.120,.048),run*1.1-.1), tc=mix(dry,soak,damp*.92);
      float lime=smoothstep(.55,.76,run*.75+.17*lit)*(.15+.75*(1.-vD.x)*(.3+.7*max(vD.y,seep))); tc=mix(tc,vec3(.60,.54,.43),lime*.7); /* fresh lime */
      float wide=max(vD.y,smoothstep(.5,.75,tn(vec2(vS.x*.17,3.)))), moss=smoothstep(.40,.68,tn(vec2(vS.x*.8,vS.y*.4+7.))*.6+run*.4)*(smoothstep(.55,1.,vD.x)*.9+.35*vD.y)*(.12+.88*wide); tc=mix(tc,mix(vec3(.060,.056,.012),vec3(.235,.205,.045),run),clamp(moss,0.,1.)*.88);
      float gold=smoothstep(.45,.70,tn(vec2(vS.x*.42+60.,vS.y*.07))+.35*(run-.5))*smoothstep(.45,.8,vD.y)*smoothstep(.10,.35,vD.x); tc=mix(tc,mix(vec3(.130,.105,.014),vec3(.40,.31,.055),run),gold*.9); /* algae under the running water */
      float rust=smoothstep(.58,.8,tn(vec2(vS.x*.55+30.,vS.y*.12)))*max(vD.y,seep*.8); tc=mix(tc,vec3(.36,.175,.055),rust*(.3+.5*run));
      float foot=smoothstep(.2,.0,vD.x+.08*run); tc=mix(tc,vec3(.55,.50,.41),foot*(.25+.55*max(vD.y,seep)));
      tc*=mix(vec3(1.),tint,.8)*(.30+.95*smoothstep(.05,.72,sl.z)); tc=mix(tc,vec3(.62,.71,.78)*(.8+.3*run),clamp(damp*uIce*1.3*smoothstep(.35,.6,run+.25*vD.x),0.,1.)); diffuseColor.rgb=tc;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.42,damp*(.4+.6*run)*(1.-uIce*.4));')
      .replace(
        '#include <normal_fragment_maps>',
        '{ vec3 T=normalize((viewMatrix*vec4(vT.x,0.,vT.y,0.)).xyz), B=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; T=normalize(T-normal*dot(T,normal)); B=normalize(B-normal*dot(B,normal)+1e-4); normal=normalize(normal-.8*(sl.x*T+sl.y*B)); }',
      )
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=.35+.65*smoothstep(.05,.7,sl.z);');
  };
  const me = new THREE.Mesh(geo, m);
  me.name = 'travertine';
  me.castShadow = me.receiveShadow = true;
  g.engine.view.divide(me);
  return { mesh: me, flows };
}
export interface Flow {
  rims: Rim[];
  at: number;
  w: number;
  seed: number;
  dam: number;
}
/** Sheets of water: thin over the crest, torn into strands on the way down. Wants the ground of the crest to be loaded. */
export function falls(g: Game, flows: Flow[]) {
  const p: number[] = [],
    uv: number[] = [],
    a: number[] = [],
    ix: number[] = [],
    spots: { x: number; y: number; z: number; w: number }[] = [];
  for (const f of flows) {
    const c = f.rims.findIndex((r) => r.at >= f.at),
      mid = f.rims[Math.max(0, c)],
      half = f.w,
      L = f.rims.filter((r) => Math.abs(r.s - mid.s) < half);
    if (f.w > 8) spots.push({ x: mid.x + mid.ox * 3, y: mid.t, z: mid.z + mid.oz * 3, w: f.w });
    if (isCascade(f)) continue;
    // veils and strands of different width with dry rock between them
    for (let s = -half, k = 0; s < half; k++) {
      const w = 0.5 + 4.2 * hash(f.seed + k * 3.1) ** 2.2,
        gap = 0.3 + 3.4 * hash(f.seed + k * 7.7) ** 1.8,
        from = mid.s + s,
        S = L.filter((r) => r.s >= from - 0.01 && r.s <= from + w + 0.49);
      s += w + gap;
      if (S.length < 2) continue;
      const power = 0.45 + 0.55 * hash(f.seed + k),
        rows = 6 + ROWS;
      S.forEach((r, i) => {
        const o = p.length / 3,
          h = Math.max(0.5, r.y + 0.3 - r.t),
          u = i / (S.length - 1);
        for (let q = 0; q < rows; q++) {
          let e: number, y: number, v: number;
          if (q < 6) {
            /* over the crest */ e = -8.6 + (q / 5) * 8.7;
            y = g.world.heightAt(r.x + r.ox * e, r.z + r.oz * e) + 0.035;
            if (y > r.y + 0.6 || y < r.y - 0.5) y = r.y + 0.16;
            v = 1 + (5 - q) * 0.1;
          } else {
            v = 1 - (q - 6) / (ROWS - 1);
            e =
              Math.max(reach(r, v, h, 1 + f.dam), reach(r, v, h, 1 + f.dam, r.s - 0.5), reach(r, v, h, 1 + f.dam, r.s + 0.5)) +
              0.16 +
              0.35 * power * Math.sin(Math.min(1, (1 - v) * 1.4) * Math.PI) * smooth(0, 0.2, 1 - v);
            y = r.t - 0.5 + v * (h + 0.42);
          }
          p.push(r.x + r.ox * e, y, r.z + r.oz * e);
          uv.push(r.s, Math.max(0, 1 - v) * h + (q < 6 ? -(5 - q) * 1.7 : 0));
          a.push(u, v, power);
        }
        if (i) {
          const b = o - rows;
          for (let q = 0; q < rows - 1; q++) ix.push(b + q, b + q + 1, o + q, o + q, b + q + 1, o + q + 1);
        }
      });
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aF', new THREE.Float32BufferAttribute(a, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.name = 'falls';
  m.onBeforeCompile = (s) => {
    s.uniforms.uIce = ice;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aF; varying vec3 vF; varying vec2 vS;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=aF; vS=uv;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
      varying vec3 vF; varying vec2 vS; uniform float uIce,gTime; float fh(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float fn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+1.),f.x),f.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
      /* falling water speeds up: equal steps of time are longer steps of way further down */
      float dn=max(vS.y,0.), tt=gTime*(1.-uIce), fall=sqrt(dn*.35+.05)*2.6-tt*3.1; float st=fn(vec2(vS.x*5.,fall*1.1))*.45+fn(vec2(vS.x*13.,fall*2.3+3.))*.35+fn(vec2(vS.x*31.,fall*4.1))*.2; /* it falls apart into lace on the way down */ st=mix(st,fn(vec2(vS.x*9.+dn*.3,fall*3.4))*.5+fn(vec2(vS.x*22.-dn*.4,fall*6.))*.5,.55*smoothstep(1.,6.,dn)); float thin=fn(vec2(vS.x*2.1,3.+dn*.12));
      float rag=(fn(vec2(vF.z*40.+vF.x*3.,dn*.8-tt*.6))-.5)*.34; float side=smoothstep(0.,.2,vF.x+rag*step(.0,.5-vF.x))*smoothstep(1.,.8,vF.x-rag*step(.5,vF.x)); float torn=smoothstep(.46,.74,st+.26*(vF.z-.5)+.34*(thin-.2)+.10*(vF.y-.6)); float top=step(1.0001,vF.y); float al=mix(torn*side*(.4+.55*vF.z),.30*side+.22*smoothstep(.55,.8,fn(vec2(vS.x*3.,vS.y*1.2-tt*1.4))),top); al*=smoothstep(1.52,1.3,vF.y); al*=1.-.2*smoothstep(.9,1.,vF.y)*(1.-uIce); /* thin where it slips over the lip */ float brk=smoothstep(.45,.75,fn(vec2(vS.x*1.4,vS.y*.8+20.))); /* ledges tear the water into foam and leave rock bare below them */ al*=mix(1.,.35+.9*fn(vec2(vS.x*7.,fall*3.+vS.y)),brk*(1.-uIce)*(1.-top));
      float foam=smoothstep(.12,.0,vF.y); al=mix(al,side*(.55+.45*st),foam); diffuseColor.rgb=mix(vec3(.74,.79,.80),vec3(1.12,1.13,1.13),smoothstep(.35,.7,st)+foam*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.40,.40),top*.7); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.72,.80)*(.75+.5*st),uIce); diffuseColor.a=clamp(mix(al,max(al,side*.9),uIce),0.,.96);`,
      );
  };
  const me = new THREE.Mesh(geo, m);
  me.name = 'falls';
  me.receiveShadow = true;
  me.renderOrder = 6;
  return { mesh: me, spots };
}
/** Pale flats below the falls, where the milky water spreads and leaves its lime. Wants the ground there to be loaded. */
export function flats(g: Game, flows: Flow[]) {
  const w = g.world,
    p: number[] = [],
    a: number[] = [],
    ix: number[] = [],
    up: number[] = [],
    WIDE = 42,
    DEEP = 32,
    ST = 1.5;
  for (const f of flows) {
    if (f.w < 8) continue;
    const mid = f.rims.find((r) => r.at >= f.at) ?? f.rims[0],
      n = Math.round((WIDE * 2) / ST),
      m = Math.round(DEEP / ST),
      o = p.length / 3,
      sx = mid.oz,
      sz = -mid.ox;
    for (let k = 0; k <= m; k++)
      for (let i = 0; i <= n; i++) {
        const u = -WIDE + i * ST,
          v = 0.6 + k * ST,
          x = mid.x + sx * u + mid.ox * v,
          z = mid.z + sz * u + mid.oz * v,
          y = w.heightAt(x, z),
          low = smooth(mid.t + 2.2, mid.t + 1, y);
        p.push(x, y + 0.045, z);
        const e = 0.7,
          nx = w.heightAt(x - e, z) - w.heightAt(x + e, z),
          nz = w.heightAt(x, z - e) - w.heightAt(x, z + e),
          l = Math.hypot(nx, 2 * e, nz);
        up.push(nx / l, (2 * e) / l, nz / l);
        a.push((1 - smooth(0.45, 1, Math.hypot(u / WIDE, (v / DEEP) * 0.95))) * low);
      }
    for (let k = 0; k < m; k++)
      for (let i = 0; i < n; i++) {
        const q = o + k * (n + 1) + i,
          r = q + n + 1;
        if (Math.max(a[q], a[q + 1], a[r], a[r + 1]) <= 0) continue;
        ix.push(q, r, q + 1, q + 1, r, r + 1);
      }
  }
  const pos = Float32Array.from(p);
  {
    const A = new THREE.Vector3(),
      B = new THREE.Vector3(),
      C = new THREE.Vector3();
    for (let t = 0; t < ix.length; t += 3) {
      A.fromArray(pos, ix[t] * 3);
      B.fromArray(pos, ix[t + 1] * 3).sub(A);
      C.fromArray(pos, ix[t + 2] * 3).sub(A);
      if (B.z * C.x - B.x * C.z < 0) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]];
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
  geo.setAttribute('aA', new THREE.Float32BufferAttribute(a, 1));
  geo.setIndex(ix);
  geo.computeBoundingSphere();
  const m = new THREE.MeshStandardMaterial({
    roughness: 0.6,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
  });
  m.name = 'lime_flats';
  m.userData.snow = true;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aA; varying float vA; varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aA; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying float vA; varying vec3 vW; uniform float gTime; float lh(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float ln(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(lh(i),lh(i+vec2(1,0)),f.x),mix(lh(i+vec2(0,1)),lh(i+1.),f.x),f.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        `float n1=ln(vW.xz*.32)*.55+ln(vW.xz*.95+5.)*.3+ln(vW.xz*3.1)*.15, rill=smoothstep(.075,.02,abs(ln(vW.xz*.21+.5*ln(vW.xz*.7))-.5)); float cov=smoothstep(.30,.62,vA*1.05+(n1-.5)*.75); diffuseColor.rgb=mix(vec3(.37,.32,.235),vec3(.56,.52,.42),n1)*(.9+.2*ln(vW.xz*9.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.35,.315)*(.85+.3*ln(vW.xz*2.+vec2(gTime*.6,0.))),rill*.85); diffuseColor.a=cov*.94;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.75,.12,max(rill,.45*smoothstep(.5,.75,ln(vW.xz*.5+9.))));');
  };
  const me = new THREE.Mesh(geo, m);
  me.name = 'lime_flats';
  me.receiveShadow = true;
  me.renderOrder = 4;
  return me;
}
/** Spray at the foot of the falls: soft dots that rise, drift and fade, all of it worked out on the graphics card. */
export function mist(flows: Flow[]) {
  const N = 54,
    at: number[] = [],
    seed: number[] = [];
  for (const f of flows)
    for (let i = 0; i < N; i++) {
      const k = hash(f.seed * 3.1 + i),
        L = f.rims.filter((r) => Math.abs(r.at - f.at) * 2 < f.w),
        r = L[Math.floor(k * L.length)];
      if (!r) continue;
      const e = 1.4 + r.o[0] + 1.5 * hash(i + 0.5);
      at.push(r.x + r.ox * e, r.t + 0.1, r.z + r.oz * e);
      seed.push(hash(i * 1.7 + f.seed), 0.7 + 1.3 * hash(i * 2.3 + 5), r.ox, r.oz);
    }
  const q = new THREE.PlaneGeometry(1, 1),
    geo = new THREE.InstancedBufferGeometry();
  geo.index = q.index;
  geo.setAttribute('position', q.attributes.position);
  geo.setAttribute('uv', q.attributes.uv);
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
  geo.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
  geo.instanceCount = at.length / 3;
  const box = new THREE.Box3().setFromArray(at);
  geo.boundingSphere = box.expandByScalar(5).getBoundingSphere(new THREE.Sphere());
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  m.name = 'spray';
  m.onBeforeCompile = (s) => {
    s.uniforms.uIce = ice;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aP; attribute vec4 aS; uniform float gTime; varying vec3 vM;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
      .replace(
        '#include <begin_vertex>',
        `float u=fract(gTime*(.22+.16*aS.x)+aS.x*7.); float big=aS.y*(.6+1.5*u); vec3 mid=aP+vec3(aS.z,0.,aS.w)*u*1.6+vec3(0.,u*(1.5-u)*aS.y*1.5,0.); vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vM=vec3(uv-.5,smoothstep(0.,.15,u)*(1.-u)*(1.-u)); vec3 transformed=mid+(R*position.x+U*position.y)*big;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vM; uniform float uIce;')
      .replace('#include <map_fragment>', 'float rr=dot(vM.xy,vM.xy)*4.; diffuseColor.a=.34*exp(-rr*3.2)*smoothstep(1.,.6,rr)*vM.z*(1.-uIce);');
  };
  const me = new THREE.Mesh(geo, m);
  me.name = 'spray';
  me.renderOrder = 7;
  return me;
}
