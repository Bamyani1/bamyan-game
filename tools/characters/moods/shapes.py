"""The face shapes of a Rocketbox head as numbers: python3 shapes.py -- <Name_facial.fbx> <out.npz> (needs the module bpy). Files: github.com/microsoft/Microsoft-Rocketbox, Assets/Avatars/Adults/<Name>/Export."""
import bpy,sys,numpy as np,time
src,out=sys.argv[-2:]
t=time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=src)
for o in bpy.data.objects:
    if o.type!='MESH': continue
    me=o.data; k=me.shape_keys; M=np.array(o.matrix_world)
    me.calc_loop_triangles(); mats=[m.name if m else '-' for m in me.materials]
    print(o.name,'verts',len(me.vertices),'tris',len(me.loop_triangles),'mats',mats,'shapes',0 if not k else len(k.key_blocks)-1)
    if not k: continue
    V=np.array([v.co for v in me.vertices]); S=[];N=[]
    for b in k.key_blocks:
        a=np.empty(len(V)*3,np.float32); b.data.foreach_get('co',a); S.append(a.reshape(-1,3)); N.append(b.name)
    S=np.array(S); np.savez_compressed(out,V=V,M=M,S=S,names=np.array(N),uv=np.array([l.uv for l in me.uv_layers[0].data]),lv=np.array([l.vertex_index for l in me.loops]),T=np.array([(*t.loops,t.material_index) for t in me.loop_triangles]),mats=np.array(mats))
    d=np.linalg.norm(S-S[0],axis=2); 
    for n,q in zip(N,d): print(f'{n}:{(q>1e-4*q.max()).sum() if q.max()>0 else 0}/{q.max():.3f}',end='  ')
    print()
print('s',round(time.time()-t,1))
