"""Open two-seat buggy. Frame, panels, suspension and load are made here; engine, seats and steering wheel come from war.glb, the wheels from sand.glb (docs/credits/v3_vehicles.json).
Then: finish.mjs build/buggy.glb buggy.glb '{"tex":{"*":{"col":"buggy_col.png","arm":"buggy_arm.png"}},"skip":["kit","engine","seat_leather","steer"],"skipEnd":"_own","keepUv":true,"max":1024}'
Points are in game space: x left, y up, z forward."""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils.bvhtree import BVHTree
reset()
P=lambda x,y,z:(x,-z,y)
pt=mat("paint",(.62,.60,.55),.42,.1);tb=mat("frame",(.028,.027,.026),.5,.35);sh=mat("sheet",(.30,.30,.29),.55,.7);dk=mat("dark",(.03,.03,.03),.7);rb=mat("rubber",(.018,.018,.018),.9);st=mat("steelpart",(.33,.32,.30),.42,.85)
sp=mat("spring",(.62,.075,.02),.4,.1);cv=mat("cover",(.78,.55,.07),.5);ln=mat("headlight",(.8,.8,.78),.12);tl=mat("taillight",(.35,.02,.015),.25);ind=mat("indicator",(.7,.28,.03),.3);can=mat("can",(.10,.13,.07),.6,.1);wd=mat("handle",(.30,.19,.10),.8);rope=mat("rope",(.36,.28,.17),.95);kit=mat("kit",(1,1,1),.85)
B=[]                                    # plain coloured parts, get one baked sheet
K=[]                                    # parts with a picture from kit.webp
R=.021
def both(f):
    for s in (1,-1): f(s)
def pipe(pts,r=R,m=tb,n=8,bend=.05):
    """tube with rounded corners"""
    q=[Vector(P(*p)) for p in pts];o=[q[0]]
    for a,b,c in zip(q,q[1:],q[2:]):
        u=(a-b);v=(c-b);d=min(bend,u.length*.45,v.length*.45)
        if u.angle(v)>3.0: o.append(b);continue
        s,e=b+u.normalized()*d,b+v.normalized()*d
        o+=[s.lerp(b,t).lerp(b.lerp(e,t),t) for t in (0,.33,.67,1)]
    o.append(q[-1]);t=tube("t",o,r,m,n);smooth(t,60);B.append(t);return t
def bar(a,b,r=R,m=tb,n=8): return pipe([a,b],r,m,n)
def boxg(c,s,m,bev=.008,rot=(0,0,0),seg=2):
    o=box("b",P(*c),(s[0],s[2],s[1]),m,bev,seg,rot);smooth(o,40);B.append(o);return o
def cylg(a,b,r,m,n=16,r2=None,to=None):
    o=cyl("c",P(*a),P(*b),r,m,n,r2);smooth(o,40);(B if to is None else to).append(o);return o
def plate(pts,m,t=.004):
    """flat sheet through points, with thickness"""
    o=new("p",[P(*p) for p in pts],[list(range(len(pts)))],m);s=o.modifiers.new("s","SOLIDIFY");s.thickness=t;s.offset=0;sel([o]);bpy.ops.object.modifier_apply(modifier="s");B.append(o);return o
def pic(pts,u0,v0,u1,v1):
    """painted board: corners top front, top rear, bottom rear, bottom front; picture box in the sheet, y down"""
    o=new("k",[P(*p) for p in pts],[(0,1,2,3)],kit,[(u0,1-v0),(u1,1-v0),(u1,1-v1),(u0,1-v1)]);K.append(o);return o
