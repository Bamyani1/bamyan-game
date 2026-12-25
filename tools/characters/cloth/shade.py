import os; WORK=os.environ['WORK']
import bpy,sys,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from base import load
name,size,samples,extra=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; W=WORK+'/sew/'; o=load(W+name+'.json'); Z=np.load(W+f'{name}_posed.npz'); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def mesh(n,v,f,uv=None):
    m=bpy.data.meshes.new(n); m.from_pydata(np.c_[v[:,0],-v[:,2],v[:,1]].tolist(),[],f.tolist()); m.polygons.foreach_set('use_smooth',[True]*len(f)); ob=bpy.data.objects.new(n,m); sc.collection.objects.link(ob)
    if uv is not None: u=uv.copy(); u[:,1]=1-u[:,1]; m.uv_layers.new(name='u').data.foreach_set('uv',u.astype(np.float32).ravel())
    return ob
T=Z['T']; on=Z['on']; rest=T[~on[T].all(1)]; mesh('rest',Z['P'],rest)
for k,m in o.items():
    if k in('J','names') or k.endswith('_body') or k.endswith('_hair'): continue
    if k.endswith('_head') or extra=='all': mesh(k,m['p'],m['ix'])
S=[mesh(p,Z[p+'_v'],Z[p+'_f'],np.load(W+f'{name}_{p}_sim.npz')['uv'].reshape(-1,2)) for p in('shirt','trouser')]
gr=mesh('ground',np.array([[-3,0,-3],[3,0,-3],[3,0,3],[-3,0,3.]]),np.array([[0,3,2],[0,2,1]]))
sc.render.engine='CYCLES'; sc.cycles.samples=samples; w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=.22; im=bpy.data.images.new('ao',size,size,float_buffer=True); im.generated_color=(1,1,1,1); mt=bpy.data.materials.new('m'); mt.use_nodes=True; nd=mt.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=im; mt.node_tree.nodes.active=nd
for q in S: q.data.materials.append(mt)
for q in S:
    S[0].hide_render=q is S[1]
    bpy.ops.object.select_all(action='DESELECT'); q.select_set(True); bpy.context.view_layer.objects.active=q; bpy.ops.object.bake(type='AO',margin=6,use_clear=q is S[0])
a=np.array(im.pixels[:]).reshape(size,size,4)[::-1,:,0]; np.save(W+f'{name}_occ_{extra}.npy',a.astype(np.float32)); print('occ',a.mean())
