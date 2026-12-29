"""Shared Blender helpers for the vehicle/prop builders. Blender space: front = -Y, up = Z, left = +X."""
import bpy,bmesh,math,os,json
from mathutils import Vector,Matrix
W=os.environ.get("PROPS_W") or os.path.abspath(os.path.join(os.path.dirname(__file__),"../../work/props"))
OUT=W+"/build"; os.makedirs(OUT,exist_ok=True)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def ntri(o): return sum(len(p.vertices)-2 for p in o.data.polygons)
def bb(os_):
    lo=Vector((1e9,)*3);hi=-lo
    for o in (os_ if isinstance(os_,(list,tuple)) else [os_]):
        for v in o.data.vertices:
            p=o.matrix_world@v.co
            for k in range(3): lo[k]=min(lo[k],p[k]);hi[k]=max(hi[k],p[k])
    return lo,hi
def imp(f):
    """import a glb, bake transforms into meshes, drop empties; returns mesh objects"""
    a=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new=[o for o in bpy.data.objects if o not in a]
    bpy.context.view_layer.update(); ms=[]
    for o in new:
        if o.type=="MESH" and not o.name.startswith("Icosphere"):
            if o.data.users>1: o.data=o.data.copy()
            m=o.matrix_world.copy(); o.parent=None; o.modifiers.clear(); o.matrix_world=Matrix(); o.data.transform(m)
            if m.determinant()<0: o.data.flip_normals()
            if o.data.shape_keys: o.shape_key_clear()
            ms.append(o)
    for o in new:
        if o not in ms: bpy.data.objects.remove(o)
    return ms
def xf(os_,M):
    for o in os_:
        o.data.transform(M)
        if M.determinant()<0: o.data.flip_normals()
def sel(os_):
    bpy.ops.object.select_all(action="DESELECT")
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active=os_[0]
def join(os_,name):
    os_=[o for o in os_ if len(o.data.vertices)]
    sel(os_)
    for o in os_:  # one uv layer name so joins keep uvs
        for i,l in enumerate(o.data.uv_layers): l.name="UVMap" if i==0 else f"uv{i}"
    if len(os_)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name=name; o.data.name=name; return o
def moving(l,k):
    """these pieces move by themselves in the game: number k until apart() takes them out again, after the baking"""
    for o in l: o.data.attributes.new("mv","INT","FACE").data.foreach_set("value",[k]*len(o.data.polygons))
    return l
def apart(b,kinds):
    """kinds: name -> (k, hinge, axis, degrees when wide open, way it is lifted, channel, and 1 or -1 for one side only), as vehicles/moves.ts reads them"""
    out=[];g=lambda v:[float(v[0]),float(v[2]),-float(v[1])]
    for name,(k,at,axis,deg,up,ch,*side) in kinds.items():
        sel([b]);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_mode(type="FACE");bpy.ops.mesh.select_all(action="DESELECT");bpy.ops.object.mode_set(mode="OBJECT")
        for p in b.data.polygons: p.select=b.data.attributes["mv"].data[p.index].value==k and (not side or p.center.x*side[0]>0)
        bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.separate(type="SELECTED");bpy.ops.object.mode_set(mode="OBJECT")
        o=[q for q in bpy.context.selected_objects if q!=b][0];o.name=o.data.name="move_"+name;o["use"]=g(at)+g(axis)+[math.radians(deg)]+g(up)+[float(ch)];out.append(o);print("move",name,ntri(o))
    return out
def weld(o,d=1e-4,recalc=False):
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=d)
    bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=d*.1)
    if recalc: bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if o.data.has_custom_normals: o.data.attributes.remove(o.data.attributes["custom_normal"]) if "custom_normal" in o.data.attributes else None
    bm.to_mesh(o.data);bm.free()
def smooth(o,ang=35):
    sel([o]); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang),keep_sharp_edges=False)
