/** The old building on the north shore of Haibat and its quay. Place and outline are those of the open map (way 827681929); front, terrace and flagstones follow photos of 2019 to 2024. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../core/types';
import { noise } from '../../core/noise';
/** Middle of its front, which looks south over the water, and the ground it stands on. */
export const SHRINE = { x: 851.4, z: 18723.6, y: 423.42 };
const W = 7.15,
  DEEP = 9.8,
  HIGH = 9,
  /** the terrace: west, east, back and front edge from the middle of the front */ T = [-15.6, 15, -11, 10.4],
  FOOT = 415.35 - 0.4 - SHRINE.y;
/** kinds of surface in the shader */ const PLASTER = 0,
  STONE = 1,
  FLAGS = 2,
  PLAIN = 3,
  /** bars and rails, left out where they are thinner than a pixel */ THIN = 4,
  /** doors and windows */ HOLE = 5;
const tan = 0xd6c19c,
  pale = 0xe2dccb,
  dark = 0x17140f;
function put(g: THREE.BufferGeometry, c: number, kind: number, bare?: number[]) {
  if (bare) g.setAttribute('aW', new THREE.Float32BufferAttribute(bare, 1));
  const q = g.index ? g.toNonIndexed() : g,
    w = q.attributes.aW,
    n = q.attributes.position.count,
    a = new Float32Array(n * 4),
    k = new THREE.Color(c);
  for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b, kind + (w ? w.getX(i) * 0.45 : 0)], i * 4);
  q.setAttribute('aC', new THREE.BufferAttribute(a, 4));
  q.deleteAttribute('uv');
  q.deleteAttribute('aW');
  return q;
}
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number, kind = PLASTER) =>
  put(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c, kind);
/** An opening with a pointed arch: sill, half width, height to the shoulder and to the point. */
function arch<P extends THREE.Path>(p: P, x: number, y: number, w: number, h: number, top: number): P {
  p.moveTo(x - w, y);
  p.lineTo(x + w, y);
  p.lineTo(x + w, y + h);
  p.quadraticCurveTo(x + w * 0.92, y + h + (top - h) * 0.62, x, y + top);
  p.quadraticCurveTo(x - w * 0.92, y + h + (top - h) * 0.62, x - w, y + h);
  p.lineTo(x - w, y);
  return p;
}
const pane = (x: number, y: number, w: number, h: number, top: number, z: number, c: number, kind = HOLE) =>
  put(new THREE.ShapeGeometry(arch(new THREE.Shape(), x, y, w, h, top), 8).translate(0, 0, z), c, kind);
