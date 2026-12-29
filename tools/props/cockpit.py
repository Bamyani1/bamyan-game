"""What the driver of the four cars of the typed words has before him: steering wheels, housings of the instruments, screens and knobs. Everything is made here, nothing is taken from a model.
A frame looks at the driver: x to his right, y up, z towards him. The faces of the instruments are drawn by the game (src/vehicles/gauges.ts) on the panels that lie in the node of the steering wheel."""
import bpy,math,numpy as np
from mathutils import Matrix,Vector
from shapely.geometry import Polygon,box as rect
from lib import new,weld,smooth,setm,join,box,cyl,tube,mat
from skin import loft,rnd
R_=math.radians
def frame(c,pitch,yaw=0):
    """pitch: how far it looks up, yaw: how far it is turned to his left"""
    a,b=R_(pitch),R_(yaw);n=Vector((-math.sin(b)*-math.cos(a),math.cos(a)*math.cos(b),math.sin(a)));x=Vector((-math.cos(b),math.sin(b),0));y=n.cross(x)
    return Matrix.Translation(c)@Matrix((x,y,n)).transposed().to_4x4()
def put(l,F):
    for o in l: o.data.transform(F)
    return l
def aim(eye,W,r,k,y):
    """where a panel at the depth y is seen through the wheel, k of its radius above the hub, and how far it must look up"""
    p=W@Vector((0,k*r,0));e=Vector(eye);d=p-e;t=(y-e.y)/d.y;return e+d*t,math.degrees(math.atan2(-d.z,-d.y))
def oval(w,h,n=2.6,k=28): return [(math.copysign(abs(math.cos(t))**(2/n),math.cos(t))*w/2,math.copysign(abs(math.sin(t))**(2/n),math.sin(t))*h/2) for t in np.linspace(0,2*math.pi,k,endpoint=False)]
def poly(p,r): return [tuple(q) for q in rnd(p,r).exterior.coords][:-1]
def slot(w,h,r,x=0,y=0): return poly([(x-w/2,y-h/2),(x+w/2,y-h/2),(x+w/2,y+h/2),(x-w/2,y+h/2)],r)
def solid(name,R,m,a=40):
    """rings of points, the first and the last closed with a lid"""
    k=len(R[0]);V=[tuple(p) for r in R for p in r];F=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for i in range(len(R)-1) for j in range(k)]+[tuple(range(k))[::-1],tuple(range((len(R)-1)*k,len(R)*k))]
    o=new(name,V,F,m);weld(o,1e-6,True);smooth(o,a);return o
def pad(name,P,z0,z1,m,edge=.006,dome=0):
    """a cushion with the outline P"""
    P=np.array(P);c=(P.min(0)+P.max(0))/2;q=P-c;s=np.linalg.norm(q,axis=1).mean();R=[]
    for d,z in ((0,z0),(0,z1-edge),(edge*.3,z1-edge*.3),(edge,z1),*(((s*.45,z1+dome*.75),(s*.8,z1+dome)) if dome else ())): R.append([(*(c+q*(1-d/s)),z) for q in q])
    return solid(name,R,m,50)
def shell(name,P,d,z0,z1,m,slope=0,edge=.004):
    """a wall d thick along the outline P from z0 to z1; with slope the upper edge comes further forward"""
    P=np.array(P);c=(P.min(0)+P.max(0))/2;R=[]
    for p in P:
        q=p-c;l=np.linalg.norm(q);i=c+q*(1-d/l);z=z1+slope*q[1];g=c+q*(1-edge/l);h=c+q*(1-(d-edge)/l);R.append([(*p,z0),(*p,z-edge),(*g,z),(*h,z),(*i,z-edge),(*i,z0)])
    k=6;n=len(R);V=[p for r in R for p in r];F=[(i*k+j,i*k+(j+1)%k,((i+1)%n)*k+(j+1)%k,((i+1)%n)*k+j) for i in range(n) for j in range(k)]
    o=new(name,V,F,m);weld(o,1e-6,True);smooth(o,50);return o
