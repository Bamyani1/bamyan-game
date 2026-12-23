"""props_build.py names... : props modelled here (own work), textured with CC0 sets. Blender space: front = -Y, up = Z."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
import random,numpy as np
from mathutils.bvhtree import BVHTree
V=lambda *a:Vector(a);R=random.Random(3);PT=OUT+"/pt_"  # prop textures from prop_tex.py
def tm(name,tex=None,col=None,rough=.8,metal=0,alpha=1):
    """textured material: <tex>_col, <tex>_nor from build/, optional tint; vertex AO comes with the mesh"""
    m=bpy.data.materials.get(name)
    if m: return m
    m=mat(name,col or (1,1,1),rough,metal,alpha);nt=m.node_tree;b=nt.nodes["Principled BSDF"];vc=nt.nodes.new("ShaderNodeVertexColor");vc.layer_name="Color"
    if tex:
        i=nt.nodes.new("ShaderNodeTexImage");i.image=bpy.data.images.load(PT+tex+"_col.png",check_existing=True);x=nt.nodes.new("ShaderNodeMix");x.data_type="RGBA";x.blend_type="MULTIPLY";x.inputs[0].default_value=1;nt.links.new(i.outputs[0],x.inputs[6])
        if col: y=nt.nodes.new("ShaderNodeMix");y.data_type="RGBA";y.blend_type="MULTIPLY";y.inputs[0].default_value=1;y.inputs[7].default_value=(*col,1);nt.links.new(i.outputs[0],y.inputs[6]);nt.links.new(y.outputs[2],x.inputs[6])
        nt.links.new(vc.outputs[0],x.inputs[7]);nt.links.new(x.outputs[2],b.inputs["Base Color"])
        if os.path.exists(PT+tex+"_nor.png"):
            k=nt.nodes.new("ShaderNodeTexImage");k.image=bpy.data.images.load(PT+tex+"_nor.png",check_existing=True);k.image.colorspace_settings.name="Non-Color";n=nt.nodes.new("ShaderNodeNormalMap");nt.links.new(k.outputs[0],n.inputs[1]);nt.links.new(n.outputs[0],b.inputs["Normal"])
    return m
def uvbox(o,tile=1.0,long=True):
    """box mapping in metres; V runs along the part's longest side when long"""
    me=o.data;l=me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name="UVMap");l.name="UVMap";lo,hi=bb(o);d=hi-lo;ax=max(range(3),key=lambda k:d[k]);off=(R.random(),R.random())
    for p in me.polygons:
        n=p.normal;k=max(range(3),key=lambda i:abs(n[i]));a=[i for i in range(3) if i!=k]
        if long and ax in a: v=ax;u=[i for i in a if i!=ax][0]
        else: u,v=a
        for li in p.loop_indices: c=me.vertices[me.loops[li].vertex_index].co;l.data[li].uv=(c[u]/tile+off[0],c[v]/tile+off[1])
    return o
def uvscale(o,su,sv):
    for d in o.data.uv_layers[0].data: d.uv=(d.uv[0]*su,d.uv[1]*sv)
    return o
def ao(os_,rays=40,dist=.7,lo_=.38,ground=True,power=1.0):
    """vertex occlusion written to 'Color' (corner domain)"""
    vs=[];fs=[]
    for o in os_:
        b=len(vs);vs+=[o.matrix_world@v.co for v in o.data.vertices];fs+=[[b+i for i in p.vertices] for p in o.data.polygons if not (o.data.materials and o.data.materials[p.material_index] and o.data.materials[p.material_index].name.startswith("glass"))]
    if ground: b=len(vs);z=min(v.z for v in vs)-.002;vs+=[V(-20,-20,z),V(20,-20,z),V(20,20,z),V(-20,20,z)];fs.append([b,b+1,b+2,b+3])
    T=BVHTree.FromPolygons(vs,fs);r=np.random.default_rng(1);D=r.normal(size=(rays,3));D/=np.linalg.norm(D,axis=1,keepdims=True)
    for o in os_:
        me=o.data
        if "Color" in me.color_attributes: me.color_attributes.remove(me.color_attributes["Color"])
        a=me.color_attributes.new("Color","FLOAT_COLOR","CORNER");cache={};out=np.ones((len(me.loops),4),"f");M=o.matrix_world
        for p in me.polygons:
            for li in p.loop_indices:
                n=me.corner_normals[li].vector;vi=me.loops[li].vertex_index;k=(vi,round(n.x,1),round(n.y,1),round(n.z,1))
                if k not in cache:
                    c=M@(me.vertices[vi].co.lerp(p.center,.04))+n*.004;h=0
                    for d in D:
                        d=Vector(d);d=(d+n*1.02).normalized();q=T.ray_cast(c,d,dist)
                        if q[0] is not None: h+=1-q[3]/dist*.6
                    cache[k]=max(lo_,(1-h/rays)**power)
                out[li,:3]=cache[k]
        a.data.foreach_set("color",out.ravel())
def fin(name,parts,dist=.7,lo_=.38,aojoin=True,ground=True,center=True):
    o=join(parts,name) if len(parts)>1 else parts[0];o.name=name
    if center: ground_center([o])
    ao([o],dist=dist,lo_=lo_,ground=ground);export(OUT+f"/{name}.glb",[o])
def grid(name,nx,ny,fn,m,uv=lambda u,v:(u,v),thick=0):
    vs=[];U=[];F=[]
    for j in range(ny+1):
        for i in range(nx+1): u,v=i/nx,j/ny;vs.append(fn(u,v));U.append(uv(u,v))
    for j in range(ny):
        for i in range(nx): a=j*(nx+1)+i;F.append((a,a+1,a+nx+2,a+nx+1))
    o=new(name,vs,F,m,U);smooth(o,70);return o
def noise(x,y,s=0): return math.sin(x*1.7+s)*math.cos(y*2.3-s*1.3)+.5*math.sin(x*4.1+y*3.3+s*2)+.25*math.sin(x*9.3-y*8.1+s)
wood=lambda c=(1,1,1),n="wood":tm(n,"wood",c,.85)
def plank(c,s,m=None,b=.004,rot=(0,0,0),tile=.9):
    o=box("p",(0,0,0),s,m or wood(),b,1);uvbox(o,tile);o.data.transform(Matrix.Translation(Vector(c))@__import__("mathutils").Euler(rot).to_matrix().to_4x4());return o