function house() {
  const L: THREE.BufferGeometry[] = [],
    f = new THREE.Shape();
  f.moveTo(-W, 0);
  f.lineTo(W, 0);
  f.lineTo(W, HIGH);
  f.lineTo(-W, HIGH);
  f.lineTo(-W, 0);
  f.holes.push(arch(new THREE.Path(), 0, 0.02, 2.5, 5.1, 7.5));
  for (const s of [-1, 1]) f.holes.push(arch(new THREE.Path(), s * 4.75, 0.05, 0.85, 2.1, 3), arch(new THREE.Path(), s * 4.75, 4.9, 0.72, 1, 1.75));
  L.push(put(new THREE.ExtrudeGeometry(f, { depth: 0.5, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.5), tan, PLASTER));
  L.push(box(-W, 0, -DEEP, W, HIGH - 0.45, -2.3, tan));
  for (const s of [-1, 1]) {
    L.push(box(Math.min(s * 2.5, s * W), 0, -2.3, Math.max(s * 2.5, s * W), HIGH - 0.45, -0.9, tan));
    L.push(pane(s * 4.75, 0.05, 0.85, 2.1, 3, -0.88, dark), pane(s * 4.75, 4.9, 0.72, 1, 1.75, -0.88, dark));
    /* bars of the windows */ for (const x of [-0.36, 0, 0.36]) L.push(box(s * 4.75 + x - 0.025, 4.9, -0.8, s * 4.75 + x + 0.025, 6.5, -0.76, pale, THIN));
    L.push(box(s * 4.75 - 0.72, 5.75, -0.8, s * 4.75 + 0.72, 5.8, -0.76, pale, THIN));
    /* shallow pillars beside the porch and at the corners */ for (const x of [2.95, W - 0.35])
      L.push(box(s * x - 0.35, 0, 0, s * x + 0.35, HIGH - 0.5, 0.16, tan));
  }
  /* inside the porch: a white wall, doors below, windows above a ledge */ L.push(
    pane(0, 0.02, 2.5, 5.1, 7.5, -2.27, pale, PLASTER),
    box(-2.5, 3.5, -2.3, 2.5, 3.72, -1.9, pale),
  );
  for (const x of [-1.35, 0, 1.35]) L.push(pane(x, 0.05, x ? 0.42 : 0.62, 2, 2.6, -2.25, x ? 0x4b5a55 : 0x3a2a1c), pane(x, 4, 0.42, 1.3, 1.9, -2.25, dark));
  L.push(box(-W - 0.12, HIGH - 0.5, -0.5, W + 0.12, HIGH - 0.3, 0.24, tan), box(-0.8, HIGH - 0.45, -2.6, 0.8, HIGH + 1.5, -1, pale), box(-0.95, HIGH + 1.5, -2.75, 0.95, HIGH + 1.65, -0.85, pale));
  /* the low room beside it under a roof of poles and brush */ L.push(
    box(W + 0.4, 0, -7.5, 13.6, 2.7, -2.4, tan),
    box(W + 0.1, 2.7, -7.9, 14, 2.95, 0.6, 0x6e5b40),
    pane(9.4, 0.05, 0.5, 1.5, 2, -2.38, dark),
    pane(11.8, 0.7, 0.45, 0.8, 1.2, -2.38, dark),
  );
  for (const x of [W + 0.5, 9.5, 11.6, 13.6]) L.push(put(new THREE.CylinderGeometry(0.07, 0.09, 2.7, 7).translate(x, 1.35, 0.3), 0x6b5136, PLAIN));
  return L;
}
function terrace() {
  const [w, e, n, s] = T,
    a = w + 3,
    b = e - 3.4,
    L = [
      box(w, FOOT, n, e, 0.06, s, 0x9a8a72, STONE),
      /* rendered blocks at the front corners, and a band of plaster along the foot */ box(w - 0.12, FOOT, s - 3.2, a, 1.15, s + 0.14, tan),
      box(b, FOOT, s - 3.2, e + 0.12, 1.35, s + 0.14, tan),
      box(a, FOOT, s - 0.5, b, -5.3, s + 0.1, tan),
      box(a, -0.2, s - 0.45, b, 0.16, s + 0.06, tan),
      pane(w + 5.4, -7.5, 0.55, 1.35, 1.9, s + 0.12, dark),
      pane(b - 1.4, -7.5, 0.5, 1.3, 1.8, s + 0.12, dark),
    ],
    bars: THREE.BufferGeometry[] = [],
    rail = (y: number) => box(a, y, s - 0.24, b, y + 0.045, s - 0.2, 0xb9bbb4, THIN);
  bars.push(rail(1.12), rail(0.32));
  for (let x = a + 0.15; x < b; x += 0.3) bars.push(box(x - 0.011, 0.3, s - 0.23, x + 0.011, 1.13, s - 0.21, 0xb9bbb4, THIN));
  return [L, bars];
}
/** Flagstones over the level ground along the water, where it is dry. */
function quay(g: Game, y: number) {
  const x0 = 812,
    z0 = 18734,
    NX = 76,
    NZ = 13,
    p: number[] = [],
    up: number[] = [],
    bare: number[] = [],
    ss = THREE.MathUtils.smoothstep,
    ix: number[] = [],
    h = (x: number, z: number) => g.world.heightAt(x, z);
  for (let k = 0; k <= NZ; k++)
    for (let i = 0; i <= NX; i++) {
      const x = x0 + i,
        z = z0 + k,
        q = h(x, z),
        /* right at the wall the slope behind it does not count */ s = Math.max(z, z0 + 1.2),
        n = new THREE.Vector3(h(x - 0.8, s) - h(x + 0.8, s), 1.6, h(x, s - 0.8) - h(x, s + 0.8)).normalize();
      p.push(x - SHRINE.x, q + 0.05 - SHRINE.y, z - SHRINE.z);
      up.push(n.x, n.y, n.z);
      bare.push(Math.max(1 - ss(h(x, s), y + 0.08, y + 0.3), ss(h(x, s), y + 0.9, y + 1.5), 1 - ss(n.y, 0.93, 0.975), ss(Math.abs(i - NX / 2), NX / 2 - 8, NX / 2)));
    }
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const a = k * (NX + 1) + i,
        b = a + NX + 1;
      if (Math.min(bare[a], bare[a + 1], bare[b], bare[b + 1]) < 1) ix.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  q.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
  q.setIndex(ix);
  return put(q, 0x969387, FLAGS, bare);
}
function look() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.94, name: 'shrine', userData: { snow: true } });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aC; varying vec4 vC; varying vec3 vP,vNo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=aC; vP=position; vNo=normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec4 vC; varying vec3 vP,vNo; ${noise('sn')} float sh(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        /* stones that touch: x distance to the gap, y a number of the stone, zw its cell */
        vec4 stones(vec2 p){ vec2 c=floor(p),f=p-c; float a=9.,b=9.,n=0.; vec2 w=c; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ vec2 o=vec2(float(i),float(j)); float d=length(o+vec2(sh(c+o),sh(c+o+31.))*.8+.1-f); if(d<a){ b=a; a=d; n=sh(c+o+7.); w=c+o; } else b=min(b,d); } return vec4(b-a,n,w); }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `vec3 an=abs(vNo); vec2 sp=an.y>.7?vP.xz:an.x>an.z?vP.zy:vP.xy; float sd=length(vViewPosition), sf=1.-smoothstep(25.,110.,sd); vec3 sc=vC.rgb;
        /* metres of wall under one pixel: finer patterns fade into their mean, else they shimmer when the view turns */ vec2 dx=dFdx(sp),dy=dFdy(sp),px=max(abs(dx),abs(dy)); float pm=max(px.x,px.y), sg=mix(sn(sp*.7),.5,smoothstep(.3,1.,pm))*.6+mix(sn(sp*3.1+4.),.5,smoothstep(.08,.25,pm))*.4;
        if(vC.w<.5) sc*=(.80+.36*sg)*(1.-mix(.22*smoothstep(.55,.8,sn(vec2(sp.x*1.9,sp.y*.23))),.05,smoothstep(.12,.4,pm))*(1.-an.y))*mix(1.,.92+.16*sn(sp*19.),1.-smoothstep(.02,.06,pm));
        else if(vC.w<1.5){ const vec2 K=vec2(2.6,5.2); dx*=K; dy*=K; vec2 e=dot(dx,dx)>dot(dy,dy)?dx:dy; float w=length(e),v=0.; int k=w>.12?5:1; /* at a slant the mean of five places across the pixel */
          for(int i=0;i<k;i++){ vec4 q=stones(sp*K+.3*sg+(k>1?e*(float(i)-2.)*.2:vec2(0.))); v+=mix(.34,.72+.62*q.y,smoothstep(.02-w*.3,.16+w*.3,q.x)); }
          sc*=mix(.82,v/float(k),sf*(1.-smoothstep(.5,1.6,w)))*(.86+.28*sg); }
        else if(vC.w<2.5){ if(vC.w-2.>.14+.22*sn(sp*2.1+7.)) discard; vec4 q=stones(sp*1.9+.25*sg); float vein=sn(q.zw*.09+3.)*.7+sn(q.zw*.22)*.3; /* whole dark stones laid in branching bands */ sc=mix(sc,vec3(.15,.17,.185),.8*step(.5,vein)*step(vein,.57))*mix(1.,mix(.70,.84+.3*q.y,smoothstep(.02-1.9*pm,.09+1.9*pm,q.x)),sf*(1.-smoothstep(.12,.35,pm)))*(.88+.24*sg); }
        else if(vC.w>4.5) sc=mix(sc,vec3(.36,.29,.2),.75*smoothstep(150.,700.,sd));
        else if(vC.w>3.5&&sd>45.+45.*sh(floor(sp/.3+.5))) discard;
        diffuseColor.rgb*=sc;`,
      );
  };
  return m;
}
/** Wants the ground there to be loaded. */
export function shrine(g: Game, water: number) {
  const [walls, bars] = terrace(),
    me = new THREE.Mesh(mergeGeometries([...house(), ...walls, quay(g, water)])!, look()),
    railing = new THREE.Mesh(mergeGeometries(bars)!, me.material),
    { x, y, z } = SHRINE,
    [w, e, n, s] = T,
    solid = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
      g.physics.stream(x + (x0 + x1) / 2, z + (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2, () =>
        g.physics.boxDesc(x + (x0 + x1) / 2, y + (y0 + y1) / 2, z + (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2),
      );
  me.name = 'shrine';
  me.position.set(x, y, z);
  me.castShadow = me.receiveShadow = railing.receiveShadow = true;
  me.add(railing);
  solid(w, FOOT, n, e, 0.06, s);
  solid(-W, 0, -DEEP, W, HIGH, -2.3);
  for (const q of [-1, 1]) solid(Math.min(q * 2.5, q * W), 0, -2.3, Math.max(q * 2.5, q * W), HIGH, 0.1);
  solid(W + 0.4, 0, -7.5, 13.6, 2.9, -2.4);
  solid(w, 0, s - 3.2, w + 3, 1.15, s);
  solid(e - 3.4, 0, s - 3.2, e, 1.35, s);
  solid(w + 3, 0, s - 0.3, e - 3.4, 1.15, s - 0.1);
  /** With the light from the south the railing shades the terrace beside it. From the north its shadow falls on the shore eight metres and more below, where the sun, half a degree wide, blurs such thin bars away. */
  return { me, update: () => void (railing.castShadow = g.sky.lightDir.z > 0) };
}
