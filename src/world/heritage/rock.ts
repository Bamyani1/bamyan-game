/** Rock and mud shading. One shader for the face, the hollow parts and the ruins. */
import * as THREE from 'three';
import type { Maps } from './bake';
import { DU, HHI, HLO, type Frame } from './lib';
import { fine } from '../fine';
/** Joints and split beds within 15 m of the eye. They are planes that run through the rock, so they meet round every corner and no picture is read for them. */
const JOINTS = /* glsl */ `uniform float uCracks; float gDk=1.,gLit=1.;
      /* one joint: s metres from its middle, g the way across it, w half its width. The look is followed into the slot: which wall it meets, how deep, and whether the sun gets there */
      void joint(float s,vec3 g,float w,float px,vec3 N,vec3 V,float vn,inout vec3 n){ g-=N*dot(g,N); float m=length(g); w*=smoothstep(.3,.7,m); if(w<.001) return; g/=m; s/=m; float a=abs(s); if(a>w*4.+px) return;
        float k=dot(V,g)/vn, D=w*4.5, t=min(D,(k>0.?w-s:w+s)/max(abs(k),.02)), i=smoothstep(w+px*.7,w-px*.7,a)*min(1.,w*1.7/px), kl=dot(uSun,g)/max(dot(uSun,N),.08);
        n+=g*sign(s)*-.75*smoothstep(w*4.,w,a)*(1.-i)*min(1.,w*3./px); /* worn edges */ gDk*=1.-.22*smoothstep(w*4.,w,a); if(t>0.){ n=mix(n,t<D?-sign(k)*g+N*.25:N,i); gDk*=1.-i*(.9-.85*exp(-t/w*.36)); gLit*=1.-i*smoothstep(w*.8,w*1.2,abs(s+k*t+kl*t)); } }
      /* The finest roughness (c) moves a joint by a centimetre at most: it is worked out only beside a joint, and where a block ends */
      void joints(vec3 P,float Yb,float hi,float k,float px,vec3 N,vec3 V,inout vec3 n,inout vec3 al){
        const vec3 d1=vec3(.94,0.,-.34), d2=vec3(.42,.12,.9), size=vec3(1.9,.75,.75);
        float a=v3(P*.85)-.5, b=v3(P*3.1+9.)-.5, c=0., wide=.2+2.*smoothstep(-.15,.3,a*.6+b*.7), g=Yb*mix(.42,.16,hi)+a*.8, f=floor(g), q=smoothstep(.0,.3,g-f)*smoothstep(1.,.7,g-f);
        /* x: beds, y and z: upright joints, which run through a few beds, thin out and end */ vec3 y=vec3(Yb*1.9+a*.35+b*.16,vec2(dot(P,d1)*.8,dot(P,d2)*.62)+a*.55+b*.12+vec2(h3(vec3(f,0.,9.)),h3(vec3(f,1.,9.)))), m=abs(fract(y)-.5), dy=vec3(.032,.024,.024);
        #define FINE c=v3(P*vec3(19.,27.,19.)+3.)-.5
        bool fine=max(m.x,max(m.y,m.z))>.482; if(fine){ FINE; y+=c*dy; }
        vec3 i=floor(y), h1=vec3(i.y,f,0.), h2=vec3(i.z,f,1.); float r=h3(vec3(i.x,5.,1.)), on=smoothstep(.42,.66,v3(vec3(P.xz*.6,i.x*3.7))*(1.-.65*hi)+(fract(r*13.)-.5)*.45)*k; vec2 z=vec2(h3(h1),h3(h2));
        vec3 s=(y-i-vec3(.6,.5,.5)+(vec3(r,h3(h1+7.),h3(h2+7.))-.5)*vec3(.55,.7,.7))/size, w=vec3(mix(.007,.026,r*r)*on,mix(vec2(.005),vec2(.026),z*z)*step(.42,z)*q*k);
        vec3 most=w*(vec3(0.,.4,.4)+vec3(1.45,.87,.87)*wide), near=step(.001,most)*step(abs(s),most*4.+px+dy*.5/size); bool any_=near.x+near.y+near.z>0.;
        if(!fine&&(any_||(on>0.&&abs(s.x+.01)<.02))){ FINE; s+=c*dy/size; } wide*=1.+.9*c;
        n.y+=.4*on*smoothstep(.0,-.02,s.x)*smoothstep(-.15,-.03,s.x)*(.5+a); /* the soft bed below has crumbled back a little */
        if(any_){ float vn=max(-dot(V,N),.2); w*=vec3(wide,vec2(.4+.6*wide)); joint(s.x,vec3(0.,1.,0.),w.x,px,N,V,vn,n); joint(s.y,d1,w.y,px,N,V,vn,n); joint(s.z,d2,w.z,px,N,V,vn,n); }
        /* each block has weathered a little on its own */ float o=h3(vec3(i.x,i.y*3.1+i.z*3.1,f)); al*=1.+(o-.5)*.16*on; n+=(vec3(o,fract(o*7.3),fract(o*31.7))-.5)*.16*on; }`;
