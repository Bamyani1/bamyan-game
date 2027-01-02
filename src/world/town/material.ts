/** One material for the whole town: texture arrays, per-vertex layer, tint, weathering and night glow. */
import * as THREE from 'three';
import type { Geo } from './mb';
import { once } from '../../core/spare';
import { L } from './mb';
import { noise } from '../../core/noise';
import { BED, COOL, closing } from './lamps';
import { fine } from '../fine';
export interface TownTex {
  col: THREE.DataArrayTexture;
  nor: THREE.DataArrayTexture;
  sign: THREE.Texture;
  mask: THREE.DataTexture;
}
export function arrayTex(d: Uint8Array, s: number, n: number, srgb: boolean) {
  const t = new THREE.DataArrayTexture(d as Uint8Array<ArrayBuffer>, s, s, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return once(t);
}
/** One program for all levels: the level is a number, because every other text is one more drawing recipe (a Mac keeps 128). */
const COLLAPSE = /* glsl */ `if(uLv>.5&&texelFetch(tMask,ivec2(aE.xy*255.+.5),0).r*255.>2.5-uLv) transformed=vec3(0.,-9000.,0.);`;
/** Row 0: what hangs before a shop goes in when it closes, one texel for each open shop, the way in (x, z) times how far it is done, written by fronts.ts. Row 1: 1 for each stall that is not there now, written by stalls.ts. */
export const takenIn = new THREE.DataTexture(new Float32Array(1024 * 8), 1024, 2, THREE.RGBAFormat, THREE.FloatType);
const GOES_IN = /* glsl */ `vec4 gi=floor(aE*255.+.5); if(gi.w>3.5){ float iw=floor(gi.w/4.); transformed.xz+=texelFetch(tIn,ivec2(int(gi.z+(gi.w-iw*4.)*256.),0),0).xy*iw*.04; } else if(gi.z+gi.w>.5&&texelFetch(tIn,ivec2(int(gi.z+gi.w*256.),1),0).x>.5) transformed=vec3(0.,-9000.,0.);`;
/** Cloth in the wind: washing, awnings, shades. How loose a point is comes with the length of its normal (see slack in mb.ts). The gusts are those of the trees (sway in trees.ts), so a yard and its poplars move together. */
const CLOTH = /* glsl */ `uniform float gTime; uniform vec2 gWind;
  float loose(vec3 n,float layer){ return abs(layer*255.-${L.CLOTH}.)<.5?clamp((.9-length(n))/.6,0.,1.):0.; }
  vec3 blow(vec3 p,float k,float flat_){ float w=length(gWind),t=gTime; vec2 d=gWind/max(w,.01); float g=w*(.35+.9*(sin(t*.7+p.x*.021+p.z*.017)*.5+.5)), a=min(g,2.4), al=dot(p.xz,d), ac=dot(p.xz,vec2(-d.y,d.x));
    float q=sin(t*2.3-al*2.1+p.y*1.7), r=sin(t*3.7-al*3.9+ac*2.6-p.y*3.1), f=sin(t*(9.+a*2.)-al*8.5-ac*5.3+p.y*5.)*smoothstep(.7,2.,a);
    vec2 s=d*(.23*a+.14*a*q+.045*a*f)+vec2(-d.y,d.x)*(.085*a*r+.03*a*f); s*=k; return mix(vec3(s.x,.7*dot(s,s),s.y),vec3(0.,k*(.1*a*q+.055*a*r+.03*a*f+.06*a),0.),flat_); }`;
const BLOW = 'float lo=uLv<1.5?loose(normal,aD.x):0.; if(lo>0.) transformed+=blow(position,lo,smoothstep(.5,.8,abs(normal.y)/length(normal)));';
/** Upright bars (MB.bar): the piece turns to the viewer and never gets thinner than a point of the picture; for that every second bar goes at 26 m, then at 52 and 104, sooner when seen from the side. So a railing far away stays a railing and does not break into arcs. */
const THIN = /* glsl */ `if(abs(aD.z*255.-254.)<.5){ vec3 tc=cameraPosition-(modelMatrix*vec4(transformed,1.)).xyz; float td=length(tc), ta=td/max(.2,abs(dot(tc.xz,normal.xz))/td), rk=floor(aD.w*255.+.5); transformed.xz+=aUv.x*(normalize(vec2(tc.z,-tc.x))*max(1.,min(ta,1.6*td)/16.)*(rk>2.5?1.:1.-smoothstep(.8,1.,ta/(26.*exp2(rk))))-vec2(normal.z,-normal.x)); }`;
/** level 0 full, 1 medium, 2 far. The mask holds 2 where full detail is shown, 1 where medium is. */
export function townMaterial(t: TownTex, lv: number) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.name = 'town' + lv;
  m.userData.snow = true;
  m.shadowSide = THREE.DoubleSide;
  /* both sides cast: no lit strip at the foot of a wall */ m.customProgramCacheKey = () => 'town';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      tCol: { value: t.col },
      tNor: { value: t.nor },
      tSign: { value: t.sign },
      tMask: { value: t.mask },
      tIn: { value: takenIn },
      uLv: { value: lv },
      uGrain: fine.grain,
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute vec2 aUv; attribute vec4 aC,aD,aE; uniform float uLv; uniform sampler2D tIn,tMask; varying vec2 vU; varying vec4 vC,vD;\n${CLOTH}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
 { float k=loose(normal,aD.x); if(k>0.){ /* the folds that run through it turn towards the light and away */ vec3 n=normalize(normal),u=normalize(abs(n.y)>.7?cross(n,vec3(0.,0.,1.)):cross(n,vec3(0.,1.,0.))),v=cross(n,u); float h=smoothstep(.5,.8,abs(n.y)); vec3 o=blow(position,k,h),q=cross(u*.06+blow(position+u*.06,k,h)-o,v*.06+blow(position+v*.06,k,h)-o); objectNormal=normalize(q)*sign(dot(q,n)); } }`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvU=aUv; vC=aC; vD=aD*255.; ${GOES_IN} ${BLOW} ${THIN} ${COLLAPSE}`);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
      varying vec2 vU; varying vec4 vC,vD; vec3 vWp; /* place in the world */ uniform mediump sampler2DArray tCol,tNor; uniform float gDay; uniform sampler2D tSign; uniform float gNight,gHour,gShop,uGrain; uniform vec4 gSeason,gHim,gPost[2]; vec4 tk,tn; float tL;
      /* windows of a far house: the part of this point of the picture that they cover, so they fade into the wall instead of flickering */ vec2 pane(vec2 p,vec2 w,vec2 a,vec2 b){ vec2 l=p-w*.5,h=p+w*.5; return (floor(h)*(b-a)+clamp(fract(h)-a,vec2(0.),b-a)-floor(l)*(b-a)-clamp(fract(l)-a,vec2(0.),b-a))/w; }
      float th(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      ${noise('tns')}`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
      vWp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz; tL=floor(vD.x+.5); if(tL>99.||(vD.z>251.5&&vD.z<253.5)) gSnowK.w=0.; vec3 tint=pow(vC.rgb,vec3(2.2)); vec3 tcol; bool gut=tL==${L.GUTTER}., street=tL==${L.WALK}., pav=street||tL==${L.PAVE}., plate=pav||tL==${L.TOP}.||tL==${L.TIN}.||tL==${L.GUTTER}.; if(plate) tL=tL==${L.TIN}.?${L.CORR}.:${L.CONCRETE}.; float fc=0., fm=0.; vec2 fw=max(fwidth(vU),vec2(1e-4)); bool fac=tL==${L.FACADE}.; if(fac){ tL=${L.PLASTER}.; vec2 q=pane(vU,fw,vec2(.25,.3),vec2(.75,.75)); fc=q.x*q.y; }
      if(tL>99.){ tk=vec4(texture2D(tSign,vU).rgb,0.); tn=vec4(.5,.5,.6,1.); tcol=tk.rgb*max(tint.r,max(tint.g,tint.b));
        if(tL>100.){ /* a company's own two colours (street/board.ts): the letters of a dark pair as a stencil, board and letters in the upper and lower half of each colour byte */ tn.z=1.; vec3 cb=floor(vC.rgb*255.+.5), cg=floor(cb/16.); vec3 ca=pow(cg/15.,vec3(2.2)), ci=pow((cb-cg*16.)/15.,vec3(2.2)); /* dark letters on white look thinner than they are */ tcol=.9*mix(ca,ci,pow(clamp((tk.g-.0123)/.8265,0.,1.),ca.g>ci.g?.6:1.)); } }
      else if(tL==${L.GLASS}.){ /* coated glass in thin bars: no pane hangs quite straight, so each throws back another piece of the sky; blinds behind some, light in others */
        vec2 pq=floor(vU),pf=abs(fract(vU)-.5),pw=fwidth(vU)+.004, li=smoothstep(.475-pw,.475+pw,pf); float ba=max(li.x,li.y)*smoothstep(1.2,.3,max(pw.x,pw.y)), sw=floor(vD.w+.5), h1=th(pq+sw), h2=th(pq*1.7+sw+3.), on=step(.42,h2)*(.3+.7*h1)*(.55+.45*fract(vU.y));
        tcol=mix(tint*(.62+.38*h1)+vec3(.1,.095,.085)*step(.72,h1)*step(fract(vU.y),.35+h2*.6),vec3(.5),ba); tk=vec4(ba,1.,1.,mix(1.-on,1.,ba)); tn=vec4(vec2(.5)+(vec2(h1,h2)-.5)*.05*(1.-ba),mix(.09,.45,ba),1.); }
      else { vec2 tu=vU; vec2 gx=dFdx(vU),gy=dFdy(vU);
        // sheets: shift every panel by whole ridges so rust never repeats side by side
        if(tL==${L.CORR}.){ float q=floor(vU.x)+floor(vD.w+.5)*7.; tu+=vec2(floor(th(vec2(q,3.))*12.)/12.,th(vec2(q,9.))); }
        else if(tL==${L.SHUTTER}.){ float q=floor(vU.y)+floor(vD.w+.5)*5.; tu+=vec2(th(vec2(q,5.)),floor(th(vec2(q,2.))*16.)/16.); }
        tk=textureGrad(tCol,vec3(tu,tL),gx,gy); tn=textureGrad(tNor,vec3(tu,tL),gx,gy);
        if(tL==${L.SHUTTER}.){ // rust taken across the slats at another scale, so it does not repeat with them
          float ru=1.-texture(tCol,vec3(vU.yx*.41+vec2(vD.w*.37,vD.w*.11),tL)).a; ru*=smoothstep(.4,.75,tns(vec2(dot(vWp.xz,vec2(.31,.27)),vWp.y*.35)+vD.w)); tk=vec4(mix(vec3(.6),vec3(.2,.08,.035),ru),1.-ru); }
        if(tL==${L.CORR}.){ float big=tns(vec2(dot(vWp.xz,vec2(.31,.27)),vWp.y*.35)+vD.w); float keep=smoothstep(.45,.8,big); float ru=1.-tk.a; vec3 clean=vec3(.56)*mix(1.,.8,ru); tk=vec4(mix(clean,tk.rgb,max(keep,1.-smoothstep(.0,.25,ru))),1.-ru*keep); }
        if(tL==${L.BRICKMUD}.){ /* old brick is washed over with mud: soft joints, whole patches without any */ vec3 av=textureLod(tCol,vec3(tu,tL),9.).rgb; tk.rgb=mix(tk.rgb,av,.2+.5*smoothstep(.45,.7,tns(vec2(dot(vWp.xz,vec2(.31,.27)),vWp.y*.5)+vD.w))); }
        if((tL<2.5||(tL>5.5&&tL<8.5)||tL==${L.BUFF}.||tL==${L.PAKHSA}.||tL==${L.DAUB}.)&&length(vViewPosition)<9.){ // an arm's length away: the grain of the same stuff, four times finer, where the picture itself gets soft
          float gl=tL==${L.PLASTER}.||tL==${L.CONCRETE}.||tL==${L.BRICK}.||tL==${L.BUFF}.?${L.PLASTER}.:${L.MUD}., k=smoothstep(9.,2.5,length(vViewPosition)); vec3 gu=vec3(vU*4.3+.37,gl); vec3 gc=textureGrad(tCol,gu,gx*4.3,gy*4.3).rgb; tk.rgb*=mix(1.,clamp(gc.g/textureLod(tCol,gu,9.).g,.5,1.5),k*.8); tn.xy+=(textureGrad(tNor,gu,gx*4.3,gy*4.3).xy-.5)*k*.7; }
        else if((tL==${L.WOOD}.||tL==${L.DOORPLANK}.||tL==${L.DOORWOOD}.||tL==${L.PLANKS}.)&&uGrain>.5&&length(vViewPosition)<4.5){ // grain of the wood: rings, fibres and dry splits run along each board
          float gd=length(vViewPosition), k=smoothstep(4.5,2.5,gd)*(tL==${L.DOORWOOD}.?.45:1.); vec2 w=tL==${L.WOOD}.?vU*vec2(.3,1.5):tL==${L.PLANKS}.?vU*1.2:vU*vec2(1.,2.); float bd=floor(vU.x*6.)*17., bt=abs(vU.y-.498);
          if(tL==${L.DOORPLANK}.&&min(bt,abs(bt-.357))<.037){ w=w.yx; bd=floor(vU.y*3.)*31.+7.; } /* the battens lie across */
          w.x+=.02*tns(w*vec2(11.,1.6)+bd); float ri=tns(vec2(w.x*170.,w.y*2.3+bd)), fi=mix(.5,tns(vec2(w.x*560.,w.y*11.+bd)),smoothstep(3.,1.5,gd)), sp=smoothstep(.045,.0,abs(tns(vec2(w.x*34.,w.y*1.1+bd))-.5))*smoothstep(.55,.7,tns(vec2(w.x*9.,w.y*1.7+bd+3.)));
          tk.rgb*=1.+k*((ri-.5)*.46+(fi-.5)*.44)-k*sp*.6; tn.xy+=vec2(fi-.5+(ri-.5)*.8,0.)*k*.3; }
        tcol=plate?tint*vec3(.78,.83,.68)*(tL==${L.CORR}.?min(tk.g/.56,1.3):clamp(tk.g/textureLod(tCol,vec3(tu,tL),9.).g,.5,1.5)):tk.rgb*mix(vec3(max(tint.r,max(tint.g,tint.b))),tint,tk.a);
        if(pav){ /* slabs of 45 cm: some darker, some sunk, dust in the joints and drifted over whole stretches. Along a street every owner paved his own stretch: slabs, small grey blocks laid in bond, or asphalt */ float sk=0.; if(street){ float sh=th(floor(vec2(vU.x*.185,vU.y*.07))+31.); sk=sh<.2?2.:sh<.5?1.:0.; } vec2 pq=sk==1.?vec2(vU.x*12.+.5*floor(vU.y*24.),vU.y*24.):vU*5.333, pw=fwidth(pq)+.001, pf=abs(fract(pq)-.5); if(sk==1.) tcol=vec3(dot(tcol,vec3(.34)))*vec3(.98,1.,1.03); if(sk==2.) tcol=vec3(.07,.07,.075)*(.75+.5*clamp(tk.g/.5,.4,1.6)); float near=sk==2.?0.:smoothstep(.55,.12,max(pw.x,pw.y)), h1=th(floor(pq)), jo=max(smoothstep(.47-pw.x,.49,pf.x),smoothstep(.47-pw.y,.49,pf.y))*near, dr=smoothstep(.42,.72,tns(vWp.xz*.33)*.7+tns(vWp.xz*1.9)*.3); tcol*=1.+(.3*h1-.17)*near*(1.-.6*dr); tcol*=1.-.42*jo*(1.-.75*dr); tcol=mix(tcol,vec3(.3,.245,.18)*(.8+.4*tk.g),dr*.55); tn.xy+=(vec2(th(floor(pq)+7.),th(floor(pq)+3.))-.5)*.05*near; } }
      if(tL==${L.LEAVES}.){ /* vines and vegetables turn yellow, then fall */ float lh=th(floor(vU*34.)+floor(vWp.xz*3.)); if(lh<gSeason.y*1.02) discard; float lu=dot(tcol,vec3(.3,.6,.1)); tcol=mix(tcol,lu*mix(vec3(2.5,1.7,.3),vec3(2.3,1.1,.3),lh),smoothstep(lh*.5,lh*.5+.5,gSeason.x)*.9); }
      float cd=length(vViewPosition),fr=1.-.7*smoothstep(35.,110.,cd); float along=dot(vWp.xz,vec2(.7,.71)); float mac=tns(vec2(along*.45,vWp.y*.6)+vWp.xz*.13); 
      bool room=vD.z>251.5&&vD.z<253.5; float inl=room&&vD.y<250.5?vD.y/250.:0.; if(vD.y<251.&&!room){ float hb=vD.y/40.; float nz=tns(vec2(along*1.7,vWp.y*2.)); float spl=smoothstep(.95,.05,hb+(nz-.5)*.7); vec3 dirt=vec3(.30,.225,.145); tcol=mix(tcol,tcol*.55+dirt*.32,spl*.75); tcol*=.84+.3*mac; }
      if(vD.z<251.){ float ht=vD.z/40.; float st=tns(vec2(along*5.,vWp.y*.25+7.))*tns(vec2(along*1.3,3.)); float run=smoothstep(.22,.62,st)*smoothstep(2.3,.0,ht); 
#ifdef WEAR
        run*=.25; /* the city's wear brings its own */
#endif
        tcol*=1.-.42*run*fr; tcol*=mix(.86,1.,smoothstep(0.,.35,ht)); }
      bool mudw=tL<1.5||tL==${L.PAKHSA}.||tL==${L.DAUB}.;
      if(mudw){ // fresh or worn plaster, rain runnels, cracks
        float wo=fract(vD.w*.618); float ru=smoothstep(.5,.78,tns(vec2(along*3.4,vWp.y*.16+vD.w)))*(.35+.65*tns(vec2(along*.6,vWp.y*.5))); tcol*=1.-(.16+.24*wo)*ru*fr; float pa=smoothstep(.55,.72,tns(vWp.xz*.31+vWp.y*.42+vD.w)); tcol=mix(tcol,tcol*vec3(.80,.78,.77),pa*wo); tcol=mix(tcol,tcol*vec3(1.13,1.1,1.04),(1.-wo)*.6*(1.-pa)); { vec2 rp=vec2(vWp.x+vWp.y*.9,vWp.z-vWp.y*1.1)*.55+vD.w*3.1; float re=tns(rp)+.16*tns(rp*5.)+.05*tns(rp*19.); re=smoothstep(.86,.93,re)*step(.45,fract(vD.w*.377)); tcol=mix(tcol,vec3(dot(tcol,vec3(.333)))*vec3(1.2,1.09,.93),re*.45); } /* later repairs in another mud */
        if(cd<34.){ vec2 cp=vec2(along*1.1+tns(vec2(along,vWp.y)*2.7)*.5,vWp.y*.55+tns(vec2(vWp.y,along)*3.1)*.35)+vD.w; float ck=1.-smoothstep(.0015,.0095,abs(tns(cp)-.5)); { /* courses of rammed or plastered mud, and chopped straw */ float yy=vWp.y+.09*tns(vec2(along*.8,vD.w)); float cj=abs(fract(yy/.55)-.5)*2.; tcol*=1.-.13*smoothstep(.93,.995,cj)*tns(vec2(along*2.1,floor(yy/.55)))*smoothstep(34.,14.,cd); vec2 sp=vec2(along,vWp.y)*vec2(38.,105.)+7.*tns(vec2(along,vWp.y)*3.); float sw=smoothstep(.93,.98,th(floor(sp)))*smoothstep(12.,4.,cd); tcol=mix(tcol,tcol*1.2+.015,sw*.35); }
          tcol*=1.-(room?.14:.28)*ck*smoothstep(.42,.64,tns(cp*.6+9.))*smoothstep(34.,18.,cd); } }
      if(mudw||tL==${L.MUDFAC}.||tL==${L.ROOF}.){ float lu=dot(tcol,vec3(.2126,.7152,.0722)); tcol=mix(vec3(lu),tcol,tL==${L.BRICKMUD}.?.88:.75)*1.06; } // Bamyan mud is a pale grey beige
      if(mudw) tcol=mix(vec3(dot(tcol,vec3(.4,.4,.2))),tcol,.68)*vec3(1.1,1.09,.89); /* mud in the real light is a little paler and greyer than its texture */
      if(vWp.z>12000.&&(mudw||tL==${L.MUDFAC}.||tL==${L.ROOF}.)) tcol=mix(vec3(dot(tcol,vec3(.35,.45,.2)))*vec3(1.04,1.,.9),tcol,.55)*1.32; /* at Band-e Amir they plaster with the pale lime earth of the shore */
      bool goes=gPost[0].w+gPost[1].w>0., hangs=gHim.w>0.&&(tL==${L.CLOTH}.||tL==${L.FABRIC}.);
      if(goes||hangs){ /* what hides him from the lens: a pillar goes as a whole, cloth opens where his picture is (actors/view_clear.ts) */ float nK=0.,fl=gHim.y-1.675*gHim.w;
        if(goes&&dot(normalize(vNormal),viewMatrix[1].xyz)<.7) for(int i=0;i<2;i++) nK=max(nK,gPost[i].w*(1.-smoothstep(gPost[i].z-.12,gPost[i].z,distance(vWp.xz,gPost[i].xy)))*smoothstep(fl+.02,fl+.1,vWp.y)*(1.-smoothstep(fl+2.4,fl+2.9,vWp.y)));
        if(hangs){ vec3 nH=(viewMatrix*vec4(gHim.xyz,1.)).xyz; float nT=vViewPosition.z/-nH.z; if(nT>0.&&vViewPosition.z<-nH.z+.15) nK=max(nK,1.-smoothstep(.85,1.1,length((-vViewPosition.xy/nT-nH.xy)/vec2(.31,gHim.w)))); }
        if(nK>0.&&1.-nK<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; }
      if(fc>0.){ /* far windows: no two panes alike. Each hangs a little askew and throws back its own piece of the sky, some are dark, a blind or a curtain is down behind others; all one grey only where a window is smaller than a point */ vec4 gk=textureLod(tCol,vec3(.5,.5,${L.WINALU}.),9.); float wv=smoothstep(.9,.3,max(fw.x,fw.y)), w1=th(floor(vU)+floor(vD.w+.5)*3.1), w2=th(floor(vU)*1.7+floor(vD.w+.5)+5.), bl=step(.76,w2)*wv*smoothstep(.31+.35*w1,.35+.35*w1,fract(vU.y)); tcol=mix(tcol,mix(gk.rgb*mix(.5,.25+.5*w1,wv),vec3(.5,.46,.38)*(.55+.6*w1),bl),fc); tn=mix(tn,mix(textureLod(tNor,vec3(.5,.5,${L.WINALU}.),9.),vec4(.5+(w1-.5)*.07,.5+(w2-.5)*.07,mix(.1,.7,bl),1.),wv),fc); fm=.7*fc*wv*(1.-bl)*step(.25,w1); }
      { /* the wear of a city (core/wear.ts): none on goods and lamps, half on cloth, a film on glass */ bool gd=tL==${L.EMIT}.||tL==${L.CARPET}.||(tL>15.5&&tL<25.5)||tL==${L.MEAT}.||(tL>32.5&&tL<35.5)||(tL>43.5&&tL<49.5), gl=tL==${L.GLASS}.||tL==${L.WINWOOD}.||tL==${L.WINALU}.||tL==${L.WINCASE}.||tL==${L.WINPLAST}.||tL==${L.SOLAR}.;
        gWearK=vec4(vD.y<250.5?vD.y/40.:-1.,vD.z<250.5?vD.z/40.:-1.,gd?0.:tL==${L.CLOTH}.?.5:1.,gl?1.:0.); { float own=fract(floor(vD.w+.5)*.7548777+.31); gWearRun=(own<.45?.15+.5*own:own<.8?.55:1.1)*(mudw||tL==${L.BRICK}.||tL==${L.BUFF}.?.55:1.); } gLitter=gut?1.6:pav?.6:plate&&tL==${L.CONCRETE}.?.5:0.; /* pavements and kerbs; most of it ends in the gutter */
        if(gut){ /* an open gutter: dark damp sludge in stretches, dry dust between them */ float dp=(1.-uGTidy)*smoothstep(.5,.66,.5+.25*sin(vWp.x*.31+sin(vWp.z*.19)*2.3)+.25*sin(vWp.z*.27+vWp.x*.11)+.04*sin(vWp.x*3.1+vWp.z*2.3)); tcol=mix(tcol,tcol*.3+vec3(.008,.01,.008),.9*dp); tn=mix(tn,vec4(.5,.5,.5,tn.w),.7*dp); /* damp, not a mirror: seen flat, a smooth wet floor throws back the whole sky and turns pale blue */ gWearK.z=1.-.7*dp; } }
      diffuseColor.rgb*=tcol;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(tn.z,.06,1.);')
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=fm>0.?fm:tL==${L.GLASS}.?.72*(1.-tk.r):plate?0.:(tL==${L.METAL}.||tL==${L.CORR}.)?.35*tk.a*smoothstep(.75,.35,tn.z):0.;`)
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `if(tL<99.){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vU),s1=dFdy(vU); vec3 q1p=cross(q1,normal),q0p=cross(normal,q0); vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y; float dt=max(dot(T,T),dot(B,B)); float sc=dt==0.?0.:inversesqrt(dt); vec2 nn=(tn.xy*2.-1.)*(mudw?tL==${L.BRICKMUD}.?.7:.55:1.15); float nzz=sqrt(max(.15,1.-dot(nn,nn))); normal=normalize(T*(nn.x*sc)+B*(nn.y*sc)+normal*nzz); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `{ float g=vC.a; vec3 warm=vec3(1.,.72,.44); float nt=smoothstep(.05,.7,gNight), sd=floor(vD.w+.5); bool win=tL==${L.WINWOOD}.||tL==${L.WINALU}.||tL==${L.WINCASE}.||tL==${L.WINPLAST}.||tL==${L.GLASS}.;
        if(mod(sd,2.)>.5&&!(vD.z>251.5&&vD.z<253.5)){ /* shops and houses: every shop puts its lamp out at its own hour, and people go to bed */ nt*=smoothstep(0.,.03,(win?${BED[0]}.+${BED[1]}*fract(g*7.3+sd*.37):${closing('sd')})-(win?gHour:gShop)); if(!win&&tL!=${L.EMIT}.) warm=2.7*(fract(sd*.618)<${COOL}?vec3(.86,.93,1.):warm); }
        if(win){ float gl=1.-tk.a; float cur=.55+.45*tns(vU*vec2(5.,2.)+g*40.); totalEmissiveRadiance+=mix(vec3(1.,.55,.22),vec3(.95,.78,.5),step(.82,g))*gl*g*nt*cur*1.25; }
        else if(fac){ /* lamps behind far windows stay single points of light: where windows are smaller than a point, one stands for two, four or more. One in five, as many as one still tells apart from there; each with its own hour */ float ls=exp2(max(0.,ceil(log2(1.4*max(fw.x,fw.y))))); vec2 lu=vU/ls, lq=pane(lu,fw/ls,vec2(.25,.3),vec2(.75,.75)); float h=th(floor(lu)+floor(vD.w+.5)*7.), k=.43+2.8*h; if(h<.2) totalEmissiveRadiance+=mix(vec3(1.,.55,.22),vec3(.95,.78,.5),step(.82,k))*k*lq.x*lq.y*1.6*smoothstep(.05,.7,gNight)*smoothstep(0.,.03,${BED[0]}.+${BED[1]}*fract(k*7.3+sd*.37)-gHour); }
        else if(tL==${L.EMIT}.) totalEmissiveRadiance+=pow(vC.rgb,vec3(2.2))*mix(vec3(1.),vec3(1.,.74,.44),step(.95,g))*g*(.12+5.5*nt);
        else totalEmissiveRadiance+=diffuseColor.rgb*g*(warm*nt*1.15+vec3(.8,.75,.66)*gDay*1.5*step(.58,g)); }`,
      )
      .replace(
        '#include <aomap_fragment>',
        '{ float ind=room?.34:1.; /* outside, pale ground in the sun lights the walls and the shade under the awnings */ reflectedLight.indirectDiffuse*=room?vec3(tn.w*ind):mix(1.,tn.w,.8)*vec3(1.34,1.28,1.18); reflectedLight.indirectSpecular*=tn.w*ind; /* daylight from windows and doors: cool beside them, warm where it has been thrown back by walls */ reflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(vec3(1.02,.86,.68),vec3(.98,1.,1.03),smoothstep(.15,.7,inl))*inl*(.55+.75*inl)*gDay*tn.w*3.4; /* by night a little of the bulb comes back from every wall */ if(room) reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.68,.4)*.05*smoothstep(.02,.4,gNight)*tn.w; }',
      );
  };
  return m;
}
export function townDepth(t: TownTex, lv: number, season: THREE.IUniform) {
  const m = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => 'towndepth';
  m.onBeforeCompile = (s) => {
    s.uniforms.uLv = { value: lv };
    s.uniforms.tMask = { value: t.mask };
    s.uniforms.tIn = { value: takenIn };
    s.uniforms.gSeason = season;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute vec4 aD,aE; uniform float uLv; uniform vec4 gSeason; uniform highp sampler2D tIn,tMask;\n${CLOTH}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${GOES_IN} ${BLOW} ${COLLAPSE} if(gSeason.y>.5&&abs(aD.x*255.-${L.LEAVES}.)<.5) transformed=vec3(0.,-9000.,0.); /* fallen leaves cast no shade */`,
      );
  };
  return m;
}
/** Sends the corners of a new shape to the graphics chip in pieces, one at each call, and says when all are there. A whole street block at once, up to 7 MB, halted the game for 40 ms. The numbers of the corners stay as they are, because props.ts changes them. */
export function feed(b: THREE.BufferGeometry, gl: WebGL2RenderingContext) {
  const to = gl.COPY_WRITE_BUFFER,
    L = Object.entries(b.attributes as Record<string, THREE.BufferAttribute>).map(([name, a]) => ({
      name,
      a,
      d: a.array as Float32Array | Int8Array | Uint8Array,
      buf: gl.createBuffer()!,
    }));
  let i = 0,
    at = 0;
  b.addEventListener('dispose', () => {
    for (const q of L) gl.deleteBuffer(q.buf);
  });
  return (room: number) => {
    while (i < L.length && room > 0) {
      const { d, buf } = L[i],
        size = d.BYTES_PER_ELEMENT,
        n = Math.min(d.length - at, Math.ceil(room / size));
      gl.bindBuffer(to, buf);
      if (!at) gl.bufferData(to, d.byteLength, gl.STATIC_DRAW);
      gl.bufferSubData(to, at * size, d, at, n);
      at += n;
      room -= n * size;
      if (at >= d.length) {
        i++;
        at = 0;
      }
    }
    gl.bindBuffer(to, null);
    if (i < L.length) return false;
    for (const { name, a, d, buf } of L)
      b.setAttribute(
        name,
        new THREE.GLBufferAttribute(
          buf,
          d instanceof Float32Array ? gl.FLOAT : d instanceof Int8Array ? gl.BYTE : gl.UNSIGNED_BYTE,
          a.itemSize,
          d.BYTES_PER_ELEMENT as 1 | 4,
          a.count,
          a.normalized,
        ) as unknown as THREE.BufferAttribute,
      );
    return true;
  };
}
export function toGeometry(g: Geo) {
  const b = new THREE.BufferGeometry();
  const A = (a: Float32Array | Int8Array | Uint8Array, n: number, norm = false) => {
    const q = new THREE.BufferAttribute(a, n, norm);
    q.onUpload(function (this: { array: unknown }) {
      this.array = null;
    } as never);
    return q;
  };
  b.setAttribute('position', A(g.p, 3));
  b.setAttribute('normal', A(g.n, 4, true));
  b.setAttribute('aUv', A(g.uv, 2));
  b.setAttribute('aC', A(g.c, 4, true));
  b.setAttribute('aD', A(g.d, 4, true));
  b.setAttribute('aE', A(g.e, 4, true));
  const ix = g.p.length / 3 < 65536 ? new Uint16Array(g.i) : g.i;
  b.setIndex(new THREE.BufferAttribute(ix, 1));
  b.boundingBox = new THREE.Box3(new THREE.Vector3(g.box[0], g.box[1], g.box[2]), new THREE.Vector3(g.box[3], g.box[4], g.box[5]));
  b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere());
  return b;
}
/** Sagging wires drawn as ribbons that never get thinner than a pixel. seg: x0,y0,z0,x1,y1,z1,drop */
export function wireMesh(seg: number[], N = 8) {
  const n = seg.length / 7,
    p = new Float32Array(n * (N + 1) * 6),
    d = new Float32Array(n * (N + 1) * 6),
    s = new Float32Array(n * (N + 1) * 2),
    ix: number[] = [];
  let o = 0;
  const lo = new THREE.Vector3(1e9, 1e9, 1e9),
    hi = lo.clone().negate();
  for (let i = 0; i < n; i++) {
    const q = i * 7,
      dx = seg[q + 3] - seg[q],
      dy = seg[q + 4] - seg[q + 1],
      dz = seg[q + 5] - seg[q + 2],
      drop = seg[q + 6];
    for (let k = 0; k <= N; k++) {
      const t = k / N,
        x = seg[q] + dx * t,
        y = seg[q + 1] + dy * t - 4 * drop * t * (1 - t),
        z = seg[q + 2] + dz * t,
        ty = dy - 4 * drop * (1 - 2 * t);
      for (const e of [-1, 1]) {
        p.set([x, y, z], o * 3);
        d.set([dx, ty, dz], o * 3);
        s[o] = e;
        o++;
      }
      lo.min(_v.set(x, y, z));
      hi.max(_v);
      if (k < N) {
        const a = o - 2;
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aT', new THREE.BufferAttribute(d, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  g.setIndex(ix);
  g.boundingBox = new THREE.Box3(lo, hi);
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
}
const _v = new THREE.Vector3();
export function wireMaterial() {
  const m = new THREE.MeshBasicMaterial({ color: 0x0c0b0b, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  m.customProgramCacheKey = () => 'townwire';
  m.onBeforeCompile = (s) => {
    s.uniforms.uPx = m.userData.px = { value: 0.001 };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aT; attribute float aS; uniform float uPx; varying float vA; varying vec2 vE;')
      .replace(
        '#include <project_vertex>',
        'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.); vec3 tv=mat3(modelViewMatrix)*aT; vec3 sd=normalize(cross(tv,mvPosition.xyz)); float px=-mvPosition.z*uPx; float hc=max(.011,px*.5), hw=hc+px*.8; vE=vec2(aS*hw,hc)/px; vA=min(1.,.011/hc)*(1.-smoothstep(260.,420.,-mvPosition.z)); mvPosition.xyz+=sd*aS*hw; gl_Position=projectionMatrix*mvPosition;',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vA; varying vec2 vE;')
      .replace('#include <color_fragment>', 'diffuseColor.a*=vA*smoothstep(vE.y+.8,vE.y-.5,abs(vE.x));');
  };
  return m;
}
/** Far window lights: one point each. */
export function nightPoints(a: Float32Array) {
  const n = a.length / 4,
    p = new Float32Array(n * 3),
    w = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p.set(a.subarray(i * 4, i * 4 + 3), i * 3);
    w[i] = a[i * 4 + 3];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aW', new THREE.BufferAttribute(w, 1));
  const m = new THREE.PointsMaterial({
    color: 0xffa050,
    size: 1,
    sizeAttenuation: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  m.customProgramCacheKey = () => 'townnight';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aW; varying float vN; uniform float gNight,gHour;')
      .replace(
        'gl_PointSize = size;',
        'float dd=-mvPosition.z; gl_PointSize=clamp(1500./dd,1.6,7.)*(.7+aW*.6); vN=aW*smoothstep(.1,.8,gNight)*(aW>.9?1.:smoothstep(0.,.05,' +
          BED[0] +
          '.+' +
          BED[1] +
          '*fract(aW*37.)-gHour)) /* street lamps burn on, houses go dark one by one */*smoothstep(160.,420.,dd)*clamp(900./dd,.35,1.);',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vN;')
      .replace(
        '#include <color_fragment>',
        'float rr=length(gl_PointCoord-.5)*2.; diffuseColor.rgb*=mix(vec3(1.,.75,.5),vec3(1.25,1.2,1.1),step(.9,vN)); diffuseColor.rgb*=2.4; diffuseColor.a*=vN*smoothstep(1.,.2,rr);',
      );
  };
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  return o;
}
