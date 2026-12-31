"""texbuild.py WORK OUTDIR : builds the tileable texture sets (col, nor GL, arm) without loss, from the lossless scans (ph.py get textures 2k.png Diffuse,nor_gl,arm,Displacement ...; ambientCG 2K-PNG). Then tools/pack/pictures.py sets OUTDIR packs them for the game."""
import sys,os,json,glob,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter as gf,map_coordinates
W,O=sys.argv[1:3];N=2048;rng=np.random.default_rng(7);ONLY=sys.argv[3:]
def im(p,n=N,g=False):
    i=Image.open(p)
    if i.mode.startswith("I"): return np.asarray(Image.fromarray(np.asarray(i).astype("f4")/65535).resize((n,n),3)).astype("f4") # heights of 16 bits
    return np.asarray(Image.open(p).convert("L" if g else "RGB").resize((n,n),3)).astype("f4")/255
def ph(n): d=f"{W}/dl/{n}/";return dict(col=im(d+"Diffuse.png"),nor=im(d+"nor_gl.png")*2-1,arm=im(d+"arm.png"),h=im(d+"Displacement.png",g=True))
def acg(n):
    g=lambda k:glob.glob(f"{W}/dl/{n}/*_{k}.png");c=dict(col=im(g("Color")[0]),nor=im(g("NormalGL")[0])*2-1,h=im(g("Displacement")[0],g=True));r=im(g("Roughness")[0],g=True);a=im(g("AmbientOcclusion")[0],g=True) if g("AmbientOcclusion") else np.ones((N,N),"f4")
    c["arm"]=np.dstack([a,r,0*r]);return c
lum=lambda c:c@np.array([.3,.59,.11],"f4")
def grade(c,t,sat=1,con=1,mix=1):
    """shift mean colour to t (sRGB 0-255), keep local variation; sat/con scale it"""
    t=np.array(t,"f4")/255;m=c.reshape(-1,3).mean(0);l=lum(c)[...,None];d=(l-l.mean())+((c-l)-(m-l.mean()))*sat
    s=t.mean()/max(m.mean(),.05);return np.clip((t+d*con*np.sqrt(s))*mix+c*(1-mix),0,1)
def flatten(c,sig=180):
    """remove big low-frequency blotches so tiling is not obvious"""
    b=np.dstack([gf(c[...,i],sig,mode="wrap") for i in range(3)]);return np.clip(c-b+b.reshape(-1,3).mean(0),0,1)
def nz(sig,seed=0):
    g=gf(np.random.default_rng(seed).standard_normal((N,N)),sig,mode="wrap");return ((g-g.mean())/g.std()).astype("f4")
def fbm(s0,seed,o=4): return sum(nz(s0/2**i,seed+i)*.55**i for i in range(o))/1.6
def nfh(h,tile):
    """normal (GL) from height in metres"""
    p=tile/N;gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*p);gy=(np.roll(h,1,0)-np.roll(h,-1,0))/(2*p);n=np.dstack([-gx,-gy,np.ones_like(h)]);return n/np.linalg.norm(n,axis=2,keepdims=True)
def cn(a,b,k=1):
    n=np.dstack([a[...,0]+b[...,0]*k,a[...,1]+b[...,1]*k,a[...,2]*(1-(1-b[...,2])*k)]);return n/np.linalg.norm(n,axis=2,keepdims=True)
lerp=lambda a,b,t:a*(1-t)+b*t
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
T3=lambda x:x[...,None]
def straw(n,lmin,lmax,seed,w=(2,4)):
    r=np.random.default_rng(seed);m=Image.new("L",(N,N));d=ImageDraw.Draw(m)
    for _ in range(n):
        x,y=r.random(2)*N;a=r.random()*np.pi;l=r.uniform(lmin,lmax);b=r.uniform(-.25,.25);v=int(r.uniform(110,255));q=[(x+np.cos(a+b*t)*l*t,y+np.sin(a+b*t)*l*t) for t in(0,.5,1)];ww=int(r.integers(*w))
        for ox in(-N,0,N):
            for oy in(-N,0,N): 
                if -200<x+ox<N+200 and -200<y+oy<N+200: d.line([(p+ox,s+oy) for p,s in q],fill=v,width=ww)
    return gf(np.asarray(m).astype("f4")/255,.6,mode="wrap")