def pipe(a,b,r,m,n=8,tile=.5):
    o=cyl("c",a,b,r,m,n);L=(V(*a)-V(*b)).length;smooth(o,50);uvbox(o,tile);return o
def tb(pts,r,m,n=8,res=0,closed=False,tile=.5):
    o=tube("t",pts,r,m,n,closed,res);smooth(o,60);uvbox(o,tile);return o
def crate_parts(w=.52,d=.34,h=.24,m=None):
    P=[];t=.011;m=m or wood()
    for x in(-1,1):
        for y in(-1,1): P.append(plank((x*(w/2-.02),y*(d/2-.02),h/2),(.03,.03,h),m))
    for k in range(3):
        z=.045+k*(h-.075)/2
        for y in(-1,1): P.append(plank((R.uniform(-.004,.004),y*(d/2+t/2-.004),z+R.uniform(-.004,.004)),(w,t,.058),m,.002,(0,R.uniform(-.012,.012),0)))
        for x in(-1,1): P.append(plank((x*(w/2+t/2-.004),0,z+.004),(t,d-.01,.058),m,.002))
    for k in range(4): P.append(plank((0,-d/2+d*(k+.5)/4,.012),(w-.02,d/4-.012,t),m,.002))
    return P
def heap(item,n,w,d,h,tri,scale,crown=.07):
    """items packed in a crate: a hex-like layer on a domed heap"""
    P=[];lo,hi=bb(item);s=scale/max(hi-lo);item.data.transform(Matrix.Scale(s,4)@Matrix.Translation(-(lo+hi)/2));deci(item,tri);nx=max(2,round(math.sqrt(n*w/d)));ny=max(2,round(n/nx))
    for lay in range(2):
        for i in range(nx-lay):
            for j in range(ny-lay):
                x=(-.5+(i+.5+lay*.5)/nx)*w+R.uniform(-.1,.1)*scale;y=(-.5+(j+.5+lay*.5)/ny)*d+R.uniform(-.1,.1)*scale;c=(1-(2*x/w)**2)*(1-(2*y/d)**2)
                if lay and R.random()<.25: continue
                o=item.copy();o.data=item.data.copy();bpy.context.scene.collection.objects.link(o);q=__import__("mathutils").Euler((R.uniform(0,6.3),R.uniform(0,6.3),R.uniform(0,6.3)) if lay==0 or True else (0,0,0)).to_matrix().to_4x4()
                o.data.transform(Matrix.Translation(V(x,y,h-scale*.35+crown*c+lay*scale*.62))@q);P.append(o)
    bpy.data.objects.remove(item);return P
def B_crate_empty(): fin("crate_wood",crate_parts())
def item_from(path,pred=None):
    ms=imp(path);o=join(ms,"item") if len(ms)>1 else ms[0];return o
def produce(name,path,n,tri,scale,tint=None):
    it=item_from(path);weld(it,1e-5)
    for m in it.data.materials: m.name=name+"_skin"
    P=heap(it,n,.46,.28,.20,tri,scale);it2=join(P,"heap");smooth(it2,60);base=grid("base",3,3,lambda u,v:V((u-.5)*.48,(v-.5)*.30,.165),tm("dark",None,(.05,.035,.025),1))
    c=join(crate_parts()+[base],name);ao([c,it2],dist=.25,lo_=.25);o=join([c,it2],name);export(OUT+f"/{name}.glb",[o])
def B_crate_potatoes(): produce("crate_potatoes",PATH["potato"],30,64,.092)
def B_crate_tomatoes(): produce("crate_tomatoes",PATH["tomato"],40,70,.072)
def B_crate_onions(): produce("crate_onions",W+"/dl/yellow_onion/yellow_onion.gltf",32,76,.082)
def stall_parts(awn="awning"):
    P=[];w,d=2.4,1.15;m=wood();pole=tm("pole","wood",(.78,.68,.56),.85)
    for x in(-1,1):
        P.append(pipe((x*w/2,-d/2,0),(x*w/2+R.uniform(-.02,.02),-d/2-.02,2.12),.032,pole,9));P.append(pipe((x*w/2,d/2,0),(x*w/2,d/2,2.42),.032,pole,9))
        P.append(plank((x*(w/2-.02),0,.72),(.035,d,.07),m));P.append(pipe((x*w/2,-d/2-.03,2.10),(x*w/2,d/2+.02,2.40),.022,pole,7));P.append(plank((x*(w/2-.02),0,.28),(.03,d,.06),m))
    for y in(-d/2-.02,d/2+.02): P.append(pipe((-w/2-.12,y,2.1 if y<0 else 2.4),(w/2+.12,y,2.12 if y<0 else 2.4),.024,pole,7));P.append(plank((0,y*.98,.74),(w,.035,.09),m))
    for k in range(8): P.append(plank((R.uniform(-.02,.02),-d/2+d*(k+.5)/8,.785+R.uniform(-.003,.003)),(w+.06,d/8-.012,.022),m,.003,(0,0,R.uniform(-.004,.004))))
    for k in range(5): P.append(plank((R.uniform(-.02,.02),-d/2+d*(k+.5)/5,.32),(w-.06,d/5-.03,.018),m,.003))
    def aw(u,v):
        x=(u-.5)*(w+.5);bay=abs(math.sin(math.pi*2*u));y=-d/2-.35+(d+.5)*v;t=max(0,min(1,(y+d/2)/d));z=2.13+.30*t+.02-.055*bay*math.sin(math.pi*min(1,max(0,t)))**.8+.012*noise(x*2,y*2)
        if v<.18: z-=.10*(1-v/.18)+.012*math.sin(x*9)
        return V(x,y,z)
    P.append(grid("aw",26,11,aw,tm(awn,awn,None,.92),lambda u,v:(u,v*.55)))
    P.append(grid("val",26,2,lambda u,v:aw(u,0)+V(0,-.004-.02*v+.012*math.sin(u*40),-.17*v*(1 if v<1 else .86+.14*abs(math.cos(u*math.pi*13)))),tm(awn,awn,None,.92),lambda u,v:(u,-.09*v)))
    return P
