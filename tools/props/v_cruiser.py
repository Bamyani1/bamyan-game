"""Big armoured four-wheel-drive with black glass (the wedding cars of Kabul), modelled for this game on the proportions of a Land Cruiser of the 2010s; no part of another model, no maker's badge.
Three skins (walls, bonnet, cabin) are cut like those of the Patrol (v_patrol.py, skin.py).
PEEK=1: no baking. Then: finish.mjs build/cruiser.glb cruiser.glb '{"tex":{"*":{"col":"cruiser_col.png","arm":"cruiser_arm.png"}},"skip":["glass","glassdark","lampglass","rim","tread","tyre","reflector","headlight","hubs","steer"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from skin import *
import cockpit as CP
reset()
P_=(.014,.014,.016)
M=dict(paint=mat("paint",P_,.16,.3),paintline=mat("paintline",P_,.16,.3),black=mat("plastic",(.022,.022,.023),.62),steel=mat("barsteel",(.016,.016,.017),.5,.2),void=mat("void",(.006,.006,.006),.95),rubber=mat("rubber",(.012,.012,.012),.7),
 glass=mat("glass",(.008,.010,.011),.03,0,.66),dark=mat("glassdark",(.004,.005,.006),.03,0,.94),lampglass=mat("lampglass",(.6,.63,.65),.04,0,.12),lamp=mat("headlight",(.82,.84,.86),.14),tail=mat("taillight",(.46,.014,.012),.18),ind=mat("indicator",(.80,.26,.03),.2),back=mat("reverse",(.75,.75,.75),.2),
 silver=mat("silver",(.66,.66,.67),.16,1),alu=mat("alu",(.42,.42,.43),.38,1),mirror=mat("mirror",(.8,.82,.85),.04,1),winch=mat("winch",(.07,.07,.075),.4,.6),
 inner=mat("interior",(.050,.046,.042),.8),inlay=mat("interior_light",(.30,.25,.19),.8),seat=mat("seat_leather",(.33,.27,.20),.6),woodt=mat("wood_trim",(.12,.045,.018),.25),
 rim=mat("rim",(.60,.60,.61),.26,.95),hubs=mat("hubs",(.03,.03,.032),.5,.4),tread=mat("tread",(.018,.018,.018),.9),refl=mat("reflector",(.72,.73,.75),.16,1))
R,TW,RIM,TR=.405,.285,.245,.83
YF,YR,WZ=-1.45,1.42,R
BELT,RAIL,ROOF=1.235,1.735,1.865
M["tyre"]=mat("tyre",(.017,.017,.017),.9,R)   # the second number tells the game the outer radius
sm=lambda t:(lambda c:c*c*(3-2*c))(min(1,max(0,t)))
# ---- plan of the car at one height, from the middle of the nose round the left side to the middle of the tail
def plan(W,yf,bow,rf,yr,br,rr,n):
    def end(y,b,r,s,k,c):
        cx=W-r;sl=math.atan(b*2.4/W*(cx/W)**1.4);x1=cx+r*math.sin(sl);y1=y+s*b*(x1/W)**2.4;cy=y1+s*r*math.cos(sl)
        return [(x,y+s*b*(x/W)**2.4) for x in np.linspace(0,x1,k)]+[(cx+r*math.sin(a),cy-s*r*math.cos(a)) for a in np.linspace(sl,math.pi/2,c)[1:]]
    A=end(yf,bow,rf,1,n[0],n[1]);B=end(yr,br,rr,-1,n[4],n[3]);return np.array(A+[(W,y) for y in np.linspace(A[-1][1],B[-1][1],n[2]+2)[1:-1]]+B[::-1])
Z_=[.42,.52,.66,.80,.94,1.06,1.15,BELT]
HW=np.array([Z_,(.915,.950,.975,.985,.982,.970,.950,.925)])
NO=np.array([Z_,(-2.34,-2.420,-2.430,-2.372,-2.350,-2.338,-2.325,-2.31)])   # the nose: a bumper below, upright above
TA=np.array([Z_,(2.44,2.505,2.515,2.455,2.445,2.430,2.415,2.395)])
at_=lambda T,z:float(pchip(min(max(z,.42),BELT),T[0],T[1]))
narrow=lambda y:.050*np.clip((-.95-y)/1.25,0,1)**1.7+.040*np.clip((y-1.0)/1.4,0,1)**2
def shoulder(y): return pchip(np.clip(y,-2.36,-.70),np.array([-2.36,-2.24,-2.0,-1.6,-1.0,-.70]),np.array([1.010,1.060,1.100,1.140,1.190,1.210]))
def hood(x,y):
    """height of the bonnet: a raised middle with a soft edge"""
    q=np.clip(np.abs(x)/.92,0,1);return shoulder(y)+(.022+.018*np.clip((y+2.2)/1.2,0,1))*(1-q**2.6)+.020*np.clip((.60-np.abs(x))/.10,0,1)**1.5*np.clip((y+2.28)/.40,0,1)
def grid_normals(G,out):
    du=np.gradient(G,axis=0);dv=np.gradient(G,axis=1);N=np.cross(du,dv);l=np.linalg.norm(N,axis=2);N/=np.maximum(l,1e-12)[...,None]
    for i,j in zip(*np.where(l<1e-10)): N[i,j]=out(G[i,j])
    s=np.sign(sum((N[i,j]*out(G[i,j])).sum() for i in range(2,len(G)-2,5) for j in range(2,G.shape[1]-2,3)));return N*s
NW=(14,10,56,8,12);ZS=np.r_[np.linspace(.42,1.08,23)]
def walls():
    Zw=[*ZS,1.15,BELT];P=np.array([plan(at_(HW,z),at_(NO,z),.100,.25,at_(TA,z),.05,.17,NW) for z in Zw])
    P[...,0]-=narrow(P[...,1])*P[...,0]/.97;U=P.shape[1];rows=[]
    for k in range(U):
        x,y=P[-3,k];cab=sm((y+.93)/.17);r=.050*(1-cab)+.022*cab;top=(1-cab)*float(hood(max(x-.05,0),max(y,-2.30) if y<-1 else y))+cab*BELT
        a=P[-2,max(k-1,0)];b=P[-2,min(k+1,U-1)];t=b-a;t/=np.linalg.norm(t);n=np.array([-t[1],t[0]]) if (-t[1]*x+t[0]*(y))<0 else np.array([t[1],-t[0]])
        if k in(0,U-1): n=np.array([0,1.0 if k==0 else -1.0])
        zz=np.r_[np.linspace(.42,.94,20),np.linspace(.94,top-r,5)[1:]];C=[(np.interp(z,Zw,P[:,k,0]),np.interp(z,Zw,P[:,k,1]),z) for z in zz]
        e=np.array(C[-1])
        for q in np.radians([18,36,54,70,82]): C.append((e[0]+n[0]*r*(1-math.cos(q)),e[1]+n[1]*r*(1-math.cos(q)),e[2]+r*math.sin(q)))
        rows.append(C)
    return np.array(rows)
GW=walls();NNW=grid_normals(GW,lambda p:np.array([p[0],0 if abs(p[1])<1.9 else p[1]*1.5,.1]))
EDGE=GW[:,-1]
kb=max(i for i in range(len(EDGE)) if EDGE[i][1]<-.79 and i<len(EDGE)//2);E_=EDGE[:kb+1]
def bonnet():
    rows=[]
    for x,y,z in E_:
        sx,sy=0,min(max(y,-1.75),-.79);C=[]
        for q in np.r_[np.linspace(0,.12,4),np.linspace(.12,.52,9)[1:],np.linspace(.52,1,7)[1:]]:
            a,b=x+(sx-x)*q,y+(sy-y)*q;h=float(hood(a,b));C.append((a,b,z+(h-z)*sm(q/.10)))
        rows.append(C)
    return np.array(rows)
GB=bonnet();NB=grid_normals(GB,lambda p:np.array([0,0,1.]))
NC=(16,6,30,6,14);WY,WS,BOW,BS=-1.02,.62,.22,.08   # foot of the windscreen, how far it leans back, its bow
def cabin():
    R_=[]
    for t in np.r_[-.25,np.linspace(-.06,1,12)]: z=BELT+(RAIL-BELT)*t;t=max(t,0);p=plan(.890-.125*t-.035*t*t,WY+WS*t,BOW-BS*t,.085,2.340-.27*t-.05*t*t,.04,.12,NC);R_.append(np.c_[p,np.full(len(p),z)])
    e=R_[-1];s=np.c_[np.zeros(len(e)),np.clip(e[:,1],e[0,1]+.50,e[-1,1]-.50)];d=s-e[:,:2];d/=np.linalg.norm(d,axis=1)[:,None];r=.085
    for q in np.radians([15,32,50,68,84]): R_.append(np.c_[e[:,:2]+d*r*(1-math.cos(q)),e[:,2]+.070*math.sin(q)])
    f=R_[-1]
    for q in np.r_[.08,.18,.32,.5,.72,1.0]: R_.append(np.c_[f[:,:2]+(s-f[:,:2])*q,f[:,2]+(ROOF-f[:,2])*(1-(1-q)**2)])
    return np.array(R_).transpose(1,0,2)
GC=cabin();NN=grid_normals(GC,lambda p:np.array([0,0,1.]))
S=Skin();WALL,HOOD,CAB=0,1,2
for G,N,c in ((GW,NNW,WALL),(GB,NB,HOOD),(GC,NN,CAB)):
    for i in range(G.shape[0]-1):
        for j in range(G.shape[1]-1):
            q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)];ids=[S.v(G[a]+np.array([0,0,c*3e-5]),N[a]) for a in q]
            for f in ((0,1,2),(0,2,3)) if (i+j)%2 else ((0,1,3),(1,2,3)):
                g=[ids[k] for k in f]
                if len(set(g))<3: continue
                P=[S.V[k] for k in g];n=np.cross(P[1]-P[0],P[2]-P[0])
                if np.linalg.norm(n)<1e-10: continue
                if np.dot(n,N[i,j]+N[i+1,j+1])<0: g=g[::-1]
                S.F.append(g);S.T.append("paint");S.C.append(c)
SIDE,TOP,FRONT=[1,2],[0,1],[0,2]
flat=lambda n,k,s=1,lim=.5:s*n[k]>lim*np.linalg.norm(n)
wside=lambda c,n,f:f==WALL and flat(n,0,1,.45);cside=lambda c,n,f:f==CAB and flat(n,0,1,.45) and c[2]<RAIL+.02
# ---- wheel arches
def arch(y,g=0,a=.485,b=.485,n=2.25,k=44):
    """outline of an arch, g further out"""
    return [(y+s*(a+g)*abs(math.cos(t))**(2/n),.42+(b+g)*abs(math.sin(t))**(2/n)) for t in np.linspace(0,math.pi,k) for s in (1 if t<math.pi/2 else -1,)]
for y in (YF,YR): p=arch(y);S.cut(Polygon(p+[(p[-1][0],0),(p[0][0],0)]),SIDE,"gone",lambda c,n,f:f==WALL and c[0]>.6)
# ---- windows: thick black frames, the glass of an armoured car sits deep
SL=(WS-BS)/(RAIL-BELT)
lean=lambda z:WY+BOW+.055+(z-BELT)*SL
band=rnd([(lean(1.262),1.262),(lean(1.712),1.712),(1.17,1.712),(1.17,1.262)],.024);quarter=rnd([(1.205,1.262),(1.205,1.712),(1.99,1.700),(2.150,1.262)],.045)
for w in (band,quarter): S.cut(w,SIDE,"rubber",cside)
def inset(a,b): return band.buffer(-.030).intersection(rect(a,1,b,2)).buffer(-.014).buffer(.014)
for w in (inset(-1,.245),inset(.345,1.3),quarter.buffer(-.040)): S.cut(w,SIDE,"dark",cside,only=("rubber",))
wind=rnd([(-.77,1.243),(.77,1.243),(.650,1.722),(-.650,1.722)],.05);cf=lambda c,n,f:f==CAB and n[1]<0 and c[1]<.2 and not flat(n,0,1,.80)
S.cut(wind,FRONT,"rubber",cf);S.cut(wind.buffer(-.034),FRONT,"glass",cf,only=("rubber",))
cr=lambda c,n,f:f==CAB and flat(n,1) and c[1]>1.5
rw=rnd([(-.1,1.262),(-.1,1.700),(.585,1.700),(.690,1.262)],.040);S.cut(rw,FRONT,"rubber",cr);S.cut(rw.buffer(-.034).union(rect(-.1,1.296,.3,1.666)),FRONT,"dark",cr,only=("rubber",))
fy=lambda x,d:WY+d+BOW*(abs(x)/.89)**2.4
S.cut(Polygon([(-.1,fy(0,-.055))]+[(x,fy(x,-.055)) for x in np.linspace(0,.78,12)]+[(.78,-.5),(-.1,-.5)]),TOP,"cowl",lambda c,n,f:f==HOOD)
S.cut(Polygon([(x,fy(x,.05)) for x in np.linspace(0,.90,14)]+[(.90,-.3),(0,-.3)]),TOP,'gone',lambda c,n,f:f==HOOD)
# ---- lamps, grille, the mouth below it
nose=lambda c,n,f:f==WALL and c[1]<-1.9 and flat(n,1,-1,.62);cheek=lambda c,n,f:f==WALL and c[1]<-1.85 and not flat(n,1,-1,.62)
S.cut(Polygon([(-.1,.775),(-.1,.985),(.515,.985),(.455,.775)]),FRONT,"grille",nose)
S.cut(Polygon([(.500,.850),(.535,.985),(3,.985),(3,.868)]),FRONT,"lampglass",nose)
S.cut(Polygon([(-3,.868),(-1.965,.915),(-1.890,.985),(-3,.985)]),SIDE,"lampglass",cheek)
S.cut(rnd([(-.1,.505),(-.1,.655),(.47,.655),(.53,.505)],.02).union(rect(-.1,.505,.3,.655)),FRONT,"mouth",nose)
S.cut(rnd([(.600,.520),(.570,.665),(.800,.690),(.815,.545)],.025),FRONT,"fogbay",nose)
tl=lambda c,n,f:f==WALL and c[1]>1.9 and flat(n,1,1,.62);tc=lambda c,n,f:f==WALL and c[1]>1.9 and not flat(n,1,1,.62)
for a,b,t in ((.975,1.020,"tback"),(1.026,1.145,"tred")):
    S.cut(Polygon([(.520,a),(.505,b),(3,b),(3,a)]),FRONT,t,tl);S.cut(rect(2.17-.10*(t=="tred"),a,3,b),SIDE,t,tc)
S.cut(rnd([(-.1,.735),(-.1,.905),(.345,.905),(.345,.735)],.015).union(rect(-.1,.735,.2,.905)),FRONT,"platebay",tl)
S.cut(rect(.55,.585,.80,.625),FRONT,"tred2",tl)
# ---- panel lines
bt=BELT+.004
line(S,[(-.700,bt),(-.700,.50),(.295,.50),(.295,bt)],SIDE,wside);line(S,[(.295,.50),(.90,.50)],SIDE,wside);line(S,[(1.187,1.0),(1.187,bt)],SIDE,wside)
line(S,[(.295,bt),(.295,1.728)],SIDE,cside);line(S,[(1.187,bt),(1.187,1.728)],SIDE,cside);line(S,[(1.187,1.728),(-.12,1.728)],SIDE,cside)
line(S,[(x,y) for x,y,z in E_ if y<-1.0],TOP,lambda c,n,f:f!=CAB and n[2]>.3*np.linalg.norm(n) and c[1]<-.9)
rear=lambda c,n,f:f!=HOOD and c[1]>1.6 and n[1]>.25*np.linalg.norm(n)
line(S,[(0,.700),(.800,.700),(.800,.970)],FRONT,rear);line(S,[(.770,1.150),(.715,1.262),(.600,1.728),(0,1.728)],FRONT,rear)
# ---- pieces out of the skin
V,N_,F=S.take("paint");fromskin("skin",V,N_,F,M["paint"])
V,N_,F=S.take("paint","rubber",*(f"line{i}" for i in range(len(LINES))));mid_=lambda f:sum(V[i] for i in f)/3
F=[f[::-1] for f in F for c in (mid_(f),) if (c[2]>1.245 and c[1]>-.98) or (c[1]>-.82 and c[2]>.56 and c[2]<1.3 and not (c[1]>.90 and c[2]<1.0 and c[1]<1.95))];fromskin("lining",V-N_*.012,-N_,F,M["inlay"])
for t,m in (("glass","glass"),("dark","dark"),("rubber","rubber"),("cowl","black"),("lampglass","lampglass")): fromskin(t,*S.take(t),M[m])
seams(S,M["paintline"])
for t,d,m in (("grille",.070,"void"),("mouth",.060,"void"),("fogbay",.035,"black"),("tback",.008,"back"),("tred",.008,"tail"),("tred2",.006,"tail"),("platebay",.022,"black")): push(S,t,d,M[m],M["rubber"])
for t in ("tred","tback"): V,N_,F=S.take(t);fromskin(t+"_g",V-N_*.001,N_,F,M["lampglass"])
V,N_,F=S.take("lampglass");L=V-N_*.050;fromskin("bowl",L,N_,F,M["black"]);E=set();Q=[];W=[]
for f in F: E|={(a,b) for a,b in zip(f,f[1:]+f[:1])}
for a,b in E:
    if (b,a) not in E: k=len(Q);Q+=[V[a],V[b],L[b],L[a]];W.append([k,k+1,k+2,k+3])
PARTS.append(new("bowl_w",[tuple(p) for p in Q],W,M["black"]))
HALF=[];BOTH=[]
def add(*o): HALF.extend(o);return o[0]
def both(*o): BOTH.extend(o);return o[0]
def side(y,z): return at_(HW,z)-narrow(y)*at_(HW,z)/.97
def front(x,z):
    """(y, turn) of the nose there"""
    k=int(np.argmin(np.abs(GW[3,:20,2]-z)));X=GW[:24,k,0];Y=GW[:24,k,1];y=float(np.interp(x,X,Y));return y,math.atan2(float(np.interp(x+.02,X,Y))-y,.02)
def belt_x(y,z):
    k=int(np.argmin(np.abs(GC[30,:14,2]-z)));o=GC[18:50,k];return float(np.interp(y,o[:,1],o[:,0]))
# ---- flares in the colour of the car, houses behind them
SEC=[(.075,-.004),(.060,.008),(.038,.017),(.016,.021),(.002,.018),(-.008,.008),(-.012,-.03)]
def flare(y):
    R_=[];ref=arch(y,0,k=40)
    for i,(a,b) in enumerate(ref):
        t=math.pi*i/39;row=[]
        for g,o in SEC: q=arch(y,g,k=40)[i];row.append((side(q[0],q[1])+o,q[0],q[1]))
        R_.append(row)
    return R_
for y in (YF,YR):
    add(loft("flare",flare(y),M["paint"]))
    for g in (-.004,.006): p=arch(y,g,k=26);p=[(p[0][0],.34)]+p+[(p[-1][0],.34)];add(loft("house",[[(x if x<.9 else side(a,b)-.003,a,b) for a,b in p] for x in (.46-g,.70,.94)],M["void"]),new("housew",[(.46-g,a,b) for a,b in p],[tuple(range(len(p)))],M["void"]))
# ---- bright strips, handles, mirrors, steps
def strip(y0,y1,z,h,o,m,n=8): return loft("strip",[[(side(y,z+u)+v,y,z+u) for u,v in ((h,-.004),(h*.8,o),(-h*.8,o),(-h,-.004))] for y in np.linspace(y0,y1,n)],M[m],True,True)
add(strip(-.690,.285,.640,.030,.014,"black"),strip(.305,.890,.640,.030,.014,"black"),strip(-.690,.285,.668,.007,.017,"silver"),strip(.305,.870,.668,.007,.017,"silver"))
add(loft("chrome",[[(belt_x(y,1.25)+v,y,1.243+u) for u,v in ((.010,-.006),(.008,.007),(-.008,.010),(-.010,-.004))] for y in np.linspace(-.66,2.12,20)],M["silver"],True,True))
def handle(y): x=side(y,1.10);return [box("hp",(x+.001,y,1.10),(.012,.15,.055),M["void"],.005,2),box("hb",(x+.022,y,1.106),(.018,.175,.030),M["silver"],.008,3),*[box("hf",(x+.010,y+s*.078,1.106),(.022,.022,.028),M["silver"],.005,1) for s in (1,-1)]]
add(*handle(.17),*handle(1.07))
add(box("mir",(1.075,-.560,1.335),(.225,.120,.185),M["paint"],.040,4,(0,0,-.14)),box("mirs",(1.078,-.616,1.345),(.170,.022,.085),M["silver"],.010,2,(0,0,-.14)),box("mirg",(1.082,-.496,1.335),(.185,.004,.145),M["mirror"],.001,1,(0,0,-.14)),box("mira",(.945,-.575,1.262),(.105,.075,.045),M["black"],.014,2),box("miri",(1.165,-.600,1.335),(.030,.045,.022),M["ind"],.006,2,(0,0,-.5)))
add(loft("step",[[(.86,y,.425),(1.015,y,.428),(1.035,y,.418),(1.035,y,.388),(1.015,y,.375),(.86,y,.375)] for y in (-.900,.880)],M["black"],True,True),box("stept",(.955,-.01,.4305),(.115,1.66,.006),M["alu"],.002,1),box("steps",(1.037,-.01,.404),(.006,1.74,.012),M["silver"]))
add(box("sill",(.87,0,.435),(.12,1.90,.07),M["void"]))
# ---- front: three broad bright bars in a bright frame, lamps, a steel bar to push with
def across(z,a,b,h,o,d,m,n=9):
    return loft("bar",[[(x,front(x,z)[0]+o+u,z+v) for u,v in ((d,h),(0,h*.9),(-.008,0),(0,-h*.9),(d,-h))] for x in np.linspace(a,b,n)],m,True,True)
for z,b in ((.828,.465),(.880,.480),(.932,.495)): add(across(z,0,b,.0155,.014,.045,M["silver"]))
add(across(.992,0,.520,.012,-.004,.05,M["silver"]),across(.768,0,.458,.010,-.002,.05,M["silver"]))
add(loft("post",[[(x+u,front(x,z)[0]+v,z) for u,v in ((-.014,.05),(-.012,-.006),(.012,-.006),(.014,.05))] for x,z in ((.460,.768),(.520,.994))],M["silver"],True,True))
both(lathe("disc",[(0,-.006),(.050,-.006),(.056,0),(.056,.03)],M["silver"],32,"Y",(0,front(0,.88)[0]-.004,.880)))   # a plain disc, no badge
for x,z,r in ((.615,.918,.046),(.735,.922,.044)):
    y,t=front(x,z);add(lathe("refl",[(r,-.006),(r*.9,.010),(r*.5,.030),(0,.036)],M["refl"],28,"Y",(x,y+.030,z)),lathe("lens",[(r*.80,.004),(r*.6,-.010),(r*.3,-.018),(0,-.020)],M["lamp"],28,"Y",(x,y+.030,z)),lathe("bez",[(r*1.12,.03),(r*1.12,-.008),(r,-.010),(r,.006)],M["silver"],28,"Y",(x,y+.030,z)))
add(loft("day",[[(x,front(x,.875)[0]+.014+u,.868+.018*(x-.5)+v) for u,v in ((.02,.007),(0,.007),(0,-.007),(.02,-.007))] for x in np.linspace(.535,.83,10)],M["lamp"],True,True))
add(box("turn",(.835,front(.82,.93)[0]+.085,.940),(.060,.045,.050),M["ind"],.008,2,(0,0,.75)))
y=front(.69,.60)[0];add(lathe("fog",[(.044,.02),(.044,-.006),(.038,-.008),(.036,0)],M["silver"],24,"Y",(.690,y+.018,.605)),lathe("fogl",[(.036,0),(.02,-.006),(0,-.008)],M["lamp"],24,"Y",(.690,y+.018,.605)))
for z in (.555,.605): add(across(z,0,.50,.006,.030,.02,M["black"]))
add(loft("lip",[[(x,front(x,.44)[0]+u,v) for u,v in ((-.030,.485),(-.040,.470),(-.030,.440),(.03,.425))] for x in np.linspace(0,.62,8)],M["alu"]))
add(loft("skid",[[(0,y,z),(.50,y,z),(.60,y+.02,z+.05)] for y,z in ((-2.33,.425),(-2.10,.375),(-1.80,.345))],M["winch"]))
def hoop(): return [tube("hoop",[(.400,-2.44,.480),(.400,-2.535,.560),(.395,-2.545,.700),(.375,-2.520,.860),(.330,-2.500,.935),(.25,-2.495,.950),(0,-2.495,.950)],.026,M["steel"],16,res=6),tube("cross",[(0,-2.550,.715),(.395,-2.548,.715)],.022,M["steel"],14),box("pad",(.398,-2.566,.640),(.045,.030,.20),M["rubber"],.010,2),box("foot",(.400,-2.43,.480),(.07,.12,.06),M["steel"],.01,2)]
add(*hoop())
add(tube("wing",[(.395,-2.535,.640),(.56,-2.520,.660),(.74,-2.440,.690),(.84,-2.330,.715),(.865,-2.27,.700),(.82,-2.24,.67)],.020,M["steel"],14,res=6))
# ---- wipers, aerials
def ws(x,z):
    t=(z-BELT)/(RAIL-BELT);W=.890-.125*t-.035*t*t;return (x,WY+WS*t+(BOW-BS*t)*(abs(x)/W)**2.4,z)
def off(p,d): return (p[0],p[1]-d*.63,p[2]+d*.78)
for a,b in ((.66,-.02),(-.08,-.70)):
    p=off(ws(a,1.262),.012);q=off(ws(b,1.290),.016);h=(a-.10,fy(a-.10,-.03),1.222);both(tube("arm",[h,off(ws((a+b)/2+.10,1.30),.030),off(ws((a+b)/2,1.288),.020)],.0065,M["black"],6),tube("blade",[p,off(ws((a+b)/2,1.280),.014),q],.0065,M["rubber"],6))
for s in (1,-1): both(cyl("aeb",(s*.52,2.02,1.80),(s*.52,2.02,1.845),.020,M["black"],12),tube("aer",[(s*.52,2.02,1.84),(s*.522,2.06,2.10),(s*.525,2.13,2.38)],.0035,M["rubber"],6))
both(loft("fin",[[(u*w,1.84+d,ROOF-.030+h) for u,h in ((1,0),(.55,H),(0,H*1.12),(-.55,H),(-1,0))] for d,w,H in ((-.07,.004,.004),(.0,.022,.040),(.07,.026,.075),(.10,.018,.078),(.115,.006,.02))],M["paint"],False,False))
add(tube("rack",[(.640,-.10,1.800),(.640,-.05,1.862),(.650,.10,1.872),(.655,1.00,1.876),(.650,1.72,1.868),(.640,1.86,1.855),(.640,1.92,1.800)],.015,M["silver"],12,res=5))
for y in (.45,1.25): add(box("rackf",(.650,y,1.838),(.024,.060,.060),M["silver"],.006,1))
# ---- tail: bright bar over the plate, step on the bumper, spoiler with a third lamp
def tailx(z,a,b,h,o,m): 
    k=int(np.argmin(np.abs(GW[-3,:20,2]-z)));X=GW[::-1][:22,k,0];Y=GW[::-1][:22,k,1];return loft("tb",[[(x,float(np.interp(x,X,Y))+o+u,z+v) for u,v in ((-.02,h),(.004,h*.9),(.008,0),(.004,-h*.9),(-.02,-h))] for x in np.linspace(a,b,8)],M[m],True,True)
add(tailx(.950,0,.500,.022,.010,"silver"),tailx(.695,0,.76,.010,.004,"black"))
both(box("thandle",(0,2.462,.918),(.18,.018,.022),M["black"],.005,2),cyl("hitch",(0,2.50,.455),(0,2.57,.455),.028,M["steel"],12))
add(loft("spoil",[[(x,y0+u-.10*(x/.66)**4,v) for u,v in ((-.16,1.806),(.02,1.800),(.075,1.786),(.070,1.768),(-.03,1.750))] for x in np.linspace(0,.66,8) for y0 in (2.06,)],M["paint"],True,True))
both(box("third",(0,2.137,1.776),(.30,.012,.014),M["tail"],.003,1))
add(loft("skirt",[[(x,2.47-.35*(x/.95)**4,.50),(x,2.46-.35*(x/.95)**4,.43),(x,2.30,.41)] for x in np.linspace(0,.90,8)],M["black"]),box("flap",(.845,1.955,.40),(.245,.012,.24),M["rubber"],.004,1))
both(*[cyl("pipe",(.60,2.25,.405),(.60,2.49,.405),.032,M["silver"],18,.034)])
# ---- under the floor
add(box("floor",(.45,0,.455),(.90,1.96,.02),M["void"]),box("floorr",(.23,1.62,.60),(.46,1.50,.02),M["void"]),box("floorf",(.23,-1.55,.52),(.46,1.50,.02),M["void"]),box("rail",(.40,0,.400),(.085,4.20,.10),M["steel"],.006,1))
for y in (-2.02,-.62,.45,.95,2.10): add(box("cross",(.20,y,.41),(.42,.07,.07),M["steel"],.006,1))
both(box("tank",(-.02,1.98,.45),(.62,.36,.17),M["steel"],.03,2),box("gear",(0,-.62,.41),(.26,.85,.16),M["winch"],.05,3),cyl("muf",(.24,.12,.38),(.24,.62,.38),.070,M["winch"],16),tube("exh",[(.24,-.8,.38),(.24,.7,.38),(.20,1.2,.50),(.40,1.9,.44),(.60,2.25,.405)],.028,M["winch"],10,res=5),cyl("axf",(-.72,YF,R),(.72,YF,R),.040,M["steel"],12),cyl("axr",(-.72,YR,R),(.72,YR,R),.050,M["steel"],12),cyl("dif",(-.14,YR,R),(.14,YR,R),.13,M["steel"],16))
# ---- inside
fb,li,le,I=M["inner"],M["inlay"],M["seat"],[];FL=.478
def bucket(x):
    y=-.02;b=.70;L=[box("s",(x,y-.03,b),(.50,.52,.14),le,.05,3,(.09,0,0)),box("b",(x,y+.30,b+.33),(.48,.13,.64),le,.05,3,(-.24,0,0)),box("hr",(x,y+.405,b+.72),(.27,.09,.17),le,.035,3,(-.2,0,0)),box("ba",(x,y,b-.14),(.42,.42,.16),fb,.02,1)]
    for s in (1,-1): L+=[box("w",(x+s*.225,y-.02,b+.04),(.075,.48,.12),fb,.03,2,(.09,0,0)),box("w2",(x+s*.215,y+.26,b+.31),(.070,.14,.50),fb,.03,2,(-.24,0,0)),cyl("hp",(x+s*.06,y+.375,b+.58),(x+s*.06,y+.40,b+.68),.007,M["silver"],8)]
    return L
I+=bucket(.38)+bucket(-.38)
I+=[box("bench",(0,.86,.680),(1.34,.50,.17),le,.05,3,(.08,0,0)),box("bbk",(0,1.17,.985),(1.34,.14,.58),le,.05,3,(-.26,0,0)),*[box("bhr",(x,1.27,1.32),(.27,.08,.15),le,.03,3,(-.2,0,0)) for x in (.38,-.38)],
 box("carpet",(0,.0,FL),(1.60,2.05,.02),fb),box("tun",(0,-.42,.56),(.30,1.05,.22),fb,.05,3),box("cons",(0,.04,.66),(.24,.46,.22),fb,.03,2),box("lid_",(0,.06,.782),(.235,.36,.04),le,.015,2),
 box("dash",(0,-.965,1.075),(1.47,.42,.10),fb,.035,3),box("dash2",(0,-.865,.965),(1.46,.24,.16),fb,.04,3),box("dash3",(0,-.900,.850),(1.45,.22,.14),li,.04,3),box("stack",(0,-.780,.905),(.30,.10,.30),fb,.020,2,(.20,0,0)),box("radio",(0,-.745,.985),(.202,.014,.066),M["rubber"],.004,1,(.20,0,0)),box("radio2",(0,-.729,.905),(.20,.012,.050),M["void"],.004,1,(.20,0,0)),*[box("rsl",(0,-.722,.905+q),(.19,.006,.004),fb,0,1,(.20,0,0)) for q in (-.014,0,.014)],
 box("glove",(-.42,-.758,.880),(.42,.018,.13),li,.012,2),box("grab",(-.42,-.742,1.000),(.34,.030,.028),fb,.010,2),box("fire",(0,-1.10,.75),(1.60,.03,.62),fb),box("lfl",(0,1.68,.635),(1.30,.98,.02),fb),box("lbk",(0,1.36,.60),(1.36,.03,.30),fb)]
W=CP.frame((.38,-.535,1.115),24);c_,p_=CP.aim((.38,-.04,1.48),W,.190,.66,-.742);F=CP.frame(c_,p_);PAN=[(c_,p_,0),((0,-.7365,.9865),11.5,0)]
I+=CP.put([CP.shell("hood",CP.slot(.392,.142,.026),.013,-.17,.046,fb,.30),CP.pad("hback",CP.slot(.368,.118,.016),-.03,-.0015,M["void"],.001)]+[CP.at(CP.ring("grg",r+.0035,.0035,-.004,.004,M["rubber"],40),x,y) for x,y,r in ((-.0505,.002,.0455),(.0505,.002,.0455),(-.1385,-.010,.029),(.1385,-.010,.029))],F)+CP.stalks(W,fb,M["rubber"])
for x in (.70,.115,-.115,-.70): I+=[box("vent",(x,-.742,1.035),(.12,.02,.055),M["rubber"],.010,2)]+[box("vslat",(x,-.730,1.035+q),(.10,.006,.005),li) for q in (-.014,0,.014)]
for k in range(3): I+=[cyl("knob",(-.065+k*.065,-.722,.842),(-.065+k*.065,-.696,.847),.021,M["rubber"],20,.018),box("kmk",(-.065+k*.065,-.695,.856),(.003,.003,.012),li)]
for x,y,h,r in ((.02,-.42,.20,.024),(-.075,-.36,.14,.019)): I+=[cyl("lev",(x,y,.66),(x,y+.03,.66+h),.008,M["silver"],8),cyl("boot",(x,y,.655),(x,y+.006,.715),.050,M["rubber"],12,.014),cyl("kn",(x,y+.028,.645+h),(x,y+.036,.685+h),r,fb,12,r*.8)]
I+=[box("dend",(t*.765,-.915,1.075),(.13,.19,.11),fb,.02,2) for t in (1,-1)]+[*[box("ped",(x,-.99,.60),(.055,.014,.080),M["rubber"],.004,1,(-.5,0,0)) for x in (.27,.37,.46)]]
for s in (1,-1):
    for y,l in ((-.315,.92),(.575,.76)): I+=[box("card",(s*.822,y,.835),(.030,l,.56),li,.012,2),box("cards",(s*.804,y+.02,.900),(.020,l*.75,.20),le,.010,2),box("ar",(s*.785,y+.03,.835),(.070,l*.50,.055),fb,.018,2),box("pock",(s*.795,y,.625),(.05,l*.70,.13),fb,.012,2),box("pull",(s*.800,y-l*.28,.965),(.022,.10,.028),M["silver"],.007,2)]
    I+=[box("lside",(s*.76,1.70,.90),(.05,.95,.50),li,.015,2),box("wb",(s*.62,1.53,.76),(.27,.90,.28),fb,.04,2),box("visor",(s*.37,-.500,1.712),(.32,.13,.014),li,.006,2,(-.42,0,0))]
    for y in (.17,): I+=[box("bp",(s*.685,y,1.41),(.02,.070,.52),li,.008,2,(0,-s*.185,0)),box("bp2",(s*.722,y,.85),(.024,.075,.62),li,.010,2),tube("belt",[(s*.640,y+.03,1.50),(s*.690,y+.05,1.10),(s*.690,y+.08,.62)],.012,M["rubber"],6)]
I+=[box("rvm",(0,-.64,1.590),(.23,.030,.068),fb,.014,3),box("rvmg",(0,-.623,1.590),(.21,.004,.052),M["mirror"]),cyl("rvs",(0,-.66,1.62),(0,-.63,1.70),.008,fb,8)]
I+=[box("trim",(0,-.752,.985+.035),(1.40,.012,.020),M["woodt"],.004,1)]
# the seats of the Patrol, moved to where they belong here
IN=Matrix.Translation((0,.115,.100))@Matrix.Diagonal((1.05,1,1,1))
for o in I:
    o.data.transform(IN)
    if o.name.split('.')[0] in ('visor','rvm','rvmg','rvs'): o.data.transform(Matrix.Translation((0,.36,-.055)))
# ---- everything in its place, one mesh with the normals of the skins
for o in PARTS:
    for p in o.data.polygons: p.use_smooth=True
for o in PARTS:
    if o.name.split(".")[0].endswith("_w"): smooth(o,50);o.name.startswith("bowl") or o.data.flip_normals();o.data.attributes.new("keep","BOOLEAN","FACE").data.foreach_set("value",[True]*len(o.data.polygons))
A=PARTS+HALF
for o in BOTH+I: smooth(o,40)
ALL=A+[twin(o) for o in A]+BOTH+I
for o in ALL:
    q=np.array(o["l"]).reshape(-1,3) if o.get("l") is not None else np.array(finish(o));a=o.data.attributes.new("nn","FLOAT_VECTOR","CORNER");a.data.foreach_set("vector",q.astype("f").ravel())
    if "custom_normal" in o.data.attributes: o.data.attributes.remove(o.data.attributes["custom_normal"])
    for e in [a for a in o.data.attributes if a.name in ("sharp_face","sharp_edge")]: o.data.attributes.remove(e)
b=join(ALL,"body")
for p in b.data.polygons: p.use_smooth=True
outward(b)
# ---- wheels: road tyres, bright rims with five double spokes
def tyre(n=72):
    w=TW;p=[(RIM-.010,-.42*w),(RIM+.008,-.458*w),(RIM+.020,-.476*w),(RIM+.030,-.492*w),(RIM+.075,-.5*w),(R-.050,-.493*w),(R-.022,-.465*w),(R-.006,-.425*w),(R-.002,-.36*w)]
    for a,b in ((-.30,-.265),(-.115,-.080)): p+=[(R,a*w-.004),(R-.009,a*w),(R-.009,b*w),(R,b*w+.004)]
    t=lathe("t",p+[(R,0)]+[(r,-x) for r,x in p[::-1]],M["tyre"],n,"X",(0,0,0),30);V=[];F=[]
    at=lambda a,r,x:(x,r*math.sin(a),r*math.cos(a))
    for i in range(60):       # cuts across the shoulders
        a=i*2*math.pi/60
        for e in (1,-1):
            b=len(V);h=.022;V+=[at(a-h,R+.0010,e*.33*w),at(a+h,R+.0010,e*.33*w),at(a+h+.01,R-.0035,e*.425*w),at(a-h+.01,R-.0035,e*.425*w),at(a+h+.012,R-.019,e*.4675*w),at(a-h+.012,R-.019,e*.4675*w)];F+=[(b,b+1,b+2,b+3),(b+3,b+2,b+4,b+5)]
    g=new("lug",V,F,M["tread"]);return [t,g]
def rim(back=True):
    f=.5*TW-.070;ro=RIM-.034;L=[lathe("bar",[(RIM-.030,-.46*TW),(RIM,-.455*TW),(RIM-.004,-.40*TW),(ro,-.30*TW),(ro,f-.02),(RIM-.030,f+.01),(RIM-.012,.42*TW),(RIM+.007,.45*TW),(RIM+.007,.475*TW),(RIM-.008,.480*TW),(RIM-.016,.44*TW),(RIM-.030,.36*TW),(ro-.004,f+.012)],M["rim"],40,"X",(0,0,0),35)]
    g=[]
    for k in range(5):
        for a,h0,h1 in ((2*math.pi*(k+.5)/5,.30,.40),(2*math.pi*k/5,.035,.105)): g.append(Polygon([(r*math.cos(a+t),r*math.sin(a+t)) for r,q in ((.092 if h1>.2 else .120,np.linspace(-h0,h0,7)),(.196,np.linspace(h1,-h1,9))) for t in q]).buffer(-.008).buffer(.008,quad_segs=3))
    X=np.array([0,.055,.080,.100,.150,.190,ro]);D=np.array([.030,.030,.026,.020,.024,.022,.006]);K=Skin();RR=np.array([.050,.070,.082,.090,.097,.105,.115,.130,.147,.165,.185,ro]);k=60
    P=np.array([[(f+float(pchip(r,X,D)),r*math.sin(2*math.pi*j/k),r*math.cos(2*math.pi*j/k)) for j in range(k+1)] for r in RR]);Nn=grid_normals(P,lambda p:np.array([1.,0,0]))
    Nn[:,0]=Nn[:,-1]=(Nn[:,0]+Nn[:,-1])/2
    for i in range(len(RR)-1):
        for j in range(k):
            a,b,c,d=(K.v(P[q],Nn[q]) for q in ((i,j),(i+1,j),(i+1,j+1),(i,j+1)))
            for t in ((a,b,c),(a,c,d)):
                n=np.cross(K.V[t[1]]-K.V[t[0]],K.V[t[2]]-K.V[t[0]]);K.F.append(list(t if n[0]>0 else t[::-1]));K.T.append("disc");K.C.append(0)
    for q in g: K.cut(q,[1,2],"slot")
    V,N_,F=K.take("disc");o=new("dish",[tuple(p) for p in V],F,M["rim"]);o.data.normals_split_custom_set_from_vertices([tuple(n) for n in N_]);E={(a,b) for q in F for a,b in zip(q,q[1:]+q[:1])};Q=[];W=[]
    for a,b in E:
        if (b,a) not in E: c=len(Q);Q+=[V[a],V[b],V[b]-(.014,0,0),V[a]-(.014,0,0)];W.append([c,c+3,c+2,c+1])
    w=new("dishw",[tuple(p) for p in Q],W,M["rim"]);weld(w,1e-5,True);smooth(w,40);o=[o,w]
    L+=o;L+=[cyl("hb",(f-.05,0,0),(f+.036,0,0),.050,M["rim"],24,.046),cyl("hb2",(f+.036,0,0),(f+.040,0,0),.036,M["hubs"],20)]
    for i in range(5): t=2*math.pi*(i+.5)/5;L.append(cyl("nu",(f+.015,.068*math.sin(t),.068*math.cos(t)),(f+.040,.068*math.sin(t),.068*math.cos(t)),.0105,M["rim"],6))
    if back: L.append(cyl("dr",(-.045,0,0),(f-.045,0,0),.150,M["hubs"],24))
    for q in L[-8 if back else -7:]: smooth(q,40)
    return L
one=join(tyre()+rim(),"wheel_fl");a=one.data.attributes.new("nn","FLOAT_VECTOR","CORNER");a.data.foreach_set("vector",np.array([tuple(c.vector) for c in one.data.corner_normals],"f").ravel());outward(one)
normals(b);print("body",ntri(b),bb(b));normals(one);print("wheel",ntri(one));V=[one]
for n,s,y in (("fr",-1,YF),("rl",1,YR),("rr",-1,YR)):
    o=one.copy();o.data=one.data.copy();bpy.context.scene.collection.objects.link(o);o.name=o.data.name="wheel_"+n
    if s<0: xf([o],Matrix.Rotation(math.pi,4,"Z"))
    o.location=(s*TR,y,R);V.append(o)
one.location=(TR,YF,R)
sheet(b,RES:=1024);st=CP.wheel(CP.patrol_wheel(M),Matrix.Translation(IN@W.translation-W.translation)@W,[(IN@Vector(c),p,y) for c,p,y in PAN])
if not os.environ.get("PEEK"): bake_wear(b,"cruiser",RES,.40,amount=.3,ao_dist=.35,fine=3);drawline("cruiser",RES)
al=[b,st]+V;sel(al);bpy.ops.export_scene.gltf(filepath=OUT+"/cruiser.glb",use_selection=True,export_format="GLB",export_yup=True,export_apply=True,export_animations=False,export_extras=True,export_materials="EXPORT",export_normals=True)
for o in al: print("PART",o.name,ntri(o),[round(x,3) for x in o.location],[round(x,2) for v in bb(o) for x in v])