def deci(o,target,uv=True):
    n=ntri(o)
    if n<=target: return
    m=o.modifiers.new("d","DECIMATE");m.ratio=max(target/n,.01);m.use_collapse_triangulate=True;m.delimit=set()
    sel([o]);bpy.ops.object.modifier_apply(modifier=m.name)
def area(o): return sum(p.area for p in o.data.polygons)
def budget(os_,total,p=.5,mn=12):
    """share a triangle budget between parts by sqrt(area)"""
    os_=[o for o in os_ if ntri(o)]; A=[max(area(o),1e-9)**p for o in os_];N=[ntri(o) for o in os_]
    if sum(N)<=total: return
    lo,hi=0,1e9
    for _ in range(80):
        c=(lo+hi)/2; s=sum(min(n,max(mn,c*a)) for n,a in zip(N,A))
        if s>total: hi=c
        else: lo=c
    for o,n,a in zip(os_,N,A): deci(o,max(mn,lo*a))
def split(o):
    sel([o]);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT");bpy.ops.mesh.separate(type="LOOSE");bpy.ops.object.mode_set(mode="OBJECT")
    return list(bpy.context.selected_objects)
def mat(name,col=(.8,.8,.8),rough=.5,metal=0,alpha=1,emit=None):
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=(*col,1);b.inputs["Roughness"].default_value=rough;b.inputs["Metallic"].default_value=metal;b.inputs["Alpha"].default_value=alpha
    if emit: b.inputs["Emission Color"].default_value=(*emit,1);b.inputs["Emission Strength"].default_value=1
    if alpha<1: m.surface_render_method="BLENDED"
    m.use_backface_culling=False; return m
def setm(o,m):
    o.data.materials.clear();o.data.materials.append(m)
    for p in o.data.polygons: p.material_index=0
def face_mat(o,fn,m):
    """assign material m to faces where fn(center,normal,poly) is true"""
    if m.name not in [x.name for x in o.data.materials if x]: o.data.materials.append(m)
    i=[x.name if x else "" for x in o.data.materials].index(m.name);n=0
    for p in o.data.polygons:
        if fn(p.center,p.normal,p): p.material_index=i;n+=1
    return n
def new(name,verts,faces,m=None,uv=None):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    if uv:
        l=me.uv_layers.new(name="UVMap")
        for i,li in enumerate(l.data): li.uv=uv[me.loops[i].vertex_index]
    return o
def prim(op,name,m,bevel=0,seg=2,**k):
    getattr(bpy.ops.mesh,f"primitive_{op}_add")(**k);o=bpy.context.object;o.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    if m: setm(o,m)
    if bevel:
        b=o.modifiers.new("b","BEVEL");b.width=bevel;b.segments=seg;b.limit_method="ANGLE";bpy.ops.object.modifier_apply(modifier="b")
    return o
def box(name,c,s,m,bevel=0,seg=2,rot=(0,0,0)): return prim("cube",name,m,bevel,seg,size=1,location=c,scale=s,rotation=rot)
def cyl(name,a,b,r,m,n=12,r2=None,cap=True):
    a,b=Vector(a),Vector(b);d=b-a;q=d.to_track_quat("Z","Y").to_euler()
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=d.length,location=(a+b)/2,rotation=q,end_fill_type="NGON" if cap else "NOTHING")
    o=bpy.context.object;o.name=name;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);setm(o,m);return o