def ring(name,r,w,z0,z1,m,n=36): return shell(name,[(math.cos(t)*r,math.sin(t)*r) for t in np.linspace(0,2*math.pi,n,endpoint=False)],w,z0,z1,m,0,min(w,.004)*.4)
def at(o,x,y,z=0): o.data.transform(Matrix.Translation((x,y,z)));return o
def spoke(name,P,m,t=.008):
    """points (x, y, z, width) along a flat arm"""
    R=[]
    for i,(x,y,z,w) in enumerate(P):
        a,b=P[max(0,i-1)],P[min(len(P)-1,i+1)];d=np.array((b[0]-a[0],b[1]-a[1]));d/=np.linalg.norm(d);s=np.array((-d[1],d[0]));R.append([(x+s[0]*u*w/2,y+s[1]*u*w/2,z+v*t/2) for u,v in ((-1,-.5),(-1,.35),(-.86,1),(.86,1),(1,.35),(1,-.5),(.86,-1),(-.86,-1))])
    return solid(name,R,m,30)
def rim(r,seg,flat=0,fat=.0145,grip=.003,n=72,k=12,thread=None):
    """seg: (from, to, material) in degrees, 0 on the right, 90 at the top; flat: how far down the straight lower side lies, as a share of r"""
    def Q(a):
        if flat and math.sin(a)<-.3: h=flat*r/-math.sin(a);return -math.log(math.exp(-r*400)+math.exp(-h*400))/400
        return r
    def f(a): t=math.degrees(math.asin(math.sin(a)));return fat+grip*(math.exp(-((t-34)/9)**2)+.55*math.exp(-((t+8)/20)**2))
    out=[]
    for a0,a1,m in seg:
        c=max(2,round((a1-a0)/360*n));R=[];T=[]
        for i in range(c+1):
            a=R_(a0+(a1-a0)*i/c);u=np.array((math.cos(a),math.sin(a)));q=Q(a);w=f(a);R.append([(*(u*(q+w*math.cos(t))),w*1.12*math.sin(t)) for t in np.linspace(0,2*math.pi,k,endpoint=False)]);T.append((*(u*(q-w*1.0)),.001))
        o=solid("rim",R,m,60) if a1-a0<359 else None
        if o is None:
            R=R[:-1];V=[p for l in R for p in l];l=len(R);o=new("rim",V,[(i*k+j,i*k+(j+1)%k,((i+1)%l)*k+(j+1)%k,((i+1)%l)*k+j) for i in range(l) for j in range(k)],m);weld(o,1e-6,True);smooth(o,60)
        out.append(o)
        if thread and a1-a0>40: out.append(tube("thread",T,.0011,thread,6))
    return out
def button(x,y,z,r,m,m2=None): return [cyl("bt",(x,y,z-.012),(x,y,z),r,m,18)]+([cyl("bf",(x,y,z-.002),(x,y,z+.0008),r*.72,m2,18)] if m2 else [])
def paddles(r,m,h=.115,w=.026): return [pad("paddle",[(s*x,y) for x,y in poly([(r*.80-w/2,-h*.50),(r*.80+w*.35,-h*.46),(r*.80+w/2,h*.40),(r*.80+w*.1,h*.58),(r*.80-w/2,h*.45)],.007)],-.046,-.040,m,.002) for s in (1,-1)]
def brushed(): return mat("brushed",(.30,.30,.31),.34,1)
def badge(w,h,m,m2,z,y=0,n=2.0): return [pad("bdg",[(a,b+y) for a,b in oval(w,h,n,24)],z-.006,z+.0018,m,.0015),pad("bdi",[(a,b+y) for a,b in oval(w*.84,h*.80,n,24)],z-.006,z+.0026,m2,.001)]
def wheel(parts,F,panels):
    """the node the game turns; use: for every panel where it lies in the space of the game, how far it looks up and how far it is turned"""
    st=join(parts,"steering_wheel");st.matrix_world=F;st["use"]=[float(round(v,4)) for c,p,y in panels for v in (c[0],c[2],-c[1],R_(p),R_(y))];return st
