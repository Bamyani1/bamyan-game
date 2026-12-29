"""Nissan Patrol of the late nineties rebuilt for rough ground, modelled for this game from its proportions; no part of another model and nothing of a photo is in it.
Three skins (walls, bonnet, cabin) are cut like the one of the Utopia (skin.py). z is measured on the standard car; LIFT raises the body over its axles.
PEEK=1: no baking. Then: finish.mjs build/patrol.glb patrol.glb '{"tex":{"*":{"col":"patrol_col.png","arm":"patrol_arm.png"}},"skip":["glass","lampglass","rim","tread","tyre","reflector","headlight","hubs","steer","axle","spring","shock","rod"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from skin import *
import cockpit as CP
reset()
M=dict(paint=mat("paint",(.45,.40,.29),.2,.25),paintline=mat("paintline",(.45,.40,.29),.2,.25),black=mat("plastic",(.022,.022,.023),.62),steel=mat("barsteel",(.016,.016,.017),.5,.2),void=mat("void",(.006,.006,.006),.95),rubber=mat("rubber",(.012,.012,.012),.7),
 glass=mat("glass",(.012,.016,.017),.04,0,.52),lampglass=mat("lampglass",(.6,.63,.65),.04,0,.12),lamp=mat("headlight",(.82,.84,.86),.14),tail=mat("taillight",(.46,.014,.012),.18),ind=mat("indicator",(.80,.26,.03),.2),back=mat("reverse",(.75,.75,.75),.2),
 silver=mat("silver",(.62,.62,.62),.28,1),alu=mat("alu",(.42,.42,.43),.38,1),mirror=mat("mirror",(.8,.82,.85),.04,1),red=mat("hook_red",(.55,.02,.012),.4),winch=mat("winch",(.07,.07,.075),.4,.6),orange=mat("boards",(.78,.17,.015),.6),can=mat("can",(.085,.095,.055),.6),case=mat("case",(.36,.31,.22),.6),sack=mat("sack",(.05,.055,.045),.9),wood=mat("handle_wood",(.30,.17,.07),.6),
 inner=mat("interior",(.050,.048,.045),.8),inlay=mat("interior_light",(.20,.185,.16),.85),seat=mat("seat_cloth",(.085,.085,.09),.9),
 rim=mat("rim",(.60,.60,.60),.34,.95),hubs=mat("hubs",(.03,.03,.032),.5,.4),tread=mat("tread",(.018,.018,.018),.9),refl=mat("reflector",(.72,.73,.75),.16,1))
LIFT,R,TW,RIM,TR=.12,.445,.315,.228,.83
YF,YR,WZ=-1.485,1.485,R-LIFT
BELT,RAIL,ROOF=1.135,1.69,1.80
M["tyre"]=mat("tyre",(.017,.017,.017),.9,R)   # the second number tells the game the outer radius
sm=lambda t:(lambda c:c*c*(3-2*c))(min(1,max(0,t)))
# ---- plan of the car at one height, from the middle of the nose round the left side to the middle of the tail
def plan(W,yf,bow,rf,yr,br,rr,n):
    def end(y,b,r,s,k,c):
        cx=W-r;sl=math.atan(b*2.4/W*(cx/W)**1.4);x1=cx+r*math.sin(sl);y1=y+s*b*(x1/W)**2.4;cy=y1+s*r*math.cos(sl)
        return [(x,y+s*b*(x/W)**2.4) for x in np.linspace(0,x1,k)]+[(cx+r*math.sin(a),cy-s*r*math.cos(a)) for a in np.linspace(sl,math.pi/2,c)[1:]]
    A=end(yf,bow,rf,1,n[0],n[1]);B=end(yr,br,rr,-1,n[4],n[3]);return np.array(A+[(W,y) for y in np.linspace(A[-1][1],B[-1][1],n[2]+2)[1:-1]]+B[::-1])
HW=np.array([(.40,.836),(.47,.858),(.58,.874),(.72,.885),(.86,.888),(1.0,.880),(1.08,.870),(1.135,.860)]).T
narrow=lambda y:.045*np.clip((-.95-y)/1.25,0,1)**1.7+.022*np.clip((y-1.1)/1.2,0,1)**2
def shoulder(y): return pchip(np.clip(y,-2.32,-.6),np.array([-2.32,-2.2,-2.0,-1.6,-.9,-.6]),np.array([.945,.968,.990,1.030,1.090,1.110]))
def hood(x,y):
    """height of the bonnet: a raised middle with a soft edge"""
    q=np.clip(np.abs(x)/.84,0,1);return shoulder(y)+(.024+.018*np.clip((y+2.2)/1.2,0,1))*(1-q**2.4)+.014*np.clip((.56-np.abs(x))/.07,0,1)**1.5*np.clip((y+2.24)/.35,0,1)
def grid_normals(G,out):
    du=np.gradient(G,axis=0);dv=np.gradient(G,axis=1);N=np.cross(du,dv);l=np.linalg.norm(N,axis=2);N/=np.maximum(l,1e-12)[...,None]
    for i,j in zip(*np.where(l<1e-10)): N[i,j]=out(G[i,j])
    s=np.sign(sum((N[i,j]*out(G[i,j])).sum() for i in range(2,len(G)-2,5) for j in range(2,G.shape[1]-2,3)));return N*s
# walls: up from the sill, then rolled in towards the bonnet or the foot of the windows
NW=(14,9,52,8,12);ZS=np.r_[np.linspace(.40,1.0,17)]
def walls():
    P=[plan(float(pchip(z,HW[0],HW[1])),-2.30+.045*sm((z-.70)/.28)**1.5,.085,.17,2.29-.02*sm((z-.7)/.4),.03,.11,NW) for z in [*ZS,1.05,1.135]]
    P=np.array(P);P[...,0]-=narrow(P[...,1])*P[...,0]/.885;U=P.shape[1];rows=[]
    for k in range(U):
        x,y=P[-3,k];cab=sm((y+1.0)/.17);r=.045*(1-cab)+.020*cab;top=(1-cab)*float(hood(max(x-.045,0),max(y,-2.255+.045) if y<-1 else y))+cab*BELT
        a=P[-2,max(k-1,0)];b=P[-2,min(k+1,U-1)];t=b-a;t/=np.linalg.norm(t);n=np.array([-t[1],t[0]]) if (-t[1]*x+t[0]*(y))<0 else np.array([t[1],-t[0]])
        if k in(0,U-1): n=np.array([0,1.0 if k==0 else -1.0])
        zz=np.r_[np.linspace(.40,.92,15),np.linspace(.92,top-r,5)[1:]];C=[(np.interp(z,[*ZS,1.05,1.135],P[:,k,0]),np.interp(z,[*ZS,1.05,1.135],P[:,k,1]),z) for z in zz]
        e=np.array(C[-1])
        for q in np.radians([18,36,54,70,82]): C.append((e[0]+n[0]*r*(1-math.cos(q)),e[1]+n[1]*r*(1-math.cos(q)),e[2]+r*math.sin(q)))
        rows.append(C)
    return np.array(rows)
GW=walls();NNW=grid_normals(GW,lambda p:np.array([p[0],0 if abs(p[1])<1.9 else p[1]*1.5,.1]))
EDGE=GW[:,-1]
# bonnet: from the edge of the walls to a line in the middle
kb=max(i for i in range(len(EDGE)) if EDGE[i][1]<-.86 and i<len(EDGE)//2);E_=EDGE[:kb+1]
def bonnet():
    rows=[]
    for x,y,z in E_:
        sx,sy=0,min(max(y,-1.75),-.86);C=[]
        for q in np.r_[np.linspace(0,.12,4),np.linspace(.12,.52,9)[1:],np.linspace(.52,1,7)[1:]]:
            a,b=x+(sx-x)*q,y+(sy-y)*q;h=float(hood(a,b));C.append((a,b,z+(h-z)*sm(q/.10)))
        rows.append(C)
    return np.array(rows)
GB=bonnet();NB=grid_normals(GB,lambda p:np.array([0,0,1.]))
# cabin: rings from the foot of the windows to the rail, over the edge of the roof to its middle
NC=(16,6,30,6,14);bow_=.16
def cabin():
    R_=[]
    for t in np.r_[-.25,np.linspace(-.06,1,12)]: z=BELT+(RAIL-BELT)*t;t=max(t,0);p=plan(.842-.101*t-.026*t*t,-1.095+.450*t,bow_-.05*t,.085,2.246-.219*t-.03*t*t,.03,.09,NC);R_.append(np.c_[p,np.full(len(p),z)])
    e=R_[-1];s=np.c_[np.zeros(len(e)),np.clip(e[:,1],e[0,1]+.50,e[-1,1]-.50)];d=s-e[:,:2];d/=np.linalg.norm(d,axis=1)[:,None];r=.060
    for q in np.radians([15,32,50,68,84]): R_.append(np.c_[e[:,:2]+d*r*(1-math.cos(q)),e[:,2]+.055*math.sin(q)])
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
def arch(y,g=0,a=.51,b=.50,n=2.7,k=44,lo=-.12):
    """outline of an arch, g further out"""
    return [(y+s*(a+g)*abs(math.cos(t))**(2/n),.40+(b+g)*abs(math.sin(t))**(2/n)) for t in np.linspace(0,math.pi,k) for s in (1 if t<math.pi/2 else -1,)]
for y in (YF,YR): p=arch(y);S.cut(Polygon(p+[(p[-1][0],0),(p[0][0],0)]),SIDE,"gone",lambda c,n,f:f==WALL and c[0]>.6)
S.cut(unary_union([rect(-3,0,-2.0,.52),rect(2.0,0,3,.50)]),SIDE,'gone',lambda c,n,f:f==WALL)
# ---- windows
def pane(p,r): return rnd(p,r)
lean=lambda z:-.800+(z-1.15)*.720     # front edge of the side windows, along the windscreen post
band=pane([(lean(1.160),1.160),(lean(1.668),1.668),(1.080,1.668),(1.080,1.160)],.022);quarter=pane([(1.118,1.160),(1.118,1.668),(1.985,1.668),(2.105,1.160)],.035)
for w in (band,quarter): S.cut(w,SIDE,"rubber",cside)
def inset(a,b): return band.buffer(-.020).intersection(rect(a,1,b,2)).buffer(-.012).buffer(.012)
for w in (inset(-1,.118),inset(.216,.800),inset(.826,1.2),quarter.buffer(-.032)): S.cut(w,SIDE,"glass",cside,only=("rubber",))
wind=pane([(-.70,1.140),(.722,1.140),(.622,1.690),(-.62,1.690)],.045);cf=lambda c,n,f:f==CAB and n[1]<0 and c[1]<0 and not flat(n,0,1,.80)
S.cut(wind,FRONT,"rubber",cf);S.cut(wind.buffer(-.024),FRONT,"glass",cf,only=("rubber",))
cr=lambda c,n,f:f==CAB and flat(n,1) and c[1]>1.5
rw=pane([(.030,1.175),(.030,1.650),(.575,1.650),(.655,1.175)],.030);S.cut(rw,FRONT,"rubber",cr);S.cut(rw.buffer(-.018),FRONT,"glass",cr,only=("rubber",))
S.cut(Polygon([(-.1,-1.120)]+[(x,-1.120+.14*(x/.8)**2.2) for x in np.linspace(0,.69,12)]+[(.69,-.7),(-.1,-.7)]),TOP,"cowl",lambda c,n,f:f==HOOD)
S.cut(Polygon([(x,-1.045+.16*(x/.836)**2.4) for x in np.linspace(0,.80,14)]+[(.80,-.5),(0,-.5)]),TOP,'gone',lambda c,n,f:f==HOOD)   # nothing of the bonnet inside
# ---- lamps and grille
nose=lambda c,n,f:f==WALL and c[1]<-1.95 and flat(n,1,-1,.62);cheek=lambda c,n,f:f==WALL and c[1]<-1.95 and not flat(n,1,-1,.62)
S.cut(Polygon([(-.1,.730),(-.1,.915),(.425,.915),(.392,.730)]),FRONT,"grille",nose)
S.cut(Polygon([(.402,.738),(.440,.918),(.70,.918),(.70,.845),(.655,.738)]),FRONT,"lampglass",nose)
corner=(.740,.862,.918)
for ax,ok,far in ((FRONT,nose,2),(SIDE,cheek,-3)):
    f=(lambda a,b:Polygon([(.668,.738),(.714,.842),(.714,b),(far,b),(far,a),(.668,a)]) if a<.8 else Polygon([(.714,a),(.714,b),(far,b),(far,a)])) if ax==FRONT else (lambda a,b:Polygon([(-3,a),(-2.075+.05*(a-.738)/.18,a),(-2.075+.05*(b-.738)/.18,b),(-3,b)]))
    S.cut(f(.738,.842),ax,"cornerw",ok);S.cut(f(.848,.918),ax,"cornero",ok)
tl=lambda c,n,f:f==WALL and c[1]>1.9 and flat(n,1,1,.62);tc=lambda c,n,f:f==WALL and c[1]>1.9 and not flat(n,1,1,.62)
for a,b,t in ((.735,.800,"tback"),(.806,.905,"tind"),(.911,1.085,"tred")):
    S.cut(rect(.722,a,2,b),FRONT,t,tl);S.cut(rect(2.165,a,3,b),SIDE,t,tc)
# ---- panel lines
bt=BELT+.004
line(S,[(-.800,bt),(-.800,.475),(.170,.475),(.170,bt)],SIDE,wside);line(S,[(.170,.475),(.90,.475)],SIDE,wside);line(S,[(1.100,.86),(1.100,bt)],SIDE,wside)
line(S,[(1.100,bt),(1.100,1.690),(-.412,1.690)],SIDE,cside)
line(S,[(x,y) for x,y,z in E_[:-1]]+[(E_[-1][0],-1.0)] if False else [(x,y) for x,y,z in E_ if y<-1.02],TOP,lambda c,n,f:f!=CAB and n[2]>.3*np.linalg.norm(n) and c[1]<-.9)
rear=lambda c,n,f:f!=HOOD and c[1]>1.6 and n[1]>.25*np.linalg.norm(n)
line(S,[(0,.52),(0,1.72)],FRONT,rear);line(S,[(0,.52),(.700,.52),(.700,1.135),(.612,1.700),(0,1.700)],FRONT,rear)
# ---- pieces out of the skin
V,N_,F=S.take("paint");fromskin("skin",V,N_,F,M["paint"])
V,N_,F=S.take("paint","rubber",*(f"line{i}" for i in range(len(LINES))));mid_=lambda f:sum(V[i] for i in f)/3
F=[f[::-1] for f in F for c in (mid_(f),) if (c[2]>1.15 and c[1]>-1.1) or (c[1]>-.95 and c[2]>.52 and c[2]<1.2 and not (c[1]>.95 and c[2]<.98 and c[1]<2.05))];fromskin("lining",V-N_*.012,-N_,F,M["inlay"])
for t,m in (("glass","glass"),("rubber","rubber"),("cowl","black"),("lampglass","lampglass")): fromskin(t,*S.take(t),M[m])
seams(S,M["paintline"])
for t,d,m in (("grille",.075,"void"),("cornerw",.010,"back"),("cornero",.010,"ind"),("tback",.006,"back"),("tind",.006,"ind"),("tred",.006,"tail")): push(S,t,d,M[m],M["rubber"])
for t in ("cornerw","cornero"): V,N_,F=S.take(t);fromskin(t+"_g",V-N_*.001,N_,F,M["lampglass"])
V,N_,F=S.take("lampglass");L=V-N_*.045;fromskin("bowl",L,N_,F,M["refl"]);E=set();Q=[];W=[]
for f in F: E|={(a,b) for a,b in zip(f,f[1:]+f[:1])}
for a,b in E:
    if (b,a) not in E: k=len(Q);Q+=[V[a],V[b],L[b],L[a]];W.append([k,k+1,k+2,k+3])
PARTS.append(new("bowl_w",[tuple(p) for p in Q],W,M["black"]))
HALF=[];BOTH=[]
def add(*o): HALF.extend(o);return o[0]
def both(*o): BOTH.extend(o);return o[0]
def on(y,z):
    """how far out the skin is there"""
    G=GW if z<BELT else GC;k=np.unravel_index(np.argmin(np.hypot(G[...,1]-y,G[...,2]-z)+np.where(G[...,0]<.55,9,0)),G.shape[:2]);return G[k][0]
def side(y,z): return float(pchip(min(max(z,.40),1.135),HW[0],HW[1])-narrow(y)*1.0)
def nosey(x): return float(np.interp(x,GW[:30,8,0],GW[:30,8,1]))
# ---- black flares along the arches, houses behind them
SEC=[(.078,-.002),(.070,.020),(.056,.040),(.030,.066),(.004,.082),(-.012,.082),(-.018,.070),(-.018,.0),(-.012,-.05)]
def flare(y):
    R_=[];ref=arch(y,0,k=40)
    for i,(a,b) in enumerate(ref):
        t=math.pi*i/39;row=[]
        for g,o in SEC: q=arch(y,g,k=40)[i];x=side(q[0],q[1]);row.append((max(x,.852 if abs(q[0])<2.05 else 0)+o+.020*math.sin(t)**.5*(o>.03),q[0],q[1]))
        R_.append(row)
    return R_
for y in (YF,YR):
    r=flare(y);add(loft("flare",r,M["black"]));add(loft("flend",[[*r[0]],[(p[0],p[1],p[2]-.06) for p in r[0]]],M["black"]),loft("flend",[[*r[-1]],[(p[0],p[1],p[2]-.06) for p in r[-1]]],M["black"]))
    p=arch(y,-.004,k=26);p=[(p[0][0],.30)]+p+[(p[-1][0],.30)];add(loft("house",[[(x if x<.8 else side(a,b)-.003,a,b) for a,b in p] for x in (.46,.70,.84)],M["void"]))
    add(new("housew",[(.46,a,b) for a,b in p],[tuple(range(len(p)))],M["void"]))
    p=[(y+(a-y)*1.012,.40+(b-.40)*1.012) for a,b in p];add(loft("house",[[(x,a,b) for a,b in p] for x in (.455,.70,.84)],M["void"]),new("housew",[(.455,a,b) for a,b in p],[tuple(range(len(p)))],M["void"]))   # the same from behind
# ---- rub strips, handles, side lamps, mirrors
def strip(y0,y1): return loft("strip",[[(side(y,z)+o,y,z) for z,o in ((.700,-.004),(.697,.012),(.688,.018),(.640,.018),(.629,.012),(.626,-.004))] for y in np.linspace(y0,y1,6)],M["black"],True,True)
add(strip(-.880,-.806),strip(-.794,.164),strip(.176,.880))
def handle(y): x=side(y,1.0);return [box("hp",(x+.002,y,1.005),(.012,.135,.050),M["void"],.005,2),box("hb",(x+.017,y-.004,1.012),(.016,.125,.030),M["black"],.007,3)]
add(*handle(.055),*handle(.985));add(cyl("key",(side(.09,.94)-.002,.10,.955),(side(.09,.94)+.004,.10,.955),.011,M["silver"],12))
add(box("rep",(side(-.86,.80)+.006,-.862,.815),(.020,.062,.044),M["ind"],.005,2))
add(box("mir",(.995,-.625,1.215),(.225,.105,.165),M["black"],.032,4,(0,0,-.10)),box("mirg",(.998,-.569,1.215),(.185,.004,.128),M["mirror"],.001,1,(0,0,-.10)),box("mira",(.868,-.640,1.150),(.075,.075,.050),M["black"],.014,2),box("mirb",(.838,-.665,1.185),(.022,.135,.080),M["black"],.010,2))
# ---- front: slats, frame, two bars that run down to the middle
def bar_x(z,a,b,o,h,m,d=.012): return loft("slat",[[(x,nosey(x)+o+u,z+v) for u,v in ((-d,-h),(-d,h),(d,h*.6),(d,-h*.6))] for x in np.linspace(a,b,7)],m,True,True)
for k in range(6): add(bar_x(.755+k*.027,0,.398+.032*k/5,.014,.0062,M["winch"]))
add(bar_x(.919,0,.435,.0,.011,M["paint"],.02),bar_x(.729,0,.40,.0,.009,M["paint"],.02))
def post(a,b,w,o,m): return loft("post",[[(x+u,nosey(x)+o+v,z) for u,v in ((-w,.03),(-w*.8,-.012),(w*.8,-.012),(w,.03))] for x,z in (a,b)],m,True,True)
add(post((.394,.728),(.430,.922),.014,0,M["paint"]),post((.060,.735),(.165,.916),.008,-.004,M["silver"]),post((.663,.736),(.708,.846),.007,.001,M["rubber"]),post((.707,.846),(.707,.920),.007,.001,M["rubber"]))
for x,z in ((.545,.835),): add(lathe("refl",[(.070,-.006),(.066,.0),(.056,.022),(.036,.038),(.016,.044),(0,.046)],M["refl"],32,"Y",(x,nosey(x)+.018,z)),lathe("bezel",[(.076,.004),(.075,-.008),(.070,-.008),(.069,.004)],M["silver"],32,"Y",(x,nosey(x)+.018,z)),lathe("bulb",[(.013,.018),(.013,.0),(.010,-.005),(0,-.007)],M["lamp"],16,"Y",(x,nosey(x)+.034,z)))
# ---- bonnet scoop on his right, wipers, washer jets
def scoop():
    cx=-.27;R_=[]
    for t in np.linspace(0,1,9):
        y=-1.52+.42*t;h=.050*(1-t)**.75+.0015;w=.205+.02*t;R_.append([(cx+w*s,y,float(hood(cx+w*s,y))-.003+h*(1-abs(s)**5)) for s in (-1,-.96,-.85,-.5,0,.5,.85,.96,1)])
    a=R_[0];o=loft("scoop",R_,M["paint"]);m=loft("scoopm",[[(p[0]*.985+cx*.015,p[1]+.012,p[2]-.006) for p in a],[(p[0],p[1]+.012,float(hood(p[0],p[1]))-.004) for p in a]],M["void"]);L=[o,m]
    for k in range(5): x=cx-.13+k*.065;L.append(box("sb",(x,-1.512,float(hood(x,-1.52))+.020),(.010,.02,.044),M["paint"],.002,1))
    L.append(tube("sr",[(p[0],p[1],p[2]-.001) for p in a],.005,M["paint"],8));return L
both(*scoop())
def ws(x,z):
    """a point on the windscreen"""
    t=(z-BELT)/(RAIL-BELT);W=.836-.095*t-.026*t*t;return (x,-1.095+.450*t+(bow_-.05*t)*(abs(x)/W)**2.4,z)
def off(p,d): return (p[0],p[1]-d*.64,p[2]+d*.77)
for a,b in ((.62,-.02),(-.08,-.66)):
    p=off(ws(a,1.165),.012);q=off(ws(b,1.185),.016);h=(a-.10,-1.02+.13*(abs(a)/.8)**2,1.120);both(tube("arm",[h,off(ws((a+b)/2+.10,1.19),.030),off(ws((a+b)/2,1.182),.020)],.0065,M["black"],6),tube("blade",[p,off(ws((a+b)/2,1.176),.014),q],.0065,M["rubber"],6),cyl("wn",(h[0],h[1],1.10),(h[0],h[1],1.135),.014,M["black"],10))
# ---- snorkel up the right post
sn=[(-.905,-1.50,.985),(-.915,-1.36,1.020),(-.915,-1.20,1.085),(-.905,-1.06,1.165),(-.828,-.735,1.590),(-.815,-.665,1.690),(-.812,-.63,1.770)]
both(tube("snork",sn,.046,M["black"],20,res=7),box("snb",(-.878,-1.42,.985),(.050,.30,.105),M["black"],.020,3),box("snh",(-.812,-.655,1.850),(.125,.180,.140),M["black"],.040,4,(-.10,0,0)),cyl("sng",(-.812,-.740,1.853),(-.812,-.752,1.853),.054,M["void"],16),cyl("snc",(-.812,-.63,1.750),(-.812,-.63,1.785),.056,M["steel"],16))
for y,z,x in ((-.905,1.330,-.858),(-.775,1.505,-.825)): both(box("snk",(x+.012,y+.01,z),(.060,.035,.022),M["steel"],.004,1,(-.60,0,0)))
# ---- steel bumper with hoops, two round lamps and a winch
def bumper():
    K=[(0,-2.525,.472,.712),(.30,-2.520,.472,.712),(.52,-2.500,.478,.712),(.66,-2.450,.500,.712),(.80,-2.360,.535,.708),(.92,-2.235,.575,.700),(.985,-2.110,.605,.690),(.990,-2.020,.612,.685)];R_=[]
    for x,y,a,b in K: d=.0 if x<.95 else .02;R_.append([(max(x-.10,0) if x>.7 else x,min(y+.32,-1.985),b-.004),(x,y+.028,b),(x,y+.004,b-.014),(x,y,b-.03),(x,y+.002,b-.125),(x,y+.012,b-.138),(max(x-.01,0),y+.075,a),(max(x-.12,0) if x>.7 else x,min(y+.34,-1.985),a+.01)])
    return loft("bump",R_,M["steel"],True,True)
add(bumper())
for x in (.60,): add(box("fogp",(x,-2.476,.640),(.185,.045,.070),M["void"],.010,2,(0,0,.22)),box("fog",(x,-2.489,.640),(.150,.040,.044),M["ind"],.008,2,(0,0,.22)))
for x in (.10,.205,.31): add(box("hole",(x,-2.503,.516),(.075,.030,.040),M["void"],.014,3,(-.62,0,0)))
both(box("wp",(0,-2.528,.628),(.60,.018,.118),M["winch"],.006,2),box("wr",(0,-2.543,.628),(.300,.020,.075),M["silver"],.010,2),box("wrh",(0,-2.553,.628),(.185,.012,.030),M["void"],.010,3),tube("hk",[(0,-2.56,.628),(0,-2.585,.600),(.022,-2.590,.565),(.012,-2.590,.535),(-.018,-2.590,.535),(-.026,-2.590,.558)],.0095,M["red"],8,res=4))
add(box("rec",(.405,-2.535,.545),(.026,.085,.080),M["red"],.010,2),lathe("shk",[(.026,-.009),(.040,0),(.026,.009)],M["silver"],14,"X",(.405,-2.575,.530)))
add(tube("hoop",[(.330,-2.475,.690),(.330,-2.490,.800),(.330,-2.480,.985),(.318,-2.468,1.045),(.268,-2.462,1.082),(.200,-2.460,1.088),(0,-2.460,1.088)],.030,M["steel"],20,res=6))
add(tube("loop",[(.330,-2.478,1.000),(.45,-2.462,1.004),(.72,-2.395,1.000),(.815,-2.355,.990),(.862,-2.318,.945),(.872,-2.300,.850),(.872,-2.290,.690)],.0235,M["steel"],16,res=6))
add(box("foot",(.330,-2.478,.722),(.100,.110,.050),M["steel"],.012,2),box("foot",(.872,-2.292,.716),(.075,.085,.030),M["steel"],.010,2))
add(tube("stay",[(.330,-2.47,.965),(.33,-2.33,.80),(.33,-2.27,.70)],.016,M["steel"],8))
def spot(x,y,z,r): return [lathe("spb",[(0,.105),(r*.45,.100),(r*.86,.055),(r,.012),(r,-.010),(r*.94,-.016)],M["steel"],28,"Y",(x,y,z)),lathe("spr",[(r*.95,-.010),(r*.95,-.020),(r*.88,-.020),(r*.86,-.008)],M["silver"],28,"Y",(x,y,z)),lathe("spl",[(r*.90,-.012),(r*.6,-.022),(r*.3,-.027),(0,-.028)],M["lampglass"],36,"Y",(x,y,z)),lathe("spi",[(r*.90,-.008),(r*.86,.012),(r*.66,.044),(r*.36,.062),(r*.12,.068),(0,.069)],M["refl"],36,"Y",(x,y,z)),lathe("spc",[(.017,.050),(.017,.010),(.012,.002),(0,.0)],M["lamp"],16,"Y",(x,y,z)),*[box("spg",(x,y-.030,z+q),(2*math.sqrt(max(1e-4,(r*.93)**2-q*q)),.006,.004),M["steel"]) for q in (-.045,0,.045)],box("spf",(x,y+.03,z-r-.030),(.030,.040,.085),M["steel"],.006,1)]
add(*spot(.180,-2.500,.868,.108))
both(tube("whip",[(-.33,-2.44,.70),(-.33,-2.44,.80)],.012,M["steel"],8),tube("whip2",[(-.33,-2.44,.80),(-.332,-2.42,1.35),(-.336,-2.37,1.85)],.0035,M["rubber"],6))
add(loft("skid",[[(0,y,z),(.40,y,z),(.47,y+.02,z+.05)] for y,z in ((-2.42,.478),(-2.25,.415),(-1.98,.365),(-1.72,.365))],M["alu"]))
# ---- steps along the sills
add(loft("step",[[(.800,y,.395),(.985,y,.398),(1.000,y,.388),(1.000,y,.362),(.985,y,.350),(.800,y,.350)] for y in (-.880,.880)],M["alu"],True,True),box("stept",(.900,0,.4005),(.115,1.66,.006),M["rubber"],.002,1))
for y in (-.62,0,.62): add(box("stepb",(.70,y,.375),(.30,.05,.030),M["steel"],.005,1))
add(box("sill",(.79,0,.395),(.10,1.90,.05),M["void"]))
# ---- tail: bumper with a swing-out carrier, spare wheel, ladder, flaps
def rbumper():
    K=[(0,2.500,.485,.665),(.62,2.500,.485,.665),(.80,2.470,.510,.662),(.90,2.400,.545,.655),(.945,2.240,.575,.648),(.945,2.075,.580,.640)];R_=[]
    for x,y,a,b in K: R_.append([(max(x-.09,0) if x>.7 else x,max(y-.26,2.05),b),(x,y-.02,b),(x,y,b-.018),(x,y,a+.05),(max(x-.012,0),y-.045,a),(max(x-.10,0) if x>.7 else x,max(y-.28,2.05),a+.02)])
    return loft("rbump",R_,M["steel"],True,True)
add(rbumper(),box("rstep",(.55,2.42,.668),(.30,.13,.006),M["rubber"],.002,1),box("rlamp",(.80,2.476,.600),(.12,.02,.036),M["tail"],.006,2,(0,0,-.18)),box("rrec",(.27,2.505,.545),(.026,.075,.075),M["red"],.010,2),box("rin",(.45,2.255,.60),(.90,.16,.20),M["void"]))
add(box("flap",(.835,2.035,.335),(.265,.012,.36),M["rubber"],.004,1),box("ftop",(.835,2.03,.51),(.27,.03,.05),M["black"],.006,1))
SX,SZ=-.16,1.055;SY=2.36
both(tube("car1",[(-.66,2.46,.68),(-.66,2.44,.84),(-.58,2.42,.93),(SX,2.38,.98)],.026,M["steel"],10,res=5),tube("car2",[(-.66,2.46,.70),(-.40,2.47,.71),(.30,2.47,.71)],.024,M["steel"],10),tube("car3",[(SX,2.47,.71),(SX,2.40,.90),(SX,2.38,1.05)],.026,M["steel"],10),cyl("cplate",(SX,2.33,SZ),(SX,SY+.05,SZ),.095,M["steel"],20),box("latch",(.30,2.47,.735),(.07,.05,.06),M["silver"],.008,2),box("hitch",(0,2.50,.455),(.075,.12,.075),M["steel"],.006,1),cyl("ball",(0,2.545,.49),(0,2.545,.545),.024,M["silver"],12))
for x in (.40,.655): both(tube("lad",[(x,2.335,.735),(x,2.345,1.14),(x-.02*(x>.5),2.275,1.42),(x-.045*(x>.5),2.13,1.755),(x-.045*(x>.5),2.02,1.845),(x-.045*(x>.5),1.90,1.848)],.013,M["steel"],8,res=5))
for z,y in ((.80,2.338),(.98,2.343),(1.16,2.342),(1.34,2.302),(1.52,2.238),(1.69,2.165)): both(cyl("rung",(.395,y,z),(.645-.02*(z-.8),y,z),.010,M["steel"],8))
for x in (.02,): add(box("hinge",(.695,2.285,.70),(.05,.022,.045),M["black"],.005,1),box("hinge",(.695,2.275,1.06),(.05,.022,.045),M["black"],.005,1))
both(box("thandle",(.085,2.288,.955),(.035,.022,.13),M["black"],.008,2))
# ---- roof rack: rails, slats, feet, a row of lamps in front; boards, case, cans, bag, spade; awning along his right side
ry0,ry1,rx,zr=-.38,1.92,.665,1.895
for x in (rx,): add(tube("rail",[(x,ry0,zr),(x,ry1,zr)],.017,M["steel"],10),tube("rail2",[(0,ry0-.04,zr+.085),(x-.10,ry0-.04,zr+.085),(x-.02,ry0,zr+.085),(x,ry0+.08,zr+.085),(x,ry1-.08,zr+.085),(x-.02,ry1,zr+.085),(x-.10,ry1+.02,zr+.085),(0,ry1+.02,zr+.085)],.014,M["steel"],10,res=4))
for y in (ry0+.04,.30,.78,1.28,ry1-.05): add(cyl("rp",(rx,y,zr),(rx,y,zr+.085),.010,M["steel"],8))
for y in (-.16,.50,1.16,1.78): add(box("rf",(.700,y,1.785),(.035,.070,.085),M["steel"],.008,1),box("rf2",(.690,y,1.838),(.060,.050,.030),M["steel"],.006,1),cyl("rf3",(.680,y,1.84),(rx,y,zr),.012,M["steel"],8))
for i in range(12): add(box("sl",(rx/2,ry0+.03+(ry1-ry0-.06)*i/11,zr),(rx,.060,.014),M["steel"],.003,1))
both(box("led",(0,ry0-.075,zr+.045),(1.02,.055,.066),M["steel"],.010,2))
LED=[both(box("ledl",(-.455+i*.0827,ry0-.104,zr+.045),(.070,.008,.046),M["lamp"],.006,1)) for i in range(12)];moving(LED,1)   # they have a switch of their own
zt=zr+.010
def boards(x,y,l,w):
    L=[]
    for k in range(2):
        z=zt+.018+k*.030;L.append(box("bd",(x,y,z),(w,l,.022),M["orange"],.008,2))
        if k:
            for i in range(13):
                for j in (-1,0,1): L.append(box("bs",(x+j*w*.30,y-l*.42+l*.84*i/12,z+.016),(.050,.030,.014),M["orange"],.004,1))
    for s in (-1,1): L+=[box("bstr",(x,y+s*l*.27,zt+.045),(w+.02,.035,.075),M["sack"],.004,1)]
    return L
both(*boards(.44,.42,1.12,.32))
def case(x,y,w,d,h,m):
    L=[box("c",(x,y,zt+h*.40),(w,d,h*.80),m,.018,2),box("cl",(x,y,zt+h*.90),(w+.02,d+.02,h*.19),m,.016,2)]
    for i in (-1,0,1): L.append(box("cr",(x+i*w*.3,y,zt+h*.38),(.026,d+.016,h*.62),m,.005,1))
    for i in (-1,1): L+=[box("ct",(x+i*w*.22,y-d/2-.013,zt+h*.80),(.045,.014,.07),M["rubber"],.004,1),box("hd",(x+i*(w/2+.013),y,zt+h*.62),(.02,.13,.03),M["rubber"],.006,2)]
    return L
both(*case(-.17,.12,.62,.44,.235,M["case"]),*case(-.17,1.62,.62,.40,.200,M["alu"]))
def can(x,y):
    L=[box("cn",(x,y,zt+.180),(.350,.150,.345),M["can"],.032,3),cyl("cc",(x+.12,y,zt+.345),(x+.128,y,zt+.385),.027,M["rubber"],12)]
    for s in (1,-1): L+=[box("cx",(x,y+s*.074,zt+.175),(.30,.010,.030),M["can"],.004,1,(0,.75,0)),box("cx",(x,y+s*.074,zt+.175),(.30,.010,.030),M["can"],.004,1,(0,-.75,0))]
    for k in (-.04,0,.04): L.append(tube("ch",[(x-.11,y+k,zt+.345),(x-.10,y+k,zt+.385),(x+.05,y+k,zt+.385),(x+.06,y+k,zt+.345)],.0085,M["can"],6))
    return L
both(*can(-.05,.51),*can(-.05,.69),box("cband",(-.05,.60,zt+.21),(.366,.345,.030),M["sack"],.004,1))
bag=lathe("bag",[(0,-.40),(.10,-.395),(.135,-.36),(.140,-.12),(.132,-.10),(.140,-.08),(.142,.08),(.132,.10),(.140,.12),(.135,.36),(.10,.395),(0,.40)],M["sack"],18,"X",(-.10,1.12,zt+.138));both(bag,*[lathe("bags",[(.139,-.014),(.144,-.012),(.144,.012),(.139,.014)],M["rubber"],18,"X",(-.10+x,1.12,zt+.138)) for x in (-.10,.10)])
both(cyl("sph",(.60,.55,zt+.105),(.60,1.42,zt+.105),.014,M["wood"],10),box("spg",(.60,1.45,zt+.105),(.115,.026,.026),M["wood"],.008,2),box("spb_",(.60,.42,zt+.102),(.150,.27,.007),M["winch"],.003,1),cyl("spt",(.60,.62,zt+.105),(.60,.50,zt+.105),.019,M["winch"],10))
aw=[(-.780,-.02+i*.195,zr+.030+.003*math.sin(i*2.1)) for i in range(11)];both(tube("aw",aw,.068,M["sack"],18,res=2),box("aws",(-.780,.955,zr+.095),(.045,1.90,.012),M["rubber"],.003,1))
for y in (.25,.95,1.65): both(box("ab",(-.705,y,zr+.0),(.12,.045,.012),M["steel"],.003,1),lathe("as",[(.072,-.014),(.0735,0),(.072,.014)],M["rubber"],18,"Y",(-.780,y,zr+.030)))
# ---- frame under the floor
fl=[(0,.44),(.46,.44),(.80,.44)]
add(box("floor",(.42,0,.452),(.84,1.94,.02),M["void"]),box("floorr",(.23,1.62,.60),(.46,1.36,.02),M["void"]),box("floorf",(.23,-1.62,.56),(.46,1.36,.02),M["void"]),box("rail",(.40,-1.55,.445),(.075,1.70,.105),M["steel"],.006,1),box("rail",(.42,0,.375),(.075,1.70,.115),M["steel"],.006,1),box("rail",(.40,1.60,.480),(.075,1.45,.105),M["steel"],.006,1))
for y in (-2.05,-.62,.45,.95,2.10): add(box("cross",(.20,y,.42 if abs(y)<2 else .47),(.42,.07,.07),M["steel"],.006,1))
both(box("tank",(-.02,1.98,.42),(.62,.36,.17),M["steel"],.03,2),box("gear",(0,-.62,.40),(.26,.85,.20),M["winch"],.05,3),box("transfer",(-.12,-.05,.36),(.36,.32,.20),M["winch"],.05,3),box("gskid",(0,-.42,.285),(.66,.80,.010),M["alu"],.003,1),tube("exh",[(.22,-.9,.36),(.24,.1,.35),(.24,.7,.36),(.16,1.2,.52),(.30,1.9,.44),(.62,2.12,.42),(.70,2.28,.40)],.030,M["winch"],10,res=5),cyl("muf",(.24,.12,.35),(.24,.62,.355),.075,M["winch"],16))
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
b=join(ALL,"body");b.data.transform(Matrix.Translation((0,0,LIFT)))
for p in b.data.polygons: p.use_smooth=True
outward(b)
# ---- wheels: tyres with coarse blocks, silver steel rims with six slots, free-wheel hubs
def tyre(n=64):
    w=TW;p=[(RIM-.010,-.42*w),(RIM+.008,-.458*w),(RIM+.022,-.476*w),(RIM+.026,-.470*w),(RIM+.034,-.484*w),(RIM+.085,-.5*w),(R-.080,-.499*w),(R-.076,-.492*w),(R-.050,-.484*w),(R-.022,-.45*w),(R-.015,-.37*w),(R-.014,0)];t=lathe("t",p+[(r,-x) for r,x in p[-2::-1]],M["tyre"],n,"X",(0,0,0),40);V=[];F=[]
    at=lambda a,r,x:(x,r*math.sin(a),r*math.cos(a))
    def block(pts,r0,r1):
        b=len(V);k=len(pts);ca=sum(q[0] for q in pts)/k;cx=sum(q[1] for q in pts)/k
        for a,x in pts: V.append(at(a,r0,x))
        for a,x in pts: V.append(at(ca+(a-ca)*.88,r1,cx+(x-cx)*.90))
        F.append([b+k+i for i in range(k)]);F.extend([b+i,b+(i+1)%k,b+k+(i+1)%k,b+k+i] for i in range(k))
    K=34;s=2*math.pi/K
    for i in range(K):
        a=i*s
        for e in (1,-1):
            f=0 if e>0 else .5
            block([(a+(f+u)*s,e*v*w) for u,v in ((-.40,.03),(-.28,.225),(.16,.235),(.04,.03))],R-.016,R)
            block([(a+(f+u)*s,e*v*w) for u,v in ((.12,.05),(.24,.20),(.52,.21),(.40,.04))],R-.016,R)
            block([(a+(f+u)*s,e*v*w) for u,v in ((-.22,.265),(-.18,.475),(.26,.475),(.20,.265))],R-.022,R-.001);block([(a+(f+u)*s,e*v*w) for u,v in ((.32,.265),(.36,.455),(.70,.455),(.66,.265))],R-.022,R-.003)
            c=len(V)
            for u in (-.16,.24): V.extend([at(a+(f+u)*s,R-.012,e*.480*w),at(a+(f+u)*s,R-.036,e*.500*w),at(a+(f+u)*s,R-(.066 if i%2 else .052),e*.503*w)])
            F.extend([c+j,c+j+1,c+j+4,c+j+3] for j in (0,1))
    g=new("lug",V,F,M["tread"]);bm=bmesh.new();bm.from_mesh(g.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(g.data);bm.free();smooth(g,20);return [t,g]
def rim(back=True):
    f=.5*TW-.070;ro=RIM-.034;L=[lathe("bar",[(RIM-.030,-.46*TW),(RIM,-.455*TW),(RIM-.004,-.40*TW),(ro,-.30*TW),(ro,f-.02),(RIM-.030,f+.01),(RIM-.012,.42*TW),(RIM+.007,.45*TW),(RIM+.007,.475*TW),(RIM-.008,.480*TW),(RIM-.016,.44*TW),(RIM-.030,.36*TW),(ro-.004,f+.012)],M["rim"],40,"X",(0,0,0),35)]
    g=[]
    for k in range(6):
        a=2*math.pi*(k+.5)/6;h=.33;g.append(Polygon([(r*math.cos(a+t),r*math.sin(a+t)) for r,q in ((.112,np.linspace(-h*.92,h*.92,7)),(.165,np.linspace(h,-h,7))) for t in q]).buffer(-.013).buffer(.013,quad_segs=3))
    X=np.array([0,.055,.085,.100,.138,.175,ro]);D=np.array([.030,.030,.026,.010,.024,.018,.004]);K=Skin();RR=np.array([.050,.070,.082,.090,.097,.105,.115,.130,.147,.163,.178,ro]);k=42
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
    L+=o;L+=[cyl("hb",(f-.05,0,0),(f+.030,0,0),.056,M["hubs"],20),cyl("hb2",(f+.030,0,0),(f+.072,0,0),.047,M["hubs"],20,.043),cyl("hb3",(f+.072,0,0),(f+.080,0,0),.030,M["rim"],16),box("hb4",(f+.082,0,0),(.008,.050,.012),M["hubs"],.002,1)]
    for i in range(6): t=2*math.pi*i/6;L.append(cyl("nu",(f+.015,.078*math.sin(t),.078*math.cos(t)),(f+.040,.078*math.sin(t),.078*math.cos(t)),.0105,M["rim"],6))
    if back: L.append(cyl("dr",(-.045,0,0),(f-.045,0,0),.150,M["hubs"],24))
    for q in L[-10 if back else -9:]: smooth(q,40)
    return L
one=join(tyre()+rim(),"wheel_fl");a=one.data.attributes.new("nn","FLOAT_VECTOR","CORNER");a.data.foreach_set("vector",np.array([tuple(c.vector) for c in one.data.corner_normals],"f").ravel());outward(one)
sp=one.copy();sp.data=one.data.copy();bpy.context.scene.collection.objects.link(sp);xf([sp],Matrix.Translation((SX,SY+.05+TW/2,SZ+LIFT))@Matrix.Rotation(-math.pi/2,4,"Z")@Matrix.Rotation(math.pi,4,"Z"))
rot=Matrix.Rotation(math.pi/2,3,"Z");q=np.empty(len(sp.data.loops)*3,"f");at=sp.data.attributes["nn"];at.data.foreach_get("vector",q);q=q.reshape(-1,3)@np.array(rot).T;at.data.foreach_set("vector",q.astype("f").ravel())
b=join([b,sp],"body");normals(b);print("body",ntri(b),bb(b));normals(one);print("wheel",ntri(one));V=[one]
for n,s,y in (("fr",-1,YF),("rl",1,YR),("rr",-1,YR)):
    o=one.copy();o.data=one.data.copy();bpy.context.scene.collection.objects.link(o);o.name=o.data.name="wheel_"+n
    if s<0: xf([o],Matrix.Rotation(math.pi,4,"Z"))
    o.location=(s*TR,y,R);V.append(o)
one.location=(TR,YF,R)
# ---- axles, springs and arms that go along with the wheels (src/vehicles/links.ts); game space: out, up, forward. Wheel 4 and 5: from the left to the right wheel of the front and the rear axle
mt=dict(ax=mat("axle",(.028,.028,.030),.55,.5),spr=mat("spring",(.62,.045,.02),.45,.2),shk=mat("shock",(.70,.55,.05),.4,.2),rod=mat("rod",(.45,.45,.46),.35,.9));LK=[]
def link(name,l,use): o=join(l,"link_"+name);smooth(o,45);o["use"]=[float(v) for r in use for v in r];LK.append(o)
lx=lambda a,b,r,m,n=10,r2=None:cyl("x",a,b,r,m,n,r2)
HX=.70;D_=2*HX
def beam(diff,s):
    c=HX-diff;L=[lx((0,0,0),(D_,0,0),.043,mt["ax"],14),lx((-.05,0,0),(.05,0,0),.085,mt["ax"],16),lx((D_-.05,0,0),(D_+.05,0,0),.085,mt["ax"],16),lx((c-.17,0,0),(c,0,0),.045,mt["ax"],16,.125),lx((c,0,0),(c+.17,0,0),.125,mt["ax"],16,.045)]
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18,ring_count=10,radius=.145);o=bpy.context.object;o.data.transform(Matrix.Diagonal((.82,1,1,1)));o.data.transform(Matrix.Translation((c,0,0)));setm(o,mt["ax"]);L.append(o);return L
Zf,Zr=-YF,-YR
link("axlef",beam(-.22,1),[(HX,R,Zf,-HX,R,Zf,4,1,1,0)]);link("axler",beam(-.10,1),[(HX,R,Zr,-HX,R,Zr,5,1,1,0)])
def coil(r,w,n):
    N=int(n*14);return tube("coil",[(i/N,r*math.cos(i/N*n*2*math.pi),r*math.sin(i/N*n*2*math.pi)) for i in range(N+1)],w,mt["spr"],7)
CO=[(.53*s,.93,z,.54*s,R+.05,z,w,0,.88,2) for s,z,w in ((1,Zf,0),(-1,Zf,1),(1,Zr,2),(-1,Zr,3))]
SH=[(.50*s,1.02,z+d,.60*s,R-.04,z+d*1.25,w,0,.92,.52) for s,z,d,w in ((1,Zf,-.17,0),(-1,Zf,-.17,1),(1,Zr,.19,2),(-1,Zr,.19,3))]
link("coil",[coil(.066,.0105,7)],CO)
link("shock",[lx((0,0,0),(1,0,0),.036,mt["shk"],14)],SH);link("rod",[lx((0,0,0),(1,0,0),.013,mt["rod"],8)],[(*q[3:6],*q[:3],q[6],q[8],0,.40) for q in SH]+[(.60,R-.045,Zf-.16,-.60,R-.045,Zf-.16,4,1,1,1),(.40,.62,Zf+.13,-.56,R+.06,Zf+.11,1,0,.95,1),(.42,.68,Zr-.17,-.56,R+.06,Zr-.12,3,0,.95,1)])
link("arm",[lx((0,0,0),(1,0,0),.030,mt["ax"],10)],[(.44*s,.50,z,.50*s,R-.02,y,w,0,.86,1) for s,z,y,w in ((1,Zf-1.0,Zf,0),(-1,Zf-1.0,Zf,1),(1,Zr+.92,Zr,2),(-1,Zr+.92,Zr,3))]+[(-.13,.50,Zf-1.25,-.22,R+.01,Zf-.14,1,0,.66,1),(-.08,.50,.02,-.10,R+.01,Zr+.14,3,0,.57,1)])
sheet(b,RES:=1024);U=Matrix.Translation((0,0,LIFT));st=CP.wheel(CP.patrol_wheel(M),U@W,[(U@Vector(c),p,y) for c,p,y in PAN])
if not os.environ.get("PEEK"): bake_wear(b,"patrol",RES,.40,amount=.5,ao_dist=.35,fine=3);drawline("patrol",RES)
al=[b,st]+apart(b,{"lamps":(1,(0,0,0),(1,0,0),0,(0,0,0),3)})+V+LK;sel(al);bpy.ops.export_scene.gltf(filepath=OUT+"/patrol.glb",use_selection=True,export_format="GLB",export_yup=True,export_apply=True,export_animations=False,export_extras=True,export_materials="EXPORT",export_normals=True)
for o in al: print("PART",o.name,ntri(o),[round(x,3) for x in o.location],[round(x,2) for v in bb(o) for x in v])