/** A texture set with its mean linear colour. */
export interface TexSet {
  col: THREE.Texture | null;
  nor: THREE.Texture | null;
  arm: THREE.Texture | null;
  avg: THREE.Vector3;
}
export interface RockShared {
  proj: { value: number };
  sun: { value: THREE.Vector3 };
  env: { value: number };
  lamp: { value: number };
}
export const shared = (): RockShared => ({ proj: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) }, env: { value: 1 }, lamp: { value: 1 } });
export function rockMaterial(
  s: RockShared,
  m: Maps | null,
  big: Frame,
  small: Frame,
  kind: 'rock' | 'mud' | 'way',
  t1: TexSet,
  t2: TexSet,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.shadowSide = THREE.DoubleSide;
  mat.name = 'heritage-' + kind;
  mat.userData.snow = true;
  const fr = (f: Frame) => [new THREE.Vector4(f.ox, f.y0, f.oz, 0), new THREE.Vector4(f.tx, f.tz, f.nx, f.nz)];
  const B = fr(big),
    S = fr(small);
  const U: Record<string, THREE.IUniform> = {
    rCol: { value: t1.col },
    rNor: { value: t1.nor },
    rArm: { value: t1.arm },
    rAvg: { value: t1.avg },
    sCol: { value: t2.col },
    sNor: { value: t2.nor },
    sArm: { value: t2.arm },
    sAvg: { value: t2.avg },
    uProj: s.proj,
    uSun: s.sun,
    uEnv: s.env,
    uLamp: s.lamp,
    uCracks: fine.cracks,
    uWay: { value: kind === 'way' ? 1 : 0 },
    bO: { value: B[0] },
    bA: { value: B[1] },
    sO: { value: S[0] },
    sA: { value: S[1] },
  };
  if (m) Object.assign(U, { tFa: { value: m.a }, tFb: { value: m.b }, uExt: { value: new THREE.Vector3(m.w * DU, HHI - HLO, m.U + 1) } });
  mat.defines = { FLAT: m ? '.3*smoothstep(.3,.6,tone)*(1.-inn)' : '0.', TONE: m ? 'vec3(1.1,1.01,.9)' : 'vec3(.96,.905,.815)', ...(mat.defines ?? {}), ...(m ? { FACE: 1 } : {}) };
  mat.customProgramCacheKey = () => (m ? 'heritage-rock' : 'heritage-mud'); /* walls and path are one program: uWay tells them apart */
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 k; attribute vec2 pn; varying vec4 vK; varying vec3 vWp, vGn; varying vec2 vUh, vPn;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWp=position; vGn=normal; vK=k; vUh=uv; vPn=vec2(0.,1.);\n#ifdef FACE\nvPn=pn;\n#endif`)
      .replace('#include <uv_vertex>', '');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
      varying vec4 vK; varying vec3 vWp, vGn; varying vec2 vUh, vPn; uniform sampler2D rCol,rNor,rArm,sCol,sNor,sArm; uniform vec3 rAvg,sAvg,uSun; uniform float uProj,uEnv,uLamp,uWay; uniform vec4 bO,bA,sO,sA; vec3 gN; float gR,gOcc,gSh,gLamp,gOpen=0.,gSun=1.; vec3 gGlow; uniform float gDay;
      #ifdef FACE
      uniform sampler2D tFa,tFb; uniform vec3 uExt;
      #endif
      float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float v3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float f3(vec3 p){ return v3(p)*.55+v3(p*2.1+5.)*.29+v3(p*4.3+11.)*.16; } float l1(float y){ float i=floor(y),f=fract(y); return mix(h3(vec3(i,3.,7.)),h3(vec3(i+1.,3.,7.)),smoothstep(.55,1.,f)); }
      vec3 loc(vec4 o,vec4 a,vec3 p){ vec3 d=p-o.xyz; return vec3(d.x*a.x+d.z*a.y,d.y,-(d.x*a.z+d.z*a.w)); } vec3 ldir(vec4 a,vec3 d){ return vec3(d.x*a.x+d.z*a.y,d.y,-(d.x*a.z+d.z*a.w)); }
      float rb(vec2 p,float w,float t,float r){ vec2 q=vec2(abs(p.x)-w+r,p.y-t+r); return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
      float oB(vec2 p){ return rb(p,mix(11.3-.026*p.y,7.1,smoothstep(31.,49.,p.y)),58.6,6.9); } float oS(vec2 p){ float w=p.y<25.?7.9-.022*p.y:mix(7.35,5.85,smoothstep(25.,30.,p.y))-max(0.,p.y-30.)*.075; return max(abs(p.x)-w,p.y-40.2+p.x*p.x*.034); }
      vec3 tri(sampler2D t,vec3 p,vec3 w){ vec3 c=vec3(0.); if(w.x>.02)c+=w.x*texture2D(t,p.zy).rgb; if(w.y>.02)c+=w.y*texture2D(t,p.xz).rgb; if(w.z>.02)c+=w.z*texture2D(t,p.xy).rgb; return c; }
      vec3 trin(sampler2D t,vec3 p,vec3 w,float s){ vec3 r=vec3(0.); vec3 q; if(w.x>.02){ q=texture2D(t,p.zy).xyz*2.-1.; r+=w.x*vec3(0.,q.y,q.x)*s; } if(w.y>.02){ q=texture2D(t,p.xz).xyz*2.-1.; r+=w.y*vec3(q.x,0.,q.y)*s; } if(w.z>.02){ q=texture2D(t,p.xy).xyz*2.-1.; r+=w.z*vec3(q.x,q.y,0.)*s; } return r; }
      #ifdef FACE
      ${JOINTS}
      #endif`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
      vec3 P=vWp;
      #ifndef FACE
      if(uWay>.5){ /* the outer metre of the path breaks up into grains, so it has no straight edge against the hill */ float e=smoothstep(2.02,2.56,abs(vUh.x)+(v3(P*.9)-.5)*.45), g=v3(P*vec3(21.,1.,21.))*.6+v3(P*vec3(53.,1.,53.)+9.)*.4; if(g<e*.95-.03) discard; }
      #endif
      float dist=length(cameraPosition-P), far=smoothstep(20.,220.,dist); vec3 n=normalize(vGn+vec3(0.,1e-5,0.)); float occ=vK.y, inn=vK.x; gSnowK=vec4(n,1.-step(.5,inn)); float cav=1., talus=0., soot=0., varn=.5, tone=.5, open=0.; gSh=1.; float gv=0.;
      #ifdef FACE
      if(inn<.5){ vec2 q=vec2(vUh.x,vUh.y-(${HLO}.))/uExt.xy; vec4 a=texture2D(tFa,q), b=texture2D(tFb,q); vec3 pn=normalize(vec3(vPn.x,0.,vPn.y)), T=vec3(pn.z,0.,-pn.x); vec3 bn=normalize(pn-T*a.x-vec3(0.,a.y,0.)); n=normalize(mix(bn,n,.15)); cav=a.z; tone=b.x; talus=b.y; soot=b.z; varn=b.w; open=a.w*vK.w; }
      #endif
      float Yb=P.y+dot(P.xz,vec2(.0097,-.0071))+(v3(vec3(P.xz*.02,1.))-.5)*5.; float b1=l1(Yb*.17+3.), b2=l1(Yb*.55), b3=l1(Yb*1.9), b4=v3(vec3(P.xz*.05,Yb*7.)); float big=f3(P*.06), mid=f3(P*.45);
      vec3 al=mix(vec3(.39,.268,.163),vec3(.45,.328,.208),smoothstep(.3,.75,b1*.7+big*.3)); al=mix(al,vec3(.375,.205,.128),smoothstep(.72,.9,b1*.55+b2*.45)*.6); al=mix(al,vec3(.49,.375,.265),smoothstep(.72,.95,b2)*.6); al=mix(al,vec3(.33,.262,.185),smoothstep(.7,.95,b3)*.35); 
      #ifdef FACE
      { /* one warm tan from foot to rim, a shade redder below; the beds only just show */ float hi=smoothstep(.3,.6,tone); float brk=smoothstep(.32,.74,v3(P*vec3(.12,.2,.12)+7.)); vec3 lo=mix(vec3(.405,.282,.198),vec3(.455,.33,.236),smoothstep(.25,.8,b2*.35+big*.65)); lo=mix(lo,vec3(.36,.232,.162),smoothstep(.62,.85,b1*.4+b2*.6)*.4*brk); lo=mix(lo,vec3(.49,.385,.29),smoothstep(.8,.97,b3)*.25*brk); vec3 up=mix(vec3(.41,.296,.202),vec3(.465,.348,.244),smoothstep(.3,.75,big)); up=mix(up,vec3(.375,.25,.172),smoothstep(.75,.95,b1)*.3*brk); al=mix(lo,up,hi); }
      #endif
      
      #ifdef FACE
      al*=.94+.07*b3+.07*b4*(1.-far*.6);
      #else
      al*=.84+.2*b3+.14*b4*(1.-far*.6);
      #endif
      al*=.8+.4*mid;
      #ifdef FACE
      if(inn<.5){ al*=mix(1.,.7+.5*varn,.75); al=mix(al,al*vec3(.7,.6,.5),smoothstep(.62,.85,varn)*.4); al=mix(al,vec3(.36,.265,.185)*(.8+.4*mid),talus*.9); }
      #endif
      float mw=mix(.38,.62,smoothstep(.35,.7,mid*.5+tone*.5)); mw=mix(mw,.15,talus); mw+=.12*far; vec3 tp=P*.21, tq=P*vec3(.118,.125,.118); float dustN=smoothstep(.35,.85,n.y)*(1.-soot); al=mix(al,vec3(.42,.325,.235)*(.85+.3*mid),dustN*(inn>.5?.55:.6));
      #ifndef FACE
      if(uWay<.5){ gSnowK.w=1.; /* ruins stand in the open: snow lies on them */ tp=P*.42; tq=P*.45;
      mw=smoothstep(.54,.7,f3(P*.33+20.))*.85; if(vUh.x>8000.){ mw=0.; al=vec3(.44,.365,.272)*(.72+.34*big+.22*mid)*(.86+.28*f3(P*.21)); } al=mix(vec3(.4,.29,.18),vec3(.47,.355,.23),big*.6+mid*.4)*(.82+.3*f3(P*vec3(.5,2.2,.5))); al=mix(al,vec3(.47,.37,.25),dustN*.6); al*=mix(.78,1.,smoothstep(0.,1.5,vUh.y+mid)); }
      else { float ef=smoothstep(2.6,2.2,abs(vUh.x)+(mid-.5)*.35); if(ef<.03+.94*h3(floor(P*70.))) discard; float tr=smoothstep(1.3,.4,abs(vUh.x)+(mid-.5)*.8); al=mix(vec3(.4,.31,.2),vec3(.5,.4,.275),tr)*(.8+.4*mid); }
      #endif
      vec3 w=pow(max(abs(n),1e-4),vec3(5.)); w/=w.x+w.y+w.z; w=max(w-.03,0.); w/=w.x+w.y+w.z; vec3 c1=tri(rCol,tp,w)/rAvg, c2=tri(sCol,tq,w)/sAvg; float micro=1.-smoothstep(2.5,16.,dist); if(micro>.01) c1*=mix(vec3(1.),tri(rCol,tp*4.3+.21,w)/rAvg,micro*.6); vec3 dt=mix(c1,c2,mw); float lum=dot(dt,vec3(.333)); al*=mix(dt,vec3(1.),.12+.15*far+FLAT);
      vec3 ar=mix(tri(rArm,tp,w),tri(sArm,tq,w),mw); vec3 dn=trin(rNor,tp,w,1.25*(1.-mw)*(1.-far*.7))+trin(sNor,tq,w,1.35*mw*(1.-far*.5)); if(micro>.01) dn+=trin(rNor,tp*4.3+.21,w,.7*micro); n=normalize(n+dn-n*dot(dn,n)); al*=mix(1.,.5+.55*ar.r,.7);
      #ifdef FACE
      { float px=length(fwidth(P)), k=uCracks*smoothstep(15.,8.,dist)*(1.-smoothstep(.1,.5,talus))*(1.-open)*step(inn,.5); if(k>.01){ joints(P,Yb,smoothstep(.3,.6,tone),k,px,normalize(vGn),(P-cameraPosition)/dist,n,al); n=normalize(n); al*=gDk; gSh*=gLit; occ*=mix(1.,gDk,.6); } }
      #endif
      if(inn>.5&&vUh.x>4000.){ /* rooms: flaking plaster, and on some ceilings what is left of the paint */
        bool pt=vUh.x>5500.; vec2 c=vec2(vUh.x-(pt?6000.:5000.),vUh.y); float pn=f3(P*1.15+3.)+.22*(v3(P*7.)-.5); float isl=smoothstep(.5,.53,pn); float lip=smoothstep(.03,.0,abs(pn-.515)); al=mix(al*(.8+.5*v3(P*19.)),vec3(.5,.42,.32)*(.8+.35*mid)*mix(1.,lum,.35),isl*.8)*(1.-.16*lip);
        if(pt&&vGn.y<-.12){ float r=length(c), w=.56, id=floor(r/w), nn=id<1.?1.:floor(id*5.2), an=atan(c.y,c.x)/6.28318+.5; vec2 q=id<1.?c:vec2((fract(an*nn)-.5)*6.28318*r/nn,r-(id+.5)*w); float d=length(q)/(id<1.?w:w*.5); vec3 a=vec3(.13,.19,.3), b=vec3(.42,.16,.09), o=vec3(.56,.44,.26); float hz=h3(vec3(floor(an*nn),id,3.)); vec3 pc=mix(vec3(.52,.45,.34),a,step(.96,d)*.8); pc=mix(pc,b,smoothstep(.98,.94,d)*smoothstep(.8,.84,d)); pc=mix(pc,mix(a,vec3(.2,.27,.19),step(.6,hz)),smoothstep(.62,.58,d)*.8); vec2 f=q/(id<1.?w:w*.5); float bd=smoothstep(.36,.32,length((f+vec2(0.,.12))*vec2(.85,1.1))), hd=smoothstep(.17,.13,length(f-vec2(0.,.36))); pc=mix(pc,mix(b,o,step(.45,hz)),bd*.9); pc=mix(pc,o,hd); float left=smoothstep(.47,.62,f3(P*1.7+9.)*.62+v3(P*6.)*.28+.1); pc=mix(pc,vec3(dot(pc,vec3(.33))),.3); al=mix(al,mix(al,pc,.72)*(.6+.5*lum)*(.7+.45*mid),left*.76); } }
      float tn=vK.w; if(inn>.5&&occ>.99){ al=mix(al,vec3(.54,.425,.295)*(.8+.4*mid)*mix(1.,lum,.7),smoothstep(.55,.9,vGn.y)*smoothstep(6.,26.,vUh.y)*.85); } if(inn>.5){ vec3 q1=loc(bO,bA,P), q2=loc(sO,sA,P); gv=smoothstep(47.,47.4,q1.y)*max(smoothstep(13.4,15.1,q1.z),smoothstep(-8.5,-12.,q1.x)); /* the gallery behind the head is no back wall */ bool nb=abs(q1.x)<13.&&q1.y<54.&&q1.z<15.8&&q1.z>1.5&&gv<.99, ns=abs(q2.x)<8.5&&q2.y<36.&&q2.z<12.&&q2.z>1.5; if(nb||ns){ vec3 q=nb?q1:q2; vec3 ln=abs(ldir(nb?bA:sA,normalize(vGn+vec3(0.,1e-5,0.)))); vec2 h=(ln.z>ln.x?q.xy:q.zy)/vec2(2.7,3.3); vec2 id=floor(h); vec2 o=fract(h)-.5-(vec2(h3(vec3(id,3.)),h3(vec3(id,8.)))-.5)*.5; float b=length(o*vec2(2.7,3.3))*(1.+.25*(mid-.5))+.075*(v3(P*6.5)-.5)+.03*(v3(P*19.)-.5); if(gv<.5&&ln.y<.6&&h3(vec3(id,1.))>.42+.4*step(.45,f3(vec3(id*.23,4.)))){ float on=step(.94,max(ln.x,ln.z))*smoothstep(2.2,2.9,q.z), hole=smoothstep(.15,.125,b)*on, lip=smoothstep(.23,.15,b)*on*(1.-hole), up=smoothstep(-.11,.0,o.y*3.3); al*=1.-mix(.5,.9,up)*hole; occ*=1.-mix(.35,.8,up)*hole; gSh*=1.-mix(.4,.95,up)*hole; al*=1.+lip*mix(.16,-.2,up); } } float fresh=smoothstep(.52,.88,tn)*(1.-gv), dk=smoothstep(.48,.08,tn)*(1.-gv); float rr=f3(P*.8); al=mix(al,vec3(.56,.465,.35)*(.68+.55*rr)*mix(1.,lum,.7),fresh*.85); al*=mix(1.,.1+.1*rr,dk*smoothstep(.1,.55,dk+rr*.4)); }
      gGlow=vec3(0.); vec3 lb=loc(bO,bA,P); if(inn>.5&&abs(lb.x)<34.&&lb.y<62.&&(abs(lb.x)>12.9||lb.z>15.6)) { gSun=smoothstep(4.8,3.1,lb.z); if(abs(lb.x)<7.&&lb.y>50.){ vec3 sd=ldir(bA,uSun); gSun=sd.z<-.02?smoothstep(.5,-.5,oB(lb.xy-sd.xy*(lb.z-.6)/sd.z)):0.; } } /* stairs, galleries and the dig: sun ends in the windows; behind the head only what comes through the opening */
      if(inn>.5){ vec3 lq=loc(sO,sA,P); float deep=max((1.-gv)*smoothstep(.8,5.,lb.z)*step(abs(lb.x),13.)*step(lb.y,60.)*step(lb.z,15.8),smoothstep(.8,4.,lq.z)*step(abs(lq.x),9.)*step(lq.y,41.)*step(lq.z,12.)); al=mix(al,vec3(dot(al,vec3(.33)))*vec3(1.1,.985,.9),deep*.25)*(1.-.1*deep); occ*=1.-.08*deep; } /* the back walls: brown-grey, never sunlit for long */
      if(inn>.5&&abs(lb.x)<14.&&lb.y<62.&&lb.z<17.){ vec3 sd=ldir(bA,uSun); float hz=lb.z-.6; if(hz>0.){ float t=hz/max(-sd.z,1e-3); gSh*=sd.z<-.02?smoothstep(.5,-.5,oB(lb.xy+sd.xy*t)):0.; }
        // cement along the edges and pinned patches
        float ed=smoothstep(1.5,.3,abs(lb.z-.4))*(.35+.65*smoothstep(.45,.6,f3(P*.5+3.))); al=mix(al,vec3(.5,.41,.3)*(.85+.3*mid),ed*.6);
        // what is left of the painted vault
        if(lb.y>42.&&lb.z<14.5){ vec2 rel=lb.xy-vec2(0.,51.6); float an=lb.y>51.6?atan(rel.x,rel.y):sign(rel.x)*(1.57+(51.6-lb.y)/7.); vec2 g=vec2(an*7./2.4,lb.z/2.4); vec2 id=floor(g), f=fract(g)-.5; float r=length(f); float md=smoothstep(.46,.44,r)-smoothstep(.4,.38,r)*.5; float fig=smoothstep(.17,.13,length((f-vec2(0.,-.1))*vec2(1.,.8)))+smoothstep(.09,.07,length(f-vec2(0.,.14))); vec3 pl=vec3(.56,.5,.4); vec3 pc=mix(pl,vec3(.12,.19,.32),smoothstep(.36,.38,r)*.8); pc=mix(pc,vec3(.42,.14,.08),md*.8); pc=mix(pc,mix(vec3(.45,.17,.09),vec3(.5,.36,.13),step(.5,h3(vec3(id,2.)))),clamp(fig,0.,1.)*.75); pc=mix(pc,vec3(.2,.27,.2),smoothstep(.75,.8,h3(vec3(id,5.)))*.4); float keepP=.42*smoothstep(.54,.68,f3(P*.32+7.)*.7+f3(P*1.7)*.3)*smoothstep(42.,46.,lb.y)*smoothstep(.6,2.2,lb.z)*smoothstep(14.5,12.,lb.z); al=mix(al,pc*(.45+.55*lum)*(.75+.5*mid),keepP*.8); }
        if(uProj>.001){ vec3 ax=vec3(clamp(lb.x,-5.,5.),clamp(lb.y,3.,53.),8.); vec3 to=ax-lb; float dl=length(to); vec3 ln=ldir(bA,n); float nl=max(dot(ln,to/dl),0.)*.8+.2; float df=5.5*nl/(6.+dl*dl*.35); vec3 pj=vec3(0.,1.,-90.)-lb; float dir=max(dot(ln,normalize(pj)),0.); float edge=smoothstep(4.,.0,oB(lb.xy))*smoothstep(-3.5,0.,oB(lb.xy)); gGlow=vec3(1.,.62,.24)*uProj*(df*.4+.05*dir*edge+.02*dir); } }
      vec3 ls=loc(sO,sA,P); if(inn>.5&&abs(ls.x)<9.&&ls.y<43.&&ls.z<13.&&ls.z>.6){ vec3 sd=ldir(sA,uSun); float t=(ls.z-.6)/max(-sd.z,1e-3); gSh*=sd.z<-.02?smoothstep(.4,-.4,oS(ls.xy+sd.xy*t)):0.; float kp=smoothstep(.55,.66,f3(P*.4+17.))*smoothstep(30.,34.,ls.y)*smoothstep(10.5,8.,ls.z); al=mix(al,mix(vec3(.52,.46,.37),vec3(.16,.22,.31),step(.5,f3(P*.9)))*(.7+.5*mid),kp*.6); }
      al=mix(al,vec3(.03,.026,.022),soot*.8*smoothstep(.2,.7,mid+soot*.4)); al*=mix(mix(.58,.4,inn),1.,smoothstep(.1,.85,cav)); al=mix(al,al*.14+vec3(.012,.007,.003),open); gSh*=1.-.9*open; occ*=mix(.35,1.,cav)*(1.-.9*open); diffuseColor.rgb=al*TONE; gN=n; gR=clamp(ar.g,.72,1.); gOcc=occ; gOpen=open; gLamp=vK.z;
      #ifndef FACE
      if(uWay<.5) { diffuseColor.rgb*=vec3(1.05,1.1,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(1.12,1.,.84),.42); }
      #endif`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <lights_fragment_begin>', '#define SUN_CUT\n#include <lights_fragment_begin>')
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `float lowS=smoothstep(.42,.08,uSun.y)*smoothstep(-.06,.02,uSun.y)*gDay; /* low sun turns the rock golden, and the lit valley warms its shade */ reflectedLight.directDiffuse*=gSh*mix(vec3(1.),vec3(1.32,1.02,.72),lowS*(1.-vK.x)); reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(1.42,1.16,.9),lowS*(1.-vK.x)); reflectedLight.directSpecular*=gSh*.5; float oE=mix(1.,uEnv,step(gOcc,.9)*vK.x); reflectedLight.indirectDiffuse*=gOcc*oE; reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.86,.74,.61),gDay*(1.-vK.x)); /* by day the shade of the cliff is deep, and brown from the sunlit ground below */ reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.92,1.,1.14),vK.x); reflectedLight.indirectDiffuse*=mix(mix(vec3(1.12,.99,.97),vec3(1.16,.98,.92),vK.x),vec3(1.18,.97,.82),smoothstep(.2,.9,gN.y)); reflectedLight.indirectSpecular*=gOcc*gOcc*.6;
      if(vK.x>.5){ reflectedLight.indirectDiffuse+=material.diffuseColor*(vec3(1.,.7,.42)*gLamp*gLamp*uLamp*1.35+vec3(.15,.13,.108)*(1.-gOcc)*mix(.15,1.,max(gDay,smoothstep(1.02,1.15,uEnv))) /* thrown back by the walls: from daylight, or lamps for who is inside */); } reflectedLight.indirectDiffuse+=material.diffuseColor*gGlow*3.2+vec3(.085,.056,.034)*gOpen*gDay; /* daylight that finds its way in and out again: brown, not black */`,
      );
  };
  return mat;
}