def bugatti_wheel(M,r=.172):
    le,sv,ca=M["inner"],brushed(),M["carbon"];th=M["thread"]
    L=rim(r,[(-62,62,le),(62,118,ca),(118,242,le),(242,298,sv)],.93,.0145,.0032,thread=th)
    for s in (1,-1):
        L+=[spoke("arm",[(s*.036,.010,.004,.062),(s*.085,.013,-.001,.050),(s*.130,.012,-.004,.036),(s*(r-.002),.010,-.002,.032)],sv,.012),spoke("armi",[(s*.060,.013,.008,.034),(s*.098,.014,.0045,.030),(s*.142,.012,.0015,.018)],ca,.006),
            spoke("low",[(s*.020,-.030,.004,.026),(s*.030,-.085,-.002,.016),(s*.044,-r*.93,-.002,.016)],sv,.010)]
        L+=button(s*.073,-.034,.010,.0165,sv,M["red"] if s>0 else M["black"])+[box("bk",(s*(.088+i*.017),.014,.012),(.011,.009,.003),M["black"],.001,1) for i in range(3)]+[spoke("bs",[(s*.040,-.022,.002,.020),(s*.073,-.034,.001,.030)],sv,.009)]
    return L+[pad("hub",oval(.108,.094,2.5),-.020,.016,le,.010,.006),shell("hubr",oval(.114,.100,2.5),.004,-.010,.009,sv)]+badge(.044,.023,sv,M["red"],.0225)+paddles(r,ca)+[cyl("neck",(0,0,-.075),(0,0,-.015),.036,le,20)]
def urus_wheel(M,r=.182):
    le,bk,sv=M["inner"],M["black"],brushed();th=M["thread"]
    L=rim(r,[(-58,58,le),(58,122,bk),(122,238,le),(238,302,bk)],.86,.0165,.0035,thread=th)
    for s in (1,-1):
        L+=[spoke("arm",[(s*.040,.004,.004,.070),(s*.090,.008,.000,.060),(s*.135,.010,-.004,.048),(s*(r-.002),.008,-.002,.044)],bk,.014),spoke("edge",[(s*.045,-.028,.010,.006),(s*.100,-.024,.006,.006),(s*.158,-.016,.002,.005)],sv,.006),spoke("edg2",[(s*.050,.038,.009,.005),(s*.100,.038,.006,.005),(s*.156,.032,.002,.005)],sv,.006),
            spoke("low",[(s*.014,-.040,.004,.024),(s*.022,-.095,-.001,.015),(s*.030,-r*.86,-.002,.018)],sv,.010)]
        L+=[box("bk",(s*(.082+i*.022),.008,.009-i*.002),(.016,.026,.004),M["void"],.0015,1) for i in range(3)]+[box("tg",(s*(.082+i*.022),.008,.0125-i*.002),(.006,.020,.004),sv,.001,1) for i in range(3)]
    return L+[pad("hub",poly([(-.052,.036),(-.034,.050),(.034,.050),(.052,.036),(.046,-.030),(.022,-.052),(-.022,-.052),(-.046,-.030)],.012),-.022,.018,le,.010,.005)]+[pad("bdg",poly([(-.013,.012),(0,.016),(.013,.012),(.011,-.010),(0,-.019),(-.011,-.010)],.003),.016,.0250,M["gold"],.002)]+paddles(r,bk,.165,.030)+[cyl("neck",(0,0,-.080),(0,0,-.018),.040,le,20)]
def utopia_wheel(M,r=.168):
    le,sv=M["leather"],brushed();th=M["thread"];L=rim(r,[(-180,180,M["inner"])],0,.0130,.0022,thread=th)
    for a in (8,172,270):
        c,s=math.cos(R_(a)),math.sin(R_(a));g=lambda u,v:(c*u-s*v,s*u+c*v)
        for t in (1,-1): L.append(spoke("arm",[(*g(.036,t*.014),.004,.010),(*g(.095,t*.0125),-.003,.0085),(*g(r-.004,t*.017),-.001,.012)],sv,.011))
        L+=[spoke("tie",[(*g(d,-.013),-.001,.007),(*g(d,.013),-.001,.007)],sv,.008) for d in (.075,.112)]+[spoke("clip",[(*g(r-.0145,-.030),.0,.006),(*g(r-.0135,0),.0,.008),(*g(r-.0145,.030),.0,.006)],sv,.020)]
    L+=[pad("hub",oval(.092,.092,2,32),-.020,.010,sv,.004),pad("huc",oval(.070,.070,2,32),.004,.017,le,.006,.005)]+[cyl("bo",(math.cos(t)*.0405,math.sin(t)*.0405,.004),(math.cos(t)*.0405,math.sin(t)*.0405,.0125),.0030,M["refl"],6) for t in np.linspace(0,2*math.pi,12,endpoint=False)]+badge(.034,.020,sv,M["refr"],.0225)
    for s in (1,-1): L+=button(s*.066,-.040,.006,.0085,sv,M["black"])+[spoke("bs",[(s*.034,-.022,.000,.012),(s*.066,-.040,-.001,.016)],sv,.007)]
    return L+paddles(r,sv,.13,.018)+[cyl("neck",(0,0,-.075),(0,0,-.012),.030,sv,20)]
