"""quad.py view|build names... : quadrupeds with one small own rig, procedural walk / idle / eat clips. Blender space: front = -Y, up = Z."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
import numpy as np
from mathutils import Euler
V=lambda *a:Vector(a);R_=lambda u:f"{W}/raw/{u}.glb"
SRC={"donkey":("bcd3e5f5",1.70,None),"sheep":("67abff74",1.18,None),"goat":("2624ac2c",1.15,None),"dog":("c421cc55",1.05,None),"chicken":("e8b022be",.40,None)}  # uid, length in metres
YAW={"dog":180}
def rest(n):
    u,L,_=SRC[n];a=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=R_(u))
    for o in bpy.data.objects:
        if o.type=="ARMATURE": o.data.pose_position="REST"
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();ms=[]
    for o in list(bpy.data.objects):
        if o.type!="MESH" or o.name.startswith("Icosphere"): continue
        e=o.evaluated_get(dg);me=bpy.data.meshes.new_from_object(e);me.transform(e.matrix_world);k=bpy.data.objects.new("m_"+o.name,me);bpy.context.scene.collection.objects.link(k);ms.append(k)
    for o in list(bpy.data.objects):
        if o not in ms: bpy.data.objects.remove(o)
    o=join(ms,n)
    if o.data.shape_keys: o.shape_key_clear()
    for m in o.data.materials: m.surface_render_method="DITHERED"
    if n=="donkey":
        o.data.transform(Matrix(((0,0,-1,0),(1,0,0,0),(0,-1,0,0),(0,0,0,1))))
        for l in [l for l in o.data.materials["Horse_Skin"].node_tree.links if l.to_socket.name=="Alpha"]: o.data.materials["Horse_Skin"].node_tree.links.remove(l)
    if YAW.get(n): o.data.transform(Matrix.Rotation(math.radians(YAW[n]),4,"Z"))
    ground_center([o],L);return o
def view(o,name):
    s=bpy.context.scene;s.render.engine="BLENDER_EEVEE";s.render.resolution_x=560;s.render.resolution_y=480;s.world=bpy.data.worlds.new("w");s.world.use_nodes=True;s.world.node_tree.nodes["Background"].inputs[0].default_value=(.7,.7,.7,1);l=bpy.data.lights.new("s","SUN");l.energy=2;lo=bpy.data.objects.new("s",l);lo.rotation_euler=(.6,.4,.3);s.collection.objects.link(lo)
    a,b=bb(o);c=(a+b)/2;d=b-a;g=mat("grid",(1,.1,.1));sz=max(d)*1.1;st=.1 if max(d)>.6 else .05
    for k in range(-9,20):
        for ax in(1,2):
            t=k*st
            if ax==1 and abs(t)<=sz/2+.01: cyl("g",(b.x+.01,t,0),(b.x+.01,t,b.z),.0012 if k%5 else .003,g,4)
            if ax==2 and 0<=t<=b.z+.05: cyl("g",(b.x+.01,-d.y/2,t),(b.x+.01,d.y/2,t),.0012 if k%5 else .003,g,4)
    cam=bpy.data.cameras.new("c");cam.type="ORTHO";cam.ortho_scale=sz*1.08;co=bpy.data.objects.new("c",cam);s.collection.objects.link(co);s.camera=co
    for i,e in enumerate((V(1,0,0),V(0,-1,0))): co.location=V(0,0,c.z)+e*8;co.rotation_euler=(-e).to_track_quat("-Z","Y").to_euler();s.render.filepath=f"{W}/render/q_{name}_{i}.png";bpy.ops.render.render(write_still=True)
    print("VIEW",name,ntri(o),tuple(round(x,3) for x in d),"step",st,[m.name for m in o.data.materials])
if __name__=="__main__":
    a=sys.argv[sys.argv.index("--")+1:]
    if a[0]=="view":
        for n in a[1:]:
            reset()
            try: view(rest(n),n)
            except Exception as e: import traceback;traceback.print_exc()
# joint tables: (y, z) from the side view, x = half distance between the legs
J={
"goat":dict(x=.065,F=[(-.16,.40),(-.15,.29),(-.145,.17),(-.172,.055),(-.19,0)],H=[(.30,.42),(.30,.30),(.385,.17),(.365,.05),(.34,0)],sp=[(.32,.47),(.05,.46),(-.17,.47)],nk=[(-.22,.52),(-.33,.60),(-.44,.68)],hd=(-.55,.56),tl=[(.41,.51),(.56,.45)],belly=.27,T=1.0,A=.30,graze=(.85,.65,-.45)),
"sheep":dict(x=.085,F=[(-.14,.42),(-.14,.28),(-.15,.145),(-.17,.05),(-.18,0)],H=[(.27,.42),(.29,.28),(.365,.15),(.352,.05),(.33,0)],sp=[(.32,.50),(.05,.48),(-.17,.48)],nk=[(-.26,.55),(-.36,.60),(-.44,.63)],hd=(-.58,.55),tl=[(.44,.56),(.58,.46)],belly=.26,T=.95,A=.27,graze=(.80,.62,-.35)),
"donkey":dict(x=.103,F=[(-.20,.74),(-.19,.56),(-.19,.34),(-.18,.12),(-.23,0)],H=[(.46,.82),(.43,.61),(.62,.35),(.61,.11),(.57,0)],sp=[(.48,.90),(.10,.92),(-.22,.90)],nk=[(-.30,.98),(-.45,1.15),(-.57,1.29)],hd=(-.80,1.13),tl=[(.64,.97),(.78,.20)],belly=.60,T=1.15,A=.34,graze=(.80,.60,-.40),reach=.22),
"dog":dict(x=.058,F=[(-.21,.357),(-.19,.257),(-.179,.112),(-.195,.034),(-.25,.01)],H=[(.212,.38),(.19,.268),(.30,.168),(.286,.051),(.223,.02)],sp=[(.235,.40),(.0,.40),(-.19,.40)],nk=[(-.25,.45),(-.335,.547),(-.39,.60)],hd=(-.518,.514),tl=[(.286,.447),(.514,.313)],belly=.262,T=.85,A=.33),
"chicken":dict(x=.037,H=[(.02,.15),(.0,.125),(.025,.062),(-.01,.0)],sp=[(.09,.19),(.02,.19),(-.07,.20)],nk=[(-.10,.24),(-.125,.29),(-.14,.33)],hd=(-.19,.345),tl=[(.12,.24),(.19,.29)],belly=.115,T=.7,A=.42,graze=(.75,.75,.35),reach=.08,sc=.6)}
def skeleton(n,o,j):
    ar=bpy.data.armatures.new(n+"_rig");a=bpy.data.objects.new(n+"_rig",ar);bpy.context.scene.collection.objects.link(a);sel([a]);bpy.ops.object.mode_set(mode="EDIT");B={}
    def b(name,h,t,p=None,conn=False):
        e=ar.edit_bones.new(name);e.head=h;e.tail=t;e.roll=0
        if p: e.parent=ar.edit_bones[p]
        B[name]=(V(*h),V(*t))
    P=lambda q,x=0:(x,q[0],q[1]);sp=j["sp"];b("root",(0,0,0),(0,-.1,0));b("hips",P(sp[0]),P(sp[1]),"root");b("chest",P(sp[1]),P(sp[2]),"hips");nk=j["nk"];b("neck1",P(nk[0]),P(nk[1]),"chest");b("neck2",P(nk[1]),P(nk[2]),"neck1");b("head",P(nk[2]),P(j["hd"]),"neck2")
    if j.get("tl"): b("tail",P(j["tl"][0]),P(j["tl"][1]),"hips")
    for k,par in(("F","chest"),("H","hips")):
        if k not in j: continue
        for s,sn in((1,"L"),(-1,"R")):
            q=j[k];x=s*(j["x"] if k=="F" else j.get("xh",j["x"]));names=["upper","lower","pastern","hoof"][:len(q)-1];p=par
            for i,m in enumerate(names): nm=f"{k}{sn}_{m}";b(nm,P(q[i],x*(.8 if i==0 else 1)),P(q[i+1],x),p);p=nm
    bpy.ops.object.mode_set(mode="OBJECT");return a,B
def skin(o,a,B,j):
    """weights from distance to the bone segments, limited by body region and side"""
    names=[k for k in B if k!="root"];n=len(o.data.vertices);co=np.empty(n*3,"f");o.data.vertices.foreach_get("co",co);co=co.reshape(-1,3);W_=np.zeros((n,len(names)),"f");bl=j["belly"]
    for i,k in enumerate(names):
        h,t=[np.array(q) for q in B[k]];d=t-h;u=np.clip(((co-h)@d)/(d@d),0,1);r=np.linalg.norm(co-(h+u[:,None]*d),axis=1);w=1/np.maximum(r,.006)**4;z=co[:,2]
        if k[:2] in("FL","FR","HL","HR"):
            s=1 if k[1]=="L" else -1;side=np.clip(.5+s*co[:,0]/.05,0,1) if j.get("legtop",0)<1 else 1;top=B[k[:2]+"_upper"][0].z;w=w*side*np.where(z<bl,1,np.clip(1-(z-bl)/max(.02,(top-bl)*1.35),0,1)**1.5)
            q=j[k[0]];w=w*np.clip(1.6-np.abs(co[:,1]-np.interp(z,[c[1] for c in q[::-1]],[c[0] for c in q[::-1]]))/(j.get("reach",.17)),0,1)
        elif k in("hips","chest"): w=w*np.clip((z-bl*.80)/(bl*.25),0,1)*2.2
        elif k=="tail": w=w*np.clip((co[:,1]-j["tl"][0][0]+.02)/.05,0,1)
        else:
            y0=j["nk"][0][0];w=w*np.clip((y0+.09-co[:,1])/.10,0,1)*1.5
        W_[:,i]=w
    s=W_.sum(1);bad=s<1e-9;W_[bad,names.index("chest")]=1;W_/=W_.sum(1,keepdims=True)
    # smooth over the surface, then keep four influences
    E=np.empty(len(o.data.edges)*2,"i");o.data.edges.foreach_get("vertices",E);E=E.reshape(-1,2);deg=np.bincount(E.ravel(),minlength=n)[:,None]+1e-6
    key={};rep=np.arange(n)
    for i,c in enumerate(np.round(co,4)): rep[i]=key.setdefault(tuple(c),i)
    for _ in range(3): A=np.zeros_like(W_);np.add.at(A,E[:,0],W_[E[:,1]]);np.add.at(A,E[:,1],W_[E[:,0]]);W_=W_*.5+.5*A/deg*(deg>1)+(deg<1)*W_*.5
    S=np.zeros_like(W_);np.add.at(S,rep,W_);W_=S[rep]
    ix=np.argsort(-W_,1)[:,:4];M=np.zeros_like(W_);np.put_along_axis(M,ix,np.take_along_axis(W_,ix,1),1);M/=M.sum(1,keepdims=True)
    for i,k in enumerate(names):
        g=o.vertex_groups.new(name=k)
        for v in np.nonzero(M[:,i]>.004)[0]: g.add([int(v)],float(M[v,i]),"REPLACE")
    o.parent=a;m=o.modifiers.new("rig","ARMATURE");m.object=a
def clip(a,name,T,fn,fps=24):
    """fn(phase 0..1) -> {bone:(rx,ry,rz radians in model axes), 'z':height offset}"""
    a.animation_data_create();act=bpy.data.actions.new(name);a.animation_data.action=act;N=max(8,round(T*fps/ (2 if T>2 else 1)));step=T*fps/N
    for pb in a.pose.bones: pb.rotation_mode="QUATERNION"
    last={}
    for i in range(N+1):
        p=fn(i/N)
        for pb in a.pose.bones:
            r=p.get(pb.name,(0,0,0));R=pb.bone.matrix_local.to_3x3();q=(R.inverted()@Euler(r).to_matrix()@R).to_quaternion()
            if pb.name in last and last[pb.name].dot(q)<0: q.negate()
            last[pb.name]=q.copy();pb.rotation_quaternion=q;pb.keyframe_insert("rotation_quaternion",frame=1+i*step)
            if pb.name=="hips": R=pb.bone.matrix_local.to_3x3();pb.location=R.inverted()@V(0,0,p.get("z",0));pb.keyframe_insert("location",frame=1+i*step)
    t=a.animation_data.nla_tracks.new();t.name=name;s=t.strips.new(name,1,act);s.name=name;a.animation_data.action=None;t.mute=False
def gait(j):
    A=j["A"];S=lambda p:math.sin(2*math.pi*p);seq={"HL":0,"FL":.25,"HR":.5,"FR":.75} if "F" in j else {"HL":0,"HR":.5}
    def f(p):
        d={}
        for k,ph in seq.items():
            q=(p+ph)%1;st=.62  # stance 0..st: foot moves back at even speed; then swing forward with a lifted foot
            if q<st: a=A*(1-2*q/st);lift=0
            else: u=(q-st)/(1-st);a=-A*math.cos(math.pi*u);lift=math.sin(math.pi*u)
            fr=k[0]=="F";a=-a  # rx>0 swings the foot toward +y (back)
            d[k+"_upper"]=(a-(.25 if fr else .30)*lift,0,0);d[k+"_lower"]=((.75 if fr else .55)*lift*(1),0,0) if fr else (.62*lift,0,0);d[k+"_pastern"]=((.55 if fr else -.35)*lift+.10*(q<st)*S(q/st/2),0,0);d[k+"_hoof"]=(.35*lift,0,0)
        b=S(2*p);d["neck1"]=(.045*b,0,.02*S(p));d["neck2"]=(-.02*b,0,0);d["head"]=(-.03*b,0,0);d["hips"]=(.006*b,.018*S(p),.02*S(p));d["chest"]=(0,-.02*S(p),-.03*S(p));d["tail"]=(.05*b,0,.16*S(p));d["z"]=.006*S(2*p+.1)*j.get("sc",1);return d
    return f
def idle(j):
    S=lambda p:math.sin(2*math.pi*p)
    def f(p): return {"neck1":(.035*S(p),0,.05*S(p+.2)),"neck2":(.02*S(2*p),0,.06*S(p+.1)),"head":(.05*S(2*p+.3),.03*S(p),.10*S(p+.05)),"tail":(.05*S(3*p),0,.30*S(4*p)*(.5+.5*S(p))),"chest":(.006*S(3*p),0,0),"z":.0}
    return f
def graze(j):
    a,b,c=j["graze"];S=lambda p:math.sin(2*math.pi*p)
    def f(p):
        k=.5-.5*math.cos(2*math.pi*p);k=min(1,k*1.9);k=k*k*(3-2*k);m=.07*S(9*p)*k;return {"neck1":(a*k,0,.05*S(2*p)*k),"neck2":(b*k,0,.06*S(2*p)*k),"head":(c*k+m,0,.05*S(3*p)*k),"chest":(.05*k,0,0),"FL_upper":(-.06*k,0,0),"FR_upper":(.05*k,0,0),"tail":(0,0,.25*S(6*p))}
    return f
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def donkey_deform(P):
    """horse to donkey: lower neck, larger head, long ears, thin tail; P is n x 3"""
    P=np.array(P,"f8").reshape(-1,3).copy();Q=P.copy();hw=ss(.60,.70,((P[:,1]+.22)*-.62+(P[:,2]-.92)*.78)+(-P[:,1]-.40)*.35)*(P[:,1]<-.45)
    e=ss(1.375,1.40,P[:,2])*(np.abs(P[:,1]+.605)<.075)*(np.abs(P[:,0])>.02);base=np.array([0,-.60,1.385]);ax=np.array([.30,.954]);t=np.maximum(0,(P[:,1]-base[1])*ax[0]+(P[:,2]-base[2])*ax[1])
    for k in(1,2): Q[:,k]+=e*t*1.15*ax[k-1]
    sx=np.sign(P[:,0]);Q[:,0]+=e*(sx*t*.35+sx*(np.abs(P[:,0])-.045)*1.0);Q[:,1]+=e*(P[:,1]-base[1])*.8
    pv=np.array([-.57,1.32]);Q[:,1]+=hw*(Q[:,1]-pv[0])*.13;Q[:,2]+=hw*(Q[:,2]-pv[1])*.13;Q[:,0]*=1+.12*hw*(e<.5)
    w=ss(.02,.42,(P[:,1]+.20)*-.62+(P[:,2]-.92)*.78)*(P[:,1]<-.12);an=.40*w;dy,dz=Q[:,1]+.26,Q[:,2]-.93;Q[:,1]=-.26+dy*np.cos(an)-dz*np.sin(an);Q[:,2]=.93+dy*np.sin(an)+dz*np.cos(an)
    tl=(P[:,1]>.655)&(P[:,2]<1.0);cy=np.interp(P[:,2],[.15,.6,.86,.95,1.0],[.77,.77,.755,.70,.655]);f=np.interp(P[:,2],[.15,.42,.60,1.0],[1.0,.75,.42,.55]);Q[tl,0]=P[tl,0]*f[tl];Q[tl,1]=cy[tl]+(P[tl,1]-cy[tl])*f[tl]
    return Q
def shape_donkey(o):
    """grey-brown coat painted by body position into the skin texture, then the deformation"""
    me=o.data;m=me.materials["Horse_Skin"];im=[x for x in m.node_tree.nodes if x.type=="TEX_IMAGE" and x.image and x.image.colorspace_settings.name=="sRGB"][0].image
    w,h=im.size;px=np.empty(w*h*4,"f");im.pixels.foreach_get(px);px=px.reshape(h,w,4);pos=np.full((h,w,3),np.nan,"f8");uv=me.uv_layers[0].data;si=[x.name for x in me.materials].index("Horse_Skin")
    for p in me.polygons:
        if p.material_index!=si: continue
        L=list(p.loop_indices)
        for k in range(1,len(L)-1):
            t=[L[0],L[k],L[k+1]];U=np.array([[uv[i].uv[0]*w,uv[i].uv[1]*h] for i in t]);C=np.array([me.vertices[me.loops[i].vertex_index].co for i in t]);x0,y0=np.maximum(np.floor(U.min(0)-1).astype(int),0);x1,y1=np.minimum(np.ceil(U.max(0)+1).astype(int),[w-1,h-1])
            if x1<=x0 or y1<=y0: continue
            X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);d=(U[1,0]-U[0,0])*(U[2,1]-U[0,1])-(U[2,0]-U[0,0])*(U[1,1]-U[0,1])
            if abs(d)<1e-9: continue
            a=((X-U[0,0])*(U[2,1]-U[0,1])-(U[2,0]-U[0,0])*(Y-U[0,1]))/d;b=((U[1,0]-U[0,0])*(Y-U[0,1])-(X-U[0,0])*(U[1,1]-U[0,1]))/d;ok=(a>-.06)&(b>-.06)&(a+b<1.06);q=C[0]+a[...,None]*(C[1]-C[0])+b[...,None]*(C[2]-C[0]);S=pos[y0:y1+1,x0:x1+1];S[ok]=q[ok]
    ok=~np.isnan(pos[...,0]);x,y,z=[np.nan_to_num(pos[...,k],nan=9) for k in range(3)];lum=px[...,:3].mean(-1);ml=np.median(lum[ok]);det=np.clip(lum/ml,.12,1.35)**.8
    r=np.random.default_rng(2);nz=r.normal(size=(h,w));nz=(nz+np.roll(nz,1,0)+np.roll(nz,2,0)+np.roll(nz,3,0)+np.roll(nz,4,0))/5
    body=np.array([.43,.385,.345]);pale=np.array([.80,.765,.70]);dark=np.array([.13,.11,.10]);bz=np.interp(y,[-.3,0,.4],[.60,.60,.66]);eyeD=np.hypot(y+.665,z-1.295)
    k=(1-ss(0,.09,z-bz))*(z>.42)*ss(-.12,-.05,y)*(1-ss(.34,.40,y));k=np.maximum(k,ss(.70,.77,-y)*(z<1.35)*(z>1.0));k=np.maximum(k,1-ss(.022,.055,eyeD));k=np.maximum(k,.6*(1-ss(.35,.62,z))*(np.abs(x)<.085)*(z>.15));k=np.clip(k,0,1)[...,None]
    s=np.maximum((np.abs(x)<.016)*(z>.95)*(y>-.35),.35*np.exp(-((y+.13+.05*(z-1))/.014)**2)*ss(.78,.88,z)*(z<1.12)*(np.abs(x)>.0)).astype("f8");s=np.maximum(s,ss(1.44,1.49,z)*(y>-.66)*(y<-.55));s=np.maximum(s,1-ss(.05,.075,z));s=np.maximum(s,.22*np.clip(np.sin(z*60)*3-1.6,0,1)*(z>.22)*(z<.44));s=s[...,None]*.8
    c=(body*(1-k)+pale*k)*(1-s)+dark*s;out=np.clip(c*det[...,None]*(1+.10*nz[...,None]),0,1);eye=(np.hypot(y+.665,z-1.302)<.026)&(np.abs(x)>.055)&(lum<.35)
    px[...,:3]=np.where(ok[...,None],np.where(eye[...,None],np.array([.05,.035,.03]),out),body*.8);px[...,3]=1;save_png(OUT+"/donkey_col.png",px[::-1])
    co=np.empty(len(me.vertices)*3,"f");me.vertices.foreach_get("co",co);me.vertices.foreach_set("co",donkey_deform(co).astype("f").ravel());me.update()
    if "custom_normal" in me.attributes: me.attributes.remove(me.attributes["custom_normal"])
    smooth(o,75);j=J["donkey"]
    def D(q): return tuple(float(v) for v in donkey_deform([(0.0,q[0],q[1])])[0][1:])
    j["nk"]=[D(q) for q in j["nk"]];j["hd"]=D(j["hd"]);j["tl"]=[(.655,.97),(.77,.20)]
TRI={"goat":5278,"sheep":4372,"donkey":5200,"dog":7600,"chicken":6500}
def build(n):
    o=rest(n);j=J[n];deci(o,TRI[n])
    if n=="donkey": lo,hi=bb(o);o.data.transform(Matrix.Translation(V(-(lo.x+hi.x)/2,0,-lo.z)));shape_donkey(o)
    lo,hi=bb(o);f=[v.co.x for v in o.data.vertices if v.co.z<lo.z+.09*(hi.z-lo.z)];xm=(min(f)+max(f))/2;o.data.transform(Matrix.Translation(V(-xm,0,-lo.z)));a,B=skeleton(n,o,j);skin(o,a,B,j);o.name=n+"_mesh"
    clip(a,"walk",j["T"],gait(j));clip(a,"idle",6,idle(j))
    if "graze" in j: clip(a,"peck" if n=="chicken" else "graze",3 if n=="chicken" else 8,graze(j))
    leg=j["H"][0][1];print("SPEED",n,round(2*leg*math.sin(j["A"])/(.62*j["T"]),2),"m/s")
    sel([a,o]);bpy.context.scene.render.fps=24;bpy.ops.export_scene.gltf(filepath=OUT+f"/{n}.glb",use_selection=True,export_format="GLB",export_yup=True,export_apply=False,export_animations=True,export_animation_mode="NLA_TRACKS",export_force_sampling=True,export_optimize_animation_size=True,export_normals=True,export_tangents=False,export_rest_position_armature=True);print("EXPORT",n,ntri(o),tuple(round(x,3) for x in (bb(o)[1]-bb(o)[0])))
if __name__=="__main__" and a[0]=="build":
    for n in a[1:]:
        reset()
        try: build(n)
        except Exception as e: import traceback;traceback.print_exc();print("FAILED",n)
