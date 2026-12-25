import os; WORK=os.environ['WORK']
import bpy,sys,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from base import load
name,key,size=sys.argv[1],sys.argv[2],int(sys.argv[3]); W=WORK+'/sew/'; o=load(W+name+'.json'); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; h=np.load(W+'hero_posed.npz')
def mesh(n,v,f,uv=None):
    m=bpy.data.meshes.new(n); m.from_pydata(np.c_[v[:,0],-v[:,2],v[:,1]].tolist(),[],f.tolist()); m.polygons.foreach_set('use_smooth',[True]*len(f)); ob=bpy.data.objects.new(n,m); sc.collection.objects.link(ob)
    if uv is not None: u=uv.copy(); u[:,1]=1-u[:,1]; m.uv_layers.new(name='u').data.foreach_set('uv',u.astype(np.float32).ravel())
    return ob
for k,m in o.items():
    if k in('J','names',key) or k.endswith('_hair'): continue
    if k.endswith('_body'): mesh(k,h['P'],h['T'])
    elif name=='hero' or k.endswith('_head'): mesh(k,m['p'],m['ix'])
b=o[key]; q=mesh(key,b['p'],b['ix'],b['uv'][b['ix'].ravel()]); mesh('ground',np.array([[-3,0,-3],[3,0,-3],[3,0,3],[-3,0,3.]]),np.array([[0,3,2],[0,2,1]]))
sc.render.engine='CYCLES'; sc.cycles.samples=32; w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=.22; im=bpy.data.images.new('ao',size,size,float_buffer=True); mt=bpy.data.materials.new('m'); mt.use_nodes=True; nd=mt.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=im; mt.node_tree.nodes.active=nd; q.data.materials.append(mt); bpy.ops.object.select_all(action='DESELECT'); q.select_set(True); bpy.context.view_layer.objects.active=q; bpy.ops.object.bake(type='AO',margin=8)
a=np.array(im.pixels[:]).reshape(size,size,4)[::-1,:,0]; np.save(W+key+'_occ.npy',a.astype(np.float32)); print('occ',a.mean())