def B_market_stall(): fin("market_stall",stall_parts(),dist=1.0,lo_=.45)
def B_stall_goods():
    # glb with goods: merged from the finished crates
    P=stall_parts("awning_b");base=join(P,"stall");ao([base],dist=1.0,lo_=.45);L=[base]
    for k,(n,x,y) in enumerate((("crate_potatoes",-.9,-.32),("crate_tomatoes",-.32,-.32),("crate_onions",.27,-.32),("crate_wood",.86,-.30))):
        ms=imp(OUT+f"/{n}.glb");o=join(ms,n)
        if k<3: deci(o,1000)
        o.data.transform(Matrix.Translation(V(x,y,.80))@Matrix.Rotation(.18,4,"X")@Matrix.Rotation(R.uniform(-.06,.06),4,"Z"));L.append(o)
        for a in o.data.color_attributes: a.name="Color"
    o=join(L,"market_stall_goods");export(OUT+"/market_stall_goods.glb",[o])
RUG=lambda:tm("carpet","rug",None,.95)
def B_carpet_flat():
    def f(u,v): x,y=(u-.5)*1.4,(v-.5)*2.1;return V(x+.006*math.sin(v*9),y,.014+.006*max(0,noise(x*2.1,y*1.7,1)))
    P=[grid("g",10,14,f,RUG())]
    for s in(0,1): P.append(grid("fr",10,1,lambda u,v,s=s:V((u-.5)*1.4+.006*math.sin(s*9),(s-.5)*2.1+(v*.07)*(1 if s else -1),.012*(1-v)+.002),tm("fringe","fringe",None,.95),lambda u,v:(u*4,v)))
    fin("carpet_flat",P,dist=.1)
def B_carpet_rolled():
    # rolled along X: spiral section, pattern outside
    n=64;turn=4.2;r0,r1=.03,.105;pts=[]
    for i in range(n+1): t=i/n;a=t*turn*6.283;r=r0+(r1-r0)*t;pts.append((r*math.cos(a),r*math.sin(a)*.94+.1))
    L=[0]
    for i in range(n): L.append(L[-1]+math.dist(pts[i],pts[i+1]))
    Lt=L[-1];m=RUG();o=grid("roll",3,n,lambda u,v:V((u-.5)*1.4+.012*math.sin(v*20),pts[round(v*n)][0],pts[round(v*n)][1]),m,lambda u,v:(u,L[round(v*n)]/2.1+.15))
    s=o.modifiers.new("s","SOLIDIFY");s.thickness=.008;s.offset=-1;sel([o]);bpy.ops.object.modifier_apply(modifier="s");smooth(o,60)
    P=[o]+[tb([(x+.004*math.sin(k),.108*math.cos(k*.5236),.1+.102*math.sin(k*.5236)) for k in range(12)],.005,tm("rope","fringe",(.7,.6,.45),.95),6,0,True) for x in(-.38,.36)]
    fin("carpet_rolled",P,dist=.25,lo_=.3)
def B_carpet_hung():
    P=[pipe((-.95,0,2.15),(.95,0,2.15),.022,tm("pole","wood",(.78,.68,.56),.85),8)]
    def f(u,v):
        s=v*2.1;x=(u-.5)*1.4;amp=.028*min(1,abs(s-.35)*1.4);w=amp*math.sin(u*17+.8*math.sin(v*4))
        if s<.30: return V(x,.032+w*.3,1.87+s)
        if s<.36: a=(s-.30)/.06*math.pi;return V(x,.032*math.cos(a),2.15+.034*math.sin(a))
        return V(x*(1-.02*v),-.034-w-.03*math.sin(v*3),2.15-(s-.36))
    P.append(grid("h",24,30,f,RUG()));fin("carpet_hung",P,dist=.3,lo_=.45,ground=False)
def tea_glass(at=(0,0,0),tea=True):
    x,y,z=at;g=lathe("g",[(.0,.004),(.022,.004),(.026,.008),(.0265,.03),(.029,.082),(.0305,.09),(.0290,.09),(.0275,.082),(.0245,.030),(.022,.011),(0,.010)],tm("glass_clear",None,(.12,.15,.14),.04,0,.10),16,"Z",at);P=[g]
    if tea: P.append(lathe("t",[(0,.0115),(.0215,.012),(.024,.030),(.0265,.070),(0,.0705)],tm("tea",None,(.30,.055,.004),.3),14,"Z",at))
    return P
def B_tea_glass(): fin("tea_glass",tea_glass(),dist=.05,lo_=.7,ground=False)
def teapot(at=(0,0,0),s=1,m=None):
    m=m or tm("enamel","enamel",None,.25);x,y,z=at;P=[lathe("b",[(0,.0),(.055,.0),(.06,.006),(.084,.035),(.092,.066),(.086,.098),(.064,.122),(.046,.130),(.047,.134),(.044,.137),(.030,.146),(.012,.152),(.006,.156),(.011,.164),(.010,.172),(0,.175)],m,24)]
    sp=[V(.078,0,.05),V(.115,0,.066),V(.135,0,.10),V(.158,0,.132)];q=tb(sp,.013,m,8,3)
    for v in q.data.vertices: t=(v.co.x-.078)/.08;c=min(sp,key=lambda a:(a-v.co).length);v.co=v.co.lerp(Vector((v.co.x,0,v.co.z)),0) ;v.co.y*=1.15-.45*max(0,min(1,t))
    P.append(q);P.append(tb([(-.076,0,.105),(-.115,0,.118),(-.135,0,.088),(-.118,0,.050),(-.086,0,.042)],.0068,m,8,3))
    for o in P: o.data.transform(Matrix.Translation(V(*at))@Matrix.Scale(s,4))
    return P
def B_teapot(): fin("teapot",teapot(),dist=.08,lo_=.6)
def B_tea_set():
    tr=lathe("tray",[(0,.004),(.20,.004),(.215,.012),(.225,.022),(.229,.021),(.218,.008),(.205,0),(0,0)],tm("tray","brass",None,.35,1),36);P=[tr]+teapot((-.06,.05,.005))
    for x,y in((.085,-.02),(.03,-.10),(.12,.06),(-.06,-.125)): P+=tea_glass((x,y,.005))
    P.append(lathe("bowl",[(0,.004),(.025,.004),(.035,.012),(.052,.036),(.054,.036),(.036,.010),(0,.008)],tm("enamel","enamel",None,.25),18,"Z",(-.15,-.06,.004)));bw=[box("c",(-.15+R.uniform(-.022,.022),-.06+R.uniform(-.022,.022),.028+R.uniform(0,.012)),(.013,.013,.013),tm("sugar",None,(.80,.72,.55),.5),.001,1,(R.random(),R.random(),R.random())) for k in range(9)]
    fin("tea_set",P+bw,dist=.1,lo_=.5)
