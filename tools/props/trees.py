"""trees.py species... : builds leaf-card atlases and LOD0/1/2 trees (poplar, willow, apricot). Blender space, up = Z."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
import numpy as np,random
D=W+"/dl/"
def emis(name,fn):
    """emission material; fn(nt)->socket"""
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();o=nt.nodes.new("ShaderNodeOutputMaterial");e=nt.nodes.new("ShaderNodeEmission")
    nt.links.new(fn(nt),e.inputs[0]);nt.links.new(e.outputs[0],o.inputs[0]);m.use_backface_culling=False;return m
def attr(nt,n):
    a=nt.nodes.new("ShaderNodeAttribute");a.attribute_name=n;return a.outputs["Color"]
def camnormal(nt):
    g=nt.nodes.new("ShaderNodeNewGeometry");t=nt.nodes.new("ShaderNodeVectorTransform");t.vector_type="NORMAL";t.convert_from="WORLD";t.convert_to="CAMERA";nt.links.new(g.outputs["Normal"],t.inputs[0])
    m=nt.nodes.new("ShaderNodeVectorMath");m.operation="MULTIPLY_ADD";m.inputs[1].default_value=(.5,.5,-.5);m.inputs[2].default_value=(.5,.5,.5);nt.links.new(t.outputs[0],m.inputs[0]);return m.outputs[0]
def shot(path,cx,cz,w,h,px,py,mt,objs,eye=(0,-1,0),flat=True):
    """orthographic RGBA float render of objs seen along -eye; returns array top row first"""
    s=bpy.context.scene;s.render.engine="BLENDER_EEVEE";s.eevee.taa_render_samples=32;s.render.film_transparent=True;s.view_settings.view_transform="Raw" if flat else "Standard"
    s.render.resolution_x=px;s.render.resolution_y=py;s.render.image_settings.file_format="OPEN_EXR";s.render.image_settings.color_mode="RGBA";s.render.image_settings.color_depth="32"
    cam=bpy.data.cameras.new("c");cam.type="ORTHO";cam.ortho_scale=max(w,h);cam.clip_end=200;co=bpy.data.objects.new("c",cam);s.collection.objects.link(co);s.camera=co
    e=Vector(eye);co.location=Vector((cx if abs(e.y)>.5 else 0,cx if abs(e.x)>.5 else 0,cz))+e*60;co.rotation_euler=(-e).to_track_quat("-Z","Y").to_euler()
    old=[(o,list(o.data.materials)) for o in objs]
    if mt:
        for o in objs:
            for i in range(len(o.data.materials)): o.data.materials[i]=mt
    for o in bpy.data.objects: o.hide_render=o.type=="MESH" and o not in objs
    s.render.filepath=path;bpy.ops.render.render(write_still=True)
    for o,l in old:
        for i,x in enumerate(l): o.data.materials[i]=x
    bpy.data.objects.remove(co);im=bpy.data.images.load(path);a=np.empty(px*py*4,"f");im.pixels.foreach_get(a);bpy.data.images.remove(im);return a.reshape(py,px,4)[::-1].copy()
def bleed(a):
    """unpremultiply and fill transparent pixels from coarser levels"""
    rgb=a[...,:3].copy();al=np.clip(a[...,3:],0,1);lv=[(rgb,al)]
    while min(lv[-1][0].shape[:2])>1:
        c,w=lv[-1];h,k=c.shape[0]//2*2,c.shape[1]//2*2;f=lambda x:(x[:h:2,:k:2]+x[1:h:2,:k:2]+x[:h:2,1:k:2]+x[1:h:2,1:k:2])/4;lv.append((f(c),f(w)))
    cur=lv[-1][0]/np.maximum(lv[-1][1],1e-6)
    for c,w in reversed(lv[:-1]):
        up=np.repeat(np.repeat(cur,2,0),2,1)[:c.shape[0],:c.shape[1]]
        if up.shape!=c.shape: up=np.pad(up,((0,c.shape[0]-up.shape[0]),(0,c.shape[1]-up.shape[1]),(0,0)),mode="edge")
        t=np.clip(w*4,0,1);cur=up*(1-t)+c/np.maximum(w,1e-6)*t
    return np.concatenate([cur,al],-1)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,1e-6)**(1/2.4)-.055)
class Leaves:
    """collects leaf / twig geometry with per-corner colour"""
    def __init__(s): s.v=[];s.f=[];s.c=[]
    def leaf(s,p,d,n,L,wd,shape,col,fold=.18,curl=.15):
        d=d.normalized();x=d.cross(n).normalized();n=x.cross(d).normalized();b=len(s.v);k=len(shape)
        for t,w in shape:
            q=p+d*(t*L)-n*(curl*L*t*t)
            for sd in(-1,0,1): s.v.append(q+x*(sd*w*wd*.5)+n*(abs(sd)*fold*w*wd*.5))
        for i in range(k-1):
            for j in(0,1):
                a=b+i*3+j;s.f.append((a,a+1,a+4,a+3));g=1.0;m=1.22 if j==0 else 1
                cc=[col*(1.0 if j==0 else 1.28),col*(1.28 if j==0 else 1.0)];s.c.append((cc[0],cc[1],cc[1],cc[0]))
    def stick(s,pts,r0,r1,col):
        b=len(s.v);n=5
        for i,p in enumerate(pts):
            d=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized();x=d.orthogonal().normalized();y=d.cross(x);r=r0+(r1-r0)*i/(len(pts)-1)
            for k in range(n): t=6.283*k/n;s.v.append(p+x*(math.cos(t)*r)+y*(math.sin(t)*r))
        for i in range(len(pts)-1):
            for k in range(n): a=b+i*n+k;e=b+i*n+(k+1)%n;s.f.append((a,e,e+n,a+n));s.c.append((col,)*4)
    def ball(s,c,r,col):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r);b=len(s.v)
        for v in bm.verts: s.v.append(c+v.co)
        for f in bm.faces: s.f.append(tuple(b+v.index for v in f.verts));s.c.append(tuple(col*(1+.35*max(-.6,v.co.z/r)) for v in f.verts))
        bm.free()
    def obj(s,name):
        o=new(name,s.v,s.f,mat("lf"));a=o.data.color_attributes.new("Col","FLOAT_COLOR","CORNER")
        a.data.foreach_set("color",np.array([[*c,1] for q in s.c for c in q],"f").ravel());return o
R=random.Random(5);V=lambda *a:Vector(a)
def rv(s=1): return V(R.gauss(0,s),R.gauss(0,s),R.gauss(0,s))
DELT=[(0,.03),(.06,.62),(.2,1),(.4,.86),(.65,.48),(.85,.17),(1,.01)]
LANC=[(0,.05),(.15,.6),(.35,1),(.6,.85),(.82,.45),(1,.01)]
OVAT=[(0,.05),(.1,.55),(.3,.98),(.5,1),(.72,.7),(.9,.28),(1,.02)]
def twigcard(sp,var):
    """one leafy spray growing up the Z axis from the origin inside a 1 x 1 m cell (x -0.5..0.5, z 0..1)"""
    g=Leaves();c=sp["col"];bark=np.array(sp["twig"])
    def spray(p,d,L,r,lv):
        n=7;pts=[p]
        for i in range(n): d=(d+rv(.10)*V1+sp["grav"]*(.10 if lv else .04)).normalized();pts.append(pts[-1]+d*L/n)
        g.stick(pts,r,r*.35,bark)
        if lv<sp["lev"]:
            m=sp["side"][lv]
            for i in range(m):
                t=.12+.83*(i+R.random()*.6)/m;k=min(int(t*n),n-1);q=pts[k].lerp(pts[k+1],t*n-k);sd=1 if i%2 else -1
                a=sp["ang"]*(1+R.uniform(-.25,.25));ax=(pts[k+1]-pts[k]).normalized();sdv=V(ax.z,0,-ax.x)*sd+V(0,R.uniform(-.7,.7),0)
                spray(q,ax*math.cos(a)+sdv.normalized()*math.sin(a),L*sp["ratio"]*(1.1-t*.62)*R.uniform(.8,1.1),r*.55,lv+1)
        m=max(3,int(L*sp["dens"]))
        for i in range(m):
            t=(i+R.random())/m
            if lv==0 and t<.15: continue
            k=min(int(t*n),n-1);q=pts[k].lerp(pts[k+1],t*n-k);ax=(pts[k+1]-pts[k]).normalized();sd=1 if i%2 else -1
            sv=(V(ax.z,0,-ax.x)*sd+V(0,R.uniform(-1,.6),0)).normalized();dd=(ax*sp["fwd"]+sv+sp["grav"]*sp["droop"]+rv(.25)).normalized()
            pe=q+dd*sp["pet"];nn=(V(0,-1,.35)+rv(.45)).normalized();l=sp["leaf"][0]*R.uniform(.65,1.15)
            shade=R.uniform(.72,1.22);cc=np.array(c)*shade*np.array([R.uniform(.85,1.2),1,R.uniform(.8,1.1)])
            if R.random()<sp["pale"]: cc=np.array(sp["under"])*R.uniform(.8,1.1)
            g.leaf(pe,dd,nn,l,l*sp["leaf"][1],sp["shape"],cc,curl=R.uniform(-.05,.3))
        if sp.get("fruit") and lv>=0:
            for i in range(R.choice(sp["fruit"])):
                q=pts[R.randrange(2,n)]+V(R.uniform(-.02,.02),-.05,-.03);g.ball(q,R.uniform(.017,.022),np.array(R.choice([(.75,.27,.035),(.8,.36,.05),(.6,.33,.06)])))
    V1=V(1,.6,1)
    spray(V(0,0,.0),V(.12*(-1)**var,0,1).normalized(),sp["len"],.006,0);return g.obj(f"card{var}")
def atlas(name,sp,px=1024):
    """2 x 2 atlas; each cell is fitted to its spray; returns cell extents (metres)"""
    reset();s=bpy.context.scene;s.world=bpy.data.worlds.new("w")
    cm=emis("cm",lambda nt:attr(nt,"Col"));nm=emis("nm",camnormal);C=np.zeros((px,px,4),"f");N=np.zeros((px,px,4),"f");h=px//2;ext=[]
    for i in range(4):
        o=twigcard(sp,i);lo,hi=bb(o);w=max(hi.x-lo.x,hi.z-lo.z)*1.02;cx=(lo.x+hi.x)/2;cz=(lo.z+hi.z)/2;y,x=divmod(i,2)
        a=shot(OUT+"/_t.exr",cx,cz,w,w,h,h,cm,[o]);b=shot(OUT+"/_t.exr",cx,cz,w,w,h,h,nm,[o]);C[y*h:y*h+h,x*h:x*h+h]=bleed(a);N[y*h:y*h+h,x*h:x*h+h]=bleed(b);ext.append((w,cx/w,(cz-w/2)/w))
        print(name,i,"cell %.2f m cover %.2f"%(w,(a[...,3]>.4).mean()));bpy.data.objects.remove(o)
    C[...,:3]=srgb(C[...,:3]);C[...,3]=np.clip(C[...,3]*1.35,0,1);save_png(OUT+f"/cut_{name}.png",C)
    n=N[...,:3]*2-1;n[...,:2]*=.8;n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-6;save_png(OUT+f"/{name}_leafn.png",n*.5+.5)
    return ext
class Tree:
    def __init__(s): s.v=[];s.f=[];s.uv=[];s.br=[];s.cv=[];s.cu=[];s.cn=[];s.cc=[];s.wc=[]
    def tube(s,pts,r0,r1,n,flare=0,pw=1.0,vs=.6,base=False):
        b=len(s.v);L=0;x=None;k=len(pts)
        for i,p in enumerate(pts):
            d=(pts[min(i+1,k-1)]-pts[max(i-1,0)]).normalized();x=d.orthogonal().normalized() if x is None else (x-d*x.dot(d)).normalized();y=d.cross(x);t=i/(k-1);r=r0+(r1-r0)*t**pw
            if flare and i==0: r*=1+flare
            if i: L+=(p-pts[i-1]).length
            for j in range(n+1): a=6.28318*j/n;s.v.append(p+(x*math.cos(a)+y*math.sin(a))*r);s.uv.append((max(1,round(r0*6.28/.6))*j/n,L/vs));s.wc.append(min(1,.5+.22*p.z) if base else 1)
        for i in range(k-1):
            for j in range(n): a=b+i*(n+1)+j;s.f.append((a,a+1,a+n+2,a+n+1))
    def card(s,p,d,out,size,cell,ext,col,bend,cen):
        """quad with twig base at p growing along d, facing out"""
        w,ox,oz=ext;d=d.normalized();x=d.cross(out)
        if x.length<.05: x=d.orthogonal()
        x=x.normalized();S=size;y0,x0=divmod(cell,2);b=len(s.cv);base=p-x*((.5-ox)*S)+d*(oz*S)
        for (a,c) in((0,0),(1,0),(1,1),(0,1)):
            q=base+x*(a*S)+d*(c*S);s.cv.append(q);s.cu.append(((x0+a)/2,1-(y0+1-c)/2));m=(q-cen(q));m=(m.normalized()*.8+out*.35+V(0,0,.25)).normalized();s.cn.append(m);s.cc.append(col)
    def build(s,name,leafm,barkm):
        o=[]
        if s.f:
            t=new(name+"_wood",s.v,s.f,barkm);l=t.data.uv_layers.new(name="UVMap");l.data.foreach_set("uv",np.array([s.uv[k.vertex_index] for k in t.data.loops],"f").ravel())
            a=t.data.color_attributes.new("Color","FLOAT_COLOR","POINT");a.data.foreach_set("color",np.array([[c,c,c,1] for c in s.wc],"f").ravel());smooth(t,80);o.append(t)
        n=len(s.cv)//4;t=new(name+"_leaves",s.cv,[(4*i,4*i+1,4*i+2,4*i+3) for i in range(n)],leafm);l=t.data.uv_layers.new(name="UVMap");l.data.foreach_set("uv",np.array([s.cu[k.vertex_index] for k in t.data.loops],"f").ravel())
        a=t.data.color_attributes.new("Color","FLOAT_COLOR","POINT");a.data.foreach_set("color",np.array([[*c,1] for c in s.cc],"f").ravel());t.data.normals_split_custom_set_from_vertices(s.cn);o.append(t)
        return o
def grow(p,d,L,n,wob,pull,sag=0):
    pts=[p]
    for i in range(n): d=(d+rv(wob)+pull*(1/n)+V(0,0,-sag*(i/n))).normalized();pts.append(pts[-1]+d*(L/n))
    return pts
def at(pts,t): n=len(pts)-1;k=min(int(t*n),n-1);return pts[k].lerp(pts[k+1],t*n-k),(pts[k+1]-pts[k]).normalized()
_P=dict(H=16,stems=5,bare=.33,n=(2900,560),col=(.105,.150,.045),under=(.24,.28,.17),pale=.18,twig=(.16,.13,.08),leaf=(.058,.98),shape=DELT,pet=.028,grav=V(0,0,.15),droop=-1.2,fwd=.75,lev=1,side=[10],ang=.6,ratio=.55,dens=80,len=.62)
SP={"poplar":_P,"poplar_single":dict(_P,stems=1,bare=.24,H=17,n=(2700,480)),
"willow":dict(H=10,col=(.125,.160,.070),under=(.27,.32,.20),pale=.38,twig=(.22,.17,.06),leaf=(.085,.17),shape=LANC,pet=.006,grav=V(0,0,-.35),droop=.25,fwd=1.4,lev=1,side=[11],ang=.6,ratio=.6,dens=130,len=.8),
"apricot":dict(H=5.2,col=(.085,.140,.034),under=(.17,.24,.09),pale=.10,twig=(.13,.055,.035),leaf=(.075,.80),shape=OVAT,pet=.025,grav=V(0,0,-.1),droop=.55,fwd=.6,lev=1,side=[8],ang=.8,ratio=.6,dens=70,len=.55,fruit=[0,1,1,2,3])}
def make(name,sp,ext,lod):
    global R;R=random.Random({"poplar":11,"poplar_single":5,"willow":23,"apricot":37}[name]);T=Tree();H=sp["H"];tips=[]
    if name.startswith("poplar"):
        # slim white stems, bare below, open crowns of steep branches (Bamyan poplars are coppiced clumps)
        ns=sp["stems"];cards=[]
        for k in range(ns):
            a=k*6.283/max(ns,1)+R.uniform(-.4,.4);o0=V(math.cos(a),math.sin(a),0);b0=o0*(R.uniform(.45,1.0) if ns>1 else 0);h=H*R.uniform(.80,1.0) if k else H*.98;ln=R.uniform(.015,.085) if ns>1 else .015
            ax=grow(b0,(V(0,0,1)+o0*ln).normalized(),h,12,.022,V(0,0,.05));r0=h*R.uniform(.0068,.0088);T.tube(ax if lod==0 else ax[::4],r0,.012,(7 if ns>1 else 10) if lod==0 else 4,.35,.85,1.8,True)
            nb=(17 if ns>1 else 58) if lod==0 else (2 if ns>1 else 12);t0=sp["bare"]*R.uniform(.85,1.15)
            # branch directions first, so both LODs carry leaves in the same places
            full=17 if ns>1 else 58
            for i in range(full):
                t=t0+(.95-t0)*(i+R.random()*.8)/full;p,d0=at(ax,t);an=i*2.39996+k+R.uniform(-.5,.5);out=V(math.cos(an),math.sin(an),0);u=(t-t0)/(.95-t0)
                L=(1.15+2.0*min(1,u*3.2)*(1-u)**.7)*R.uniform(.65,1.35)*1.15;tl=R.uniform(.45,.85);d=out*math.sin(tl)+V(0,0,math.cos(tl));pts=[p]
                for j in range(4): d=(d+V(0,0,.16)+rv(.07)).normalized();pts.append(pts[-1]+d*L/4)
                if lod==0 and L>1: T.tube(pts,.008+.008*L,.004,3,0,1,1.8,True)
                elif lod==1 and i%(full//nb)==3: T.tube(pts[::2],.012+.008*L,.006,3,0,1,1.8,True)
                cards.append((pts,L,out,ax,u))
            cards.append((ax[-4:],2.2,o0,ax,1))
        N=sp["n"][lod];W0=sum(c[1] for c in cards);sz=(.58,.98) if lod==0 else (1.25,1.75);acc=0
        for pts,L,out,ax,u in cards:
            acc+=N*L/W0;m=int(acc);acc-=m
            for j in range(m):
                t=.2+.8*((j+R.random())/m);q,dr=at(pts,t);c0=min(ax,key=lambda w:abs(w.z-q.z));sc=R.uniform(*sz)*(1.12-.3*t)
                sd=V(-out.y,out.x,0)*R.gauss(0,.55)+out*R.gauss(.12,.35);d=(dr+sd+V(0,0,.25)).normalized();p=q+rv(.10)
                e=(p-V(c0.x,c0.y,p.z));e.z=0;e=e.normalized() if e.length>.05 else out;fo=(e+rv(.55)+V(0,0,.3)).normalized();fo=(fo-d*fo.dot(d)*.9).normalized();h_=R.uniform(-.07,.07)
                f=(.62+.42*t)*(.90+.12*u);T.card(p-d*sc*.12,d,fo,sc,R.randrange(4),ext,(f*(1+h_),f,f*(1-h_*1.5)),0,lambda w,c0=c0:V(c0.x*.6,c0.y*.6,w.z-.5))
    else:
        wl=name=="willow";tz=H*(.24 if wl else .2);r0=.30 if wl else .115;trunk=grow(V(0,0,0),V(R.uniform(-.08,.08),.05,1),tz,6,.05,V(0,0,.1))
        T.tube(trunk if lod==0 else trunk[::3],r0,r0*.78,11 if lod==0 else 6,.4);lim=[];nl=6 if wl else 5;cc=V(0,0,H*.60);rad=V(H*.40,H*.40,H*.42) if wl else V(H*.46,H*.46,H*.37)
        for i in range(nl):
            a=i*6.283/nl+R.uniform(-.3,.3);tl=(.18 if i==0 else R.uniform(.5,.85));out=V(math.cos(a),math.sin(a),0);p,_=at(trunk,R.uniform(.82,1));L=H*(.62 if wl else .60)*R.uniform(.85,1.1)*(1.1 if i==0 else 1)
            pts=grow(p,out*math.sin(tl)+V(0,0,math.cos(tl)),L,7,.13,V(0,0,.5));T.tube(pts if lod==0 else pts[::3]+[pts[-1]],r0*.52,r0*.07,7 if lod==0 else 4);lim.append(pts)
            if lod<2:
                m=9 if lod==0 else 3
                for k in range(m):
                    t=.22+.72*(k+R.random()*.6)/m;q,ax=at(pts,t);b=(ax.orthogonal().normalized());b.rotate(ax.to_track_quat("Z","Y").to_matrix() if False else Matrix.Rotation(k*2.4+R.random(),3,ax));l=L*(.52-.3*t)*R.uniform(.8,1.2)
                    s2=grow(q,ax*.75+b*.8,l,4,.14,V(0,0,.25),.1);T.tube(s2,r0*.20*(1.1-t),.006,4 if lod==0 else 3);lim.append(s2)
                    if lod==0:
                        for j in range(3): q2,a2=at(s2,.35+.22*j);b2=a2.orthogonal().normalized();b2.rotate(Matrix.Rotation(R.random()*6.28,3,a2));s3=grow(q2,a2*.7+b2*.8,l*.5,2,.12,V(0,0,.1));T.tube(s3,.010,.004,3);lim.append(s3)
        cen=lambda q:V(0,0,H*.5);pool=[p for pts in lim for p in pts if p.z>tz*1.05];N=(2280 if wl else 2350) if lod==0 else (440 if wl else 460);S=((.95,1.45) if wl else (.55,.85)) if lod==0 else ((1.9,2.6) if wl else (1.05,1.5))
        cl=[]  # leaf clumps around branch points, clipped to a lumpy ellipsoid
        for q in pool:
            e=V((q.x-cc.x)/rad.x,(q.y-cc.y)/rad.y,(q.z-cc.z)/rad.z);cl.append((q,e.length))
        def lump(d): return 1+.13*math.sin(3.1*d.x*2+1.3*d.z*3+1)+.12*math.sin(4.3*d.y*2-2.1*d.z*2+.5)+.08*math.sin(9*d.x+7*d.y)
        i=0
        while i<N:
            if R.random()<.68: q,_=R.choice(cl);p=q+rv(.35 if wl else .22)
            else: d=rv().normalized();p=cc+V(d.x*rad.x,d.y*rad.y,d.z*rad.z)*lump(d)*(R.uniform(.45,1)**.45)*.92
            e=V((p.x-cc.x)/rad.x,(p.y-cc.y)/rad.y,(p.z-cc.z)/rad.z);k=e.length/lump(e.normalized())
            if k>1.02 or (e.z<-.55 and R.random()<.75): continue
            out=e.normalized();f=min(1.08,.40+.66*k**1.5)*(.86+.16*(e.z*.5+.5));sc=R.uniform(*S)
            if wl: d=(V(out.x,out.y,0)*R.uniform(.35,1.0)+V(0,0,R.uniform(-1.0,.45) if e.z<.5 else R.uniform(-.2,1))+rv(.18))
            else: d=(out*.8+V(0,0,.25)+rv(.45))
            fo=(out*.9+V(0,0,.25)+rv(.40)).normalized();fo=(fo-d.normalized()*fo.dot(d.normalized())*.9).normalized();h=R.uniform(-.07,.07)
            T.card(p-d.normalized()*sc*.45,d,fo,sc,R.randrange(4),ext,(f*(1+h),f,f*(1-h*1.5)),0,cen);i+=1
    return T
def texmat(name,col,nor,alpha,rough=.8,vc=True):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes["Principled BSDF"];b.inputs["Roughness"].default_value=rough
    i=nt.nodes.new("ShaderNodeTexImage");i.image=bpy.data.images.load(col);mx=nt.nodes.new("ShaderNodeMix");mx.data_type="RGBA";mx.blend_type="MULTIPLY";mx.inputs[0].default_value=1
    if vc: a=nt.nodes.new("ShaderNodeVertexColor");a.layer_name="Color";nt.links.new(i.outputs[0],mx.inputs[6]);nt.links.new(a.outputs[0],mx.inputs[7]);nt.links.new(mx.outputs[2],b.inputs["Base Color"])
    else: nt.links.new(i.outputs[0],b.inputs["Base Color"])
    if alpha: nt.links.new(i.outputs[1],b.inputs["Alpha"])
    if nor:
        k=nt.nodes.new("ShaderNodeTexImage");k.image=bpy.data.images.load(nor);k.image.colorspace_settings.name="Non-Color";n=nt.nodes.new("ShaderNodeNormalMap");nt.links.new(k.outputs[0],n.inputs[1]);nt.links.new(n.outputs[0],b.inputs["Normal"])
    m.use_backface_culling=False;return m
def flatmat(col,alpha):
    def f(nt):
        i=nt.nodes.new("ShaderNodeTexImage");i.image=bpy.data.images.load(col);a=attr(nt,"Color");mx=nt.nodes.new("ShaderNodeMix");mx.data_type="RGBA";mx.blend_type="MULTIPLY";mx.inputs[0].default_value=1;nt.links.new(i.outputs[0],mx.inputs[6]);nt.links.new(a,mx.inputs[7]);return mx.outputs[2]
    m=emis("flat",f);nt=m.node_tree
    if alpha:
        e=[n for n in nt.nodes if n.type=="EMISSION"][0];t=nt.nodes.new("ShaderNodeBsdfTransparent");x=nt.nodes.new("ShaderNodeMixShader");i=[n for n in nt.nodes if n.type=="TEX_IMAGE"][0];g=nt.nodes.new("ShaderNodeMath");g.operation="GREATER_THAN";g.inputs[1].default_value=.4;nt.links.new(i.outputs[1],g.inputs[0])
        nt.links.new(g.outputs[0],x.inputs[0]);nt.links.new(t.outputs[0],x.inputs[1]);nt.links.new(e.outputs[0],x.inputs[2]);nt.links.new(x.outputs[0],[n for n in nt.nodes if n.type=="OUTPUT_MATERIAL"][0].inputs[0])
    return m
def cross(name,w,h,cells,m,z0=0,cols=2):
    """crossed billboards: every view gets one vertical strip pair; normals fan outward"""
    Vv=[];F=[];U=[];Nn=[];C=[]
    for i,a in enumerate((0,math.pi/2)):
        dx=V(math.cos(a),math.sin(a),0);nr=V(dx.y,-dx.x,0);b=len(Vv)
        for k in range(cols+1):
            t=k/cols
            for zt in(0,1): Vv.append(dx*((t-.5)*w)+V(0,0,z0+zt*h));U.append((cells[i][0]+(cells[i][1]-cells[i][0])*t,zt));Nn.append((nr*.55+dx*((t-.5)*1.6)+V(0,0,.45+.35*zt)).normalized())
        for k in range(cols): q=b+2*k;F.append((q,q+2,q+3,q+1))
    o=new(name,Vv,F,m);l=o.data.uv_layers.new(name="UVMap");l.data.foreach_set("uv",np.array([U[k.vertex_index] for k in o.data.loops],"f").ravel());o.data.normals_split_custom_set_from_vertices(Nn);return o
if __name__=="__main__":
    BARK={"poplar":"poplar_bark","poplar_single":"poplar_bark","willow":"willow_bark","apricot":"apricot_bark"}
    for name in sys.argv[sys.argv.index("--")+1:]:
        sp=SP[name];ext=atlas(name,sp)
        ex=(1,sum(e[1] for e in ext)/4,sum(e[2] for e in ext)/4)
        for lod in(0,1):
            reset();lm=texmat(name+"_leaf",OUT+f"/cut_{name}.png",OUT+f"/{name}_leafn.png",True,.62);bm=texmat(name+"_bark",OUT+f"/{BARK[name]}_col.png",OUT+f"/{BARK[name]}_nor.png",False,.9)
            os_=make(name,sp,ex,lod).build(name,lm,bm);export(OUT+f"/{name}_lod{lod}.glb",os_)
            if lod==0:
                bpy.context.scene.world=bpy.data.worlds.new("w");lo,hi=bb(os_);w=2*max(abs(lo.x),abs(hi.x),abs(lo.y),abs(hi.y))*1.01;h=hi.z*1.01;P=1024 if h>w else round(512*h/w/4)*4;pw=round(P*w/h/4)*4
                fl=flatmat(OUT+f"/cut_{name}.png",True);fb=flatmat(OUT+f"/{BARK[name]}_col.png",False);os_[0].data.materials[0]=fb;os_[1].data.materials[0]=fl;im=[]
                for eye in((0,-1,0),(1,0,0)): im.append(bleed(shot(OUT+"/_t.exr",0,h/2,w,h,pw,P,None,os_,eye)))
                C=np.concatenate(im,1);C[...,:3]=srgb(np.clip(C[...,:3]*.9,0,1));C[...,3]=np.clip(C[...,3]*1.3,0,1);save_png(OUT+f"/cut_{name}_bb.png",C);dim=(w,h)
        reset();m=texmat(name+"_billboard",OUT+f"/cut_{name}_bb.png",None,True,.85,False);o=cross(name+"_bb",dim[0],dim[1],((0,.5),(.5,1)),m);export(OUT+f"/{name}_lod2.glb",[o])
