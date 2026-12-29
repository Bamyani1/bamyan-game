"""Pagani Utopia, modelled for this game from its proportions (length 4.6, width 2.04, height 1.17, wheelbase 2.794 m); no part of another model is in it.
The skin is one surface over rows of cross-sections (TAB); windows, lamps, vents, seams and wheel arches are drawn on it as flat outlines and cut out of it.
Needs bpy, shapely, mapbox_earcut. PEEK=1: no baking.
Then: finish.mjs build/utopia.glb utopia.glb '{"tex":{"*":{"col":"utopia_col.png","arm":"utopia_arm.png"}},"skip":["glass","lampglass","rim","tread","disc","alloy","steer"]}'"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import numpy as np, mapbox_earcut as earcut
from shapely.geometry import Polygon,LineString,Point,box as rect
from shapely.ops import unary_union
from shapely import affinity
reset()
M=dict(paint=mat("paint",(.62,.05,.02),.16,.25),paintline=mat("paintline",(.62,.05,.02),.16,.25),carbon=mat("carbon",(.014,.014,.016),.22,.3),black=mat("black",(.012,.012,.013),.4),void=mat("void",(.006,.006,.006),.95),mesh=mat("mesh",(.045,.045,.048),.4,.6),
 glass=mat("glass",(.02,.025,.028),.04,0,.42),lampglass=mat("lampglass",(.55,.58,.6),.04,0,.1),lamp=mat("headlight",(.85,.87,.9),.12),tail=mat("taillight",(.5,.02,.01),.18),ind=mat("indicator",(.55,.20,.04),.2),
 silver=mat("silver",(.74,.74,.75),.2,1),mirror=mat("mirror",(.8,.82,.85),.04,1),engine=mat("enginecover",(.55,.55,.56),.28,.9),gold=mat("gold",(.75,.52,.24),.3,1),pipe=mat("pipe",(.18,.22,.36),.25,1),caliper=mat("caliper",(.45,.012,.015),.3),
 rim=mat("rim",(.016,.016,.018),.24,.5),alloy=mat("alloy",(.78,.78,.79),.22,1),tread=mat("tread",(.016,.016,.016),.85),disc=mat("disc",(.12,.12,.125),.45,.6),inner=mat("interior",(.022,.021,.021),.8),leather=mat("seat_leather",(.30,.018,.022),.5),strap=mat("strap",(.22,.03,.02),.55),tag=mat("reflector",(.45,.01,.012),.2))
LIFT=.05
# ---- the skin: rows along the car (y, front to back). half width | crest of the wing: out, high | valley beside it: out, high | middle of bonnet and deck
TAB=np.array([
(-2.36,.850,.700,.455,.540,.372,.362),(-2.20,.915,.730,.605,.550,.455,.440),(-2.00,.960,.760,.728,.560,.545,.527),(-1.80,.985,.780,.785,.562,.632,.640),(-1.60,.995,.790,.822,.565,.702,.735),(-1.40,.997,.798,.838,.590,.757,.794),
(-1.20,.995,.805,.822,.650,.785,.800),(-1.00,.965,.805,.775,.705,.785,.800),(-.80,.938,.800,.752,.722,.785,.800),(-.50,.923,.800,.755,.722,.788,.800),(0,.925,.800,.772,.705,.803,.803),(.40,.955,.800,.805,.655,.826,.830),
(.80,.990,.800,.862,.590,.828,.835),(1.10,1.010,.797,.908,.572,.812,.815),(1.40,1.020,.790,.936,.568,.797,.798),(1.65,1.018,.780,.934,.568,.787,.788),(1.90,.995,.765,.905,.570,.780,.782),(2.17,.935,.745,.862,.570,.775,.780)]).T
# the cabin and the back that grows out of it: y, half width squared at its foot, top, roundness
CAN=np.array([(-1.50,0,.770,2.1),(-1.45,.054,.812,2.1),(-1.377,.146,.838,2.1),(-1.26,.272,.876,2.15),(-1.11,.387,.928,2.2),(-1.0,.444,.968,2.25),(-.85,.485,1.030,2.3),(-.70,.499,1.084,2.35),(-.50,.497,1.128,2.4),(-.32,.490,1.153,2.4),(-.146,.467,1.165,2.4),(.06,.437,1.152,2.35),(.21,.408,1.126,2.3),(.44,.331,1.066,2.1),(.63,.255,1.018,1.85),(.82,.185,.978,1.65),(1.0,.130,.943,1.5),(1.2,.085,.910,1.4),(1.57,.036,.868,1.3),(1.88,.020,.850,1.3),(2.17,.0145,.842,1.3)]).T
def pchip(x,X,Y):
    h=np.diff(X);d=np.diff(Y)/h;m=np.zeros(len(X));m[0],m[-1]=d[0],d[-1]
    for i in range(1,len(X)-1): m[i]=0 if d[i-1]*d[i]<=0 else (h[i-1]+h[i])/(h[i-1]/d[i-1]+h[i]/d[i])
    i=np.clip(np.searchsorted(X,x)-1,0,len(h)-1);t=(x-X[i])/h[i];return Y[i]*(1+2*t)*(1-t)**2+h[i]*m[i]*t*(1-t)**2+Y[i+1]*t*t*(3-2*t)+h[i]*m[i+1]*t*t*(t-1)
def bow(y,x):
    """nose and tail run back towards the sides"""
    f=np.clip((-1.45-y)/.91,0,1);f=f*f*(3-2*f);g=np.clip((y-1.3)/.87,0,1);g=g*g*(3-2*g);return y+.195*np.abs(x/.8)**1.5*f-.125*np.abs(x/.93)**2.4*g
def section(y):
    W,cx,cz,vx,vz,ms=(pchip(y,TAB[0],TAB[k]) for k in range(1,7));b2,T,n=(pchip(min(max(y,-1.5),2.17),CAN[0],CAN[k]) for k in (1,2,3));B=math.sqrt(max(b2,0));zb=.118+.13*max(0,(y-1.78)/.39)**1.3+.012*max(0,(-1.9-y)/.4)
    B=min(B,vx-.012);hood=lambda x:ms+(vz-ms)*(x/vx)**2
    if y>.35: k=min(1,(y-.35)/.5);hood=lambda x,h=hood:h(x)
    P=[(W-.045,zb),(W-.018,zb+.05),(W-.004,zb+.14),(W,.43),(W-.012,cz-.20 if cz>.66 else .43+(cz-.43)*.4),(W-.05+.022*max(0,min(1,(.6-cz)/.14)),cz-.075+.010*max(0,min(1,(.6-cz)/.14))),(W-.11,cz-.018),(cx,cz),((cx*.55+vx*.45),cz*.72+vz*.28),(cx*.2+vx*.8,cz*.2+vz*.8),(vx,vz)]
    P=[P[0]]+[p for a,p in zip(P,P[1:]) if math.dist(a,p)>1e-4];P=np.array(P)
    L=np.r_[0,np.cumsum(np.sqrt(np.linalg.norm(np.diff(P,axis=0),axis=1)))]   # centripetal spline through them
    m=np.zeros_like(P);d=np.diff(P,axis=0)/np.diff(L)[:,None];h=np.diff(L);m[1:-1]=(d[:-1]*h[1:,None]+d[1:]*h[:-1,None])/(h[:-1]+h[1:])[:,None];m[0],m[-1]=d[0],np.array([-.35,(hood(vx-.01)-vz)/.01*.35])
    u=np.linspace(0,L[-1],37);i=np.clip(np.searchsorted(L,u,side="right")-1,0,len(h)-1);t=((u-L[i])/h[i])[:,None];H=h[i][:,None];out=P[i]*(1+2*t)*(1-t)**2+H*m[i]*t*(1-t)**2+P[i+1]*t*t*(3-2*t)+H*m[i+1]*t*t*(t-1)
    k=np.linspace(0,1,8)[1:];hx=vx+(B-vx)*k;A=[(x,hood(x)) for x in hx]
    zf=hood(B);T=T if B>0 else zf;q=np.linspace(0,math.pi/2,21)[1:]
    for a in q:
        c,s=math.cos(a),math.sin(a);A.append((B*max(c,0)**(2/n),zf+max(T-zf,0)*max(s,0)**(2/n)))
    Q=np.vstack([out,A]);x,z=Q[:,0],Q[:,1]
    r=np.clip((-1.98-y)/.3,0,1);z=z+.040*r*np.exp(-(x/.024)**2)                                             # the ridge on the nose
    e=np.exp(-(((x-.40)/.13)**2+((y-.70)/.17)**2))*np.clip((y-.44)/.035,0,1)*np.clip((z-.86)/.05,0,1);z=z+.045*e          # two scoops behind the roof
    s=np.clip((z-.13)/.1,0,1)*np.clip((.34-z)/.08,0,1)*np.exp(-((y-.05)/.52)**4);x=x-.030*s                         # the hollow above the sill
    return np.stack([x,bow(y,x),z],1)
YS=np.unique(np.round(np.r_[np.linspace(-2.36,-1.52,25),np.linspace(-1.50,-1.36,8),np.linspace(-1.34,-.6,19),np.linspace(-.55,.40,18),np.linspace(.44,.48,3),np.linspace(.52,2.17,36)],4))
G=np.stack([section(y) for y in YS]);ny,nx=G.shape[:2];CAB=37+7-1    # from this column on it is cabin
du=np.gradient(G,axis=0);dv=np.gradient(G,axis=1);N=np.cross(du,dv);bad=np.linalg.norm(N,axis=2)<1e-12;N[bad]=(0,0,1);N/=np.linalg.norm(N,axis=2)[...,None]
if N[ny//2,20][0]<0: N=-N
def roll(k,out,r,to,n):
    """the edge of the skin rolls over"""
    T=G[k]-G[k+(1 if k==0 else -1)];L=np.linalg.norm(T,axis=1);T=T/np.maximum(L,1e-9)[:,None];nn=N[k].copy();nn-=T*(nn*T).sum(1)[:,None];nn/=np.maximum(np.linalg.norm(nn,axis=1),1e-9)[:,None];g=np.clip((G[k][:,2]-.15)/.05,0,1)[:,None]*r;A=[];B=[]
    for t in np.linspace(0,to,n)[1:]: a=math.radians(t);A.append(G[k]-nn*g+g*(nn*math.cos(a)+T*math.sin(a)));B.append(nn*math.cos(a)+T*math.sin(a))
    return A,B
fa,fb_=roll(0,0,.016,180,8);ra,rb=roll(ny-1,0,.030,90,6);F_NOSE=G[0].copy();G=np.stack([*fa[::-1],*G,*ra]);N=np.stack([*fb_[::-1],*N,*rb]);ny=len(G);FIRST=len(fa)
class Skin:
    def __init__(s): s.V=[];s.N=[];s.K={};s.F=[];s.T=[];s.C=[]
    def v(s,p,n):
        k=tuple(np.round(np.asarray(p)*2e5).astype(int));i=s.K.get(k)
        if i is None: i=s.K[k]=len(s.V);s.V.append(np.asarray(p,float));s.N.append(np.asarray(n,float))
        return i
    def cut(s,poly,ax,tag,ok=lambda c,n,f:True,only=None):
        """What lies inside the outline, seen along one axis (ax: the two others), gets the tag."""
        out=[];T=[];C=[];pb=poly.bounds
        from shapely.prepared import prep;pp=prep(poly)
        for f,t,c in zip(s.F,s.T,s.C):
            P=np.array([s.V[i] for i in f]);q=P[:,ax];lo,hi=q.min(0),q.max(0)
            if (only and t not in only) or lo[0]>pb[2] or hi[0]<pb[0] or lo[1]>pb[3] or hi[1]<pb[1] or not ok(P.mean(0),sum(s.N[i] for i in f),c): out.append(f);T.append(t);C.append(c);continue
            tr=Polygon(q)
            if tr.area<1e-10 or not pp.intersects(tr): out.append(f);T.append(t);C.append(c);continue
            if pp.contains(tr): out.append(f);T.append(tag);C.append(c);continue
            A=np.array([[q[0][0],q[1][0],q[2][0]],[q[0][1],q[1][1],q[2][1]],[1,1,1]]);inv=np.linalg.inv(A);Nn=np.array([s.N[i] for i in f]);want=np.cross(P[1]-P[0],P[2]-P[0])
            for g,tt in ((tr.intersection(poly),tag),(tr.difference(poly),t)):
                for e in getattr(g,"geoms",[g]):
                    if e.geom_type!="Polygon" or e.area<1e-10: continue
                    ix=[]
                    for a,b,d in tri(e)[1]:
                        ids=[]
                        for w in (a,b,d): l=inv@np.array([*tri_pts[w],1]);nn=l@Nn;ids.append(s.v(l@P,nn/np.linalg.norm(nn)))
                        if len(set(ids))<3: continue
                        if np.dot(np.cross(s.V[ids[1]]-s.V[ids[0]],s.V[ids[2]]-s.V[ids[0]]),want)<0: ids=ids[::-1]
                        ix.append(ids)
                    out+=ix;T+=[tt]*len(ix);C+=[c]*len(ix)
        s.F,s.T,s.C=out,T,C
    def take(s,*tags):
        """faces of these tags: [corners], [normals], faces"""
        ix={};V=[];N=[];F=[]
        for f,t in zip(s.F,s.T):
            if t not in tags: continue
            g=[]
            for i in f:
                if i not in ix: ix[i]=len(V);V.append(s.V[i]);N.append(s.N[i])
                g.append(ix[i])
            F.append(g)
        return np.array(V).reshape(-1,3),np.array(N).reshape(-1,3),F
tri_pts=None
def tri(e):
    global tri_pts
    R=[np.array(r.coords)[:-1] for r in (e.exterior,*e.interiors)];tri_pts=np.vstack(R);I=earcut.triangulate_float64(tri_pts,np.cumsum([len(r) for r in R]).astype(np.uint32));return tri_pts,np.array(I).reshape(-1,3)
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
def rnd(p,r,closed=True): q=Polygon(p);return q.buffer(-r,quad_segs=6).buffer(2*r,quad_segs=6).buffer(-r,quad_segs=6)
def spl(p,n=8,closed=True):
    p=np.array(p,float);k=len(p);out=[]
    for i in range(k if closed else k-1):
        a,b,c,d=(p[(i+j)%k] if closed else p[min(max(i+j,0),k-1)] for j in(-1,0,1,2))
        for t in np.linspace(0,1,n,endpoint=False): out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    if not closed: out.append(p[-1])
    return out
side=lambda c,n,f:n[0]>.3*np.linalg.norm(n) and not f;cab=lambda c,n,f:f;up=lambda c,n,f:n[2]>0 and not f
YF,YR,RF,RR,WX=-1.397,1.397,.352,.367,.852;ZF,ZR=RF-LIFT,RR-LIFT
def arch(y,z,R): return Point(y,z).buffer(R,quad_segs=20).union(rect(y-R*.985,-.2,y+R*.985,z))
AF,AR=arch(YF,ZF+.02,.408),arch(YR,ZR+.02,.424)
for a in (AF,AR): S.cut(a,SIDE,"gone",lambda c,n,f:c[0]>.60 and not f and (c[0]>.86 or c[2]<.70))
# windows
wind=Polygon([(-.05,-.698)]+[(x,-.698-.02*(x/.6)**3-.13*max(0,(x-.5)/.18)**2) for x in np.linspace(0,.72,24)]+[(.72,-1.6),(-.05,-1.6)])
foot=Polygon([(-.05,-1.0),*[(math.sqrt(max(pchip(y,CAN[0],CAN[1]),0)),y) for y in np.linspace(-1.5,-.6,40)][::1],(-.05,-.6)]).buffer(0)
w=wind.intersection(foot.union(rect(-.05,-1.5,.02,-.6)));S.cut(w.buffer(-.006),TOP,"rubber",cab);S.cut(w.buffer(-.034).union(w.buffer(-.034).intersection(rect(-.05,-2,.1,0))),TOP,"glass",cab)
sw=Polygon(spl(sv((583,461),(604,437),(642,406),(692,383),(752,372),(805,373),(852,384),(880,398),(889,413),(885,426),(866,436),(760,448),(660,458)),6)).buffer(0)
S.cut(sw,SIDE,"rubber",lambda c,n,f:f and c[0]>.3);S.cut(sw.buffer(-.012).intersection(rect(-2,0,.075,2)),SIDE,"glass",lambda c,n,f:f and c[0]>.3)
for p in (rnd([(.255,-.52),(.475,-.50),(.415,.085),(.215,.115)],.045),rnd([(-.4,.262),(.235,.262),(.20,.425),(-.4,.425)],.04),rnd([(-.4,.66),(.185,.655),(.175,.93),(.095,1.12),(-.4,1.12)],.03)):
    S.cut(p,TOP,"rubber",cab);S.cut(p.buffer(-.014),TOP,"glass",cab)
# lamps, vents, seams
heart=Polygon(spl(tv((213,284),(211,262),(222,235),(245,217),(275,212),(299,221),(304,236),(293,251),(301,268),(293,288),(265,299),(235,298)),6)).buffer(0)
# lines between the panels: a strip of paint WIDE to each side with a fine dark line on its own piece of the picture. A real gap would be thinner than a pixel and break up into dots.
WIDE=.008;LINES=[]
def line(q,ax,ok):
    LINES.append((np.array(q),ax));S.cut(LineString(q).buffer(WIDE,cap_style="flat",join_style="mitre"),ax,f"line{len(LINES)-1}",ok,only=("paint",))
S.cut(heart,TOP,"lampglass",up);line(heart.buffer(.011).exterior.coords,TOP,up)
fv=rnd(tv((430,206),(503,205),(501,232),(441,250)),.02);S.cut(fv,TOP,"vent",up)
cv=Polygon(spl(tv((327,415),(346,419),(361,412),(372,388),(398,350),(436,316),(486,290),(436,298),(390,326),(350,366),(331,398),k=.00378),5)).buffer(0);S.cut(cv,TOP,"vent",up)
hole=Polygon(spl(sv((506,533),(530,528),(588,530),(603,538),(604,560),(591,582),(568,590),(542,587),(515,576),(505,556)),6));S.cut(hole,SIDE,"vent",side)
for p in (sv((450,521),(470,497),(498,474),(530,471),(560,469)),sv((484,625),(600,616),(750,606),(838,597),(857,582),(870,540),(877,492),(869,455),(866,437)),sv((860,574),(1000,563),(1152,551)),sv((1392,530),(1440,517),(1520,495)),sv((60,634),(118,632),(236,628))):
    line(spl(p,6,False),SIDE,side)
PARTS=[]
def fromskin(name,V,N,F,m):
    if not len(F): return None
    o=new(name,[tuple(p) for p in V],F,m);o["n"]=[float(q) for q in np.asarray(N).ravel()];PARTS.append(o);return o
def shift(V,N,d): return V-N*d
def push(tag,d,m,wall=None):
    """These faces lie d deeper, with a wall around them."""
    V,N,F=S.take(tag);L=shift(V,N,d);fromskin(tag,L,N,F,m);E={}
    for f in F:
        for a,b in zip(f,f[1:]+f[:1]): E[(a,b)]=1
    B=[(a,b) for a,b in E if (b,a) not in E and max(abs(V[a][0]),abs(V[b][0]))>1e-4];Q=[];W=[]
    for a,b in B: k=len(Q);Q+=[V[a],V[b],L[b],L[a]];W.append([k,k+3,k+2,k+1])
    if W: o=new(tag+"_w",[tuple(p) for p in Q],W,wall or m);PARTS.append(o)
V,N_,F=S.take("paint");fromskin("skin",V,N_,F,M["paint"])
V,N_,F=S.take("paint","rubber",*(f"line{i}" for i in range(len(LINES))));mid_=lambda f:sum(V[i] for i in f)/3
F=[f[::-1] for f in F for c in (mid_(f),) if (-1.0<c[1]<.60) or (-1.55<c[1]<-.9 and c[2]>.72 and c[0]<.72)];fromskin("lining",V-N_*.006,-N_,F,M["inner"])   # what he sees from inside
for t,m in (("glass","glass"),("rubber","black"),("lampglass","lampglass")): fromskin(t,*S.take(t),M[m])
for i,(q,ax) in enumerate(LINES):
    V,N_,F=S.take(f"line{i}");P=V[:,ax];a,d=q[:-1],np.diff(q,axis=0);d=np.where(np.abs(d).sum(1)[:,None]<1e-9,1e-9,d);w=P[:,None]-a;t=np.clip((w*d).sum(2)/(d*d).sum(1),0,1);g=w-t[...,None]*d;h=np.hypot(g[...,0],g[...,1]);k=h.argmin(1);j=np.arange(len(P))
    o=fromskin("line",V,N_,F,M["paintline"]);o.data.attributes.new("ln","FLOAT","POINT").data.foreach_set("value",(np.sign(d[k,0]*w[j,k,1]-d[k,1]*w[j,k,0])*h[j,k]/WIDE).astype("f"))
push("vent",.045,M["void"],M["paint"])
V,N_,F=S.take("lampglass");L=shift(V,N_,.075);fromskin("bowl",L,N_,F,M["carbon"])
E=set()
for f in F: E|={(a,b) for a,b in zip(f,f[1:]+f[:1])}
Q=[];W=[]
for a,b in E:
    if (b,a) not in E: k=len(Q);Q+=[V[a],V[b],L[b],L[a]];W.append([k,k+1,k+2,k+3])
PARTS.append(new("bowl_w",[tuple(p) for p in Q],W,M["carbon"]))
HALF=[];BOTH=[]   # built on the left and mirrored; built whole
def ground_(x,y):
    """height of the skin there"""
    k=np.argmin((G[...,0]-x)**2+(G[...,1]-y)**2+np.where(N[...,2]>.15,0,9));return G.reshape(-1,3)[k][2]
def add(*o): HALF.extend(o);return o[0]
def loft(name,R,m,closed=False,caps=False):
    """rows of points, each as long as the others"""
    k=len(R[0]);V=[tuple(p) for r in R for p in r];F=[]
    for i in range(len(R)-1):
        for j in range(k if closed else k-1): F.append((i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j))
    if caps: F+=[tuple(range(k))[::-1],tuple(range((len(R)-1)*k,len(R)*k))]
    o=new(name,V,F,m);weld(o,1e-5,True);smooth(o,40);return o
def slab(name,poly,yf,d,m):
    """A flat outline (out, up) laid on a surface yf(x), d thick to the front."""
    out=[]
    for e in getattr(poly,"geoms",[poly]):
        e=e.simplify(.0008).segmentize(.05);P,I=tri(e);V=[(x,yf(x),z) for x,z in P]+[(x,yf(x)-d,z) for x,z in P];n=len(P);F=[tuple(t) for t in I]
        F=[f if (lambda a,b:a[0]*b[1]-a[1]*b[0])(P[f[1]]-P[f[0]],P[f[2]]-P[f[0]])<0 else f[::-1] for f in F];s=0
        for r in (e.exterior,*e.interiors):
            c=len(r.coords)-1;F+=[(s+i,s+(i+1)%c,n+s+(i+1)%c,n+s+i) for i in range(c)];s+=c
        o=new(name,V,F,m);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();smooth(o,40);out.append(o)
    return out
# ---- headlamps: two projectors in each bowl, a blade under each
for t,y,dz in ((272,237,-.030),(264,276,-.030)):
    (x,yy),=tv((t,y));z=ground_(x,yy)+dz;a=Vector((0,-1,.12)).normalized();c=Vector((x,yy-.012,z));add(cyl("proj",c-a*.055,c,.040,M["black"],20),cyl("lens",c,c+a*.012,.027,M["lamp"],20,.016),cyl("ring",c-a*.004,c+a*.007,.046,M["silver"],24,.031,cap=False))
    add(box("blade",c+Vector((0,-.015,-.045)),(.006,.10,.018),M["silver"],.002,1,(.35,0,0)))
# ---- the nose: a lip along its edge, the blade with the fog lamps, legs, wing, corner grilles
E0=F_NOSE;ye=lambda x:float(np.interp(x,E0[::-1,0],E0[::-1,1])) if x>1e-6 else float(E0[-1,1])
add(loft('inlip',[[tuple(p) for p in G[0][6:43]],[(p[0]*.985,p[1]+.16,p[2]-.004) for p in G[0][6:43]]],M['void']))
def sweep(name,xs,yf,prof,m,caps=False): return loft(name,[[(x,yf(x)+a,z(x) if callable(z) else z) for a,z in prof] for x in xs],m,caps,caps)
bl=np.linspace(0,.70,18);bz=lambda x:.337-.012*(x/.7)**2
add(sweep("blade",bl,ye,[(-.030,lambda x:bz(x)+.006),(-.034,bz),(-.028,lambda x:bz(x)-.012),(.06,lambda x:bz(x)-.010),(.06,lambda x:bz(x)+.018),(-.030,lambda x:bz(x)+.006)],M["paint"]))
fx,fz=.715,bz(.70)+.002;fy=ye(.70)-.02;add(cyl("fog",(fx,fy+.05,fz),(fx,fy-.012,fz),.036,M["silver"],20),cyl("fogl",(fx,fy-.012,fz),(fx,fy-.022,fz),.030,M["lamp"],20,.018),loft("spike",[[(fx+.03,fy+.01,fz+.007),(fx+.03,fy-.004,fz),(fx+.03,fy+.01,fz-.007)],[(fx+.10,fy+.045,fz+.001),(fx+.10,fy+.044,fz),(fx+.10,fy+.045,fz-.001)]],M["silver"]))
sx=np.linspace(0,.852,26);lift=lambda x:-.018*np.clip((x-.50)/.1,0,1);wz=lambda x:.150+float(lift(x))-.012*(x/.85)**2
sy=lambda x:ye(min(x,.85))-.035*(1-(x/.86)**4)
add(sweep("wing",sx,sy,[(.0,wz),(-.012,lambda x:wz(x)-.012),(-.008,lambda x:wz(x)-.030),(.05,lambda x:wz(x)-.036),(.42,lambda x:wz(x)-.036),(.42,lambda x:wz(x)-.020),(.05,lambda x:wz(x)-.004)],M["carbon"],True))
P=spl([(.735,.118),(.700,.175),(.655,.222),(.600,.232),(.505,.232),(.470,.215),(.445,.140)],5,False);r0=[(x,ye(x)+.005-.02*(z>.2),z) for x,z in P];r1=[(x-.01,ye(x)+.24,z+.03) for x,z in P]
cn=loft("canard",[r0,r1],M["paint"]);so=cn.modifiers.new("s","SOLIDIFY");so.thickness=.014;so.offset=0;sel([cn]);bpy.ops.object.modifier_apply(modifier="s");smooth(cn,40);add(cn)
leg=[];y0=ye(0)
for t in np.linspace(0,1,7): x=.030+.062*t**.8;z=.345-.225*t;yy=y0-.012+.030*math.sin(t*math.pi);w,d=.013,.045;leg.append([(x-w,yy,z),(x,yy-.016,z),(x+w,yy,z),(x+w*.8,yy+d,z),(x-w*.8,yy+d,z)])
add(loft("leg",leg,M["paint"],True,True));add(box("grille",(.36,ye(.4)+.33,.235),(.74,.02,.26),M["mesh"]))
for k in range(13): z=.155+k*.0175;xx=.80-.03*abs(k-6)/6;a,b=.585,xx;add(loft("slat",[[(x,ye(min(x,.85))+.095,z),(x,ye(min(x,.85))+.100,z+.008),(x,ye(min(x,.85))+.135,z+.010)] for x in np.linspace(a,b,6)],M["mesh"]))
add(box("dark",(.42,-1.84,.26),(.86,.02,.36),M["void"]),box("dark2",(.35,-2.0,.128),(.70,.40,.008),M["void"]),loft("darkc",[[(x,ye(min(x,.85))+.15,.13),(x,ye(min(x,.85))+.15,.42)] for x in np.linspace(.56,.845,6)],M["void"]))
# ---- the tail
R0=G[-1];yb=lambda x:float(np.interp(abs(x),R0[::-1,0],R0[::-1,1]));face=Polygon([(0,.205),(.55,.215),*[(x,z) for x,_,z in R0],(0,R0[-1][2])]).buffer(0)
lampb=rnd([(.625,.470),(.880,.462),(.905,.60),(.895,.775),(.655,.782),(.628,.70)],.035);mid=Polygon(spl([(-.02,.765),(.30,.762),(.55,.752),(.625,.74),(.612,.60),(.60,.525),(.40,.512),(.20,.500),(-.02,.49)],4,True)).buffer(0);low=rnd([(-.2,.310),(.655,.318),(.668,.385),(-.2,.352)],.012);cen=rnd([(-.2,.18),(.055,.20),(.085,.34),(-.2,.34)],.012)
sh=face.difference(unary_union([lampb,mid,low,cen,rect(-1,0,0,2)]))
add(*slab("tail",sh,yb,.05,M["paint"]));add(*slab("tdark",face.buffer(-.01).difference(rect(-1,0,0,2)),lambda x:yb(x)-.13,.01,M["void"]))
add(*slab("lframe",lampb.buffer(.004).difference(lampb.buffer(-.012)),lambda x:yb(x)+.004,.10,M["carbon"]))
for z,m in ((.695,0),(.545,0)):
    x=.768;y=yb(x)-.035;q=lambda r0,r1,a,b,mm,n=28:cyl("tl",(x,y+a,z),(x,y+b,z),r0,mm,n,r1)
    add(q(.068,.066,-.05,.0,M["black"]),q(.058,.055,.0,.014,M["tail"]),q(.040,.036,.010,.020,M["silver"]),q(.028,.026,.018,.028,M["ind"]),q(.011,.004,.026,.05,M["silver"],12),box("tls",(x,y+.005,z+.075),(.008,.03,.03),M["silver"]))
wr=[]
for x in np.linspace(0,.735,22):
    h=.105*(1-(x/.742)**2.6)**.62+.002;zc=.635+.012*(x/.7)**2;y1=yb(min(x,.9))+.055*(1-(x/.75)**4);wr.append([(x,y1-.15,zc+h*1.02),(x,y1-.02,zc+h),(x,y1,zc+h*.94),(x,y1-.012,zc+h*.84),(x,y1-.055,zc+h*.45),(x,y1-.075,zc),(x,y1-.060,zc-h*.5),(x,y1-.022,zc-h*.86),(x,y1-.014,zc-h*.95),(x,y1-.04,zc-h),(x,y1-.17,zc-h*.9)])
add(loft("ellipse",wr,M["paint"]))
for s in (1,): add(box("flap",(.345,yb(.3)-.115,.793),(.40,.17,.010),M["paint"],.004,2,(-.10,0,0)),box("fh1",(.13,yb(.1)-.12,.800),(.006,.12,.012),M["silver"]),box("fh2",(.55,yb(.5)-.12,.795),(.006,.12,.012),M["silver"]))
ey,ez=yb(0)+.045,.655
BOTH+=[lathe("ex",[(.100,-.16),(.122,-.16),(.128,-.02),(.127,.012),(.121,.018),(.114,.010),(.112,-.10)],M["silver"],40,"Y",(0,ey,ez)),lathe("exb",[(0,-.030),(.113,-.030)],M["void"],40,"Y",(0,ey,ez))]
for s in (1,-1):
    for t in (1,-1): BOTH.append(lathe("pipe",[(.036,-.09),(.0375,.004),(.0425,.006),(.0435,.0),(.043,-.05)],M["pipe"],24,"Y",(s*.0445,ey,ez+t*.0445)))
BOTH+=[lathe("lb",[(0,.016),(.02,.012),(.026,0),(.030,-.03)],M["tail"],20,"Y",(0,yb(0)-.01,.262))]
add(lathe("lbr",[(.026,.004),(.031,.004),(.032,-.03)],M["silver"],20,"Y",(0,yb(0)-.01,.262)))
rf=lathe("refl",[(0,.010),(.6,.008),(1,0)],M["tag"],20,"Y");rf.data.transform(Matrix.Diagonal((.052,1,.022,1)));rf.data.transform(Matrix.Translation((.50,yb(.5)+.001,.245)));add(rf)
BOTH.append(box("plate",(0,yb(0)+.012,.425),(.52,.012,.115),M["carbon"],.004,1));add(tube("man",[(.10,1.96,.40),(.28,1.98,.345),(.46,1.94,.35),(.60,1.80,.38)],.040,M["gold"],10,res=5))
for x in (.18,.36,.54): add(box("fin",(x,yb(x)-.17,.172),(.010,.30,.060),M["paint"],.003,1,(-.12,0,0)))
add(box("diff",(.33,yb(.3)-.19,.205),(.66,.32,.010),M["carbon"],0,1,(-.16,0,0)))
# ---- side: blade in the vent, straps, mirrors, handle
def on(x_,y_):
    a=(np.abs(G[...,1]-x_)+np.abs(G[...,2]-y_)+np.where(N[...,0]>.4,0,9));k=np.unravel_index(np.argmin(a),a.shape);return G[k][0]
(vy,vz),=sv((553,558));vx=on(vy,vz)
def lens(name,c,rx,ry,rz,m,n=14,u=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=u,radius=1);o=bpy.context.object;o.name=name;o.data.transform(Matrix.Diagonal((rx,ry,rz,1)));o.data.transform(Matrix.Translation(c));setm(o,m);smooth(o,60);return o
add(lens("vb",(vx-.004,vy,vz),.010,.185,.007,M["silver"]),lens("vb2",(vx-.002,vy,vz),.013,.075,.015,M["silver"]))
(a,b),=tv((468,228));add(lens("fvb",(a,b,ground_(a,b)+.004),.005,.165,.005,M["silver"],10,6))
for p,h in (((206,628),.058),((895,572),.058)): (y,z),=sv(p);x=on(y,z);add(box("strap",(x+.004,y,z),(.012,.026,h*1.7),M["strap"],.006,2),box("buckle",(x+.010,y,z+.012),(.008,.030,.016),M["silver"],.003,1))
(y,z),=sv((848,487));x=on(y,z);add(box("handle",(x+.002,y,z),(.012,.022,.085),M["silver"],.005,2),box("handle2",(x+.007,y,z-.012),(.008,.012,.045),M["black"],.003,1))
sx_,sy_=.800,-.845;sz=ground_(sx_,sy_)
add(cyl("ms0",(sx_,sy_,sz-.01),(sx_,sy_,sz+.030),.020,M["black"],14),tube("ms",[(sx_,sy_,sz+.02),(sx_+.002,sy_+.002,sz+.09),(sx_+.015,sy_,sz+.135),(sx_+.09,sy_-.02,sz+.150),(sx_+.15,sy_-.02,sz+.150)],.012,M["paint"],8,res=6))
mr=[];mc=(sx_+.235,sy_-.02,sz+.118)
for t in np.linspace(-1,1,17):
    h=.052*(1-abs(t)**2.2)**.8+.0015;L_=.105*(1-abs(t)**2)**.7+.002;x=mc[0]+t*.125;zc=mc[2]+.010*t;mr.append([(x,mc[1]+.030,zc+h),(x,mc[1]-.02,zc+h*1.02),(x,mc[1]-.02-L_*.6,zc+h*.62),(x,mc[1]-.02-L_,zc),(x,mc[1]-.02-L_*.6,zc-h*.62),(x,mc[1]-.02,zc-h*1.02),(x,mc[1]+.030,zc-h)])
add(loft("mir",mr,M["paint"]));gl=[]
for t in np.linspace(-.97,.97,17): h=.047*(1-abs(t)**2.2)**.8+.001;x=mc[0]+t*.120;zc=mc[2]+.010*t;gl.append([(x,mc[1]+.022,zc-h),(x,mc[1]+.022,zc+h)])
add(loft("mirg",gl,M["mirror"]))
# ---- cowl and wiper
o=lens("cowl",(0,-1.70,ground_(0,-1.70)-.006),.068,.185,.040,M["carbon"],20,10);BOTH.append(o);BOTH.append(lens("cowle",(0,-1.745,ground_(0,-1.745)+.034),.022,.034,.006,M["silver"],14,6))
BOTH.append(tube("wiper",[(-.03,-1.55,.835),(-.18,-1.38,.872),(-.40,-1.14,.905)],.0065,M["black"],6));BOTH.append(tube("wiper2",[(-.12,-1.50,.835),(-.30,-1.23,.897),(-.50,-1.02,.905)],.005,M["black"],6))
# ---- under it: wheel houses, floor; behind the seats the motor
for y,z,R in ((YF,ZF+.02,.412),(YR,ZR+.02,.428)):
    pr=[(R*math.cos(t),R*math.sin(t)) for t in np.linspace(-.35,math.pi+.35,22)];add(loft("house",[[(x,y+a,z+b) for a,b in pr] for x in (.50,.70)]+[[(on(y+a,z+b)-.006,y+a,z+b) for a,b in pr]],M["void"]))
    add(new("housew",[(.50,y+a,z+b) for a,b in pr],[tuple(range(len(pr)))],M["void"]))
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
    for s in (1,-1): L+=[box("w",(x+s*.215,y-.02,b+.045),(.075,.50,.12),le,.03,2,(.10,0,0)),box("w2",(x+s*.205,y+.27,b+.30),(.075,.13,.48),le,.03,2,(-.32,0,0)),box("belt",(x+s*.09,y+.245,b+.36),(.045,.012,.42),M["tag"],0,1,(-.32,0,0))]
    return L
I=bucket(.37)+bucket(-.37);z=0
I+=[box("fl",(0,-.25,.15),(1.5,1.55,.02),M["void"]),box("tunnel",(0,-.2,.30),(.19,1.25,.24),fb,.04,3),box("spine",(0,-.42,.445),(.13,.62,.05),sv_,.02,2,(.12,0,0)),box("bulk",(0,.50,.53),(1.10,.05,.70),fb,.02,2,(-.16,0,0)),box("fire",(0,-1.22,.42),(1.5,.03,.56),fb)]
arc=np.linspace(-.66,.66,19)
I+=[loft("dash",[[(x,-1.20+.10*(x/.66)**2,.735),(x,-1.0+.05*(x/.66)**2,.755),(x,-.86,.752),(x,-.815,.735),(x,-.80,.69),(x,-.83,.60),(x,-.90,.52)] for x in arc],le),loft("dasht",[[(x,-.835,.757),(x,-.812,.747),(x,-.800,.722),(x,-.806,.712)] for x in arc],sv_)]
stk=[(0,-.795,.655),(.17,.05,.20)];I+=[box("stack",(0,-.79,.635),(.30,.05,.17),sv_,.018,2,(-.25,0,0)),box("stack2",(0,-.755,.515),(.12,.05,.14),sv_,.018,2,(-.35,0,0)),cyl("start",(0,-.735,.525),(0,-.722,.530),.022,M["tag"],16)]
for k in range(4): I+=[cyl("dial",(-.105+k*.07,-.772,.675),(-.105+k*.07,-.762,.677),.028,sv_,18),cyl("dialf",(-.105+k*.07,-.763,.677),(-.105+k*.07,-.760,.677),.023,M["black"],18)]
for x in (.62,.05,-.05,-.62): I+=[cyl("vent",(x,-.90,.785),(x,-.835,.800),.036,M["carbon"],16),cyl("ventr",(x,-.838,.799),(x,-.826,.802),.039,sv_,16),cyl("ventf",(x,-.828,.801),(x,-.825,.802),.030,M["void"],16)]
I+=[box("clus",(.37,-.80,.735),(.30,.12,.09),sv_,.03,3)]
for s in (1,-1): I+=[cyl("gauge",(.37+s*.068,-.745,.738),(.37+s*.068,-.728,.742),.056,sv_,22),cyl("gaugef",(.37+s*.068,-.730,.742),(.37+s*.068,-.7265,.7425),.049,M["black"],22)]
I+=[box("gate",(0,-.34,.505),(.075,.095,.012),sv_,.004,2,(.12,0,0)),cyl("gl",(0,-.34,.50),(0,-.352,.615),.0065,sv_,10),lens("knob",(0,-.353,.630),.021,.021,.027,sv_,14,8),cyl("lk",(-.03,-.34,.475),(.03,-.34,.475),.016,sv_,12),tube("lk2",[(.0,-.34,.485),(.0,-.18,.455),(.0,.05,.44)],.009,sv_,8)]
for s in (1,-1): I+=[box("kick",(s*.69,-.985,.385),(.42,.02,.47),fb),box("sill",(s*.79,-.24,.150),(.18,1.46,.02),M["void"]),box("card",(s*.80,-.24,.50),(.035,1.12,.42),fb,.015,2),box("cardl",(s*.782,-.24,.56),(.02,.80,.16),le,.008,2),box("arm",(s*.755,-.16,.52),(.06,.50,.045),sv_,.02,2)]
for k,x in enumerate((.27,.37,.45)): I+=[box("pedal",(x,-1.05,.30),(.05,.012,.09),sv_,.004,1,(-.5,0,0))]
for o in I:
    if not o.name.startswith(("dash",)): smooth(o,40)
# ---- everything in its place, the mirrored half, one mesh with the normals of the skin
def finish(o):
    n=o.get("n");me=o.data
    if n is None:
        q=[tuple(c.vector) for c in me.corner_normals]
    else: v=np.array(n).reshape(-1,3);q=[tuple(v[l.vertex_index]) for l in me.loops]
    return q
def twin(o):
    me=o.data.copy();p=bpy.data.objects.new(o.name+"_m",me);bpy.context.scene.collection.objects.link(p);q=np.array(finish(o))
    me.transform(Matrix.Diagonal((-1,1,1,1)));me.flip_normals();at=[]
    for f in me.polygons: at+=list(f.loop_indices)
    # flipping turns the order of the corners round: the first stays
    w=np.empty_like(q)
    for f in o.data.polygons:
        i=list(f.loop_indices);w[i]=q[[i[0]]+i[:0:-1]]
    w[:,0]*=-1;p["l"]=w.ravel().tolist();return p
for o in PARTS:
    for p in o.data.polygons: p.use_smooth=True
W_=[o for o in PARTS if o.name.endswith("_w")]
for o in W_: smooth(o,50)
A=PARTS+HALF;ALL=A+[twin(o) for o in A]+BOTH+I
for o in BOTH: smooth(o,40)
NL=[];names=[]
for o in ALL:
    q=np.array(o["l"]).reshape(-1,3) if o.get("l") is not None else np.array(finish(o));NL.append(q)
    a=o.data.attributes.new("nn","FLOAT_VECTOR","CORNER");a.data.foreach_set("vector",q.astype("f").ravel())
    if "custom_normal" in o.data.attributes: o.data.attributes.remove(o.data.attributes["custom_normal"])
    for e in [a for a in o.data.attributes if a.name=="sharp_face" or a.name=="sharp_edge"]: o.data.attributes.remove(e)
b=join(ALL,"body");b.data.transform(Matrix.Translation((0,0,LIFT)))
def outward(o):
    """Pieces that are only seen from behind are turned round: the game draws a back as lining."""
    from mathutils.bvhtree import BVHTree
    me=o.data;clear=[i for i,m in enumerate(me.materials) if "glass" in m.name];co=[v.co for v in me.vertices];solid=[tuple(p.vertices) for p in me.polygons if p.material_index not in clear];T=BVHTree.FromPolygons(co,solid);g=np.random.default_rng(3);D=g.normal(size=(64,3));D/=np.linalg.norm(D,axis=1)[:,None];D=[Vector(d) for d in D];turn=[]
    up=list(range(len(me.vertices)))
    def root(i):
        while up[i]!=i: up[i]=up[up[i]];i=up[i]
        return i
    for p in me.polygons:
        r=root(p.vertices[0])
        for v in p.vertices[1:]: up[root(v)]=r
    vote={};far=lambda c,d:(lambda q:16 if q is None else .2*q)(T.ray_cast(c,d,3)[3])
    for p in me.polygons:
        if p.material_index in clear or p.area<1e-8: continue
        n=p.normal;c=p.center;a=0
        for k in range(8): d=D[(p.index*5+k)%64];d=d if d.dot(n)>0 else -d;a+=far(c+n*.0015,d)-far(c-n*.0015,-d)
        r=root(p.vertices[0]);vote[r]=vote.get(r,0)+a*p.area
    edge={};vol={}
    for p in me.polygons:
        q=p.vertices;r=root(q[0]);vol[r]=vol.get(r,0)+p.center.dot(p.normal)*p.area
        for a,b in zip(q,list(q[1:])+[q[0]]): e=edge.setdefault(r,{});k=(min(a,b),max(a,b));e[k]=e.get(k,0)+1
    for r,e in edge.items():
        if all(v==2 for v in e.values()): vote[r]=vol[r]      # a closed body has its volume to go by
    turn=[p.index for p in me.polygons if vote.get(root(p.vertices[0]),0)<0]
    bm=bmesh.new();bm.from_mesh(me);bm.faces.ensure_lookup_table();y=bm.loops.layers.float_vector.get("nn")
    for i in turn:
        f=bm.faces[i];f.normal_flip()
        if y:
            for l in f.loops: l[y]=-l[y]
    bm.to_mesh(me);bm.free();print(o.name,"turned",len(turn),"of",len(me.polygons))
def normals(o):
    a=o.data.attributes["nn"];q=np.empty(len(o.data.loops)*3,"f");a.data.foreach_get("vector",q);o.data.attributes.remove(a);o.data.normals_split_custom_set(q.reshape(-1,3).tolist())
for p in b.data.polygons: p.use_smooth=True
outward(b);normals(b);print("body",ntri(b),bb(b))
# ---- wheels: tyre, bright lip, dark ring with ten windows, eleven thin spokes, lock in the middle, disc and calliper
def tyre(R,w,rr,m,n=48):
    p=[(rr-.012,-.40*w),(rr+.006,-.47*w),(rr+.03,-.5*w),(R-.022,-.488*w),(R-.004,-.43*w),(R,-.36*w)]
    for c in (-.2,0,.2): p+=[(R,(c-.028)*w),(R-.007,(c-.02)*w),(R-.007,(c+.02)*w),(R,(c+.028)*w)]
    p+=[(r,-x) for r,x in p[5::-1]];return lathe("t",p,m,n,"X",(0,0,0),45)
def wheel(R,w,rr,s,front):
    f=w*.5;L=[tyre(R,w,rr,M["tread"]),lathe("lip",[(rr-.014,f-.035),(rr-.012,f-.012),(rr+.004,f-.006),(rr+.006,f-.022)],M["alloy"],48,"X"),lathe("barrel",[(rr-.012,f-.03),(rr-.016,-f+.03),(rr,-f+.02)],M["rim"],40,"X")]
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
        for r,wd,x in ((.050,.0125,f-.058),(ri*.55,.0070,f-.052),(ri-.004,.0085,dish(ri)+.004)): R_.append([(x-.022,-wd*.6,r),(x-.004,-wd,r),(x+.004,0,r),(x-.004,wd,r),(x-.022,wd*.6,r)])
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
uvatlas(b);RES=1024;L0=RES-26   # the last columns of the picture hold the panel line: across it, 1 pixel is half a millimetre
me=b.data;u=np.empty(len(me.loops)*2,"f");me.uv_layers[0].uv.foreach_get("vector",u);u=u.reshape(-1,2);u[:,0]*=(L0-26)/RES
z=np.empty(len(me.vertices),"f");me.attributes["ln"].data.foreach_get("value",z);v=np.empty(len(me.loops),"i");me.loops.foreach_get("vertex_index",v)
for q in me.polygons:
    if me.materials[q.material_index].name=="paintline":
        for i in q.loop_indices: u[i]=((L0+np.clip(z[v[i]],-1,1)*15)/RES,.5)
me.uv_layers[0].uv.foreach_set("vector",u.ravel());st=steering((.37,-.52,.665+LIFT),.165,math.radians(-68),mat("steer",(.03,.03,.03),.6))
if os.environ.get("BLEND"): bpy.ops.wm.save_as_mainfile(filepath=os.environ["BLEND"])
if not os.environ.get("PEEK"):
    bake_wear(b,"utopia",RES,.35,amount=.5);x=np.abs(np.arange(RES)+.5-L0);k=np.clip((x-3.2)/2.4,0,1);g=(.02+.98*k)*(1-.12*np.clip(1-(x-3)/9,0,1))
    for n,c in (("col",np.stack([g]*3,1)),("arm",np.stack([.35+.65*k,.8-.62*k,.25*k],1))):
        im=bpy.data.images.load(f"{OUT}/utopia_{n}.png");a=np.empty(RES*RES*4,"f");im.pixels.foreach_get(a);a=a.reshape(RES,RES,4);a[:,L0-24:,:3]=c[L0-24:];im.pixels.foreach_set(a.ravel());im.save()
    export(OUT+"/utopia.glb",[b,st]+V)
