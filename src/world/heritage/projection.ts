/** The finale: Salsal drawn in light inside the big niche, with a projector beam and dust. */
import * as THREE from 'three';
import { toWorld, type Frame } from './lib';
const N = /* glsl */ `float ph(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); } float pn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(ph(i),ph(i+vec3(1,0,0)),f.x),mix(ph(i+vec3(0,1,0)),ph(i+vec3(1,1,0)),f.x),f.y),mix(mix(ph(i+vec3(0,0,1)),ph(i+vec3(1,0,1)),f.x),mix(ph(i+vec3(0,1,1)),ph(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
export class Projection {
  group = new THREE.Group();
  v = { value: 0 };
  private fig: THREE.ShaderMaterial;
  private pre: THREE.MeshBasicMaterial;
  private beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private inv: THREE.Matrix4;
  private len: number;
  private q = new THREE.Vector3();
  private dust: THREE.Points;
  readonly lens: THREE.Vector3;
  constructor(fr: Frame, time: { value: number }, lens: THREE.Vector3) {
    this.lens = lens;
    const n = new THREE.Vector3(fr.nx, 0, fr.nz),
      t = new THREE.Vector3(fr.tx, 0, fr.tz);
    const c = new THREE.Vector3(...toWorld(fr, 0, 0, 9));
    this.group.name = 'projection';
    this.group.visible = false;
    this.pre = new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 });
    const uniforms = { v: this.v, time, lens: { value: lens }, n: { value: n } };
    this.fig = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms,
      vertexShader:
        'varying vec3 w,nn; varying vec2 l; void main(){ w=position; nn=normal; l=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */ `varying vec3 w,nn; varying vec2 l; uniform float v,time; uniform vec3 lens,n; ${N}
      void main(){ vec3 N=normalize(nn+vec3(0.,1e-5,0.)), V=normalize(cameraPosition-w), L=normalize(lens+vec3(0.,14.,0.)-w); float d=max(dot(N,L),0.); vec3 K=normalize(n*.55+vec3(.2,.95,.0)); float k=max(dot(N,K),0.); float fr=pow(clamp(1.-dot(N,V),0.,1.),2.6);
        // the light climbs from the feet as it comes on
        float top=v*66.; float on=smoothstep(top,top-9.,l.y); float edge=exp(-(l.y-top+4.)*(l.y-top+4.)/2.56)*(1.-smoothstep(.85,1.,v));
        float mist=pn(w*.35+vec3(0.,-time*.25,time*.1))*.6+pn(w*1.3+vec3(0.,-time*.5,0.))*.4; float grain=pn(w*9.);
        vec3 deep=vec3(.34,.13,.035), gold=vec3(1.,.6,.22), pale=vec3(1.,.84,.55); float s=.10+.62*d*d+.42*k; vec3 c=mix(deep,gold,smoothstep(.05,.62,s)); c=mix(c,pale,smoothstep(.55,1.05,s)); c*=s*1.25; c+=gold*fr*.34; c*=.82+.3*mist+.1*grain; c+=pale*edge*.9;
        float a=on*(.62+.24*s+.1*fr)*smoothstep(0.,.12,v); float hem=smoothstep(-.5,5.,l.y); a*=mix(.55,1.,hem); gl_FragColor=vec4(c*vec3(.31,.262,.2)*on*mix(.65,1.,hem)*smoothstep(0.,.12,v),a*.74); }`,
    });
    // beam: marched inside a box from the lens to the niche
    const L = lens.clone().sub(c),
      len = Math.hypot(L.x, L.z);
    const box = new THREE.BoxGeometry(26, 60, len - 9.5, 1, 1, 1);
    box.translate(0, 0, (len + 9.5) / 2);
    const m = new THREE.Matrix4().makeBasis(t, new THREE.Vector3(0, 1, 0), n);
    m.setPosition(c.x, c.y + 28, c.z);
    const inv = (this.inv = m.clone().invert());
    this.len = len;
    const ll = lens.clone().applyMatrix4(inv);
    this.beam = new THREE.Mesh(
      box,
      new THREE.ShaderMaterial({
        side: THREE.FrontSide,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        uniforms: { v: this.v, time, inv: { value: inv }, ll: { value: ll }, len: { value: len } },
        vertexShader:
          'varying vec3 p; uniform mat4 inv; varying vec3 cam; void main(){ p=position; cam=(inv*vec4(cameraPosition,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: /* glsl */ `varying vec3 p,cam; uniform float v,time,len; uniform vec3 ll; ${N}
      void main(){ vec3 d=normalize(p-cam)+1e-5; vec3 a=(vec3(-13.,-30.,9.5)-cam)/d,b=(vec3(13.,30.,len)-cam)/d; vec3 lo=min(a,b), hi=max(a,b); float t0=max(max(max(lo.x,lo.y),lo.z),0.), t1=max(min(min(hi.x,hi.y),hi.z),t0); float s=0.; float j=ph(vec3(gl_FragCoord.xy,time)); const int M=18; for(int i=0;i<M;i++){ vec3 q=cam+d*mix(t0,t1,(float(i)+j)/float(M)); float u=clamp((ll.z-q.z)/ll.z,0.,1.2); vec2 c=mix(ll.xy,vec2(0.,0.),u), h=mix(vec2(.12),vec2(8.5,28.5),u); vec2 e=abs(q.xy-c)/h; float m=smoothstep(1.,.72,e.x)*smoothstep(1.,.85,e.y)*step(u,1.); float rays=.6+.8*pn(vec3((q.xy-c)/h*9.,3.+time*.05)); s+=m*rays*(.35+1.3*pn(q*.22+vec3(time*.2,0.,time*.12)))/(.25+u*u*3.5); } s*=(t1-t0)/float(M); gl_FragColor=vec4(vec3(1.,.74,.42)*s*.0016*v,1.); }`,
      }),
    );
    this.beam.applyMatrix4(m);
    this.beam.renderOrder = 6;
    this.group.add(this.beam);
    const nP = 700,
      pos = new Float32Array(nP * 3),
      sd = new Float32Array(nP);
    for (let i = 0; i < nP; i++) {
      const u = Math.pow(Math.random(), 0.7),
        q = new THREE.Vector3((Math.random() * 2 - 1) * 9, 28 + (Math.random() * 2 - 1) * 28, 0);
      const w = c.clone().addScaledVector(t, q.x);
      w.y += q.y;
      w.lerpVectors(lens, w, u);
      pos.set([w.x, w.y, w.z], i * 3);
      sd[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('s', new THREE.BufferAttribute(sd, 1));
    this.dust = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { v: this.v, time },
        vertexShader:
          'attribute float s; uniform float time; varying float a; void main(){ vec3 p=position+vec3(sin(time*.21+s*40.),sin(time*.13+s*70.),cos(time*.17+s*90.))*1.4; vec4 q=modelViewMatrix*vec4(p,1.); a=.35+.65*sin(time*(.6+s)+s*60.); gl_Position=projectionMatrix*q; gl_PointSize=clamp(60./-q.z*(.6+s),1.2,5.); }',
        fragmentShader:
          'varying float a; uniform float v; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.78,.48)*smoothstep(.5,.05,r)*max(a,0.)*.32*v,1.); }',
      }),
    );
    this.dust.frustumCulled = false;
    this.dust.renderOrder = 7;
    this.group.add(this.dust);
  }
  /** From inside the beam there is no front face to draw, so use the back ones. */
  view(cam: THREE.Vector3, hidden: boolean) {
    const q = this.q.copy(cam).applyMatrix4(this.inv),
      i = Math.abs(q.x) < 13.3 && Math.abs(q.y) < 30.3 && q.z > 9.2 && q.z < this.len + 0.3,
      m = this.beam.material;
    m.side = i ? THREE.BackSide : THREE.FrontSide;
    m.depthTest = !i;
    this.beam.visible = !hidden;
  }
  /** g: the figure as triangles. where: another group than the one in the niche, to prepare its surfaces while the game loads. */
  figure(g: THREE.BufferGeometry, where = this.group) {
    const p = new THREE.Mesh(g, this.pre),
      f = new THREE.Mesh(g, this.fig);
    p.renderOrder = 4;
    f.renderOrder = 5;
    p.castShadow = f.castShadow = false;
    where.add(p, f);
    return where;
  }
}
