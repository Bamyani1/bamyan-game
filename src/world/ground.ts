import * as THREE from 'three';
import type { Game, System } from '../core/types';
/** Road surfaces and river water, draped over the terrain. */
const NOISE = `float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}`;
class Strip { p: number[] = []; uv: number[] = []; a: number[] = []; ix: number[] = []; geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(this.a, 2)); g.setIndex(this.ix); g.computeVertexNormals(); return g; } }
export function create(g: Game): System {
  const root = new THREE.Group(); root.name = 'ground';
  const roads = async () => {
    const w = g.world, cells = new Map<string, Strip>(); const near = (x: number, z: number) => { for (const b of w.j.bridges) { const d = Math.hypot(x - b.x, z - b.z); if (d < b.len / 2 - 1.5) return true; } return false; };
    for (const r of w.j.roads) {
      if (r.w < 3) continue; const n = r.p.length / 3, hw = r.w / 2, P: [number, number][] = []; for (let i = 0; i < n; i++) { P.push([r.p[i * 3], r.p[i * 3 + 2]]); if (i < n - 1) P.push([(r.p[i * 3] + r.p[i * 3 + 3]) / 2, (r.p[i * 3 + 2] + r.p[i * 3 + 5]) / 2]); }
      const off = [-hw - 0.9, -hw + 0.15, -hw * 0.45, 0, hw * 0.45, hw - 0.15, hw + 0.9]; let L = 0, key = '', s!: Strip, prev = -1;
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
        const ring = (q: Strip) => { const o = q.p.length / 3; const hide = near(P[i][0], P[i][1]) ? 0 : 1; const end = Math.min(1, Math.min(i, P.length - 1 - i) / 1.5 + (r.paved ? 1 : 0.4)); off.forEach((d, k) => { const x = P[i][0] + nx * d, z = P[i][1] + nz * d; q.p.push(x, w.heightAt(x, z) + (r.paved ? 0.055 : 0.035), z); q.uv.push(d, L); q.a.push((k === 0 || k === 6 ? 0 : 1) * hide * end, Math.abs(d) / hw); }); return o; };
        const k = `${Math.floor(P[i][0] / 256)},${Math.floor(P[i][1] / 256)},${r.paved ? 1 : 0}`; const link = (q: Strip, u: number, v: number) => { for (let c = 0; c < 6; c++) q.ix.push(u + c, u + c + 1, v + c, u + c + 1, v + c + 1, v + c); };
        if (prev >= 0) { const o = ring(s); link(s, prev, o); prev = o; } if (k !== key || prev < 0) { key = k; if (!cells.has(k)) cells.set(k, new Strip()); s = cells.get(k)!; prev = ring(s); }
      }
    }
    const mk = async (name: string, paved: boolean) => {
      const m = await g.assets.pbr(name, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, tile: paved ? 5 : 4.2 }); if (!m.map) m.color.set(paved ? 0x5c5852 : 0x9a8062); m.name = 'road' + name; m.customProgramCacheKey = () => 'road' + paved;
      m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aEdge; varying vec2 vE; varying vec3 vRw; varying vec2 vRu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aEdge; vRw=position; vRu=uv;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vE; varying vec3 vRw; varying vec2 vRu; ${NOISE}`).replace('#include <map_fragment>', `#include <map_fragment>
          float d=length(cameraPosition-vRw); float n=gn(vRw.xz*.6)*.6+gn(vRw.xz*2.7)*.4; float big=gn(vRw.xz*.05); float e=vE.y;
          ${paved ? `vec3 dust=vec3(.40,.31,.215)*(.75+.5*n); float du=smoothstep(.62,1.02,e+(n-.5)*.55)+.32*smoothstep(.45,.8,big)*n; float tr=exp(-pow((abs(vRu.x)-1.0)/.42,2.)); diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.02,.99,.95)*(.72+.35*big),dust,clamp(du,0.,.92)*.9); diffuseColor.rgb*=1.-.1*tr;`
          : `float rut=exp(-pow((abs(vRu.x)-.85)/.3,2.)); diffuseColor.rgb*=(.78+.4*n)*(1.-.12*rut)*vec3(1.03,1.,.95);`}
          diffuseColor.a=smoothstep(.18,.72,vE.x+(n-.5)*.5*(1.-step(.995,vE.x)))*(1.-smoothstep(300.,430.,d));`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=.5; material.specularF90=.35;'); };
      return m;
    };
    const [asphalt, dirt] = await Promise.all([mk('cracked_asphalt', true), mk('dirt_road', false)]); for (const [k, s] of cells) { if (!s.ix.length) continue; const me = new THREE.Mesh(s.geo(), k.endsWith('1') ? asphalt : dirt); me.receiveShadow = true; me.renderOrder = k.endsWith('1') ? 2 : 1; me.name = 'road'; root.add(me); }
  };
  const water = () => {
    const w = g.world; const m = new THREE.MeshStandardMaterial({ color: 0x5f7a6c, roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.8 }); m.name = 'water';
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aEdge; varying vec2 vE; varying vec2 vU; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=aEdge; vU=uv; vW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vE; varying vec2 vU; varying vec3 vW; uniform float gTime; ${NOISE} float wv(vec2 p){ return gn(p)*.5+gn(p*2.3+7.)*.3+gn(p*5.1)*.2; }`)
        .replace('#include <map_fragment>', `float dp=vE.x; float t=gTime; vec2 f=vec2(vU.x*1.1,vU.y*.32-t*.62); vec2 f2=vec2(vU.x*2.6+3.,vU.y*.9-t*1.15); float h0=wv(f*1.6)+.6*wv(f2*1.7); float rip=wv(vec2(vU.x*1.4,vU.y*.22-t*.9)*2.2); float wd=length(cameraPosition-vW), near=1.-smoothstep(12.,70.,wd); float rf=smoothstep(.5,.72,gn(vW.xz*.09+3.)); float foam=smoothstep(.74,.98,rip+.2*exp(-dp*7.)+rf*.22)*smoothstep(.0,.12,dp)*(.25+.75*rf); foam=mix(.08*rf,foam,near);
          diffuseColor.rgb=mix(vec3(.13,.115,.075),vec3(.03,.052,.042),smoothstep(.05,.7,dp)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.52,.5),foam*.6); diffuseColor.a=clamp(smoothstep(-.02,.12,dp)*(.35+.55*smoothstep(.05,.7,dp))+foam*.3,0.,.94);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(mix(.06,.7,foam),mix(.24,.06,near));')
        .replace('#include <normal_fragment_maps>', `vec2 e=vec2(.09,0.); float hx=(wv((f+e.xy)*1.6)+.6*wv((f2+e.xy)*1.7))-h0, hy=(wv((f+e.yx)*1.6)+.6*wv((f2+e.yx)*1.7))-h0; float k=mix(.06,.55,near)/(1.+wd*.04); vec3 wn=normalize(vec3(-hx*k,1.,-hy*k)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`); };
    // Mapped rivers stop a few metres short of the river they run into: carry each one on to it, at its water level and width. Wider gaps are culverts under a road.
    const joined = w.j.rivers.map((r) => { const p = r.p.slice(), y = r.y.slice(), n = y.length, ex = p[n * 2 - 2], ez = p[n * 2 - 1]; let d = 8, to: (typeof r) | null = null, at = 0; for (const q of w.j.rivers) if (q !== r) for (let k = 0; k < q.y.length; k++) { const l = Math.hypot(q.p[k * 2] - ex, q.p[k * 2 + 1] - ez); if (l < d) { d = l; to = q; at = k; } } const wide = y.map(() => r.w); if (to) { p.push(to.p[at * 2], to.p[at * 2 + 1]); y.push(to.y[at]); wide.push(at < 3 ? to.w : r.w); for (let i = 0; i < n; i++) { y[i] = Math.max(y[i], to.y[at]); if (at < 3) wide[i] = Math.max(r.w, to.w + ((r.w - to.w) * (n - i)) / 8); } } return { p, y, wide }; });
    for (const r of joined) { const n = r.y.length; const s = new Strip(); let L = 0; const off = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1]; const down = r.y[0] >= r.y[n - 1] ? 1 : -1;
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2, l = Math.hypot(r.p[b] - r.p[a], r.p[b + 1] - r.p[a + 1]) || 1, nx = -(r.p[b + 1] - r.p[a + 1]) / l, nz = (r.p[b] - r.p[a]) / l; if (i) L += Math.hypot(r.p[i * 2] - r.p[i * 2 - 2], r.p[i * 2 + 1] - r.p[i * 2 - 1]); for (const f of off) { const d = f * (r.wide[i] / 2 + 3.2), x = r.p[i * 2] + nx * d, z = r.p[i * 2 + 1] + nz * d; s.p.push(x, r.y[i], z); s.uv.push(d, L * down); s.a.push(r.y[i] - w.heightAt(x, z), 0); } if (i) { const o = i * 7, q = o - 7; for (let c = 0; c < 6; c++) s.ix.push(q + c, q + c + 1, o + c, q + c + 1, o + c + 1, o + c); } }
      const me = new THREE.Mesh(s.geo(), m); me.receiveShadow = true; me.renderOrder = 5; me.name = 'river'; root.add(me); }
  };
  return { name: 'ground', async init() { water(); await roads(); g.scene.add(root); } };
}
