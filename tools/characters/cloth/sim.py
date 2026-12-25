import os; WORK=os.environ['WORK']
import bpy,sys,time,numpy as np
name,part,sub,frames,grow=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),float(sys.argv[5]); Z=np.load(WORK+f'/sew/{name}_prep.npz'); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
Y=lambda v: np.c_[v[:,0],-v[:,2],v[:,1]]
def mesh(n,v,f):
    m=bpy.data.meshes.new(n); m.from_pydata(Y(v).tolist(),[],f.tolist()); m.update(); o=bpy.data.objects.new(n,m); sc.collection.objects.link(o); return o
def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
bodies=[mesh('b_'+k,Z[k+'_in'],Z[k+'_f']) for k in ('shirt','trouser')]
if part=='shirt': bodies.append(mesh('t',Z['trouser_v'] if len(sys.argv)<7 else np.load(sys.argv[6])['v'][:len(Z['trouser_v'])],Z['trouser_f']))
for o in bodies: act(o); bpy.ops.object.modifier_add(type='COLLISION'); o.collision.thickness_outer=.004; o.collision.thickness_inner=.02; o.collision.cloth_friction=12; o.collision.use_culling=False
g=mesh('cloth',Z[part+'_v'],Z[part+'_f']); g.data.uv_layers.new(name='u').data.foreach_set('uv',Z[part+'_uv'].astype(np.float32).ravel()); vg=g.vertex_groups.new(name='pin'); [vg.add([i],float(w),'REPLACE') for i,w in enumerate(Z[part+'_pin']) if w>0]; act(g)
if sub: bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); [bpy.ops.mesh.subdivide(number_cuts=1,smoothness=0) for _ in range(sub)]; bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.modifier_add(type='CLOTH'); c=g.modifiers[-1]; s=c.settings; s.quality=6; s.mass=.22; s.air_damping=1.5; s.tension_stiffness=s.compression_stiffness=12; s.shear_stiffness=4; s.bending_stiffness=.12; s.tension_damping=s.compression_damping=8; s.shear_damping=6; s.bending_damping=.6; s.vertex_group_mass='pin'; s.pin_stiffness=1; s.shrink_min=-grow; s.shrink_max=-grow
k=c.collision_settings; k.collision_quality=3; k.distance_min=.004; k.use_self_collision=True; k.self_distance_min=.003; k.self_friction=4; c.point_cache.frame_end=frames; t=time.time()
for fr in range(1,frames+1):
    sc.frame_set(fr)
    if fr%10==0: print(fr,round(time.time()-t),flush=True)
e=g.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=e.to_mesh(); v=np.zeros(len(m.vertices)*3); m.vertices.foreach_get('co',v); v=v.reshape(-1,3); v=np.c_[v[:,0],v[:,2],-v[:,1]]; f=np.array([list(p.vertices) for p in m.polygons]); r=np.array([x.co[:] for x in g.data.vertices]); r=np.c_[r[:,0],r[:,2],-r[:,1]]
L=g.data.uv_layers['u'].data; uv=np.zeros(len(L)*2); L.foreach_get('uv',uv); np.savez(WORK+f'/sew/{name}_{part}_sim.npz',v=v,f=f,rest=r,uv=uv.reshape(-1,3,2)); print('verts',len(v),'moved',np.linalg.norm(v-r,axis=1).mean(),np.linalg.norm(v-r,axis=1).max())
