/** What stood in the ground's shader before: [name, [before, now], ...]. */
export const TERRAIN = [
  [
    'one size of look-up for the plot edges',
    ['gx=dFdx(uvt), gy=dFdy(uvt); float el=0.', 'gx=dFdx(uvt), gy=dFdy(uvt); float lod=max(0.,.5*log2(max(dot(gx,gx),dot(gy,gy))*uAt.w*uAt.w)); float el=0.'],
    ['textureGrad(tE,ue+tx.xy,gx,gy)', 'textureLod(tE,ue+tx.xy,lod)'],
    ['textureGrad(tE,ue-tx.xy,gx,gy)', 'textureLod(tE,ue-tx.xy,lod)'],
    ['textureGrad(tE,ue+tx.yx,gx,gy)', 'textureLod(tE,ue+tx.yx,lod)'],
    ['textureGrad(tE,ue-tx.yx,gx,gy)', 'textureLod(tE,ue-tx.yx,lod)'],
  ],
  [
    'no noise that is multiplied by nothing',
    [
      'float h1=ns(vWp.xz*1.35+pr*17.), h2=ns(vec2(rc*.9,rl*.16)+pr*9.); soilc*=mix(1.,(.74+.52*h1)*(.84+.32*h2),rough*(1.-smoothstep(70.,170.,dist)));',
      'if(rough>.0&&dist<170.){ float h1=ns(vWp.xz*1.35+pr*17.), h2=ns(vec2(rc*.9,rl*.16)+pr*9.); soilc*=mix(1.,(.74+.52*h1)*(.84+.32*h2),rough*(1.-smoothstep(70.,170.,dist))); }',
    ],
    ['vis=1.-smoothstep(.12,.34,fw/sp); wob=', 'vis=1.-smoothstep(.12,.34,fw/sp); if(vis>0.||kd==8||kd==7){ wob='],
    ['smoothstep(.25,.6,ns(vWp.xz*vec2(.11,.09)+pr*57.))); /*', 'smoothstep(.25,.6,ns(vWp.xz*vec2(.11,.09)+pr*57.))); } /*'],
    ['mix(.25,1.,smoothstep(.15,.75,gCrop.x)); float thin=', 'mix(.25,1.,smoothstep(.15,.75,gCrop.x)); if(on>0.){ float thin='],
    ['cc*=1.-.28*(1.-smoothstep(.3,.55,thin))*on; }', 'cc*=1.-.28*(1.-smoothstep(.3,.55,thin))*on; } }'],
    [
      'float foot=smoothstep(.35,.62,ns(vWp.xz*.013+pr*.2))*(1.-smoothstep(.22,.5,edge/(1.+dist*.0012)+(n3-.5)*.25)); foot*=1.-.75*smoothstep(50.,220.,dist); float path=(1.-smoothstep(.28,.75,edge/(1.+dist*.0012)+(n3-.5)*.3))*smoothstep(.35,.55,ns(vWp.xz*.021+4.));',
      'float en=edge/(1.+dist*.0012), foot=1.-smoothstep(.22,.5,en+(n3-.5)*.25), path=1.-smoothstep(.28,.75,en+(n3-.5)*.3); if(foot>0.) foot*=smoothstep(.35,.62,ns(vWp.xz*.013+pr*.2)); if(path>0.) path*=smoothstep(.35,.55,ns(vWp.xz*.021+4.)); foot*=1.-.75*smoothstep(50.,220.,dist);',
    ],
    [
      'float tn_=ns(vWp.xz*.011+2.), tg=abs(fract(tn_*7.)-.5); float tw_=',
      'float ty=smoothstep(.02,.3,urb+.25*smoothstep(.55,.7,n2)); if(ty>0.){ float tg=abs(fract(ns(vWp.xz*.011+2.)*7.)-.5); float tw_=',
    ],
    ['*soft*smoothstep(.02,.3,urb+.25*smoothstep(.55,.7,n2)); al=', '*soft*ty; al='],
    ['tw_*.45*open_*(1.-smoothstep(120.,400.,dist))); }', 'tw_*.45*open_*(1.-smoothstep(120.,400.,dist))); } }'],
    ['+out_*(ns(vWp.xz*.0009+7.)-.5)*130.;', '+(out_>0.?out_*(ns(vWp.xz*.0009+7.)-.5)*130.:0.);'],
    ['mix(1.,.35+.95*smoothstep(.3,.7,ns(vWp.xz*.0017+30.)),out_)', '(out_>0.?mix(1.,.35+.95*smoothstep(.3,.7,ns(vWp.xz*.0017+30.)),out_):1.)'],
    ['*smoothstep(.02,.06,slope)*(1.-rock); dd.xy+=', '*smoothstep(.02,.06,slope)*(1.-rock); if(ter!=0.) dd.xy+='],
  ],
];
