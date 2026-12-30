"""The body's nose and mouth points drawn on the portrait: nosepts.py <fit folder> <out.jpg>"""
import bpy, sys; sys.path[:0]=['/tmp/w/janpy','/tmp/w/h3','/tmp/w/h3/head']
import linesher, lines, numpy as np, cv2, skin, mass
H=skin.Head(f'{sys.argv[1]}/body.npz',f'{sys.argv[1]}/face3.npz',256); q=mass.cam(H.p); im=cv2.imread(str(mass.Z['pic'])); tw=lines.twins(H.raw,H.quads)
x0,y0,x1,y1=790,1010,1110,1230; f=5; c=cv2.resize(im[y0:y1,x0:x1],None,fx=f,fy=f,interpolation=cv2.INTER_CUBIC); g=c.copy(); n=[5054,302,307,312,317,343,7045,7044,7097,7127,7056,7081,7080,7055,7054,7119,7057,7099,7098,11672,11673,7101,7052,7078,7103,7065,7088,7095,7076,7073,7069]
used=set()
for i in n:
    for j in {i,int(tw[i])}:
        a=((q[j]-[x0,y0])*f).astype(int); cv2.circle(g,tuple(a),4,(0,255,0) if j in lines.RIM or tw[j] in lines.RIM else (0,200,255),-1); cv2.putText(g,str(j),(a[0]+4,a[1]-3),0,.36,(255,255,255),1); used.add(j)
for v in range(0,x1-x0,20): cv2.putText(c,str(x0+v),(v*f,10),0,.35,(255,255,255),1); cv2.line(c,(v*f,0),(v*f,4),(255,255,255),1)
for v in range(0,y1-y0,20): cv2.putText(c,str(y0+v),(0,v*f+4),0,.35,(255,255,255),1)
cv2.imwrite(sys.argv[2],np.vstack([c,g]))
