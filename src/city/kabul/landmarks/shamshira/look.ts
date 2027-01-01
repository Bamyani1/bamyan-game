/** What the mosque is made of, drawn by one shader: painted plaster with rain streaks, white stucco, blue sheet with standing seams, glass, relief nets, dressed stone, flagstones. */
import * as THREE from 'three';
import { noise } from '../../../../core/noise';
export function look(domeAt: number) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, name: 'shamshira', userData: { snow: true } });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aC; varying vec4 vC; varying vec3 vP,vNo;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvC=vec4(aC.rgb*aC.rgb*(aC.rgb*.305+.682)+aC.rgb*.0125,aC.w*255.); vP=position; vNo=normal;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec4 vC; varying vec3 vP,vNo; float gRo=.92; ${noise('mn')} float mh(vec2 p){ p=fract(p*vec2(.3183099,.3678794)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        /* stones laid in rows: x light in the joint, y a number of the stone */
        vec2 laid(vec2 p,vec2 q,float px){ p/=q; float r=floor(p.y); p.x+=mh(vec2(r,3.))*3.; vec2 c=vec2(floor(p.x),r),f=abs(fract(p)-.5)*q; vec2 e=q*.5-f; float w=min(e.x,e.y); return vec2(mix(smoothstep(.006,.03,w),.9,smoothstep(.02,.09,px)),mh(c)); }`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `float mk=floor(vC.w/16.+.001), mo=(vC.w-mk*16.)/15.; vec3 an=abs(vNo), sc=vC.rgb; vec2 sp=an.y>.7?vP.xz:an.x>an.z?vP.zy:vP.xy;
        /* metres of wall under one pixel: finer patterns fade into their mean */ vec2 mw=max(abs(dFdx(sp)),abs(dFdy(sp))); float pm=max(mw.x,mw.y), up=1.-an.y;
        float big=mix(mn(sp*.55+7.),.5,smoothstep(.4,1.2,pm)), mid=mix(mn(sp*2.7),.5,smoothstep(.1,.3,pm)), fin=mix(mn(sp*23.),.5,smoothstep(.012,.04,pm));
        float run=mix(mn(vec2(sp.x*3.1,sp.y*.31+2.))*.65+mn(vec2(sp.x*9.,sp.y*.5))*.35,.5,smoothstep(.08,.3,pm))*up;
        /* metres under the ledge above: rain and birds leave their marks there */ float dn=vP.x>9.3?(vP.x>15.&&vP.y<6.05?6.05-vP.y:9.):vP.y<4.76?4.76-vP.y:vP.y<7.?7.-vP.y:vP.y<11.66?11.66-vP.y:vP.y<12.6?12.6-vP.y:vP.y<15.1?15.1-vP.y:9.;
        float soot=smoothstep(2.4,0.,dn)*smoothstep(.3,.72,run+.2*big)*up, off=smoothstep(.66,.74,mix(mn(sp*1.3+11.)*.7+mn(sp*6.)*.3,.5,smoothstep(.1,.4,pm)))*up;
        if(mk<.5||(mk>3.5&&mk<4.5)){
          sc*=.88+.17*big+.1*mid; sc=mix(sc,sc*vec3(.70,.64,.56),.72*smoothstep(.46,.8,run)); sc*=.95+.1*fin; sc=mix(sc,vec3(.27,.23,.17),.42*soot); sc=mix(sc,vec3(.52,.47,.38),.55*off);
          sc=mix(sc,vec3(.33,.27,.19),.5*smoothstep(1.9,.1,vP.y)*(.5+mid)*up); gRo=.86+.1*fin;
          if(mk>3.5){ vec2 q=vec2(sp.x+sp.y,sp.x-sp.y)*3.9, f=abs(fract(q)-.5); float l=smoothstep(.30,.36,max(f.x,f.y)), dot4=1.-smoothstep(.09,.13,length(fract(q)-.5)); sc=mix(sc*.93,vec3(.71,.66,.55),mix(max(l,dot4),.55,smoothstep(.05,.14,pm))); }
        } else if(mk<1.5){ sc*=.9+.12*big+.08*mid; sc=mix(sc,sc*vec3(.62,.58,.52),.75*smoothstep(.44,.78,run)); sc*=.96+.08*fin; sc=mix(sc,vec3(.26,.23,.19),.5*soot); sc=mix(sc,vec3(.33,.28,.21),.35*smoothstep(1.2,.1,vP.y)*up); }
        else if(mk<2.5||mk>6.5&&mk<7.5){
          /* sheets half a metre wide, their seams run down the slope */ vec2 dm=vP.xz-vec2(${domeAt.toFixed(2)},0.); float ac=mk>6.5?atan(dm.y,dm.x)*48./6.2831853:(an.x>an.z?vP.z:vP.x)/.52, wd=mk>6.5?length(dm)*.131:.52;
          float f=abs(fract(ac)-.5)*wd, px=max(pm,.002), seam=1.-smoothstep(.014,.014+px*1.4,wd*.5-f); float n=mh(vec2(floor(ac),floor(mk)));
          sc*=.8+.25*n*(1.-smoothstep(.2,.5,pm))+.25*mid; sc=mix(sc,sc*.5,.6*seam*(1.-smoothstep(.1,.3,pm)));
          sc=mix(sc,vec3(.30,.27,.23),.38*smoothstep(.45,.8,mn(sp*.9+3.))+.14*mid); gRo=.5+.25*mid; }
        else if(mk<3.5){ sc*=.6+.8*mn(sp*.6+vec2(vP.y*.1,3.)); gRo=.14; gWearK.w=1.; /* glass: only a film of the city's wear */ }
        else if(mk<5.5){ vec2 q=laid(sp,vec2(.74,.36),pm); sc*=(.72+.34*q.y+.14*mid)*mix(.55,1.,q.x)*(.95+.1*fin); sc=mix(sc,sc*vec3(.6,.6,.52),.5*smoothstep(-2.,-4.4,vP.y)); }
        else if(mk>7.5){ vec2 q=laid(sp,vec2(.6,.6),pm); sc*=(.8+.22*q.y+.12*mid)*mix(.62,1.,q.x)*(.94+.12*fin); }
        else { sc*=.9+.14*mid; gRo=.62; }
        if(mk<1.5||(mk>3.5&&mk<4.5)) gWearK.z=.35; /* plaster and trim carry stains of their own: little of the city's wear on top */
        diffuseColor.rgb*=sc*mix(.35,1.,mo);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRo;');
  };
  return m;
}
