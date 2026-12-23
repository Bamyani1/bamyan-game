"""animals.py names... : donkey (from a rigged horse), goat, dog, sheep, chicken. Blender space: front = -Y, up = Z."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
import numpy as np
V=lambda *a:Vector(a);R_=lambda u:f"{W}/raw/{u}.glb"
def load(u,drop=()):
    a=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=R_(u));new=[o for o in bpy.data.objects if o not in a]
    for o in new:
        if o.type=="MESH" and (o.name.startswith("Icosphere") or any(d in o.name for d in drop)): bpy.data.objects.remove(o)
    bpy.context.view_layer.update();return [o for o in bpy.data.objects if o.type=="MESH"],[o for o in bpy.data.objects if o.type=="ARMATURE"]
def posed_bb(ms):
    dg=bpy.context.evaluated_depsgraph_get();lo=V(1e9,1e9,1e9);hi=-lo
    for o in ms:
        e=o.evaluated_get(dg);M=e.matrix_world
        for v in e.data.vertices:
            p=M@v.co
            for k in range(3): lo[k]=min(lo[k],p[k]);hi[k]=max(hi[k],p[k])
    return lo,hi
def info(ms,ar):
    for o in ms: print("MESH",o.name,ntri(o),"groups",len(o.vertex_groups),"mods",[m.type for m in o.modifiers],"keys",bool(o.data.shape_keys),"parent",o.parent and o.parent.name)
    for a in ar: print("ARM",a.name,len(a.data.bones),[b.name for b in a.data.bones][:60])
    for a in bpy.data.actions: print("ACT",a.name,tuple(a.frame_range))
if __name__=="__main__":
    for n in sys.argv[sys.argv.index("--")+1:]:
        reset();ms,ar=load(n);print("==",n,posed_bb(ms));info(ms,ar)
        for a in ar:
            for b in a.data.bones: print("  b",b.name,"p",b.parent and b.parent.name,tuple(round(x,2) for x in a.matrix_world@b.head_local))
