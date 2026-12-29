"""Small Japanese hatchback of the 2000s, the bright city car of Kabul and Bamyan, modelled for this game from usual proportions; no part of another model and nothing of a photo is in it. Three skins: walls, bonnet, cabin.
PEEK=1: no baking. Then: finish.mjs build/hatch.glb hatch.glb '{"max":2048,"tex":{"tyre_":{"col":"tyre_dust.png","nor":"tyre_nor.png","arm":"tyre_arm.png","color":[0.055,0.055,0.053,1]},"disc":{"col":"rimh_col.png","arm":"rimh_arm.png"},"*":{"col":"hatch_col.png","arm":"hatch_arm.png"}},"skip":["glass","glass_lamp","lamphouse","lens","headlight","reverse"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from body import *
PEEK=os.environ.get("PEEK");reset()
M=dict(paint=mat("paint",(.78,.77,.75),.25),black=mat("plastic",(.030,.030,.031),.6),void=mat("void",(.010,.010,.010),.95),rubber=mat("rubber",(.014,.014,.014),.6),glass=mat("glass",(.03,.04,.04),.05,0,.42),lens=mat("lens",(.55,.58,.58),.05,0,.20),
 lamp=mat("headlight",(.70,.72,.73),.14,.3),tail=mat("taillight",(.34,.007,.006),.2),ind=mat("indicator",(.72,.20,.015),.22),back=mat("reverse",(.6,.6,.58),.2),chrome=mat("chrome",(.62,.62,.61),.22,1),inner=mat("interior",(.085,.080,.075),.9),seat=mat("seat",(.075,.072,.075),.9),cover=mat("glass_lamp",(.55,.58,.58),.05,0,.16),house=mat("lamphouse",(.30,.305,.31),.30,.75),rim=mat("disc",(.74,.74,.74),.36,.2))
YF,YR,R,TR=-1.175,1.215,.288,.722
BELT,RAIL,ROOF=.955,1.415,1.515
Z=np.array([.19,.27,.36,.46,.56,.66,.76,.86,.92,.955]);T_=dict(W=[.755,.798,.821,.831,.829,.8215,.8285,.8235,.809,.797],yf=[-1.73,-1.785,-1.805,-1.810,-1.800,-1.780,-1.735,-1.66,-1.60,-1.56],yr=[1.74,1.790,1.805,1.810,1.806,1.796,1.786,1.776,1.768,1.762])
hw=lambda k,z:float(pchip(np.array([z]),Z,np.array(T_[k]))[0])
def shoulder(y): return pchip(np.clip(y,-1.8,-.6),np.array([-1.8,-1.7,-1.55,-1.3,-1.05,-.85,-.6]),np.array([.655,.690,.735,.800,.862,.905,.955]))
def hood(x,y): q=np.clip(np.abs(x)/.78,0,1);return shoulder(y)+(.030+.030*np.clip((y+1.75)/.8,0,1))*(1-q**2.2)
NW=(10,9,30,7,8)
def walls():
    ZS=np.r_[.19,.23,.29,.36,.43,.50,.56,.62,.68,.74,.80,.86,.91,.955];P=np.array([plan(hw("W",z),hw("yf",z),.20,.27,hw("yr",z),.07,.17,NW) for z in ZS]);U=P.shape[1];rows=[]
    P[...,0]*=1-.035*np.clip((-.9-P[...,1])/.9,0,1)**1.5-.022*np.clip((P[...,1]-1.0)/.8,0,1)**1.5
    for k in range(U):
        x,y=P[-3,k];cab=sm((y+.98)/.20) if k>NW[0] else 0;r=.050*(1-cab)+.022*cab;top=(1-cab)*float(hood(max(x-.05,0),max(y,-1.70)))+cab*BELT
        a=P[8,max(k-1,0)];b=P[8,min(k+1,U-1)];t=b-a;t/=np.linalg.norm(t);n=np.array([-t[1],t[0]])
        if n[0]*x+n[1]*y*.4>0: n=-n
        if k in(0,U-1): n=np.array([0,1.0 if k==0 else -1.0])
        zz=np.r_[np.linspace(.19,.60,8),np.linspace(.60,top-r,6)[1:]];C=[(np.interp(z,ZS,P[:,k,0]),np.interp(z,ZS,P[:,k,1]),z) for z in zz];e=np.array(C[-1])
        for q in np.radians([18,36,54,70,82]): C.append((max(e[0]+n[0]*r*(1-math.cos(q)),0),e[1]+n[1]*r*(1-math.cos(q)),e[2]+r*math.sin(q)))
        rows.append(C)
    return np.array(rows)
GW=walls();EDGE=GW[:,-1];kb=max(i for i in range(len(EDGE)) if EDGE[i][1]<-.72 and i<len(EDGE)//2+8);E_=EDGE[:kb+1]
def bonnet():
    rows=[]
    for x,y,z in E_:
        sy=min(max(y,-1.35),-.72);C=[]
        for q in np.r_[np.linspace(0,.14,5),np.linspace(.14,.55,8)[1:],np.linspace(.55,1,6)[1:]]: a,b=x*(1-q),y+(sy-y)*q;C.append((a,b,z+(float(hood(a,b))-z)*sm(q/.14)))
        rows.append(C)
    return np.array(rows)
GB=bonnet();NC=(11,6,18,6,9)
ca=lambda t:(.775-.150*t-.035*t*t,-1.125+.860*t-.05*t*t,.215-.08*t,.10,1.748-.140*t-.115*t*t,.055,.15)
def cabin():
    R_=[]
    for t in np.r_[-.3,np.linspace(-.05,1,12)]: p=plan(*ca(max(t,0)),NC);R_.append(np.c_[p,np.full(len(p),BELT+(RAIL-BELT)*t)])
    e=R_[-1];s=np.c_[np.zeros(len(e)),np.clip(e[:,1],e[0,1]+.55,e[-1,1]-.62)];d=s-e[:,:2];d/=np.linalg.norm(d,axis=1)[:,None];r=.075
    for q in np.radians([14,30,47,65,82]): R_.append(np.c_[e[:,:2]+d*r*(1-math.cos(q)),e[:,2]+.052*math.sin(q)])
    f=R_[-1]
    for q in np.r_[.08,.2,.36,.56,.78,1.0]: R_.append(np.c_[f[:,:2]+(s-f[:,:2])*q,f[:,2]+(ROOF-f[:,2])*(1-(1-q)**2.1)])
    return np.array(R_).transpose(1,0,2)
GC=cabin();up=lambda p:np.array([0,0,1.]);S=skin_of((GW,grid_normals(GW,lambda p:np.array([p[0],0 if abs(p[1])<1.3 else p[1]*1.5,.1]))),(GB,grid_normals(GB,up)),(GC,grid_normals(GC,up)));WALL,HOOD,CAB=0,1,2
B=Body(S);sx,fy,tz=B.sx,B.fy,B.tz
def arch(y,g=0,a=.342,b=.338,n=2.08,k=40): return [(y+s*(a+g)*abs(math.cos(t))**(2/n),.288+(b+g)*abs(math.sin(t))**(2/n)) for t in np.linspace(0,math.pi,k) for s in (1 if t<math.pi/2 else -1,)]
for y in (YF,YR): p=arch(y);S.cut(Polygon(p+[(p[-1][0],0),(p[0][0],0)]),SIDE,"gone",lambda c,n,f:f==WALL and c[0]>.55)
# ---- windows
cside=lambda c,n,f:f==CAB and flat(n,0,1,.40) and c[2]<RAIL+.02;cf=lambda c,n,f:f==CAB and c[1]<.1 and n[1]<0 and not flat(n,0,1,.80);cr=lambda c,n,f:f==CAB and flat(n,1,1,.35) and c[1]>1.2
band=rnd([(-.625,.985),(-.545,1.035),(.075,1.385),(.42,1.405),(1.00,1.395),(1.235,1.285),(1.395,1.110),(1.375,1.040),(.35,.985)],.030);S.cut(band,SIDE,"rubber",cside)
for a,b in ((-.40,.262),(.350,1.085),(1.110,2)): S.cut(band.buffer(-.016).intersection(rect(a,.9,b,2)).buffer(-.012).buffer(.012),SIDE,"glass",cside,only=("rubber",))
S.cut(band.buffer(-.030).intersection(rect(-1,.9,-.425,2)),SIDE,"glass",cside,only=("rubber",))
wind=rnd([(-.70,.940),(.70,.940),(.555,1.425),(-.555,1.425)],.06);S.cut(wind,FRONT,"rubber",cf);S.cut(wind.buffer(-.022),FRONT,"glass",cf,only=("rubber",))
rw=rnd([(-.60,1.045),(-.50,1.395),(.50,1.395),(.60,1.045)],.06);S.cut(rw,FRONT,"rubber",cr);S.cut(rw.buffer(-.020),FRONT,"glass",cr,only=("rubber",))
S.cut(Polygon([(-.1,-1.165)]+[(x,-1.165+.215*(x/.775)**2.3) for x in np.linspace(0,.70,12)]+[(.70,-.6),(-.1,-.6)]),TOP,"cowl",lambda c,n,f:f==HOOD)
S.cut(Polygon([(x,-1.075+.215*(x/.775)**2.3) for x in np.linspace(0,.76,14)]+[(.76,-.4),(0,-.4)]),TOP,"gone",lambda c,n,f:f==HOOD)
V,N_,F=S.take("paint","rubber");LI=fromskin("lining",V-N_*.014,-N_,[f[::-1] for f in F if sum(V[i][2] for i in f)/3>.40 and sum(V[i][1] for i in f)/3>-.86],M["inner"])
deci(LI,2200,False);del LI["n"]
# ---- lamps and grille
nose=lambda c,n,f:f!=CAB and c[1]<-1.05 and n[1]<0 and not flat(n,0,1,.90);tl=lambda c,n,f:c[1]>1.53 and flat(n,2,-1,-.6) and n[1]>0 and not flat(n,0,1,.93)
LA=rnd([(.375,.600),(.430,.690),(.560,.775),(.700,.798),(.790,.798),(.790,.690),(.700,.625),(.52,.590)],.022);S.cut(LA,FRONT,"lampglass",nose)
S.cut(rnd([(-.29,.625),(-.31,.690),(.31,.690),(.29,.625)],.014),FRONT,"grille",nose);S.cut(rnd([(-.40,.285),(-.46,.405),(.46,.405),(.40,.285)],.025),FRONT,"intake",nose);S.cut(rnd([(.560,.335),(.575,.440),(.715,.450),(.700,.335)],.03),FRONT,"fogwell",nose)
TA=rnd([(.625,.735),(.625,1.030),(.90,1.120),(.90,.735)],.02)
for a,b,t in ((0,.795,"tback"),(.801,.872,"tind"),(.878,2,"tred")): S.cut(TA.intersection(rect(0,a,2,b)),FRONT,t,tl)
S.cut(rnd([(-.29,.735),(-.29,.880),(.29,.880),(.29,.735)],.02),FRONT,"well",tl)
S.cut(rect(-3,0,3,.232),SIDE,"sill",lambda c,n,f:f==WALL,only=("paint",))
# ---- seams
g=lambda z,t=0:float(np.interp(z,[.955,1.2,1.43],[-.70,-.345,.055]))+t
B.seam([(-.74,.30),(-.755,.62),(-.735,.93),(-.60,1.015),(.06,1.418),(.310,1.432),(.310,.262),(-.70,.262),(-.74,.30)],SIDE);B.seam([(.310,1.432),(1.00,1.425),(1.27,1.305),(1.440,1.12),(1.440,1.0),(1.36,.86),(1.17,.70),(.93,.60),(.86,.40),(.84,.262),(.310,.262)],SIDE)
B.seam([(0,-1.715),(.30,-1.69),(.44,-1.655),(.60,-1.535),(.685,-1.40),(.715,-1.10),(.735,-.86)],TOP)
B.seam([(-1.52,.60),(-1.40,.585)],SIDE);B.seam([(1.53,.60),(1.79,.63)],SIDE)
B.seam([(0,.640),(.52,.640),(.60,.70),(.615,.90),(.610,1.05),(.52,1.40),(.44,1.425),(0,1.430)],FRONT,-1)
B.seam([(y,z) for y,z in rnd([(1.44,.80),(1.44,.92),(1.57,.92),(1.57,.80)],.025).exterior.coords],SIDE)
# ---- pieces out of the skin
for t,m in (("paint","paint"),("rubber","rubber"),("glass","glass"),("sill","black"),("cowl","black")): fromskin(t if t!="paint" else "skin",*S.take(t),M[m])
V,N_,F=S.take("lampglass");fromskin("lampcover",V-N_*.001,N_,F,M["cover"])
for t,d,m,w in (("grille",.040,"void","black"),("intake",.050,"void","void"),("fogwell",.030,"black","black"),("tback",.004,"back","tail"),("tind",.004,"ind","tail"),("tred",.004,"tail","tail"),("lampglass",.085,"house","house"),("well",.018,"paint","paint")): push(S,t,d,M[m],M[w])
add,both=B.add,B.both
for k in (.643,.672): both(loft("bar",[[(x,fy(x,.655)+.018+a,k+b) for a,b in ((.006,-.005),(-.008,-.004),(-.008,.004),(.006,.005))] for x in np.linspace(-.30,.30,9)],M["black"],True,True))
both(loft("bar",[[(x,fy(x,.695)-.001+a,.697+b) for a,b in ((.006,-.007),(-.006,-.006),(-.006,.006),(.006,.007))] for x in np.linspace(-.315,.315,11)],M["chrome"],True,True),lathe("emb",[(0,-.016),(.030,-.013),(.036,0)],M["chrome"],18,"Y",(0,fy(0,.66)+.002,.657)))
for k in (.325,.365): both(loft("bar",[[(x,fy(x,.345)+.022+a,k+b) for a,b in ((.006,-.006),(-.008,-.005),(-.008,.005),(.006,.006))] for x in np.linspace(-.43,.43,9)],M["black"],True,True))
for x,z,q in ((.525,.668,.052),(.632,.722,.034)): y=fy(x,z)+(.020 if q>.04 else .040);add(lathe("bowl",[(q*.42,.050),(q*.75,.034),(q,.004),(q*1.10,.000),(q*1.10,.012)],M["chrome"],22,"Y",(x,y,z)),lathe("bulb",[(0,.026),(q*.30,.030),(q*.44,.050)],M["lamp"],14,"Y",(x,y,z)))
add(lathe("fog",[(0,-.004),(.030,-.002),(.040,.004),(.044,.020)],mat("fogglass",(.50,.52,.52),.12,.3),16,"Y",(.640,fy(.640,.395)+.020,.392)));both(box("plb",(0,fy(0,.50)-.006,.500),(.54,.012,.125),M["black"],.005,1))
def lip(y):
    ref=arch(y,0,k=26);R_=[]
    for a,b in ref: d=np.array([a-y,b-.288]);d/=max(np.linalg.norm(d),1e-6);R_.append([(min(sx(a+d[0]*q,b+d[1]*q),.86)+o,a+d[0]*q,b+d[1]*q) for q,o in ((.032,.0005),(.016,.006),(.001,.007),(-.004,.002),(-.004,-.035))])
    return loft("lip",R_,M["paint"])
for y in (YF,YR):
    p=arch(y,.006,k=22);p=[(p[0][0],.25)]+p+[(p[-1][0],.25)]
    add(lip(y),new("house",[(x,a,b) for x in (.52,.79) for a,b in p],[(i+1,i,len(p)+i,len(p)+i+1) for i in range(len(p)-1)],M["void"]),new("housew",[(.52,a,b) for a,b in p],[tuple(range(len(p)))],M["void"]))
def handle(y,z): x=sx(y,z);return [box("hp",(x-.001,y,z),(.008,.120,.045),M["void"],.004,2),loft("hb",[[(x+o*math.sin(math.pi*t)**.5+a,y-.085+.17*t,z+.006+b) for a,b in ((-.006,-.012),(.006,-.010),(.006,.010),(-.006,.012))] for t,o in zip(np.linspace(0,1,9),[.022]*9)],M["paint"],True,True)]
add(*handle(.205,.865),*handle(1.135,.880))
x=sx(-.60,1.0);add(box("mfoot",(x+.022,-.605,1.005),(.09,.05,.035),M["black"],.012,2),box("mir",(x+.115,-.615,1.045),(.185,.110,.125),M["paint"],.040,3,(0,0,.18)),box("mirg",(x+.118,-.556,1.047),(.150,.004,.095),M["black"],.010,2,(0,0,.18)))
def strip(y0,y1,z,h,o): return loft("strip",[[(sx(y,z)+a,y,z+b) for a,b in ((-.004,-h),(o,-h*.7),(o,h*.7),(-.004,h))] for y in np.linspace(y0,y1,8)],M["paint"],True,True)
add(strip(-.71,.295,.470,.022,.010),strip(.325,.83,.470,.022,.010))
for a,b in ((.36,-.24),(-.06,-.60)): both(tube("wip",[(x,fy(x,z)-.012,z) for x,z in ((a,.945),((a+b)/2,.978),(b,.985))],.006,M["rubber"],5),tube("wipb",[(x,fy(x,z)-.018,z) for x,z in ((a-.03,.975),((a+b)/2,.992),(b-.02,.992))],.006,M["rubber"],5))
r_=lambda x,z:fy(x,z,-1);both(box("plr",(0,r_(0,.81)-.010,.808),(.54,.010,.13),M["black"],.005,1),loft("garnish",[[(x,r_(x,.898)+a,.898+b) for a,b in ((-.006,-.018),(.020,-.014),(.022,.010),(-.006,.020))] for x in np.linspace(-.30,.30,9)],M["paint"],True,True),tube("rw",[(0,r_(0,1.03)+.018,1.030),(.12,r_(.12,1.10)+.018,1.085),(.34,r_(.34,1.12)+.018,1.110)],.007,M["rubber"],5))
both(box("rref",(0,r_(0,.40)-.004,.36),(1.0,.02,.16),M["black"],.02,1),cyl("pipe",(-.42,1.66,.22),(-.42,1.80,.215),.022,M["chrome"],10),tube("ant",[(0,.02,1.51),(0,.20,1.68)],.004,M["rubber"],5))
SP=[(x,float(np.interp(abs(x),[0,.45,.56],[1.60,1.575,1.54])),1.463-.05*(abs(x)/.56)**3) for x in np.linspace(-.54,.54,11)];both(loft("spoil",[[(x,y+a,z+b) for a,b in ((-.12,.012),(-.02,.016),(.055,.002),(.055,-.012),(-.12,-.014))] for x,y,z in SP],M["paint"],True,True))
# ---- inside
both(box("floor",(0,.25,.30),(1.44,2.2,.05),M["void"]),box("under",(0,0,.235),(1.10,3.2,.06),M["void"],.02,1),box("fire",(0,-.90,.60),(1.40,.05,.60),M["void"]),box("dash",(0,-.76,.855),(1.36,.36,.20),M["inner"],.07,3),box("dash2",(0,-.72,.70),(1.30,.24,.20),M["inner"],.05,2),box("cl",(.33,-.60,.945),(.34,.16,.07),M["black"],.03,2),box("cons",(0,-.45,.48),(.20,.60,.24),M["inner"],.04,2),box("boot",(0,1.45,.66),(1.24,.42,.05),M["inner"],.01,1),box("shelf",(0,1.36,.965),(1.20,.40,.02),M["black"],.008,1))
both(*seat((.34,-.06,.50),.47,M["seat"],.60,.48),*seat((-.34,-.06,.50),.47,M["seat"],.60,.48),*seat((0,.78,.52),1.18,M["seat"],.54,.44))
for x in (.34,-.34,.32,-.32): y=.27 if abs(x)>.33 else 1.09;both(box("hr",(x,y,1.115),(.25,.09,.15),M["seat"],.035,2,rot=(-.2,0,0)))
both(box("mirr",(0,-.33,1.36),(.22,.03,.06),M["black"],.012,2))
b=B.close();T1,D1=tyre_of(R,.93)
# plastic wheel covers in silver, one corner of them always a bit rubbed (baked)
D=[o for o in D1 if o.data.materials[0].name=="void"]
for o in D1:
    if o not in D: bpy.data.objects.remove(o)
c=Point(0,0).buffer(.176,quad_segs=10)
for i in range(7):
    a=i*2*math.pi/7;w=Polygon([(.066*math.cos(a-.17),.066*math.sin(a-.17)),(.150*math.cos(a-.27),.150*math.sin(a-.27)),(.158*math.cos(a),.158*math.sin(a)),(.150*math.cos(a+.27),.150*math.sin(a+.27)),(.066*math.cos(a+.17),.066*math.sin(a+.17))]);c=c.difference(w.buffer(-.009).buffer(.009))
cov=slab("cov",c,lambda x:0,.014,M["rim"]);xf(cov,Matrix.Rotation(math.radians(90),4,"Z"));lo,hi=bb(T1);X=hi.x-.014
for o in cov:
    for v in o.data.vertices: q=math.hypot(v.co.y,v.co.z);v.co.x+=X-.012+.016*math.cos(min(q/.176,1)*1.5)
for o in cov:
    m=bmesh.new();m.from_mesh(o.data)
    if m.calc_volume(signed=True)<0: bmesh.ops.reverse_faces(m,faces=m.faces)
    m.to_mesh(o.data);m.free()
D+=cov+[lathe("ring",[(.170,X-.030),(.172,X-.008),(.180,X-.003),(.188,X-.008),(.190,X-.026)],M["rim"],36,"X"),lathe("cap",[(0,X+.012),(.024,X+.010),(.030,X+.002)],M["rim"],18,"X"),lathe("back",[(0,X-.045),(.18,X-.045)],M["void"],20,"X")]
D=join(D,"disc");smooth(D,35);uvatlas(D);st=steering((.33,-.46,.90),.18,math.radians(-62),M["rubber"])
if not PEEK: hide([b,st],True);bake_wear(D,"rimh",512,.0,ao_dist=.12,amount=.0);hide([b,st],False)
VV=wheels([D]+T1,TR,YF,YR,R-.012)
print("body",ntri(b),bb(b))
if not PEEK: hide(VV,True);bake_wear(b,"hatch",2048,.62,seams=B.seams,fine=0);hide(VV,False)
export(OUT+"/hatch.glb",[b,st]+VV)
