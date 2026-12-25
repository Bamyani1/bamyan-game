"""Reads recorded motion (fbx) into npz: world matrices of the body's bones, y up, metres, 30 a second.
python takes.py <out folder> <file.fbx> ...   (needs the bpy package)"""
import sys, os, re
import bpy, numpy as np
OUT, *files = sys.argv[1:]
SKIP = re.compile(r'Finger|Eye|Lip|lip|Mouth|Masseter|Caninus|Cheek|Nose|Tongue|Jaw|Nub|cloth|hair|index|middle|ring|pinky|thumb|face|brow|teeth|twist|_end', re.I)
UP = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]])   # Blender's z up to y up
for f in files:
    n = os.path.basename(f).replace('.max.fbx', '').replace('.fbx', ''); out = f'{OUT}/{n}.npz'
    if os.path.exists(out): continue
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.fps = 60; s.render.fps_base = 1
    bpy.ops.import_scene.fbx(filepath=f); fps = s.render.fps / s.render.fps_base
    arm = max((o for o in bpy.data.objects if o.type == 'ARMATURE'), key=lambda o: len(o.data.bones)); a = arm.animation_data and arm.animation_data.action
    for o in list(bpy.data.objects):
        if o.type == 'MESH': bpy.data.objects.remove(o)
    keep = [b.name for b in arm.data.bones if not SKIP.search(b.name)]; clean = [re.sub(r'^Bip0\d', 'Bip01', k).replace(' ', '_') for k in keep]
    rest = np.array([np.array(arm.matrix_world @ arm.data.bones[k].matrix_local) for k in keep])
    if a:
        lo, hi = a.frame_range; T = np.arange(lo, hi + 1e-4, fps / 30); M = np.zeros((len(T), len(keep), 4, 4))
        P = [arm.pose.bones[k] for k in keep]
        for i, t in enumerate(T):
            s.frame_set(int(t), subframe=float(t % 1)); w = arm.matrix_world
            for j, b in enumerate(P): M[i, j] = w @ b.matrix
    else: M = rest[None]
    par = []
    for k in keep:
        b = arm.data.bones[k].parent
        while b and b.name not in keep: b = b.parent
        par.append(keep.index(b.name) if b else -1)
    np.savez_compressed(out, names=clean, parent=par, M=(UP @ M).astype('f4'), rest=(UP @ rest).astype('f4')); print('@@', n, len(M), 'frames, file at', fps, len(keep), 'bones', flush=True)
