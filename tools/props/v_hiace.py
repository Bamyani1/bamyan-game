"""Toyota HiAce of the nineties (H100, long, 4WD) as shared taxi with painted flowers, modelled for this game from its proportions; no part of another model and nothing of a photo is in it. One skin cut like the one of the Patrol (skin.py).
PEEK=1: no baking. Then: finish.mjs build/hiace.glb hiace.glb '{"max":2048,"tex":{"tyre_":{"col":"tyre_dust.png","nor":"tyre_nor.png","arm":"tyre_arm.png","color":[0.055,0.055,0.053,1]},"disc":{"col":"rimv_col.png","arm":"rimv_arm.png"},"*":{"col":"hiace_col.png","arm":"hiace_arm.png"}},"skip":["glass","glass_lamp","lamphouse","film","lens","headlight","reverse"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from skin import *
from mathutils.kdtree import KDTree
PEEK=os.environ.get("PEEK");reset();rng=np.random.default_rng(5)
M=dict(paint=mat("paint",(.78,.77,.73),.30),low=mat("lower",(.30,.31,.32),.36,.25),black=mat("plastic",(.030,.030,.031),.6),void=mat("void",(.010,.010,.010),.95),rubber=mat("rubber",(.014,.014,.014),.7),
 glass=mat("glass",(.03,.04,.04),.06,0,.36),film=mat("film",(.008,.10,.030),.08,0,.86),lens=mat("lens",(.55,.58,.58),.05,0,.20),cover=mat("glass_lamp",(.55,.58,.58),.05,0,.16),house=mat("lamphouse",(.34,.345,.35),.30,.75),lamp=mat("headlight",(.70,.72,.73),.14,.3),tail=mat("taillight",(.34,.007,.006),.2),ind=mat("indicator",(.72,.20,.015),.22),back=mat("reverse",(.6,.6,.58),.2),
 chrome=mat("chrome",(.62,.62,.61),.22,1),steel=mat("steel",(.16,.15,.14),.55,.6),inner=mat("interior",(.15,.135,.12),.9),seat=mat("seat",(.085,.045,.035),.9),
 red=mat("deco_red",(.55,.015,.035),.35),blue=mat("deco_blue",(.015,.075,.42),.35),green=mat("deco_green",(.012,.24,.085),.35),gold=mat("deco_gold",(.70,.36,.02),.35),pink=mat("deco_pink",(.62,.05,.22),.35))
YF,YR,R,TR=-1.475,1.115,.335,.700
BASE_,RAIL,ROOF=1.29,1.865,1.985
def plan(W,yf,bow,rf,yr,br,rr,n):
    def end(y,b,r,s,k,c):
        cx=W-r;sl=math.atan(b*2.4/W*(cx/W)**1.4);x1=cx+r*math.sin(sl);y1=y+s*b*(x1/W)**2.4;cy=y1+s*r*math.cos(sl)
        return [(x,y+s*b*(x/W)**2.4) for x in np.linspace(0,x1,k)]+[(cx+r*math.sin(a),cy-s*r*math.cos(a)) for a in np.linspace(sl,math.pi/2,c)[1:]]
    A=end(yf,bow,rf,1,n[0],n[1]);B=end(yr,br,rr,-1,n[4],n[3]);return np.array(A+[(W,y) for y in np.linspace(A[-1][1],B[-1][1],n[2]+2)[1:-1]]+B[::-1])
Z=np.array([.34,.42,.56,.72,.86,.99,1.03,1.10,1.19,1.27,1.31,1.45,1.60,1.75,1.865])
T_=dict(W=[.795,.822,.838,.843,.845,.843,.842,.839,.834,.828,.824,.808,.791,.773,.758],yf=[-2.20,-2.245,-2.27,-2.28,-2.285,-2.275,-2.262,-2.240,-2.212,-2.182,-2.160,-2.055,-1.94,-1.822,-1.730],
 bow=[.13,.13,.13,.13,.13,.13,.13,.125,.115,.105,.10,.10,.10,.10,.10],rf=[.10,.10,.10,.10,.10,.10,.10,.10,.095,.09,.085,.08,.08,.08,.08],
 yr=[2.24,2.265,2.28,2.285,2.285,2.282,2.280,2.276,2.270,2.262,2.257,2.238,2.212,2.182,2.155],br=[.035]*15,rr=[.10,.10,.10,.10,.095,.09,.09,.088,.085,.085,.085,.085,.085,.085,.085])
T_={k:np.array(v,float) for k,v in T_.items()};NC=(9,5,12,5,8)
ring=lambda z:plan(*(float(pchip(np.array([z]),Z,T_[k])[0]) for k in ("W","yf","bow","rf","yr","br","rr")),NC)
def shell():
    R_=[np.c_[p,np.full(len(p),z)] for z in np.r_[.34,.44,.58,.72,.86,.99,1.03,1.12,1.22,1.31,1.45,1.60,1.75,1.865] for p in (ring(z),)]
    e=R_[-1];s=np.c_[np.zeros(len(e)),np.clip(e[:,1],e[0,1]+.62,e[-1,1]-.55)];d=s-e[:,:2];d/=np.linalg.norm(d,axis=1)[:,None];r=.075
    for q in np.radians([16,33,50,68,84]): R_.append(np.c_[e[:,:2]+d*r*(1-math.cos(q)),e[:,2]+.060*math.sin(q)])
    f=R_[-1]
    for q in np.r_[.10,.25,.5,.75,1.0]: R_.append(np.c_[f[:,:2]+(s-f[:,:2])*q,f[:,2]+(ROOF-f[:,2])*(1-(1-q)**2)])
    return np.array(R_).transpose(1,0,2)
def grid_normals(G,out):
    du=np.gradient(G,axis=0);dv=np.gradient(G,axis=1);N=np.cross(du,dv);l=np.linalg.norm(N,axis=2);N/=np.maximum(l,1e-12)[...,None]
    for i,j in zip(*np.where(l<1e-10)): N[i,j]=out(G[i,j])
    s=np.sign(sum((N[i,j]*out(G[i,j])).sum() for i in range(2,len(G)-2,3) for j in range(2,G.shape[1]-2,3)));return N*s
GS=shell();NS=grid_normals(GS,lambda p:np.array([p[0],p[1]*.4,(p[2]-1.0)*1.2]));NS[:,-1]=(0,0,1.)
S=Skin()
for i in range(GS.shape[0]-1):
    for j in range(GS.shape[1]-1):
        q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)];ids=[S.v(GS[a],NS[a]) for a in q]
        for f in ((0,1,2),(0,2,3)) if (i+j)%2 else ((0,1,3),(1,2,3)):
            g=[ids[k] for k in f]
            if len(set(g))<3: continue
            P=[S.V[k] for k in g];n=np.cross(P[1]-P[0],P[2]-P[0])
            if np.linalg.norm(n)<1e-10: continue
            if np.dot(n,NS[i,j]+NS[i+1,j+1])<0: g=g[::-1]
            S.F.append(g);S.T.append("paint");S.C.append(0)
SIDE,TOP,FRONT=[1,2],[0,1],[0,2]
flat=lambda n,k,s=1,lim=.5:s*n[k]>lim*np.linalg.norm(n)
side=lambda c,n,f:flat(n,0,1,.62);nose=lambda c,n,f:c[1]<-1.4 and flat(n,1,-1,.50) and c[2]<1.9;tail=lambda c,n,f:c[1]>1.9 and flat(n,1,1,.55)
cheek=lambda c,n,f:c[1]<-1.6 and not nose(c,n,f);tcheek=lambda c,n,f:c[1]>1.9 and not tail(c,n,f)
def arch(y,g=0,a=.425,b=.415,n=2.25,k=40): return [(y+s*(a+g)*abs(math.cos(t))**(2/n),.335+(b+g)*abs(math.sin(t))**(2/n)) for t in np.linspace(0,math.pi,k) for s in (1 if t<math.pi/2 else -1,)]
for y in (YF,YR): p=arch(y);S.cut(Polygon(p+[(p[-1][0],0),(p[0][0],0)]),SIDE,"gone",lambda c,n,f:c[0]>.6)
# ---- windows: rubber frame, then the pane
sl=lambda z,o=0:float(np.interp(z,Z,T_["yf"]+T_["bow"]+T_["rf"]))+o   # corner beside the windscreen
door=rnd([(sl(1.33,.13),1.335),(sl(1.795,.10),1.795),(-.985,1.795),(-.985,1.325),(-1.45,1.300),(-1.70,1.300)],.035)
W1=rnd([(-.865,1.325),(-.865,1.805),(.470,1.805),(.470,1.325)],.055);W2=rnd([(.545,1.325),(.545,1.805),(1.905,1.805),(1.985,1.325)],.06)
for w in (door,W1,W2): S.cut(w,SIDE,"rubber",side)
for w in (door.intersection(rect(-3,1,-1.62,2)).buffer(-.016),door.intersection(rect(-1.60,1,0,2)).buffer(-.016),W1.intersection(rect(-1,1,-.20,2)).buffer(-.018),W1.intersection(rect(-.20,1,1,2)).buffer(-.018),W2.intersection(rect(0,1,1.25,2)).buffer(-.018),W2.intersection(rect(1.25,1,3,2)).buffer(-.018)): S.cut(w,SIDE,"glass",side,only=("rubber",))
wind=rnd([(-.745,1.300),(.745,1.300),(.665,1.845),(-.665,1.845)],.07);S.cut(wind,FRONT,"rubber",nose);inn=wind.buffer(-.026);S.cut(inn,FRONT,"glass",nose,only=("rubber",))
# coloured film above and below, cut in waves
wave=lambda z,a,k,s:[(x,z+s*a*abs(math.sin(x*k))) for x in np.linspace(0,.75,31)]
S.cut(inn.intersection(Polygon(wave(1.700,.030,21,1)+[(.75,2),(0,2)])),FRONT,"film",nose,only=("glass",));S.cut(inn.intersection(Polygon(wave(1.395,.022,14,-1)+[(.75,1),(0,1)])),FRONT,"film",nose,only=("glass",))
rw=rnd([(-.69,1.285),(-.655,1.815),(.655,1.815),(.69,1.285)],.06);S.cut(rw,FRONT,"rubber",tail);S.cut(rw.buffer(-.022),FRONT,"glass",tail,only=("rubber",))
# lining: the skin from inside, taken before the fine cuts
V,N_,F=S.take("paint","rubber");LI=fromskin("lining",V-N_*.014,-N_,[f[::-1] for f in F if sum(V[i][2] for i in f)/3>.52 and not (-1.95<sum(V[i][1] for i in f)/3<-1.0 and sum(V[i][2] for i in f)/3<.80) and not (sum(V[i][1] for i in f)/3<-1.98 and sum(V[i][2] for i in f)/3<1.05)],M["inner"])
deci(LI,2000,False);del LI["n"]
# ---- lamps, grille; silver below
LA=rnd([(.385,.782),(.385,.978),(.62,.988),(.95,.985),(.95,.772)],.010);S.cut(LA.buffer(.013),FRONT,"rubber",nose);S.cut(rect(-3,.759,-2.002,.998),SIDE,"rubber",cheek,only=("paint",));S.cut(LA.intersection(rect(0,0,.655,2)),FRONT,"lampglass",nose,only=("rubber",));S.cut(LA.intersection(rect(.667,0,2,2)),FRONT,"cornerw",nose,only=("rubber",));S.cut(rect(-3,.772,-2.015,.985),SIDE,"corner",cheek,only=("rubber",))
S.cut(rnd([(-.352,.830),(-.352,.955),(.352,.955),(.352,.830)],.012),FRONT,"grille",nose)
for a,b,t in ((.800,.905,"tback"),(.910,1.010,"tind"),(1.015,1.215,"tred")): S.cut(rect(.700,a,2,b),FRONT,t,tail);S.cut(rect(2.185,a,3,b),SIDE,t,tcheek)
S.cut(rect(-3,0,3,.735),SIDE,"low",lambda c,n,f:not flat(n,1,-1,.5) and not flat(n,1,1,.55),only=("paint",));S.cut(rect(-3,0,3,.735),FRONT,"low",lambda c,n,f:abs(c[1])>1.8,only=("paint",))
# ---- painted flowers: outlines cut out of the skin itself, so they lie flat and never flicker
def petal(cx,cy,a,l,w): t=np.linspace(0,1,7);u=np.r_[t,t[::-1]];v=np.r_[np.sin(t*math.pi)**.8,-np.sin(t[::-1]*math.pi)**.8]*w/2;return Polygon([(cx+math.cos(a)*l*p-math.sin(a)*q,cy+math.sin(a)*l*p+math.cos(a)*q) for p,q in zip(u,v)]).buffer(0)
def rose(x,y,r): return [("red",unary_union([petal(x,y,i*math.pi/3+.3,r,r*.80) for i in range(6)])),("pink",unary_union([petal(x,y,i*math.pi/3+.82,r*.66,r*.46) for i in range(6)])),("gold",Point(x,y).buffer(r*.20,quad_segs=3))]
def tulip(x,y,h): return [("red",unary_union([petal(x,y,math.pi/2+a,h*(1-.18*abs(a)),h*.34) for a in (-.62,0,.62)])),("gold",petal(x,y+h*.10,math.pi/2,h*.55,h*.14)),("green",unary_union([petal(x,y,-math.pi/2+a,h*.62,h*.17) for a in (-1.15,1.15,-.55,.55)]))]
def vine(pts,w,leaf,col="green"):
    q=np.array(spl(pts,4,False));L=[LineString(q).buffer(w/2,quad_segs=2)];n=len(q)
    for i in range(2,n-1,3):
        d=q[min(i+1,n-1)]-q[i-1];a=math.atan2(d[1],d[0]);L.append(petal(*q[i],a+(.9 if i%6==2 else -.9),leaf,leaf*.42))
    return [(col,unary_union(L))]
def paint_(parts,ax,ok):
    for c,g in parts: S.cut(g,ax,c,ok,only=("paint","low","red","pink","green"))
paint_(tulip(0,1.085,.155)+vine([(.075,1.075),(.17,1.115),(.27,1.080),(.36,1.110)],.011,.055,"blue"),FRONT,nose)
paint_(rose(.52,1.120,.075)+vine([(.42,1.045),(.52,1.022),(.62,1.045)],.009,.040),FRONT,nose)
paint_(rose(-1.17,1.060,.085)+vine([(-1.86,1.045),(-1.70,1.080),(-1.55,1.045),(-1.40,1.075),(-1.28,1.050)],.011,.060),SIDE,side)
paint_(rose(-.20,1.030,.105)+rose(1.27,1.030,.105)+tulip(.535,.955,.17)+vine([(-.06,1.03),(.10,1.07),(.26,1.01),(.42,1.05)],.012,.062)+vine([(1.13,1.03),(.97,1.07),(.81,1.01),(.65,1.05)],.012,.062)+vine([(-.34,1.03),(-.50,1.07),(-.66,1.01),(-.80,1.04)],.012,.062)+vine([(1.41,1.03),(1.57,1.07),(1.73,1.01),(1.90,1.05)],.012,.062),SIDE,side)
paint_(rose(.40,1.090,.095)+vine([(.27,1.09),(.18,1.13),(.07,1.09),(0,1.11)],.011,.055)+vine([(.52,1.09),(.60,1.06),(.66,1.10)],.010,.050,"blue"),FRONT,tail)
# ---- seams: painted into the picture
SEAM=[]
def seam(q,ax,ok=1):
    q=np.array(q,float);k=BV
    for a,b in zip(q,q[1:]):
        for t in np.linspace(0,1,max(2,int(np.linalg.norm(b-a)/.004))):
            u,v=a+(b-a)*t;h=BV.ray_cast(Vector((3,u,v)),Vector((-1,0,0)))[0] if ax==SIDE else BV.ray_cast(Vector((u,-4*ok,v)),Vector((0,ok,0)))[0]
            if h: SEAM.append(h)
BV=BVHTree_=__import__("mathutils.bvhtree",fromlist=["BVHTree"]).BVHTree.FromPolygons([tuple(v) for v in S.V],[tuple(f) for f in S.F])
seam([(-1.985,.76),(-1.985,1.01),(sl(1.31,.055),1.31),(sl(1.83,.045),1.83),(-.925,1.84),(-.925,.62),(-1.06,.50)],SIDE)          # front door
seam([(-.925,1.84),(.508,1.84),(.508,.42),(-.925,.42)],SIDE);seam([(-.925,.62),(-.925,.42)],SIDE);seam([(.54,1.235),(2.0,1.235)],SIDE)   # sliding door and its rail
seam([(0,1.008),(.80,1.008)],FRONT);seam([(.0,1.262),(.76,1.262)],FRONT);seam([(0,1.850),(.683,1.850),(.695,1.24),(.692,.72),(0,.72)],FRONT,-1)
# ---- pieces out of the skin
EDGE_={t:S.take(t) for t in ("tred","tind","tback","lampglass","corner")}
DECO=("red","blue","green","gold","pink")
for t,m in (("paint","paint"),("low","low"),("rubber","rubber"),("glass","glass"),("film","film"),*((d,d) for d in DECO)): fromskin(t if t!="paint" else "skin",*S.take(t),M[m])
V,N_,F=S.take("lampglass");fromskin("lampcover",V-N_*.001,N_,F,M["cover"])  # ribbed glass, behind it a bowl and a bulb
for t,d,m in (("grille",.055,"void"),("tback",.005,"back"),("tind",.005,"ind"),("tred",.005,"tail"),("corner",.008,"ind"),("cornerw",.008,"ind"),("lampglass",.075,"house")): push(S,t,d,M[m],M["rubber"] if m!="house" else M["house"])
for t in ("corner","cornerw"): V,N_,F=S.take(t);fromskin(t+"_g",V-N_*.001,N_,F,M["cover"])
HALF=[];BOTH=[]
def add(*o): HALF.extend(o);return o[0]
def both(*o): BOTH.extend(o);return o[0]
def sx(y,z): h=BV.ray_cast(Vector((3,y,z)),Vector((-1,0,0)))[0];return h.x if h else .84
def fy(x,z,s=1): h=BV.ray_cast(Vector((abs(x),-4*s,z)),Vector((0,s,0)))[0];return h.y if h else -2.2*s
y=fy(.610,.880)+.006;q=.090
add(lathe("bowl",[(q*.36,.062),(q*.62,.052),(q*.84,.034),(q,.008),(q*1.04,.004),(q*1.04,.014)],M["chrome"],26,"Y",(.520,y,.880)),lathe("bulb",[(0,.030),(q*.20,.032),(q*.27,.046),(q*.38,.062)],M["lamp"],14,"Y",(.520,y,.880)),box("lbar",(.520,y+.022,.880),(.10,.004,.004),M["chrome"]))
# bumpers: a section led along the plan, round the corners to the wheel arch
def bumper(front,sec,m,a0,off=.0):
    p=ring(.60);p=p[:NC[0]+NC[1]+1] if front else p[-(NC[4]+NC[3]+1):][::-1]
    q=[tuple(v) for v in p if (v[1]<a0 if front else v[1]>a0)];q.append((p[-1][0],a0));q=np.array(q);t=np.gradient(q,axis=0);n=np.c_[-t[:,1],t[:,0]];n/=np.linalg.norm(n,axis=1)[:,None];s=1 if (n[0]*[0,-1 if front else 1]).sum()>0 else -1;n*=s;n[0]=(0,-1 if front else 1)
    return loft("bumper",[[(x+u[0]*(d+off),y+u[1]*(d+off),z) for d,z in sec] for (x,y),u in zip(q,n)],m,True,True)
FS=[(-.03,.350),(.030,.345),(.052,.375),(.060,.45),(.060,.60),(.052,.675),(.030,.700),(-.03,.705)]
add(bumper(True,FS,M["low"],-1.915),bumper(True,[(.045,.690),(.066,.692),(.070,.712),(.062,.735),(.030,.742),(-.02,.742)],M["chrome"],-1.915))
add(bumper(False,[(-.03,.360),(.030,.355),(.060,.39),(.066,.52),(.062,.62),(.040,.655),(-.03,.660)],M["low"],1.60),bumper(False,[(.02,.640),(.050,.648),(.052,.670),(-.02,.676)],M["black"],1.60))
bpy.context.view_layer.update();BB=BVHTree_.FromPolygons([tuple(v.co) for v in HALF[0].data.vertices],[tuple(f.vertices) for f in HALF[0].data.polygons])
def fb(x): h=BB.ray_cast(Vector((abs(x),-4,.60)),Vector((0,1,0)))[0];return h.y if h else fy(x,.60)-.060
def fr(name,x0,x1,z0,z1,m,d=.006,r=.008): return slab(name,rnd([(x0,z0),(x0,z1),(x1,z1),(x1,z0)],r),lambda x:fb(x)+.002-d,-d,m)
both(*fr("intake",-.46,.46,.405,.480,M["void"],.004),*fr("intake",-.42,.42,.565,.655,M["void"],.004))
for z in (.432,.456,.590,.613,.636): both(loft("sl",[[(x,fb(x)-.004+a,z+b) for a,b in ((.004,-.005),(-.006,-.005),(-.006,.005),(.004,.005))] for x in np.linspace(-.43,.43,9)],M["black"],True,True))
add(*fr("fog",.50,.665,.560,.650,M["ind"],.010),*fr("fogl",.50,.62,.415,.485,mat("fogglass",(.50,.52,.52),.12,.3),.010));both(*fr("plb",-.27,.27,.44,.575,M["black"],.010))
# chrome grille with a mesh, headlamp frame
g=lambda x:fy(x,.89)
def frame(x0,x1,z0,z1,w,m,d=.010,r=.012,cx=None):
    a=rnd([(x0,z0),(x0,z1),(x1,z1),(x1,z0)],r);return slab("frame",a.buffer(w).difference(a.buffer(-.004)),lambda x:g(x)+.004-d,-d,m)
both(*frame(-.350,.350,.838,.948,.017,M["chrome"],.018))
for k in range(6): both(loft("bar",[[(x,g(x)+.012+a,.845+k*.0185+b) for a,b in ((.006,-.004),(-.006,-.003),(-.006,.003),(.006,.004))] for x in np.linspace(-.35,.35,9)],M["chrome"],True,True))
for k in range(-13,14): x=k*.0255;both(box("bv",(x,g(x)+.014,.893),(.007,.008,.108),M["chrome"]))
both(lathe("emb",[(0,-.012),(.026,-.010),(.032,0)],M["chrome"],18,"Y",(0,g(0)+.010,.893)))
# ---- arch lips and houses
for y in (YF,YR):
    ref=arch(y,0,k=30);R_=[]
    for a,b in ref:
        d=np.array([a-y,b-.335]);d/=max(np.linalg.norm(d),1e-6);R_.append([(min(sx(a+d[0]*g_,b+d[1]*g_),.9)+o,a+d[0]*g_,b+d[1]*g_) for g_,o in ((.050,.001),(.040,.012),(.012,.016),(-.004,.012),(-.006,-.03))])
    add(loft("lip",R_,M["low"]))
    p=arch(y,.006,k=22);p=[(p[0][0],.30)]+p+[(p[-1][0],.30)]
    add(new("house",[(x,a,b) for x in (.47,.80) for a,b in p],[(i+1,i,len(p)+i,len(p)+i+1) for i in range(len(p)-1)],M["void"]),new("housew",[(.47,a,b) for a,b in p],[tuple(range(len(p)))],M["void"]))
    add(box("flap",(.70,y+.44,.27),(.22,.012,.24),M["black"],.004,1))
# ---- strips, handles, mirrors, steps, wipers
def strip(y0,y1,z,h=.020,o=.012): return loft("strip",[[(sx(y,z)+a,y,z+b) for a,b in ((-.004,-h),(o,-h*.7),(o,h*.7),(-.004,h))] for y in np.linspace(y0,y1,7)],M["black"],True,True)
add(strip(-.915,-.92+.61,.735) if False else strip(-1.03,-.935,.735),strip(-.915,.498,.735),strip(1.575,2.17,.735),strip(.518,.66,.735),strip(.56,1.95,1.235,.012,.010))
def handle(y,z): x=sx(y,z);return [box("hp",(x,y,z),(.014,.135,.052),M["void"],.006,2),box("hb",(x+.012,y,z+.006),(.016,.120,.028),M["black"],.007,2)]
add(*handle(-1.02,1.205),*handle(-.80,1.205));add(box("vent",(sx(-.86,1.0),-.868,1.150),(.010,.030,.10),M["black"],.003,1))
x=sx(-1.88,1.36);add(tube("marm",[(x-.01,-1.90,1.32),(x+.06,-1.95,1.40),(x+.12,-1.97,1.50)],.011,M["black"],6),box("mir",(x+.135,-1.965,1.545),(.165,.085,.255),M["chrome"],.030,3,(0,0,.10)),box("mirg",(x+.135,-1.921,1.545),(.140,.004,.225),M["black"],.004,1,(0,0,.10)))
add(tube("step",[(.80,-1.02,.33),(.86,-.98,.33),(.86,.62,.33),(.80,.66,.33)],.022,M["steel"],8))
wy=lambda x,z:fy(x,z)-.012
for x0,x1 in ((.10,.60),(-.50,.02)): both(tube("wip",[(x,wy(x,z),z) for x,z in ((x0,1.275),((x0+x1)/2,1.325),(x1,1.345))],.006,M["rubber"],5),tube("wipb",[(x,wy(x,z)-.006,z) for x,z in ((x0+.06,1.330),(x1-.10,1.352),(x1+.02,1.350))],.006,M["rubber"],5))
# ---- rear: handle, plate lamp, wiper; roof rack of welded tube, ladder
t_=lambda x,z:fy(x,z,-1)
both(box("strip2",(0,t_(0,.985)+.012,.985),(.62,.030,.046),M["chrome"],.010,2),box("plr",(0,t_(0,.86)+.002,.86),(.54,.010,.16),M["black"],.006,1),tube("rw",[(-.05,t_(0,1.29)+.016,1.275),(-.22,t_(0,1.40)+.016,1.40),(-.42,t_(0,1.45)+.016,1.45)],.006,M["rubber"],5))
RZ=2.045;Q=[(.66,-1.32),(.70,-1.24),(.70,1.86),(.66,1.94),(-.66,1.94),(-.70,1.86),(-.70,-1.24),(-.66,-1.32)]
for h in (0,.13): both(tube("rail",[(x,y,RZ+h) for x,y in Q],.012,M["steel"],6,True))
for y in np.linspace(-1.1,1.8,9): both(tube("rb",[(-.70,y,RZ),(.70,y,RZ)],.011,M["steel"],5))
for y in (-1.2,-.4,.4,1.2,1.84): add(tube("rl",[(.70,y,RZ+.13),(.70,y,RZ-.02),(.735,y,1.925)],.011,M["steel"],5))
for x in (.35,-.35): both(tube("rl",[(x,-1.32,RZ+.13),(x,-1.32,RZ)],.011,M["steel"],5),tube("rl",[(x,1.94,RZ+.13),(x,1.94,RZ)],.011,M["steel"],5))
for x in (-.62,-.34): both(tube("lad",[(x,1.95,RZ+.02),(x,2.27,1.86),(x,2.345,1.20),(x,2.350,.72)],.010,M["steel"],5))
for k in range(6): z=.86+k*.165;both(tube("ldr",[(-.62,float(np.interp(z,[.72,1.20,1.86],[2.350,2.345,2.27])),z),(-.34,float(np.interp(z,[.72,1.20,1.86],[2.350,2.345,2.27])),z)],.009,M["steel"],5))
# ---- inside
both(box("floor",(0,.12,.50),(1.55,4.1,.05),M["void"]),box("under",(0,.1,.40),(1.1,4.0,.16),M["void"],.05,1),box("eng",(0,-1.05,.70),(.46,.80,.34),M["inner"],.06,2),box("dash",(0,-1.90,1.12),(1.42,.34,.26),M["inner"],.07,3),box("dash2",(0,-1.93,.92),(1.36,.26,.24),M["inner"],.05,2),box("cl",(.38,-1.79,1.235),(.36,.18,.08),M["black"],.03,2))
both(*seat((.40,-1.22,.86),.52,M["seat"],.60,.48),*seat((-.40,-1.22,.86),.52,M["seat"],.60,.48))
for y in (-.22,.63,1.46): both(*seat((0,y,.80),1.34,M["seat"],.56,.44))
for y in (-.22,.63,1.46):
    for x in (-.45,.45): both(box("hr2",(x,y+.31,1.40),(.28,.09,.17),M["seat"],.035,2,rot=(-.2,0,0)))
both(box("mirr",(0,-1.76,1.72),(.24,.03,.07),M["black"],.012,2))
# fringe of coloured balls along the top of the windscreen
for i in range(15): x=-.56+i*.08;both(cyl("tas",(x,-1.735,1.745),(x,-1.750,1.685),.004,M["gold"],4),cyl("ball",(x,-1.750,1.690),(x,-1.755,1.655),.014,M[("red","gold","green")[i%3]],6,.007))
# ---- put together
for o in HALF+BOTH:
    if not o.get("s"): smooth(o,40)
def custom(o):
    a=o.data.attributes.new("nn","FLOAT_VECTOR","CORNER");v=o.get("l") or [c for q in finish(o) for c in q];a.data.foreach_set("vector",np.array(v,"f"))
AL=PARTS+HALF;AL+=[twin(o) for o in AL]+BOTH
for o in AL: custom(o)
CT={}
for o in AL: k=o.name.split(".")[0].replace("_m","");CT[k]=CT.get(k,0)+ntri(o)
print("DBG parts",len(AL),sum(CT.values()),sorted(CT.items(),key=lambda q:-q[1])[:26])
b=join(AL,"body");weld_=None;outward(b);normals(b);uvatlas(b)
if True:
    for l in b.data.attributes:
        if l.name in ("n","l"): b.data.attributes.remove(l)
w0=[o for o in imp(W+"/cur/wagon.glb")];k=[o for o in w0 if o.name.startswith("wheel_fl")][0]
for o in w0:
    if o is not k: bpy.data.objects.remove(o)
lo,hi=bb(k);xf([k],Matrix.Diagonal((1.10,R/.292,R/.292,1))@Matrix.Translation(-(lo+hi)/2));k.location=(0,0,0);rim=mat("disc",(.34,.335,.32),.44,.5);ty=mat("tyre_",(.05,.05,.05),.9);P=[]
sel([k]);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.mesh.separate(type="MATERIAL");bpy.ops.object.mode_set(mode="OBJECT")
T1=[];D1=[]
for q in list(bpy.context.selected_objects):
    m=q.data.materials[q.data.polygons[0].material_index].name;q.data.materials.clear();q.data.materials.append(ty if "tyre" in m else M["void"] if "void" in m else rim);(T1 if "tyre" in m else D1).append(q)
    for f in q.data.polygons: f.material_index=0
st=steering((.38,-1.60,1.225),.205,math.radians(-42),M["rubber"]);D=join(D1,"disc");smooth(D,40);uvatlas(D)
def hide(l,v):
    for o in l: o.hide_render=v
if not PEEK: hide([b,st],True);bake_wear(D,"rimv",512,.0,ao_dist=.16,amount=.0);hide([b,st],False)
k=join([D]+T1,"wheel_fl");VV=[]
for n in ("fl","fr","rl","rr"):
    o=k if n=="fl" else k.copy();o.name="wheel_"+n
    if n!="fl": bpy.context.scene.collection.objects.link(o)
    o.location=(TR if n[1]=="l" else -TR,YF if n[0]=="f" else YR,R-.014);o.rotation_euler=(0,0,0 if n[1]=="l" else math.pi);VV.append(o)
print("body",ntri(b),bb(b))
SEAM+=[Vector((-p.x,p.y,p.z)) for p in SEAM]
if not PEEK: hide(VV,True);bake_wear(b,"hiace",2048,.80,seams=SEAM);hide(VV,False)
export(OUT+"/hiace.glb",[b,st]+VV)