def B_bread_stack():
    P=[];m=tm("bread","bread",None,.85);z=.012
    cl=grid("cloth",8,8,lambda u,v:V((u-.5)*.78,(v-.5)*.52,.004+.006*abs(noise(u*7,v*6))),tm("cloth","linen",(.80,.76,.68),.95),lambda u,v:(u*2.6,v*1.8));P.append(cl)
    for k in range(9):
        a=R.uniform(-.14,.14);ox,oy=R.uniform(-.025,.025),R.uniform(-.02,.02);sag=.010*k/9;n=26;rs=[(0,0),(.55,0),(.86,.0),(1,.45),(.93,1),(.6,.82),(0,.80)];vs=[];U=[];F=[];th=.019
        for i,(r,t) in enumerate(rs):
            for j in range(n):
                q=j*6.283/n;w=1+.03*math.sin(3*q+k)+.02*math.sin(5*q-k);x=.29*r*w*math.copysign(abs(math.cos(q))**.82,math.cos(q));y=.13*r*w*math.sin(q)*(1+.10*math.cos(q));dz=-sag*(abs(x)/.29)**2*2+.004*math.sin(x*22+k)*r;X=V(x*math.cos(a)-y*math.sin(a)+ox,x*math.sin(a)+y*math.cos(a)+oy,z+t*th+dz);vs.append(X);U.append((x/.62+.5,y/.30+.5))
        for i in range(len(rs)-1):
            for j in range(n): F.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
        o=new("br",vs,F,m,U);weld(o,1e-5);smooth(o,70);P.append(o);z+=th*.93
    fin("bread_stack",P,dist=.12,lo_=.35)
def wheel(c,r,w,m_r,m_t,spokes=20,rs=.0022):
    x,y,z=c;P=[]
    for rr,q,mm,nn in((r-.018,.018,m_t,8),(r-.040,.010,m_r,6)): o=tube("t",[(x,y+math.cos(t*6.283/28)*rr,z+math.sin(t*6.283/28)*rr) for t in range(28)],q,mm,nn,True);smooth(o,60);uvbox(o,.4);P.append(o)
    P.append(pipe((x-w,y,z),(x+w,y,z),.018,m_r,10))
    for i in range(spokes): a=i*6.283/spokes;s=w*.8*(1 if i%2 else -1);b=a+(.35 if i%4<2 else -.35);P.append(cyl("s",(x+s,y+.016*math.cos(b),z+.016*math.sin(b)),(x,y+(r-.045)*math.cos(a),z+(r-.045)*math.sin(a)),rs,m_r,4,cap=False))
    return P
def B_hand_cart():
    m=wood();st=tm("cart_steel","rust",(.75,.72,.70),.7,.6);rb=tm("rubber",None,(.035,.034,.033),.9);P=[]
    for k in range(9): P.append(plank((-.5+(k+.5)/9,R.uniform(-.015,.015),.74+R.uniform(-.002,.002)),(1/9-.007,1.75,.024),m,.003))
    for y in(-.8,-.27,.27,.8): P.append(plank((0,y,.70),(1.0,.05,.055),m))
    for x in(-.42,.42): P.append(plank((x,0,.655),(.05,1.75,.05),m));P.append(pipe((x,.8,.66),(x*.92,1.38,.86),.017,st))
    P.append(pipe((-.40,1.37,.86),(.40,1.37,.86),.017,st))
    for x in(-.49,.49): P.append(plank((x,0,.80),(.022,1.75,.09),m))
    for y in(-.87,.87): P.append(plank((0,y,.80),(.96,.022,.09),m))
    for y in(-.52,.48):
        P.append(pipe((-.40,y,.33),(.40,y,.33),.013,st))
        for x in(-.40,.40): P+=wheel((x*1.06,y,.33),.33,.035,st,rb,18);P.append(plank((x,y,.49),(.035,.05,.33),m))
    fin("hand_cart",P,dist=.6)
def B_power_pole():
    w=tm("pole_wood","wood",(.62,.52,.42),.9);st=tm("galv","rust",(.75,.75,.76),.6,.5);cer=tm("ceramic",None,(.42,.20,.12),.25);P=[uvbox(lathe("p",[(0,0),(.155,0),(.15,.3),(.105,8.4),(.095,8.45),(0,8.46)],w,12),.9)]
    for z,L in((7.9,2.0),(7.2,1.3)):
        P.append(plank((0,-.12,z),(L,.09,.11),w,.006))
        for s in(-1,1): P.append(pipe((s*.42,-.14,z-.02),(0,-.13,z-.45),.012,st,6))
        for x in((-.9,-.45,.45,.9) if L>1.5 else (-.55,.55)): P.append(pipe((x,-.12,z+.05),(x,-.12,z+.12),.009,st,6));P.append(lathe("i",[(0,.10),(.028,.10),(.046,.115),(.044,.135),(.030,.145),(.042,.158),(.040,.178),(.022,.19),(.030,.20),(.026,.215),(0,.22)],cer,10,"Z",(x,-.12,z)))
    P.append(box("bx",(.0,-.21,2.6),(.30,.17,.42),tm("meterbox","paint",(.42,.46,.46),.6,.2),.012));uvbox(P[-1],.6);P.append(tb([(.05,-.16,2.8),(.08,-.17,3.6),(.10,-.13,6.9),(.40,-.12,7.35)],.010,tm("rubber",None,(.035,.034,.033),.9),6))
    fin("power_pole",P,dist=.6,lo_=.5,center=False)
def B_street_lamp():
    st=tm("galv","rust",(.80,.81,.82),.55,.55);P=[]
    P.append(uvbox(lathe("p",[(0,0),(.16,0),(.16,.025),(.075,.03),(.072,1.1),(.055,1.15),(.038,6.3),(0,6.3)],st,14),.7));P.append(tb([(0,0,6.1),(0,-.15,6.42),(0,-.7,6.58),(0,-1.3,6.62)],.027,st,8,4));P.append(plank((0,-1.50,6.62),(.22,.52,.07),tm("lamp_body","paint",(.42,.44,.45),.5,.4),.02));P.append(box("l",(0,-1.52,6.583),(.17,.40,.012),mat("lamp_glass",(.95,.93,.85),.2),.003))
    P.append(box("d",(0,-.076,.75),(.10,.01,.32),tm("lamp_body","paint",(.42,.44,.45),.5,.4),.004))
    sp=[box("sf",(0,0,0),(.98,.55,.03),tm("alu",None,(.62,.63,.64),.4,.9),.004),grid("sc",1,1,lambda u,v:V((u-.5)*.95,(v-.5)*.52,.0165),tm("solar_cells","solar",None,.12),lambda u,v:(v,u))];o=join(sp,"sp");o.data.transform(Matrix.Translation(V(0,-.02,6.62))@Matrix.Rotation(-.55,4,"X"));P.append(o);P.append(pipe((0,0,6.28),(0,0,6.6),.024,st));P.append(plank((0,.13,6.1),(.24,.16,.30),tm("lamp_body","paint",(.42,.44,.45),.5,.4),.01))
    fin("street_lamp",P,dist=.5,lo_=.55,center=False)
