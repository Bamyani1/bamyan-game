import bpy, sys; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import linesher, numpy as np, skin, cv2; from rounder import rounder; from mathutils.bvhtree import BVHTree; from mathutils import Vector
import back_ray as B
H=skin.Head('fit8/body.npz','fit8/face3.npz',64); p=rounder(H); tree=BVHTree.FromPolygons(p.tolist(),H.tri.tolist()); MID=np.array([0,.004,1.655]); V={n:np.load(f'view_{n}.npz') for n in ('side','turn')}
for sg,n in ((1,'side'),(-1,'turn')):
    v=V[n]; out=[]
    for a in range(30,181,6):
        row=[]
        for e in range(40,-66,-1):
            A,E=np.radians(sg*a),np.radians(e); d=np.array([np.sin(A)*np.cos(E),-np.cos(A)*np.cos(E),np.sin(E)]); hit=tree.ray_cast(Vector(MID)+Vector(d)*.3,Vector(-d))[0]
            if hit is None: row.append(None); continue
            h=np.array(hit); look=(v['eye']-h)/np.linalg.norm(v['eye']-h); free=tree.ray_cast(Vector(h+look*.002),Vector(look),.5)[0] is None; q=B.cam(v['q'],h+d*.002)[0].astype(int)
            row.append(None if not free or q.min()<0 or q.max()>1023 else int(v['hair'][q[1],q[0]]))
        s=''.join('.' if r is None else '#' if r else '-' for r in row); out.append((a,s))
    print(n,'elevation 40 down to -65'); [print(str(a).rjust(4),s) for a,s in out]
for z in np.arange(1.50,1.66,.015):
    r=[]
    for a in range(0,181,20):
        d=np.array([np.sin(np.radians(a)),-np.cos(np.radians(a)),0]); o=np.array([0,.004,z]); hit=tree.ray_cast(Vector(o+d*.3),Vector(-d))[0]; r.append(round(1000*np.linalg.norm(np.array(hit)-o)) if hit else None)
    print(round(z,3),r)