def tube(name,pts,r,m,n=8,closed=False,res=0):
    cu=bpy.data.curves.new(name,"CURVE");cu.dimensions="3D";cu.bevel_depth=r;cu.bevel_resolution=max(0,n//4-1);cu.use_fill_caps=True
    if res: s=cu.splines.new("NURBS");s.order_u=3;s.use_endpoint_u=True;cu.resolution_u=res
    else: s=cu.splines.new("POLY")
    s.points.add(len(pts)-1);s.use_cyclic_u=closed
    for p,q in zip(s.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new(name,cu);bpy.context.scene.collection.objects.link(o);sel([o]);bpy.ops.object.convert(target="MESH");o=bpy.context.object;setm(o,m);return o
def lathe(name,prof,m,n=24,axis="Z",at=(0,0,0),smooth_ang=40):
    """prof: [(r,z)...] ; uv: u around, v along"""
    V=[];F=[];U=[]
    L=[0]
    for i in range(1,len(prof)): L.append(L[-1]+math.dist(prof[i],prof[i-1]))
    for j in range(n+1):
        t=2*math.pi*j/n
        for i,(r,z) in enumerate(prof): V.append((r*math.cos(t),r*math.sin(t),z));U.append((j/n,L[i]/L[-1]))
    k=len(prof)
    for j in range(n):
        for i in range(k-1): F.append((j*k+i,(j+1)*k+i,(j+1)*k+i+1,j*k+i+1))
    if axis=="X": V=[(z,x,y) for x,y,z in V]
    if axis=="Y": V=[(y,z,x) for x,y,z in V]
    V=[(x+at[0],y+at[1],z+at[2]) for x,y,z in V]
    o=new(name,V,F,m,U);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-6);bm.to_mesh(o.data);bm.free()
    smooth(o,smooth_ang);return o
def origin(o,c):
    c=Vector(c);o.data.transform(Matrix.Translation(-c));o.location=c
def steering(c,r,tilt,m):
    c=Vector(c);bpy.ops.mesh.primitive_torus_add(major_segments=28,minor_segments=6,major_radius=r,minor_radius=.013);o=bpy.context.object;setm(o,m)
    p=[o,cyl("h",(0,0,-.03),(0,0,.015),.05,m,12)]+[box("s",(math.cos(t)*r/2,math.sin(t)*r/2,0),(r,.028,.01),m,rot=(0,0,t)) for t in(0,math.pi,-math.pi/2)]
    o=join(p,"steering_wheel");smooth(o);o.rotation_euler=(tilt,0,0);o.location=c;return o
def seat(c,w,m,h=.6,d=.5):
    x,y,z=c
    return [box("s",(x,y,z),(w,d,.16),m,.05,3),box("b",(x,y+d*.5,z+h*.5),(w,.14,h),m,.05,3,rot=(-.2,0,0)),box("hr",(x,y+d*.5+.09,z+h+.02),(min(w*.5,.28),.09,.17),m,.035,2,rot=(-.2,0,0))]
def uvatlas(o,margin=.002,ang=66):
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name="UVMap");sel([o]);bpy.ops.object.mode_set(mode="EDIT");bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(ang),island_margin=margin,scale_to_bounds=False);bpy.ops.object.mode_set(mode="OBJECT")
def cycles(samples):
    s=bpy.context.scene;s.render.engine="CYCLES";s.cycles.samples=samples
    try:
        p=bpy.context.preferences.addons["cycles"].preferences;p.compute_device_type="METAL";p.get_devices()
        for d in p.devices: d.use=True
        s.cycles.device="GPU"
    except Exception as e: print("cpu",e)
