"""bl.sh ortho.py OUT.png-prefix file axis(L|F|R|T) [px/m-ish width] : ortho render with coordinate ticks; prints loose parts"""
import bpy,sys,math,bmesh
from mathutils import Vector
a=sys.argv[sys.argv.index("--")+1:]; out,f=a[0],a[1]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f); s=bpy.context.scene
ms=[o for o in s.objects if o.type=="MESH"]
bm=bmesh.new()
for o in ms:
    t=o.data.copy();t.transform(o.matrix_world);bm.from_mesh(t)
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-3*float(a[3]) if len(a)>3 else 1e-4)
bm.verts.ensure_lookup_table(); seen=set(); parts=[]
for v in bm.verts:
    if v.index in seen: continue
    st=[v];seen.add(v.index);c=[]
    while st:
        x=st.pop();c.append(x)
        for e in x.link_edges:
            y=e.other_vert(x)
            if y.index not in seen: seen.add(y.index);st.append(y)
    lo=[min(x.co[k] for x in c) for k in range(3)];hi=[max(x.co[k] for x in c) for k in range(3)]
    parts.append((len(c),lo,hi))
parts.sort(key=lambda p:-p[0]);print("parts",len(parts))
for n,lo,hi in parts: print(n,"X %.2f..%.2f Y %.2f..%.2f Z %.2f..%.2f"%(lo[0],hi[0],lo[1],hi[1],lo[2],hi[2]))
lo=Vector([min(p[1][k] for p in parts) for k in range(3)]);hi=Vector([max(p[2][k] for p in parts) for k in range(3)]);c=(lo+hi)/2;d=hi-lo
s.render.engine="BLENDER_WORKBENCH";s.display.shading.light="STUDIO";s.display.shading.show_cavity=True;s.display.shading.color_type="SINGLE"
cd=bpy.data.cameras.new("c");cd.type="ORTHO";co=bpy.data.objects.new("c",cd);s.collection.objects.link(co);s.camera=co
for n,dirv,w,h in(("L",Vector((1,0,0)),d.y,d.z),("F",Vector((0,-1,0)),d.x,d.z),("B",Vector((0,1,0)),d.x,d.z)):
    co.location=c+dirv*max(d)*2;co.rotation_euler=(-dirv).to_track_quat("-Z","Y").to_euler();cd.ortho_scale=max(w,h)*1.0;cd.clip_end=max(d)*10
    s.render.resolution_x=1500 if w>=h else int(1500*w/h);s.render.resolution_y=int(1500*h/w) if w>=h else 1500;s.render.filepath=f"{out}_{n}.png";bpy.ops.render.render(write_still=True)
print("lo",lo,"hi",hi)
