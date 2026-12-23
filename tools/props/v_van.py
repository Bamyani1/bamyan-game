import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
def tyre(R,rr,w,n=40,xs=1,at=(0,0,0)):
    """lathe tyre, axis X; UV u*12 so tyre_* textures repeat"""
    h=R-rr;p=[(rr,-.40*w),(rr+.10*h,-.46*w),(rr+.45*h,-.5*w),(rr+.80*h,-.46*w),(R-.02*h-.004,-.36*w),(R,-.20*w),(R,.20*w),(R-.02*h-.004,.36*w),(rr+.80*h,.46*w),(rr+.45*h,.5*w),(rr+.10*h,.46*w),(rr,.40*w)]
    o=lathe("tyre",p,mat("tyre",(.05,.05,.05),.9),n,"X",at,50)
    for l in o.data.uv_layers[0].data: l.uv.x*=12
    return o
def hiace_parts():
    ms=imp(W+"/raw/bb0b9197.glb");o=join(ms,"h");weld(o,5e-3)
    X=Vector((59.86,-.02,.42)).normalized();Y=Vector((-.39,96.7,-.94));Y=(Y-X*Y.dot(X)).normalized();Z=X.cross(Y)
    return o,Matrix((X,Y,Z)).to_4x4()
def rim_from_hiace(front_left_only=True):
    """returns the steel rim (joined, centred, axis X outward +X, outer radius normalised to 1)"""
    o,R=hiace_parts();P=split(o);keep=[]
    for q in P:
        lo,hi=bb(q);c=(lo+hi)/2
        if c.x>25 and abs(c.y+36.87)<9.2 and abs(c.z-22.9)<9.2 and hi.x-lo.x<12 and max(hi.y-lo.y,hi.z-lo.z)<20 and hi.z<33: keep.append(q)
        else: bpy.data.objects.remove(q)
    xf(keep,R);budget(keep,2100,.7);r=join(keep,"rim");lo,hi=bb(r);c=(lo+hi)/2;xf([r],Matrix.Scale(2/(hi.z-lo.z),4)@Matrix.Translation(-c));smooth(r,40);setm(r,mat("rim",(.62,.62,.60),.42,.55));return r
def make_wheel(name,rim,at,R,rr,w,side,rimw=.75,at_out=.02):
    """side +1 = left (+X). at = hub centre"""
    r=rim.copy();r.data=rim.data.copy();bpy.context.scene.collection.objects.link(r)
    lo,hi=bb(r);sx=w*rimw/(hi.x-lo.x)
    xf([r],Matrix.Diagonal((sx*side,rr*1.03,rr*1.03,1)));t=tyre(R,rr,w)
    disc=cyl("d",(-.02*side-.03,0,0),(-.02*side+.0,0,0),rr*.97,mat("void",(.012,.012,.012),.95),20)
    o=join([t,r,disc],name);o.location=at;return o
if __name__=="__main__":
    reset();o,R=hiace_parts();P=split(o);print("parts",len(P))
    pt=mat("paint",(.80,.79,.75),.38);gl=mat("glass",(.035,.045,.045),.06,0,.55);rb=mat("rubber",(.02,.02,.02),.75);pl=mat("plastic",(.05,.05,.05),.6);ch=mat("chrome",(.75,.75,.74),.22,1)
    hl=mat("headlight",(.7,.72,.72),.1,.35,1,(.05,.05,.05));tl=mat("taillight",(.45,.012,.01),.2,0,1,(.02,0,0));ind=mat("indicator",(.8,.28,.03),.25);fb=mat("interior",(.16,.14,.125),.9);bm_=mat("bumper",(.33,.33,.32),.55);pla=mat("plate",(.75,.74,.68),.5)
    body=[];wh=[]
    for q in P:
        lo,hi=bb(q);d=hi-lo;c=(lo+hi)/2;n=len(q.data.vertices);m=pt
        inw=any(abs(c.y-y)<15 and abs(c.z-22.4)<15 for y in(-36.87,59.8)) and hi.z<38 and d.y<30 and (c.x>30 or c.x<-18) and abs(c.x-5.6)>24
        if inw and d.y<29.5 and lo.y>-52 : bpy.data.objects.remove(q);continue
        if c.y<-75 and d.x<4.5 and d.z<3 and 3<c.x<8 and 37<c.z<43: bpy.data.objects.remove(q);continue
        if c.y<-74.5 and d.x<1.7 and d.z<2 and 37<c.z<39: bpy.data.objects.remove(q);continue
        if n==569 or n==193 and d.z<.4: bpy.data.objects.remove(q);continue
        if n<=28 and d.z>20 : m=gl
        elif n in(660,624,416,355,120): m=rb
        elif n in(1115,55) and c.y>100 : m=tl
        elif n==15 and c.y<-68: m=ind
        elif n==48: m=ch
        elif n==281: m=pla
        elif n in(1199,247,306,354): m=bm_
        elif n in(2447,235,27,95,143,193,1151,1325,45,89,565,33,431000,55,272,149): m=pl
        elif n==2457: m=pl
        elif n in(1385,970,175,121,1505,656,645,57): m=rb
        elif n in(289,): m=ch
        elif n in(1489,425,745,613): m=ch
        elif n in(145,): m=fb
        elif n in(229,380): m=fb
        elif n==931: m=pl;q.name="STEER"
        setm(q,m);body.append(q)
    xf(body,R);budget(body,31000,.55)
    for q in body: smooth(q,38)
    S=4.48/188.4
    st=[q for q in body if q.name.startswith("STEER")];body=[q for q in body if q not in st]
    al=body+st;xf(al,Matrix.Scale(S,4));lo,hi=bb(body);print("body",lo,hi)
    ctr=[R@Vector(v)*S for v in((35.7,-36.87,22.92),(35.31,59.8,21.98),(-24.16,-36.85,22.5),(-24.55,59.85,21.55))]
    cx=sum(v.x for v in ctr)/4;cy=(lo.y+hi.y)/2;z0=ctr[0].z-14.35*S*.94
    T=Matrix.Translation((-cx,-cy,-z0));xf(al,T);ctr=[T@v for v in ctr]
    # headlamp lenses
    for x in(28.72,-17.24):
        p=T@(R@Vector((x,-72.6,38.85))*S);body.append(lathe("lens",[(0,-.004),(.04,-.002),(.075,.004),(.086,.012)],hl,20,"Y",p))
    # closed dark floor so nobody sees through the underside
    lo,hi=bb(body);body.append(box("floor",(0,(lo.y+hi.y)/2+.05,.42),(1.32,3.9,.05),mat("void",(.012,.012,.012),.95)))
    b=join(body,"body");uvatlas(b)
    rim=rim_from_hiace();R_=.325;W4=[]
    for nm,v,s in(("wheel_fl",ctr[0],1),("wheel_rl",ctr[1],1),("wheel_fr",ctr[2],-1),("wheel_rr",ctr[3],-1)):
        W4.append(make_wheel(nm,rim,(v.x-s*.012,v.y,R_),R_,.195,.185,s))
    bpy.data.objects.remove(rim)
    s0=join(st,"steering_wheel");lo,hi=bb(s0);origin(s0,(lo+hi)/2);smooth(s0)
    bake_wear(b,"van",1024)
    export(OUT+"/van.glb",[b,s0]+W4)