def bake_wear(o,name,res=1024,dust_h=.75,dust=(.42,.33,.23),amount=.95,ao_dist=.6,extra=0,seams=None,fine=0):
    """bakes <name>_col (dust multiplier) and <name>_arm (AO, roughness, metal) for all materials of o"""
    from array import array
    import numpy as np
    cycles(160 if fine else 48);s=bpy.context.scene;w=s.world or bpy.data.worlds.new("w");s.world=w;w.light_settings.distance=ao_dist
    keep=[(m,m.node_tree.nodes["Principled BSDF"]) for m in o.data.materials];res_={}
    for m,b in keep:
        nt=m.node_tree;im=nt.nodes.new("ShaderNodeTexImage");nt.nodes.active=im;m["_i"]=im.name
        out=[n for n in nt.nodes if n.type=="OUTPUT_MATERIAL"][0]
        e=nt.nodes.new("ShaderNodeEmission");e.name="E";m["_o"]=out.name
    def run(kind,typ,dev):
        img=bpy.data.images.new(kind,res,res,float_buffer=True,is_data=True)
        for m,b in keep: m.node_tree.nodes[m["_i"]].image=img
        sel([o]);bpy.ops.object.bake(type=typ,margin=6,use_clear=True)
        a=np.empty(res*res*4,"f");img.pixels.foreach_get(a);return a.reshape(res,res,4)
    bpy.ops.mesh.primitive_plane_add(size=14,location=(0,0,0));gp=bpy.context.object  # the ground takes light from below
    ao=run("ao","AO",0)[...,0];bpy.data.objects.remove(gp)
    for _ in range(fine): ao=(ao*2+np.roll(ao,1,0)+np.roll(ao,-1,0)+np.roll(ao,1,1)+np.roll(ao,-1,1))/6  # a mirror finish shows every grain
    for m,b in keep:  # roughness / metal / dust mask as emission
        nt=m.node_tree;e=nt.nodes["E"];out=nt.nodes[m["_o"]]
        g=nt.nodes.new("ShaderNodeNewGeometry");sx=nt.nodes.new("ShaderNodeSeparateXYZ");nt.links.new(g.outputs["Position"],sx.inputs[0])
        mr=nt.nodes.new("ShaderNodeMapRange");mr.inputs[1].default_value=.15;mr.inputs[2].default_value=dust_h;mr.inputs[3].default_value=1;mr.inputs[4].default_value=.13;nt.links.new(sx.outputs[2],mr.inputs[0])
        nz=nt.nodes.new("ShaderNodeTexNoise");nz.inputs["Scale"].default_value=5;nz.inputs["Detail"].default_value=9;nz.inputs["Roughness"].default_value=.65;nt.links.new(g.outputs["Position"],nz.inputs["Vector"])
        n2=nt.nodes.new("ShaderNodeMath");n2.operation="MULTIPLY_ADD";n2.inputs[1].default_value=2.2;n2.inputs[2].default_value=-.30;nt.links.new(nz.outputs[0],n2.inputs[0])
        sn=nt.nodes.new("ShaderNodeSeparateXYZ");nt.links.new(g.outputs["Normal"],sn.inputs[0])
        up=nt.nodes.new("ShaderNodeMath");up.operation="MULTIPLY_ADD";up.inputs[1].default_value=.16;nt.links.new(sn.outputs[2],up.inputs[0]);nt.links.new(mr.outputs[0],up.inputs[2])
        mu=nt.nodes.new("ShaderNodeMath");mu.operation="MULTIPLY";mu.use_clamp=True;nt.links.new(up.outputs[0],mu.inputs[0]);nt.links.new(n2.outputs[0],mu.inputs[1])
        c=nt.nodes.new("ShaderNodeCombineXYZ");nt.links.new(mu.outputs[0],c.inputs[0]);c.inputs[1].default_value=b.inputs["Roughness"].default_value;c.inputs[2].default_value=b.inputs["Metallic"].default_value
        nt.links.new(c.outputs[0],e.inputs[0]);nt.links.new(e.outputs[0],out.inputs[0])
    s.cycles.samples=4;d=run("d","EMIT",1);cut=1
    if seams:  # dark lines between panels, painted where the surface comes near these points
        from mathutils.kdtree import KDTree
        k=KDTree(len(seams));[k.insert(p,i) for i,p in enumerate(seams)];k.balance()
        for m,b in keep:
            nt=m.node_tree;e=nt.nodes["E"];nt.links.new(nt.nodes.new("ShaderNodeNewGeometry").outputs["Position"],e.inputs[0])
        s.cycles.samples=1;q=run("p","EMIT",1)[...,:3];cut=np.ones((res,res),"f");co=np.array([p[:] for p in seams]);lo_,hi_=co.min(0)-.02,co.max(0)+.02
        near=((q>lo_)&(q<hi_)).all(-1)&(np.abs(q[...,0])>min(.3,np.abs(co[:,0]).min()-.01))
        for y,x in zip(*np.nonzero(near)): cut[y,x]=k.find(q[y,x])[2]
        cut=np.where(near,.2+.8*np.clip((cut-.001)/.0045,0,1)**.8,1)
    du=np.clip(d[...,0]*amount,0,1)[...,None];cav=np.clip((1-ao)*.5,0,.5)[...,None]
    col=(1-du)*1+du*np.array(dust);col=col*(1-cav*.9)*(cut if isinstance(cut,int) else cut[...,None])
    rough=np.clip(d[...,1]*(1-du[...,0])+.92*du[...,0],0.04,1);arm=np.stack([ao*cut,rough,d[...,2]*(1-du[...,0]*.7)],-1)
    def save(a,n,srgb):
        a=np.clip(a,0,1)
        if srgb: a=np.where(a<=.0031308,a*12.92,1.055*np.power(np.maximum(a,1e-6),1/2.4)-.055)
        im=bpy.data.images.new(n,res,res,is_data=True);p=np.ones((res,res,4),"f");p[...,:3]=a;im.pixels.foreach_set(p.ravel());im.filepath_raw=f"{OUT}/{n}.png";im.file_format="PNG";im.save()
    save(col,name+"_col",True);save(arm,name+"_arm",False)
    for m,b in keep:
        nt=m.node_tree;nt.links.new(b.outputs[0],nt.nodes[m["_o"]].inputs[0]);nt.nodes.remove(nt.nodes[m["_i"]])
