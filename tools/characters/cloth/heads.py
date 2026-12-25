import os; WORK=os.environ['WORK']
import bpy,json,sys,math,numpy as np
name,size,samples=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); part=sys.argv[4] if len(sys.argv)>4 else 'head'; dist=float(sys.argv[5]) if len(sys.argv)>5 else 0.12
bpy.ops.wm.read_factory_settings(use_empty=True); D=json.load(open(WORK+f'/ao/{name}.json')); sc=bpy.context.scene; tgt=None
for L in D['L']:
    v=np.array(L['pos']).reshape(-1,3); v=np.c_[v[:,0],-v[:,2],v[:,1]]; f=np.array(L['ix']).reshape(-1,3); m=bpy.data.meshes.new(L['mat']); m.from_pydata(v.tolist(),[],f.tolist()); u=m.uv_layers.new(name='u'); uv=np.array(L['uv']).reshape(-1,2)[f.ravel()]; uv[:,1]=1-uv[:,1]; u.data.foreach_set('uv',uv.ravel())
    n=np.array(L['nor']).reshape(-1,3); n=np.c_[n[:,0],-n[:,2],n[:,1]]; n/=np.maximum(1e-6,np.linalg.norm(n,axis=1,keepdims=True)); m.polygons.foreach_set('use_smooth',[True]*len(f)); m.normals_split_custom_set_from_vertices(n.tolist())
    o=bpy.data.objects.new(L['mat'],m); sc.collection.objects.link(o)
    if L['mat'].endswith('_'+part): tgt=o
sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.device='CPU'; w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=dist
im=bpy.data.images.new('ao',size,size,float_buffer=True); mt=bpy.data.materials.new('m'); mt.use_nodes=True; nd=mt.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=im; mt.node_tree.nodes.active=nd; tgt.data.materials.append(mt)
bpy.context.view_layer.objects.active=tgt; tgt.select_set(True); bpy.ops.object.bake(type='AO',margin=12)
a=np.array(im.pixels[:]).reshape(size,size,4)[::-1,:,0]; np.save(WORK+f'/ao/{name}_{part}.npy',a.astype(np.float32)); print('ao',a.min(),a.mean())
