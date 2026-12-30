"""Her eyes against the photo, measured: eyes.py <fit> <3D front picture> <out.jpg>. All in mm on the plane of the face."""
import bpy, sys; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import linesher, lines, numpy as np, cv2, skin, mass
W,pic,out=sys.argv[1:4]; ph=cv2.imread('/tmp/w/h3/pics/f3.png'); s=1.85; x0,y0,w=150*s,50*s,724*s; r=cv2.imread(pic); k=r.shape[0]/w
three=cv2.warpAffine(r,np.float32([[1/k,0,x0],[0,1/k,y0]]),ph.shape[1::-1],flags=cv2.INTER_AREA)   # the 3D picture laid on the photo, point on point
MM=float(mass.Z['size'])/1000/float(1); H=skin.Head(f'{W}/body.npz',f'{W}/face3.npz',64); px=np.linalg.norm(mass.cam(H.ball['L'][0][None]+[[0,-H.ball['L'][1],0]])-mass.cam(H.ball['L'][0][None]+[[.001,-H.ball['L'][1],0]])); print('px per mm at the eye',px.round(2))
def meas(n,im):
    m=skin.marks('/tmp/w/models/face_landmarker.task',im[:,:,::-1].copy())[:,:2]; o={}
    for e,(a,b,u,l,c,ring) in dict(R=(33,133,(160,159,158),(144,145,153),468,(469,470,471,472)),L=(263,362,(387,386,385),(373,374,380),473,(474,475,476,477))).items():
        wide=np.linalg.norm(m[a]-m[b]); op=np.linalg.norm(m[list(u)].mean(0)-m[list(l)].mean(0)); mid=np.linalg.norm(m[u[1]]-m[l[1]]); sl=np.degrees(np.arctan2(m[b][1]-m[a][1],abs(m[a][0]-m[b][0]))); R=np.mean([np.linalg.norm(m[i]-m[c]) for i in ring]); cov=(m[c][1]-m[u[1]][1])
        o[e]=dict(width=wide/px,open=mid/px,ratio=mid/wide,slant=sl,iris=2*R/px,lid_above_centre=cov/px,iris_covered=(1-cov/R)*.5*100)
    print(n); [print('  ',e,{q:round(float(v),2) for q,v in d.items()}) for e,d in o.items()]; return m,o
mp,A=meas('photo',ph); m3,B=meas('3D',three)
z=4; rows=[]
for e,c in (('R',mp[468]),('L',mp[473])):
    X,Y=int(c[0])-115,int(c[1])-62; row=[]
    for im,m in ((ph,mp),(three,m3)):
        q=cv2.resize(im[Y:Y+124,X:X+230],None,fx=z,fy=z,interpolation=cv2.INTER_CUBIC); row.append(q)
    ed=lambda i:mass.cam(H.p[i])
    lo=row[1].copy(); L=H.lid[e]; q=((ed(L[:,lines.EDGE])-[X,Y])*z).astype(int); cv2.polylines(lo,[q],True,(0,255,0),1,cv2.LINE_AA); p2=row[0].copy(); cv2.polylines(p2,[q],True,(0,255,0),1,cv2.LINE_AA); rows+= [np.hstack(row),np.hstack([p2,lo])]
cv2.imwrite(out,np.vstack(rows))