def B_gate():
    for nm,c in(("gate_blue",(.10,.28,.46)),("gate_green",(.085,.27,.155))):
        reset();m=tm("gate_paint","paintrust_"+nm[5:],None,.55,.25);st=tm("steel","rust",None,.7,.5);lv=[];w,h=1.5,2.35
        for s in(-1,1):
            P=[];x0=0;D=-s  # leaf runs from the hinge toward the centre
            q=lambda x,z,sx,sz,y=0,t=.045:P.append(uvbox(box("f",(D*x,y,z),(sx,t,sz),m,.004,1),1.5,False))
            for x in(.03,w-.03): q(x,h/2+.06,.055,h)
            for z in(.09,.80,1.62,h+.03): q(w/2,z,w-.05,.055)
            q(w/2,h/2+.06,w-.06,h-.05,.004,.006)
            for a,b in((.11,.78),(.82,1.60),(1.65,h)):
                for k in(0,1): cx=w*(.27+.46*k);sz=b-a-.12;q(cx,(a+b)/2,.50,sz,-.010,.016);q(cx,(a+b)/2,.36,sz-.14,-.020,.014)
            for k in range(6): cx=w*(k+.5)/6;P.append(uvbox(cyl("sp",(D*cx,0,h+.05),(D*cx,0,h+.19),.012,m,6,.001),1.5,False))
            for z in(.35,2.05): P.append(pipe((0,-.03,z-.07),(0,-.03,z+.07),.018,st))
            t=[(D*(w-.14)+.05*math.sin(a*.5236),-.045-.008*math.cos(a*.5236),1.15+.05*math.cos(a*.5236)) for a in range(12)];P.append(tb(t,.007,st,6,0,True));P.append(cyl("k",(D*(w-.14),-.02,1.2),(D*(w-.14),-.055,1.2),.018,st,8))
            if s>0: P.append(plank((D*(w-.05),-.05,1.35),(.42,.022,.035),st,.004))
            o=join(P,"leaf_l" if s>0 else "leaf_r");o.location=(s*(w+.012),0,0);lv.append(o)
        pp=[]
        for s in(-1,1): pp.append(uvbox(box("post",(s*(w+.075),0,(h+.2)/2),(.10,.10,h+.2),m,.006,1),1.5,False))
        fr=join(pp,"frame");L=[fr]+lv;bpy.context.view_layer.update();ao(L,dist=.25,lo_=.45);export(OUT+f"/{nm}.glb",L)
def B_window():
    for nm,tint in(("window_frame",(.16,.36,.44)),("window_frame_wood",(.80,.68,.54))):
        reset();m=tm("frame_"+nm,"chipped" if nm=="window_frame" else "wood",None if nm=="window_frame" else tint,.75);g=tm("glass",None,(.10,.13,.13),.08,0,.55);P=[];w,h,t=1.1,1.25,.07
        for x in(-1,1): P.append(plank((x*(w/2-t/2),0,h/2),(t,.10,h),m));P.append(plank((x*.02,-.02,h/2),(.035,.05,h-2*t),m))
        for z in(t/2,h-t/2): P.append(plank((0,0,z),(w,.10,t),m))
        P.append(plank((0,-.035,-.012),(w+.12,.19,.035),m))
        for s in(-1,1):
            c=s*(w/4-.012);sw=w/2-t-.012
            for x in(-1,1): P.append(plank((c+x*(sw/2-.02),-.02,h/2),(.04,.04,h-2*t),m,.003))
            for z in(t+.02,h*.38,h*.68,h-t-.02): P.append(plank((c,-.02,z),(sw,.036,.034),m,.003))
            P.append(box("gl",(c,-.012,h/2),(sw-.05,.004,h-2*t-.04),g))
        P.append(plank((.055,-.05,h*.52),(.012,.02,.10),tm("steel","rust",None,.7,.5)));fin(nm,P,dist=.25,lo_=.5,ground=False)
def B_scaffolding():
    st=tm("scaf","rust",(.85,.78,.72),.65,.5);P=[];w,d=2.4,1.1
    for x in(-w/2,w/2):
        for y in(-d/2,d/2): P.append(pipe((x,y,.0),(x,y,4.2),.024,st,8));P.append(plank((x,y,.006),(.15,.15,.012),st,.002))
        for z in(.35,1.95,2.95,3.95): P.append(pipe((x,-d/2-.1,z),(x,d/2+.1,z),.024,st,8))
        P.append(pipe((x+.045,-d/2,.4),(x+.045,d/2,1.9),.02,st,7))
    for y in(-d/2,d/2):
        for z in(.40,2.0,2.98,3.98): P.append(pipe((-w/2-.14,y+.045,z),(w/2+.14,y+.045,z),.024,st,8))
        P.append(pipe((-w/2,y-.045,.4),(w/2,y-.045,2.0),.022,st,7));P.append(pipe((w/2,y-.045,2.0),(-w/2,y-.045,3.95),.022,st,7))
    for x in(-w/2,w/2):
        for y in(-d/2,d/2):
            for z in(.38,1.97,2.96,3.96): P.append(box("cl",(x+.01,y+.02,z),(.07,.08,.075),st,.008,1))
    for k in range(4): P.append(plank((R.uniform(-.08,.08),-.40+k*.262,2.05),(2.9,.235,.042),tm("wood","wood",None,.85),.005,(0,0,R.uniform(-.012,.012))))
    fin("scaffolding",P,dist=.5,lo_=.5)
