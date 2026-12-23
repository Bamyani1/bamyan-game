"""plants.py names... : card plants (shrub_1..3, grass_1, grass_2, wheat, potato_plant). Cards are renders of detailed plants."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from trees import *
import trees
def ph_objs(n,flt=None):
    """Poly Haven gltf: base colour and alpha textures per material, meshes split by variant"""
    ms=imp(f"{W}/dl/{n}/{n}.gltf");k=[m for m in ms if not flt or any(q in m.name for q in flt)];[bpy.data.objects.remove(m) for m in ms if m not in k];return k
def basecol(nt,src):
    """copy of the base colour + alpha links of a gltf material as emission"""
    b=[x for x in nt.nodes if x.type=="BSDF_PRINCIPLED"][0];o=[x for x in nt.nodes if x.type=="OUTPUT_MATERIAL"][0];e=nt.nodes.new("ShaderNodeEmission");t=nt.nodes.new("ShaderNodeBsdfTransparent");m=nt.nodes.new("ShaderNodeMixShader")
    l=b.inputs["Base Color"].links
    if l: nt.links.new(l[0].from_socket,e.inputs[0])
    else: e.inputs[0].default_value=b.inputs["Base Color"].default_value
    a=b.inputs["Alpha"].links;m.inputs[0].default_value=1;f=f"{W}/dl/{src}/Alpha.jpg";nm=[k.name for k in bpy.data.materials if k.node_tree==nt][0].split(".")[0]
    if os.path.exists(f) and nm not in("othonna_cerarioides","wild_rooibos_bush"):  # glTF exports of these scans ship without their alpha map
        i=nt.nodes.new("ShaderNodeTexImage");i.image=bpy.data.images.load(f,check_existing=True);i.image.colorspace_settings.name="Non-Color";g=nt.nodes.new("ShaderNodeMath");g.operation="GREATER_THAN";g.inputs[1].default_value=.4;nt.links.new(i.outputs[0],g.inputs[0]);nt.links.new(g.outputs[0],m.inputs[0]);a=None
    if a: g=nt.nodes.new("ShaderNodeMath");g.operation="GREATER_THAN";g.inputs[1].default_value=.35;nt.links.new(a[0].from_socket,g.inputs[0]);nt.links.new(g.outputs[0],m.inputs[0])
    nt.links.new(t.outputs[0],m.inputs[1]);nt.links.new(e.outputs[0],m.inputs[2]);nt.links.new(m.outputs[0],o.inputs[0]);return e
def scan_atlas(name,src,picks,yaw,grade,px=1024,flt=None):
    """atlas from Poly Haven plants: picks = object index per cell, yaw per cell, grade = colour matrix fn"""
    reset();ms=ph_objs(src,flt);ms.sort(key=lambda o:o.name);print(name,[(o.name,ntri(o),tuple(round(x,2) for x in (bb(o)[1]-bb(o)[0]))) for o in ms][:14]);bpy.context.scene.world=bpy.data.worlds.new("w")
    E=[(m,basecol(m.node_tree,src)) for m in bpy.data.materials if m.node_tree and any(x.type=="BSDF_PRINCIPLED" for x in m.node_tree.nodes)]
    h=px//2;C=np.zeros((px,px,4),"f");N=np.zeros((px,px,4),"f");ext=[]
    for i in range(4):
        os_=[ms[k%len(ms)].copy() for k in (picks[i] if isinstance(picks[i],(list,tuple)) else [picks[i]])]
        for j,o in enumerate(os_):
            o.data=o.data.copy();bpy.context.scene.collection.objects.link(o);lo,hi=bb(o);o.data.transform(Matrix.Rotation(yaw[i]+j*2.1,4,"Z")@Matrix.Translation(-V((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z)))
            if j: o.data.transform(Matrix.Translation(rv(.05)*V1z))
        lo,hi=bb(os_);w=max(hi.x-lo.x,hi.z-lo.z)*1.02;cx=(lo.x+hi.x)/2;cz=lo.z+w/2-.01*w;y,x=divmod(i,2)
        a=shot(OUT+"/_t.exr",cx,cz,w,w,h,h,None,os_)
        L=[]
        for m,e in E:
            nt=m.node_tree;k=e.inputs[0].links;L.append(k[0].from_socket if k else None);nt.links.new(camnormal(nt),e.inputs[0])
        b=shot(OUT+"/_t.exr",cx,cz,w,w,h,h,None,os_)
        for (m,e),s in zip(E,L):
            if s: m.node_tree.links.new(s,e.inputs[0])
        a[...,:3]=grade(a[...,:3]);C[y*h:y*h+h,x*h:x*h+h]=bleed(a);N[y*h:y*h+h,x*h:x*h+h]=bleed(b);ext.append((w,cx/w,(cz-w/2)/w));print(name,i,"w %.2f cover %.2f"%(w,(a[...,3]>.4).mean()))
        for o in os_: bpy.data.objects.remove(o)
    finish_atlas(name,C,N);return ext
V1z=V(1,1,0)
def finish_atlas(name,C,N):
    C[...,:3]=srgb(np.clip(C[...,:3],0,1));C[...,3]=np.clip(C[...,3]*1.35,0,1);save_png(OUT+f"/cut_{name}.png",C)
    n=N[...,:3]*2-1;n[...,:2]*=.7;n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-6;save_png(OUT+f"/{name}_leafn.png",n*.5+.5)
def own_atlas(name,fn,px=1024):
    reset();bpy.context.scene.world=bpy.data.worlds.new("w");cm=emis("cm",lambda nt:attr(nt,"Col"));nm=emis("nm",camnormal);h=px//2;C=np.zeros((px,px,4),"f");N=C.copy();ext=[]
    for i in range(4):
        g=Leaves();fn(g,i);o=g.obj("c");lo,hi=bb(o);w=max(hi.x-lo.x,hi.z-lo.z)*1.02;cx=(lo.x+hi.x)/2;cz=lo.z+w/2-.01*w;y,x=divmod(i,2)
        a=shot(OUT+"/_t.exr",cx,cz,w,w,h,h,cm,[o]);b=shot(OUT+"/_t.exr",cx,cz,w,w,h,h,nm,[o]);C[y*h:y*h+h,x*h:x*h+h]=bleed(a);N[y*h:y*h+h,x*h:x*h+h]=bleed(b);ext.append((w,cx/w,(cz-w/2)/w));print(name,i,"w %.2f cover %.2f"%(w,(a[...,3]>.4).mean()));bpy.data.objects.remove(o)
    finish_atlas(name,C,N);return ext
def wheat_card(g,i):
    R=trees.R
    for k in range(26):
        x=R.uniform(-.24,.24);h=R.uniform(.62,.84);ln=V(R.gauss(0,.07),R.gauss(0,.05),1);st=np.array([.62,.43,.16])*R.uniform(.75,1.15);p=V(x*.8,R.uniform(-.1,.1),0);pts=[p]
        for j in range(5): ln=(ln+rv(.03)).normalized();pts.append(pts[-1]+ln*h/5)
        g.stick(pts,.0022,.0016,st);d=ln;bend=V(R.choice((-1,1))*R.uniform(.1,.5),0,-.1);q=pts[-1];ear=np.array([.70,.47,.17])*R.uniform(.8,1.15)
        for j in range(11):
            d=(d+bend*.09).normalized();s=V(d.z,0,-d.x)*(1 if j%2 else -1);g.leaf(q,(d+s*.42).normalized(),V(0,-1,.1),.017,.0105,OVAT,ear*R.uniform(.85,1.15),.5,0);g.leaf(q+d*.004,(d+s*.16).normalized(),V(0,-1,.1),R.uniform(.05,.075),.0016,[(0,1),(.5,.7),(1,.1)],ear*1.12,0,0);q=q+d*.0072
        for j in range(R.choice((0,1,1,2))):
            m=pts[R.randrange(1,4)];s=R.choice((-1,1));g.leaf(m,V(s*.55,R.uniform(-.4,.4),.7).normalized(),V(0,-1,.3),R.uniform(.12,.22),.011,[(0,.6),(.3,1),(.7,.6),(1,.05)],np.array([.55,.40,.17])*R.uniform(.7,1.1),.3,.7)
def potato_card(g,i):
    R=trees.R;gr=np.array([.070,.120,.034])
    def comp(p,d,L):
        n=6;pts=[p]
        for k in range(n): d=(d+rv(.05)*V(1,.4,1)).normalized();pts.append(pts[-1]+d*L/n)
        g.stick(pts,.0035,.0015,np.array([.12,.19,.05]))
        for k in range(1,n):
            for s in(-1,1):
                ax=(pts[k]-pts[k-1]).normalized();sv=V(ax.z,0,-ax.x)*s;l=L*(.21+.04*k*(1-.09*k))*R.uniform(.85,1.1);g.leaf(pts[k],(sv+ax*.45+V(0,R.uniform(-.3,.2),0)).normalized(),(V(0,-1,.2)+rv(.25)).normalized(),l,l*.62,OVAT,gr*R.uniform(.75,1.3)*np.array([R.uniform(.85,1.25),1,1]),.22,.12)
        l=L*.32;g.leaf(pts[-1],d,V(0,-1,.2),l,l*.68,OVAT,gr*R.uniform(.9,1.3),.22,.1)
    for k in range(4 if i<3 else 3): comp(V(0,0,0),V((k-1.5)*.5+R.uniform(-.12,.12),0,1).normalized(),R.uniform(.20,.27))
    if i==3:
        g.stick([V(0,-.02,0),V(.01,-.03,.16),V(.02,-.03,.33)],.003,.002,np.array([.12,.19,.05]))
        for k in range(6):
            c=V(.02+R.uniform(-.05,.05),-.04-.01*k,.34+R.uniform(-.03,.04))
            for j in range(5): a=j*1.2566+k;g.leaf(c,V(math.cos(a),-.1,math.sin(a)).normalized(),V(0,-1,.2),.019,.017,OVAT,np.array([.74,.70,.78])*R.uniform(.9,1.05),.1,.1)
            g.ball(c+V(0,-.006,0),.004,np.array([.8,.5,.05]))
def plant(name,ext,cards,rough=.75):
    ex=(1,sum(e[1] for e in ext)/4,0);T=Tree()
    for p,d,out,s,c,col,cen in cards: T.card(p,d,out,s,c,(1,ext[c][1],0),(col*1.0,col,col*.97),0,lambda q,cen=cen:cen)
    lm=texmat(name,OUT+f"/cut_{name}.png",OUT+f"/{name}_leafn.png",True,rough);o=T.build(name,lm,None);export(OUT+f"/{name}.glb",o)
def tuft(ext,n,size,spread,lean,low=-.35,shade=.75):
    """standing cards around a centre, leaning outward"""
    R=trees.R;L=[]
    for i in range(n):
        a=i*2.39996+R.uniform(-.3,.3);o=V(math.cos(a),math.sin(a),0);r=spread*math.sqrt(i/n);s=size*R.uniform(.8,1.1)*(1-.18*i/n);t=V(-o.y,o.x,0);fo=(o*.9+t*R.uniform(-.8,.8)).normalized();d=(V(0,0,1)+o*lean*(i/n)*R.uniform(.6,1.3)).normalized();L.append((o*r-V(0,0,.02*s),d,fo,s,i%4,shade+.25*i/n,V(0,0,low*size)))
    return L
if __name__=="__main__":
    G=lambda sat,mul:(lambda a:np.clip((a.mean(-1,keepdims=True)+(a-a.mean(-1,keepdims=True))*sat)*np.array(mul),0,1))
    for name in sys.argv[sys.argv.index("--")+1:]:
        trees.R=R=random.Random(name)
        CFG={"shrub_1":("wild_rooibos_bush",[4,3,4,2],[0,1.5,3,4.6],G(.8,(1.75,1.55,1.25)),.85,(9,.10,.55)),
             "shrub_2":("othonna_cerarioides",[3,4,5,3],[0,1.5,3,4.6],G(.45,(1.6,1.6,1.5)),.62,(9,.08,.5)),
             "shrub_3":("shrub_02",[0,1,2,3],[0,1.5,3,4.6],G(.6,(1.7,1.5,1.15)),.7,(9,.07,.6)),
             "grass_1":("grass_medium_01",[[0,1,2],[3,4,5],[1,3,5],[2,4,0]],[0,1.5,3,4.6],G(.85,(1.5,1.45,1.1)),.38,(8,.10,.5)),
             "grass_2":("grass_medium_02",[[0,1,2],[3,4,5],[1,3,5],[2,4,0]],[0,1.5,3,4.6],G(.9,(2.3,2.05,1.6)),.42,(8,.10,.5))}
        if name in CFG:
            src,pk,yw,gr,size,tf=CFG[name];ext=scan_atlas(name,src,pk,yw,gr,flt=("tall","mid") if name=="grass_1" else None);trees.R=random.Random(name);reset();plant(name,ext,tuft(ext,tf[0],size,tf[1],tf[2]))
        elif name=="wheat":
            ext=own_atlas(name,wheat_card);trees.R=random.Random(1);reset();plant(name,ext,tuft(ext,10,.92,.22,.12,shade=.72))
        elif name=="potato_plant":
            ext=own_atlas(name,potato_card);trees.R=R=random.Random(4);reset();L=[]
            for i in range(46):  # upright shoots inside, a skirt that rests on the ridge outside
                a=i*2.39996;o=V(math.cos(a),math.sin(a),0);u=(i+.5)/46;r=.21*math.sqrt(u);z=max(.0,.20*(1-u)*R.uniform(.5,1));el=.10+.95*u;d=(V(0,0,math.cos(el))+o*math.sin(el)).normalized();f=(V(0,0,math.sin(el)+.35)+o*math.cos(el)+rv(.25)).normalized()
                L.append((o*r+V(0,0,z),d,f,R.uniform(.24,.31),(3 if i%3==0 else 0) if i<9 else i%3,.60+.42*(1-u*.7),V(0,0,-.1)))
            plant(name,ext,L)