META={}
def save(name,col,nor,arm,tile,src,n=N,note=""):
    if ONLY and name not in ONLY: return
    f=lambda a,m,s: Image.fromarray((np.clip(a,0,1)*255+.5).astype("u1")).resize((s,s),1).save(f"{O}/{name}_{m}.png")
    f(col,"col",n);f(nor*.5+.5,"nor",n);f(arm,"arm",n//2)
    META[name]=dict(tile_m=tile,sources=src,note=note);print(name,[os.path.getsize(f"{O}/{name}_{m}.png")//1024 for m in("col","nor","arm")],flush=True)
want=lambda *n:not ONLY or any(x in ONLY for x in n)
if want("cliff_rock"):
    a=ph("cliff_side");save("cliff_rock",grade(flatten(a["col"]),(186,152,112),.45,.75),a["nor"],a["arm"],1.8,["cliff_side"],note="scan is 1.8 m; on big cliffs use 6-10 m plus a second scale")
if want("cliff_rock_b"):
    a=ph("rock_face_03");b=ph("rocky_trail");m=ss(.1,1.1,fbm(90,3))*.75 # conglomerate patches of embedded gravel
    c=lerp(grade(flatten(a["col"]),(181,146,108),.5,.9),grade(b["col"],(176,144,110),.7,.9),T3(m));save("cliff_rock_b",c,cn(a["nor"]*[1,1,1],b["nor"],.0) if 0 else (lambda n:n/np.linalg.norm(n,axis=2,keepdims=True))(lerp(a["nor"],b["nor"],T3(m))),lerp(a["arm"],b["arm"],T3(m)),2.7,["rock_face_03","rocky_trail"])
dirt=None
if want("mudbrick","mud_plaster","dirt_road","roof_mud"): dirt=ph("dirt_floor")
if want("mudbrick"):
    a=ph("clay_block_wall");tile=2.0;R=16;C=8;wx,wy=fbm(50,11)*7+fbm(9,17)*1.6,fbm(50,21)*5+fbm(9,27)*1.4;y,x=np.mgrid[0:N,0:N].astype("f4");x=(x+wx)%N;y=(y+wy)%N
    r=np.floor(y/N*R);bx=x/N*C+(r%2)*.5+((r*37)%5)*.03;c=np.floor(bx)%C;fx,fy=(bx%1),(y/N*R)%1;dx=np.minimum(fx,1-fx)*tile/C;dy=np.minimum(fy,1-fy)*tile/R
    d=np.minimum(dx,dy);jw=.010+.003*fbm(60,31);prof=ss(-.002,.016,d-jw);k=(r*C+c).astype(int);rr=np.random.default_rng(5).random((R*C,4));er=np.clip(fbm(40,41),-1,2)
    h=prof*(.012+.006*rr[k,0])+.0035*fbm(14,51)*prof-.004*np.clip(er,0,2)*prof+.0015*fbm(5,61);col=grade(flatten(a["col"],90),(170,138,101),.8,.9)
    col=col*(.90+.18*T3(rr[k,1]))*(1+.05*(T3(rr[k,2])-.5)*np.array([1,0,-1]));st=straw(5200,16,60,3);mort=np.array([.70,.585,.45])*(.9+.10*T3(fbm(8,71)));col=lerp(mort,col,T3(prof*.85+.15));col=lerp(col,np.array([.80,.70,.50])*np.ones(3),T3(st*.45));ao=np.clip(.55+.45*ss(-.004,.02,d-jw*.6),0,1);col=col*(.72+.28*T3(ao))
    save("mudbrick",col,cn(nfh(gf(h,1.2,mode="wrap")+st*.0008,tile),a["nor"],.45),np.dstack([ao*a["arm"][...,0],.93+.05*rr[k,3],0*ao]),tile,["clay_block_wall"],note="16 courses, 8 bricks per tile; brick layout is our own")
if want("mud_plaster"):
    a=ph("clay_plaster");s1,s2=straw(9000,18,80,8),straw(9000,8,26,9,(1,3));st=np.maximum(s1,s2*.8);b=fbm(70,81);tr=fbm(160,85)
    c=grade(lerp(a["col"],flatten(dirt["col"],80),.55),(184,151,112),.6,.9)*(1+.05*T3(b))*(1+.035*T3(tr));c=lerp(c,np.array([.83,.73,.52]),T3(st*.55));cr=ss(.03,.0,np.abs(fbm(110,91)))*ss(.3,1.2,fbm(200,95))*.7;c=c*(1-.45*T3(cr))
    h=.006*b+.0012*fbm(10,83)+.0010*st-.004*cr;save("mud_plaster",c,cn(nfh(gf(h,.8,mode="wrap"),2.0),a["nor"],.8),np.dstack([np.clip(1-.5*cr,0,1),.94+.03*np.clip(b,-1,1),0*b]),2.0,["clay_plaster","dirt_floor"],note="kahgel: mud with chopped straw")
if want("dry_dirt"):
    a=ph("dry_ground_rocks");save("dry_dirt",grade(flatten(a["col"]),(176,146,110),.7,.85),a["nor"],a["arm"],4.0,["dry_ground_rocks"])
if want("gravel"):
    a=ph("rocky_trail");save("gravel",grade(flatten(a["col"]),(158,140,118),.9,1),a["nor"],a["arm"],2.0,["rocky_trail"])
if want("dirt_road"):
    a=ph("dry_ground_rocks");g=ph("rocky_trail");y,x=np.mgrid[0:N,0:N].astype("f4")/N;w=.008*np.sin(2*np.pi*y)+.012*fbm(120,101);tr=sum(np.exp(-(((x+w-c)/.075)**4)) for c in(.30,.70));tr=np.clip(tr*(1-.25*np.clip(fbm(40,105),0,1.5)),0,1)
    mid=np.exp(-(((x+w-.5)/.055)**2))+np.exp(-((np.minimum(x+w,1-x-w)/.07)**2));mid=np.clip(mid*(.7+.5*fbm(30,111)),0,1)*(1-tr);d2=lambda q:{k:(v if v.ndim==2 else v) for k,v in q.items()}
    g2={k:np.tile(v[::2,::2],(2,2,1) if v.ndim==3 else (2,2)) for k,v in g.items()};s2={k:np.tile(v[::2,::2],(2,2,1) if v.ndim==3 else (2,2)) for k,v in dirt.items()}
    c=grade(flatten(a["col"]),(174,146,112),.6,.8);c=lerp(c,grade(s2["col"],(190,163,129),.6,.7),T3(tr*.85));c=lerp(c,grade(g2["col"],(160,138,112),.8,.9),T3(mid*.8))
    v=np.sin(2*np.pi*(y*128+np.abs(((x+w)*40)%1-.5)*2));tread=ss(.2,.8,v)*tr*ss(.4,1.3,fbm(90,121));h=-.022*tr+.012*mid+.0025*tread
    n=lerp(lerp(a["nor"],s2["nor"],T3(tr*.85)),g2["nor"],T3(mid*.8));n/=np.linalg.norm(n,axis=2,keepdims=True);ar=lerp(lerp(a["arm"],s2["arm"],T3(tr*.85)),g2["arm"],T3(mid*.8))
    save("dirt_road",c*(1-.06*T3(tread)),cn(n,nfh(gf(h,2,mode="wrap"),4.0)),ar,4.0,["dry_ground_rocks","dirt_floor","rocky_trail"],note="wheel tracks run along V, at U=0.30 and 0.70 (1.6 m gauge); tile spans one 4 m lane")
if want("cracked_asphalt"):
    a=acg("Asphalt015");k=ph("cracked_concrete");cr=np.clip((gf(k["h"],40,mode="wrap")-k["h"])*3.2,0,1);cr=ss(.12,.55,cr);p=ss(.9,1.6,fbm(150,131));du=fbm(200,135)
    c=grade(a["col"],(112,108,103),.6,.9)*(1+.05*T3(du));c=lerp(c,np.array([.60,.51,.40]),T3(np.clip(.12+.1*du,0,.4)));c=lerp(c,np.array([.36,.31,.26]),T3(cr*.8));c=lerp(c,grade(k["col"],(158,136,110),.6,.8),T3(p*.0))
    n=cn(a["nor"],k["nor"],.55);save("cracked_asphalt",c,n,np.dstack([np.clip(1-.5*cr,0,1),np.clip(a["arm"][...,1]*.4+.55,0,1),0*cr]),3.0,["acg:Asphalt015","cracked_concrete"])
if want("dry_grass"):
    a=ph("withered_grass");st=straw(16000,14,70,15,(1,3));c=grade(flatten(a["col"]),(176,154,108),.7,1);c=lerp(c,np.array([.82,.73,.50]),T3(st*.5));save("dry_grass",c,cn(a["nor"],nfh(gf(st*.004,.6,mode="wrap"),2.0),.8),a["arm"],2.0,["withered_grass"])
if want("green_grass"):
    a=acg("Grass004");save("green_grass",grade(flatten(a["col"]),(104,116,54),.8,.9),a["nor"],a["arm"],1.5,["acg:Grass004"])
if want("ploughed_field","crop_field"):
    a=ph("farm_soil");y,x=np.mgrid[0:N,0:N].astype("f4")/N
if want("ploughed_field"):
    u=(x*5+.05*fbm(80,141)+.02*fbm(20,145))%1;f=.5-.5*np.cos(2*np.pi*u);h=.055*f**.8+.010*fbm(14,151)+.006*fbm(5,155)
    c=grade(flatten(a["col"]),(142,112,82),.6,.8);c=c*(.66+.42*T3(f))+T3(.03*np.clip(fbm(14,151),-1,2)*f);save("ploughed_field",c,cn(nfh(gf(h,1.5,mode="wrap"),2.0),a["nor"],.8),np.dstack([np.clip(.45+.6*f,0,1)*a["arm"][...,0],a["arm"][...,1]*.2+.78,0*f]),2.0,["farm_soil"],note="furrows run along V, 0.4 m apart")
if want("crop_field"):
    g=acg("Grass004");u=(x*5+.04*fbm(90,161))%1;d=np.abs(u-.5);cl=fbm(38,165);m=ss(.02,-.06,d-.20-.05*cl)*np.clip(.55+gf(g["h"],1)*.9,0,1);m=ss(.35,.62,m)
    s=grade(flatten(a["col"]),(156,126,94),.6,.8);lf=grade(g["col"],(98,118,48),.9,1.1);c=lerp(s*(.75+.25*T3(ss(0,.3,d-.12))),lf,T3(m));h=.10*ss(.36,.05,d)*(.8+.15*cl)*np.clip(m+.1,0,1);n=lerp(a["nor"],g["nor"],T3(m));n/=np.linalg.norm(n,axis=2,keepdims=True)
    save("crop_field",c,cn(n,nfh(gf(h,6,mode="wrap"),2.0),.7),lerp(a["arm"],g["arm"],T3(m)),2.0,["farm_soil","acg:Grass004"],note="planted rows along V, 0.4 m apart")
if want("river_pebbles"):
    a=ph("ganges_river_pebbles");save("river_pebbles",grade(a["col"],(142,134,122),.85,1),a["nor"],a["arm"],2.2,["ganges_river_pebbles"])
if want("painted_shutter"):
    a=ph("painted_metal_shutter");save("painted_shutter",grade(a["col"],(196,196,192),.3,1.1),a["nor"],a["arm"],2.0,["painted_metal_shutter"],note="neutral paint: tint with material colour (blue, green...)")
if want("corrugated_metal"):
    a=ph("worn_corrugated_iron");save("corrugated_metal",grade(flatten(a["col"]),(146,140,132),.8,1),a["nor"],a["arm"],1.8,["worn_corrugated_iron"],note="ridges run along V")
if want("wood_planks"):
    a=ph("weathered_planks");save("wood_planks",grade(flatten(a["col"]),(124,100,76),.7,1.2),a["nor"],a["arm"],2.0,["weathered_planks"],note="planks run along V")
if want("fabric"):
    a=ph("rough_linen");save("fabric",grade(a["col"],(206,202,194),.2,1.2),a["nor"],a["arm"],.3,["rough_linen"],1024,"neutral: tint with material colour")
if want("roof_mud"):
    a=ph("dry_mud_field_001");st=np.maximum(straw(9000,18,70,25),straw(8000,8,24,26,(1,3)));c=grade(flatten(lerp(a["col"],dirt["col"],.35)),(180,150,114),.6,1);c=lerp(c,np.array([.80,.70,.50]),T3(st*.45));save("roof_mud",c,cn(a["nor"],nfh(gf(st*.001+.004*fbm(120,171),1,mode="wrap"),3.0)),a["arm"],3.0,["dry_mud_field_001","dirt_floor"],note="flat mud roof")
# ---- carpets (own design, Turkmen/Afghan red with octagon guls)
def carpet(w,h,border,gul):
    S=2;R=(122,24,22);D=(38,16,20);I=(222,198,158);B=(24,34,62);OR=(176,74,30);im_=Image.new("RGB",(w*S,h*S),R);d=ImageDraw.Draw(im_)
    def octg(x,y,a,b,c,out=None,wd=0): d.polygon([(x-a,y-b*.42),(x-a*.42,y-b),(x+a*.42,y-b),(x+a,y-b*.42),(x+a,y+b*.42),(x+a*.42,y+b),(x-a*.42,y+b),(x-a,y+b*.42)],fill=c,outline=out,width=wd)
    def dia(x,y,a,b,c): d.polygon([(x-a,y),(x,y-b),(x+a,y),(x,y+b)],fill=c)
    def field(x0,y0,x1,y1,nx,ny):
        cw,ch=(x1-x0)/nx,(y1-y0)/ny
        for i in range(nx):
            for j in range(ny):
                x,y=x0+(i+.5)*cw,y0+(j+.5)*ch;a,b=cw*.40,ch*.36;octg(x,y,a,b,D);octg(x,y,a*.93,b*.92,I);octg(x,y,a*.87,b*.85,B)
                d.rectangle([x-a*.80,y-b*.02,x+a*.80,y+b*.02],fill=I);d.rectangle([x-a*.02,y-b*.78,x+a*.02,y+b*.78],fill=I)
                for sx,sy,c in((-1,-1,OR),(1,1,OR),(1,-1,R),(-1,1,R)):
                    d.rectangle(sorted([x+sx*a*.05,x+sx*a*.60])[:1]+sorted([y+sy*b*.06,y+sy*b*.62])[:1]+sorted([x+sx*a*.05,x+sx*a*.60])[1:]+sorted([y+sy*b*.06,y+sy*b*.62])[1:],fill=c);dia(x+sx*a*.34,y+sy*b*.34,a*.15,b*.18,I);dia(x+sx*a*.34,y+sy*b*.34,a*.08,b*.1,D)
                octg(x,y,a*.30,b*.32,I);octg(x,y,a*.24,b*.26,R);dia(x,y,a*.14,b*.16,I)
        for i in range(nx+1):
            for j in range(ny+1):
                x,y=x0+i*cw,y0+j*ch
                if not(border and (i in(0,nx) or j in(0,ny))): dia(x,y,cw*.17,ch*.22,D);dia(x,y,cw*.13,ch*.17,I);dia(x,y,cw*.09,ch*.12,OR);dia(x,y,cw*.04,ch*.06,B)
    if not border: field(0,0,w*S,h*S,*gul)
    else:
        b=border*S;d.rectangle([0,0,w*S,h*S],fill=D);L=[(.10,I),(.14,B),(.44,I),(.48,R),(.78,I),(.82,B),(.92,I),(.95,R)]
        for f,c in L: d.rectangle([b*f,b*f,w*S-b*f,h*S-b*f],fill=c)
        m=b*.31;st=b*.30
        for off,sz,c1,c2 in((.29,.13,OR,I),(.63,.13,B,OR)):
            q=b*off
            for k in range(int((w*S-2*q)/st)+1):
                x=q+k*st*((w*S-2*q)/st)/int((w*S-2*q)/st)
                for yy in(q,h*S-q): dia(x,yy,b*sz,b*sz,c1);dia(x,yy,b*sz*.45,b*sz*.45,c2)
            for k in range(1,int((h*S-2*q)/st)):
                y=q+k*st*((h*S-2*q)/st)/int((h*S-2*q)/st)
                for xx in(q,w*S-q): dia(xx,y,b*sz,b*sz,c1);dia(xx,y,b*sz*.45,b*sz*.45,c2)
        d.rectangle([b,b,w*S-b,h*S-b],fill=R);field(b,b,w*S-b,h*S-b,*gul)
    a=np.asarray(im_.resize((w,h),Image.BOX)).astype("f4")/255;r=np.random.default_rng(9);y,x=np.mgrid[0:h,0:w];k=(.86+.12*((x%4)<3)*((y%4)<3)+.05*r.standard_normal((h,w)))[...,None];ab=(1+.05*np.repeat(r.standard_normal((h//8+1,1)),8,0)[:h])[...,None];return np.clip(a*k*ab,0,1)
if want("carpet"):
    N0=N;c=carpet(1024,1024,0,(4,6));N=1024;y,x=np.mgrid[0:N,0:N];h=.0012*(np.sin(x*np.pi/2)*.5+.5)*(np.sin(y*np.pi/2)*.5+.5)+.0006*nz(1.2,181)+.0004*lum(c);save("carpet",c,nfh(h.astype("f4"),1.6),np.dstack([.9+0*h,.95+0*h,0*h]),1.6,["own design"],1024,"tileable field without border; whole rugs are in props/")
    c=carpet(1024,1536,150,(4,8));Image.fromarray((c*255).astype("u1")).save(W+"/build/rug.png");N=N0
p=O+"/../../../docs/credits/_tex_meta.json";p=W+"/build/tex_meta.json";old=json.load(open(p)) if os.path.exists(p) else {};old.update(META);json.dump(old,open(p,"w"),indent=1)