def patrol_wheel(M,r=.190):
    le,fb,sv=M["black"],M["inner"],brushed();L=rim(r,[(-180,180,le)],0,.0140,.0026)
    for s in (1,-1): L+=[spoke("arm",[(s*.060,.012,.000,.052),(s*.110,.022,-.004,.038),(s*(r-.003),.026,-.003,.034)],fb,.016),spoke("low",[(s*.045,-.040,.000,.044),(s*.080,-.095,-.004,.030),(s*.110,-.153,-.003,.030)],fb,.016)]
    return L+[pad("hub",poly([(-.085,.050),(.085,.050),(.098,.012),(.074,-.052),(.040,-.076),(-.040,-.076),(-.074,-.052),(-.098,.012)],.022),-.026,.022,fb,.012,.008),shell("hubl",poly([(-.076,.042),(.076,.042),(.086,.010),(.066,-.045),(.036,-.066),(-.036,-.066),(-.066,-.045),(-.086,.010)],.020),.003,.010,.0248,le,0,.001)]+badge(.036,.030,sv,le,.0285,.004)+[cyl("neck",(0,0,-.090),(0,0,-.022),.040,fb,20)]
def stalks(F,m,m2,n=2):
    """indicator on his left, wiper on his right, behind the wheel; they do not turn with it"""
    L=[]
    for s in (-1,1)[:n]: L+=[tube("stalk",[(s*.03,-.010,-.066),(s*.10,.000,-.060),(s*.155,.012,-.052)],.0062,m,8),tube("stip",[(s*.135,.0075,-.0552),(s*.168,.0148,-.050)],.0085,m2,8)]
    return put(L+[box("shroud",(0,-.012,-.105),(.084,.090,.110),m,.020,3)],F)
def band(name,X,prof,m):
    """a dashboard: prof(x) gives the (y, z) of one strip of it, from the windscreen down to the knees"""
    return loft(name,[[(x,*q) for q in prof(x)] for x in X],m)
def side(name,P,w,m,bevel=.010):
    """a block w wide, seen from the side: P are its corners (y, z)"""
    o=new(name,[(s*w/2,*p) for s in (1,-1) for p in P],[tuple(range(len(P))),tuple(range(len(P),2*len(P)))[::-1]]+[(i,i+len(P),(i+1)%len(P)+len(P),(i+1)%len(P)) for i in range(len(P))],m);weld(o,1e-6,True)
    b=o.modifiers.new("b","BEVEL");b.width=bevel;b.segments=3;b.limit_method="ANGLE";bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.modifier_apply(modifier="b");smooth(o,40);return o
def knob(x,y,r,h,m,face): return [at(ring("kn",r,r*.20,-.004,h,m,24),x,y),cyl("kf",(x,y,-.004),(x,y,h-.0035),r*.92,face,20)]
def vent(P,m,m2,slats=2):
    """an air vent with the outline P: frame, dark hole, slats"""
    Q=np.array(P);w,h=(Q.max(0)-Q.min(0));return [shell("vfr",P,.0045,-.020,.006,m),pad("vho",[(x*.97,y*.95) for x,y in P],-.022,-.012,m2,.001)]+[box("vsl",(0,(i-(slats-1)/2)*h/(slats+1),-.003),(w*.90,.0022,.012),m2) for i in range(slats)]+[box("vkn",(0,0,.001),(.012,h*.42,.008),m,.002,2)]
def door(s,x,y,z,m,m2,mesh,r=.075,grip=.16):
    """on the inside of a door: a loudspeaker with its ring, and a handle"""
    F=Matrix.Translation((x,y,z))@Matrix(((0,0,-s),(1,0,0),(0,1,0))).to_4x4();g=[at(ring("spr",r,.007,-.004,.006,m,28),0,0),pad("spk",oval(r*1.86,r*1.86,2,28),-.004,.002,mesh,.001,.003)]
    return put(g,F)+[tube("grip",[(x-s*.004,y+.30,z+.20),(x-s*.034,y+.315,z+.205),(x-s*.034,y+.30+grip,z+.215),(x-s*.004,y+.315+grip,z+.215)],.0075,m2,10,False,4)]