def B_ladder():
    m=tm("pole","wood",(.78,.68,.56),.85);P=[]
    for s in(-1,1): P.append(tb([(s*.24,0,0),(s*.225+.008,0,1.3),(s*.205-.006,0,2.6),(s*.185,0,3.6)],.030,m,9,2,tile=.9))
    for k in range(11): z=.28+k*.305;w=.24-.055*z/3.6;P.append(pipe((-w-.045,-.004,z+R.uniform(-.012,.012)),(w+.045,-.004,z+R.uniform(-.012,.012)),.0165,m,7,.9))
    o=join(P,"ladder");o.data.transform(Matrix.Rotation(-.0,4,"X"));fin("ladder",[o],dist=.2,lo_=.6)
def B_tent():
    m=tm("canvas","canvas",None,.92);p=tm("pole","wood",(.78,.68,.56),.85);rp=tm("rope","fringe",(.75,.68,.52),.95);P=[];L,wd,h,wl=4.0,3.2,2.25,.75
    def roof(u,v):  # v across, 0..1 left eave to right eave
        y=(u-.5)*L;a=abs(v-.5)*2;x=(v-.5)*(wd+.24);z=wl-.03+(h-wl+.03)*(1-a);z-=.10*math.sin(math.pi*a)*(.6+.4*math.sin(math.pi*u))+.07*math.sin(math.pi*u)*(1-a)**2;z+=.012*noise(y*3,a*4);return V(x,y,z)
    P.append(grid("roof",16,20,roof,m,lambda u,v:(u*2.2,v*2.4)))
    for s in(-1,1):
        P.append(grid("wall",16,4,lambda u,v,s=s:V(s*(wd/2+.10*v+.02*math.sin(u*31+s)*v),(u-.5)*L,wl*(1-v)+.02),m,lambda u,v:(u*2.2,v*.5)))
        for e in(-1,1):
            for q in ((0,1) if e<0 else (0,)):
                if e>0:
                    P.append(grid("end",12,8,lambda u,v,e=e:V((u-.5)*wd,e*L/2-.02+.02*math.sin(u*25)*v,max(.02,(wl+(h-wl)*(1-abs(u-.5)*2)-.05)*(1-v))),m,lambda u,v:(u*1.8,v*1.3)))
            if e<0:  # open flap tied to the side
                def fl(u,v,s=s): x0=wd/2;top=wl+(h-wl)*(1-u);return V(s*(x0*u*(1-.0)+(1-u)*(.02+1.05*min(1,v*1.4)**.8)*(1-.35*u)),-L/2+.02-.09*(1-u)*math.sin(v*2.8)+.03*math.sin(u*18+v*3)*(1-u),max(.02,(top-.05)*(1-v)))
                P.append(grid("flap",10,10,fl,m,lambda u,v:(u*.9,v*1.3)))
    for y in(-L/2+.02,L/2-.05): P.append(pipe((0,y,0),(0,y,h+.10),.028,p,8))
    P.append(pipe((0,-L/2-.08,h-.02),(0,L/2+.05,h-.02),.022,p,7))
    for s in(-1,1):
        for k in range(4): y=(-.5+k/3)*L*.97;P.append(tb([(s*(wd/2+.12),y,wl-.03),(s*(wd/2+1.0),y*1.05,.02)],.005,rp,4));P.append(pipe((s*(wd/2+.97),y*1.05,.12),(s*(wd/2+1.03),y*1.05,-.04),.012,p,6))
    for y in(-1,1): P.append(tb([(0,y*(L/2+.05),h),(0,y*(L/2+1.5),.02)],.005,rp,4))
    o=join(P,"tent");o.data.transform(Matrix.Translation(V(0,0,.04)));fin("tent",[o],dist=1.2,lo_=.35,center=False)
def B_tarp():
    m=tm("tarp","tarp",None,.45)
    def h(x,y):
        z=0
        for cx,cy,a,b,q in((-.45,-.1,.55,.42,.62),(.5,.15,.45,.5,.45),(.05,.35,.4,.3,.75)): dx=max(0,abs(x-cx)-a)/.28;dy=max(0,abs(y-cy)-b)/.28;z=max(z,q*math.exp(-(dx*dx+dy*dy)*1.1))
        return z
    def f(u,v):
        x,y=(u-.5)*3.0,(v-.5)*2.6;z=h(x,y);g=abs(math.sin(4.5*math.atan2(y,x)+2*math.sin(x*2)));e=1-min(1,z/.5);return V(x*(1-.10*z),y*(1-.10*z),z+.014+.05*g*e*min(1,z*6+.15)+.012*noise(x*3,y*3,2)+.012)
    P=[grid("t",38,34,f,m,lambda u,v:(u*2,v*1.8))];rp=tm("rope","fringe",(.75,.68,.52),.95)
    P.append(tb([f(.5+.24*math.cos(a*.3927)*1.45,.5+.25*math.sin(a*.3927)*1.45)+V(0,0,.012) for a in range(16)],.006,rp,5,2,True))
    for k in range(5): a=k*1.3+.4;x,y=1.32*math.cos(a),1.12*math.sin(a);b=lathe("s",[(0,0),(.09,.0),(.11,.04),(.08,.09),(0,.11)],tm("stone",None,(.33,.27,.20),.95),7,"Z",(0,0,0),20);b.data.transform(Matrix.Translation(V(x,y,h(x,y)+.03))@Matrix.Diagonal((1,.75,.9,1)));P.append(b)
    fin("tarp",P,dist=.5,lo_=.45)
def B_solar_panel():
    al=tm("alu",None,(.62,.63,.64),.4,.9);st=tm("galv","rust",(.80,.81,.82),.55,.55);w,h=1.0,1.65;q=[]
    for x in(-1,1): q.append(box("f",(x*(w/2-.015),0,0),(.03,h,.035),al,.002,1))
    for y in(-1,1): q.append(box("f",(0,y*(h/2-.015),0),(w-.06,.03,.035),al,.002,1))
    q.append(grid("c",1,1,lambda u,v:V((u-.5)*(w-.05),(v-.5)*(h-.05),.012),tm("solar_cells","solar",None,.12),lambda u,v:(u,v)));q.append(grid("b",1,1,lambda u,v:V((.5-u)*(w-.05),(v-.5)*(h-.05),.004),tm("backsheet",None,(.75,.76,.76),.6)));q.append(box("jb",(0,h/2-.2,-.008),(.12,.10,.025),tm("rubber",None,(.035,.034,.033),.9)))
    o=join(q,"sp");o.data.transform(Matrix.Translation(V(0,0,.78))@Matrix.Rotation(.61,4,"X"));P=[o]
    for x in(-.38,.38): P+= [pipe((x,-.62,.30),(x,.62,1.17),.016,st,6),pipe((x,-.58,.32),(x,-.58,0),.016,st,6),pipe((x,.58,1.13),(x,.58,0),.016,st,6),pipe((x,-.58,.04),(x,.58,.04),.014,st,6),pipe((x,-.5,.05),(x,.58,.8),.011,st,6)]
    P.append(pipe((-.38,.58,.06),(.38,.58,1.0),.011,st,6));fin("solar_panel",P,dist=.5,lo_=.5)