# ---- frame
FH=[(.52,.36,.56),(.60,.60,.56),(.575,.98,.45),(.50,1.62,.06)]       # front hoop, half
MH=[(.53,.36,-.50),(.60,.60,-.50),(.60,1.12,-.50),(.50,1.64,-.44)]   # main hoop, half
def side(s):
    m=lambda q:[(x*s,y,z) for x,y,z in q]
    pipe(m([(.24,.42,1.52),(.36,.36,1.05),(.52,.36,.56),(.53,.36,-.50),(.36,.38,-1.0),(.30,.46,-1.62)]))
    pipe(m([(.24,.62,1.62),(.36,.66,1.10),(.60,.58,.56),(.60,.58,-.50),(.44,.80,-1.0),(.33,.70,-1.66)]))
    pipe(m([(.33,.74,-1.66),(.42,1.04,-1.02),(.50,1.64,-.44),(.50,1.62,.06)]))     # rear stay and roof rail
    pipe(m([(.36,.66,1.10),(.33,.96,1.24),(.24,.62,1.62)]))                         # tower of the front spring
    bar((.575*s,.98,.45),(.33*s,.96,1.24),R*.85)
    bar((.42*s,1.04,-1.02),(.60*s,.62,-.50),R*.85);bar((.36*s,.38,-1.0),(.44*s,.80,-1.0),R*.85);bar((.44*s,.80,-1.0),(.42*s,1.04,-1.02),R*.85)
    bar((.52*s,.36,.56),(.36*s,.66,1.10),R*.8);bar((.36*s,.36,1.05),(.36*s,.66,1.10),R*.8);bar((.24*s,.42,1.52),(.24*s,.62,1.62),R*.8)
    bar((.53*s,.36,.03),(.60*s,.58,.03),R*.8)
    bar((.36*s,.36,1.05),(.24*s,.62,1.62),R*.7)
both(side)
def hoop(h):
    q=[(-x,y,z) for x,y,z in h][::1]+h[::-1];pipe(q,R*1.05,bend=.09)
hoop(FH);hoop(MH)
for y,z,w in ((.98,.45,.575),(1.12,-.50,.60),(.36,.56,.52),(.36,-.50,.53),(.36,1.05,.36),(.42,1.52,.24),(.62,1.62,.24),(.96,1.24,.33),(1.04,-1.02,.42),(.38,-1.0,.36),(.46,-1.62,.30),(.72,-1.66,.33)): bar((-w,y,z),(w,y,z),R*.85)
bar((-.60,1.12,-.50),(.50,1.64,-.44),R*.8);bar((.50,1.62,.06),(0,1.64,-.44),R*.7);bar((-.50,1.62,.06),(0,1.64,-.44),R*.7)
# welded gussets where the main tubes meet
for s in (1,-1):
    for p,a,b in (((.50,1.64,-.44),(0,-.09,-.008),(0,0,.09)),((.50,1.62,.06),(.012,-.08,.05),(0,0,-.09)),((.60,.58,-.50),(0,.09,0),(0,0,.09)),((.60,.58,.56),(0,.09,-.03),(0,0,-.09))):
        q=Vector(p);u=Vector(a);v=Vector(b);plate([((q.x)*s,q.y,q.z),((q+u).x*s,(q+u).y,(q+u).z),((q+v).x*s,(q+v).y,(q+v).z)],tb,.006)
# bull bar, skid plate, tail bar
pipe([(-.24,.42,1.52),(-.34,.40,1.70),(.34,.40,1.70),(.24,.42,1.52)],R,bend=.08);pipe([(-.24,.62,1.62),(-.30,.66,1.74),(.30,.66,1.74),(.24,.62,1.62)],R,bend=.08)
for s in (1,-1): bar((.17*s,.40,1.70),(.17*s,.66,1.74),R*.8)
plate([(-.34,.39,1.69),(.34,.39,1.69),(.25,.36,1.04),(-.25,.36,1.04)],sh,.006)
pipe([(-.30,.46,-1.62),(-.40,.50,-1.82),(.40,.50,-1.82),(.30,.46,-1.62)],R,bend=.09)
# ---- sheet metal: floor, fire walls, bonnet, side panels
plate([(-.52,.352,.56),(.52,.352,.56),(.53,.352,-.50),(-.53,.352,-.50)],sh);plate([(-.36,.352,1.05),(.36,.352,1.05),(.52,.352,.56),(-.52,.352,.56)],sh)
plate([(-.53,.36,-.485),(.53,.36,-.485),(.58,.80,-.485),(-.58,.80,-.485)],sh);plate([(-.36,.38,1.04),(.36,.38,1.04),(.35,.64,1.08),(-.35,.64,1.08)],sh)
boxg((0,.47,-.02),(.17,.20,1.0),sh,.02)                                       # tunnel
def bonnet():
    n,k=26,15;V=[];F=[]
    for i in range(n+1):
        t=i/n;z=.50+t*1.08;e=math.sqrt(max(0,1-max(0,(t-.80)/.20)**2.2))
        w=(.545*(1-t)+.27*t)*(.55+.45*e);b=.60+.04*math.sin(t*math.pi)+.03*t;h=(.985-.60)*(1-t)**.72+.055*(1-t)+.13*t;h*=.18+.82*e
        for j in range(k+1):
            a=math.pi*j/k;c,s=math.cos(a),math.sin(a);x=w*math.copysign(abs(c)**.62,c);y=b+h*abs(s)**.62
            y+=.012*math.exp(-(x/.055)**2)*e*(1-t)                            # raised middle
            V.append(P(x,y,z))
    for i in range(n):
        for j in range(k): a=i*(k+1)+j;F.append((a,a+1,a+k+2,a+k+1))
    F.append(list(range(n*(k+1),(n+1)*(k+1)))[::-1])
    o=new("bonnet",V,F,pt);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free();smooth(o,42);B.append(o);return o
