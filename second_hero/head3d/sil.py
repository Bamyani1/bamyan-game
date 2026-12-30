"""The outline of her face from the side, photo against 3D, row by row: sil.py <fit> [out.jpg]. off() gives mm the shape lies behind the photo."""
import bpy, sys; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import linesher, numpy as np, cv2, skin, mass, wear
V=np.load('/tmp/w/h3/view_side.npz'); K=6; PX=2.58
def photo():
    """Where the picture is half wall, half skin, for every row (pixels of the photo)."""
    im=cv2.imread('/tmp/w/views/clean_side.png').astype(np.float32); out={}
    for y in range(215,700):
        r=cv2.resize(im[y:y+1,150:560],None,fx=K,fy=1,interpolation=cv2.INTER_CUBIC)[0]; wall=r[:20*K].mean(0); d=np.linalg.norm(r-wall,axis=1); d=np.convolve(d,np.ones(5)/5,'same'); d[-9:]=d[-10]; a=np.argmax(d>45); top=d[a:a+12*K].max(); out[y]=150+np.argmax(d>top/2)/K
    return out
def shape(H,p):
    used,f=np.unique(H.quads,return_inverse=True); f=f.reshape(-1,4); q=wear.Piece('r',p[used],[list(dict.fromkeys(a)) for a in f.tolist()],np.ones((len(used),1)),['-']).finer(1); x=mass.cam(q.points,V); m=np.zeros((720*K,600*K),np.uint8); fr=q.points[:,1]<.02
    for g in q.faces:
        g=list(g)
        if fr[g].all(): cv2.fillConvexPoly(m,np.round(x[g]*K*16).astype(np.int32),255,cv2.LINE_8,4)
    return {y:np.argmax(m[y*K+K//2]>0)/K for y in range(215,700)}
if __name__=='__main__':
    W=sys.argv[1]; H=skin.Head(W+'/body.npz',W+'/face3.npz',64); a,b=photo(),shape(H,H.p)
    for y in range(230,700,8): print(y,round(a[y],1),round(b[y],1),'mm',round((b[y]-a[y])/PX,1))
    if len(sys.argv)>2:
        im=cv2.resize(cv2.imread('/tmp/w/views/clean_side.png')[200:720,150:500],None,fx=3,fy=3,interpolation=cv2.INTER_CUBIC)
        for q,c in ((a,(0,0,255)),(b,(0,255,0))): cv2.polylines(im,[np.array([[(x-150)*3,(y+.5-200)*3] for y,x in q.items()]).round().astype(np.int32)],False,c,1,cv2.LINE_AA)
        cv2.imwrite(sys.argv[2],im)
