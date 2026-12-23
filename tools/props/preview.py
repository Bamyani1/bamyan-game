"""blender -b -P preview.py -- OUTDIR W H views(csv of az:el) file... ; renders each and prints structure"""
import bpy,sys,math,os
from mathutils import Vector
a=sys.argv[sys.argv.index("--")+1:]; out,W,H,views=a[0],int(a[1]),int(a[2]),[tuple(map(float,v.split(":"))) for v in a[3].split(",")]
verbose=os.environ.get("V","1")=="1"; clip=os.environ.get("CLIP"); hdri=os.environ.get("HDRI")
for f in a[4:]:
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
    try: bpy.ops.import_scene.gltf(filepath=f)
    except Exception as e: print("FAIL",f,str(e)[:200]); continue
    if clip:
        s.frame_set(int(clip))
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    lo=Vector((1e9,)*3);hi=-lo;tri=0
    for o in list(s.objects):
        if o.type!="MESH": continue
        if o.name.startswith("Icosphere"): o.hide_render=True; continue
        e=o.evaluated_get(dg); t=sum(len(p.vertices)-2 for p in o.data.polygons); tri+=t
        n=len(e.data.vertices); st=max(1,n//4000)
        for i in range(0,n,st):
            p=e.matrix_world@e.data.vertices[i].co
            for k in range(3): lo[k]=min(lo[k],p[k]);hi[k]=max(hi[k],p[k])
    b=os.path.basename(f)[:-4]; d=hi-lo
    print("##",b,"tri",tri,"dim X%.3f Y%.3f Z%.3f"%tuple(d),"lo %.2f %.2f %.2f"%tuple(lo),"clips",[x.name for x in bpy.data.actions][:12])
    if verbose:
        for o in s.objects:
            if o.type=="MESH":
                t=sum(len(p.vertices)-2 for p in o.data.polygons)
                c=o.matrix_world@(sum((Vector(q) for q in o.bound_box),Vector())/8)
                q=[o.matrix_world@Vector(q) for q in o.bound_box]; z=[max(x[k] for x in q)-min(x[k] for x in q) for k in range(3)]
                print("  ",o.name[:34],t,"c(%.2f,%.2f,%.2f) d(%.2f,%.2f,%.2f)"%(*c,*z),[m.name[:22] if m else None for m in o.data.materials][:12])
    s.render.engine="BLENDER_EEVEE"; s.eevee.taa_render_samples=16
    s.render.resolution_x=W;s.render.resolution_y=H;s.view_settings.view_transform="AgX"
    w=bpy.data.worlds.new("w");s.world=w;w.use_nodes=True
    bg=w.node_tree.nodes.get("Background") or w.node_tree.nodes.new("ShaderNodeBackground")
    ow=w.node_tree.nodes.get("World Output") or w.node_tree.nodes.new("ShaderNodeOutputWorld"); w.node_tree.links.new(bg.outputs[0],ow.inputs[0])
    if hdri:
        n=w.node_tree.nodes.new("ShaderNodeTexEnvironment");n.image=bpy.data.images.load(hdri);w.node_tree.links.new(n.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1
    else: bg.inputs[0].default_value=(.55,.62,.72,1);bg.inputs[1].default_value=.8
    sl=bpy.data.lights.new("s","SUN");sl.energy=3 if not hdri else 1.5;sl.angle=.05;so=bpy.data.objects.new("s",sl);s.collection.objects.link(so);so.rotation_euler=(.8,.1,.9)
    m=max(d)*20;g=bpy.data.meshes.new("g");c=(lo+hi)/2;z=lo.z-.002*max(d);g.from_pydata([(c.x-m,c.y-m,z),(c.x+m,c.y-m,z),(c.x+m,c.y+m,z),(c.x-m,c.y+m,z)],[],[(0,1,2,3)])
    go=bpy.data.objects.new("g",g);s.collection.objects.link(go);gm=bpy.data.materials.new("g");gm.use_nodes=True;gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value=(.35,.3,.24,1);g.materials.append(gm)
    cd=bpy.data.cameras.new("c");co=bpy.data.objects.new("c",cd);s.collection.objects.link(co);s.camera=co;cd.lens=60
    for vi,(az,el) in enumerate(views):
        A,E=math.radians(az),math.radians(el); dirv=Vector((math.sin(A)*math.cos(E),-math.cos(A)*math.cos(E),math.sin(E)))
        co.rotation_euler=(-dirv).to_track_quat("-Z","Y").to_euler(); bpy.context.view_layer.update()
        R=co.rotation_euler.to_matrix(); r,u=R.col[0],R.col[1]; cor=[Vector((x,y,zz)) for x in(lo.x,hi.x) for y in(lo.y,hi.y) for zz in(lo.z,hi.z)]
        hx=max(abs((p-c).dot(r)) for p in cor);hy=max(abs((p-c).dot(u)) for p in cor);tx=18/60; ty=tx*H/W
        dist=max(hx/tx,hy/ty)*1.06+max((p-c).dot(dirv) for p in cor)*.8
        co.location=c+dirv*dist; cd.clip_start=dist/1000; cd.clip_end=dist*100
        s.render.filepath=f"{out}/{b}_{vi}.png"; bpy.ops.render.render(write_still=True)