bonnet()
# rolled lip along the cockpit side of the bonnet, and the catches that hold it down
pipe([(-.545,.60,.50),(-.53,.86,.50),(-.42,.965,.50),(0,1.045,.50),(.42,.965,.50),(.53,.86,.50),(.545,.60,.50)],.011,rb,6,.12)
for s in (1,-1):
    for z in (.78,1.12): x=.545-.245*(z-.5);boxg((s*x,.70,z),(.02,.07,.028),dk,.004)
def flank(s):
    q=[(.545,.565,.53),(.545,.565,-.47),(.522,.372,-.47),(.522,.372,.53)];x=lambda e:[(s*(a+e),b,c) for a,b,c in q]
    plate(x(0),pt,.006)
    a=[(s*(.545-.023*k+.006),.565-.193*k,z) for k,z in ((.10,.47),(.10,-.41),(.90,-.41),(.90,.47))]
    pic(a if s>0 else [a[1],a[0],a[3],a[2]],0,.625,.5,.75)                    # "safar ba khair", reads right on both sides
both(flank)
# a painted border across the bonnet, laid just above it
def band():
    n=14;V=[];U=[];F=[];z0,z1=.545,.665
    o0=[o for o in B if o.name.startswith("bonnet")][0]
    bm=bmesh.new();bm.from_mesh(o0.data);T=BVHTree.FromBMesh(bm)
    for j in range(2*n+1):
        for z in (z0,(z0+z1)/2,z1):
            x=-.40+.80*j/(2*n);h=T.ray_cast(Vector(P(x,1.5,z)),Vector((0,0,-1)));V.append(tuple(h[0]+h[1]*.004));U.append((.125+.75*j/(2*n),1-(.0 if z==z1 else .0625 if z!=z0 else .125)))
    for j in range(2*n):
        for i in range(2): a=j*3+i;F.append((a,a+3,a+4,a+1))
    o=new("band",V,F,kit,U);smooth(o,60);K.append(o);bm.free()
def louvres():
    """slits for warm air and the seam of the lid"""
    bm=bmesh.new();bm.from_mesh([o for o in B if o.name.startswith("bonnet")][0].data);T=BVHTree.FromBMesh(bm);h=lambda x,z:T.ray_cast(Vector(P(x,1.5,z)),Vector((0,0,-1)))[0].z
    for s in (1,-1):
        for i in range(5):
            z=.76+i*.055;x0,x1=.09*s,.23*s;V=[(x0,h(x0,z)+.002,z),(x1,h(x1,z)+.002,z),(x1,h(x1,z+.03)+.015,z+.03),(x0,h(x0,z+.03)+.015,z+.03)];plate(V,pt,.003);plate([(x,y-.010*(k>1),q-.003*(k>1)) for k,(x,y,q) in enumerate(V)],dk,.001)
        q=[(.30*s-.04*s*t,h(.30*s-.04*s*t,.70+.62*t)+.002,.70+.62*t) for t in (0,.25,.5,.75,1)];pipe(q,.004,dk,5,.03)
    q=[(x,h(x,1.32)+.002,1.32) for x in (-.26,-.17,-.08,0,.08,.17,.26)];pipe(q,.004,dk,5,.03);bm.free()
