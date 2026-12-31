/** Shader of the skins of a sports ground, in the order of SKINS from `render` on. Lines on the ground are worked out from the place on it (metres from its middle), so they stay sharp near and calm far away. */
export const SPORT_LINES = /* glsl */ `
float spLine(float d,float h,float w){ return clamp((h+w*.5-d)/w,0.,1.)*min(1.,2.*h/w); }
float spBox(vec2 p,vec2 b){ vec2 q=abs(p)-b; return abs(length(max(q,0.))+min(max(q.x,q.y),0.)); }
float spPitch(vec2 q){ vec2 s=vec2(abs(q.x),q.y); float r=length(q), d=min(spBox(q,vec2(52.5,34.)),max(s.x,abs(q.y)-34.)); d=min(d,min(abs(r-9.15),max(r-.1,0.)));
  d=min(d,min(spBox(s-vec2(44.25,0.),vec2(8.25,20.16)),spBox(s-vec2(49.75,0.),vec2(2.75,9.16)))); float a=length(s-vec2(41.5,0.)); d=min(d,max(a-.1,0.)); if(s.x<36.) d=min(d,abs(a-9.15));
  vec2 c=vec2(52.5-s.x,34.-abs(q.y)); if(c.x>0.&&c.y>0.) d=min(d,abs(length(c)-1.)); return d; }`;
/** first: number of the first of these skins. */
export const sport = (first: number) => /* glsl */ `int sp=bId-${first}; float w=max(length(bGx),length(bGy))+1e-4, n1=bns(vBu*.37+vK.z*7.), n2=bns(vBu*1.9+vK.z*3.), n3=bns(vBu*vec2(3.1,.13)+vK.z*9.), fine=1.-smoothstep(.02,.12,w);
  if(sp<3||sp==7){ /* render, paint and concrete: rain runs down from the top, dust and damp sit at the foot */ float up=float(sp!=7); bc*=.8+.24*n1+.16*n2; bc*=1.-fine*.16*bns(vBu*23.);
    bc*=1.-up*.34*smoothstep(.5,.85,n3*.75+n2*.3)*smoothstep(3.2,.0,vW.y); float damp=up*smoothstep(1.3,-.2,vW.x-n2*1.1); bc=mix(bc,vec3(.235,.185,.13)*(.8+.4*n2),damp*.62);
    if(sp==1||sp==2){ vec2 cq=vBu+vBp.xz*.61; float chip=smoothstep(.73,.79,bns(cq*2.3)*.45+bns(cq*vec2(9.,6.))*.35+bns(cq*27.)*.2+.1*smoothstep(1.4,.2,vW.x)); bc=mix(bc,vec3(.3,.23,.17),chip*.6*(1.-smoothstep(.03,.2,w))); }
    if(sp==7){ bc=mix(bc,vec3(.27,.225,.165),smoothstep(.45,.8,n1*.6+bns(vBu*.09)*.5)*.6); vec2 j=abs(fract(vBu/4.)-.5)*4.; bc*=1.-.5*spLine(2.-max(j.x,j.y),.02,w); float cr=abs(bns(vBu*.8+n2*.5)-.5); bc*=1.-.3*fine*smoothstep(.012,.0,cr); } }
  else if(sp<6){ /* seats side by side, bleached by the sun, some darker, dust on them */ float c=vBu.x/.5, g=abs(fract(c)-.5), id=bns(vec2(floor(c)*7.3,floor(vBu.y)*3.7)+vK.z); bc*=.78+.4*id; bc=mix(bc,vec3(dot(bc,vec3(.4,.5,.1)))+vec3(.03,.025,.02),.12+.3*n1); bc*=1.-.62*spLine(.5-g,.09,w/.5)*vK.w; bc*=.9+.2*n2; }
  else if(sp==6){ if(vK.w<.5) bc=vec3(.44,.375,.27); float g=abs(fract(vBu.x/.9)-.5); bc*=.86+.2*n1+.1*bns(vBu*vec2(1.1,.12)); bc*=1.-.3*spLine(.5-g,.035,w/.9); bc=mix(bc,vec3(.3,.27,.22),.3*smoothstep(.5,.85,n3)); }
  else if(sp==8){ /* artificial turf: rolls 4 m wide, flattened where most is played, sand and dust in it */ vec2 q=vBu; float roll=bns(vec2(floor(q.x/4.)*5.3,3.)), far=bns(q*.11), play=exp(-dot(q*vec2(.03,.05),q*vec2(.03,.05)))+exp(-dot((abs(q)-vec2(49.,0.))*vec2(.14,.2),(abs(q)-vec2(49.,0.))*vec2(.14,.2)));
    bc*=.84+.13*roll+.3*far*.6+.16*n2; bc=mix(bc,vec3(.115,.115,.05),.2*play*(.5+n1)+.22*smoothstep(.55,.8,far)); bc*=1.+fine*(bns(q*vec2(61.,47.))-.5)*.9+(1.-smoothstep(.05,.4,w))*(bns(q*9.)-.5)*.25; float j=abs(fract(q.x/4.)-.5)*4.; bc*=1.-.18*spLine(2.-j,.015,w);
    bc=mix(bc,vec3(.56,.56,.5)*(.72+.35*n2),spLine(spPitch(q),.06,w)*.86); }
  else if(sp==9){ /* x across the lanes from the inner kerb, y along */ float l=vBu.x/1.22, j=min(fract(l),1.-fract(l))*1.22; bc*=.76+.3*n1+.2*bns(vBu*vec2(.9,.16)); bc=mix(bc,vec3(.29,.24,.185),.65*smoothstep(.52,.8,bns(vBu*vec2(.3,.12)+4.)*.7+n2*.35)); bc*=1.+fine*(bns(vBu*31.)-.5)*.5; float cr=abs(bns(vBu*vec2(.7,.45)+n2*.4)-.5); bc*=1.-.35*fine*smoothstep(.012,.0,cr);
    if(vBu.x>-.1&&vBu.x<7.45) bc=mix(bc,vec3(.45,.42,.37),spLine(j,.025,w)*(.25+.55*smoothstep(.3,.6,bns(vBu*vec2(2.,.21)+9.)))); }
  else if(sp==10){ vec2 q=vBu,a=abs(q); vec3 red=vec3(.36,.03,.05), blue=vec3(.045,.085,.36), green=vec3(.03,.13,.085); bc=(a.x>14.||a.y>7.)?red:(a.x>11.6||a.x<2.6)?blue:green; bc=mix(bc,vec3(.3,.26,.2),.16+.34*smoothstep(.4,.8,n1*.6+bns(q*.13)*.5)); bc*=.86+.25*n2;
    float d=min(spBox(q,vec2(14.,7.)),max(a.x,a.y-7.)); d=min(d,abs(length(q)-1.8)); d=min(d,abs(length(a-vec2(14.,0.))-4.)+step(14.,a.x)*9.); bc=mix(bc,vec3(.6),spLine(d,.035,w)*.8); }
  else if(vK.w<.2) bc*=.8+.4*n1; else { /* wire mesh: true wires near the eye, a thin veil farther off; vK.w .5 is a white net */ if(vK.w<.8) bc=vec3(.55); vec2 g=abs(fract(vec2(vBu.x+vBu.y,vBu.x-vBu.y)/.11)-.5)*.11; float near=min(.055-g.x,.055-g.y); float cover=w>.02?.13:0.; float z=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.00583715,.06711056)))); if(w>.02?z>cover:near>.0035) discard; bc*=.8+.4*n1; }`;
