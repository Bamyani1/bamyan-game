"""props_src.py names... : cleans CC0 / CC-BY models into game props. Blender space: front = -Y, up = Z."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from props_build import *
P_=lambda n:f"{W}/dl/{n}/{n}.gltf"
O_=lambda n:f"{W}/raw/{n}.glb"
# name: (file, target (axis, metres) or None, rotation xyz degrees, triangles, options)
S={
"relic":(O_("6d4c0725"),("z",.34),(0,0,0),6000,dict(bake=1)),
"relief":(O_("583c2055"),("z",.62),(0,0,0),5900,dict(bake=1,voxel=.0045)),
"sack":(O_("74f60f70"),("z",.72),(0,0,0),2600,{}),
"sack_potatoes_open":(O_("aac1d31b"),("z",.62),(0,0,0),4200,{}),
"samovar":(O_("f428aa16"),("z",.52),(0,0,90),5200,{}),
"kettle":(O_("4076e37c"),("z",.27),(0,0,0),2000,{}),
"thermos":(P_("plastic_thermos"),None,(0,0,0),3000,{}),
"charpai":(O_("5dba679f"),("x",1.95),(0,0,0),5900,{}),
"plastic_chair":(P_("plastic_monobloc_chair_01"),None,(0,0,0),3400,{}),
"water_jug":(P_("metal_jug"),("z",.42),(0,0,0),2600,{}),
"jerrycan":(P_("metal_jerrycan"),None,(0,0,0),4000,{}),
"cooking_pot":(P_("brass_pot_01"),None,(0,0,0),2400,{}),
"barrel_blue":(P_("Barrel_02"),None,(0,0,0),2688,{}),
"barrel_metal":(P_("barrel_03"),None,(0,0,0),1473,{}),
"bucket_wood":(P_("wooden_bucket_01"),None,(0,0,0),3000,{}),
"tyre":(P_("old_tyre"),None,(0,0,0),2880,{}),
"shovel":(P_("rusted_spade_01"),("z",1.15),(0,0,0),2200,{}),
"pickaxe":(P_("picke_dirty_01"),("z",.95),(0,0,0),2200,{}),
"plastic_crate":(P_("plastic_crate_02"),None,(0,0,0),4000,{}),
"chest_wood":(P_("wooden_crate_01"),None,(0,0,0),3600,{}),
"step_ladder":(P_("wooden_ladder"),None,(0,0,0),3800,{}),
"camera":(P_("Camera_01"),None,(0,0,0),6000,{}),
"lantern":(P_("Lantern_01"),None,(0,0,0),6000,{}),
"wicker_basket":(P_("wicker_basket_02"),None,(0,0,0),4500,{}),
"door_wood":(O_("22c55dcf"),("z",1.98),(0,0,0),3500,{}),
"door_green":(O_("9bf4a9a2"),("z",2.25),(0,0,0),1424,{}),
"satellite_dish":(O_("929f056a"),("x",1.15),(0,0,0),3174,{}),
"bicycle":(O_("08d23d38"),("y",1.80),(0,0,0),4970,{}),
"water_tank_black":(O_("11b6ea9c"),("z",1.45),(0,0,0),3134,{}),
"wheelbarrow":(O_("2be2971d"),("y",1.45),(0,0,0),4628,{}),
"cart_wood":(O_("07a97f4e"),("y",2.35),(0,0,0),1808,{}),
}
for k,n,z,t in((1,"namaqualand_boulder_03",1.3,1500),(2,"namaqualand_boulder_04",1.9,1500),(3,"namaqualand_boulder_05",.54,900),(4,"namaqualand_boulder_06",.65,900),(5,"namaqualand_boulder_02",.9,2600)): S[f"rock_{k}"]=(P_(n),None,(0,0,0),t,dict(sink=.24 if k==3 else .06))
def bake_nor(hi,lo,name,res=1024,ext=.02):
    """high to low normal bake on the low mesh's own unwrap, plus colour transfer"""
    cycles(8);s=bpy.context.scene;L=lo.data;out={}
    while L.uv_layers: L.uv_layers.remove(L.uv_layers[0])
    uvatlas(lo,.004,60);m=bpy.data.materials.new(name+"_stone");m.use_nodes=True;setm(lo,m);nt=m.node_tree;i=nt.nodes.new("ShaderNodeTexImage");nt.nodes.active=i
    for kind,typ in(("nor","NORMAL"),("col","DIFFUSE"),("ao","AO")):
        img=bpy.data.images.new(kind,res,res,float_buffer=True,is_data=kind!="col");i.image=img;s.cycles.samples=32 if typ=="AO" else 4;sel([hi,lo]);bpy.context.view_layer.objects.active=lo
        if typ=="AO": sel([lo]);k=dict(use_selected_to_active=False)
        else: k=dict(use_selected_to_active=True,cage_extrusion=ext,max_ray_distance=ext*2.5)
        if typ=="DIFFUSE": k["pass_filter"]={"COLOR"}
        bpy.ops.object.bake(type=typ,margin=8,**k);a=np.empty(res*res*4,"f");img.pixels.foreach_get(a);out[kind]=a.reshape(res,res,4)[::-1,:,:3]
    c=np.clip(out["col"],0,1);c=np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055);save_png(OUT+f"/{name}_col.png",c);save_png(OUT+f"/{name}_nor.png",out["nor"]);a=out["ao"].mean(-1);save_png(OUT+f"/{name}_arm.png",np.dstack([a,np.full_like(a,.86),a*0]))
def vox(o,s):
    """closed skin for scans that arrive in loose chunks"""
    r=o.modifiers.new("r","REMESH");r.mode="VOXEL";r.voxel_size=s;sel([o]);bpy.ops.object.modifier_apply(modifier="r")
def B(name):
    f,sz,rot,tri,o=S[name];ms=imp(f)
    if "drop" in o: ms=[m for m in ms if o["drop"] not in m.name]
    m=join(ms,name);m.data.transform(__import__("mathutils").Euler([math.radians(a) for a in rot]).to_matrix().to_4x4());lo,hi=bb(m)
    if sz: k="xyz".index(sz[0]);m.data.transform(Matrix.Scale(sz[1]/(hi[k]-lo[k]),4))
    ground_center([m])
    if o.get("bake"):
        weld(m,1e-5);h=m.copy();h.data=m.data.copy();bpy.context.scene.collection.objects.link(h);(vox(m,o["voxel"]) if "voxel" in o else None);deci(m,tri);smooth(m,180);bake_nor(h,m,name);bpy.data.objects.remove(h)
    else: deci(m,tri)
    if o.get("sink"): lo,hi=bb(m);m.data.transform(Matrix.Translation(V(0,0,-o["sink"]*(hi.z-lo.z))))
    export(OUT+f"/{name}.glb",[m])
if __name__=="__main__":
    for n in(sys.argv[sys.argv.index("--")+1:] or S):
        reset()
        try: B(n)
        except Exception as e: import traceback;traceback.print_exc();print("FAILED",n,e)
