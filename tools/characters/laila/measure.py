"""Half widths of the approved look over height, metres: from B6 (front), body_left and body_back."""
import numpy as np, cv2, json
D='/tmp/w/new/p/'
def load(f, crop=None, back=None):
    a=cv2.imread(D+f).astype(np.float32); lab=cv2.cvtColor(a/255,cv2.COLOR_BGR2LAB); h,w=lab.shape[:2]
    # the ground behind: smooth plane fitted to the two sides
    m=np.zeros((h,w),bool); m[:,:int(w*.13)]=1; m[:,-int(w*.13):]=1; m[int(h*.97):]=0
    y,x=np.mgrid[0:h,0:w]/1000.; A=np.stack([np.ones_like(x),x,y,x*x,y*y,x*y,y**3],-1); c=np.linalg.lstsq(A[m],lab[m],rcond=None)[0]; d=lab-A@c
    s=np.sqrt((d[...,0]*.55)**2+(d[...,1]*2)**2+(d[...,2]*1.6)**2); k=(s>9).astype(np.uint8); k=cv2.morphologyEx(k,cv2.MORPH_OPEN,np.ones((3,3))); k=cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((7,7)))
    n,l,st,_=cv2.connectedComponentsWithStats(k); i=1+np.argmax(st[1:,4]); return l==i
def runs(r):
    d=np.diff(np.r_[0,r.astype(int),0]); return [(a,b) for a,b in zip(np.where(d==1)[0],np.where(d==-1)[0]) if b-a>4]
if __name__=='__main__':
    for f in ('B6.jpg','body_left_braid_t4.png','body_back_braid_t4.png'):
        m=load(f); cv2.imwrite('/tmp/mask_'+f[:6]+'.png',m.astype(np.uint8)*255); y=np.where(m.any(1))[0]; print(f,m.shape,'top',y[0],'low',y[-1]); k=(y[-1]-y[0])/1.745
        for z in np.arange(.05,1.75,.05):
            r=m[int(y[-1]-z*k)]; print(round(z,2),[(round(a/k,3),round(b/k,3),round((b-a)/k/2,3)) for a,b in runs(r)])