def ground_center(os_,L=None,z=True):
    lo,hi=bb(os_);M=Matrix.Translation(Vector((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z if z else 0)))
    if L: M=Matrix.Scale(L/(hi.y-lo.y),4)@M
    xf(os_,M)
def export(path,os_,anim=False):
    sel(os_);bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format="GLB",export_yup=True,export_apply=not anim,export_animations=anim,export_materials="EXPORT",export_image_format="AUTO",export_normals=True,export_tangents=False,export_extras=True)
    print("EXPORT",path,"tri",sum(ntri(o) for o in os_ if o.type=="MESH"),{o.name:tuple(round(x,3) for x in o.location) for o in os_})
def img_mask(path):
    import numpy as np
    i=bpy.data.images.load(path);w,h=i.size;a=np.empty(w*h*4,"f");i.pixels.foreach_get(a);return a.reshape(h,w,4)[...,0]
def uv_face_mat(o,mask,m,pred=None,thr=.5):
    """faces whose UV samples mostly hit the mask get material m"""
    H,W_=mask.shape;uv=o.data.uv_layers[0].data
    if m.name not in [x.name for x in o.data.materials if x]: o.data.materials.append(m)
    k=[x.name if x else "" for x in o.data.materials].index(m.name);n=0
    for p in o.data.polygons:
        if pred and not pred(p.center): continue
        U=[uv[l].uv for l in p.loop_indices];c=sum((Vector(u) for u in U),Vector((0,0)))/len(U);S=[c]+[c.lerp(Vector(u),.7) for u in U]
        if sum(mask[int((q[1]%1)*H)%H,int((q[0]%1)*W_)%W_]>.5 for q in S)/len(S)>thr: p.material_index=k;n+=1
    return n
def save_png(path,a):
    """float array (top row first, display values 0..1) to 8 bit png, colour kept under transparent pixels"""
    import numpy as np
    h,w=a.shape[:2];p=np.ones((h,w,4),"f");p[...,:a.shape[2]]=np.clip(a,0,1);im=bpy.data.images.new("sv",w,h,alpha=True,is_data=True)
    im.pixels.foreach_set(p[::-1].ravel());im.filepath_raw=path;im.file_format="PNG";im.save();bpy.data.images.remove(im)
