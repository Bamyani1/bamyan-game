"""A canvas bag tied at the neck, full of banknotes, from "Sack_v2" by TheDrone (CC BY 4.0, https://sketchfab.com/3d-models/74f60f70effb486faf645519b3dae1a9).
   PROPS_W=<work dir with raw/74f60f70.glb> python money_bag.py, then node tools/props/finish.mjs <work dir>/build/money_bag.glb public/assets/props/money_bag.glb '{"max":512}'"""
import bpy, os, sys
from mathutils import Vector
W = os.environ['PROPS_W']; HIGH, TRIS = .62, 1100
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{W}/raw/74f60f70.glb')
M = [o for o in bpy.data.objects if o.type == 'MESH']
for o in bpy.data.objects: o.select_set(o in M)
bpy.context.view_layer.objects.active = M[0]
if len(M) > 1: bpy.ops.object.join()
o = bpy.context.view_layer.objects.active; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
n = sum(len(p.vertices) - 2 for p in o.data.polygons)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, TRIS / n); bpy.ops.object.modifier_apply(modifier='d')
v = [x.co for x in o.data.vertices]; lo = Vector([min(p[i] for p in v) for i in range(3)]); hi = Vector([max(p[i] for p in v) for i in range(3)]); k = HIGH / (hi.z - lo.z); mid = (lo + hi) / 2
for x in o.data.vertices: x.co = (x.co - Vector((mid.x, mid.y, lo.z))) * k
o.name = o.data.name = 'money_bag'
for q in list(bpy.data.objects):
    if q != o: bpy.data.objects.remove(q)
print('size', [round(c * k, 2) for c in hi - lo], 'from', n, 'to', sum(len(p.vertices) - 2 for p in o.data.polygons), [m.name for m in o.data.materials])
os.makedirs(f'{W}/build', exist_ok=True); bpy.ops.export_scene.gltf(filepath=f'{W}/build/money_bag.glb', export_format='GLB', export_yup=True)