band();louvres()
# ---- dashboard, gear lever, pedals
boxg((0,.90,.485),(1.02,.15,.05),dk,.02);boxg((0,.985,.45),(1.04,.018,.14),dk,.006)
pic([(.18,.955,.4585),(.47,.955,.4585),(.47,.845,.4585),(.18,.845,.4585)][::1],.25,.25,0,.375)
for x in (-.12,-.05,.02): cylg((x,.90,.462),(x,.90,.445),.011,st,10)
cylg((.30,.90,.47),(.30,.94,.30),.017,dk,10)                                 # column
cylg((0,.56,.10),(.03,.80,.03),.008,st,8);o=prim("uv_sphere","k",rb,segments=12,ring_count=8,radius=.026,location=P(.03,.81,.027));smooth(o,60);B.append(o)
cylg((-.05,.56,-.12),(-.05,.66,.02),.010,st,8);cylg((-.05,.62,-.036),(-.05,.67,.034),.015,rb,8)      # hand brake
for x in (.20,.30,.40): boxg((x,.52,.86),(.055,.075,.012),rb,.004,(-.5,0,0));cylg((x,.50,.87),(x,.70,.95),.006,st,6)
# ---- lamps
def lamp(x,y,z,r,cover):
    cylg((x,y,z-.055),(x,y,z),r*.62,tb if cover else st,20,r*1.02);o=lathe("l",[(r*1.05,-.012),(r*1.06,.006),(r*.97,.012)],dk if cover else st,20,"Y",P(x,y,z));B.append(o)
    e=lathe("l",[(0,.026),(r*.5,.022),(r*.85,.012),(r*.97,.002)],cv if cover else ln,20,"Y",(0,0,0));e.data.transform(Matrix.Scale(-1,4,(0,1,0)));e.data.flip_normals();e.data.transform(Matrix.Translation(P(x,y,z)));B.append(e)
for s in (1,-1):
    lamp(.235*s,.80,1.60,.088,False);bar((.235*s,.66,1.66),(.235*s,.74,1.58),.012);cylg((.235*s,.80,1.55),(.235*s,.70,1.56),.012,tb,8)
    for x in (.13,.36): lamp(x*s,1.70,.10,.068,True);cylg((x*s,1.62,.06),(x*s,1.68,.07),.010,tb,8)
    cylg((.345*s,.70,1.56),(.345*s,.70,1.615),.026,ind,12);boxg((.30*s,.66,-1.70),(.085,.06,.035),tl,.008);boxg((.215*s,.66,-1.70),(.05,.06,.035),ind,.008)
bar((-.50,1.62,.06),(.50,1.62,.06),R)
# mirrors
for s in (1,-1): pipe([(.555*s,1.14,.355),(.70*s,1.17,.37)],.008,tb,6);boxg((.735*s,1.19,.37),(.13,.085,.03),dk,.012);boxg((.735*s,1.19,.352),(.112,.068,.004),mat("glassback",(.55,.58,.6),.08,.9),0)
# ---- gearbox, exhaust
cylg((0,.47,-.62),(0,.47,-1.28),.085,st,14,.13);cylg((-.15,.42,-1.16),(.15,.42,-1.16),.115,st,16)
# ---- load: rolled rugs on the tail, water can, spade, tray for sacks
def tray():
    for z in (-.60,-.98): bar((-.40,.86,z),(.40,.86,z),.011)
    for x in (-.40,-.20,0,.20,.40): bar((x,.86,-.60),(x,.86,-.98),.009)
    for s in (1,-1): bar((.40*s,.86,-.60),(.56*s,.80,-.51),.011)
