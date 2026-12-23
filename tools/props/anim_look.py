"""anim_look.py OUTDIR file... : renders walk phases, idle and graze frames of the delivered animals"""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
a=sys.argv[sys.argv.index("--")+1:];out=a[0]
for f in a[1:]:
    reset();bpy.ops.import_scene.gltf(filepath=f);s=bpy.context.scene;n=os.path.basename(f)[:-4];ar=[o for o in bpy.data.objects if o.type=="ARMATURE"][0];ms=[o for o in bpy.data.objects if o.type=="MESH" and not o.name.startswith("Ico")]
    for o in bpy.data.objects:
        if o.name.startswith("Ico"): o.hide_render=True
    s.render.engine="BLENDER_EEVEE";s.eevee.taa_render_samples=16;s.render.resolution_x=420;s.render.resolution_y=360;s.world=bpy.data.worlds.new("w");s.world.use_nodes=True;s.world.node_tree.nodes["Background"].inputs[0].default_value=(.55,.62,.72,1)
    l=bpy.data.lights.new("s","SUN");l.energy=3;lo=bpy.data.objects.new("s",l);lo.rotation_euler=(.8,.1,.9);s.collection.objects.link(lo);lo_,hi=bb(ms);d=hi-lo_;c=(lo_+hi)/2;setg=new("g",[(-9,-9,0),(9,-9,0),(9,9,0),(-9,9,0)],[(0,1,2,3)],mat("g",(.35,.3,.24),1))
    cam=bpy.data.cameras.new("c");cam.lens=60;co=bpy.data.objects.new("c",cam);s.collection.objects.link(co);s.camera=co
    acts={x.name.split(".")[0]:x for x in bpy.data.actions};print("##",n,sum(ntri(o) for o in ms),tuple(round(x,3) for x in d),{k:tuple(x.frame_range) for k,x in acts.items()})
    ar.animation_data_create()
    for t in ar.animation_data.nla_tracks: t.mute=True
    for i,(k,p,v) in enumerate((("walk",.0,0),("walk",.25,0),("walk",.5,1),("walk",.75,0),("idle",.2,2),("graze",.5,1))):
        k=k if k in acts else ("peck" if "peck" in acts and k=="graze" else "idle");x=acts[k];ar.animation_data.action=x
        if hasattr(ar.animation_data,"action_slot") and x.slots: ar.animation_data.action_slot=x.slots[0]
        r=x.frame_range;s.frame_set(round(r[0]+(r[1]-r[0])*p));e=(V:=Vector)(((1,-.12,.12),(.75,-.75,.25),(.25,-1,.15))[v]).normalized();co.location=c+e*max(d)*2.3;co.rotation_euler=(-e).to_track_quat("-Z","Y").to_euler();s.render.filepath=f"{out}/an_{n}_{i}.png";bpy.ops.render.render(write_still=True)
