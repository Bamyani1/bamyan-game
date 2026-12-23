"""out/anims.blend -> out/glb/anims.glb (skeleton + 32 clips, no mesh)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
bpy.ops.wm.open_mainfile(filepath=f'{OUT}/anims.blend'); arm = bpy.data.objects['Rig']; bpy.context.scene.render.fps = 30
arm.animation_data.action = None
import json; names = json.load(open(f'{OUT}/clips.json'))
for a in list(bpy.data.actions):       # drop the takes that came along with the avatar FBX
    if a.name not in names: bpy.data.actions.remove(a)
arm.matrix_world = Matrix(); assert len(bpy.data.actions) == len(names)
os.makedirs(f'{OUT}/glb', exist_ok=True)
for a in list(bpy.data.actions):
    t = arm.animation_data.nla_tracks.new(); t.name = a.name; st = t.strips.new(a.name, 0, a); st.action_slot = a.slots[0]; st.name = a.name
only(arm); bpy.ops.export_scene.gltf(filepath=f'{OUT}/glb/anims.glb', export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=False, export_yup=True, export_def_bones=False, export_reset_pose_bones=True)
