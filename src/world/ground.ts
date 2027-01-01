import * as THREE from 'three';
import type { Game, System } from '../core/types';
import { four, fourPicture, noise } from '../core/noise';
import { paving } from './paving';
import { joinRivers, riverStrip, Strip } from './strips';
import { Stream } from './stream';
import { waterMat } from './water';
import { here } from '../city';
import { breath } from '../core/steps';
/** Road surfaces and river water, draped over the terrain. */
const NOISE = noise('gn'),
  FOUR = fourPicture();
const shape = (s: Strip) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(s.a, 2));
  g.setIndex(s.ix);
  g.computeVertexNormals();
  return g;
};
/** Metre cells beside a ditch (nature.ts grows weeds there): 1 bank, 2 water. */
export const ditchCells = new Map<number, number>();
export const ditchKey = (x: number, z: number) => Math.floor(x + 8192) * 65536 + Math.floor(z + 8192);
/** West and north edge of a ditch cell. */ export const ditchAt = (k: number): [number, number] => [Math.floor(k / 65536) - 8192, (k % 65536) - 8192];
const BUMP = `vec3 bump(vec3 n,float h){ vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition); vec3 r1=cross(sy,n),r2=cross(n,sx); float d=dot(sx,r1); return normalize(abs(d)*n+sign(d)*(dFdx(h)*r1+dFdy(h)*r2)); }`;
/** What roads and rivers are made of, once the module is ready: the valley tiles use the same. */
export const surfaces: { asphalt?: THREE.Material; dirt?: THREE.Material; river?: THREE.Material; /** in irrigation channels */ calm?: THREE.Material } = {};
/** What a road is drawn with: tar and slabs, or earth. */
export const roadMaterial = async (g: Game, name: string, paved: boolean) => {
  const m = await g.assets.pbr(name, {
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    tile: paved ? 5 : 4.2,
  });
  if (!m.map) m.color.set(paved ? 0x5c5852 : 0x9a8062);
  m.name = 'road' + name;
  m.userData.snow = m.userData.tracks = true;
  /* paving takes the wear of a city (core/wear.ts) */ m.userData.wear = paved;
  m.customProgramCacheKey = () => 'road'; /* tar and earth are one program: Chrome on a Mac keeps fewer than a hundred (see core/plain.ts) */
  m.onBeforeCompile = (s) => {
    s.uniforms.tFour = { value: FOUR };
    s.uniforms.uPaved = { value: paved ? 1 : 0 };
    s.uniforms.uDust = { value: here.id === 'bamyan' ? 0.72 : 0.5 };
    s.uniforms.uWorn = { value: g.engine.worn ? 1 : 0 };
    /* more wheels, less earth on the tar */ s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aEdge; varying vec2 vE; varying vec3 vRw; varying vec2 vRu;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvE=aEdge; vRw=(modelMatrix*vec4(position,1.)).xyz; vRu=uv; transformed.y+=.05*smoothstep(25.,80.,distance(cameraPosition,vRw)); /* lifted far away, where the ground mesh is coarser */',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vE; varying vec3 vRw; varying vec2 vRu; uniform float gWet, uPaved, uDust, uWorn; uniform vec4 gSnow; float tSmooth=0., rH=0., pud=0., flat_=0.; ${four('gq')} float gs(vec2 p){ p=mod(p,vec2(509.,521.)); return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
          /* loose stones: x how much of one is here, y its shade. No two alike, and the rows they come from are bent until nobody sees them */ vec2 stones(vec2 p,float dens){ vec2 c=floor(p),f=fract(p)-.5; float h=gs(c+.7), tn=gs(c+9.); if(h<1.-dens) return vec2(0.,tn); float r=.09+.27*gs(c+5.)*gs(c+11.), a=tn*6.28; f-=(vec2(gs(c+3.),gs(c+1.7))-.5)*(1.-2.3*r); f=vec2(f.x*cos(a)+f.y*sin(a),(f.y*cos(a)-f.x*sin(a))*1.45); return vec2(1.-smoothstep(.7,1.,length(f)/r+.2*sin(atan(f.y,f.x)*3.+h*60.)),tn); } ${BUMP}
          /* a crack: how dark it is d metres from its line, w half as wide as it is, px a point of the screen. Never wider than it is, only fainter far away */ float hair(float d,float w,float px){ return (1.-smoothstep(w,w+px,abs(d)))*min(1.,2.4*w/max(px,1e-4)); }
          /* old tar of a city, x: cracks, y: how far it has broken into small pieces. u across the road, v along it, hv half its width, e 1 at its edge, age 0 to 1 */ vec2 cracks(float u,float v,float hv,float e,float age,float near,vec4 A,vec4 B){ float pu=fwidth(u), pv=fwidth(v), c=0.;
            /* along the road, where two lanes of the paver meet */ float k=floor(u/3.4+.5); vec4 L=gq(vec2(v*.16,k*.7+9.3)); float du_=u-k*3.4-(gs(vec2(k,3.))-.5)*.5-(L.x-.5)*.5-(gq(vec2(v*.9,k*.7+.4)).y-.5)*.16-(gq(vec2(v*5.,k+.6)).z-.5)*.05; c=hair(du_,.003+.006*L.y,pu+pv*.25)*smoothstep(.55,.61,gq(vec2(v*.04,k*.51+3.2)).w+.3*(age-.6));
            /* across it, every few metres, from one side or right through */ float ci=floor(v/7.); vec2 cs=vec2(ci,17.); float h=gs(cs); if(h<age*.75){ float sg=gs(cs+5.)<.5?-1.:1., t=(u*sg+hv)/(2.*hv), len=.25+gs(cs+9.); float dv=v-(ci+.25+.5*gs(cs+3.))*7.-(gs(cs+6.)-.5)*.35*u-(gq(vec2(u*.27,ci*.37+.3)).x-.5)*1.3-(gq(vec2(u*1.3,ci*.73+.2)).y-.5)*.3-(gq(vec2(u*6.,ci+.5)).z-.5)*.06; c=max(c,hair(dv,.003+.011*gs(cs+1.)*(1.-t/max(len,.01)*.5),pv+pu*.3)*smoothstep(len,len-.08,t)); }
            /* where water stands and wheels press, a net of small pieces */ float m=smoothstep(.62,.72,A.z+.3*(B.w-.5)+.3*(age-.72)+.12*smoothstep(.5,.9,e)-.08); if(m>0.&&near>0.){ vec2 p=vRw.xz*8.5+(B.xy-.5)*1.2, ip=floor(p), fp=p-ip; float f1=9., f2=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j), o=g+.5+.8*(vec2(gs(ip+g),gs(ip+g+31.))-.5)-fp; float q=dot(o,o); if(q<f1){ f2=f1; f1=q; } else if(q<f2) f2=q; } float px=(pu+pv)*4.2; c=max(c,hair((sqrt(f2)-sqrt(f1))*.5,.022,px)*smoothstep(.15,.6,m)*near); }
            return vec2(c,m); }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
          float d=length(cameraPosition-vRw); float nf=1.-smoothstep(45.,130.,d); vec4 A=gq(vRw.xz*.075), B=gq(vRw.xz*.5), C=gq(vRw.xz*1.3), D=gq(vRw.xz*2.9), E=nf>0.?gq(vRw.xz*7.3):vec4(.5), Y=gq(vec2(vRu.y*.032,vRu.y*.0041)); /* noises of every width, four in one look each; Y runs along the road */ float n=B.x*.6+D.x*.4, big=A.x; float fresh=step(7.,vE.y), conc=step(3.,vE.y)*(1.-fresh); float e=vE.y-4.*conc-8.*fresh, tl=dot(diffuseColor.rgb,vec3(.333)), grain=clamp((tl-mix(.309,.164,uPaved))*3.+.5,0.,1.), st; vec4 R=gq(vec2(vRu.x*1.8,vRu.y*.1+big*3.)); st=R.x; /* grain: how high this spot stands, so that dust lies between the stones; st: long streaks that wheels and wind draw */
          if(uPaved>.5){ float ax=abs(vRu.x), hw=ax/max(e,.02), nr=nf, nT=1.-uGTidy; /* nT 0: the clean look of a worn city (core/wear.ts), a street swept and without cracks, repairs, oil or a broken edge */ float wide=step(3.4,hw); float tr=exp(-pow((ax-1.)/.36,2.))+wide*exp(-pow((ax-2.65)/.38,2.)); tr*=.55+.45*R.y;
          vec3 dust=vec3(.335,.268,.188)*(.74+.45*n); float du=smoothstep(.66,1.03,e+(n-.5)*.42+(st-.5)*.5+(big-.5)*.3)+(.12+.3*smoothstep(.35,.8,big)*n+/* streets of a city have few streaks of sand */mix(.07,.28,step(.6,uDust))*smoothstep(.5,.9,st))*(1.-.75*tr)*mix(1.,.3,uWorn); du*=.1+.9*nT; du+=smoothstep(.0,.28,1.-vE.x)*(.45+.7*n); /* a film of earth over the tar, thinner where wheels run, deep at the sides and where the tar ends; in a city that wears traffic keeps the middle of its streets swept */
          { float cx=(Y.x-.5)*7.; float ct=exp(-pow((abs(vRu.x-cx)-.75)/.13,2.))*smoothstep(.55,.7,Y.y)*(.4+.6*D.w); du+=.22*ct*nr*nT; } /* tyres that came in from the side with earth on them */
          vec3 tar=vec3(1.06,.99,.89)*mix(.164,tl,.72-.3*tr)*(.68+.2*big)*(.86+.28*st); tar*=1.-.17*tr; /* worn wheel paths */ tar*=mix(vec3(1.),vec3(.8,.83,.9),uWorn); /* city tar: greyer and darker than a country road's */ gSnowK.w=.96-.91*smoothstep(-.12,.42,tr-.34+(n-.5)*.75+(big-.5)*.5)*mix(1.,.55,step(.4,gSnow.z)); /* wheels keep their paths free of snow */
          vec2 pc=floor(vec2(vRu.x/2.7+.5,vRu.y/5.5)), pf=fract(vec2(vRu.x/2.7+.5,vRu.y/5.5))-.5-(vec2(gs(pc+11.),gs(pc+13.))-.5)*.2; pf.x+=(gs(pc+7.)-.5)*.5*pf.y; float ph=gs(pc+3.1), pw=.38-.22*gs(pc+9.), pl=.4-.28*gs(pc+5.), pt=gs(pc+1.); vec2 pe=vec2(pw,pl)-abs(pf)-vec2((B.y-.5)*.2+(C.y-.5)*.07+(D.y-.5)*.04,(B.w-.5)*.11+(C.w-.5)*.04); float pm=min(pe.x,pe.y*2.)-.04*smoothstep(.1,0.,abs(pe.x-pe.y*2.)); float inP=nT*(1.-conc)*step(.82,ph)*smoothstep(0.,.02,pm); float rim=nT*(1.-conc)*step(.82,ph)*smoothstep(.045,.0,abs(pm-.01))*smoothstep(.3,.6,C.x); tar=mix(tar,mix(tar,vec3(dot(tar,vec3(.333))),.5)*(pt<.2?.74:1.08+.3*pt),inP); tar*=1.-.3*rim*nr; /* repairs cut by hand: no two alike, askew, most of them paler than the old tar, a few new and dark, a tar edge that has worn off in places */
          if(conc>.5){ vec2 sc=vec2(vRu.x/4.5,vRu.y/4.6), si=floor(sc), sf=min(fract(sc),1.-fract(sc))*vec2(4.5,4.6); float sh=gs(si+2.3); vec3 slab=vec3(.42,.372,.3)*(.84+.2*sh+.16*n+.1*big)*(.75+.8*dot(diffuseColor.rgb,vec3(.333))); slab*=1.-.1*tr;
            float jw=.012+.02*D.z, jt=1.-smoothstep(jw*.5,jw+d*.0012,min(sf.x,sf.y)); slab*=1.-.46*jt*(1.-smoothstep(40.,130.,d)); slab*=1.-.16*smoothstep(.5,0.,min(sf.x,sf.y))*n; if(uWorn*nT*nr>0.&&gs(si+4.7)<.3){ vec2 sq=(fract(sc)-.5)*4.5; float sa=gs(si+6.1)*6.28; slab*=1.-.5*nr*hair(dot(sq,vec2(cos(sa),sin(sa)))+(C.x-.5)*.22+(E.x-.5)*.07+(gs(si+8.)-.5)*1.5,.006,(fwidth(vRu.x)+fwidth(vRu.y))*.7); } tar=slab; du=du*.45+1.5*uWorn*nT*smoothstep(.0,.7,1.-vE.x); } /* poured slabs with open joints; earth lies over their edge */
          float ck=nT*(1.-uWorn)*smoothstep(.42,.58,A.y); if(ck>0.&&nr>0.) ck*=smoothstep(.978,.996,1.-abs(gq((vRw.xz+.5*C.yz+.1*E.yz)*.3).x*2.-1.))*(.5+.5*E.w); tar*=1.-.5*ck*nr; /* sealed cracks */ if(uWorn>.5){ if(nT>.5&&nr>0.&&fresh<.5){ float hv=ax/max(e,1e-4), age=smoothstep(.4,.66,gq(vRw.xz*.014+7.3).y); vec2 cr=conc>.5?vec2(0.):cracks(vRu.x,vRu.y,min(hv,12.),e,age,1.-smoothstep(18.,32.,d),A,B)*(1.-inP); tar*=(1.-.13*cr.y*nr)*(1.-.62*cr.x*nr); } } else if(nr>0.&&conc<.5){ vec4 K=gq((vRw.xz+.45*C.yz)*.83); vec2 kw=.011+fwidth(K.xz)*.7, kl=(1.-smoothstep(kw*.5,kw,abs(K.xz-.5)))*.011/kw; tar*=1.-.42*max(kl.x,kl.y*step(.45,K.w))*smoothstep(.42,.6,A.z+.25*(B.w-.5))*nr*nT; } /* fine cracks in a net, where the tar is old */
          float line=0.; if(fresh>.5){ float px=max(fwidth(vRu.x),.004); tar=vec3(.047,.047,.05)*(.8+.4*(.5*E.w+.5*gq(vRw.xz*31.).x)*nr+.12*big)*(1.-.22*exp(-pow((ax-1.2)/1.1,2.))); tar*=1.-.25*(1.-smoothstep(.012,.012+px,ax))*nr; /* two lanes of a paver meet in the middle */
            line=step(.5,e)*smoothstep(.09+px,.09,abs(hw-.42-.9*uWorn-ax)); if(uWorn>.5&&ax<300.){ float H=ax/max(e,1e-4)-.9, nl=floor(2.*H/4.+.2), lw=2.*H/max(nl,1.), q=(vRu.x+H)/lw, ql=floor(q+.5); line=max(line*.8,step(.5,ql)*step(ql,nl-.5)*smoothstep(.07+px,.07,abs(q-ql)*lw)*smoothstep(.03,0.,abs(fract(vRu.y/9.)-.5)-.17)*.85); } tar=mix(tar,vec3(.6,.59,.55)*(.86+.2*n),line*(.93-.25*smoothstep(.62,.8,E.x))); du=(smoothstep(.93,1.05,e+(n-.5)*.09)+smoothstep(.0,.28,1.-vE.x))*(.6+.5*n)+.05*big; ck=0.; inP=0.; }
          float oil=nT*(1.-fresh)*smoothstep(.69,.83,C.w)*(exp(-pow((e-.8)/.16,2.))*.8+.35*exp(-ax*ax)); tar*=1.-.5*oil; float spl=nT*(1.-fresh)*smoothstep(.76,.81,B.z+.05*(n-.5))*smoothstep(.45,.7,e)*nr; tar*=1.-.5*spl; /* water thrown out before the doors */ tSmooth=clamp(.5*tr+.45*inP+.8*oil+.6*ck*nr+1.6*spl,0.,1.6)*(1.-clamp(du,0.,1.));
          float q=clamp(du*uDust,0.,1.); q=mix(q,smoothstep(grain-.34,grain+.34,q*1.5-.25),nr)*.92; float lip=mix(-9.,ax-hw+mix(.34,.1,uWorn),smoothstep(.1,.2,e))+mix((C.x-.5)*.6+(E.x-.5)*.3,(C.x-.5)*.16+(E.x-.5)*.07+.4*smoothstep(.66,.84,B.w),uWorn)*nT; /* metres past the broken edge of the tar */ tar*=1.-mix(.5,.15,uWorn)*nT*(1.-conc-fresh)*nr*exp(-pow((lip+.03)/.06,2.)); q=max(q,smoothstep(-.02,.03,lip)*(1.-conc-fresh)*.95*nT); flat_=max(q*.75,conc*.7); diffuseColor.rgb=mix(tar,dust*mix(1.,.62+.76*grain,nr),q); { float so=smoothstep(.8+.18*fresh,1.02+.06*fresh,e+(n-.5)*.3*(1.-.7*fresh)); vec2 sn=vec2(0.); if(d<45.) sn=stones(vRw.xz*8.+C.yz*2.6,.6*so+.02); float sh=sn.x*(1.-smoothstep(16.,45.,d))*nT; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.24,.205)*(.6+.8*sn.y),sh*.8); rH=sh*.014-.02*nT*smoothstep(.74,.8,B.y)*so; } gWearK.z=conc>.5?1.:fresh>.5?mix(.2,.1,uWorn):mix(.2,.45,smoothstep(.5,.95,e)); /* old tar: the dust of the city lies towards the kerb */ gLitter=smoothstep(.5,.95,e); /* wheels sweep the scraps to the kerb; a yard's paving (e .4) has none */ }
          else { gWearK.z=0.; float ax=abs(vRu.x+(Y.z-.5)*.5), nr=1.-smoothstep(20.,55.,d); float rut=exp(-pow((ax-.82)/.34,2.)); float mid_=1.-smoothstep(.18,.5,ax+(n-.5)*.5); float loose=smoothstep(.62,.95,e+(n-.5)*.35);
          float wb=smoothstep(.55,.75,Y.w)*rut; gSnowK.w=.96-.66*smoothstep(.2,.65,rut+(n-.5)*.4); rH=(-.045*rut+.03*mid_+.012*wb*sin(vRu.y*9.+C.x*2.)+.014*E.x+.02*loose*E.y)*nr;
          diffuseColor.rgb=mix(vec3(tl)*vec3(1.13,.99,.82),diffuseColor.rgb,.35)*(.8+.3*n); float comb=gq(vec2(vRu.x*7.,vRu.y*.16)).x; vec3 pale=vec3(.42,.35,.262)*(.8+.2*n+.2*comb)*mix(1.,.8+.4*grain,nr); diffuseColor.rgb=mix(diffuseColor.rgb,pale,clamp((.3+.6*rut+.35*(st-.5))*(.7+.4*big),0.,.9)); /* trodden pale, combed along the way */ diffuseColor.rgb*=1.-.13*wb*(.5+.5*sin(vRu.y*9.+C.x*2.))*nr;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.175,.09)*(.7+.6*n),mid_*.42*smoothstep(.4,.65,A.z)); /* dry weeds along the middle */ { float vg=smoothstep(.7,.98,e+(n-.5)*.45); diffuseColor.rgb*=1.-.16*smoothstep(.4,.62,e)*(1.-vg); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.17,.085)*(.65+.7*E.z),vg*.6*smoothstep(.35,.6,A.w)); } /* verge: thrown up earth, then weeds */
          vec2 sn=vec2(0.); if(nr>0.) sn=stones(vRw.xz*9.+C.yz*2.6,.5*loose+.08*mid_+.05); float sh=sn.x*nr; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.245,.2)*(.6+.8*sn.y),sh*.8); rH+=sh*.012;
          float pot=smoothstep(.74,.8,B.y)*(1.-loose); diffuseColor.rgb*=1.-.2*pot*nr; rH-=.03*pot*nr; pud=smoothstep(.735,.775,B.y+.05*rut)*smoothstep(.25,.7,gWet)*(1.-loose); }
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.062,.045),pud*.85); rH*=1.-pud; /* rain stands in the holes */
          { float cl=uGTidy*uPaved; /* clean: paving ends in a straight line */ diffuseColor.a=smoothstep(.18,.72,vE.x*(1.+3.*cl)+((n-.5)*.5+(grain-.5)*.55*(1.-smoothstep(25.,80.,d)))*(1.-cl)*(1.-step(.995,vE.x)))*(1.-smoothstep(300.,430.,d)); }`,
      )
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(mix(normal,nonPerturbedNormal,flat_)); if(rH!=0.) normal=bump(normal,rH);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=.5; material.specularF90=.35;')
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n roughnessFactor=mix(clamp(roughnessFactor-.22*tSmooth,.35,1.),.06,pud);',
      );
    if (paved) m.normalScale.set(0.6, 0.6);
  };
  return m;
};
export function create(g: Game): System {
  const root = new THREE.Group();
  root.name = 'ground';
  const pieces: THREE.Mesh[] = [];
  const roads = async () => {
    const [asphalt, dirt, { strips }] = await Promise.all([roadMaterial(g, 'cracked_asphalt', true), roadMaterial(g, 'dirt_road', false), g.terrain.roads]);
    /* tiles draw with them at once */ g.engine.adoptMaterial(asphalt);
    g.engine.adoptMaterial(dirt);
    Object.assign(surfaces, { asphalt, dirt });
    /* the menu is up meanwhile: `breath()` lets the page draw and answer between the pieces */ for (const [i, q] of strips.entries()) {
      if (!(i & 31)) await breath();
      const e = new THREE.BufferGeometry(),
        paved = q.kind === 'asphalt';
      e.setAttribute('position', new THREE.BufferAttribute(q.p, 3));
      e.setAttribute('normal', new THREE.BufferAttribute(q.n, 3));
      e.setAttribute('uv', new THREE.BufferAttribute(q.uv, 2));
      e.setAttribute('aEdge', new THREE.BufferAttribute(q.a, 2));
      e.setIndex(new THREE.BufferAttribute(q.ix, 1));
      e.boundingSphere = new THREE.Sphere(new THREE.Vector3(q.ball[0], q.ball[1], q.ball[2]), q.ball[3]);
      const me = new THREE.Mesh(e, paved ? asphalt : dirt);
      me.receiveShadow = true;
      me.renderOrder = paved ? 2 : 1;
      me.name = 'road';
      paving.add(e);
      pieces.push(me);
      root.add(me);
    }
  };
  // The road shader is fully faded at 430 m, so pieces beyond that are not drawn.
  const cull = () => {
    for (const m of pieces) {
      const b = m.geometry.boundingSphere!;
      m.visible = b.center.distanceTo(g.camera.position) - b.radius < (m.userData.far ?? 435);
    }
  };
  const water = () => {
    const w = g.world,
      m = (surfaces.river = waterMat(false, (w.stream = new Stream(g)))),
      calm = (surfaces.calm = waterMat(true));
    // If the ground under a river was remade and its water line was not, set the water 35 cm over the bed, falling all the way.
    for (const r of w.j.rivers) {
      const n = r.y.length,
        bed = r.y.map((_, i) => w.heightAt(r.p[i * 2], r.p[i * 2 + 1])),
        off = r.y.filter((y, i) => y - bed[i] < 0.05 || y - bed[i] > 1.8).length;
      if (off < n * 0.15) continue;
      const smooth = bed.map((_, i) => {
        let s = 0,
          c = 0;
        for (let k = Math.max(0, i - 4); k <= Math.min(n - 1, i + 4); k++) {
          s += bed[k];
          c++;
        }
        return s / c + 0.5;
      });
      r.y = smooth;
    }
    for (const r of joinRivers(w.j.rivers)) {
      const me = new THREE.Mesh(shape(riverStrip(w, r)), r.jui ? calm : m);
      me.receiveShadow = true;
      me.renderOrder = 5;
      me.name = 'river';
      root.add(me);
      /* its middle line, downstream, for what floats on it */ const n = r.y.length,
        up = r.y[0] < r.y[n - 1],
        p: number[] = [];
      for (let i = 0; i < n; i++) {
        const k = up ? n - 1 - i : i;
        p.push(r.p[k * 2], r.y[k], r.p[k * 2 + 1]);
      }
      w.flows.push({ p, w: r.wide[0], jui: !!r.jui });
    }
  };
  /** Irrigation ditches beside the lanes, on the side of the fields: two low earth banks with running water, stone slabs to cross and small sluices. Their exact course is a guess; the map only has the big channels. */
  const ditches = async () => {
    const w = g.world,
      flow = waterMat(true),
      hash = (a: number, b: number) => {
        const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
        return q - Math.floor(q);
      };
    const house = new Map<number, number[][]>(),
      hk = (x: number, z: number) => Math.floor((x + 4096) / 32) * 512 + Math.floor((z + 4096) / 32);
    for (const b of w.buildings) {
      const s = new Set<number>();
      for (let i = 0; i < b.p.length; i += 2) for (const q of [-6, 6]) for (const r of [-6, 6]) s.add(hk(b.p[i] + q, b.p[i + 1] + r));
      for (const k of s) {
        let l = house.get(k);
        if (!l) house.set(k, (l = []));
        l.push(b.p);
      }
    }
    const built = (x: number, z: number) => {
      for (const p of house.get(hk(x, z)) ?? []) {
        let inside = false;
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
          const ax = p[j],
            az = p[j + 1],
            bx = p[i],
            bz = p[i + 1],
            L = (bx - ax) ** 2 + (bz - az) ** 2 || 1,
            t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L));
          if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < 2.6) return true;
          if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
        }
        if (inside) return true;
      }
      return false;
    };
    type Cell = { p: number[]; c: number[]; uv: number[]; ix: number[]; w: Strip };
    const cells = new Map<string, Cell>();
    const U = [-1.25, -0.82, -0.52, -0.3, 0.3, 0.52, 0.82, 1.25],
      H = [-0.08, 0.13, 0.15, -0.06, -0.06, 0.15, 0.13, -0.08],
      TONE = [
        [0.98, 1.02, 1.08],
        [0.74, 0.86, 0.72],
        [0.76, 0.8, 0.8],
        [0.38, 0.38, 0.35],
        [0.38, 0.38, 0.35],
        [0.76, 0.8, 0.8],
        [0.74, 0.86, 0.72],
        [0.98, 1.02, 1.08],
      ];
    const box = (c: Cell, x: number, y: number, z: number, ax: number, az: number, hx: number, hy: number, hz: number, t: number[]) => {
      const o = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2),
        P = o.attributes.position,
        n = c.p.length / 3;
      for (let i = 0; i < P.count; i++) {
        const a = P.getX(i) * (0.96 + 0.08 * hash(i, x)),
          b = P.getZ(i) * (0.94 + 0.12 * hash(i, z));
        c.p.push(x + ax * a - az * b, y + P.getY(i), z + az * a + ax * b);
        c.c.push(...t);
        c.uv.push(a * 1.7 + x, b * 1.7 + P.getY(i) + z);
      }
      for (const i of o.index!.array) c.ix.push(n + i);
    };
    const slabs = new Map<number, number[]>();
    w.floors.push((x, z) => {
      const s = slabs.get(ditchKey(x, z));
      if (!s) return null;
      const dx = x - s[0],
        dz = z - s[1];
      return Math.abs(dx * s[2] + dz * s[3]) <= 0.95 && Math.abs(dz * s[2] - dx * s[3]) <= s[4] ? s[5] : null;
    });
    let total = 0;
    for (const [ri, r] of w.j.roads.entries()) {
      if (!(ri & 7)) await breath();
      if (r.w < 3 || r.w > 9.5) continue;
      const n = r.p.length / 3;
      if (n < 4) continue;
      const S: [number, number, number, number][] = [];
      for (let i = 0; i + 1 < n; i++)
        for (const f of [0, 0.5]) {
          const a = i * 3,
            dx = r.p[a + 3] - r.p[a],
            dz = r.p[a + 5] - r.p[a + 2],
            l = Math.hypot(dx, dz) || 1,
            i0 = Math.max(0, i - 1) * 3,
            i1 = Math.min(n - 1, i + 1) * 3,
            sx = f ? dx / l : (r.p[i1] - r.p[i0]) / (Math.hypot(r.p[i1] - r.p[i0], r.p[i1 + 2] - r.p[i0 + 2]) || 1),
            sz = f ? dz / l : (r.p[i1 + 2] - r.p[i0 + 2]) / (Math.hypot(r.p[i1] - r.p[i0], r.p[i1 + 2] - r.p[i0 + 2]) || 1);
          S.push([r.p[a] + dx * f, r.p[a + 2] + dz * f, sx, sz]);
        }
      const off = r.w / 2 + 1.75;
      const good = (q: (typeof S)[0], sd: number) => {
        const x = q[0] - q[3] * sd * off,
          z = q[1] + q[2] * sd * off,
          X = q[0] - q[3] * sd * (off + 3),
          Z = q[1] + q[2] * sd * (off + 3);
        if (
          w.fieldAt(X, Z) < 0.4 ||
          w.urbanAt(x, z) > 0.55 ||
          w.wetAt(x, z) > 0.1 ||
          w.slopeAt(x, z) > 0.45 ||
          Math.abs(w.heightAt(x - q[3] * 0.6, z + q[2] * 0.6) - w.heightAt(x + q[3] * 0.6, z - q[2] * 0.6)) > 0.17 ||
          !w.isClear(x, z, 2) ||
          built(x, z)
        )
          return false;
        const m = w.nearestRoad(x, z, 14, 3);
        if (m && m.index !== ri && m.dist < m.road.w / 2 + 2.9) return false;
        for (const b of w.j.bridges) if (Math.hypot(b.x - x, b.z - z) < b.len / 2 + 14) return false;
        return Math.abs(w.heightAt(x, z) - w.heightAt(q[0], q[1])) < 0.9;
      };
      const count = [-1, 1].map((sd) => S.filter((q) => good(q, sd)).length),
        sd = count[0] > count[1] ? -1 : 1;
      if (Math.max(...count) < 6) continue;
      let run: typeof S = [];
      const end = () => {
        const R = run;
        run = [];
        if (R.length < 6) return;
        {
          /* the water comes from and goes under a stone slab: the last piece is only as long as half of it */ const cut = (a: number, b: number) => {
            const l = Math.hypot(R[a][0] - R[b][0], R[a][1] - R[b][1]) || 1,
              t = Math.min(1, 0.4 / l);
            R[a] = [R[b][0] + (R[a][0] - R[b][0]) * t, R[b][1] + (R[a][1] - R[b][1]) * t, R[b][2], R[b][3]];
          };
          cut(0, 1);
          cut(R.length - 1, R.length - 2);
        }
        const h = R.map((q) => w.heightAt(q[0] - q[3] * sd * off, q[1] + q[2] * sd * off)),
          down = h[0] >= h[h.length - 1] ? 1 : -1;
        {
          const p = R.map((q, i) => [q[0] - q[3] * sd * off, h[i] + 0.055, q[1] + q[2] * sd * off]);
          if (down < 0) p.reverse();
          w.flows.push({ p: p.flat(), w: 0.6, jui: false });
        }
        let L = 0,
          prev: Cell | null = null,
          key = '';
        const next = 9 + Math.floor(hash(ri, R.length) * 8);
        R.forEach((q, i) => {
          const cx = q[0] - q[3] * sd * off,
            cz = q[1] + q[2] * sd * off,
            taper = Math.min(1, Math.min(i, R.length - 1 - i)),
            wob = (hash(Math.floor(cx / 7), Math.floor(cz / 7)) - 0.5) * 0.12;
          if (i) L += Math.hypot(q[0] - R[i - 1][0], q[1] - R[i - 1][1]);
          const k = `${Math.floor(cx / 128)},${Math.floor(cz / 128)}`;
          const ring = (c: Cell) => {
            U.forEach((u0, m) => {
              const u = u0 + (m === 0 || m === 7 ? 0.5 : m === 3 || m === 4 ? 0.12 : 0.24) * (hash(L + m * 3.7, cx) - 0.5) * taper,
                x = cx - q[3] * sd * u,
                z = cz + q[2] * sd * u,
                y = w.heightAt(x, z) + (H[m] + (m === 1 || m === 2 || m === 5 || m === 6 ? wob + (hash(x, z) - 0.42) * 0.13 : 0)) * taper - (1 - taper) * 0.12;
              c.p.push(x, y, z);
              const v = 0.88 + hash(z, x) * 0.24;
              c.c.push(TONE[m][0] * v, TONE[m][1] * v, TONE[m][2] * v);
              c.uv.push(u * 0.55, L * 0.5);
              if (taper === 1) for (const e of [-0.4, 0.4]) ditchCells.set(ditchKey(x + q[2] * e, z + q[3] * e), Math.abs(u) < 0.4 ? 2 : 1);
            });
            const y = h[i] + 0.055 - (1 - taper) * 0.2;
            for (const f of [-1, -0.5, 0, 0.5, 1]) {
              c.w.p.push(cx - q[3] * sd * f * 0.42, y, cz + q[2] * sd * f * 0.42);
              c.w.uv.push(f * 0.42, L * down);
              c.w.a.push(0.17 * (1 - Math.abs(f) ** 3), Math.abs(f) * 0.8);
            }
          };
          const link = (c: Cell) => {
            const o = c.p.length / 3 - 16;
            for (let m = 0; m < 7; m++) {
              const a = o + m,
                b = a + 8;
              if (sd > 0) c.ix.push(a, a + 1, b, a + 1, b + 1, b);
              else c.ix.push(a, b, a + 1, a + 1, b, b + 1);
            }
            const v = c.w.p.length / 3 - 10;
            for (let m = 0; m < 4; m++) {
              const a = v + m,
                b = a + 5;
              if (sd > 0) c.w.ix.push(a, a + 1, b, a + 1, b + 1, b);
              else c.w.ix.push(a, b, a + 1, a + 1, b, b + 1);
            }
          };
          if (prev) {
            ring(prev);
            link(prev);
          }
          if (k !== key) {
            key = k;
            if (!cells.has(k)) cells.set(k, { p: [], c: [], uv: [], ix: [], w: new Strip() });
            prev = cells.get(k)!;
            ring(prev);
          }
          extra.push(() => {
            const c = cells.get(k)!,
              y = h[i];
            if (
              (i === 1 || i === R.length - 2 || i % next === 4) &&
              taper === 1 &&
              Math.min(w.heightAt(cx - q[3], cz + q[2]), w.heightAt(cx + q[3], cz - q[2])) > y - 0.1 /* a step of 34 cm is the most a walker takes */
            ) {
              const g1 = 0.62 + hash(cx, cz) * 0.2;
              const hz = 0.5 + hash(cz, cx) * 0.25;
              box(c, cx, y + 0.17, cz, -q[3], q[2], 0.95, 0.055, hz, [g1 * 0.95, g1 * 1.1, g1 * 1.34] /* bluish, since the earth picture under it is orange */);
              /* something to stand on */ g.physics.stream(cx, cz, 1.2, () => g.physics.boxDesc(cx, y + 0.17, cz, 0.95, 0.055, hz, Math.atan2(-q[2], -q[3])));
              const slab = [cx, cz, -q[3], q[2], hz, y + 0.225];
              for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) slabs.set(ditchKey(cx + i, cz + k), slab);
            } else if (i % (next * 2) === 9 && taper === 1) {
              for (const e of [-0.45, 0.45]) box(c, cx - q[3] * e, y + 0.16, cz + q[2] * e, -q[3], q[2], 0.07, 0.3, 0.1, [0.56, 0.64, 0.76]);
              box(c, cx, y + 0.24, cz, -q[3], q[2], 0.4, 0.16, 0.022, [0.42, 0.33, 0.24]);
            } else if (i % (next * 5) === 17 && taper === 1) {
              /* a hollowed trunk carries water over to the field */ const wd = [0.62, 0.5, 0.36],
                sx = -q[3] * sd,
                sz = q[2] * sd;
              box(c, cx + sx * 1.1, y + 0.42, cz + sz * 1.1, -q[3], q[2], 1.5, 0.035, 0.13, [0.3, 0.26, 0.2]);
              for (const e of [-0.14, 0.14]) box(c, cx + sx * 1.1 + q[2] * e, y + 0.52, cz + sz * 1.1 + q[3] * e, -q[3], q[2], 1.55, 0.1, 0.035, wd);
              for (const e of [-0.1, 2.3])
                for (const f of [-0.17, 0.17]) box(c, cx + sx * e + q[2] * f, y + 0.2, cz + sz * e + q[3] * f, -q[3], q[2], 0.035, 0.36, 0.035, wd);
            }
          });
        });
        total += L;
        for (const f of extra.splice(0)) f();
      };
      const extra: (() => void)[] = [];
      for (const q of S) {
        if (good(q, sd)) run.push(q);
        else end();
      }
      end();
    }
    const m = await g.assets.pbr('dry_dirt', { vertexColors: true, low: true });
    m.color.setScalar(0.8);
    m.name = 'ditch';
    for (const c of cells.values()) {
      await breath();
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3));
      q.setAttribute('uv', new THREE.Float32BufferAttribute(c.uv, 2));
      q.setAttribute('color', new THREE.Float32BufferAttribute(c.c, 3));
      q.setIndex(c.ix);
      q.computeVertexNormals();
      for (const [geo, mat, o] of [
        [q, m, 0],
        [shape(c.w), flow, 5],
      ] as const) {
        const me = new THREE.Mesh(geo, mat);
        me.receiveShadow = true;
        me.renderOrder = o;
        me.name = o ? 'river' : 'ditch';
        geo.computeBoundingSphere();
        me.userData.far = 190;
        pieces.push(me);
        root.add(me);
      }
    }
    if (g.q.has('qa')) {
      console.info(`ditches ${Math.round(total)} m`);
      (globalThis as Record<string, unknown>).__slabs = slabs;
    }
  };
  return {
    name: 'ground',
    async init() {
      water();
      await roads();
      await ditches();
      g.scene.add(root);
    },
    update: cull,
  };
}
