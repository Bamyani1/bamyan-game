import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
reset();ms=imp(W+"/raw/22f4f16b.glb");P=[]
for o in ms:
    if o.data.materials[0].name.startswith("MiniGun"): bpy.data.objects.remove(o)
    else: P.append(o)
S=2.63/10.85
Wf,Wr,Wl,B=[],[],[],[]
for o in P:
    n=o.name[-3:]
    if n in("043","039"): Wf.append(o)
    elif n in("044","040","035"):
        for q in split(o):
            c=sum((v.co for v in q.data.vertices),Vector())/len(q.data.vertices);(Wl if c.x>0 else Wr).append(q)
    elif n=="038":
        for q in split(o):
            lo,hi=bb(q)
            if hi.z>7.0 or (hi.z>6.6 and hi.x-lo.x>3.3): bpy.data.objects.remove(q)
            else: B.append(q)
    else: B.append(o)
al=Wf+Wr+Wl+B
for o in al: weld(o,1e-3)
budget(B,33000,.6);
for g in(Wf,Wr,Wl): budget(g,2600,.6)
for o in al: smooth(o,38)
lo,hi=bb(al);xf(al,Matrix.Scale(S,4)@Matrix.Translation((0,-(lo.y+hi.y)/2,-lo.z)));cy=(lo.y+hi.y)/2;z0=lo.z
Pt=lambda x,y,z:Vector((x*S,(y-cy)*S,(z-z0)*S))
pt=mat("paint",(.05,.16,.38),.4);mk=img_mask(OUT+"/tuk_mask.png")
tb=[o for o in B if o.data.materials[0].name.startswith("Tuk_Bdy")];tb[0].data.materials[0].name="tuk_body"
print("paint",sum(uv_face_mat(o,mk,pt) for o in tb))
# canopy: vinyl hood over the cage, closed at the back
can=mat("canopy",(.030,.032,.036),.72)
st=[(-3.35,6.93,2.05,2.35),(-2.3,7.15,2.12,2.38),(-.4,7.3,2.12,2.4),(1.6,7.22,2.12,2.4),(3.3,6.95,2.10,2.38),(4.35,6.45,2.06,2.36),(4.75,5.5,2.04,2.32),(4.95,4.3,2.02,2.28),(5.0,3.2,2.0,2.24)]
V=[];U=[];F=[];n=14
for i,(y,z,w,wb) in enumerate(st):
    for j in range(n+1):
        t=-1+2*j/n;a=abs(t);x=w*math.copysign(min(1,a**.8*1.0),t);drop=.10*a**2+(.55*max(0,a-.82)/.18 if i<6 else .0)
        V.append(Pt(x if a<.98 else math.copysign(wb,t),y,z-drop-(.018 if i%2 else 0)*1));U.append((j/n*3,i/2))
for i in range(len(st)-1):
    for j in range(n): F.append((i*(n+1)+j,i*(n+1)+j+1,(i+1)*(n+1)+j+1,(i+1)*(n+1)+j))
c=new("canopy",V,F,can,U);m=c.modifiers.new("s","SUBSURF");m.levels=1;sel([c]);bpy.ops.object.modifier_apply(modifier="s");smooth(c,80);m=c.modifiers.new("t","SOLIDIFY");m.thickness=.012;sel([c]);bpy.ops.object.modifier_apply(modifier="t")
# side flap behind the passenger door
B.append(c)
for s in(1,-1):
    vv=[Pt(s*2.38,3.2,6.45),Pt(s*2.34,4.35,5.95),Pt(s*2.30,4.75,5.2),Pt(s*2.26,4.95,4.2),Pt(s*2.23,5.0,3.2),Pt(s*2.27,2.7,3.2),Pt(s*2.33,2.35,4.8)]
    f=new("flap",vv,[tuple(range(7))],can,[(v.y*3,v.z*3) for v in vv]);B.append(f)
rl=[cyl("p",Pt(s*1.95,-3.0,6.55),Pt(s*1.9,3.3,6.2),.013,mat("rod",(.03,.03,.03),.5,.6),8) for s in(1,-1)]
hl=mat("headlight",(.7,.72,.70),.12,.3);tl=mat("taillight",(.45,.012,.01),.25)
for o in B:
    n=o.data.materials[0].name
    if n.startswith("Lights_Winshield"):
        if o.name[-3:]=="054": setm(o,hl)
        elif o.name[-3:] in("053","056"): setm(o,tl)
        else: setm(o,mat("glass",(.05,.06,.06),.06,0,.28))
W3=[]
for nm,g in(("wheel_f",Wf),("wheel_rl",Wl),("wheel_rr",Wr)):
    w=join(g,nm);lo,hi=bb(w);origin(w,(lo+hi)/2);W3.append(w)
b=join(B+rl,"body");export(OUT+"/zarang.glb",[b]+W3)