def B_water_tank():
    m=tm("tank","plastic",(.10,.22,.40),.55);pr=[(0,0),(.50,0),(.53,.03)]
    for k in range(6): z=.10+k*.19;pr+=[(.53,z),(.545,z+.02),(.545,z+.10),(.53,z+.12)]
    pr+=[(.53,1.24),(.50,1.32),(.36,1.40),(.225,1.43),(.225,1.47),(.24,1.47),(.24,1.50),(.21,1.525),(0,1.54)];o=lathe("t",pr,m,36);uvscale(o,3,1.6);st=tm("galv","rust",(.80,.81,.82),.55,.55)
    P=[o,pipe((0,-.50,.12),(0,-.64,.12),.020,st,8),pipe((0,-.62,.13),(0,-.62,.05),.016,st,8),box("h",(0,-.60,.165),(.07,.015,.015),tm("redpaint",None,(.45,.05,.03),.5),.003),tb([(.40,.2,1.38),(.62,.25,1.36),(.62,.25,.02)],.014,st,7)]
    fin("water_tank",P,dist=.4,lo_=.5,center=False)
def B_gas_bottle():
    m=tm("gas_paint","paintrust_red",None,.5,.25);o=lathe("b",[(0,.055),(.10,.05),(.140,.075),(.150,.12),(.150,.34),(.142,.385),(.105,.43),(.045,.45),(0,.45)],m,26);uvscale(o,1.6,.9);P=[o]
    for q in([(.115,0),(.122,0),(.122,.075),(.115,.075)],): f=lathe("ft",q,m,22);uvscale(f,1.6,.3);P.append(f)
    n=14;c=grid("collar",n,1,lambda u,v:V(.085*math.cos(-.6+u*4.35),.085*math.sin(-.6+u*4.35),.425+.13*v),m,lambda u,v:(u*.6,v*.25));s=c.modifiers.new("s","SOLIDIFY");s.thickness=.004;sel([c]);bpy.ops.object.modifier_apply(modifier="s");P.append(c)
    P.append(tb([(.085*math.cos(-.6+k*4.35/14),.085*math.sin(-.6+k*4.35/14),.557) for k in range(15)],.007,m,6));br=tm("brass_v","brass",None,.4,1);P+=[pipe((0,0,.44),(0,0,.52),.013,br,8),pipe((0,0,.485),(.05,-.01,.485),.010,br,8),cyl("k",(0,0,.52),(0,0,.545),.022,tm("rubber",None,(.035,.034,.033),.9),10)]
    fin("gas_bottle",P,dist=.12,lo_=.45)
def B_bucket():
    m=tm("zinc","zinc",None,.5,.75);o=lathe("b",[(0,.012),(.098,.012),(.102,.0),(.106,.0),(.110,.02),(.148,.27),(.150,.272),(.156,.279),(.150,.286),(.144,.280),(.106,.024),(0,.018)],m,28);uvscale(o,2,1);P=[o]
    P.append(tb([(.152*math.cos(t),-.02-.10*math.sin(t),.262+.10*math.sin(t)) for t in [k*math.pi/12 for k in range(13)]],.0032,m,6))
    for s in(-1,1): P.append(plank((s*.150,0,.255),(.008,.035,.045),m,.002))
    fin("bucket",P,dist=.2,lo_=.35)
def B_dambura():
    # two-string long-necked Hazara lute, lying on its back axis along Z (standing): bowl at the bottom
    bw=tm("lute_wood","mulberry",None,.42);nk=tm("lute_neck","mulberry",(.78,.66,.56),.45);tp=tm("lute_top","mulberry",(1.0,.92,.78),.5);n=20;k=16;P=[];Lb=.40
    prof=lambda t:.098*(math.sin(math.pi*min(1,t*.60+.02)**.62)**.75 if t<1 else 0)
    def half(t):
        t=max(0,min(1,t));return max(.017,.100*(1-((t-.36)/(.37 if t<.36 else .66))**2)**(.5 if t<.36 else .72)) if 0<t<1 else (.017 if t>=1 else .004)
    P.append(grid("bowl",n,k,lambda u,v:(lambda w,a:V(w*math.cos(a),max(0,math.sin(a))*w*1.02,v*Lb))(half(v),u*math.pi),bw,lambda u,v:(u*.5,v*1.2)))
    P.append(grid("top",6,k,lambda u,v:V((u-.5)*2*half(v),-.004*math.sin(math.pi*u)*min(1,half(v)*20),v*Lb),tp,lambda u,v:(u*.5,v*1.0)))
    P.append(uvbox(box("neck",(0,.010,Lb+.27),(.034,.028,.60),nk,.008,3),.5));P.append(uvbox(box("fb",(0,-.006,Lb+.235),(.033,.006,.66),tm("ebony",None,(.045,.028,.018),.4),.001,1),.5))
    hd=uvbox(box("head",(0,.020,Lb+.645),(.036,.026,.17),nk,.007,3),.5);hd.data.transform(Matrix.Translation(V(0,.006,0)));P.append(hd)
    for s,z in((1,.60),(-1,.66)): P.append(pipe((0,.020,Lb+z),(s*.050,.020,Lb+z),.0045,nk,8));P.append(prim("uv_sphere","peg",nk,segments=10,ring_count=6,radius=.012,location=(s*.056,.020,Lb+z),scale=(1.3,.6,1)))
    bone=tm("bone",None,(.72,.62,.45),.45);P.append(plank((0,-.010,.115),(.050,.010,.008),bone,.001));P.append(plank((0,-.011,Lb+.565),(.034,.008,.005),bone,.001))
    for a in range(2): x=(a-.5)*.014;P.append(tb([(x*.7,-.004,.012),(x,-.0165,.115),(x,-.0150,Lb+.565),(x*.6,.004,Lb+.64)],.0006,tm("string",None,(.78,.74,.62),.35),4))
    for a in range(6): q=a*1.047;P.append(cyl("h",(.018*math.cos(q),-.0035,.22+.018*math.sin(q)),(.018*math.cos(q),-.0058,.22+.018*math.sin(q)),.003,tm("ebony",None,(.045,.028,.018),.4),8))
    for z in(.012,Lb-.01): P.append(tb([(half(z/Lb)*math.cos(t)*1.01,max(0,math.sin(t))*half(z/Lb)*1.03,z) for t in [j*math.pi/8 for j in range(9)]],.002,bone,4))
    o=join(P,"dambura");lo,hi=bb(o);o.data.transform(Matrix.Translation(V(0,0,-lo.z)));ao([o],dist=.05,lo_=.6,ground=False);export(OUT+"/dambura.glb",[o])
