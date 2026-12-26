"""People of the Rocketbox library as plain numbers and pictures, for face.py. Twice, because Blender's Python has no PIL:
  raw.py shape <folder of the library>/Assets/Avatars <$WORK/faces>   (a Python with bpy)
  raw.py paint <folder of the library>/Assets/Avatars <$WORK/faces>   (a Python with PIL)"""
import sys, os, glob, json
what, lib, out = sys.argv[1:4]; F = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'faces.json')))
who = sorted({f['from'] for f in F.values() if 'from' in f} | {f['old'][0] for f in F.values() if 'old' in f})
for d in (glob.glob(f'{lib}/*/{n}')[0] for n in who):
    n = os.path.basename(d)
    if what == 'paint':
        from PIL import Image; os.makedirs(f'{out}/tex', exist_ok=True)
        for k, part in (('c', 'color'), ('n', 'normal')): Image.open(sorted(glob.glob(f'{d}/Textures/*_head_{part}*.tga'))[0]).convert('RGB').save(f'{out}/tex/{n}_{k}.png')
        continue
    import bpy, numpy as np; os.makedirs(f'{out}/raw', exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=glob.glob(f'{d}/Export/{n}.fbx')[0])
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); json.dump({'bones': {b.name: list(arm.matrix_world @ b.head_local) for b in arm.data.bones}}, open(f'{out}/raw/{n}.json', 'w'))
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        me = o.data; me.calc_loop_triangles(); M = np.array(o.matrix_world); V = np.array([v.co for v in me.vertices]) @ M[:3, :3].T + M[:3, 3]
        np.savez(f'{out}/raw/{n}__{o.name}.npz', V=V, uv=np.array([l.uv for l in me.uv_layers[0].data]), T=np.array([(*t.loops, t.material_index) for t in me.loop_triangles]), lv=np.array([l.vertex_index for l in me.loops]), mats=np.array([m.name for m in me.materials]))
