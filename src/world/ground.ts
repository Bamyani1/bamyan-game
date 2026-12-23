import * as THREE from 'three';
import type { Game, System } from '../core/types';
/** Road surfaces and river water, draped over the terrain. */
const NOISE = `float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}`;
class Strip { p: number[] = []; uv: number[] = []; a: number[] = []; ix: number[] = []; geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(this.a, 2)); g.setIndex(this.ix); g.computeVertexNormals(); return g; } }
export function create(g: Game): System {
  const root = new THREE.Group(); root.name = 'ground'; const pieces: THREE.Mesh[] = [];
  const roads = async () => {
    const w = g.world, cells = new Map<string, Strip>(); const near = (x: number, z: number) => { for (const b of w.j.bridges) { const d = Math.hypot(x - b.x, z - b.z); if (d < b.len / 2 - 1.5) return true; } return false; };
    for (const r of w.j.roads) {
      if (r.w < 3) continue; const n = r.p.length / 3, hw = r.w / 2, P: [number, number][] = []; for (let i = 0; i < n; i++) { P.push([r.p[i * 3], r.p[i * 3 + 2]]); if (i < n - 1) P.push([(r.p[i * 3] + r.p[i * 3 + 3]) / 2, (r.p[i * 3 + 2] + r.p[i * 3 + 5]) / 2]); }
      // Paved pieces overlap where they meet, so no gap shows, also at an angle.
      if (r.paved && P.length > 1) { const past = (a: [number, number], b: [number, number]): [number, number] => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + ((a[0] - b[0]) / l) * hw * 0.7, a[1] + ((a[1] - b[1]) / l) * hw * 0.7]; }; P.unshift(past(P[0], P[1])); P.push(past(P[P.length - 1], P[P.length - 2])); }
      const off = [-hw - 0.9, -hw + 0.15, -hw * 0.45, 0, hw * 0.45, hw - 0.15, hw + 0.9]; let L = 0, key = '', s!: Strip, prev = -1;
      // Raise the road over bumps that lie between its points, by at most 30 cm.
      const side = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
      const at = (i: number, d: number) => [P[i][0] + side[i][0] * d, P[i][1] + side[i][1] * d]; const Y = P.map((_, i) => off.map((d) => { const q = at(i, d); return w.heightAt(q[0], q[1]); })), up = P.map(() => off.map(() => 0));
      for (let i = 0; i + 1 < P.length; i++) for (let c = 0; c < 7; c++) for (const f of [0, 0.5]) { if (f && c === 6) continue; const d = f ? (off[c] + off[c + 1]) / 2 : off[c], e = f ? c + 1 : c, A = at(i, d), B = at(i + 1, d), y0 = (Y[i][c] + Y[i][e]) / 2, y1 = (Y[i + 1][c] + Y[i + 1][e]) / 2;
        for (let t = 0; t < 1; t += 0.1) { const over = Math.min(0.3, 0.012 + w.heightAt(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t) - y0 - (y1 - y0) * t); if (over > 0.014) for (const j of [i, i + 1]) for (const k of [c, e]) up[j][k] = Math.max(up[j][k], over); } }
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
        const ring = (q: Strip) => { const o = q.p.length / 3; const hide = near(P[i][0], P[i][1]) ? 0 : 1; const end = Math.min(1, Math.min(i, P.length - 1 - i) / (r.paved ? 1 : 1.5) + (r.paved ? 0 : 0.4)); off.forEach((d, k) => { const x = P[i][0] + nx * d, z = P[i][1] + nz * d; q.p.push(x, Y[i][k] + up[i][k] + (r.paved ? 0.01 : 0.006), z); q.uv.push(d, L); q.a.push((k === 0 || k === 6 ? 0 : 1) * hide * end, Math.abs(d) / hw); }); return o; };
        const k = `${Math.floor(P[i][0] / 256)},${Math.floor(P[i][1] / 256)},${r.paved ? 1 : 0}`; const link = (q: Strip, u: number, v: number) => { for (let c = 0; c < 6; c++) q.ix.push(u + c, u + c + 1, v + c, u + c + 1, v + c + 1, v + c); };
        if (prev >= 0) { const o = ring(s); link(s, prev, o); prev = o; } if (k !== key || prev < 0) { key = k; if (!cells.has(k)) cells.set(k, new Strip()); s = cells.get(k)!; prev = ring(s); }
      }
    }
    const mk = async (name: string, paved: boolean) => {
      const m = await g.assets.pbr(name, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, tile: paved ? 5 : 4.2 }); if (!m.map) m.color.set(paved ? 0x5c5852 : 0x9a8062); m.name = 'road' + name; m.customProgramCacheKey = () => 'road' + paved;
      m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aEdge; varying vec2 vE; varying vec3 vRw; varying vec2 vRu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aEdge; vRw=position; vRu=uv; transformed.y+=.05*smoothstep(25.,80.,distance(cameraPosition,position)); /* lifted far away, where the ground mesh is coarser */');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vE; varying vec3 vRw; varying vec2 vRu; float tSmooth=0.; ${NOISE}`).replace('#include <map_fragment>', `#include <map_fragment>
          float d=length(cameraPosition-vRw); float n=gn(vRw.xz*.6)*.6+gn(vRw.xz*2.7)*.4; float big=gn(vRw.xz*.05); float e=vE.y;
          ${paved ? `float ax=abs(vRu.x), hw=ax/max(e,.02), nr=1.-smoothstep(45.,130.,d); float wide=step(3.4,hw); float tr=exp(-pow((ax-1.)/.36,2.))+wide*exp(-pow((ax-2.65)/.38,2.)); tr*=.55+.45*gn(vec2(vRu.x*2.,vRu.y*.16));
          vec3 dust=vec3(.335,.262,.183)*(.7+.55*n); float du=smoothstep(.66,1.02,e+(n-.5)*.6)+.3*smoothstep(.4,.8,big)*n*(1.-.7*tr)+.16*smoothstep(.45,.75,gn(vRw.xz*vec2(.22,.31)+7.));
          vec3 tar=diffuseColor.rgb*vec3(1.,.985,.955)*(.6+.32*big); tar*=1.-.24*tr; /* worn wheel paths */
          vec2 pc=floor(vec2(vRu.x/2.7+.5,vRu.y/5.5)), pf=fract(vec2(vRu.x/2.7+.5,vRu.y/5.5)); float ph=gh(pc+3.1), pw=.5-.22*gh(pc+9.), pl=.5-.3*gh(pc+5.); vec2 pe=vec2(pw,pl)-abs(pf-.5)-(gn(vRw.xz*3.)-.5)*.05; float inP=step(.84,ph)*smoothstep(0.,.02,min(pe.x,pe.y*2.)); float rim=step(.84,ph)*smoothstep(.045,.0,abs(min(pe.x,pe.y*2.)-.01)); tar=mix(tar,tar*mix(.55,.8,gh(pc+1.)),inP); tar*=1.-.45*rim*nr; /* repaired squares with a tar edge */
          vec2 cq=vRw.xz+.5*vec2(gn(vRw.xz*1.3),gn(vRw.zx*1.3+4.))+.09*vec2(gn(vRw.xz*9.),gn(vRw.zx*9.+4.)); float ck=smoothstep(.978,.996,1.-abs(gn(cq*.3)*2.-1.))*smoothstep(.45,.6,gn(vRw.xz*.21+5.))*(.5+.5*gn(vRw.xz*5.)); tar*=1.-.5*ck*nr; /* sealed cracks */
          float oil=smoothstep(.69,.83,gn(vRw.xz*1.15+11.))*(exp(-pow((e-.8)/.16,2.))*.8+.35*exp(-ax*ax)); tar*=1.-.5*oil; tSmooth=clamp(.5*tr+.45*inP+.8*oil+.6*ck*nr,0.,1.)*(1.-clamp(du,0.,1.));
          diffuseColor.rgb=mix(tar,dust,clamp(du,0.,.92)*.88);`
          : `float rut=exp(-pow((abs(vRu.x)-.85)/.3,2.)); diffuseColor.rgb*=(.78+.4*n)*(1.-.12*rut)*vec3(1.03,1.,.95);`}
          diffuseColor.a=smoothstep(.18,.72,vE.x+(n-.5)*.5*(1.-step(.995,vE.x)))*(1.-smoothstep(300.,430.,d));`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=.5; material.specularF90=.35;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor-.22*tSmooth,.35,1.);'); if (paved) m.normalScale.set(0.6, 0.6); };
      return m;
    };
    const [asphalt, dirt] = await Promise.all([mk('cracked_asphalt', true), mk('dirt_road', false)]); for (const [k, s] of cells) { if (!s.ix.length) continue; const me = new THREE.Mesh(s.geo(), k.endsWith('1') ? asphalt : dirt); me.receiveShadow = true; me.renderOrder = k.endsWith('1') ? 2 : 1; me.name = 'road'; me.geometry.computeBoundingSphere(); pieces.push(me); root.add(me); }
  };
  // The road shader is fully faded at 430 m, so pieces beyond that are not drawn.
  const cull = () => { for (const m of pieces) { const b = m.geometry.boundingSphere!; m.visible = b.center.distanceTo(g.camera.position) - b.radius < 435; } };
  const water = () => {
    const w = g.world; const m = new THREE.MeshStandardMaterial({ color: 0x5f7a6c, roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.8 }); m.name = 'water';
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aEdge; varying vec2 vE; varying vec2 vU; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aEdge; vU=uv; vW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vE; varying vec2 vU; varying vec3 vW; uniform float gTime; ${NOISE} float wv(vec2 p){ return gn(p)*.5+gn(p*2.3+7.)*.3+gn(p*5.1)*.2; }
        // Two offset copies fade into each other, so slow edges and fast middle never tear apart.
        float fl(vec2 p,float v){ float a=fract(gTime*.22),b=fract(gTime*.22+.5); return mix(wv(p-vec2(0.,v*a*4.5)),wv(p+vec2(5.2,1.3)-vec2(0.,v*b*4.5)),abs(a*2.-1.)); }
        float froth(vec2 p){ p+=.5*(vec2(gn(p*2.9),gn(p*2.9+17.3))-.5)+.16*(vec2(gn(p*8.3+3.),gn(p*8.3+29.))-.5); vec2 a=mat2(.8,-.6,.6,.8)*p,b=mat2(.42,.91,-.91,.42)*p; return smoothstep(.4,.72,gn(a*6.)*.42+gn(b*15.)*.33+gn(a.yx*31.)*.25+.4*(gn(b*2.3)-.5)); }
        float wh(vec2 p,float v){ return fl(p*1.1,v)+.16*wv(p*4.2-vec2(0.,gTime*1.9)); }`)
        .replace('#include <map_fragment>', `float dp=vE.x, wd=length(cameraPosition-vW), near=1.-smoothstep(15.,90.,wd); vec2 fp=vec2(vU.x+(gn(vU*.35)-.5)*1.5,vU.y*.6); float v=mix(.4,1.,smoothstep(.03,.35,dp)); float h0=wh(fp,v);
          float rf=smoothstep(.5,.74,gn(vW.xz*.075+3.)); float br=gn(mat2(.8,-.6,.6,.8)*(fp*vec2(8.,11.)-vec2(0.,gTime*4.))); float ty=gTime*.9; float str=fl(vec2(fp.x*1.9+.4*gn(fp*vec2(1.3,.7)),fp.y*.6),v)*.55+gn(vec2(fp.x*5.5,fp.y*1.7-ty*1.7))*.3+gn(vec2(fp.x*11.,fp.y*4.-ty*4.))*.15; /* short torn streaks along the current, broken into froth close up */ float bub=mix(.4,froth(vec2(fp.x,fp.y-ty)*1.6)*(.5+.5*br),near); float foam=smoothstep(.56,.78,str+.1*rf)*rf*bub*.9+.2*exp(-dp*18.)*smoothstep(.5,.8,br); foam*=smoothstep(0.,.05,dp)*mix(.35,1.,near);
          float deep=smoothstep(.04,.6,dp); diffuseColor.rgb=mix(vec3(.15,.125,.08),vec3(.028,.05,.042),deep); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.65,.64),foam*.75); diffuseColor.a=clamp(smoothstep(-.01,.05,dp)*mix(.3,.9,deep)+foam*.4,0.,.95)*(1.-smoothstep(.86,1.,vE.y));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(mix(.05,.7,foam),mix(.2,.05,near));')
        .replace('#include <normal_fragment_maps>', `vec2 e=vec2(.05,0.); float k=mix(.03,.26,near)*mix(.4,1.,deep)/(1.+wd*.035); vec3 wn=normalize(vec3((h0-wh(fp+e.xy,v))*k/.05*.35,1.,(h0-wh(fp+e.yx,v))*k/.05*.35)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`); };
    // Mapped rivers stop a few metres short of the river they run into: carry each one on to it, at its water level and width. Wider gaps are culverts under a road.
    const joined = w.j.rivers.map((r) => { const p = r.p.slice(), y = r.y.slice(), n = y.length, ex = p[n * 2 - 2], ez = p[n * 2 - 1]; let d = 8, to: (typeof r) | null = null, at = 0; for (const q of w.j.rivers) if (q !== r) for (let k = 0; k < q.y.length; k++) { const l = Math.hypot(q.p[k * 2] - ex, q.p[k * 2 + 1] - ez); if (l < d) { d = l; to = q; at = k; } } const wide = y.map(() => r.w); if (to) { p.push(to.p[at * 2], to.p[at * 2 + 1]); y.push(to.y[at]); wide.push(at < 3 ? to.w : r.w); for (let i = 0; i < n; i++) { y[i] = Math.max(y[i], to.y[at]); if (at < 3) wide[i] = Math.max(r.w, to.w + ((r.w - to.w) * (n - i)) / 8); } } return { p, y, wide }; });
    for (const r of joined) { const n = r.y.length; const s = new Strip(); let L = 0; const off = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]; const down = r.y[0] >= r.y[n - 1] ? 1 : -1;
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, l = Math.hypot(r.p[b] - r.p[a], r.p[b + 1] - r.p[a + 1]) || 1, nx = -(r.p[b + 1] - r.p[a + 1]) / l, nz = (r.p[b] - r.p[a]) / l; if (i) L += Math.hypot(r.p[i * 2] - r.p[i * 2 - 2], r.p[i * 2 + 1] - r.p[i * 2 - 1]); for (const f of off) { const d = f * (r.wide[i] / 2 + 4), x = r.p[i * 2] + nx * d, z = r.p[i * 2 + 1] + nz * d; s.p.push(x, r.y[i], z); s.uv.push(d, L * down); s.a.push(r.y[i] - w.heightAt(x, z), Math.abs(f)); } if (i) { const o = i * 7, q = o - 7; for (let c = 0; c < 6; c++) s.ix.push(q + c, q + c + 1, o + c, q + c + 1, o + c + 1, o + c); } }
      const me = new THREE.Mesh(s.geo(), m); me.receiveShadow = true; me.renderOrder = 5; me.name = 'river'; root.add(me); }
  };
  return { name: 'ground', async init() { water(); await roads(); g.scene.add(root); }, update: cull };
}
