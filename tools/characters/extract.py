"""Dump source clips as npz world matrices, both Rocketbox FBX and mesh2motion GLB. Blender: -P extract.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import glob
os.makedirs(f'{W}/clips', exist_ok=True)
for f in sorted(glob.glob(f'{W}/dl/anim/*.fbx') + glob.glob(f'{W}/dl/m2mu/*.glb')):
    n = os.path.basename(f)[:-4]; out = f'{W}/clips/{n}.npz'
    if os.path.exists(out): continue
    s = reset()
    (bpy.ops.import_scene.fbx if f.endswith('fbx') else bpy.ops.import_scene.gltf)(filepath=f)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); a = arm.animation_data.action
    a = a or arm.animation_data.nla_tracks[0].strips[0].action
    r = a.frame_range; F = range(int(round(r[0])), int(round(r[1])) + 1); s.frame_set(F[0])
    names = [clean(b.name) for b in arm.pose.bones]; M = np.zeros((len(F), len(names), 4, 4))
    for i, fr in enumerate(F):
        s.frame_set(fr); mw = arm.matrix_world
        for j, b in enumerate(arm.pose.bones): M[i, j] = np.array(mw @ b.matrix)
    rest = np.array([np.array(arm.matrix_world @ b.matrix_local) for b in arm.data.bones])
    np.savez_compressed(out, names=names, M=M.astype('f4'), rest=rest.astype('f4')); print('@@', n, len(F), flush=True)