tray()
def roll(c,r,w,uv,m=kit,turns=2.1):
    """a rug rolled up across the car"""
    N=36;V=[];U=[];F=[]
    for i in range(N+1):
        a=i/N*turns*2*math.pi;q=r*(.36+.64*i/N)
        for x,u in ((-w/2,uv[0]),(w/2,uv[2])): V.append(P(c[0]+x+.012*math.sin(i),c[1]+q*math.sin(a),c[2]+q*math.cos(a)));U.append((u,1-(uv[1]+(uv[3]-uv[1])*((i/N*2)%1))))
    for i in range(N): F.append((2*i,2*i+1,2*i+3,2*i+2))
    o=new("roll",V,F,m,U);smooth(o,60);K.append(o)
roll((0,1.135,-1.045),.078,.78,(.002,.13,.248,.248));roll((.02,1.09,-1.20),.062,.70,(.255,.13,.37,.248))
for x in (-.24,.25):
    for (y,z,r) in ((1.135,-1.045,.084),(1.09,-1.20,.068)):
        o=lathe("s",[(r,-.012),(r+.004,0),(r,.012)],rope,18,"X",P(x,y,z));B.append(o)
bar((-.42,1.02,-1.14),(.42,1.02,-1.14),.012);
for s in (1,-1): bar((.42*s,1.04,-1.02),(.42*s,1.02,-1.14),.012)
def jerry(x,y,z):
    boxg((x,y,z),(.16,.44,.32),can,.03,(0,0,0),3)
    for s in (1,-1): plate([(x+s*.0805,y+.16,z+.11),(x+s*.0805,y-.16,z-.11),(x+s*.0805,y-.13,z-.13),(x+s*.0805,y+.19,z+.09)],can,.012);plate([(x+s*.0805,y+.16,z-.11),(x+s*.0805,y+.19,z-.09),(x+s*.0805,y-.13,z+.13),(x+s*.0805,y-.16,z+.11)],can,.012)
    for d in (-.045,0,.045): bar((x+d,y+.255,z-.07),(x+d,y+.255,z+.08),.010,can,6)
    cylg((x,y+.21,z+.12),(x,y+.26,z+.13),.028,can,10)
jerry(-.29,1.10,-.72);pipe([(-.20,1.05,-.555),(-.20,1.05,-.89),(-.38,1.05,-.89),(-.38,1.05,-.555)],.008,rope,6)
def spade():
    """strapped to the outer side of the left rear stay, blade down"""
    a=Vector((.50,1.64,-.44));e=Vector((.42,1.04,-1.02));d=(e-a).normalized();o=Vector((1,0,0));o=(o-d*o.dot(d)).normalized();w=d.cross(o);a=a+o*.04;at=lambda t,k:a+d*t+w*k
    cylg(at(.02,0),at(.62,0),.013,wd,8);cylg(at(.02,-.055),at(.02,.055),.012,wd,8);cylg(at(.50,0),at(.66,0),.017,st,8)
    plate([at(t,k) for t,k in ((.62,-.075),(.62,.075),(.76,.080),(.83,.045),(.86,0),(.83,-.045),(.76,-.080))],st,.004)
    for t in (.14,.46): boxg(at(t,0)-o*.018,(.055,.03,.055),rope,.008)
spade()
# ---- parts from war.glb: air-cooled engine, seats, steering wheel
war=imp(W+"/raw/war.glb");acc=[]
for o in list(war):
    if o.name.startswith("body"):
        sel([o]);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.mesh.separate(type="MATERIAL");bpy.ops.object.mode_set(mode="OBJECT");war+=[q for q in bpy.context.selected_objects if q not in war]
for o in war:
    if o.name.startswith("body") and len(o.data.polygons) and "Accesorios" in o.data.materials[o.data.polygons[0].material_index].name:
        am=o.data.materials[o.data.polygons[0].material_index];setm(o,am);weld(o,1e-4);acc=split(o);break
eng=[];sea=[];ste=[]
for o in acc:
    lo,hi=bb(o);c=(lo+hi)/2
    if c.y>.72 and c.z<1.3: eng.append(o)
    elif c.y<-.4: ste.append(o)
    elif lo.z<.75 and c.y<.3: sea.append(o)
for o in war:
    if o not in eng+sea+ste:
        try: bpy.data.objects.remove(o)
        except ReferenceError: pass
