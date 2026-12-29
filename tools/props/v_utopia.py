"""Pagani Utopia, modelled for this game; no part of another model is in it. Length 4.65, width 2.04, height 1.18, wheelbase 2.794 m. Body, nose, lamps and tail follow measures worked out from photographs of the real car (two from the front, one from behind, about 5 mm).
The skin is one surface over rows of cross-sections (TAB); windows, lamps, vents, seams and wheel arches are drawn on it as flat outlines and cut out of it.
Needs bpy, shapely, mapbox_earcut. PEEK=1: no baking.
Then: finish.mjs build/utopia.glb utopia.glb '{"tex":{"*":{"col":"utopia_col.png","arm":"utopia_arm.png"}},"skip":["glass","lampglass","rim","tyre","disc","alloy","steer","reflector"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from skin import *
import cockpit as CP
from mathutils import Euler
reset()
M=dict(paint=mat("paint",(.62,.05,.02),.16,.25),paintline=mat("paintline",(.62,.05,.02),.16,.25),carbon=mat("carbon",(.014,.014,.016),.22,.3),black=mat("black",(.012,.012,.013),.4),void=mat("void",(.006,.006,.006),.95),mesh=mat("mesh",(.045,.045,.048),.4,.6),
 glass=mat("glass",(.02,.025,.028),.04,0,.42),lampglass=mat("lampglass",(.55,.58,.6),.04,0,.1),lamp=mat("headlight",(.85,.87,.9),.12),tail=mat("taillight",(.5,.02,.01),.18),ind=mat("indicator",(.30,.17,.08),.2),
 refl=mat("reflector",(.72,.73,.75),.16,1),refr=mat("tag",(.45,.01,.012),.2),cowl=mat("cowl",(.06,.062,.068),.38,.2),silver=mat("silver",(.74,.74,.75),.2,1),mirror=mat("mirror",(.8,.82,.85),.04,1),engine=mat("enginecover",(.55,.55,.56),.28,.9),gold=mat("gold",(.75,.52,.24),.3,1),pipe=mat("pipe",(.18,.22,.36),.25,1),caliper=mat("caliper",(.45,.012,.015),.3),
 rim=mat("rim",(.016,.016,.018),.24,.5),alloy=mat("alloy",(.78,.78,.79),.22,1),tyre=mat("tyre",(.017,.017,.017),.9,.36),grille=mat("grille",(.03,.03,.03),.55),disc=mat("disc",(.12,.12,.125),.45,.6),inner=mat("interior",(.022,.021,.021),.8),leather=mat("seat_leather",(.21,.013,.017),.45),strap=mat("strap",(.075,.028,.018),.6))
LIFT=.012
# ---- the skin: rows along the car (y, front to back). half width | crest of the wing: out, high | valley beside it: out, high | middle of bonnet and deck
TAB=np.array([
(-2.36,.850,.700,.445,.560,.374,.378),(-2.20,.915,.730,.605,.562,.482,.497),(-2.00,.960,.760,.728,.565,.590,.612),(-1.80,.985,.780,.785,.568,.664,.692),(-1.60,.995,.790,.822,.572,.712,.742),(-1.40,.997,.798,.838,.592,.748,.772),
(-1.20,.995,.805,.822,.650,.775,.785),(-1.00,.965,.805,.775,.705,.785,.800),(-.80,.938,.800,.752,.722,.785,.800),(-.50,.923,.800,.755,.722,.788,.800),(0,.925,.800,.772,.705,.803,.803),(.40,.955,.800,.805,.655,.826,.830),
(.80,.990,.800,.862,.590,.828,.835),(1.10,1.010,.797,.908,.572,.812,.815),(1.40,1.020,.790,.936,.568,.797,.798),(1.65,1.018,.780,.934,.568,.787,.788),(1.90,.995,.765,.905,.570,.780,.782),(2.17,.935,.745,.862,.570,.775,.780)]).T
# the cabin and the back that grows out of it: y, half width squared at its foot, top, roundness
CAN=np.array([(-1.50,0,.758,2.1),(-1.45,.054,.798,2.1),(-1.377,.146,.838,2.1),(-1.26,.272,.876,2.15),(-1.11,.387,.928,2.2),(-1.0,.444,.968,2.25),(-.85,.485,1.030,2.3),(-.70,.499,1.084,2.35),(-.50,.497,1.128,2.4),(-.32,.490,1.153,2.4),(-.146,.467,1.165,2.4),(.06,.437,1.152,2.35),(.21,.408,1.126,2.3),(.44,.331,1.066,2.1),(.63,.255,1.018,1.85),(.82,.185,.978,1.65),(1.0,.130,.943,1.5),(1.2,.085,.910,1.4),(1.57,.036,.868,1.3),(1.88,.020,.850,1.3),(2.17,.0145,.842,1.3)]).T
def bow(y,x):
    """nose and tail run back towards the sides"""
    f=np.clip((-1.45-y)/.91,0,1);f=f*f*(3-2*f);g=np.clip((y-1.3)/.87,0,1);g=g*g*(3-2*g);return y+.195*np.abs(x/.8)**1.5*f-.125*np.abs(x/.93)**2.4*g
def section(y):
    W,cx,cz,vx,vz,ms=(pchip(y,TAB[0],TAB[k]) for k in range(1,7));b2,T,n=(pchip(min(max(y,-1.5),2.17),CAN[0],CAN[k]) for k in (1,2,3));B=math.sqrt(max(b2,0));zb=.118+.13*max(0,(y-1.78)/.39)**1.3+.012*max(0,(-1.9-y)/.4)
    kz=max(0,min(1,(cz-.60)/.14));kz=kz*kz*(3-2*kz);zb-=.03*max(0,min(1,(-1.75-y)/.15));B=min(B,vx-.012);hood=lambda x:ms+(vz-ms)*(x/vx)**2
    if y>.35: k=min(1,(y-.35)/.5);hood=lambda x,h=hood:h(x)
    P=[(W-.045,zb),(W-.018,zb+.05),(W-.004,zb+.14),(W,.43),(W-.012,(.43+(cz-.43)*.4)*(1-kz)+(cz-.20)*kz),(W-.05+.022*max(0,min(1,(.6-cz)/.14)),cz-.075+.010*max(0,min(1,(.6-cz)/.14))),(W-.11,cz-.018),(cx,cz),((cx*.55+vx*.45),cz*.72+vz*.28),(cx*.2+vx*.8,cz*.2+vz*.8),(vx,vz)]
    P=[P[0]]+[p for a,p in zip(P,P[1:]) if math.dist(a,p)>1e-4];P=np.array(P)
    L=np.r_[0,np.cumsum(np.sqrt(np.linalg.norm(np.diff(P,axis=0),axis=1)))]   # centripetal spline through them
    m=np.zeros_like(P);d=np.diff(P,axis=0)/np.diff(L)[:,None];h=np.diff(L);m[1:-1]=(d[:-1]*h[1:,None]+d[1:]*h[:-1,None])/(h[:-1]+h[1:])[:,None];m[0],m[-1]=d[0],np.array([-.35,(hood(vx-.01)-vz)/.01*.35])
    u=np.linspace(0,L[-1],37);i=np.clip(np.searchsorted(L,u,side="right")-1,0,len(h)-1);t=((u-L[i])/h[i])[:,None];H=h[i][:,None];out=P[i]*(1+2*t)*(1-t)**2+H*m[i]*t*(1-t)**2+P[i+1]*t*t*(3-2*t)+H*m[i+1]*t*t*(t-1)
    k=np.array([.17,.36,.55,.75,.875,.92,.94,.957,.979,1]);hx=vx+(B-vx)*k;A=[(x,hood(x)) for x in hx]
    zf=hood(B);T=T if B>0 else zf;q=np.linspace(0,math.pi/2,21)[1:]
    for a in q:
        c,s=math.cos(a),math.sin(a);A.append((B*max(c,0)**(2/n),zf+max(T-zf,0)*max(s,0)**(2/n)))
    Q=np.vstack([out,A]);x,z=Q[:,0],Q[:,1]
    r=np.clip((-2.12-y)/.24,0,1);w=.004+.034*r;z=z+.024*r**.8*(1-np.clip((x/w-.55)/.75,0,1)**2*(3-2*np.clip((x/w-.55)/.75,0,1)))      # the ridge on the nose, which grows into the strut
    e=np.exp(-(((x-.40)/.13)**2+((y-.70)/.17)**2))*np.clip((y-.44)/.035,0,1)*np.clip((z-.86)/.05,0,1);z=z+.045*e          # two scoops behind the roof
    s=np.clip((z-.13)/.1,0,1)*np.clip((.34-z)/.08,0,1)*np.exp(-((y-.05)/.52)**4);x=x-.030*s                         # the hollow above the sill
    return np.stack([x,bow(y,x),z],1)
YS=np.unique(np.round(np.r_[np.linspace(-2.36,-1.52,25),np.linspace(-1.50,-1.36,8),np.linspace(-1.34,-.6,19),np.linspace(-.55,.40,18),np.linspace(.44,.48,3),np.linspace(.52,2.17,36)],4))
G=np.stack([section(y) for y in YS]);ny,nx=G.shape[:2]
# the edge of the nose, measured from photos: the corner opening from its foot round to the lip of the bonnet
yf=lambda x:-2.36+.195*(np.abs(x)/.8)**1.5+.035*np.clip((np.abs(x)-.65)/.18,0,1)**2
OPEN=np.array(spl([(.635,.127),(.675,.124),(.725,.130),(.768,.146),(.803,.178),(.823,.222),(.833,.28),(.831,.335),(.818,.385),(.793,.420),(.755,.436),(.70,.442),(.64,.444),(.59,.439),(.564,.427),(.553,.404),(.564,.374)],8,False))
def edge(g):
    L=lambda q:np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];a,b=L(g[:37,[0,2]]),L(OPEN);i,j=np.argmin(abs(g[:30,2]-.28)+(g[:30,0]<.8)),np.argmin(abs(OPEN[:,1]-.28)+(OPEN[:,0]<.8));k,l=np.argmax(g[:37,2]),np.argmin(abs(OPEN[:,0]-.70)+(OPEN[:,1]<.4))
    t=np.interp(a,[0,a[i],a[k],a[-1]],[0,b[j],b[l],b[-1]]);x,z=(np.interp(t,b,OPEN[:,m]) for m in (0,1));e=g.copy();e[:37]=np.stack([x,yf(x),z],1);return e
D=edge(G[0])-G[0]
for i,y in enumerate(YS):
    if y<-1.9: t=(-1.9-y)/.46;G[i]+=D*(t*t*(3-2*t))[...,None] if 0 else D*t**1.6;CAB=37+10-1    # from this column on it is cabin
du=np.gradient(G,axis=0);dv=np.gradient(G,axis=1);N=np.cross(du,dv);bad=np.linalg.norm(N,axis=2)<1e-12;N[bad]=(0,0,1);N/=np.linalg.norm(N,axis=2)[...,None]
if N[ny//2,20][0]<0: N=-N
def roll(k,out,r,to,n):
    """the edge of the skin rolls over"""
    T=G[k]-G[k+(1 if k==0 else -1)];L=np.linalg.norm(T,axis=1);T=T/np.maximum(L,1e-9)[:,None];nn=N[k].copy();nn-=T*(nn*T).sum(1)[:,None];nn/=np.maximum(np.linalg.norm(nn,axis=1),1e-9)[:,None];g=(np.clip((G[k][:,2]-.15)/.05,0,1)[:,None] if k else 1)*r;A=[];B=[]
    for t in np.linspace(0,to,n)[1:]: a=math.radians(t);A.append(G[k]-nn*g+g*(nn*math.cos(a)+T*math.sin(a)));B.append(nn*math.cos(a)+T*math.sin(a))
    return A,B
fa,fb_=roll(0,0,np.r_[np.full(35,.011),np.full(nx-35,.007)][:,None],180,8);ra,rb=roll(ny-1,0,.030,90,6);F_NOSE=G[0].copy();G=np.stack([*fa[::-1],*G,*ra]);N=np.stack([*fb_[::-1],*N,*rb]);ny=len(G);FIRST=len(fa)
S=Skin()
for i in range(ny-1):
    for j in range(nx-1):
        q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)];ids=[S.v(G[a],N[a]) for a in q];mid=G[i:i+2,j:j+2].reshape(-1,3).mean(0)
        for f in ((0,1,2),(0,2,3)) if (i+j)%2 else ((0,1,3),(1,2,3)):
            g=[ids[k] for k in f]
            if len(set(g))==3:
                P=[S.V[k] for k in g]
                if np.dot(np.cross(P[1]-P[0],P[2]-P[0]),N[i,j]+N[i+1,j+1])<0: g=g[::-1]
                S.F.append(g);S.T.append("paint");S.C.append(j>=CAB)
SIDE,TOP,FRONT=[1,2],[0,1],[0,2]
def sv(*p): return [((x-816.5)*.003047,(718-y)*.003047*1.01) for x,y in p]       # outlines are written in the measure of a side view and of a view from above
def tv(*p,k=.00372): return [((447-y)*k,(t-756.5)*.003783-.104) for t,y in p]
side=lambda c,n,f:n[0]>.3*np.linalg.norm(n) and not f;cab=lambda c,n,f:f;up=lambda c,n,f:n[2]>0 and not f
YF,YR,RF,RR,WX=-1.397,1.397,.352,.367,.852;ZF,ZR=RF-LIFT,RR-LIFT
def arch(y,z,R): return Point(y,z).buffer(R,quad_segs=20).union(rect(y-R*.985,-.2,y+R*.985,z))
AF,AR=arch(YF,ZF+.02,.408),arch(YR,ZR+.02,.424)
for a in (AF,AR): S.cut(a,SIDE,"gone",lambda c,n,f:c[0]>.80 and not f and (c[0]>.86 or c[2]<.70))
# windows
wind=Polygon([(-.05,-.698)]+[(x,-.698-.02*(x/.6)**3-.13*max(0,(x-.5)/.18)**2) for x in np.linspace(0,.72,24)]+[(.72,-1.6),(-.05,-1.6)])
foot=Polygon([(-.05,-1.0),*[(math.sqrt(max(pchip(y,CAN[0],CAN[1]),0)),y) for y in np.linspace(-1.5,-.6,40)][::1],(-.05,-.6)]).buffer(0)
w=wind.intersection(foot.union(rect(-.05,-1.5,.02,-.6)));S.cut(w.buffer(-.006),TOP,"rubber",cab);S.cut(w.buffer(-.034).union(w.buffer(-.034).intersection(rect(-.05,-2,.1,0))),TOP,"glass",cab)
sw=Polygon(spl(sv((583,461),(604,437),(642,406),(692,383),(752,372),(805,373),(852,384),(880,398),(889,413),(885,426),(866,436),(760,448),(660,458)),6)).buffer(0)
S.cut(sw,SIDE,"rubber",lambda c,n,f:f and c[0]>.3);S.cut(sw.buffer(-.012).intersection(rect(-2,0,.075,2)),SIDE,"glass",lambda c,n,f:f and c[0]>.3)
for p in (rnd([(.255,-.52),(.475,-.50),(.415,.085),(.215,.115)],.045),rnd([(-.4,.262),(.235,.262),(.20,.425),(-.4,.425)],.04),rnd([(-.4,.66),(.185,.655),(.175,.93),(.095,1.12),(-.4,1.12)],.03)):
    S.cut(p,TOP,"rubber",cab);S.cut(p.buffer(-.014),TOP,"glass",cab)
# lamps, vents, seams
heart=Polygon(spl([(.622,-2.09),(.638,-2.108),(.68,-2.108),(.735,-2.092),(.785,-2.062),(.82,-2.02),(.843,-1.97),(.859,-1.915),(.861,-1.88),(.853,-1.855),(.835,-1.846),(.815,-1.858),(.785,-1.892),(.750,-1.914),(.72,-1.913),(.702,-1.895),(.692,-1.845),(.685,-1.812),(.672,-1.798),(.655,-1.812),(.636,-1.86),(.62,-1.935),(.614,-2.0),(.616,-2.05)],4)).buffer(0)
S.cut(heart,TOP,"lampglass",up);S.cut(heart.buffer(.004),TOP,"rubber",up,only=("paint",));line(S,Polygon(spl([(.605,-2.09),(.622,-2.124),(.67,-2.130),(.745,-2.10),(.80,-2.062),(.845,-1.988),(.875,-1.915),(.889,-1.855),(.886,-1.813),(.868,-1.797),(.83,-1.80),(.78,-1.80),(.72,-1.752),(.68,-1.722),(.655,-1.722),(.638,-1.752),(.618,-1.825),(.603,-1.92),(.600,-2.01)],5)).buffer(0).buffer(.05).buffer(-.10).buffer(.05).exterior.segmentize(.012).coords,TOP,up)
fv=rnd(tv((430,206),(503,205),(501,232),(441,250)),.02);S.cut(fv,TOP,"vent",up)
hole=Polygon(spl(sv((506,533),(530,528),(588,530),(603,538),(604,560),(591,582),(568,590),(542,587),(515,576),(505,556)),6));S.cut(hole,SIDE,"well",side);S.cut(rect(-1.2,.3,-.745,.8),SIDE,"wellg",only=("well",));S.cut(rect(-1.2,.3,-.80,.8),SIDE,"wellv",only=("wellg",));S.cut(Polygon(spl([(.30,.306),(.44,.303),(.56,.25),(.64,.185),(.72,.10),(.73,.05),(.43,.05),(.425,.15),(.385,.235)],5)).buffer(0),SIDE,"duct",side)
for p in (sv((450,521),(470,497),(498,474),(530,471),(560,469)),sv((484,625),(600,616),(750,606),(838,597),(857,582),(870,540),(877,492),(869,455),(866,437)),sv((860,574),(1000,563),(1152,551)),sv((1392,530),(1440,517),(1520,495)),[(-2.3,.278),(-2.0,.279),(-1.7,.281)]):
    line(S,spl(p,6,False),SIDE,side)
V,N_,F=S.take("paint");fromskin("skin",V,N_,F,M["paint"])
V,N_,F=S.take("paint","rubber",*(f"line{i}" for i in range(len(LINES))));mid_=lambda f:sum(V[i] for i in f)/3
F=[f[::-1] for f in F for c in (mid_(f),) if (-1.0<c[1]<.60) or (-1.55<c[1]<-.9 and c[2]>.72 and c[0]<.72)];fromskin("lining",V-N_*.006,-N_,F,M["inner"])   # what he sees from inside
for t,m in (("glass","glass"),("rubber","black"),("lampglass","lampglass")): fromskin(t,*S.take(t),M[m])
seams(S,M["paintline"])
def towards(o,c):
    """all its faces look at the point c, and stay so"""
    if sum((Vector(c)-p.center).dot(p.normal)*p.area for p in o.data.polygons)<0: o.data.flip_normals()
    o.data.attributes.new("keep","BOOLEAN","FACE").data.foreach_set("value",[True]*len(o.data.polygons));return o
def well(deep,wall,**kinds):
    """A hollow in the skin: deep(y) says how far down its floor lies; what each part of it is made of."""
    V,N,F=S.take(*kinds);d=lambda V:np.array([deep(y) for y in V[:,1]])[:,None];L=V-N*d(V);C=V.mean(0)
    for t,m in kinds.items(): v,n,f=S.take(t);fromskin("vent",v-n*d(v),n,f,M[m])
    E={(a,b) for f in F for a,b in zip(f,f[1:]+f[:1])};Q=[];W=[]
    for a,b in E:
        if (b,a) in E or np.linalg.norm(V[a]-L[a])+np.linalg.norm(V[b]-L[b])<1e-5: continue
        k=len(Q);n=np.cross(V[b]-V[a],L[a]-V[a]+L[b]-V[b]);Q+=[V[a],V[b],L[b],L[a]];W.append([k,k+1,k+2,k+3] if n@(C-V[a])>0 else [k+3,k+2,k+1,k])
    o=new("well",[tuple(p) for p in Q],W,M[wall]);weld(o,1e-5);smooth(o,50);PARTS.append(o)
well(lambda y:.05,"void",vent="void")
well(lambda y:.11*np.clip((-.662-y)/.28,0,1)**.8,"paint",well="paint",wellg="grille",wellv="void")
well(lambda y:.09,"paint",duct="void")
V,N_,F=S.take("lampglass");L=V+np.array([0,.062,-.098]);fromskin("bowl",L,N_,F,M["carbon"])
E=set()
for f in F: E|={(a,b) for a,b in zip(f,f[1:]+f[:1])}
Q=[];W=[]
for a,b in E:
    if (b,a) not in E: k=len(Q);Q+=[V[a],V[b],L[b],L[a]];W.append([k,k+1,k+2,k+3])
o=new("bowl",[tuple(p) for p in Q],W,M["carbon"]);weld(o,1e-5);smooth(o,50);PARTS.append(towards(o,(.73,-1.95,.62)))
HALF=[];BOTH=[]   # built on the left and mirrored; built whole
def lens(name,c,rx,ry,rz,m,n=14,u=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=u,radius=1);o=bpy.context.object;o.name=name;o.data.transform(Matrix.Diagonal((rx,ry,rz,1)));o.data.transform(Matrix.Translation(c));setm(o,m);smooth(o,60);return o
def lens_(name,c,q,m,rot):
    o=lens(name,(0,0,0),*q,m,16,8);o.data.transform(Matrix.Translation(c)@Euler(rot).to_matrix().to_4x4());return o
def on(x_,y_):
    a=(np.abs(G[...,1]-x_)+np.abs(G[...,2]-y_)+np.where(N[...,0]>.4,0,9));k=np.unravel_index(np.argmin(a),a.shape);return G[k][0]
def ground_(x,y):
    """height of the skin there"""
    k=np.argmin((G[...,0]-x)**2+(G[...,1]-y)**2+np.where(N[...,2]>.15,0,9));return G.reshape(-1,3)[k][2]
def add(*o): HALF.extend(o);return o[0]
def lathe_at(name,prof,m,n,c,a):
    """turned about the direction a, with its foot at c"""
    o=lathe(name,prof,m,n);o.data.transform(Matrix.Translation(c)@a.to_track_quat("Z","Y").to_matrix().to_4x4());return o
# ---- headlamps: two round lamps in each bowl
for x,y,z in ((.655,-1.962,.588),(.785,-1.925,.594)):
    a=Vector((0,-1,.12)).normalized();c=Vector((x,y,z));add(cyl("proj",c-a*.075,c,.040,M["black"],24),lathe_at("ring",[(.039,-.01),(.0425,-.004),(.0425,.006),(.040,.008),(.0385,.002)],M["silver"],30,c,a),lathe_at("lens",[(.0385,.001),(.036,.007),(.028,.007),(.026,.001)],M["lamp"],30,c,a),lathe_at("eye",[(0,-.012),(.012,-.010),(.0265,.002)],M["refl"],24,c,a),box("bar",c+a*.005,(.050,.004,.005),M["silver"],.001,1))
# ---- the nose: a lip along its edge, the blade with the fog lamps, legs, wing, corner grilles
P=lambda *q:[tuple(map(float,k)) for k in q]
ed=[G[0][j] for j in range(37)];far=lambda p,q,d:(.69+(p[0]-.69)*q,p[1]+d,.28+(p[2]-.28)*q);add(loft("throat",[P(*ed),P(*[far(p,1.02,.05) for p in ed])],M["paint"]),loft("throat2",[P(*[far(p,1.02,.05) for p in ed]),P(*[far(p,1.02,.20) for p in ed])],M["void"]))
# the blade under the lip of the bonnet runs on through the corner to the small lamp
def sweep(name,xs,prof,m,caps=False,closed=False): return loft(name,[[(float(x),float(yf(x)+a),float(z(x) if callable(z) else z)) for a,z in prof] for x in xs],m,closed,caps)
zt=lambda x:.3765-.016*np.clip((x-.56)/.1,0,1)**2;zu=lambda x:zt(x)-.034+.008*np.clip((x-.5)/.15,0,1)
add(sweep("blade",np.linspace(.0,.655,26),[(.11,zt),(.004,zt),(-.003,lambda x:zt(x)-.003),(-.004,lambda x:zt(x)-.008),(.006,lambda x:zu(x)+.004),(.011,zu),(.11,lambda x:zu(x)+.004)],M["paint"],True))
c=Vector((.688,float(yf(.683))-.012,.355));a=Vector((0,-1,0));add(cyl("fog",c-a*.075,c,.022,M["silver"],24,.036),lathe_at("fogr",[(.036,-.006),(.038,.004),(.034,.008),(.030,.002)],M["silver"],28,c,a),lathe_at("fogl",[(0,-.012),(.016,-.009),(.0315,.003)],M["refl"],24,c,a),lathe_at("fogb",[(0,.004),(.006,.002),(.009,-.008)],M["lamp"],12,c,a),lens_("spike",(.735,c.y+.055,.355),(.085,.012,.008),M["silver"],(0,0,.75)))
# the strut in the middle parts into two legs
LEG=[(.4015,0,.020,.004,.12),(.398,0,.027,-.005,.13),(.390,0,.034,-.010,.14),(.378,0,.039,-.011,.16),(.345,.0,.040,-.007,.15),(.327,.0,.041,-.003,.15),(.308,.018,.043,.008,.15),(.285,.029,.047,.020,.16),(.24,.041,.056,.042,.18),(.20,.048,.063,.058,.19),(.15,.056,.071,.075,.21)]
add(loft("leg",[P((i,yf(0)+d+(.012 if i>.01 else 0),z),(i*.55+o*.45,yf(0)+d,z),(o*.93+i*.07,yf(0)+d+.002,z),(o,yf(0)+d+.012,z),(o+.012,yf(0)+b,z),(i+.004,yf(0)+b,z)) for z,i,o,d,b in LEG],M["paint"],True,True))
# the lower lip, up to the foot of the corner opening
lx,lz=np.array(spl([(0,.163),(.15,.165),(.30,.171),(.44,.177),(.533,.185),(.567,.179),(.586,.152),(.604,.138),(.622,.1315),(.636,.1285)],5,False)).T;R=[]
for x,z in zip(lx,lz):
    y=float(yf(x))+.008*np.clip((x-.625)/.03,0,1);b=float(np.interp(x,[0,.45,.55,.60,.636],[.120,.120,.107,.110,.1225]));R.append(P((x,y+.24,min(z,.17)-.004),(x,y+.03,z-.002),(x,y+.008,z),(x,y+.001,z-.004),(x,y-.001,z-.012),(x,y+.003,z*.45+b*.55),(x,y+.010,b+.010),(x,y+.020,b+.002),(x,y+.05,b-.002),(x,y+.28,b-.004)))
add(loft("lip",R,M["paint"]))
add(loft("pan",[P((x,yf(x)+.022,.121),(x,-2.10,.118),(x,-1.98,.116)) for x in np.linspace(.50,.80,7)],M["paint"]))
# the hoop over the brake duct
H=np.array(spl([(.443,.168),(.442,.213),(.450,.236),(.468,.250),(.52,.256),(.59,.257),(.625,.247),(.662,.215),(.691,.184),(.724,.131)],4,False));T=np.gradient(H,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];n=np.stack([-T[:,1],T[:,0]],1);n*=np.sign((n*(H-(.57,.12))).sum(1))[:,None];R=[]
for (x,z),(u,w) in zip(H,n): y=float(yf(x))-.004;R.append(P(*[(x+u*q,y+d+0,z+w*q) for q,d in ((.007,.125),(.006,.012),(.004,.003),(0,0),(-.004,.003),(-.006,.012),(-.007,.125))]))
add(loft("hoop",R,M["paint"]))
# the corner: a painted wall on the inside, ribs on the outside; the radiator in the middle
wl=spl([(.560,yf(.56)+.022),(.585,-2.17),(.625,-2.105),(.665,-2.075)],5,False);wl=[(float(x),float(y)) for x,y in wl];add(loft("cwall",[[(x,y,z) for z in np.linspace(b,t,5)] for (x,y),t,b in zip(wl,np.interp(range(len(wl)),[0,len(wl)*.4,len(wl)-1],[.352,.415,.44]),np.interp(range(len(wl)),[0,1,3],[.16,.125,.10]))],M["paint"]),box("cpost",(.667,-2.076,.27),(.006,.008,.34),M["silver"]))
hx=lambda z,y=-2.045:min(.87,on(y,min(z,.43))-.022)
add(loft("ribs0",[[(.660+(hx(z)-.660)*t,-2.06+.16*(hx(z)-.660)*t,z) for z in np.linspace(.115,.44,14)] for t in (0,.5,1)],M["void"]))
for k in range(25): z=.122+k*.0125;add(loft("rib",[P((x,-2.075+.16*(x-.665),z),(x,-2.078+.16*(x-.665),z+.0035),(x,-2.062+.16*(x-.665),z+.007)) for x in (.668,(.668+hx(z))/2,hx(z))],M["black"]))
add(loft("net",[[(x,-2.15+.10*(x/.6)**2,z) for z in (.10,.25,.37)] for x in np.linspace(0,.60,5)],M["grille"]),box("beam",(.29,-2.135,.262),(.50,.02,.016),M["black"],.003,1),tube("tow",[(.352,-2.24,.182),(.350,-2.24,.205),(.363,-2.24,.219),(.376,-2.24,.205),(.374,-2.24,.182)],.004,M["silver"],8,res=6),box("dark",(.42,-1.84,.26),(.86,.02,.36),M["void"]),box("dark2",(.35,-1.95,.112),(.76,.50,.008),M["void"]))
# ---- the tail
R0=G[-1];yb=lambda x:float(np.interp(abs(x),R0[::-1,0],R0[::-1,1]));face=Polygon([(0,.205),(.55,.215),*[(x,z) for x,_,z in R0],(0,R0[-1][2])]).buffer(0)
lampb=rnd([(.648,.816),(.80,.822),(.862,.812),(.896,.70),(.902,.56),(.890,.510),(.855,.494),(.72,.490),(.694,.502),(.674,.60),(.644,.72)],.03);mid=Polygon([(-1,-1),(.680,-1),(.680,.50),(.660,.60),(.630,.72),(.632,2),(-1,2)]);low=rect(-1,-1,.712,.488)
sh=face.difference(unary_union([lampb,mid,low]))
add(*slab("tail",sh,yb,.05,M["paint"]));add(*slab("tdark",face.buffer(-.03).difference(unary_union([rect(-1,0,0,2),rect(-1,0,2,.30)])),lambda x:yb(x)-.15,.01,M["void"]))
def rim(name,q,rr,m,off=0): return tube(name,[(float(x),float(yb(x))+off,float(z)) for x,z in q],rr,m,8,closed=True)
q=np.array(lampb.exterior.segmentize(.03).coords)[:-1];add(rim("lrim",q,.009,M["paint"],-.002));add(loft("lcup",[P(*[(x,yb(x)-.004,z) for x,z in q]),P(*[(x*.97+.022,yb(x)-.11,z*.96+.026) for x,z in q])],M["black"],True))
for z in (.733,.586):
    x=.797 if z>.7 else .803;c=Vector((x,yb(x)-.012,z));a=Vector((0.02,1,.03)).normalized();q=lambda n_,pr,m,k=30:lathe_at(n_,pr,m,k,c,a)
    add(q("tl0",[(.066,-.09),(.070,-.004),(.073,.0),(.070,.005),(.066,.001)],M["silver"]),q("tl1",[(.067,-.002),(.058,.002)],M["black"]),q("tl2",[(.059,.0),(.057,.011),(.047,.015),(.037,.010),(.036,.0)],M["tail"]),q("tl3",[(.037,.002),(.030,.004)],M["black"]),q("tl4",[(.030,.0),(.0285,.008),(.025,.009),(.023,.002)],M["silver"]),q("tl5",[(.0235,.003),(.014,.006)],M["ind"]),q("tl6",[(.015,.002),(.013,.012),(.006,.018),(0,.019)],M["silver"],14),box("tls",(x,c.y+.002,z+(.078 if z>.7 else -.078)),(.008,.012,.022),M["silver"],.002,1))
wr=[]
for x in np.linspace(.088,.730,24):
    h=.088*(1-(x/.735)**2.6)**.62+.0015;zc=.697+.016*(x/.7)**2;y1=yb(min(x,.9))+.018+.085*(1-(x/.75)**4);wr.append(P(*[(x,y1+a,zc+h*b) for a,b in ((-.16,.86),(-.104,.985),(-.094,1),(-.086,.95),(-.088,.55),(-.078,.15),(-.050,-.12),(-.018,-.24),(-.004,-.28),(.0,-.34),(-.004,-.42),(-.036,-.80),(-.075,-.98),(-.18,-.98))]))
add(loft("ellipse",wr,M["paint"]))
# below it: a band that carries the plate, a dark slot, the bumper with a V in the middle, a fin on each side
yB=lambda x:float(yb(0))+.012-.075*(x/.65)**2.2;X=np.linspace(0,.688,20)
add(loft("band",[P(*[(x,yB(x)+a,z) for a,z in ((-.12,.548+.058*(x/.64)**1.5),(-.020,.552+.058*(x/.64)**1.5),(-.006,.549+.058*(x/.64)**1.5),(.001,.540+.056*(x/.64)**1.5),(.010,.50+.03*(x/.64)**1.5),(.006,.452),(-.004,.414),(-.012,.407),(-.03,.406),(-.12,.410))]) for x in X],M["paint"]))
bz=lambda x:.258+.091*np.clip((x-.060)/.034,0,1)**1.6;X=np.r_[np.linspace(0,.055,4),np.linspace(.060,.098,7),np.linspace(.13,.70,16)]
add(loft("bumper",[P(*[(x,yB(x)+a,z) for a,z in ((-.12,bz(x)-.004),(-.022,bz(x)),(-.008,bz(x)-.003),(-.002,bz(x)-.012),(.004,.243+.4*(bz(x)-.258)),(-.006,.225),(-.040,.185),(-.10,.158),(-.24,.146))]) for x in X],M["paint"]))
add(tube("arm",[(.055,yB(0)-.012,.262),(.074,yB(0)-.012,.285),(.094,yB(0)-.013,.345),(.112,yB(0)-.014,.415)],.012,M["paint"],8,res=5))
FIN=[(.500,.688,.010,.20),(.46,.690,.030,.21),(.40,.692,.040,.22),(.33,.696,.034,.23),(.27,.702,.004,.22),(.21,.708,-.055,.20),(.165,.712,-.14,.14),(.138,.714,-.22,.07)]
add(loft("sidefin",[P((x-.026,yB(.66)+d-.03,z),(x-.014,yB(.66)+d-.006,z),(x,yB(.66)+d,z),(x+.014,yB(.66)+d-.006,z),(x+.026,yB(.66)+d-.03,z),(x+.012,yB(.66)+d-l,z),(x-.012,yB(.66)+d-l,z)) for z,x,d,l in FIN],M["paint"],True,True))
moving([add(box("flap",(.345,yb(.3)-.115,.793),(.40,.17,.010),M["paint"],.004,2,(-.10,0,0)))],1)   # they rise by themselves
add(box("fh1",(.13,yb(.1)-.12,.800),(.006,.12,.012),M["silver"]),box("fh2",(.55,yb(.5)-.12,.795),(.006,.12,.012),M["silver"]))
ey,ez=yb(0)+.110,.680
BOTH+=[lathe("ex",[(.092,-.20),(.112,-.20),(.117,-.02),(.1165,.010),(.112,.015),(.106,.010),(.104,-.10)],M["silver"],40,"Y",(0,ey,ez)),lathe("exb",[(0,-.030),(.106,-.030)],M["void"],40,"Y",(0,ey,ez))]
for s in (1,-1):
    for t in (1,-1): BOTH.append(lathe("pipe",[(.032,-.09),(.0345,.004),(.0385,.006),(.0395,.0),(.039,-.05)],M["pipe"],24,"Y",(s*.0415,ey,ez+t*.0415)))
BOTH+=[lathe("lb",[(0,.016),(.02,.012),(.026,0),(.030,-.03)],M["tail"],20,"Y",(0,yB(0)-.03,.332))]
add(lathe("lbr",[(.026,.004),(.031,.004),(.032,-.03)],M["silver"],20,"Y",(0,yB(0)-.03,.332)))
rf=lathe("refl",[(0,.010),(.6,.008),(1,0)],M["refr"],20,"Y");rf.data.transform(Matrix.Diagonal((.054,1,.023,1)));rf.data.transform(Matrix.Translation((.472,yB(.472)+.002,.288)));add(rf)
BOTH.append(box("plate",(0,yB(0)+.012,.4535),(.53,.012,.118),M["carbon"],.004,1));add(tube("man",[(.06,1.98,.39),(.22,2.02,.385),(.38,2.02,.365),(.52,1.94,.335),(.62,1.82,.33)],.036,M["gold"],10,res=5))
for x in (.27,.50): add(box("fin",(x,yb(x)-.17,.150),(.010,.26,.045),M["paint"],.003,1,(-.12,0,0)))
add(box("diff",(.31,yb(.3)-.22,.185),(.62,.32,.010),M["carbon"],0,1,(-.16,0,0)))
# ---- side: blade in the vent, straps, mirrors, handle
(vy,vz),=sv((553,558));vx=on(vy,vz)
add(lens("vb",(vx-.004,vy,vz),.010,.185,.007,M["silver"]),lens("vb2",(vx-.002,vy,vz),.013,.075,.015,M["silver"]))
(a,b),=tv((468,228));add(lens("fvb",(a,b,ground_(a,b)+.004),.005,.165,.005,M["silver"],10,6))
for p,h in (((206,628),.058),((895,572),.058)): (y,z),=sv(p);x=on(y,z);add(box("strap",(x+.004,y,z),(.012,.026,h*1.7),M["strap"],.006,2),box("buckle",(x+.010,y,z+.012),(.008,.030,.016),M["silver"],.003,1))
(y,z),=sv((848,487));x=on(y,z);add(box("handle",(x+.002,y,z),(.012,.022,.085),M["silver"],.005,2),box("handle2",(x+.007,y,z-.012),(.008,.012,.045),M["black"],.003,1))
sx_,sy_=.835,-.80;sz=ground_(sx_,sy_)
add(cyl("ms0",(sx_,sy_,sz-.01),(sx_,sy_,sz+.022),.018,M["silver"],16),tube("ms",[(sx_,sy_,sz+.01),(sx_+.012,sy_-.03,sz+.07),(.880,-.878,.850),(.930,-.890,.878),(1.01,-.900,.912),(1.085,-.905,.916)],.0115,M["paint"],10,res=8))
mr=[];mc=(1.058,-.835,.848)
for t in np.linspace(-1,1,21):
    h=.054*(1-abs(t)**2.4)**.75+.0015;L_=.105*(1-abs(t)**2.2)**.7+.002;x=mc[0]+t*.112;zc=mc[2]-.010*t+.012*(1-t*t);mr.append([(x,mc[1]+.026,zc+h*.96),(x,mc[1]+.030,zc+h*.99),(x,mc[1]+.012,zc+h),(x,mc[1]-.02,zc+h*1.0),(x,mc[1]-.02-L_*.45,zc+h*.80),(x,mc[1]-.02-L_*.8,zc+h*.42),(x,mc[1]-.02-L_,zc),(x,mc[1]-.02-L_*.8,zc-h*.42),(x,mc[1]-.02-L_*.45,zc-h*.80),(x,mc[1]-.02,zc-h),(x,mc[1]+.012,zc-h),(x,mc[1]+.030,zc-h*.99),(x,mc[1]+.026,zc-h*.96)])
add(loft("mir",mr,M["paint"]),loft("mfin",[P((1.150,-.90,.862),(1.150,-.80,.866)),P((1.176,-.90,.878),(1.186,-.79,.888)),P((1.180,-.90,.846),(1.190,-.79,.846)),P((1.166,-.90,.814),(1.172,-.80,.806)),P((1.146,-.90,.826),(1.146,-.80,.826))],M["paint"],False));gl=[]
for t in np.linspace(-.97,.97,17): h=.051*(1-abs(t)**2.4)**.75+.001;x=mc[0]+t*.112;zc=mc[2]-.010*t+.012*(1-t*t);gl.append([(x,mc[1]+.022,zc-h),(x,mc[1]+.022,zc+h)])
add(loft("mirg",gl,M["mirror"]))
# ---- cowl and wiper
o=lens("cowl",(0,-1.655,ground_(0,-1.655)-.010),.052,.20,.036,M["cowl"],24,12);BOTH.append(o);
BOTH.append(tube("wiper",[(-.03,-1.55,.835),(-.18,-1.38,.872),(-.40,-1.14,.905)],.0065,M["black"],6));BOTH.append(tube("wiper2",[(-.12,-1.50,.835),(-.30,-1.23,.897),(-.50,-1.02,.905)],.005,M["black"],6))
# ---- under it: wheel houses, floor; behind the seats the motor
for y,z,R in ((YF,ZF+.02,.412),(YR,ZR+.02,.428)):
    pr=[(R*math.cos(t),R*math.sin(t)) for t in np.linspace(-.35,math.pi+.35,22)];add(towards(loft("house",[[(x,y+a,min(z+b,ground_(x,y+a)-.06,.69 if y<0 else 9)) for a,b in pr] for x in (.50,.60,.70)]+[[(max(on(y+a,z+b)-.006,.80),y+a,z+b) for a,b in pr]],M["void"]),(.85,y,z)))
    add(towards(new("housew",[(.50,y+a,min(z+b,ground_(.50,y+a)-.06,.69 if y<0 else 9)) for a,b in pr],[tuple(range(len(pr)))],M["void"]),(.85,y,z)))
V=[];F=[]
for a in (AF,AR):  # the edge of the arches has a thickness
    q=np.array(a.exterior.coords);q=[p for p in q if p[1]>.10]
    k=len(q);xs=[on(p[0],p[1]) if p[1]<.60 else None for p in q]
bot=[(x-.03,y,z) for x,y,z in (G[i,0] for i in range(0,ny,3))];add(loft("floor",[[(0,y,z+.012),(x,y,z+.004)] for x,y,z in bot if not (abs(y-YF)<.44 or abs(y-YR)<.45)] and [[(0,y,.135),(.50,y,.13),(x if not (abs(y-YF)<.44 or abs(y-YR)<.45) else .50,y,z+.004)] for x,y,z in bot],M["void"]))
eb=lambda c,s,m,b=.01,rot=(0,0,0):box("eng",c,s,m,b,2,rot)
BOTH+=[eb((0,.90,.70),(.34,.62,.12),M["engine"],.03),eb((0,.90,.775),(.15,.52,.05),M["engine"],.02),lens("ebadge",(0,.84,.803),.052,.085,.008,M["gold"],16,6),eb((0,.88,.60),(1.0,.80,.02),M["void"],0)]
for s in (1,-1):
    for k in range(6): BOTH.append(cyl("run",(s*.055,.68+k*.085,.785),(s*.155,.68+k*.085,.745),.020,M["silver"],10))
    BOTH.append(tube("frame",[(s*.05,1.12,.80),(s*.19,.66,.80)],.010,M["silver"],8))
# ---- inside
fb,le,sv_,pt=M["inner"],M["leather"],M["silver"],M["paint"]
def bucket(x):
    y,b=-.03,.245;L=[box("s",(x,y-.02,b),(.42,.54,.12),le,.045,3,(.10,0,0)),box("b",(x,y+.31,b+.28),(.40,.11,.56),le,.045,3,(-.32,0,0)),box("hr",(x*.97,y+.415,b+.60),(.24,.08,.14),le,.035,3,(-.25,0,0)),box("shell",(x*.97,y+.355,b+.30),(.44,.05,.68),fb,.03,2,(-.32,0,0)),box("hrs",(x*.95,y+.455,b+.605),(.28,.04,.18),fb,.02,2,(-.25,0,0))]
    for s in (1,-1): L+=[box("w",(x+s*.215,y-.02,b+.045),(.075,.50,.12),le,.03,2,(.10,0,0)),box("w2",(x+s*.205,y+.27,b+.30),(.075,.13,.48),le,.03,2,(-.32,0,0)),box("belt",(x+s*.09,y+.245,b+.36),(.045,.012,.42),M["refr"],0,1,(-.32,0,0))]
    return L
I=bucket(.37)+bucket(-.37);z=0
I+=[box("fl",(0,-.25,.15),(1.5,1.55,.02),M["void"]),box("tunnel",(0,-.2,.30),(.19,1.25,.24),fb,.04,3),box("spine",(0,-.42,.445),(.13,.62,.05),sv_,.02,2,(.12,0,0)),box("bulk",(0,.50,.53),(1.10,.05,.70),fb,.02,2,(-.16,0,0)),box("fire",(0,-1.22,.42),(1.5,.03,.56),fb)]
arc=np.linspace(-.66,.66,19)
I+=[loft("dash",[[(x,-1.20+.10*(x/.66)**2,.735),(x,-1.0+.05*(x/.66)**2,.755),(x,-.86,.752),(x,-.815,.735),(x,-.80,.69),(x,-.83,.60),(x,-.90,.52)] for x in arc],le),loft("dasht",[[(x,-.835,.757),(x,-.812,.747),(x,-.800,.722),(x,-.806,.712)] for x in arc],sv_)]
stk=[(0,-.795,.655),(.17,.05,.20)];I+=[box("stack",(0,-.79,.635),(.30,.05,.17),sv_,.018,2,(.25,0,0)),box("stack2",(0,-.755,.505),(.12,.05,.15),sv_,.018,2,(.35,0,0)),cyl("starr",(0,-.735,.512),(0,-.7285,.5144),.026,M["black"],24),cyl("start",(0,-.735,.512),(0,-.7225,.5166),.021,M["refr"],24)]
for x in (.62,.05,-.05,-.62): I+=[cyl("vent",(x,-.90,.785),(x,-.835,.800),.036,M["carbon"],16),cyl("ventr",(x,-.838,.799),(x,-.826,.802),.039,sv_,16),cyl("ventf",(x,-.828,.801),(x,-.825,.802),.030,M["void"],16),box("vsl",(x,-.823,.803),(.058,.006,.004),sv_),box("vsl",(x,-.823,.803),(.004,.006,.058),sv_),cyl("vkn",(x,-.826,.802),(x,-.817,.804),.006,sv_,12)]
M["thread"]=mat("seat_thread",(.55,.42,.30),.6);W=CP.frame((.37,-.52,.665),22);c_,p_=CP.aim((.37,0,.845),W,.168,.60,-.725);F=CP.frame(c_,p_);PAN=[(c_,p_,0)]
I+=CP.put([CP.pad("clus",CP.slot(.300,.100,.045),-.085,-.030,le,.010)]+[q for t in (1,-1) for q in (CP.at(CP.ring("gauge",.0615,.0085,-.055,.010,sv_,48),t*.069,0),CP.at(CP.ring("gaugr",.0535,.0022,-.004,.0125,M["refl"],48),t*.069,0),cyl("gaugb",(t*.069,0,-.060),(t*.069,0,-.0015),.0590,M["black"],32))]+[CP.shell("gm",CP.slot(.030,.046,.006),.0025,-.02,.004,sv_),CP.pad("gmb",CP.slot(.027,.043,.005),-.02,-.0015,M["black"],.001)],F)
S=CP.frame((0,-.7690,.655),14.3);PAN.append((S@Vector((0,.034,.003)),14.3,0))
I+=CP.put([q for i in range(4) for x in (-.1005+i*.067,) for q in (CP.at(CP.ring("dial",.0310,.0045,-.01,.0090,sv_,32),x,.034),cyl("dialf",(x,.034,-.01),(x,.034,.0015),.0290,M["black"],24))]+[q for i in range(5) for q in CP.knob(-.100+i*.050,-.034,.0125,.016,sv_,M["black"])]+[cyl("tog",(-.075+i*.050,-.062,0),(-.075+i*.050,-.058,.020),.0032,sv_,8,.0024) for i in range(4)],S)
I+=[box("gap",(t*.803,-.915,.450),(.02,.32,.62),fb) for t in (1,-1)]+CP.stalks(W,sv_,le)+CP.door(1,.782,-.66,.42,sv_,sv_,M["black"],.066)+CP.door(-1,-.782,-.66,.42,sv_,sv_,M["black"],.066)+[tube("thr",[(x,-.8005,.677) for x in arc],.0011,M["thread"],6)]
I+=[box("gate",(0,-.34,.505),(.075,.095,.012),sv_,.004,2,(.12,0,0)),cyl("gl",(0,-.34,.50),(0,-.352,.615),.0065,sv_,10),lens("knob",(0,-.353,.630),.021,.021,.027,sv_,14,8),cyl("lk",(-.03,-.34,.475),(.03,-.34,.475),.016,sv_,12),tube("lk2",[(.0,-.34,.485),(.0,-.18,.455),(.0,.05,.44)],.009,sv_,8)]
for s in (1,-1): I+=[box("kick",(s*.69,-.985,.385),(.42,.02,.47),fb),box("sill",(s*.79,-.24,.150),(.18,1.46,.02),M["void"]),box("card",(s*.80,-.24,.50),(.035,1.12,.42),fb,.015,2),box("cardl",(s*.782,-.24,.56),(.02,.80,.16),le,.008,2),box("arm",(s*.755,-.16,.52),(.06,.50,.045),sv_,.02,2)]
for k,x in enumerate((.27,.37,.45)): I+=[box("pedal",(x,-1.05,.30),(.05,.012,.09),sv_,.004,1,(-.5,0,0))]
for o in I:
    if not o.name.startswith(("dash",)): smooth(o,40)
# ---- everything in its place, the mirrored half, one mesh with the normals of the skin
for o in PARTS:
    for p in o.data.polygons: p.use_smooth=True
for o in PARTS:
    if o.name.split(".")[0] in("vent","well"): o.data.attributes.new("keep","BOOLEAN","FACE").data.foreach_set("value",[True]*len(o.data.polygons))
    if o.name.split(".")[0].endswith("_w"): smooth(o,50)
A=PARTS+HALF;ALL=A+[twin(o) for o in A]+BOTH+I
for o in BOTH: smooth(o,40)
NL=[];names=[]
for o in ALL:
    q=np.array(o["l"]).reshape(-1,3) if o.get("l") is not None else np.array(finish(o));NL.append(q)
    a=o.data.attributes.new("nn","FLOAT_VECTOR","CORNER");a.data.foreach_set("vector",q.astype("f").ravel())
    if "custom_normal" in o.data.attributes: o.data.attributes.remove(o.data.attributes["custom_normal"])
    for e in [a for a in o.data.attributes if a.name=="sharp_face" or a.name=="sharp_edge"]: o.data.attributes.remove(e)
b=join(ALL,"body");b.data.transform(Matrix.Translation((0,0,LIFT)))
for p in b.data.polygons: p.use_smooth=True
outward(b);normals(b);print("body",ntri(b),bb(b))
# ---- wheels: tyre, bright lip, dark ring with ten windows, eleven thin spokes, lock in the middle, disc and calliper
def tyre(R,w,rr,m,n=72):
    p=[(rr-.012,-.40*w),(rr+.006,-.47*w),(rr+.03,-.5*w),(R-.022,-.488*w),(R-.004,-.43*w),(R,-.36*w)]
    for c in (-.2,0,.2): p+=[(R,(c-.028)*w),(R-.007,(c-.02)*w),(R-.007,(c+.02)*w),(R,(c+.028)*w)]
    p+=[(r,-x) for r,x in p[5::-1]];return lathe("t",p,m,n,"X",(0,0,0),45)
def wheel(R,w,rr,s,front):
    f=w*.5;L=[tyre(R,w,rr,M["tyre"]),lathe("lip",[(rr-.014,f-.035),(rr-.012,f-.012),(rr+.004,f-.006),(rr+.006,f-.022)],M["alloy"],48,"X"),lathe("barrel",[(rr-.012,f-.03),(rr-.016,-f+.03),(rr,-f+.02)],M["rim"],40,"X")]
    ri=rr*.70;ro=rr-.013;n=11
    ring=Point(0,0).buffer(ro,quad_segs=14).difference(Point(0,0).buffer(ri,quad_segs=14));gaps=[]
    for k in range(n):
        a=2*math.pi*(k+.5)/n;h=.62*math.pi/n;gaps.append(Polygon([(r*math.cos(a+t),r*math.sin(a+t)) for r,ts in ((ri+.028,np.linspace(-h,h,6)),(ro-.016,np.linspace(h,-h,6))) for t in ts]).buffer(-.006).buffer(.006,quad_segs=3))
    ring=ring.difference(unary_union(gaps));o=slab("ring",ring,lambda x:0,.012,M["rim"])
    dish=lambda r:f-.034+.022*(r-ro)/(ro-ri)
    for q in o:
        for v in q.data.vertices: x,y,z=v.co;r=math.hypot(x,z);v.co=(dish(r)+y,x,z)
        bm=bmesh.new();bm.from_mesh(q.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(q.data);bm.free();smooth(q,40)
    L+=o;L.append(lathe("in",[(ri-.010,dish(ri)-.012),(ri-.008,dish(ri)+.007),(ri+.004,dish(ri)+.007),(ri+.006,dish(ri)-.002)],M["alloy"],44,"X"))
    for k in range(n):
        a=2*math.pi*k/n;R_=[]
        for r,wd,x in ((.046,.0165,f-.060),(ri*.5,.0115,f-.053),(ri-.004,.0085,dish(ri)+.004)): R_.append([(x-.022,-wd*.6,r),(x-.004,-wd,r),(x+.004,0,r),(x-.004,wd,r),(x-.022,wd*.6,r)])
        q=loft("sp",R_,M["alloy"],True);q.data.transform(Matrix.Rotation(a,4,"X"));smooth(q,35);L.append(q);L.append(cyl("bolt",(dish(ri+.013)-.002,(ri+.013)*math.sin(-a),(ri+.013)*math.cos(a)),(dish(ri+.013)+.004,(ri+.013)*math.sin(-a),(ri+.013)*math.cos(a)),.0035,M["alloy"],6))
    L+=[lathe("hub",[(.066,f-.095),(.058,f-.066),(.047,f-.050),(.036,f-.046)],M["alloy"],24,"X"),lathe("lock",[(.036,f-.052),(.035,f-.034),(.028,f-.030),(0,f-.030)],M["rim"],20,"X"),lathe("disc",[(.075,f-.130),(.196 if front else .188,f-.130),(.196 if front else .188,f-.160),(.075,f-.160)],M["disc"],40,"X"),lathe("bell",[(.082,f-.135),(.080,f-.108),(.040,f-.105)],M["alloy"],24,"X")]
    o=join(L,"wheel_"+("f" if front else "r")+("l" if s>0 else "r"))
    a=o.data.attributes.new("nn","FLOAT_VECTOR","CORNER");a.data.foreach_set("vector",np.array([tuple(c.vector) for c in o.data.corner_normals],"f").ravel());outward(o);normals(o)
    if s<0: o.data.transform(Matrix.Rotation(math.pi,4,"Z"))
    o.location=(s*WX,YF if front else YR,R);print(o.name,ntri(o));return o
V=[wheel(R,w,rr,s,f) for f,R,w,rr in ((1,RF,.262,.262),(0,RR,.318,.277)) for s in (1,-1)]
C=[]
for s in (1,-1):
    for y,R,w,f in ((YF,RF,.262,1),(YR,RR,.318,0)):   # callipers behind the axle in front, before it at the back; they stand on the body
        r=.165;d=1 if f else -1;x=s*(WX+w/2-.145);q=[]
        for t in np.linspace(-.42,.42,9): c_,s_=math.cos(t),math.sin(t);q.append([(x+u*.036,y+d*(r+v)*c_,R+(r+v)*s_) for u,v in ((-1,-.032),(-1,.030),(-.6,.044),(.6,.044),(1,.030),(1,-.032))])
        o=loft("cal",q,M["caliper"],True,True);C.append(o)
if C:
    c=join(C,"cal");a=c.data.attributes.new("nn","FLOAT_VECTOR","CORNER");a.data.foreach_set("vector",np.array([tuple(q.vector) for q in c.data.corner_normals],"f").ravel())
    q=np.array([tuple(k.vector) for k in b.data.corner_normals],"f");a=b.data.attributes.new("nn","FLOAT_VECTOR","CORNER");a.data.foreach_set("vector",q.ravel());b=join([b,c],"body");normals(b)
sheet(b,RES:=1024);U=Matrix.Translation((0,0,LIFT));st=CP.wheel(CP.utopia_wheel(M),U@W,[(U@c,p,y) for c,p,y in PAN])
if os.environ.get("BLEND"): bpy.ops.wm.save_as_mainfile(filepath=os.environ["BLEND"])
if not os.environ.get("PEEK"):
    bake_wear(b,"utopia",RES,.35,amount=.5,fine=3);drawline("utopia",RES,.6)
    mv=apart(b,{n:(1,(0,yb(.3)-.20,.795+LIFT),(1,0,0),38,(0,0,0),c,s) for n,s,c in (("flapl",1,1),("flapr",-1,2))})
    export(OUT+"/utopia.glb",[b,st]+mv+V)