def B_tyre_stack():
    ms=imp(W+"/dl/old_tyre/old_tyre.gltf");t=join(ms,"t");lo,hi=bb(t);t.data.transform(Matrix.Rotation(math.pi/2,4,"X")@Matrix.Translation(-(lo+hi)/2));deci(t,1400);L=[]
    lo,hi=bb(t);th=hi.z-lo.z
    for k in range(4):
        o=t.copy();o.data=t.data.copy();bpy.context.scene.collection.objects.link(o);M=Matrix.Translation(V(R.uniform(-.03,.03),R.uniform(-.03,.03),th*(k+.5)))@Matrix.Rotation(k*1.3,4,"Z")
        if k==3: M=Matrix.Translation(V(.0,-.50,.285))@Matrix.Rotation(.32,4,"X")@Matrix.Rotation(math.pi/2,4,"X")
        o.data.transform(M);L.append(o)
    bpy.data.objects.remove(t);o=join(L,"tyre_stack");ground_center([o]);ao([o],dist=.3,lo_=.4);export(OUT+"/tyre_stack.glb",[o])
def B_takht():
    m=wood();P=[];w,d,h=2.3,1.75,.46
    for x in(-1,0,1):
        for y in(-1,1): P.append(uvbox(lathe("leg",[(0,0),(.035,0),(.045,.05),(.030,.10),(.048,.20),(.036,.28),(.05,.36),(.05,h-.04),(0,h-.04)],m,10,"Z",(x*(w/2-.07),y*(d/2-.07),0)),.9))
    for y in(-1,1): P.append(plank((0,y*(d/2-.04),h-.02),(w,.07,.10),m,.005))
    for x in(-1,1): P.append(plank((x*(w/2-.04),0,h-.02),(.07,d-.14,.10),m,.005))
    for k in range(12): P.append(plank((-w/2+w*(k+.5)/12,0,h+.04),(w/12-.008,d,.024),m,.003))
    rail=[((-w/2+.03,-d/2+.45,0),(-w/2+.03,d/2-.03,0)),((w/2-.03,-d/2+.45,0),(w/2-.03,d/2-.03,0)),((-w/2+.03,d/2-.03,0),(w/2-.03,d/2-.03,0))]
    for a,b in rail:
        a,b=V(*a),V(*b);L=(b-a).length;n=round(L/.16);al=abs(b.x-a.x)>.1;P.append(plank(tuple((a+b)/2+V(0,0,h+.36)),(L+.05,.045,.05) if al else (.045,L+.05,.05),m,.006))
        for k in range(n+1): q=a.lerp(b,k/n);e=k in(0,n);P.append(uvbox(lathe("sp",[(.022 if e else .012,h+.05),(.022 if e else .017,h+.20),(.022 if e else .012,h+.36)],m,8 if e else 6,"Z",(q.x,q.y,0)),.9))
    def f(u,v): x,y=(u-.5)*2.04,(v-.5)*1.36;return V(y*1.0 if False else x,y-.06,h+.062+.004*max(0,noise(x*2,y*2,1))-(.09*max(0,(.05-v)/.05) if v<.05 else 0))
    P.append(grid("rug",14,10,f,RUG(),lambda u,v:(v,u)));cu=tm("toshak","linen",(.42,.075,.065),.95)
    def cush(c,s,rot=(0,0,0)): o=box("cu",(0,0,0),s,cu,min(s)*.42,3);uvbox(o,.35);o.data.transform(Matrix.Translation(V(*c))@__import__("mathutils").Euler(rot).to_matrix().to_4x4());return o
    P+=[cush((0,d/2-.36,h+.115),(1.95,.55,.10)),cush((-.62,d/2-.14,h+.30),(.62,.17,.36),(-.22,0,.03)),cush((.08,d/2-.14,h+.30),(.62,.17,.36),(-.20,0,-.02)),cush((.76,d/2-.15,h+.29),(.56,.17,.36),(-.26,.05,.05))]
    fin("takht",P,dist=.5,lo_=.4)
def B_sack_pile():
    ms=imp(OUT+"/sack.glb");o=join(ms,"s");deci(o,900);E=__import__("mathutils").Euler;L=[]
    for x,y,z,r in((-.40,0,.17,(1.5,0,.12)),(.30,.03,.17,(1.5,0,-.08)),(.98,-.02,.17,(1.5,0,.05)),(-.05,.02,.43,(1.5,0,3.2)),(.66,.0,.43,(1.5,0,3.05)),(-.98,-.12,None,(-.16,.05,.5))):
        k=o.copy();k.data=o.data.copy();bpy.context.scene.collection.objects.link(k)
        if z is None: k.data.transform(Matrix.Translation(V(x,y,.0))@E(r).to_matrix().to_4x4())
        else: lo,hi=bb(o);k.data.transform(Matrix.Translation(V(x,y,z))@E(r).to_matrix().to_4x4()@Matrix.Diagonal((1,.72,1,1))@Matrix.Translation(-(lo+hi)/2))
        L.append(k)
    bpy.data.objects.remove(o);q=join(L,"sack_pile");ground_center([q]);ao([q],dist=.4,lo_=.35);export(OUT+"/sack_pile.glb",[q])
PATH={"potato":W+"/raw/e5184bb3.glb","tomato":W+"/raw/a64e1ac7.glb"}
if __name__=="__main__":
    a=sys.argv[sys.argv.index("--")+1:];ALL=[k[2:] for k in list(globals()) if k.startswith("B_")]
    for n in(a or ALL):
        reset();R.seed(n)
        try: globals()["B_"+n]()
        except Exception as e: import traceback;traceback.print_exc();print("FAILED",n,e)