for o in acc:
    if o not in eng+sea+ste:
        try: bpy.data.objects.remove(o)
        except ReferenceError: pass
am.name="engine";sm=am.copy();sm.name="seat_leather";wm=am.copy();wm.name="steer"
def put(l,name,m,S,at,rot=None):
    o=join(l,name);setm(o,m);smooth(o,42);lo,hi=bb(o);o.data.transform(Matrix.Translation(-(lo+hi)/2));o.data.transform((rot or Matrix())@Matrix.Scale(S,4));o.data.transform(Matrix.Translation(P(*at)));return o
e=put(eng,"engine",am,1.22,(0,.71,-1.44));print("engine",ntri(e),bb(e))
L=[o for o in sea if (bb(o)[0].x+bb(o)[1].x)>0];Rr=[o for o in sea if o not in L];S2=1.06
sl=put(L,"seatl",sm,S2,(.31,.775,-.175));sr=put(Rr,"seatr",sm,S2,(-.31,.775,-.175));
for o,x in ((sl,.31),(sr,-.31)): o.data.transform(Matrix.Translation((x*.95,0,0))@Matrix.Diagonal((.90,1,1,1))@Matrix.Translation((-x,0,0)))
print("seat",ntri(sl),bb(sl))
sw=put(ste,"steering_wheel",wm,1.16,(.30,.955,.255));print("wheel",ntri(sw),bb(sw))
c=(bb(sw)[0]+bb(sw)[1])/2;origin(sw,c)
# ---- links: laid along +x from their first end; `use` rows: a, b (game space), wheel 0..3 (fl fr rl rr), share of the wheel's travel at a and at b, length: 0 as it is, 1 reaches b, 2 coil spring between its plates, else a fixed factor
LK=[]
def link(name,l,use):
    o=join(l,"link_"+name);smooth(o,45);o["use"]=[float(v) for r in use for v in r];LK.append(o)
def lx(a,b,r,m,n=10,r2=None): o=cyl("x",a,b,r,m,n,r2);return o
FY,RY=.37,.42;FZ,RZ=1.24,-1.16;fx,rx=.80,.79
def wishbone():
    l=[lx((0,s*.17,0),(.36,s*.012,0),.014,tb) for s in (1,-1)]+[lx((0,s*.17-.03,0),(0,s*.17+.03,0),.022,st) for s in (1,-1)]+[lx((.15,-.10,0),(.15,.10,0),.010,tb),lx((.345,0,-.03),(.345,0,.03),.024,st)];return l
W4=[]
for s,w in ((1,0),(-1,1)): W4+=[(.30*s,.40,FZ,.655*s,.33,FZ,w,0,1,0),(.335*s,.62,FZ,.655*s,.52,FZ,w,0,1,.93)]
link("arm",wishbone(),W4)
def trail():
    q=[(0,.05,.035),(.45,.04,.05),(.74,.035,.055)];V=[];F=[]
    for x,w,h in q: V+=[(x,-w,-h),(x,w,-h),(x,w,h),(x,-w,h)]
    for i in range(2):
        for k in range(4): a=i*4+k;b=i*4+(k+1)%4;F.append((a,b,b+4,a+4))
    F+=[(3,2,1,0),(8,9,10,11)];a=new("tr",V,F,tb);bv=a.modifiers.new("b","BEVEL");bv.width=.01;bv.segments=2;sel([a]);bpy.ops.object.modifier_apply(modifier="b");smooth(a,40)
    return [a,lx((0,-.09,0),(0,.09,0),.034,st,12),lx((.735,-.075,0),(.735,.075,0),.075,st,16)]
link("trail",trail(),[(.545*s,.44,-.46,.60*s,.42,RZ,w,0,1,0) for s,w in ((1,2),(-1,3))])
def coil(r,w,n,L):
    N=int(n*14);p=[];
    for i in range(N+1): t=i/N;a=t*n*2*math.pi;p.append((t*L,r*math.cos(a),r*math.sin(a)))
    return tube("coil",p,w,sp,7)
