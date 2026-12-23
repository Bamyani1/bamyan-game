import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from lib import *
def build():
    ms=imp(W+"/raw/c8c2a4c0.glb");P=[]
    for o in ms:
        if o.data.materials[0].name.startswith("ground"): bpy.data.objects.remove(o)
        else: P.append(o)
    S=1.265/10042;hf=Vector((0,-5450,3060));hr=Vector((0,4560,2341));a=math.atan2(hf.z-hr.z,hr.y-hf.y)
    M=Matrix.Rotation(a,4,"X")@Matrix.Scale(S,4)@Matrix.Translation(Vector((29,-(hf.y+hr.y)/2,-2341)));xf(P,M);hf,hr=M@hf,M@hr
    lo,hi=bb([o for o in P if (sum((v.co for v in o.data.vertices),Vector())/len(o.data.vertices)-hr).length<.06]);T=Matrix.Translation((0,0,-lo.z));xf(P,T);hf,hr=T@hf,T@hr;print("hubs",hf,hr)
    G=dict(body=[],fork=[],wheel_f=[],wheel_r=[]);k=math.tan(math.radians(25))
    for o in P:
        lo,hi=bb(o);c=(lo+hi)/2;d=hi-lo
        def ahead(m): return all(v.co.y<hf.y+k*(v.co.z-hf.z)+m+(.17 if v.co.z>.93 else 0) for v in o.data.vertices)
        cf=math.hypot(c.y-hf.y,c.z-hf.z);cr=math.hypot(c.y-hr.y,c.z-hr.z)
        if cf<.02 and max(d)<.66: G["wheel_f"].append(o)
        elif cr<.02 and max(d)<.66: G["wheel_r"].append(o)
        elif ahead(.115): G["fork"].append(o)
        else: G["body"].append(o)
    for o in P: weld(o,2e-5)
    budget(P,32800,.55)
    for o in P:
        lo,hi=bb(o)
        if lo.z<-.02:
            for v in o.data.vertices: v.co.z+=max(0,.25-v.co.z)/(.25-lo.z)*(.004-lo.z)
    pt=mat("paint",(.45,.02,.02),.3);mk=img_mask(OUT+"/moto_mask.png");hl=mat("headlight",(.7,.72,.70),.12,.3);tl=mat("taillight",(.45,.012,.01),.25)
    base=[o for o in P][0].data.materials[0];base.name="moto"
    for o in P: o.data.materials[0]=base;smooth(o,40)
    R={k_:join(v,k_) for k_,v in G.items()}
    print("lamps",uv_face_mat(R["fork"],img_mask(OUT+"/moto_head.png"),hl),uv_face_mat(R["body"],img_mask(OUT+"/moto_tail.png"),tl,thr=.3))
    print("paint faces",[uv_face_mat(R[q],mk,pt) for q in("body","fork")])
    for nm,o in R.items(): lo,hi=bb(o);print(nm,lo,hi,ntri(o))
    # lamps: small discs over the moulded units
    lo,hi=bb(R["fork"])
    return R,hf,hr,hl,tl,k
def finish_nodes(R,hf,hr):
    ax=Vector((0,hf.y+math.tan(math.radians(25))*(.80-hf.z)+.03,.80))
    f=R["fork"];q=Matrix.Rotation(-math.radians(25),4,"X")  # local Z(up) = steering axis
    M=Matrix.Translation(ax)@q;f.data.transform(M.inverted());f.matrix_world=M
    w=R["wheel_f"];origin(w,hf);bpy.context.view_layer.update();w.parent=f;w.matrix_parent_inverse=Matrix();w.matrix_local=M.inverted()@Matrix.Translation(hf)
    if "wheel_r" in R: origin(R["wheel_r"],hr)
if __name__=="__main__":
    reset();R,hf,hr,hl,tl,k=build()
    finish_nodes(R,hf,hr);export(OUT+"/motorbike.glb",list(R.values()))
