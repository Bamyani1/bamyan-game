/** The walls of travertine that hold the lakes: lime from the water built them. Hanging curtains, dark where water seeps, moss at the lip, pale flats at the foot; and the falls that run over them. */
import * as THREE from 'three';
import type { Game } from '../../core/types'; import { divide } from '../../core/parts';
import { ice } from './water'; import type { AmirJson, Dam } from './data';
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const n1 = (x: number) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; }, n2 = (x: number, y: number) => { const k = Math.floor(y), f = y - k, u = f * f * (3 - 2 * f); return n1(x + k * 57.3) * (1 - u) + n1(x + (k + 1) * 57.3) * u; };
/** Crest of one dam as a smooth line with even steps. o: outwards, away from the lake. */
export interface Rim { x: number; z: number; ox: number; oz: number; /** metres from its start */ s: number; /** foot */ t: number; /** crest */ y: number; /** point of the file */ at: number }
export function rimOf(d: Dam, lake: number[], step: number): Rim[] {
  const n = d.p.length / 2, X = (i: number) => d.p[Math.max(0, Math.min(n - 1, i)) * 2], Z = (i: number) => d.p[Math.max(0, Math.min(n - 1, i)) * 2 + 1], soft = (f: (i: number) => number, i: number) => (f(i - 2) + 2 * f(i - 1) + 3 * f(i) + 2 * f(i + 1) + f(i + 2)) / 9; const len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(X(i) - X(i - 1), Z(i) - Z(i - 1)));
  const inside = (x: number, z: number) => { let c = false; for (let a = 0, b = lake.length - 2; a < lake.length; b = a, a += 2) if (lake[a + 1] > z !== lake[b + 1] > z && x < ((lake[b] - lake[a]) * (z - lake[a + 1])) / (lake[b + 1] - lake[a + 1]) + lake[a]) c = !c; return c; };
  let vote = 0; for (let i = 3; i < n - 3; i += 5) { const dx = X(i + 2) - X(i - 2), dz = Z(i + 2) - Z(i - 2), l = Math.hypot(dx, dz) || 1; for (const e of [8, 14, 22]) vote += (inside(X(i) + (dz / l) * e, Z(i) - (dx / l) * e) ? -1 : 0) + (inside(X(i) - (dz / l) * e, Z(i) + (dx / l) * e) ? 1 : 0); }
  const sg = vote >= 0 ? 1 : -1, out: Rim[] = []; for (let s = 0, i = 0; s <= len[n - 1]; s += step) { while (i < n - 2 && len[i + 1] < s) i++; const f = Math.min(1, (s - len[i]) / (len[i + 1] - len[i] || 1)), mix = (q: (i: number) => number) => soft(q, i) * (1 - f) + soft(q, i + 1) * f, dx = soft(X, i + 3) - soft(X, i - 2), dz = soft(Z, i + 3) - soft(Z, i - 2), l = Math.hypot(dx, dz) || 1; out.push({ x: mix(X), z: mix(Z), ox: (dz / l) * sg, oz: (-dx / l) * sg, s, t: mix((k) => d.t[Math.max(0, Math.min(n - 1, k))]), y: d.y, at: i + f }); } return out;
}
const ROWS = 18;
/** How far the curtain stands out at a height (1 lip, 0 foot): a lip that hangs over, buttresses and flutes, and a skirt of flowstone below. */
function reach(s: number, v: number, h: number, seed: number) {
  const big = n1(s / 7.5 + seed * 31), mid = n1(s / 2.6 + seed * 17 + 4 * n1(v * 1.3 + s * 0.05)), flute = Math.abs(Math.sin(s * 2.4 + 2.2 * n1(s * 0.6 + seed) + 0.5 * Math.sin(v * 5)));
  const skirt = (1 - v) * (1 - v) * (1.2 + 0.07 * h) + (1 - v) * 1.25, lip = 0.55 * smooth(0.62, 0.9, v) * (1 - 0.55 * smooth(0.94, 1, v)), body = (big * 1.5 + mid * 0.55 + flute * 0.24) * (0.35 + 0.65 * Math.sin(Math.min(1, v * 1.12) * Math.PI) ** 0.6), rough = (n2(s * 1.7 + seed * 9, v * h * 0.8) - 0.5) * 0.35; return 0.45 + skirt + lip + body * Math.min(1, h / 6) + rough;
}
export function walls(g: Game, J: AmirJson, map: { col: THREE.Texture | null; nor: THREE.Texture | null }) {
  const p: number[] = [], uv: number[] = [], a: number[] = [], ix: number[] = [], key: number[] = []; let part = 0; const flows: Flow[] = [];
  J.dams.forEach((d, n) => {
    const R = rimOf(d, J.lakes[d.lake].p, 0.5), end = R[R.length - 1].s, falls = J.falls.filter((f) => f.dam === n);
    /** 0..1: water runs here, from the falls and from seeps between them */ const wet = (r: Rim) => { let q = 0.55 * smooth(0.55, 0.85, n1(r.s / 5.3 + n * 7)); for (const f of falls) q = Math.max(q, 1 - smooth(f.w * 0.45, f.w * 0.9, Math.abs(r.at - f.at) * 2)); return q; };
    R.forEach((r, i) => {
      const o = p.length / 3, h = Math.max(0.3, r.y + 0.3 - r.t), fade = smooth(0, 5, Math.min(r.s, end - r.s)), w = wet(r); for (let k = -2; k < ROWS; k++) { const v = k < 0 ? 1 : 1 - k / (ROWS - 1), e = k === -2 ? -1.1 : k === -1 ? 0.1 : reach(r.s, v, h, n + 1) * fade, y = k === -2 ? r.y - 0.1 : k === -1 ? r.y + 0.26 : r.t - 0.5 + v * (h + 0.38); p.push(r.x + r.ox * e, y, r.z + r.oz * e); uv.push(r.s, v * h); a.push(v, w, fade); }
      if (i) { const S = ROWS + 2, b = o - S, q = part + Math.floor(i / 64); for (let k = 0; k < S - 1; k++) { ix.push(b + k, b + k + 1, o + k, o + k, b + k + 1, o + k + 1); key.push(q, q); } }
    }); part += Math.floor(R.length / 64) + 1; for (const f of falls) flows.push({ rims: R, at: f.at, w: f.w, seed: n * 40 + f.at, dam: n });
  });
  // the winding must face away from the lake, whichever way the crest was mapped
  { const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let o = 0; for (const d of J.dams) { const R = rimOf(d, J.lakes[d.lake].p, 0.5), S = ROWS + 2, m = (R.length - 1) * (S - 1) * 6, i = R.length >> 1, q = o + (i - 1) * (S - 1) * 6 + 10 * 6; A.fromArray(p, ix[q] * 3); B.fromArray(p, ix[q + 1] * 3).sub(A); C.fromArray(p, ix[q + 2] * 3).sub(A); B.cross(C); if (B.x * R[i].ox + B.z * R[i].oz < 0) for (let t = o; t < o + m; t += 3) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]; o += m; } }
  const pos = Float32Array.from(p), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aD', new THREE.Float32BufferAttribute(a, 3)); geo.setIndex(ix); geo.computeVertexNormals(); { const r = divide(pos, ix, [ix.length], Uint16Array.from(key), part + 1); geo.setIndex(new THREE.BufferAttribute(r.i, 1)); geo.userData.parts = r.parts; } geo.computeBoundingSphere();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, map: map.col, normalMap: map.nor, normalScale: new THREE.Vector2(1.1, 1.1) }); m.name = 'travertine';
  m.onBeforeCompile = (s) => {
    s.uniforms.uIce = ice; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aD; varying vec3 vD; varying vec2 vS;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvD=aD; vS=uv;\n#ifdef USE_MAP\nvMapUv=uv/vec2(3.6,5.2);\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv=uv/vec2(3.6,5.2);\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec3 vD; varying vec2 vS; uniform float uIce,gTime; float th(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float tn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+1.),f.x),f.y); }`)
      .replace('#include <map_fragment>', /* glsl */ `
      float grit=.5; 
      #ifdef USE_MAP
      grit=dot(texture2D(map,vMapUv).rgb,vec3(.33)); float g2=dot(texture2D(map,vMapUv*3.7+.3).rgb,vec3(.33)); grit=mix(grit,g2,.4);
      #endif
      float sway=tn(vS*vec2(.5,.25))*1.2, run=tn(vec2((vS.x+sway*.35)*2.6,vS.y*.16))*.55+tn(vec2((vS.x+sway*.2)*8.5,vS.y*.5))*.3+tn(vec2(vS.x*22.,vS.y*1.3))*.15; /* everything on this wall runs downwards */
      float band=tn(vec2(vS.x*.12,vS.y*2.1+tn(vS*vec2(.3,.6))*1.5)); float damp=clamp(vD.y*1.15+(run-.5)*1.1*step(.02,vD.y),0.,1.);
      vec3 dry=mix(vec3(.30,.225,.145),vec3(.50,.415,.30),run)*(.82+.36*band); vec3 soak=mix(vec3(.050,.042,.030),vec3(.155,.112,.066),run); vec3 tc=mix(dry,soak,damp*smoothstep(.0,.25,vD.x+.15));
      float lime=smoothstep(.62,.8,run+.14*band)*(.35+.65*(1.-vD.x)); tc=mix(tc,vec3(.62,.585,.49),lime*.7); /* fresh lime */
      float moss=smoothstep(.40,.72,tn(vec2(vS.x*.9,vS.y*.45+7.))*.6+run*.4)*(smoothstep(.45,.98,vD.x)*.9+.35*vD.y)*(.25+.75*max(vD.y,smoothstep(.55,.75,tn(vec2(vS.x*.17,3.))))); tc=mix(tc,mix(vec3(.045,.075,.018),vec3(.13,.17,.045),run),clamp(moss,0.,1.)*.85);
      float foot=smoothstep(.16,.0,vD.x+.06*run); tc=mix(tc,vec3(.56,.525,.44),foot*(.3+.5*vD.y));
      tc*=.55+.9*grit; tc=mix(tc,vec3(.62,.71,.78)*(.8+.3*run),clamp(damp*uIce*1.3*smoothstep(.35,.6,run+.25*vD.x),0.,1.)); diffuseColor.rgb=tc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.3,damp*(.5+.5*run));');
  };
  const me = new THREE.Mesh(geo, m); me.name = 'travertine'; me.castShadow = me.receiveShadow = true; g.engine.view.divide(me); return { mesh: me, flows };
}
export interface Flow { rims: Rim[]; at: number; w: number; seed: number; dam: number }
/** Sheets of water: thin over the crest, torn into strands on the way down. Wants the ground of the crest to be loaded. */
export function falls(g: Game, flows: Flow[]) {
  const p: number[] = [], uv: number[] = [], a: number[] = [], ix: number[] = [], spots: { x: number; y: number; z: number; w: number }[] = [];
  for (const f of flows) {
    const c = f.rims.findIndex((r) => r.at >= f.at), mid = f.rims[Math.max(0, c)], half = f.w, L = f.rims.filter((r) => Math.abs(r.s - mid.s) < half); spots.push({ x: mid.x + mid.ox * 3, y: mid.t, z: mid.z + mid.oz * 3, w: f.w });
    // strands of different width with dry rock between them
    for (let s = -half, k = 0; s < half; k++) {
      const w = 0.7 + 2.6 * hash(f.seed + k * 3.1) ** 1.6, gap = 0.25 + 1.5 * hash(f.seed + k * 7.7) ** 2, from = mid.s + s, S = L.filter((r) => r.s >= from - 0.01 && r.s <= from + w + 0.49); s += w + gap; if (S.length < 2) continue; const power = 0.45 + 0.55 * hash(f.seed + k), rows = 26;
      S.forEach((r, i) => { const o = p.length / 3, h = Math.max(0.5, r.y + 0.3 - r.t), u = i / (S.length - 1); for (let q = 0; q < rows; q++) { let e: number, y: number, v: number; if (q < 6) { /* over the crest */ e = -8.6 + (q / 5) * 8.7; y = g.world.heightAt(r.x + r.ox * e, r.z + r.oz * e) + 0.035; if (y > r.y + 0.6 || y < r.y - 0.5) y = r.y + 0.16; v = 1 + (5 - q) * 0.1; } else { v = 1 - (q - 6) / (rows - 7); e = reach(r.s, v, h, 1 + f.dam) + 0.12 + 0.5 * power * Math.sin(Math.min(1, (1 - v) * 1.4) * Math.PI) * smooth(0, 0.2, 1 - v); y = r.t - 0.25 + v * (h + 0.2); } p.push(r.x + r.ox * e, y, r.z + r.oz * e); uv.push(r.s, Math.max(0, 1 - v) * h + (q < 6 ? -(5 - q) * 1.7 : 0)); a.push(u, v, power); } if (i) { const b = o - rows; for (let q = 0; q < rows - 1; q++) ix.push(b + q, b + q + 1, o + q, o + q, b + q + 1, o + q + 1); } });
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aF', new THREE.Float32BufferAttribute(a, 3)); geo.setIndex(ix); geo.computeVertexNormals(); geo.computeBoundingSphere();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'falls';
  m.onBeforeCompile = (s) => {
    s.uniforms.uIce = ice; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aF; varying vec3 vF; varying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=aF; vS=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec3 vF; varying vec2 vS; uniform float uIce,gTime; float fh(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float fn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+1.),f.x),f.y); }`)
      .replace('#include <map_fragment>', /* glsl */ `
      /* falling water speeds up: equal steps of time are longer steps of way further down */
      float dn=max(vS.y,0.), tt=gTime*(1.-uIce), fall=sqrt(dn*.35+.05)*2.6-tt*3.1; float st=fn(vec2(vS.x*5.,fall*1.1))*.45+fn(vec2(vS.x*13.,fall*2.3+3.))*.35+fn(vec2(vS.x*31.,fall*4.1))*.2; float thin=fn(vec2(vS.x*2.1,3.+dn*.12));
      float side=smoothstep(0.,.16,vF.x)*smoothstep(1.,.84,vF.x); float torn=smoothstep(.30,.62,st+.28*(vF.z-.5)+.18*thin+.14*(vF.y-.6)); float top=step(1.0001,vF.y); float al=mix(torn*side*(.4+.55*vF.z),.30*side+.22*smoothstep(.55,.8,fn(vec2(vS.x*3.,vS.y*1.2-tt*1.4))),top); al*=smoothstep(1.52,1.3,vF.y);
      float foam=smoothstep(.12,.0,vF.y); al=mix(al,side*(.55+.45*st),foam); diffuseColor.rgb=mix(vec3(.50,.58,.60),vec3(.86,.89,.90),smoothstep(.35,.75,st)+foam*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.40,.40),top*.7); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.72,.80)*(.75+.5*st),uIce); diffuseColor.a=clamp(mix(al,max(al,side*.9),uIce),0.,.96);`);
  };
  const me = new THREE.Mesh(geo, m); me.name = 'falls'; me.receiveShadow = true; me.renderOrder = 6; return { mesh: me, spots };
}
/** Pale flats below the falls, where the milky water spreads and leaves its lime. Wants the ground there to be loaded. */
export function flats(g: Game, flows: Flow[]) {
  const w = g.world, p: number[] = [], a: number[] = [], ix: number[] = [], up: number[] = [], WIDE = 30, DEEP = 24, ST = 1.5;
  for (const f of flows) {
    const mid = f.rims.find((r) => r.at >= f.at) ?? f.rims[0], n = Math.round((WIDE * 2) / ST), m = Math.round(DEEP / ST), o = p.length / 3, sx = mid.oz, sz = -mid.ox;
    for (let k = 0; k <= m; k++) for (let i = 0; i <= n; i++) { const u = -WIDE + i * ST, v = 0.6 + k * ST, x = mid.x + sx * u + mid.ox * v, z = mid.z + sz * u + mid.oz * v, y = w.heightAt(x, z), low = smooth(mid.t + 2.2, mid.t + 1, y); p.push(x, y + 0.045, z); const e = 0.7, nx = w.heightAt(x - e, z) - w.heightAt(x + e, z), nz = w.heightAt(x, z - e) - w.heightAt(x, z + e), l = Math.hypot(nx, 2 * e, nz); up.push(nx / l, (2 * e) / l, nz / l); a.push((1 - smooth(0.45, 1, Math.hypot(u / WIDE, (v / DEEP) * 0.95))) * low); }
    for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const q = o + k * (n + 1) + i, r = q + n + 1; if (Math.max(a[q], a[q + 1], a[r], a[r + 1]) <= 0) continue; ix.push(q, r, q + 1, q + 1, r, r + 1); }
  }
  const pos = Float32Array.from(p); { const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); for (let t = 0; t < ix.length; t += 3) { A.fromArray(pos, ix[t] * 3); B.fromArray(pos, ix[t + 1] * 3).sub(A); C.fromArray(pos, ix[t + 2] * 3).sub(A); if (B.z * C.x - B.x * C.z < 0) [ix[t + 1], ix[t + 2]] = [ix[t + 2], ix[t + 1]]; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3)); geo.setAttribute('aA', new THREE.Float32BufferAttribute(a, 1)); geo.setIndex(ix); geo.computeBoundingSphere();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); m.name = 'lime_flats';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aA; varying float vA; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aA; vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vA; varying vec3 vW; uniform float gTime; float lh(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float ln(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(lh(i),lh(i+vec2(1,0)),f.x),mix(lh(i+vec2(0,1)),lh(i+1.),f.x),f.y); }`)
      .replace('#include <map_fragment>', `float n1=ln(vW.xz*.32)*.55+ln(vW.xz*.95+5.)*.3+ln(vW.xz*3.1)*.15, rill=smoothstep(.045,.0,abs(ln(vW.xz*.21+.5*ln(vW.xz*.7))-.5)); float cov=smoothstep(.30,.62,vA*1.05+(n1-.5)*.75); diffuseColor.rgb=mix(vec3(.47,.43,.34),vec3(.68,.655,.57),n1)*(.9+.2*ln(vW.xz*9.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.60,.585),rill*.75); diffuseColor.a=cov*.94;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.75,.12,max(rill,.45*smoothstep(.5,.75,ln(vW.xz*.5+9.))));');
  };
  const me = new THREE.Mesh(geo, m); me.name = 'lime_flats'; me.receiveShadow = true; me.renderOrder = 4; return me;
}