SH=[]
for s,w in ((1,0),(-1,1)): SH.append((.335*s,.95,FZ,.545*s,.375,FZ,w,.69))
for s,w in ((1,2),(-1,3)): SH+=[(.435*s,1.02,-.98,.60*s,.46,-.98,w,.74)]
link("can",[lx((-.012,0,0),(.33,0,0),.031,st,14),lx((.0,0,0),(.028,0,0),.056,tb,16),lx((.02,.062,0),(.20,.062,0),.020,st,10)],[(*q[:6],q[6],0,q[7],0) for q in SH])
link("coil",[coil(.052,.0098,8,1)],[(*q[:6],q[6],0,q[7],2) for q in SH])
link("rod",[lx((0,0,0),(1,0,0),.013,st,8)],[(*q[3:6],*q[:3],q[6],q[7],0,.36) for q in SH]+[(.14*s,.42,RZ,.64*s,.42,RZ,w,0,1,1) for s,w in ((1,2),(-1,3))]+[(.26*s,.47,FZ-.13,.655*s,.42,FZ-.13,w,0,1,1) for s,w in ((1,0),(-1,1))])
link("knuckle",[lx((-.02,0,0),(.22,0,0),.030,st,10),lx((.09,0,0),(.09,.001,0),.03,st,8),lx((.05,.12,0),(.05,-.12,0),.012,st,8)],[(.655*s,.32,FZ,.657*s,.52,FZ,w,1,1,0) for s,w in ((1,0),(-1,1))])
# ---- wheels
ws=[];sand=imp(W+"/raw/sand.glb");col={"Bolt":st,"Alloy":mat("rim",(.20,.185,.16),.58,.45),"Alloy_Dark":mat("rimdark",(.05,.05,.05),.5,.5),"Cap":dk,"Disc":st,"Disc_Hat":st,"Dark":dk,"Tyre":rb,"Tyre_Block":mat("block",(.026,.025,.024),.95),"Tread_AT":mat("tread",(.02,.02,.02),.95),"Sidewall":mat("wall",(.022,.022,.022),.86)}
def wheel(src,name,at,r,w,tri):
    o=src.copy();o.data=src.data.copy();bpy.context.scene.collection.objects.link(o);lo,hi=bb(o);c=(lo+hi)/2
    for i,m in enumerate(o.data.materials): o.data.materials[i]=col[m.name.split(".")[0]]
    o.data.transform(Matrix.Translation(-c));S=r/((hi.z-lo.z)/2);o.data.transform(Matrix.Diagonal((w/(hi.x-lo.x),S,S,1)))
    if at[0]<0 and c.x>0: o.data.transform(Matrix.Rotation(math.pi,4,"Z"))
    weld(o,1e-4);deci(o,tri);smooth(o,38);o.name=name;o.location=P(*at);return o
f=[o for o in sand if o.name=="Wheel_FL"][0];b_=[o for o in sand if o.name=="Wheel_RL"][0]
for s,n in ((1,"l"),(-1,"r")): ws+=[wheel(f,"wheel_f"+n,(fx*s,FY,FZ),FY,.235,6200),wheel(f,"wheel_r"+n,(rx*s,RY,RZ),RY,.33,6200)]
for o in sand: bpy.data.objects.remove(o)
# moving parts have no picture: materials of their own, so that the sheet of the body is not laid on them
own={}
for o in LK+ws:
    for i,m in enumerate(o.data.materials):
        if m.name not in own: own[m.name]=m.copy();own[m.name].name=m.name+"_own"
        o.data.materials[i]=own[m.name]
# ---- one sheet for all plain parts
b=join(B,"flat");weld(b,5e-5);smooth(b,40);uvatlas(b,.0015)
bpy.context.view_layer.update()
bake_wear(b,"buggy",1024,.8,ao_dist=.5)
k=join(K,"kitparts")
body=join([b,k,e,sl,sr],"body")
_e=bpy.ops.export_scene.gltf
al=[body,sw]+LK+ws;sel(al);_e(filepath=OUT+"/buggy.glb",use_selection=True,export_format="GLB",export_yup=True,export_apply=True,export_animations=False,export_extras=True,export_materials="EXPORT",export_normals=True)
for o in al: print("PART",o.name,ntri(o),[round(x,3) for x in o.location],[round(x,2) for v in bb(o) for x in v])
